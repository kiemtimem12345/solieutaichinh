"""Reusable fail-closed source evidence and accounting policy. All page numbers are 1-based."""
import re
from decimal import Decimal

OWNERSHIP = r"cổ phiếu (?:phổ thông )?đang lưu hành|ordinary shares outstanding|shares in circulation|cổ phiếu quỹ|treasury shares"

def select_pages(texts, *, required_pages=(), fallback_pages=(), pattern=OWNERSHIP, cap=36):
    """Never use a watermark-only text layer as evidence of missing ownership.
    Explicit pages are retained; an unlocated note needs bounded visual fallback.
    Raises if a required page cannot be rendered instead of silently truncating.
    """
    n=len(texts)
    required=set(required_pages)
    fallback=set(fallback_pages)
    if not n or any(type(x) is not int or not 1<=x<=n for x in required|fallback):
        raise ValueError("invalid required/fallback page")
    matches={i+1 for i,t in enumerate(texts) if re.search(pattern,t,re.I)}
    selected=required|(matches if matches else fallback)
    if not matches and not fallback:
        raise ValueError("note not located; supply bounded visual fallback pages")
    if len(selected)>cap:
        raise ValueError("page cap exceeded; split requested evidence into batches")
    return {"pages":sorted(selected),"note_matches":sorted(matches),
            "mode":"text_locator" if matches else "bounded_visual_fallback",
            "note_status":"pending_visual_review"}

def residual_policy(residual, reference, *, independent_source_agrees=False,
                    printed_total_verified=False):
    """Tolerance permits a documented discrepancy, never invents a missing component."""
    residual,reference=Decimal(residual),abs(Decimal(reference))
    if residual==0:
        return "exact"
    if (reference and abs(residual)<=reference*Decimal("0.001")
            and independent_source_agrees and printed_total_verified):
        return "accept_printed_total_with_disclosed_residual"
    return "quarantine_affected_components"

def quarter_average_return(profit, beginning, ending):
    """Annualized single-quarter return; same scope, adjacent quarter balances."""
    avg=(Decimal(beginning)+Decimal(ending))/2
    if avg<=0:
        raise ValueError("nonpositive average denominator")
    return (Decimal(profit)*400/avg).quantize(Decimal("0.01"))

def check_cash(cfo,cfi,cff,net,opening,fx,closing):
    return cfo+cfi+cff==net and opening+net+fx==closing

def check_ownership(total_equity,nci,shares,price):
    """Consolidated P/B only with separately verified ordinary shares and NCI."""
    if any(v is None for v in (total_equity,nci,shares,price)):
        return None
    parent=Decimal(total_equity)-Decimal(nci)
    if parent<=0 or shares<=0 or price<=0:
        return None
    return (Decimal(shares)*Decimal(price)/parent).quantize(Decimal("0.01"))

def reuse_or_recover(status, artifact_available, fingerprint_changed=False):
    """An expired artifact alone must not invalidate an already verified field."""
    if fingerprint_changed:
        return "review_new_evidence"
    if status in ("verified","complete","terminal_manual_review"):
        return "skip"
    return "reuse_artifact" if artifact_available else "recover_missing_only"
