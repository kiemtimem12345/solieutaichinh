"""STB historical P/B: offline, cached prices and verified issuer notes."""
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/STB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-STB.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint"]["price_downloads_this_step"]==0
n=1885215716
keys=["q1_2025","q2_2025","q3_2025","annual_2025","q1_2026","q2_2026","q3_2026"]
assert sum(a["share_evidence"][k]["visual_verified"] for k in keys)==5
assert sum(a["share_evidence"][k].get("text_verified",False) for k in keys)==2
assert a["share_evidence"]["q2_2026"]["equity_million_vnd"]==62807249
for q,p,k in zip(rows,a["periods"],keys):
    e=a["share_evidence"][k]
    assert e["issued"]==e["outstanding"]==n and e["treasury"]==e["preferred"]==0
    assert q["period"]==p["period"] and q["unit"]=="triệu VND"
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==p["parent_equity_million_vnd"]
    assert q["signed_source_b02a_minority"]==q["non_controlling_interest_equity"]==q["bank_non_controlling_equity"]==0
    assert q["parent_equity"]==q["equity"]
    assert q["shares_outstanding"]==p["ordinary_shares"]==n
    s=p["price_evidence"]; x=s["sources"]["vndirect"]["row"]; y=s["sources"]["cafef"]["row"]
    assert s["exact_match"] and x["code"]==y["Symbol"]=="STB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"] and x["close"]*1000==q["price"]
    assert q["market_cap"]==D(q["price"]*n)/1000000
    assert abs(q["bvps"]-D(q["equity"]*1000000)/n)<D(".000001")
    assert q["pb"]==p["pb"]==(D(q["price"]*n)/(q["equity"]*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    m=q["source_validation"]["pb_basis"]
    assert m["shares_source"]==e["url"] and m["ordinary_shares_outstanding"]==n
    assert m["share_visual_verified"]==e["visual_verified"]
    assert q["roa"] is not None and q["roe"] is not None
print("PASS STB seven P/B, five visual and two official-text share notes; cached prices only")
