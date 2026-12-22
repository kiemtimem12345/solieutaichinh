#!/usr/bin/env python3
"""Stage reviewed official periodic facts, and audit snapshot coverage (no network).

This is a structural gate, not an extractor or independent proof of a source.
Only a bounded, already-read official public release is eligible as evidence.
"""
import argparse
import calendar
import copy
import json
import math
import os
import re
import tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = "config/site-data-update-routes.json"
SNAPSHOT = "data/category-data.json"


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def write(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8",
                                     dir=path.parent, delete=False) as tmp:
        name = tmp.name
        try:
            json.dump(data, tmp, ensure_ascii=False, indent=2, allow_nan=False)
            tmp.write("\n")
        except Exception:
            os.unlink(name)
            raise
    try:
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


def local_today():
    return datetime.now(timezone(timedelta(hours=7))).date()


def day(value):
    if not isinstance(value, str):
        raise ValueError("Date must be YYYY-MM-DD")
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError("Date must be canonical YYYY-MM-DD")
    return parsed


def period_end(d, period):
    last = calendar.monthrange(d.year, d.month)[1]
    if period == "month_start" and d.day == 1:
        return d.replace(day=last)
    if period == "quarter_end" and d.month in (3, 6, 9, 12) and d.day == last:
        return d
    raise ValueError(f"Wrong period boundary: {d} / {period}")


def text_field(item, key):
    v = item.get(key)
    if not isinstance(v, str) or not v.strip():
        raise ValueError(f"Missing {key}")
    return v.strip()


def source_url(url, route):
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or parsed.netloc.lower() not in route["hosts"]
            or parsed.username or parsed.password or not parsed.path.strip("/")):
        raise ValueError("Not an allowlisted official publication URL")
    return url


def checked_point(fact, row, route, today):
    if fact.get("name") != row["name"] or fact.get("unit") != row["unit"]:
        raise ValueError("Series definition or unit mismatch")
    if fact.get("review_mode") != "bounded_official_publication_reviewed":
        raise ValueError("Only reviewed official public facts can enter this gate")
    d = day(text_field(fact, "date"))
    published = day(text_field(fact, "published_at"))
    reviewed = day(text_field(fact, "reviewed_at"))
    if not period_end(d, route["period"]) <= published <= reviewed <= today:
        raise ValueError("Incomplete/future period or impossible publication chronology")
    value = fact.get("value")
    if type(value) not in (int, float) or not math.isfinite(value):
        raise ValueError("Value must be finite numeric data")
    if fact.get("status") not in ("Sơ bộ", "Chính thức", "Công bố tháng", "Công bố quý"):
        raise ValueError("Explicit publication status required")
    return {
        "date": d.isoformat(), "value": value,
        "source": route["source_label"],
        "url": source_url(text_field(fact, "url"), route),
        "published_at": published.isoformat(), "status": fact["status"],
        "note": text_field(fact, "note"),
        "evidence_locator": text_field(fact, "evidence_locator"),
        "reviewed_at": reviewed.isoformat(),
        "review_mode": fact["review_mode"],
    }


def stage(snapshot, evidence, registry, today):
    """Return a new document plus count; conflicts abort the entire batch."""
    if evidence.get("schema_version") != 1 or not isinstance(evidence.get("facts"), list):
        raise ValueError("Evidence batch schema mismatch")
    doc = copy.deepcopy(snapshot)
    rows = {r["category"]: r for r in doc["data"]}
    if len(rows) != len(doc["data"]):
        raise ValueError("Duplicate snapshot category")
    routes = registry["periodic_gate"]
    prepared = []
    seen = set()
    for fact in evidence["facts"]:
        key = fact.get("category")
        if key not in routes or key not in rows:
            raise ValueError(f"Unsupported periodic category: {key}")
        point = checked_point(fact, rows[key], routes[key], today)
        pair = (key, point["date"])
        if pair in seen:
            raise ValueError(f"Duplicate batch observation: {pair}")
        seen.add(pair)
        prepared.append((key, point))
    changed = 0
    for key, point in sorted(prepared, key=lambda entry: (entry[0], entry[1]["date"])):
        row = rows[key]
        obs = row["observations"]
        existing = [old for old in obs if old["date"] == point["date"]]
        if existing:
            if len(existing) != 1 or existing[0]["value"] != point["value"]:
                raise ValueError(f"Revision conflict; queue for review: {key} {point['date']}")
            continue  # identical value: keep original provenance and bytes of record
        latest = max([day(row["date"])] + [day(old["date"]) for old in obs])
        if day(point["date"]) <= latest:
            raise ValueError(f"Historical backfill outside append-only gate: {key}")
        obs.append(point)
        row.update(value=point["value"], date=point["date"],
                   latest_observation_source=point["source"],
                   latest_observation_url=point["url"],
                   source_updated_at=point["published_at"])
        changed += 1
    if changed:
        # Top-level cutoff never regresses or claims the review date as an observation.
        doc["updated_at"] = max(doc.get("updated_at", ""), today.isoformat())
        doc["data_cutoff"] = max([doc.get("data_cutoff", "")] +
                                 [p["date"] for _, p in prepared])
    return doc, changed


