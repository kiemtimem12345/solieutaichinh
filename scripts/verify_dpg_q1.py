from decimal import Decimal
from pathlib import Path
import json
rows=json.loads(Path("data/financials-DPG.json").read_text(),parse_float=Decimal)["items"]
q=next(x for x in rows if x["period"]=="2025-Q1")
def v(k): return int(Decimal(q[k])*1000000)
expected={"total_assets":6301125368913,"current_assets":3417902859564,"total_liabilities":3602485181155,"equity":2698640187758,"fixed_assets":2163451637087,"revenue":527827038536,"cost_of_goods_sold":375119600793,"gross_profit":152707437743,"pretax_profit":105230676135,"net_profit":100266249959,"net_profit_attributable":65273983164,"net_profit_non_controlling_interests":34992266795,"operating_cash_flow":-134843943287,"investing_cash_flow":-32831173092,"financing_cash_flow":-77451489057,"capital_expenditure":-37240369034,"dividends_paid":0,"foreign_exchange_effect":0,"net_cash_change":-245126605436,"cash_beginning":1016565558779,"cash_ending":771438953343}
for k,x in expected.items(): assert v(k)==x,(k,v(k),x)
assert v("fixed_assets")==2120799093976+42652543111
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change")==sum(v(k) for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_ending")==v("cash_and_equivalents")
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","capital_expenditure","dividends_paid","net_cash_change","foreign_exchange_effect"):
    assert v(k)==v(k+"_ytd")
assert abs(q["roa"]-q["net_profit"]*400/q["average_total_assets"])<Decimal("0.000000001")
assert abs(q["roe"]-q["net_profit"]*400/q["average_equity"])<Decimal("0.000000001")
print("DPG Q1 signed-source, positive B02 expense convention, B03 and ratios passed")
