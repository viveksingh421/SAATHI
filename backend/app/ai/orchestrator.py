"""Central LangGraph AI orchestrator: OBSERVE → PLAN → SELECT AGENT → ACT → VERIFY → REPLAN."""

from __future__ import annotations

import logging
import re
import uuid
from typing import TypedDict

URL_RE = re.compile(r"https?://[^\s)\]}>\"']+")

from langgraph.graph import END, StateGraph
from sqlalchemy.orm import Session

from ..config import get_settings
from ..portfolio import service as portfolio_service
from ..schemes import catalogue
from ..models import User
from . import agents, composer, gemini, languages, rag

logger = logging.getLogger(__name__)

MAX_STEPS = 12


class OrchestratorState(TypedDict):
    ctx: agents.AgentContext
    history: list[tuple[str, str]]
    preferred_language: str
    include_profile: bool
    plan: list[str]
    active_agent: str | None
    replan_count: int
    step_count: int
    needs_replan: bool
    response: dict | None
    generation_mode: str


def _explicit_scheme_id(query: str, requested: str | None) -> str | None:
    if requested and catalogue.get_scheme(requested):
        return requested
    lowered = (query or "").lower()
    best: tuple[int, str] | None = None
    for scheme in catalogue.all_schemes():
        for candidate in (scheme["title"], scheme["shortTitle"]):
            if len(candidate) >= 6 and candidate.lower() in lowered:
                if best is None or len(candidate) > best[0]:
                    best = (len(candidate), scheme["id"])
    return best[1] if best else None


def _observe(state: OrchestratorState) -> OrchestratorState:
    ctx = state["ctx"]
    ctx.language = languages.detect_language(ctx.query, state["preferred_language"])
    ctx.intents = rag.detect_intents(ctx.query)
    ctx.selected_scheme_id = _explicit_scheme_id(ctx.query, ctx.selected_scheme_id)

    if state["include_profile"]:
        try:
            ctx.profile = portfolio_service.build_engine_profile(ctx.db, ctx.user)
        except Exception as exc:  # pragma: no cover - defensive against malformed portfolio rows
            logger.warning("Could not build engine profile: %s", exc)

    # Retrieve relevant verified chunks BEFORE any generation or agent action.
    if ctx.selected_scheme_id:
        chunks = rag.retrieve(ctx.query, language=ctx.language, scheme_id=ctx.selected_scheme_id, top_k=5, min_score=0.0)
        if not chunks:
            chunks = rag.retrieve(ctx.query, language=ctx.language, top_k=6)
    else:
        chunks = rag.retrieve(ctx.query, language=ctx.language, top_k=6)
    # A pure "what does X mean" question is answered from the plain-language glossary only,
    # so unrelated scheme rules are never dragged into the answer.
    if (
        chunks
        and chunks[0][0].kind == "glossary"
        and (len(chunks) == 1 or chunks[0][1] >= 1.5 * chunks[1][1])
    ):
        chunks = [pair for pair in chunks if pair[0].kind == "glossary"][:3]
    ctx.chunks = chunks
    ctx.sources = []
    seen: set[str] = set()
    for chunk, _ in chunks:
        if chunk.id not in seen:
            seen.add(chunk.id)
            ctx.sources.append(chunk.as_source())
    ctx.unavailable = not any(s >= 3.0 for c, s in chunks)
    return state


def _plan(state: OrchestratorState) -> OrchestratorState:
    ctx = state["ctx"]
    intents = set(ctx.intents)
    plan: list[str] = []
    if state["include_profile"]:
        plan.append("user_profiling")
    if not ctx.selected_scheme_id and ("eligibility" in intents or "documents" in intents or "application_process" in intents or "rejection" in intents):
        plan.append("scheme_discovery")
    if "eligibility" in intents and ctx.selected_scheme_id:
        plan.append("eligibility_checking")
    if "documents" in intents and ctx.selected_scheme_id:
        plan.append("document_verification")
    if "application_process" in intents and ctx.selected_scheme_id:
        plan.append("application_assistance")
    if "deadline" in intents:
        plan.append("tracking_notification")
    if "rejection" in intents and ctx.selected_scheme_id:
        plan.append("rejection_grievance")
    if not plan:
        plan.append("scheme_discovery")
    plan.append("multilingual_assistance")
    state["plan"] = plan
    return state


def _select_agent(state: OrchestratorState) -> OrchestratorState:
    plan = state["plan"]
    if plan and state["step_count"] < MAX_STEPS:
        state["active_agent"] = plan.pop(0)
        state["step_count"] += 1
    else:
        state["active_agent"] = None
    return state


