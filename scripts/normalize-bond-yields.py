"""Normalize approved bond observations; reject unknown/unapproved source and method."""
import csv
import json
import sys
from datetime import datetime, date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "config" / "bond-yield-sources.json"
METHOD_TENORS = {
    "vbma_outright_weekly": {12,24,36,60,84,120,180,240,360},
    "vira_secondary_weekly": {12,24,36,60,84,120,180,240,360},
    "hnx_annual_spot_daily": {3,6,9,12,24,36,60,84,120,180,240},
    "dulieukinhte_secondary_daily": {3,6,9,12,24,36,60,84,120,180,240},
}
def vietnam_today():
    return datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()

def load_registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))["sources"]

def load_public_evidence(source, today=None):
    """Read only explicitly reviewed local evidence; never fetch or expand source permission."""
    today = today or vietnam_today()
    paths = source.get("evidence_paths")
    if (source.get("approved") is not True or source.get("automated_access_approved") is not False
            or source.get("method") != "dulieukinhte_secondary_daily"
            or not isinstance(source.get("permission_reference"),str) or not source["permission_reference"].strip()
            or not isinstance(paths,list) or not paths or len(set(paths)) != len(paths)):
        raise ValueError("Missing bounded manual evidence approval")
    evidence = {}
    terms = "https://dulieukinhte.com/dieu-khoan-su-dung"
    for path in paths:
        p = Path(path)
        if p.parent != Path("config") or not p.name.startswith("bond-yield-public-sample-") or p.suffix != ".json":
            raise ValueError("Invalid public evidence path")
        batch = json.loads((ROOT/p).read_text(encoding="utf-8"))
        captured = date.fromisoformat(batch["captured_on"])
        updated = datetime.fromisoformat(batch["source_last_updated"])
        # Same-day captures remain immutable: a second publication gets a suffix
        # bound to the source's update timestamp, not an invented capture date.
        prefix = "bond-yield-public-sample-"+captured.strftime("%Y%m%d")
        canonical_names = {prefix+".json", prefix+"-upd"+updated.strftime("%Y%m%dT%H%M")+".json"}
        if (p.name not in canonical_names
                or not date(2026,12,19) <= captured <= today or updated.utcoffset() is None
                or updated.date() > captured or batch["source_url"] != source["exact_url"]
                or batch["source"] != "Dữ Liệu Kinh Tế" or batch["declared_origin"] != "HNX"
                or batch["terms_url"] != terms or batch["terms_effective"] != "2026-12-19"
                or batch["license"] != "CC BY 4.0 on the provider's compilation/presentation"
                or not batch["observation_scope"].startswith("public recent table only;")
                or batch["method"] != source["method"] or batch["unit"] != "percent_per_year"
                or batch["matrix_unit"] != "basis points (exact conversion from displayed %/year; divide by 100)"):
            raise ValueError("Incorrect evidence source, method, scope, date or unit")
        days = batch["date_columns_desc"]
        matrix = batch["tenor_months_to_bps"]
        if (not 1<=len(days)<=31 or days != sorted(set(days),reverse=True)
                or any(date.fromisoformat(d).isoformat()!=d or not date(2025,1,1) <= date.fromisoformat(d) <= updated.date() for d in days)
                or set(matrix) != {str(m) for m in source["tenor_months"]}):
            raise ValueError("Incomplete or invalid reviewed dates/tenors")
        permission = (terms+" (CC BY 4.0 compilation, effective 2026-12-19; bounded visible table verified "
                      +captured.isoformat()+")")
        if path==paths[0] and source["permission_reference"]!=permission:
            raise ValueError("Registry approval must refer to the first reviewed bounded capture")
        for tenor,values in matrix.items():
            if len(values)!=len(days) or any(type(v) is not int or not -1000<=v<=10000 for v in values):
                raise ValueError("Invalid or incomplete reviewed yield values")
            for d,bps in zip(days,values,strict=True):
                key=(d,int(tenor))
                if key in evidence:
                    raise ValueError("Overlapping evidence, review revisions separately")
                evidence[key]=(Decimal(bps)/100,permission)
    permitted=source.get("permitted_dates",[])
    if permitted!=sorted({d for d,_ in evidence},reverse=True):
        raise ValueError("Permission-date list differs from reviewed evidence")
    return evidence

