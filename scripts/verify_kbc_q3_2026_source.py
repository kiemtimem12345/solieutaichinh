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
# Valuation independently verified; original statement and cash quarantine unchanged.
a=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["q3_2026"]
assert a["equity_vnd"]==q["equity"] and a["nci_vnd"]==q["noncontrolling_equity"]
assert a["parent_equity_vnd"]==q["equity"]-q["noncontrolling_equity"]==25945827771451
assert a["ownership"]["visual_verified"] and a["ownership"]["pdf_page"]==47
assert a["ownership"]["treasury"]==a["ownership"]["preferred"]==0
assert a["shares_outstanding"]==a["ownership"]["issued"]==row["shares_outstanding"]==941754759
assert row["shares_outstanding"]*a["ownership"]["par_vnd"]==q["share_capital"]
assert a["price_evidence"]["date"]=="2026-09-30"
assert len(a["price_evidence"]["sources"])==2
assert all(s["close_vnd"]==row["price"]==25400 and s["volume"]==1209100 for s in a["price_evidence"]["sources"])
assert Decimal(row["parent_equity"])*1000000==a["parent_equity_vnd"]
assert Decimal(row["market_cap"])*1000000==a["market_cap_vnd"]==row["price"]*row["shares_outstanding"]
assert row["pb"]==a["pb"]==round(Decimal(a["market_cap_vnd"])/a["parent_equity_vnd"],2)==Decimal("0.92")
assert abs(row["bvps"]-Decimal(a["parent_equity_vnd"])/row["shares_outstanding"])<Decimal("0.000001")
assert row["source_validation"]["pb_basis"]["share_visual_verified"]
print("PASS KBC Q3 P/B 0.92, issuer ownership and matched closing prices; unchanged verified B01/B02/B03")
assert len(l["checks"])==70 and all(v==0 for v in l["checks"].values())
assert q["net_profit_attributable"]==911255360018
assert row["inventory"]==Decimal("35415364.824228")
print("PASS KBC signed Q3 and Grant Thornton H1: 70 zero VND checks; exact unit conversion and cash bridge; code22/25 quarantine")

