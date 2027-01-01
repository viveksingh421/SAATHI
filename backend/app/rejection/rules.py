"""Conservative extraction of *explicitly stated* rejection reasons, plus indicative checks.

Design rule: `confirmedReasons` may ONLY contain a reason whose wording actually appears in
the citizen's rejection text or readable notice. Everything inferred from the profile,
vault or LLM is placed in `possibleCauses` with an explicit basis and disclaimer.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from ..portfolio.schemas import EngineProfileOut

DISCLAIMER = (
    "Indicative guidance only. Confirmed reasons are phrases read directly from the text or "
    "notice you provided; possible causes are AI-generated or inferred comparisons and may be "
    "wrong. Only the scheme authority can explain an official rejection or decide an appeal."
)


@dataclass(frozen=True)
class ReasonPattern:
    code: str
    title: str
    pattern: re.Pattern[str]
    simple: str
    action: str
    document_hints: tuple[str, ...] = ()


def _p(expr: str) -> re.Pattern[str]:
    return re.compile(expr, re.IGNORECASE)


# Order matters: specific income/bank/document rules before generic ones.
REASON_PATTERNS: tuple[ReasonPattern, ...] = (
    ReasonPattern(
        "income_exceeds",
        "Family income above the stated limit",
        _p(r"(?:family\s+)?income[^.\n]{0,60}(?:exceed|exceeds|exceeded|above|more than|greater than|over the|not within|crossed)|(?:income\s+(?:limit|ceiling|cap))[^.\n]{0,40}(?:exceed|exceeded|crossed)"),
        "The scheme says your family income was higher than the maximum allowed for this benefit.",
        "Check the scheme's current income ceiling and, if your situation changed, get an updated income certificate from the competent authority before reapplying.",
        ("Income Certificate",),
    ),
    ReasonPattern(
        "income_certificate_expired",
        "Income certificate expired or out of date",
        _p(r"income\s+certificate[^.\n]{0,50}(?:expired|not valid|validity\s+(?:over|expired)|outdated|stale|old)|(?:expired|outdated|stale)[^.\n]{0,40}income\s+certificate"),
        "The income certificate you submitted was no longer valid when the office checked it.",
        "Obtain a fresh income certificate with a valid issue/expiry date and upload the new copy.",
        ("Income Certificate",),
    ),
    ReasonPattern(
        "income_certificate_missing",
        "Income certificate missing or not attached",
        _p(r"income\s+certificate[^.\n]{0,45}(?:missing|not\s+(?:submitted|attached|uploaded|found)|absent|required)|(?:missing|not\s+(?:submitted|attached|uploaded))[^.\n]{0,45}income\s+certificate"),
        "The application did not include an income certificate.",
        "Upload a valid income certificate and check that the PDF/photo is readable before re-submitting.",
        ("Income Certificate",),
    ),
    ReasonPattern(
        "ekyc_pending",
        "e-KYC not completed or failed",
        _p(r"e-?kyc[^.\n]{0,50}(?:pending|not\s+(?:completed|done|verified)|failed|required|incomplete)|(?:pending|not\s+(?:completed|done))[^.\n]{0,30}e-?kyc"),
        "Your identity verification (e-KYC) was not complete, so the application could not be processed.",
        "Complete e-KYC on the official portal using your Aadhaar-linked mobile or biometric/face authentication. Never share an OTP with anyone.",
        ("Aadhaar Card", "Aadhaar-linked Mobile Number"),
    ),
    ReasonPattern(
        "bank_seeding",
        "Bank account or Aadhaar seeding problem",
        _p(r"(?:bank\s+account|account\s+number)[^.\n]{0,60}(?:not\s+(?:aadhaar[\s-]+)?(?:seeded|linked|verified|active)|mismatch|invalid|incorrect|wrong)|(?:aadhaar[^.\n]{0,40}(?:not\s+seeded|seeding\s+(?:pending|failed|not\s+done)))|(?:not\s+aadhaar[\s-]+seeded)|(?:dbt[^.\n]{0,40}(?:failed|not\s+credited|rejected))"),
        "The bank account or Aadhaar seeding could not be verified for payment.",
        "Confirm that your bank account is Aadhaar-seeded and your name matches your Aadhaar and bank records, then update it on the official portal.",
        ("Aadhaar-seeded Bank Passbook", "Bank Passbook"),
    ),
    ReasonPattern(
        "name_mismatch",
        "Applicant name does not match records",
        _p(r"(?:applicant\s+)?name[^.\n]{0,40}(?:mismatch|does\s+not\s+match|not\s+matching|different|discrepancy|not\s+same)|(?:mismatch|discrepancy)[^.\n]{0,30}(?:in\s+)?name"),
        "The name on the application did not match the name on your supporting records.",
        "Check spelling across Aadhaar, income certificate, marksheets and bank passbook; correct the application or get a corrected certificate if needed.",
    ),
    ReasonPattern(
        "dob_mismatch",
        "Date of birth does not match records",
        _p(r"(?:date\s+of\s+birth|dob)[^.\n]{0,40}(?:mismatch|does\s+not\s+match|not\s+matching|different|discrepancy)|(?:mismatch|discrepancy)[^.\n]{0,30}date\s+of\s+birth"),
        "The date of birth on the application differed from the supporting document.",
        "Verify the date on your birth/age proof and Aadhaar, and correct it consistently across your documents and the portal.",
        ("Birth / Age Proof",),
    ),
    ReasonPattern(
        "category_certificate",
        "Category or caste certificate problem",
        _p(r"(?:caste|category|obc|ebc|dnt|sc|st)\s+certificate[^.\n]{0,50}(?:invalid|expired|not\s+accepted|mismatch|not\s+(?:uploaded|submitted|attached)|missing)|(?:category|caste)[^.\n]{0,40}(?:not\s+eligible|does\s+not\s+match|not\s+verified)"),
        "The category/caste certificate could not be accepted or verified.",
        "Check that the certificate is current, issued by the competent authority, and lists the category claimed in the application.",
        ("Caste / Category Certificate",),
    ),
    ReasonPattern(
        "institution_verification",
        "Institution or nodal verification pending/failed",
        _p(r"(?:institution|college|school|nodal\s+officer)[^.\n]{0,60}(?:not\s+verified|verification\s+pending|did\s+not\s+verify|not\s+approved|not\s+recogni[sz]ed|not\s+on\s+nsp)|(?:management\s+quota|nri\s+quota)[^.\n]{0,40}(?:excluded|not\s+eligible)"),
        "The school, college or verifying officer did not confirm your enrolment or admission.",
        "Ask your institution's scholarship/nodal office to complete verification on the official portal and confirm the institution's approval status.",
        ("Bonafide / Institution Certificate", "Admission Letter / Fee Receipt"),
    ),
    ReasonPattern(
        "marks_below",
        "Academic marks below the required threshold",
        _p(r"(?:marks|percentage|score|grade)[^.\n]{0,45}(?:below|less\s+than|short\s+of|did\s+not\s+meet|insufficient|not\s+enough)"),
        "The exam score or percentage did not meet the scheme's minimum requirement.",
        "Check the scheme's marks rule and the calculation used; if you have an updated marksheet or eligible relaxation category, verify it with the official office.",
        ("Marksheet",),
    ),
    ReasonPattern(
        "age_limit",
        "Age outside the permitted range",
        _p(r"age[^.\n]{0,45}(?:above|below|exceed|not\s+within|limit|not\s+eligible|mismatch|does\s+not\s+match)"),
        "The recorded age was outside the scheme's permitted age range.",
        "Check the age cut-off date specified in the guidelines and your date-of-birth proof before reapplying.",
        ("Birth / Age Proof",),
    ),
    ReasonPattern(
        "duplicate_application",
        "Duplicate or already-submitted application",
        _p(r"duplicate|already\s+applied|multiple\s+applications|existing\s+application|application\s+already\s+(?:submitted|exists)"),
        "The portal found another application for the same scheme and cycle.",
        "Check your application reference on the official portal before submitting again; follow the official correction/withdrawal process if an older entry is wrong.",
    ),
    ReasonPattern(
        "deadline_missed",
        "Application submitted after the deadline",
        _p(r"(?:deadline|last\s+date|cut-?off\s+date)[^.\n]{0,40}(?:missed|passed|expired|closed|after)|late\s+submission|submitted\s+after\s+the\s+(?:last\s+date|deadline)"),
        "The application reached the office after the closing date.",
        "Check whether the official portal has reopened or announced a revised date; prepare your documents in advance for the next cycle.",
    ),
    ReasonPattern(
        "documents_incomplete",
        "Required documents incomplete or missing",
        _p(r"(?:incomplete|missing|insufficient|not\s+(?:attached|uploaded|submitted)|absent)[^.\n]{0,50}(?:document|certificate|paper)|(?:document|certificate|paper)[^.\n]{0,45}(?:incomplete|missing|not\s+(?:attached|uploaded|submitted))"),
        "One or more required documents were missing or incomplete.",
        "Use the document checklist below to compare every required item with your vault, then upload clear, valid copies before reapplying.",
    ),
    ReasonPattern(
        "not_eligible",
        "Stated as not meeting eligibility conditions",
        _p(r"not\s+eligible|ineligible|does\s+not\s+satisfy|did\s+not\s+meet|fails?\s+the\s+eligibility|not\s+qualified|does\s+not\s+fulfill"),
        "The authority stated that the application did not satisfy an eligibility condition.",
        "Read the exact condition quoted from your notice and compare it with the official guidelines; if you believe it is a mistake, use the official appeal/review channel.",
    ),
)


def _snippet(text: str, start: int, end: int) -> str:
    # Expand to sentence-ish boundaries without dumping the entire notice.
    left = max(0, start - 60)
    right = min(len(text), end + 80)
    while left > 0 and text[left - 1] not in ".!\n":
        left -= 1
    while right < len(text) and text[right] not in ".!\n":
        right += 1
    snippet = " ".join(text[left:right].split())
    return snippet[:220]


def extract_confirmed(text: str) -> list[dict]:
    """Return only reasons whose wording is explicitly present in `text`."""
    found: list[dict] = []
    seen_codes: set[str] = set()
    for rule in REASON_PATTERNS:
        match = rule.pattern.search(text)
        if match is None or rule.code in seen_codes:
            continue
        seen_codes.add(rule.code)
        found.append({
            "code": rule.code,
            "title": rule.title,
            "quote": _snippet(text, match.start(), match.end()),
            "simpleExplanation": rule.simple,
            "correctiveAction": rule.action,
            "documentHints": list(rule.document_hints),
            "basis": "confirmed_from_notice",
        })
        if len(found) >= 6:
            break
    return found


def infer_scheme_id(text: str, schemes: list[dict]) -> str | None:
    """Best-effort scheme detection from exact names in the text (always confirmable by the user)."""
    low = text.lower()
    candidates = sorted(schemes, key=lambda s: len(s.get("shortTitle") or ""), reverse=True)
    for scheme in candidates:
        for name in (scheme.get("shortTitle"), scheme.get("title")):
            if name and len(name) >= 6 and name.lower() in low:
                return scheme["id"]
    # Common abbreviations used in rejection letters.
    aliases = {
        "nsp": "nsp-post-matric",
        "pm-kisan": "pm-kisan",
        "pmkisan": "pm-kisan",
        "pm-vidyalaxmi": "pm-vidyalaxmi",
        "vidyalaxmi": "pm-vidyalaxmi",
        "pragati": "aicte-pragati",
        "pmjay": "pmjay",
        "ayushman": "pmjay",
    }
    for alias, sid in aliases.items():
        if re.search(rf"\b{re.escape(alias)}\b", low):
            return sid
    return None


def indicative_causes(
    *,
    scheme: dict | None,
    profile: EngineProfileOut,
    checklist: dict | None,
    confirmed_codes: set[str],
) -> list[dict]:
    """Possible mistakes inferred from the consented portfolio/vault — never claimed as official."""
    causes: list[dict] = []
    facts = profile.facts

    if scheme and facts and "income_certificate_expired" not in confirmed_codes:
        cap = scheme["incomeRequirement"]["maxAnnualIncomeInr"]
        if cap is not None and facts.annual_family_income is not None and facts.annual_family_income > cap:
            causes.append({
                "code": "income_above_cap_in_portfolio",
                "title": "Your recorded income is above this scheme's stated cap",
                "explanation": (
                    f"My Portfolio lists ₹{facts.annual_family_income:,}/year, while the directory record "
                    f"lists a limit of ₹{cap:,}/year. This may be relevant if the office applied the income rule."
                ),
                "suggestedAction": "Confirm the current limit on the official portal and check whether your income certificate is up to date.",
                "basis": "portfolio_check",
            })

    if checklist:
        for item in checklist["items"]:
            if item["status"] == "missing" and not item["optional"]:
                causes.append({
                    "code": f"missing_doc_{item['category']}",
                    "title": f"Missing from your vault: {item['required_document']}",
                    "explanation": (
                        f"No matching {item['category_label']} is stored in your vault for this scheme. "
                        "If the application was submitted without it, this could be one reason for a document query."
                    ),
                    "suggestedAction": "Upload a clear, valid copy or confirm you attached it on the official portal.",
                    "basis": "document_check",
                })
            elif item["status"] == "needs_attention" and item["matched_document"]:
                doc = item["matched_document"]
                causes.append({
                    "code": f"attention_doc_{item['category']}",
                    "title": f"Check your document: {doc['title']}",
                    "explanation": (
                        f"“{doc['title']}” is in your vault but marked {doc['status_label']}. "
                        "An expired or unreadable copy can hold up verification."
                    ),
                    "suggestedAction": "Review the warning in the vault and upload a renewed or clearer scan if needed.",
                    "basis": "document_check",
                })
            if len(causes) >= 4:
                break

    if not causes:
        causes.append({
            "code": "verify_exact_notice_wording",
            "title": "Check the exact wording on your official rejection notice",
            "explanation": (
                "No automatic mismatch was found between your saved portfolio/vault and the scheme record. "
                "The notice may cite a portal-specific verification step or a rule update we cannot see."
            ),
            "suggestedAction": "Copy the exact reason line from the official portal and contact the scheme's helpdesk/nodal officer if it is unclear.",
            "basis": "manual_review",
        })
    return causes[:5]


def plain_summary(confirmed: list[dict], possible: list[dict]) -> str:
    if confirmed:
        titles = ", ".join(item["title"].lower() for item in confirmed[:3])
        return (
            f"Your notice explicitly mentions: {titles}. "
            "Review the quoted wording and the corrective steps below, then confirm the current rules on the official portal."
        )
    if possible:
        return (
            "No explicit rejection reason could be detected in the text provided. "
            "The checks below are possibilities based on your portfolio and vault — not an official explanation."
        )
    return "We could not identify a rejection reason. Type the exact wording shown on the official portal for a clearer analysis."


def official_assistance(scheme: dict | None) -> list[dict]:
    channels: list[dict] = []
    if scheme:
        channels.append({
            "label": f"{scheme['officialSourceLabel']} — official portal & helpdesk",
            "detail": "Check the application status, exact rejection remark and official correction/appeal option.",
            "url": scheme["officialUrl"],
        })
        channels.append({
            "label": "Institution / state nodal officer",
            "detail": "For student schemes, ask your college or state nodal office to review verification on the portal.",
            "url": scheme["officialUrl"],
        })
    else:
        channels.append({
            "label": "Official scheme portal / helpline",
            "detail": "Use the contact details printed on your rejection notice or the portal where you applied.",
            "url": None,
        })
    channels.append({
        "label": "Official grievance / appeal channel",
        "detail": "If you believe the rejection is a mistake, follow the appeal or grievance route given on the official portal. Keep your application reference ready.",
        "url": None,
    })
    return channels
