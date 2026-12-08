import json
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=Decimal)
l=load("reports/source-audits/VND-2026Q3-structured-vnd-pending-visual.json")
q,h,c=(l[k] for k in ("q3_exact_vnd","h1_reviewed_exact_vnd","q3_derived_cash_exact_vnd"))
rows=load("data/financials-VND.json")["items"]
assert len(rows)==7 and [x["period"] for x in rows]==["2025-Q1","2025-Q2","2025-Q3","2025-Q4","2026-Q1","2026-Q2","2026-Q3"]
row=rows[-1]
assert row["source_validation"]["source_scope"]=="issuer_standalone"
assert row["cashflow_period_basis"]=="quarter"
assert q["total_assets"]==q["total_liabilities"]+q["equity"]
assert q["total_assets"]==q["current_assets"]+q["non_current_assets"]
assert q["non_current_assets"]==1051558225911
assert q["broker_short_term_bonds"]==0 and q["broker_long_term_bonds"]==1998100213542
assert q["revenue"]==1714820453789 and q["net_profit"]==329458120320
assert q["pretax_profit"]-q["income_tax"]==q["net_profit"]
assert row["broker_customer_deposits"] is None and row["client_brokerage_cash_off_balance"]==Decimal("4358568.510199")
assert h["total_assets"]==h["total_liabilities"]+h["equity"]
assert q["cash_beginning_reported_ytd"]==h["cash_beginning_reported_ytd"]
for x in (q,h):
    s="_ytd" if x is q else ""
    assert sum(x[k+s] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"+s]
    assert x["cash_beginning_reported_ytd"]+x["net_cash_change"+s]==x["cash_ending"+s]
for k in ("revenue","broker_total_operating_expenses","financial_income","financial_expense","admin_expense","operating_profit","other_profit","pretax_profit","income_tax","net_profit"):
    assert q[k+"_ytd"]-h[k]==q[k],k
for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow","net_cash_change","capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries","dividends_received","new_borrowings","borrowing_repayments","dividends_paid"):
    assert c[k]==q[k+"_ytd"]-h[k],k
assert h["dividends_received"]==630500922
assert c["cash_beginning"]==h["cash_ending"]
assert c["cash_ending"]==q["cash_and_equivalents"]
assert c["cash_beginning"]+c["net_cash_change"]==c["cash_ending"]
assert c["operating_cash_flow"]+c["investing_cash_flow"]+c["financing_cash_flow"]==c["net_cash_change"]
assert c["capital_expenditure"]+c["dividends_received"]==c["investing_cash_flow"]
assert c["new_borrowings"]+c["borrowing_repayments"]+c["dividends_paid"]==c["financing_cash_flow"]
for k,v in {**q,**c}.items():
    assert Decimal(row[k])*(1 if k=="shares_outstanding" else 1000000)==v,k
    assert k in row["financial_line_items_manually_verified_fields"],k
for k,den in (("roa","total_assets"),("roe","equity")):
    assert row[k]==round(Decimal(q["net_profit"])*800/(h[den]+q[den]),2)
valuation=load("reports/source-audits/VND-2025Q1-2026Q3-recovery-checkpoint.json")
p=valuation["price_evidence"]["rows"][-1]
v=valuation["periods"][-1]
assert p["period"]==v["period"]==row["period"] and p["date"]=="2026-09-30"
assert p["price_match"] and p["volume_match"]
a,b=p["sources"]["vndirect"],p["sources"]["cafef"]
assert a["row"]["code"]==b["row"]["Symbol"]=="VND"
assert a["row"]["date"]=="2026-09-30" and b["row"]["Ngay"]=="30/09/2026"
assert a["raw_thousand_vnd"]==b["raw_thousand_vnd"] and a["volume"]==b["volume"]
assert row["price"]==p["price_vnd"]==v["price_vnd"]==a["raw_thousand_vnd"]*1000==13850
assert row["shares_outstanding"]==q["shares_outstanding"]==v["shares_outstanding"]
assert q["share_capital"]==q["shares_outstanding"]*10000
assert row["parent_equity"]*1000000==q["equity"]==v["equity_exact_vnd"]
cap=row["price"]*row["shares_outstanding"]
assert cap==v["market_cap_vnd"]==row["market_cap"]*1000000
assert abs(row["bvps"]-Decimal(q["equity"])/q["shares_outstanding"])<Decimal(".000001")
assert row["pb"]==v["pb"]==round(Decimal(cap)/q["equity"],2)==Decimal(".97")
assert row["source_validation"]["pb_basis"]["scope"]=="issuer_standalone"
print("PASS VND Q3 2026 source-backed P/B 0.97")
assert len(l["checks"])+len(l["h1_checks"])==44
assert all(v==0 for v in (*l["checks"].values(),*l["h1_checks"].values()))
print("PASS VND signed Q3 and KPMG H1, 44 exact VND checks, quarter/YTD B03, off-balance customer cash, ROA 2.76 ROE 6.10")
