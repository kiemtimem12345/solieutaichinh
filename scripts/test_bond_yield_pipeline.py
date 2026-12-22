"""End-to-end tests: synthetic approvals only; no network and no production write."""
import csv
import importlib.util
import json
import subprocess
import sys
from datetime import date
from pathlib import Path
import tempfile

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("merge",ROOT/"scripts"/"merge-bond-yields.py")
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
current=json.loads((ROOT/"data"/"category-data.json").read_text())
if current.get("bond_yield_history"):
    assert m.norm.normalize(current["bond_yield_history"])==current["bond_yield_history"],"Unapproved or non-canonical production history"
with tempfile.TemporaryDirectory() as d:
    raw=Path(d)/"table.txt"
    raw.write_text("VBMA G-BOND YIELD\nTenor 1Y 2Y 3Y 5Y 7Y 10Y 15Y 20Y 30Y\n3/1/2025 1.01% 1.02% 1.03% 1.05% 1.07% 1.10% 1.15% 1.20% 1.30%\nWoW (bps)\n")
    staged=subprocess.check_output([sys.executable,str(ROOT/"scripts/import-vbma-yields.py"),str(raw),"https://vbma.org.vn/synthetic-test"],text=True)
    rows=list(csv.DictReader(staged.splitlines()))
    assert len(rows)==9
    fixture=Path(d)/"staged.csv"
    fixture.write_text(staged)
    denied=subprocess.run([sys.executable,str(ROOT/"scripts/normalize-bond-yields.py"),str(fixture)],capture_output=True,text=True)
    assert denied.returncode!=0 and "Publication permission not documented" in denied.stderr and not denied.stdout
    for r in rows:r.update(reuse_status="approved",permission_reference="synthetic test only")
    # Approval on a CSV cannot bypass the checked-in source approval.
    try:
        m.merge(current,rows)
    except ValueError:
        pass
    else:
        raise AssertionError("Self-declared approval accepted")
    reg={"vbma":{"method":"vbma_outright_weekly","hosts":["vbma.org.vn"],"tenor_months":sorted(m.norm.METHOD_TENORS["vbma_outright_weekly"]),"approved":True,"permission_reference":"synthetic test only"}}
    synthetic={"data":[{"category":"unrelated","observations":[{"value":1}]}],"updated_at":"2025-01-03"}
    initial=m.merge(synthetic,rows+rows,today=date(2026,12,20),registry=reg)
    assert initial["data"]==synthetic["data"] and initial["updated_at"]==synthetic["updated_at"]
    assert len(initial["bond_yield_history"])==9
    assert {r["tenor_months"]:r["yield_pct"] for r in initial["bond_yield_history"]}=={12:1.01,24:1.02,36:1.03,60:1.05,84:1.07,120:1.10,180:1.15,240:1.20,360:1.30}
    assert m.merge(initial,rows,today=date(2026,12,20),registry=reg)==initial
    try:
        m.merge(initial,[dict(rows[0],yield_pct="9")],today=date(2026,12,20),registry=reg)
    except ValueError:
        pass
    else:
        raise AssertionError("Revision silently overwrote historical record")
    assert m.report(initial)["vbma_outright_weekly"]["missing_tenor_months"]==[]
print("PASS: approved registry, staging denial, 9 tenors, deterministic incremental merge, no unrelated data changes")

