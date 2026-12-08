from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/SSI-2025Q3-original-reviewed-H1-exact-vnd.json").read_text(),parse_float=D)
q=a["exact_vnd"]; y=a["nine_months_exact_vnd"]
p=json.loads(Path(a["prior_source"]).read_text()); h=p["reviewed_h1_exact_vnd"]
r=json.loads(Path("data/financials-SSI.json").read_text(),parse_float=D)["items"][2]
assert r["period"]=="2025-Q3" and r["unit"]=="triệu VND"
assert len(a["checks"])==39 and all(v==0 for v in a["checks"].values())
for k,z in q.items():
    assert r[k]*1000000==z,k
    assert k in r["financial_line_items_manually_verified_fields"],k
for k,z in y.items():
    assert r[k if k=="cash_beginning_reported_ytd" else k+"_ytd"]*1000000==z,k
assert q["total_assets"]==q["total_liabilities"]+q["equity"]
assert q["net_profit"]==q["pretax_profit"]-q["income_tax"]==q["net_profit_attributable"]+q["net_profit_noncontrolling"]
for k in ["operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid","revenue","broker_total_operating_expenses","financial_income","financial_expense","admin_expense","operating_profit","other_profit","pretax_profit","income_tax","net_profit","net_profit_attributable"]:
    assert q[k]==y[k]-h[k],k
for z in (q,y):
    assert sum(z[k] for k in ["operating_cash_flow","investing_cash_flow","financing_cash_flow"])==z["net_cash_change"]
    assert sum(z[k] for k in ["share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"])==z["financing_cash_flow"]
    assert sum(z[k] for k in ["capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"])==z["investing_cash_flow"]
assert q["cash_beginning"]+q["net_cash_change"]==q["cash_ending"]==q["cash_and_equivalents"]
assert y["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
assert r["shares_outstanding"]==a["shares"]["issued"]-a["shares"]["treasury"]
assert r["roa"]==(D(q["net_profit"])*800/(p["exact_vnd"]["total_assets"]+q["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r["roe"]==(D(q["net_profit"])*800/(p["exact_vnd"]["equity"]+q["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert q["net_profit"]==a["sources"]["correction_note_43"]["corrected_pat"]
assert q["revenue"]==4176668051899 and q["operating_cash_flow"]<0 and r["pb"] is not None
assert a["gross_debt_vintage"]["first_issued_H1_alternative"]["new_borrowings"]-q["new_borrowings"]==382950000000
assert a["gross_debt_vintage"]["first_issued_H1_alternative"]["borrowing_repayments"]-q["borrowing_repayments"]==-382950000000
print("PASS SSI Q3 2025 original, reviewed H1 bridge, correction 43 and cash FX")
