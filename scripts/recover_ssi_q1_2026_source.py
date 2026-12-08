"""Targeted SSI Q1 2026 source recovery: no change to canonical JSON, no full PDF artifacts."""
from pathlib import Path
import hashlib, io, json, re, subprocess, tempfile, zipfile
import fitz
from concurrent.futures import ThreadPoolExecutor
audit=json.loads(Path("reports/source-audits/SSI-2026Q1-recovery-checkpoint.json").read_text())
out=Path("/tmp/ssi-q1-2026-evidence");out.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
def fetch(key,url):
    try:
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"source"
            subprocess.run(["curl","-fLsS","--connect-timeout","12","--max-time","65","--max-filesize","100000000","-A","Mozilla/5.0","-o",str(p),url],check=True)
            raw=p.read_bytes()
        members=[]
        if raw[:5]==b"%PDF-":members=[(key+".pdf",raw)]
        elif raw[:2]==b"PK":
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                for f in z.infolist():
                    if f.filename.lower().endswith(".pdf") and f.file_size<=65000000:
                        members.append((f.filename,z.read(f)))
        else:raise ValueError("not PDF or ZIP")
        meta={"source":url,"archive_sha256":sha(raw),"bytes":len(raw),"members":[]}
        for i,(name,data) in enumerate(members):
            doc=fitz.open(stream=data,filetype="pdf")
            if len(doc)<25:continue
            # Preserve only relevant pages, never publish the entire report.
            label=f"{key}-{i}"
            texts=[]
            for n in range(min(20,len(doc))):
                tx=doc[n].get_text(sort=True)
                if n<2 or n>=3:
                    texts.append({"page":n+1,"text":tx})
                if 3<=n<=18 and len(tx.strip())<80:
                    img=out/f"{label}-p{n+1}.png"
                    doc[n].get_pixmap(matrix=fitz.Matrix(2,2)).save(str(img))
            ownership=[]
            for n in range(35,len(doc)):
                tx=doc[n].get_text(sort=True)
                if re.search(r"cổ phiếu đang lưu hành|outstanding shares|shares outstanding|number of shares in circulation|cổ phiếu lưu hành",tx,re.I):
                    ownership.append({"page":n+1,"text":tx})
            payload={"name":name,"sha256":sha(data),"pages":len(doc),"statement_pages":texts,"ownership_pages":ownership}
            (out/f"{label}.json").write_text(json.dumps(payload,ensure_ascii=False,indent=2))
            meta["members"].append({"name":name,"sha256":sha(data),"pages":len(doc),"text_pages":sum(len(x["text"].strip())>=80 for x in texts),"ownership_pages":[x["page"] for x in ownership]})
            print("SSI_Q1_SOURCE",json.dumps({"label":label,**payload},ensure_ascii=False),flush=True)
        if not meta["members"]:raise ValueError("no qualifying financial PDF")
        return key,meta
    except Exception as exc:return key,{"source":url,"error":str(exc)}
# Prefer Vietstock; use official alternate sources if needed. No earlier-quarter retrieval.
k,m=fetch("vietstock",audit["sources"]["vietstock"])
result={k:m}
if not any(x["text_pages"]>=8 for x in m.get("members",[])):
    with ThreadPoolExecutor(max_workers=3) as pool:
        result.update(pool.map(lambda kv:fetch(*kv),[(k,u) for k,u in audit["sources"].items() if k!="vietstock"]))
(out/"manifest.json").write_text(json.dumps(result,ensure_ascii=False,indent=2))
print("SSI_Q1_MANIFEST",json.dumps(result,ensure_ascii=False),flush=True)
assert any(v.get("members") for v in result.values()),"No original financial source retrieved"