# VIRA staged data stays pending and uses an independent method from VBMA.
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/"weekly.txt"
    p.write_text("Lãi suất trúng thầu 10Y 8,88%. Chốt phiên 03/01, lợi suất TPCP giao dịch quanh 1Y 1,11%; 2Y 1.22%; 3Y 1,33%; 5Y 1,55%; 7Y 1,77%; 10Y 2,10%; 15Y 2,15%; 30Y 2,30%.",encoding="utf-8")
    url="https://vira.org.vn/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/Tong-hop-Kinh-te-Tai-chinh-tuan-30-12-03-01-2025-.html"
    result=subprocess.check_output([sys.executable,str(ROOT/"scripts/import-vira-yields.py"),str(p),url],text=True)
    vr=list(csv.DictReader(result.splitlines()))
    assert len(vr)==8
    assert all(r["reuse_status"]=="pending" and r["method"]=="vira_secondary_weekly" for r in vr)
    for r in vr:r.update(reuse_status="approved",permission_reference="synthetic test only")
    try:
        m.merge(current,vr)
    except ValueError as exc:
        assert "Publication permission not documented" in str(exc)
    else:
        raise AssertionError("Pending VIRA source released")
    reg=m.norm.load_registry()
    reg["vira"]=dict(reg["vira"],approved=True,permission_reference="synthetic test only")
    test_snapshot={"data":[{"category":"unrelated"}]}
    v=m.merge(test_snapshot,vr+vr,date(2026,12,20),reg)
    assert v["data"]==test_snapshot["data"]
    assert len(v["bond_yield_history"])==8
    assert m.report(v)["vira_secondary_weekly"]["missing_tenor_months"]==[240]
    assert m.report(v)["vbma_outright_weekly"]["observations"]==0
    assert m.merge(v,vr,date(2026,12,20),reg)==v
    for change in [dict(source_url="https://vira.org.vn/tin/Ban-tin-Kinh-te-Tai-chinh-ngay/test.html"),
                   dict(source_url="https://vira.org.vn.evil.invalid/test"),
                   dict(source_id="vbma"),
                   dict(reuse_status="pending"),dict(yield_pct="2.99")]:
        try:
            m.merge(v,[dict(vr[0],**change)],date(2026,12,20),reg)
        except ValueError:
            continue
        raise AssertionError("Incorrect VIRA record accepted: "+str(change))
print("PASS: VIRA staging, approval gate, 8 explicit synthetic tenors, missing 20Y, inactive other methods, no overwrite")


# Bound each manual excerpt to its precise dates, values, and capture provenance.
e=json.loads((ROOT/"config/bond-yield-public-sample-20261220.json").read_text())
source=m.norm.load_registry()["dulieukinhte"]
today=m.norm.vietnam_today()
assert source["approved"] is True and source["automated_access_approved"] is False
assert len(e["date_columns_desc"])==31 and len(set(e["date_columns_desc"]))==31
expected=m.norm.load_public_evidence(source,today)
rows=[r for r in current["bond_yield_history"] if r["source_id"]=="dulieukinhte"]
assert len(rows)==len(expected)==len(set(source["permitted_dates"]))*11
assert {(r["date"],r["tenor_months"]):(m.norm.Decimal(str(r["yield_pct"])),r["permission_reference"]) for r in rows}==expected
assert {(d,int(month)):expected[(d,int(month))][0] for month in e["tenor_months_to_bps"] for d in e["date_columns_desc"]}=={(d,int(month)):m.norm.Decimal(v)/100 for month,values in e["tenor_months_to_bps"].items() for d,v in zip(e["date_columns_desc"],values,strict=True)}
assert {m:int(value*100) for (d,m),(value,_) in expected.items() if d=="2026-12-21"}==dict(zip(source["tenor_months"],[381,385,388,392,403,412,426,436,448,463,474]))
assert {m:int(value*100) for (d,m),(value,_) in expected.items() if d=="2026-12-22"}==dict(zip(source["tenor_months"],[383,387,389,392,403,412,428,440,452,462,468]))
# Two publications checked on the same day must have separate, timestamp-bound evidence.
with tempfile.TemporaryDirectory() as tmp:
    old_root=m.norm.ROOT
    try:
        m.norm.ROOT=Path(tmp)
        for name in source["evidence_paths"]:
            target=m.norm.ROOT/name
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes((ROOT/name).read_bytes())
        last=Path(source["evidence_paths"][-1])
        good=m.norm.ROOT/last
        bad=good.with_name(last.name.replace("T2106","T2107"))
        bad.write_bytes(good.read_bytes())
        try:
            m.norm.load_public_evidence(dict(source,evidence_paths=source["evidence_paths"][:-1]+[str(last.parent/bad.name)]),today)
        except ValueError as exc:
            assert "Incorrect evidence source" in str(exc)
        else:
            raise AssertionError("Mismatched source-update timestamp in capture filename accepted")
        original=json.loads(good.read_text())
        earlier=json.loads((m.norm.ROOT/source["evidence_paths"][-2]).read_text())
        duplicate=dict(original,date_columns_desc=earlier["date_columns_desc"],tenor_months_to_bps=earlier["tenor_months_to_bps"])
        good.write_text(json.dumps(duplicate))
        try:
            m.norm.load_public_evidence(source,today)
        except ValueError as exc:
            assert "Overlapping evidence" in str(exc)
        else:
            raise AssertionError("Overlapping same-day capture accepted")
    finally:
        m.norm.ROOT=old_root
