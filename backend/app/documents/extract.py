"""Structured field extraction from OCR text.

Deliberately conservative: labelled patterns first ("Name:", "Valid till:",
"Date of Birth:" ...), plus a few well-known formats (Aadhaar numbers, account
numbers, income amounts near the word "income"). Anything not found stays
None so verification can explain what is missing instead of guessing.

Output is masked where it matters: Aadhaar and account numbers are stored
only in masked form (`XXXX-XXXX-1234`); expiry/issue dates become ISO dates.
"""

from __future__ import annotations

import re
from datetime import date, datetime

_MONTHS = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6, "jul": 7, "july": 7,
    "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9, "oct": 10,
    "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}

_DATE_PATTERNS = (
    re.compile(r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b"),                                  # yyyy-mm-dd
    re.compile(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b"),                          # dd-mm-yyyy
    re.compile(r"\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b"),                            # 30 June 2027
    re.compile(r"\b([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})\b"),                          # June 30, 2027
)


def parse_date(value: str) -> date | None:
    value = value.strip().strip(".:,;")
    m = _DATE_PATTERNS[0].match(value)
    if m:
        y, mo, d = (int(g) for g in m.groups())
        return _safe(y, mo, d)
    m = _DATE_PATTERNS[1].match(value)
    if m:
        d, mo, y = (int(g) for g in m.groups())
        if mo > 12 and d <= 12:  # tolerate mm-dd-yyyy
            d, mo = mo, d
        return _safe(y, mo, d)
    m = _DATE_PATTERNS[2].match(value)
    if m:
        mo = _MONTHS.get(m.group(2).lower())
        return _safe(int(m.group(3)), mo, int(m.group(1))) if mo else None
    m = _DATE_PATTERNS[3].match(value)
    if m:
        mo = _MONTHS.get(m.group(1).lower())
        return _safe(int(m.group(3)), mo, int(m.group(2))) if mo else None
    return None


def _safe(y: int, mo: int, d: int) -> date | None:
    try:
        return date(y, mo, d)
    except ValueError:
        return None


def find_dates(text: str) -> list[date]:
    found: list[date] = []
    for pattern in _DATE_PATTERNS:
        for m in pattern.finditer(text):
            parsed = parse_date(m.group(0))
            if parsed and parsed not in found:
                found.append(parsed)
    return found


def _labelled(text: str, labels: tuple[str, ...]) -> str | None:
    """Value on the same line after a label like 'Name:' (also handles 'Name - X')."""
    for label in labels:
        pattern = re.compile(rf"(?im)^{re_escape(label)}\s*(?:[:\-–—]\s*|\s+)(\S[^\n]*)")
        m = pattern.search(text)
        if m:
            cleaned = clean_value(m.group(1))
            if cleaned:
                return cleaned
    # Inline variant: "Name of the holder : X" anywhere in a line.
    for label in labels:
        pattern = re.compile(rf"(?i){re_escape(label)}\s*[:\-–—]\s*([^\n,;]+)")
        m = pattern.search(text)
        if m:
            cleaned = clean_value(m.group(1))
            if cleaned:
                return cleaned
    return None


def re_escape(s: str) -> str:
    return re.escape(s)


def clean_value(value: str) -> str:
    value = value.strip().strip(".:,;|")
    value = re.sub(r"\s+", " ", value)
    # Drop trailing label fragments OCR sometimes glues on.
    value = re.split(r"\s{2,}|\t", value)[0].strip()
    return value[:200]


def mask_number(raw: str) -> str:
    """Keep the last 4 alphanumeric characters, mask the rest."""
    compact = re.sub(r"[^0-9A-Za-z]", "", raw)
    if len(compact) <= 4:
        return "XXXX" + compact
    return "XXXX-XXXX-" + compact[-4:]


_NAME_LABELS = (
    "Name of the holder", "Name of the applicant", "Name of the student",
    "Name of the beneficiary", "Name of the employee", "Full name", "Name",
    "Shri", "Smt", "Kum", "Mr", "Mrs", "Ms",
)

_DOB_LABELS = ("Date of Birth", "DOB", "Born on", "Birth Date")
_EXPIRY_LABELS = (
    "Valid till", "Valid up to", "Valid until", "Validity", "Expiry Date",
    "Expiring on", "Expires on", "Expiry", "Valid thru", "Valid through",
)
_ISSUE_LABELS = ("Date of Issue", "Issued on", "Issue Date", "Issued Date", "Date Issued")
_NUMBER_LABELS = (
    "Certificate No", "Certificate Number", "Cert. No", "Document No",
    "Registration No", "Reg. No", "Enrolment No", "Enrollment No", "Student ID",
    "ID Number", "ID No", "Reference No", "Ref. No", "Aadhaar No", "Aadhaar Number",
    "UID", "License No", "Licence No",
)
_ISSUER_LABELS = (
    "Issuing Authority", "Issued by", "Issued By", "Authority", "Office of",
    "Tahsildar", "Tehsildar", "District Collector", "Sub-Divisional Officer",
)
_INSTITUTION_LABELS = (
    "Institution", "School Name", "College Name", "University", "Board",
    "Name of School", "Name of College", "Name of Institution",
    "Name of University", "Name of the Board",
)
_ACCOUNT_LABELS = ("Account Number", "Account No", "A/c No", "Account No.", "Customer ID")
_ADDRESS_LABELS = ("Address", "Residential Address", "Present Address")


def _parse_income(text: str) -> int | None:
    """Best income amount near the word "income".

    Candidates are scored so the heading line ("Income Certificate") followed
    by a certificate number ("INC-2026-...") cannot win over a real
    currency-marked amount ("Rs. 4,80,000 per annum").
    """
    lines = text.splitlines()
    best: tuple[int, int] | None = None  # (score, value)

    def consider(raw: str, score: int) -> None:
        nonlocal best
        try:
            value = int(raw.replace(",", ""))
        except ValueError:
            return
        if not (0 < value < 10_000_000_000):
            return
        if score == 1 and 1900 <= value <= 2100:  # bare year-like numbers are not income
            return
        if best is None or score > best[0]:
            best = (score, value)

    for idx, line in enumerate(lines):
        if "income" not in line.lower():
            continue
        neighbours = [(line, True)]
        if idx + 1 < len(lines):
            neighbours.append((lines[idx + 1], False))
        for candidate, same_line in neighbours:
            m = re.search(r"(?:rs\.?|inr|₹)\s*([\d,]{3,})", candidate, re.I)
            if m:
                consider(m.group(1), 3 if same_line else 2)
                continue
            m = re.search(r"([\d,]{3,})\s*(?:/-|per annum|p\.a\.|per year)", candidate, re.I)
            if m:
                consider(m.group(1), 3 if same_line else 2)
                continue
            if same_line:
                # Bare amount on the income line itself ("Annual Income 480000"),
                # requiring at least 5 digits so years/cert fragments lose.
                m = re.search(r"([\d,]{5,})", candidate)
                if m:
                    consider(m.group(1), 1)
    return best[1] if best else None


def extract_fields(text: str, image_size: tuple[int, int] | None = None) -> dict:
    """Best-effort structured fields from OCR text. Missing pieces stay None."""
    fields: dict = {
        "name": None,
        "date_of_birth": None,
        "issue_date": None,
        "expiry_date": None,
        "document_number_masked": None,
        "issuer": None,
        "institution": None,
        "income_amount": None,
        "account_number_masked": None,
        "address": None,
        "caste_category": None,
        "image_width": image_size[0] if image_size else None,
        "image_height": image_size[1] if image_size else None,
    }
    if not text:
        return fields

    name = _labelled(text, _NAME_LABELS)
    if name and name.lower().startswith("of "):
        # Generic "Name" matched a longer label like "Name of School: …".
        tail = name[3:].split(":", 1)[-1].strip()
        name = tail if tail and tail != name[3:].strip() else None
    if name:
        # A name is at most ~5 words; longer captures are probably sentences.
        words = name.split()
        if 1 <= len(words) <= 5:
            fields["name"] = name

    dob_raw = _labelled(text, _DOB_LABELS)
    if dob_raw:
        parsed = parse_date(dob_raw) or (find_dates(dob_raw) or [None])[0]
        if parsed:
            fields["date_of_birth"] = parsed.isoformat()

    for key, labels in (("expiry_date", _EXPIRY_LABELS), ("issue_date", _ISSUE_LABELS)):
        raw = _labelled(text, labels)
        if raw:
            parsed = parse_date(raw) or (find_dates(raw) or [None])[0]
            if parsed:
                fields[key] = parsed.isoformat()

    number_raw = _labelled(text, _NUMBER_LABELS)
    if not number_raw:
        m = re.search(r"\b([A-Z]{2,5}[-/][0-9A-Za-z]{3,}[-/0-9A-Za-z]*)\b", text)
        if m:
            number_raw = m.group(1)
    if number_raw:
        token = number_raw.split()[0].strip(".:,;")
        if len(re.sub(r"[^0-9A-Za-z]", "", token)) >= 4:
            fields["document_number_masked"] = mask_number(token)

    # Aadhaar numbers (12 digits, sometimes with spaces or already masked).
    aadhaar = re.search(r"\b\d{4}[\s-]\d{4}[\s-]\d{4}\b|\b\d{12}\b", text)
    if aadhaar and not fields["document_number_masked"]:
        fields["document_number_masked"] = mask_number(aadhaar.group(0))

    issuer = _labelled(text, _ISSUER_LABELS)
    if issuer and len(issuer.split()) <= 8:
        fields["issuer"] = issuer

    institution = _labelled(text, _INSTITUTION_LABELS)
    if institution and len(institution.split()) <= 10:
        fields["institution"] = institution
    if not fields["institution"]:
        for line in text.splitlines():
            low = line.lower()
            if any(k in low for k in ("university", "mahavidyalaya", "college", "vidyalaya", "board of")):
                cleaned = clean_value(line)
                if 2 <= len(cleaned.split()) <= 10:
                    fields["institution"] = cleaned
                    break

    fields["income_amount"] = _parse_income(text)

    account_raw = _labelled(text, _ACCOUNT_LABELS)
    if account_raw:
        token = account_raw.split()[0]
        if len(re.sub(r"\D", "", token)) >= 6:
            fields["account_number_masked"] = mask_number(token)

    address = _labelled(text, _ADDRESS_LABELS)
    if address and len(address.split()) <= 25:
        fields["address"] = address

    category_raw = _labelled(text, ("Category", "Caste", "Community"))
    if category_raw:
        upper = category_raw.upper()
        for known in ("SC", "ST", "OBC", "EBC", "DNT", "VJNT", "GENERAL", "EWS"):
            if re.search(rf"\b{known}\b", upper):
                fields["caste_category"] = known
                break

    return fields


def is_valid_iso_date(value: str | None) -> bool:
    if not value:
        return False
    try:
        datetime.strptime(value, "%Y-%m-%d")
        return True
    except ValueError:
        return False
