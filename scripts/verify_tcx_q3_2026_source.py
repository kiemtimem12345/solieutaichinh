import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
root=Path(__file__).resolve().parents[1]
l=json.loads((root/"reports/source-audits/TCX-2026Q3-original-reviewed-H1-exact-vnd.json").read_text())
rows=json.loads((root/"data/financials-TCX.json").read_text(),parse_float=D)["items"]
assert len(rows)==7
q=next(x for x in rows if x["period"]=="2026-Q3")
assert q["source_validation"]["source_scope"]=="issuer_standalone"
assert q["source_validation"]["manually_visual_reviewed"] is True
assert q["source_validation"]["client_cash_off_balance_sheet"] is True
assert q["cashflow_period_basis"]=="quarter" and q["unit"]=="triệu VND"
B,P,Y,H,C,J,Q=(l[k] for k in ("q3_b01","q3_b02","nine_month_b02","reviewed_h1_b02","nine_month_b03","reviewed_h1_b03","derived_q3_cash"))
def v(k): return D(q[k])*1000000
quarantine={"asset_disposal_proceeds","share_issue_proceeds"}
assert set(l["quarter_component_exceptions"])==quarantine
assert set(q["financial_line_items_rejected_fields"])==quarantine
for k,n in {**B,**P,**Q}.items():
    if k in quarantine:
        assert q.get(k) is None
        assert k not in q["financial_line_items_manually_verified_fields"]
        z=l["quarter_component_exceptions"][k]
        assert z["production_eligible"] is False
        assert z["arithmetic_delta_vnd"]==n<0
        assert z["h1_original_and_reviewed_vnd"]==J[k]==l["original_q2_b03_crosscheck"][k]
        assert z["q3_ytd_vnd"]==C[k]
    else:
        assert v(k)==n,k
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning","cash_ending"):
    assert l["original_q2_b03_crosscheck"][k]==J[k]
assert q["source_url"]==l["source_q3"]["url"]
for k,n in Y.items(): assert v(k+"_ytd")==n,k
for k,n in C.items(): assert v("cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd")==n,k
assert B["total_assets"]==B["total_liabilities"]+B["equity"]
assert B["total_assets"]==B["current_assets"]+B["non_current_assets"]
assert B["current_assets"]==B["current_financial_assets"]+B["current_other_assets"]
assert B["non_current_assets"]==sum(B[k] for k in ("long_term_financial_assets","fixed_assets","long_term_construction_in_progress","other_non_current_assets"))
assert B["total_liabilities"]==B["current_liabilities"]+B["long_term_liabilities"]
assert B["equity"]==sum(B[k] for k in ("share_capital","share_premium","fair_value_reserve","retained_earnings"))
assert P["revenue"]==sum(P[k] for k in ("broker_fvtpl_gain","broker_held_to_maturity_income","broker_lending_income","broker_afs_income","broker_brokerage_revenue","broker_underwriting_revenue","broker_custody_revenue","broker_financial_advisory_revenue","broker_other_operating_revenue"))
assert P["broker_total_operating_expenses"]==sum(P[k] for k in ("broker_fvtpl_loss","broker_brokerage_expense","broker_custody_expense","broker_other_operating_expense","broker_provision_expense"))
for o in (P,Y,H):
    assert o["revenue"]+o["financial_income"]-o["broker_total_operating_expenses"]-o["financial_expense"]-o["admin_expense"]==o["operating_profit"]
    assert o["other_income"]-o["other_expense"]==o["other_profit"]
    assert o["operating_profit"]+o["other_profit"]==o["pretax_profit"]
    assert o["income_tax_current"]+o["income_tax_deferred"]==o["income_tax"]
    assert o["pretax_profit"]-o["income_tax"]==o["net_profit"]
