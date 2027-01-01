"""Sample scheme-change monitoring feed (clearly labelled SIMULATED).

No official change-notification API is connected, so these records are demonstration
"what-if" updates derived from the curated `data/schemes.json` records. They are never
presented as real government announcements: every payload carries `simulated: True`,
a verification status of `sample`, and an official source link so the citizen can
confirm the current rules themselves.

`before` values mirror the current catalogue; `after` values describe the sample
change. `impactRules` let the detector explain *why* a particular citizen is affected
using only consented portfolio facts and vault categories.
"""

SIMULATED_NOTICE = (
    "SIMULATED DEMO: these scheme updates are sample records for the hackathon demonstration, "
    "not official government notifications. Always confirm current rules, deadlines and "
    "documents on the official portal before acting."
)

DISCLAIMER = (
    "Impact explanations are indicative comparisons against your saved portfolio and vault. "
    "They are not eligibility decisions; the scheme authority decides."
)

SAMPLE_UPDATES: list[dict] = [
    {
        "id": "demo-nsp-income-cap-2027",
        "schemeId": "nsp-post-matric",
        "title": "Income limit tightened and recent income certificate proposed",
        "summary": (
            "Sample update: the family income ceiling is proposed to change from ₹2.5 lakh to "
            "₹2 lakh a year, and the income certificate must be issued within the last 6 months."
        ),
        "publishedAt": "2027-01-01",
        "effectiveDate": "2027-02-15",
        "sourceLabel": "Sample feed · National Scholarship Portal (scholarships.gov.in)",
        "sourceUrl": "https://scholarships.gov.in",
        "lastVerified": "2026-12-30",
        "verificationStatus": "sample",
        "simulated": True,
        "changeTypes": ["eligibility", "documents"],
        "changes": [
            {
                "field": "income_cap",
                "label": "Income limit",
                "before": "Up to ₹2.5 lakh / year",
                "after": "Up to ₹2 lakh / year",
            },
            {
                "field": "documents",
                "label": "Required documents",
                "before": "Income Certificate",
                "after": "Income Certificate issued within the last 6 months",
            },
        ],
        "impactRules": [
            {"type": "income_cap_lowered", "oldCapInr": 250000, "newCapInr": 200000},
            {"type": "document_added", "document": "Income Certificate (last 6 months)", "category": "income_certificate"},
        ],
        "suggestedNextAction": (
            "Check the current income ceiling and certificate validity on the National Scholarship "
            "Portal, then update your portfolio income and vault certificate if they changed."
        ),
        "officialHelp": "National Scholarship Portal helpdesk · https://scholarships.gov.in",
    },
    {
        "id": "demo-nmmss-deadline-2027",
        "schemeId": "nmmss",
        "title": "Indicative closing date added for the scholarship cycle",
        "summary": (
            "Sample update: the previously open-ended NMMSS cycle now shows an indicative "
            "closing date of 28 Feb 2027 for state-wise submission."
        ),
        "publishedAt": "2027-01-01",
        "effectiveDate": "2027-02-28",
        "sourceLabel": "Sample feed · Department of School Education & Literacy / NSP",
        "sourceUrl": "https://scholarships.gov.in",
        "lastVerified": "2026-12-30",
        "verificationStatus": "sample",
        "simulated": True,
        "changeTypes": ["deadline"],
        "changes": [
            {
                "field": "deadline",
                "label": "Application deadline",
                "before": "State-wise selection test and NSP cycle (no fixed date listed)",
                "after": "Indicative closing date: 28 Feb 2027",
            },
        ],
        "impactRules": [{"type": "deadline_added", "date": "2027-02-28"}],
        "suggestedNextAction": (
            "Confirm the date for your state on the official NSP portal and complete the "
            "application or selection-test formalities in time."
        ),
        "officialHelp": "National Scholarship Portal helpdesk · https://scholarships.gov.in",
    },
    {
        "id": "demo-aicte-pragati-benefit-doc-2027",
        "schemeId": "aicte-pragati",
        "title": "Stated benefit increased and institution approval proof added",
        "summary": (
            "Sample update: the annual allowance is shown as ₹60,000 (up from ₹50,000) and "
            "an institution AICTE approval proof is added to the document list."
        ),
        "publishedAt": "2026-12-28",
        "effectiveDate": "2027-03-01",
        "sourceLabel": "Sample feed · AICTE Pragati Guidelines / National Scholarship Portal",
        "sourceUrl": "https://scholarships.gov.in",
        "lastVerified": "2026-12-30",
        "verificationStatus": "sample",
        "simulated": True,
        "changeTypes": ["benefits", "documents"],
        "changes": [
            {
                "field": "benefits",
                "label": "Benefit amount",
                "before": "₹50,000 per annum",
                "after": "₹60,000 per annum",
            },
            {
                "field": "documents",
                "label": "Required documents",
                "before": "Institution Bonafide Certificate",
                "after": "Institution Bonafide Certificate + AICTE Approval Certificate of Institution",
            },
        ],
        "impactRules": [
            {"type": "benefit_changed", "before": "₹50,000 per annum", "after": "₹60,000 per annum"},
            {"type": "document_added", "document": "AICTE Approval Certificate", "category": "other"},
        ],
        "suggestedNextAction": (
            "Check the next application cycle on NSP and ask your college for its current "
            "AICTE approval proof before uploading documents."
        ),
        "officialHelp": "AICTE Pragati guidelines · https://www.aicte-india.org",
    },
    {
        "id": "demo-pm-kisan-ekyc-2027",
        "schemeId": "pm-kisan",
        "title": "e-KYC re-verification record added to required documents",
        "summary": (
            "Sample update: beneficiaries may be asked to show a completed e-KYC record "
            "alongside Aadhaar-seeded bank proof to continue receiving instalments."
        ),
        "publishedAt": "2026-12-26",
        "effectiveDate": "2027-02-01",
        "sourceLabel": "Sample feed · PM-KISAN Portal, Ministry of Agriculture & Farmers Welfare",
        "sourceUrl": "https://pmkisan.gov.in",
        "lastVerified": "2026-12-30",
        "verificationStatus": "sample",
        "simulated": True,
        "changeTypes": ["eligibility", "documents"],
        "changes": [
            {
                "field": "eligibility",
                "label": "Verification condition",
                "before": "Mandatory e-KYC (OTP, biometric or face authentication)",
                "after": "Completed e-KYC re-verification record required for continuing instalments",
            },
            {
                "field": "documents",
                "label": "Required documents",
                "before": "Aadhaar Card, Land Records, Aadhaar-seeded Bank Passbook, Aadhaar-linked Mobile Number",
                "after": "Above + e-KYC Completion Receipt",
            },
        ],
        "impactRules": [
            {"type": "document_added", "document": "e-KYC Completion Receipt", "category": "other"},
        ],
        "suggestedNextAction": (
            "Complete e-KYC on the official PM-KISAN portal (never share OTPs with anyone) "
            "and keep the confirmation reference for your records."
        ),
        "officialHelp": "PM-KISAN Portal · https://pmkisan.gov.in",
    },
]


def all_updates() -> list[dict]:
    """Return a fresh copy so callers cannot mutate the in-memory sample feed."""
    import copy

    return copy.deepcopy(SAMPLE_UPDATES)


def get_update(update_id: str) -> dict | None:
    return next((u for u in all_updates() if u["id"] == update_id), None)


def public_payload() -> dict:
    return {
        "items": all_updates(),
        "total": len(SAMPLE_UPDATES),
        "simulated": True,
        "notice": SIMULATED_NOTICE,
        "disclaimer": DISCLAIMER,
    }
