"""SHB recognized-capital P/B, treasury and audited-vintage regression (offline)."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/SHB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-SHB.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7 and a["checkpoint"]["price_downloads_this_step"]==0
h=a["h1_review"]
assert h["assets"]-h["liabilities"]==h["equity"]==75309442
assert h["registered_issued"]-h["treasury"]==h["reported_end_period_outstanding"]==4593703838
assert h["actual_outstanding_at_report_issue"]-h["reported_end_period_outstanding"]==750000000
c=h["proceeds_million_vnd"]
assert c["private"]+c["esop"]+c["rights"]==c["total"]==10018425
assert a["regulatory_timing"]["decision_date"]>"2026-09-30"
assert a["fy2025_vintage"]["audited_equity"]-a["fy2025_vintage"]["first_issued_equity"]==135229
assert h["equity"]-a["periods"][5]["group_equity_million_vnd"]==155404
assert a["fy2025_vintage"]["audited_assets"]-a["fy2025_vintage"]["audited_liabilities"]==68130938
for q,p in zip(rows,a["periods"]):
    assert q["period"]==p["period"] and q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==sum(p["equity_components"].values())==p["group_equity_million_vnd"]
    assert q["parent_equity"]==q["equity"] and q["non_controlling_interest_equity"]==0
    assert p["issued"]-496186==p["issued_less_treasury_notice"]
    n=q["shares_outstanding"]
    assert n==p["reported_ordinary_outstanding"]
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="SHB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"] and x["close"]*1000==q["price"]
    m=q["source_validation"]["pb_basis"]
    assert m["parent_equity_million_vnd"]==q["equity"] and m["ordinary_shares_outstanding"]==n
    if q["period"] in {"2026-Q2","2026-Q3"}:
        assert m["basis_type"]=="reported_accounting_shares_capital_recognition_pending" and n==4593703838
        assert q["issuer_notice_outstanding_shares"]==5343703838 and q["bvps"] is None and q["market_cap"] is None
        bvps=q["bvps_accounting_capital_vnd"]; cap=q["market_value_accounting_proxy_million_vnd"]
    else:
        assert m["basis_type"]=="issuer_reported_ordinary_outstanding" and n==p["issued_less_treasury_notice"]
        bvps=q["bvps"]; cap=q["market_cap"]
    assert abs(bvps-D(q["equity"]*1000000)/n)<D(".000001")
    assert cap==D(q["price"]*n)/1000000
    assert q["pb"]==(D(q["price"]*n)/(q["equity"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert q["roa"] is not None and q["roe"] is not None
    if p["alternate_vintage"]:
        v=p["alternate_vintage"]; assert m["alternate_vintage"]==v
        assert v["pb"]==(D(q["price"]*n)/(v["equity_million_vnd"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    if q["period"]=="2026-Q2":
        assert (bvps/10).quantize(D("1"),rounding=ROUND_HALF_UP)*10==16360
app=Path("assets/app.js").read_text()
assert app.count("reported_accounting_shares_capital_recognition_pending")>=5 and app.count("theo vốn đã ghi nhận")>=5
print("PASS SHB seven cached prices, five standard P/B, two explicitly labeled recognized-capital proxies, reviewed vintages")
