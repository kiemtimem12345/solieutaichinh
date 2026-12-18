#!/usr/bin/env python3
"""Merge only the bot's monetary-data-only PR after every required CI workflow passes."""
import json
import os
import subprocess
import sys
from sync_money import FILES
REPO=os.environ["GITHUB_REPOSITORY"]
EXPECTED=set(["ACB browser acceptance","BSR browser acceptance","DPG browser acceptance","FPT browser acceptance","GAS browser acceptance","GEG browser acceptance","HCM browser acceptance","HHV browser acceptance","IDC browser acceptance","KBC browser acceptance","KDH browser acceptance","MBB browser acceptance","NLG browser acceptance","NVL browser acceptance","PLX browser acceptance","SSI browser acceptance","TCX browser acceptance","VCB browser acceptance","VCI browser acceptance","VCK browser acceptance","VDS browser acceptance","VHM browser acceptance","VIX browser acceptance","VND browser acceptance","Validate financial snapshots"])
BRANCH="automation/money-latest"
def gh(path):
    return json.loads(subprocess.check_output(["gh","api",path],text=True))
def main():
    number=int(sys.argv[1])
    p=gh(f"repos/{REPO}/pulls/{number}")
    if p["state"]!="open" or p["draft"] or p["base"]["ref"]!="main" or p["head"]["ref"]!=BRANCH or p["head"]["repo"]["full_name"]!=REPO:
        raise SystemExit("Not an eligible automation PR")
    files=gh(f"repos/{REPO}/pulls/{number}/files?per_page=100")
    if not files or p["changed_files"]!=len(files) or any(f["filename"] not in {"data/"+x for x in FILES} or f["status"]!="modified" for f in files):
        raise SystemExit("Unexpected changed files")
    sha=p["head"]["sha"]
    if p["base"]["sha"]!=gh(f"repos/{REPO}/branches/main")["commit"]["sha"] or p["mergeable"] is not True:
        print("Base changed or mergeability unknown; no merge");return
    comparison=gh(f"repos/{REPO}/compare/{p['base']['sha']}...{sha}")
    if comparison["status"]!="ahead" or comparison["behind_by"]!=0:
        print("Bot branch is stale; no merge");return
    runs=gh(f"repos/{REPO}/actions/runs?head_sha={sha}&event=pull_request&per_page=100")
    if runs["total_count"]>100: raise SystemExit("Incomplete workflow enumeration")
    by_name={}
    for r in sorted(runs["workflow_runs"],key=lambda r:r["id"]):
        by_name[r["name"]]=r
    if not EXPECTED.issubset(by_name) or any(r["conclusion"]!="success" or r["status"]!="completed" for r in by_name.values()):
        print("CI incomplete or failed; no merge");return
    result=subprocess.run(["gh","api","--method","PUT",f"repos/{REPO}/pulls/{number}/merge","-f","merge_method=merge","-f","sha="+sha],check=True,capture_output=True,text=True)
    if not json.loads(result.stdout).get("merged"): raise SystemExit("Merge was not accepted")
    print("Merged exact verified head "+sha)
if __name__=="__main__": main()
