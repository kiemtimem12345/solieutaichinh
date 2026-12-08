"""VND Q1-Q2 2025 signed B01/B02 exact data; no OCR aliases."""
from pathlib import Path
from decimal import Decimal as D
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_text(),parse_float=D)
rows=load("data/financials-VND.json")["items"]
for n,row in enumerate(rows[:2],1):
    a=load(f"reports/source-audits/VND-2025Q{n}-B01-B02-visual.json");v=a["exact_vnd"]
    assert row["period"]==a["period"] and a["scope"]=="issuer_standalone" and a["unit"]=="VND"
    assert a["artifact_id"]==16175704890 and len(a["pdf_sha256"])==64
    for k,x in v.items(): assert row[k]*1000000==x,k
    assert v["total_assets"]==v["total_liabilities"]+v["equity"]
    assert v["total_assets"]==v["current_assets"]+v["non_current_assets"]
    assert v["total_liabilities"]==v["current_liabilities"]+v["long_term_liabilities"]
    assert v["current_assets"]==v["current_financial_assets"]+v["current_other_assets"]
    assert v["non_current_assets"]==sum(v[k] for k in ("long_term_financial_assets","fixed_assets","long_term_construction_in_progress","other_non_current_assets"))
    assert v["equity"]==v["share_capital"]+v["share_premium"]+v["retained_earnings"]
    assert v["revenue"]==sum(v[k] for k in ("broker_fvtpl_gain","broker_held_to_maturity_income","broker_lending_income","broker_brokerage_revenue","broker_underwriting_revenue","broker_custody_revenue","broker_financial_advisory_revenue","broker_other_operating_revenue"))
    assert v["broker_total_operating_expenses"]==sum(v[k] for k in ("broker_fvtpl_loss","broker_lending_cost","broker_trading_expense","broker_brokerage_expense","broker_underwriting_expense","broker_advisory_expense","broker_custody_expense","broker_financial_advisory_expense","broker_other_operating_expense"))
    assert v["revenue"]-v["broker_total_operating_expenses"]+v["financial_income"]-v["financial_expense"]-v["admin_expense"]==v["operating_profit"]
    assert v["other_income"]-v["other_expense"]==v["other_profit"]
    assert v["operating_profit"]+v["other_profit"]==v["pretax_profit"]
    assert v["income_tax_current"]+v["income_tax_deferred"]==v["income_tax"]
    assert v["pretax_profit"]-v["income_tax"]==v["net_profit"]
    assert len(a["checks"])==13 and all(x==0 for x in a["checks"].values())
    assert row["broker_customer_deposits"] is None and row["client_brokerage_cash_off_balance"]>0
    assert row["source_validation"]["client_cash_off_balance_sheet"] is True
    assert row["broker_short_term_bonds"]==0 and row["broker_long_term_bonds"]==0
    assert row["eps"]==a["eps_vnd"]
    assert row["parent_equity"]==row["equity"] and row["cash_and_equivalents"]==row["cash_ending"]
print("PASS VND Q1/Q2 2025 B01/B02 signed source, 26 exact identities; client cash separated")
