import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/KBC-2026Q3-visual-vnd-reviewed-H1.json")
q,h,c=(l[k] for k in ("q3_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-KBC.json")["items"]
assert [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="consolidated"
assert row["cashflow_period_basis"]=="quarter"
for x in (q,h):
    assert x["total_assets"]==x["total_liabilities"]+x["equity"]
    assert x["total_assets"]==x["current_assets"]+x["non_current_assets"]
    assert x["total_liabilities"]==x["current_liabilities"]+x["long_term_liabilities"]
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
inc=("revenue","cost_of_goods_sold","gross_profit","investment_property_disposal_gain","financial_income","financial_expense","interest_expense","selling_expense","admin_expense","share_of_profit_in_associates","operating_profit","other_income","other_expense","other_profit","pretax_profit","income_tax_current","income_tax_deferred","income_tax","net_profit","net_profit_attributable","non_controlling_interest_profit")
for k in inc:
    assert q[k+"_ytd"]-h[k]==q[k],k
for x,s in ((q,""),(q,"_ytd"),(h,"")):
    def v(k): return x[k+s]
    assert v("revenue")-v("cost_of_goods_sold")==v("gross_profit")
    assert v("gross_profit")+v("investment_property_disposal_gain")+v("financial_income")-v("financial_expense")-v("selling_expense")-v("admin_expense")+v("share_of_profit_in_associates")==v("operating_profit")
    assert v("operating_profit")+v("other_profit")==v("pretax_profit")
    assert v("pretax_profit")-v("income_tax")==v("net_profit")
    assert v("net_profit_attributable")+v("non_controlling_interest_profit")==v("net_profit")
cf=("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received")
ff=("share_issue_proceeds","new_borrowings","borrowing_repayments")
for x,s in ((q,"_ytd"),(h,""),(c,"")):
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    opening=x["cash_beginning"] if x is c else x["cash_beginning_reported_ytd"]
    assert opening+x["net_cash_change"+s]==x["cash_ending"+s]
    assert sum(x[k+s] for k in cf)==x["investing_cash_flow"+s]
    assert sum(x[k+s] for k in ff)==x["financing_cash_flow"+s]
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
for k in c:
    if k not in ("cash_beginning","cash_ending"):
        assert c[k]==q[k+"_ytd"]-h[k],k
assert c["asset_disposal_proceeds"]==-6000000000
assert c["equity_investment_disbursements"]==3900178082
for k in ("asset_disposal_proceeds","equity_investment_disbursements"):
    assert row[k] is None and k in row["financial_line_items_rejected_fields"]
    assert k not in row["financial_line_items_manually_verified_fields"]
for k,v in {**q,**c}.items():
    if k in ("asset_disposal_proceeds","equity_investment_disbursements"): continue
    assert Decimal(row[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
# Replace legacy null-only gate with exact source-linked P/B validation for all seven periods.
from decimal import ROUND_HALF_UP
valuation=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")
assert valuation["ticker"]=="KBC" and len(valuation["periods"])==len(rows)==7
for r, a in zip(rows, valuation["periods"]):
    m=r["source_validation"]["pb_basis"]
    assert r["period"]==a["period"] and m==a["basis"]
    assert m["scope"]=="consolidated" and m["share_visual_verified"] is True
    total,nci,shares,price=(m[k] for k in ("total_equity_vnd","nci_vnd","ordinary_shares_outstanding","price_unadjusted_vnd"))
    assert sum(a["components_vnd"].values())==total
    assert a["components_vnd"]["nci"]==nci
    assert a["components_vnd"]["ordinary_capital"]==shares*10000
    assert total-nci==m["parent_equity_vnd"]>0
    assert m["parent_equity_million_vnd"]*1000000==total-nci
    delta=r["equity"]*1000000-total
    assert delta==m["equity_snapshot_rounding_delta_vnd"] and abs(delta)<=500000
    assert r["shares_outstanding"]==shares and r["price"]==price
    assert shares==(767604759 if r["period"]=="2025-Q1" else 941754759)
    assert r["market_cap"]==Decimal(price*shares)/1000000
    assert abs(r["bvps"]-Decimal(total-nci)/shares)<Decimal("0.000001")
    assert r["pb"]==(Decimal(price*shares)/(total-nci)).quantize(Decimal(".01"),rounding=ROUND_HALF_UP)==a["pb"]
    assert len(m["balance_sheet_sha256"])==64
    assert {x["provider"] for x in a["price_evidence"]}=={"vndirect","cafef"}
    for x in a["price_evidence"]:
        assert x["raw_close_vnd"]==price and x["date"]==m["price_date"] and len(x["sha256"])==64
print("PASS KBC seven-quarter source-linked P/B, exact equity components, legacy rounding and dual price evidence")
assert len(l["checks"])==70 and all(v==0 for v in l["checks"].values())
assert q["net_profit_attributable"]==911255360018
assert row["inventory"]==Decimal("35415364.824228")
print("PASS KBC signed Q3 and Grant Thornton H1: 70 zero VND checks; exact unit conversion and cash bridge; code22/25 quarantine")
