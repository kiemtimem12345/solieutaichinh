import os, concurrent.futures, hashlib, json, pathlib, subprocess, tempfile, urllib.request
from urllib.parse import urlparse
SOURCES={"2025-Q1":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%201/DPG_Baocaotaichinh_Q1_2025_Hopnhat.pdf"]}
ALLOWED={"static2.vietstock.vn","datphuong.com.vn","www.datphuong.com.vn"}
EXPECTED={"2025-Q1":"0cbea7350b235dda0ce46700f97ddab066cbbcbddd24efbc164e62a204104a39"}
if os.environ.get("DPG_SOURCE_BATCH") == "2025-Q2":
    SOURCES={"2025-Q2":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%202/DPG_Baocaotaichinh_Q2_2025_Hopnhat.pdf"]}
EXPECTED["2025-Q2"]="2c3e49e48cbf78c552fab981cbee87e80a8ceb24c1d8c697999829f0eb4f803e"
if os.environ.get("DPG_SOURCE_BATCH") == "2025-H1-Q3":
    SOURCES={
      "2025-H1-reviewed":["https://datphuong.com.vn/storage/bctc/2025/bctc-hop-nhat-6t-nam-2025.pdf"],
      "2025-Q3":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%203/DPG_Baocaotaichinh_Q3_2025_Hopnhat.pdf"],
      "2025-Q2-correction":["https://datphuong.com.vn/storage/bctc/2025/31-07-2025-dinh-chinh-thong-tin-da-duoc-cong-bo-tren-bctc-hop-nhat-quy-2-2025.pdf"]
    }
EXPECTED["2025-H1-reviewed"]="fa3786a66292b59539289aeb4bdfae73a46de2093ed99fcbea9057d947f82a57"
EXPECTED["2025-Q3"]="1758b055a5648cab62f2409612d1f6b5975cc26fb3a22d0b6f20f36dbb94a750"
EXPECTED["2025-Q2-correction"]="f59dfbd6cba59971c26d3cf124e4ee94cd2af0cfc45a45ceb037adce4f3176ea"
if os.environ.get("DPG_SOURCE_BATCH") == "2025-Q4":
    SOURCES={"2025-Q4":["https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/QUY%204/DPG_Baocaotaichinh_Q4_2025_Hopnhat.pdf"]}
EXPECTED["2025-Q4"]="f0c79bde449da23c45c4494f0da61ecb9ec4cd32fe5490922790f3e52a863249"
if os.environ.get("DPG_SOURCE_BATCH") == "2025-FY-2026-Q1":
    SOURCES={
      "2025-FY-audited":["https://www.datphuong.com.vn/storage/bctc/2025/20-03-2026-dpg-bctc-hop-nhat-nam-2025-da-kiem-toan.pdf","https://static2.vietstock.vn/data/HOSE/2025/BCTC/VN/NAM/DPG_Baocaotaichinh_2025_Kiemtoan_Hopnhat.pdf"],
      "2026-Q1":["https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%201/DPG_Baocaotaichinh_Q1_2026_Hopnhat.pdf"]
    }
EXPECTED["2025-FY-audited"]="5ec10beb03dac789167ebe9e14942440f92c5e6003b795eae05327931973aabc"
EXPECTED["2026-Q1"]="7f4aca59275675d3cf9a8dd1e3199b659a03ef35ec106aa7ed4a62c60aa2937b"
if os.environ.get("DPG_SOURCE_BATCH") == "2026-Q2":
    SOURCES={"2026-Q2":["https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%202/DPG_Baocaotaichinh_Q2_2026_Hopnhat.pdf"]}
EXPECTED["2026-Q2"]="cebeec54de24c812b1a7c4d0425283623c9a7276c358043623fd3a4db6d7a943"
if os.environ.get("DPG_SOURCE_BATCH") == "2026-H1-Q3":
    SOURCES={
      "2026-H1-reviewed":["https://www.datphuong.com.vn/storage/bctc/2026/bctc-hop-nhat-6t-dau-nam-2026-n.pdf"],
      "2026-Q3":["https://datphuong.com.vn/storage/bctc/2026/bctc-hop-nhat-q3-2026.pdf"]
    }
EXPECTED["2026-H1-reviewed"]="28fbe9c0bd398cc1f450c28351b37c47fcc49eb71d573d55a4ba8e6c709629fc"
EXPECTED["2026-Q3"]="69d61bf2669a35d25ea38af6adbd037d522bba3c762fc02d1254ba969065f2bb"
if os.environ.get("DPG_SOURCE_BATCH") == "2026-H1-notes":
    SOURCES={"2026-H1-reviewed":["https://www.datphuong.com.vn/storage/bctc/2026/bctc-hop-nhat-6t-dau-nam-2026-n.pdf"]}
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlparse(newurl).scheme != "https" or urlparse(newurl).hostname not in ALLOWED:
            raise ValueError("redirect outside source allowlist")
        return super().redirect_request(req, fp, code, msg, headers, newurl)
def verify(item):
    period, urls = item
    attempts = []
    limit = 64*1024*1024
    for url in urls:
        try:
            assert urlparse(url).scheme == "https" and urlparse(url).hostname in ALLOWED
            opener = urllib.request.build_opener(SafeRedirect())
            with opener.open(urllib.request.Request(url, headers={"User-Agent":"Financial report verification/1.0"}), timeout=120) as response:
                data = response.read(limit+1)
                final_url = response.geturl()
            if len(data)>limit or not data.startswith(b"%PDF-"):
                raise ValueError("not a supported PDF")
            digest = hashlib.sha256(data).hexdigest()
            if period in EXPECTED and digest != EXPECTED[period]:
                raise ValueError("source changed or mirror bytes differ; review required: " + digest)
            with tempfile.TemporaryDirectory() as tmp:
                p=pathlib.Path(tmp)/"source.pdf"
                p.write_bytes(data)
                info=subprocess.run(["pdfinfo",str(p)],capture_output=True,text=True,timeout=30,check=True).stdout
                pages=int(next(line.split(":")[1] for line in info.splitlines() if line.startswith("Pages:")))
                first,last=(23,min(pages,48)) if os.environ.get('DPG_SOURCE_BATCH')=='2026-H1-notes' else (1,min(pages,22))
                extract=subprocess.run(["pdftotext","-f",str(first),"-l",str(last),str(p),"-"],capture_output=True,timeout=60,check=True).stdout
                evidence = pathlib.Path("dpg-page-evidence") / period
                evidence.mkdir(parents=True, exist_ok=True)
                # Only selected initial statement pages, not the full report.
                if True:
                    subprocess.run(["pdftoppm","-f",str(first),"-l",str(last),"-r","180","-png",str(p),str(evidence/"page")],capture_output=True,timeout=120,check=True)
                else:
                    subprocess.run(["pdftotext","-layout","-f",str(first),"-l",str(last),str(p),str(evidence/"statements.txt")],capture_output=True,timeout=60,check=True)
            return {"period":period,"url":url,"final_url":final_url,"status":"pdf_bytes_verified","sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"pages":pages,"first_pages_text_bytes":len(extract.strip()),"attempts":attempts}
        except Exception as exc:
            attempts.append({"url":url,"error":str(exc)[:300]})
    return {"period":period,"status":"unavailable","attempts":attempts}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
    results=list(executor.map(verify,SOURCES.items()))
pathlib.Path("dpg-source-verification.json").write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
raise SystemExit(0 if all(x["status"]=="pdf_bytes_verified" for x in results) else 1)