def normalize(rows, today=None, registry=None):
    today = today or vietnam_today()
    registry = load_registry() if registry is None else registry
    result = {}
    bounded = None
    for row in rows:
        try:
            day = date.fromisoformat(row["date"])
            months = int(row["tenor_months"]) if row.get("tenor_months") not in (None,"") else int(row["tenor_years"])*12
            if row.get("tenor_years") not in (None,"") and Decimal(str(row["tenor_years"]))*12 != months:
                raise ValueError("Conflicting tenor units")
            method = row["method"]
            value = Decimal(str(row["yield_pct"]))
            source_id = row["source_id"]
            source_url = row["source_url"]
            url = urlsplit(source_url)
        except (KeyError, TypeError, InvalidOperation, ValueError) as exc:
            raise ValueError("Malformed observation") from exc
        if not date(2025,1,1) <= day <= today:
            raise ValueError("Observation outside scope")
        if months not in METHOD_TENORS.get(method,set()):
            raise ValueError("Unknown tenor or method")
        if not value.is_finite() or not Decimal("-10") <= value <= Decimal("100"):
            raise ValueError("Invalid yield")
        if row["unit"] != "percent_per_year":
            raise ValueError("Wrong unit")
        source = registry.get(source_id,{})
        if (url.scheme!="https" or not url.hostname or url.username or url.password or url.port not in (None,443)
                or url.hostname not in source.get("hosts",[]) or source.get("method")!=method
                or months not in source.get("tenor_months",[])):
            raise ValueError("Source/method/tenor not allowlisted")
        prefix = source.get("path_prefix")
        if prefix and (not url.path.startswith(prefix) or url.query or url.fragment):
            raise ValueError("Source article path not allowlisted")
        if source.get("exact_url") and source_url != source["exact_url"]:
            raise ValueError("Source URL must match verified publication")
        if "permitted_dates" in source and day.isoformat() not in source["permitted_dates"]:
            raise ValueError("Date not in bounded source approval")
        permission = source.get("permission_reference")
        if source_id=="dulieukinhte":
            if bounded is None:
                bounded=load_public_evidence(source,today)
            reviewed=bounded.get((day.isoformat(),months))
            if reviewed is None or value!=reviewed[0]:
                raise ValueError("Yield does not match exact reviewed public evidence")
            permission=reviewed[1]
        if (source.get("approved") is not True or not isinstance(permission,str) or not permission.strip()
                or row.get("reuse_status")!="approved" or row.get("permission_reference")!=permission):
            raise ValueError("Publication permission not documented in source registry")
        key = (method, day.isoformat(), months)
        item = dict(date=day.isoformat(),tenor_months=months,method=method,yield_pct=float(value),
                    unit="percent_per_year",source_id=source_id,source_url=source_url,
                    reuse_status="approved",permission_reference=permission)
        if key in result and result[key] != item:
            raise ValueError("Conflicting observation")
        result[key] = item
    return [result[k] for k in sorted(result)]

def selftest():
    registry={"vbma":{"method":"vbma_outright_weekly","hosts":["example.invalid"],"tenor_months":sorted(METHOD_TENORS["vbma_outright_weekly"]),"approved":True,"permission_reference":"synthetic test only"},
              "hnx":{"method":"hnx_annual_spot_daily","hosts":["example.invalid"],"tenor_months":sorted(METHOD_TENORS["hnx_annual_spot_daily"]),"approved":True,"permission_reference":"synthetic test only"}}
    row = dict(date="2025-01-03",tenor_years="10",method="vbma_outright_weekly",yield_pct="2.97",unit="percent_per_year",
               source_id="vbma",source_url="https://example.invalid/test",reuse_status="approved",permission_reference="synthetic test only")
    n=lambda rows: normalize(rows,date(2026,12,20),registry)
    assert len(n([row,row]))==1
    assert n([row])[0]["yield_pct"]==2.97
    assert n([dict(row,method="hnx_annual_spot_daily",source_id="hnx",tenor_months=3,tenor_years="")])[0]["tenor_months"]==3
    assert len(n([row,dict(row,method="hnx_annual_spot_daily",source_id="hnx")]))==2
    for patch in [dict(date="2099-01-01"),dict(date="2024-12-31"),dict(yield_pct="NaN"),dict(unit="bps"),
                  dict(tenor_years="4"),dict(reuse_status="pending"),dict(permission_reference=""),
                  dict(permission_reference="fake approval"),dict(method="auction"),dict(source_url=""),
                  dict(source_url="https://example.invalid.evil.test/"),dict(source_url="https://user@example.invalid/"),
                  dict(tenor_years="30",method="hnx_annual_spot_daily",source_id="hnx"),
                  dict(tenor_months=3),dict(source_id="other")]:
        try:
            n([dict(row,**patch)])
        except ValueError:
            continue
        raise AssertionError(patch)
    for rows,reg in [([row,dict(row,yield_pct="3.00")],registry),([row],load_registry())]:
        try:
            normalize(rows,date(2026,12,20),reg)
        except ValueError:
            continue
        # only the synthetic fixture uses example.invalid
        raise AssertionError("Conflict or unapproved source accepted")
    print("PASS: normalization, method-specific tenors, source registry gate, conflicts and negative controls")

if __name__=="__main__":
    if sys.argv[1:]==["--selftest"]:
        selftest()
    else:
        with Path(sys.argv[1]).open(encoding="utf-8-sig",newline="") as f:
            records=normalize(csv.DictReader(f))
        print(json.dumps(records,ensure_ascii=False,indent=2,allow_nan=False))
