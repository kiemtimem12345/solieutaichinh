"""BID offline historical valuation and Q1 private placement timing regression."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json
a=json.loads(Path("reports/source-audits/BID-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-BID.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint"]["price_downloads_this_step"]==0
e=a["ownership_evidence"]["q1_2026"]
assert e["before"]+e["added"]==e["after"]==7280065210
assert e["placement_end"]<e["issuer_notice_date"]<"2026-03-31"<a["registration_history"][1]["date"]
assert e["treasury"]==e["preferred"]==0
assert a["ownership_evidence"]["q2_2026"]["ordinary_outstanding"]==e["after"]
assert e["after"]+a["registration_history"][2]["added"]==a["ownership_evidence"]["q3_2026"]["ordinary_outstanding"]
expected={"2025-Q1":[38750,7021361917,150549719,5356591,"1.81"],"2025-Q2":[36300,7021361917,157361615,5376739,"1.62"],"2025-Q3":[40000,7021361917,162550097,5436604,"1.73"],"2025-Q4":[38900,7021361917,168045367,5565938,"1.63"],"2026-Q1":[39400,7280065210,184988949,5634211,"1.55"],"2026-Q2":[42400,7280065210,193049829,5728181,"1.6"],"2026-Q3":[35950,7778229473,197163322,5856569,"1.42"]}
for q in rows:
    p=next(p for p in a["periods"] if p["period"]==q["period"])
    price,n,eq,nci,pb=expected[q["period"]]
    assert q["unit"]=="triệu VND" and "hợp nhất" in q["report_type"]
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==p["group_equity_million_vnd"]==eq+nci
    assert q["parent_equity"]==p["parent_equity_million_vnd"]==eq
    assert q["non_controlling_interest_equity"]==q["bank_non_controlling_equity"]==p["nci_million_vnd"]==nci
    assert q["shares_outstanding"]==p["ordinary_shares"]==n
    assert p["treasury_shares"]==p["preferred_shares"]==0
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="BID"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"]
    assert x["close"]*1000==q["price"]==price
    assert q["market_cap"]==D(price*n)/1000000
    assert abs(q["bvps"]-D(eq*1000000)/n)<D(".000001")
    assert q["pb"]==D(pb)==(D(price*n)/(eq*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    m=q["source_validation"]["pb_basis"]
    assert m["ordinary_shares_outstanding"]==n and m["parent_equity_million_vnd"]==eq and m["nci_million_vnd"]==nci
    assert q["roa"] is not None and q["roe"] is not None
    if q["period"]=="2026-Q1":
        assert n!=p["registered_shares_at_period_end"] and m["shares_source"]==e["source"]
print("PASS BID seven historical P/B, placement before VSDC registration, cached prices only")
