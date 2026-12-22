#!/usr/bin/env python3
"""Offline fixtures only. No fictitious numbers are committed to data/."""
import copy
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path
from site_data_update_gate import ROOT, REGISTRY, SNAPSHOT, COMMODITY_ROUTES, audit, read, stage, rebase_commodity

TODAY = date(2027, 1, 5)


class GateTest(unittest.TestCase):
    def setUp(self):
        self.registry = read(ROOT / REGISTRY)
        self.base = read(ROOT / SNAPSHOT)
        row = next(r for r in self.base["data"] if r["category"] == "cpi")
        # Synthetic dated release fixture independent of real data.
        row["date"], row["value"] = "2026-11-01", 3
        row["observations"] = [{"date": "2026-11-01", "value": 3}]
        self.fact = dict(category="cpi", name=row["name"], unit=row["unit"],
                         date="2026-12-01", value=3.2, published_at="2027-01-03",
                         reviewed_at="2027-01-04", status="Công bố tháng",
                         url="https://www.nso.gov.vn/test-fixture-only/",
                         note="Synthetic fixture, same definition",
                         evidence_locator="Synthetic table, row 1",
                         review_mode="bounded_official_publication_reviewed")

    def run_stage(self, *facts):
        return stage(self.base, {"schema_version": 1, "facts": list(facts)},
                     self.registry, TODAY)

    def test_append_preserves_old_and_bond(self):
        out, n = self.run_stage(self.fact)
        self.assertEqual(n, 1)
        for x, y in zip(self.base["data"], out["data"]):
            if x["category"] == "cpi":
                self.assertEqual(y["observations"][:-1], x["observations"])
                self.assertEqual(y["value"], 3.2)
                self.assertEqual(y["date"], "2026-12-01")
                self.assertEqual(y["latest_observation_url"], self.fact["url"])
            else:
                self.assertEqual(x, y)
        self.assertEqual(out["bond_yield_history"], self.base["bond_yield_history"])

    def test_idempotence(self):
        self.base, _ = self.run_stage(self.fact)
        before = copy.deepcopy(self.base)
        self.assertEqual(self.run_stage(self.fact), (before, 0))

    def test_revision_blocked(self):
        self.base, _ = self.run_stage(self.fact)
        with self.assertRaises(ValueError):
            self.run_stage(dict(self.fact, value=3.3))

    def test_validation(self):
        for patch in ({"unit": "Điểm"}, {"name": "CPI MoM"},
                      {"date": "2026-12-31"}, {"date": "2027-01-01"},
                      {"published_at": "2026-12-15"}, {"reviewed_at": "2027-01-06"},
                      {"url": "https://www.nso.gov.vn.evil.example/fake/"},
                      {"url": "https://www.nso.gov.vn/"}, {"value": True},
                      {"value": float("nan")}, {"value": float("inf")},
                      {"value": "3,2"}, {"review_mode": "unreviewed"},
                      {"evidence_locator": ""}, {"status": ""},
                      {"category": "credit-growth"}, {"date": "2026-10-01"}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                self.run_stage(dict(self.fact, **patch))

    def test_duplicate_batch(self):
        with self.assertRaises(ValueError):
            self.run_stage(self.fact, self.fact)

    def test_atomic_failure(self):
        before = copy.deepcopy(self.base)
        with self.assertRaises(ValueError):
            self.run_stage(self.fact, dict(self.fact, category="unknown"))
        self.assertEqual(self.base, before)

    def test_quarter(self):
        row = next(r for r in self.base["data"] if r["category"] == "gdp-real-yoy")
        row.update(date="2026-09-30", value=7,
                   observations=[{"date": "2026-09-30", "value": 7}])
        fact = dict(self.fact, category=row["category"], name=row["name"],
                    unit=row["unit"], date="2026-12-31", value=7.1,
                    status="Công bố quý")
        self.assertEqual(self.run_stage(fact)[1], 1)
        with self.assertRaises(ValueError):
            self.run_stage(dict(fact, date="2026-12-01"))

    def test_no_new_data(self):
        self.assertEqual(self.run_stage(), (self.base, 0))

    def test_audit_covers_all_routes(self):
        report = audit(ROOT, self.registry, TODAY)
        self.assertEqual(len(report["routes"]), len(self.registry["snapshot_routes"]))
        secondary = next(r for r in report["routes"] if r["id"] == "bond-secondary")
        self.assertTrue(secondary["series"])
        self.assertIn("dulieukinhte_secondary_daily:240", secondary["series"])


class CommodityGateTest(unittest.TestCase):
    def setUp(self):
        rows = []
        for worker, routes in COMMODITY_ROUTES.items():
            for key, (unit, _) in routes.items():
                rows.append(dict(id=key, name=key, unit=unit,
                                 priceType="spot_daily" if worker == "eia" else "regulated_ceiling",
                                 scope="global" if worker == "eia" else "domestic",
                                 isRealtime=False, date="2027-01-01", value=15000,
                                 observations=[{"date": "2027-01-01", "value": 15000}]))
        self.base = {"data": rows}
        self.artifact = copy.deepcopy(self.base)
        for row in self.artifact["data"]:
            if row["id"].startswith("moit-"):
                p = dict(date="2027-01-04", value=15100,
                         source_url="https://moit.gov.vn/tin-tuc/test-fixture-only.html",
                         effective_at="2027-01-04T15:00:00+07:00")
                row["observations"].append(p)
                row.update(date=p["date"], value=p["value"])
            else:
                row["name"] = "non-owner row must be ignored"

    def test_rebase_keep_non_owner(self):
        actual = copy.deepcopy(self.base)
        actual["data"][0]["note"] = "concurrent EIA update already on main"
        out, count = rebase_commodity(actual, self.artifact, "moit", TODAY)
        self.assertEqual(count, 4)
        self.assertEqual(out["data"][:3], actual["data"][:3])
        self.assertEqual(rebase_commodity(out, self.artifact, "moit", TODAY), (out, 0))
        self.assertEqual(self.base["data"][-1]["date"], "2027-01-01")

    def test_conflict_and_partial(self):
        artifact = copy.deepcopy(self.artifact)
        artifact["data"][-1]["observations"][0]["value"] = 14000
        with self.assertRaises(ValueError):
            rebase_commodity(self.base, artifact, "moit", TODAY)
        artifact = copy.deepcopy(self.artifact)
        artifact["data"][-1] = copy.deepcopy(self.base["data"][-1])
        with self.assertRaises(ValueError):
            rebase_commodity(self.base, artifact, "moit", TODAY)

    def test_eia_exact_source(self):
        artifact = copy.deepcopy(self.base)
        for row in artifact["data"][:3]:
            url = COMMODITY_ROUTES["eia"][row["id"]][1]
            row["observations"].append(dict(date="2027-01-04", value=15100, source_url=url))
            row.update(date="2027-01-04", value=15100)
        out, count = rebase_commodity(self.base, artifact, "eia", TODAY)
        self.assertEqual(count, 3)
        self.assertEqual(out["data"][3:], self.base["data"][3:])
        artifact["data"][0]["observations"][-1]["source_url"] = "https://example.invalid"
        with self.assertRaises(ValueError):
            rebase_commodity(self.base, artifact, "eia", TODAY)


if __name__ == "__main__":
    unittest.main(verbosity=2)
