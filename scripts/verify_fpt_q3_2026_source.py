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

# Q1/2025 original full-consolidation vintage; code430 is not shareholder equity.
p1=json.loads((root/"reports/source-audits/FPT-2025Q1-2026Q3-pb-checkpoint.json").read_text(),parse_float=D)["periods"][0]
r1=rows[0]
b1,i1,c1,o1=(p1["exact_vnd"][k] for k in ("b01","b02","b03","opening"))
assert p1["period"]==r1["period"]=="2025-Q1"
assert len(p1["checks_vnd"])==26 and set(p1["checks_vnd"].values())=={0}
assert b1["total_assets"]==b1["total_liabilities"]+b1["equity"]==b1["current_assets"]+b1["non_current_assets"]
assert b1["current_assets"]==sum(b1[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b1["non_current_assets"]==sum(b1[k] for k in ("long_term_receivables","fixed_assets","long_term_construction_in_progress","long_term_financial_investments","other_non_current_assets"))
assert b1["cash_and_equivalents"]==b1["cash_only"]+b1["cash_equivalents_only"]
assert b1["total_liabilities"]==b1["current_liabilities"]+b1["long_term_liabilities"]
assert b1["shareholders_equity_excluding_funding"]==sum(b1[k] for k in ("share_capital","share_premium","other_owner_capital","foreign_exchange_difference","development_investment_fund","other_equity_funds","retained_earnings","non_controlling_interest_equity"))
assert b1["equity"]==b1["shareholders_equity_excluding_funding"]+b1["other_funding"]
assert i1["gross_revenue"]-i1["revenue_deductions"]==i1["revenue"]
assert i1["revenue"]-i1["cost_of_goods_sold"]==i1["gross_profit"]
assert i1["gross_profit"]+i1["financial_income"]+i1["profit_from_associates"]-i1["financial_expense"]-i1["selling_expense"]-i1["admin_expense"]==i1["operating_profit"]
assert i1["other_income"]-i1["other_expense"]==i1["other_profit"]
assert i1["operating_profit"]+i1["other_profit"]==i1["pretax_profit"]
assert i1["income_tax_current"]+i1["income_tax_deferred"]==i1["income_tax"]
assert i1["pretax_profit"]-i1["income_tax"]==i1["net_profit"]==i1["net_profit_attributable"]+i1["non_controlling_interest_profit"]
assert sum(c1[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received"))==c1["investing_cash_flow"]
assert sum(c1[k] for k in ("new_borrowings","borrowing_repayments","finance_lease_principal_repayments","dividends_paid"))==c1["financing_cash_flow"]
assert sum(c1[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==c1["net_cash_change"]
assert c1["cash_beginning"]+c1["net_cash_change"]+c1["foreign_exchange_effect"]==c1["cash_ending"]==b1["cash_and_equivalents"]
assert c1["cash_beginning"]==o1["cash_and_equivalents"]
assert c1["dividends_paid"]==-9557000 and c1["finance_lease_principal_repayments"]==-230583912
for k,v1 in {**b1,**i1,**c1,**{k+"_ytd":n for k,n in {**i1,**c1}.items()}}.items():
    assert D(r1[k])*(1 if k in ("eps","eps_ytd","diluted_eps","diluted_eps_ytd") else 1000000)==v1,k
    assert k in r1["financial_line_items_manually_verified_fields"],k
    assert k not in r1["financial_line_items_rejected_fields"],k
assert p1["ownership"]["visual_verified"] and p1["ownership"]["pdf_page"]==38
assert p1["ownership"]["treasury"]==p1["ownership"]["preferred"]==0
assert r1["shares_outstanding"]==p1["shares_outstanding"]==1471069183
assert r1["shares_outstanding"]*10000==b1["share_capital"]
assert r1["shares_outstanding"]!=q["shares_outstanding"]
assert r1["parent_equity"]*1000000==b1["shareholders_equity_excluding_funding"]-b1["non_controlling_interest_equity"]==32071305763115
assert r1["market_cap"]*1000000==r1["shares_outstanding"]*r1["price"]
assert len(p1["price_evidence"]["sources"])==3 and all(s["close_vnd"]==r1["price"]==121000 for s in p1["price_evidence"]["sources"])
assert p1["price_evidence"]["adjusted_close_not_used"]==90510
assert r1["pb"]==p1["pb"]==(r1["market_cap"]/r1["parent_equity"]).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("5.55")
assert r1["roa"]==(D(i1["net_profit"])*800/(o1["total_assets"]+b1["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("14.22")
assert r1["roe"]==(D(i1["net_profit"])*800/(o1["equity"]+b1["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("28.20")
print("PASS FPT Q1 2025: 26 exact VND checks, FX-inclusive cash, code410 less NCI, raw price, P/B 5.55")
