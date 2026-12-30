"""Indicative, explainable scheme recommendations driven by the portfolio engine profile.

This engine never asserts eligibility or approval. It explains what is known, what is
missing, and what the user should do next. Any known conflict lowers the score and is
shown to the user as a caution.
"""

from ..portfolio.schemas import EngineProfileOut
from .catalogue import DISCLAIMER, all_schemes

FIELD_LABEL = {
    "date_of_birth": "Date of birth",
    "state": "State",
    "district": "District",
    "education_level": "Current education level",
    "course": "Course",
    "institution": "College or institution",
    "university_board": "University or board",
    "academic_year": "Academic year",
    "previous_score_percent": "Previous exam marks",
    "admission_year": "Admission year",
    "annual_family_income": "Annual family income",
    "income_certificate_status": "Income certificate availability",
    "other_dependents_count": "Number of dependants",
}


def _inr(amount: int | None) -> str:
    return f"₹{amount:,}" if amount is not None else "Not added"


def _label_for(score: int) -> str:
    if score >= 76:
        return "Strong match"
    if score >= 62:
        return "Good match"
    if score >= 48:
        return "Worth exploring"
    return "Check requirements"


def _next_action(scheme: dict, reasons: list[str], missing: list[str], cautions: list[str]) -> str:
    if cautions:
        return (
            f"Review the official guidelines for {scheme['shortTitle']} before applying — "
            f"check: {cautions[0].rstrip('.')}."
        )
    if missing:
        extra = ", ".join(missing[:2])
        return f"Add {extra} in My Portfolio to refine this match, then check the official portal."
    availability = scheme["applicationAvailability"]
    if availability == "Survey-based":
        return f"Check whether your household is on the official survey/beneficiary list at {scheme['officialSourceLabel']}."
    if availability == "Upcoming":
        return "Check your state welfare department for the revised guidelines and application dates."
    if availability == "Closed":
        return "Applications are currently closed; check the official portal for the next cycle."
    if scheme.get("deadlineDate"):
        return f"Gather the listed documents and apply before {scheme['applicationDeadline']} on the official portal."
    return f"Review the documents and current dates on {scheme['officialSourceLabel']} before applying."


