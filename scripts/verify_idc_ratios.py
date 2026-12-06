import json,re
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
rows=json.loads(Path("data/financials-IDC.json").read_text(),parse_float=D)["items"]
expected={"2025-Q2":("8.53","22.82"),"2025-Q3":("19.19","49.61"),"2025-Q4":("9.71","25.98"),"2026-Q1":("5.78","15.80"),"2026-Q2":("11.27","30.02"),"2026-Q3":("9.16","23.77")}
assert len(rows)==7 and rows[0]["period"]=="2025-Q1"
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["scope"]=="consolidated" and j["opening_text_verified"]
assert j["new_visual_review"] is False
o,c=j["opening_vnd"],j["closing_vnd"]
for z in (o,c):
    assert D(z["assets"])==D(z["liabilities"])+D(z["equity"])
    assert D(z["equity"])==D(z["parent_equity"])+D(z["nci"])
assert m["opening_period"]=="2024-12-31" and m["closing_period"]=="2025-Q1"
assert m["scope"]=="consolidated" and m["annualization_factor"]==4
assert o["assets"]=="18800160505704" and o["equity"]=="7207648151890"
assert m["opening_assets_vnd"]==o["assets"] and m["opening_equity_vnd"]==o["equity"]
for k,field in (("assets","total_assets"),("equity","equity"),("liabilities","total_liabilities")):
    assert D(c[k])==q[field]*1000000==D(q["source_validation"]["source_exact_vnd_fields"][field])
assert j["closing_prior_visual"]["sha256"]==q["source_validation"]["issuer_pdf_sha256"]
assert D(m["net_profit_vnd"])==q["net_profit"]*1000000==D(j["net_profit_vnd"])==D(q["source_validation"]["source_exact_vnd_fields"]["net_profit"])
a=(D(o["assets"])+D(c["assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(q["net_profit"]*400000000/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("8.73")
assert q["roe"]==(q["net_profit"]*400000000/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("23.27")
def source(row,k,value,path):
    assert D(value)==row[k]*1000000
    if row["period"] in ("2025-Q1","2025-Q2"):
        key="source_exact_vnd_fields" if row["period"]=="2025-Q1" else "original_source_exact_vnd_fields"
        assert D(row["source_validation"][key][k])==D(value)
    else:
        assert re.search('"'+k+'"\\s*:\\s*'+value+r'\b',Path(path).read_text())
for i,q in enumerate(rows[1:],1):
    p=rows[i-1]
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="consolidated" and m["annualization_factor"]==4
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    for row,prefix in ((p,"opening"),(q,"closing")):
        assert "hợp nhất" in row["report_type"] and row["source_validation"]["manually_visual_reviewed"]
        assert row["total_assets"]==row["total_liabilities"]+row["equity"]
        for key,field in (("assets","total_assets"),("equity","equity")):
            source(row,field,m[prefix+"_"+key+"_vnd"],m[prefix+"_source_regression"])
    source(q,"net_profit",m["net_profit_vnd"],m["closing_source_regression"])
    a=(p["total_assets"]+q["total_assets"])/2
    e=(p["equity"]+q["equity"])/2
    for k,d,v in (("roa",a,expected[q["period"]][0]),("roe",e,expected[q["period"]][1])):
        assert q[k]==(q["net_profit"]*400/d).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(v)
    assert abs(D(q["average_total_assets"])-a)<D("0.000001")
    assert abs(D(q["average_equity"])-e)<D("0.000001")
print("PASS IDC seven consolidated quarterly ratios; original source values preserved")
