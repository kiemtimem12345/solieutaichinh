"""GEG: source-backed ordinary accounting-capital P/B, not contractual liquidation preference."""
import json
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
rows=json.loads(Path("data/financials-GEG.json").read_text(),parse_float=D)["items"]
a=json.loads(Path("reports/source-audits/GEG-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
assert a["status"]=="seven_accounting_capital_basis_ratios_source_verified_contractual_claims_unquantified"
assert a["price_recovery"]["exact_price_volume_match_periods"]==7 and a["q3_recovery"]["resolved"]
expected={"2025-Q1":"1.22","2025-Q2":"1.35","2025-Q3":"1.34","2025-Q4":"1.25","2026-Q1":"1.29","2026-Q2":"1.20","2026-Q3":"0.95"}
assert len([q for q in rows if "hợp nhất" in q["report_type"]])==7
for q in rows:
    if "hợp nhất" not in q["report_type"]:
        assert q.get("pb") is None
        continue
    e=next(x for x in a["periods"] if x["period"]==q["period"])
    b=e["b01_visual"]; m=q["source_validation"]["pb_basis"]
    assert m["basis_type"]=="ordinary_book_capital_less_reported_preferred_contribution" and m["scope"]=="consolidated"
    assert m["contractual_priority_claim_fully_quantified"] is False and m["dividends_already_recognized_no_double_deduction"]
    assert D(b["group_equity_vnd"])==q["equity"]*1000000
    assert D(b["nci_vnd"])==q["non_control_interest_equity"]*1000000
    parent=q["equity"]-q["non_control_interest_equity"]
    assert parent==q["parent_equity"]==D(b["parent_equity_vnd"])/1000000
    pref=D("642000") if q["period"]<="2025-Q3" else D("564960")
    assert pref==q["preferred_contributed_equity"]==D(b["preferred_capital_vnd"])/1000000
    equity=parent-pref
    assert equity==q["common_book_equity_million_vnd"]==m["common_book_equity_million_vnd"]
    shares=376220525 if q["period"]>="2026-Q2" else 358308371
    assert shares==q["shares_outstanding"]==m["ordinary_shares_outstanding"]==D(b["ordinary_capital_vnd"])/10000
    assert not b["treasury_line_present"]
    p=e["price_evidence"]; v,c=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert p["exact_match"] and p["date"]==m["price_date"] and v["row"]["code"]==c["row"]["Symbol"]=="GEG"
    assert v["raw_thousand_vnd"]*1000==c["raw_thousand_vnd"]*1000==q["price"] and v["volume"]==c["volume"]
    assert q.get("bvps") is None
    assert abs(q["bvps_common_book_vnd"]-equity*1000000/shares)<D("0.000001")
    assert q["market_cap"]==D(q["price"]*shares)/1000000
    assert q["pb"]==(D(q["price"]*shares)/(equity*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(expected[q["period"]])
    if q["period"]=="2026-Q3":
        note=e["consolidated_note24"]
        assert note["visually_reviewed"] and note["ordinary_outstanding"]==shares
        assert note["preferred_outstanding"]==56496000 and note["nci_vnd"]==b["nci_vnd"]=="1581100532967"
        assert D(note["buyback_2025_capital_reduction_vnd"])+D(note["buyback_2025_premium_reduction_vnd"])==D(note["buyback_2025_total_equity_reduction_vnd"])
        assert note["preference_dividend_already_deducted_vnd"]==e["consolidated_preference_dividend_payable"]["amount_vnd"]=="16948800000"
print("PASS GEG seven labeled accounting-capital P/B; exact ordinary shares, NCI, preference contributed capital, no double deduction")
