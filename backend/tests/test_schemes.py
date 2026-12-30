"""Scheme catalogue, discovery, bookmarks, recently viewed and recommendation engine tests."""

import pytest

from app.schemes.catalogue import all_schemes, get_scheme, query_schemes
from tests.conftest import VALID_USER

CATS = [
    "Education Scholarships", "Student Welfare", "Agriculture", "Farmer Welfare",
    "Women Empowerment", "Employment", "Skill Development", "Health", "Housing",
    "Financial Assistance", "Social Welfare", "Disability Assistance", "Senior Citizen Welfare",
]


def hdr(token):
    return {"Authorization": f"Bearer {token}"}


def grant(client, token, purpose):
    res = client.post("/v1/portfolio/consents", json={"purpose": purpose, "granted": True}, headers=hdr(token))
    assert res.status_code == 200, res.text


def fill_profile(client, token):
    """Storage + matching + sensitive consent, and a completed student profile."""
    grant(client, token, "portfolio_storage")
    grant(client, token, "scheme_matching")
    grant(client, token, "sensitive_data")
    client.patch("/v1/portfolio/personal", json={"date_of_birth": "2005-08-15", "gender": "Female"}, headers=hdr(token))
    client.patch("/v1/portfolio/education", json={
        "education_level": "Undergraduate", "course": "B.Tech",
        "institution": "College of Engineering Pune", "university_board": "SPPU",
        "academic_year": "2026-27", "previous_score_percent": 82.0, "admission_year": 2024,
    }, headers=hdr(token))
    client.patch("/v1/portfolio/financial", json={
        "annual_family_income": 240000, "income_certificate_status": "available",
    }, headers=hdr(token))
    client.patch("/v1/portfolio/family", json={"other_dependents_count": 1}, headers=hdr(token))


# ---------- data integrity ----------

def test_seed_covers_all_thirteen_categories():
    schemes = all_schemes()
    assert len(schemes) >= 20
    assert {s["category"] for s in schemes} == set(CATS)
    assert len({s["id"] for s in schemes}) == len(schemes)


def test_every_scheme_has_complete_detail_fields():
    required = [
        "title", "description", "ministry", "department", "beneficiaries", "eligibility",
        "benefits", "incomeRequirement", "documents", "applicationProcess", "applicationDeadline",
        "officialUrl", "lastVerified", "verificationStatus", "verificationNote",
    ]
    for scheme in all_schemes():
        for key in required:
            assert scheme.get(key) not in (None, [], ""), f"{scheme['id']} missing {key}"
        assert scheme["officialUrl"].startswith("https://"), scheme["id"]
        assert scheme["verificationStatus"] in ("official", "unverified", "demo")
        if scheme["verificationStatus"] != "official":
            assert scheme["verificationNote"], scheme["id"]


# ---------- catalogue queries ----------

def test_search_by_name_department_and_beneficiary():
    assert any(s["id"] == "pm-kisan" for s in query_schemes(q="PM-KISAN"))
    assert any(s["id"] == "pm-kisan" for s in query_schemes(q="agriculture"))
    assert "pm-kisan" in [s["id"] for s in query_schemes(q="farmer")]
    assert query_schemes(q="zzz-no-such-scheme") == []


def test_filter_category_level_scholarship_state():
    assert {s["category"] for s in query_schemes(category="Health")} == {"Health"}
    assert all(s["level"] == "State" for s in query_schemes(level="State"))
    assert all(s["isScholarship"] for s in query_schemes(scholarships_only=True))
    tn = query_schemes(state="Tamil Nadu")
    ids = {s["id"] for s in tn}
    # Central schemes apply in every state; other states' schemes must not appear.
    assert "tn-kalaignar-magalir-urimai-thogai" in ids
    assert "mh-rajarshi-shahu-ebc" not in ids
    assert any(s["state"] is None for s in tn)


