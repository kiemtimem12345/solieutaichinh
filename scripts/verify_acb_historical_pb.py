"""Offline ACB valuation regression: reuse seven captured quotes, no network."""
import json
from decimal import Decimal as D, ROUND_HALF_UP
from pathlib import Path
a=json.loads(Path("reports/source-audits/ACB-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
rows=json.loads(Path("data/financials-ACB.json").read_text(),parse_float=D)["items"]
assert len(rows)==len(a["periods"])==7
assert a["checkpoint_2026_12_07"]["price_downloads"]==0
assert a["price_recovery"]["matched_price_and_volume_periods"]==7
expected={"2025-Q1":[26000,4466657912,87074577,"1.33"],"2025-Q2":[21300,5136656599,87210629,"1.25"],"2025-Q3":[25500,5136656599,91415500,"1.43"],"2025-Q4":[24000,5136656599,94519719,"1.3"],"2026-Q1":[23550,5136656599,98751052,"1.22"],"2026-Q2":[22650,5804421957,99314518,"1.32"],"2026-Q3":[21100,5804421957,104013132,"1.18"]}
for q in rows:
    p=next(p for p in a["periods"] if p["period"]==q["period"])
    price,shares,equity,pb=expected[q["period"]]
    v=p.get("equity_visual") or p["equity_cross_source"]
    assert q["unit"]=="triệu VND" and "hợp nhất" in q["report_type"]
    assert q["total_assets"]-q["total_liabilities"]==q["equity"]==equity==v["equity"]
    assert sum(v[k] for k in ("capital","premium","other_capital","funds","fx","retained"))==equity
    assert abs(D(shares*10000)/1000000-v["capital"]-v["other_capital"])<=D(".5")
    assert q["non_controlling_interest_equity"]==q["bank_non_controlling_equity"]==p["nci_million_vnd"]==0
    if q["period"]=="2026-Q1":
        assert not v["visual_reviewed"] and len(v["sources"])==2 and v["nci_line_blank"]
        assert p["status"]=="cross_source_exact_accepted_for_pb_original_visual_pending"
    else:
        assert v["visual_reviewed"] and v["nci_line_absent"]
    s=p["price_evidence"]["sources"]
    x,y=s["vndirect"]["row"],s["cafef"]["row"]
    assert p["price_evidence"]["exact_match"] and x["code"]==y["Symbol"]=="ACB"
    assert x["close"]==y["GiaDongCua"] and x["nmVolume"]==y["KhoiLuongKhopLenh"]
    assert x["close"]*1000==price==q["price"]
    assert shares==q["shares_outstanding"]==p["ordinary_shares"]
    assert q["parent_equity"]==equity
    assert abs(q["bvps"]-D(equity*1000000)/shares)<D(".000001")
    assert q["market_cap"]==D(price*shares)/1000000
    assert q["pb"]==D(pb)==(D(price*shares)/(equity*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)
    m=q["source_validation"]["pb_basis"]
    assert m["parent_equity_million_vnd"]==equity and m["ordinary_shares_outstanding"]==shares and m["nci_million_vnd"]==0
    assert q["roa"] is not None and q["roe"] is not None
print("PASS ACB seven historical P/B, zero network, exact equity and explicit Q1 source exception")