def _act(state: OrchestratorState) -> OrchestratorState:
    agent = state["active_agent"]
    if not agent:
        return state
    ctx = state["ctx"]
    result = agents.run_agent(agent, ctx)
    ctx.trace.append({
        "agent": agent,
        "title": agents.AGENT_TITLES[agent],
        "tools": result.tools_used,
        "summary": result.summary,
        "unavailable": result.unavailable,
    })
    if result.summary and result.summary not in ctx.agent_summaries:
        ctx.agent_summaries.append(result.summary)
    return state


def _verify(state: OrchestratorState) -> OrchestratorState:
    ctx = state["ctx"]
    executed = {t["agent"] for t in ctx.trace}
    scheduled = set(state["plan"])
    intents = set(ctx.intents)
    missing: list[str] = []

    def need(agent: str, condition: bool) -> None:
        if condition and agent not in executed and agent not in scheduled:
            missing.append(agent)

    needs_scheme = bool(intents & {"eligibility", "documents", "application_process", "rejection"})
    need("scheme_discovery", needs_scheme and not ctx.selected_scheme_id)
    need("eligibility_checking", "eligibility" in intents and bool(ctx.selected_scheme_id))
    need("document_verification", "documents" in intents and bool(ctx.selected_scheme_id))
    need("application_assistance", "application_process" in intents and bool(ctx.selected_scheme_id))
    need("tracking_notification", "deadline" in intents)
    need("rejection_grievance", "rejection" in intents and bool(ctx.selected_scheme_id))
    need("multilingual_assistance", bool(languages.find_glossary_terms(ctx.query)))

    settings = get_settings()
    if missing and state["replan_count"] < settings.ai_replan_limit and state["step_count"] < MAX_STEPS:
        state["plan"] = missing + state["plan"]
        state["needs_replan"] = True
    else:
        state["needs_replan"] = False
    return state


def _replan(state: OrchestratorState) -> OrchestratorState:
    state["replan_count"] += 1
    state["needs_replan"] = False
    return state


def _grounded_agent_extras(ctx: agents.AgentContext, lang: str) -> list[str]:
    """Deterministic, catalogue-only findings from specialised agents (never model-generated)."""
    preferences = (
        ("application_process", "application"),
        ("documents", "documents"),
        ("deadline", "tracking"),
        ("rejection", "grievance"),
    )
    extras: list[str] = []
    for intent, key in preferences:
        if intent not in ctx.intents or key not in ctx.memory or len(extras) >= 2:
            continue
        data = ctx.memory[key]
        if key == "application" and data.get("steps"):
            lines = ["Verified application steps:"] + [f"- {step}" for step in data["steps"]]
            if data.get("officialUrl"):
                lines.append(
                    f"Official portal: {data['officialUrl']} — {data.get('officialSourceLabel', '')}, "
                    f"{languages.ui('verified_on', lang)} {data.get('lastVerified', '')}"
                )
            if data.get("deadlineIsIndicative"):
                lines.append(f"Deadline ({data.get('deadline')}) is {languages.ui('indicative', lang)}.")
            extras.append("\n".join(lines))
        elif key == "documents" and data.get("required"):
            lines = ["Documents listed in the verified record:"] + [f"- {doc}" for doc in data["required"]]
            lines.extend(f"- {note}" for note in data.get("readiness", {}).get("notes", []))
            extras.append("\n".join(lines))
        elif key == "tracking":
            lines = [data.get("notice", "")]
            for item in data.get("upcoming", [])[:3]:
                flag = f" ({languages.ui('indicative', lang)})" if item.get("indicative") else ""
                lines.append(
                    f"- {item['title']}: {item['deadline']}{flag}, "
                    f"{languages.ui('verified_on', lang)} {item.get('lastVerified', '')}, {item.get('officialUrl', '')}"
                )
            extras.append("\n".join(line for line in lines if line))
        elif key == "grievance" and data.get("verificationCheckpoints"):
            lines = ["Official verification checkpoints from the scheme record:"]
            lines += [f"- {point}" for point in data["verificationCheckpoints"]]
            lines.append(data.get("note", ""))
            if data.get("officialUrl"):
                lines.append(f"Official source: {data['officialUrl']} — {data.get('officialSourceLabel', '')}")
            extras.append("\n".join(line for line in lines if line))
    return extras


def _dedupe_sources(sources: list[dict]) -> list[dict]:
    seen: set[str] = set()
    out: list[dict] = []
    for source in sources:
        if source["docId"] not in seen:
            seen.add(source["docId"])
            out.append(source)
    return out[:8]


def _urls_are_grounded(text: str, context: str) -> bool:
    """Reject a generated reply that introduces an official link absent from verified chunks."""
    return all(url.rstrip(".,;:") in context for url in URL_RE.findall(text))


