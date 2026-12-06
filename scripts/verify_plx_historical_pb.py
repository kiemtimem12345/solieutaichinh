"""PLX historical P/B, exact parent equity and treasury disposal."""
import json
from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
rows=json.loads(Path("data/financials-PLX.json").read_text(),parse_float=D)["items"]
a=json.loads(Path("reports/source-audits/PLX-2025Q1-2026Q3-pb-parent-equity.json").read_text(),parse_float=D)
assert a["status"]=="source_verified_all_seven_periods"
assert a["source_recovery"]["local_sha256_verified"] and a["source_recovery"]["visual_reviewed"]
t=a["treasury_share_issue"]
assert t["signed_sale_report_visually_verified"] and t["sale_completion"]=="2026-09-16"
assert t["issued_shares"]==1293878081 and t["treasury_before_sale"]==t["sold_shares"]==23285846 and t["treasury_after_sale"]==0
assert t["outstanding_before_sale"]==1270592235
expected={"2025-Q1":"1.92","2025-Q2":"1.89","2025-Q3":"1.69","2025-Q4":"1.72","2026-Q1":"2.02","2026-Q2":"1.82","2026-Q3":"1.65"}
assert len([r for r in rows if "hợp nhất" in r["report_type"]])==7
for q in rows:
    if "hợp nhất" not in q["report_type"]:
        assert q.get("pb") is None
        continue
    e=next(x for x in a["periods"] if x["period"]==q["period"])
    m=q["source_validation"]["pb_basis"]
    assert e["visual_reviewed"] and m["scope"]=="consolidated" and m["audit"]=="reports/source-audits/PLX-2025Q1-2026Q3-pb-parent-equity.json"
    assert D(e["group_equity_vnd"])==q["equity"]*1000000
    assert D(e["nci_vnd"])==q["non_controlling_interest_equity"]*1000000
    eq=q["equity"]-q["non_controlling_interest_equity"]
    assert eq==q["parent_equity"]==D(e["parent_equity_vnd"])/1000000==m["parent_equity_million_vnd"]
    if q["period"]=="2025-Q4":
        assert D(e["nci_vnd"])==D("3345507957858")
        assert e["source_pdf_sha256"]==q["source_validation"]["original_first_issued_signed_pdf_sha256"]
    treasury=0 if q["period"]=="2026-Q3" else t["treasury_before_sale"]
    assert treasury==e["treasury_shares"]==m["treasury_shares"]
    assert e["issued_shares"]==m["issued_ordinary_shares"]==t["issued_shares"]
    assert D(e["ordinary_capital_vnd"])==e["issued_shares"]*10000 and e["preferred_capital_vnd"]=="0"
    assert D(e["treasury_carrying_value_vnd"])==(0 if not treasury else D("-232858460000"))
    shares=t["issued_shares"]-treasury
    assert shares==e["shares"]==q["shares_outstanding"]==m["ordinary_shares_outstanding"]
    p=e["price_evidence"]
    assert p["exact_match"] and p["date"]==m["price_date"]
    v,c=p["sources"]["vndirect"],p["sources"]["cafef"]
    assert v["row"]["code"]==c["row"]["Symbol"]=="PLX"
    assert v["raw_thousand_vnd"]*1000==c["raw_thousand_vnd"]*1000==q["price"]==e["price_vnd"]
    assert v["volume"]==c["volume"]
    assert abs(q["bvps"]-eq*1000000/shares)<D("0.000001")
    assert q["market_cap"]==D(q["price"]*shares)/1000000
    assert q["pb"]==(D(q["price"]*shares)/(eq*1000000)).quantize(D(".01"),rounding=ROUND_HALF_UP)==D(expected[q["period"]])
print("PASS PLX seven P/B, treasury stock excluded until disposal, original-vintage NCI and separate scope")
