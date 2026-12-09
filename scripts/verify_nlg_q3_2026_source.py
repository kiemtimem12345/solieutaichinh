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
from source_evidence_policy import check_ownership
a=load("reports/source-audits/NLG-2025Q1-2026Q3-recovery-checkpoint.json")
assert len(a["price_evidence"]["rows"])==7
for x in a["price_evidence"]["rows"]:
    assert x["price_match"] and x["volume_match"]
    v,w=x["sources"]["vndirect"],x["sources"]["cafef"]
    assert v["row"]["code"]==w["row"]["Symbol"]=="NLG"
    assert v["raw_thousand_vnd"]==w["raw_thousand_vnd"]
    assert x["price_vnd"]==v["raw_thousand_vnd"]*1000
z=a["periods"][-1]; p=a["price_evidence"]["rows"][-1]
assert p["period"]==z["period"]==row["period"] and p["date"]=="2026-09-30"
assert z["ownership"]["visual_verified"] and z["ownership"]["source_page_1_based"]==49
assert row["shares_outstanding"]==z["ownership"]["outstanding"]==485097383
assert q["share_capital"]==row["shares_outstanding"]*10000
assert q["equity"]-q["noncontrolling_equity"]==row["parent_equity"]*1000000==z["parent_equity_exact_vnd"]
assert row["market_cap"]*1000000==row["price"]*row["shares_outstanding"]
assert row["price"]==p["price_vnd"]==21750
assert row["pb"]==check_ownership(q["equity"],q["noncontrolling_equity"],row["shares_outstanding"],row["price"])==Decimal("0.83")
print("PASS NLG Q3 2026 P/B 0.83 and seven matched historical raw prices")
assert len(l["checks"])==66 and all(v==0 for v in l["checks"].values())
print("PASS NLG Q3 and EY H1: 66 exact VND checks, two offsetting vintage differences, quarter cash bridge and gross borrowing quarantine")

