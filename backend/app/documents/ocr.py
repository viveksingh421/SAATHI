"""OCR text extraction for vault documents.

Engines, in order:
1. PDF text layer (pypdf) — instant and exact for born-digital PDFs.
2. Tesseract (pytesseract + the `tesseract` binary) — for JPG/PNG images.
3. Gemini vision — only when DOCUMENT_AI_OCR_ENABLED is on, a Gemini key is
   configured, and the user explicitly consented at upload time (the image
   leaves the server, so this is never the default).

The outcome is intentionally honest: when no engine can read the file the
status is `unavailable`/`failed` and verification reports "Unable to verify"
rather than guessing. OCR output is reading aid only — it never proves a
document is officially authentic.
"""

from __future__ import annotations

import io
import logging
import shutil
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class OcrOutcome:
    text: str
    engine: str  # pdf-text | tesseract | gemini-vision | none
    status: str  # done | unavailable | failed
    confidence: float | None  # 0..100 when the engine reports one
    word_count: int
    detail: str = ""  # human-readable reason when not done / partially read


def _words(text: str) -> int:
    return len(text.split())


def probe_image(data: bytes) -> tuple[int, int] | None:
    """(width, height) of an image, or None when it cannot be decoded."""
    try:
        from PIL import Image

        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        with Image.open(io.BytesIO(data)) as img:
            return img.size
    except Exception:
        return None


def _pdf_text(data: bytes) -> OcrOutcome:
    try:
        from pypdf import PdfReader
    except ImportError:
        return OcrOutcome("", "none", "unavailable", None, 0,
                          "PDF reading library is not installed on the server.")
    try:
        reader = PdfReader(io.BytesIO(data))
        pages = []
        for page in reader.pages:
            try:
                pages.append(page.extract_text() or "")
            except Exception:  # one bad page should not lose the rest
                pages.append("")
        text = "\n".join(pages).strip()
    except Exception as exc:
        logger.info("PDF text extraction failed: %s", exc)
        return OcrOutcome("", "none", "failed", None, 0,
                          "The PDF could not be opened for reading. It may be damaged or password-protected.")
    if _words(text) >= 3:
        return OcrOutcome(text, "pdf-text", "done", None, _words(text))
    return OcrOutcome(text, "pdf-text", "unavailable", None, _words(text),
                      "This PDF has no embedded text (it looks like a scanned copy). "
                      "Upload a clear photo/scan of the page as JPG or PNG so it can be read.")


def _tesseract_text(data: bytes) -> OcrOutcome | None:
    """Returns None when Tesseract is not available on this server."""
    if not shutil.which("tesseract"):
        return None
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        return None
    try:
        with Image.open(io.BytesIO(data)) as img:
            data_out = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
            words: list[str] = []
            confs: list[float] = []
            for word, conf in zip(data_out.get("text", []), data_out.get("conf", []), strict=False):
                word = (word or "").strip()
                if not word:
                    continue
                words.append(word)
                try:
                    value = float(conf)
                except (TypeError, ValueError):
                    continue
                if value >= 0:
                    confs.append(value)
            text = " ".join(words)
            confidence = round(sum(confs) / len(confs), 1) if confs else None
        return OcrOutcome(text, "tesseract", "done", confidence, _words(text))
    except Exception as exc:
        logger.info("Tesseract OCR failed: %s", exc)
        return OcrOutcome("", "tesseract", "failed", None, 0,
                          "The OCR reader could not process this image.")


_GEMINI_PROMPT = (
    "Transcribe ALL text visible in this document image exactly as written, preserving line breaks. "
    "Do not summarise, translate or add anything. If any part is illegible, write [unclear]."
)


def _gemini_vision_text(data: bytes, content_type: str) -> OcrOutcome | None:
    """AI-vision fallback. Returns None unless enabled, configured and consented."""
    from ..ai.gemini import GeminiUnavailable, _client
    from ..config import get_settings

    settings = get_settings()
    if not settings.document_ai_ocr_enabled or not settings.gemini_configured or not settings.ai_enabled:
        return None
    try:
        from google.genai import types
    except ImportError:
        return None
    try:
        client = _client()
        part = types.Part.from_bytes(data=data, mime_type=content_type)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=[part, _GEMINI_PROMPT],
            config=types.GenerateContentConfig(temperature=0.0, max_output_tokens=2048),
        )
        text = (response.text or "").strip()
        return OcrOutcome(text, "gemini-vision", "done", None, _words(text))
    except GeminiUnavailable:
        return None
    except Exception as exc:
        logger.info("Gemini vision OCR failed: %s", exc)
        return OcrOutcome("", "gemini-vision", "failed", None, 0,
                          "The AI reader could not process this image.")


def extract_text(data: bytes, content_type: str, *, allow_ai: bool = False) -> OcrOutcome:
    """Best-effort text extraction. Never raises; quality is reported in the outcome."""
    if content_type == "application/pdf":
        outcome = _pdf_text(data)
        if outcome.status == "done":
            return outcome
        # Scanned PDF: AI vision cannot render pages here, so report honestly.
        return outcome

    outcome = _tesseract_text(data)
    if outcome is not None:
        return outcome
    if allow_ai:
        ai_outcome = _gemini_vision_text(data, content_type)
        if ai_outcome is not None:
            return ai_outcome
    return OcrOutcome(
        "", "none", "unavailable", None, 0,
        "No OCR reader is available on the server for images right now. "
        "Install Tesseract OCR on the server, or upload a born-digital PDF with a text layer.",
    )
