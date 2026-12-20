"""Normalize approved bond observations from local CSV; never fetch or publish."""
import csv
import json
import sys
from datetime import date
from decimal import Decimal
from pathlib import Path

TENORS = {1,2,3,5,7,10,15,20,30}
METHODS = {"vbma_outright_weekly", "hnx_annual_spot_daily"}

def normalize(rows, today=None):
    today = today or date.today()
    result = {}
    for row in rows:
        day = date.fromisoformat(row["date"])
        if not date(2025,1,1) <= day <= today:
            raise ValueError("Observation outside scope")
        tenor = int(row["tenor_years"])
        method = row["method"]
        if tenor not in TENORS or method not in METHODS:
            raise ValueError("Unknown tenor or method")
        value = Decimal(row["yield_pct"])
        if not value.is_finite() or not Decimal("-10") <= value <= Decimal("100"):
            raise ValueError("Invalid yield")
        if row["unit"] != "percent_per_year":
            raise ValueError("Wrong unit")
        if not row["source_url"].startswith("https://"):
            raise ValueError("Missing HTTPS source")
        if row.get("reuse_status") != "approved" or not row.get("permission_reference","").strip():
            raise ValueError("Publication permission not documented")
        key = (method, day.isoformat(), tenor)
        item = dict(row, date=day.isoformat(), tenor_years=tenor, yield_pct=float(value))
        if key in result and result[key] != item:
            raise ValueError("Conflicting observation")
        result[key] = item
    return [result[k] for k in sorted(result)]

def selftest():
    row = dict(date="2025-01-03", tenor_years="10", method="vbma_outright_weekly",
               yield_pct="2.97", unit="percent_per_year", source_url="https://example.invalid/test",
               reuse_status="approved", permission_reference="synthetic test only")
    assert len(normalize([row,row])) == 1
    assert normalize([row])[0]["yield_pct"] == 2.97
    assert len(normalize([row,dict(row,method="hnx_annual_spot_daily")])) == 2
    for patch in [dict(date="2099-01-01"),dict(date="2024-12-31"),dict(yield_pct="NaN"),
                  dict(unit="bps"),dict(tenor_years="4"),dict(reuse_status="pending"),
                  dict(permission_reference=""),dict(method="auction"),dict(source_url="")]:
        try:
            normalize([dict(row,**patch)])
        except ValueError:
            continue
        raise AssertionError(patch)
    try:
        normalize([row,dict(row,yield_pct="3.00")])
    except ValueError:
        pass
    else:
        raise AssertionError("Conflict accepted")
    print("Offline normalization self-tests passed; no publication")

if __name__ == "__main__":
    if sys.argv[1:] == ["--selftest"]:
        selftest()
    else:
        with Path(sys.argv[1]).open(encoding="utf-8-sig",newline="") as f:
            records = normalize(csv.DictReader(f))
        print(json.dumps(records,ensure_ascii=False,indent=2,allow_nan=False))
