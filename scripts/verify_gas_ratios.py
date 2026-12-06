import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
all_rows=json.loads(Path("data/financials-GAS.json").read_text(),parse_float=D)["items"]
rows=[r for r in all_rows if "hợp nhất" in r["report_type"]]
assert len(rows)==7
assert rows[0]["period"]=="2025-Q1"
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["scope"]=="consolidated" and j["source_text_verified"] is True
assert j["new_visual_review"] is False and j["audited_corroboration"]["opening_match_exact_vnd"] is True
assert j["prior_visual_review"]["source_sha256"]==q["source_validation"]["source_original_issuer_pdf_sha256"]
o,c=j["opening_vnd"],j["closing_vnd"]
for z in (o,c):
    assert D(z["assets"])==D(z["liabilities"])+D(z["equity"])
    assert D(z["equity"])==D(z["parent_equity"])+D(z["nci"])
assert o["assets"]=="81854881408158" and o["equity"]=="61570995265630"
assert m["scope"]=="consolidated" and m["annualization_factor"]==4 and m["opening_period"]=="2024-12-31"
assert m["closing_period"]=="2025-Q1" and m["vintage"]==j["vintage"]
assert m["opening_assets_vnd"]==o["assets"] and m["opening_equity_vnd"]==o["equity"]
assert D(m["closing_assets_vnd"])==q["total_assets"]*1000000==D(c["assets"])
assert D(m["closing_equity_vnd"])==q["equity"]*1000000==D(c["equity"])
assert D(c["liabilities"])==q["total_liabilities"]*1000000
assert D(m["net_profit_vnd"])==q["net_profit"]*1000000==D(j["net_profit_vnd"])
assert Path(m["closing_source_regression"]).is_file()
a=(D(o["assets"])+D(c["assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(D(j["net_profit_vnd"])*400/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("13.49")
assert q["roe"]==(D(j["net_profit_vnd"])*400/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("17.56")
expected={"2025-Q2":("22.54","28.90"),"2025-Q3":("11.45","15.47"),"2025-Q4":("5.92","8.28"),"2026-Q1":("12.85","17.33"),"2026-Q2":("24.60","34.20"),"2026-Q3":("17.58","25.23")}
for i,q in enumerate(rows[1:],1):
    p=rows[i-1]
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="consolidated" and m["annualization_factor"]==4
    assert m["vintage"]=="original_as_filed_quarter_not_reallocated_from_reviewed_ytd"
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    for row,prefix in ((p,"opening"),(q,"closing")):
        assert row["source_validation"]["manually_visual_reviewed"]
        assert row["total_assets"]==row["total_liabilities"]+row["equity"]
        assert Path(m[prefix+"_source_regression"]).is_file()
        for key,field in (("assets","total_assets"),("equity","equity")):
            assert D(m[prefix+"_"+key+"_vnd"])==row[field]*1000000
    assert D(m["net_profit_vnd"])==q["net_profit"]*1000000
    a=(p["total_assets"]+q["total_assets"])/2
    e=(p["equity"]+q["equity"])/2
    for k,d,v in (("roa",a,expected[q["period"]][0]),("roe",e,expected[q["period"]][1])):
        assert q[k]==(q["net_profit"]*400/d).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(v)
    assert abs(D(q["average_total_assets"])-a)<D("0.000001")
    assert abs(D(q["average_equity"])-e)<D("0.000001")
for q in all_rows:
    if "hợp nhất" not in q["report_type"]:
        assert q["period"]=="2026-Q3" and q["source_validation"]["derived_ratio_basis"]["scope"]=="parent"
        assert q["roa"]==D("18.33") and q["roe"]==D("25.67")
print("PASS GAS seven consolidated as-filed quarterly ratio pairs; parent scope separately verified; consolidated as-filed unchanged")
