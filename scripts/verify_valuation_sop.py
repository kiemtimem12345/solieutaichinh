"""Regression gate for proven valuation cases. Extend to every newly completed ticker."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json

EXPECTED = {"VCI": (7, 7), "VCK": (7, 4), "VIX": (7, 7), "VDS": (7, 7), "GAS": (7, 7), "PLX": (7, 7), "GEG": (7, 7), "IDC": (7, 7), "ACB": (7, 7), "BID": (7, 7), "CTG": (7, 7), "SHB": (7, 7), "STB": (7, 7), "TCB": (7, 7), "TPB": (7, 7), "VPB": (7, 7)}
ROOT = Path(__file__).resolve().parents[1]

def check(ticker, row):
    pb = row.get("pb")
    if pb is None:
        assert ticker == "VCK" and row["period"] in {"2025-Q1", "2025-Q2", "2025-Q3"}
        assert row.get("price") is None and row.get("shares_outstanding") is None
        return
    m = row["source_validation"]["pb_basis"]
    assert m["price_source"].startswith("https://") and m["shares_source"].startswith("https://")
    assert row["unit"] == "triệu VND"
    price, reported, equity = row["price"], row["shares_outstanding"], m["parent_equity_million_vnd"]
    assert isinstance(reported, int) and reported > 0 and price > 0 and equity > 0
    if m["scope"]=="consolidated":
        nci = row.get("non_control_interest_equity", row.get("non_controlling_interest_equity"))
        assert nci is not None and equity==row["equity"]-nci
    else:
        assert equity==row["equity"]
    assert m["price_unadjusted_vnd"] == price
    assert not row["source_validation"].get("manual_review_blocking_automatic_extraction")
    fields = {"pb", "price", "market_cap"}
    assert not fields.intersection(row.get("financial_line_items_rejected_fields", []))
    if row.get("core_financial_extraction_status") == "manual_review_required_pending_extraction":
        assert fields.issubset(row.get("financial_line_items_manually_verified_fields", []))
    if m.get("basis_type") == "post_entitlement_issuer_confirmed_allocation":
        assert (ticker, row["period"]) in {("VCI", "2026-Q1"), ("VDS", "2025-Q2")}
        shares = row["valuation_shares_outstanding"]
        assert shares == m["valuation_shares_outstanding"] and reported == m["reported_ordinary_shares_outstanding"]
        assert shares > reported
        assert row.get("market_cap") is None and row.get("bvps") is None
        bvps = row["bvps_post_right_vnd"]
        cap = row["market_cap_post_right_million_vnd"]
    elif m.get("basis_type") == "reported_accounting_shares_capital_recognition_pending":
        cases = {("SHB", "2026-Q2"): (4593703838, 5343703838), ("SHB", "2026-Q3"): (4593703838, 5343703838), ("TCB", "2025-Q3"): (7064851739, 7086240414)}
        expected_reported, expected_issued = cases[(ticker, row["period"])]
        assert reported == m["reported_ordinary_shares_outstanding"] == expected_reported
        assert m["issuer_notice_outstanding_shares"] == row["issuer_notice_outstanding_shares"] == expected_issued
        assert m["pending_capital_recognition"] is True
        assert row.get("market_cap") is None and row.get("bvps") is None
        shares = reported
        bvps = row["bvps_accounting_capital_vnd"]
        cap = row["market_value_accounting_proxy_million_vnd"]
    elif m.get("basis_type") == "ordinary_book_capital_less_reported_preferred_contribution":
        assert ticker=="GEG" and m["contractual_priority_claim_fully_quantified"] is False
        shares=reported
        assert m["ordinary_shares_outstanding"]==shares
        preferred=m["preferred_contributed_equity_million_vnd"]
        assert preferred==row["preferred_contributed_equity"] and preferred>0
        equity-=preferred
        assert equity==m["common_book_equity_million_vnd"]==row["common_book_equity_million_vnd"]
        assert row.get("bvps") is None
        bvps,cap=row["bvps_common_book_vnd"],row["market_cap"]
    else:
        shares = reported
        assert m["ordinary_shares_outstanding"] == shares
        bvps, cap = row["bvps"], row["market_cap"]
    assert abs(bvps - D(equity) * 1000000 / shares) < D("0.000001")
    assert cap == D(price * shares) / 1000000
    assert pb == (D(price * shares) / (equity * 1000000)).quantize(D(".01"), rounding=ROUND_HALF_UP)
    if (ticker, row["period"]) == ("VIX", "2026-Q1"):
        assert m["basis_type"] == "reported_shares_paid_rights_subscription_open"
        assert shares == 1531429858 and equity == D("21593133.346695")

for ticker, (period_count, pb_count) in EXPECTED.items():
    rows = json.loads((ROOT / "data" / f"financials-{ticker}.json").read_text(), parse_float=D)["items"]
    if ticker in {"GAS", "PLX", "GEG"}:
        rows = [r for r in rows if "hợp nhất" in r["report_type"]]
    assert len(rows) >= period_count and len(rows) <= 20
    historical = [r for r in rows if "2025-Q1" <= r["period"] <= "2026-Q3"]
    assert len(historical) == period_count
    assert sum(r.get("pb") is not None for r in historical) == pb_count
    for row in historical:
        assert row.get("roa") is not None and row.get("roe") is not None
        check(ticker, row)
print("PASS valuation SOP regression: 112 historical periods, 109 applicable P/B including three recognized-capital proxies, three prelisting blanks")