assert all(r["method"]=="dulieukinhte_secondary_daily" and r["source_url"]==e["source_url"] for r in rows)
assert m.merge(current,m.reviewed_public_rows(today),today)==current
assert m.merge(dict(current,bond_yield_history=[r for r in current["bond_yield_history"] if r["date"]!="2026-12-21"]),m.reviewed_public_rows(today),today)==current
assert m.merge(dict(current,bond_yield_history=[r for r in current["bond_yield_history"] if r["date"]!="2026-12-22"]),m.reviewed_public_rows(today),today)==current
for patch in [dict(date="2026-11-24"),dict(date="2025-01-02"),dict(tenor_months=360),dict(method="hnx_annual_spot_daily"),dict(source_url=e["source_url"]+"?wrong=1"),dict(permission_reference="fake"),dict(yield_pct=rows[0]["yield_pct"]+0.01)]:
    try:
        m.norm.normalize([dict(rows[0],**patch)],today)
    except ValueError:
        continue
    raise AssertionError("Bounded sample gate was bypassed: "+str(patch))
new_row=next(r for r in rows if r["date"]=="2026-12-21")
try:
    m.norm.normalize([dict(new_row,permission_reference=rows[0]["permission_reference"])],today)
except ValueError:
    pass
else:
    raise AssertionError("Old evidence substituted for new capture provenance")
for patch in [dict(automated_access_approved=True),dict(approved=False),dict(permission_reference=None),dict(permission_reference="fake approval"),dict(permitted_dates=source["permitted_dates"]+["2025-01-02"]),dict(evidence_paths=source["evidence_paths"][:1]),dict(evidence_paths=source["evidence_paths"]*2)]:
    try:
        m.norm.load_public_evidence(dict(source,**patch),today)
    except ValueError:
        continue
    raise AssertionError("Invalid manual approval/evidence accepted: "+str(patch))
print(f"PASS: exact evidence {len(rows)} values, {len(source['permitted_dates'])} distinct dates, 11 tenors, incremental/idempotent merge, rejected mismatched values/dates/capture permissions")

# KBNN primary is a separate candidate, not a secondary history ingestion route.
candidate=json.loads((ROOT/"config"/"bond-yield-sources.json").read_text())["primary_candidate"]
assert candidate["method"]=="kbnn_primary_auction_winning"
assert candidate["approved"] is False and candidate["automated_access_approved"] is False
assert candidate["secondary_curve_eligible"] is False
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"audit-kbnn-auction.py"),"--selftest"])
try:
    m.norm.normalize([dict(rows[0],method=candidate["method"])],today)
except ValueError:
    pass
else:
    raise AssertionError("Primary auction method leaked into secondary curve")
print("PASS: official primary candidate audited separately; cannot enter secondary snapshot")

