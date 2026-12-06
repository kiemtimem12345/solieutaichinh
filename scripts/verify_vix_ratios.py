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
