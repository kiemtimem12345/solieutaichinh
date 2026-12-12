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

# Q2 2025 original full consolidation; direct quarter earnings and FX-inclusive cash.
p2=json.loads((root/"reports/source-audits/FPT-2025Q1-2026Q3-pb-checkpoint.json").read_text(),parse_float=D)["periods"][1]
r2=rows[1]
b2,i2,y2,c2,h2=(p2["exact_vnd"][k] for k in ("b01","b02","b02_ytd","b03","b03_ytd"))
assert p2["period"]==r2["period"]=="2025-Q2"
assert len(p2["checks_vnd"])==36 and set(p2["checks_vnd"].values())=={0}
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["current_assets"]==sum(b2[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b2["non_current_assets"]==sum(b2[k] for k in ("long_term_receivables","fixed_assets","long_term_construction_in_progress","long_term_financial_investments","other_non_current_assets"))
assert b2["total_liabilities"]==b2["current_liabilities"]+b2["long_term_liabilities"]
assert b2["cash_and_equivalents"]==b2["cash_only"]+b2["cash_equivalents_only"]
assert b2["shareholders_equity_excluding_funding"]==sum(b2[k] for k in ("share_capital","share_premium","other_owner_capital","foreign_exchange_difference","development_investment_fund","other_equity_funds","retained_earnings","non_controlling_interest_equity"))
assert b2["equity"]==b2["shareholders_equity_excluding_funding"]+b2["other_funding"]
for x in (i2,y2):
    assert x["gross_revenue"]-x["revenue_deductions"]==x["revenue"]
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]+x["profit_from_associates"]-x["financial_expense"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax_current"]+x["income_tax_deferred"]==x["income_tax"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert all(y2[k]-i1[k]==i2[k] for k in i2 if k not in ("eps","diluted_eps"))
assert i2["eps"]==i2["diluted_eps"]==1529 and y2["eps"]==y2["diluted_eps"]==3007
for x in (h2,c2):
    assert sum(x[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received"))==x["investing_cash_flow"]
    assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","finance_lease_principal_repayments","dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]+x["foreign_exchange_effect"]==x["cash_ending"]
assert h2["cash_beginning"]==c1["cash_beginning"]
assert c2["cash_beginning"]==c1["cash_ending"]
assert c2["cash_ending"]==h2["cash_ending"]==b2["cash_and_equivalents"]
for k,n in c2.items():
    if k not in ("cash_beginning","cash_ending"):
        assert n==h2[k]-c1.get(k,0),k
for k,n in {**b2,**i2,**c2,**{k+"_ytd":n for k,n in y2.items()},**{k+"_ytd":n for k,n in h2.items()}}.items():
    assert D(r2[k])*(1 if k in ("eps","eps_ytd","diluted_eps","diluted_eps_ytd") else 1000000)==n,k
    assert k in r2["financial_line_items_manually_verified_fields"],k
    assert k not in r2["financial_line_items_rejected_fields"],k
assert p2["ownership"]["visual_verified"] and p2["ownership"]["pdf_page"]==38
assert p2["ownership"]["treasury"]==p2["ownership"]["preferred"]==0
assert r2["shares_outstanding"]==p2["shares_outstanding"]==1481330122
assert r2["shares_outstanding"]-r1["shares_outstanding"]==10260939
assert r2["shares_outstanding"]*10000==b2["share_capital"]
assert r2["parent_equity"]*1000000==b2["shareholders_equity_excluding_funding"]-b2["non_controlling_interest_equity"]==33304180546133
assert r2["market_cap"]*1000000==r2["shares_outstanding"]*r2["price"]
assert p2["price_evidence"]["date"]=="2025-06-30"
assert len(p2["price_evidence"]["sources"])==3 and all(s["close_vnd"]==r2["price"]==118200 for s in p2["price_evidence"]["sources"])
assert p2["price_evidence"]["adjusted_close_not_used"]==89170
assert r2["pb"]==p2["pb"]==(r2["market_cap"]/r2["parent_equity"]).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("5.26")
assert r2["roa"]==(D(i2["net_profit"])*800/(b1["total_assets"]+b2["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("14.09")
assert r2["roe"]==(D(i2["net_profit"])*800/(b1["equity"]+b2["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("28.19")
print("PASS FPT Q2 2025: 36 exact VND checks, original cash bridge, raw-price P/B 5.26 and point-in-time shares")

# Batch valuation gate: verify all remaining periods independently, no repeated evidence.
batch=json.loads((root/"reports/source-audits/FPT-2025Q1-2026Q3-pb-checkpoint.json").read_text(),parse_float=D)
expected_pb={"2025-Q3":D("4.43"),"2025-Q4":D("4.47"),"2026-Q1":D("3.27"),"2026-Q2":D("3.00")}
for period,expected in expected_pb.items():
    a=next(x for x in batch["periods"] if x["period"]==period)
    r=next(x for x in rows if x["period"]==period)
    b=a["valuation_exact_vnd"]
    assert set(a["valuation_checks_vnd"].values())=={0}
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]
    assert b["equity"]==b["shareholders_equity_excluding_funding"]+b["other_funding"]
    assert b["shareholders_equity_excluding_funding"]==sum(b[k] for k in ("share_capital","share_premium","other_owner_capital","foreign_exchange_difference","development_investment_fund","other_equity_funds","retained_earnings","non_controlling_interest_equity"))
    assert b["other_funding"]==(2750000000 if period.startswith("2025") else 0)
    assert a["ownership"]["visual_verified"] and a["ownership"]["treasury"]==a["ownership"]["preferred"]==0
    assert a["shares_outstanding"]==r["shares_outstanding"]==1703507121
    assert r["shares_outstanding"]*10000==b["share_capital"]
    assert len(a["price_evidence"]["sources"])>=2
    assert all(s["close_vnd"]==r["price"]==a["price_vnd"] for s in a["price_evidence"]["sources"])
    assert r["parent_equity"]*1000000==a["parent_equity_vnd"]==b["shareholders_equity_excluding_funding"]-b["non_controlling_interest_equity"]
    assert r["market_cap"]*1000000==a["market_cap_vnd"]==r["price"]*r["shares_outstanding"]
    assert abs(r["bvps"]-D(a["parent_equity_vnd"])/r["shares_outstanding"])<D("0.000001")
    assert r["pb"]==a["pb"]==(r["market_cap"]/r["parent_equity"]).quantize(D(".01"),rounding=ROUND_HALF_UP)==expected
    for k,n in b.items():
        assert D(r[k])*1000000==n,k
        assert k in r["financial_line_items_manually_verified_fields"],k
assert [r["pb"] for r in rows]==[D(x) for x in ("5.55","5.26","4.43","4.47","3.27","3.00","2.77")]
print("PASS all 7 FPT historical valuations; 4 remaining period-specific shares, close corroboration, exact equity and funding exclusion")

# Batch original statement gate. Do not confuse original Q2 2026 with reviewed H1.
for period in expected_pb:
    a=next(x for x in batch["periods"] if x["period"]==period)
    r=next(x for x in rows if x["period"]==period)
    b,i,y,c,h,o=(a["exact_vnd"][k] for k in ("b01","b02","b02_ytd","b03","b03_ytd","opening"))
    assert len(a["checks_vnd"])==29 and set(a["checks_vnd"].values())=={0}
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]==b["current_assets"]+b["non_current_assets"]
    assert b["current_assets"]==sum(b[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
    assert b["non_current_assets"]==sum(b[k] for k in ("long_term_receivables","fixed_assets","long_term_construction_in_progress","long_term_financial_investments","other_non_current_assets"))
    assert b["total_liabilities"]==b["current_liabilities"]+b["long_term_liabilities"]
    assert b["cash_and_equivalents"]==b["cash_only"]+b["cash_equivalents_only"]
    for x in (i,y):
        assert x["gross_revenue"]-x["revenue_deductions"]==x["revenue"]
        assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
        assert x["gross_profit"]+x["financial_income"]+x["profit_from_associates"]-x["financial_expense"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
        assert x["other_income"]-x["other_expense"]==x["other_profit"]
        assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
        assert x["income_tax"]==x["income_tax_current"]+x["income_tax_deferred"]
        assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
    for x in (h,c):
        assert sum(x[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received"))+x.get("loss_of_control_cash",0)==x["investing_cash_flow"]
        assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","finance_lease_principal_repayments","dividends_paid"))==x["financing_cash_flow"]
        assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
        assert x["cash_beginning"]+x["net_cash_change"]+x["foreign_exchange_effect"]==x["cash_ending"]
    assert c["cash_ending"]==h["cash_ending"]==b["cash_and_equivalents"]
    assert not a["quarantined_gross_fields_vnd"]
    if period.endswith("Q1"):
        assert c==h and i==y and c["cash_beginning"]==o["cash_and_equivalents"]
    else:
        prev=batch["periods"][batch["periods"].index(a)-1]["exact_vnd"]
        ph=prev.get("b03_ytd",prev["b03"])
        py=prev.get("b02_ytd",prev["b02"])
        assert h["cash_beginning"]==ph["cash_beginning"] and c["cash_beginning"]==ph["cash_ending"]
        for k,n in c.items():
            if k not in ("cash_beginning","cash_ending"):
                assert n==h[k]-ph.get(k,0),k
        assert a["cross_vintage_b02_deltas_vnd"]=={k:y[k]-py[k]-i[k] for k in i if "eps" not in k and y[k]-py[k]-i[k]}
    for k,n in {**b,**i,**c,**{k+"_ytd":n for k,n in y.items()},**{k+"_ytd":n for k,n in h.items()}}.items():
        assert D(r[k])*(1 if "eps" in k else 1000000)==n,(period,k)
        assert k in r["financial_line_items_manually_verified_fields"],k
        assert k not in r["financial_line_items_rejected_fields"],k
    assert r["cash_beginning_reported_ytd"]*1000000==h["cash_beginning"]
    assert r["roa"]==(D(i["net_profit"])*800/(o["total_assets"]+b["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert r["roe"]==(D(i["net_profit"])*800/(o["equity"]+b["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert next(x for x in batch["periods"] if x["period"]=="2026-Q1")["exact_vnd"]["b03"]["loss_of_control_cash"]==-713425316747
assert next(x for x in batch["periods"] if x["period"]=="2026-Q2")["exact_vnd"]["b03"]["loss_of_control_cash"]==0
assert next(x for x in batch["periods"] if x["period"]=="2025-Q3")["cross_vintage_b02_deltas_vnd"]["net_profit"]==29322825
assert next(x for x in batch["periods"] if x["period"]=="2026-Q2")["exact_vnd"]["b01"]["total_assets"]==73734163085489
assert l["source_h1"]["total_assets"]==73563105859500
print("PASS FPT four original B01/B02/B03 periods; 116 exact VND checks, original vs reviewed vintages separate and FX bridge preserved")
