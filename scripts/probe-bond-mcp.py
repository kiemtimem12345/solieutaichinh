"""Read-only MCP metadata preflight. No data tool calls, ingestion, or cron.

Provider: https://dulieukinhte.com/ket-noi-ai . The documented personal token
must be supplied securely as DLKT_MCP_TOKEN, never in arguments or files.
A successful handshake verifies connectivity/schema discovery only, not data
rights, history, or permission to run a collector.
"""
import argparse
import datetime as dt
import io
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
ENDPOINT = "https://mcp.dulieukinhte.com/mcp"
TOKEN_ENV = "DLKT_MCP_TOKEN"
PROTOCOL = "2025-06-18"
SUPPORTED = {"2025-03-26", PROTOCOL, "2025-11-25"}
MAX_BYTES = 512 * 1024
EXPECTED = {"get_dataset", "get_series", "search_data", "list_datasets", "latest_updates"}
TENORS = (3, 6, 9, 12, 24, 36, 60, 84, 120, 180, 240)
START = dt.date(2025, 1, 1)


class ProbeError(Exception):
    """Only locally defined, redacted status codes may become public."""

    def __init__(self, status, *, phase=None, http_status=None):
        super().__init__(status)
        self.phase = phase
        self.http_status = http_status

    def diagnostic(self):
        result = {"status": str(self), "data_calls": 0,
                  "automated_collection_approved": False}
        # Only allow fixed protocol stages and numeric HTTP status. Never
        # include headers, response body, token, session ID, or remote error text.
        if self.phase in {"initialize", "notifications/initialized", "tools/list"}:
            result["phase"] = self.phase
        if type(self.http_status) is int and 100 <= self.http_status <= 599:
            result["http_status"] = self.http_status
        return result


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fail(status, *, phase=None, http_status=None):
    raise ProbeError(status, phase=phase, http_status=http_status)


def decode_response(response, expected_id):
    """Bound response size and stop reading SSE once the matching reply arrives."""
    ctype = response.headers.get("Content-Type", "").split(";", 1)[0].lower()
    if ctype == "application/json":
        raw = response.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            fail("response_too_large")
        obj = json.loads(raw)
    elif ctype == "text/event-stream":
        count, data = 0, []
        obj = None
        while True:
            line = response.readline(MAX_BYTES - count + 1)
            count += len(line)
            if count > MAX_BYTES:
                fail("response_too_large")
            if not line:
                fail("missing_rpc_reply")
            if not line.strip():
                if data:
                    candidate = json.loads(b"\n".join(data))
                    data = []
                    if isinstance(candidate, dict) and candidate.get("id") == expected_id:
                        obj = candidate
                        break
            elif line.startswith(b"data:"):
                data.append(line[5:].strip())
    else:
        fail("unexpected_content_type")
    if not isinstance(obj, dict) or obj.get("jsonrpc") != "2.0" or obj.get("id") != expected_id:
        fail("invalid_rpc_reply")
    if "error" in obj or not isinstance(obj.get("result"), dict):
        fail("rpc_error")
    return obj["result"]


