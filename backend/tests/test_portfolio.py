from sqlalchemy import select

from app.db import SessionLocal
from app.models import ConsentRecord, FamilyMember, Portfolio
from tests.conftest import VALID_USER


def hdr(token):
    return {"Authorization": f"Bearer {token}"}


def grant(client, token, purpose, granted=True):
    res = client.post("/v1/portfolio/consents", json={"purpose": purpose, "granted": granted}, headers=hdr(token))
    assert res.status_code == 200, res.text
    return res.json()


def consent_all(client, token):
    grant(client, token, "portfolio_storage")
    grant(client, token, "scheme_matching")
    grant(client, token, "sensitive_data")


def second_user(client):
    body = {**VALID_USER, "email": "second.user@example.in", "mobile": "9123456780", "full_name": "Meera Iyer"}
    return client.post("/v1/auth/register", json=body).json()


EDU = {"education_level": "Undergraduate", "course": "B.Tech", "institution": "College of Engineering Pune",
       "university_board": "Savitribai Phule Pune University", "academic_year": "2026-27",
       "previous_score_percent": 78.5, "admission_year": 2022}
FIN = {"annual_family_income": 480000, "income_certificate_status": "available"}


# ---------- access & isolation ----------

def test_portfolio_requires_authentication(client):
    assert client.get("/v1/portfolio").status_code == 401
    assert client.patch("/v1/portfolio/education", json=EDU).status_code == 401
    assert client.get("/v1/portfolio/engine-profile").status_code == 401


def test_user_cannot_see_another_users_portfolio(client, registered):
    other = second_user(client)
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    client.patch("/v1/portfolio/family", json={"members": [{"relation": "Father", "age": 55}]}, headers=hdr(t))

    mine = client.get("/v1/portfolio", headers=hdr(other["access_token"])).json()
    assert mine["education"]["course"] is None
    assert mine["family"]["members"] == []
    assert mine["personal"]["full_name"] == "Meera Iyer"
    engine = client.get("/v1/portfolio/engine-profile", headers=hdr(other["access_token"])).json()
    assert engine["matching_enabled"] is False and engine["facts"] is None


# ---------- consent gating ----------

def test_nothing_is_stored_before_storage_consent(client, registered):
    t = registered["access_token"]
    res = client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "CONSENT_REQUIRED"
    assert res.json()["error"]["details"]["purpose"] == "portfolio_storage"


