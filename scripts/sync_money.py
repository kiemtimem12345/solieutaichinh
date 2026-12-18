#!/usr/bin/env python3
"""Guarded collection of monetary observations from explicitly authorized feeds."""
import argparse
import copy
import json
import math
import os
import re
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ICT = timezone(timedelta(hours=7))
NCB = "https://www.ncb-bank.vn/vi/ty-gia-tien-te"
FILES = ("category-data.json", "financial-rates.json", "currency-rates.json", "omo-latest.json", "policy-rates.json", "credit-growth.json")
CATEGORIES = {"credit-balance", "credit-growth", "m2", "household-deposits", "corporate-deposits", "deposit-mb-12m", "omo-buy-total", "omo-net-outstanding", "lending-rate", "black-market-usd-buy", "remittance-hcm", "bop-current-capital", "bop-financial", "bop-overall"}
CURRENCIES = {"USD","EUR","GBP","JPY","CHF","CAD","AUD","SGD","KRW","THB"}
SOURCE_HOSTS = {"www.ncb-bank.vn", "ncb-bank.vn", "sbv.gov.vn", "www.sbv.gov.vn", "dulieukinhte.com", "www.dulieukinhte.com", "www.vietcombank.com.vn", "www.mbbank.com.vn", "mbbank.com.vn", "chinhphu.vn", "tphcm.chinhphu.vn", "www.vietnam.vn"}

def iso_date(s, today):
    if not isinstance(s,str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",s):
        raise ValueError("Invalid date")
    d=date.fromisoformat(s)
    if d>today:
        raise ValueError("Future observation")
    return d

def numeric(value):
    if isinstance(value,bool) or not isinstance(value,(float,int)) or not math.isfinite(value):
        raise ValueError("Non-numeric or non-finite value")
    return value

def https_url(url, hosts):
    p=urlsplit(url)
    if p.scheme!="https" or p.hostname not in hosts or p.username or p.password or p.port not in (None,443):
        raise ValueError("Unapproved source URL")
    return url

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        raise ValueError("Source redirect refused")

def retrieve(url, accept, token=None):
    p=urlsplit(url)
    https_url(url,{p.hostname} if p.hostname else set())
    headers={"Accept":accept,"User-Agent":"solieutaichinh-money-sync/1.0"}
    if token:
        headers["Authorization"]="Bearer "+token
    with build_opener(NoRedirect()).open(Request(url,headers=headers), timeout=30) as response:
        raw=response.read(2_000_001)
        if len(raw)>2_000_000:
            raise ValueError("Response too large")
        return raw.decode(response.headers.get_content_charset() or "utf-8")

class TableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=[]; self.text=[]; self.row=None; self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=="tr": self.row=[]; self.cell=None
        elif tag in ("td","th") and self.row is not None: self.cell=[]
    def handle_data(self,data):
        self.text.append(data)
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ("td","th") and self.row is not None and self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split())); self.cell=None
        elif tag=="tr" and self.row is not None:
            self.rows.append(self.row); self.row=None; self.cell=None

def vn_number(s):
    if not re.fullmatch(r"(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?",s.strip()):
        raise ValueError("Unknown number format")
    return float(s.strip().replace(".","").replace(",","."))

def parse_ncb(html,today):
    p=TableParser(); p.feed(html)
    text=" ".join(" ".join(p.text).split())
    dates=re.findall(r"Hiệu lực từ\s*:\s*Ngày\s*(\d{2})-(\d{2})-(\d{4})",text,re.I)
    if len(set(dates))!=1:
        raise ValueError("Missing/ambiguous NCB effective date")
    d,m,y=dates[0]; day=f"{y}-{m}-{d}"; iso_date(day,today)
    if not any([c.casefold() for c in r][-4:]==["tiền mặt","chuyển khoản","chuyển khoản","tiền mặt"] for r in p.rows):
        raise ValueError("NCB bid/offer columns not verified")
    if not any("tỷ giá mua" in " ".join(r).casefold() and "tỷ giá bán" in " ".join(r).casefold() for r in p.rows):
        raise ValueError("Missing NCB buy/sell headers")
    prices={}
    for r in p.rows:
        if len(r)<2 or r[1] not in CURRENCIES: continue
        if len(r)!=6: raise ValueError("NCB row column count changed")
        v=vn_number(r[4])
        if v<=0 or (r[1] in prices and prices[r[1]]!=v):
            raise ValueError("Invalid or conflicting NCB rate")
        prices[r[1]]=v
    if set(prices)!=CURRENCIES:
        raise ValueError("Incomplete NCB currency table")
    central=re.findall(r"Tỷ giá bình quân liên Ngân hàng\s+([\d.,]+)\s+VND/USD",text,re.I)
    if len(set(central))!=1:
        raise ValueError("Missing NCB central rate reference")
    return day,prices,vn_number(central[0])

