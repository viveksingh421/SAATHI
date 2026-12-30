"""Deterministic, explainable, condition-by-condition eligibility evaluation.

Conservative rules:
- Any hard condition that is explicitly not satisfied -> "not_eligible" (indicative).
- Otherwise, if any hard condition is unknown (or matching consent/profile data is missing)
  -> "more_information_required".
- Only when every hard condition is known and satisfied -> "potentially_eligible".

Nothing here is an official eligibility decision; every result carries the official source,
its verification date and an explicit disclaimer.
"""

from __future__ import annotations

from ..portfolio.schemas import EngineProfileOut
from ..schemes import catalogue
from . import languages

CONDITION_LABELS: dict[str, dict[str, str]] = {
    "state": {"en": "State applicability", "hi": "राज्य लागू होना", "mr": "राज्य लागू होणे"},
    "income": {"en": "Annual family income limit", "hi": "वार्षिक पारिवारिक आय सीमा", "mr": "वार्षिक कौटुंबिक उत्पन्न मर्यादा"},
    "education": {"en": "Education / course level", "hi": "शिक्षा / पाठ्यक्रम स्तर", "mr": "शिक्षण / अभ्यासक्रम पातळी"},
    "category": {"en": "Social category", "hi": "सामाजिक श्रेणी", "mr": "सामाजिक प्रवर्ग"},
    "gender": {"en": "Gender", "hi": "लिंग", "mr": "लिंग"},
    "age": {"en": "Age range", "hi": "आयु सीमा", "mr": "वय मर्यादा"},
    "disability": {"en": "Disability requirement", "hi": "विकलांगता संबंधी शर्त", "mr": "दिव्यांगता अट"},
}

# Localised explanation templates. {requirement}, {user_value}, {detail} are filled from verified data.
MESSAGES: dict[str, dict[str, dict[str, str]]] = {
    "satisfied": {
        "en": "Your recorded value ({user_value}) meets the verified requirement: {requirement}.",
        "hi": "आपका दर्ज मान ({user_value}) सत्यापित शर्त को पूरा करता है: {requirement}।",
        "mr": "तुमची नोंदवलेली किमत ({user_value}) पडताळलेली अट पूर्ण करते: {requirement}.",
    },
    "not_satisfied": {
        "en": "This verified requirement is NOT met: {requirement}. Your recorded value is {user_value}.",
        "hi": "यह सत्यापित शर्त पूरी नहीं हुई: {requirement}। आपका दर्ज मान {user_value} है।",
        "mr": "ही पडताळलेली अट पूर्ण झाली नाही: {requirement}. तुमची नोंदवलेली किमत {user_value} आहे.",
    },
    "unknown": {
        "en": "We cannot check this condition yet ({requirement}) because {detail}.",
        "hi": "यह शर्त अभी जाँची नहीं जा सकती ({requirement}), क्योंकि {detail}।",
        "mr": "ही अट अद्याप तपासता येत नाही ({requirement}), कारण {detail}.",
    },
    "income_not_satisfied": {
        "en": "Income requirement failed: your recorded annual family income ({user_value}) is above the verified ceiling ({requirement}). This is why the scheme is marked not eligible based on available criteria.",
        "hi": "आय की शर्त पूरी नहीं हुई: आपकी दर्ज वार्षिक पारिवारिक आय ({user_value}) सत्यापित सीमा ({requirement}) से अधिक है। इसी कारण उपलब्ध मानदंडों के आधार पर यह योजना पात्र नहीं दिख रही है।",
        "mr": "उत्पन्नाची अट पूर्ण झाली नाही: तुमचे नोंदवलेले वार्षिक कौटुंबिक उत्पन्न ({user_value}) पडताळलेल्या मर्यादेपेक्षा ({requirement}) जास्त आहे. म्हणून उपलब्ध निकषांनुसार ही योजना पात्र नाही असे दिसते.",
    },
    "category_consent": {
        "en": "Category is sensitive information and was not shared for this check. Enable sensitive-data consent and add your category in My Portfolio to evaluate: {requirement}.",
        "hi": "श्रेणी संवेदनशील जानकारी है और इस जाँच के लिए साझा नहीं की गई। {requirement} की जाँच के लिए संवेदनशील-डेटा सहमति देकर मेरे पोर्टफ़ोलियो में श्रेणी जोड़ें।",
        "mr": "प्रवर्ग ही संवेदनशील माहिती आहे आणि या तपासणीसाठी सामायिक केलेली नाही. {requirement} तपासण्यासाठी संवेदनशील-डेटा संमती द्या आणि माझ्या प्रोफाइलमध्ये प्रवर्ग जोडा.",
    },
}

