"""Portfolio vocabulary, consent texts and completion rules.

These lists are the single source for the API. The mobile app mirrors the labels in
src/data/portfolioSchema.ts; keep both in step when a value is added.
"""

GENDERS = ("Female", "Male", "Transgender", "Prefer not to say")

EDUCATION_LEVELS = (
    "Below Class 10",
    "Class 10",
    "Class 12 / Diploma",
    "ITI / Vocational",
    "Undergraduate",
    "Postgraduate",
    "Doctorate",
    "No formal education",
)
# Levels where school/college details are asked for and count toward completion.
ACADEMIC_LEVELS = frozenset({"Class 10", "Class 12 / Diploma", "ITI / Vocational", "Undergraduate", "Postgraduate", "Doctorate"})
# Levels that have a course of study.
COURSE_LEVELS = frozenset({"Class 12 / Diploma", "ITI / Vocational", "Undergraduate", "Postgraduate", "Doctorate"})

INCOME_CERTIFICATE_STATUSES = ("available", "applied", "not_available", "unsure")
INCOME_CATEGORIES = ("BPL", "APL", "EWS", "Other")

# Sensitive: only stored with explicit consent (purpose "sensitive_data").
CATEGORIES = ("General", "OBC", "SC", "ST", "EWS", "Other", "Prefer not to say")
DISABILITY_STATUSES = ("none", "yes", "prefer_not_to_say")
SPECIAL_BENEFICIARIES = (
    "None",
    "Minority community",
    "Single woman",
    "Ex-serviceman or dependant",
    "Orphan",
    "Transgender person",
    "Other",
)
FAMILY_RELATIONS = ("Spouse", "Son", "Daughter", "Father", "Mother", "Brother", "Sister", "Grandparent", "Other dependant")

PURPOSE_STORAGE = "portfolio_storage"
PURPOSE_MATCHING = "scheme_matching"
PURPOSE_SENSITIVE = "sensitive_data"
PURPOSES = (PURPOSE_STORAGE, PURPOSE_MATCHING, PURPOSE_SENSITIVE)

POLICY_VERSION = "2026-12-30-v1"

CONSENT_TEXT: dict[str, dict] = {
    PURPOSE_STORAGE: {
        "title": "Store my portfolio",
        "description": (
            "Save the personal, education, financial and family details I enter so I can reuse them "
            "across schemes. Nothing is saved until I agree. I can withdraw this, which deletes my portfolio details."
        ),
        "required_for_portfolio": True,
    },
    PURPOSE_MATCHING: {
        "title": "Use my profile to find schemes",
        "description": (
            "Let Scheme Saathi compare my saved details with scheme rules to suggest schemes. "
            "Suggestions are not eligibility decisions; the scheme authority decides."
        ),
        "required_for_portfolio": False,
    },
    PURPOSE_SENSITIVE: {
        "title": "Store sensitive details",
        "description": (
            "Store my caste category, disability status, occupation and special beneficiary status. "
            "These are used only where a scheme asks for them. Withdrawing this deletes these details."
        ),
        "required_for_portfolio": False,
    },
}

SENSITIVE_FIELDS = ("category", "occupation", "disability_status", "disability_type", "special_beneficiary")

# Changes to these do not affect scheme recommendations.
NON_MATCHING_FIELDS = frozenset({"full_name", "address"})

# Stored on the portfolios table (state, district and full_name live on the user account).
PORTFOLIO_FIELDS = (
    "date_of_birth", "gender", "address",
    "education_level", "course", "institution", "university_board", "academic_year",
    "previous_exam", "previous_score_percent", "admission_year",
    "annual_family_income", "income_certificate_status", "income_category",
    "parents_occupation", "other_dependents_count",
    "category", "occupation", "disability_status", "disability_type", "special_beneficiary",
)

SECTIONS = {
    "personal": "Personal details",
    "education": "Education",
    "financial": "Financial information",
    "family": "Family",
    "additional": "Additional information",
}

# Labels used in missing-field lists. Only these count toward completion.
FIELD_LABELS = {
    "date_of_birth": ("personal", "Date of birth"),
    "state": ("personal", "State"),
    "district": ("personal", "District"),
    "education_level": ("education", "Current education level"),
    "course": ("education", "Course"),
    "institution": ("education", "College or institution"),
    "university_board": ("education", "University or board"),
    "academic_year": ("education", "Academic year"),
    "previous_score_percent": ("education", "Previous exam marks or percentage"),
    "admission_year": ("education", "Admission year"),
    "annual_family_income": ("financial", "Annual family income"),
    "income_certificate_status": ("financial", "Income certificate availability"),
    "other_dependents_count": ("family", "Number of other dependants"),
}

ACADEMIC_FIELDS = ("institution", "university_board", "academic_year", "previous_score_percent", "admission_year")


def applicable_required_fields(education_level: str | None) -> list[str]:
    """Required fields depend on the education level, so nobody is asked for irrelevant details."""
    fields = ["date_of_birth", "state", "district", "education_level", "annual_family_income",
              "income_certificate_status", "other_dependents_count"]
    if education_level in ACADEMIC_LEVELS:
        fields += list(ACADEMIC_FIELDS)
    if education_level in COURSE_LEVELS:
        fields.insert(fields.index("institution"), "course")
    return fields
