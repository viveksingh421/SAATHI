"""Eight specialised agents with least-privilege tool access.

Each agent receives a `Toolbox` built from its own allowlist — it cannot call another agent's
tools, so e.g. the Multilingual Assistance Agent never sees portfolio data and the Tracking
Agent never sees document or eligibility tools.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from ..models import User
from ..portfolio.schemas import EngineProfileOut
from ..schemes import catalogue
from . import eligibility as eligibility_engine
from . import languages
from .rag import RAGChunk

AgentName = str

AGENT_NAMES = (
    "user_profiling",
    "scheme_discovery",
    "eligibility_checking",
    "multilingual_assistance",
    "document_verification",
    "application_assistance",
    "tracking_notification",
    "rejection_grievance",
)

AGENT_TITLES = {
    "user_profiling": "User Profiling Agent",
    "scheme_discovery": "Scheme Discovery Agent",
    "eligibility_checking": "Eligibility Checking Agent",
    "multilingual_assistance": "Multilingual Assistance Agent",
    "document_verification": "Document Verification Agent",
    "application_assistance": "Application Assistance Agent",
    "tracking_notification": "Tracking and Notification Agent",
    "rejection_grievance": "Rejection and Grievance Agent",
}


@dataclass
class AgentContext:
    db: Session
    user: User
    query: str
    language: str
    chunks: list[tuple[RAGChunk, float]] = field(default_factory=list)
    profile: EngineProfileOut | None = None
    intents: list[str] = field(default_factory=list)
    selected_scheme_id: str | None = None
    candidate_scheme_ids: list[str] = field(default_factory=list)
    eligibility: dict | None = None
    sources: list[dict] = field(default_factory=list)
    trace: list[dict] = field(default_factory=list)
    agent_summaries: list[str] = field(default_factory=list)
    terminology: list[str] = field(default_factory=list)
    unavailable: bool = False
    memory: dict[str, Any] = field(default_factory=dict)

    def primary_scheme(self) -> dict | None:
        if self.selected_scheme_id:
            return catalogue.get_scheme(self.selected_scheme_id)
        for chunk, _ in self.chunks:
            if chunk.scheme_id:
                return catalogue.get_scheme(chunk.scheme_id)
        return None


@dataclass
class AgentResult:
    agent: AgentName
    tools_used: list[str]
    summary: str
    data: dict = field(default_factory=dict)
    unavailable: bool = False


# ---------- read-only tools ----------

def t_portfolio_summary(ctx: AgentContext) -> dict:
    facts = ctx.profile.facts if ctx.profile else None
    return {
        "matching_enabled": bool(ctx.profile and ctx.profile.matching_enabled),
        "information_complete": bool(ctx.profile and ctx.profile.information_complete),
        "missing_fields": [m.label for m in ctx.profile.missing_fields] if ctx.profile else [],
        "facts": facts.model_dump() if facts else None,
    }


def t_consent_status(ctx: AgentContext) -> dict:
    return {
        "matching_enabled": bool(ctx.profile and ctx.profile.matching_enabled),
        "profile_version": ctx.profile.profile_version if ctx.profile else 0,
        "note": languages.ui("consent_notice", ctx.language),
    }


def t_search_schemes(ctx: AgentContext, q: str = "", limit: int = 5) -> list[dict]:
    items = catalogue.query_schemes(q=q)
    return [
        {"id": s["id"], "title": s["title"], "shortTitle": s["shortTitle"], "tagline": s["tagline"],
         "officialUrl": s["officialUrl"], "lastVerified": s.get("lastVerified"),
         "verificationStatus": s["verificationStatus"]}
        for s in items[:limit]
    ]


def t_scheme_detail(ctx: AgentContext, scheme_id: str | None = None) -> dict | None:
    sid = scheme_id or ctx.selected_scheme_id or (ctx.candidate_scheme_ids[0] if ctx.candidate_scheme_ids else None)
    return catalogue.get_scheme(sid) if sid else None


def t_retrieved_context(ctx: AgentContext, kinds: set[str] | None = None) -> list[dict]:
    return [
        {**c.as_source(), "content": c.content, "score": s}
        for c, s in ctx.chunks
        if not kinds or c.kind in kinds
    ]


def t_evaluate_eligibility(ctx: AgentContext, scheme_id: str | None = None) -> dict | None:
    sid = scheme_id or ctx.selected_scheme_id
    if not sid or ctx.profile is None:
        return None
    return eligibility_engine.evaluate(sid, ctx.profile, ctx.language)


def t_scheme_criteria(ctx: AgentContext, scheme_id: str | None = None) -> dict | None:
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return None
    return {
        "eligibility": scheme["eligibility"],
        "incomeRequirement": scheme["incomeRequirement"],
        "educationRequirement": scheme["educationRequirement"],
        "ageRange": scheme["ageRange"],
        "genderRequirement": scheme["genderRequirement"],
        "categoryRequirement": scheme["categoryRequirement"],
        "disabilityRequirement": scheme["disabilityRequirement"],
    }


def t_translate_term(ctx: AgentContext, term_id: str) -> str | None:
    return languages.explain_term(term_id, ctx.language)


def t_simplify_jargon(ctx: AgentContext, text: str | None = None) -> list[str]:
    term_ids = languages.find_glossary_terms(text or ctx.query)
    return [e for e in (languages.explain_term(t, ctx.language) for t in term_ids) if e]


def t_required_documents(ctx: AgentContext, scheme_id: str | None = None) -> list[str] | None:
    scheme = t_scheme_detail(ctx, scheme_id)
    return scheme["documents"] if scheme else None


def t_document_readiness(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return {}
    facts = ctx.profile.facts if ctx.profile else None
    status = facts.income_certificate_status if facts else None
    notes: list[str] = []
    if "Income Certificate" in scheme["documents"]:
        if status in ("available", "applied"):
            notes.append(f"Income certificate status in your portfolio: {status} (still confirm validity on the official portal).")
        else:
            notes.append("Income certificate is listed as required; your portfolio does not confirm you have one yet.")
    notes.append("Other documents cannot be verified from the portfolio; check originals and expiry dates yourself.")
    return {"required": scheme["documents"], "notes": notes}


def t_application_process(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return {}
    return {
        "steps": scheme["applicationProcess"],
        "availability": scheme["applicationAvailability"],
        "deadline": scheme["applicationDeadline"],
        "deadlineIsIndicative": scheme["deadlineIsIndicative"],
        "officialUrl": scheme["officialUrl"],
        "officialSourceLabel": scheme["officialSourceLabel"],
    }


def t_scheme_deadline(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return {}
    return {
        "deadline": scheme["applicationDeadline"],
        "deadlineIsIndicative": scheme["deadlineIsIndicative"],
        "availability": scheme["applicationAvailability"],
        "officialUrl": scheme["officialUrl"],
        "lastVerified": scheme.get("lastVerified"),
    }


def t_official_portal(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return {}
    return {
        "officialUrl": scheme["officialUrl"],
        "officialSourceLabel": scheme["officialSourceLabel"],
        "lastVerified": scheme.get("lastVerified"),
        "verificationStatus": scheme["verificationStatus"],
    }


def t_upcoming_deadlines(ctx: AgentContext, limit: int = 5) -> list[dict]:
    items = catalogue.upcoming_deadlines(date.today().isoformat())[:limit]
    return [
        {"id": s["id"], "title": s["shortTitle"], "deadline": s["applicationDeadline"],
         "indicative": s["deadlineIsIndicative"], "officialUrl": s["officialUrl"],
         "lastVerified": s.get("lastVerified")}
        for s in items
    ]


def t_tracking_notice(ctx: AgentContext) -> str:
    return languages.ui("no_live_tracking", ctx.language)


def t_rejection_guidance(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    """Only surfaces verification-failure points written in the scheme's own verified records."""
    scheme = t_scheme_detail(ctx, scheme_id)
    if not scheme:
        return {}
    checkpoints: list[str] = []
    for line in scheme["eligibility"] + scheme["applicationProcess"]:
        low = line.lower()
        if any(word in low for word in ("verif", "approv", "passing", "income", "deadline", "aadhaar", "renewal")) and (
            line not in checkpoints
        ):
            checkpoints.append(line)
    return {
        "schemeTitle": scheme["shortTitle"],
        "verificationCheckpoints": checkpoints[:6],
        "note": "These are official verification checkpoints from the scheme record, not a diagnosis of any specific rejection. "
                "Your exact rejection reason can only be confirmed by the scheme's official portal or nodal office.",
        "officialUrl": scheme["officialUrl"],
        "officialSourceLabel": scheme["officialSourceLabel"],
        "lastVerified": scheme.get("lastVerified"),
        "verificationStatus": scheme["verificationStatus"],
    }


