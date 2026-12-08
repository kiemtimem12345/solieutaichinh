"""VND 2025 first-issued original B03 and seven historical P/B."""
from pathlib import Path
from decimal import Decimal as D
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text(),parse_float=D)
a=load("reports/source-audits/VND-2025-original-B03-visual-bridge.json")
p=load("reports/source-audits/VND-2025Q1-2026Q3-recovery-checkpoint.json")
rows=load("data/financials-VND.json")["items"]
assert a["artifact_id"]==16175704890 and a["workflow_run"]==48081591525
assert a["scope"]=="issuer_standalone" and a["unit"]=="VND"
assert len(a["periods"])==4 and len(rows)==len(p["periods"])==7
prior=None
def checks(c):
    return {
      "sections":c["operating_cash_flow"]+c["investing_cash_flow"]+c["financing_cash_flow"]-c["net_cash_change"],
      "bridge":c["cash_beginning"]+c["net_cash_change"]-c["cash_ending"],
      "cfi":sum(c[k] for k in ("capital_expenditure","asset_disposal_proceeds","investment_disbursements","investment_recoveries"))-c["investing_cash_flow"],
      "cff":sum(c[k] for k in ("new_borrowings","borrowing_repayments","dividends_paid"))-c["financing_cash_flow"]}
for r,s in zip(rows[:4],a["periods"]):
    assert r["period"]==s["period"]
    assert len(s["pdf_sha256"])==64 and s["visual_pages"]
    assert r["source_validation"]["source_scope"]=="issuer_standalone"
    assert r["source_validation"]["cashflow_visual_verified"]
    assert r["cashflow_period_basis"]=="quarter"
    y,q=s["cash_ytd"],s["cash_quarter"]
    assert y["cash_beginning"]==881175660472
    for name,c in (("ytd",y),("quarter",q)):
        ch=checks(c)
        assert ch==s["checks"][name] and all(v==0 for v in ch.values())
    assert q["cash_beginning"]==(prior["cash_ending"] if prior else y["cash_beginning"])
    assert q["cash_ending"]==y["cash_ending"]
    for k,v in q.items():
        assert r[k]*1000000==v,k
        if k not in ("cash_beginning","cash_ending"):
            assert q[k]==y[k]-(prior[k] if prior else 0)
            assert r[k+"_ytd"]*1000000==y[k],k
    assert r["cash_beginning_reported_ytd"]*1000000==y["cash_beginning"]
    assert r["cash_ending_ytd"]*1000000==y["cash_ending"]
    assert r["cash_and_equivalents"]*1000000==y["cash_ending"]
    assert s["equity_exact_vnd"]==r["parent_equity"]*1000000
    prior=y
assert prior["cash_ending"]==p["q1_2026_visual"]["cash"]["cash_beginning"]
assert rows[0]["operating_cash_flow"]*1000000==-5202619650000
for i,(r,v,price) in enumerate(zip(rows,p["periods"],p["price_evidence"]["rows"])):
    assert r["period"]==v["period"]==price["period"]
    assert price["price_match"] and price["volume_match"]
    x,z=price["sources"]["vndirect"],price["sources"]["cafef"]
    assert x["row"]["code"]==z["row"]["Symbol"]=="VND"
    assert x["raw_thousand_vnd"]==z["raw_thousand_vnd"]
    assert r["price"]==price["price_vnd"]==x["raw_thousand_vnd"]*1000
    assert r["shares_outstanding"]==v["shares_outstanding"]==1522299908
    eq=v["equity_exact_vnd"]; cap=r["price"]*r["shares_outstanding"]
    assert r["parent_equity"]*1000000==eq
    assert r["market_cap"]*1000000==cap==v["market_cap_vnd"]
    assert r["pb"]==v["pb"]==round(D(cap)/eq,2)
    assert abs(r["bvps"]-D(eq)/r["shares_outstanding"])<D(".000001")
assert [r["pb"] for r in rows]==list(map(D,("1.16","1.33","1.66","1.42","1.12","1.26",".97")))
print("PASS VND 2025 signed originals: 32 exact VND cashflow identities, seven independently matched P/B")