class Client:
    def __init__(self, token, opener=None):
        if not isinstance(token, str) or not token or len(token) > 8192 or not re.fullmatch(r"[!-~]+", token):
            fail("invalid_or_missing_token")
        self.token = token
        self.opener = opener or urllib.request.build_opener(NoRedirect())
        self.session = None
        self.protocol = None

    def post(self, method, request_id, params=None):
        # Deliberately no generic tools/call interface: preflight is metadata only.
        if method not in {"initialize", "notifications/initialized", "tools/list"}:
            fail("method_not_allowed")
        body = {"jsonrpc": "2.0", "method": method}
        if request_id is not None:
            body["id"] = request_id
        if params is not None:
            body["params"] = params
        headers = {"Authorization": "Bearer " + self.token,
                   "Accept": "application/json, text/event-stream",
                   "Content-Type": "application/json"}
        if self.protocol:
            headers["MCP-Protocol-Version"] = self.protocol
        if self.session:
            headers["Mcp-Session-Id"] = self.session
        req = urllib.request.Request(ENDPOINT, data=json.dumps(body).encode(), headers=headers, method="POST")
        try:
            with self.opener.open(req, timeout=20) as response:
                if request_id is None:
                    if response.status not in (202, 204):
                        fail("unexpected_notification_status")
                    return None
                if response.status != 200:
                    fail("unexpected_http_status")
                if method == "initialize":
                    sid = response.headers.get("Mcp-Session-Id")
                    if sid is not None and (len(sid) > 256 or not re.fullmatch(r"[!-~]+", sid)):
                        fail("invalid_session_header")
                    self.session = sid
                return decode_response(response, request_id)
        except urllib.error.HTTPError as err:
            # Do not print the exception text, auth headers, redirect URL, or response body.
            if err.code in (401, 403):
                fail("authentication_or_access_denied", phase=method, http_status=err.code)
            if err.code == 429:
                fail("rate_limited", phase=method, http_status=err.code)
            if 300 <= err.code < 400:
                fail("redirect_refused", phase=method, http_status=err.code)
            fail("http_failure", phase=method, http_status=err.code)
        except (urllib.error.URLError, TimeoutError, OSError):
            fail("network_or_tls_failure", phase=method)
        except (UnicodeError, ValueError):
            fail("invalid_json_response", phase=method)

    def discover(self):
        init = self.post("initialize", 1, {"protocolVersion": PROTOCOL, "capabilities": {},
                         "clientInfo": {"name": "solieutaichinh-bond-preflight", "version": "1.0"}})
        version = init.get("protocolVersion")
        if version not in SUPPORTED:
            fail("unsupported_protocol")
        if not isinstance(init.get("capabilities"), dict) or "tools" not in init["capabilities"]:
            fail("tools_not_advertised")
        self.protocol = version
        self.post("notifications/initialized", None)
        listing = self.post("tools/list", 2)
        if listing.get("nextCursor"):
            fail("tool_list_paginated_needs_review")
        tools = listing.get("tools")
        if not isinstance(tools, list) or len(tools) > 100:
            fail("invalid_tools_schema")
        schemas = {}
        for tool in tools:
            if not isinstance(tool, dict) or tool.get("name") not in EXPECTED:
                continue
            name = tool["name"]
            schema = tool.get("inputSchema")
            if name in schemas or not isinstance(schema, dict) or schema.get("type") != "object":
                fail("invalid_tools_schema")
            props = schema.get("properties", {})
            required = schema.get("required", [])
            if not isinstance(props, dict) or not isinstance(required, list):
                fail("invalid_tools_schema")
            if len(props) > 50 or any(not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,63}", k) for k in props):
                fail("invalid_tools_schema")
            if any(not isinstance(k, str) or k not in props for k in required):
                fail("invalid_tools_schema")
            # Only schema keys and primitive types; no descriptions, defaults, secret values or source payloads.
            kinds = {"array", "object", "boolean", "string", "number", "integer", "null"}
            schemas[name] = {"properties": {k: (v.get("type") if isinstance(v, dict) and
                              isinstance(v.get("type"), str) and v["type"] in kinds else "review")
                              for k, v in sorted(props.items())}, "required": sorted(set(required))}
        if not {"get_dataset", "get_series"}.issubset(schemas):
            fail("required_tools_missing")
        return {"status": "metadata_verified", "protocol": version, "tools": schemas,
                "data_calls": 0, "data_authenticity_verified": False, "public_ingestion_approved": False,
                "automated_collection_approved": False}


def coverage(snapshot, through):
    """Read only actual dates from checked-in observations, never infer market sessions."""
    observed = {n: set() for n in TENORS}
    for row in snapshot.get("bond_yield_history", []):
        if row.get("source_id") != "dulieukinhte" or row.get("method") != "dulieukinhte_secondary_daily":
            continue
        if row.get("tenor_months") not in observed:
            fail("unexpected_snapshot_tenor")
        day = dt.date.fromisoformat(row["date"])
        if START <= day <= through:
            observed[row["tenor_months"]].add(day)
    union = set().union(*observed.values())
    common = set.intersection(*observed.values())
    result = {}
    for tenor, dates in observed.items():
        result[str(tenor)] = {"observations": len(dates),
                              "first_date": min(dates).isoformat() if dates else None,
                              "last_date": max(dates).isoformat() if dates else None,
                              "missing_on_other_observed_dates": sorted(d.isoformat() for d in union - dates)}
    return {"status": "coverage_only_not_collection_plan", "scope_start": START.isoformat(),
            "through": through.isoformat(), "observations": sum(map(len, observed.values())),
            "observed_dates": len(union), "all_tenor_dates": len(common),
            "unobserved_prefix_end": (min(union)-dt.timedelta(days=1)).isoformat() if union and min(union)>START else None,
            "unobserved_suffix_start": (max(union)+dt.timedelta(days=1)).isoformat() if union and max(union)<through else None,
            "tenors": result, "trading_calendar_verified": False,
            "data_calls": 0, "automated_collection_approved": False,
            "next_probe": "discover actual dataset/method and allowed date range after source authorization, then request a small sample only"}