def t_escalation_info(ctx: AgentContext, scheme_id: str | None = None) -> dict:
    portal = t_official_portal(ctx, scheme_id)
    return {
        **portal,
        "grievancePortal": None,
        "note": "No verified scheme-specific grievance portal or helpline is stored in our records. "
                "Use the official source above or contact the scheme's nodal office for status and grievances.",
    }


TOOLS: dict[str, Callable[..., Any]] = {
    "get_portfolio_summary": t_portfolio_summary,
    "get_consent_status": t_consent_status,
    "search_schemes": t_search_schemes,
    "get_scheme_detail": t_scheme_detail,
    "get_retrieved_context": t_retrieved_context,
    "evaluate_eligibility": t_evaluate_eligibility,
    "get_scheme_criteria": t_scheme_criteria,
    "translate_term": t_translate_term,
    "simplify_jargon": t_simplify_jargon,
    "get_required_documents": t_required_documents,
    "check_document_readiness": t_document_readiness,
    "get_application_process": t_application_process,
    "get_scheme_deadline": t_scheme_deadline,
    "get_official_portal": t_official_portal,
    "get_upcoming_deadlines": t_upcoming_deadlines,
    "get_tracking_notice": t_tracking_notice,
    "get_rejection_guidance": t_rejection_guidance,
    "get_official_escalation_info": t_escalation_info,
}

