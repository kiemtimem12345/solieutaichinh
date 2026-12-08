"""Recover only missing Q2 2026 B01/B02 and ownership pages after prior artifact expiry.
Prefer existing archive, then original Vietstock link. Extract per-page layout
and render only the unresolved ownership-note range. No canonical writes."""
import concurrent.futures as cf
import hashlib, io, json, re, urllib.request, zipfile
from pathlib import Path
import fitz
from source_evidence_policy import select_pages
ROOT=Path(__file__).resolve().parents[1]
OUT=Path("/tmp/bsr-q2-ownership-evidence"); OUT.mkdir(exist_ok=True)
ROWS=json.loads((ROOT/"data/financials-BSR.json").read_text())["items"]
def sha(b): return hashlib.sha256(b).hexdigest()
def recover(row):
    period=row["period"]; dest=OUT/period; dest.mkdir(exist_ok=True)
    val=row.get("source_validation",{}); archive=ROOT/(val.get("archived_source_path") or row["source_archive_file"])
    source=row["source_url"]; result={"period":period,"source":source,"archived_path":str(archive.relative_to(ROOT)),"members":[]}
    try:
        if archive.is_file():
            b=archive.read_bytes()
            if b.startswith(b"version https://git-lfs.github.com/spec/"): raise ValueError("LFS pointer, no local binary")
            result["retrieval"]="existing_archive"
        else:
            req=urllib.request.Request(source.replace(" ","%20"),headers={"User-Agent":"Mozilla/5.0","Accept":"*/*"})
            with urllib.request.urlopen(req,timeout=45) as response: b=response.read(90_000_001)
            if len(b)>90_000_000: raise ValueError("archive exceeds cap")
            result["retrieval"]="official_vietstock_link"
        result["archive_sha256"]=sha(b)
        if result["archive_sha256"] != row["source_archive_sha256"]: raise ValueError("source hash changed; review new source separately")
        if b.startswith(b"%PDF"): members=[("original.pdf",b)]
        elif zipfile.is_zipfile(io.BytesIO(b)):
            with zipfile.ZipFile(io.BytesIO(b)) as z:
                members=[(i.filename,z.read(i)) for i in z.infolist() if i.filename.lower().endswith(".pdf") and 100_000<=i.file_size<=60_000_000]
        else: raise ValueError("not PDF/ZIP")
        if not members: raise ValueError("no eligible PDF members")
        for n,(name,data) in enumerate(members):
            doc=fitz.open(stream=data,filetype="pdf"); folder=dest/f"member-{n}";folder.mkdir(exist_ok=True)
            info={"member":name,"sha256":sha(data),"bytes":len(data),"pages":len(doc),"rendered":[]}
            texts=[page.get_text(sort=True) for page in doc]
            (folder/"pages.json").write_text(json.dumps([{"page":i+1,"text":t} for i,t in enumerate(texts)],ensure_ascii=False,indent=2))
            selection=select_pages(texts,fallback_pages=range(26,min(len(doc),35)+1),cap=16)
            info["selection"]=selection
            for page in selection["pages"]:
                doc[page-1].get_pixmap(matrix=fitz.Matrix(1.7,1.7),alpha=False).save(folder/f"page-{page:02}.png")
                info["rendered"].append(page)
            result["members"].append(info);doc.close()
        result["status"]="evidence_recovered"
    except Exception as e: result["status"]="needs_source_fallback";result["error"]=str(e)
    (dest/"manifest.json").write_text(json.dumps(result,ensure_ascii=False,indent=2))
    return result
with cf.ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(recover,[r for r in ROWS if r["period"] in {"2026-Q2"}]))
(OUT/"manifest.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
for x in results:print("SOURCE",json.dumps(x,ensure_ascii=False),flush=True)
assert len(results)==1 and all(x["status"]=="evidence_recovered" for x in results)
