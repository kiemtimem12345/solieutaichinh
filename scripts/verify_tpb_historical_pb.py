"""TPB seven periods, same-vintage equity/NCI and dividend timing (offline)."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json
a=json.loads(Path("reports/source-audits/TPB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-TPB.json").read_text(),parse_float=D)["items"]
e=a["ownership_evidence"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint"]["price_downloads_after_recovery"]==0
assert e["audited_fy2025"]["prior_outstanding"]+e["stock_dividend_2025"]["added"]==e["audited_fy2025"]["outstanding"]==2774046873
assert e["annual2024"]["outstanding"]==e["pre_2025_dividend"]["ordinary_candidate"]==2641956196
assert e["stock_dividend_2025"]["ex_date"]>"2025-09-30"
assert e["stock_dividend_2026"]["ex_date"]>"2026-09-30"
assert e["h1_2026_parent"]["outstanding"]==e["q3_2026_parent_share_note"]["outstanding"]==2774046873
expected_nci=[98,98,98,3735052,3678856,3751422,3820587]
for i,(q,p) in enumerate(zip(rows,a["periods"])):
    assert q["period"]==p["period"] and q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==p["group_equity_million_vnd"]
    nci=expected_nci[i]
    assert q["bank_non_controlling_equity"]==q["non_controlling_interest_equity"]==p["nci_million_vnd"]==nci
    assert q["parent_equity"]==p["parent_equity_million_vnd"]==q["equity"]-nci
    n=q["shares_outstanding"]
    assert n==p["ordinary_shares"]==(2641956196 if i<3 else 2774046873)
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="TPB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"] and x["close"]*1000==q["price"]
    assert q["market_cap"]==D(q["price"]*n)/1000000
    assert abs(q["bvps"]-D(q["parent_equity"]*1000000)/n)<D(".000001")
    assert q["pb"]==p["pb"]==(D(q["price"]*n)/(q["parent_equity"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    m=q["source_validation"]["pb_basis"]
    assert m["scope"]=="consolidated" and m["ordinary_shares_outstanding"]==n and m["share_visual_verified"] is False
    assert q["roa"] is not None and q["roe"] is not None
    if q["period"]=="2025-Q4":
        v=a["vintage_policy"]["q4_2025"]
        assert q["equity"]==v["canonical_equity"] and nci==v["canonical_nci"]
print("PASS TPB seven P/B, exact NCI, dividend bridge, cached prices only")
