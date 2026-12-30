#!/usr/bin/env python3
"""Bounded read-only candidate for unadjusted daily OHLC and matched-trade volume.
Never publish one-source values, inferred volume, or rewrite accepted prices.
"""
import argparse, base64, concurrent.futures, gzip, hashlib, json, re
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from sync_stock_quotes import as_vnd, trading_cutoff, VN, PROVIDERS

FIRST = date(2025, 1, 1)
SOURCE = "VNDIRECT và CafeF · đối chiếu từng phiên; KL khớp lệnh khi hai nguồn trùng"
HOSTS = {"vndirect": {"api-finfo.vndirect.com.vn"}, "cafef": {"cafef.vn", "www.cafef.vn"}}

def number(v):
    try:
        n = Decimal(str(v).replace(",", ""))
        if n.is_finite() and 0 <= n <= 10**11 and n == n.to_integral_value():
            return int(n)
    except (ArithmeticError, ValueError):
        pass
    return None

def parse(body, symbol, provider, start, end):
    doc = json.loads(body, parse_float=Decimal)
    rows = doc["data"] if provider == "vndirect" else doc["Data"]["Data"]
    if not isinstance(rows, list): raise ValueError("invalid rows")
    result = {}
    for r in rows:
        if provider == "vndirect":
            if r.get("code") != symbol or r.get("floor") not in ("HOSE","HNX","UPCOM"): raise ValueError("invalid ticker/floor")
            when = date.fromisoformat(r["date"])
            keys = ["open","high","low","close"]
            volume = number(r.get("nmVolume"))
        else:
            if r.get("Symbol") != symbol: raise ValueError("invalid ticker")
            when = datetime.strptime(r["Ngay"], "%d/%m/%Y").date()
            keys = ["GiaMoCua","GiaCaoNhat","GiaThapNhat","GiaDongCua"]
            volume = number(r.get("KhoiLuongKhopLenh", r.get("KLKhopLenh")))
        if not start <= when <= end or when.weekday() >= 5: continue
        try:
            o,h,l,c = (as_vnd(r[k]) for k in keys)
        except (KeyError, ValueError, ArithmeticError): continue
        if not l <= min(o,c) <= max(o,c) <= h: continue
        v = [o,h,l,c,volume]
        day = when.isoformat()
        if day in result and result[day] != v: raise ValueError("conflicting duplicate")
        result[day] = v
    return result, len(rows), sorted(rows[0]) if rows else []

