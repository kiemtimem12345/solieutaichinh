import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
rows = json.loads(Path("data/financials-VCK.json").read_text(), parse_float=D)["items"]
expected = {"2025-Q3":("12.64","33.72"),"2025-Q4":("9.26","18.97"),"2026-Q1":("9.72","16.77"),"2026-Q2":("8.74","14.41"),"2026-Q3":("7.39","11.30")}
assert len(rows)==7
assert rows[0]["period"]=="2025-Q1"
def fields(q):
    j=json.loads(Path(q["source_validation"]["source_audit_ledger"]).read_text())
    assert j["ticker"]=="VCK" and j["period"]==q["period"]
    f=next(j[k] for k in ("exact_vnd_fields","original_vnd_fields","original_exact_vnd_fields","original_Q4_exact_vnd_fields","source_current_vnd_fields") if k in j)
    for k in ("total_assets","equity","net_profit"):
        assert D(f[k])==D(q[k])*1000000
    return f
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["status"]=="source_verified" and j["visual_reviewed"] is True
assert j["scope"]=="issuer_standalone_same_entity_opening_and_closing"
o=j["opening_vnd"]; c=fields(q)
assert D(o["assets"])==D(o["liabilities"])+D(o["equity"])
assert o["assets"]=="30367897671475" and o["equity"]=="11362920281297"
assert m["opening_period"]=="2024-12-31" and m["annualization_factor"]==4
assert m["opening_assets_vnd"]==o["assets"] and m["opening_equity_vnd"]==o["equity"]
assert m["closing_assets_vnd"]==c["total_assets"] and m["closing_equity_vnd"]==c["equity"]
assert m["net_profit_vnd"]==c["net_profit"]
a=(D(o["assets"])+D(c["total_assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(D(c["net_profit"])*400/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("8.84")
assert q["roe"]==(D(c["net_profit"])*400/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("25.06")
assert all(x.get("pb") is None for x in rows[:3])
for i,q in enumerate(rows):
    if q["period"] not in expected: continue
    p=rows[i-1]
    o,c=fields(p),fields(q)
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="issuer_standalone_post_subsidiary_disposal"
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    assert m["opening_source_ledger"]==p["source_validation"]["source_audit_ledger"]
    assert m["closing_source_ledger"]==q["source_validation"]["source_audit_ledger"]
    assert m["annualization_factor"]==4
    for prefix,f in (("opening",o),("closing",c)):
        for field,key in (("assets","total_assets"),("equity","equity")):
            assert m[f"{prefix}_{field}_vnd"]==f[key]
    assert m["net_profit_vnd"]==c["net_profit"]
    a=(D(o["total_assets"])+D(c["total_assets"]))/2
    e=(D(o["equity"])+D(c["equity"]))/2
    assert abs(D(q["average_total_assets"])-a/1000000)<D("0.000001")
    assert abs(D(q["average_equity"])-e/1000000)<D("0.000001")
    for k,d,v in (("roa",a,expected[q["period"]][0]),("roe",e,expected[q["period"]][1])):
        assert D(q[k])==(D(c["net_profit"])*400/d).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(v)
assert sum(q["period"] in expected for q in rows)==5
print("PASS VCK Q1 opening and five additional quarterly ratio pairs from exact signed-source ledgers")

# Verify all listed-quarter P/B on original accounting share basis.
pb_audit=json.loads(Path("reports/source-audits/VCK-listed-quarter-pb-2025Q4-2026Q3.json").read_text(),parse_float=D)
assert pb_audit["status"]=="source_verified"
assert pb_audit["prelisting_periods"]==["2025-Q1","2025-Q2","2025-Q3"]
assert pb_audit["corporate_action"]["prior_shares"]+pb_audit["corporate_action"]["distributed_shares"]==pb_audit["corporate_action"]["after_shares"]==2434919704
expected_pb={"2025-Q4":(50100,1521825700,"2.64"),"2026-Q1":(33750,2434919704,"2.73"),"2026-Q2":(33100,2434919704,"2.58"),"2026-Q3":(27950,2434919704,"2.12")}
for q in rows:
    if q["period"] not in expected_pb:
        assert q.get("pb") is None and q.get("price") is None and q.get("shares_outstanding") is None
        continue
    price,shares,pb=expected_pb[q["period"]]
    evidence=next(x for x in pb_audit["periods"] if x["period"]==q["period"])
    m=q["source_validation"]["pb_basis"]
    assert evidence["shares_visual_reviewed"] is True and D(evidence["equity_vnd"])==q["equity"]*1000000
    assert m["audit"]=="reports/source-audits/VCK-listed-quarter-pb-2025Q4-2026Q3.json" and m["ordinary_shares_outstanding"]==shares
    assert m["price_source"]==evidence["price_source"] and m["shares_source"]==evidence["shares_source"]
    assert (q["price"],q["shares_outstanding"],q["pb"])==(price,shares,D(pb))
    assert {"pb","price","market_cap"}.issubset(q["financial_line_items_manually_verified_fields"])
    assert not {"pb","price","market_cap"}.intersection(q.get("financial_line_items_rejected_fields",[]))
    bv=q["equity"]*1000000/shares
    assert abs(q["bvps"]-bv)<D("0.000001")
    assert q["pb"]==(D(price)/bv).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert q["market_cap"]==D(price*shares)/1000000
print("PASS VCK four listed-quarter P/B and three pre-listing blanks")
