import json
from decimal import Decimal
from pathlib import Path
rows=json.loads(Path("data/financials-VCI.json").read_text(),parse_float=Decimal)["items"]
rows=sorted(rows,key=lambda q:q["period"])
expected=[("2025-Q1","4.69","9.24"),("2025-Q2","3.22","5.88"),("2025-Q3","6.51","13.39"),("2025-Q4","5.39","11.55"),("2026-Q1","3.73","7.72"),("2026-Q2","2.61","5.82"),("2026-Q3","3.67","8.62")]
assert len(rows)==len(expected)==7
for i,(q,(period,roa,roe)) in enumerate(zip(rows,expected)):
    assert q["period"]==period and q["unit"]=="triệu VND"
    assert "không có công ty con" in q["report_type"]
    if i==0:
        m=q["source_validation"]["derived_ratio_basis"]
        audit=json.loads(Path(m["opening_audit"]).read_text(),parse_float=Decimal)
        assert audit["production_eligible"] is True and audit["status"]=="source_verified"
        assert m["opening_source_status"]=="verified_original_signed_visual"
        assert m["opening_source_sha256"]==audit["visual_evidence"]["source_sha256"]
        assert m["opening_period"]=="2024-12-31" and m["annualization_factor"]==4
        a,e=m["opening_assets_million_vnd"],m["opening_equity_million_vnd"]
        assert a==Decimal("26592124.479240") and e==Decimal("12944305.447861")
        assert a-e==Decimal("13647819.031379")
        assert m["closing_assets_million_vnd"]==q["total_assets"]
        assert m["closing_equity_million_vnd"]==q["equity"]
        assert m["net_profit_million_vnd"]==q["net_profit"]
        aa,ae=(a+q["total_assets"])/2,(e+q["equity"])/2
        assert q["average_total_assets"]==aa and q["average_equity"]==ae
        assert q["roa"]==(q["net_profit"]*400/aa).quantize(Decimal(".01"))==Decimal(roa)
        assert q["roe"]==(q["net_profit"]*400/ae).quantize(Decimal(".01"))==Decimal(roe)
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
print("PASS VCI seven quarterly ratios; Q1 opening balance visually verified")