def apply_ncb(docs,quote,now):
    x=docs["currency-rates.json"]; day,prices,central=quote
    if x.get("sourceName")!="Ngân hàng TMCP Quốc Dân (NCB)" or set(prices)!=CURRENCIES:
        raise ValueError("NCB scope mismatch")
    if day<x["effectiveDate"]:
        raise ValueError("NCB source older than retained snapshot")
    if any(not 0<numeric(v)<1_000_000 for v in prices.values()) or not 0<numeric(central)<1_000_000:
        raise ValueError("NCB rate out of range")
    old={r["code"]:r["vndPerUnit"] for r in x["data"]}
    if day==x["effectiveDate"] and prices==old and central==x.get("centralRate",{}).get("value"):
        return
    x["usdQuoteHistory"]=(x.get("usdQuoteHistory",[])+[{"date":x["effectiveDate"],"value":old["USD"],"retrievedAt":x.get("retrievedAt"),"source":x["sourceUrl"]}])[-500:]
    for r in x["data"]:
        r["vndPerUnit"]=prices[r["code"]];r["effectiveDate"]=day
    x["effectiveDate"]=day
    x["lastUpdatedUtc"]=day+"T00:00:00+07:00"
    x["retrievedAt"]=now.isoformat()
    x["rateType"]="Tỷ giá bán chuyển khoản NCB; nguồn chỉ nêu ngày hiệu lực, không có giờ niêm yết."
    x["sourceUrl"]=NCB
    x["centralRate"]={"value":central,"unit":"VND/USD","date":day,"source":"Tỷ giá tham chiếu NHNN theo bảng NCB","url":NCB}
    history={p["date"]:p for p in x.get("usdHistory",[])}
    history[day]={"date":day,"value":prices["USD"]}
    x["usdHistory"]=sorted(history.values(),key=lambda p:p["date"])
    x.setdefault("usdHistorySources",{})[day]=NCB

def point(entry, today, hosts):
    iso_date(entry["date"],today)
    iso_date(entry["published_at"],today)
    if entry["published_at"]<entry["date"]:
        raise ValueError("Publication precedes observation")
    url=https_url(entry["url"],hosts)
    if not isinstance(entry["source"],str) or not entry["source"].strip() or len(entry["source"])>250:
        raise ValueError("Missing source attribution")
    return {"date":entry["date"],"value":numeric(entry["value"]),"url":url,"source":entry["source"],"published_at":entry["published_at"]}

def append(row,p):
    obs=row["observations"]
    latest=max(v["date"] for v in obs)
    if latest!=row["date"] or row["value"]!=next(v["value"] for v in obs if v["date"]==latest):
        raise ValueError("Retained series inconsistent")
    prior=[v for v in obs if v["date"]==p["date"]]
    if prior:
        if len(prior)!=1 or prior[0]["value"]!=p["value"]:
            raise ValueError("Historical revision requires manual review")
        return False
    if p["date"]<latest:
        raise ValueError("Out-of-order observation requires review")
    obs.append(p); row["date"]=p["date"]; row["value"]=p["value"]
    row["source_updated_at"]=p["published_at"]
    row["latest_observation_url"]=p["url"];row["latest_observation_source"]=p["source"]
    return True

