"""Import locally obtained VBMA table text; output staging CSV, never publish."""
import csv
import re
import sys
from datetime import datetime, date
from pathlib import Path

TENORS = [1,2,3,5,7,10,15,20,30]
def parse(raw, source):
    if not source.startswith("https://vbma.org.vn/"):
        raise ValueError("Expected official VBMA source")
    lines = raw.replace("|"," ").splitlines()
    active = False
    header = False
    rows = []
    for line in lines:
        if re.search(r"VBMA\s+G-BOND\s+YIELD",line,re.I):
            active,header = True,False
            continue
        if not active:
            continue
        if re.findall(r"\b(\d+)Y\b",line) == [str(x) for x in TENORS]:
            header = True
            continue
        if not header:
            continue
        if re.search(r"\b(?:WoW|YoY|Sources?)\b",line,re.I):
            active = False
            continue
        m = re.match(r"\s*(\d{1,2}/\d{1,2}/\d{4})\s+(.*)",line)
        if not m:
            continue
        day = datetime.strptime(m[1],"%d/%m/%Y").date()
        vals = re.findall(r"(-?\d+(?:\.\d+)?)\s*%",m[2])
        if len(vals)!=9:
            raise ValueError("Expected nine explicit percentage values")
        if day > date.today():
            raise ValueError("Future observation")
        if day < date(2025,1,1):
            continue
        for tenor,val in zip(TENORS,vals):
            rows.append(dict(date=day.isoformat(),tenor_years=tenor,yield_pct=val,
                unit="percent_per_year",method="vbma_outright_weekly",source_id="vbma",source_url=source,
                reuse_status="pending",permission_reference=""))
    if not rows:
        raise ValueError("No valid observations")
    return rows

if __name__=="__main__":
    if sys.argv[1:]==["--selftest"]:
        sample="VBMA G-BOND YIELD\nTenor 1Y 2Y 3Y 5Y 7Y 10Y 15Y 20Y 30Y\n3/1/2025 "+" ".join(["2.00%"]*9)+"\nWoW (bps)"
        rows=parse(sample,"https://vbma.org.vn/test")
        assert len(rows)==9 and rows[-1]["tenor_years"]==30
        assert all(r["reuse_status"]=="pending" for r in rows)
        try:
            parse(sample.replace("2.00%","2.00",1),"https://vbma.org.vn/test")
        except ValueError:
            pass
        else:
            raise AssertionError("Missing unit accepted")
        print("Importer tests passed; synthetic fixture only")
    else:
        rows=parse(Path(sys.argv[1]).read_text(encoding="utf-8"),sys.argv[2])
        writer=csv.DictWriter(sys.stdout,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
