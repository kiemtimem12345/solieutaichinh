"""Read-only NLG exact-date raw closing prices and original B01/ownership evidence."""
import concurrent.futures as cf
from pathlib import Path
import hashlib, json, re, urllib.request
from urllib.parse import urlencode
OUT=Path("/tmp/nlg-pb-evidence"); OUT.mkdir(exist_ok=True)
DATES={"2025-Q1":"2025-03-31","2025-Q2":"2025-06-30","2025-Q3":"2025-09-30","2025-Q4":"2025-12-31","2026-Q1":"2026-03-31","2026-Q2":"2026-06-30","2026-Q3":"2026-09-30"}
def get(url,limit,timeout=35):
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=timeout) as r:
        data=r.read(limit+1)
        if len(data)>limit: raise ValueError("response too large")
        return data
def digest(b):return hashlib.sha256(b).hexdigest()
def prices(item):
    period,date=item
    y,m,d=date.split("-"); us=f"{m}/{d}/{y}"; vn=f"{d}/{m}/{y}"
    sources={"vndirect":"https://api-finfo.vndirect.com.vn/v4/stock_prices?"+urlencode({"q":"code:NLG~date:"+date,"size":10}),"cafef":"https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?"+urlencode({"Symbol":"NLG","StartDate":us,"EndDate":us,"PageIndex":1,"PageSize":20})}
    result={"period":period,"date":date,"sources":{}}
    for key,url in sources.items():
        evidence={"url":url}
        try:
            b=get(url,2_000_000,25); data=json.loads(b)
            if key=="vndirect":
                matches=[x for x in data["data"] if x["code"]=="NLG" and x["date"]==date]
                assert len(matches)==1
                row=matches[0]; raw=row["close"]; adj=row["adClose"]; volume=row["nmVolume"]
            else:
                matches=[x for x in data["Data"]["Data"] if x["Symbol"]=="NLG" and x["Ngay"]==vn]
                assert len(matches)==1
                row=matches[0]; raw=row["GiaDongCua"]; adj=row["GiaDieuChinh"]; volume=row["KhoiLuongKhopLenh"]
            evidence.update(sha256=digest(b),raw_thousand_vnd=raw,adjusted_thousand_vnd=adj,volume=volume,row=row)
        except Exception as exc:evidence["error"]=str(exc)
        result["sources"][key]=evidence
    a,b=result["sources"].values()
    result["price_match"]=("raw_thousand_vnd" in a and "raw_thousand_vnd" in b and a["raw_thousand_vnd"]==b["raw_thousand_vnd"])
    result["volume_match"]=("volume" in a and "volume" in b and a["volume"]==b["volume"])
    if "volume" in a and "volume" in b:
        result["volume_difference"]=a["volume"]-b["volume"]
        result["volume_status"]="matched" if result["volume_match"] else "unresolved_not_used_for_pb"
    if result["price_match"]:result["price_vnd"]=round(a["raw_thousand_vnd"]*1000)
    return result
# Quotes only: keep separate from large signed PDF retrieval.
with cf.ThreadPoolExecutor(max_workers=5) as pool:
    pp=list(pool.map(prices,DATES.items()))
(OUT/"prices.json").write_text(json.dumps(pp,ensure_ascii=False,indent=2))
for p in pp:print("PRICE",json.dumps(p,ensure_ascii=False),flush=True)
assert len(pp)==7 and all(p["price_match"] for p in pp)
