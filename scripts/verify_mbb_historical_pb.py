"""Historical P/B: period-end price, actual ordinary shares and parent equity."""
import json
from decimal import Decimal
from pathlib import Path
rows=json.loads(Path("data/financials-MBB.json").read_text(),parse_float=Decimal)["items"]
expected={
"2025-Q1":(24100,6102272659,123676548,5093259,Decimal("1.24")),
"2025-Q2":(25800,6102272659,127803650,5160293,Decimal("1.28")),
"2025-Q3":(26200,8054999909,133090745,5643204,Decimal("1.66")),
"2025-Q4":(25300,8054999909,142022525,5886495,Decimal("1.50")),
"2026-Q1":(26450,8054999909,149745325,6161107,Decimal("1.48")),
"2026-Q2":(25200,8054999909,156762644,7425661,Decimal("1.36")),
"2026-Q3":(19650,10068749885,164141608,7124845,Decimal("1.26")),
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
 assert m["price_source"].startswith("https://web.stockbiz.vn/Stocks/MBB/LookupQuote.aspx?Date=")
 assert m["shares_source"].startswith("https://")
print("PASS MBB seven historical P/B observations: price, shares, equity excluding NCI, BVPS and market cap.")
