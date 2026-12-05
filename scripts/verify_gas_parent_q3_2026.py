import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=D)
l=load("reports/source-audits/GAS-2026Q3-parent-cash-comparator.json")
q,a,h,c=(l[k] for k in ("q3_previously_verified_values_vnd","q2_original_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-GAS.json")["items"]
p=next(x for x in rows if x["period"]=="2026-Q3" and x["source_validation"]["company_parent_or_consolidated"]=="parent")
g=next(x for x in rows if x["period"]=="2026-Q3" and x["source_validation"]["company_parent_or_consolidated"]=="consolidated")
assert len(rows)==8 and len({x["period"] for x in rows})==7
assert p["cashflow_period_basis"]=="quarter" and p["source_validation"]["parent_comparator_hashes_verified"] is True
assert p["source_validation"]["parent_comparator_hashes"]==l["source_hashes"]
assert q["cash_beginning_ytd"]==a["cash_beginning_ytd"]==h["cash_beginning_ytd"]
assert a["cash_ending_ytd"]==h["cash_ending_ytd"]
for x in (q,a,h):
    assert sum(x[k+"_ytd"] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change_ytd"]
    assert x["cash_beginning_ytd"]+x["net_cash_change_ytd"]+x["foreign_exchange_effect_ytd"]==x["cash_ending_ytd"]
for x in (a,h):
    assert x["total_assets"]==x["total_liabilities"]+x["equity"]
    assert x["cash_and_equivalents"]==x["cash_ending_ytd"]
    assert x["capital_expenditure"]+x["investment_disbursements"]+x["investment_recoveries"]+x["investment_income_received"]==x["investing_cash_flow_ytd"]
    assert x["borrowing_repayments"]+x["dividends_paid"]==x["financing_cash_flow_ytd"]
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","foreign_exchange_effect"):
    assert c[k]==q[k+"_ytd"]-h[k+"_ytd"]
assert c["cash_beginning"]==h["cash_ending_ytd"]
assert c["cash_ending"]==q["cash_ending_ytd"]
assert c["cash_beginning"]+c["net_cash_change"]+c["foreign_exchange_effect"]==c["cash_ending"]
assert sum(c[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==c["net_cash_change"]
for k,v in c.items():
    assert p[k]*1000000==v,k
    assert k in p["financial_line_items_manually_verified_fields"],k
assert p["cash_and_equivalents"]==p["cash_ending"]
assert p.get("cash_opening_basis_adjustment") is None
assert g["cash_opening_basis_adjustment"]==D("-15.096987")
assert g["operating_cash_flow"]==D("5615341.019294")
for k,den in (("roa","total_assets"),("roe","equity")):
    assert p[k]==(p["net_profit"]*800/(p[den]+D(h[den])/1000000)).quantize(D("0.01"),rounding=ROUND_HALF_UP)==D(str(l["ratios"][k]))
assert len(l["checks"])==33 and all(x==0 for x in l["checks"].values())
assert l["reviewed_minus_original_vnd"]["net_cash_change_ytd"]+l["reviewed_minus_original_vnd"]["foreign_exchange_effect_ytd"]==0
print("PASS GAS parent Q3: 33 zero VND checks, separate reviewed H1, exact cash/FX and parent ROA/ROE")
