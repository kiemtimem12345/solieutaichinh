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
assert r["source_validation"]["detail_mapping_pending"] is False
old=next(x for x in rows if x["period"]=="2025-Q1")
assert old["broker_afs_loss"]==D("4741.29139") and old["broker_provision_expense"]==0
assert all(v==0 for v in a["q2_reviewed_bridge_candidate"]["checks"].values())
assert a["q2_reviewed_bridge_candidate"]["status"]=="reviewed_H1_minus_original_Q1_not_first_issued_Q2"
print("PASS SSI Q1 2026 exact source values, ratios, historical P/B, AFS mapping and reviewed Q2 cash bridge")

# Q2 exact original-vs-reviewed core and complete historical valuation.
q2=a["q2_original_crosscheck"]
r2=next(x for x in rows if x["period"]=="2026-Q2")
assert all(v==0 for v in q2["checks"].values())
for k,v in q2["exact_vnd"].items():
    assert D(r2[k])*1000000==v,k
for k,v in q2["original_h1_cash_exact_vnd"].items():
    assert D(r2[k if k=="cash_beginning_reported_ytd" else k+"_ytd"])*1000000==v,k
assert r2["source_validation"]["manually_visual_reviewed"] is False
assert r2["source_validation"]["detail_mapping_pending"] is False
assert r2["net_profit"]==D("1231884.874326")
assert r2["roa"]==(D(q2["exact_vnd"]["net_profit"])*800/(q["total_assets"]+q2["exact_vnd"]["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r2["roe"]==(D(q2["exact_vnd"]["net_profit"])*800/(q["equity"]+q2["exact_vnd"]["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
valuation=load(p["price_audit"])["valuation"]
assert len(valuation)==len(rows)==7
for item, record, price in zip(valuation,rows,prices):
    assert item["period"]==record["period"]==price["period"]
    assert price["exact_match"] and item["price_vnd"]==record["price"]==price["price_vnd"]
    assert price["sources"]["vndirect"]["volume"]==price["sources"]["cafef"]["volume"]
    assert price["sources"]["vndirect"]["raw_thousand_vnd"]*1000==record["price"]
    assert item["shares_outstanding"]==record["shares_outstanding"]>0
    parent=item["group_equity_vnd"]-item["nci_vnd"]
    assert parent==item["parent_equity_vnd"]==D(record["parent_equity"])*1000000
    assert D(record["equity"])*1000000==item["group_equity_vnd"]
    assert D(record["noncontrolling_equity"])*1000000==item["nci_vnd"]
    cap=record["price"]*record["shares_outstanding"]
    assert cap==item["market_cap_vnd"]==D(record["market_cap"])*1000000
    assert record["pb"]==item["pb"]==(D(cap)/parent).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert abs(record["bvps"]-D(parent)/record["shares_outstanding"])<D(".000001")
print("PASS SSI Q2 2026 original/EY bridge and all seven historical P/B")

detail=a["q1_detail_visual"]
assert len(detail["checks"])==7 and all(v==0 for v in detail["checks"].values())
for k,v in detail["exact_vnd"].items():
    assert D(r[k])*1000000==v,k
for k,v in detail["q2_investing_derived_vnd"].items():
    assert D(r2[k])*1000000==v,k
    assert D(r[k])*1000000+v==q2["original_h1_cash_exact_vnd"][k],k
    assert r[k]==r[k+"_ytd"],k
assert sum(r[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==r["investing_cash_flow"]
assert sum(r2[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==r2["investing_cash_flow"]
assert r["broker_afs_loss"]==0 and r["broker_provision_expense"]==D("-41430.209228")
print("PASS SSI Q1 detailed source and Q2 investing components")

detail2=a["q2_detail_text"]
assert len(detail2["checks"])==22 and all(v==0 for v in detail2["checks"].values())
for k,v in detail2["exact_vnd"].items():
    assert D(r2[k])*1000000==v,k
    assert D(r[k])*1000000+v==detail2["h1_exact_vnd"][k],k
for rec in (r,r2):
    assert sum(rec[k] for k in ("broker_fvtpl_gain","broker_held_to_maturity_income","broker_lending_income","broker_afs_income","broker_brokerage_revenue","broker_underwriting_revenue","broker_advisory_revenue","broker_custody_revenue","broker_financial_advisory_revenue","broker_other_operating_revenue"))==rec["revenue"]
    assert sum(rec[k] for k in ("broker_fvtpl_loss","broker_afs_loss","broker_provision_expense","broker_trading_expense","broker_brokerage_expense","broker_underwriting_expense","broker_advisory_expense","broker_custody_expense","broker_financial_advisory_expense","broker_other_operating_expense"))==rec["broker_total_operating_expenses"]
print("PASS SSI Q2 selected B02 details and original H1 bridge")
