import copy
from datetime import datetime
from daily_retail_market import VN,stage,validate
now=datetime(2026,12,23,18,tzinfo=VN)
row={"id":"test-gold","market":"gold_domestic","brand":"SJC","product":"Vàng miếng","region":"TP.HCM","unit":"VND/lượng","source":"SJC","sourceUrl":"https://www.sjc.com.vn/gia-vang-online","evidenceLocator":"synthetic test only","sourceKind":"issuer_public_quote","period":"day","date":"2026-12-23","observedAt":"2026-12-23T09:00:00+07:00","reviewedOn":"2026-12-23","isRealtime":False,"buy":100000000,"sell":105000000}
doc={"data":[{"id":"old","value":123}]}
new,n=stage(doc,[row],now);assert n==1 and new["data"]==doc["data"] and "retailQuotes" not in doc
assert stage(new,[row],now)[1]==0
second={**row,"observedAt":"2026-12-23T12:00:00+07:00","buy":101000000}
more,n=stage(new,[second],now);assert n==1 and len(more["retailQuotes"])==2
for bad in ({**row,"sell":99000000},{**row,"unit":"VND/chỉ"},{**row,"observedAt":"2026-12-23T19:00:00+07:00"},{**row,"sourceUrl":"https://unapproved.invalid/"},{**row,"isRealtime":True}):
    try:validate([bad],now)
    except ValueError:pass
    else:raise AssertionError("accepted invalid row")
for bad in ({**row,"buy":100000001},{**second,"region":"Hà Nội"}):
    try:stage(new,[bad],now)
    except ValueError:pass
    else:raise AssertionError("accepted conflict")
print("PASS retail append, provenance, atomic buy/sell, valid time, units and no-op")