def _respond(state: OrchestratorState) -> OrchestratorState:
    ctx = state["ctx"]
    lang = ctx.language
    settings = get_settings()
    mode = "verified_local"
    reply = ""

    if ctx.unavailable:
        # No verified chunk matched: never call a generative model, never guess.
        reply = languages.ui("not_in_records", lang)
    else:
        context = rag.build_context(ctx.chunks, lang)
        try:
            candidate = gemini.generate(context=context, query=ctx.query, language=lang, history=state["history"])
            if not _urls_are_grounded(candidate, context):
                raise gemini.GeminiUnavailable("Generated response contained an unverified URL")
            reply = candidate
            mode = "gemini"
        except gemini.GeminiUnavailable:
            reply, unavailable = composer.compose(
                query=ctx.query,
                chunks=ctx.chunks,
                language=lang,
                eligibility=ctx.eligibility,
                agent_summaries=[],
                terminology=ctx.terminology,
            )
            if unavailable:
                ctx.unavailable = True

    # Specialised-agent findings are appended verbatim from the catalogue (never generated).
    extras = _grounded_agent_extras(ctx, lang)
    if extras and not ctx.unavailable:
        reply = reply + "\n\n" + "\n\n".join(extras)

    scheme = catalogue.get_scheme(ctx.selected_scheme_id) if ctx.selected_scheme_id else None
    suggestions = languages.suggestions(lang)
    if scheme and not ctx.unavailable and lang == "en":
        suggestions = [f"Check my eligibility for {scheme['shortTitle']}", *suggestions[:3]]

    sources = _dedupe_sources(ctx.sources)
    statuses = {s["verificationStatus"] for s in sources}
    if not sources or ctx.unavailable:
        verification_status = "unavailable"
    elif "unverified" in statuses or "demo" in statuses:
        verification_status = "unverified"
    elif statuses == {"glossary"}:
        verification_status = "glossary_only"
    else:
        verification_status = "official"

    state["generation_mode"] = mode
    state["response"] = {
        "conversationId": "",  # filled by the router
        "messageId": str(uuid.uuid4()),
        "reply": reply,
        "language": lang,
        "languageName": languages.LANGUAGES[lang].name,
        "speechLocale": languages.speech_locale(lang),
        "detectedLanguage": languages.detect_language(ctx.query, "auto"),
        "sources": sources,
        "verificationStatus": verification_status,
        "unavailable": ctx.unavailable,
        "disclaimer": languages.ui("disclaimer", lang),
        "suggestions": suggestions,
        "agentTrace": ctx.trace,
        "generationMode": mode,
        "eligibility": ctx.eligibility,
        "terminology": ctx.terminology,
        "relatedSchemeId": scheme["id"] if scheme else None,
        "createdAt": "",
    }
    return state


def _build_graph():
    builder = StateGraph(OrchestratorState)
    builder.add_node("observe", _observe)
    builder.add_node("plan", _plan)
    builder.add_node("select_agent", _select_agent)
    builder.add_node("act", _act)
    builder.add_node("verify", _verify)
    builder.add_node("replan", _replan)
    builder.add_node("respond", _respond)

    builder.set_entry_point("observe")
    builder.add_edge("observe", "plan")
    builder.add_edge("plan", "select_agent")
    builder.add_conditional_edges(
        "select_agent",
        lambda s: "act" if s["active_agent"] else "respond",
        {"act": "act", "respond": "respond"},
    )
    builder.add_edge("act", "verify")
    builder.add_conditional_edges(
        "verify",
        lambda s: "replan" if s["needs_replan"] else ("select_agent" if s["plan"] else "respond"),
        {"replan": "replan", "select_agent": "select_agent", "respond": "respond"},
    )
    builder.add_edge("replan", "select_agent")
    builder.add_edge("respond", END)
    return builder.compile()


GRAPH = _build_graph()


def run(
    *,
    db: Session,
    user: User,
    query: str,
    preferred_language: str = "auto",
    scheme_id: str | None = None,
    history: list[tuple[str, str]] | None = None,
    include_profile: bool = True,
) -> dict:
    """Invoke the full agentic workflow and return a structured assistant reply."""
    ctx = agents.AgentContext(db=db, user=user, query=query, language="en", selected_scheme_id=scheme_id)
    initial: OrchestratorState = {
        "ctx": ctx,
        "history": history or [],
        "preferred_language": preferred_language if preferred_language in languages.LANGUAGES else "auto",
        "include_profile": include_profile,
        "plan": [],
        "active_agent": None,
        "replan_count": 0,
        "step_count": 0,
        "needs_replan": False,
        "response": None,
        "generation_mode": "verified_local",
    }
    final = GRAPH.invoke(initial, config={"recursion_limit": 30})
    return final["response"] or {}
