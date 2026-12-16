import json
from financial_source_router import load_config, official_host, route_for, evidence_gate, plan, ROOT
cfg = load_config()
assert route_for("HOSE",cfg)["active"][:3] == ["HOSE","IR","SSC"]
assert route_for("HNX",cfg)["active"][:3] == ["HNX","IR","SSC"]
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
out=plan(queue,cfg,{"SSC":"unavailable"})
assert len(out)==sum(x.get("production_eligible") is not True for x in queue["items"])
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
