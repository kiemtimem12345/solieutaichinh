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