# Four individually cited public facts, not authorization to add a primary data feed.
# The HTML is intentionally bounded and must match the registry evidence exactly.
from html.parser import HTMLParser
from urllib.parse import urlparse
class ReferenceTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.records=[]
        self.current=None
        self.cells=[]
        self.cell=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="tr" and "data-auction-date" in a:
            self.current={"date":a["data-auction-date"],"tenor_years":int(a["data-tenor-years"]),
                          "rate_pct":float(a["data-rate-pct"]),"winning_volume_billion_vnd":int(a["data-winning-volume"])}
            self.cells=[]
        if self.current is not None:
            if tag=="td":
                self.cell=True
                self.cells.append("")
            if tag=="a":
                assert a["target"]=="_blank" and a["rel"]=="noopener noreferrer"
                self.current["source_url"]=a["href"]
    def handle_data(self,value):
        if self.current is not None and self.cell:
            self.cells[-1]+=value
    def handle_endtag(self,tag):
        if tag=="td": self.cell=False
        if tag=="tr" and self.current is not None:
            r=self.current
            assert self.cells[:4]==[date.fromisoformat(r["date"]).strftime("%d/%m/%Y"),
              str(r["tenor_years"])+" năm",format(r["rate_pct"],".2f").replace(".",",")+"%",
              format(r["winning_volume_billion_vnd"],",d").replace(",",".")]
            self.records.append(r)
            self.current=None

ref=candidate["reference_display"]
assert ref["method"]==candidate["method"] and ref["unit"]=="percent_per_year" and ref["volume_unit"]=="billion_vnd"
expected_facts=[("2025-11-26",10,3.86,6050),("2026-12-09",10,4.33,1000),
                ("2026-12-09",15,4.52,650),("2026-12-16",10,4.33,500)]
assert [(r["date"],r["tenor_years"],r["rate_pct"],r["winning_volume_billion_vnd"]) for r in ref["observations"]]==expected_facts
assert len(ref["observations"])==4 and len({r["date"] for r in ref["observations"]})==3
assert all(r["rate_pct"]>0 and r["winning_volume_billion_vnd"]>0 and
           urlparse(r["source_url"]).netloc=="vst.mof.gov.vn" and
           any(r["source_url"]==a["url"] and r["date"]==a["auction_date"] for a in candidate["verified_examples"])
           for r in ref["observations"])
parser=ReferenceTableParser()
parser.feed((ROOT/"index.html").read_text())
assert parser.records==list(reversed(ref["observations"]))
assert not any(r.get("method")==ref["method"] for r in current.get("bond_yield_history",[]))
print("PASS: four bounded official references, exact dates/units/values/source links, no unawarded or secondary points")

# Bounded monthly primary facts: no synthesized day/date, gaps/ambiguity preserved.
import copy
monthly=json.loads((ROOT/"config"/"bond-yield-sources.json").read_text())["primary_monthly_reference"]
mspec=importlib.util.spec_from_file_location("monthly",ROOT/"scripts"/"render-bond-yield-hnx-monthly.py")
monthly_render=importlib.util.module_from_spec(mspec)
mspec.loader.exec_module(monthly_render)
reviewed=monthly_render.validate(monthly,date(2026,12,21))
assert len(reviewed)==23 and sum(len(r["rates_bps"]) for r in reviewed)==82
assert [r["period"] for r in reviewed]==[f"{y}-{m:02d}" for y,n in ((2025,12),(2026,11)) for m in range(1,n+1)]
assert [r["rates_bps"]["10"] for r in reviewed]==[283,297,296,305,308,318,329,345,359,380,386,400,404,409,411,416,425,435,436,441,443,443,438]
assert reviewed[0]["rates_bps"]=={"5":210,"10":283,"15":298,"20":305,"30":325}
assert reviewed[3]["rates_bps"]=={"5":231,"10":305,"15":310} and reviewed[3]["corroboration_url"]
assert reviewed[13]["rates_bps"]=={"10":409}
assert reviewed[-1]["rates_bps"]=={"5":422,"10":438,"15":455}
assert not any(r.get("method")==monthly["method"] for r in current.get("bond_yield_history",[]))
try:
    m.norm.normalize([dict(rows[0],method=monthly["method"])],date(2026,12,21))
