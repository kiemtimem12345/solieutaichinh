"""Offline checks of the two-source candle contract and published observations."""
import json
from datetime import date, datetime
from pathlib import Path
from sync_stock_ohlcv import FIRST, VN, parse, reconcile, trading_cutoff, validate

day = date(2026, 1, 5)
a = parse(json.dumps({"data":[dict(code="MBB",floor="HOSE",date=day.isoformat(),
    open=20,high=22,low=19,close=21,nmVolume=100,ptVolume=900)]}),"MBB","vndirect",FIRST,day)[0]
b = parse(json.dumps({"Data":{"Data":[dict(Symbol="MBB",Ngay="05/01/2026",
    GiaMoCua=20,GiaCaoNhat=22,GiaThapNhat=19,GiaDongCua=21,
    GiaDieuChinh=18,KhoiLuongKhopLenh=100)]}}),"MBB","cafef",FIRST,day)[0]
assert reconcile(a,b)==[dict(date=day.isoformat(),open=20000,high=22000,low=19000,close=21000,volume=100)]
b[day.isoformat()][4]=99
assert reconcile(a,b)[0]["volume"] is None
b[day.isoformat()][3]=20500
assert not reconcile(a,b)
assert not reconcile(a,{})

quotes=json.loads(Path("data/stock-quotes.json").read_text())["quotes"]
root=Path("data/ohlcv")
assert len(quotes)==32 and set(quotes)=={p.stem for p in root.glob("*.json")}
end=trading_cutoff(datetime.now(VN))
total=vol=0
for symbol,q in quotes.items():
    doc=validate(json.loads((root/(symbol+".json")).read_text()),symbol,end)
    assert doc["bars"]
    for bar in doc["bars"]:
        total+=1
        vol+=bar["volume"] is not None
        for provider in ("vndirect","cafef"):
            assert any(e["provider"]==provider and e["rows"] and e["first"]<=bar["date"]<=e["last"]
                       for e in doc["evidence"]), (symbol,bar["date"],provider)
        if bar["date"]==q["date"]:
            for k in ("open","high","low","close"):
                if q.get(k+"_vnd") is not None:
                    assert bar[k]==q[k+"_vnd"], (symbol,k)
print(f"PASS: 32 symbols, {total} OHLC, {vol} matched volumes")
