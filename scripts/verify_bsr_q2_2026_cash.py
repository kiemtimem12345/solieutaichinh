import json
from pathlib import Path
from decimal import Decimal
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/BSR-2026Q1-Q2-original-cash.json")
q,h,c=(l[k] for k in ("q1_original_exact_vnd","q2_original_h1_exact_vnd","q2_derived_cash_exact_vnd"))
rows=load("data/financials-BSR.json")["items"]
a,b=rows[4:6]
assert a["period"]=="2026-Q1" and b["period"]=="2026-Q2" and len(rows)==7
assert l["source_hashes_verified"] is True
assert q["cash_beginning"]==h["cash_beginning"]
for x in (q,h,c):
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]+x["foreign_exchange_effect"]==x["cash_ending"]
    assert sum(x[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==x["investing_cash_flow"]
    assert x["net_borrowing_proceeds_reported"]+x["dividends_paid"]==x["financing_cash_flow"]
assert c["cash_beginning"]==q["cash_ending"] and c["cash_ending"]==h["cash_ending"]
for k in h:
    if k not in ("cash_beginning","cash_ending"):
        assert c[k]==h[k]-q[k],k
def check(row,source,ytd=False):
    assert row["cashflow_period_basis"]=="quarter"
    for k,v in source.items():
        key={"investment_disbursements":"investment_code23_reported","investment_recoveries":"investment_code24_reported"}.get(k,k)
        if ytd:
            key="cash_beginning_reported_ytd" if k=="cash_beginning" else key+"_ytd"
        assert Decimal(row[key])*1000000==v,key
        assert key in row["financial_line_items_manually_verified_fields"],key
        assert key not in row["financial_line_items_rejected_fields"],key
    for k in ("new_borrowings","borrowing_repayments","investment_disbursements","investment_recoveries"):
        key=k+("_ytd" if ytd else "")
        assert row[key] is None and key in row["financial_line_items_rejected_fields"]
check(a,q)
check(a,q,True)
check(b,c)
check(b,h,True)
d=l["q2_original_vs_reviewed_cash_delta_vnd"]
assert d["opening"]==37186004645 and d["net"]==-37186004645
assert d["cfo"]+d["cfi"]+d["cff"]==d["net"]
assert d["opening"]+d["net"]+d["fx"]==d["closing"]==0
assert len(l["q1_checks"])+len(l["q2_checks"])==20
assert all(v==0 for v in (*l["q1_checks"].values(),*l["q2_checks"].values()))
assert rows[6]["source_validation"]["quarter_cashflow_basis"].startswith("9M signed original minus Deloitte reviewed H1")
print("PASS BSR original Q1/Q2 20 zero VND checks; exact cash and FX; reviewed H1 separately preserved; unsupported gross fields blank")
