import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/NLG-2026Q3-visual-vnd-reviewed-H1.json")
q,h,c=(l[k] for k in ("q3_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-NLG.json")["items"]
assert [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="consolidated"
assert row["cashflow_period_basis"]=="quarter"
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
for x,s in ((q,""),(q,"_ytd"),(h,"")):
    assert x["total_assets"]==x["total_liabilities"]+x["equity"]
    assert x["revenue"+s]-x["cost_of_goods_sold"+s]==x["gross_profit"+s]
    assert x["gross_profit"+s]+x["investment_property_disposal_gain"+s]+x["financial_income"+s]-x["financial_expense"+s]+x["associate_profit"+s]-x["selling_expense"+s]-x["admin_expense"+s]==x["operating_profit"+s]
    assert x["pretax_profit"+s]-x["income_tax"+s]==x["net_profit"+s]
    assert x["net_profit_attributable"+s]+x["net_profit_noncontrolling"+s]==x["net_profit"+s]
ex={}
for k in ("revenue","cost_of_goods_sold","gross_profit","investment_property_disposal_gain","financial_income","financial_expense","interest_expense","associate_profit","selling_expense","admin_expense","operating_profit","other_income","other_expense","other_profit","pretax_profit","income_tax_current","income_tax_deferred","income_tax","net_profit","net_profit_attributable","net_profit_noncontrolling"):
    d=q[k+"_ytd"]-h[k]-q[k]
    if d: ex[k]=d
assert ex==l["cross_vintage_nonzero_residuals_vnd"]=={"other_income":-1523366756,"other_expense":-1523366756}
assert ex["other_income"]-ex["other_expense"]==0
for x,s in ((q,"_ytd"),(h,""),(c,"")):
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    opening=x["cash_beginning"] if x is c else x["cash_beginning_reported_ytd"]
    assert opening+x["net_cash_change"+s]==x["cash_ending"+s]
    assert sum(x[k+s] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==x["investing_cash_flow"+s]
    assert sum(x[k+s] for k in ("noncontrolling_capital_contributions","new_borrowings","borrowing_repayments","dividends_paid"))==x["financing_cash_flow"+s]
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
for k in c:
    if k not in ("cash_beginning","cash_ending"):
        assert c[k]==q[k+"_ytd"]-h[k],k
assert c["new_borrowings"]==-22595489762
for k in ("new_borrowings","borrowing_repayments"):
    assert row[k] is None and k in row["financial_line_items_rejected_fields"]
assert row["net_borrowing_proceeds_reported"]*1000000==c["new_borrowings"]+c["borrowing_repayments"]
for k,v in {**q,**c}.items():
    if k in ("new_borrowings","borrowing_repayments"): continue
    assert Decimal(row[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
assert row["pb"] is None
assert len(l["checks"])==66 and all(v==0 for v in l["checks"].values())
print("PASS NLG Q3 and EY H1: 66 exact VND checks, two offsetting vintage differences, quarter cash bridge and gross borrowing quarantine")
