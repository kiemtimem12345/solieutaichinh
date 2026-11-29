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

q1=q
q=next(x for x in rows if x["period"]=="2025-Q2")
expected_q2={"total_assets":7313255110955,"current_assets":4394302495316,"total_liabilities":4604075278152,"equity":2709179832803,"fixed_assets":2105850704808,"revenue":1141522755949,"cost_of_goods_sold":981138611948,"gross_profit":160384144001,"pretax_profit":111119532236,"net_profit":102572365516,"net_profit_attributable":70425930060,"net_profit_non_controlling_interests":32146435456,"operating_cash_flow":-720258071793,"investing_cash_flow":-140150249130,"financing_cash_flow":988004198865,"capital_expenditure":-96465349382,"dividends_paid":-35907700000,"foreign_exchange_effect":0,"net_cash_change":127595877942,"cash_beginning":771438953343,"cash_ending":899034831285}
for k,x in expected_q2.items(): assert v(k)==x,(k,v(k),x)
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change")==sum(v(k) for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_ending")==v("cash_and_equivalents")
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","capital_expenditure","dividends_paid","foreign_exchange_effect","net_cash_change"):
    assert v(k+"_ytd")==v(k)+int(Decimal(q1[k+"_ytd"])*1000000)
assert v("net_profit_non_controlling_interests_ytd")==v("net_profit_non_controlling_interests")+int(Decimal(q1["net_profit_non_controlling_interests"])*1000000)
c=q["source_validation"]["correction"]
assert c["document"]=="345/CV-ĐP-KT" and c["signed_date"]=="2025-07-31"
assert c["original_vnd"]==18493679375 and c["revised_vnd"]==v("net_profit_non_controlling_interests")
assert c["revised_vnd"]-c["original_vnd"]==13652756081
assert abs(q["roa"]-q["net_profit"]*400/q["average_total_assets"])<Decimal("0.000000001")
assert abs(q["roe"]-q["net_profit"]*400/q["average_equity"])<Decimal("0.000000001")
print("DPG Q2 official correction, source reconciliation and quarterly cash bridge passed")

h=q["source_validation"]["reviewed_h1"]["values_vnd_except_eps"]
assert h["total_assets"]==7311948843959
assert h["total_assets"]==h["total_liabilities"]+h["equity"]
assert h["net_profit_ytd"]==204518615479
assert h["net_profit_ytd"]==h["net_profit_attributable_ytd"]+h["net_profit_non_controlling_interests_ytd"]
assert h["operating_cash_flow_ytd"]==-1082148730972
assert h["investing_cash_flow_ytd"]==-12555095004
assert h["financing_cash_flow_ytd"]==975173098482
assert h["cash_ending"]==897034831285
assert h["net_cash_change_ytd"]==sum(h[k+"_ytd"] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert h["cash_ending"]==h["cash_beginning"]+h["net_cash_change_ytd"]+h["foreign_exchange_effect_ytd"]
assert h["cash_ending"]-v("cash_ending")==-2000000000
q=next(x for x in rows if x["period"]=="2025-Q3")
expected_q3={"total_assets":7209578182530,"total_liabilities":4404605815813,"equity":2804972366717,"inventory":2127583877771,"fixed_assets":2095745610551,"revenue":1176004267697,"cost_of_goods_sold":1040826777919,"gross_profit":135177489778,"pretax_profit":98690379149,"net_profit":83312533914,"net_profit_attributable":72090013395,"net_profit_non_controlling_interests":11222520519,"operating_cash_flow":-45661790586,"investing_cash_flow":-315913448677,"financing_cash_flow":69951716286,"net_cash_change":-291623522977,"capital_expenditure":-272683280243,"dividends_paid":-46176204000,"foreign_exchange_effect":0,"cash_beginning":897034831285,"cash_ending":605411308308}
for k,x in expected_q3.items(): assert v(k)==x,(k,v(k),x)
assert q["eps"]==705
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change")==sum(v(k) for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_beginning")==h["cash_ending"]
assert v("cash_beginning_reported_ytd")==h["cash_beginning"]
assert v("cash_ending")==v("cash_and_equivalents")
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","dividends_paid","foreign_exchange_effect"):
    assert v(k+"_ytd")==v(k)+h[k+"_ytd"]
for k in ("pretax_profit","net_profit","net_profit_attributable"):
    assert v(k+"_ytd")-h[k+"_ytd"]-v(k)==-4
assert abs(q["roa"]-q["net_profit"]*400/q["average_total_assets"])<Decimal("0.000000001")
assert abs(q["roe"]-q["net_profit"]*400/q["average_equity"])<Decimal("0.000000001")
print("DPG Q3 signed source, reviewed H1 bridge and preserved four-VND differences passed")

