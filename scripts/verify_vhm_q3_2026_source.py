import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/VHM-2026Q3-visual-million-vnd-reviewed-H1.json")
q,h,c=(l[k] for k in ("q3_as_reported_million_vnd","h1_reviewed_as_reported_million_vnd","q3_derived_cash_million_vnd"))
rows=load("data/financials-VHM.json")["items"]
assert [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="consolidated"
assert row["source_validation"]["full_pdf_sha256_verified"] is True
assert row["source_validation"]["source_hashes"]==l["source_hashes"]
assert row["cashflow_period_basis"]=="quarter"
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
for x in (q,h):
    assert x["total_assets"]==x["total_liabilities"]+x["equity"]
    assert x["total_assets"]==x["current_assets"]+x["non_current_assets"]
    assert x["total_liabilities"]==x["current_liabilities"]+x["long_term_liabilities"]
residual={}
for x,s,tag in ((q,"","q3"),(q,"_ytd","9m"),(h,"","h1")):
    def v(k): return x[k+s]
    checks={"gross":v("revenue")-v("cost_of_goods_sold")-v("gross_profit"),"op":v("gross_profit")+v("investment_property_disposal_gain")+v("financial_income")-v("financial_expense")+v("share_of_profit_in_associates")-v("selling_expense")-v("admin_expense")-v("operating_profit"),"other":v("other_income")-v("other_expense")-v("other_profit"),"pbt":v("operating_profit")+v("other_profit")-v("pretax_profit"),"tax":v("income_tax_current")+v("income_tax_deferred")-v("income_tax"),"pat":v("pretax_profit")-v("income_tax")-v("net_profit"),"nci":v("net_profit")-v("net_profit_attributable")-v("non_controlling_interest_profit")}
    residual.update({tag+"_"+k:n for k,n in checks.items() if n})
assert residual==l["rounding_residuals_million_vnd"]=={"q3_op":-1,"q3_other":1,"q3_nci":-1,"9m_op":-1,"9m_pbt":1,"9m_nci":-1}
ex={}
for k in ("revenue","cost_of_goods_sold","gross_profit","investment_property_disposal_gain","financial_income","financial_expense","interest_expense","share_of_profit_in_associates","selling_expense","admin_expense","operating_profit","other_income","other_expense","other_profit","pretax_profit","income_tax_current","income_tax_deferred","income_tax","net_profit","net_profit_attributable","non_controlling_interest_profit"):
    d=q[k+"_ytd"]-h[k]-q[k]
    if d: ex[k]=d
assert ex==l["cross_vintage_income_residuals_million_vnd"]=={"financial_income":1,"interest_expense":1,"operating_profit":1,"other_expense":1,"net_profit_attributable":2,"non_controlling_interest_profit":-2}
cfkeys=("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received")
ffkeys=("share_issue_proceeds","capital_return_and_share_repurchase","new_borrowings","borrowing_repayments","finance_lease_repayments","dividends_paid")
for x,s in ((q,"_ytd"),(h,""),(c,"")):
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    opening=x["cash_beginning"] if x is c else x["cash_beginning_reported_ytd"]
    assert opening+x["net_cash_change"+s]==x["cash_ending"+s]
    assert sum(x[k+s] for k in cfkeys)==x["investing_cash_flow"+s]
    assert sum(x[k+s] for k in ffkeys)==x["financing_cash_flow"+s]
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
for k in c:
    if k not in ("cash_beginning","cash_ending"):
        assert c[k]==q[k+"_ytd"]-h[k],k
assert c["asset_disposal_proceeds"]==-464589
assert row["asset_disposal_proceeds"] is None
assert "asset_disposal_proceeds" in row["financial_line_items_rejected_fields"]
assert "asset_disposal_proceeds" not in row["financial_line_items_manually_verified_fields"]
for k,v in {**q,**c}.items():
    if k=="asset_disposal_proceeds": continue
    assert row[k]==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
from source_evidence_policy import check_ownership
a=load("reports/source-audits/VHM-2025Q1-2026Q3-recovery-checkpoint.json")
assert len(a["price_evidence"]["rows"])==7
for p in a["price_evidence"]["rows"]:
    assert p["price_match"] and p["volume_match"]
    v,w=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert v["row"]["code"]==w["row"]["Symbol"]=="VHM"
    assert v["raw_thousand_vnd"]==w["raw_thousand_vnd"]
    assert p["price_vnd"]==v["raw_thousand_vnd"]*1000
z=a["periods"][-1]; p=a["price_evidence"]["rows"][-1]
assert p["period"]==z["period"]==row["period"] and p["date"]=="2026-09-30"
assert z["ownership"]["visual_verified"] and z["ownership"]["source_page_1_based"]==62
assert row["shares_outstanding"]==z["ownership"]["outstanding"]==8214824008
assert z["ownership"]["preferred_parent_shares"]==0
assert round(Decimal(row["shares_outstanding"])*10000/1000000)==q["share_capital"]
assert q["equity"]-q["noncontrolling_equity"]==row["parent_equity"]==z["parent_equity_reported_million_vnd"]
assert row["market_cap"]*1000000==row["price"]*row["shares_outstanding"]
assert row["price"]==p["price_vnd"]==68500
assert row["pb"]==check_ownership(q["equity"]*1000000,q["noncontrolling_equity"]*1000000,row["shares_outstanding"],row["price"])==Decimal("1.96")
print("PASS VHM Q3 2026: actual post-dividend ordinary shares, rounded source equity, P/B 1.96, seven matched raw prices")
assert sum(v==0 for v in l["checks_residuals_million_vnd"].values())==58
assert {k:v for k,v in l["checks_residuals_million_vnd"].items() if v}==residual
print("PASS VHM Q3 and corrected EY H1: 58 zero checks at printed million VND, six explicit source residuals, exact B01/B03, code22 quarantine")

# Historical Q1: only directly inspected signed fields, using source precision.
z1=next(x for x in a["periods"] if x["period"]=="2025-Q1")
r1=rows[0]
q1=z1["original_statement_verified_million_vnd"]
assert z1["ownership"]["visual_verified"] and z1["ownership"]["preferred_parent_shares"]==0
assert r1["shares_outstanding"]==z1["ownership"]["outstanding"]==4107412004
assert r1["price"]==51300 and a["price_evidence"]["rows"][0]["price_vnd"]==51300
assert r1["parent_equity"]==q1["equity"]-q1["noncontrolling_equity"]==205324595
assert r1["pb"]==check_ownership(q1["equity"]*1000000,q1["noncontrolling_equity"]*1000000,r1["shares_outstanding"],r1["price"])==Decimal("1.03")
assert r1["market_cap"]*1000000==r1["shares_outstanding"]*r1["price"]
assert round(Decimal(r1["shares_outstanding"])*10000/1000000)==q1["share_capital"]
assert q1["total_assets"]==q1["equity"]+q1["total_liabilities"]==q1["current_assets"]+q1["non_current_assets"]
assert q1["total_liabilities"]==q1["current_liabilities"]+q1["long_term_liabilities"]
assert q1["revenue"]-q1["cost_of_goods_sold"]==q1["gross_profit"]
assert q1["gross_profit"]+q1["financial_income"]-q1["financial_expense"]+q1["share_of_profit_in_associates"]-q1["selling_expense"]-q1["admin_expense"]==q1["operating_profit"]
assert q1["other_income"]-q1["other_expense"]==q1["other_profit"]
assert q1["operating_profit"]+q1["other_profit"]==q1["pretax_profit"]
assert q1["income_tax_current"]+q1["income_tax_deferred"]==q1["income_tax"]
assert q1["pretax_profit"]-q1["income_tax"]==q1["net_profit"]==q1["net_profit_attributable"]+q1["non_controlling_interest_profit"]
assert sum(q1[k] for k in cfkeys)==q1["investing_cash_flow"]
assert sum(q1[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==q1["financing_cash_flow"]
assert sum(q1[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==q1["net_cash_change"]
assert q1["cash_beginning"]+q1["net_cash_change"]==q1["cash_ending"]==q1["cash_and_equivalents"]
for k,v in q1.items():
    assert r1[k]==v and k in r1["financial_line_items_manually_verified_fields"],k
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received","share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid","cash_ending"):
    assert r1[k+"_ytd"]==q1[k],k
assert r1["cash_beginning_reported_ytd"]==q1["cash_beginning"]
print("PASS VHM Q1 2025 signed original B01 B02 B03 and ownership P/B 1.03; published precision cash bridge, five historical P/B remaining")

# Q2: signed visual B01/B02 and subsequently recovered B03/ownership; no promotion of text-only candidates.
z2=next(x for x in a["periods"] if x["period"]=="2025-Q2")
r2=rows[1]
v2=z2["visual_verified_b01_b02"]
b2,i2,y2=(v2[k] for k in ("b01","b02_quarter","b02_ytd"))
assert v2["visual_pages"]==[8,9,10,11,12,13]
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["total_liabilities"]==b2["current_liabilities"]+b2["long_term_liabilities"]
assert b2["equity"]==sum(b2[k] for k in ("share_capital","share_premium","other_equity_funds","retained_earnings","noncontrolling_equity"))
for x in (i2,y2):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["income_tax"]==x["income_tax_current"]+x["income_tax_deferred"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert i2["income_tax_deferred"]==299989 and i2["income_tax"]==757453
assert z2["text_evidence_candidate"]["tax_transcription_correction"]["previous_candidate_million_vnd"]==299089
assert r2["roa"]==round(Decimal(i2["net_profit"])*800/(r1["total_assets"]+b2["total_assets"]),2)
assert r2["roe"]==round(Decimal(i2["net_profit"])*800/(r1["equity"]+b2["equity"]),2)
for k,v in {**b2,**i2,**{k+"_ytd":v for k,v in y2.items()}}.items():
    assert r2[k]==v and k in r2["financial_line_items_manually_verified_fields"],k
# Q2 original B03 and ownership are now visually verified; historical text candidate remains audit-only.
assert not z2["text_evidence_candidate"]["production_eligible"]
v3=z2["visual_verified_b03"]
h2,c2=v3["ytd"],v3["quarter"]
assert v3["visual_pages"]==[14,15,16,61] and v3["image_hashes_verified"]==16
assert v3["worker_pdf_sha256"]==z2["source_sha256"]
assert v3["artifact_id"]==16564846421
assert all(x==0 for x in v3["checks_million_vnd"].values())
for x in (h2,c2):
    assert sum(x[k] for k in cfkeys)==x["investing_cash_flow"]
    assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]==x["cash_ending"]
assert h2["cash_beginning"]==r1["cash_beginning"]
assert c2["cash_beginning"]==r1["cash_ending"]
assert c2["cash_ending"]==h2["cash_ending"]==b2["cash_and_equivalents"]==48672124
for k,v in c2.items():
    assert r2[k]==v and k in r2["financial_line_items_manually_verified_fields"],k
    assert k not in r2["financial_line_items_rejected_fields"],k
    if k not in ("cash_beginning","cash_ending"):
        assert v==h2[k]-r1[k] and r2[k+"_ytd"]==h2[k],k
assert r2["cash_ending_ytd"]==h2["cash_ending"]
assert r2["cash_beginning_reported_ytd"]==h2["cash_beginning"]
assert r2["eps"]==v3["eps"]==1839 and r2["eps_ytd"]==v3["eps_ytd"]==2494
assert z2["ownership"]["visual_verified"] and z2["ownership"]["source_page_1_based"]==61
assert z2["ownership"]["preferred_parent_shares"]==0
assert r2["shares_outstanding"]==z2["ownership"]["outstanding"]==4107412004
assert round(Decimal(r2["shares_outstanding"])*10000/1000000)==b2["share_capital"]
assert r2["parent_equity"]==b2["equity"]-b2["noncontrolling_equity"]==212663117
assert r2["price"]==a["price_evidence"]["rows"][1]["price_vnd"]==76700
assert r2["market_cap"]*1000000==r2["price"]*r2["shares_outstanding"]
assert r2["pb"]==check_ownership(b2["equity"]*1000000,b2["noncontrolling_equity"]*1000000,r2["shares_outstanding"],r2["price"])==Decimal("1.48")
assert r2["fixed_assets"] is None
print("PASS VHM Q2 signed B01/B02/B03 and note 25.3; zero tax and cash bridge residuals, P/B 1.48, original H1 vintage preserved")

# Q3 2025: direct signed B01/B02, original 9M B03 and ordinary shares.
z3=next(x for x in a["periods"] if x["period"]=="2025-Q3")
r3=rows[2]
v=z3["visual_verified_full"]
b3,i3,y3,h3,c3=(v[k] for k in ("b01","b02_quarter","b02_ytd","b03_ytd","b03_quarter"))
assert v["visual_pages"]==[14,15,16,17,18,19,64]
assert v["image_hashes_verified"]==24 and v["worker_pdf_sha256"]==z3["source_sha256"]
assert all(x==0 for x in v["checks_million_vnd"].values())
assert b3["total_assets"]==b3["total_liabilities"]+b3["equity"]==b3["current_assets"]+b3["non_current_assets"]
assert b3["current_assets"]==sum(b3[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b3["non_current_assets"]==sum(b3[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b3["total_liabilities"]==b3["current_liabilities"]+b3["long_term_liabilities"]
assert b3["equity"]==sum(b3[k] for k in ("share_capital","share_premium","other_equity_funds","retained_earnings","noncontrolling_equity"))
for x in (i3,y3):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]-x["financial_expense"]+x["share_of_profit_in_associates"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax"]==x["income_tax_current"]+x["income_tax_deferred"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
for k,val in {**b3,**i3,**{k+"_ytd":val for k,val in y3.items()}}.items():
    assert r3[k]==val and k in r3["financial_line_items_manually_verified_fields"],k
for x,opening in ((h3,h3["cash_beginning_reported_ytd"]),(c3,c3["cash_beginning"])):
    assert sum(x[k] for k in cfkeys)==x["investing_cash_flow"]
    assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert opening+x["net_cash_change"]==x["cash_ending"]
assert h3["cash_beginning_reported_ytd"]==r2["cash_beginning_reported_ytd"]
assert c3["cash_beginning"]==r2["cash_ending"]
assert c3["cash_ending"]==h3["cash_ending"]==b3["cash_and_equivalents"]
rejected=v["quarantined_gross_fields"]
assert rejected=={"investment_disbursements":9183911,"investment_recoveries":-184559,"dividends_paid":987282}
for k,val in c3.items():
    if k not in ("cash_beginning","cash_ending"):
        assert val==h3[k]-r2[k+"_ytd"] and r3[k+"_ytd"]==h3[k],k
    if k in rejected:
        assert r3[k] is None and k in r3["financial_line_items_rejected_fields"] and k not in r3["financial_line_items_manually_verified_fields"],k
    else:
        assert r3[k]==val and k in r3["financial_line_items_manually_verified_fields"],k
assert r3["eps"] is None and r3["eps_ytd"]==3503
assert z3["ownership"]["visual_verified"] and z3["ownership"]["source_page_1_based"]==64
assert z3["ownership"]["preferred_parent_shares"]==0
assert r3["shares_outstanding"]==z3["ownership"]["outstanding"]==4107412004
assert r3["parent_equity"]==b3["equity"]-b3["noncontrolling_equity"]==217299118
assert r3["price"]==a["price_evidence"]["rows"][2]["price_vnd"]==103000
assert r3["market_cap"]*1000000==r3["price"]*r3["shares_outstanding"]
assert r3["pb"]==check_ownership(b3["equity"]*1000000,b3["noncontrolling_equity"]*1000000,r3["shares_outstanding"],r3["price"])==Decimal("1.95")
assert r3["roa"]==round(Decimal(r3["net_profit"])*800/(r2["total_assets"]+b3["total_assets"]),2)
assert r3["roe"]==round(Decimal(r3["net_profit"])*800/(r2["equity"]+b3["equity"]),2)
assert v["cross_vintage_b02_deltas"]=={k:y3[k]-r2[k+"_ytd"]-i3[k] for k in i3 if y3[k]-r2[k+"_ytd"]-i3[k]}
print("PASS VHM Q3 2025 signed B01/B02/B03 and note 26.3; P/B 1.95, exact cash bridge, 3 reversed gross fields withheld")

# Q4 2025: signed original full-year and Q4 columns, source-backed P/B.
z4=next(x for x in a["periods"] if x["period"]=="2025-Q4")
r4=rows[3]
v4=z4["visual_verified_full"]
b4,i4,y4,h4,c4=(v4[k] for k in ("b01","b02_quarter","b02_ytd","b03_ytd","b03_quarter"))
assert v4["visual_pages"]==[14,15,16,17,18,19]
assert v4["worker_pdf_sha256"]==z4["source_sha256"] and v4["image_hashes_verified"]==6
assert len(v4["checks_million_vnd"])==26 and all(v==0 for v in v4["checks_million_vnd"].values())
assert b4["total_assets"]==b4["total_liabilities"]+b4["equity"]==b4["current_assets"]+b4["non_current_assets"]
assert b4["current_assets"]==sum(b4[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b4["non_current_assets"]==sum(b4[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b4["total_liabilities"]==b4["current_liabilities"]+b4["long_term_liabilities"]
assert b4["equity"]==sum(b4[k] for k in ("share_capital","share_premium","other_equity_funds","retained_earnings","noncontrolling_equity"))
for x in (i4,y4):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]-x["financial_expense"]+x["share_of_profit_in_associates"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax"]==x["income_tax_current"]+x["income_tax_deferred"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert i4["net_profit"]==26797995
assert i4["net_profit"]-v4["issuer_explanation_profit_million_vnd"]==v4["issuer_explanation_difference_million_vnd"]==2
assert all(y4[k]-r3[k+"_ytd"]==i4[k] for k in i4)
for k,val in {**b4,**i4,**{k+"_ytd":val for k,val in y4.items()}}.items():
    assert r4[k]==val and k in r4["financial_line_items_manually_verified_fields"],k
for x,opening in ((h4,h4["cash_beginning_reported_ytd"]),(c4,c4["cash_beginning"])):
    assert sum(x[k] for k in cfkeys)==x["investing_cash_flow"]
    assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert opening+x["net_cash_change"]==x["cash_ending"]
assert h4["cash_beginning_reported_ytd"]==r3["cash_beginning_reported_ytd"]
assert c4["cash_beginning"]==r3["cash_ending"]
assert c4["cash_ending"]==h4["cash_ending"]==b4["cash_and_equivalents"]==49948510
assert v4["quarantined_gross_fields"]=={"asset_disposal_proceeds":-26733}
for k,val in c4.items():
    if k not in ("cash_beginning","cash_ending"):
        assert val==h4[k]-r3[k+"_ytd"] and r4[k+"_ytd"]==h4[k],k
    if k=="asset_disposal_proceeds":
        assert r4[k] is None and k in r4["financial_line_items_rejected_fields"] and k not in r4["financial_line_items_manually_verified_fields"]
    else:
        assert r4[k]==val and k in r4["financial_line_items_manually_verified_fields"],k
assert r4["capital_return_and_share_repurchase_ytd"]==h4["capital_return_and_share_repurchase"]==0
assert r4["capital_return_and_share_repurchase"] is None
assert r4["eps"] is None and r4["eps_ytd"]==10008
assert z4["ownership"]["visual_verified"] and z4["ownership"]["source_page_1_based"]==131
assert z4["ownership"]["preferred_parent_shares"]==0
assert r4["shares_outstanding"]==z4["ownership"]["outstanding"]==4107412004
assert round(Decimal(r4["shares_outstanding"])*10000/1000000)==b4["share_capital"]
assert r4["parent_equity"]==b4["equity"]-b4["noncontrolling_equity"]==236203797
assert r4["price"]==a["price_evidence"]["rows"][3]["price_vnd"]==124000
assert r4["market_cap"]*1000000==r4["price"]*r4["shares_outstanding"]
assert r4["pb"]==check_ownership(b4["equity"]*1000000,b4["noncontrolling_equity"]*1000000,r4["shares_outstanding"],r4["price"])==Decimal("2.16")
assert r4["roa"]==round(Decimal(i4["net_profit"])*800/(r3["total_assets"]+b4["total_assets"]),2)
assert r4["roe"]==round(Decimal(i4["net_profit"])*800/(r3["equity"]+b4["equity"]),2)
print("PASS VHM Q4 2025 signed original B01 B02 B03, P/B 2.16; exact original annual cash bridge, negative gross disposal withheld")

# Q1 2026: verified assets, equity note and restated opening, pending B02/B03 pages.
z5=next(x for x in a["periods"] if x["period"]=="2026-Q1")
r5=rows[4]
v5=z5["partial_visual"]
b5,i5,o5=(v5[k] for k in ("b01_partial","b02_partial","restated_opening"))
assert v5["visual_pages"]==[3,8,12,13,131,132]
assert v5["worker_pdf_sha256"]==z5["source_sha256"]
assert b5["total_assets"]==b5["current_assets"]+b5["non_current_assets"]
assert b5["current_assets"]==sum(b5[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b5["non_current_assets"]==sum(b5[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b5["equity"]==sum(b5[k] for k in ("share_capital","share_premium","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert i5["net_profit"]==i5["net_profit_attributable"]+i5["non_controlling_interest_profit"]==25625357
assert o5["equity"]+i5["net_profit"]-1837607-162222==b5["equity"]
assert o5["total_assets"]==o5["current_assets"]+o5["non_current_assets"]==787857267
assert o5["equity"]==249216707
assert o5["total_assets"]!=r4["total_assets"] and o5["equity"]!=r4["equity"]
for k,val in {**b5,**i5}.items():
    assert r5[k]==val and k in r5["financial_line_items_manually_verified_fields"],k
assert r5["average_total_assets"]==(Decimal(o5["total_assets"])+b5["total_assets"])/2
assert r5["average_equity"]==(Decimal(o5["equity"])+b5["equity"])/2
assert r5["roa"]==round(Decimal(i5["net_profit"])*800/(o5["total_assets"]+b5["total_assets"]),2)==Decimal("12.37")
assert r5["roe"]==round(Decimal(i5["net_profit"])*800/(o5["equity"]+b5["equity"]),2)==Decimal("39.27")
assert z5["ownership"]["visual_verified"] and z5["ownership"]["source_page_1_based"]==132
assert z5["ownership"]["preferred_parent_shares"]==0
assert r5["shares_outstanding"]==z5["ownership"]["outstanding"]==4107412004
assert round(Decimal(r5["shares_outstanding"])*10000/1000000)==b5["share_capital"]
assert r5["parent_equity"]==b5["equity"]-b5["noncontrolling_equity"]==262259355
assert r5["price"]==a["price_evidence"]["rows"][4]["price_vnd"]==103000
assert r5["market_cap"]*1000000==r5["price"]*r5["shares_outstanding"]
assert r5["pb"]==check_ownership(b5["equity"]*1000000,b5["noncontrolling_equity"]*1000000,r5["shares_outstanding"],r5["price"])==Decimal("1.61")
full5=z5["visual_verified_full"]
assert full5["artifact_id"]==16609538271 and full5["image_hashes_verified"]==6
assert full5["worker_pdf_sha256"]==z5["source_sha256"]
for k,val in {**full5["b01"],**full5["b02"],**full5["b03"]}.items():
    assert r5[k]==val and k in r5["financial_line_items_manually_verified_fields"],k
    assert k not in r5["financial_line_items_rejected_fields"],k
c5=full5["b03"]; i5full=full5["b02"]
assert sum(c5[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==c5["net_cash_change"]
assert c5["cash_beginning"]+c5["net_cash_change"]==c5["cash_ending"]==r5["cash_and_equivalents"]
assert c5["cash_beginning"]==o5["cash_and_equivalents"]
assert abs(i5full["pretax_profit"]-i5full["income_tax"]-i5full["net_profit"])<=1
assert all(abs(v)<=1 for v in full5["checks_million_vnd"].values())
print("PASS VHM Q1 2026 source P/B 1.61, restated opening ROA 12.37 ROE 39.27; signed statement and cash bridge verified")

# Q2 2026: signed original pages and exact ownership, separate from corrected reviewed H1.
z6=next(x for x in a["periods"] if x["period"]=="2026-Q2")
r6=rows[5]
v6=z6["visual_verified_full"]
b6,i6,y6,h6,c6=(v6[k] for k in ("b01","b02_quarter","b02_ytd","b03_ytd","b03_quarter"))
assert v6["artifact_id"]==16901305953 and v6["worker_pdf_sha256"]==z6["source_sha256"]
assert {k:v for k,v in v6["checks_million_vnd"].items() if v}=={"h1_nci":2}
assert b6["total_assets"]==b6["total_liabilities"]+b6["equity"]==b6["current_assets"]+b6["non_current_assets"]
assert b6["equity"]==sum(b6[k] for k in ("share_capital","share_premium","other_equity_funds","retained_earnings","noncontrolling_equity"))
for k,val in {**b6,**i6,**{k+"_ytd":val for k,val in y6.items()}}.items():
    assert r6[k]==val and k in r6["financial_line_items_manually_verified_fields"],k
assert i6["pretax_profit"]-i6["income_tax"]==i6["net_profit"]==i6["net_profit_attributable"]+i6["non_controlling_interest_profit"]
assert y6["net_profit"]-y6["net_profit_attributable"]-y6["non_controlling_interest_profit"]==2
assert h6["cash_beginning_reported_ytd"]==r5["cash_beginning_reported_ytd"]
assert c6["cash_beginning"]==r5["cash_ending"] and c6["cash_ending"]==b6["cash_and_equivalents"]==h6["cash_ending"]
for x,opening in ((h6,h6["cash_beginning_reported_ytd"]),(c6,c6["cash_beginning"])):
    assert sum(x[k] for k in cfkeys)==x["investing_cash_flow"]
    assert sum(x[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert opening+x["net_cash_change"]==x["cash_ending"]
for k,val in c6.items():
    if k not in ("cash_beginning","cash_ending"):
        assert val==h6[k]-r5[k+"_ytd"] and r6[k+"_ytd"]==h6[k],k
    if k=="investment_disbursements":
        assert val==6229181 and r6[k] is None and k in r6["financial_line_items_rejected_fields"] and k not in r6["financial_line_items_manually_verified_fields"]
    else:
        assert r6[k]==val and k in r6["financial_line_items_manually_verified_fields"],k
assert r6["shares_outstanding"]==z6["ownership"]["outstanding"]==4107412004
assert z6["ownership"]["visual_verified"] and z6["ownership"]["preferred_parent_shares"]==0
assert r6["parent_equity"]==b6["equity"]-b6["noncontrolling_equity"]==259756839
assert r6["price"]==a["price_evidence"]["rows"][5]["price_vnd"]==151800
assert r6["market_cap"]*1000000==r6["price"]*r6["shares_outstanding"]
assert r6["pb"]==check_ownership(b6["equity"]*1000000,b6["noncontrolling_equity"]*1000000,r6["shares_outstanding"],r6["price"])==Decimal("2.40")
assert r6["roa"]==round(Decimal(i6["net_profit"])*800/(r5["total_assets"]+b6["total_assets"]),2)
assert r6["roe"]==round(Decimal(i6["net_profit"])*800/(r5["equity"]+b6["equity"]),2)
assert all(r.get("pb") is not None for r in rows)
print("PASS VHM Q2 2026 signed B01/B02/B03, seven P/B; preserve gross code23 exception and reported H1 attribution residual")
