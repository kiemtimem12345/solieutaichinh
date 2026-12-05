import json
from decimal import Decimal as D
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):
    return json.loads((ROOT/p).read_text(encoding="utf-8"),parse_float=D)
l=load("reports/source-audits/NVL-2026Q3-targeted-detail.json")
q,h,c=(l[k] for k in ("q3_nine_month_exact_vnd","h1_reviewed_exact_vnd","q3_quarter_exact_vnd"))
rows=load("data/financials-NVL.json")["items"]
row=rows[-1]
assert row["period"]=="2026-Q3" and len(rows)==7
assert row["source_validation"]["source_scope"]=="consolidated"
assert l["source_worker_verified_pinned_hashes"] is True
assert row["source_validation"]["original_quarter_sha256"]==l["sources"]["q3"]["sha256"]
assert q["cash_beginning"]==h["cash_beginning"]
for x in (q,h,c):
    for group,total in (("pre","cash_operating_before_wc"),("cfo","operating_cash_flow"),("cfi","investing_cash_flow"),("cff","financing_cash_flow")):
        assert sum(x[k] for k in l["groups"][group])==x[total]
    assert sum(x[k] for k in ("operating_cash_flow","investing_cash_flow","financing_cash_flow"))==x["net_cash_change"]
    assert x["cash_beginning"]+x["net_cash_change"]+x["foreign_exchange_effect"]==x["cash_ending"]
assert c["cash_beginning"]==h["cash_ending"] and c["cash_ending"]==q["cash_ending"]
for k in c:
    if k not in ("cash_beginning","cash_ending"):
        assert c[k]==q[k]-h[k],k
for source,ytd in ((q,True),(c,False)):
    for k,v in source.items():
        field=("cash_beginning_reported_ytd" if k=="cash_beginning" else k+"_ytd") if ytd else k
        assert row[field]*1000000==v,field
        assert field in row["financial_line_items_manually_verified_fields"],field
assert row["cost_of_goods_sold"]<0
assert row["revenue"]+row["cost_of_goods_sold"]==row["gross_profit"]
assert row["cash_and_equivalents"]==row["cash_ending"]
basis=l["h1_ratio_basis_vnd"]
for k,avg,ratio in (("total_assets","average_total_assets","roa"),("equity","average_equity","roe")):
    assert row[avg]*2000000==basis[k]+row[k]*1000000
    assert abs(row[ratio]-row["net_profit"]*400/row[avg])<D("0.000000001")
assert len(l["checks"])==22 and all(v==0 for v in l["checks"].values())
print("PASS NVL Q3 targeted B03: 22 zero VND identities, 64 exact quarter/YTD fields, reviewed H1 ratio basis and signed expense preserved")