def test_sensitive_fields_require_sensitive_consent(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    res = client.patch("/v1/portfolio/additional", json={"category": "OBC"}, headers=hdr(t))
    assert res.status_code == 403
    assert res.json()["error"]["details"]["purpose"] == "sensitive_data"
    # Clearing a sensitive field does not need consent.
    assert client.patch("/v1/portfolio/additional", json={"category": None}, headers=hdr(t)).status_code == 200


def test_additional_section_is_locked_in_view_without_consent(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "sensitive_data")
    client.patch("/v1/portfolio/additional", json={"category": "SC", "special_beneficiary": "Orphan"}, headers=hdr(t))
    assert client.get("/v1/portfolio", headers=hdr(t)).json()["additional"]["category"] == "SC"
    grant(client, t, "sensitive_data", granted=False)
    view = client.get("/v1/portfolio", headers=hdr(t)).json()
    assert view["additional_locked"] is True
    assert view["additional"]["category"] is None


def test_withdrawing_sensitive_consent_deletes_sensitive_values(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/additional", json={"category": "ST", "disability_status": "yes", "disability_type": "Locomotor"}, headers=hdr(t))
    client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    grant(client, t, "sensitive_data", granted=False)
    with SessionLocal() as db:
        p = db.get(Portfolio, registered["user"]["id"])
        assert p.category is None and p.disability_status is None and p.disability_type is None
        assert p.course == "B.Tech"  # non-sensitive data is kept


def test_withdrawing_storage_deletes_portfolio_and_dependent_consents(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    client.patch("/v1/portfolio/family", json={"other_dependents_count": 2, "members": [{"relation": "Son", "age": 9}]}, headers=hdr(t))
    grant(client, t, "portfolio_storage", granted=False)

    view = client.get("/v1/portfolio", headers=hdr(t)).json()
    assert view["education"]["course"] is None
    assert view["family"]["members"] == []
    assert view["financial"]["annual_family_income"] is None
    consents = {c["purpose"]: c["granted"] for c in view["consents"]}
    assert consents == {"portfolio_storage": False, "scheme_matching": False, "sensitive_data": False}
    with SessionLocal() as db:
        assert db.scalars(select(FamilyMember).where(FamilyMember.user_id == registered["user"]["id"])).all() == []


def test_matching_consent_requires_storage_consent(client, registered):
    res = client.post("/v1/portfolio/consents", json={"purpose": "scheme_matching", "granted": True}, headers=hdr(registered["access_token"]))
    assert res.status_code == 403


def test_consent_history_is_append_only_and_idempotent(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    grant(client, t, "portfolio_storage")  # same state: no new record
    grant(client, t, "portfolio_storage", granted=False)
    with SessionLocal() as db:
        rows = db.scalars(select(ConsentRecord).where(ConsentRecord.user_id == registered["user"]["id"], ConsentRecord.purpose == "portfolio_storage")).all()
        assert [r.granted for r in rows] == [True, False]


# ---------- validation ----------

def test_education_validation(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    bad = [
        {"previous_score_percent": 101},
        {"academic_year": "2026-2027"},
        {"academic_year": "2026-28"},
        {"admission_year": 1800},
        {"education_level": "Kindergarten"},
        {"unknown_field": "x"},
    ]
    for body in bad:
        res = client.patch("/v1/portfolio/education", json=body, headers=hdr(t))
        assert res.status_code == 422, body
        assert res.json()["error"]["code"] == "VALIDATION_ERROR"


def test_personal_validation_and_no_clearing_required_fields(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    future = "2999-01-01"
    assert client.patch("/v1/portfolio/personal", json={"date_of_birth": future}, headers=hdr(t)).status_code == 422
    assert client.patch("/v1/portfolio/personal", json={"state": "Atlantis"}, headers=hdr(t)).status_code == 422
    res = client.patch("/v1/portfolio/personal", json={"state": None}, headers=hdr(t))
    assert res.status_code == 422 and "cannot be cleared" in res.json()["error"]["message"]


def test_financial_validation(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    assert client.patch("/v1/portfolio/financial", json={"annual_family_income": -1}, headers=hdr(t)).status_code == 422
    assert client.patch("/v1/portfolio/financial", json={"income_certificate_status": "maybe"}, headers=hdr(t)).status_code == 422
    assert client.patch("/v1/portfolio/financial", json={"annual_family_income": None}, headers=hdr(t)).status_code == 422


def test_family_validation_and_replace_semantics(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    assert client.patch("/v1/portfolio/family", json={"members": [{"relation": "Uncle"}]}, headers=hdr(t)).status_code == 422
    assert client.patch("/v1/portfolio/family", json={"members": [{"relation": "Son", "age": 200}]}, headers=hdr(t)).status_code == 422
    too_many = {"members": [{"relation": "Son", "age": 1}] * 21}
    assert client.patch("/v1/portfolio/family", json=too_many, headers=hdr(t)).status_code == 422

    client.patch("/v1/portfolio/family", json={"members": [{"relation": "Son", "age": 9}, {"relation": "Mother"}]}, headers=hdr(t))
    view = client.patch("/v1/portfolio/family", json={"members": [{"relation": "Daughter", "age": 4}]}, headers=hdr(t)).json()
    assert [m["relation"] for m in view["family"]["members"]] == ["Daughter"]


# ---------- completion & missing fields ----------

def test_completion_counts_only_required_fields(client, registered):
    t = registered["access_token"]
    view = client.get("/v1/portfolio", headers=hdr(t)).json()
    c = view["completion"]
    # Required before education is chosen: DOB, state, district, education level, income, certificate, dependants.
    # State and district come from registration, so 2 of 7 are filled.
    assert (c["required_total"], c["required_filled"], c["percent"]) == (7, 2, 29)
    labels = {m["field"] for m in c["missing"]}
    assert {"date_of_birth", "education_level", "annual_family_income", "other_dependents_count"} <= labels
    assert "gender" not in labels and "category" not in labels and "address" not in labels  # optional
    sections = {s["key"]: s for s in c["sections"]}
    assert sections["additional"]["optional"] is True and sections["additional"]["percent"] is None


def test_academic_fields_required_only_for_academic_levels(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/education", json={"education_level": "No formal education"}, headers=hdr(t))
    missing = {m["field"] for m in client.get("/v1/portfolio", headers=hdr(t)).json()["completion"]["missing"]}
    assert "institution" not in missing and "academic_year" not in missing

    client.patch("/v1/portfolio/education", json={"education_level": "Undergraduate"}, headers=hdr(t))
    missing = {m["field"] for m in client.get("/v1/portfolio", headers=hdr(t)).json()["completion"]["missing"]}
    assert {"course", "institution", "academic_year", "previous_score_percent", "admission_year"} <= missing


def test_full_profile_reaches_100_and_engine_is_ready(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/personal", json={"date_of_birth": "2004-03-14", "gender": "Male", "address": "Kothrud, Pune"}, headers=hdr(t))
    client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t))
    client.patch("/v1/portfolio/family", json={"other_dependents_count": 0}, headers=hdr(t))
    view = client.get("/v1/portfolio", headers=hdr(t)).json()
    assert view["completion"]["percent"] == 100 and view["completion"]["missing"] == []

    engine = client.get("/v1/portfolio/engine-profile", headers=hdr(t)).json()
    assert engine["matching_enabled"] is True
    assert engine["information_complete"] is True
    assert engine["facts"]["age_years"] >= 21
    assert engine["facts"]["state"] == "Maharashtra"
    assert engine["facts"]["category"] is None  # sensitive not provided
    assert "eligible" not in engine["note"].lower().split("not inferred")[0]


def test_engine_reports_incomplete_information_instead_of_guessing(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t))
    engine = client.get("/v1/portfolio/engine-profile", headers=hdr(t)).json()
    assert engine["matching_enabled"] is True
    assert engine["information_complete"] is False
    assert any(m["field"] == "date_of_birth" for m in engine["missing_fields"])


def test_engine_gets_no_facts_without_matching_consent(client, registered):
    t = registered["access_token"]
    grant(client, t, "portfolio_storage")
    client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t))
    engine = client.get("/v1/portfolio/engine-profile", headers=hdr(t)).json()
    assert engine["matching_enabled"] is False and engine["facts"] is None and engine["missing_fields"] == []


# ---------- smart profile engine: change tracking ----------

def test_relevant_change_marks_recommendations_stale(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t))
    v1 = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]
    from app.portfolio.service import mark_recommendations_computed
    with SessionLocal() as db:
        mark_recommendations_computed(db, registered["user"]["id"], v1["profile_version"])
    assert client.get("/v1/portfolio", headers=hdr(t)).json()["status"]["recommendations_stale"] is False

    client.patch("/v1/portfolio/financial", json={"annual_family_income": 150000}, headers=hdr(t))
    status = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]
    assert status["recommendations_stale"] is True
    assert status["profile_version"] == v1["profile_version"] + 1
    assert status["last_change_fields"] == ["annual_family_income"]
    assert status["last_change_affects_matching"] is True


def test_non_matching_change_does_not_trigger_recalculation(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    before = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]["profile_version"]
    res = client.patch("/v1/portfolio/personal", json={"address": "Flat 4, Baner Road, Pune"}, headers=hdr(t)).json()
    assert res["status"]["profile_version"] == before
    assert res["status"]["last_change_affects_matching"] is False
    assert res["status"]["last_change_fields"] == ["address"]


def test_unchanged_save_does_not_bump_version(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t))
    before = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]["profile_version"]
    after = client.patch("/v1/portfolio/financial", json=FIN, headers=hdr(t)).json()["status"]["profile_version"]
    assert after == before


