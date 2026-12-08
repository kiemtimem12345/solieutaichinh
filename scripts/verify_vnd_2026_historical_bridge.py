"""VND signed Q1 2026, KPMG H1 quarter bridge and visual ownership P/B."""
from pathlib import Path
from decimal import Decimal as D
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_text(),parse_float=D)
a=load("reports/source-audits/VND-2025Q1-2026Q3-recovery-checkpoint.json")
rows=load("data/financials-VND.json")["items"]
s=a["q1_2026_visual"]; h=a["reviewed_h1_reuse"]["exact_vnd"]; b=a["q2_2026_bridge"]
q1,q2=s["cash"],b["quarter_cash"]
assert s["visual_verified"] and b["ownership_visual_page_1_based"]==12
assert q1["cash_beginning"]==h["cash_beginning_reported_ytd"]
assert q2["cash_beginning"]==q1["cash_ending"] and q2["cash_ending"]==h["cash_ending"]
for q in (q1,q2,s["prior_2025Q1_cash_comparative"]):
    assert q["operating_cash_flow"]+q["investing_cash_flow"]+q["financing_cash_flow"]==q["net_cash_change"]
    assert q["cash_beginning"]+q["net_cash_change"]==q["cash_ending"]
    assert sum(q.get(k,0) for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received"))==q["investing_cash_flow"]
    assert sum(q.get(k,0) for k in ("new_borrowings","borrowing_repayments","dividends_paid"))==q["financing_cash_flow"]
for k in q1:
    if k not in ("cash_beginning","cash_ending"): assert q1[k]+q2[k]==h[k],k
assert all(v==0 for v in b["checks"].values())
assert len(b["checks"])==24
for i,q,inc in ((4,q1,s["b02"]),(5,q2,b["quarter_income"])):
    r=rows[i]
    assert r["cashflow_period_basis"]=="quarter"
    assert r["source_validation"]["source_scope"]=="issuer_standalone"
    assert r["broker_customer_deposits"] is None
    for k,v in {**q,**inc}.items(): assert r[k]*1000000==v,k
    for k in q:
        if k not in ("cash_beginning","cash_ending"): assert r[k+"_ytd"]*1000000==(q1[k] if i==4 else h[k]),k
    assert r["cash_beginning_reported_ytd"]*1000000==q1["cash_beginning"]
    assert r["cash_ending_ytd"]*1000000==q["cash_ending"]
    assert r["cash_and_equivalents"]*1000000==q["cash_ending"]
    assert inc["revenue"]-inc["broker_total_operating_expenses"]+inc["financial_income"]-inc["financial_expense"]-inc["admin_expense"]==inc["operating_profit"]
    assert inc["operating_profit"]+inc["other_profit"]==inc["pretax_profit"]
    assert inc["pretax_profit"]-inc["income_tax"]==inc["net_profit"]
for k,v in s["b01"].items(): assert rows[4][k]*1000000==v,k
assert rows[4]["total_assets"]==rows[4]["total_liabilities"]+rows[4]["equity"]
assert rows[5]["total_assets"]==rows[5]["total_liabilities"]+rows[5]["equity"]
for i,expected in ((3,"1.42"),(4,"1.12"),(5,"1.26"),(6,".97")):
    r=rows[i];p=a["price_evidence"]["rows"][i];v=a["periods"][i]
    assert p["period"]==v["period"]==r["period"] and p["price_match"] and p["volume_match"]
    assert p["sources"]["vndirect"]["raw_thousand_vnd"]==p["sources"]["cafef"]["raw_thousand_vnd"]
    assert r["price"]==p["price_vnd"]==v["price_vnd"]
    assert r["shares_outstanding"]==v["shares_outstanding"]==1522299908
    eq=v["equity_exact_vnd"];cap=r["price"]*r["shares_outstanding"]
    assert r["parent_equity"]*1000000==eq
    assert cap==v["market_cap_vnd"]==r["market_cap"]*1000000
    assert r["pb"]==v["pb"]==round(D(cap)/eq,2)==D(expected)
    assert abs(r["bvps"]-D(eq)/r["shares_outstanding"])<D(".000001")
print("PASS VND signed Q1 B01/B02/B03, KPMG H1-minus-Q1 quarter cash and profit, 24 exact residuals and four P/B")
