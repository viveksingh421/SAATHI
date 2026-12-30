"""Phase 5 — AI assistant, multilingual RAG, LangGraph orchestration and smart eligibility."""

import pytest

from app.ai import agents, eligibility, gemini, languages, orchestrator, rag
from app.main import app


def _auth(client):
    res = client.post(
        "/v1/auth/register",
        json={
            "full_name": "Priya ADeshpande",
            "email": "priya@example.in",
            "mobile": "9876543210",
            "password": "Secure123",
            "state": "Maharashtra",
            "district": "Pune",
            "accept_terms": True,
            "accept_privacy": True,
        },
    )
    assert res.status_code == 201, res.text
    token = client.post("/v1/auth/login", json={"identifier": "priya@example.in", "password": "Secure123"}).json()[
        "access_token"
    ]
    return {"Authorization": f"Bearer {token}"}


def _consent(client, headers):
    for purpose in ("portfolio_storage", "sensitive_data", "scheme_matching"):
        res = client.post("/v1/portfolio/consents", json={"purpose": purpose, "granted": True}, headers=headers)
        assert res.status_code == 200, res.text


# ---------- languages & glossary ----------

def test_language_detection_and_extensible_registry():
    assert languages.detect_language("What documents do I need?") == "en"
    assert languages.detect_language("पात्रता क्या है और दस्तावेज़ कौन से चाहिए?") == "hi"
    assert languages.detect_language("पात्रता काय आहे आणि कोणती कागदपत्रे लागतात?") == "mr"
    assert languages.detect_language("क्या है", preferred="mr") == "mr"
    assert set(languages.LANGUAGES) >= {"en", "hi", "mr"}
    for code in ("en", "hi", "mr"):
        assert languages.ui("disclaimer", code)
        assert len(languages.suggestions(code)) >= 3
        assert languages.LANGUAGES[code].speech_locale.endswith("-IN")


def test_glossary_explains_jargon_in_all_three_languages():
    terms = languages.find_glossary_terms("What is DBT and e-KYC for NSP OTR?")
    assert {"dbt", "ekyc", "otr"}.issubset(set(terms))
    for lang in ("en", "hi", "mr"):
        text = languages.explain_term("dbt", lang)
        assert text and "DBT" in text or "लाभ" in text


# ---------- RAG ----------

def test_rag_retrieves_verified_sources_with_dates():
    hits = rag.retrieve("What documents are needed for PM-KISAN?", language="en", top_k=4)
    assert hits
    chunk, score = hits[0]
    assert chunk.scheme_id == "pm-kisan"
    assert chunk.kind == "documents"
    assert score > 0
    assert chunk.source_url.startswith("https://")
    assert chunk.last_verified == "2026-12-30"
    source = chunk.as_source()
    assert source["verificationStatus"] in ("official", "unverified")


def test_rag_multilingual_retrieval():
    hi = rag.retrieve("Post-Matric Scholarship के लिए आय सीमा क्या है?", language="hi", top_k=3)
    mr = rag.retrieve("PM-KISAN साठी कोणती कागदपत्रे लागतात?", language="mr", top_k=3)
    assert any(c.kind == "eligibility" for c, _ in hi)
    assert any(c.scheme_id == "pm-kisan" and c.kind == "documents" for c, _ in mr)


def test_rag_reports_unavailable_when_no_verified_information():
    hits = rag.retrieve("zzzzquux quantum lottery subsidy 98765", language="en")
    assert hits == []
    context = rag.build_context(hits)
    assert "NO VERIFIED CONTEXT" in context


# ---------- restricted agent tool access ----------

def test_agents_have_restricted_toolboxes(client):
    headers = _auth(client)
    user_id = client.get("/v1/auth/me", headers=headers).json()["id"]
    from app.db import SessionLocal
    from app.models import User

    with SessionLocal() as db:
        user = db.get(User, user_id)
        ctx = agents.AgentContext(db=db, user=user, query="documents", language="en")
        toolbox = agents.Toolbox("multilingual_assistance", ctx)
        assert toolbox.call("simplify_jargon") is not None
        with pytest.raises(PermissionError):
            toolbox.call("get_portfolio_summary")
        with pytest.raises(PermissionError):
            toolbox.call("evaluate_eligibility", scheme_id="pm-kisan")
        # Information is scoped too: the multilingual agent never sees portfolio data.
        _ = toolbox.scoped.chunks
        with pytest.raises(PermissionError):
            _ = toolbox.scoped.profile
        with pytest.raises(PermissionError):
            toolbox.scoped.query = 'changed'
    assert set(agents.AGENT_DATA_ALLOWLIST) == set(agents.AGENT_NAMES)


