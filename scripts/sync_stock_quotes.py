#!/usr/bin/env python3
"""Read-only daily Vietnamese closing prices. Keep audited quarter snapshots untouched."""
import argparse, concurrent.futures, hashlib, json, re
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

VN = ZoneInfo("Asia/Ho_Chi_Minh")
PROVIDERS = ("vndirect", "cafef")

def trading_cutoff(now):
    local=now.astimezone(VN)
    end=local.date() if (local.hour,local.minute)>=(16,15) else local.date()-timedelta(days=1)
    while end.weekday()>=5: end-=timedelta(days=1)
    return end

def source_url(symbol, provider, end):
    if provider=="vndirect":
        return "https://api-finfo.vndirect.com.vn/v4/stock_prices?"+urlencode({"q":"code:"+symbol,"sort":"date:desc","size":15})
    return "https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?"+urlencode({"Symbol":symbol,"StartDate":(end-timedelta(days=14)).strftime("%m/%d/%Y"),"EndDate":end.strftime("%m/%d/%Y"),"PageIndex":1,"PageSize":20})

def as_vnd(value):
    n=Decimal(str(value))*1000
    if not n.is_finite() or n<=0 or n!=n.to_integral_value() or n>10000000: raise ValueError("Invalid raw VND quote")
    return int(n)

def parse_response(body,symbol,provider,end):
    doc=json.loads(body,parse_float=Decimal)
    rows=doc["data"] if provider=="vndirect" else doc["Data"]["Data"]
    if not isinstance(rows,list): raise ValueError("Invalid rows")
    parsed={}
    for row in rows:
        if provider=="vndirect":
            if row.get("code")!=symbol: raise ValueError("Unexpected symbol")
            if row.get("floor") not in ("HOSE","HNX","UPCOM"): raise ValueError("Unexpected floor")
            when=date.fromisoformat(row["date"])
            fields=("close","open","high","low")
        else:
            if row.get("Symbol")!=symbol: raise ValueError("Unexpected symbol")
            when=datetime.strptime(row["Ngay"],"%d/%m/%Y").date()
            fields=("GiaDongCua","GiaMoCua","GiaCaoNhat","GiaThapNhat")
        if when>end or when<end-timedelta(days=14) or when.weekday()>=5: continue
        close=as_vnd(row[fields[0]])
        prices={"close_vnd":close}
        for field,key in zip(fields[1:],("open_vnd","high_vnd","low_vnd")):
            if row.get(field) is not None:
                try: prices[key]=as_vnd(row[field])
                except (ValueError,ArithmeticError): pass
        if "low_vnd" in prices and "high_vnd" in prices and not prices["low_vnd"]<=close<=prices["high_vnd"]: raise ValueError("Inconsistent OHLC")
        d=when.isoformat()
        if d in parsed and parsed[d]!=prices: raise ValueError("Conflicting duplicate day")
        parsed[d]=prices
    return parsed

def retrieve(symbol,provider,end):
    url=source_url(symbol,provider,end)
    try:
        req=Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"})
        with urlopen(req,timeout=20) as resp:
            if urlsplit(resp.url).scheme!="https" or urlsplit(resp.url).hostname not in ("api-finfo.vndirect.com.vn","cafef.vn","www.cafef.vn"): raise ValueError("Unexpected redirect")
            body=resp.read(1000001)
        if len(body)>1000000: raise ValueError("Response too large")
        return {"provider":provider,"url":url,"sha256":hashlib.sha256(body).hexdigest(),"quotes":parse_response(body,symbol,provider,end)}
    except Exception as exc:
        return {"provider":provider,"url":url,"error":str(exc)[:180],"quotes":{}}

def verified(symbol, results, end):
    a,b=results
    if not a["quotes"] or not b["quotes"]: return None
    day=max(a["quotes"])
    # Do not silently fall back to an older common day if one provider has a newer day.
    if day!=max(b["quotes"]):return None
    if date.fromisoformat(day)>end or (end-date.fromisoformat(day)).days>7:return None
    av,bv=a["quotes"][day],b["quotes"][day]
    if av["close_vnd"] != bv["close_vnd"]:return None
    # Where both providers have an OHLC field, require agreement; price-only
    # publication deliberately does not infer exchange/lot volume or adjusted prices.
    if any(av[k]!=bv[k] for k in av.keys()&bv.keys()):return None
    def evidence(src,price):return {"provider":src["provider"],"url":src["url"],"sha256":src["sha256"],"close_vnd":price}
    row={"symbol":symbol,"date":day,"close_vnd":av["close_vnd"],"unit":"VND/cp","kind":"unadjusted_close","verification":"two_source_match","sources":[evidence(a,av["close_vnd"]),evidence(b,bv["close_vnd"])]}
    for key in ("open_vnd","high_vnd","low_vnd"):
        if key in av and key in bv:
            row[key]=av[key]
            for src in row["sources"]:src[key]=av[key]
    # Compare raw closing prices of the immediately preceding observed session.
    # Not exchange reference-price return (corporate actions may differ).
    prev_a=max((d for d in a["quotes"] if d<day),default=None)
    prev_b=max((d for d in b["quotes"] if d<day),default=None)
    if prev_a and prev_a==prev_b and a["quotes"][prev_a]["close_vnd"]==b["quotes"][prev_b]["close_vnd"]:
        previous=a["quotes"][prev_a]["close_vnd"]
        delta=row["close_vnd"]-previous
        row.update(previous_date=prev_a,previous_close_vnd=previous,change_vnd=delta,
                   change_pct=round(delta/previous*100,4),change_basis="unadjusted_previous_session_close")
        for src in row["sources"]:src.update(previous_date=prev_a,previous_close_vnd=previous)
    return row

