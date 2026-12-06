import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
rows=json.loads(Path("data/financials-VDS.json").read_text(),parse_float=D)["items"]
expected={"2025-Q2":["-0.68","-1.58"],"2025-Q3":["14.49","35.30"],"2025-Q4":["0.51","1.29"],"2026-Q1":["-1.48","-3.85"],"2026-Q2":["1.68","4.38"],"2026-Q3":["-5.85","-15.39"]}
assert len(rows)==7 and rows[0]["period"]=="2025-Q1"
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["scope"]=="consolidated" and j["visual_reviewed"] is True
o,c=j["opening_vnd"],j["closing_vnd"]
for z in (o,c):
    assert D(z["assets"])==D(z["liabilities"])+D(z["equity"])
    assert D(z["equity"])==D(z["parent_equity"])+D(z["nci"])
assert o["assets"]=="6394987747825" and o["equity"]=="2807610523683"
assert m["opening_period"]=="2024-12-31" and m["closing_period"]=="2025-Q1"
assert m["scope"]=="consolidated" and m["annualization_factor"]==4
assert D(m["opening_assets_vnd"])==D(o["assets"]) and D(m["opening_equity_vnd"])==D(o["equity"])
assert D(m["closing_assets_vnd"])==q["total_assets"]*1000000==D(c["assets"])
assert D(m["closing_equity_vnd"])==q["equity"]*1000000==D(c["equity"])
assert D(m["net_profit_vnd"])==q["net_profit"]*1000000==D(j["net_profit_vnd"])
assert '"net_profit":'+m["net_profit_vnd"] in Path(m["closing_source_regression"]).read_text()
a=(D(o["assets"])+D(c["assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(D(j["net_profit_vnd"])*400/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("1.19")
assert q["roe"]==(D(j["net_profit_vnd"])*400/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("2.69")
for i,q in enumerate(rows[1:],1):
    p=rows[i-1]
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="consolidated" and m["annualization_factor"]==4
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    for row,prefix in ((p,"opening"),(q,"closing")):
        assert "hợp nhất" in row["report_type"] and row["source_validation"]["manually_visual_reviewed"]
        source=Path(m[prefix+"_source_regression"]).read_text()
        for k,field in (("assets","total_assets"),("equity","equity")):
            v=m[prefix+"_"+k+"_vnd"]
            assert D(v)==row[field]*1000000
            assert '"'+field+'":'+v in source
    assert D(m["net_profit_vnd"])==q["net_profit"]*1000000
    assert '"net_profit":'+m["net_profit_vnd"] in Path(m["closing_source_regression"]).read_text()
    a=(p["total_assets"]+q["total_assets"])/2
    e=(p["equity"]+q["equity"])/2
    for k,d,v in (("roa",a,expected[q["period"]][0]),("roe",e,expected[q["period"]][1])):
        assert q[k]==(q["net_profit"]*400/d).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(v)
print("PASS VDS seven consolidated quarterly ROA/ROE pairs including negative earnings")

# Consolidated valuation excludes NCI and never fills unverified periods.
audit=json.loads(Path("reports/source-audits/VDS-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
verified={x["period"]:x for x in audit["periods"]}
assert set(verified)=={"2025-Q1","2025-Q3","2025-Q4","2026-Q3"}
assert {x["period"] for x in audit["pending"]}=={"2025-Q2","2026-Q1","2026-Q2"}
for q in rows:
    if q["period"] not in verified:
        assert q.get("pb") is None and q.get("price") is None
        continue
    ev=verified[q["period"]]; m=q["source_validation"]["pb_basis"]
    equity=q["equity"]-q["non_control_interest_equity"]
    assert D(ev["parent_equity_vnd"])==equity*1000000 and m["parent_equity_million_vnd"]==equity
    assert m["scope"]=="consolidated" and m["audit"]=="reports/source-audits/VDS-2025Q1-2026Q3-pb-parent-equity.json"
    assert q["price"]==ev["price"] and q["shares_outstanding"]==ev["shares"]
    assert m["price_source"]==ev["price_source"] and m["shares_source"]==ev["shares_source"]
    assert abs(q["bvps"]-equity*1000000/q["shares_outstanding"])<D("0.000001")
    assert q["pb"]==(D(q["price"]*q["shares_outstanding"])/(equity*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)==ev["pb"]
    assert q["market_cap"]==D(q["price"]*q["shares_outstanding"])/1000000
print("PASS VDS four source-backed P/B periods with parent equity; three pending remain blank")
