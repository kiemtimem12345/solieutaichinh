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

# VIRA staged data stays pending and uses an independent method from VBMA.
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/"weekly.txt"
    p.write_text("Lãi suất trúng thầu 10Y 8,88%. Chốt phiên 03/01, lợi suất TPCP giao dịch quanh 1Y 1,11%; 2Y 1.22%; 3Y 1,33%; 5Y 1,55%; 7Y 1,77%; 10Y 2,10%; 15Y 2,15%; 30Y 2,30%.",encoding="utf-8")
    url="https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-30-12-03-01-2025-.html"
    result=subprocess.check_output([sys.executable,str(ROOT/"scripts/import-vira-yields.py"),str(p),url],text=True)
    vr=list(csv.DictReader(result.splitlines()))
    assert len(vr)==8
    assert all(r["reuse_status"]=="pending" and r["method"]=="vira_secondary_weekly" for r in vr)
    for r in vr:r.update(reuse_status="approved",permission_reference="synthetic test only")
    try:
        m.merge(current,vr)
    except ValueError as exc:
        assert "Publication permission not documented" in str(exc)
    else:
        raise AssertionError("Pending VIRA source released")
    reg=m.norm.load_registry()
    reg["vira"]=dict(reg["vira"],approved=True,permission_reference="synthetic test only")
    test_snapshot={"data":[{"category":"unrelated"}]}
    v=m.merge(test_snapshot,vr+vr,date(2026,12,20),reg)
    assert v["data"]==test_snapshot["data"]
    assert len(v["bond_yield_history"])==8
    assert m.report(v)["vira_secondary_weekly"]["missing_tenor_months"]==[240]
    assert m.report(v)["vbma_outright_weekly"]["observations"]==0
    assert m.merge(v,vr,date(2026,12,20),reg)==v
    for change in [dict(source_url="https://vira.org.vn/tin/Ban-tin-Kinh-te-Tai-chinh-ngay/test.html"),
                   dict(source_url="https://vira.org.vn.evil.invalid/test"),
                   dict(source_id="vbma"),
                   dict(reuse_status="pending"),dict(yield_pct="2.99")]:
        try:
            m.merge(v,[dict(vr[0],**change)],date(2026,12,20),reg)
        except ValueError:
            continue
        raise AssertionError("Incorrect VIRA record accepted: "+str(change))
print("PASS: VIRA staging, approval gate, 8 explicit synthetic tenors, missing 20Y, inactive other methods, no overwrite")


# Bound manual excerpt to exact evidence matrix; no general approval or new dates.
e=json.loads((ROOT/"config/bond-yield-public-sample-20261220.json").read_text())
source=m.norm.load_registry()["dulieukinhte"]
assert source["approved"] is True and source["automated_access_approved"] is False
assert len(e["date_columns_desc"])==31 and len(set(e["date_columns_desc"]))==31
expected={(d,int(month)):v/100 for month,values in e["tenor_months_to_bps"].items() for d,v in zip(e["date_columns_desc"],values,strict=True)}
rows=[r for r in current["bond_yield_history"] if r["source_id"]=="dulieukinhte"]
assert len(expected)==len(rows)==341 and {(r["date"],r["tenor_months"]):r["yield_pct"] for r in rows}==expected
assert set(source["permitted_dates"])==set(e["date_columns_desc"])
assert all(r["method"]=="dulieukinhte_secondary_daily" and r["source_url"]==e["source_url"] for r in rows)
assert m.merge(current,rows,date(2026,12,20))==current
for patch in [dict(date="2026-11-24"),dict(date="2025-01-02"),dict(tenor_months=360),dict(method="hnx_annual_spot_daily"),dict(source_url=e["source_url"]+"?wrong=1"),dict(permission_reference="fake")]:
    try:
        m.norm.normalize([dict(rows[0],**patch)],date(2026,12,20))
    except ValueError:
        continue
    raise AssertionError("Bounded sample gate was bypassed: "+str(patch))
print("PASS: exact evidence 341 values, 31 distinct dates, 11 tenors, idempotent merge, denied dates/source/method/permission")

# KBNN primary is a separate candidate, not a secondary history ingestion route.
candidate=json.loads((ROOT/"config"/"bond-yield-sources.json").read_text())["primary_candidate"]
assert candidate["method"]=="kbnn_primary_auction_winning"
assert candidate["approved"] is False and candidate["automated_access_approved"] is False
assert candidate["secondary_curve_eligible"] is False
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"audit-kbnn-auction.py"),"--selftest"])
try:
    m.norm.normalize([dict(rows[0],method=candidate["method"])],date(2026,12,20))
except ValueError:
    pass
else:
    raise AssertionError("Primary auction method leaked into secondary curve")
print("PASS: official primary candidate audited separately; cannot enter secondary snapshot")

# Four individually cited public facts, not authorization to add a primary data feed.
# The HTML is intentionally bounded and must match the registry evidence exactly.
from html.parser import HTMLParser
from urllib.parse import urlparse
class ReferenceTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.records=[]
        self.current=None
        self.cells=[]
        self.cell=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="tr" and "data-auction-date" in a:
            self.current={"date":a["data-auction-date"],"tenor_years":int(a["data-tenor-years"]),
                          "rate_pct":float(a["data-rate-pct"]),"winning_volume_billion_vnd":int(a["data-winning-volume"])}
            self.cells=[]
        if self.current is not None:
            if tag=="td":
                self.cell=True
                self.cells.append("")
            if tag=="a":
                assert a["target"]=="_blank" and a["rel"]=="noopener noreferrer"
                self.current["source_url"]=a["href"]
    def handle_data(self,value):
        if self.current is not None and self.cell:
            self.cells[-1]+=value
    def handle_endtag(self,tag):
        if tag=="td": self.cell=False
        if tag=="tr" and self.current is not None:
            r=self.current
            assert self.cells[:4]==[date.fromisoformat(r["date"]).strftime("%d/%m/%Y"),
              str(r["tenor_years"])+" năm",format(r["rate_pct"],".2f").replace(".",",")+"%",
              format(r["winning_volume_billion_vnd"],",d").replace(",",".")]
            self.records.append(r)
            self.current=None

ref=candidate["reference_display"]
assert ref["method"]==candidate["method"] and ref["unit"]=="percent_per_year" and ref["volume_unit"]=="billion_vnd"
expected_facts=[("2025-11-26",10,3.86,6050),("2026-12-09",10,4.33,1000),
                ("2026-12-09",15,4.52,650),("2026-12-16",10,4.33,500)]
assert [(r["date"],r["tenor_years"],r["rate_pct"],r["winning_volume_billion_vnd"]) for r in ref["observations"]]==expected_facts
assert len(ref["observations"])==4 and len({r["date"] for r in ref["observations"]})==3
assert all(r["rate_pct"]>0 and r["winning_volume_billion_vnd"]>0 and
           urlparse(r["source_url"]).netloc=="vst.mof.gov.vn" and
           any(r["source_url"]==a["url"] and r["date"]==a["auction_date"] for a in candidate["verified_examples"])
           for r in ref["observations"])
parser=ReferenceTableParser()
parser.feed((ROOT/"index.html").read_text())
assert parser.records==list(reversed(ref["observations"]))
assert not any(r.get("method")==ref["method"] for r in current.get("bond_yield_history",[]))
print("PASS: four bounded official references, exact dates/units/values/source links, no unawarded or secondary points")
