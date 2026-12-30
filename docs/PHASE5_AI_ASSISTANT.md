# Phase 5 — AI Assistant, RAG, Agent Orchestration & Smart Eligibility

## 1. Configuration (server-side only)

Copy `backend/.env.example` to `backend/.env` and set:

```
GEMINI_API_KEY=...            # server-side ONLY. Never in EXPO_PUBLIC_*
GEMINI_MODEL=gemini-2.0-flash
AI_ENABLED=true
AI_MAX_HISTORY_MESSAGES=40
AI_REPLAN_LIMIT=2
```

`backend/app/config.py` exposes these plus `gemini_configured`. `GET /v1/assistant/status` reports
`enabled`, `geminiConfigured`, `generationMode`, the language list, glossary size and corpus stats —
never the key itself. The mobile `.env.example` explicitly warns against putting secrets in
`EXPO_PUBLIC_*`. With `GEMINI_API_KEY` unset, `generationMode=verified_local` and the assistant
composes replies exclusively from retrieved verified excerpts.

## 2. Data flow

```
User message (en/hi/mr, authenticated)
  └─ POST /v1/assistant/message  →  persist user message, load last N turns
       └─ LangGraph GRAPH.invoke
            OBSERVE   detect language, intents, explicit scheme; load consent-gated EngineProfile;
                      RAG retrieve(query, language, scheme) BEFORE any generation
            PLAN      ordered list of specialised agents derived from intents
            SELECT AGENT → ACT   Toolbox(agent) enforces TOOL_ALLOWLIST, records tool calls
            VERIFY    check every required agent ran; if not, queue them
            REPLAN    bounded by AI_REPLAN_LIMIT, then continue with the remaining plan
            RESPOND   grounded generation or explicit "not in verified records" message
       └─ persist assistant message (sources, agent trace, verification status as JSON)
  └─ ChatResponse: reply, language, speechLocale, sources, verificationStatus, unavailable,
       disclaimer, suggestions, agentTrace, generationMode, eligibility, terminology
```

`VERIFY` also guards against a hallucinated official link: `_urls_are_grounded` rejects any Gemini
reply with a URL absent from the retrieved context and falls back to the verified composer.

## 3. Verified RAG corpus

`backend/app/ai/rag.py::build_corpus()` chunks the canonical `data/schemes.json` (21 genuine
schemes; `compiledOn`/`lastVerified` = 2026-12-30, 16 `official`, 5 `unverified`). Chunk kinds:
`overview`, `eligibility`, `documents`, `application_process`, `benefits`, `deadline`,
`official_guidelines`, `glossary`. Each `RAGChunk` carries `source_url`, `source_label`,
`last_verified`, `verification_status`, `indicative` (deadline) and multilingual `search_terms`.

Retrieval: IDF-weighted lexical scoring, phrase/bigram signals, multilingual alias expansion from
the glossary, intent-kind boosting, and a confidence gate (≥2 matched tokens, a matched phrase, or
a named scheme). Only 2 chunks per scheme are kept so one scheme cannot crowd out the answer.
`build_context()` serialises the retrieved chunks into the **only** context the generator receives,
including `[DOC n]`, source URL, verification date, status and indicative flag.

When no chunk is confidently retrieved, the orchestrator does **not** call Gemini; it returns the
localised "I could not find this in the verified records" message with an empty source list and
`verificationStatus: unavailable`.

## 4. Gemini grounding constraints

`backend/app/ai/gemini.py` calls `google-genai` with `temperature=0.1` and a system instruction
that hard-limits answers to the supplied `[DOC ...]` excerpts, requires citations with URLs and
verification dates, forbids inventing rules/amounts/deadlines/criteria/links, forbids official
eligibility assertions, requires plain-language explanation of jargon, requires the requested
language and flags unverified status. On any error (unconfigured, timeout, empty response), the
orchestrator falls back to `composer.compose()`, which quotes retrieved excerpts verbatim and adds
localised terminology explanations, source list and disclaimer.

## 5. Eight agents and their restrictions

| Agent | Allowlist |
|---|---|
| `user_profiling` | `get_portfolio_summary`, `get_consent_status` |
| `scheme_discovery` | `search_schemes`, `get_scheme_detail`, `get_retrieved_context` |
| `eligibility_checking` | `evaluate_eligibility`, `get_scheme_criteria`, `get_scheme_detail` |
| `multilingual_assistance` | `translate_term`, `simplify_jargon` |
| `document_verification` | `get_required_documents`, `check_document_readiness`, `get_scheme_detail` |
| `application_assistance` | `get_application_process`, `get_scheme_deadline`, `get_official_portal` |
| `tracking_notification` | `get_upcoming_deadlines`, `get_tracking_notice` |
| `rejection_grievance` | `get_rejection_guidance`, `get_official_escalation_info` |