def score_scheme(scheme: dict, profile: EngineProfileOut) -> dict:
    facts = profile.facts
    reasons: list[str] = []
    cautions: list[str] = []
    missing: list[str] = []
    score = 45

    if facts is None:
        missing.append("Portfolio details and scheme matching consent")
        return _result(scheme, 45, reasons, missing, cautions)

    # State applicability
    if scheme["state"]:
        if facts.state and scheme["state"].lower() == facts.state.lower():
            score += 15
            reasons.append(f"State scheme for {scheme['state']}, matching your state.")
        elif facts.state:
            score -= 30
            cautions.append(f"State scheme for {scheme['state']}; you recorded {facts.state}")
    else:
        score += 4
        reasons.append("Central scheme available across India.")

    # Income requirement
    cap = scheme["incomeRequirement"]["maxAnnualIncomeInr"]
    if cap is not None:
        if facts.annual_family_income is None:
            missing.append("Annual family income")
            score -= 8
        elif facts.annual_family_income <= cap:
            score += 15
            reasons.append(
                f"Your annual family income ({_inr(facts.annual_family_income)}) is within the stated "
                f"{scheme['incomeRequirement']['label']} limit."
            )
        else:
            score -= 25
            cautions.append(
                f"Your annual family income ({_inr(facts.annual_family_income)}) is above the stated "
                f"{scheme['incomeRequirement']['label']} limit"
            )
        if facts.income_certificate_status not in ("available", "applied") and "Income certificate" not in missing:
            missing.append("Income certificate")
            score -= 3
    else:
        reasons.append("No fixed income cap is listed for this scheme.")

    # Education requirement
    levels = scheme["educationLevels"]
    if "Any" in levels:
        reasons.append("No specific education level required.")
        score += 3
    elif facts.education_level:
        if facts.education_level in levels:
            score += 12
            reasons.append(f"Your education level ({facts.education_level}) fits the scheme's study requirement.")
        else:
            score -= 12
            cautions.append(f"Requires: {scheme['educationRequirement']}")
    else:
        missing.append("Current education level")
        score -= 6

    # Category requirement (sensitive data; only present with consent)
    required_categories = scheme["categoryRequirement"]
    if required_categories:
        if not facts.category:
            missing.append("Category (requires sensitive-data consent)")
            score -= 6
        elif any(c.lower() == facts.category.lower() for c in required_categories):
            score += 12
            reasons.append(f"Your recorded category ({facts.category}) is among the notified categories.")
        else:
            score -= 25
            cautions.append(
                f"Notified for {', '.join(required_categories)}; your recorded category is {facts.category}"
            )

    # Gender
    if scheme["genderRequirement"] == "Female":
        if facts.gender == "Female":
            score += 8
            reasons.append("Scheme is for women/girl students, matching your recorded gender.")
        elif facts.gender:
            score -= 25
            cautions.append("Scheme is for female applicants only")
        else:
            missing.append("Gender")
            score -= 4

    # Age range (for girl-child deposit schemes the age belongs to the child, not the guardian)
    age = facts.age_years
    age_range = scheme.get("ageRange")
    if scheme["id"] == "sukanya-samriddhi":
        reasons.append("For a guardian of a girl child below 10 years (the child's age is not in your portfolio).")
    elif age_range:
        if age is None:
            if "Date of birth" not in missing:
                missing.append("Date of birth")
            score -= 5
        else:
            lower_ok = age_range.get("min") is None or age >= age_range["min"]
            upper_ok = age_range.get("max") is None or age <= age_range["max"]
            if lower_ok and upper_ok:
                score += 8
                reasons.append(f"Your age ({age}) is within the scheme's {age_range['label']} range.")
            else:
                score -= 25
                cautions.append(f"Age condition: {age_range['label']}")

    # Disability requirement
    if scheme.get("disabilityRequirement"):
        if facts.disability_status == "yes":
            score += 10
            reasons.append("You indicated a disability; verify the certificate threshold in the guidelines.")
        elif facts.disability_status == "none":
            score -= 25
            cautions.append(f"Requires {scheme['disabilityRequirement']}")
        else:
            missing.append("Disability status")
            score -= 5

    # Missing required portfolio facts relevant to this scheme
    for missing_field in profile.missing_fields:
        key = missing_field.field
        label = FIELD_LABEL.get(key) or missing_field.label
        if label and label not in missing and key in (
            "date_of_birth", "annual_family_income", "income_certificate_status", "education_level", "category"
        ):
            missing.append(label)
            score -= 2

    if scheme["applicationAvailability"] == "Closed":
        score -= 10
        cautions.append("Applications are currently closed; check the next cycle")
    elif scheme["applicationAvailability"] == "Upcoming":
        cautions.append("Revised guidelines/payment rollout are still pending; confirm availability")

    if scheme["verificationStatus"] != "official":
        cautions.append("Directory record is marked unverified — confirm details on the official portal")

    score = max(15, min(98, score))
    return _result(scheme, score, reasons, missing, cautions)


def _result(scheme: dict, score: int, reasons: list[str], missing: list[str], cautions: list[str]) -> dict:
    return {
        "schemeId": scheme["id"],
        "score": score,
        "label": _label_for(score),
        "reasons": reasons[:5],
        "eligibilityInfo": scheme["eligibility"][:3],
        "missingInformation": missing[:5],
        "documentsRequired": scheme["documents"],
        "nextAction": _next_action(scheme, reasons, missing, cautions),
        "cautions": cautions[:4],
        "disclaimer": DISCLAIMER,
    }


def recommendations(profile: EngineProfileOut) -> dict:
    if not profile.matching_enabled or profile.facts is None:
        return {
            "profileVersion": profile.profile_version,
            "matchingEnabled": False,
            "informationComplete": False,
            "items": [],
            "notice": "Scheme matching is turned off. Enable it in Portfolio consent to see personalised suggestions.",
            "disclaimer": DISCLAIMER,
        }
    scored = sorted((score_scheme(s, profile) for s in all_schemes()), key=lambda r: r["score"], reverse=True)
    return {
        "profileVersion": profile.profile_version,
        "matchingEnabled": True,
        "informationComplete": profile.information_complete,
        "items": scored,
        "notice": None if profile.information_complete else (
            "Some portfolio details are still missing. These are preliminary matches, not eligibility decisions."
        ),
        "disclaimer": DISCLAIMER,
    }
