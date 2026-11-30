"""Historical P/B: period-end price, actual ordinary shares and parent equity."""
import json
from decimal import Decimal
from pathlib import Path
rows=json.loads(Path("data/financials-VCB.json").read_text(),parse_float=Decimal)["items"]
expected={
"2025-Q1":(64000,8355675094,204941834,101952,Decimal("2.61")),
"2025-Q2":(57000,8355675094,213749422,107351,Decimal("2.23")),
"2025-Q3":(62000,8355675094,222791545,112712,Decimal("2.33")),
"2025-Q4":(57500,8355675094,227535876,71521,Decimal("2.11")),
"2026-Q1":(58100,8355675094,234031329,76614,Decimal("2.08")),
"2026-Q2":(62200,8355675094,248490506,85009,Decimal("2.09")),
"2026-Q3":(58000,8355675094,253761146,92442,Decimal("1.91")),
}
assert len(rows)==7 and {x["period"] for x in rows}==set(expected)
for q in rows:
 p,n,e,i,pb=expected[q["period"]]
 assert (q["price"],q["shares_outstanding"],q["equity"],q["bank_non_controlling_equity"],q["pb"])==(p,n,e,i,pb)
 assert q["unit"]=="triệu VND"
 b=Decimal(e-i)*1000000/n
 assert abs(q["bvps"]-b)<Decimal("0.000001")
 assert (Decimal(p)/b).quantize(Decimal("0.01"))==pb
 assert abs(q["market_cap"]-Decimal(p*n)/1000000)<Decimal("0.000001")
 m=q["source_validation"]["pb_basis"]
 assert m["ordinary_shares_outstanding"]==n and m["parent_equity_million_vnd"]==e-i and m["price_unadjusted_vnd"]==p
 assert m["price_source"].startswith(("https://web.stockbiz.vn/Stocks/VCB/LookupQuote.aspx?Date=", "https://pinetree.vn/en/post/"))
 assert q["bank_capital_share"]==round(n*10000/1000000)
 assert "hợp nhất" in q["report_type"].lower()
 assert m["shares_source"].startswith("https://")
print("PASS VCB seven historical P/B observations: price, shares, equity excluding NCI, BVPS and market cap.")
