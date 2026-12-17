#!/usr/bin/env python3
"""Recover only pending DPG H1 evidence pages. No financial data writes or auto approval."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
import fitz

ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / "reports/source-audits/DPG-2026H1-reviewed-detail-R15-indexed.json"
HOSTS = {"staticfile.hsx.vn", "www.datphuong.com.vn", "datphuong.com.vn"}
IR = "https://www.datphuong.com.vn/storage/bctc/2026/bctc-hop-nhat-6t-dau-nam-2026-n.pdf"
IR_SHA = "28fbe9c0bd398cc1f450c28351b37c47fcc49eb71d573d55a4ba8e6c709629fc"
MAX_BYTES = 40*1024*1024
MAX_PAGES = 5

def digest(b):
    return hashlib.sha256(b).hexdigest()

def approved(url):
    p = urlsplit(url)
    return p.scheme == "https" and p.hostname in HOSTS and not p.username and not p.password and p.port in (None, 443)

class Redirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not approved(newurl):
            raise ValueError("unapproved redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def download(url):
    if not approved(url):
        raise ValueError("unapproved source")
    with build_opener(Redirect()).open(Request(url, headers={"User-Agent":"FinancialEvidenceRecovery/1.0","Accept":"application/pdf"}), timeout=25) as response:
        if not approved(response.geturl()):
            raise ValueError("unapproved final source")
        body = response.read(MAX_BYTES+1)
        if len(body)>MAX_BYTES or not body.startswith(b"%PDF-"):
            raise ValueError("non-PDF or exceeds byte limit")
        return body, response.geturl()

def pending_pages(ledger):
    if ledger["ticker"]!="DPG" or ledger["period"]!="2026-H1" or ledger["scope"]!="consolidated" or ledger["version"]!="reviewed":
        raise ValueError("wrong checkpoint identity")
    if ledger.get("source_visual_verified") is True or ledger.get("production_eligible") is True:
        return []
    pages=sorted({n for k in ("b01","b02","shares_note") for n in ledger["source_pages"][k]})
    if not pages or len(pages)>MAX_PAGES or any(type(n) is not int or n<1 for n in pages):
        raise ValueError("invalid pending page plan")
    return pages

def render(body, pages, output, offset):
    result=[]
    with fitz.open(stream=body,filetype="pdf") as doc:
        actual=[n+offset for n in pages]
        if any(n<1 or n>len(doc) for n in actual):
            raise ValueError("page mapping outside PDF")
        for hose_page, n in zip(pages,actual):
            page=doc[n-1]
            # Full-page image retained only for the requested pending evidence.
            raw=page.get_pixmap(matrix=fitz.Matrix(2.5,2.5),alpha=False).tobytes("png")
            name=f"hose-p{hose_page:02d}-actual-p{n:02d}.png"
            (output/name).write_bytes(raw)
            result.append({"hose_page_1_based":hose_page,"actual_pdf_page_1_based":n,"file":name,"sha256":digest(raw)})
        return len(doc),result

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--output",type=Path,default=Path("evidence/dpg-targeted"))
    ap.add_argument("--self-test",action="store_true")
    args=ap.parse_args()
    ledger=json.loads(LEDGER.read_text(encoding="utf-8"))
    pages=pending_pages(ledger)
    if args.self_test:
        assert pages==[8,9,11,12,42]
        assert pending_pages(dict(ledger,source_visual_verified=True))==[]
        assert not approved("https://staticfile.hsx.vn.evil.example/file.pdf")
        assert not approved("http://staticfile.hsx.vn/file.pdf")
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            with fitz.open() as d:
                for i in range(42): d.new_page()
                pdf=d.tobytes()
            n,items=render(pdf,pages,Path(tmp),0)
            assert n==42 and len(items)==5
            assert all((Path(tmp)/x["file"]).is_file() for x in items)
        print("PASS bounded pages, completed skip, safe hosts, render and hash")
        return
    if not pages:
        print("SKIP already verified checkpoint")
        return
    args.output.mkdir(parents=True,exist_ok=True)
    manifest={"ticker":"DPG","period":"2026-H1","scope":"consolidated","requested_hose_pages":pages,
              "status":"pending_visual_review","source_visual_verified":False,"production_eligible":False,
              "attempts":[],"pages":[]}
    # HOSE packet includes two additional cover/disclosure pages. Fallback
    # page mapping is permitted only if the previously verified IR hash matches.
    for url,offset,expected in [(ledger["source_url"],0,None),(IR,-2,IR_SHA)]:
        try:
            body,final=download(url)
            sha=digest(body)
            if expected and sha!=expected:
                raise ValueError("archived issuer PDF hash mismatch")
            n,images=render(body,pages,args.output,offset)
            manifest.update(source_url=url,final_url=final,pdf_sha256=sha,pdf_bytes=len(body),
                            pdf_page_count=n,archived_issuer_hash_matched=bool(expected),pages=images,
                            status="images_ready_pending_visual_review")
            manifest["attempts"].append({"url":url,"status":"rendered"})
            break
        except Exception as e:
            manifest["attempts"].append({"url":url,"status":"failed","error":str(e)[:400]})
    (args.output/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(manifest,ensure_ascii=False))
    if not manifest["pages"]:
        raise SystemExit("No source images recovered; keep quarantine")
if __name__=="__main__":
    main()
