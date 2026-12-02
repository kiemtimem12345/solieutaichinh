import json
from decimal import Decimal
from pathlib import Path
rows=json.loads(Path("data/financials-VCI.json").read_text(),parse_float=Decimal)["items"]
rows=sorted(rows,key=lambda q:q["period"])
expected=[("2025-Q1",None,None),("2025-Q2","3.22","5.88"),("2025-Q3","6.51","13.39"),("2025-Q4","5.39","11.55"),("2026-Q1","3.73","7.72"),("2026-Q2","2.61","5.82"),("2026-Q3","3.67","8.62")]
assert len(rows)==len(expected)==7
for i,(q,(period,roa,roe)) in enumerate(zip(rows,expected)):
    assert q["period"]==period and q["unit"]=="triệu VND"
    assert "không có công ty con" in q["report_type"]
    if i==0:
        assert q["roa"] is None and q["roe"] is None
        assert q.get("average_total_assets") is None and q.get("average_equity") is None
        pending=q["source_validation"]["derived_ratio_pending"]
        assert pending["production_eligible"] is False and pending["status"]=="pending_visual_source_review"
        audit=json.loads(Path(pending["audit"]).read_text())
        assert audit["production_eligible"] is False and audit["period"]==period
        continue
    m=q["source_validation"]["derived_ratio_basis"]
    assert m["scope"]=="single_company_no_subsidiaries"
    assert m["closing_period"]==period and m["annualization_factor"]==4
    p=rows[i-1]
    a,e=p["total_assets"],p["equity"]
    assert m["opening_period"]==p["period"]
    assert m["opening_assets_million_vnd"]==a
    assert m["opening_equity_million_vnd"]==e
    assert m["closing_assets_million_vnd"]==q["total_assets"]
    assert m["closing_equity_million_vnd"]==q["equity"]
    assert m["net_profit_million_vnd"]==q["net_profit"]
    aa,ae=(a+q["total_assets"])/2,(e+q["equity"])/2
    assert abs(q["average_total_assets"]-aa)<Decimal("0.0000001")
    assert abs(q["average_equity"]-ae)<Decimal("0.0000001")
    assert q["roa"]==(q["net_profit"]*400/aa).quantize(Decimal(".01"))==Decimal(roa)
    assert q["roe"]==(q["net_profit"]*400/ae).quantize(Decimal(".01"))==Decimal(roe)
print("PASS VCI six quarterly ratios; Q1 opening-balance candidate quarantined")
