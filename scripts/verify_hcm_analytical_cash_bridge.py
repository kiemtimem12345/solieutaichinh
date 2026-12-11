"""Exact VND analytical bridge; never authorizes official CFO or cash reclassification."""
import json
from copy import deepcopy
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))
def verify(q,h,n,b,row):
    t0,t9=n["opening_term_deposits"],n["closing_term_deposits"]
    w0=n["opening_short_term_warrant_collateral"]+n["opening_long_term_warrant_collateral"]
    w9=n["closing_warrant_collateral"]
    assert t0+w0-t9-w9==314307914281, "signed B03 code32"
    assert t9+w9==q["htm"]
    assert q["opening_ytd"]+t0==h["opening"]==b["opening_2026_vnd"]
    assert b["opening_q3_vnd"]==h["closing"]
    assert b["closing_q3_vnd"]==q["closing_ytd"]+t9
    assert b["term_deposit_adjustment_to_ytd_cfo_vnd"]==t9-t0
    assert b["cfo_ytd_vnd"]==q["cfo_ytd"]+t9-t0
    assert b["cfo_q3_vnd"]==b["cfo_ytd_vnd"]-h["cfo"]==5689074881487
    assert b["cfi_q3_vnd"]==q["cfi_ytd"]-h["cfi"]
    assert b["cff_q3_vnd"]==q["cff_ytd"]-h["cff"]
    assert b["net_q3_vnd"]==b["closing_q3_vnd"]-b["opening_q3_vnd"]
    assert b["opening_2026_vnd"]+b["cfo_ytd_vnd"]+q["cfi_ytd"]+q["cff_ytd"]==b["closing_q3_vnd"]
    assert b["cfo_q3_vnd"]+b["cfi_q3_vnd"]+b["cff_q3_vnd"]==b["net_q3_vnd"]
    assert b["production_eligible"] is False and b["new_basis_cfo"] is None
    assert all(row.get(k) is None for k in ("operating_cash_flow","cash_beginning","net_cash_change"))
    assert abs(row["cash_and_equivalents"]*1000000-q["cash"])<0.5
    published=row["source_validation"]["analytical_cash_bridge"]
    assert published["classification"]=="analytical_only_not_reported_cashflow"
    assert published["basis"]=="prior_presentation_term_deposit_bridge"
    assert published["official_cfo_resolved"] is False and published["unit"]=="VND"
    for field in ("opening","closing","cfo","cfi","cff","net"):
        assert published[field+"_vnd"]==b[field+"_q3_vnd"], "Analytical display metadata differs from ledger"

def main():
    s=read("reports/source-audits/HCM-2026Q3-visual-exact-vnd-cash-vintage.json")
    b=read("reports/source-audits/HCM-2026Q3-targeted-deposit-recovery.json")["old_basis_analytical_bridge"]
    row=next(x for x in read("data/financials-HCM.json")["items"] if x["period"]=="2026-Q3")
    q,h,n=s["q3_exact_vnd"],s["h1_reviewed_exact_vnd"],s["additional_visual_review"]["q3_note3_2b"]
    verify(q,h,n,b,row)
    for field,val in (("term_deposit_adjustment_to_ytd_cfo_vnd",-b["term_deposit_adjustment_to_ytd_cfo_vnd"]),("closing_q3_vnd",b["closing_q3_vnd"]+n["closing_warrant_collateral"]),("production_eligible",True),("new_basis_cfo",b["cfo_q3_vnd"])):
        bad=deepcopy(b);bad[field]=val
        try: verify(q,h,n,bad,row)
        except AssertionError: pass
        else: raise AssertionError("Tamper accepted: "+field)
    bad=deepcopy(row);bad["operating_cash_flow"]=b["cfo_q3_vnd"]/1000000
    try: verify(q,h,n,b,bad)
    except AssertionError: pass
    else: raise AssertionError("Analytical CFO overwritten into official field")
    print("PASS HCM analytical bridge exact VND, code32, 5 negative guards; official CFO remains null")
if __name__=="__main__": main()