except ValueError:
    pass
else:
    raise AssertionError("Monthly primary reference entered secondary curve")
for mutate in [
    lambda x:x.update(approved=True),
    lambda x:x.update(secondary_curve_eligible=True),
    lambda x:x.update(automated_access_approved=True),
    lambda x:x.update(unit="basis_points"),
    lambda x:x["observations"][0].update(period="2025-01-31"),
    lambda x:x["observations"][0]["rates_bps"].update({"5":0}),
    lambda x:x["observations"][0]["rates_bps"].update({"7":209}),
    lambda x:x["observations"][0].update(source_url="https://hnx.vn.example.com/news-60020462-0.html"),
    lambda x:x["observations"][0].update(source_url="https://www.hnx.vn/"),
    lambda x:x["observations"].append(copy.deepcopy(x["observations"][-1])),
    lambda x:x["observations"][-1].update(period="2026-12"),
]:
    bad=copy.deepcopy(monthly); mutate(bad)
    try: monthly_render.validate(bad,date(2026,12,21))
    except ValueError: continue
    raise AssertionError("Monthly reference validation bypass")
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"render-bond-yield-hnx-monthly.py"),"--check"])
print("PASS: HNX 23 months, 82 explicit reported rates; no 30Y April mapping, no current incomplete month, no automated or secondary ingestion")

# Selected secondary transaction facts, kept apart from daily curve and primary.
secondary=json.loads((ROOT/"config/bond-yield-sources.json").read_text())["secondary_monthly_reference"]
srows=monthly_render.validate_secondary(secondary,date(2026,12,21))
assert [r["period"] for r in srows]==[r["period"] for r in reviewed]
assert len(srows)==23 and sum(bool(r["yields_percent"]) for r in srows)==21
assert sum(len(r["yields_percent"]) for r in srows)==84
assert sum(t in monthly_render.EXACT for r in srows for t in r["yields_percent"])==43
assert sum(t in monthly_render.RANGES for r in srows for t in r["yields_percent"])==41
assert [r["period"] for r in srows if not r["yields_percent"]]==["2025-03","2025-09"]
assert srows[0]["yields_percent"]["1"]=="1.1882"
assert srows[1]["yields_percent"]["10"]=="3.0647" and srows[1]["yields_percent"]["10-15"]=="3.02"
assert srows[-1]["yields_percent"]=={"3-5":"4.2005","10":"4.2276","10-15":"4.4218","2":"3.5586"}
assert srows[3]["yields_percent"].get("15") is None and srows[3]["yields_percent"]["15-20"]=="3.0026"
assert not any(r.get("method")==secondary["method"] for r in current.get("bond_yield_history",[]))
try:
    m.norm.normalize([dict(rows[0],method=secondary["method"])],date(2026,12,21))
except ValueError:
    pass
else:
    raise AssertionError("Selected monthly secondary facts entered daily curve")