def selftest():
    class Reply(io.BytesIO):
        def __init__(self, payload=b"", status=200, headers=None):
            super().__init__(payload)
            self.status = status
            self.headers = headers or {}
    def rpc(rid, result):
        return json.dumps({"jsonrpc": "2.0", "id": rid, "result": result}).encode()
    init = {"protocolVersion": PROTOCOL, "capabilities": {"tools": {}}}
    listing = {"tools": [{"name": name, "inputSchema": {"type": "object", "properties":
               {"ids": {"type": "array", "description": "must not leak", "default": "secret"}}, "required": ["ids"]}}
               for name in ["get_dataset", "get_series"]]}
    class Mock:
        def __init__(self, third=None):
            self.sent = []
            self.responses = [Reply(rpc(1, init), headers={"Content-Type": "application/json", "Mcp-Session-Id": "synthetic-sid"}),
                              Reply(status=202), third or Reply(b"event: message\ndata: "+rpc(2, listing)+b"\n\n",
                              headers={"Content-Type": "text/event-stream"})]
        def open(self, req, timeout):
            self.sent.append((req.full_url, json.loads(req.data), dict(req.header_items()), timeout))
            return self.responses.pop(0)
    mock = Mock()
    result = Client("synthetic-test-token", mock).discover()
    assert result["status"] == "metadata_verified" and result["data_calls"] == 0
    assert result["automated_collection_approved"] is False
    assert result["tools"]["get_series"]["properties"] == {"ids": "array"}
    assert "secret" not in json.dumps(result) and "synthetic" not in json.dumps(result)
    assert [r[1]["method"] for r in mock.sent] == ["initialize", "notifications/initialized", "tools/list"]
    assert all(r[0] == ENDPOINT and r[3] == 20 for r in mock.sent)
    assert mock.sent[2][2]["Mcp-session-id"] == "synthetic-sid"
    assert mock.sent[2][2]["Mcp-protocol-version"] == PROTOCOL
    checks = 1
    def rejected(fn, status, phase=None, http_status=None):
        nonlocal checks
        try:
            fn()
        except ProbeError as e:
            assert str(e) == status, str(e)
            details = e.diagnostic()
            assert details.get("phase") == phase
            assert details.get("http_status") == http_status
            assert details["data_calls"] == 0 and not details["automated_collection_approved"]
            assert "synthetic" not in json.dumps(details) and "do not expose" not in json.dumps(details)
            checks += 1
        else:
            raise AssertionError("Should refuse " + status)
    for code, status in [(401,"authentication_or_access_denied"), (403,"authentication_or_access_denied"),
                         (429,"rate_limited"), (302,"redirect_refused"), (500,"http_failure")]:
        class Denied:
            def open(self, req, timeout):
                raise urllib.error.HTTPError(req.full_url, code, "do not expose", {}, None)
        rejected(lambda: Client("synthetic", Denied()).discover(), status, "initialize", code)
    for rejected_stage, code in [("notifications/initialized", 401), ("tools/list", 403)]:
        class StageDenied(Mock):
            def open(self, req, timeout):
                if json.loads(req.data)["method"] == rejected_stage:
                    raise urllib.error.HTTPError(req.full_url, code, "do not expose", {}, None)
                return super().open(req, timeout)
        rejected(lambda: Client("synthetic", StageDenied()).discover(),
                 "authentication_or_access_denied", rejected_stage, code)
    rejected(lambda: Client(""), "invalid_or_missing_token")
    rejected(lambda: Client("bad\nheader"), "invalid_or_missing_token")
    rejected(lambda: Client("synthetic", Mock()).post("tools/call", 3, {}), "method_not_allowed")
    rejected(lambda: Client("synthetic", Mock(Reply(rpc(2,{"tools": [],"nextCursor":"x"}),headers={"Content-Type":"application/json"}))).discover(), "tool_list_paginated_needs_review")
    rejected(lambda: Client("synthetic", Mock(Reply(rpc(2,{"tools": []}),headers={"Content-Type":"application/json"}))).discover(), "required_tools_missing")
    rejected(lambda: decode_response(Reply(b"x"*(MAX_BYTES+1),headers={"Content-Type":"application/json"}), 1), "response_too_large")
    rejected(lambda: decode_response(Reply(rpc(7, {}),headers={"Content-Type":"application/json"}), 1), "invalid_rpc_reply")
    assert NoRedirect().redirect_request(None,None,302,"",{}, "https://other.invalid") is None
    sample = {"bond_yield_history":[{"source_id":"dulieukinhte","method":"dulieukinhte_secondary_daily",
               "tenor_months": n,"date":"2026-11-05"} for n in TENORS]}
    cov = coverage(sample, dt.date(2026,12,20))
    assert cov["observations"] == 11 and cov["all_tenor_dates"] == 1
    assert cov["unobserved_prefix_end"] == "2026-11-04" and cov["unobserved_suffix_start"] == "2026-11-06"
    assert cov["trading_calendar_verified"] is False
    print(f"PASS: {checks+2} preflight/coverage cases; no provider calls or snapshot writes")


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--selftest", action="store_true")
    group.add_argument("--live-metadata", action="store_true")
    group.add_argument("--coverage", action="store_true")
    args = parser.parse_args()
    if args.selftest:
        selftest()
        return 0
    if args.coverage:
        snapshot = json.loads((ROOT/"data/category-data.json").read_text(encoding="utf-8"))
        today = dt.datetime.now(ZoneInfo("Asia/Ho_Chi_Minh")).date()
        print(json.dumps(coverage(snapshot,today), ensure_ascii=False, indent=2))
        return 0
    token = os.environ.get(TOKEN_ENV)
    if not token:
        print(json.dumps({"status":"blocked_missing_secret", "data_calls":0,
                          "automated_collection_approved":False}))
        return 2
    try:
        print(json.dumps(Client(token).discover(), ensure_ascii=False, indent=2))
    except ProbeError as e:
        print(json.dumps(e.diagnostic()))
        return 2
    except Exception:
        # Keep credential/remote response details out of CI logs.
        print(json.dumps({"status":"unexpected_preflight_failure", "data_calls":0,
                          "automated_collection_approved":False}))
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
