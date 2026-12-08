"""Recover only ownership evidence from previously verified VPB Q3 archive."""
import hashlib, io, json, re, urllib.request, zipfile
from pathlib import Path
import fitz
out=Path("/tmp/vpb-share-notes");out.mkdir(exist_ok=True)
url="https://static2.vietstock.vn/data/HOSE/2026/BCTC/VN/QUY%203/VPB_Baocaotaichinh_Q3_2026_Hopnhat.zip"
def sha(b):return hashlib.sha256(b).hexdigest()
with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"}),timeout=45) as r:
    raw=r.read(12000000)
assert sha(raw)=="99a59d7b4f87ab28292eedd9797a31a83f9caab324c5a3bd0cb0544f72e5cdd5","archive identity mismatch"
expected={"6e3d63a04332123a26310e24884a24244accc45c6b2f146917e67b2673e9eeff":"lookup","026ad3ab3f672bd44ec3af074ce080795199f1e506720feabefb8cb1af290fda":"signed"}
found={}
with zipfile.ZipFile(io.BytesIO(raw)) as z:
    for info in z.infolist():
        if not info.filename.lower().endswith(".pdf"):continue
        assert info.file_size<30000000
        data=z.read(info); h=sha(data)
        if h not in expected:continue
        role=expected[h]; doc=fitz.open(stream=data,filetype="pdf")
        assert len(doc)==88
        pages=[]
        for i in (58,59):
            page=doc[i]; tx=page.get_text()
            page.get_pixmap(matrix=fitz.Matrix(1.7,1.7)).save(str(out/f"{role}-page-{i+1}.png"))
            pages.append({"page":i+1,"text":tx})
        found[role]={"sha256":h,"pages":pages}
assert set(found)=={"signed","lookup"}
tx=" ".join(p["text"] for p in found["lookup"]["pages"])
compact=re.sub(r"\s+","",tx)
assert "2.066.076.399" in compact and "20.660.764" in compact and "10.000.000.000" in compact,"ownership note content not confirmed"
(out/"notes.json").write_text(json.dumps(found,ensure_ascii=False,indent=2))
print("VPB_OWNERSHIP",json.dumps(found,ensure_ascii=False))