# ---------- smart eligibility ----------

def test_eligibility_three_verdicts_and_income_explanation(client):
    headers = _auth(client)
    _consent(client, headers)
    # No portfolio facts yet -> more information required.
    res = client.post(
        "/v1/assistant/eligibility/check",
        json={"schemeId": "nsp-post-matric", "language": "en"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()["eligibility"]
    assert body["verdict"] == "more_information_required"
    assert body["isOfficialDecision"] is False
    assert body["sources"][0]["lastVerified"] == "2026-12-30"
    assert body["sources"][0]["url"].startswith("https://")

    # Income above cap, category SC, post-matric education -> explicitly not eligible (income).
    client.patch("/v1/portfolio/education", json={"education_level": "Undergraduate"}, headers=headers)
    client.patch("/v1/portfolio/financial", json={"annual_family_income": 600000}, headers=headers)
    client.patch("/v1/portfolio/additional", json={"category": "SC"}, headers=headers)
    client.patch("/v1/portfolio/personal", json={"gender": "Female", "date_of_birth": "2005-06-15"}, headers=headers)
    res = client.post("/v1/assistant/eligibility/check", json={"schemeId": "nsp-post-matric"}, headers=headers)
    body = res.json()["eligibility"]
    assert body["verdict"] == "not_eligible"
    income_cond = next(c for c in body["conditions"] if c["key"] == "income")
    assert income_cond["status"] == "not_satisfied"
    assert "600,000" in income_cond["explanation"]
    assert "income" in body["failedConditions"] or "Annual family income limit" in body["failedConditions"]
    assert "decided by the relevant government authority" in body["disclaimer"]

    # Within cap -> potentially eligible (all known conditions satisfied).
    client.patch("/v1/portfolio/financial", json={"annual_family_income": 180000}, headers=headers)
    res = client.get("/v1/assistant/eligibility/nsp-post-matric?language=hi", headers=headers)
    assert res.status_code == 200
    body = res.json()["eligibility"]
    assert body["verdict"] == "potentially_eligible"
    assert body["verdictLabel"] == "संभावित रूप से पात्र"
    assert body["isOfficialDecision"] is False
    assert "₹2.5" in next(c for c in body["conditions"] if c["key"] == "income")["requirement"]


def test_eligibility_unknown_scheme(client):
    headers = _auth(client)
    assert client.post("/v1/assistant/eligibility/check", json={"schemeId": "does-not-exist"}, headers=headers).status_code == 404


# ---------- chat endpoint, history, multilingual, guardrails ----------

def test_chat_requires_authentication(client):
    assert client.post("/v1/assistant/message", json={"message": "hello"}).status_code == 401


def test_chat_rag_agent_trace_history_and_clear(client):
    headers = _auth(client)
    res = client.post(
        "/v1/assistant/message",
        json={"message": "What documents are needed for the Post-Matric Scholarship?", "language": "en"},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["language"] == "en"
    assert body["sources"]
    assert all(s["lastVerified"] and s["sourceLabel"] for s in body["sources"])
    assert body["verificationStatus"] in ("official", "unverified", "mixed", "glossary_only")
    assert body["unavailable"] is False
    assert "disclaimer" in body["reply"].lower() or body["disclaimer"]
    assert body["generationMode"] in ("gemini", "verified_local")
    agents_run = [t["agent"] for t in body["agentTrace"]]
    assert "multilingual_assistance" in agents_run
    assert "document_verification" in agents_run
    assert all(t["tools"] for t in body["agentTrace"])
    assert body["conversationId"]

    # History persists both turns.
    history = client.get(f"/v1/assistant/history?conversationId={body['conversationId']}", headers=headers).json()
    assert len(history["messages"]) == 2
    assert history["messages"][0]["role"] == "user"
    assert history["messages"][1]["role"] == "assistant"
    assert history["conversations"][0]["id"] == body["conversationId"]

    # Clearing removes the conversation and messages.
    cleared = client.delete("/v1/assistant/history", headers=headers)
    assert cleared.status_code == 200 and cleared.json()["cleared"] is True
    assert client.get("/v1/assistant/history", headers=headers).json()["messages"] == []


def test_chat_multilingual_hindi_and_marathi(client):
    headers = _auth(client)
    hi = client.post(
        "/v1/assistant/message",
        json={"message": "PM-KISAN योजनेसाठी आवेदन कसे करावे? म्हणजेच हिंदीत सांगा", "language": "hi"},
        headers=headers,
    ).json()
    assert hi["language"] == "hi"
    assert hi["speechLocale"] == "hi-IN"
    assert hi["suggestions"] and any("विशेष" in s or "दस्तावेज़" in s for s in hi["suggestions"]) or len(hi["suggestions"]) >= 3

    mr = client.post(
        "/v1/assistant/message",
        json={"message": "PM-KISAN साठी कोणती कागदपत्रे लागतात?", "language": "auto"},
        headers=headers,
    ).json()
    assert mr["language"] == "mr"
    assert mr["speechLocale"] == "mr-IN"


def test_chat_explicitly_says_information_unavailable(client):
    headers = _auth(client)
    body = client.post(
        "/v1/assistant/message",
        json={"message": "What is the exact quantum lottery subsidy amount for 2031?", "language": "en"},
        headers=headers,
    ).json()
    assert body["unavailable"] is True
    assert "won't guess" in body["reply"] or "could not find" in body["reply"]
    assert body["sources"] == []


def test_chat_eligibility_intent_runs_eligibility_agent(client):
    headers = _auth(client)
    body = client.post(
        "/v1/assistant/message",
        json={"message": "Check my eligibility for the Post-Matric Scholarship (SC)", "language": "en"},
        headers=headers,
    ).json()
    assert "eligibility_checking" in [t["agent"] for t in body["agentTrace"]]
    assert body["eligibility"] is not None
    assert body["eligibility"]["isOfficialDecision"] is False


def test_gemini_ungrounded_url_is_rejected(monkeypatch):
    context = rag.build_context(rag.retrieve("PM-KISAN documents", language="en", top_k=2))
    monkeypatch.setattr(gemini, "generate", lambda **_: "Apply at https://fake-scheme-portal.example.in now.")
    assert orchestrator._urls_are_grounded("See https://fake-scheme-portal.example.in", context) is False
    assert orchestrator._urls_are_grounded("See https://scholarships.gov.in", rag.build_context(
        rag.retrieve("Post-Matric Scholarship", language="en", scheme_id="nsp-post-matric", top_k=3)
    )) is True


def test_status_and_suggestions_endpoints(client):
    status = client.get("/v1/assistant/status").json()
    assert status["corpus"]["schemes"] == 21
    assert status["languages"] and len(status["languages"]) == 3
    assert status["privacyNote"]
    sug = client.get("/v1/assistant/suggestions?language=hi").json()
    assert sug["language"] == "hi" and len(sug["items"]) >= 3


def test_glossary_question_gets_plain_language_explanation(client):
    headers = _auth(client)
    body = client.post(
        "/v1/assistant/message",
        json={"message": "What does DBT mean?", "language": "en"},
        headers=headers,
    ).json()
    assert body["unavailable"] is False
    assert body["verificationStatus"] == "glossary_only"
    assert body["terminology"]
    assert "middleman" in body["reply"]
    assert "multilingual_assistance" in [t["agent"] for t in body["agentTrace"]]


def test_ungrounded_generated_link_falls_back_to_verified_local(client, monkeypatch):
    headers = _auth(client)
    monkeypatch.setattr(
        gemini,
        "generate",
        lambda **_: "Apply now at https://invented-sarkari-portal.example.in before 31 January 2030.",
    )
    body = client.post(
        "/v1/assistant/message",
        json={"message": "What documents do I need for PM-KISAN?", "language": "en"},
        headers=headers,
    ).json()
    assert body["generationMode"] == "verified_local"
    assert "invented-sarkari-portal.example.in" not in body["reply"]
    assert any(s["url"].startswith("https://") for s in body["sources"])
    assert "2030" not in body["reply"]


def test_langgraph_workflow_and_eight_agents():
    nodes = set(orchestrator.GRAPH.get_graph().nodes)
    assert {"observe", "plan", "select_agent", "act", "verify", "replan", "respond"}.issubset(nodes)
    assert len(agents.AGENT_NAMES) == 8
    assert set(agents.TOOL_ALLOWLIST) == set(agents.AGENT_NAMES)
    assert all(allowed <= set(agents.TOOLS) for allowed in agents.TOOL_ALLOWLIST.values())


def test_gemini_mode_when_grounded(client, monkeypatch):
    headers = _auth(client)
    grounded = (
        "The verified documents for PM-KISAN are listed at https://pmkisan.gov.in, "
        "verified on 2026-12-30. This is not an official eligibility decision."
    )
    monkeypatch.setattr(gemini, "generate", lambda **_: grounded)
    body = client.post(
        "/v1/assistant/message",
        json={"message": "What documents do I need for PM-KISAN?", "language": "en"},
        headers=headers,
    ).json()
    assert body["generationMode"] == "gemini"
    assert grounded in body["reply"]
    assert "invented-sarkari-portal.example.in" not in body["reply"]
    assert body["sources"]
