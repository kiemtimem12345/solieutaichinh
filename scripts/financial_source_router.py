"""Read-only source routing for unresolved financial-report evidence. No automatic publication."""
import argparse
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[1]

def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

def load_config():
    return load_json(ROOT / "config/financial-source-routing.json")

def official_host(url, cfg):
    """Catalog host authority only; not document identity or scope approval."""
    p = urlsplit(url)
    if p.scheme != "https" or p.username or p.password or p.port not in (None, 443):
        return False
    host = (p.hostname or "").lower()
    return any(host == x or host.endswith("." + x)
               for x in cfg["authority"]["official_document_hosts"])

def route_for(venue, cfg, health=None):
    """Return reachable channels first, defer inaccessible ones without losing them."""
    health = health or {}
    base = cfg["priority"].get(venue, cfg["priority"]["UNKNOWN"])
    deferred = {"unavailable", "access_restricted"}
    return {"active": [x for x in base if health.get(x) not in deferred],
            "deferred": [x for x in base if health.get(x) in deferred]}

def evidence_gate(*, new_document, signed_source, matching_scope, matching_period,
                  version_established, visual_verified, reconciled, affected_field_proven):
    """A newly discovered document is only a candidate, not a release."""
    if not new_document:
        return "skip_identical_or_no_new_evidence"
    if all((signed_source, matching_scope, matching_period, version_established,
            visual_verified, reconciled, affected_field_proven)):
        return "candidate_ready_for_CI"
    return "keep_quarantined"

def select_canonical_report(candidates, cfg, *, ticker, period, scope, accounting_basis):
    """Select an evidence-qualified report for the exact requested reporting basis.

    No publication side effects. Same-ranked conflicting sources fail closed;
    a signed amendment must explicitly identify the superseded report.
    """
    policy = cfg["canonical_report_policy"]
    priority = policy["version_priority"]
    eligible = []
    for c in candidates:
        if (c.get("ticker"), c.get("period"), c.get("scope"), c.get("accounting_basis")) != (ticker, period, scope, accounting_basis):
            continue
        if c.get("version") not in priority or c.get("disclosure_channel") not in policy["official_disclosure_channels"]:
            continue
        if not all(c.get(k) is True for k in ("signed_source", "official_filing_verified", "opinion_affected_fields_cleared")):
            continue
        # R16: clear, directly transcribed official numbers need no repeated
        # visual confirmation or arithmetic repair. This exception is NOT
        # available for derived or mixed-basis quarter values.
        strict = c.get("visual_verified") is True and c.get("affected_fields_reconciled") is True
        rule = policy.get("official_printed_value_policy", {})
        printed = (rule.get("accept_clear_published_value_without_redundant_external_confirmation") is True
                   and c.get("value_basis") == "official_as_printed"
                   and all(c.get(k) is True for k in (
                       "source_identity_verified", "unit_verified", "transcription_verified"))
                   and (c.get("affected_fields_reconciled") is True or
                        (rule.get("retain_as_printed_with_discrepancy_note") is True
                         and isinstance(c.get("discrepancy_note"), str)
                         and bool(c["discrepancy_note"].strip()))))
        if not (strict or printed):
            continue
        if not c.get("source_identity") or (c["version"] == "verified_signed_amendment" and c.get("supersession_verified") is not True):
            continue
        eligible.append(c)
    if not eligible:
        return None
    best = min(priority.index(c["version"]) for c in eligible)
    winners = [c for c in eligible if priority.index(c["version"]) == best]
    if len({c["source_identity"] for c in winners}) != 1:
        return None
    return winners[0]

def plan(queue, cfg, health=None, *, new_evidence=None):
    """Closed R16 routes are not search tasks. A caller may identify a case
    with a specific newly discovered source reference; that is a review
    trigger, not evidence approval or permission to publish.
    """
    new_evidence = new_evidence or {}
    rows = []
    for item in queue["items"]:
        reference = new_evidence.get(item["id"])
        targeted = isinstance(reference, str) and bool(reference.strip())
        if not targeted and (item.get("production_eligible") is True or
                             item.get("r16_disposition", {}).get("do_not_repeat") is True):
            continue
        ticker = item["ticker"]
        venue = cfg["exchange_for_active_exceptions"].get(ticker, "UNKNOWN")
        route = route_for(venue, cfg, health)
        year = item["period"].split("-")[0]
        discovery_queries = [
            {"channel": channel, "query": f'site:{cfg["discovery_domains"][channel]} "{ticker}" "{year}" ("đính chính" OR "trình bày lại" OR "giải trình" OR "soát xét" OR "kiểm toán") "báo cáo tài chính"'}
            for channel in route["active"] + route["deferred"]
            if channel in cfg.get("discovery_domains", {})
        ]
        rows.append({
            "id": item["id"], "ticker": ticker, "period": item["period"],
            "venue": venue, **route,
            "discovery_queries": discovery_queries,
            "status": item["status"],
            "action": "review_specific_new_evidence" if targeted else
                      "catalog_new_evidence_only" if item.get("resume_only_with_new_source_evidence")
                      else "inspect_missing_fields_only",
            "new_evidence_reference": reference if targeted else None,
            "next_evidence_step": item.get("next_evidence_step"),
            "canonical_version_priority": cfg["canonical_report_policy"]["version_priority"],
            "production_eligible": False,
        })
    return rows