def apply_feed(docs,feed,now,hosts):
    if feed.get("schema_version")!="money-feed-v1" or not isinstance(feed.get("observations"),list) or len(feed["observations"])>250:
        raise ValueError("Unexpected authorized feed schema")
    today=now.astimezone(ICT).date()
    cat=docs["category-data.json"]; rate=docs["financial-rates.json"]; pol=docs["policy-rates.json"]
    changes=set()
    entries=sorted(feed["observations"],key=lambda x:(x["date"],x["series"]))
    for e in entries:
        key=e["series"];p=point(e,today,hosts)
        if key in CATEGORIES:
            rows=[r for r in cat["data"] if r["category"]==key]
            if len(rows)!=1: raise ValueError("Series not mapped to existing verified definition")
            row=rows[0]; file="category-data.json"
        elif key in {"interest-1","interest-2","interest-3","interest-4"}:
            rows=[r for r in rate["data"] if r["category"]=="interest" and r["id"]==int(key[-1])]
            if len(rows)!=1: raise ValueError("Interest series missing")
            row=rows[0]; file="financial-rates.json"
        else:
            raise ValueError("Unknown or unsupported series")
        if e["name"]!=row["name"] or e["unit"]!=row["unit"]:
            raise ValueError("Definition/unit mismatch")
        if key in {"m2","credit-balance","household-deposits","corporate-deposits","lending-rate"} and p["date"][-2:]!="01":
            raise ValueError("Monthly series must use first-day period label")
        if key=="remittance-hcm" and (date.fromisoformat(p["date"]).month,date.fromisoformat(p["date"]).day) not in {(3,31),(6,30),(9,30),(12,31)}:
            raise ValueError("Remittance requires quarterly period")
        if key in {"m2","credit-balance","household-deposits","corporate-deposits","omo-buy-total","remittance-hcm","black-market-usd-buy"} and p["value"]<0:
            raise ValueError("Unexpected negative value")
        if append(row,p):
            changes.add(file)
            if key in {"omo-buy-total","omo-net-outstanding"}:
                a=docs["omo-latest.json"]
                z=next(v for v in a["data"] if v["category"]==key)
                z.update(value=p["value"],date=p["date"],url=p["url"],source=p["source"],published_at=p["published_at"])
                a["fetchedAt"]=now.isoformat()
            if key=="credit-growth":
                a=docs["credit-growth.json"]
                a.update(sourceName=p["source"],sourceUrl=p["url"],observationDate=p["date"],sourceUpdatedDate=p["published_at"],publishedDate=p["published_at"],note="Tăng trưởng tín dụng lũy kế so đầu năm; theo công bố nguồn.")
                a["data"][0]["value"]=p["value"]
    if "category-data.json" in changes:
        cat["updated_at"]=now.isoformat()
        cat["data_cutoff"]=max(r["date"] for r in cat["data"])
    if "financial-rates.json" in changes:
        rate["fetchedAt"]=now.isoformat()
    # Policy changes require an explicit decision/effective-date mapping;
    # never treat a fresh scrape as a new legal effective date.

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--data",default="data")
    args=parser.parse_args()
    root=Path(args.data)
    now=datetime.now(timezone.utc)
    docs={f:json.loads((root/f).read_text(encoding="utf-8")) for f in FILES}
    old=copy.deepcopy(docs)
    errors=[]; configured=0; succeeded=0
    if os.getenv("MONEY_NCB_ALLOWED")=="true":
        configured+=1
        try:
            candidate=copy.deepcopy(docs)
            apply_ncb(candidate,parse_ncb(retrieve(NCB,"text/html"),now.astimezone(ICT).date()),now)
            docs=candidate; succeeded+=1
        except Exception as e:
            errors.append("NCB: "+type(e).__name__)
    if os.getenv("MONEY_FEED_ALLOWED")=="true":
        configured+=1
        try:
            url=os.environ["MONEY_FEED_URL"]
            extra={x.strip() for x in os.getenv("MONEY_SOURCE_HOSTS","").split(",") if x.strip()}
            candidate=copy.deepcopy(docs)
            apply_feed(candidate,json.loads(retrieve(url,"application/json",os.getenv("MONEY_FEED_TOKEN"))),now,SOURCE_HOSTS|extra)
            docs=candidate; succeeded+=1
        except Exception as e:
            errors.append("Authorized feed: "+type(e).__name__)
    for error in errors: print("SOURCE_FAILED "+error)
    if configured==0:
        print("NOT_CONFIGURED: no authorized data source enabled; retaining existing snapshots")
        return
    if not succeeded: raise SystemExit("All configured sources failed; no data changed")
    changed=[f for f in FILES if docs[f]!=old[f]]
    for f in changed:
        tmp=root/(f+".tmp")
        tmp.write_text(json.dumps(docs[f],ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        tmp.replace(root/f)
    print("CHANGED_FILES="+",".join(changed))
if __name__=="__main__":
    main()
