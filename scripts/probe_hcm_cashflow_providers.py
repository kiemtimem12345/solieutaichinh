"""Read-only FHSC probe. No credentials or provider financial values in public logs."""
import importlib.metadata
import json
import os
from pathlib import Path
import sys

def main():
    from vnstock import Fundamental
    version = importlib.metadata.version("vnstock")
    if version != "6.0.2":
        raise RuntimeError("Unexpected vnstock version")
    hcm = Fundamental().equity("HCM")
    if not callable(hcm.cash_flow):
        raise RuntimeError("Missing cash_flow API")
    print("PASS pinned vnstock 6.0.2 import and Fundamental cash_flow interface")
    if "--self-test" in sys.argv:
        return
    if not os.environ.get("FHSC_API_KEY"):
        print("BLOCKED_MISSING_FHSC_API_KEY")
        raise SystemExit(2)
    df = hcm.cash_flow(company_type="securities",period="quarter",source="fhsc",format="long",lang="vi",compat="v6")
    if df.empty:
        raise RuntimeError("Empty FHSC response")
    # Provider data stays local; no full financial response in public CI logs/artifacts.
    print(json.dumps({"source":"fhsc","rows":len(df),"columns":[str(c) for c in df.columns],"release_eligible":False,"status":"response_received_basis_unverified"},ensure_ascii=False))
if __name__ == "__main__":
    main()
