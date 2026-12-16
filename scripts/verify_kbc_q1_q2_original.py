import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
a=read("reports/source-audits/KBC-2026Q1-Q2-original-visual-vnd.json")
rows={r["period"]:r for r in read("data/financials-KBC.json")["items"]}
assert len(a["checks_vnd"])==68 and all(v==0 for v in a["checks_vnd"].values())
cf=("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","equity_investment_disbursements","equity_investment_recoveries","investment_income_received")
ff=("share_issue_proceeds","new_borrowings","borrowing_repayments","dividends_paid")
for i in (1,2):
    r=rows[f"2026-Q{i}"]
    b=a[f"q{i}_balance_vnd"]; inc=a[f"q{i}_income_vnd"]
    cash=a["q1_cash_vnd" if i==1 else "q2_cash_arithmetic_vnd"]
    annual=a["q1_cash_vnd" if i==1 else "h1_cash_vnd"]
    income_ytd=a["q1_income_vnd" if i==1 else "h1_income_vnd"]
    assert b["total_assets"]==b["total_liabilities"]+b["equity"]
    assert b["total_assets"]==b["current_assets"]+b["non_current_assets"]
    assert inc["revenue"]-inc["cost_of_goods_sold"]==inc["gross_profit"]
    assert inc["pretax_profit"]-inc["income_tax"]==inc["net_profit"]
    assert inc["net_profit_attributable"]+inc["non_controlling_interest_profit"]==inc["net_profit"]
    for v in (cash,annual):
        assert sum(v[k] for k in cf)==v["investing_cash_flow"]
        assert sum(v[k] for k in ff)==v["financing_cash_flow"]
        assert sum(v[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==v["net_cash_change"]
        assert v["cash_beginning"]+v["net_cash_change"]+v["foreign_exchange_effect"]==v["cash_ending"]
    for k,v in {**b,**inc,**cash}.items():
        if i==2 and k=="capital_expenditure":
            assert r[k] is None and k in r["financial_line_items_rejected_fields"]
            continue
        assert Decimal(r[k])*(1 if k=="eps" else 1000000)==v,(i,k)
    for k,v in {**income_ytd,**annual}.items():
        name="cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd"
        assert Decimal(r[name])*(1 if k=="eps" else 1000000)==v,(i,name)
    assert r["source_validation"]["source_scope"]=="consolidated"
    assert r["source_validation"]["source_scope_verified"] is True
    assert r["cashflow_period_basis"]=="quarter"
    assert r["cash_ending"]==r["cash_and_equivalents"]
    assert r["source_validation"]["pb_basis"]["equity_snapshot_rounding_delta_vnd"]==0
    assert r["pb"]==Decimal("1.20" if i==1 else "1.15")
    assert r["dividends_paid"]==r["foreign_exchange_effect"]==0
q1,q2=rows["2026-Q1"],rows["2026-Q2"]
assert q1["cash_ending"]==q2["cash_beginning"]
assert q2["cash_beginning_reported_ytd"]==q1["cash_beginning"]
assert a["q2_cash_arithmetic_vnd"]["capital_expenditure"]==5092150913
assert q2["capital_expenditure_ytd"]==Decimal("-162262.213291")
assert rows["2026-Q3"]["cash_beginning"]==Decimal("5522243.016736")
print("PASS KBC original Q1/Q2 68 source identities, exact normalization, capex quarantine, P/B unchanged and Q3 reviewed basis unchanged")
