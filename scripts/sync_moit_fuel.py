#!/usr/bin/env python3
"""Daily official Vietnamese regulated fuel ceilings: narrow extract, stage only."""
import argparse
import copy
import json
import re
import unicodedata
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.robotparser import RobotFileParser
from urllib.error import HTTPError

BASE="https://moit.gov.vn"
SEED=BASE+"/tin-tuc/cong-thuong-cong-luan/mot-so-thong-tin-ve-viec-dieu-hanh-gia-xang-dau.html"
INDEX=BASE+"/tag/gi%C3%A1%20x%C4%83ng%20d%E1%BA%A7u"
UA="solieutaichinh-commodity-sync/1.0"
RULES={
 "moit-e5ron92":(r"Xăng\s+E5\s*RON92", "lít"),
 "moit-e10ron95":(r"Xăng\s+E10\s*RON95\s*-\s*III", "lít"),
 "moit-diesel005s":(r"Dầu\s+điêzen\s+0[.,]05S", "lít"),
 "moit-mazut180":(r"Dầu\s+madút\s+180CST\s+3[.,]5S", "kg"),
}
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.parts=[];self.links=[];self.href=None;self.words=[];self.skip=0
    def handle_starttag(self,tag,attrs):
        if tag in ("script","style"): self.skip+=1
        if tag=="a": self.href=dict(attrs).get("href");self.words=[]
    def handle_endtag(self,tag):
        if tag in ("script","style"): self.skip=max(0,self.skip-1)
        if tag=="a" and self.href:
            self.links.append((self.href," ".join(self.words)));self.href=None;self.words=[]
    def handle_data(self,data):
        if not self.skip:
            self.parts.append(data)
            if self.href: self.words.append(data)

def normalize(s):
    return " ".join(unicodedata.normalize("NFC",s).split())

def parse_release(html,today):
    p=Page();p.feed(html);text=normalize(" ".join(p.parts))
    section=re.findall(r"3\.2\.\s*Giá bán xăng dầu\s+(.*?)\s+4\.\s*Thời gian thực hiện",text,re.I)
    if len(section)!=1: raise ValueError("Expected exact official price section")
    dates=re.findall(r"Áp dụng từ\s+15\s*giờ\s*00[’'′]?\s*ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})",text,re.I)
    if len(set(dates))!=1: raise ValueError("Missing/ambiguous effective date")
    d,m,y=map(int,dates[0]);day=date(y,m,d)
    if day>today: raise ValueError("Future decision")
    values={}
    for key,(pattern,unit) in RULES.items():
        matches=re.findall(pattern+r"\s*:\s*không cao hơn\s+(\d{1,3}(?:\.\d{3})+|\d+)\s+đồng/"+unit+r"\b",section[0],re.I)
        if len(matches)!=1: raise ValueError("Missing/duplicate or changed fuel price: "+key)
        n=int(matches[0].replace(".",""))
        if not 1000<n<100000: raise ValueError("Implausible fuel price")
        values[key]=n
    return day.isoformat(),values

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): raise ValueError("Redirect not permitted")
def get(url):
    p=urlsplit(url)
    if p.scheme!="https" or p.hostname!="moit.gov.vn" or p.username or p.password or p.port not in (None,443): raise ValueError("Unapproved official URL")
    with build_opener(NoRedirect()).open(Request(url,headers={"User-Agent":UA,"Accept":"text/html,text/plain"}),timeout=25) as response:
        raw=response.read(4_000_001)
        if len(raw)>4_000_000: raise ValueError("Response too large")
        return raw.decode(response.headers.get_content_charset() or "utf-8")

def authorized_getter():
    robot=RobotFileParser();robot.set_url(BASE+"/robots.txt")
    try: robot.parse(get(BASE+"/robots.txt").splitlines())
    except HTTPError as e:
        if e.code!=404: raise
        robot.parse([])
    def fetch(url):
        if not robot.can_fetch(UA,url): raise ValueError("Robots disallows requested page")
        return get(url)
    return fetch

def discover(html):
    p=Page();p.feed(html);result=[]
    for href,title in p.links:
        url=urljoin(BASE,href);parts=urlsplit(url)
        if parts.scheme!="https" or parts.hostname!="moit.gov.vn" or not parts.path.startswith("/tin-tuc/") or not parts.path.endswith(".html"): continue
        if "điều hành giá xăng dầu" in normalize(title).casefold() and url not in result: result.append(url)
    return result[:4]

def apply(snapshot,day,values,url):
    result=copy.deepcopy(snapshot)
    for key,value in values.items():
        matches=[r for r in result["data"] if r["id"]==key]
        if len(matches)!=1: raise ValueError("Missing series: "+key)
        row=matches[0]
        expected="VND/kg" if key=="moit-mazut180" else "VND/lít"
        if row["unit"]!=expected or row["priceType"]!="regulated_ceiling" or row.get("isRealtime") is not False: raise ValueError("Definition mismatch")
        if day<row["date"]: raise ValueError("Older decision")
        if day==row["date"]:
            if value!=row["value"]: raise ValueError("Same-day conflicting decision: review required")
            continue
        stamp=day+"T15:00:00+07:00"
        row["observations"].append({"date":day,"value":value,"source_url":url,"effective_at":stamp})
        row.update(date=day,value=value,sourceUrl=url,effectiveAt=stamp)
    return result

def main():
    p=argparse.ArgumentParser();p.add_argument("--input",default="data/market-prices.json");p.add_argument("--output",required=True);args=p.parse_args()
    now=datetime.now(timezone(timedelta(hours=7)));old=json.loads(Path(args.input).read_text(encoding="utf-8"));fetch=authorized_getter()
    urls=discover(fetch(INDEX))
    # Seed remains a historical fallback, never considered current merely because fetched today.
    candidates=[]
    for url in dict.fromkeys([*urls,SEED]):
        try:
            day,values=parse_release(fetch(url),now.date());candidates.append((day,values,url))
        except Exception as e: print("SKIPPED",type(e).__name__,url)
    if not candidates: raise SystemExit("No valid official release; retained data unchanged")
    candidates.sort(key=lambda p:p[0],reverse=True);day,values,url=candidates[0]
    if any(d==day and v!=values for d,v,_ in candidates): raise SystemExit("Conflicting official releases")
    result=apply(old,day,values,url)
    if result==old: print("NO_NEW_RELEASE",day);return
    result["fetchedAt"]=now.isoformat()
    output=Path(args.output);output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("CANDIDATE",day,url)
if __name__=="__main__":main()
