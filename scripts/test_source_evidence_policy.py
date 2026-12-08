from decimal import Decimal
from source_evidence_policy import select_pages,residual_policy,quarter_average_return,check_cash,check_ownership,reuse_or_recover
def rejects(fn):
    try:
        fn()
    except ValueError:
        return
    raise AssertionError("expected fail-closed rejection")
scan=["Văn bản được tải lên hệ thống eoffice.bsr.com.vn."]*35
x=select_pages(scan, fallback_pages=range(26,36))
assert x["pages"]==list(range(26,36)) and x["mode"]=="bounded_visual_fallback"
assert x["note_status"]=="pending_visual_review"
texts=scan.copy(); texts[29]="Cổ phiếu phổ thông đang lưu hành"
x=select_pages(texts, required_pages=(4,5,6),fallback_pages=range(26,36))
assert x["pages"]==[4,5,6,30] and x["note_matches"]==[30]
rejects(lambda:select_pages(scan))
rejects(lambda:select_pages(scan,required_pages=(36,),fallback_pages=(30,)))
rejects(lambda:select_pages(scan,fallback_pages=range(1,36),cap=10))
assert residual_policy(0,1)=="exact"
assert residual_policy(126000000,21650287282676)=="quarantine_affected_components"
assert residual_policy(100,100000,independent_source_agrees=True,printed_total_verified=True)=="accept_printed_total_with_disclosed_residual"
assert residual_policy(101,100000,independent_source_agrees=True,printed_total_verified=True)=="quarantine_affected_components"
assert quarter_average_return(7461026305134,106786103441091,105418649698732)==Decimal("28.13")
assert quarter_average_return(7461026305134,68778606335250,74359830656848)==Decimal("41.70")
rejects(lambda:quarter_average_return(100,0,0))
assert check_cash(5258073731078,-21662245604639,-5354473578845,-21758645452406,28994990599830,389477621175,7625822768599)
assert not check_cash(5258073731078,-21662245604639,-5354473578845,-21758645452406,28994990599830,0,7625822768599)
assert check_ownership(74359830656848,None,5007299686,24150) is None
assert check_ownership(74359830656848,33035023480,None,24150) is None
assert check_ownership(74359830656848,33035023480,5007299686,24150)==Decimal("1.63")
assert reuse_or_recover("verified",False)=="skip"
assert reuse_or_recover("terminal_manual_review",False)=="skip"
assert reuse_or_recover("pending",False)=="recover_missing_only"
assert reuse_or_recover("pending",True)=="reuse_artifact"
assert reuse_or_recover("verified",True,True)=="review_new_evidence"
print("PASS source evidence policy: 20 checks covering scan fallback, no silent truncation, exact cash, tolerance, P/B, quarter ROA/ROE, and selective recovery")