# Information (context attributes) each agent may see. Together with TOOL_ALLOWLIST this enforces
# least privilege on BOTH data and tools.
AGENT_DATA_ALLOWLIST: dict[AgentName, frozenset[str]] = {
    "user_profiling": frozenset({"query", "language", "profile", "intents", "selected_scheme_id"}),
    "scheme_discovery": frozenset({"query", "language", "chunks", "selected_scheme_id", "candidate_scheme_ids", "intents"}),
    "eligibility_checking": frozenset({"query", "language", "profile", "selected_scheme_id", "chunks"}),
    "multilingual_assistance": frozenset({"query", "language", "chunks"}),
    "document_verification": frozenset({"query", "language", "profile", "selected_scheme_id", "chunks"}),
    "application_assistance": frozenset({"query", "language", "selected_scheme_id", "chunks"}),
    "tracking_notification": frozenset({"query", "language", "intents"}),
    "rejection_grievance": frozenset({"query", "language", "selected_scheme_id", "chunks"}),
}


class ScopedContext:
    """A read-only view of AgentContext exposing only the allowlisted attributes."""

    def __init__(self, agent: AgentName, ctx: AgentContext):
        object.__setattr__(self, "_agent", agent)
        object.__setattr__(self, "_ctx", ctx)
        object.__setattr__(self, "_allowed", AGENT_DATA_ALLOWLIST[agent])

    def __getattr__(self, name: str) -> Any:
        if name.startswith("_"):
            raise AttributeError(name)
        if name not in self._allowed:
            raise PermissionError(f"{self._agent} is not allowed to read context.{name}")
        return getattr(self._ctx, name)

    def __setattr__(self, name: str, value: Any) -> None:
        raise PermissionError("Agent tools have read-only access to the shared context")


TOOL_ALLOWLIST: dict[AgentName, frozenset[str]] = {
    "user_profiling": frozenset({"get_portfolio_summary", "get_consent_status"}),
    "scheme_discovery": frozenset({"search_schemes", "get_scheme_detail", "get_retrieved_context"}),
    "eligibility_checking": frozenset({"evaluate_eligibility", "get_scheme_criteria", "get_scheme_detail"}),
    "multilingual_assistance": frozenset({"translate_term", "simplify_jargon"}),
    "document_verification": frozenset({"get_required_documents", "check_document_readiness", "get_scheme_detail"}),
    "application_assistance": frozenset({"get_application_process", "get_scheme_deadline", "get_official_portal"}),
    "tracking_notification": frozenset({"get_upcoming_deadlines", "get_tracking_notice"}),
    "rejection_grievance": frozenset({"get_rejection_guidance", "get_official_escalation_info"}),
}


class Toolbox:
    """Restricts an agent to its declared tools and records every tool call in the audit trace."""

    def __init__(self, agent: AgentName, ctx: AgentContext):
        self.agent = agent
        self.ctx = ctx
        self.allowed = TOOL_ALLOWLIST[agent]
        self.scoped = ScopedContext(agent, ctx)
        self.calls: list[str] = []

    def call(self, tool: str, *args: Any, **kwargs: Any) -> Any:
        if tool not in self.allowed:
            raise PermissionError(f"{self.agent} is not allowed to call {tool}")
        self.calls.append(tool)
        return TOOLS[tool](self.scoped, *args, **kwargs)


# ---------- agent behaviours ----------

