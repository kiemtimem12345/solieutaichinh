"""KDH historical valuation regression; original statement figures remain immutable."""
import json
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
root=Path(__file__).resolve().parents[1]
ledger=json.loads((root/"reports/source-audits/KDH-2025Q1-2026Q3-pb-checkpoint.json").read_text(),parse_float=D)
rows=json.loads((root/"data/financials-KDH.json").read_text(),parse_float=D)["items"]
expected=[D(x) for x in ("1.88","1.68","2.10","1.91","1.55","1.30","0.92")]
assert len(rows)==len(ledger["periods"])==7
for i,(r,p) in enumerate(zip(rows,ledger["periods"])):
    b=p["exact_thousand_vnd"]
    assert r["period"]==p["period"]
    assert p["source_unit"]=="nghìn VND"
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]
    assert b["equity"]==sum(b[k] for k in ("share_capital","share_premium","development_investment_fund","retained_earnings","non_controlling_interest_equity"))
    assert set(p["checks_thousand_vnd"].values())=={0}
    for k,v in b.items(): assert D(r[k])*1000==v,(r["period"],k)
    assert r["verification_status"]=="issuer_signed_original_source_verified"
    assert r["source_validation"]["scope_status"]=="consolidated"
    assert r["source_validation"]["pb_basis"]["share_visual_verified"]
    assert b["share_capital"]*1000==r["shares_outstanding"]*10000
    assert r["shares_outstanding"]==p["shares_outstanding"]==(1011142565 if i<2 else 1122214899)
    parent=b["equity"]-b["non_controlling_interest_equity"]
    assert r["parent_equity"]*1000==p["parent_equity_thousand_vnd"]==parent
    assert len(p["price_evidence"]["sources"])==2
    assert all(s["close_vnd"]==r["price"]==p["price_vnd"] for s in p["price_evidence"]["sources"])
    assert r["market_cap"]*1000000==p["market_cap_vnd"]==r["price"]*r["shares_outstanding"]
    assert abs(r["bvps"]-D(parent*1000)/r["shares_outstanding"])<D("0.000001")
    assert r["pb"]==p["pb"]==(D(p["market_cap_vnd"])/(parent*1000)).quantize(D(".01"),rounding=ROUND_HALF_UP)==expected[i]
    if "adjusted_close_not_used" in p["price_evidence"]: assert r["price"]!=p["price_evidence"]["adjusted_close_not_used"]
    assert r["source_validation"]["pb_basis"]["parent_equity_vnd"]==parent*1000
    # Original statement evidence is preserved verbatim.
    for k,v in p["prior_source_validation"].items(): assert r["source_validation"][k]==v
for i in (1,3,5):
    p=ledger["periods"][i]
    assert p["exact_thousand_vnd"]["equity"]!=p["original_quarter_comparison_thousand_vnd"]["equity"]
    assert p["exact_thousand_vnd"]["non_controlling_interest_equity"]!=p["original_quarter_comparison_thousand_vnd"]["nci"]
assert ledger["periods"][5]["ownership"]["reviewed_text_verified"]
assert not ledger["periods"][5]["ownership"]["reviewed_b01_visual_verified"]
assert ledger["corporate_actions"]["2026"]["ex_date"]>"2026-09-30"
assert rows[2]["shares_outstanding"]-rows[1]["shares_outstanding"]==101112334+9960000
print("PASS KDH 7 historical valuations, 21 exact thousand-VND identities, vintage and raw-close guards")
