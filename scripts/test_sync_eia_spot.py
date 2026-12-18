import copy
import unittest
from datetime import date, timedelta
from sync_eia_spot import parse_history, prepare, SOURCES

TODAY = date(2026,12,18)
def fixture():
    rows = ["<tr><th>Week Of</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th></tr>"]
    start=date(2026,6,1)
    while start<=TODAY:
        end=start+timedelta(days=4)
        label=start.strftime("%Y %b-")+str(start.day)+" to "+end.strftime("%b-")+str(end.day)
        rows.append("<tr><td>"+label+"</td><td>1</td><td></td><td>3</td><td>4</td><td>5</td></tr>")
        start+=timedelta(days=7)
    return "<h1>Test title</h1><table>"+"".join(rows)+"</table>"

def snapshot():
    return {"data":[{"id":key,"unit":unit,"priceType":"spot_daily","isRealtime":False,"date":"2026-12-14","value":1,"observations":[{"date":"2026-12-14","value":1}]} for key,(_,_,unit) in SOURCES.items()]+[{"id":"unchanged"}]}

class Tests(unittest.TestCase):
    def test_missing_tuesday_preserved_and_idempotent(self):
        points=parse_history(fixture(),"Test title",TODAY)
        self.assertNotIn("2026-12-15",points)
        self.assertEqual(points["2026-12-16"],3)
        data=snapshot()
        result=prepare(data,{k:points for k in SOURCES},TODAY)
        self.assertEqual(result["data"][0]["date"],"2026-12-18")
        self.assertEqual(result["data"][-1],{"id":"unchanged"})
        self.assertEqual(prepare(copy.deepcopy(result),{k:points for k in SOURCES},TODAY),result)
    def test_conflict_rejected(self):
        points=parse_history(fixture(),"Test title",TODAY)
        points["2026-12-14"]=9
        with self.assertRaises(ValueError):
            prepare(snapshot(),{k:points for k in SOURCES},TODAY)
    def test_invalid_html(self):
        with self.assertRaises(ValueError):
            parse_history("<html>blocked</html>","Test title",TODAY)
    def test_wrong_title(self):
        with self.assertRaises(ValueError):
            parse_history(fixture(),"Wrong title",TODAY)
    def test_future(self):
        with self.assertRaises(ValueError):
            parse_history(fixture(),"Test title",date(2026,12,17))

if __name__=="__main__":
    unittest.main()