COMMODITY_ROUTES = {
    "eia": {
        "eia-brent-spot": ("USD/bbl", "https://www.eia.gov/dnav/pet/hist/rbrted.htm"),
        "eia-wti-spot": ("USD/bbl", "https://www.eia.gov/dnav/pet/hist/rwtcd.htm"),
        "eia-henry-hub-spot": ("USD/MMBtu", "https://www.eia.gov/dnav/ng/hist/rngwhhdD.htm"),
    },
    "moit": {
        key: ("VND/kg" if key == "moit-mazut180" else "VND/lít", None)
        for key in ("moit-e5ron92", "moit-e10ron95", "moit-diesel005s", "moit-mazut180")
    },
}


def commodity_points(row, today):
    points = {}
    for point in row["observations"]:
        when, value = point["date"], point["value"]
        if (day(when) > today or when in points or type(value) not in (int, float)
                or not math.isfinite(value)):
            raise ValueError("Invalid commodity observation")
        points[when] = point
    if not points or max(points) != row["date"] or points[row["date"]]["value"] != row["value"]:
        raise ValueError("Commodity summary inconsistent")
    return points


def rebase_commodity(snapshot, candidate, worker, today):
    """Extract only newer worker-owned observations from a verified workflow artifact.

    The caller MUST check run provenance/permissions before handing over an artifact.
    Other worker rows and the whole prior history are retained from current main.
    """
    doc = copy.deepcopy(snapshot)
    current = {r["id"]: r for r in doc["data"]}
    incoming = {r["id"]: r for r in candidate["data"]}
    if len(current) != len(doc["data"]) or len(incoming) != len(candidate["data"]):
        raise ValueError("Duplicate commodity ID")
    if worker not in COMMODITY_ROUTES:
        raise ValueError("Unknown worker")
    n = 0
    moit_new = []
    for key, (unit, eia_url) in COMMODITY_ROUTES[worker].items():
        row, proposed = current[key], incoming[key]
        expected = "spot_daily" if worker == "eia" else "regulated_ceiling"
        for r in (row, proposed):
            if (r.get("unit") != unit or r.get("priceType") != expected
                    or r.get("isRealtime") is not False
                    or r.get("scope") != ("global" if worker == "eia" else "domestic")
                    or r.get("name") != row.get("name")):
                raise ValueError("Commodity unit or definition changed")
        old, new = commodity_points(row, today), commodity_points(proposed, today)
        overlap = old.keys() & new.keys()
        if not overlap or any(old[d]["value"] != new[d]["value"] for d in overlap):
            raise ValueError("Commodity source revision or no overlap")
        added = []
        for d in sorted(new.keys() - old.keys()):
            if d <= row["date"]:
                raise ValueError("Historical commodity backfill needs review")
            p = new[d]
            url = p.get("source_url", "")
            if worker == "eia":
                if url != eia_url or day(d).weekday() >= 5:
                    raise ValueError("Wrong EIA observation source or day")
            else:
                source_url(url, {"hosts": ["moit.gov.vn"]})
                if (not urlsplit(url).path.startswith("/tin-tuc/")
                        or p.get("effective_at") != d + "T15:00:00+07:00"
                        or not 1000 < p["value"] < 100000
                        or type(p["value"]) is not int):
                    raise ValueError("Invalid MOIT fuel ceiling")
            added.append(copy.deepcopy(p))
        if worker == "moit":
            moit_new.append(tuple((p["date"], p["source_url"]) for p in added))
        if not added:
            continue
        row["observations"].extend(added)
        row["date"], row["value"] = added[-1]["date"], added[-1]["value"]
        if worker == "moit":
            row.update(sourceUrl=added[-1]["source_url"], effectiveAt=added[-1]["effective_at"])
        else:
            values = sorted(row["observations"], key=lambda p: p["date"])
            previous = values[-2]["value"]
            row.update(changePct=round((row["value"] / previous - 1) * 100, 2) if previous else None,
                       historySourceUrl=eia_url, fetchedAt=today.isoformat())
        n += len(added)
    if worker == "moit" and any(v != moit_new[0] for v in moit_new):
        raise ValueError("Incomplete or inconsistent four-fuel batch")
    if n:
        doc["fetchedAt"] = max(doc.get("fetchedAt", ""), today.isoformat())
    return doc, n


