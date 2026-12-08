"""Exact HCM P/B for five comparable quarters; fail closed at September offerings."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text(),parse_float=D)
a=load("reports/source-audits/HCM-2025Q1-2026Q3-pb-checkpoint.json")
rows=load("data/financials-HCM.json")["items"]
assert len(rows)==len(a["periods"])==len(a["price_evidence"]["rows"])==7
holds={"2025-Q3","2026-Q3"}
count=0
for r,x,p in zip(rows,a["periods"],a["price_evidence"]["rows"]):
    assert r["period"]==x["period"]==p["period"]
    v,c=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert v["row"]["code"]==c["row"]["Symbol"]=="HCM"
    assert v["row"]["date"]==p["date"]
    assert c["row"]["Ngay"]=="/".join(reversed(p["date"].split("-")))
    assert p["price_match"] and p["volume_match"]
    assert v["raw_thousand_vnd"]==c["raw_thousand_vnd"] and v["volume"]==c["volume"]
    assert v["raw_thousand_vnd"]*1000==p["price_vnd"]==x["price_vnd"]
    s=x["share_evidence"]
    assert s["issued"]-s["treasury"]==s["book_outstanding"]
    eq=x["equity_exact_vnd"]
    assert r["equity"]*1000000-eq==x["existing_equity_difference_vnd"]
    assert abs(r["equity"]*1000000-eq)/eq<=D(".001")
    if r["period"] in holds:
        assert r.get("pb") is None and x["pb"] is None
        assert x["status"]=="capital_timing_exception_pb_withheld"
        continue
    assert r["shares_outstanding"]==x["shares_outstanding"]==s["book_outstanding"]
    cap=r["price"]*r["shares_outstanding"]
    assert cap==x["market_cap_vnd"]==r["market_cap"]*1000000
    assert r["parent_equity"]*1000000==eq
    assert r["pb"]==x["pb"]==(D(cap)/eq).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert abs(r["bvps"]-D(eq)/r["shares_outstanding"])<D(".000001")
    b=r["source_validation"]["pb_basis"]
    assert b["scope"]=="separate" and b["nci_applicable"] is False and b["volume_crosscheck_status"]=="matched"
    count+=1
assert count==5
assert a["ownership"]["q3_2025"]["notice_outstanding"]-a["ownership"]["q3_2025"]["book_outstanding"]==359985557
assert a["ownership"]["q3_2026"]["recognition_evidence"]["month"]=="2026-10"
assert all(rows[-1].get(k) is None for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))
print("PASS HCM 5 comparable P/B, 7 exact closes/volumes, 2 capital vintage holds and Q3 cash quarantine")
