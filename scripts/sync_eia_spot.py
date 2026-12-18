#!/usr/bin/env python3
"""Prepare an append-only EIA daily spot snapshot; never publish partial or conflicting data."""
import argparse
import json
import math
import re
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

SOURCES = {
    "eia-brent-spot": ("https://www.eia.gov/dnav/pet/hist/rbrted.htm", "Europe Brent Spot Price FOB", "USD/bbl"),
    "eia-wti-spot": ("https://www.eia.gov/dnav/pet/hist/rwtcd.htm", "Cushing, OK WTI Spot Price FOB", "USD/bbl"),
    "eia-henry-hub-spot": ("https://www.eia.gov/dnav/ng/hist/rngwhhdD.htm", "Henry Hub Natural Gas Spot Price", "USD/MMBtu"),
}
MONTHS = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}
WEEK = re.compile(r"(\d{4})\s+([A-Z][a-z]{2})-\s*(\d{1,2})\s+to\s+([A-Z][a-z]{2})-\s*(\d{1,2})")
MISSING = {"", "-", "--", "NA", "W", "N/A", "—", "…"}

class Rows(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows, self.row, self.cell = [], None, None
    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []
    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row, self.cell = None, None

def parse_history(html, title, today):
    parser = Rows()
    parser.feed(html)
    if title.lower() not in html.lower() and not any(title.lower() in " ".join(row).lower() for row in parser.rows):
        raise ValueError("Unexpected EIA series title")
    if not any([c.lower() for c in r[1:6]] == ["mon","tue","wed","thu","fri"] for r in parser.rows):
        raise ValueError("Missing EIA weekday header")
    points = {}
    for row in parser.rows:
        if not row:
            continue
        match = WEEK.fullmatch(row[0])
        if not match:
            continue
        if len(row) != 6:
            raise ValueError("Unexpected daily row column count")
        year, month, day, end_month, end_day = match.groups()
        start = date(int(year), MONTHS[month], int(day))
        end = start + timedelta(days=4)
        if start.weekday() != 0 or end.month != MONTHS[end_month] or end.day != int(end_day):
            raise ValueError("Invalid EIA week range")
        for offset, cell in enumerate(row[1:]):
            if cell in MISSING:
                continue
            when = start + timedelta(days=offset)
            if when > today:
                raise ValueError("Future EIA observation")
            val = float(cell.replace(",", ""))
            if not math.isfinite(val):
                raise ValueError("Non-finite EIA price")
            key = when.isoformat()
            if key in points and points[key] != val:
                raise ValueError("Conflicting duplicate EIA date")
            points[key] = val
    if len(points) < 100 or (today-date.fromisoformat(max(points))).days > 21:
        raise ValueError("EIA source unexpectedly incomplete or stale")
    return points

def fetch(url):
    with urlopen(Request(url, headers={"User-Agent":"solieutaichinh-data-sync/1.0 (public statistics)","Accept":"text/html"}), timeout=35) as response:
        if urlsplit(response.url).scheme != "https" or urlsplit(response.url).hostname not in {"www.eia.gov","eia.gov"}:
            raise ValueError("Unexpected redirect")
        raw = response.read(8_000_001)
        if len(raw) > 8_000_000:
            raise ValueError("Source size exceeds limit")
        return raw.decode(response.headers.get_content_charset() or "utf-8", errors="replace")

def prepare(snapshot, histories, today):
    if not isinstance(snapshot.get("data"), list):
        raise ValueError("Missing snapshot data")
    for key, (url, title, unit) in SOURCES.items():
        matches = [r for r in snapshot["data"] if r.get("id") == key]
        if len(matches) != 1:
            raise ValueError("Missing or duplicate configured series: "+key)
        row = matches[0]
        if row.get("unit") != unit or row.get("priceType") != "spot_daily" or row.get("isRealtime") is not False:
            raise ValueError("Wrong series metadata: "+key)
        existing = row["observations"]
        old = {p["date"]:p["value"] for p in existing}
        if len(old) != len(existing) or not old or max(old) != row["date"] or old[row["date"]] != row["value"]:
            raise ValueError("Invalid existing observations: "+key)
        source = histories[key]
        overlap = old.keys() & source.keys()
        if not overlap or any(old[d] != source[d] for d in overlap):
            raise ValueError("Source revision/conflict or no overlap: "+key)
        cutoff = (today-timedelta(days=365)).isoformat()
        new = [{"date":d,"value":v,"source_url":url} for d,v in sorted(source.items()) if d >= cutoff and d not in old]
        if new:
            row["observations"] = sorted(existing+new, key=lambda p:p["date"])
            points = row["observations"]
            row["date"], row["value"] = points[-1]["date"], points[-1]["value"]
            row["changePct"] = round((points[-1]["value"]/points[-2]["value"]-1)*100,2) if len(points)>1 and points[-2]["value"] else None
            row["historySourceUrl"] = url
            row["fetchedAt"] = today.isoformat()
    return snapshot

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--input", default="data/market-prices.json")
    p.add_argument("--output", required=True)
    args = p.parse_args()
    now = datetime.now(timezone.utc)
    today = now.date()
    snapshot = json.loads(Path(args.input).read_text(encoding="utf-8"))
    before = json.dumps(snapshot,sort_keys=True)
    histories = {key:parse_history(fetch(url),title,today) for key,(url,title,unit) in SOURCES.items()}
    result = prepare(snapshot,histories,today)
    if json.dumps(result,sort_keys=True) != before:
        result["fetchedAt"] = now.isoformat()
    output = Path(args.output)
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({key:{"latest_source_observation":max(series),"observations":len(series)} for key,series in histories.items()}))
if __name__ == "__main__":
    main()