q3=q
q=next(x for x in rows if x["period"]=="2025-Q4")
expected_q4={"total_assets":8125816055123,"total_liabilities":5201759901200,"equity":2924056153923,"current_assets":4656091248115,"non_current_assets":3469724807008,"fixed_assets":2102414375917,"revenue":1638629631184,"cost_of_goods_sold":1409436910258,"gross_profit":229192720926,"pretax_profit":170122802302,"net_profit":156830087206,"net_profit_attributable":117252534116,"net_profit_non_controlling_interests":39577553090,"operating_cash_flow":439516307326,"investing_cash_flow":-462880546994,"financing_cash_flow":214209365555,"net_cash_change":190845125887,"capital_expenditure":-460180509220,"dividends_paid":0,"foreign_exchange_effect":0,"cash_beginning":605411308308,"cash_ending":796256434195}
for k,x in expected_q4.items(): assert v(k)==x,(k,v(k),x)
assert q["eps"]==1153
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("total_assets")==v("current_assets")+v("non_current_assets")
assert v("fixed_assets")==2058116050828+44298325089
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change")==sum(v(k) for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_ending")==v("cash_and_equivalents")
assert v("cash_beginning")==int(Decimal(q3["cash_ending"])*1000000)
assert v("cash_beginning_reported_ytd")==int(Decimal(q3["cash_beginning_reported_ytd"])*1000000)
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","dividends_paid","foreign_exchange_effect","revenue","pretax_profit","net_profit","net_profit_attributable","net_profit_non_controlling_interests"):
    assert v(k+"_ytd")==v(k)+int(Decimal(q3[k+"_ytd"])*1000000),k
assert abs(q["roa"]-q["net_profit"]*400/q["average_total_assets"])<Decimal("0.000000001")
assert abs(q["roe"]-q["net_profit"]*400/q["average_equity"])<Decimal("0.000000001")
print("DPG Q4 original B01/B02/B03 and exact cumulative bridge passed")

a=q["source_validation"]["audited_fy"]["values_vnd_except_eps"]
assert a["total_assets"]==8127916614037
assert a["total_assets"]==a["total_liabilities"]+a["equity"]
assert a["net_profit_ytd"]==445137889212
assert a["net_profit_ytd"]==a["net_profit_attributable_ytd"]+a["net_profit_non_controlling_interests_ytd"]
assert a["operating_cash_flow_ytd"]==-780800555475
assert a["investing_cash_flow_ytd"]==-758052140246
assert a["financing_cash_flow_ytd"]==1318543596497
assert a["net_cash_change_ytd"]==sum(a[k+"_ytd"] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert a["cash_ending"]==796256459555
assert a["cash_ending"]==a["cash_beginning"]+a["net_cash_change_ytd"]+a["foreign_exchange_effect_ytd"]
assert a["cash_ending"]-v("cash_ending")==25360
q=next(x for x in rows if x["period"]=="2026-Q1")
expected_26q1={"total_assets":9407010421653,"total_liabilities":5789348358967,"equity":3617662062686,"current_assets":5494332554949,"non_current_assets":3912677866704,"fixed_assets":2075644407910,"revenue":496643992443,"cost_of_goods_sold":351765496231,"gross_profit":144878496212,"pretax_profit":106865496192,"net_profit":101275832698,"net_profit_attributable":69679905387,"net_profit_non_controlling_interests":31595927311,"operating_cash_flow":-117096225049,"investing_cash_flow":-848383577175,"financing_cash_flow":1003389623086,"net_cash_change":37909820862,"capital_expenditure":-505059960578,"dividends_paid":-59235900000,"foreign_exchange_effect":0,"cash_beginning":796256459555,"cash_ending":834166280417}
for k,x in expected_26q1.items(): assert v(k)==x,(k,v(k),x)
assert q["eps"]==664
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("total_assets")==v("current_assets")+v("non_current_assets")
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change")==sum(v(k) for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_ending")==v("cash_and_equivalents")
assert v("cash_beginning")==a["cash_ending"]
assert q["source_validation"]["opening_reclassification_vnd"]=={"short_term_investments":31300000000,"short_term_receivables":-31300000000}
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","dividends_paid","foreign_exchange_effect","revenue","pretax_profit","net_profit","net_profit_attributable","net_profit_non_controlling_interests"):
    assert v(k+"_ytd")==v(k),k
assert abs(q["roa"]-q["net_profit"]*400/q["average_total_assets"])<Decimal("0.000000001")
assert abs(q["roe"]-q["net_profit"]*400/q["average_equity"])<Decimal("0.000000001")
print("DPG audited FY2025 and Q1/2026 audited opening regression passed")

