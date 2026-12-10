"""Read-only cross-provider HCM cash flow probe. Never promote provider values."""
import json
import importlib.metadata
from pathlib import Path
from vnstock import Finance

out = {"ticker":"HCM","release_eligible":False,"vnstock_version":importlib.metadata.version("vnstock"),"sources":{}}
for source in ("VCI","KBS"):
    try:
        df=Finance(symbol="HCM",source=source).cash_flow(period="quarter",lang="vi")
        # Preserve original column labels, units/attrs and period labels; no assumed scaling.
        cols=[str(c) for c in df.columns]
        # Keep only CFO/HTM/cash bridge fields and period labels, not full licensed dataset.
        keys=("kinh doanh","đầu tư","tài chính","trong kỳ","đầu kỳ","cuối kỳ","đáo hạn","htm","operating","investing","financing","cash","period","quarter","year","năm","quý","kỳ","mã")
        def relevant(v): return any(k in str(v).lower() for k in keys)
        if any(relevant(i) for i in df.index):
            selected=df.loc[[relevant(i) for i in df.index]].iloc[:,:12]
        else:
            selected=df.loc[:,[relevant(c) for c in df.columns]].head(12)
        out["sources"][source]={"shape":list(df.shape),"columns":cols,"attrs":str(df.attrs),"candidate_data":json.loads(selected.to_json(orient="split",force_ascii=False,default_handler=str)),"status":"unverified_provider_basis"}
    except Exception as e:
        out["sources"][source]={"status":"failed","error":str(e)[:400]}
Path("evidence").mkdir(exist_ok=True)
Path("evidence/hcm-provider-probe.json").write_text(json.dumps(out,ensure_ascii=False,indent=2))
print(json.dumps(out,ensure_ascii=False,indent=2))
if not any(s["status"]=="unverified_provider_basis" for s in out["sources"].values()):
    raise SystemExit("No provider response")
