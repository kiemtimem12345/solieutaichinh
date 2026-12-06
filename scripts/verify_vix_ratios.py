import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
rows = json.loads(Path("data/financials-VIX.json").read_text(), parse_float=D)["items"]
expected = {"2025-Q2":("23.14","30.50"),"2025-Q3":("35.04","51.72"),"2025-Q4":("15.67","24.73"),"2026-Q1":("1.74","2.57"),"2026-Q2":("0.89","1.12"),"2026-Q3":("1.77","2.12")}
assert len(rows)==7
assert rows[0]["period"]=="2025-Q1"
def ledger_path(q):
    v=q["source_validation"]
    assert v["source_scope"]=="separate" and v["source_scope_verified"] and v["full_b01_b02_b03_visual_reviewed"]
    return v.get("signed_b01_b02_audit_ledger") or v.get("original_vnd_ledger") or v["signed_original_vnd_ledger"]
def fields(q):
    j=json.loads(Path(ledger_path(q)).read_text())
    assert (j.get("ticker") or j.get("symbol"))=="VIX"
    z=j.get("sources",{}).get(q["period"]) or j.get("periods",{}).get(q["period"],{}).get("signed_source_VND") or j
    a=z["b01"]
    p=z.get("b02") or z.get("b02_quarter") or z["b02_q4"]
    f={"total_assets":str(a["total_assets"]),"equity":str(a["equity"]),"net_profit":str(p["net_profit"])}
    for k in f:
        assert D(f[k])==D(q[k])*1000000
    return f
q=rows[0]
m=q["source_validation"]["derived_ratio_basis"]
j=json.loads(Path(m["opening_audit"]).read_text(),parse_float=D)
assert j["status"]=="source_verified" and j["scope"]=="separate" and j["visual_reviewed"] is True
o=j["opening_vnd"]; c=fields(q)
assert D(o["assets"])==D(o["liabilities"])+D(o["equity"])
assert o["assets"]=="19606325397605" and o["equity"]=="16044740899438"
assert m["opening_period"]=="2024-12-31" and m["closing_period"]==q["period"] and m["annualization_factor"]==4
assert m["opening_assets_vnd"]==o["assets"] and m["opening_equity_vnd"]==o["equity"]
assert m["closing_assets_vnd"]==c["total_assets"] and m["closing_equity_vnd"]==c["equity"]
assert m["net_profit_vnd"]==c["net_profit"]
a=(D(o["assets"])+D(c["total_assets"]))/2
e=(D(o["equity"])+D(c["equity"]))/2
assert q["average_total_assets"]==a/1000000 and q["average_equity"]==e/1000000
assert q["roa"]==(D(c["net_profit"])*400/a).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("7.41")
assert q["roe"]==(D(c["net_profit"])*400/e).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("9.17")
for i,q in enumerate(rows):
    if q["period"] not in expected: continue
    p=rows[i-1]
    o,c=fields(p),fields(q)
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="separate"
    assert m["opening_period"]==p["period"] and m["closing_period"]==q["period"]
    assert m["opening_source_ledger"]==ledger_path(p)
    assert m["closing_source_ledger"]==ledger_path(q)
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
assert sum(q["period"] in expected for q in rows)==6
print("PASS VIX seven quarterly ratio pairs from exact signed-source ledgers")

# Historical P/B: actual quarter-end shares, not future capital.
pb_audit=json.loads(Path("reports/source-audits/VIX-2025Q1-2026Q3-historical-pb.json").read_text(),parse_float=D)
assert pb_audit["scope"]=="separate"
assert pb_audit["q3_2025_corroboration"]["source_text_exact_code006_verified"] is True
assert pb_audit["q3_2025_corroboration"]["source_visual_pending"] is True
assert pb_audit["rights_2026"]["offering_completed"]=="2026-04-20"
assert pb_audit["rights_2026"]["issued_shares"]+1531429858==2450287772
expected_pb={"2025-Q1":(12250,1458513173,"1.09"),"2025-Q2":(12750,1531429858,"1.10"),"2025-Q3":(36100,1531429858,"2.74"),"2025-Q4":(22500,1531429858,"1.61"),"2026-Q1":(16650,1531429858,"1.18"),"2026-Q2":(16900,2450287772,"1.27"),"2026-Q3":(12300,2572788533,"0.96")}
for q in rows:
    price,shares,pb=expected_pb[q["period"]]
    ev=next(x for x in pb_audit["periods"] if x["period"]==q["period"])
    m=q["source_validation"]["pb_basis"]
    assert D(ev["equity_vnd"])==q["equity"]*1000000
    assert ev["shares_visual_reviewed"] or q["period"]=="2025-Q3"
    assert m["audit"]=="reports/source-audits/VIX-2025Q1-2026Q3-historical-pb.json" and m["ordinary_shares_outstanding"]==shares
    assert m["price_source"]==ev["price_source"] and m["shares_source"]==ev["shares_source"]
    assert (q["price"],q["shares_outstanding"],q["pb"])==(price,shares,D(pb))
    assert {"pb","price","market_cap"}.issubset(q["financial_line_items_manually_verified_fields"])
    assert not {"pb","price","market_cap"}.intersection(q.get("financial_line_items_rejected_fields",[]))
    bv=q["equity"]*1000000/shares
    assert abs(q["bvps"]-bv)<D("0.000001")
    assert q["pb"]==(D(price)/bv).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert q["market_cap"]==D(price*shares)/1000000
    assert m["basis_type"]==ev["basis_type"]
    if q["period"]=="2026-Q1":
        assert m["basis_type"]=="reported_shares_paid_rights_subscription_open"
        assert q["shares_outstanding"]==1531429858 and q["equity"]==D("21593133.346695")
print("PASS VIX seven P/B periods and paid-rights actual quarter-end basis")
