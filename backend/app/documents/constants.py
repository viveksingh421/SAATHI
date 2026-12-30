"""Document vault vocabulary: categories, expected fields and matching rules.

Categories are the organisation units of the vault. The mobile app mirrors the
labels/icons; this module is the single source of truth for the API.
"""

PURPOSE_DOCUMENT_STORAGE = "document_storage"
POLICY_VERSION = "2026-12-30-v1"

STATUS_VERIFIED = "verified"
STATUS_NEEDS_ATTENTION = "needs_attention"
STATUS_EXPIRED = "expired"
STATUS_UNABLE = "unable_to_verify"
STATUSES = (STATUS_VERIFIED, STATUS_NEEDS_ATTENTION, STATUS_EXPIRED, STATUS_UNABLE)

STATUS_LABELS = {
    STATUS_VERIFIED: "Verified information",
    STATUS_NEEDS_ATTENTION: "Needs attention",
    STATUS_EXPIRED: "Expired",
    STATUS_UNABLE: "Unable to verify",
}

VERIFICATION_DISCLAIMER = (
    "This check compares the details we could read from your document (OCR) with your saved "
    "profile. It does not prove the document is genuine or officially valid — only the issuing "
    "authority or scheme office can decide that."
)

CHECKLIST_DISCLAIMER = (
    "This checker matches each required document to a category in your vault. A match only means "
    "a document of that type is stored — the scheme authority decides whether it is acceptable."
)

# Upload constraints (also mirrored in settings for sizes).
ALLOWED_EXTENSIONS_DOC = "PDF, JPG, JPEG or PNG files only."
CANONICAL_TYPES = ("pdf", "jpeg", "png")

# Category definitions. `fields` lists the readable details verification looks
# for, as (extracted-field key, human label) pairs.
CATEGORIES: dict[str, dict] = {
    "aadhaar_identity": {
        "label": "Aadhaar & Identity",
        "icon": "card-outline",
        "description": "Aadhaar card, PAN card, voter ID and other identity proofs.",
        "expiry_applicable": False,
        "fields": (("name", "name"), ("document_number", "document number")),
    },
    "income_certificate": {
        "label": "Income Certificate",
        "icon": "cash-outline",
        "description": "Income certificates issued by a tehsildar or competent authority.",
        "expiry_applicable": True,
        "fields": (
            ("name", "name"),
            ("income_amount", "annual income amount"),
            ("issuer", "issuing authority"),
            ("expiry_date", "validity (expiry) date"),
        ),
    },
    "caste_certificate": {
        "label": "Caste / Category Certificate",
        "icon": "ribbon-outline",
        "description": "Caste, category, OBC/EBC/DNT and community certificates.",
        "expiry_applicable": False,
        "fields": (
            ("name", "name"),
            ("document_number", "certificate number"),
            ("issuer", "issuing authority"),
        ),
    },
    "domicile_certificate": {
        "label": "Domicile Certificate",
        "icon": "location-outline",
        "description": "Domicile or residence certificates issued by the state.",
        "expiry_applicable": False,
        "fields": (
            ("name", "name"),
            ("document_number", "certificate number"),
            ("issuer", "issuing authority"),
        ),
    },
    "marksheet": {
        "label": "Marksheet & Education",
        "icon": "book-outline",
        "description": "Marksheets, academic records and education certificates.",
        "expiry_applicable": False,
        "fields": (
            ("name", "name"),
            ("institution", "school, board or university"),
        ),
    },
    "college_id": {
        "label": "College / School ID Card",
        "icon": "school-outline",
        "description": "Student identity cards issued by a school, college or university.",
        "expiry_applicable": False,
        "fields": (
            ("name", "name"),
            ("institution", "institution name"),
            ("document_number", "student ID number"),
        ),
    },
    "institution_certificate": {
        "label": "Institution Certificate",
        "icon": "document-text-outline",
        "description": "Bonafide certificates, admission letters and fee receipts.",
        "expiry_applicable": False,
        "fields": (
            ("name", "name"),
            ("institution", "institution name"),
        ),
    },
    "bank_document": {
        "label": "Bank Documents",
        "icon": "wallet-outline",
        "description": "Passbooks, bank statements and account details for DBT.",
        "expiry_applicable": False,
        "fields": (
            ("name", "account holder name"),
            ("account_number", "account number"),
        ),
    },
    "address_proof": {
        "label": "Address Proof",
        "icon": "home-outline",
        "description": "Address proofs, ration cards and household documents.",
        "expiry_applicable": False,
        "fields": (("name", "name"), ("address", "address")),
    },
    "age_proof": {
        "label": "Birth / Age Proof",
        "icon": "calendar-outline",
        "description": "Birth certificates and other age proofs.",
        "expiry_applicable": False,
        "fields": (("name", "name"), ("date_of_birth", "date of birth")),
    },
    "photo": {
        "label": "Photograph",
        "icon": "person-outline",
        "description": "Passport-size photographs.",
        "expiry_applicable": False,
        "fields": (),
    },
    "other": {
        "label": "Other Documents",
        "icon": "folder-outline",
        "description": "Any other scheme-specific document.",
        "expiry_applicable": False,
        "fields": (),
    },
}

CATEGORY_KEYS = tuple(CATEGORIES.keys())

# Keyword rules that classify a scheme's required-document wording (free text in
# data/schemes.json, e.g. "Aadhaar-seeded Bank Passbook") into a vault category.
# Order matters: more specific rules come first.
CLASSIFY_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("bank_document", ("bank", "passbook", "account details", "account statement", "post office account")),
    ("income_certificate", ("income",)),
    ("caste_certificate", ("caste", "category certificate", "obc", "ebc", "dnt", "tribe certificate")),
    ("domicile_certificate", ("domicile",)),
    ("institution_certificate", ("bonafide", "admission", "fee receipt", "fee structure", "allotment", "school leaving", "transfer certificate")),
    ("marksheet", ("marksheet", "marks", "academic", "education certificate", "previous exam", "class vii", "class 10", "class 12")),
    ("college_id", ("college id", "student id", "identity card", "id card")),
    # Age proof and photograph wording often also mentions voter/passport IDs,
    # so they are checked before the generic identity rule below.
    ("age_proof", ("birth certificate", "age proof")),
    ("photo", ("photograph", "photo")),
    ("aadhaar_identity", ("aadhaar", "pan card", "voter", "passport")),
    ("address_proof", ("address proof", "ration card", "household", "nfsa", "bpl", "family id")),
)

# How soon before expiry a document is flagged "expiring soon".
EXPIRY_WARNING_DAYS = 90
# Below this many readable words a document is treated as barely readable.
MIN_READABLE_WORDS = 15
# Minimum comfortable image side (px) for a photo/scan to be readable.
MIN_IMAGE_SIDE_PX = 600
