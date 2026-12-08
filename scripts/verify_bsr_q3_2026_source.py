import json
from pathlib import Path
from decimal import Decimal
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/BSR-2026Q3-visual-vnd-pending-H1.json")
q,h,c=(l[k] for k in ("q3_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-BSR.json")["items"]
assert [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="consolidated" and row["cashflow_period_basis"]=="quarter"
assert row["source_validation"]["source_hashes"]==l["source_hashes"]
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
for x in (q,h):
    s="_ytd" if x is q else ""
    assert x["total_assets"]==x["total_liabilities"]+x["equity"]
    assert x["total_assets"]==x["current_assets"]+x["non_current_assets"]
    assert x["current_liabilities"]+x["long_term_liabilities"]==x["total_liabilities"]
    assert x["revenue"+s]-x["cost_of_goods_sold"+s]==x["gross_profit"+s]
    assert x["gross_profit"+s]+x["financial_income"+s]-x["financial_expense"+s]-x["selling_expense"+s]-x["admin_expense"+s]==x["operating_profit"+s]
    assert x["pretax_profit"+s]-x["income_tax"+s]==x["net_profit"+s]
    assert x["net_profit_attributable"+s]+x["net_profit_noncontrolling"+s]==x["net_profit"+s]
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    assert x["cash_beginning_reported_ytd"]+x["net_cash_change"+s]+x["foreign_exchange_effect"+s]==x["cash_ending"+s]
ex={}
for k in ("revenue","cost_of_goods_sold","gross_profit","financial_income","financial_expense","interest_expense","selling_expense","admin_expense","operating_profit","other_income","other_expense","other_profit","pretax_profit","income_tax","net_profit","net_profit_attributable","net_profit_noncontrolling"):
    d=q[k+"_ytd"]-h[k]-q[k]
    if d: ex[k]=d
assert ex==l["cross_vintage_nonzero_residuals_vnd"]=={"financial_income":-4368769,"financial_expense":-4368769,"net_profit_attributable":1,"net_profit_noncontrolling":-1}
assert ex["financial_income"]-ex["financial_expense"]==0
assert ex["net_profit_attributable"]+ex["net_profit_noncontrolling"]==0
assert h["pretax_profit"]-l["h1_reviewed_vs_original"]["original_pbt_vnd"]==192983952861
assert h["net_profit"]-l["h1_reviewed_vs_original"]["original_pat_vnd"]==206165797750
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","foreign_exchange_effect","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","new_borrowings","borrowing_repayments","dividends_paid"):
    assert c[k]==q[k+"_ytd"]-h[k],k
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
assert c["cash_beginning"]+c["net_cash_change"]+c["foreign_exchange_effect"]==c["cash_ending"]
assert c["operating_cash_flow"]+c["investing_cash_flow"]+c["financing_cash_flow"]==c["net_cash_change"]
assert sum(c[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==c["investing_cash_flow"]
assert c["new_borrowings"]+c["borrowing_repayments"]+c["dividends_paid"]==c["financing_cash_flow"]
assert h["gross_borrowings_note"]+h["gross_repayments_note"]==h["new_borrowings"]
for suffix in ("","_ytd"):
    for k in ("new_borrowings","borrowing_repayments"):
        assert row[k+suffix] is None and k+suffix in row["financial_line_items_rejected_fields"]
    src=c if not suffix else q
    assert row["net_borrowing_proceeds_reported"+suffix]*1000000==src["new_borrowings"+suffix]+src["borrowing_repayments"+suffix]
for k,v in {**q,**c}.items():
    if k in ("new_borrowings","borrowing_repayments","new_borrowings_ytd","borrowing_repayments_ytd"): continue
    assert Decimal(row[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
a=load("reports/source-audits/BSR-2025Q1-2026Q3-recovery-checkpoint.json")
assert len(a["price_evidence"]["rows"])==7
for x in a["price_evidence"]["rows"]:
    assert x["price_match"] and x["volume_match"]
    u,v=x["sources"]["vndirect"],x["sources"]["cafef"]
    assert u["row"]["code"]==v["row"]["Symbol"]=="BSR"
    assert u["raw_thousand_vnd"]==v["raw_thousand_vnd"]
    assert x["price_vnd"]==u["raw_thousand_vnd"]*1000
p=a["price_evidence"]["rows"][-1]; z=a["periods"][-1]
assert p["period"]==z["period"]==row["period"] and p["date"]=="2026-09-30"
assert row["shares_outstanding"]==z["shares_outstanding"]==5007299686
assert q["share_capital"]==row["shares_outstanding"]*10000
assert q["equity"]-q["noncontrolling_equity"]==z["parent_equity_exact_vnd"]==row["parent_equity"]*1000000
cap=p["price_vnd"]*row["shares_outstanding"]
assert row["price"]==p["price_vnd"]==31400 and row["market_cap"]*1000000==cap
assert row["pb"]==z["pb"]==round(Decimal(cap)/z["parent_equity_exact_vnd"],2)==Decimal("1.88")
assert abs(row["bvps"]-Decimal(z["parent_equity_exact_vnd"])/row["shares_outstanding"])<Decimal(".000001")
assert row["source_validation"]["pb_basis"]["share_visual_verified"]
assert z["share_source_page_1_based"]==32
print("PASS BSR Q3 2026 P/B 1.88; seven independent matched price dates")
assert len(l["checks"])+len(l["h1_checks"])==62
assert all(v==0 for v in (*l["checks"].values(),*l["h1_checks"].values()))
print("PASS BSR signed Q3 and Deloitte H1: 62 zero VND checks; four disclosed cross-vintage differences; exact cash and FX bridge, ROA 31.79 ROE 45.39, no invented gross borrowing")
