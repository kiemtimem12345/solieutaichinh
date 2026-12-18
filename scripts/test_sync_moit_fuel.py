import unittest
from datetime import date
from sync_moit_fuel import *
FIX="<h2>3.2. Giá bán xăng dầu</h2><p>Xăng E5RON92: không cao hơn 17.342 đồng/lít</p><p>Xăng E10RON95-III: không cao hơn 18.044 đồng/lít</p><p>Dầu điêzen 0.05S: không cao hơn 22.188 đồng/lít</p><p>Dầu madút 180CST 3.5S: không cao hơn 17.408 đồng/kg</p><h2>4. Thời gian thực hiện</h2><p>Áp dụng từ 15 giờ 00’ ngày 17 tháng 12 năm 2026.</p>"
TODAY=date(2026,12,18)
class Tests(unittest.TestCase):
    def test_exact(self):
        day,values=parse_release(FIX,TODAY)
        self.assertEqual(day,"2026-12-17");self.assertEqual(values["moit-e10ron95"],18044);self.assertEqual(values["moit-mazut180"],17408)
        old={"data":[{"id":k,"date":"2026-12-10","value":10000,"unit":"VND/kg" if k=="moit-mazut180" else "VND/lít","priceType":"regulated_ceiling","isRealtime":False,"observations":[{"date":"2026-12-10","value":10000}]} for k in RULES]+[{"id":"keep"}]}
        out=apply(old,day,values,SEED)
        self.assertEqual(out["data"][-1],old["data"][-1]);self.assertEqual(apply(out,day,values,SEED),out)
        self.assertEqual(old["data"][0]["date"],"2026-12-10")
        with self.assertRaises(ValueError):apply(out,day,dict(values,**{"moit-e10ron95":18045}),SEED)
    def test_reject(self):
        for bad in [FIX.replace("17 tháng","19 tháng"),FIX.replace("17.408 đồng/kg","17.408 đồng/lít"),FIX.replace("không cao hơn","giảm"),FIX.replace("3.2.","3.3.")]:
            with self.assertRaises(ValueError):parse_release(bad,TODAY)
    def test_discover(self):
        self.assertEqual(discover('<a href="/tin-tuc/x.html">Điều hành giá xăng dầu</a><a href="https://evil.example/tin-tuc/y.html">Điều hành giá xăng dầu</a>'),[BASE+"/tin-tuc/x.html"])
if __name__=="__main__":unittest.main()
