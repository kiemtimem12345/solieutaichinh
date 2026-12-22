#!/usr/bin/env python3
"""Read-only audit of dated HNX curve JSON *candidates*.

Supports the documented oanor response schema and a separately transcribed
two-decimal daily report table with explicit trading and settlement dates.
This is not an HNX endpoint and is not a collector.
No network, no approval/CSV output, no snapshot writes. Use only a lawfully
obtained local file. A consistency pass does not authenticate the source.
"""
import argparse
import copy
import json
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zoneinfo import ZoneInfo

TENORS = frozenset((3, 6, 9, 12, 24, 36, 60, 84, 120, 180, 240))
PAR_TENORS = frozenset(n for n in TENORS if n >= 12)
SCOPE = date(2025, 1, 1)
TOLERANCE_PP = Decimal("0.0002")  # 4-decimal rounding, not a price accuracy guarantee
PRINTED_HALF_UNIT = Decimal("0.005")  # percent points for two decimal digits
REPORT_METHOD = "hnx_report_settlement_spot_par"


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


def printed_rate(value, name):
    # Preserve the table's printed precision. No rescaling or inferred zeros.
    if not isinstance(value, str) or not re.fullmatch(r"-?[0-9]{1,3}\.[0-9]{2}", value):
        raise ValueError("Expected two-decimal percentage text: " + name)
    return rate(Decimal(value), name)


def annual_from_continuous(value):
    return ((value / 100).exp() - 1) * 100


def audit_settlement_report(obj, expected_trading_date, expected_settlement_date, today=None):
    """Validate a locally transcribed report, not an authenticated HNX response.

    The report heading and the curve table heading carry different dates.
    Neither is inferred from the filename, publication time or T+1 calendar.
    The table has rounded values, so check overlap of rounding intervals
    rather than the high-precision JSON tolerance. Never compute missing rates.
    """
    today = today or datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
    session = iso_date(expected_trading_date)
    settlement = iso_date(expected_settlement_date)
    if not SCOPE <= session <= today or settlement <= session:
        raise ValueError("Trading/settlement date outside scope or out of order")
    required = {"method", "unit", "trading_date", "settlement_date", "items"}
    if not isinstance(obj, dict) or set(obj) != required:
        raise ValueError("Expected explicit settlement-report schema")
    if obj["method"] != REPORT_METHOD or obj["unit"] != "percent_per_year":
        raise ValueError("Wrong table method/unit")
    if iso_date(obj["trading_date"]) != session or iso_date(obj["settlement_date"]) != settlement:
        raise ValueError("Report heading dates differ from independently expected dates")
    if not isinstance(obj["items"], list) or not obj["items"]:
        raise ValueError("Empty report table")
    seen, par_seen = set(), set()
    max_center_error = Decimal(0)
    fields = {"tenor_months", "spot_rate_continuous_pct", "par_yield_pct", "spot_rate_annual_pct"}
    for item in obj["items"]:
        if not isinstance(item, dict) or set(item) != fields:
            raise ValueError("Missing or extra report table column")
        months = item["tenor_months"]
        if type(months) is not int or months not in TENORS or months in seen:
            raise ValueError("Unknown or duplicate maturity")
        seen.add(months)
        c = printed_rate(item["spot_rate_continuous_pct"], "continuous spot")
        a = printed_rate(item["spot_rate_annual_pct"], "annual spot")
        par = item["par_yield_pct"]
        if months < 12 and par is not None:
            raise ValueError("Par yield must be null below 1 year")
        if par is not None:
            p = printed_rate(par, "par yield")
            if months == 12 and abs(p - a) > 2 * PRINTED_HALF_UNIT:
                raise ValueError("1-year annual/par rounding intervals do not overlap")
            par_seen.add(months)
        lower = annual_from_continuous(c - PRINTED_HALF_UNIT)
        upper = annual_from_continuous(c + PRINTED_HALF_UNIT)
        if a + PRINTED_HALF_UNIT < lower or a - PRINTED_HALF_UNIT > upper:
            raise ValueError("Rounded annual/continuous spot intervals do not overlap")
        max_center_error = max(max_center_error, abs(a - annual_from_continuous(c)))
    return {
        "method": REPORT_METHOD,
        "unit": "percent_per_year",
        "trading_date": session.isoformat(),
        "settlement_date": settlement.isoformat(),
        "curve_date_basis": "settlement_date",
        "printed_decimal_places": 2,
        "spot_nodes": len(seen),
        "par_nodes": len(par_seen),
        "missing_spot_tenor_months": sorted(TENORS - seen),
        "missing_par_tenor_months": sorted(PAR_TENORS - par_seen),
        "max_center_difference_pct_points": float(max_center_error),
        "curve_complete": seen == TENORS and par_seen == PAR_TENORS,
        "source_authenticity_verified": False,
        "public_ingestion_approved": False,
        "automated_access_approved": False,
    }


