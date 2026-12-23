import json
from datetime import date, datetime
from zoneinfo import ZoneInfo
from sync_stock_quotes import parse_response, verified, validate_snapshot, trading_cutoff, source_url
d=date(2026,12,18)
v={"data":[{"code":"MBB","floor":"HOSE","date":"2026-12-18","close":17.75,"adClose":12.5,"open":18.15,"high":18.2,"low":17.75}]}
c={"Data":{"Data":[{"Symbol":"MBB","Ngay":"18/12/2026","GiaDongCua":17.75,"GiaDieuChinh":12.5,"GiaMoCua":18.15,"GiaCaoNhat":18.2,"GiaThapNhat":17.75}]}}
a=parse_response(json.dumps(v),"MBB","vndirect",d)
b=parse_response(json.dumps(c),"MBB","cafef",d)
src=lambda p,r:{"provider":p,"url":source_url("MBB",p,d),"sha256":"a"*64,"quotes":r}
out=verified("MBB",[src("vndirect",a),src("cafef",b)],d)
assert out["close_vnd"]==17750
assert validate_snapshot({"schema_version":1,"quotes":{"MBB":out}},["MBB"],d)
assert trading_cutoff(datetime(2026,12,19,14,tzinfo=ZoneInfo("Asia/Ho_Chi_Minh")))==d
assert verified("MBB",[src("vndirect",a),src("cafef",{"2026-12-17":b[d.isoformat()]})],d) is None
assert verified("MBB",[src("vndirect",a),src("cafef",{d.isoformat():{"close_vnd":17800}})],d) is None
try:parse_response(json.dumps(v),"VCB","vndirect",d)
except ValueError:pass
else:raise AssertionError("wrong symbol accepted")
assert parse_response(json.dumps(v),"MBB","vndirect",date(2026,12,17))=={}
print("PASS daily quote cutoff, symbol/date, unadjusted price, independent source and conflict gates")


# Same-response two-source verification of the immediately preceding session.
a["2026-12-17"]={"close_vnd":18100};b["2026-12-17"]={"close_vnd":18100}
rich=verified("MBB",[src("vndirect",a),src("cafef",b)],d)
assert rich["previous_date"]=="2026-12-17" and rich["change_vnd"]==-350 and rich["change_pct"]==round(-350/18100*100,4)
assert rich["open_vnd"]==18150 and rich["high_vnd"]==18200 and rich["low_vnd"]==17750
assert validate_snapshot({"schema_version":1,"quotes":{"MBB":rich}},["MBB"],d)
b["2026-12-17"]["close_vnd"]=18200
assert "change_pct" not in verified("MBB",[src("vndirect",a),src("cafef",b)],d)
for key in ("change_pct","previous_close_vnd","high_vnd"):
    broken={**rich,key:1}
    try:validate_snapshot({"schema_version":1,"quotes":{"MBB":broken}},["MBB"],d)
    except ValueError:pass
    else:raise AssertionError("invalid enrichment accepted: "+key)
print("PASS verified OHLC, prior session, mismatch and arithmetic gates")