def audit(root, registry, today):
    """Report observation dates, not access/download dates or staleness guesses."""
    result = {"checked_on": today.isoformat(), "routes": []}
    cache = {}
    for route in registry["snapshot_routes"]:
        report = {k: route[k] for k in ("id", "title", "owner", "cadence")}
        if "glob" in route:
            files = sorted(root.glob(route["glob"]))
            report["file_count"] = len(files)
            report["status"] = "specialist_sop" if files else "missing"
            report["series"] = {}
            for path in files:
                doc = read(path)
                periods = [r.get("period") for r in doc.get("items", [])
                           if isinstance(r.get("period"), str)
                           and re.fullmatch(r"\d{4}-Q[1-4]", r["period"])]
                report["series"][doc.get("symbol", path.stem)] = max(periods, default=None)
        else:
            path = root / route["path"]
            if not path.exists():
                report.update(status="missing", series={})
            else:
                if path not in cache:
                    cache[path] = read(path)
                doc = cache[path]
                records = doc[route["container"]]
                if isinstance(records, dict):
                    records = list(records.values())
                series = {}
                invalid = []
                for row in records:
                    key = str(row[route["key"]])
                    if "keys" in route and key not in route["keys"]:
                        continue
                    if "extra_key" in route:
                        key += ":" + str(row[route["extra_key"]])
                    values = [row.get(field) for field in route.get("dates", ["date"])]
                    values += [p.get("date") for p in row.get("observations", [])]
                    if route.get("document_date"):
                        values.append(doc.get(route["document_date"]))
                    dates = []
                    for v in filter(None, values):
                        try:
                            d = day(v)
                            if d > today:
                                raise ValueError("future observation")
                            dates.append(d.isoformat())
                        except (ValueError, TypeError):
                            invalid.append(key)
                    series[key] = max([series.get(key) or ""] + dates) or None
                missing = sorted(set(route.get("keys", [])) - set(series))
                report.update(status="review" if missing or invalid or not series or any(v is None for v in series.values()) else "observed",
                              series=series, missing_keys=missing,
                              invalid_dates=sorted(set(invalid)),
                              undated_keys=sorted(k for k, v in series.items() if v is None))
        result["routes"].append(report)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--today", type=day, default=local_today())
    commands = parser.add_subparsers(dest="command", required=True)
    a = commands.add_parser("audit")
    a.add_argument("--output", type=Path, required=True)
    s = commands.add_parser("stage")
    s.add_argument("--evidence", type=Path, required=True)
    s.add_argument("--output", type=Path, required=True)
    c = commands.add_parser("commodity")
    c.add_argument("--worker", choices=COMMODITY_ROUTES, required=True)
    c.add_argument("--artifact", type=Path, required=True)
    c.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    root = args.root.resolve()
    registry = read(root / REGISTRY)
    if args.output.resolve().is_relative_to(root / "data"):
        parser.error("Output must stay outside production data/; review the candidate first")
    if args.command == "audit":
        report = audit(root, registry, args.today)
        write(args.output, report)
        print(json.dumps({"checked_on": report["checked_on"], "routes": [
            {"id": r["id"], "status": r["status"], "series": len(r.get("series", {})),
             "file_count": r.get("file_count")} for r in report["routes"]]}, ensure_ascii=False))
    else:
        if args.command == "stage":
            doc, added = stage(read(root / SNAPSHOT), read(args.evidence), registry, args.today)
        else:
            doc, added = rebase_commodity(read(root / "data/market-prices.json"),
                                         read(args.artifact), args.worker, args.today)
        if args.output.exists():
            parser.error("Use a fresh candidate path; do not reuse an older candidate")
        if added:
            write(args.output, doc)
        print(json.dumps({"added": added, "candidate": str(args.output) if added else None}))


if __name__ == "__main__":
    main()
