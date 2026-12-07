"""CTG offline P/B and December stock dividend timing regression."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json
a=json.loads(Path("reports/source-audits/CTG-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-CTG.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint"]["price_downloads_after_recovery"]==0
e=a["corporate_action"]
assert e["before"]+e["added"]==e["after"]==7766944637
assert e["ex_date"]<e["notice_date"]<"2025-12-31"<e["vsdc_notice_date"]
assert e["treasury"]==e["other_shares"]==0
for v in a["ownership_visual_notes"].values():
    assert v["ordinary_outstanding"]==v["prior_year_end"]==e["after"] and v["treasury"]==v["preferred"]==0
expected={"2025-Q1":[41450,5369991748,152930931,1051241,"1.46"],"2025-Q2":[41900,5369991748,162723916,1102280,"1.38"],"2025-Q3":[50800,5369991748,168715041,1165959,"1.62"],"2025-Q4":[35750,7766944637,178448572,1206433,"1.56"],"2026-Q1":[34600,7766944637,187442663,1249495,"1.43"],"2026-Q2":[33950,7766944637,198956547,1257755,"1.33"],"2026-Q3":[30000,7766944637,206171324,1294233,"1.13"]}
for q in rows:
    p=next(p for p in a["periods"] if p["period"]==q["period"])
    price,n,eq,nci,pb=expected[q["period"]]
    assert q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==p["group_equity_million_vnd"]==eq+nci
    assert q["parent_equity"]==p["parent_equity_million_vnd"]==eq
    assert q["non_controlling_interest_equity"]==q["bank_non_controlling_equity"]==p["nci_million_vnd"]==nci
    assert q["shares_outstanding"]==p["ordinary_shares"]==n
    assert p["treasury_shares"]==p["preferred_shares"]==0
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="CTG"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"]
    assert x["close"]*1000==q["price"]==price
    assert q["market_cap"]==D(price*n)/1000000
    assert abs(q["bvps"]-D(eq*1000000)/n)<D(".000001")
    assert q["pb"]==D(pb)==(D(price*n)/(eq*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    m=q["source_validation"]["pb_basis"]
    assert m["ordinary_shares_outstanding"]==n and m["parent_equity_million_vnd"]==eq and m["nci_million_vnd"]==nci
    assert q["roa"] is not None and q["roe"] is not None
    if q["period"]=="2025-Q4":
        assert q["equity"]==179655005 and n==e["after"] and price==35750
print("PASS CTG seven historical P/B, December stock dividend, audited equity, cached raw prices")