def validate_snapshot(doc,symbols,end):
    if doc.get("schema_version")!=1 or not isinstance(doc.get("quotes"),dict) or set(doc["quotes"])-set(symbols):raise ValueError("Invalid snapshot schema or symbols")
    for symbol,row in doc["quotes"].items():
        if row.get("symbol")!=symbol or row.get("unit")!="VND/cp" or row.get("kind")!="unadjusted_close" or type(row.get("close_vnd"))!=int or not 0<row["close_vnd"]<=10000000:raise ValueError("Invalid quote")
        when=date.fromisoformat(row["date"])
        if when>end or when.weekday()>=5: raise ValueError("Unexpected quote date")
        src=row.get("sources",[])
        if row.get("verification")!="two_source_match" or len(src)!=2 or {s["provider"] for s in src}!=set(PROVIDERS) or any(s.get("close_vnd")!=row["close_vnd"] or not re.fullmatch(r"[a-f0-9]{64}",s.get("sha256","")) or urlsplit(s.get("url","")).scheme!="https" or urlsplit(s.get("url","")).hostname not in (("api-finfo.vndirect.com.vn",) if s["provider"]=="vndirect" else ("cafef.vn","www.cafef.vn")) for s in src):raise ValueError("Insufficient independent evidence")
        for key in ("open_vnd","high_vnd","low_vnd"):
            if key in row and (type(row[key])!=int or not 0<row[key]<=10000000 or any(e.get(key)!=row[key] for e in src)):
                raise ValueError("OHLC not independently verified")
        if "low_vnd" in row and "high_vnd" in row and any(not row["low_vnd"]<=row[k]<=row["high_vnd"] for k in ("open_vnd","close_vnd") if k in row):
            raise ValueError("Inconsistent OHLC")
        change_keys={"previous_date","previous_close_vnd","change_vnd","change_pct","change_basis"}
        if row.keys()&change_keys:
            if not change_keys<=row.keys(): raise ValueError("Incomplete prior-session comparison")
            prev=date.fromisoformat(row["previous_date"])
            close=row["previous_close_vnd"]
            if (not 0<(when-prev).days<=14 or prev.weekday()>=5 or type(close)!=int or not 0<close<=10000000
                or type(row["change_vnd"])!=int or type(row["change_pct"]) not in (int,float)
                or row["change_vnd"]!=row["close_vnd"]-close
                or row["change_pct"]!=round(row["change_vnd"]/close*100,4)
                or row["change_basis"]!="unadjusted_previous_session_close"
                or any(e.get("previous_date")!=row["previous_date"] or e.get("previous_close_vnd")!=close for e in src)):
                raise ValueError("Invalid previous-session comparison")
    for symbol,event in doc.get("capital_events",{}).items():
        if (symbol not in symbols or event.get("symbol")!=symbol or date.fromisoformat(event["event_date"])>end or
            event.get("verification")!="issuer_confirmed_allocation_registration_unverified" or
            not re.fullmatch(r"20\d\d-Q[1-4]",event.get("report_period","")) or
            any(type(event.get(k))!=int or event[k]<=0 for k in ("before_shares","allocated_shares","after_shares")) or
            event["before_shares"]+event["allocated_shares"]!=event["after_shares"] or
            urlsplit(event.get("source_url","")).hostname!="staticfile.hsx.vn" or urlsplit(event.get("source_url","")).scheme!="https"):
            raise ValueError("Invalid capital event")
    return doc

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",default="data/stock-quotes.json")
    p.add_argument("--output",required=True)
    args=p.parse_args()
    now=datetime.now(VN);end=trading_cutoff(now)
    symbols=sorted(x.stem.removeprefix("financials-") for x in Path("data").glob("financials-*.json"))
    if len(symbols)!=32:raise ValueError("Unexpected ticker universe")
    prior=Path(args.input)
    old=validate_snapshot(json.loads(prior.read_text()) if prior.exists() else {"schema_version":1,"quotes":{}},symbols,end)
    quotes=dict(old["quotes"])
    tasks=[(s,p,end) for s in symbols for p in PROVIDERS]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        found=list(pool.map(lambda x:retrieve(*x),tasks))
    failed=[]
    for i,symbol in enumerate(symbols):
        rs=found[2*i:2*i+2];row=verified(symbol,rs,end)
        if row is None:
            failed.append(symbol)
            print("UNVERIFIED",symbol,json.dumps([{"provider":r["provider"],"error":r.get("error"),"latest":max(r["quotes"],default=None),"last":r["quotes"].get(max(r["quotes"],default=""))} for r in rs],ensure_ascii=False))
            continue
        previous=quotes.get(symbol)
        if previous:
            if row["date"]<previous["date"]:continue
            if row["date"]==previous["date"]:
                # Allow only missing-field enrichment with independently verified
                # same-day raw prices; never revise an already published value.
                keys=("close_vnd","open_vnd","high_vnd","low_vnd","previous_date","previous_close_vnd","change_vnd","change_pct","change_basis")
                if any(k in previous and previous[k]!=row.get(k) for k in keys):continue
                if not any(k in row and k not in previous for k in keys):continue
        quotes[symbol]=row
        print("QUOTE",json.dumps(row,ensure_ascii=False,separators=(",",":")))
    doc=old if quotes==old["quotes"] else {**old,"schema_version":1,"fetched_at":now.isoformat(),"quotes":quotes}
    validate_snapshot(doc,symbols,end)
    out=Path(args.output);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n")
    print("SUMMARY",json.dumps({"cutoff":end.isoformat(),"verified":len(quotes),"latest_session":sum(r["date"]==end.isoformat() for r in quotes.values()),"unverified":failed}))
if __name__=="__main__":main()