def test_filter_income_education_availability_beneficiary_tag():
    assert all((s["incomeRequirement"]["maxAnnualIncomeInr"] or 0) <= 250000
               for s in query_schemes(income_cap="under_2_5_lakh"))
    none_required = query_schemes(income_cap="none")
    assert none_required and all(s["incomeRequirement"]["maxAnnualIncomeInr"] is None for s in none_required)
    assert all("Undergraduate" in s["educationLevels"] or "Any" in s["educationLevels"]
               for s in query_schemes(education="Undergraduate"))
    assert all(s["applicationAvailability"] == "Open" for s in query_schemes(availability="Open"))
    girls = query_schemes(beneficiary="Girl child")
    assert girls and "aicte-pragati" in [s["id"] for s in girls]


def test_deadline_sort_and_upcoming():
    ordered = query_schemes(sort="deadline")
    dated = [s for s in ordered if s.get("deadlineDate")]
    assert dated == sorted(dated, key=lambda s: s["deadlineDate"])


# ---------- API: catalogue & detail ----------

def test_schemes_endpoints_are_public_and_shaped(client):
    res = client.get("/v1/schemes")
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == len(all_schemes())
    assert body["compiledOn"] and "not" in body["notice"].lower()
    res = client.get("/v1/schemes", params={"q": "vidyalaxmi"})
    assert [s["id"] for s in res.json()["items"]] == ["pm-vidyalaxmi"]

    detail = client.get("/v1/schemes/pm-kisan").json()
    assert detail["title"].startswith("Pradhan Mantri Kisan")
    assert detail["applicationProcess"] and detail["officialUrl"]

    assert client.get("/v1/schemes/nope").status_code == 404
    assert client.get("/v1/schemes/nope").json()["error"]["code"] == "NOT_FOUND"

    options = client.get("/v1/schemes/categories").json()
    assert options["categories"] == CATS
    assert "Girl child" in options["beneficiaryTags"]

    deadlines = client.get("/v1/schemes/deadlines").json()["items"]
    assert deadlines and deadlines[0]["deadlineDate"] <= deadlines[-1]["deadlineDate"]


# ---------- API: recommendations ----------

def test_recommendations_require_matching_consent(client, registered):
    t = registered["access_token"]
    res = client.get("/v1/schemes/recommended", headers=hdr(t))
    assert res.status_code == 200
    body = res.json()
    assert body["matchingEnabled"] is False and body["items"] == []
    assert "consent" in body["notice"].lower()


def test_recommendations_rank_and_explain_without_guarantees(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    body = client.get("/v1/schemes/recommended", headers=hdr(t)).json()
    assert body["matchingEnabled"] is True and body["informationComplete"] is True
    items = body["items"]
    assert len(items) == len(all_schemes())
    assert items == sorted(items, key=lambda i: i["score"], reverse=True)

    top = items[0]
    assert top["reasons"] and top["eligibilityInfo"] and top["documentsRequired"]
    assert top["nextAction"] and top["disclaimer"]
    flat = " ".join(top["reasons"] + [top["nextAction"]] + [body["disclaimer"]]).lower()
    assert "eligible for" not in flat and "guarantee" not in flat.replace("not guarantee", "")

    # A completed student profile with low income should rank NSP post-matric above senior-citizen pensions.
    ranks = {i["schemeId"]: n for n, i in enumerate(items)}
    assert ranks["nsp-post-matric"] < ranks["ignoaps"]

    # Stale flag is cleared once recommendations are computed for this profile version.
    status = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]
    assert status["recommendations_stale"] is False


def test_recommendations_report_missing_information(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "scheme_matching")
    body = client.get("/v1/schemes/recommended", headers=hdr(t)).json()
    assert body["informationComplete"] is False
    assert body["notice"]
    for item in body["items"]:
        assert item["missingInformation"] or item["cautions"], item["schemeId"]


