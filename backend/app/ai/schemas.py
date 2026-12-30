"""API contracts for Phase 5 assistant, RAG sources and eligibility checks."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="auto", description="auto | en | hi | mr")
    conversationId: str | None = Field(default=None, max_length=36)
    schemeId: str | None = Field(default=None, max_length=80)
    includeProfile: bool = True


class SourceReference(BaseModel):
    docId: str
    schemeId: str | None = None
    schemeTitle: str | None = None
    title: str
    kind: str
    url: str
    sourceLabel: str
    lastVerified: str
    verificationStatus: str
    indicative: bool = False


class AgentTraceItem(BaseModel):
    agent: str
    title: str
    tools: list[str]
    summary: str
    unavailable: bool = False


class EligibilityCondition(BaseModel):
    key: str
    label: str
    requirement: str
    userValue: str
    status: str
    statusLabel: str
    explanation: str


class EligibilityResult(BaseModel):
    schemeId: str
    schemeTitle: str
    verdict: str
    verdictLabel: str
    isOfficialDecision: bool = False
    conditions: list[EligibilityCondition]
    failedConditions: list[str]
    missingInformation: list[str]
    cautions: list[str]
    sources: list[SourceReference]
    profileVersion: int
    matchingEnabled: bool
    disclaimer: str
    documentsRequired: list[str]
    officialUrl: str


class ChatResponse(BaseModel):
    conversationId: str
    messageId: str
    reply: str
    language: str
    languageName: str
    speechLocale: str
    detectedLanguage: str
    sources: list[SourceReference]
    verificationStatus: str
    unavailable: bool
    disclaimer: str
    suggestions: list[str]
    agentTrace: list[AgentTraceItem]
    generationMode: str
    eligibility: EligibilityResult | None = None
    terminology: list[str] = []
    relatedSchemeId: str | None = None
    createdAt: str


class ConversationSummary(BaseModel):
    id: str
    language: str
    title: str
    createdAt: str
    updatedAt: str


class HistoryMessage(BaseModel):
    id: str
    conversationId: str
    role: str
    text: str
    language: str
    sources: list[SourceReference]
    agentTrace: list[AgentTraceItem]
    verificationStatus: str | None = None
    createdAt: str


class HistoryResponse(BaseModel):
    conversations: list[ConversationSummary]
    messages: list[HistoryMessage]


class EligibilityCheckRequest(BaseModel):
    schemeId: str = Field(min_length=1, max_length=80)
    language: str = "auto"


class EligibilityCheckResponse(BaseModel):
    language: str
    eligibility: EligibilityResult
    scheme: dict