def run_agent(agent: AgentName, ctx: AgentContext) -> AgentResult:
    tools = Toolbox(agent, ctx)
    lang = ctx.language

    if agent == "user_profiling":
        summary = tools.call("get_portfolio_summary")
        consent = tools.call("get_consent_status")
        ctx.memory["profile"] = summary
        ctx.memory["consent"] = consent
        return AgentResult(agent, tools.calls, "Portfolio facts loaded (consent-gated).", {"matchingEnabled": summary["matching_enabled"]})

    if agent == "scheme_discovery":
        shortlisted = tools.call("search_schemes", q=ctx.query, limit=5)
        if not shortlisted:
            shortlisted = tools.call("search_schemes", q="", limit=5)
        ctx.candidate_scheme_ids = [s["id"] for s in shortlisted]
        if not ctx.selected_scheme_id and ctx.candidate_scheme_ids:
            ctx.selected_scheme_id = ctx.candidate_scheme_ids[0]
        ctx.memory["shortlisted"] = shortlisted
        return AgentResult(agent, tools.calls, f"Shortlisted {len(shortlisted)} relevant schemes from the verified catalogue.", {"schemeIds": ctx.candidate_scheme_ids})

    if agent == "eligibility_checking":
        if not ctx.selected_scheme_id:
            return AgentResult(agent, tools.calls, "No specific scheme selected for an eligibility check.", {"checked": False}, unavailable=True)
        result = tools.call("evaluate_eligibility", scheme_id=ctx.selected_scheme_id)
        if result is None:
            return AgentResult(agent, tools.calls, "Selected scheme was not found in the verified catalogue.", {"checked": False}, unavailable=True)
        ctx.eligibility = result
        ctx.sources.extend(result["sources"])
        ctx.memory["eligibility"] = result
        return AgentResult(agent, tools.calls, f"Evaluated conditions for {result['schemeTitle']}: {result['verdictLabel']}.", {"verdict": result["verdict"]})

    if agent == "multilingual_assistance":
        explanations = tools.call("simplify_jargon", ctx.query)
        # Also simplify jargon appearing in the retrieved content so responses are plain-language.
        for chunk, _ in ctx.chunks[:4]:
            for explanation in tools.call("simplify_jargon", chunk.content):
                if explanation not in explanations:
                    explanations.append(explanation)
        ctx.terminology = explanations[:4]
        ctx.memory["terminology"] = ctx.terminology
        return AgentResult(agent, tools.calls, f"Prepared {languages.LANGUAGES[lang].name} plain-language terminology support.", {"terms": len(ctx.terminology)})

    if agent == "document_verification":
        if not ctx.selected_scheme_id:
            return AgentResult(agent, tools.calls, "No scheme selected to list documents for.", {}, unavailable=True)
        docs = tools.call("get_required_documents", ctx.selected_scheme_id)
        readiness = tools.call("check_document_readiness", ctx.selected_scheme_id)
        ctx.memory["documents"] = {"required": docs, "readiness": readiness}
        return AgentResult(agent, tools.calls, f"Listed {len(docs or [])} verified required documents.", {"count": len(docs or [])})

    if agent == "application_assistance":
        if not ctx.selected_scheme_id:
            return AgentResult(agent, tools.calls, "No scheme selected for application steps.", {}, unavailable=True)
        process = tools.call("get_application_process", ctx.selected_scheme_id)
        portal = tools.call("get_official_portal", ctx.selected_scheme_id)
        ctx.memory["application"] = {**process, **portal}
        return AgentResult(agent, tools.calls, f"Loaded verified application steps and official portal for {ctx.selected_scheme_id}.", {"steps": len(process.get("steps", []))})

    if agent == "tracking_notification":
        upcoming = tools.call("get_upcoming_deadlines", limit=5)
        notice = tools.call("get_tracking_notice")
        ctx.memory["tracking"] = {"upcoming": upcoming, "notice": notice}
        return AgentResult(agent, tools.calls, "Loaded known upcoming deadlines and live-tracking availability notice.", {"upcoming": len(upcoming)})

    if agent == "rejection_grievance":
        if not ctx.selected_scheme_id:
            return AgentResult(agent, tools.calls, "No scheme selected for rejection guidance.", {}, unavailable=True)
        guidance = tools.call("get_rejection_guidance", ctx.selected_scheme_id)
        escalation = tools.call("get_official_escalation_info", ctx.selected_scheme_id)
        ctx.memory["grievance"] = {**guidance, **escalation}
        return AgentResult(agent, tools.calls, "Loaded official verification checkpoints and escalation source (no rejection decision inferred).", {"checkpoints": len(guidance.get("verificationCheckpoints", []))})

    raise ValueError(f"Unknown agent: {agent}")
