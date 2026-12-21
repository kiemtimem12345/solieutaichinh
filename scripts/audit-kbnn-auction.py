#!/usr/bin/env python3
"""Audit locally transcribed KBNN auction tables. No fetching, storage or import.

Read only the date in the report heading (auction date), NOT issuance, settlement,
publication date or PDF filename. One field array per row, aligned by bond code.
Never mix this primary-market indicator with a secondary-market yield curve.
A pass verifies internal consistency, not authenticity or publication rights.
"""
import argparse
from copy import deepcopy
from datetime import date, datetime
from decimal import Decimal
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

FIELDS = {'bond_code', 'tenor_years', 'bid_rate_range_pct', 'winning_rate_pct',
          'coupon_pct', 'winning_volume_billion_vnd'}
TENORS = {1, 2, 3, 5, 7, 10, 15, 20, 30}
DASHES = {'-', '–', '—'}
MAX_BYTES = 64 * 1024


def parse_date(s):
    if not isinstance(s, str):
        raise ValueError('Explicit date required')
    d = date.fromisoformat(s)
    if d.isoformat() != s:
        raise ValueError('Date must be ISO YYYY-MM-DD')
    return d


def official_url(s):
    if not isinstance(s, str):
        raise ValueError('Official URL required')
    u = urlsplit(s)
    if (u.scheme != 'https' or u.netloc != 'vst.mof.gov.vn' or u.fragment or
        u.path not in {'/webcenter/portal/kbnn/r/l/cm21009',
                       '/webcenter/portal/kbnn/r/o/tpcp/kqph/kqph_chitiet'}):
        raise ValueError('Use exact official KBNN auction-detail URL')
    q = parse_qs(u.query, strict_parsing=True)
    if set(q) != {'dDocName', 'dID'} or any(len(x) != 1 for x in q.values()) or not re.fullmatch(r'KBNN\d+', q['dDocName'][0]) or not re.fullmatch(r'\d+', q['dID'][0]):
        raise ValueError('Require unambiguous official document ID and publication ID')


def rate(s, allow_dash=False):
    if allow_dash and s in DASHES:
        return None
    if not isinstance(s, str) or not re.fullmatch(r'\d{1,2}(?:[,.]\d{1,5})?', s):
        raise ValueError('Rate must be a source percent value, not coupon/range/decimal fraction conversion')
    return Decimal(s.replace(',', '.'))


def bid_range(s):
    if s in DASHES:
        return None
    if not isinstance(s, str):
        raise ValueError('Malformed bid range')
    parts = re.split(r'\s+[-–—]\s+', s)
    if len(parts) not in (1, 2):
        raise ValueError('Ambiguous bid range')
    lower, upper = rate(parts[0]), rate(parts[-1])
    if lower > upper:
        raise ValueError('Inverted bid range')
    return lower, upper


def volume(s):
    if s in DASHES:
        return None
    # Vietnamese official table: periods group thousands; comma is decimal.
    if not isinstance(s, str) or not re.fullmatch(r'(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,6})?', s):
        raise ValueError('Ambiguous volume; use original billion-VND cell')
    return Decimal(s.replace('.', '').replace(',', '.'))


def audit(obj, expected_date, today=None):
    today = today or datetime.now(ZoneInfo('Asia/Ho_Chi_Minh')).date()
    d = parse_date(expected_date)
    if not date(2025, 1, 1) <= d <= today:
        raise ValueError('Outside project scope')
    if not isinstance(obj, dict) or obj.get('method') != 'kbnn_primary_auction_winning' or obj.get('unit') != 'percent_per_year' or obj.get('volume_unit') != 'billion_vnd':
        raise ValueError('Primary auction method and units required; repo and secondary instruments forbidden')
    if parse_date(obj.get('auction_date')) != d:
        raise ValueError('Report heading date differs from requested session')
    official_url(obj.get('source_url'))
    rows = obj.get('table')
    if not isinstance(rows, dict) or set(rows) != FIELDS or any(not isinstance(r, list) for r in rows.values()):
        raise ValueError('Missing or unknown rows; check column alignment and exact source labels')
    n = len(rows['bond_code'])
    if not 1 <= n <= 20 or any(len(r) != n for r in rows.values()):
        raise ValueError('Unaligned or empty columns')
    codes, offered, awarded, unavailable = set(), set(), set(), set()
    wins, no_wins = 0, 0
    for i in range(n):
        c = rows['bond_code'][i]
        t = rows['tenor_years'][i]
        if not isinstance(c, str) or not re.fullmatch(r'[A-Z0-9]{5,20}', c) or c in codes:
            raise ValueError('Invalid or repeated bond code')
        if type(t) is not int or t not in TENORS:
            raise ValueError('Unknown primary tenor')
        codes.add(c); offered.add(t)
        bid = bid_range(rows['bid_rate_range_pct'][i])
        w = rate(rows['winning_rate_pct'][i], allow_dash=True)
        rate(rows['coupon_pct'][i], allow_dash=True)  # validate but never substitute
        v = volume(rows['winning_volume_billion_vnd'][i])
        if w is None:
            if v not in (None, Decimal(0)):
                raise ValueError('Missing winning rate with positive awarded volume')
            no_wins += 1; unavailable.add(t)
        else:
            if v is None or v <= 0:
                raise ValueError('Winning rate without positive awarded volume')
            if bid is None or not bid[0] <= w <= bid[1]:
                raise ValueError('Winning rate outside documented bid range')
            wins += 1; awarded.add(t)
    return {'auction_date': d.isoformat(), 'method': 'kbnn_primary_auction_winning',
            'offered_instruments': n, 'winning_instruments': wins,
            'no_award_instruments': no_wins, 'offered_tenors_years': sorted(offered),
            'tenors_with_award_years': sorted(awarded),
            'tenors_without_any_award_years': sorted(unavailable - awarded),
            'source_authenticity_verified': False, 'public_ingestion_approved': False,
            'secondary_curve_eligible': False}


