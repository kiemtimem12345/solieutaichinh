import json
from financial_source_router import load_config, official_host, route_for, evidence_gate, plan, ROOT
cfg = load_config()
assert route_for("HOSE",cfg)["active"][:3] == ["HOSE","SSC","IR"]
assert route_for("HNX",cfg)["active"][:3] == ["HNX","SSC","IR"]
assert route_for("UPCOM",cfg)["active"][0] == "HNX"
assert route_for("UNLISTED",cfg)["active"][0] == "SSC"
assert route_for("UNKNOWN",cfg)["active"][0] == "SSC"
assert route_for("HOSE",cfg,{"SSC":"unavailable"}) == {
    "active":["HOSE","IR","VietstockFinance","WiData","CafeF"],"deferred":["SSC"]}
assert route_for("HNX",cfg,{"HNX":"unavailable","SSC":"access_restricted"})["active"][0] == "IR"
assert route_for("HOSE",cfg,{"HOSE":"partial_catalog"})["active"][0] == "HOSE"
for u in ("https://www.hsx.vn/", "https://staticfile.hsx.vn/Uploads/a.pdf",
          "https://hnx.vn/", "https://congbothongtin.ssc.gov.vn/"):
    assert official_host(u,cfg)
for u in ("http://www.hsx.vn/", "https://hsx.vn.evil.example/", "https://evil-hsx.vn/",
          "https://user@hsx.vn/", "https://hsx.vn:8080/", "https://finance.vietstock.vn/"):
    assert not official_host(u,cfg)
good=dict(new_document=True,signed_source=True,matching_scope=True,matching_period=True,
          version_established=True,visual_verified=True,reconciled=True,affected_field_proven=True)
assert evidence_gate(**good) == "candidate_ready_for_CI"
for field in good:
    bad=dict(good);bad[field]=False
    assert evidence_gate(**bad) == ("skip_identical_or_no_new_evidence" if field=="new_document" else "keep_quarantined")
queue=json.loads((ROOT/"reports/financial-exception-queue.json").read_text(encoding="utf-8"))
# New, genuinely open cases may be added later without breaking this test.
closed_queue={"items":[x for x in queue["items"] if x.get("r16_disposition", {}).get("do_not_repeat")]}
assert closed_queue["items"]
assert plan(closed_queue,cfg,{"SSC":"unavailable"}) == []
active=plan(queue,cfg,{"SSC":"unavailable"})
assert len(active)==sum(x.get("production_eligible") is not True and not x.get("r16_disposition", {}).get("do_not_repeat") for x in queue["items"])
# Exercise legacy/open routes using synthetic copies; never reopen actual cases.
from copy import deepcopy
open_queue=deepcopy(queue)
for x in open_queue["items"]:
    x.pop("r16_disposition",None)
out=plan(open_queue,cfg,{"SSC":"unavailable"})
assert len(out)==sum(x.get("production_eligible") is not True for x in queue["items"])
case=next(x for x in queue["items"] if x["ticker"]=="IDC")
targeted=plan(closed_queue,cfg,new_evidence={case["id"]:"TEST ONLY: new signed amendment reference"})
assert len(targeted)==1 and targeted[0]["id"]==case["id"]
assert targeted[0]["action"]=="review_specific_new_evidence"
assert targeted[0]["production_eligible"] is False
assert plan(closed_queue,cfg,new_evidence={case["id"]:" "})==[]
assert all(x["production_eligible"] is False and x["next_evidence_step"] for x in out)
assert all("SSC" in x["deferred"] and "SSC" not in x["active"] for x in out)
assert all(x["action"]=="catalog_new_evidence_only" for x in out if next(y for y in queue["items"] if y["id"]==x["id"]).get("resume_only_with_new_source_evidence"))
assert next(x for x in out if x["ticker"]=="IDC")["venue"]=="HNX"
assert next(x for x in out if x["ticker"]=="TCX")["venue"]=="HOSE"
print(f"PASS financial source routing, authority, failover, evidence gates and {len(out)} active exception routes")