# Q1 2025 original exact B01/B02/B03 and ordinary shares note.
o=load("reports/source-audits/NLG-2025Q1-original-B01-B02-B03-visual.json")
r1=rows[0]; b1=o["exact_b01"]; i1=o["exact_b02"]; c1=o["exact_b03"]
assert o["scope"]=="consolidated" and o["artifact_id"]==16231022981
assert o["pdf_sha256"]==r1["source_archive_sha256"] and len(o["checks"])==20 and all(v==0 for v in o["checks"].values())
for key,val in {**b1,**i1,**c1}.items(): assert r1[key]*1000000==val,key
for key,val in i1.items(): assert r1[key+"_ytd"]*1000000==val,key
for key,val in c1.items(): assert r1["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000==val,key
assert b1["total_assets"]==b1["total_liabilities"]+b1["equity"]==b1["current_assets"]+b1["non_current_assets"]
assert b1["equity"]==sum(b1[x] for x in ("share_capital","share_premium","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert i1["revenue"]-i1["cost_of_goods_sold"]==i1["gross_profit"]
assert i1["gross_profit"]+i1["financial_income"]-i1["financial_expense"]+i1["associate_profit"]-i1["selling_expense"]-i1["admin_expense"]==i1["operating_profit"]
assert i1["income_tax_current"]+i1["income_tax_deferred"]==i1["income_tax"]
assert i1["pretax_profit"]-i1["income_tax"]==i1["net_profit"]==i1["net_profit_attributable"]+i1["net_profit_noncontrolling"]
assert c1["operating_cash_flow"]+c1["investing_cash_flow"]+c1["financing_cash_flow"]==c1["net_cash_change"]
assert c1["cash_beginning"]+c1["net_cash_change"]==c1["cash_ending"]==b1["cash_and_equivalents"]
assert sum(c1[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==c1["investing_cash_flow"]
assert c1["new_borrowings"]+c1["borrowing_repayments"]+c1["dividends_paid"]==c1["financing_cash_flow"]
assert o["ownership"]["visual_verified"] and o["ownership"]["source_page_1_based"]==87
assert r1["shares_outstanding"]==o["ownership"]["shares_outstanding"]==385075304
assert r1["parent_equity"]*1000000==b1["equity"]-b1["noncontrolling_equity"]
assert r1["price"]==a["price_evidence"]["rows"][0]["price_vnd"]==34250
assert r1["pb"]==check_ownership(b1["equity"],b1["noncontrolling_equity"],r1["shares_outstanding"],r1["price"])==Decimal("1.35")
print("PASS NLG Q1 2025 original signed B01/B02/B03, 20 exact checks and actual ordinary share count")

# Q2 2025 direct income, original H1 cash bridge, negative gross receipts withheld.
s2=load("reports/source-audits/NLG-2025Q2-original-B01-B02-B03-visual.json")
r2=rows[1]; b2=s2["exact_b01"]; i2=s2["exact_b02"]; y2=s2["exact_h1_b02"]; h2=s2["exact_h1_b03"]; c2=s2["exact_q2_b03_arithmetic"]
assert s2["scope"]=="consolidated" and s2["artifact_id"]==16231022981 and s2["pdf_sha256"]==r2["source_archive_sha256"]
assert len(s2["checks"])==51 and all(v==0 for v in s2["checks"].values())
for key,val in {**b2,**i2,**c2}.items():
    if key=="asset_disposal_proceeds": assert r2[key] is None and val==-3054242572
    else: assert r2[key]*1000000==val,key
for key,val in y2.items(): assert r2[key+"_ytd"]*1000000==val,key
assert {key:val-i1[key]-i2[key] for key,val in y2.items() if val-i1[key]-i2[key]}==s2["income_bridge_nonzero_vnd"]=={"financial_income":791671233,"financial_expense":791671233,"interest_expense":791671233}
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["equity"]==sum(b2[x] for x in ("share_capital","share_premium","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
for t2 in (i2,y2):
    assert t2["revenue"]-t2["cost_of_goods_sold"]==t2["gross_profit"]
    assert t2["gross_profit"]+t2["financial_income"]-t2["financial_expense"]+t2["associate_profit"]-t2["selling_expense"]-t2["admin_expense"]==t2["operating_profit"]
    assert t2["other_income"]-t2["other_expense"]==t2["other_profit"]
    assert t2["operating_profit"]+t2["other_profit"]==t2["pretax_profit"]
    assert t2["income_tax_current"]+t2["income_tax_deferred"]==t2["income_tax"]
    assert t2["pretax_profit"]-t2["income_tax"]==t2["net_profit"]==t2["net_profit_attributable"]+t2["net_profit_noncontrolling"]
assert h2["cash_beginning"]==c1["cash_beginning"] and c2["cash_beginning"]==c1["cash_ending"]
assert c2["cash_ending"]==h2["cash_ending"]==b2["cash_and_equivalents"]
for key,val in h2.items():
    assert r2["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c2[key]==val-c1.get(key,0),key
for cf in (h2,c2):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==cf["investing_cash_flow"]
    assert sum(cf[x] for x in ("noncontrolling_capital_contributions","noncontrolling_capital_returns","new_borrowings","borrowing_repayments","dividends_paid"))==cf["financing_cash_flow"]
assert "asset_disposal_proceeds" in r2["financial_line_items_rejected_fields"]
assert "asset_disposal_proceeds" not in r2["financial_line_items_manually_verified_fields"]
assert s2["ownership"]["visual_verified"] and s2["ownership"]["source_page_1_based"]==87
assert r2["shares_outstanding"]==s2["ownership"]["shares_outstanding"]==385075304
assert r2["parent_equity"]*1000000==b2["equity"]-b2["noncontrolling_equity"]
assert r2["price"]==a["price_evidence"]["rows"][1]["price_vnd"]==39100
assert r2["pb"]==check_ownership(b2["equity"],b2["noncontrolling_equity"],r2["shares_outstanding"],r2["price"])==Decimal("1.56")
print("PASS NLG Q2 2025 signed original statements, 51 exact checks, finance gross-up and withheld negative disposal receipt, P/B 1.56")

# Q3 2025: direct signed income, reviewed H1 corroborates original cash, fail-closed gross signs.
s3=load("reports/source-audits/NLG-2025Q3-original-B01-B02-B03-visual.json")
r3=rows[2]; b3=s3["exact_b01"]; i3=s3["exact_b02"]; y3=s3["exact_9m_b02"]; h3=s3["exact_9m_b03"]; c3=s3["exact_q3_b03_arithmetic"]
assert s3["scope"]=="consolidated" and s3["pdf_sha256"]==r3["source_archive_sha256"]
assert len(s3["checks"])==52 and all(v==0 for v in s3["checks"].values())
assert s3["reviewed_H1"]["b03_text_verified"]
assert h2["asset_disposal_proceeds"]==283853220 and r2["asset_disposal_proceeds"] is None
assert set(s3["exceptions"])=={"capital_expenditure","investment_recoveries","investment_disbursements"}
for key,val in {**b3,**i3,**c3}.items():
    if key in s3["exceptions"]:
        assert r3[key] is None and key in r3["financial_line_items_rejected_fields"]
        assert key not in r3["financial_line_items_manually_verified_fields"]
        assert val==s3["exceptions"][key]["quarter_arithmetic_vnd"]
    else: assert r3[key]*1000000==val,key
assert c3["capital_expenditure"]>0 and c3["investment_disbursements"]>0 and c3["investment_recoveries"]<0
for key,val in y3.items():
    assert r3[key+"_ytd"]*1000000==val==y2[key]+i3[key],key
assert b3["total_assets"]==b3["total_liabilities"]+b3["equity"]==b3["current_assets"]+b3["non_current_assets"]
assert b3["equity"]==sum(b3[x] for x in ("share_capital","share_premium","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
for t3 in (i3,y3):
    assert t3["revenue"]-t3["cost_of_goods_sold"]==t3["gross_profit"]
    assert t3["gross_profit"]+t3["financial_income"]-t3["financial_expense"]+t3["associate_profit"]-t3["selling_expense"]-t3["admin_expense"]==t3["operating_profit"]
    assert t3["other_income"]-t3["other_expense"]==t3["other_profit"]
    assert t3["operating_profit"]+t3["other_profit"]==t3["pretax_profit"]
    assert t3["income_tax_current"]+t3["income_tax_deferred"]==t3["income_tax"]
    assert t3["pretax_profit"]-t3["income_tax"]==t3["net_profit"]==t3["net_profit_attributable"]+t3["net_profit_noncontrolling"]
assert h3["cash_beginning"]==h2["cash_beginning"] and c3["cash_beginning"]==h2["cash_ending"]
assert c3["cash_ending"]==h3["cash_ending"]==b3["cash_and_equivalents"]
for key,val in h3.items():
    assert r3["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c3[key]==val-h2[key],key
for cf in (h3,c3):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==cf["investing_cash_flow"]
    assert sum(cf[x] for x in ("noncontrolling_capital_contributions","noncontrolling_capital_returns","new_borrowings","borrowing_repayments","dividends_paid"))==cf["financing_cash_flow"]
assert s3["ownership"]["visual_verified"] and s3["ownership"]["source_page_1_based"]==85
assert r3["shares_outstanding"]==s3["ownership"]["shares_outstanding"]==385075304
assert r3["parent_equity"]*1000000==b3["equity"]-b3["noncontrolling_equity"]
assert r3["price"]==a["price_evidence"]["rows"][2]["price_vnd"]==40200
assert r3["pb"]==check_ownership(b3["equity"],b3["noncontrolling_equity"],r3["shares_outstanding"],r3["price"])==Decimal("1.58")
print("PASS NLG Q3 2025 signed statements, 52 checks, reviewed H1 corroboration, three quarantined gross sign inversions and P/B")

# Q4 2025: first-issued full year, direct quarter, actual post-issue shares.
s4=load("reports/source-audits/NLG-2025Q4-original-B01-B02-B03-visual.json")
r4=rows[3]; b4=s4["exact_b01"]; i4=s4["exact_b02"]; y4=s4["exact_fy_b02"]; h4=s4["exact_fy_b03"]; c4=s4["exact_q4_b03_arithmetic"]
assert s4["scope"]=="consolidated" and s4["pdf_sha256"]==r4["source_archive_sha256"]
assert len(s4["checks"])==54 and all(v==0 for v in s4["checks"].values())
withheld={"noncontrolling_capital_contributions","noncontrolling_capital_contributions_ytd","noncontrolling_capital_returns"}
assert withheld<=set(r4["financial_line_items_rejected_fields"])
assert not withheld.intersection(r4["financial_line_items_manually_verified_fields"])
for key,val in {**b4,**i4,**c4}.items():
    if key in withheld: assert r4[key] is None
    else: assert r4[key]*1000000==val,key
for key,val in y4.items():
    assert r4[key+"_ytd"]*1000000==val==y3[key]+i4[key],key
assert b4["total_assets"]==b4["total_liabilities"]+b4["equity"]==b4["current_assets"]+b4["non_current_assets"]
assert b4["equity"]==sum(b4[x] for x in ("share_capital","share_premium","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
for t4 in (i4,y4):
    assert t4["revenue"]-t4["cost_of_goods_sold"]==t4["gross_profit"]
    assert t4["gross_profit"]+t4["financial_income"]-t4["financial_expense"]+t4["associate_profit"]-t4["selling_expense"]-t4["admin_expense"]==t4["operating_profit"]
    assert t4["other_income"]-t4["other_expense"]==t4["other_profit"]
    assert t4["operating_profit"]+t4["other_profit"]==t4["pretax_profit"]
    assert t4["income_tax_current"]+t4["income_tax_deferred"]==t4["income_tax"]
    assert t4["pretax_profit"]-t4["income_tax"]==t4["net_profit"]==t4["net_profit_attributable"]+t4["net_profit_noncontrolling"]
assert h4["cash_beginning"]==h3["cash_beginning"] and c4["cash_beginning"]==h3["cash_ending"]
assert c4["cash_ending"]==h4["cash_ending"]==b4["cash_and_equivalents"]
for key,val in h4.items():
    field="cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"
    if field in withheld: assert r4[field] is None
    else: assert r4[field]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c4[key]==val-h3.get(key,0),key
for cf in (h4,c4):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received"))==cf["investing_cash_flow"]
    assert sum(cf[x] for x in ("noncontrolling_capital_contributions","noncontrolling_capital_returns","new_borrowings","borrowing_repayments","dividends_paid"))==cf["financing_cash_flow"]
assert c4["noncontrolling_capital_contributions"]==2499587275000==1000220790000+1499366485000
assert r4["capital_contributions_code31_reported"]*1000000==c4["noncontrolling_capital_contributions"]
assert r4["capital_contributions_code31_reported_ytd"]*1000000==h4["noncontrolling_capital_contributions"]
assert c4["noncontrolling_capital_returns"]==1357837500
assert h4["dividends_paid"]==-188723550006-758817020683
assert s4["ownership"]["visual_verified"] and s4["ownership"]["source_page_1_based"]==87
assert r4["shares_outstanding"]==s4["ownership"]["shares_outstanding"]==485097383
assert r4["parent_equity"]*1000000==b4["equity"]-b4["noncontrolling_equity"]
assert r4["price"]==a["price_evidence"]["rows"][3]["price_vnd"]==30450
assert r4["pb"]==check_ownership(b4["equity"],b4["noncontrolling_equity"],r4["shares_outstanding"],r4["price"])==Decimal("1.17")
print("PASS NLG Q4 2025 signed original statements, 54 exact checks, actual share increase and code31/32 guards")

# 2026 Q1 original and Q2 original H1 with Circular 99 comparative reclassification.
from source_evidence_policy import quarter_average_return
v1=load("reports/source-audits/NLG-2026Q1-original-B01-B02-B03-visual.json")
v2=load("reports/source-audits/NLG-2026Q2-original-and-reviewed-H1-cash-vintage.json")
q1,q2=rows[4:6]
b1n,i1n,c1n=(v1[k] for k in ("exact_b01","exact_b02","exact_b03"))
b2n,i2n,y2n,h2n,c2n=(v2[k] for k in ("exact_b01","exact_b02","exact_h1_b02","exact_h1_b03","exact_q2_b03_mixed_vintage_arithmetic"))
for r,v,b,i,yt in ((q1,v1,b1n,i1n,i1n),(q2,v2,b2n,i2n,y2n)):
    assert v["pdf_sha256"]==r["source_archive_sha256"] and v["scope"]=="consolidated"
    assert all(x==0 for x in v["checks"].values())
    for key,val in {**b,**i}.items(): assert r[key]*1000000==val,key
    for key,val in yt.items(): assert r[key+"_ytd"]*1000000==val,key
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]==b["current_assets"]+b["non_current_assets"]
    assert b["non_current_assets"]==sum(b[k] for k in ("long_term_receivables","fixed_assets","biological_assets","investment_property","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
    assert b["equity"]==sum(b[k] for k in ("share_capital","share_premium","other_owner_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
    assert v["ownership"]["visual_verified"] and r["shares_outstanding"]==v["ownership"]["shares_outstanding"]==485097383
    assert r["parent_equity"]*1000000==b["equity"]-b["noncontrolling_equity"]
    assert r["pb"]==check_ownership(b["equity"],b["noncontrolling_equity"],r["shares_outstanding"],r["price"])
    assert r["price"]==next(x["price_vnd"] for x in a["price_evidence"]["rows"] if x["period"]==r["period"])
    for t in (i,yt):
        assert t["revenue"]-t["cost_of_goods_sold"]==t["gross_profit"]
        assert t["gross_profit"]+t["investment_property_disposal_gain"]+t["financial_income"]-t["financial_expense"]+t["associate_profit"]-t["selling_expense"]-t["admin_expense"]==t["operating_profit"]
        assert t["other_income"]-t["other_expense"]==t["other_profit"]
        assert t["operating_profit"]+t["other_profit"]==t["pretax_profit"]
        assert t["income_tax_current"]+t["income_tax_deferred"]==t["income_tax"]
        assert t["pretax_profit"]-t["income_tax"]==t["net_profit"]==t["net_profit_attributable"]+t["net_profit_noncontrolling"]
assert len(v1["checks"])==20 and len(v2["checks"])==57
assert q1["pb"]==Decimal("1.11") and q2["pb"]==Decimal("1.01")
assert q1["roa"]==quarter_average_return(i1n["net_profit"],v1["opening_comparator"]["total_assets"],b1n["total_assets"])==Decimal("1.67")
assert q1["roe"]==quarter_average_return(i1n["net_profit"],v1["opening_comparator"]["equity"],b1n["equity"])==Decimal("2.95")
assert q2["roa"]==quarter_average_return(i2n["net_profit"],b1n["total_assets"],b2n["total_assets"])==Decimal("1.03")
assert q2["roe"]==quarter_average_return(i2n["net_profit"],b1n["equity"],b2n["equity"])==Decimal("1.80")
for key,val in c1n.items():
    assert q1[key]*1000000==val==q1["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000,key
for key,val in y2n.items(): assert val==i1n[key]+i2n[key]==h[key],key
for key,val in h2n.items():
    assert q2["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c2n[key]==val-c1n[key],key
for key,val in c2n.items():
    if key in ("operating_cash_flow","net_cash_change"):
        assert q2[key] is None and key in q2["financial_line_items_rejected_fields"]
        assert key not in q2["financial_line_items_manually_verified_fields"]
    else: assert q2[key]*1000000==val,key
for t in (c1n,h2n,c2n):
    assert t["operating_cash_flow"]+t["investing_cash_flow"]+t["financing_cash_flow"]==t["net_cash_change"]
    assert sum(t[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","investment_income_received"))==t["investing_cash_flow"]
    assert sum(t[k] for k in ("noncontrolling_capital_contributions","new_borrowings","borrowing_repayments","dividends_paid"))==t["financing_cash_flow"]
for t,b in ((c1n,b1n),(h2n,b2n)):
    assert t["cash_beginning"]+t["net_cash_change"]==t["cash_ending"]==b["cash_and_equivalents"]
v=v2["cash_vintage"]; n=v["reviewed_note37"]
assert n["visual_verified"] and n["pdf_page_1_based"]==65
assert h2n["cash_beginning"]-c1n["cash_beginning"]==v["original_delta_vnd"]==-33084719822
assert h["cash_beginning_reported_ytd"]-c1n["cash_beginning"]==v["reviewed_delta_vnd"]==n["cash_reclassification_vnd"]+n["cash_equivalents_reclassification_vnd"]==-35132056810
assert c2n["cash_beginning"]==c1n["cash_ending"]
assert c2n["cash_beginning"]+c2n["net_cash_change"]+v["original_delta_vnd"]==c2n["cash_ending"]==h["cash_ending"]
assert h["operating_cash_flow"]-h2n["operating_cash_flow"]==-(h["cash_beginning_reported_ytd"]-h2n["cash_beginning"])
assert h["investing_cash_flow"]==h2n["investing_cash_flow"] and h["financing_cash_flow"]==h2n["financing_cash_flow"]
assert all(r["pb"] is not None for r in rows)
print("PASS NLG Q1/Q2 2026 signed originals, seven P/B, Circular 99 opening reclassification and withheld mixed-vintage CFO/net")
