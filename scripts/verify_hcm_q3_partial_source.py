import json, pathlib
from decimal import Decimal
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding='utf-8'),parse_float=Decimal)
ledger=load("reports/source-audits/HCM-2026Q3-visual-exact-vnd-cash-vintage.json")
rows=load("data/financials-HCM.json")["items"]
assert len(rows)==7 and len({r["period"] for r in rows})==7
row=next(r for r in rows if r["period"]=="2026-Q3")
q=ledger["q3_exact_vnd"]
h=ledger["h1_reviewed_exact_vnd"]
assert q["assets"]==q["liabilities"]+q["equity"]
assert q["assets"]==q["current_assets"]+q["noncurrent_assets"]
assert q["revenue"]==sum(q["revenue_parts"])
assert q["operating_expenses"]==sum(q["expense_parts"])
assert q["pbt"]==q["revenue"]-q["operating_expenses"]+q["financial_income"]-q["admin_expense"]+q["other_income"]
assert q["pbt"]-q["tax"]==q["pat"]
assert q["cfo_ytd"]+q["cfi_ytd"]+q["cff_ytd"]==q["net_ytd"]
assert q["opening_ytd"]+q["net_ytd"]==q["closing_ytd"]==q["cash"]
assert h["opening"]+h["net"]==h["closing"]
a=ledger["additional_visual_review"]
assert 3701562619328-320500000000==h["opening"]
assert h["opening"]-q["opening_ytd"]==a["q3_note3_2b"]["opening_term_deposits"]==2051828797630
assert a["q3_note3_2b"]["closing_term_deposits"]+a["q3_note3_2b"]["closing_warrant_collateral"]==q["htm"]
assert all(v==0 for v in ledger["checks"].values()) and all(v==0 for v in a["checks"].values())
assert q["net_ytd"]-h["net"] != q["closing_ytd"]-h["closing"]
pairs={"total_assets":"assets","total_liabilities":"liabilities","equity":"equity","cash_and_equivalents":"cash","broker_held_to_maturity_assets":"htm","revenue":"revenue","pretax_profit":"pbt","net_profit":"pat","income_tax":"tax","operating_cash_flow_ytd":"cfo_ytd","investing_cash_flow_ytd":"cfi_ytd","financing_cash_flow_ytd":"cff_ytd","net_cash_change_ytd":"net_ytd","cash_beginning_reported_ytd":"opening_ytd","cash_ending_ytd":"closing_ytd"}
for k,v in pairs.items():
    assert Decimal(row[k])*1000000==q[v], k
assert row["cashflow_period_basis"]=="nine_months_only"
assert row["source_validation"]["quarter_cashflow_status"]=="pending_comparable_basis_and_reviewed_h1"
for k in row["financial_line_items_rejected_fields"]:
    assert row[k] is None and k not in row["financial_line_items_manually_verified_fields"],k
assert all(row[k] is None for k in ["operating_cash_flow","net_cash_change","cash_beginning"])
partial=row["source_validation"]["quarter_cashflow_verified_partial_vnd"]
assert set(partial)=={"investing_cash_flow","financing_cash_flow"}
assert all(row[k]*1000000==v for k,v in partial.items())
assert partial["investing_cash_flow"]==q["cfi_ytd"]-h["cfi"]==-11488661688
assert partial["financing_cash_flow"]==q["cff_ytd"]-h["cff"]==-4069644995473
assert row["source_validation"]["source_scope"]=="issuer_standalone"
b=ledger["reviewed_h1_b01_ratio_basis"]
assert b["assets"]==b["liabilities"]+b["equity"]
assert row["average_total_assets"]*2000000==b["assets"]+q["assets"]
assert row["average_equity"]*2000000==b["equity"]+q["equity"]
assert row["roa"]==round(Decimal(q["pat"])*800/(b["assets"]+q["assets"]),2)==Decimal("2.82")
assert row["roe"]==round(Decimal(q["pat"])*800/(b["equity"]+q["equity"]),2)==Decimal("8.16")
print("PASS HCM PwC reviewed opening B01 and annualized ROA 2.82 ROE 8.16")
print("PASS HCM signed B01 B02 B03 YTD, 19 stored exact VND identities, term-deposit opening reconciliation; CFI/CFF exact; CFO and opening cash quarantined")