def selftest():
    d = '2025-01-03'
    # Invented values and IDs for tests only, never actual market history.
    base = {'auction_date': d, 'source_url': 'https://vst.mof.gov.vn/webcenter/portal/kbnn/r/l/cm21009?dDocName=KBNN999999&dID=999999',
            'method': 'kbnn_primary_auction_winning', 'unit': 'percent_per_year', 'volume_unit': 'billion_vnd',
            'table': {'bond_code': ['SYNTH1', 'SYNTH2', 'SYNTH3'], 'tenor_years': [5, 10, 30],
                      'bid_rate_range_pct': ['4,01 - 4,50', '5,01 - 5,20', '-'],
                      'winning_rate_pct': ['4,17', '-', '-'], 'coupon_pct': ['4,30', '5,10', '6,10'],
                      'winning_volume_billion_vnd': ['2.000,5', '0', '-']}}
    def run(x):
        return audit(x, d, today=date(2026, 12, 21))
    result = run(base)
    assert result['winning_instruments'] == 1 and result['no_award_instruments'] == 2
    assert result['tenors_without_any_award_years'] == [10, 30]
    assert not any(result[k] for k in ('source_authenticity_verified','public_ingestion_approved','secondary_curve_eligible'))
    changes = [
        ('auction_date', '2025-01-04'), ('method', 'hnx_annual_spot_daily'),
        ('unit', 'decimal'), ('volume_unit', 'vnd'),
        ('source_url', 'https://vst.mof.gov.vn.example.invalid/webcenter/portal/kbnn/r/l/cm21009?dDocName=KBNN999999&dID=999999'),
        ('source_url', base['source_url'] + '&dID=123'),
    ]
    tables = [
        ('winning_rate_pct', ['4,17', '5,10', '-']),  # coupon/no award confusion
        ('winning_volume_billion_vnd', ['0', '0', '-']),
        ('winning_volume_billion_vnd', ['2.000,5', '1', '-']),
        ('winning_rate_pct', ['7,50', '-', '-']),
        ('bid_rate_range_pct', ['4,50 - 4,01', '-', '-']),
        ('bond_code', ['SYNTH1', 'SYNTH1', 'SYNTH3']),
        ('tenor_years', [5, True, 30]),
        ('tenor_years', [5, 10]),
        ('winning_volume_billion_vnd', ['2.0', '0', '-']),
        ('coupon_pct', ['4,30', '5,10']),
    ]
    for key, val in changes + tables:
        bad = deepcopy(base)
        (bad['table'] if key in FIELDS else bad)[key] = val
        try:
            run(bad)
        except ValueError:
            continue
        raise AssertionError('Invalid candidate accepted: '+key)
    print(f'PASS: KBNN primary audit, {1+len(changes)+len(tables)} cases; no ingestion or secondary eligibility')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('input', nargs='?', type=Path)
    p.add_argument('--date', help='Expected auction date YYYY-MM-DD')
    p.add_argument('--selftest', action='store_true')
    a = p.parse_args()
    if a.selftest:
        if a.input or a.date:
            p.error('Selftest cannot take input')
        selftest(); return
    if not a.input or not a.date:
        p.error('Local JSON and independently verified --date required')
    try:
        with a.input.open('rb') as f:
            data = f.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError('Input exceeds local audit size limit')
        obj = json.loads(data)
        print(json.dumps(audit(obj, a.date), ensure_ascii=False))
    except (ValueError, OSError, TypeError) as e:
        p.exit(2, 'KBNN candidate audit rejected: '+str(e)+'\n')

if __name__ == '__main__':
    main()
