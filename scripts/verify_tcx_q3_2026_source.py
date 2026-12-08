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
