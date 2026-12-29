"""Stage reviewed, bounded agri reference facts (no network or automatic publishing)."""
import argparse
import copy
import json
import math
from datetime import date, datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlsplit

KEY = "agriPriceHistory"
PRODUCTS = frozenset(["coffee","pepper","rubber","cashew","durian","cacao","macadamia","chili","annatto","rice","soy","corn","sweetpotato","avocado","watermelon","coconut","mangosteen","jackfruit","dragonfruit","banana","fertilizer"])
UNITS = {"VND/kg", "VND/12 trái", "VND/bao"}

def day(value):
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError("noncanonical date")
    return parsed

def validate(rows, today):
    if not isinstance(rows, list):
        raise ValueError("expected list")
    seen = set()
    for row in rows:
        key = row["productKey"]
        if key not in PRODUCTS or row["id"] != "bgns-" + key or key in seen:
            raise ValueError("invalid or duplicate product")
        seen.add(key)
        if not row["name"].strip() or row["unit"] not in UNITS or row["scope"] != "domestic" or row["source"] != "Bảng Giá Nông Sản" or row["sourceKind"] != "bounded_public_report_reviewed" or row["priceType"] != "reference_range" or row["isRealtime"] is not False:
            raise ValueError("invalid series identity")
        previous = None
        if not row["observations"]:
            raise ValueError("empty observations")
        for p in row["observations"]:
            d = day(p["date"])
            reviewed = day(p["reviewedOn"])
            u = urlsplit(p["sourceUrl"])
            if previous is not None and d <= previous:
                raise ValueError("duplicate/unordered observation")
            if not d <= reviewed <= today or u.scheme != "https" or u.netloc != "banggianongsan.com" or not p["evidenceLocator"].strip():
                raise ValueError("invalid date or evidence")
            previous = d
            for value in (p["low"], p["high"]):
                if type(value) not in (int, float) or not math.isfinite(value) or value <= 0:
                    raise ValueError("invalid price")
            if p["high"] < p["low"]:
                raise ValueError("reversed bounds")

def merge(snapshot, candidate, today):
    old = snapshot.get(KEY, [])
    validate(old, today)
    validate(candidate, today)
    result = copy.deepcopy(snapshot)
    rows = result.setdefault(KEY, [])
    indexed = {r["id"]: r for r in rows}
    for incoming in candidate:
        row = indexed.get(incoming["id"])
        if row is None:
            rows.append(copy.deepcopy(incoming))
            continue
        if {k:v for k,v in row.items() if k != "observations"} != {k:v for k,v in incoming.items() if k != "observations"}:
            raise ValueError("series definition changed")
        prior = {p["date"]:p for p in row["observations"]}
        latest = row["observations"][-1]["date"]
        for p in incoming["observations"]:
            if p["date"] in prior:
                q = prior[p["date"]]
                if (p["low"],p["high"]) != (q["low"],q["high"]):
                    raise ValueError("conflicting previously approved price")
            elif p["date"] > latest:
                row["observations"].append(copy.deepcopy(p))
            else:
                raise ValueError("older unapproved observation; separate review required")
    validate(rows, today)
    return result

def self_test(snapshot, today):
    validate(snapshot[KEY], today)
    candidate = copy.deepcopy(snapshot[KEY][0])
    candidate["observations"] = [copy.deepcopy(candidate["observations"][-1])]
    assert merge(snapshot,[candidate],today) == snapshot
    later = date.fromisoformat(candidate["observations"][0]["date"]) + timedelta(days=1)
    p = candidate["observations"][0]
    p.update(date=later.isoformat(),reviewedOn=later.isoformat())
    merged = merge(snapshot,[candidate],max(today,later))
    assert merged[KEY][0]["observations"][:-1] == snapshot[KEY][0]["observations"]
    assert {k:v for k,v in merged.items() if k!=KEY} == {k:v for k,v in snapshot.items() if k!=KEY}
    for mutate in (lambda r:r.update(unit="USD/kg"), lambda r:r["observations"][0].update(low=0), lambda r:r["observations"][0].update(sourceUrl="https://evil.example/"), lambda r:r["observations"][0].update(date="2099-01-01"), lambda r:r["observations"][0].update(high=1)):
        bad=copy.deepcopy(candidate)
        mutate(bad)
        try: merge(snapshot,[bad],max(today,later))
        except ValueError: pass
        else: raise AssertionError("bad candidate accepted")
    conflict = copy.deepcopy(snapshot[KEY][0])
    conflict["observations"][-1]["high"] += 1
    try: merge(snapshot,[conflict],today)
    except ValueError: pass
    else: raise AssertionError("approved quote overwrite")
    print("PASS agri reference validation, append-only history, and rejection gates")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot",type=Path,default=Path("data/market-prices.json"))
    parser.add_argument("--candidate",type=Path)
    parser.add_argument("--output",type=Path)
    parser.add_argument("--self-test",action="store_true")
    args=parser.parse_args()
    today=datetime.now(timezone(timedelta(hours=7))).date()
    snapshot=json.loads(args.snapshot.read_text(encoding="utf-8"))
    if args.self_test:
        self_test(snapshot,today)
        return
    if not args.candidate or not args.output or args.output.resolve()==args.snapshot.resolve():
        parser.error("candidate and separate output required")
    candidate=json.loads(args.candidate.read_text(encoding="utf-8"))
    merged=merge(snapshot,candidate,today)
    if merged==snapshot:
        print("No new observations")
        return
    args.output.write_text(json.dumps(merged,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Candidate staged, no publication")
if __name__=="__main__":main()
