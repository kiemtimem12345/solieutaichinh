import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
rows = json.loads(Path("data/financials-VCK.json").read_text(), parse_float=D)["items"]
expected = {"2025-Q3":("12.64","33.72"),"2025-Q4":("9.26","18.97"),"2026-Q1":("9.72","16.77"),"2026-Q2":("8.74","14.41"),"2026-Q3":("7.39","11.30")}
assert len(rows)==7
assert rows[0]["period"]=="2025-Q1" and rows[0].get("roa") is None and rows[0].get("roe") is None
def fields(q):
    j=json.loads(Path(q["source_validation"]["source_audit_ledger"]).read_text())
    assert j["ticker"]=="VCK" and j["period"]==q["period"]
    f=next(j[k] for k in ("exact_vnd_fields","original_vnd_fields","original_exact_vnd_fields","original_Q4_exact_vnd_fields","source_current_vnd_fields") if k in j)
    for k in ("total_assets","equity","net_profit"):
        assert D(f[k])==D(q[k])*1000000
    return f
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
print("PASS VCK five additional quarterly ratio pairs from exact signed-source ledgers")