def test_income_above_cap_lowers_score_with_caution(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "scheme_matching")
    grant(client, t, "sensitive_data")
    client.patch("/v1/portfolio/education", json={"education_level": "Undergraduate"}, headers=hdr(t))
    client.patch("/v1/portfolio/financial", json={
        "annual_family_income": 900000, "income_certificate_status": "available",
    }, headers=hdr(t))
    body = client.get("/v1/schemes/recommended", headers=hdr(t)).json()
    nsp = next(i for i in body["items"] if i["schemeId"] == "nsp-post-matric")
    assert any("above" in c.lower() for c in nsp["cautions"])
    assert nsp["label"] in ("Worth exploring", "Check requirements")


# ---------- API: bookmarks & recently viewed ----------

def test_save_unsave_and_recently_viewed_per_user(client, registered):
    t = registered["access_token"]
    other = client.post("/v1/auth/register", json={
        **VALID_USER, "email": "recent.other@example.in", "mobile": "9123456781", "full_name": "Riya Nair",
    }).json()
    assert client.get("/v1/schemes/saved", headers=hdr(t)).json()["schemeIds"] == []

    assert client.post("/v1/schemes/pm-kisan/save", headers=hdr(t)).json() == {"saved": True, "schemeId": "pm-kisan"}
    # Saving twice is idempotent.
    client.post("/v1/schemes/pm-kisan/save", headers=hdr(t))
    client.post("/v1/schemes/aicte-pragati/save", headers=hdr(t))
    saved = client.get("/v1/schemes/saved", headers=hdr(t)).json()
    assert set(saved["schemeIds"]) == {"pm-kisan", "aicte-pragati"}
    assert [s["id"] for s in saved["items"]] == saved["schemeIds"]

    # Views: latest first, capped at 12.
    for sid in ["pmjay", "pmkvy", "pm-mudra"]:
        client.post(f"/v1/schemes/{sid}/view", headers=hdr(t))
    client.post("/v1/schemes/pm-kisan/view", headers=hdr(t))
    recent = client.get("/v1/schemes/recent", headers=hdr(t)).json()
    assert recent["schemeIds"][0] == "pm-kisan"

    # Isolation: the other user sees neither saves nor views.
    assert client.get("/v1/schemes/saved", headers=hdr(other["access_token"])).json()["schemeIds"] == []
    assert client.get("/v1/schemes/recent", headers=hdr(other["access_token"])).json()["schemeIds"] == []

    assert client.delete("/v1/schemes/pm-kisan/save", headers=hdr(t)).json()["saved"] is False
    assert "pm-kisan" not in client.get("/v1/schemes/saved", headers=hdr(t)).json()["schemeIds"]

    assert client.post("/v1/schemes/unknown/save", headers=hdr(t)).status_code == 404
    assert client.post("/v1/schemes/unknown/view", headers=hdr(t)).status_code == 404
    assert client.get("/v1/schemes/saved").status_code == 401
    assert client.get("/v1/schemes/recent").status_code == 401


# ---------- payments ----------

def test_payment_events_are_empty_until_integrations_exist(client, registered):
    res = client.get("/v1/payments/events", headers=hdr(registered["access_token"]))
    assert res.status_code == 200
    body = res.json()
    assert body["events"] == [] and "not connected" in body["notice"].lower()


# ---------- pure helpers ----------

def test_unverified_records_are_flagged():
    unverified = [s["id"] for s in all_schemes() if s["verificationStatus"] != "official"]
    assert unverified, "seed should keep clearly identified unverified records"
    for sid in unverified:
        assert get_scheme(sid)["verificationNote"]


@pytest.mark.parametrize("cap,expected", [("under_8_lakh", True), ("under_2_5_lakh", False)])
def test_income_threshold_query(cap, expected):
    ids = [s["id"] for s in query_schemes(income_cap=cap, q="pragati")]
    assert ("aicte-pragati" in ids) is expected
