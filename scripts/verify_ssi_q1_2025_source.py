from pathlib import Path
from decimal import Decimal as D, ROUND_HALF_UP
import json
a=json.loads(Path("reports/source-audits/SSI-2025Q1-consolidated-exact-vnd.json").read_text(),parse_float=D)
q=a["exact_vnd"]; o=a["opening_exact_vnd"]; s=a["shares"]
r=json.loads(Path("data/financials-SSI.json").read_text(),parse_float=D)["items"][0]
assert r["period"]=="2025-Q1" and r["unit"]=="triệu VND"
assert len(a["checks"])==24 and all(v==0 for v in a["checks"].values())
for k,v in q.items():
    assert D(r[k])*1000000==v,k
    assert k in r["financial_line_items_manually_verified_fields"],k
assert q["total_assets"]==q["total_liabilities"]+q["equity"]
assert q["net_profit"]==q["pretax_profit"]-q["income_tax"]==q["net_profit_attributable"]+q["net_profit_noncontrolling"]
assert q["operating_cash_flow"]+q["investing_cash_flow"]+q["financing_cash_flow"]==q["net_cash_change"]
assert q["cash_beginning"]+q["net_cash_change"]==q["cash_ending"]==q["cash_and_equivalents"]
assert s["issued"]-s["treasury"]==r["shares_outstanding"]
assert r["roa"]== (D(q["net_profit"])*800/(o["total_assets"]+q["total_assets"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r["roe"]== (D(q["net_profit"])*800/(o["equity"]+q["equity"])).quantize(D(".01"),rounding=ROUND_HALF_UP)
assert r["pb"] is not None
assert "foreign_exchange_effect" not in r and "broker_customer_deposits" not in r
assert r["revenue"]==D("2159272.711993")
print("PASS SSI Q1 2025 original, 24 exact VND checks, shares, ROA/ROE, no extra FX")
