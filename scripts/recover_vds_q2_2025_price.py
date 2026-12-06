"""Read-only public historical price evidence. No price promotion or inferred adjusted price."""
import concurrent.futures
import hashlib
import json
import urllib.request
import urllib.error
from pathlib import Path
from urllib.parse import urlencode

OUT=Path("/tmp/vds-price-evidence")
OUT.mkdir(exist_ok=True)
def url(base,params): return base+"?"+urlencode(params)
sources={
    "vndirect":url("https://api-finfo.vndirect.com.vn/v4/stock_prices",{"q":"code:VDS~date:2025-06-30","size":10}),
    "cafef":url("https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx",{"Symbol":"VDS","StartDate":"06/30/2025","EndDate":"06/30/2025","PageIndex":1,"PageSize":20}),
    "cafef_alt":url("https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx",{"Symbol":"VDS","StartDate":"30/06/2025","EndDate":"30/06/2025","PageIndex":1,"PageSize":20}),
    "stockbiz":url("https://web.stockbiz.vn/Stocks/VDS/LookupQuote.aspx",{"Date":"30/06/2025"}),
    "stockbiz_july":url("https://web.stockbiz.vn/Stocks/VDS/LookupQuote.aspx",{"Date":"04/07/2025"}),
    "stockanalysis":url("https://stockanalysis.com/quote/hose/VDS/history/",{"p":"custom","start":"2025-06-27","end":"2025-07-02"}),
}
def retrieve(item):
    key,address=item
    result={"source":key,"requested_url":address}
    try:
        req=urllib.request.Request(address,headers={"User-Agent":"Mozilla/5.0 (compatible; financial-source-verification/1.0)","Accept":"application/json,text/html;q=0.9,*/*;q=0.5"})
        with urllib.request.urlopen(req,timeout=25) as response:
            body=response.read(2_000_001)
            if len(body)>2_000_000: raise ValueError("bounded response exceeds 2 MB")
            result.update(status=response.status,final_url=response.geturl(),content_type=response.headers.get("Content-Type"),bytes=len(body),sha256=hashlib.sha256(body).hexdigest())
            (OUT/(key+".raw")).write_bytes(body)
            try:
                data=json.loads(body)
                result["json_preview"]=data
            except (ValueError,UnicodeError):
                from html.parser import HTMLParser
                class Rows(HTMLParser):
                    def __init__(self): super().__init__();self.inside=False;self.cells=[];self.rows=[]
                    def handle_starttag(self,tag,attrs):
                        if tag=="tr": self.inside=True;self.cells=[]
                    def handle_endtag(self,tag):
                        if tag=="tr" and self.inside:
                            self.rows.append(" ".join(self.cells));self.inside=False
                    def handle_data(self,data):
                        if self.inside and data.strip():self.cells.append(data.strip())
                p=Rows();p.feed(body.decode("utf-8",errors="replace"))
                result["matching_rows"]=[r[:1500] for r in p.rows if any(d in r for d in ("30/06/2025","2025-06-30","Jun 30, 2025","30/6/2025","30-06-2025"))][:12]
                result["headers"]=[r[:1500] for r in p.rows if ("Giá" in r and "Ngày" in r) or ("Close" in r and "Date" in r)][:5]
    except Exception as err:
        result["error"]=str(err)
    return result
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(retrieve,sources.items()))
(OUT/"manifest.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for r in results:
    print(json.dumps(r,ensure_ascii=False)[:10000])
print("Retrieval finished; inspect actual raw close fields, date and units; no automatic financial data update.")
