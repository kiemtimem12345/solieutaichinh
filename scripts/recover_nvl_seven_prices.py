"""Recover seven NVL raw closes; strict symbol/date and two-provider match."""
import concurrent.futures
import datetime
import hashlib
import json
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

DATES = ["2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"]

def retrieve(day, provider):
    dt = datetime.date.fromisoformat(day)
    md = dt.strftime("%m/%d/%Y")
    if provider == "vndirect":
        url = "https://api-finfo.vndirect.com.vn/v4/stock_prices?" + urlencode({"q": f"code:NVL~date:{day}", "size": 10})
    else:
        url = "https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?" + urlencode({"Symbol":"NVL","StartDate":md,"EndDate":md,"PageIndex":1,"PageSize":20})
    result = {"date":day, "provider":provider, "url":url}
    try:
        with urlopen(Request(url, headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"}), timeout=30) as res:
            body=res.read(2000001)
        if len(body)>2000000: raise ValueError("response too large")
        j=json.loads(body, parse_float=Decimal)
        if provider=="vndirect":
            rows=[r for r in j["data"] if r["code"]=="NVL" and r["date"]==day and r["floor"]=="HOSE"]
            field="close"
        else:
            rows=[r for r in j["Data"]["Data"] if r["Symbol"]=="NVL" and r["Ngay"]==dt.strftime("%d/%m/%Y")]
            field="GiaDongCua"
        if len(rows)!=1: raise ValueError("exact date/symbol not unique")
        price=Decimal(str(rows[0][field]))*1000
        if price<=0 or price!=price.to_integral_value(): raise ValueError("invalid VND close")
        result.update(raw_close_vnd=int(price),field=field,sha256=hashlib.sha256(body).hexdigest(),row=rows[0])
    except Exception as e:
        result["error"]=str(e)
    return result

with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    evidence=list(pool.map(lambda x:retrieve(*x), [(d,p) for d in DATES for p in ("vndirect","cafef")]))
results=[]
for day in DATES:
    rows=[r for r in evidence if r["date"]==day]
    prices=[r.get("raw_close_vnd") for r in rows]
    ok=len(prices)==2 and prices[0] is not None and prices[0]==prices[1]
    results.append({"date":day,"status":"two_source_match" if ok else "manual_review","price_vnd":prices[0] if ok else None,"evidence":rows})
Path("nvl-seven-quarter-prices.json").write_text(json.dumps(results,ensure_ascii=False,indent=2,default=str))
print(json.dumps(results,ensure_ascii=False,default=str))
raise SystemExit(0 if all(r["status"]=="two_source_match" for r in results) else 1)
