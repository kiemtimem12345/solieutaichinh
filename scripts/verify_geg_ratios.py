import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
all_rows=json.loads(Path("data/financials-GEG.json").read_text(),parse_float=D)["items"]
rows=[r for r in all_rows if "hợp nhất" in r["report_type"]]
expected={"2025-Q2":("4.08","9.80"),"2025-Q3":("2.10","4.90"),"2025-Q4":("2.53","5.88"),"2026-Q1":("6.97","15.91"),"2026-Q2":("0.21","0.48"),"2026-Q3":("2.56","5.91")}
assert len(rows)==7 and rows[0]["period"]=="2025-Q1"
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["visual_reviewed"] is True and j["scope"]=="consolidated"
o,c=j["opening_vnd"],j["closing_vnd"]
for z in (o,c):
    assert D(z["assets"])==D(z["liabilities"])+D(z["equity"])
    assert D(z["equity"])==D(z["parent_equity"])+D(z["nci"])
assert o["assets"]=="15173556340436" and o["equity"]=="5764489022478"
assert m["opening_period"]=="2024-12-31" and m["closing_period"]=="2025-Q1"
assert m["scope"]=="consolidated" and m["annualization_factor"]==4
assert m["opening_assets_vnd"]==o["assets"] and m["opening_equity_vnd"]==o["equity"]
assert D(m["closing_assets_vnd"])==q["total_assets"]*1000000==D(c["assets"])
assert D(m["closing_equity_vnd"])==q["equity"]*1000000==D(c["equity"])
assert D(c["liabilities"])==q["total_liabilities"]*1000000
assert D(m["net_profit_vnd"])==q["net_profit"]*1000000==D(j["net_profit_vnd"])
assert '"net_profit":'+m["net_profit_vnd"] in Path(m["closing_source_regression"]).read_text()
a=(D(o["assets"])+D(c["assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(D(j["net_profit_vnd"])*400/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("15.88")
assert q["roe"]==(D(j["net_profit_vnd"])*400/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("40.39")
for i,q in enumerate(rows[1:],1):
    p=rows[i-1]
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="consolidated" and m["annualization_factor"]==4
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    for row,prefix in ((p,"opening"),(q,"closing")):
        assert row["source_validation"]["manually_visual_reviewed"]
        assert row["source_validation"]["scope_validation_required"] is False
        assert row["total_assets"]==row["total_liabilities"]+row["equity"]
        source=Path(m[prefix+"_source_regression"]).read_text()
        for key,field in (("assets","total_assets"),("equity","equity")):
            v=m[prefix+"_"+key+"_vnd"]
            assert D(v)==row[field]*1000000
            if row["period"]!="2026-Q3":
                assert '"'+field+'":'+v in source
    assert D(m["net_profit_vnd"])==q["net_profit"]*1000000
    if q["period"]!="2026-Q3":
        assert '"net_profit":'+m["net_profit_vnd"] in Path(m["closing_source_regression"]).read_text()
    else:
        assert q["source_validation"]["company_parent_or_consolidated"]=="consolidated"
        assert m["closing_evidence_type"]=="existing_visual_source_snapshot_and_reviewed_h1_cash_regression"
    a=(p["total_assets"]+q["total_assets"])/2
    e=(p["equity"]+q["equity"])/2
    for k,d,v in (("roa",a,expected[q["period"]][0]),("roe",e,expected[q["period"]][1])):
        assert q[k]==(q["net_profit"]*400/d).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(v)
    assert abs(D(q["average_total_assets"])-a)<D("0.000001")
    assert abs(D(q["average_equity"])-e)<D("0.000001")
parents=[q for q in all_rows if "hợp nhất" not in q["report_type"]]
assert len(parents)==1
p=parents[0]
z=json.loads(Path("reports/source-audits/GEG-2026Q3-parent-ratios-HSX-Q2.json").read_text(),parse_float=D)
o,c=z["opening_vnd"],z["closing_vnd"]
assert z["scope"]=="parent" and z["opening_signed_report_visual_verified"]
assert p["period"]=="2026-Q3" and p["source_validation"]["company_parent_or_consolidated"]=="parent"
for x in (o,c): assert x["assets"]==x["liabilities"]+x["equity"]
assert p["total_assets"]*1000000==c["assets"] and p["equity"]*1000000==c["equity"]
assert p["cash_beginning"]*1000000==o["cash"]
assert p["net_profit"]*1000000==z["net_profit_vnd"]
for k,field,expected in (("roa","assets",D("2.40")),("roe","equity",D("3.11"))):
    avg=(D(o[field])+D(c[field]))/2
    assert p[k]==(D(z["net_profit_vnd"])*400/avg).quantize(D(".01"),rounding=ROUND_HALF_UP)==expected
assert p.get("pb") is None
assert p["source_validation"]["derived_ratio_basis"]["scope"]=="parent"
print("PASS GEG seven consolidated quarterly ratios; parent scope isolated")
