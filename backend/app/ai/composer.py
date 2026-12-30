"""Deterministic, fully grounded response composer used when Gemini is not configured.

It only quotes content from retrieved RAG chunks and localised UI strings — it never invents
rules, amounts, deadlines, links or eligibility statements.
"""

from __future__ import annotations

from . import languages
from .rag import RAGChunk


def _unique_sources(chunks: list[tuple[RAGChunk, float]]) -> list[RAGChunk]:
    seen: set[str] = set()
    out: list[RAGChunk] = []
    for chunk, _ in chunks:
        if chunk.kind == "glossary" or chunk.id in seen:
            continue
        seen.add(chunk.id)
        out.append(chunk)
    return out


def compose(
    *,
    query: str,
    chunks: list[tuple[RAGChunk, float]],
    language: str,
    eligibility: dict | None = None,
    agent_summaries: list[str] | None = None,
    terminology: list[str] | None = None,
) -> tuple[str, bool]:
    """Return (reply_text, information_unavailable)."""
    lang = language if language in languages.UI_STRINGS else "en"
    relevant = [(c, s) for c, s in chunks if c.kind != "glossary"]
    glossary = [(c, s) for c, s in chunks if c.kind == "glossary"]
    if not relevant and not glossary and not eligibility:
        return languages.ui("not_in_records", lang), True

    parts: list[str] = []
    if lang != "en" and relevant:
        # We never machine-translate official rules locally; quote the verified text and say so.
        note = {
            "hi": "सत्यापित सरकारी रिकॉर्ड अंग्रेज़ी में हैं; नीचे उन्हीं रिकॉर्ड्स के सटीक अंश दिए गए हैं।",
            "mr": "पडताळलेल्या सरकारी नोंदी इंग्रजीत आहेत; खाली त्या नोंदींचे अचूक उतारे दिले आहेत.",
        }.get(lang, "")
        if note:
            parts.append(note)

    if eligibility:
        parts.append(f"{eligibility['verdictLabel']} — {eligibility['schemeTitle']}")
        for cond in eligibility["conditions"]:
            if cond["status"] != "satisfied":
                parts.append(f"• {cond['label']} ({cond['statusLabel']}): {cond['explanation']}")
        parts.append(languages.ui("not_official_decision", lang))

    # Prefer chunks matching the question's intent; otherwise take the highest scoring ones.
    shown = glossary[:3] if not relevant else relevant[:3]
    for chunk, _ in shown:
        heading = f"**{chunk.title}**"
        if chunk.indicative:
            heading += f" ({languages.ui('indicative', lang)})"
        parts.append(f"{heading}\n{chunk.content}")

    for summary in (agent_summaries or [])[:3]:
        if summary and summary not in parts:
            parts.append(summary)

    # Plain-language terminology (always available in en/hi/mr from the glossary).
    term_ids = languages.find_glossary_terms(query)
    if not term_ids:
        for chunk, _ in chunks[:4]:
            term_ids.extend(languages.find_glossary_terms(chunk.content))
    glossary_lines = list(terminology or [])
    for term_id in dict.fromkeys(term_ids):
        explanation = languages.explain_term(term_id, lang)
        if explanation and explanation not in glossary_lines:
            glossary_lines.append(explanation)
    if glossary_lines:
        parts.append(languages.ui("terminology", lang) + ":\n" + "\n".join(f"• {line}" for line in glossary_lines[:4]))

    sources = _unique_sources(chunks)
    if sources:
        lines = [languages.ui("sources", lang) + ":"]
        for src in sources:
            status = "official" if src.verification_status == "official" else src.verification_status
            line = f"• {src.source_label} — {languages.ui('verified_on', lang)} {src.last_verified} ({status})"
            if src.source_url:
                line += f" — {src.source_url}"
            if src.indicative:
                line += f" · {languages.ui('indicative', lang)}"
            lines.append(line)
        parts.append("\n".join(lines))
        if any(src.verification_status != "official" for src in sources):
            parts.append(languages.ui("unverified_notice", lang))

    parts.append(languages.ui("disclaimer", lang))
    return "\n\n".join(parts), False
