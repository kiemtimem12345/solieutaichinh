"""Stage explicitly reported VIRA weekly closing secondary-market yields.

Input is locally obtained article text; no network, scraping or publication.
The article URL encodes the reporting window; the closing date must occur
within that window. The source is a distinct weekly reference methodology.
"""
import argparse
import csv
import re
import sys
from datetime import date, timedelta, datetime
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

TENORS = {1, 2, 3, 5, 7, 10, 15, 20, 30}
METHOD = "vira_secondary_weekly"
PREFIX = "/tin/Tong-hop-tin-kinh-te-tai-chinh-tuan/"
SLUG = re.compile(r"Tong-hop-Kinh-te-Tai-chinh-tuan-(\d{2})-(\d{2})-(\d{2})-(\d{2})-(\d{4})-\.html$")
CLOSE = re.compile(r"\bChốt\s+phiên\s+(\d{1,2})/(\d{1,2})(?:/(\d{4}))?\s*,\s*lợi suất\s+TPCP\s+giao dịch quanh\s+", re.I)
PAIR = re.compile(r"\s*(\d{1,2})Y\s+(\d{1,2}(?:[.,]\d+)?)\s*%\s*(?:\([^()]*\))?\s*(;|\.|$)", re.I)


def window(source):
    url = urlsplit(source)
    if (url.scheme != "https" or url.hostname not in {"vira.org.vn", "www.vira.org.vn"}
            or url.username or url.password or url.port not in (None, 443)
            or url.query or url.fragment or not url.path.startswith(PREFIX)):
        raise ValueError("Expected canonical HTTPS VIRA weekly article")
    m = SLUG.fullmatch(url.path[len(PREFIX):])
    if not m:
        raise ValueError("Unrecognized weekly article URL")
    sd, sm, ed, em, year = map(int, m.groups())
    end = date(year, em, ed)
    start = date(year - (sm > em), sm, sd)
    if not 0 <= (end - start).days <= 7:
        raise ValueError("Invalid reporting window")
    return start, end


def parse(raw, source, today=None):
    today = today or datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    start, end = window(source)
    text = " ".join(raw.split())
    matches = list(CLOSE.finditer(text))
    if len(matches) != 1:
        raise ValueError("Expected exactly one explicit weekly close clause")
    m = matches[0]
    day, month, year = int(m[1]), int(m[2]), int(m[3]) if m[3] else None
    candidates = [start + timedelta(days=i) for i in range((end-start).days+1)]
    valid = [d for d in candidates if (d.day, d.month) == (day, month)
             and (year is None or year == d.year)]
    if len(valid) != 1 or not date(2025,1,1) <= valid[0] <= today or end > today:
        raise ValueError("Closing date outside source window or requested period")
    observed = valid[0]
    pos = m.end()
    records = {}
    while True:
        p = PAIR.match(text, pos)
        if not p:
            raise ValueError("Malformed tenor/value pair or missing percent unit")
        tenor = int(p[1])
        value = Decimal(p[2].replace(",", "."))
        if tenor not in TENORS or tenor in records or not 0 <= value <= 100:
            raise ValueError("Unknown/duplicate tenor or invalid yield")
        records[tenor] = str(value)
        pos = p.end()
        if p[3] != ";":
            break
    # If punctuation omitted and another tenor follows, do not silently truncate.
    if re.match(r"\s*\d{1,2}Y\b", text[pos:], re.I):
        raise ValueError("Ambiguous trailing tenor")
    return [dict(date=observed.isoformat(), tenor_years=t, yield_pct=records[t],
                 unit="percent_per_year", method=METHOD, source_id="vira",
                 source_url=source, reuse_status="pending", permission_reference="")
            for t in sorted(records)]


def selftest():
    url = "https://vira.org.vn" + PREFIX + "Tong-hop-Kinh-te-Tai-chinh-tuan-30-12-03-01-2025-.html"
    close = "Chốt phiên 03/01, lợi suất TPCP giao dịch quanh 1Y 1,11% (+0,03 đpt); 2Y 1.22% (không đổi); 3Y 1,33%; 5Y 1,55%; 7Y 1,77%; 10Y 2,10%; 15Y 2,15%; 30Y 2,30%."
    raw = "Lãi suất trúng thầu kỳ hạn 10Y 8,88%. " + close + " Thị trường chứng khoán."
    rows = parse(raw, url, date(2026,12,20))
    assert len(rows) == 8 and {r["date"] for r in rows} == {"2025-01-03"}
    assert next(r for r in rows if r["tenor_years"] == 10)["yield_pct"] == "2.10"
    assert all(r["reuse_status"] == "pending" and r["permission_reference"] == "" for r in rows)
    assert 20 not in {r["tenor_years"] for r in rows}
    assert len(parse(close.replace("; 30Y 2,30%", ""), url, date(2026,12,20))) == 7
    for bad, src in [
        (close.replace("03/01", "04/01"), url),
        (close.replace("03/01", "03/01/2024"), url),
        (close.replace("1Y 1,11%", "1Y 1,11"), url),
        (close.replace("1Y 1,11%", "4Y 1,11%"), url),
        (close.replace("2Y 1.22%", "1Y 1.22%"), url),
        (close + " " + close, url),
        ("Lãi suất trúng thầu 10Y 8,88%.", url),
        (close, url.replace("vira.org.vn", "vira.org.vn.evil.invalid")),
        (close, url.replace(PREFIX, "/tin/Ban-tin-Kinh-te-Tai-chinh-ngay/")),
    ]:
        try:
            parse(bad, src, date(2026,12,20))
        except ValueError:
            continue
        raise AssertionError("Bad fixture accepted")
    print("PASS: VIRA weekly staging, dates across years, comma/dot decimals, auction exclusion, missing tenors, source and permission gates (synthetic)")


if __name__ == "__main__":
    if sys.argv[1:] == ["--selftest"]:
        selftest()
    else:
        cli = argparse.ArgumentParser()
        cli.add_argument("text_file", type=Path)
        cli.add_argument("source_url")
        args = cli.parse_args()
        try:
            rows = parse(args.text_file.read_text(encoding="utf-8-sig"), args.source_url)
        except (ValueError, OSError) as exc:
            sys.exit("FAIL: " + str(exc))
        out = csv.DictWriter(sys.stdout, fieldnames=list(rows[0]))
        out.writeheader()
        out.writerows(rows)