for mutate in [
    lambda x:x.update(approved=True),
    lambda x:x.update(secondary_curve_eligible=True),
    lambda x:x.update(automated_access_approved=True),
    lambda x:x.update(method=monthly["method"]),
    lambda x:x.update(unit="basis_points"),
    lambda x:x["observations"][0].update(period="2025-01-31"),
    lambda x:x["observations"][0]["yields_percent"].update({"3":"0"}),
    lambda x:x["observations"][0]["yields_percent"].update({"8":"2.125"}),
    lambda x:x["observations"][0]["yields_percent"].update({"7":2.125}),
    lambda x:x["observations"][0]["yields_percent"].update({"7":"3.01234"}),
    lambda x:x["observations"][0].update(source_url="https://hnx.vn.example.com/news-60020462-0.html"),
    lambda x:x["observations"][0].update(source_url="https://www.hnx.vn/"),
    lambda x:x["observations"][2].pop("note"),
    lambda x:x["observations"].pop(2),
    lambda x:x["observations"].append(copy.deepcopy(x["observations"][-1])),
    lambda x:x["observations"][-1].update(period="2026-12"),
]:
    bad=copy.deepcopy(secondary);mutate(bad)
    try:monthly_render.validate_secondary(bad,date(2026,12,21))
    except ValueError:continue
    raise AssertionError("Selected yield validation bypass")
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"render-bond-yield-hnx-monthly.py"),"--check"])
print("PASS: 84 selected monthly secondary values, 43 exact/41 ranges, 21/23 months, strict source, missing months, no daily curve ingestion")

# Selected actual HNX transaction ranges are evidence, not point observations.
daily_range=json.loads((ROOT/"config/bond-yield-sources.json").read_text())["daily_transaction_range_reference"]
daily_rows=monthly_render.validate_daily_range(daily_range,date(2026,12,22))
assert [(r["date"],r["ranges_percent"]) for r in daily_rows]==[
    ("2025-01-03",{"5":["2.2","2.4"],"10":["2.41","2.94"]}),
    ("2025-04-01",{"5":["2.2001","2.5226"],"10":["2.2111","2.98"],"20":["3.375","3.4925"]}),
    ("2025-05-15",{"5":["2.3999","2.5262"],"10":["2.6912","3.08"],"20":["3.4914","3.55"]}),
    ("2025-09-30",{"5":["2.6015","3.0301"],"10":["1.3443","3.6979"]}),
    ("2025-12-31",{"5":["2.88","3.15"],"10":["2.8066","3.85"],"20":["4","4.2146"]}),
    ("2026-12-03",{"5":["3.1099","4.2"],"10":["2.9779","4.5028"],"20":["4.4805","4.5433"]})
]
assert sum(len(r["ranges_percent"]) for r in daily_rows)==16
by_date={r["date"]:r for r in daily_rows}
assert "20" not in by_date["2025-01-03"]["ranges_percent"]
assert "20" not in by_date["2025-09-30"]["ranges_percent"]
assert all(r["source_url"].endswith("_TP_Yield_change_statistics.pdf#page=1") for r in daily_rows[:2])
assert all(r["source_url"].endswith("_TP_Thong_ke_bien_dong_loi_suat.pdf#page=1") for r in daily_rows[2:])
assert not any(r.get("method")==daily_range["method"] for r in current.get("bond_yield_history",[]))
try:
    m.norm.normalize([dict(rows[0],method=daily_range["method"])],date(2026,12,22))
except ValueError:
    pass
else:
    raise AssertionError("Daily transaction range entered point curve")
