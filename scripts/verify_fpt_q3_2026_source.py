import json
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
root=Path(__file__).resolve().parents[1]
l=json.loads((root/"reports/source-audits/FPT-2026Q3-original-and-reviewed-H1-exact-vnd.json").read_text())
rows=json.loads((root/"data/financials-FPT.json").read_text(),parse_float=D)["items"]
assert len(rows)==7
q=next(x for x in rows if x["period"]=="2026-Q3")
p=next(x for x in rows if x["period"]=="2026-Q2")
assert q["source_validation"]["source_scope"]=="consolidated"
assert q["source_validation"]["manually_visual_reviewed"] is True
assert q["source_validation"]["q2_original_and_reviewed_h1_vintages_separate"] is True
assert q["cashflow_period_basis"]=="quarter"
assert q["unit"]=="triệu VND"
B,P,Y,H,C,J,Q=(l[k] for k in ("q3_b01","q3_b02","nine_month_b02","reviewed_h1_b02","nine_month_b03","reviewed_h1_b03","derived_q3_cash"))
def v(k): return D(q[k])*1000000
for k,n in {**B,**P,**Q}.items(): assert v(k)==n,k
for k,n in Y.items(): assert v(k+"_ytd")==n,k
for k,n in C.items(): assert v("cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd")==n,k
assert B["total_assets"]==B["total_liabilities"]+B["equity"]
assert B["total_assets"]==B["current_assets"]+B["non_current_assets"]
assert B["current_assets"]==sum(B[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert B["non_current_assets"]==sum(B[k] for k in ("long_term_receivables","fixed_assets","long_term_construction_in_progress","long_term_financial_investments","other_non_current_assets"))
assert B["total_liabilities"]==B["current_liabilities"]+B["long_term_liabilities"]
assert B["cash_and_equivalents"]==B["cash_only"]+B["cash_equivalents_only"]
assert B["equity"]==sum(B[k] for k in ("share_capital","share_premium","other_owner_capital","foreign_exchange_difference","development_investment_fund","other_equity_funds","retained_earnings","non_controlling_interest_equity"))
for o in (P,Y,H):
    assert o["gross_revenue"]-o["revenue_deductions"]==o["revenue"]
    assert o["revenue"]-o["cost_of_goods_sold"]==o["gross_profit"]
    assert o["gross_profit"]+o["financial_income"]+o["profit_from_associates"]-o["financial_expense"]-o["selling_expense"]-o["admin_expense"]==o["operating_profit"]
    assert o["other_income"]-o["other_expense"]==o["other_profit"]
    assert o["operating_profit"]+o["other_profit"]==o["pretax_profit"]
    assert o["pretax_profit"]-o["income_tax_current"]-o["income_tax_deferred"]==o["net_profit"]
    assert o["net_profit_attributable"]+o["non_controlling_interest_profit"]==o["net_profit"]
for k in P: assert Y[k]-H[k]==P[k],k
for o in (C,J,Q):
    assert sum(o[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==o["net_cash_change"]
    assert o["cash_beginning"]+o["net_cash_change"]+o["foreign_exchange_effect"]==o["cash_ending"]
assert C["cash_beginning"]==J["cash_beginning"]
assert Q["cash_beginning"]==J["cash_ending"]
assert Q["cash_ending"]==C["cash_ending"]==B["cash_and_equivalents"]
for k in Q:
    if k not in ("cash_beginning","cash_ending"): assert Q[k]==C[k]-J[k],k
assert p["reconciliation"]["raw_values_vnd"]["total_assets"]==73734163085489
assert l["source_h1"]["total_assets"]==73563105859500
assert l["source_h1"]["total_assets"]==l["source_h1"]["total_liabilities"]+l["source_h1"]["equity"]
for k,field,expected in (("roa","total_assets","14.66"),("roe","equity","25.68")):
    avg=(D(l["source_h1"][field])+D(B[field]))/2
    assert q[k]==(D(P["net_profit"])*400/avg).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(expected)
assert q["eps"]==1174 and q["eps_ytd"]==4142
assert len(l["exact_identity_residuals_vnd"])==35 and set(l["exact_identity_residuals_vnd"].values())=={"0"}
print("PASS FPT Q3 original B01/B02/B03, reviewed H1 B03, 35 exact identities, 21 income bridges and six-month vintage isolated")

# FPT valuation uses point-in-time ordinary shares, including restricted ordinary shares.
a=json.loads((root/"reports/source-audits/FPT-2025Q1-2026Q3-pb-checkpoint.json").read_text(),parse_float=D)["q3_2026"]
assert a["equity_vnd"]==B["equity"]
assert a["nci_vnd"]==B["non_controlling_interest_equity"]
assert a["parent_equity_vnd"]==B["equity"]-B["non_controlling_interest_equity"]==42873590121322
assert a["ownership"]["visual_verified"] and a["ownership"]["pdf_page"]==44
assert a["ownership"]["treasury"]==a["ownership"]["preferred"]==0
assert a["ownership"]["restricted_ordinary_shares"]==36828747
assert q["shares_outstanding"]==a["shares_outstanding"]==a["ownership"]["issued"]==1885727648
assert q["shares_outstanding"]*10000==B["share_capital"]
assert a["price_evidence"]["date"]=="2026-09-30"
assert len(a["price_evidence"]["sources"])==2
assert all(s["close_vnd"]==q["price"]==63000 for s in a["price_evidence"]["sources"])
assert a["price_evidence"]["volume_status"]=="not_matched"
assert a["price_evidence"]["conflicting_source"]["close_vnd"]==63100
assert v("parent_equity")==a["parent_equity_vnd"]
assert v("market_cap")==a["market_cap_vnd"]==q["price"]*q["shares_outstanding"]
assert abs(q["bvps"]-D(a["parent_equity_vnd"])/q["shares_outstanding"])<D("0.000001")
assert q["pb"]==a["pb"]==(D(a["market_cap_vnd"])/a["parent_equity_vnd"]).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("2.77")
assert q["source_validation"]["pb_basis"]["share_visual_verified"]
print("PASS FPT Q3 HSX ordinary shares, exact parent equity, P/B 2.77; price volume disagreement explicitly retained")