`Toolbox.call()` raises `PermissionError` for a tool outside the allowlist and records every call.
`AGENT_DATA_ALLOWLIST` + `ScopedContext` apply the same least-privilege rule to **information**:
tools receive a read-only view that raises `PermissionError` on any context attribute outside the
agent's allowlist (e.g. the Multilingual Assistance agent cannot read `profile`, and the Tracking
agent cannot read `chunks`). All tools are read-only and draw from the verified catalogue, the consent-gated profile or localised
UI strings. The Rejection & Grievance agent explicitly cannot access portfolio or eligibility tools;
it surfaces only verification checkpoints already written in the scheme record and states that the
exact rejection reason must come from the official portal/nodal office. The Tracking agent states
that live application/payment tracking is not connected.

## 6. Smart eligibility engine

`backend/app/ai/eligibility.py::evaluate(scheme_id, EngineProfileOut, language)` checks seven
conditions with the following conservative logic:

- known and satisfied → `satisfied`
- known and not satisfied → `not_satisfied` (with a specific explanation; income failures name the
  recorded income and the verified ceiling)
- unknown (missing fact, consent off, or child/guardian detail unavailable) → `unknown`

Verdict precedence: any `not_satisfied` → `not_eligible`; else any `unknown` →
`more_information_required`; else `potentially_eligible`. The result includes every condition
(label, requirement, your value, status, explanation), `failedConditions`, `missingInformation`,
`cautions` (application availability, indicative deadline, unverified record, consent), the
eligibility source with its verification date, required documents, official URL, profile version,
`matchingEnabled`, `isOfficialDecision: false` and a localised disclaimer.

State schemes also check the profile's state; category is only visible with `sensitive_data`
consent; Sukanya Samriddhi's girl-child age is explicitly marked unknown because the portfolio
belongs to the guardian.

## 7. Multilingual support

`backend/app/ai/languages.py` holds an extensible `LANGUAGES` registry (`en`/`hi`/`mr`, with
`speech_locale` `en-IN`/`hi-IN`/`mr-IN`), script/marker-based `detect_language`, an 18-term
`GLOSSARY` (plain-language explanations + aliases in all three languages), `UI_STRINGS` (disclaimer,
verdict labels, status labels, unavailable message, terminology/sources headings, etc.) and
localised `SUGGESTED_QUESTIONS`. To add a language: add a `LanguageSpec`, translations for the
glossary and UI strings, and one local UI label map in `src/utils/assistantView.ts` — no changes to
retrieval, orchestration or eligibility logic.

## 8. Mobile experience

- `src/services/assistantApi.ts`: typed `/v1/assistant` calls (no secrets).
- `src/services/useSpeech.ts`: `expo-speech-recognition` permission + partial/final transcript;
  `expo-speech` spoken responses. Both degrade gracefully on unsupported devices; the config plugin
  in `app.config.ts` adds the Android RECORD_AUDIO permission and iOS usage descriptions.
- `src/screens/main/AIAssistantScreen.tsx`: chat + eligibility tabs, language selector (Auto,
  English, हिन्दी, मराठी), conversation history switcher, clear-conversation dialog, typing
  indicator, suggested questions, source references (tappable official links, verification dates,
  indicative/unverified flags), agent trace panel, read-aloud toggle and voice-input button.
- `src/components/domain/EligibilityChecker.tsx`: scheme picker from the canonical catalogue,
  consent-gated check, verdict badge, per-condition cards with explanations, failed requirements,
  missing information, cautions, documents and official portal link.
- `src/components/domain/AssistantSourceList.tsx`: shared source list with verification dates.

## 9. Persistence

`backend/app/models.py` adds `assistant_conversations` and `assistant_messages` (role, text,
language, JSON `sources`, JSON `agent_trace`, `verification_status`, timestamps). History is scoped
to the signed-in user; `DELETE /v1/assistant/history` can clear one or all conversations.

## 10. Guardrails summary

1. Retrieve before generating; refuse to generate when retrieval is empty.
2. Only verified excerpts enter the prompt; generated URLs are checked against them.
3. Display source links and verification dates; flag unverified/indicative data.
4. Explicitly say when information is unavailable; never guess.
5. Never call an AI prediction an official eligibility decision.
6. Explain jargon in simple language in the user's language.
7. Gemini credentials stay on the server; all assistant endpoints require authentication.