class SafeCatalogRedirect(HTTPRedirectHandler):
    def __init__(self, cfg):
        self.cfg = cfg
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not official_host(newurl, self.cfg):
            raise HTTPError(req.full_url, code, "unapproved redirect", headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def probe_catalog(name, url, cfg):
    """Bounded GET of an official public catalog; never submit forms or bypass restrictions."""
    if not official_host(url, cfg):
        raise ValueError("not an approved public catalog URL")
    limit = cfg["limits"]["catalog_read_bytes"]
    result = {"channel": name, "url": url, "ticker_query_verified": False}
    try:
        opener = build_opener(SafeCatalogRedirect(cfg))
        request = Request(url, headers={"User-Agent": "FinancialSourceCatalogCheck/1.0",
                                       "Accept": "text/html,application/xhtml+xml"})
        with opener.open(request, timeout=cfg["limits"]["timeout_seconds"]) as response:
            body = response.read(limit)
            content_type = response.headers.get("Content-Type", "")
            html = body.decode("utf-8", errors="replace")
            result.update(http=response.status, final_url=response.geturl(),
                          bytes_read=len(body), content_type=content_type)
            if "html" not in content_type.lower():
                result["status"] = "partial_catalog"
            elif re.search(r"captcha|access denied|verify you are human", html, re.I):
                result["status"] = "access_restricted"
            else:
                result["status"] = "available_catalog" if re.search(r"<(?:form|table|input)\b", html, re.I) else "partial_catalog"
            result["form_or_table_seen"] = bool(re.search(r"<(?:form|table|input)\b", html, re.I))
    except HTTPError as exc:
        result.update(http=exc.code, status="access_restricted" if exc.code in (401,403,429) else "unavailable",
                      error=str(exc)[:300])
    except (URLError, TimeoutError, OSError, ValueError) as exc:
        result.update(status="unavailable", error=str(exc)[:300])
    return result

def probe_channel(name, cfg):
    """Try distinct known public endpoints only when the first route is incomplete."""
    probes = [probe_catalog(name, cfg["catalogs"][name], cfg)]
    if probes[0]["status"] != "available_catalog":
        for url in cfg.get("catalog_alternates", {}).get(name, [])[:cfg["limits"]["max_alternate_catalogs_per_channel"]]:
            result = probe_catalog(name, url, cfg)
            probes.append(result)
            if result["status"] == "available_catalog":
                break
    statuses = [p["status"] for p in probes]
    rank = ("available_catalog", "partial_catalog", "access_restricted", "unavailable")
    return {"channel": name, "status": next(s for s in rank if s in statuses),
            "endpoints": probes, "ticker_query_verified": False}

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--probe", action="store_true", help="Check only public official catalog reachability")
    ap.add_argument("--output", type=Path)
    ap.add_argument("--new-evidence", nargs=2, action="append", default=[], metavar=("CASE_ID", "SOURCE_REFERENCE"),
                    help="Review a closed case only for a specific newly discovered source or material error")
    args = ap.parse_args()
    cfg = load_config()
    queue = load_json(ROOT / "reports/financial-exception-queue.json")
    new_evidence = dict(args.new_evidence)
    unknown = set(new_evidence) - {item["id"] for item in queue["items"]}
    if unknown or any(not value.strip() for value in new_evidence.values()):
        ap.error("new evidence requires an existing case ID and a specific nonempty reference")
    planned = plan(queue, cfg, new_evidence=new_evidence)
    probes = [probe_channel(name, cfg)
              for name in ("HOSE", "HNX", "SSC")] if args.probe and planned else []
    health = {p["channel"]: p["status"] for p in probes}
    result = {"policy_version": cfg["version"], "checked_at_utc": datetime.now(timezone.utc).isoformat(),
              "catalog_probes": probes, "unresolved": plan(queue, cfg, health, new_evidence=new_evidence),
              "note": "HTTP reachability does not prove ticker coverage, report authenticity or absence of an amendment."}
    payload = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(payload + "\n", encoding="utf-8")
    print(payload)

if __name__ == "__main__":
    main()
