import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/SSI-2026Q3-consolidated-visual-vnd-pending-H1.json")
q,h,c=(l[k] for k in ("q3_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-SSI.json")["items"]
assert len(rows)==7 and [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="consolidated"
assert row["cashflow_period_basis"]=="quarter"
assert q["total_assets"]==q["total_liabilities"]+q["equity"]
assert h["total_assets"]==h["total_liabilities"]+h["equity"]
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
for x in (q,h):
    s="_ytd" if x is q else ""
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    assert x["cash_beginning_reported_ytd"]+x["net_cash_change"+s]==x["cash_ending"+s]
for k in ("revenue","broker_total_operating_expenses","financial_income","financial_expense","admin_expense","operating_profit","other_profit","pretax_profit","income_tax","net_profit","net_profit_attributable"):
    assert q[k+"_ytd"]-h[k]==q[k],k
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"):
    assert c[k]==q[k+"_ytd"]-h[k],k
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
assert c["cash_beginning"]+c["net_cash_change"]==c["cash_ending"]
assert c["operating_cash_flow"]+c["investing_cash_flow"]+c["financing_cash_flow"]==c["net_cash_change"]
assert sum(c[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==c["investing_cash_flow"]
assert sum(c[k] for k in ("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid"))==c["financing_cash_flow"]
for k,v in {**q,**c}.items():
    assert Decimal(row[k])*(1 if k=="shares_outstanding" else 1000000)==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
assert row["pb"] is not None
assert len(l["checks"])+len(l["h1_checks"])==43
assert all(v==0 for v in (*l["checks"].values(),*l["h1_checks"].values()))
print("PASS SSI signed Q3 and EY H1, 43 exact VND checks, quarter and YTD B03, ROA 4.73 ROE 11.24")
