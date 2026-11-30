import json
from pathlib import Path
rows={r["period"]:r for r in json.loads(Path("data/financials-VCB.json").read_text())["items"]}
for period, prior, roa, roe in [("2026-Q2","2026-Q1",2.23,24.12),("2026-Q3","2026-Q2",1.35,14.40)]:
    q,p=rows[period],rows[prior]
    assert q["unit"]==p["unit"]=="triệu VND"
    assert "hợp nhất" in q["report_type"].lower() and "hợp nhất" in p["report_type"].lower()
    assert q["average_total_assets"]==(q["total_assets"]+p["total_assets"])/2
    assert q["average_equity"]==(q["equity"]+p["equity"])/2
    assert q["roa"]==round(q["net_profit"]*400/q["average_total_assets"],2)==roa
    assert q["roe"]==round(q["net_profit"]*400/q["average_equity"],2)==roe
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="consolidated" and m["opening_period"]==prior and m["closing_period"]==period
    assert m["annualization_factor"]==4
    assert m["net_profit_million_vnd"]==q["net_profit"]
    for k,field in [("assets","total_assets"),("equity","equity")]:
        assert m["opening_"+k+"_million_vnd"]==p[field]
        assert m["closing_"+k+"_million_vnd"]==q[field]
print("PASS VCB Q2/Q3 2026 annualized ratios and source inputs")