def selftest_settlement_report():
    # Synthetic, deliberately rounded; never a historical sample.
    trading, settlement = "2025-01-03", "2025-01-06"
    rows = [{"tenor_months": m, "spot_rate_continuous_pct": "2.72",
             "spot_rate_annual_pct": "2.75", "par_yield_pct": "2.73" if m > 12 else
             ("2.75" if m == 12 else None)} for m in sorted(TENORS)]
    fixture = {"method": REPORT_METHOD, "unit": "percent_per_year", "trading_date": trading,
               "settlement_date": settlement, "items": rows}
    call = lambda x, t=trading, s=settlement: audit_settlement_report(x, t, s, date(2026, 12, 22))
    result = call(fixture)
    assert result["curve_complete"] and result["spot_nodes"] == 11 and result["par_nodes"] == 8
    assert result["curve_date_basis"] == "settlement_date" and result["settlement_date"] != result["trading_date"]
    assert not any(result[k] for k in ("source_authenticity_verified", "public_ingestion_approved",
                                       "automated_access_approved"))
    partial = copy.deepcopy(fixture)
    partial["items"].pop()
    partial["items"][3]["par_yield_pct"] = None
    got = call(partial)
    assert not got["curve_complete"] and got["missing_spot_tenor_months"] == [240]
    assert got["missing_par_tenor_months"] == [12, 240]
    mutations = [
        lambda x: x.update(trading_date=settlement),
        lambda x: x.update(settlement_date=trading),
        lambda x: x.pop("settlement_date"),
        lambda x: x.update(method="hnx_annual_spot_daily"),
        lambda x: x.update(unit="basis_points"),
        lambda x: x.update(approved=True),
        lambda x: x["items"].append(x["items"][0]),
        lambda x: x["items"][0].update(tenor_months=360),
        lambda x: x["items"][0].update(tenor_months=True),
        lambda x: x["items"][0].update(par_yield_pct="0.00"),
        lambda x: x["items"][3].update(par_yield_pct="2.50"),
        lambda x: x["items"][0].update(spot_rate_annual_pct="2.50"),
        lambda x: x["items"][0].update(spot_rate_annual_pct=2.75),
        lambda x: x["items"][0].update(spot_rate_annual_pct="2.7500"),
        lambda x: x["items"][0].update(spot_rate_continuous_pct="NaN"),
        lambda x: x["items"][0].pop("par_yield_pct"),
        lambda x: x.update(items=[]),
    ]
    rejected = 0
    for mutate in mutations:
        bad = copy.deepcopy(fixture)
        mutate(bad)
        try:
            call(bad)
        except (ValueError, InvalidOperation):
            rejected += 1
        else:
            raise AssertionError("Invalid settlement candidate accepted")
    for t, s in ((settlement, trading), (trading, trading), (trading, "2025-01-07"),
                 ("2024-12-31", settlement), ("2099-01-01", "2099-01-02")):
        try:
            call(fixture, t, s)
        except ValueError:
            rejected += 1
        else:
            raise AssertionError("Incorrect dates accepted")
    print(f"PASS: settlement report 11 spot/8 par, rounding intervals, partial coverage; {rejected} negative cases; audit only")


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
    selftest_settlement_report()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("file", nargs="?", type=Path)
    cli.add_argument("--date", help="Expected trading date (YYYY-MM-DD)")
    cli.add_argument("--settlement-date", help="Expected settlement date; select separate rounded-report audit")
    cli.add_argument("--selftest", action="store_true")
    args = cli.parse_args()
    if args.selftest:
        selftest()
    elif args.file and args.date:
        try:
            payload = json.loads(args.file.read_text(encoding="utf-8-sig"), parse_float=Decimal)
            result = (audit_settlement_report(payload, args.date, args.settlement_date)
                      if args.settlement_date else audit(payload, args.date))
            print(json.dumps(result, indent=2, allow_nan=False))
        except (ValueError, OSError, InvalidOperation) as exc:
            cli.exit(1, f"REJECT: {exc}\n")
    else:
        cli.error("Supply file and --date, or --selftest")
