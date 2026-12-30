"""Retrieval-Augmented Generation corpus and grounded retrieval over verified scheme records.

Every chunk carries its official source URL and the date the record was last checked, so no answer
can be produced without traceable provenance. Retrieval is deterministic and dependency-light
(lexical + multilingual glossary expansion); the generation step can use Gemini or the verified
local composer, but both are restricted to these retrieved chunks only.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from functools import lru_cache

from ..schemes import catalogue
from . import languages

WORD_RE = re.compile(r"[a-z0-9\u0900-\u097F]+", re.IGNORECASE)
STOPWORDS = {
    "the", "a", "an", "of", "for", "to", "in", "on", "and", "or", "is", "are", "my", "me",
    "what", "which", "how", "when", "where", "do", "does", "can", "i", "tell", "explain",
    "about", "please", "with", "from", " Scheme", "schemes", "scheme", "saathi",
}

# Intent hints used to weight the kind of RAG chunk most relevant to the question.
INTENT_KIND_HINTS: dict[str, tuple[str, ...]] = {
    "eligibility": ("eligibility", "eligible", "qualify", "income", "cap", "age", "category", "पात्र", "पात्रता", "उत्पन्न", "आय", "मर्यादा"),
    "documents": ("document", "documents", "proof", "certificate", "paperwork", "dastavez", "दस्तावेज", "दस्तावेज़", "कागदपत्र", "प्रमाणपत्र"),
    "application_process": ("apply", "application", "step", "steps", "process", "how to", "ऑनलाइन", "आवेदन", "अर्ज", "कैसे", "कसे", "प्रक्रिया"),
    "deadline": ("deadline", "last date", "when", "date", "अंतिम", "तिथि", "तारीख", "मुदत", "केव्हा", "कब"),
    "benefits": ("benefit", "benefits", "amount", "money", "how much", "लाभ", "राशि", "पैसे", "कितना", "किती"),
    "rejection": ("reject", "rejected", "rejection", "why not", "failed", "asswikaar", "अस्वीकार", "नाकार", "रद्द", "कारण"),
    "official_guidelines": ("official", "guideline", "guidelines", "portal", "verify", "verification", "आधिकारिक", "पोर्टल", "दिशानिर्देश", "सत्यापन"),
}


@dataclass
class RAGChunk:
    id: str
    scheme_id: str | None
    scheme_title: str | None
    kind: str
    title: str
    content: str
    source_url: str
    source_label: str
    last_verified: str
    verification_status: str
    indicative: bool = False
    search_terms: list[str] = field(default_factory=list)

    def as_source(self) -> dict:
        return {
            "docId": self.id,
            "schemeId": self.scheme_id,
            "schemeTitle": self.scheme_title,
            "title": self.title,
            "kind": self.kind,
            "url": self.source_url,
            "sourceLabel": self.source_label,
            "lastVerified": self.last_verified,
            "verificationStatus": self.verification_status,
            "indicative": self.indicative,
        }


def _lines(items: list[str], prefix: str = "- ") -> str:
    return "\n".join(f"{prefix}{item}" for item in items) if items else "Not specified in the verified record."


def _search_terms(*texts: str, extra: tuple[str, ...] = ()) -> list[str]:
    haystack = " ".join(texts).lower()
    terms = set(WORD_RE.findall(haystack))
    for term_id in languages.find_glossary_terms(haystack):
        terms.update(a.lower() for a in languages.GLOSSARY_BY_ID[term_id]["aliases"])
        terms.update(label.lower() for label in languages.GLOSSARY_BY_ID[term_id]["labels"].values())
    terms.update(t.lower() for t in extra)
    return sorted(t for t in terms if len(t) > 1 and t not in STOPWORDS)


def _scheme_chunks(scheme: dict, compiled_on: str) -> list[RAGChunk]:
    sid = scheme["id"]
    title = scheme["title"]
    url = scheme["officialUrl"]
    label = scheme["officialSourceLabel"]
    verified = scheme.get("lastVerified") or compiled_on
    status = scheme["verificationStatus"]
    tags = tuple(scheme.get("beneficiaryTags", [])) + (scheme["level"], scheme.get("state") or "All India", scheme["category"])

    def make(kind: str, chunk_title: str, content: str, *, extra: tuple[str, ...] = (), indicative: bool = False) -> RAGChunk:
        return RAGChunk(
            id=f"{sid}:{kind}",
            scheme_id=sid,
            scheme_title=title,
            kind=kind,
            title=f"{scheme['shortTitle']} — {chunk_title}",
            content=content,
            source_url=url,
            source_label=label,
            last_verified=verified,
            verification_status=status,
            indicative=indicative,
            search_terms=_search_terms(title, scheme["shortTitle"], chunk_title, content, extra=extra + tags),
        )

    income = scheme["incomeRequirement"]
    age = scheme.get("ageRange")
    structured_eligibility = [
        f"Income requirement: {income['label']}" + (f" ({income['notes']})" if income.get("notes") else ""),
        f"Education requirement: {scheme['educationRequirement']}",
        f"Gender requirement: {scheme['genderRequirement']}",
        f"Category requirement: {', '.join(scheme['categoryRequirement']) if scheme['categoryRequirement'] else 'No fixed category restriction listed'}",
        f"Age requirement: {age['label']}" if age else "Age requirement: Not specified in the verified record",
        f"Disability requirement: {scheme['disabilityRequirement']}" if scheme.get("disabilityRequirement") else "Disability requirement: Not specified",
    ]

    chunks = [
        make(
            "overview",
            "Overview",
            f"{title} ({scheme['shortTitle']}). {scheme['ministry']} — {scheme['department']}. "
            f"{scheme['tagline']} {scheme['description']}",
        ),
        make(
            "eligibility",
            "Eligibility criteria",
            "Verified eligibility conditions:\n" + _lines(scheme["eligibility"]) + "\nStructured requirements:\n"
            + _lines(structured_eligibility),
        ),
        make("documents", "Required documents", "Documents listed in the verified record:\n" + _lines(scheme["documents"])),
        make(
            "application_process",
            "How to apply",
            "Verified application steps:\n" + _lines([f"{i}. {step}" for i, step in enumerate(scheme["applicationProcess"], 1)]),
        ),
        make(
            "benefits",
            "Benefits",
            f"Benefit: {scheme['benefitLabel']} — {scheme['benefitAmount']}.\n"
            + "Verified benefit components:\n" + _lines(scheme["benefits"]),
        ),
        make(
            "deadline",
            "Deadline & availability",
            f"Application availability: {scheme['applicationAvailability']}. "
            f"Application deadline: {scheme['applicationDeadline']}. "
            f"Deadline is indicative: {'yes' if scheme['deadlineIsIndicative'] else 'no'}.",
            indicative=bool(scheme["deadlineIsIndicative"]),
        ),
        make(
            "official_guidelines",
            "Official source & verification note",
            f"Official source: {label} ({url}). Last verified: {verified}. "
            f"Verification status: {status}. Verification note: {scheme['verificationNote']}",
        ),
    ]
    return chunks


@lru_cache(maxsize=1)
def build_corpus() -> tuple[RAGChunk, ...]:
    """Chunk the canonical verified scheme database + plain-language glossary."""
    data = catalogue.load_catalogue()
    compiled_on = data["compiledOn"]
    chunks: list[RAGChunk] = []
    for scheme in data["schemes"]:
        chunks.extend(_scheme_chunks(scheme, compiled_on))

    for item in languages.GLOSSARY:
        content = (
            f"{item['term']}: {item['simple_en']} "
            + " ".join(f"{lang}: {item['labels'][lang]} — {item['simple'][lang]}" for lang in languages.LANGUAGES)
        )
        chunks.append(
            RAGChunk(
                id=f"glossary:{item['id']}",
                scheme_id=None,
                scheme_title=None,
                kind="glossary",
                title=item["term"],
                content=content,
                source_url="",
                source_label="Scheme Saathi plain-language glossary",
                last_verified=compiled_on,
                verification_status="glossary",
                search_terms=_search_terms(content, extra=tuple(item["aliases"])),
            )
        )
    return tuple(chunks)


def corpus_stats() -> dict:
    chunks = build_corpus()
    return {
        "chunks": len(chunks),
        "schemes": len({c.scheme_id for c in chunks if c.scheme_id}),
        "glossaryTerms": sum(1 for c in chunks if c.kind == "glossary"),
        "compiledOn": catalogue.load_catalogue()["compiledOn"],
    }


def tokenize(text: str) -> list[str]:
    return [t.lower() for t in WORD_RE.findall(text or "") if t.lower() not in STOPWORDS and len(t) > 1]


def _bigrams(tokens: list[str]) -> set[str]:
    return {f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1)}


@lru_cache(maxsize=1)
def _document_frequencies() -> dict[str, int]:
    df: dict[str, int] = {}
    for chunk in build_corpus():
        for term in set(chunk.search_terms):
            df[term] = df.get(term, 0) + 1
    return df


def _idf(token: str) -> float:
    n = len(build_corpus())
    df = _document_frequencies().get(token, 0)
    return max(0.7, min(4.0, math.log(1 + (n - df + 0.5) / (df + 0.5))))


def detect_intents(query: str) -> list[str]:
    lowered = (query or "").lower()
    hits = []
    for intent, keywords in INTENT_KIND_HINTS.items():
        if any(word in lowered for word in keywords):
            hits.append(intent)
    return hits


def retrieve(
    query: str,
    *,
    language: str = "en",
    top_k: int = 6,
    scheme_id: str | None = None,
    allowed_kinds: set[str] | None = None,
    min_score: float = 3.0,
) -> list[tuple[RAGChunk, float]]:
    """Hybrid lexical + multilingual-expanded retrieval over the verified corpus."""
    raw = tokenize(query)
    expanded = tokenize(" ".join(languages.expand_query_terms(query)))
    query_tokens = set(raw) | set(expanded)
    lowered = (query or "").lower()
    intents = set(detect_intents(query))
    q_bigrams = _bigrams(tokenize(query))
    results: list[tuple[RAGChunk, float]] = []

    for chunk in build_corpus():
        if scheme_id and chunk.scheme_id != scheme_id:
            continue
        if allowed_kinds and chunk.kind not in allowed_kinds:
            continue

        terms = set(chunk.search_terms)
        title_tokens = set(tokenize(chunk.title))
        content_lower = chunk.content.lower()
        lexical = 0.0
        score = 0.0
        matched_tokens: set[str] = set()
        phrase_hits = 0

        # Strong signal: user named a specific scheme.
        if chunk.scheme_id:
            names = [chunk.scheme_title or "", (chunk.scheme_title or "").split(" (")[0]]
            if any(len(n) > 5 and n.lower() in lowered for n in names):
                lexical += 26.0

        for token in query_tokens:
            weight = _idf(token)
            if token in terms:
                lexical += 2.0 * weight
                matched_tokens.add(token)
            elif token in title_tokens:
                lexical += 1.6 * weight
                matched_tokens.add(token)
            elif token in content_lower:
                lexical += 0.8 * weight
                matched_tokens.add(token)
            elif len(token) >= 5 and any(t.startswith(token) or token.startswith(t) for t in terms if len(t) >= 5):
                lexical += 0.6 * weight
                matched_tokens.add(token)

        # Phrase-level signal (helps Hindi/Marathi multi-word terms).
        if q_bigrams:
            term_phrase = " ".join(terms)
            phrase_hits = sum(1 for bg in q_bigrams if bg in term_phrase or bg in content_lower)
            lexical += 0.9 * phrase_hits

        score += lexical
        if intents and chunk.kind in intents:
            score += 5.0
        if chunk.kind == "glossary":
            # Glossary chunks answer "what does X mean", not scheme rules.
            score += 2.0 if ("?" in query or "mean" in lowered or "what is" in lowered or languages.find_glossary_terms(query)) else -4.0
            if intents and "eligibility" in intents:
                score -= 3.0
        if chunk.verification_status == "official":
            score += 0.5

        # Intent alone or one generic word must never surface an unrelated scheme chunk.
        confident = len(matched_tokens) >= 2 or phrase_hits >= 1 or lexical >= 26.0
        if (confident or min_score == 0.0) and score >= min_score:
            results.append((chunk, round(score, 2)))

    results.sort(key=lambda pair: (-pair[1], pair[0].id))
    # Keep at most two chunks per scheme so one scheme does not crowd out the answer.
    picked: list[tuple[RAGChunk, float]] = []
    per_scheme: dict[str | None, int] = {}
    for chunk, score in results:
        key = chunk.scheme_id
        if key is not None and per_scheme.get(key, 0) >= 2:
            continue
        per_scheme[key] = per_scheme.get(key, 0) + 1
        picked.append((chunk, score))
        if len(picked) >= top_k:
            break
    return picked


def build_context(chunks: list[tuple[RAGChunk, float]], language: str = "en") -> str:
    """The ONLY factual context passed to the generator."""
    if not chunks:
        return "NO VERIFIED CONTEXT RETRIEVED."
    parts = [
        "You are given verified excerpts from the Scheme Saathi government scheme database and glossary.",
        "Use ONLY the facts below. Do not add rules, amounts, deadlines, links or eligibility conditions that are not written here.",
        f"Respond in {languages.LANGUAGES.get(language, languages.LANGUAGES['en']).name}.",
        "",
    ]
    for idx, (chunk, _) in enumerate(chunks, 1):
        parts.append(
            f"[DOC {idx}] id={chunk.id} kind={chunk.kind} "
            f"source={chunk.source_label or 'glossary'} "
            f"url={chunk.source_url or 'none'} "
            f"last_verified={chunk.last_verified} "
            f"verification_status={chunk.verification_status} "
            f"indicative_deadline={str(chunk.indicative).lower()}\n"
            f"{chunk.content}\n"
        )
    return "\n".join(parts)
