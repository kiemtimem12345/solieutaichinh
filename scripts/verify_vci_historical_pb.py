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
for period in ("2026-Q1",):
    q=rows[period]
    assert q.get("pb") is None and q.get("shares_outstanding") is None
q=rows["2026-Q1"]
assert "pb_ex_right_candidate" not in q["source_validation"]
pending=q["source_validation"]["pb_ex_right_pending"]
assert pending["production_eligible"] is False
audit=json.loads(Path(pending["audit"]).read_text(),parse_float=Decimal)
assert audit["production_eligible"] is False and audit["period"]=="2026-Q1"
m=audit["candidate"]
assert m["pre_issue_shares"]+m["additional_shares_distributed"]==m["pro_forma_shares"]==1147631925
assert (Decimal(m["price_unadjusted_vnd"])*m["pro_forma_shares"]/(q["equity"]*1000000)).quantize(Decimal(".01"))==m["pro_forma_pb"]==Decimal("1.77")
assert m["status"]=="pro_forma_only_not_canonical_until_signed_q1_share_note_verified"
print("PASS VCI six verified P/B and one quarantined period; pro forma only")
