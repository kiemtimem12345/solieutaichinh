"""VPB offline historical P/B, ordinary shares and dividend transfer."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json
a=json.loads(Path("reports/source-audits/VPB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-VPB.json").read_text(),parse_float=D)["items"]
e=a["ownership_evidence"]; s=e["q3_2026_original"]; div=e["dividend_2026"]
assert len(rows)==len(a["periods"])==7 and a["checkpoint"]["price_downloads_after_recovery"]==0
assert div["before"]+div["added"]==div["after"]==s["outstanding"]==10000000000
assert s["prior_year_end"]==7933923601 and s["distribution_date"]=="2026-09-30"
assert s["other_capital_increase_million_vnd"]==s["retained_earnings_decrease_million_vnd"]==20660764
assert s["total_equity_effect"]==0 and s["reported_charter_capital_million_vnd"]==79339236
assert s["lookup_text_verified"] and s["signed_images_rendered"] and not s["signed_images_visually_reviewed"]
assert s["lookup_sha256"]==e["q3_2026_text_mirror"]["corroboration"]["lookup_pdf_sha256"]
assert s["signed_sha256"]==e["q3_2026_text_mirror"]["corroboration"]["original_signed_pdf_sha256"]
for i,(q,p) in enumerate(zip(rows,a["periods"])):
    assert q["period"]==p["period"] and q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==p["group_equity_million_vnd"]
    nci=q["signed_source_b02a_minority"]
    assert nci==q["bank_non_controlling_equity"]==q["non_controlling_interest_equity"]==p["nci_million_vnd"]
    assert q["parent_equity"]==p["parent_equity_million_vnd"]==q["equity"]-nci
    n=q["shares_outstanding"]
    assert n==p["ordinary_shares"]==(7933923601 if i<6 else 10000000000)
    z=p["price_evidence"]; x=z["sources"]["vndirect"]["row"]; y=z["sources"]["cafef"]["row"]
    assert z["exact_match"] and x["code"]==y["Symbol"]=="VPB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"] and x["close"]*1000==q["price"]
    assert q["market_cap"]==D(q["price"]*n)/1000000
    assert abs(q["bvps"]-D(q["parent_equity"]*1000000)/n)<D(".000001")
    assert q["pb"]==p["pb"]==(D(q["price"]*n)/(q["parent_equity"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert q["roa"] is not None and q["roe"] is not None
    m=q["source_validation"]["pb_basis"]
    assert m["scope"]=="consolidated" and m["ordinary_shares_outstanding"]==n
    if i==6:
        assert q["equity"]==200078254 and q["parent_equity"]==186963010 and q["pb"]==D("1.25")
        assert m["total_equity_adjustment_million_vnd"]==0
        assert m["other_capital_transfer_million_vnd"]==20660764
print("PASS VPB seven P/B, verified original stock dividend note, zero equity adjustment, cached prices")