MISSING_DETAIL = {
    "en": "this detail is missing from your portfolio",
    "hi": "यह विवरण आपके पोर्टफ़ोलियो में उपलब्ध नहीं है",
    "mr": "हा तपशील तुमच्या प्रोफाइलमध्ये उपलब्ध नाही",
}
CONSENT_DETAIL = {
    "en": "scheme matching consent is not enabled",
    "hi": "योजना मिलान की सहमति सक्रिय नहीं है",
    "mr": "योजना जुळवणीची संमती सक्रिय नाही",
}


def _inr(amount: int | None) -> str:
    if amount is None:
        return "Not provided"
    return f"₹{amount:,} / year"


def _msg(key: str, language: str, **kwargs: str) -> str:
    lang = language if language in languages.UI_STRINGS else "en"
    template = MESSAGES.get(key, MESSAGES["unknown"]).get(lang, MESSAGES[key]["en"])
    return template.format(**kwargs)


def _condition(
    key: str,
    status: str,
    requirement: str,
    user_value: str,
    explanation: str,
    language: str,
) -> dict:
    lang = language if language in languages.UI_STRINGS else "en"
    return {
        "key": key,
        "label": CONDITION_LABELS[key][lang],
        "requirement": requirement,
        "userValue": user_value,
        "status": status,
        "statusLabel": languages.ui(
            {"satisfied": "satisfied", "not_satisfied": "not_satisfied", "unknown": "unknown"}[status], lang
        ),
        "explanation": explanation,
    }


def _evaluate_conditions(scheme: dict, profile: EngineProfileOut, language: str) -> list[dict]:
    lang = language if language in languages.UI_STRINGS else "en"
    facts = profile.facts
    out: list[dict] = []

    def generic(key: str, status: str, requirement: str, user_value: str, detail: str = "") -> None:
        if status == "unknown":
            explanation = _msg(
                "category_consent" if key == "category" and detail == "consent" else "unknown",
                lang,
                requirement=requirement,
                user_value=user_value,
                detail=MISSING_DETAIL[lang] if detail == "missing" else CONSENT_DETAIL[lang],
            )
        else:
            explanation = _msg(status, lang, requirement=requirement, user_value=user_value)
        out.append(_condition(key, status, requirement, user_value, explanation, lang))

    # 1. State applicability
    state_req = f"State scheme for {scheme['state']}" if scheme["state"] else "Central scheme available across India"
    if scheme["state"]:
        if facts is None:
            generic("state", "unknown", state_req, "Not provided", "consent")
        elif facts.state.lower() == scheme["state"].lower():
            generic("state", "satisfied", state_req, facts.state)
        else:
            generic("state", "not_satisfied", state_req, facts.state)
    else:
        generic("state", "satisfied", state_req, facts.state if facts else "Not provided")

    # 2. Income cap
    income_req = scheme["incomeRequirement"]
    cap = income_req["maxAnnualIncomeInr"]
    income_req_text = income_req["label"] if cap is not None else "No fixed income cap listed"
    user_income = _inr(facts.annual_family_income if facts else None)
    if cap is None:
        generic("income", "satisfied", income_req_text, user_income)
    elif facts is None or facts.annual_family_income is None:
        generic("income", "unknown", income_req_text, user_income, "consent" if facts is None else "missing")
    elif facts.annual_family_income <= cap:
        generic("income", "satisfied", income_req_text, user_income)
    else:
        explanation = _msg("income_not_satisfied", lang, requirement=income_req_text, user_value=user_income)
        out.append(_condition("income", "not_satisfied", income_req_text, user_income, explanation, lang))

    # 3. Education
    levels = scheme["educationLevels"]
    edu_req = "No specific education level required" if "Any" in levels else scheme["educationRequirement"]
    user_edu = (facts.education_level if facts else None) or "Not provided"
    if "Any" in levels:
        generic("education", "satisfied", edu_req, user_edu)
    elif facts is None or not facts.education_level:
        generic("education", "unknown", edu_req, user_edu, "consent" if facts is None else "missing")
    elif facts.education_level in levels:
        generic("education", "satisfied", edu_req, user_edu)
    else:
        generic("education", "not_satisfied", edu_req, user_edu)

    # 4. Category (sensitive — only present with sensitive-data consent)
    cats = scheme["categoryRequirement"]
    cat_req = ", ".join(cats) if cats else "No fixed category restriction listed"
    user_cat = (facts.category if facts else None) or ("Not shared" if profile.matching_enabled else "Not provided")
    if not cats:
        generic("category", "satisfied", cat_req, user_cat)
    elif facts is None:
        generic("category", "unknown", cat_req, user_cat, "consent")
    elif not facts.category:
        generic("category", "unknown", cat_req, user_cat, "consent")
    elif any(c.lower() == facts.category.lower() for c in cats):
        generic("category", "satisfied", cat_req, user_cat)
    else:
        generic("category", "not_satisfied", cat_req, user_cat)

    # 5. Gender
    gender_req = scheme["genderRequirement"]
    user_gender = (facts.gender if facts else None) or "Not provided"
    if gender_req == "Any":
        generic("gender", "satisfied", "Any gender", user_gender)
    elif facts is None or not facts.gender:
        generic("gender", "unknown", f"{gender_req} applicants only", user_gender, "consent" if facts is None else "missing")
    elif facts.gender.lower() == gender_req.lower():
        generic("gender", "satisfied", f"{gender_req} applicants only", user_gender)
    else:
        generic("gender", "not_satisfied", f"{gender_req} applicants only", user_gender)

    # 6. Age range
    age_range = scheme.get("ageRange")
    if age_range:
        age_req = age_range["label"]
        if scheme["id"] == "sukanya-samriddhi":
            # The condition applies to the girl child, not the guardian whose portfolio this is.
            out.append(
                _condition(
                    "age",
                    "unknown",
                    age_req,
                    "Child's age not in guardian portfolio",
                    _msg("unknown", lang, requirement=age_req, user_value="Not in portfolio", detail=MISSING_DETAIL[lang]),
                    lang,
                )
            )
        elif facts is None or facts.age_years is None:
            generic("age", "unknown", age_req, "Not provided", "consent" if facts is None else "missing")
        else:
            lower = age_range.get("min")
            upper = age_range.get("max")
            ok = (lower is None or facts.age_years >= lower) and (upper is None or facts.age_years <= upper)
            generic("age", "satisfied" if ok else "not_satisfied", age_req, f"{facts.age_years} years")
    else:
        generic("age", "satisfied", "No age range listed", "Not applicable")

    # 7. Disability
    disability_req = scheme.get("disabilityRequirement")
    dis_status = (facts.disability_status if facts else None) or "Not provided"
    if not disability_req:
        generic("disability", "satisfied", "No disability condition listed", dis_status)
    elif facts is None or not facts.disability_status:
        generic("disability", "unknown", disability_req, dis_status, "consent" if facts is None else "missing")
    elif facts.disability_status == "yes":
        generic("disability", "satisfied", disability_req, "Yes — verify certificate threshold on official portal")
    elif facts.disability_status == "none":
        generic("disability", "not_satisfied", disability_req, "No disability recorded")
    else:
        generic("disability", "unknown", disability_req, dis_status)

    return out


