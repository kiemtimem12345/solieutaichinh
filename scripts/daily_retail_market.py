#!/usr/bin/env python3
"""Append reviewed public retail quotes, preserving time/scope and existing market series."""
import argparse
import copy
import json
import math
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

VN=ZoneInfo("Asia/Ho_Chi_Minh")
HOSTS={
    "lpg_domestic":{"pgas.com.vn","www.pgas.com.vn","saigonpetro.com.vn","www.saigonpetro.com.vn","pvgas.com.vn","www.pvgas.com.vn","vietnambiz.vn"},
    "gold_domestic":{"sjc.com.vn","www.sjc.com.vn","pnj.com.vn","www.pnj.com.vn","doji.vn","www.doji.vn","giavang.doji.vn","btmc.vn","www.btmc.vn","vtcnews.vn","baolamdong.vn","thitruongtaichinhtiente.vn"},
    "gold_global":{"thitruongtaichinhtiente.vn","baolamdong.vn","vtcnews.vn"},
}
UNITS={"lpg_domestic":"VND/bình","gold_domestic":"VND/lượng","gold_global":"USD/oz troy"}
IDENTITY=("market","brand","product","region","unit","period")

def key(r):return (r["id"],r.get("observedAt") or r["date"])
def validate_row(r,now):
    if not isinstance(r,dict) or not re.fullmatch(r"[a-z0-9-]{3,90}",r.get("id","")):raise ValueError("Invalid retail id")
    market=r.get("market")
    if market not in HOSTS or r.get("unit")!=UNITS[market]:raise ValueError("Invalid market/unit")
    for field in ("brand","product","region","source","evidenceLocator"):
        if not isinstance(r.get(field),str) or not r[field].strip():raise ValueError("Missing "+field)
    url=urlsplit(r.get("sourceUrl",""))
    if url.scheme!="https" or url.hostname not in HOSTS[market] or url.username or url.password:raise ValueError("Unapproved URL")
    if r.get("sourceKind") not in ("issuer_public_quote","bounded_public_report_reviewed"):raise ValueError("Unreviewed source")
    if r.get("isRealtime") is not False:raise ValueError("Snapshot must not be labeled realtime")
    d=date.fromisoformat(r["date"]);review=date.fromisoformat(r["reviewedOn"])
    if not d<=review<=now.date():raise ValueError("Future/unreviewed date")
    if r.get("period")=="month":
        if market!="lpg_domestic" or d.day!=1 or "observedAt" in r:raise ValueError("Invalid monthly quotation")
    elif r.get("period")=="day":
        if "observedAt" not in r:raise ValueError("Missing source quote timestamp")
        stamp=datetime.fromisoformat(r["observedAt"])
        if stamp.tzinfo is None or stamp.astimezone(VN).date()!=d or stamp>now:raise ValueError("Invalid quote timestamp")
    else:raise ValueError("Invalid period")
    if market=="gold_domestic":
        if any(type(r.get(k))!=int or not 1000000<=r[k]<=500000000 for k in ("buy","sell")) or r["buy"]>r["sell"] or "value" in r:raise ValueError("Invalid linked buy/sell prices")
    else:
        v=r.get("value")
        if type(v) not in (int,float) or not math.isfinite(v) or not 0<v<10000000 or any(k in r for k in ("buy","sell")):raise ValueError("Invalid single quote")
        if market=="lpg_domestic" and (type(v)!=int or r.get("weightKg") not in (12,45,48)):raise ValueError("Unknown LPG cylinder")
        if market=="gold_global" and (r["product"]!="XAU/USD giao ngay" or r["period"]!="day"):raise ValueError("Not a spot quote")
    return r

def validate(rows,now):
    if not isinstance(rows,list):raise ValueError("Invalid retail quote array")
    seen={};ids={}
    for row in rows:
        validate_row(row,now)
        k=key(row)
        if k in seen:raise ValueError("Duplicate observation")
        ident=tuple(row.get(x) for x in IDENTITY)+(row.get("weightKg"),)
        if row["id"] in ids and ids[row["id"]]!=ident:raise ValueError("Definition drift")
        seen[k]=row;ids[row["id"]]=ident
    return rows

def stage(doc,facts,now):
    old=validate(doc.get("retailQuotes",[]),now)
    validate(facts,now)
    output=copy.deepcopy(doc);rows=output.setdefault("retailQuotes",[])
    current={key(r):r for r in old};latest={}
    for r in old:latest[r["id"]]=max(latest.get(r["id"],""),key(r)[1])
    added=0
    for r in sorted(facts,key=key):
        k=key(r)
        if k in current:
            # Existing provenance is immutable; no same-time value revision.
            if any(r.get(f)!=current[k].get(f) for f in IDENTITY+("buy","sell","value","weightKg")):raise ValueError("Conflicting same timestamp")
            continue
        if k[1]<=latest.get(r["id"],""):raise ValueError("Historical backfill requires explicit review")
        rows.append(copy.deepcopy(r));latest[r["id"]]=k[1];added+=1
    validate(rows,now)
    return output,added

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input",type=Path,default=Path("data/market-prices.json"))
    p.add_argument("--evidence",type=Path)
    p.add_argument("--output",type=Path)
    args=p.parse_args();now=datetime.now(VN)
    doc=json.loads(args.input.read_text())
    if not args.evidence:
        print("PASS retail quote validation:",len(validate(doc.get("retailQuotes",[]),now)));return
    if args.output is None or args.output.exists() or args.output.resolve().is_relative_to(Path("data").resolve()):p.error("Candidate output must be new and outside data/")
    facts=json.loads(args.evidence.read_text());out,n=stage(doc,facts,now)
    if n:
        args.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
    print("RETAIL_NEW",n)

if __name__=="__main__":main()