# Q1 2025 signed original, issuer archive hash and date-specific outstanding shares.
p1=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["periods"][0]
r1=rows[0]
b1,i1,c1,o1=(p1["exact_vnd"][k] for k in ("b01","b02","b03","opening"))
assert p1["recovery"]["full_pdf_hash_verified_locally"]
assert p1["recovery"]["pdf_sha256"]==p1["source_sha256"]==r1["source_archive_sha256"]
assert p1["recovery"]["visual_pages"]==[5,6,7,9,10,11,12,43]
assert len(p1["checks_vnd"])==24 and all(x==0 for x in p1["checks_vnd"].values())
assert b1["total_assets"]==b1["total_liabilities"]+b1["equity"]==b1["current_assets"]+b1["non_current_assets"]
assert b1["current_assets"]==sum(b1[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b1["non_current_assets"]==sum(b1[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b1["total_liabilities"]==b1["current_liabilities"]+b1["long_term_liabilities"]
assert b1["equity"]==sum(b1[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","retained_earnings","noncontrolling_equity"))
assert i1["revenue"]-i1["cost_of_goods_sold"]==i1["gross_profit"]
assert i1["gross_profit"]+i1["financial_income"]-i1["financial_expense"]+i1["share_of_profit_in_associates"]-i1["selling_expense"]-i1["admin_expense"]==i1["operating_profit"]
assert i1["other_income"]-i1["other_expense"]==i1["other_profit"]
assert i1["operating_profit"]+i1["other_profit"]==i1["pretax_profit"]
assert i1["income_tax_current"]+i1["income_tax_deferred"]==i1["income_tax"]
assert i1["pretax_profit"]-i1["income_tax"]==i1["net_profit"]==i1["net_profit_attributable"]+i1["non_controlling_interest_profit"]
assert sum(c1[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==c1["investing_cash_flow"]
assert c1["new_borrowings"]+c1["borrowing_repayments"]==c1["financing_cash_flow"]
assert sum(c1[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==c1["net_cash_change"]
assert c1["cash_beginning"]+c1["net_cash_change"]==c1["cash_ending"]==b1["cash_and_equivalents"]
assert c1["cash_beginning"]==o1["cash_and_equivalents"]
for k,v in {**b1,**i1,**c1}.items():
    assert Decimal(r1[k])*(1 if k=="eps" else 1000000)==v,k
    assert k in r1["financial_line_items_manually_verified_fields"],k
for k,v in {**i1,**c1}.items():
    assert Decimal(r1[k+"_ytd"])*(1 if k=="eps" else 1000000)==v,k
assert r1["cash_beginning_reported_ytd"]*1000000==c1["cash_beginning"]
assert r1["foreign_exchange_effect"] is None and r1["foreign_exchange_effect_ytd"] is None
assert r1["roa"]==round(Decimal(i1["net_profit"])*800/(o1["total_assets"]+b1["total_assets"]),2)==Decimal("6.87")
assert r1["roe"]==round(Decimal(i1["net_profit"])*800/(o1["equity"]+b1["equity"]),2)==Decimal("16.12")
assert p1["ownership"]["visual_verified"] and p1["ownership"]["pdf_page"]==43
assert p1["ownership"]["treasury"]==p1["ownership"]["preferred"]==0
assert p1["shares_outstanding"]==r1["shares_outstanding"]==767604759
assert r1["shares_outstanding"]!=row["shares_outstanding"]
assert r1["shares_outstanding"]*10000==b1["share_capital"]
assert p1["price_evidence"]["date"]=="2025-03-31"
assert len(p1["price_evidence"]["sources"])==3
assert all(s["close_vnd"]==r1["price"]==30650 for s in p1["price_evidence"]["sources"])
assert r1["parent_equity"]*1000000==b1["equity"]-b1["noncontrolling_equity"]==19340601017570
assert r1["market_cap"]*1000000==r1["price"]*r1["shares_outstanding"]
assert r1["pb"]==p1["pb"]==round(r1["market_cap"]/r1["parent_equity"],2)==Decimal("1.22")
print("PASS KBC Q1 2025 exact signed VND, 24 identities, no erroneous FX, period-specific ownership and P/B 1.22")

# Q2 2025: preserve signed negative cost and ordinary shares after private placement.
p2=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["periods"][1]
r2=rows[1]
b2,i2,y2,c2,h2=(p2["exact_vnd"][k] for k in ("b01","b02","b02_ytd","b03","b03_ytd"))
assert len(p2["checks_vnd"])==32 and all(v==0 for v in p2["checks_vnd"].values())
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["total_liabilities"]==b2["current_liabilities"]+b2["long_term_liabilities"]
assert b2["equity"]==sum(b2[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","retained_earnings","noncontrolling_equity"))
for x in (i2,y2):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]-x["financial_expense"]+x["share_of_profit_in_associates"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax_current"]+x["income_tax_deferred"]==x["income_tax"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert i2["cost_of_goods_sold"]==-9920227694
assert i2["other_income"]==-17133183795
assert all(y2[k]-i1[k]==i2[k] for k in i2 if k!="eps")
for x in (c2,h2):
    assert sum(x[k] for k in cf)==x["investing_cash_flow"]
    assert sum(x[k] for k in ff)==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]==x["cash_ending"]
assert h2["cash_beginning"]==c1["cash_beginning"]
assert c2["cash_beginning"]==c1["cash_ending"]
assert c2["cash_ending"]==h2["cash_ending"]==b2["cash_and_equivalents"]
for k in c2:
    if k not in ("cash_beginning","cash_ending"):
        assert c2[k]==h2[k]-c1.get(k,0),k
for k,v in {**b2,**i2,**c2,**{k+"_ytd":v for k,v in y2.items()},**{k+"_ytd":v for k,v in h2.items()}}.items():
    assert Decimal(r2[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in r2["financial_line_items_manually_verified_fields"],k
assert r2["foreign_exchange_effect"] is None and r2["foreign_exchange_effect_ytd"] is None
assert r2["roa"]==round(Decimal(i2["net_profit"])*800/(b1["total_assets"]+b2["total_assets"]),2)==Decimal("2.56")
assert r2["roe"]==round(Decimal(i2["net_profit"])*800/(b1["equity"]+b2["equity"]),2)==Decimal("6.76")
assert p2["ownership"]["visual_verified"] and p2["ownership"]["pdf_page"]==44
assert p2["ownership"]["treasury"]==p2["ownership"]["preferred"]==0
assert p2["ownership"]["issue_date"]=="2025-06-24"
assert r1["shares_outstanding"]+p2["ownership"]["new_shares"]==r2["shares_outstanding"]==941754759
assert r2["shares_outstanding"]*10000==b2["share_capital"]
assert len(p2["price_evidence"]["sources"])==2
assert all(x["close_vnd"]==r2["price"]==26750 for x in p2["price_evidence"]["sources"])
assert r2["parent_equity"]*1000000==b2["equity"]-b2["noncontrolling_equity"]==23901333777462
assert r2["market_cap"]*1000000==r2["shares_outstanding"]*r2["price"]
assert r2["pb"]==p2["pb"]==round(r2["market_cap"]/r2["parent_equity"],2)==Decimal("1.05")
assert not p2["recovery"]["full_pdf_hash_verified_locally"]
print("PASS KBC Q2 2025 exact VND signed negative cost, cash bridge, share issuance, P/B 1.05")

# Q3 2025: signed direct B02, original 9M cash totals and gross-payment guards.
p3=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["periods"][2]
r3=rows[2]
b3,i3,y3,c3,h3=(p3["exact_vnd"][k] for k in ("b01","b02","b02_ytd","b03","b03_ytd"))
assert len(p3["checks_vnd"])==32 and all(v==0 for v in p3["checks_vnd"].values())
assert b3["total_assets"]==b3["total_liabilities"]+b3["equity"]==b3["current_assets"]+b3["non_current_assets"]
assert b3["current_assets"]==sum(b3[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b3["non_current_assets"]==sum(b3[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b3["total_liabilities"]==b3["current_liabilities"]+b3["long_term_liabilities"]
assert b3["equity"]==sum(b3[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","retained_earnings","noncontrolling_equity"))
for x in (i3,y3):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]-x["financial_expense"]+x["share_of_profit_in_associates"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax_current"]+x["income_tax_deferred"]==x["income_tax"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert p3["cross_vintage_b02_deltas_vnd"]=={k:y3[k]-y2[k]-i3[k] for k in i3 if k!="eps" and y3[k]-y2[k]-i3[k]}
assert i3["net_profit"]==311925875998
assert i3["income_tax_deferred"]==-17625499671
for x in (c3,h3):
    assert sum(x[k] for k in cf)==x["investing_cash_flow"]
    assert sum(x[k] for k in ff)==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]==x["cash_ending"]
assert h3["cash_beginning"]==h2["cash_beginning"]
assert c3["cash_beginning"]==h2["cash_ending"]
assert c3["cash_ending"]==h3["cash_ending"]==b3["cash_and_equivalents"]
bad3=p3["quarantined_gross_fields_vnd"]
assert bad3=={"equity_investment_disbursements":51739363379,"borrowing_repayments":191653597748}
for k,v in c3.items():
    if k not in ("cash_beginning","cash_ending"):
        assert v==h3[k]-h2[k],k
    if k in bad3:
        assert r3[k] is None and k in r3["financial_line_items_rejected_fields"]
        assert k not in r3["financial_line_items_manually_verified_fields"]
    else:
        assert Decimal(r3[k])*1000000==v,k
for k,v in {**b3,**i3,**{k+"_ytd":v for k,v in y3.items()},**{k+"_ytd":v for k,v in h3.items()}}.items():
    assert Decimal(r3[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in r3["financial_line_items_manually_verified_fields"],k
assert r3["roa"]==round(Decimal(i3["net_profit"])*800/(b2["total_assets"]+b3["total_assets"]),2)==Decimal("1.82")
assert r3["roe"]==round(Decimal(i3["net_profit"])*800/(b2["equity"]+b3["equity"]),2)==Decimal("4.82")
assert p3["ownership"]["visual_verified"] and p3["ownership"]["pdf_page"]==44
assert p3["ownership"]["treasury"]==p3["ownership"]["preferred"]==0
assert r3["shares_outstanding"]==r2["shares_outstanding"]==941754759
assert r3["shares_outstanding"]*10000==b3["share_capital"]
assert p3["price_evidence"]["date"]=="2025-09-30" and len(p3["price_evidence"]["sources"])==2
assert all(x["close_vnd"]==r3["price"]==36100 for x in p3["price_evidence"]["sources"])
assert r3["parent_equity"]*1000000==b3["equity"]-b3["noncontrolling_equity"]==24211811250207
assert r3["market_cap"]*1000000==r3["shares_outstanding"]*r3["price"]
assert r3["pb"]==p3["pb"]==round(r3["market_cap"]/r3["parent_equity"],2)==Decimal("1.40")
assert not p3["recovery"]["full_pdf_hash_verified_locally"]
print("PASS KBC Q3 2025 signed exact VND, P/B 1.40, direct B02, two gross-payment exceptions withheld")

# Q4 2025: signed original full-year and quarter, preserve separate audited vintage.
p4=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["periods"][3]
r4=rows[3]
b4,i4,y4,c4,h4=(p4["exact_vnd"][k] for k in ("b01","b02","b02_ytd","b03","b03_ytd"))
assert len(p4["checks_vnd"])==32 and all(v==0 for v in p4["checks_vnd"].values())
assert b4["total_assets"]==b4["total_liabilities"]+b4["equity"]==b4["current_assets"]+b4["non_current_assets"]
assert b4["current_assets"]==sum(b4[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b4["non_current_assets"]==sum(b4[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b4["total_liabilities"]==b4["current_liabilities"]+b4["long_term_liabilities"]
assert b4["equity"]==sum(b4[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","retained_earnings","noncontrolling_equity"))
for x in (i4,y4):
    assert x["revenue"]-x["cost_of_goods_sold"]==x["gross_profit"]
    assert x["gross_profit"]+x["financial_income"]-x["financial_expense"]+x["share_of_profit_in_associates"]-x["selling_expense"]-x["admin_expense"]==x["operating_profit"]
    assert x["other_income"]-x["other_expense"]==x["other_profit"]
    assert x["operating_profit"]+x["other_profit"]==x["pretax_profit"]
    assert x["income_tax_current"]+x["income_tax_deferred"]==x["income_tax"]
    assert x["pretax_profit"]-x["income_tax"]==x["net_profit"]==x["net_profit_attributable"]+x["non_controlling_interest_profit"]
assert all(y4[k]-y3[k]==i4[k] for k in i4 if k!="eps")
assert i4["net_profit"]==664270038554
assert i4["income_tax_deferred"]==-1101759290
for x in (c4,h4):
    assert sum(x[k] for k in cf)==x["investing_cash_flow"]
    assert sum(x[k] for k in (*ff,"dividends_paid"))==x["financing_cash_flow"]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]==x["cash_ending"]
assert h4["cash_beginning"]==h3["cash_beginning"]
assert c4["cash_beginning"]==h3["cash_ending"]
assert c4["cash_ending"]==h4["cash_ending"]==b4["cash_and_equivalents"]
assert sum(h3[k] for k in ff)==h3["financing_cash_flow"]
bad4=p4["quarantined_gross_fields_vnd"]
assert bad4=={"investment_disbursements":1017736600000}
for k,v in c4.items():
    if k not in ("cash_beginning","cash_ending"):
        assert v==h4[k]-h3.get(k,0),k
    if k in bad4:
        assert r4[k] is None and k in r4["financial_line_items_rejected_fields"]
        assert k not in r4["financial_line_items_manually_verified_fields"]
    else:
        assert Decimal(r4[k])*1000000==v,k
for k,v in {**b4,**i4,**{k+"_ytd":v for k,v in y4.items()},**{k+"_ytd":v for k,v in h4.items()}}.items():
    assert Decimal(r4[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in r4["financial_line_items_manually_verified_fields"],k
assert r4["foreign_exchange_effect"] is None and r4["foreign_exchange_effect_ytd"] is None
assert r4["roa"]==round(Decimal(i4["net_profit"])*800/(b3["total_assets"]+b4["total_assets"]),2)==Decimal("3.90")
assert r4["roe"]==round(Decimal(i4["net_profit"])*800/(b3["equity"]+b4["equity"]),2)==Decimal("10.06")
assert p4["ownership"]["visual_verified"] and p4["ownership"]["pdf_page"]==45
assert p4["ownership"]["treasury"]==p4["ownership"]["preferred"]==0
assert r4["shares_outstanding"]==r3["shares_outstanding"]==941754759
assert r4["shares_outstanding"]*10000==b4["share_capital"]
assert p4["price_evidence"]["date"]=="2025-12-31" and len(p4["price_evidence"]["sources"])==2
assert all(x["close_vnd"]==r4["price"]==35350 for x in p4["price_evidence"]["sources"])
assert r4["parent_equity"]*1000000==b4["equity"]-b4["noncontrolling_equity"]==24844250877947
assert r4["market_cap"]*1000000==r4["shares_outstanding"]*r4["price"]
assert r4["pb"]==p4["pb"]==round(r4["market_cap"]/r4["parent_equity"],2)==Decimal("1.34")
assert not p4["recovery"]["full_pdf_hash_verified_locally"]
print("PASS KBC Q4 2025 signed exact VND, P/B 1.34, direct B02 and gross investment-payment guard")

# Q1 2026: exact signed statements, same-report opening, no cross-vintage plug.
p5=load("reports/source-audits/KBC-2025Q1-2026Q3-pb-checkpoint.json")["periods"][4]
r5=rows[4]
b5,i5,c5,o5=(p5["exact_vnd"][k] for k in ("b01","b02","b03","opening"))
assert len(p5["checks_vnd"])==29 and all(v==0 for v in p5["checks_vnd"].values())
assert b5["total_assets"]==b5["total_liabilities"]+b5["equity"]==b5["current_assets"]+b5["non_current_assets"]
assert b5["current_assets"]==sum(b5[k] for k in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b5["non_current_assets"]==sum(b5[k] for k in ("long_term_receivables","fixed_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b5["total_liabilities"]==b5["current_liabilities"]+b5["long_term_liabilities"]
assert b5["equity"]==sum(b5[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","retained_earnings","noncontrolling_equity"))
assert o5["total_assets"]==o5["total_liabilities"]+o5["equity"]
assert o5["equity"]+i5["net_profit"]==b5["equity"]
assert o5["retained_earnings"]+i5["net_profit_attributable"]==b5["retained_earnings"]
assert o5["noncontrolling_equity"]+i5["non_controlling_interest_profit"]==b5["noncontrolling_equity"]
assert i5["revenue"]-i5["cost_of_goods_sold"]==i5["gross_profit"]
assert i5["gross_profit"]+i5["investment_property_disposal_gain"]+i5["financial_income"]-i5["financial_expense"]+i5["share_of_profit_in_associates"]-i5["selling_expense"]-i5["admin_expense"]==i5["operating_profit"]
assert i5["other_income"]-i5["other_expense"]==i5["other_profit"]
assert i5["operating_profit"]+i5["other_profit"]==i5["pretax_profit"]
assert i5["income_tax_current"]+i5["income_tax_deferred"]==i5["income_tax"]
assert i5["pretax_profit"]-i5["income_tax"]==i5["net_profit"]==i5["net_profit_attributable"]+i5["non_controlling_interest_profit"]
assert sum(c5[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","investment_income_received"))==c5["investing_cash_flow"]
assert c5["new_borrowings"]+c5["borrowing_repayments"]==c5["financing_cash_flow"]
assert sum(c5[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==c5["net_cash_change"]
assert c5["cash_beginning"]+c5["net_cash_change"]==c5["cash_ending"]==b5["cash_and_equivalents"]
assert c5["cash_beginning"]==o5["cash_and_equivalents"]!=b4["cash_and_equivalents"]
assert p5["opening_vs_original_q4_deltas_vnd"]=={k:o5[k]-b4[k] for k in o5 if k in b4}
assert p5["opening_vs_original_q4_deltas_vnd"]["cash_and_equivalents"]==-18013511097
assert p5["comparative_2025_q1_note"]["net_profit_unchanged"]==i1["net_profit"]
for k,v in {**b5,**i5,**c5,**{k+"_ytd":v for k,v in {**i5,**c5}.items()}}.items():
    assert Decimal(r5[k])*(1 if k in ("eps","eps_ytd") else 1000000)==v,k
    assert k in r5["financial_line_items_manually_verified_fields"],k
assert r5["cash_beginning_reported_ytd"]*1000000==o5["cash_and_equivalents"]
for k in ("foreign_exchange_effect","equity_investment_disbursements","equity_investment_recoveries","share_issue_proceeds","dividends_paid"):
    assert r5[k] is None and r5[k+"_ytd"] is None
assert r5["roa"]==round(Decimal(i5["net_profit"])*800/(o5["total_assets"]+b5["total_assets"]),2)==Decimal("1.33")
assert r5["roe"]==round(Decimal(i5["net_profit"])*800/(o5["equity"]+b5["equity"]),2)==Decimal("3.49")
assert p5["ownership"]["visual_verified"] and p5["ownership"]["pdf_page"]==45
assert p5["ownership"]["treasury"]==p5["ownership"]["preferred"]==0
assert r5["shares_outstanding"]==r4["shares_outstanding"]==941754759
assert r5["shares_outstanding"]*10000==b5["share_capital"]
assert p5["price_evidence"]["date"]=="2026-03-31" and len(p5["price_evidence"]["sources"])==2
assert all(x["close_vnd"]==r5["price"]==31900 for x in p5["price_evidence"]["sources"])
assert r5["parent_equity"]*1000000==b5["equity"]-b5["noncontrolling_equity"]==25025254566543
assert r5["market_cap"]*1000000==r5["shares_outstanding"]*r5["price"]
assert r5["pb"]==p5["pb"]==round(r5["market_cap"]/r5["parent_equity"],2)==Decimal("1.20")
assert not p5["recovery"]["full_pdf_hash_verified_locally"]
print("PASS KBC Q1 2026 signed exact VND, same-report opening, P/B 1.20, separate comparative vintage")
