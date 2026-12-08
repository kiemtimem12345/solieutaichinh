from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/SSI-2025Q4-original-EY-FY-exact-vnd.json").read_text(),parse_float=D)
q=a["exact_vnd"]; y=a["original_fy_exact_vnd"]; v=a["audited_confirmed_fields"]
p=json.loads(Path(a["prior_source"]).read_text()); h=p["nine_months_exact_vnd"]
r=json.loads(Path("data/financials-SSI.json").read_text(),parse_float=D)["items"][3]
assert r["period"]=="2025-Q4" and r["unit"]=="triệu VND"
assert len(a["checks"])==38 and all(x==0 for x in a["checks"].values())
for k,z in q.items():
    assert r[k]*1000000==z,k
    assert k in r["financial_line_items_manually_verified_fields"],k
for k,z in y.items():
    assert r[k if k=="cash_beginning_reported_ytd" else k+"_ytd"]*1000000==z,k
assert q["total_assets"]==q["total_liabilities"]+q["equity"]
assert q["net_profit"]==q["pretax_profit"]-q["income_tax"]==q["net_profit_attributable"]+q["net_profit_noncontrolling"]
assert sum(q[k] for k in ["broker_fvtpl_gain","broker_held_to_maturity_income","broker_lending_income","broker_afs_income","broker_brokerage_revenue","broker_underwriting_revenue","broker_advisory_revenue","broker_custody_revenue","broker_financial_advisory_revenue","broker_other_operating_revenue"])==q["revenue"]
assert sum(q[k] for k in ["broker_fvtpl_loss","broker_afs_loss","broker_provision_expense","broker_trading_expense","broker_brokerage_expense","broker_underwriting_expense","broker_advisory_expense","broker_custody_expense","broker_financial_advisory_expense","broker_other_operating_expense"])==q["broker_total_operating_expenses"]
for k in ["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid","revenue","broker_total_operating_expenses","financial_income","financial_expense","admin_expense","operating_profit","other_profit","pretax_profit","income_tax","net_profit","net_profit_attributable"]:
    assert q[k]==y[k]-h[k],k
for k in ["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid","cash_ending","cash_beginning_reported_ytd","pretax_profit","net_profit","net_profit_attributable"]:
    assert v[k]==y[k],k
for k in ("total_assets","equity","noncontrolling_equity"):
    assert v[k]==q[k],k
for z in (q,y):
    assert sum(z[k] for k in ["operating_cash_flow","investing_cash_flow","financing_cash_flow"])==z["net_cash_change"]
    assert sum(z[k] for k in ["share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"])==z["financing_cash_flow"]
    assert sum(z[k] for k in ["capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"])==z["investing_cash_flow"]
assert q["cash_beginning"]+q["net_cash_change"]==q["cash_ending"]==q["cash_and_equivalents"]
assert y["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
assert r["shares_outstanding"]==a["shares"]["issued"]-a["shares"]["treasury"]
assert r["roa"]==(D(q["net_profit"])*800/(p["exact_vnd"]["total_assets"]+q["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r["roe"]==(D(q["net_profit"])*800/(p["exact_vnd"]["equity"]+q["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert q["noncontrolling_equity"]==130184844710 and y["dividends_received"]==71476841520
assert q["broker_afs_loss"]==0 and a["afs_loss"]["fy_code23"]==4741291390
assert r["source_validation"]["manually_visual_reviewed"] is False and r["pb"] is not None
print("PASS SSI Q4 2025 official original text, EY FY corroboration, exact cash and income bridges")
