import copy
import json
from pathlib import Path

rows = {r["period"]: r for r in json.loads(Path("data/financials-ACB.json").read_text())["items"]}
expected = {"operating_cash_flow_ytd": -42374834, "investing_cash_flow_ytd": -587848, "financing_cash_flow_ytd": -3595660, "net_cash_change_ytd": -46558342, "foreign_exchange_effect_ytd": -122407, "cash_beginning_reported_ytd": 163213792, "cash_ending_ytd": 116533043, "cash_ending": 116533043, "capital_expenditure_ytd": -446854, "dividends_paid_ytd": -3595660, "bank_other_assets": 16631937}

def check(q):
    assert q["unit"] == "triệu VND"
    assert "hợp nhất" in q["report_type"].lower()
    for k, v in expected.items():
        assert q[k] == v, k
    assert q["operating_cash_flow_ytd"] + q["investing_cash_flow_ytd"] + q["financing_cash_flow_ytd"] == q["net_cash_change_ytd"]
    assert q["cash_beginning_reported_ytd"] + q["net_cash_change_ytd"] + q["foreign_exchange_effect_ytd"] == q["cash_ending_ytd"]
    assert q["source_validation"]["quarter_cashflow_status"] == "pending_comparable_basis_and_reviewed_h1"
    for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning","foreign_exchange_effect","capital_expenditure","dividends_paid"):
        assert q[k] is None, k

q = rows["2026-Q2"]
check(q)
for key, val in [("operating_cash_flow_ytd",9043117),("foreign_exchange_effect_ytd",0),("operating_cash_flow",8547707),("bank_other_assets",46631937),("unit","VND")]:
    bad = copy.deepcopy(q)
    bad[key] = val
    try:
        check(bad)
    except AssertionError:
        continue
    raise AssertionError("Undetected mutation: "+key)
q3 = rows["2026-Q3"]
assert q3["operating_cash_flow_ytd"] - q["operating_cash_flow_ytd"] == q3["operating_cash_flow"]
assert q3["investing_cash_flow_ytd"] - q["investing_cash_flow_ytd"] == q3["investing_cash_flow"]
assert q3["financing_cash_flow_ytd"] - q["financing_cash_flow_ytd"] == q3["financing_cash_flow"]
assert q3["cash_beginning"] == q["cash_ending"]
print("PASS ACB reviewed H1 totals, Q2 quarantine, Q3 bridge, five negative controls")
