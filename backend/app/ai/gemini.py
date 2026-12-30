"""Server-only Gemini integration. The API key stays in backend environment variables."""

from __future__ import annotations

import logging

from ..config import get_settings
from . import languages

logger = logging.getLogger(__name__)


class GeminiUnavailable(Exception):
    """Raised when Gemini is not configured or fails; callers fall back to verified local composition."""


SYSTEM_INSTRUCTION = """You are Scheme Saathi's multilingual assistant for Indian government schemes and scholarships.

HARD RULES:
1. Answer ONLY from the [DOC ...] excerpts supplied in the user message. They come from a verified scheme database and a plain-language glossary.
2. NEVER invent or guess scheme rules, scholarship amounts, deadlines, eligibility criteria, official application links, or rejection reasons. If the excerpts do not contain the answer, say clearly in the user's language that this information is not available in the verified records and ask them to check the official government portal.
3. Cite the [DOC id] and its source URL and last_verified date for every factual claim you make. Mark indicative deadlines as indicative. Never output a URL that is not in the excerpts.
4. Do not state or imply that the user is officially eligible or approved. Eligibility and approval are decided only by the government authority.
5. Explain government jargon (DBT, OTR, e-KYC, Bonafide, income ceiling, nodal officer, post-matric, survey-based, etc.) in simple language using the glossary excerpts.
6. Respond in the requested language: English, Hindi (हिन्दी) or Marathi (मराठी). Use simple, clear wording. Keep the answer focused, with short bullet points where helpful.
7. If a record's verification_status is "unverified", explicitly say that it is unverified and must be confirmed on the official portal.
8. End with the short verified-information disclaimer in the user's language."""


def _client():
    settings = get_settings()
    if not settings.gemini_configured:
        raise GeminiUnavailable("GEMINI_API_KEY is not configured")
    try:
        from google import genai
        from google.genai import types

        return genai.Client(api_key=settings.gemini_api_key, http_options=types.HttpOptions(timeout=20_000))
    except Exception as exc:  # pragma: no cover - import/config failure
        logger.warning("Gemini client unavailable: %s", exc)
        raise GeminiUnavailable(str(exc)) from exc


def generate(
    *,
    context: str,
    query: str,
    language: str,
    history: list[tuple[str, str]] | None = None,
) -> str:
    """Generate a grounded answer from retrieved context only. Raises GeminiUnavailable on any failure."""
    settings = get_settings()
    if not settings.ai_enabled or not settings.gemini_configured:
        raise GeminiUnavailable("Gemini disabled or unconfigured")

    client = _client()
    from google.genai import types

    lang = language if language in languages.LANGUAGES else "en"
    contents: list[types.Content] = []
    for role, text in (history or [])[-6:]:
        contents.append(
            types.Content(
                role="user" if role == "user" else "model",
                parts=[types.Part(text=text[:2000])],
            )
        )
    contents.append(
        types.Content(
            role="user",
            parts=[
                types.Part(
                    text=(
                        f"{context}\n\n"
                        f"Question: {query}\n"
                        f"Respond in {languages.LANGUAGES[lang].name} ({lang}). "
                        "Include source links and verification dates from the excerpts. "
                        f"Disclaimer to include: {languages.ui('disclaimer', lang)}"
                    )
                )
            ],
        )
    )

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.1,
                max_output_tokens=900,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            raise GeminiUnavailable("Empty Gemini response")
        return text
    except GeminiUnavailable:
        raise
    except Exception as exc:
        logger.warning("Gemini generation failed: %s", exc)
        raise GeminiUnavailable(str(exc)) from exc