for mutate in [
    lambda x:x.update(approved=True),
    lambda x:x.update(automated_access_approved=True),
    lambda x:x.update(secondary_curve_eligible=True),
    lambda x:x.update(investor_scope="foreign"),
    lambda x:x.update(security_type="government_guaranteed"),
    lambda x:x.update(currency="USD"),
    lambda x:x.update(unit="bps"),
    lambda x:x["observations"][0].update(date="2025-05-16"),
    lambda x:x["observations"][0].update(date="2025-02-30"),
    lambda x:x["observations"][0].update(source_url="https://owa.hnx.vn.evil.example/"),
    lambda x:x["observations"][0].update(source_url=[]),
    lambda x:x["observations"][0].update(source_url=x["observations"][0]["source_url"].replace("Yield_change_statistics","Outright_statistics_by_remaining_maturity")),
    lambda x:x["observations"][0].update(source_url=x["observations"][0]["source_url"].replace("20250103_TP","20250104_TP")),
    lambda x:x["observations"][0].update(source_url=x["observations"][0]["source_url"].replace("#page=1","#page=2")),
    lambda x:x["observations"][0].update(source_url=x["observations"][0]["source_url"].replace(".pdf#",".pdf?download=1#")),
    lambda x:x["observations"][0]["ranges_percent"].update({"5":["4","3"]}),
    lambda x:x["observations"][0]["ranges_percent"].update({"5":["0","3"]}),
    lambda x:x["observations"][0]["ranges_percent"].update({"5":[2.4,"3"]}),
    lambda x:x["observations"][0]["ranges_percent"].update({"5":["2.40000","3"]}),
    lambda x:x["observations"][0]["ranges_percent"].update({"5-7":["2","3"]}),
    lambda x:x["observations"][0]["ranges_percent"].update({"5":["2"]}),
    lambda x:x["observations"].append(copy.deepcopy(x["observations"][-1])),
    lambda x:x["observations"][-1].update(date="2026-12-23"),
]:
    bad=copy.deepcopy(daily_range);mutate(bad)
    try: monthly_render.validate_daily_range(bad,date(2026,12,22))
    except ValueError: continue
    raise AssertionError("Daily range reference validation bypass")
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"render-bond-yield-hnx-monthly.py"),"--check"])
print("PASS: 16 exact ranges, 6 actual PDF dates, 3 tenors, strict bilingual PDF/source and bounds, missing 20Y, no point or automated ingestion")


# Official dated spot-rate *research* reference: individual printed facts, not a spot feed.
mof=json.loads((ROOT/"config/bond-yield-sources.json").read_text())["official_spot_research_reference"]
mof_rates=monthly_render.validate_mof_spot(mof,today)
assert {t:(v["value"],v["qualifier"]) for t,v in mof_rates.items()}=={
    "3":("2.95","approximate"),"24":("3.11","as_printed"),
    "84":("3.51","approximate"),"120":("3.71","approximate"),"240":("4.10","approximate")}
assert set(map(str,mof["tenor_months"]))-set(mof_rates)=={"6","9","12","36","60","180"}
assert mof["reference_date"]=="2025-11-24" and mof["published_on"]=="2026-02-05"
assert mof["method"] not in m.norm.METHOD_TENORS
assert not any(r.get("method")==mof["method"] or r.get("source_url")==mof["source_url"] for r in current["bond_yield_history"])
try:
    m.norm.normalize([dict(rows[0],date=mof["reference_date"],method=mof["method"])],today)
except ValueError:
    pass
else:
    raise AssertionError("MOF research point entered daily snapshot")
for mutate in [
    lambda x:x.update(approved=True),
    lambda x:x.update(automated_access_approved=True),
    lambda x:x.update(secondary_curve_eligible=True),
    lambda x:x.update(method="hnx_annual_spot_daily"),
    lambda x:x.update(unit="basis_points"),
    lambda x:x.update(reference_date="2026-02-05"),
    lambda x:x.update(verified_on="2099-01-01"),
    lambda x:x.update(source_url="https://mof.gov.vn.evil.example/fake"),
    lambda x:x["rates_percent"]["3"].update(qualifier="as_printed"),
    lambda x:x["rates_percent"]["240"].update(value="4.1000"),
    lambda x:x["rates_percent"]["24"].update(value=3.11),
    lambda x:x["rates_percent"].update({"12":{"value":"2.95","qualifier":"approximate"}}),
    lambda x:x["rates_percent"].pop("84"),
]:
    bad=copy.deepcopy(mof);mutate(bad)
    try:monthly_render.validate_mof_spot(bad,today)
    except ValueError:continue
    raise AssertionError("MOF research reference validation bypass")
subprocess.check_call([sys.executable,str(ROOT/"scripts"/"render-bond-yield-hnx-monthly.py"),"--check"])
print("PASS: five MOF research spot-rate reference points, four approximate and one as printed; six missing tenors; no daily ingestion or collector approval")
