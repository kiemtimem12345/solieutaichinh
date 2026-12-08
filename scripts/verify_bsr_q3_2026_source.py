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

# Q1 2025 first-issued consolidated B01/B03; keep distinct B02 vintage.
o=load("reports/source-audits/BSR-2025Q1-original-B01-B03-visual.json")
r=rows[0]; b=o["exact_b01"]; k=o["exact_b03"]
assert o["scope"]=="consolidated" and o["artifact_id"]==16223905694
assert len(o["checks"])==13 and all(v==0 for v in o["checks"].values())
assert b["total_assets"]==b["total_liabilities"]+b["equity"]==b["current_assets"]+b["non_current_assets"]
assert b["current_assets"]==sum(b[x] for x in ("cash_and_equivalents","short_term_investments","short_term_receivables","inventory","other_current_assets"))
assert b["non_current_assets"]==sum(b[x] for x in ("long_term_receivables","fixed_assets","long_term_construction_in_progress","long_term_investments","other_non_current_assets"))
assert b["equity"]==sum(b[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert k["operating_cash_flow"]+k["investing_cash_flow"]+k["financing_cash_flow"]==k["net_cash_change"]
assert k["cash_beginning"]+k["net_cash_change"]+k["foreign_exchange_effect"]==k["cash_ending"]==b["cash_and_equivalents"]
assert sum(k[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==k["investing_cash_flow"]
assert k["new_borrowings"]+k["borrowing_repayments"]+k["dividends_paid"]==k["financing_cash_flow"]
for key,value in {**b,**k}.items(): assert Decimal(r[key])*1000000==value,key
for key,value in k.items():
    assert Decimal(r["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"])*1000000==value,key
assert r["cashflow_period_basis"]=="quarter"
assert o["original_profit_basis"]["pretax_profit"]==r["reconciliation"]["raw_values_vnd"]["pretax_profit"]
assert o["original_profit_basis"]["net_profit"]==r["reconciliation"]["raw_values_vnd"]["net_profit"]
assert o["original_profit_basis"]["pretax_profit"]-o["original_profit_basis"]["canonical_comparative_profit_vnd"]["pretax_profit"]==224873694
z=a["periods"][0]; p=a["price_evidence"]["rows"][0]
assert r["shares_outstanding"]==o["ownership"]["shares_outstanding"]==3100499616
assert b["share_capital"]==r["shares_outstanding"]*10000
assert r["parent_equity"]*1000000==b["equity"]-b["noncontrolling_equity"]==z["parent_equity_exact_vnd"]
assert r["price"]==p["price_vnd"]==18950
assert r["market_cap"]*1000000==r["price"]*r["shares_outstanding"]
assert r["pb"]==round(Decimal(r["price"]*r["shares_outstanding"])/z["parent_equity_exact_vnd"],2)==Decimal("1.05")
assert r["source_validation"]["pb_basis"]["share_text_verified"]
print("PASS BSR 2025 Q1 original B01/B03, FX bridge and P/B; separate comparative profit vintage")

# 2025 Q2 signed consolidated B01/B02, original H1 minus Q1 cash and sign guard.
s=load("reports/source-audits/BSR-2025Q2-original-B01-B02-B03-visual.json")
r2=rows[1]; b2=s["exact_b01"]; p2=s["exact_b02"]; y=s["exact_h1_b03"]; c2=s["exact_q2_b03_arithmetic"]
assert s["scope"]=="consolidated" and s["artifact_id"]==16223905694
assert len(s["checks"])==36 and all(v==0 for v in s["checks"].values())
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["equity"]==sum(b2[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert y["cash_beginning"]==k["cash_beginning"] and c2["cash_beginning"]==k["cash_ending"]
assert c2["cash_ending"]==y["cash_ending"]==b2["cash_and_equivalents"]
for key,val in {**b2,**p2,**c2}.items():
    if key=="dividends_paid": assert r2[key] is None and val>0
    else: assert r2[key]*1000000==val,key
for key,val in y.items():
    field="cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"
    if key=="dividends_paid": assert r2[field] is None and val>0
    else: assert r2[field]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c2[key]==val-k[key]
for cf in (y,c2):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]+cf["foreign_exchange_effect"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==cf["investing_cash_flow"]
    assert cf["new_borrowings"]+cf["borrowing_repayments"]+cf["dividends_paid"]==cf["financing_cash_flow"]
for t in (p2,s["exact_q1_original_b02"],s["exact_h1_b02"]):
    assert t["revenue"]-t["cost_of_goods_sold"]==t["gross_profit"]
    assert t["gross_profit"]+t["financial_income"]-t["financial_expense"]-t["selling_expense"]-t["admin_expense"]==t["operating_profit"]
    assert t["other_income"]-t["other_expense"]==t["other_profit"]
    assert t["operating_profit"]+t["other_profit"]==t["pretax_profit"]
    assert t["pretax_profit"]-t["income_tax"]==t["net_profit"]==t["net_profit_attributable"]+t["net_profit_noncontrolling"]
for key,val in s["exact_h1_b02"].items():
    assert r2[key+"_ytd"]*1000000==val,key
    assert val-p2[key]-s["exact_q1_original_b02"][key]==s["q1_plus_q2_vs_h1_delta_vnd"][key]
assert {key:val for key,val in s["q1_plus_q2_vs_h1_delta_vnd"].items() if val}=={"cost_of_goods_sold":1466043416,"gross_profit":-1466043416,"selling_expense":-1466043416}
assert set(("dividends_paid","dividends_paid_ytd"))<=set(r2["financial_line_items_rejected_fields"])
assert r2["shares_outstanding"]==s["ownership"]["shares_outstanding"]==3100499616
assert r2["parent_equity"]*1000000==b2["equity"]-b2["noncontrolling_equity"]
assert r2["price"]==a["price_evidence"]["rows"][1]["price_vnd"]==17850
assert r2["pb"]==round(Decimal(r2["price"]*r2["shares_outstanding"])/(b2["equity"]-b2["noncontrolling_equity"]),2)==Decimal("0.98")
print("PASS BSR Q2 2025 original consolidated B01/B02/B03, 36 exact checks, positive paid-dividend quarantine and P/B")

# Q3 2025: direct signed income and comparable reviewed H1 cash bridge.
t=load("reports/source-audits/BSR-2025Q3-original-reviewed-H1-visual.json")
r3=rows[2]; b3=t["exact_b01"]; p3=t["exact_b02"]; y3=t["exact_9m_b03"]; h3=t["reviewed_H1"]["exact_b03"]; c3=t["exact_q3_b03"]
assert t["scope"]=="consolidated" and t["ownership"]["visual_verified"]
assert len(t["checks"])==55 and all(v==0 for v in t["checks"].values())
assert b3["total_assets"]==b3["total_liabilities"]+b3["equity"]==b3["current_assets"]+b3["non_current_assets"]
assert b3["equity"]==sum(b3[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert y3["cash_beginning"]==h3["cash_beginning"] and c3["cash_beginning"]==h3["cash_ending"]
assert c3["cash_ending"]==y3["cash_ending"]==b3["cash_and_equivalents"]
for key,val in {**b3,**p3,**c3}.items(): assert r3[key]*1000000==val,key
for key,val in y3.items():
    assert r3["cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c3[key]==val-h3[key],key
    assert h3[key]-s["exact_h1_b03"][key]==t["reviewed_minus_original_H1_cash_vnd"][key]
for cf in (y3,h3,c3):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]+cf["foreign_exchange_effect"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==cf["investing_cash_flow"]
    assert cf["new_borrowings"]+cf["borrowing_repayments"]+cf["dividends_paid"]==cf["financing_cash_flow"]
for key,val in t["exact_9m_b02"].items():
    assert r3[key+"_ytd"]*1000000==val,key
    assert val-t["reviewed_H1"]["exact_b02"][key]==p3[key],key
    assert t["reviewed_H1"]["exact_b02"][key]-s["exact_h1_b02"][key]==t["reviewed_minus_original_H1_income_vnd"][key]
assert t["reviewed_minus_original_H1_income_vnd"]["pretax_profit"]==t["reviewed_minus_original_H1_income_vnd"]["net_profit"]==-224873694
assert h3["dividends_paid"]==-10117500
assert h3["dividends_received"]-s["exact_h1_b03"]["dividends_received"]==s["exact_h1_b03"]["dividends_paid"]-h3["dividends_paid"]==10343802356
assert r3["shares_outstanding"]==3100499616 and b3["share_capital"]==r3["shares_outstanding"]*10000
assert r3["parent_equity"]*1000000==b3["equity"]-b3["noncontrolling_equity"]
assert r3["price"]==a["price_evidence"]["rows"][2]["price_vnd"]==26200
assert r3["pb"]==round(Decimal(r3["price"]*r3["shares_outstanding"])/(b3["equity"]-b3["noncontrolling_equity"]),2)==Decimal("1.41")
print("PASS BSR 2025 Q3: original B01/B02, 9M minus reviewed H1 exact cash, 17 income bridges and P/B")

# Q4 2025: exact source section totals, documented printed CFI discrepancy.
u=load("reports/source-audits/BSR-2025Q4-original-B01-B02-B03-visual.json")
r4=rows[3]; b4=u["exact_b01"]; p4=u["exact_b02"]; y4=u["exact_fy_b03"]; c4=u["exact_q4_b03"]
assert u["scope"]=="consolidated" and u["ownership"]["visual_verified"]
assert len(u["checks"])==43 and all(v==0 for v in u["checks"].values())
assert b4["total_assets"]==b4["total_liabilities"]+b4["equity"]==b4["current_assets"]+b4["non_current_assets"]
assert b4["equity"]==sum(b4[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert y4["cash_beginning"]==y3["cash_beginning"] and c4["cash_beginning"]==y3["cash_ending"]
assert c4["cash_ending"]==y4["cash_ending"]==b4["cash_and_equivalents"]
withheld=set(u["cfi_exception"]["withheld_fields"])
for key,val in {**b4,**p4,**c4}.items():
    if key in withheld: assert r4[key] is None
    else: assert r4[key]*1000000==val,key
for key,val in y4.items():
    field="cash_beginning_reported_ytd" if key=="cash_beginning" else key+"_ytd"
    if field in withheld: assert r4[field] is None
    else: assert r4[field]*1000000==val,key
    if key not in ("cash_beginning","cash_ending"): assert c4[key]==val-y3[key],key
for cf in (y4,c4):
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]+cf["foreign_exchange_effect"]==cf["cash_ending"]
    assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))-cf["investing_cash_flow"]==126000000
    assert cf["new_borrowings"]+cf["borrowing_repayments"]+cf["dividends_paid"]==cf["financing_cash_flow"]
assert u["cfi_exception"]["residual_vnd"]=={"fy":126000000,"q4":126000000}
assert withheld<=set(r4["financial_line_items_rejected_fields"])
assert not withheld.intersection(r4["financial_line_items_manually_verified_fields"])
for key,val in u["exact_fy_b02"].items():
    assert r4[key+"_ytd"]*1000000==val,key
    assert val-t["exact_9m_b02"][key]==p4[key],key
assert rows[4]["cash_beginning"]*1000000-y4["cash_ending"]==u["next_year_opening_exception"]["delta_vnd"]==7110201
assert r4["shares_outstanding"]==5007299686 and b4["share_capital"]==r4["shares_outstanding"]*10000
assert r4["parent_equity"]*1000000==b4["equity"]-b4["noncontrolling_equity"]
assert r4["price"]==a["price_evidence"]["rows"][3]["price_vnd"]==16100
assert r4["pb"]==round(Decimal(r4["price"]*r4["shares_outstanding"])/(b4["equity"]-b4["noncontrolling_equity"]),2)==Decimal("1.33")
print("PASS BSR Q4 2025: signed statements, 43 exact checks, 126m CFI details withheld and capital increase P/B")

# Q1 2026 ownership and exact first-issued B01/B02; audited FY 2025 comparator.
z1=load("reports/source-audits/BSR-2026Q1-B01-B02-and-FY2025-audited-comparator.json")
r1=rows[4]; b1=z1["exact_b01"]; i1=z1["exact_b02"]; af=z1["audited_FY2025"]; cf=af["exact_cash"]
assert z1["scope"]=="consolidated" and z1["ownership"]["visual_verified"]
assert len(z1["checks"])==13 and all(v==0 for v in z1["checks"].values())
for key,val in {**b1,**i1}.items(): assert r1[key]*1000000==val,key
for key,val in i1.items(): assert r1[key+"_ytd"]*1000000==val,key
assert b1["total_assets"]==b1["total_liabilities"]+b1["equity"]==b1["current_assets"]+b1["non_current_assets"]
assert b1["equity"]==sum(b1[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
assert i1["revenue"]-i1["cost_of_goods_sold"]==i1["gross_profit"]
assert i1["pretax_profit"]-i1["income_tax"]==i1["net_profit"]==i1["net_profit_attributable"]+i1["net_profit_noncontrolling"]
assert r1["shares_outstanding"]==z1["ownership"]["shares_outstanding"]==5007299686
assert r1["parent_equity"]*1000000==b1["equity"]-b1["noncontrolling_equity"]
assert r1["price"]==a["price_evidence"]["rows"][4]["price_vnd"]==27650
assert r1["pb"]==round(Decimal(r1["price"]*r1["shares_outstanding"])/(b1["equity"]-b1["noncontrolling_equity"]),2)==Decimal("2.01")
assert af["text_verified"] and len(af["checks"])==6 and all(v==0 for v in af["checks"].values())
assert cf["cash_beginning"]+cf["net_cash_change"]+cf["foreign_exchange_effect"]==cf["cash_ending"]==r1["cash_beginning"]*1000000
assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
assert sum(cf[x] for x in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==cf["investing_cash_flow"]
assert cf["net_basis_borrowing_receipts"]+cf["net_basis_borrowing_repayments"]+cf["dividends_paid"]==cf["financing_cash_flow"]
assert z1["q1_2025_comparative"]["net_profit"]==s["exact_q1_original_b02"]["net_profit"]
print("PASS BSR Q1 2026 exact B01/B02 and P/B 2.01, audited FY cash continuity and distinct vintage")

# Independently repeated Q1 2025 direct B02 takes priority over inferred mixed-vintage quarter.
v1=load("reports/source-audits/BSR-2025Q1-original-B02-vintage-reconciliation.json")
assert v1["original_exact_b02"]==s["exact_q1_original_b02"]
assert v1["reviewed_h1_minus_first_issued_q2_arithmetic"]==t["derived_q1_reviewed_H1_minus_original_Q2_b02"]
for key,value in v1["original_exact_b02"].items():
    assert rows[0][key]*1000000==rows[0][key+"_ytd"]*1000000==value,key
    assert v1["reviewed_h1_minus_first_issued_q2_arithmetic"][key]-value==v1["derived_minus_original_vnd"][key]
assert v1["derived_minus_original_vnd"]["net_profit"]==v1["derived_minus_original_vnd"]["pretax_profit"]==-224873694
assert rows[0]["net_profit"]*1000000==z1["q1_2025_comparative"]["net_profit"]
assert rows[0]["roa"]==v1["ratios"]["roa"]==Decimal("1.93")
assert rows[0]["roe"]==v1["ratios"]["roe"]==Decimal("2.87")
print("PASS BSR direct Q1 2025 original income repeated in 2026 Q1; mixed-vintage estimate retained separately")

# Q2 original signed B01/B02. Same-quarter denominator, independent attribution columns.
from source_evidence_policy import quarter_average_return
q2d=load("reports/source-audits/BSR-2026Q2-original-B01-B02-visual.json")
r2=rows[5]; b2=q2d["exact_b01"]; i2=q2d["exact_b02"]; y2=q2d["exact_h1_b02"]
assert len(q2d["checks"])==35 and all(v==0 for v in q2d["checks"].values())
assert q2d["pdf_sha256"]==r2["source_archive_sha256"]
for key,val in {**b2,**i2}.items(): assert r2[key]*1000000==val,key
for key,val in y2.items(): assert r2[key+"_ytd"]*1000000==val,key
assert b2["total_assets"]==b2["total_liabilities"]+b2["equity"]==b2["current_assets"]+b2["non_current_assets"]
assert b2["equity"]==sum(b2[x] for x in ("share_capital","development_fund","other_equity_funds","retained_earnings","noncontrolling_equity"))
for t2 in (i2,y2):
    assert t2["revenue"]-t2["cost_of_goods_sold"]==t2["gross_profit"]
    assert t2["gross_profit"]+t2["financial_income"]-t2["financial_expense"]-t2["selling_expense"]-t2["admin_expense"]==t2["operating_profit"]
    assert t2["other_income"]-t2["other_expense"]==t2["other_profit"]
    assert t2["operating_profit"]+t2["other_profit"]==t2["pretax_profit"]
    assert t2["pretax_profit"]-t2["income_tax"]==t2["net_profit"]==t2["net_profit_attributable"]+t2["net_profit_noncontrolling"]
assert {key:y2[key]-i2[key]-i1[key] for key in y2 if y2[key]-i2[key]-i1[key]}==q2d["attribution_vintage_exception"]["residuals_vnd"]=={"net_profit_attributable":-79674907,"net_profit_noncontrolling":79674907}
assert r2["roa"]==quarter_average_return(i2["net_profit"],b1["total_assets"],b2["total_assets"])==Decimal("28.13")
assert r2["roe"]==quarter_average_return(i2["net_profit"],b1["equity"],b2["equity"])==Decimal("41.70")
from source_evidence_policy import check_ownership
assert q2d["ownership"]["visual_verified"] and q2d["ownership"]["source_page_1_based"]==31
assert q2d["ownership"]["source_sha256"]==q2d["pdf_sha256"]==r2["source_archive_sha256"]
assert r2["shares_outstanding"]==q2d["ownership"]["shares_outstanding"]==5007299686
assert r2["parent_equity"]*1000000==b2["equity"]-b2["noncontrolling_equity"]
assert r2["price"]==a["price_evidence"]["rows"][5]["price_vnd"]==24150
assert r2["pb"]==check_ownership(b2["equity"],b2["noncontrolling_equity"],r2["shares_outstanding"],r2["price"])==Decimal("1.63")
assert all(row.get("pb") is not None for row in rows)
print("PASS BSR Q2 2026 original B01/B02, adjacent-quarter ROA/ROE, attribution offset and directly verified ownership; seven P/B")

# Narrow printed CFI quarantine by independent audited comparator, without mixing totals.
cfi_check=u["cfi_exception"]["audited_component_crosscheck"]
assert cfi_check["ledger"]=="reports/source-audits/BSR-2026Q1-B01-B02-and-FY2025-audited-comparator.json"
assert cfi_check["source_text_verified"] and not cfi_check["source_visual_verified"]
assert set(cfi_check["matched_vnd"])=={"asset_disposal_proceeds","investment_disbursements","investment_recoveries"}
assert set(cfi_check["changed_vnd"])=={"capital_expenditure","dividends_received"}
assert withheld=={"capital_expenditure","capital_expenditure_ytd","dividends_received","dividends_received_ytd"}
for key,value in cfi_check["matched_vnd"].items():
    assert y4[key]==cf[key]==value
    assert rows[3][key+"_ytd"]*1000000==value
    assert rows[3][key]*1000000==c4[key]
for key,value in cfi_check["changed_vnd"].items():
    assert y4[key]==value["original"] and cf[key]==value["audited"]
    assert value["audited"]-value["original"]==value["delta"]!=0
    assert rows[3][key] is None and rows[3][key+"_ytd"] is None
print("PASS BSR narrow CFI quarantine: 3 corroborated fields restored; two disputed groups withheld, printed total unchanged")
