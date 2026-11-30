"""Verify separately presented PLX audited FY and derived Q4 cash."""
import json
from pathlib import Path
from decimal import Decimal
rows=json.loads(Path("data/financials-PLX.json").read_text(),parse_float=Decimal)["items"]
q=next(x for x in rows if x["period"]=="2025-Q4")
s=q["source_validation"]
view=s["audited_cashflow_presentation"]
a,b=view["annual_vnd"],view["quarter_vnd"]
assert view["scope"]=="consolidated" and view["unit"]=="VND"
assert a==dict(operating_cash_flow=3990368093758,investing_cash_flow=-7318982155223,financing_cash_flow=-928898351454,net_cash_change=-4257512412919,foreign_exchange_effect=242168409,cash_beginning=14933068792315,cash_ending=10675798547805,dividends_paid=-1724767984432,capital_expenditure=-2662439492218)
assert b==dict(operating_cash_flow=5146872074269,investing_cash_flow=-362171707370,financing_cash_flow=-6696716632277,net_cash_change=-1912016265378,foreign_exchange_effect=-28743126775,cash_beginning=12616557939958,cash_ending=10675798547805,dividends_paid=-146879152932,capital_expenditure=-1743747609693)
for v in (a,b):
    assert sum(v[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==v["net_cash_change"]
    assert v["cash_beginning"]+v["net_cash_change"]+v["foreign_exchange_effect"]==v["cash_ending"]
p=next(x for x in rows if x["period"]=="2025-Q3")
assert b["capital_expenditure"]==a["capital_expenditure"]-int(p["capital_expenditure_ytd"]*1000000)
assert a["cash_ending"]-int(q["cash_and_equivalents"]*1000000)==-127355301578
assert q["operating_cash_flow"] is None
assert q["cash_ending"]==Decimal("10803153.849383")
assert len([x for x in rows if x["source_validation"].get("audited_cashflow_presentation")])==1
print("PLX audited presentation exact source and cash identities PASS; original preserved")
