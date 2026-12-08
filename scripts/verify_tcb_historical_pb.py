"""TCB historical valuation, Q3 ESOP recognition and cached prices."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/TCB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-TCB.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint"]["price_downloads_after_recovery"]==0
e=a["share_evidence"]["esop_2025"]
assert e["before"]+e["added"]==e["after"]==7086240414 and e["treasury_before"]==e["treasury_after"]==0
assert a["share_evidence"]["q3_2025"]["reported_ordinary"]==e["before"]
assert a["share_evidence"]["fy_2025_cashflow_visual"]["share_issue_net_proceeds_million_vnd"]==213822
for q,p in zip(rows,a["periods"]):
    assert q["period"]==p["period"] and q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==sum(p["equity_components"].values())
    assert q["parent_equity"]==p["parent_equity_million_vnd"]==q["equity"]-q["bank_non_controlling_equity"]
    assert q["non_controlling_interest_equity"]==q["bank_non_controlling_equity"]==p["nci_million_vnd"]
    n=q["shares_outstanding"]; assert n==p["ordinary_shares"]
    assert (D(n)*10000/1000000).quantize(D("1"),rounding=ROUND_HALF_UP)==p["equity_components"]["charter_capital"]
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="TCB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"] and x["close"]*1000==q["price"]==p["fallback_price_observation"]["raw_price_vnd"]
    m=q["source_validation"]["pb_basis"]
    assert m["ordinary_shares_outstanding"]==n and m["parent_equity_million_vnd"]==q["parent_equity"]
    if q["period"]=="2025-Q3":
        assert m["basis_type"]=="reported_accounting_shares_capital_recognition_pending" and n==e["before"]
        assert q["issuer_notice_outstanding_shares"]==e["after"] and q["bvps"] is None and q["market_cap"] is None
        assert m["recognition_reason_unconfirmed"] and q["pb"]==D("1.63")
        bvps=q["bvps_accounting_capital_vnd"]; cap=q["market_value_accounting_proxy_million_vnd"]
    else:
        assert m["basis_type"]=="issuer_reported_ordinary_outstanding"
        bvps=q["bvps"]; cap=q["market_cap"]
    assert abs(bvps-D(q["parent_equity"]*1000000)/n)<D(".000001")
    assert cap==D(q["price"]*n)/1000000
    assert q["pb"]==(D(q["price"]*n)/(q["parent_equity"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert q["roa"] is not None and q["roe"] is not None
app=Path("assets/app.js").read_text()
assert "fmt(reported)" in app and "fmt(issued)" in app
assert "750 triệu CP phát hành thêm đang chờ sửa giấy phép" not in app
print("PASS TCB seven historical P/B, six standard, one labeled accounting proxy, cached dual-source prices")
