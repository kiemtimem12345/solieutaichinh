"""Audit weekly staging coverage; absent weeks are candidates, not fabricated data."""
import csv
import json
import sys
from datetime import date, timedelta

TENORS={1,2,3,5,7,10,15,20,30}
def audit(rows, end):
    start=date(2025,1,1)
    if end<start or end>date.today():
        raise ValueError("Invalid audit end")
    weeks={}
    for r in rows:
        if r["method"]!="vbma_outright_weekly":
            continue
        d=date.fromisoformat(r["date"])
        months=int(r["tenor_months"]) if r.get("tenor_months") not in (None,"") else int(r["tenor_years"])*12
        if months%12: raise ValueError("Weekly tenor must be whole years")
        t=months//12
        if not start<=d<=end or t not in TENORS:
            raise ValueError("Invalid observation")
        monday=d-timedelta(days=d.weekday())
        weeks.setdefault(monday,{}).setdefault(d,set()).add(t)
    out=[]
    w=start-timedelta(days=start.weekday())
    while w+timedelta(days=6)<=end:
        dates=weeks.get(w,{})
        out.append({"week_start":w.isoformat(),"observations":[
            {"date":d.isoformat(),"missing_tenors":sorted(TENORS-ts)}
            for d,ts in sorted(dates.items())],
            "status":"complete" if any(ts==TENORS for ts in dates.values()) else
            "partial" if dates else "missing_candidate"})
        w+=timedelta(days=7)
    return out

if __name__=="__main__":
    if sys.argv[1:]==["--selftest"]:
        rows=[dict(method="vbma_outright_weekly",date="2025-01-03",tenor_years=t) for t in TENORS]
        a=audit(rows,date(2025,1,12))
        assert [r["status"] for r in a]==["complete","missing_candidate"]
        assert audit(rows[:1],date(2025,1,5))[0]["status"]=="partial"
        assert audit([],date(2025,1,4))==[]
        print("Coverage tests passed; missing candidates include holidays")
    else:
        with open(sys.argv[1],encoding="utf-8-sig",newline="") as f:
            print(json.dumps(audit(csv.DictReader(f),date.fromisoformat(sys.argv[2])),indent=2))