q1_26=q
q=next(x for x in rows if x["period"]=="2026-Q2")
expected_26q2={"total_assets":9718967637937,"total_liabilities":6043938170428,"equity":3675029467509,"revenue":1858760986589,"cost_of_goods_sold":1672682048700,"gross_profit":186078937889,"net_profit":130812992423,"net_profit_attributable":110901741572,"operating_cash_flow_ytd":100013778298,"investing_cash_flow_ytd":-1573206841411,"financing_cash_flow_ytd":1577281998033,"net_cash_change_ytd":104088934920,"cash_beginning_reported_ytd":711256459555,"cash_ending":815345394475}
for k,x in expected_26q2.items(): assert v(k)==x,(k,v(k),x)
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("gross_profit")==v("revenue")-v("cost_of_goods_sold")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
assert v("net_cash_change_ytd")==sum(v(k+"_ytd") for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
assert v("cash_ending")==v("cash_beginning_reported_ytd")+v("net_cash_change_ytd")+v("foreign_exchange_effect_ytd")
assert v("cash_ending")==v("cash_and_equivalents")
c=q["source_validation"]["candidate_mixed_opening_bridge_vnd"]
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","dividends_paid","foreign_exchange_effect"):
    assert q[k] is None and k in q["financial_line_items_rejected_fields"]
    assert c[k]==v(k+"_ytd")-int(Decimal(q1_26[k+"_ytd"])*1000000)
assert c["opening_basis_adjustment"]==-85000000000
assert c["closing_cash"]==c["opening_cash_q1"]+c["net_cash_change"]+c["opening_basis_adjustment"]
assert q["cash_beginning"] is None
assert q["source_validation"]["quarter_cashflow_status"]=="pending_comparable_basis_and_reviewed_h1"
print("DPG Q2 original YTD reconciliation and 85bn opening-basis quarantine passed")

h=q["source_validation"]["reviewed_h1"]["values_vnd_except_eps"]
assert h["cash_beginning"]==711746980692
assert h["cash_ending"]==892614846530
assert h["total_assets"]==h["total_liabilities"]+h["equity"]
assert h["operating_cash_flow_ytd"]==-124238063733
assert h["investing_cash_flow_ytd"]==-1242516188940
assert h["financing_cash_flow_ytd"]==1547622118511
assert h["cash_ending"]==h["cash_beginning"]+h["net_cash_change_ytd"]
assert h["net_cash_change_ytd"]==sum(h[k+"_ytd"] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
q=next(x for x in rows if x["period"]=="2026-Q3")
expected={"total_assets":11108293920035,"total_liabilities":7332901674464,"equity":3775392245571,"revenue":1854261720867,"gross_profit":181236137195,"net_profit":105365433991,"net_profit_attributable":110878611064,"net_profit_non_controlling_interests":-5513177073,"operating_cash_flow":318354937094,"investing_cash_flow":-1384098227177,"financing_cash_flow":776830092107,"net_cash_change":-288913197976,"capital_expenditure":-1258669313039,"dividends_paid":-71152257600,"cash_beginning":892614846530,"cash_ending":603701648554}
for k,x in expected.items(): assert v(k)==x,(k,v(k),x)
assert v("cash_beginning_reported_ytd")==h["cash_beginning"]
assert v("cash_beginning")==h["cash_ending"]
assert v("cash_ending")==v("cash_beginning")+v("net_cash_change")+v("foreign_exchange_effect")
assert v("cash_ending")==v("cash_and_equivalents")
assert v("total_assets")==v("total_liabilities")+v("equity")
assert v("net_profit")==v("net_profit_attributable")+v("net_profit_non_controlling_interests")
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","dividends_paid","foreign_exchange_effect","revenue","pretax_profit","net_profit","net_profit_attributable","net_profit_non_controlling_interests"):
    assert v(k+"_ytd")==v(k)+h[k+"_ytd"],k
assert len(rows)==7 and len({x["period"] for x in rows})==7
print("DPG Q3 and reviewed H1 exact same-basis regression passed")

q2=next(x for x in rows if x["period"]=="2026-Q2")
n=q2["source_validation"]["opening_cash_note_bridge"]
c=n["notes"]["cash"]
r=n["notes"]["restricted_deposits"]
b=n["bridge"]
assert c["opening_cash_on_hand"]+c["opening_demand_deposits"]+c["opening_cash_equivalents"]==711746980692
assert c["closing_cash_on_hand"]+c["closing_demand_deposits"]+c["closing_cash_equivalents"]==892614846530
assert r["opening_bidv"]+r["opening_vietcombank"]==85000000000
assert r["closing_bidv"]+r["closing_vietcombank"]==52400000000
assert b["original_q1_opening"]+b["restricted_deposit_reclassification"]+b["reviewed_accrued_interest"]==b["reviewed_h1_opening"]
assert b["reviewed_h1_opening"]==q2["source_validation"]["reviewed_h1"]["values_vnd_except_eps"]["cash_beginning"]
assert q2["source_validation"]["quarter_exception_queue"]["status"]=="open"
assert all(q2[k] is None for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","cash_beginning"))
print("DPG V.1/V.8 restricted deposits and explicit quarterly exception passed")