# Alternate endpoint probing must not turn an HTTP reachability result into a ticker verification.
import financial_source_router as router
old_probe=router.probe_catalog
try:
    attempts=[]
    def fake_probe(name,url,cfg):
        attempts.append(url)
        return {"status":"available_catalog" if url=="https://hnx.vn/" else "unavailable"}
    router.probe_catalog=fake_probe
    h=router.probe_channel("HNX",cfg)
    assert h["status"]=="available_catalog" and h["ticker_query_verified"] is False
    assert attempts==["https://www.hnx.vn/","https://hnx.vn/"]
finally:
    router.probe_catalog=old_probe
assert any(q["channel"]=="HNX" and '"IDC"' in q["query"] for row in out if row["ticker"]=="IDC" for q in row["discovery_queries"])
assert all(not row["production_eligible"] for row in out)
print("PASS alternate official endpoints and targeted correction queries")

# Same scope and period: an authenticated reviewed report wins over self-prepared.
from financial_source_router import select_canonical_report
target=dict(ticker="DPG",period="2026-H1",scope="consolidated",accounting_basis="2026")
original=dict(target,version="issuer_original",source_identity="original",disclosure_channel="HOSE",
    signed_source=True,official_filing_verified=True,visual_verified=True,
    affected_fields_reconciled=True,opinion_affected_fields_cleared=True)
reviewed=dict(original,version="reviewed",source_identity="reviewed")
def choose(rows):
    return select_canonical_report(rows,cfg,**target)
assert choose([original,reviewed]) == reviewed
assert choose([reviewed,original]) == reviewed
for field in ("signed_source","official_filing_verified","visual_verified","affected_fields_reconciled","opinion_affected_fields_cleared"):
    assert choose([original,dict(reviewed,**{field:False})]) == original
for field,value in (("period","2026-Q2"),("scope","parent"),("ticker","HHV"),("accounting_basis","2025"),("disclosure_channel","WiData")):
    assert choose([original,dict(reviewed,**{field:value})]) == original
assert choose([reviewed,dict(reviewed,source_identity="conflicting")]) is None
assert choose([reviewed,dict(reviewed)]) == reviewed
amendment=dict(reviewed,version="verified_signed_amendment",source_identity="amended")
assert choose([reviewed,amendment]) == reviewed
assert choose([reviewed,dict(amendment,supersession_verified=True)])["version"] == "verified_signed_amendment"
assert choose([reviewed,dict(reviewed,version="audited",source_identity="audited")])["version"] == "audited"
assert all(row["canonical_version_priority"] == cfg["canonical_report_policy"]["version_priority"] for row in out)
print("PASS R15 canonical report priority, source, scope, period, opinion and conflict gates")

# R16 accepts a directly transcribed official figure with documented discrepancy,
# but never relaxes the separate-quarter, identity, source or opinion gates.
printed=dict(reviewed,value_basis="official_as_printed",source_identity_verified=True,
    unit_verified=True,transcription_verified=True,visual_verified=False,
    affected_fields_reconciled=False,discrepancy_note="Test: printed subtotal differs from components; retain printed value")
assert choose([original,printed])==printed
assert choose([original,dict(printed,affected_fields_reconciled=True,discrepancy_note="")])["source_identity"]=="reviewed"
for k in ("signed_source","official_filing_verified","opinion_affected_fields_cleared",
          "source_identity_verified","unit_verified","transcription_verified"):
    assert choose([original,dict(printed,**{k:False})])==original,k
for change in ({"discrepancy_note":""},{"value_basis":"derived_quarter"},
               {"value_basis":"mixed_basis"},{"scope":"parent"},{"period":"2026-Q2"},
               {"disclosure_channel":"WiData"}):
    assert choose([original,dict(printed,**change)])==original,change
assert choose([printed,dict(printed,source_identity="conflicting")]) is None
assert choose([original,dict(printed,version="verified_signed_amendment")])==original
print("PASS R16 closed queue produces zero repeat routes; targeted review only; clear official printed values with discrepancy note; derived values still gated")
