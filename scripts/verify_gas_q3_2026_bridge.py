"""GAS consolidated Q3 2026: original 9M less reviewed H1, exact VND."""
import json
from decimal import Decimal
from pathlib import Path

def v(row, key):
    return int((Decimal(str(row[key])) * 1000000).to_integral_exact())

rows=json.loads(Path("data/financials-GAS.json").read_text(),parse_float=Decimal)["items"]
q,p=[x for x in rows if x["period"]=="2026-Q3" and x["source_validation"]["company_parent_or_consolidated"]=="consolidated"][0],next(x for x in rows if x["period"]=="2026-Q2")
parent=next(x for x in rows if x["period"]=="2026-Q3" and x["source_validation"]["company_parent_or_consolidated"]=="parent")
h=p["source_validation"]["reviewed_h1_version_comparison"]["reviewed_h1_values_vnd"]
expected={"operating_cash_flow":5615341019294,"investing_cash_flow":-2320844826468,"financing_cash_flow":1233301494084,"net_cash_change":4527797686910,"foreign_exchange_effect":-42869243006,"cash_beginning":11055638145352,"cash_ending":15540551492269,"cash_opening_basis_adjustment":-15096987}
def validate(row):
    for key,value in expected.items():
        assert v(row,key)==value,key
    for key in list(expected)[:5]:
        assert v(row,key)==v(row,key+"_ytd")-int(h[key+"_ytd"]),key
    assert v(row,"cash_beginning")==int(h["cash_ending"])
    assert v(row,"cash_opening_basis_adjustment")==v(row,"cash_beginning_ytd")-int(h["cash_beginning_reported_ytd"])
    assert sum(v(row,k) for k in list(expected)[:3])==v(row,"net_cash_change")
    assert sum(v(row,k) for k in ("cash_beginning","net_cash_change","foreign_exchange_effect","cash_opening_basis_adjustment"))==v(row,"cash_ending")==v(row,"cash_and_equivalents")==v(row,"cash_ending_ytd")
    assert v(row,"cash_beginning_ytd")+v(row,"net_cash_change_ytd")+v(row,"foreign_exchange_effect_ytd")==v(row,"cash_ending_ytd")
    assert 16980511052183-int(h["cf_pretax"])==v(row,"pretax_profit")
    assert row["cashflow_period_basis"]=="quarter_derived_mixed_vintage_explicit_adjustment"
    assert row["source_validation"]["company_parent_or_consolidated"]=="consolidated"
validate(q)
for key in expected:
    bad=dict(q)
    bad[key]+=Decimal("0.000001")
    try:
        validate(bad)
    except AssertionError:
        continue
    raise AssertionError("tamper accepted: "+key)
assert parent['source_validation']['quarter_cashflow_status']=='verified_reviewed_parent_h1_same_annual_opening'
assert parent.get('cash_opening_basis_adjustment') is None
assert v(parent,'cash_ending')==13407987830913
assert v(parent,'operating_cash_flow')==5233451773013
assert len(rows)==8 and len({x["period"] for x in rows})==7
print("GAS exact cash bridge, parent isolation and eight one-VND tamper guards passed")
