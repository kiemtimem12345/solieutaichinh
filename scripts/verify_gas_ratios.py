import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
all_rows=json.loads(Path("data/financials-GAS.json").read_text(),parse_float=D)["items"]
rows=[r for r in all_rows if "hợp nhất" in r["report_type"]]
assert len(rows)==7
assert rows[0]["period"]=="2025-Q1" and rows[0].get("roa") is None and rows[0].get("roe") is None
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
print("PASS GAS six consolidated as-filed quarterly ratio pairs; parent scope separately verified; consolidated as-filed unchanged")
