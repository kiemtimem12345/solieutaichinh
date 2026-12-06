import json
from decimal import Decimal
from pathlib import Path
rows={q["period"]:q for q in json.loads(Path("data/financials-VCI.json").read_text(),parse_float=Decimal)["items"]}
expected={
"2025-Q1":(38300,718099480,"2.19"),
"2025-Q2":(35750,718099480,"2.06"),
"2025-Q3":(43450,722600000,"2.48"),
"2025-Q4":(35300,850100000,"1.67"),
"2026-Q2":(24350,1147631925,"1.63"),
"2026-Q3":(19350,1152231925,"1.32"),
}
assert len(rows)==7
for period,(price,shares,pb) in expected.items():
    q=rows[period]
    assert q["unit"]=="triệu VND" and "không có công ty con" in q["report_type"]
    assert (q["price"],q["shares_outstanding"],q["pb"])==(price,shares,Decimal(pb))
    bv=q["equity"]*1000000/shares
    assert abs(q["bvps"]-bv)<Decimal("0.000001")
    assert (Decimal(price)/bv).quantize(Decimal(".01"))==Decimal(pb)
    assert abs(q["market_cap"]-Decimal(price*shares)/1000000)<Decimal("0.000001")
    m=q["source_validation"]["pb_basis"]
    assert m["ordinary_shares_outstanding"]==shares and m["parent_equity_million_vnd"]==q["equity"]
    assert m["price_unadjusted_vnd"]==price
    assert m["price_source"].startswith("https://") and m["shares_source"].startswith("https://")
# Ex-right price and reported share count are not interchangeable.
q=rows["2026-Q1"]
m=q["source_validation"]["pb_basis"]
audit=json.loads(Path(m["audit"]).read_text(),parse_float=Decimal)
assert audit["production_eligible"] is True and audit["status"]=="source_verified_post_right_valuation"
assert all(audit["source_evidence"][k]["visual_reviewed"] for k in ("q1_note_vi","q1_note_en","allocation"))
assert audit["visual_evidence"]["zip_sha256_verified_locally"] is True
assert m["basis_type"]=="post_entitlement_issuer_confirmed_allocation"
assert q["shares_outstanding"]==m["reported_ordinary_shares_outstanding"]==850100000
assert q["valuation_shares_outstanding"]==m["valuation_shares_outstanding"]==1147631925
assert q["shares_outstanding"]+297531925==q["valuation_shares_outstanding"]
assert q["price"]==26700 and q["equity"]==Decimal("17319426.802265")
assert m["parent_equity_million_vnd"]==q["equity"]
assert m["price_unadjusted_vnd"]==q["price"]
assert m["price_source"].startswith("https://") and m["shares_source"].startswith("https://")
assert m["ex_right_date"]=="2026-03-26" and m["allocation_date"]=="2026-03-27"
bv=q["equity"]*1000000/q["valuation_shares_outstanding"]
assert abs(q["bvps_post_right_vnd"]-bv)<Decimal("0.000001")
assert (Decimal(q["price"])/bv).quantize(Decimal(".01"))==q["pb"]==Decimal("1.77")
assert (Decimal(q["price"])*q["shares_outstanding"]/(q["equity"]*1000000)).quantize(Decimal(".01"))!=q["pb"]
assert q["market_cap_post_right_million_vnd"]==Decimal("30641772.3975")
assert q["market_cap_post_right_million_vnd"]==Decimal(q["price"]*q["valuation_shares_outstanding"])/1000000
assert q.get("market_cap") is None and q.get("bvps") is None
assert "pb_ex_right_pending" not in q["source_validation"]
print("PASS VCI seven P/B periods; Q1 2026 post-right basis explicit and reported shares preserved")