def evaluate(scheme_id: str, profile: EngineProfileOut, language: str = "en") -> dict | None:
    """Return a structured, explainable eligibility result, or None for an unknown scheme."""
    scheme = catalogue.get_scheme(scheme_id)
    if scheme is None:
        return None
    lang = language if language in languages.UI_STRINGS else "en"
    conditions = _evaluate_conditions(scheme, profile, lang)

    failed = [c for c in conditions if c["status"] == "not_satisfied"]
    unknown = [c for c in conditions if c["status"] == "unknown"]
    if failed:
        verdict = "not_eligible"
    elif unknown:
        verdict = "more_information_required"
    else:
        verdict = "potentially_eligible"

    missing_fields = [m.label for m in profile.missing_fields] if not profile.matching_enabled else [
        c["label"] for c in unknown
    ]
    cautions: list[str] = []
    if scheme["applicationAvailability"] in ("Closed", "Upcoming"):
        cautions.append(f"Application availability: {scheme['applicationAvailability']} — check the official portal for the current cycle.")
    if scheme["deadlineIsIndicative"]:
        cautions.append("The listed deadline is indicative and must be confirmed on the official portal.")
    if scheme["verificationStatus"] != "official":
        cautions.append(languages.ui("unverified_notice", lang))
    if not profile.matching_enabled:
        cautions.append(languages.ui("consent_notice", lang))

    source = {
        "docId": f"{scheme['id']}:eligibility",
        "schemeId": scheme["id"],
        "schemeTitle": scheme["title"],
        "title": f"{scheme['shortTitle']} — Eligibility criteria",
        "kind": "eligibility",
        "url": scheme["officialUrl"],
        "sourceLabel": scheme["officialSourceLabel"],
        "lastVerified": scheme.get("lastVerified") or catalogue.load_catalogue()["compiledOn"],
        "verificationStatus": scheme["verificationStatus"],
        "indicative": bool(scheme["deadlineIsIndicative"]),
    }
    return {
        "schemeId": scheme["id"],
        "schemeTitle": scheme["title"],
        "verdict": verdict,
        "verdictLabel": languages.ui(verdict, lang),
        "isOfficialDecision": False,
        "conditions": conditions,
        "failedConditions": [c["label"] for c in failed],
        "missingInformation": missing_fields[:8],
        "cautions": cautions,
        "sources": [source],
        "profileVersion": profile.profile_version,
        "matchingEnabled": profile.matching_enabled,
        "disclaimer": languages.ui("disclaimer", lang) + " " + languages.ui("not_official_decision", lang),
        "documentsRequired": scheme["documents"],
        "officialUrl": scheme["officialUrl"],
    }
