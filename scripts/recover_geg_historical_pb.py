"""Read-only GEG exact-date raw closing prices and original B01/ownership evidence."""
import concurrent.futures as cf
from pathlib import Path
import hashlib, json, re, urllib.request, os
from urllib.parse import urlencode
import fitz
MODE=os.environ.get("GEG_RECOVERY_MODE","prices")
OUT=Path("/tmp/geg-pb-evidence"); OUT.mkdir(exist_ok=True)
DATES={"2025-Q1":"2025-03-31","2025-Q2":"2025-06-30","2025-Q3":"2025-09-30","2025-Q4":"2025-12-31","2026-Q1":"2026-03-31","2026-Q2":"2026-06-30","2026-Q3":"2026-09-30"}
PDFS={"2025-Q1":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%201/GEG_Baocaotaichinh_Q1_2025_Hopnhat.pdf","https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%201/GEG_Baocaotaichinh_Q1_2025_Hopnhat.pdf"],"2025-Q2":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%202/GEG_Baocaotaichinh_Q2_2025_Hopnhat.pdf","https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%202/GEG_Baocaotaichinh_Q2_2025_Hopnhat.pdf"],"2025-Q3":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%203/GEG_Baocaotaichinh_Q3_2025_Hopnhat.pdf","https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%203/GEG_Baocaotaichinh_Q3_2025_Hopnhat.pdf"],"2025-Q4":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%204/GEG_Baocaotaichinh_Q4_2025_Hopnhat.pdf","https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%204/GEG_Baocaotaichinh_Q4_2025_Hopnhat.pdf"],"2026-Q1":["https://static2.vietstock.vn/vietstock/2026/4/29/20260429___geg___bao_cao_tai_chinh_hop_nhat_q1_2026___giai_trinh__song_ngu_.pdf","https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%201/GEG_Baocaotaichinh_Q1_2026_Hopnhat.pdf"],"2026-Q2":["https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%202/GEG_Baocaotaichinh_Q2_2026_Hopnhat.pdf","https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%202/GEG_Baocaotaichinh_Q2_2026_Hopnhat.pdf"],"2026-Q3":["https://staticfile.hsx.vn/Uploads/UploadDocuments/2509731/20261030%20-%20GEG%20-%20BCTC%20hop%20nhat%20Q3.2026%20%2B%20giai%20trinh.pdf","https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%203/GEG_Baocaotaichinh_Q3_2026_Hopnhat.pdf"]}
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
    sources={"vndirect":"https://api-finfo.vndirect.com.vn/v4/stock_prices?"+urlencode({"q":"code:GEG~date:"+date,"size":10}),"cafef":"https://cafef.vn/du-lieu/Ajax/PageNew/DataHistory/PriceHistory.ashx?"+urlencode({"Symbol":"GEG","StartDate":us,"EndDate":us,"PageIndex":1,"PageSize":20})}
    result={"period":period,"date":date,"sources":{}}
    for key,url in sources.items():
        evidence={"url":url}
        try:
            b=get(url,2_000_000,25); data=json.loads(b)
            if key=="vndirect":
                matches=[x for x in data["data"] if x["code"]=="GEG" and x["date"]==date]
                assert len(matches)==1
                row=matches[0]; raw=row["close"]; adj=row["adClose"]; volume=row["nmVolume"]
            else:
                matches=[x for x in data["Data"]["Data"] if x["Symbol"]=="GEG" and x["Ngay"]==vn]
                assert len(matches)==1
                row=matches[0]; raw=row["GiaDongCua"]; adj=row["GiaDieuChinh"]; volume=row["KhoiLuongKhopLenh"]
            evidence.update(sha256=digest(b),raw_thousand_vnd=raw,adjusted_thousand_vnd=adj,volume=volume,row=row)
        except Exception as exc:evidence["error"]=str(exc)
        result["sources"][key]=evidence
    a,b=result["sources"].values()
    result["exact_match"]=("raw_thousand_vnd" in a and "raw_thousand_vnd" in b and a["raw_thousand_vnd"]==b["raw_thousand_vnd"] and a["volume"]==b["volume"])
    if result["exact_match"]:result["price_vnd"]=round(a["raw_thousand_vnd"]*1000)
    return result
def pdf(item):
    period,urls=item; result={"period":period,"attempts":[]}
    for url in dict.fromkeys(urls):
        try:
            b=get(url,35_000_000,45)
            if not b.startswith(b"%PDF"):raise ValueError("not PDF")
            doc=fitz.open(stream=b,filetype="pdf")
            result.update(url=url,sha256=digest(b),bytes=len(b),pages=len(doc),selected=[])
            # Render early balance-sheet pages and targeted ownership-note pages only.
            texts=[page.get_text() for page in doc]
            keywords=re.compile(r"cổ phiếu đang lưu hành|cổ phiếu phổ thông đang lưu hành|shares outstanding|cổ phiếu đã phát hành|cổ phiếu được phép phát hành|number of shares|cổ phiếu quỹ|treasury shares|cổ phiếu ưu đãi|cổ phần ưu đãi|preference shares|preferred shares|ưu đãi cổ tức|vốn góp của chủ sở hữu",re.I)
            indexes=set(range(0,min(10,len(doc))))
            indexes.update(i for i,t in enumerate(texts) if keywords.search(t) and i>=7)
            # cap selected note pages to avoid distributing original PDF
            indexes=sorted(indexes)[:18]
            for i in indexes:
                t=texts[i]; pix=doc[i].get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False)
                name=f"{period}-p{i+1}.png";pix.save(OUT/name)
                result["selected"].append({"page":i+1,"image":name,"text":t[:18000]})
            doc.close()
            return result
        except Exception as exc:result["attempts"].append({"url":url,"error":str(exc)})
    return result
# Separate price and PDF jobs so an inaccessible PDF cannot discard verified quotes.
if MODE=="prices":
    with cf.ThreadPoolExecutor(max_workers=5) as pool:
        pp=list(pool.map(prices,DATES.items()))
    (OUT/"prices.json").write_text(json.dumps(pp,ensure_ascii=False,indent=2))
    for p in pp:print("PRICE",json.dumps(p,ensure_ascii=False),flush=True)
    assert len(pp)==7 and all(p["exact_match"] for p in pp),"Incomplete exact-date quote corroboration"
elif MODE=="q3":
    p=pdf(("2026-Q3",PDFS["2026-Q3"]))
    (OUT/"q3-pdf.json").write_text(json.dumps(p,ensure_ascii=False,indent=2))
    print("PDF",json.dumps({**p,"selected":[{"page":s["page"],"image":s["image"],"text_excerpt":s["text"][:5500]} for s in p.get("selected",[])]},ensure_ascii=False)[:35000],flush=True)
    assert p.get("selected"),"Q3 PDF not retrieved"
else:
    raise ValueError("Unexpected mode")
print("Read-only source retrieval; no financial snapshot changed.",flush=True)
