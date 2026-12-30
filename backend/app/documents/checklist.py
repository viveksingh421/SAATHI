"""Pre-submission document checker.

Compares a scheme's required-document list (free-text strings in the scheme
catalogue) with the user's vault, category by category, and reports for each
requirement whether it is satisfied, found-but-needs-attention, missing, or
could not be matched automatically (manual review). Documents marked
"(if applicable)" / "(if required)" are flagged optional.
"""

from __future__ import annotations

from datetime import datetime, timezone

from ..schemes.catalogue import get_scheme
from . import constants as C

# Best-first ordering when several documents share a category.
_STATUS_RANK = {
    C.STATUS_VERIFIED: 0,
    C.STATUS_NEEDS_ATTENTION: 1,
    C.STATUS_UNABLE: 2,
    C.STATUS_EXPIRED: 3,
}


def classify_required(document_label: str) -> tuple[str, bool]:
    """Returns (category_key, optional) for one required-document string."""
    low = document_label.lower()
    optional = "if applicable" in low or "if required" in low
    for category, keywords in C.CLASSIFY_RULES:
        if any(k in low for k in keywords):
            return category, optional
    return "other", optional


def build_checklist(scheme_id: str, documents: list) -> dict | None:
    """documents: the user's VaultDocument rows (any order)."""
    scheme = get_scheme(scheme_id)
    if scheme is None:
        return None

    by_category: dict[str, list] = {}
    for doc in documents:
        by_category.setdefault(doc.category, []).append(doc)
    for group in by_category.values():
        group.sort(key=lambda d: (_STATUS_RANK.get(d.verification_status, 9), d.title.lower()))

    items: list[dict] = []
    summary = {"total": 0, "satisfied": 0, "needs_attention": 0, "missing": 0, "manual_review": 0, "optional": 0}
    for required in scheme.get("documents") or []:
        category, optional = classify_required(required)
        summary["total"] += 1
        if optional:
            summary["optional"] += 1
        item = {
            "required_document": required,
            "category": category,
            "category_label": C.CATEGORIES[category]["label"],
            "optional": optional,
            "status": None,
            "matched_document": None,
            "reasons": [],
        }
        candidates = by_category.get(category) or []
        if category == "other":
            item["status"] = "manual_review"
            item["reasons"] = [
                "We could not automatically match this requirement to a vault category. "
                "Check the scheme's official document list against your vault manually."
            ]
        elif not candidates:
            item["status"] = "missing"
            label = C.CATEGORIES[category]["label"]
            suffix = " (optional for this scheme)" if optional else ""
            item["reasons"] = [f"No {label} is stored in your vault yet{suffix}. Upload one before applying."]
        else:
            best = candidates[0]
            item["matched_document"] = {
                "id": best.id,
                "title": best.title,
                "status": best.verification_status,
                "status_label": C.STATUS_LABELS.get(best.verification_status, best.verification_status),
            }
            if best.verification_status == C.STATUS_VERIFIED:
                item["status"] = "satisfied"
                item["reasons"] = [f"“{best.title}” is in your vault and its readable details match your profile."]
            elif best.verification_status == C.STATUS_EXPIRED:
                item["status"] = "needs_attention"
                item["reasons"] = [f"“{best.title}” is in your vault, but it has expired. Upload a renewed copy."]
            elif best.verification_status == C.STATUS_UNABLE:
                item["status"] = "needs_attention"
                item["reasons"] = [f"“{best.title}” is in your vault, but we could not read it automatically — "
                                   "check the preview yourself or upload a clearer copy."]
            else:  # needs_attention
                item["status"] = "needs_attention"
                item["reasons"] = [f"“{best.title}” is in your vault, but needs attention: {best.verification_summary}"]
        summary[item["status"]] += 1
        items.append(item)

    # Reading order for the user: problems first, optional items last.
    order = {"missing": 0, "needs_attention": 1, "manual_review": 2, "satisfied": 3}
    items.sort(key=lambda i: (order[i["status"]], i["optional"], i["required_document"].lower()))

    return {
        "scheme_id": scheme["id"],
        "scheme_title": scheme["title"],
        "official_url": scheme.get("officialUrl"),
        "summary": summary,
        "vault_total": len(documents),
        "items": items,
        "disclaimer": C.CHECKLIST_DISCLAIMER,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
