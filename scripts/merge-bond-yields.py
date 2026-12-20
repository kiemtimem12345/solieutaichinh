"""Merge approved staged CSV into category-data.json; no network or implicit publication.
Default dry run prints coverage; --write emits an atomic same-repository candidate for PR.
"""
import argparse
import csv
import importlib.util
import json
import os
import sys
import tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location("normalize",Path(__file__).with_name("normalize-bond-yields.py"))
norm=importlib.util.module_from_spec(spec)
spec.loader.exec_module(norm)

def merge(snapshot, incoming, today=None, registry=None):
    if not isinstance(snapshot.get("data"),list):
        raise ValueError("Invalid category snapshot")
    old=snapshot.get("bond_yield_history",[])
    if not isinstance(old,list):
        raise ValueError("Invalid prior bond history")
    combined=norm.normalize(old+list(incoming),today,registry)
    return dict(snapshot,bond_yield_history=combined)

def report(snapshot):
    rows=snapshot["bond_yield_history"]
    return {method:{"observations":len(r),"first":min((x["date"] for x in r),default=None),
                    "latest":max((x["date"] for x in r),default=None),
                    "missing_tenor_months":sorted(tenors-{x["tenor_months"] for x in r})}
            for method,tenors in norm.METHOD_TENORS.items() for r in [[x for x in rows if x["method"]==method]]}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("csv",type=Path)
    p.add_argument("--snapshot",type=Path,default=norm.ROOT/"data"/"category-data.json")
    p.add_argument("--write",action="store_true")
    args=p.parse_args()
    before=json.loads(args.snapshot.read_text(encoding="utf-8-sig"))
    with args.csv.open(encoding="utf-8-sig",newline="") as f:
        rows=list(csv.DictReader(f))
    if not rows:
        raise ValueError("Empty import; preserve the existing snapshot")
    result=merge(before,rows)
    print(json.dumps(report(result),ensure_ascii=False,indent=2))
    if args.write and result!=before:
        with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=args.snapshot.parent,delete=False) as f:
            temp=Path(f.name)
            json.dump(result,f,ensure_ascii=False,indent=2,allow_nan=False)
            f.write("\n")
        try:
            os.replace(temp,args.snapshot)
        finally:
            temp.unlink(missing_ok=True)
        print("Candidate written locally; commit only through verified PR.")
    else:
        print("No snapshot changed.")

if __name__=="__main__":
    try:
        main()
    except (ValueError,OSError,TypeError,KeyError) as e:
        sys.exit("FAIL: "+str(e))