def retrieve(symbol, provider, start, end):
    if provider == "cafef" and start.year < end.year:
        boundary = date(start.year,12,31)
        a,ae,ax = retrieve(symbol,provider,start,boundary)
        b,be,bx = retrieve(symbol,provider,boundary+timedelta(days=1),end)
        return {**a,**b},ae+be,ax or bx
    accepted, evidence = {}, []
    try:
        for page in range(1, 21):
            if provider == "vndirect":
                url = "https://api-finfo.vndirect.com.vn/v4/stock_prices?" + urlencode({"q":f"code:{symbol}","sort":"date:desc","size":500,"page":page})
            else:
                url = "https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?" + urlencode({"Symbol":symbol,"StartDate":start.strftime("%m/%d/%Y"),"EndDate":end.strftime("%m/%d/%Y"),"PageIndex":page,"PageSize":30})
            req = Request(url, headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"})
            with urlopen(req,timeout=40) as resp:
                p = urlsplit(resp.url)
                if p.scheme != "https" or p.hostname not in HOSTS[provider]: raise ValueError("unapproved redirect")
                body = resp.read(2_000_001)
            if len(body)>2_000_000: raise ValueError("oversize")
            rows,n,fields = parse(body,symbol,provider,start,end)
            evidence.append({"provider":provider,"url":url,"sha256":hashlib.sha256(body).hexdigest(),"rows":len(rows),"first":min(rows,default=None),"last":max(rows,default=None)})
            if any(d in accepted and accepted[d] != v for d,v in rows.items()): raise ValueError("cross-page conflicting observation")
            fresh = set(rows)-set(accepted)
            accepted.update(rows)
            if not fresh or min(accepted,default=end.isoformat())<=start.isoformat() or n==0: break
            # VNDIRECT requested 500 rows. CafeF may cap page size; advance
            # only when a response fills a plausible page and adds observations.
            if n < 30 or (provider=="vndirect" and n<500): break
        return accepted,evidence,None
    except Exception as exc:
        return {},[],str(exc)[:160]

def reconcile(a,b):
    matched = []
    for d in sorted(a.keys() & b.keys()):
        av,bv=a[d],b[d]
        if av[:4]!=bv[:4]: continue
        o,h,l,c=av[:4]
        matched.append({"date":d,"open":o,"high":h,"low":l,"close":c,"volume":av[4] if av[4] is not None and av[4]==bv[4] else None})
    return matched

def validate(doc,symbol,end):
    if (doc.get("symbol")!=symbol or doc.get("price_unit")!="VND" or doc.get("adjustment")!="unadjusted" or doc.get("verification")!="two_source_match" or doc.get("test_fixture") or not isinstance(doc.get("bars"),list)): raise ValueError("metadata")
    dates=[]
    for r in doc["bars"]:
        d=date.fromisoformat(r["date"])
        o,h,l,c=(r[k] for k in ("open","high","low","close"))
        if not FIRST<=d<=end or d.weekday()>=5 or dates and d<=dates[-1] or not all(type(x)==int and 0<x<=10_000_000 for x in (o,h,l,c)) or not l<=min(o,c)<=max(o,c)<=h: raise ValueError("invalid candle")
        if r["volume"] is not None and (type(r["volume"])!=int or not 0<=r["volume"]<=10**11): raise ValueError("invalid volume")
        dates.append(d)
    evidence=doc.get("evidence",[])
    if not evidence or {v["provider"] for v in evidence}!=set(PROVIDERS):raise ValueError("missing evidence")
    for e in evidence:
        p=urlsplit(e["url"])
        if p.scheme!="https" or p.hostname not in HOSTS[e["provider"]] or not re.fullmatch("[a-f0-9]{64}",e["sha256"]): raise ValueError("bad evidence")
    return doc

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output",required=True)
    p.add_argument("--prior",default="data/ohlcv")
    args=p.parse_args()
    end=trading_cutoff(datetime.now(VN))
    syms=sorted(x.stem.removeprefix("financials-") for x in Path("data").glob("financials-*.json"))
    if len(syms)!=32: raise ValueError("unexpected universe")
    end=date(2025,12,29)
    syms=["ACB","BID","DPG","FPT","VCB","VCI","VDS"]
    out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
    jobs=[]; old={}
    for s in syms:
        prior=Path(args.prior)/(s+".json")
        if prior.exists(): old[s]=validate(json.loads(prior.read_text()),s,end)
        start=FIRST if s not in old or not old[s]["bars"] else max(FIRST,date.fromisoformat(old[s]["bars"][-1]["date"])-timedelta(days=14))
        jobs.extend((s,provider,start,end) for provider in PROVIDERS)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=list(pool.map(lambda x:retrieve(*x),jobs))
    summary={}
    for i,s in enumerate(syms):
        a,ae,ax=results[i*2];b,be,bx=results[i*2+1]
        matched=reconcile(a,b); previous=old.get(s)
        by_date={r["date"]:r for r in previous["bars"]} if previous else {}
        accepted=0
        for r in matched:
            prior=by_date.get(r["date"])
            if prior and (any(prior[k]!=r[k] for k in ("open","high","low","close")) or prior["volume"] is not None and r["volume"]!=prior["volume"]):continue
            if prior==r:continue
            by_date[r["date"]]=r;accepted+=1
        candles=sorted(by_date.values(),key=lambda r:r["date"])
        summary[s]={"a":len(a),"b":len(b),"matched":len(matched),"published_candidate":len(candles),"volume":sum(r["volume"] is not None for r in candles),"first":candles[0]["date"] if candles else None,"last":candles[-1]["date"] if candles else None,"errors":[e for e in [ax,bx] if e]}
        print("COVERAGE",s,json.dumps(summary[s],separators=(",",":")),flush=True)
        if not candles:continue
        doc=previous if not accepted and previous else {"schema_version":1,"symbol":s,"price_unit":"VND","adjustment":"unadjusted","verification":"two_source_match","source":SOURCE,"evidence":(previous["evidence"] if previous else [])+ae+be,"bars":candles}
        validate(doc,s,end)
        payload=json.dumps(doc,ensure_ascii=False,separators=(",",":")).encode()+b"\n"
        (out/(s+".json")).write_bytes(payload)
        # Bounded compressed data allows audit recovery if the artifact connector
        # is unavailable; source observations only, never secrets.
        print("OHLCV_CHUNK",s,base64.b64encode(gzip.compress(payload,mtime=0)).decode(),flush=True)
    (out/"coverage.txt").write_text(json.dumps(summary,indent=2)+"\n")
    print("SUMMARY",sum(v["published_candidate"]>0 for v in summary.values()),"/",len(syms),"symbols",flush=True)
if __name__=="__main__":main()
