"""IDC exact ordinary-share P/B; volume exception must have independent OHLC corroboration."""
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
import json
rows=json.loads(Path("data/financials-IDC.json").read_text(),parse_float=D)["items"]
a=json.loads(Path("reports/source-audits/IDC-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
assert a["status"]=="all_seven_raw_closes_verified_with_volume_exception_and_ordinary_share_evidence"
assert a["price_recovery"]["conclusion"]=="failure" and not a["price_recovery"]["volume_publication_allowed"]
assert len(rows)==7 and len(a["periods"])==7
for act in a["corporate_actions"]:
    assert act["before"]+act["issued"]==act["after"]
assert a["corporate_actions"][1]["issuer_note"]["issued_and_outstanding"]==417446864
assert a["corporate_actions"][1]["issuer_note"]["treasury"]==0
count=0
for q in rows:
    e=next(x for x in a["periods"] if x["period"]==q["period"])
    m=q["source_validation"]["pb_basis"]
    assert m["scope"]=="consolidated" and "hợp nhất" in q["report_type"]
    nci=q.get("non_controlling_interest_equity",q.get("non_control_interest_equity"))
    eq=q["equity"]-nci
    assert D(e["group_equity_vnd"])==q["equity"]*1000000
    assert D(e["nci_vnd"])==nci*1000000
    assert eq==m["parent_equity_million_vnd"]==q["parent_equity"]==D(e["parent_equity_vnd"])/1000000
    shares=329999929 if q["period"]<="2025-Q2" else 417446864 if q["period"]=="2026-Q3" else 379498823
    assert shares==q["shares_outstanding"]==e["ordinary_shares"]==m["ordinary_shares_outstanding"]
    assert shares*10000==D(e["ordinary_capital_vnd"])==q["share_capital"]*1000000
    assert e["treasury_shares"]==e["preferred_shares"]==0
    p=e["price_evidence"]; v=p["sources"]["vndirect"]["row"]; c=p["sources"]["cafef"]["row"]
    assert v["code"]==c["Symbol"]=="IDC" and v["floor"]=="HNX"
    assert v["date"]==p["date"]==m["price_date"]
    y,mo,d=p["date"].split("-"); assert c["Ngay"]==f"{d}/{mo}/{y}"
    for k,b in (("open","GiaMoCua"),("high","GiaCaoNhat"),("low","GiaThapNhat"),("close","GiaDongCua"),("basicPrice","GiaThamChieu")):
        assert v[k]==c[b]
    assert v["close"]*1000==q["price"]==e["price_vnd"]
    diff=v["nmVolume"]-c["KhoiLuongKhopLenh"]
    assert diff==e["volume_difference"]
    if diff:
        count+=1
        t=e["third_source"]
        assert t["date"]==p["date"] and t["raw_ohlc_match"]
        assert all(t[k]==v[k] for k in ("open","high","low","close"))
        assert e["volume_status"]==m["volume_crosscheck_status"]=="unresolved_do_not_publish_volume"
    else:
        assert e["volume_status"]=="matched" and p["exact_match"]
    assert abs(q["bvps"]-eq*1000000/shares)<D("0.000001")
    assert q["market_cap"]==D(q["price"]*shares)/1000000
    assert q["pb"]==(D(q["price"]*shares)/(eq*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)==e["pb"]
assert count==6
print("PASS IDC seven historical P/B, two share issues, six independently corroborated price-only volume exceptions")
