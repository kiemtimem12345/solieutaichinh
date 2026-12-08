"""SHS raw closes, actual outstanding shares and separate equity. No volume input to P/B."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
ROOT=Path(__file__).resolve().parents[1]
def load(p): return json.loads((ROOT/p).read_text(),parse_float=D)
a=load("reports/source-audits/SHS-2025Q1-2026Q3-pb-checkpoint.json")
rows=load("data/financials-SHS.json")["items"]
assert a["scope_evidence"]["scope"]=="separate_no_subsidiaries"
assert a["scope_evidence"]["nci_applicable"] is False
assert len(rows)==len(a["periods"])==len(a["price_evidence"]["rows"])==7
assert a["price_evidence"]["price_match_count"]==7
assert a["price_evidence"]["volume_match_count"]==1
for row,x,p in zip(rows,a["periods"],a["price_evidence"]["rows"]):
    assert row["period"]==x["period"]==p["period"]
    v,c=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert v["row"]["code"]==c["row"]["Symbol"]=="SHS"
    assert v["row"]["date"]==p["date"]
    assert c["row"]["Ngay"]=="/".join(reversed(p["date"].split("-")))
    assert p["price_match"] and v["raw_thousand_vnd"]==c["raw_thousand_vnd"]
    assert v["raw_thousand_vnd"]*1000==p["price_vnd"]==row["price"]==x["price_vnd"]
    assert p["volume_difference"]==v["volume"]-c["volume"]
    assert p["volume_match"]==(v["volume"]==c["volume"])
    assert p["volume_status"]==("matched" if p["volume_match"] else "unresolved_not_used_for_pb")
    assert x["share_evidence"]["date"]==p["date"] and x["share_evidence"]["source"]
    assert row["shares_outstanding"]==x["shares_outstanding"]>0
    equity=row["equity"]*1000000
    assert equity==x["existing_equity_vnd"]==x["parent_equity_vnd"]==row["parent_equity"]*1000000
    cap=row["price"]*row["shares_outstanding"]
    assert cap==x["market_cap_vnd"]==row["market_cap"]*1000000
    assert row["pb"]==x["pb"]==(D(cap)/equity).quantize(D(".01"),rounding=ROUND_HALF_UP)
    assert abs(row["bvps"]-equity/row["shares_outstanding"])<D(".000001")
    b=row["source_validation"]["pb_basis"]
    assert b["scope"]=="separate" and b["nci_applicable"] is False
    assert b["volume_crosscheck_status"]==p["volume_status"]
    assert b["share_visual_verified"]==x["share_evidence"]["visual_verified"]
assert [x["shares_outstanding"] for x in rows]==[813156748,894462220,894462220,899462220,899462220,899462220,899462220]
print("PASS SHS seven independent raw closes, issuer share counts, standalone equity P/B, six unresolved volume exceptions retained")
