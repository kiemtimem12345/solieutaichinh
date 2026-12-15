import copy,json
from pathlib import Path
rows={r["period"]:r for r in json.loads(Path("data/financials-ACB.json").read_text())["items"]}
a=json.loads(Path("reports/source-audits/ACB-2026Q1-Q2-HSX-signed-cash-income.json").read_text())
def check(q,entry,ytd):
    assert q["unit"]=="triệu VND" and "hợp nhất" in q["report_type"].lower()
    for k,v in {**entry["income"],**entry["cash"]}.items(): assert q[k]==v,k
    for k,v in ytd.items(): assert q[k+"_ytd"]==v,k
    assert q["cash_beginning"]==entry["opening"] and q["cash_ending"]==entry["closing"]
    assert q["cash_beginning_reported_ytd"]==163213792
    assert q["operating_cash_flow"]+q["investing_cash_flow"]+q["financing_cash_flow"]==q["net_cash_change"]
    assert q["cash_beginning"]+q["net_cash_change"]+q["foreign_exchange_effect"]==q["cash_ending"]
    assert q["source_validation"]["quarter_cashflow_status"]=="signed_same_basis_verified"
    assert q["revenue"]==sum(q[k] for k in ("bank_net_interest_income","bank_net_service_income","bank_fx_net_income","bank_trading_securities_net","bank_investment_securities_net","bank_other_operating_net","bank_dividend_and_capital_income"))
    assert q["revenue"]-q["bank_operating_expenses"]==q["operating_profit"]
    assert q["operating_profit"]-q["bank_provision_expense"]==q["pretax_profit"]
    assert q["pretax_profit"]-q["income_tax"]==q["net_profit"]
    assert not any(k in q.get("financial_line_items_rejected_fields",[]) for k in entry["cash"])
q1,q2,q3=(rows[p] for p in ("2026-Q1","2026-Q2","2026-Q3"))
check(q1,a["q1"],a["q1"]["cash"])
check(q2,a["q2"],a["h1"]["cash"])
for e in (a["q1"],a["h1"]):
    assert sum(e["cfo_components_01_22"])==e["cash"]["operating_cash_flow"]
    assert sum(e["cfi_components"])==e["cash"]["investing_cash_flow"]
    assert sum(e["closing_components"])==e["closing"]
for k,v in a["q2"]["cash"].items(): assert v==a["h1"]["cash"][k]-a["q1"]["cash"][k]
assert q1["cash_ending"]==q2["cash_beginning"]
assert q2["bank_other_assets"]==16631937
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"):
    assert q3[k+"_ytd"]-q2[k+"_ytd"]==q3[k]
assert q3["cash_beginning"]==q2["cash_ending"]
for key,val in [("operating_cash_flow_ytd",9043117),("foreign_exchange_effect_ytd",0),("operating_cash_flow",8547707),("revenue",0),("unit","VND"),("cash_beginning",0)]:
    bad=copy.deepcopy(q2);bad[key]=val
    try: check(bad,a["q2"],a["h1"]["cash"])
    except AssertionError: continue
    raise AssertionError("Undetected mutation: "+key)
print("PASS ACB signed Q1 and H1, Q2 income and exact FX cash bridges, six negative controls")
