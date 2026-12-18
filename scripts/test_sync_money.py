import copy
import json
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from sync_money import *

NOW=datetime(2026,12,19,5,0,tzinfo=timezone.utc)
def fixture():
    codes=sorted(CURRENCIES)
    return '<table><tr><td>Hiệu lực từ: Ngày 19-12-2026</td><td>Tỷ giá bình quân liên Ngân hàng 25.725 VND/USD</td></tr><tr><th>TỶ GIÁ MUA</th><th>TỶ GIÁ BÁN</th></tr><tr><th>Tiền mặt</th><th>Chuyển khoản</th><th>Chuyển khoản</th><th>Tiền mặt</th></tr>'+''.join('<tr><td>Name</td><td>'+c+'</td><td>25.900</td><td>25.970</td><td>26.330</td><td>26.430</td></tr>' for c in codes)+'</table>'
def snapshots():
    row={"category":"omo-buy-total","name":"Tổng trúng thầu mua OMO (bơm tiền)","unit":"Tỷ đồng","date":"2026-12-18","value":3,"observations":[{"date":"2026-12-18","value":3}]}
    return {"category-data.json":{"data":[row]},"financial-rates.json":{"data":[]},"currency-rates.json":{"sourceName":"Ngân hàng TMCP Quốc Dân (NCB)","sourceUrl":NCB,"effectiveDate":"2026-12-18","data":[{"code":c,"vndPerUnit":100,"effectiveDate":"2026-12-18"} for c in sorted(CURRENCIES)],"usdHistory":[{"date":"2026-12-18","value":100}]},"omo-latest.json":{"data":[{"category":"omo-buy-total","date":"2026-12-18","value":3}]},"policy-rates.json":{"data":[]},"credit-growth.json":{"data":[]}}
class Tests(unittest.TestCase):
    def test_ncb_columns_and_units(self):
        day,p,c=parse_ncb(fixture(),NOW.date())
        self.assertEqual(day,"2026-12-19")
        self.assertEqual(p["USD"],26330)
        self.assertEqual(c,25725)
        self.assertEqual(vn_number("166,97"),166.97)
        data=snapshots(); before=copy.deepcopy(data)
        apply_ncb(data,(day,p,c),NOW)
        self.assertEqual(data["currency-rates.json"]["effectiveDate"],day)
        for key in FILES:
            if key!="currency-rates.json": self.assertEqual(data[key],before[key])
        again=copy.deepcopy(data); apply_ncb(data,(day,p,c),NOW)
        self.assertEqual(data,again)
    def test_bad_html(self):
        for html in [fixture().replace("TỶ GIÁ BÁN","unknown"),fixture().replace("<td>JPY</td>","<td>XXX</td>"),fixture().replace("19-12-2026","20-12-2026")]:
            with self.assertRaises(ValueError): parse_ncb(html,NOW.date())
    def test_observation_and_conflict(self):
        data=snapshots(); before=copy.deepcopy(data)
        row=next(r for r in data["category-data.json"]["data"] if r["category"]=="omo-buy-total")
        e={"series":row["category"],"name":row["name"],"unit":row["unit"],"date":"2026-12-19","value":0,"published_at":"2026-12-19","source":"NHNN","url":"https://www.sbv.gov.vn/"}
        f={"schema_version":"money-feed-v1","observations":[e]}
        apply_feed(data,f,NOW,SOURCE_HOSTS)
        self.assertEqual(data["omo-latest.json"]["data"][0]["date"],"2026-12-19")
        self.assertEqual(data["omo-latest.json"]["data"][0]["value"],0)
        for key in FILES:
            if key not in {"category-data.json","omo-latest.json"}: self.assertEqual(data[key],before[key])
        copy1=copy.deepcopy(data); apply_feed(data,f,NOW,SOURCE_HOSTS)
        self.assertEqual(data,copy1)
        for extra in [{"value":1},{"date":"2026-12-20"},{"unit":"VND"},{"url":"https://unapproved.example/"},{"value":None}]:
            with self.assertRaises(ValueError): apply_feed(copy.deepcopy(data),dict(f,observations=[dict(e,**extra)]),NOW,SOURCE_HOSTS)
if __name__=="__main__": unittest.main()
