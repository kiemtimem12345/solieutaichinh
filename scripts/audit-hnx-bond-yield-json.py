#!/usr/bin/env python3
"""Read-only audit of a dated HNX historical curve JSON *candidate*.

Schema documented by oanor; this is not an HNX endpoint and is not a collector.
No network, no approval/CSV output, no snapshot writes. Use only a lawfully
obtained local file. A consistency pass does not authenticate the source.
"""
import argparse
import copy
import json
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zoneinfo import ZoneInfo

TENORS = frozenset((3, 6, 9, 12, 24, 36, 60, 84, 120, 180, 240))
PAR_TENORS = frozenset(n for n in TENORS if n >= 12)
SCOPE = date(2025, 1, 1)
TOLERANCE_PP = Decimal("0.0002")  # 4-decimal rounding, not a price accuracy guarantee


def iso_date(value):
    if not isinstance(value, str):
        raise ValueError("Missing explicit observation date")
    parsed = date.fromisoformat(value)
    if parsed.isoformat() != value:
        raise ValueError("Date must be YYYY-MM-DD")
    return parsed


def number(value, name):
    if isinstance(value, bool) or not isinstance(value, (int, Decimal, float)):
        raise ValueError("Non-numeric " + name)
    d = Decimal(str(value))
    if not d.is_finite():
        raise ValueError("Non-finite " + name)
    return d


def rate(value, name):
    d = number(value, name)
    if not Decimal("-10") <= d <= Decimal("100"):
        raise ValueError("Out-of-range " + name)
    return d


def audit(obj, expected_date, today=None):
    today = today or datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    requested = iso_date(expected_date)
    if not SCOPE <= requested <= today:
        raise ValueError("Requested date outside scope")
    if not isinstance(obj, dict) or obj.get("success") is not True or obj.get("status") != "ok":
        raise ValueError("Response not successful")
    data = obj.get("data")
    if not isinstance(data, dict):
        raise ValueError("Dated historical response required, not undated latest list")
    observed = iso_date(data.get("date"))
    if observed != requested:
        raise ValueError("Returned observation date differs from requested date")
    items = data.get("items")
    if not isinstance(items, list) or not items:
        raise ValueError("Empty or malformed curve")
    seen, par_seen = set(), set()
    residuals = []
    for item in items:
        if not isinstance(item, dict):
            raise ValueError("Malformed row")
        try:
            years = number(item["years"], "years")
            annual = rate(item["spot_rate_annual_pct"], "spot_rate_annual_pct")
            continuous = rate(item["spot_rate_continuous_pct"], "spot_rate_continuous_pct")
            par = item["par_yield_pct"]
        except KeyError as exc:
            raise ValueError("Missing required field") from exc
        months_d = years * 12
        if months_d != months_d.to_integral_value() or months_d not in TENORS:
            raise ValueError("Unknown maturity; do not invent a 30-year HNX node")
        months = int(months_d)
        if months in seen:
            raise ValueError("Duplicate maturity")
        seen.add(months)
        if months < 12 and par is not None:
            raise ValueError("Unexpected short-tenor par yield")
        if par is not None:
            p = rate(par, "par_yield_pct")
            if months == 12 and abs(p - annual) > TOLERANCE_PP:
                raise ValueError("1-year annual spot/par mismatch")
            par_seen.add(months)
        expected_annual = (continuous / 100).exp() * 100 - 100
        residual = abs(annual - expected_annual)
        if residual > TOLERANCE_PP:
            raise ValueError("Annual/continuous spot inconsistent; check unit or rounding")
        residuals.append(residual)
    return {
        "observation_date": observed.isoformat(),
        "spot_nodes": len(seen),
        "par_nodes": len(par_seen),
        "missing_spot_tenor_months": sorted(TENORS - seen),
        "missing_par_tenor_months": sorted(PAR_TENORS - par_seen),
        "max_spot_conversion_error_pct_points": float(max(residuals)),
        "curve_complete": seen == TENORS and par_seen == PAR_TENORS,
        "source_authenticity_verified": False,
        "public_ingestion_approved": False,
    }


def selftest():
    d = "2025-01-02"
    c = Decimal("2.1")
    a = ((c / 100).exp() * 100 - 100).quantize(Decimal("0.0001"))
    # Made-up test fixture, not historic yields.
    rows = [{"years": Decimal(m)/12, "spot_rate_annual_pct": a,
             "spot_rate_continuous_pct": c, "par_yield_pct": a if m >= 12 else None}
            for m in sorted(TENORS)]
    fixture = {"status": "ok", "success": True, "data": {"date": d, "items": rows}}
    call = lambda x, requested=d: audit(x, requested, today=date(2026, 12, 20))
    good = call(fixture)
    assert good["curve_complete"] and good["spot_nodes"] == 11 and good["par_nodes"] == 8
    assert not good["public_ingestion_approved"] and not good["source_authenticity_verified"]
    incomplete = copy.deepcopy(fixture)
    incomplete["data"]["items"].pop()
    got = call(incomplete)
    assert not got["curve_complete"] and got["missing_spot_tenor_months"] == [240]
    invalid = []
    for key, value in (("years", 30), ("spot_rate_annual_pct", 210),
                       ("spot_rate_annual_pct", True), ("spot_rate_annual_pct", Decimal("NaN")),
                       ("spot_rate_annual_pct", 2.3), ("par_yield_pct", 2.1)):
        bad = copy.deepcopy(fixture)
        bad["data"]["items"][0][key] = value
        invalid.append(bad)
    bad = copy.deepcopy(fixture)
    bad["data"]["items"].append(rows[0])
    invalid.append(bad)
    bad = copy.deepcopy(fixture)
    del bad["data"]["date"]
    bad["meta"] = {"timestamp": d}
    invalid.append(bad)
    invalid += [dict(fixture, data=rows), dict(fixture, success=False)]
    for bad in invalid:
        try:
            call(bad)
        except (ValueError, InvalidOperation):
            continue
        raise AssertionError("Invalid candidate accepted")
    for requested in ("2025-01-03", "2099-01-01", "2025-1-2"):
        try:
            call(fixture, requested)
        except ValueError:
            continue
        raise AssertionError("Incorrect date accepted")
    print("PASS: dated historical schema, 11 spot/8 par synthetic nodes, method conversion, date, missing/duplicate and invalid inputs; audit only")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("file", nargs="?", type=Path)
    cli.add_argument("--date", help="Expected trading date (YYYY-MM-DD)")
    cli.add_argument("--selftest", action="store_true")
    args = cli.parse_args()
    if args.selftest:
        selftest()
    elif args.file and args.date:
        try:
            payload = json.loads(args.file.read_text(encoding="utf-8-sig"), parse_float=Decimal)
            print(json.dumps(audit(payload, args.date), indent=2, allow_nan=False))
        except (ValueError, OSError, InvalidOperation) as exc:
            cli.exit(1, f"REJECT: {exc}\n")
    else:
        cli.error("Supply file and --date, or --selftest")