for k in Y: assert Y[k]-H[k]==P[k],k
for o in (C,J,Q):
    assert sum(o[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==o["net_cash_change"]
    assert o["cash_beginning"]+o["net_cash_change"]==o["cash_ending"]
    assert sum(o[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries"))==o["investing_cash_flow"]
    assert sum(o[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==o["financing_cash_flow"]
assert C["cash_beginning"]==J["cash_beginning"]
assert Q["cash_beginning"]==J["cash_ending"]
assert Q["cash_ending"]==C["cash_ending"]==B["cash_and_equivalents"]
for k in Q:
    if k not in ("cash_beginning","cash_ending"): assert Q[k]==C[k]-J[k],k
assert l["source_h1"]["total_assets"]==l["source_h1"]["total_liabilities"]+l["source_h1"]["equity"]
for k,field,expected in (("roa","total_assets","7.08"),("roe","equity","15.01")):
    avg=(D(l["source_h1"][field])+D(B[field]))/2
    assert q[k]==(D(P["net_profit"])*400/avg).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(expected)
assert q["eps"]==525 and q["eps_ytd"]==1378 and q["shares_outstanding"]==3329339823
assert len(l["exact_identity_residuals_vnd"])==51 and set(l["exact_identity_residuals_vnd"].values())=={"0"}
assert q.get("foreign_exchange_effect") is None
assert l["prior_unverified_snapshot"]["verification_status"]=="manual_review_required_pending_extraction"
print("PASS TCX Q3 company-only signed B01/B02/B03; 51 zero VND checks and reviewed H1 cash bridge")

# Source-backed valuation, without altering previously verified financial statements.
a=json.loads((root/"reports/source-audits/TCX-2025Q1-2026Q3-recovery-checkpoint.json").read_text(),parse_float=D)
assert a["listing"]["first_trading_date"]=="2025-10-21"
for row in rows[:3]:
    assert row["pb"] is None
    assert row["source_validation"]["pb_applicability"]["status"]=="not_applicable_prelisting"
assert len(a["price_evidence"]["rows"])==4
for p in a["price_evidence"]["rows"]:
    s,t=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert p["price_match"] and p["volume_match"] and p["date"]>a["listing"]["first_trading_date"]
    assert s["row"]["code"]==t["row"]["Symbol"]=="TCX"
    assert s["raw_thousand_vnd"]==t["raw_thousand_vnd"]
    assert p["price_vnd"]==s["raw_thousand_vnd"]*1000
p=a["price_evidence"]["rows"][-1]; z=a["periods"][-1]
assert p["date"]=="2026-09-30" and p["period"]==q["period"]==z["period"]
assert q["price"]==p["price_vnd"]==29150
assert B["share_capital"]==q["shares_outstanding"]*10000
assert q["parent_equity"]*1000000==B["equity"]==z["equity_exact_vnd"]
cap=q["price"]*q["shares_outstanding"]
assert q["market_cap"]*1000000==cap==z["market_cap_vnd"]
assert q["pb"]==z["pb"]==(D(cap)/B["equity"]).quantize(D(".01"),rounding=ROUND_HALF_UP)==D("2.05")
assert abs(q["bvps"]-D(B["equity"])/q["shares_outstanding"])<D(".000001")
assert q["source_validation"]["pb_basis"]["scope"]=="issuer_standalone"
print("PASS TCX Q3 2026 P/B 2.05, four raw closes, three prelisting exclusions")

# Historical H1 bridge and actual shares after listing.
hist=json.loads((root/"reports/source-audits/TCX-2026H1-quarter-bridge-and-historical-pb.json").read_text(),parse_float=D)
assert hist["scope"]=="issuer_standalone" and hist["unit"]=="VND"
assert len(hist["checks"])==2 and all(len(o)==17 and all(v==0 for v in o.values()) for o in hist["checks"])
u,w=hist["q1_cash"],hist["q2_cash_arithmetic"]
assert u["cash_beginning"]==J["cash_beginning"] and w["cash_beginning"]==u["cash_ending"]
assert w["cash_ending"]==J["cash_ending"]
for k in u:
    if k not in ("cash_beginning","cash_ending"): assert u[k]+w[k]==J[k],k
for n,cf in ((4,u),(5,w)):
    r=rows[n]
    b=hist["q"+str(n-3)+"_b01"]; p=hist["q"+str(n-3)+"_b02"]
    assert r["cashflow_period_basis"]=="quarter" and r["source_validation"]["source_scope"]=="issuer_standalone"
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]
    assert b["equity"]==sum(b[k] for k in ("share_capital","share_premium","convertible_equity_component","fair_value_reserve","retained_earnings"))
    assert p["revenue"]+p["financial_income"]-p["broker_total_operating_expenses"]-p["financial_expense"]-p["admin_expense"]==p["operating_profit"]
    assert p["pretax_profit"]-p["income_tax"]==p["net_profit"]
    assert cf["operating_cash_flow"]+cf["investing_cash_flow"]+cf["financing_cash_flow"]==cf["net_cash_change"]
    assert cf["cash_beginning"]+cf["net_cash_change"]==cf["cash_ending"]
    assert r["broker_customer_deposits"] is None
    for k,v in {**b,**p,**cf}.items():
        if n==5 and k=="share_issue_proceeds":
            assert r[k] is None and k in r["financial_line_items_rejected_fields"]
            assert v==-218596904893
        else: assert r[k]*1000000==v,k
    for k,v in (u if n==4 else J).items():
        assert r["cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd"]*1000000==v,k
for n,expected in ((3,"2.46"),(4,"2.60"),(5,"2.69"),(6,"2.05")):
    r=rows[n]; p=a["price_evidence"]["rows"][n-3]; z=a["periods"][n]
    assert r["period"]==p["period"]==z["period"]
    eq=z["equity_exact_vnd"]; sh=z["shares_outstanding"]; cap=p["price_vnd"]*sh
    assert r["shares_outstanding"]==sh and r["parent_equity"]*1000000==eq
    assert r["market_cap"]*1000000==cap and r["price"]==p["price_vnd"]
    assert r["pb"]==(D(cap)/eq).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(expected)
    if n<6: assert hist["ownership"][n-3]["shares"]==sh
print("PASS TCX 2026 H1 34 exact checks and four postlisting valuations; Q2 negative gross issuance quarantined")

# Historical 2025 issuer originals, reviewed half-year and audited full-year bridges.
past=json.loads((root/"reports/source-audits/TCX-2025-original-B02-B03-visual-bridge.json").read_text(),parse_float=D)
assert past["scope"]=="issuer_standalone" and len(past["periods"])==4
prior=None
for n,s in enumerate(past["periods"]):
    r=rows[n]; y,c,p=s["cash_ytd"],s["cash_quarter"],s["exact_income"]
    assert r["period"]==s["period"] and r["cashflow_period_basis"]=="quarter"
    assert r["source_validation"]["cashflow_visual_verified"] and r["source_validation"]["b02_totals_visual_verified"]
    assert y["cash_beginning"]==2864601041636
    assert c["cash_beginning"]==(prior["cash_ending"] if prior else y["cash_beginning"])
    assert c["cash_ending"]==y["cash_ending"]
    for o in (y,c):
        assert sum(o[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==o["net_cash_change"]
        assert o["cash_beginning"]+o["net_cash_change"]==o["cash_ending"]
        assert sum(o[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries"))==o["investing_cash_flow"]
        assert sum(o[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==o["financing_cash_flow"]
    for k,x in c.items():
        assert r[k]*1000000==x,k
        if k not in ("cash_beginning","cash_ending"): assert x==y[k]-(prior[k] if prior else 0),k
        assert r["cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd"]*1000000==y[k],k
    assert r["cash_and_equivalents"]*1000000==y["cash_ending"]
    assert p["revenue"]+p["financial_income"]-p["broker_total_operating_expenses"]-p["financial_expense"]-p["admin_expense"]==p["operating_profit"]
    assert p["other_income"]-p["other_expense"]==p["other_profit"]
    assert p["operating_profit"]+p["other_profit"]==p["pretax_profit"]
    assert p["income_tax_current"]+p["income_tax_deferred"]==p["income_tax"]
    assert p["pretax_profit"]-p["income_tax"]==p["net_profit"]
    for k,v in p.items(): assert r[k]*1000000==v,k
    assert sum(len(v) for v in s["checks"].values())==13
    assert all(x==0 for v in s["checks"].values() for x in v.values())
    prior=y
for name,index in (("reviewed_H1",1),("audited_FY",3)):
    z=past[name]
    assert z["exact_cash"]==past["periods"][index]["cash_ytd"]
    assert len(z["comparison_residuals"])==14 and all(v==0 for v in z["comparison_residuals"].values())
assert prior["cash_ending"]==hist["q1_cash"]["cash_beginning"]
assert sum(s["exact_income"]["pretax_profit"] for s in past["periods"])==7108703741609
assert sum(s["exact_income"]["net_profit"] for s in past["periods"])==5683331855108
print("PASS TCX four 2025 original B02 totals and B03 quarterly bridges, 52 exact checks, 28 reviewed/audited cash comparisons")

# Original Vietnamese 2025 H1 detailed B01/B02; source subtotal exceptions explicitly reconciled.
detail=json.loads((root/"reports/source-audits/TCX-2025H1-B01-B02-detail-visual.json").read_text(),parse_float=D)
assert detail["artifact_id"]==16185558649 and detail["scope"]=="issuer_standalone"
detail_h2=json.loads((root/"reports/source-audits/TCX-2025H2-B01-B02-detail-visual.json").read_text(),parse_float=D)
assert detail_h2["artifact_id"]==16185558649 and detail_h2["scope"]=="issuer_standalone"
for n,s in enumerate(detail["periods"]+detail_h2["periods"]):
    r=rows[n]; v=s["exact_normalized_vnd"]
    assert r["period"]==s["period"] and r["source_validation"]["b01_b02_visual_verified"]
    assert r["broker_customer_deposits"] is None and r["source_validation"]["client_cash_off_balance_sheet"]
    assert len(s["pdf_sha256"])==64 and len(s["checks"])==10 and all(x==0 for x in s["checks"].values())
    for k,x in v.items(): assert r[k]*1000000==x,k
    assert v["total_assets"]==v["total_liabilities"]+v["equity"]==v["current_assets"]+v["non_current_assets"]
    assert v["current_assets"]==v["current_financial_assets"]+v["current_other_assets"]
    assert v["non_current_assets"]==sum(v[k] for k in ("long_term_financial_assets","fixed_assets","long_term_construction_in_progress","other_non_current_assets"))
    assert v["total_liabilities"]==v["current_liabilities"]+v["long_term_liabilities"]
    assert v["equity"]==sum(v[k] for k in ("share_capital","share_premium","fair_value_reserve","retained_earnings"))
    assert v["share_capital"]==r["shares_outstanding"]*10000==s["shares_outstanding"]*10000
    assert r["revenue"]*1000000==sum(v[k] for k in ("broker_fvtpl_gain","broker_held_to_maturity_income","broker_lending_income","broker_afs_income","broker_brokerage_revenue","broker_underwriting_revenue","broker_custody_revenue","broker_financial_advisory_revenue","broker_other_operating_revenue"))
    assert r["broker_total_operating_expenses"]*1000000==sum(v[k] for k in ("broker_fvtpl_loss","broker_provision_expense","broker_trading_expense","broker_brokerage_expense","broker_custody_expense","broker_other_operating_expense"))
    assert r["cash_ending"]*1000000==v["cash_and_equivalents"]
e=detail["exceptions"]
x=e["non_current_assets"]
assert x["printed_vnd"]-x["derived_vnd"]==x["delta_vnd"]==14000000000
assert rows[0]["non_current_assets"]*1000000==x["derived_vnd"]
z=e["broker_fvtpl_loss"]
assert z["printed_vnd"]+z["warrant_loss_vnd"]==z["derived_vnd"]==z["q2_ytd_vnd"]-z["q2_quarter_vnd"]
assert rows[0]["broker_fvtpl_loss"]*1000000==z["derived_vnd"]
print("PASS TCX all four 2025 detailed visual statements, 40 identities and explicit source subtotal exceptions")

# Convertible-loan equity note reconciliation. Do not publish negative gross receipts.
e=json.loads((root/"reports/source-audits/TCX-2026-convertible-option-code71-reconciliation.json").read_text(),parse_float=D)
assert e["all_listed_pages_visual_reviewed"] and len(e["checks"])==5
assert all(v==0 for v in e["checks"].values())
v1,v2,v3=e["cumulative"]
for v in (v1,v2,v3): assert v["code71"]==v["esop"]+v["option"]
assert v1["code71"]==hist["q1_cash"]["share_issue_proceeds"]
assert v2["code71"]==J["share_issue_proceeds"]
assert v3["code71"]==C["share_issue_proceeds"]
assert v2["code71"]-v1["code71"]==v2["option"]-v1["option"]==-218596904893
assert v3["code71"]-v2["code71"]==v3["esop"]-v2["esop"]-v2["option"]==-4397443607
for n,s in zip((4,5),e["pb_basis"]["sensitivity"]):
    r=rows[n]
    assert s["total_reported_equity_vnd"]==r["parent_equity"]*1000000
    assert s["convertible_option_vnd"]==r["convertible_equity_component"]*1000000
    assert s["book_equity_excluding_option_vnd"]==s["total_reported_equity_vnd"]-s["convertible_option_vnd"]
    assert r["pb"]==s["reported_rounded"]==(D(s["market_cap_vnd"])/s["total_reported_equity_vnd"]).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert s["excluding_rounded"]==(D(s["market_cap_vnd"])/s["book_equity_excluding_option_vnd"]).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert rows[5]["share_issue_proceeds"] is None and rows[6]["share_issue_proceeds"] is None
assert rows[6]["asset_disposal_proceeds"] is None
assert len(e["queue"])==3 and all(x["release_value"] is None for x in e["queue"])
print("PASS TCX note25 code71 numeric explanation, P/B reported-equity basis and 3 quarantined gross components")