def test_turning_matching_off_triggers_recalculation(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    before = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]["profile_version"]
    grant(client, t, "scheme_matching", granted=False)
    status = client.get("/v1/portfolio", headers=hdr(t)).json()["status"]
    assert status["profile_version"] == before + 1 and status["matching_enabled"] is False


# ---------- deletion ----------

def test_delete_removes_all_portfolio_information_and_keeps_account(client, registered):
    t = registered["access_token"]
    consent_all(client, t)
    client.patch("/v1/portfolio/education", json=EDU, headers=hdr(t))
    client.patch("/v1/portfolio/family", json={"other_dependents_count": 1, "members": [{"relation": "Son"}]}, headers=hdr(t))
    client.patch("/v1/portfolio/additional", json={"category": "OBC"}, headers=hdr(t))

    res = client.delete("/v1/portfolio", headers=hdr(t))
    assert res.status_code == 200
    view = res.json()
    assert view["education"]["course"] is None and view["family"]["members"] == [] and view["additional"]["category"] is None
    assert all(not c["granted"] for c in view["consents"])
    assert view["status"]["last_change_fields"] == []
    # The account still works (sign-in is not deleted).
    assert client.get("/v1/auth/me", headers=hdr(t)).status_code == 200


def test_delete_requires_auth(client):
    assert client.delete("/v1/portfolio").status_code == 401
