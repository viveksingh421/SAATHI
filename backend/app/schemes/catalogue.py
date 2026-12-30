"""Loads and queries the curated scheme directory.

The canonical JSON file lives at `data/schemes.json` in the repository root so the
mobile app and the API serve identical records. Any record whose `verificationStatus`
is not `official` is surfaced to the user as unverified/demo.
"""

from functools import lru_cache
from pathlib import Path

CATALOGUE_PATH = Path(__file__).resolve().parents[3] / "data" / "schemes.json"

DISCLAIMER = (
    "Indicative information only. Eligibility and approval are decided by the relevant "
    "government authority — always confirm details on the official portal."
)


@lru_cache(maxsize=1)
def load_catalogue() -> dict:
    import json

    with CATALOGUE_PATH.open(encoding="utf-8") as fh:
        data = json.load(fh)
    return data


def all_schemes() -> list[dict]:
    return load_catalogue()["schemes"]


def get_scheme(scheme_id: str) -> dict | None:
    return next((s for s in all_schemes() if s["id"] == scheme_id), None)


def categories() -> list[str]:
    return list(load_catalogue()["categories"])


def filter_options() -> dict:
    schemes = all_schemes()
    tags = sorted({tag for s in schemes for tag in s["beneficiaryTags"]})
    education = sorted({level for s in schemes for level in s["educationLevels"] if level != "Any"})
    availability = sorted({s["applicationAvailability"] for s in schemes})
    return {
        "categories": categories(),
        "beneficiaryTags": tags,
        "educationLevels": education,
        "availabilities": availability,
        "levels": ["Central", "State"],
    }


def _haystack(scheme: dict) -> str:
    parts = [
        scheme["title"],
        scheme["shortTitle"],
        scheme["ministry"],
        scheme["department"],
        scheme["category"],
        scheme["tagline"],
        scheme["description"],
        scheme["educationRequirement"],
        scheme.get("state") or "All India",
        scheme["applicationAvailability"],
        *scheme["beneficiaries"],
        *scheme["beneficiaryTags"],
        *scheme["educationLevels"],
        *scheme["eligibility"],
        *scheme["documents"],
    ]
    return " ".join(parts).lower()


def _income_matches(scheme: dict, income_cap: str) -> bool:
    cap = scheme["incomeRequirement"]["maxAnnualIncomeInr"]
    if income_cap == "any":
        return True
    if income_cap == "none":
        return cap is None
    thresholds = {"under_2_5_lakh": 250000, "under_5_lakh": 500000, "under_8_lakh": 800000}
    limit = thresholds.get(income_cap)
    return limit is not None and cap is not None and cap <= limit


def _education_matches(scheme: dict, education: str) -> bool:
    levels = scheme["educationLevels"]
    if "Any" in levels:
        return True
    order = ["Below Class 10", "Class 10", "Class 12 / Diploma", "ITI / Vocational", "Undergraduate", "Postgraduate", "Doctorate"]
    if education == "no_requirement":
        return "Any" in levels or "No education requirement" in scheme["educationRequirement"]
    if education not in order:
        return False
    return any(order.index(education) <= order.index(level) for level in levels if level in order)


def query_schemes(
    *,
    q: str = "",
    category: str | None = None,
    level: str | None = None,
    state: str | None = None,
    beneficiary: str | None = None,
    education: str | None = None,
    income_cap: str = "any",
    availability: str | None = None,
    scholarships_only: bool = False,
    sort: str = "relevance",
) -> list[dict]:
    """Filters the catalogue. `state` includes central (All India) schemes applicable in that state."""
    needle = q.strip().lower()
    result = []
    for scheme in all_schemes():
        if needle and needle not in _haystack(scheme):
            continue
        if category and category != "All" and scheme["category"] != category:
            continue
        if level and scheme["level"] != level:
            continue
        if state and scheme["state"] is not None and scheme["state"].lower() != state.lower():
            continue
        if beneficiary:
            b = beneficiary.strip().lower()
            if b not in " ".join(scheme["beneficiaryTags"] + scheme["beneficiaries"]).lower():
                continue
        if education and not _education_matches(scheme, education):
            continue
        if not _income_matches(scheme, income_cap):
            continue
        if availability and scheme["applicationAvailability"] != availability:
            continue
        if scholarships_only and not scheme["isScholarship"]:
            continue
        result.append(scheme)

    if sort == "deadline":
        result.sort(key=lambda s: (s.get("deadlineDate") is None, s.get("deadlineDate") or "9999"))
    elif sort == "title":
        result.sort(key=lambda s: s["title"].lower())
    return result


def upcoming_deadlines(today: str) -> list[dict]:
    """Schemes with a known future deadline date, soonest first."""
    items = [s for s in all_schemes() if s.get("deadlineDate") and s["deadlineDate"] >= today]
    return sorted(items, key=lambda s: s["deadlineDate"])
