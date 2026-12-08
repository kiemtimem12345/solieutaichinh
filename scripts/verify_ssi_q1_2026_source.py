from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json

def load(path):
    return json.loads(Path(path).read_text(), parse_float=D)

a=load("reports/source-audits/SSI-2026Q1-recovery-checkpoint.json")
rows=load("data/financials-SSI.json")["items"]
r=next(x for x in rows if x["period"]=="2026-Q1")
q=a["canonical_exact_vnd"]
o=a["opening_verified_vnd"]
s=a["q1_ownership_evidence"]
p=a["pb_candidate"]
assert r["unit"]=="triệu VND" and r["source_validation"]["source_scope"]=="consolidated"
for k,v in q.items():
    assert D(r[k])*1000000==v,k
    assert k in r["financial_line_items_manually_verified_fields"],k
assert all(v==0 for v in a["original_visual_evidence"]["checks"].values())
assert all(v==0 for v in a["original_visual_evidence"]["original_vs_H1_minus_Q2_differences"].values())
assert q["total_assets"]==q["total_liabilities"]+q["equity"]==q["current_assets"]+q["non_current_assets"]
assert q["equity"]-q["noncontrolling_equity"]==q["parent_equity"]
assert q["pretax_profit"]-q["income_tax"]==q["net_profit"]==q["net_profit_attributable"]+q["net_profit_noncontrolling"]
assert q["operating_cash_flow"]+q["investing_cash_flow"]+q["financing_cash_flow"]==q["net_cash_change"]
assert q["cash_beginning"]+q["net_cash_change"]==q["cash_ending"]==q["cash_and_equivalents"]
assert sum(q[k] for k in ["share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"])==q["financing_cash_flow"]
assert "foreign_exchange_effect" not in r and "broker_customer_deposits" not in r
assert r["roa"]==(D(q["net_profit"])*800/(o["assets"]+q["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r["roe"]==(D(q["net_profit"])*800/(o["equity"]+q["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert s["issued"]*10000==q["share_capital"] and s["issued"]-s["treasury"]==r["shares_outstanding"]==s["outstanding"]
prices=load(p["price_audit"])["periods"]
price=next(x for x in prices if x["period"]=="2026-Q1")
assert price["exact_match"] and r["price"]==price["price_vnd"]==p["price_vnd"]
cap=r["price"]*r["shares_outstanding"]
assert D(r["market_cap"])*1000000==cap
assert r["pb"]==(D(cap)/q["parent_equity"]).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert abs(r["bvps"]-D(q["parent_equity"])/r["shares_outstanding"])<D(".000001")
assert r["source_validation"]["share_visual_verified"] is False
assert r["source_validation"]["detail_mapping_pending"] is True
old=next(x for x in rows if x["period"]=="2025-Q1")
assert old["broker_afs_loss"]==D("4741.29139") and old["broker_provision_expense"]==0
assert all(v==0 for v in a["q2_reviewed_bridge_candidate"]["checks"].values())
assert a["q2_reviewed_bridge_candidate"]["status"]=="reviewed_H1_minus_original_Q1_not_first_issued_Q2"
print("PASS SSI Q1 2026 exact source values, ratios, historical P/B, AFS mapping and reviewed Q2 cash bridge")
