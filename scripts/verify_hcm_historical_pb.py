"""Exact HCM P/B for seven accounting basis quarters; explicit Q3 capital timing label."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text(),parse_float=D)
a=load("reports/source-audits/HCM-2025Q1-2026Q3-pb-checkpoint.json")
rows=load("data/financials-HCM.json")["items"]
assert len(rows)==len(a["periods"])==len(a["price_evidence"]["rows"])==7
holds=set()
count=0
for r,x,p in zip(rows,a["periods"],a["price_evidence"]["rows"]):
    assert r["period"]==x["period"]==p["period"]
    v,c=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert v["row"]["code"]==c["row"]["Symbol"]=="HCM"
    assert v["row"]["date"]==p["date"]
    assert c["row"]["Ngay"]=="/".join(reversed(p["date"].split("-")))
    assert p["price_match"] and p["volume_match"]
    assert v["raw_thousand_vnd"]==c["raw_thousand_vnd"] and v["volume"]==c["volume"]
    assert v["raw_thousand_vnd"]*1000==p["price_vnd"]==x["price_vnd"]
    s=x["share_evidence"]
    assert s["issued"]-s["treasury"]==s["book_outstanding"]
    eq=x["equity_exact_vnd"]
    assert r["equity"]*1000000-eq==x["existing_equity_difference_vnd"]
    assert abs(r["equity"]*1000000-eq)/eq<=D(".001")
    if r["period"] in holds:
        assert r.get("pb") is None and x["pb"] is None
        assert x["status"]=="capital_timing_exception_pb_withheld"
        continue
    assert r["shares_outstanding"]==x["shares_outstanding"]==s["book_outstanding"]
    cap=r["price"]*r["shares_outstanding"]
    if r["period"]=="2026-Q3":
        assert cap==x["accounting_market_cap_vnd"]==r["source_validation"]["pb_basis"]["accounting_market_cap_vnd"]
        assert r.get("market_cap") is None
        assert r["source_validation"]["pb_basis"]["basis_type"]=="reported_accounting_shares_capital_recognition_pending"
        assert r["source_validation"]["pb_basis"]["issuer_notice_outstanding_shares"]==1371945838
        assert r["pb"]==D("1.77")
    else:
        assert cap==x["market_cap_vnd"]==r["market_cap"]*1000000
    assert r["parent_equity"]*1000000==eq
    assert r["pb"]==x["pb"]==(D(cap)/eq).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert abs(r["bvps"]-D(eq)/r["shares_outstanding"])<D(".000001")
    b=r["source_validation"]["pb_basis"]
    assert b["scope"]==("issuer_standalone" if r["period"]=="2026-Q3" else "separate") and b["nci_applicable"] is False and b["volume_crosscheck_status"]=="matched"
    count+=1
assert count==7
assert a["ownership"]["q3_2025"]["notice_outstanding"]-a["ownership"]["q3_2025"]["book_outstanding"]==359985557
assert a["ownership"]["q3_2026"]["recognition_evidence"]["month"]=="2026-10"
assert all(rows[-1].get(k) is None for k in ("operating_cash_flow","net_cash_change","cash_beginning"))
assert a["ownership"]["q3_2025"]["source_declares_increase_incomplete_at_2025_09_30"] is True
assert a["ownership"]["q3_2025"]["ssc_receipt_date"]=="2025-10-08"
assert rows[2]["pb"]==D("1.81") and rows[2]["shares_outstanding"]==719971114
assert a["ownership"]["q3_2026"]["recognition_evidence"]["book_recognition_date"]=="2026-10-09"
assert a["ownership"]["q3_2026"]["diagnostic_only"]["publish"] is False
c=a["cash_q3"]["additional_review"]
assert all(v==0 for v in c["checks"].values())
h,q,z=(c[k] for k in ("h1_components_vnd","q3_ytd_components_vnd","quarter_components_vnd"))
assert all(q[k]-h[k]==z[k] for k in h)
assert z["capex"]+z["disposal"]==c["quarter_cfi_candidate_vnd"]
assert z["borrowings"]+z["repayments"]+z["dividends"]==c["quarter_cff_candidate_vnd"]
assert c["june_term_deposit_reclassification_vnd"] is None
assert rows[-1]["investing_cash_flow"]*1000000==c["quarter_cfi_candidate_vnd"]
assert rows[-1]["financing_cash_flow"]*1000000==c["quarter_cff_candidate_vnd"]
assert a["ownership"]["q3_2026"]["published_basis"]["market_cap_not_legal"] is True
print("PASS HCM seven accounting-basis P/B with Q3 label, exact CFI/CFF; CFO and legal market cap quarantined")

assert a["scope_evidence"]["scope"]=="issuer_standalone"
assert all(r["source_validation"]["source_scope"]=="issuer_standalone" and r["source_validation"]["source_scope_verified"] is True for r in rows)
assert all(r["source_validation"].get("scope_evidence_audit")=="reports/source-audits/HCM-2025Q1-2026Q3-pb-checkpoint.json" for r in rows[:-1])
print("PASS HCM all seven issuer standalone reporting scopes")
