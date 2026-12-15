import os, concurrent.futures, hashlib, json, pathlib, subprocess, tempfile, urllib.request
from urllib.parse import urlparse
SOURCES = json.loads("{\"2025-Q1\":[\"https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%201/KBC_Baocaotaichinh_Q1_2025_Hopnhat.pdf\"],\"2025-Q2\":[\"https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%202/KBC_Baocaotaichinh_Q2_2025_Hopnhat.pdf\"],\"2025-Q3\":[\"https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%203/KBC_Baocaotaichinh_Q3_2025_Hopnhat.pdf\"],\"2025-Q4\":[\"https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%204/KBC_Baocaotaichinh_Q4_2025_Hopnhat.pdf\"],\"2026-Q1\":[\"https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%201/KBC_Baocaotaichinh_Q1_2026_Hopnhat.pdf\"],\"2026-Q2\":[\"https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%202/KBC_Baocaotaichinh_Q2_2026_Hopnhat.pdf\"],\"2026-Q3\":[\"https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%203/KBC_Baocaotaichinh_Q3_2026_Hopnhat.pdf\"],\"2026-H1-reviewed\":[\"https://kinhbaccity.vn/pic/FileLibrary/20260828-kbc-bao-cao-tai-chinh-hop-nhat-6-thang-nam-2026-soat-xet_1108.pdf\"]}")
EXPECTED = json.loads("{\"2026-Q3\":\"e5e107ac51bdb756f4b4e10a2f3a94b8b113e9ecb976efab8ab5bde9fd10b1c0\",\"2026-H1-reviewed\":\"6e679bbbd515ac0e3a62aba006d12669d8643d6002d6f9b8c9a06763b0600b4a\"}")
ALLOWED = {"static2.vietstock.vn","kinhbaccity.vn"}
batch=os.environ["KBC_SOURCE_BATCH"]
SOURCES={batch:SOURCES[batch]}
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlparse(newurl).scheme != "https" or urlparse(newurl).hostname not in ALLOWED:
            raise ValueError("redirect outside source allowlist")
        return super().redirect_request(req, fp, code, msg, headers, newurl)
def verify(item):
    period, urls = item
    attempts = []
    for url in urls:
        try:
            assert urlparse(url).scheme == "https" and urlparse(url).hostname in ALLOWED
            opener = urllib.request.build_opener(SafeRedirect())
            with opener.open(urllib.request.Request(url, headers={"User-Agent":"Financial report verification/1.0"}), timeout=75) as response:
                data = response.read(64*1024*1024+1)
                final_url = response.geturl()
            if len(data)>64*1024*1024 or not data.startswith(b"%PDF-"):
                raise ValueError("not a supported PDF")
            digest = hashlib.sha256(data).hexdigest()
            if period in EXPECTED and digest != EXPECTED[period]:
                raise ValueError("source changed or mirror bytes differ; review required: " + digest)
            with tempfile.TemporaryDirectory() as tmp:
                p=pathlib.Path(tmp)/"source.pdf"
                p.write_bytes(data)
                info=subprocess.run(["pdfinfo",str(p)],capture_output=True,text=True,timeout=30,check=True).stdout
                pages=int(next(line.split(":")[1] for line in info.splitlines() if line.startswith("Pages:")))
                extract=subprocess.run(["pdftotext","-f","1","-l",str(min(pages,18)),str(p),"-"],capture_output=True,timeout=60,check=True).stdout
                evidence = pathlib.Path("kbc-page-evidence") / period
                evidence.mkdir(parents=True, exist_ok=True)
                # Only selected initial statement pages, not the full report.
                if len(extract.strip()) < 1000:
                    subprocess.run(["pdftoppm","-f","1","-l",str(min(pages,15)),"-r","180","-png",str(p),str(evidence/"page")],capture_output=True,timeout=120,check=True)
                else:
                    subprocess.run(["pdftotext","-layout","-f","1","-l",str(min(pages,15)),str(p),str(evidence/"statements.txt")],capture_output=True,timeout=60,check=True)
            return {"period":period,"url":url,"final_url":final_url,"status":"pdf_bytes_verified","hash_status":"pinned_match" if period in EXPECTED else "new_hash_pending_visual_verification","sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"pages":pages,"first_pages_text_bytes":len(extract.strip()),"attempts":attempts}
        except Exception as exc:
            attempts.append({"url":url,"error":str(exc)[:300]})
    return {"period":period,"status":"unavailable","attempts":attempts}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
    results=list(executor.map(verify,SOURCES.items()))
pathlib.Path("kbc-source-verification.json").write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
raise SystemExit(0 if all(x["status"]=="pdf_bytes_verified" for x in results) else 1)
