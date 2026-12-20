"""End-to-end tests: synthetic approvals only; no network and no production write."""
import csv
import importlib.util
import json
import subprocess
import sys
from datetime import date
from pathlib import Path
import tempfile

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("merge",ROOT/"scripts"/"merge-bond-yields.py")
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
current=json.loads((ROOT/"data"/"category-data.json").read_text())
if current.get("bond_yield_history"):
    assert m.norm.normalize(current["bond_yield_history"])==current["bond_yield_history"],"Unapproved or non-canonical production history"
with tempfile.TemporaryDirectory() as d:
    raw=Path(d)/"table.txt"
    raw.write_text("VBMA G-BOND YIELD\nTenor 1Y 2Y 3Y 5Y 7Y 10Y 15Y 20Y 30Y\n3/1/2025 1.01% 1.02% 1.03% 1.05% 1.07% 1.10% 1.15% 1.20% 1.30%\nWoW (bps)\n")
    staged=subprocess.check_output([sys.executable,str(ROOT/"scripts/import-vbma-yields.py"),str(raw),"https://vbma.org.vn/synthetic-test"],text=True)
    rows=list(csv.DictReader(staged.splitlines()))
    assert len(rows)==9
    fixture=Path(d)/"staged.csv"
    fixture.write_text(staged)
    denied=subprocess.run([sys.executable,str(ROOT/"scripts/normalize-bond-yields.py"),str(fixture)],capture_output=True,text=True)
    assert denied.returncode!=0 and "Publication permission not documented" in denied.stderr and not denied.stdout
    for r in rows:r.update(reuse_status="approved",permission_reference="synthetic test only")
    # Approval on a CSV cannot bypass the checked-in source approval.
    try:
        m.merge(current,rows)
    except ValueError:
        pass
    else:
        raise AssertionError("Self-declared approval accepted")
    reg={"vbma":{"method":"vbma_outright_weekly","hosts":["vbma.org.vn"],"tenor_months":sorted(m.norm.METHOD_TENORS["vbma_outright_weekly"]),"approved":True,"permission_reference":"synthetic test only"}}
    synthetic={"data":[{"category":"unrelated","observations":[{"value":1}]}],"updated_at":"2025-01-03"}
    initial=m.merge(synthetic,rows+rows,today=date(2026,12,20),registry=reg)
    assert initial["data"]==synthetic["data"] and initial["updated_at"]==synthetic["updated_at"]
    assert len(initial["bond_yield_history"])==9
    assert {r["tenor_months"]:r["yield_pct"] for r in initial["bond_yield_history"]}=={12:1.01,24:1.02,36:1.03,60:1.05,84:1.07,120:1.10,180:1.15,240:1.20,360:1.30}
    assert m.merge(initial,rows,today=date(2026,12,20),registry=reg)==initial
    try:
        m.merge(initial,[dict(rows[0],yield_pct="9")],today=date(2026,12,20),registry=reg)
    except ValueError:
        pass
    else:
        raise AssertionError("Revision silently overwrote historical record")
    assert m.report(initial)["vbma_outright_weekly"]["missing_tenor_months"]==[]
print("PASS: approved registry, staging denial, 9 tenors, deterministic incremental merge, no unrelated data changes")
