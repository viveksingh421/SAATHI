"""Phase 9 / Feature 9 — AI rejection analysis tests."""

import io

from app.db import SessionLocal
from app.models import RejectionAnalysis, VaultDocument
from tests.conftest import VALID_USER
from tests.test_schemes import fill_profile, grant, hdr


def _pdf_with_text(text: str) -> bytes:
    """Minimal born-digital PDF with a text layer that pypdf can read."""
    from pypdf import PdfWriter

    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    page = writer.pages[0]
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = DecodedStreamObject()
    stream.set_data(f"BT /F1 12 Tf 50 720 Td ({escaped}) Tj ET".encode("latin-1"))
    page[NameObject("/Contents")] = writer._add_object(stream)
    font = DictionaryObject({
        NameObject("/Type"): NameObject("/Font"),
        NameObject("/Subtype"): NameObject("/Type1"),
        NameObject("/BaseFont"): NameObject("/Helvetica"),
    })
    page[NameObject("/Resources")] = DictionaryObject({
        NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)}),
    })
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def _analyse(client, token, text, scheme_id=None):
    body = {"text": text}
    if scheme_id:
        body["scheme_id"] = scheme_id
    return client.post("/v1/rejection/analyze", json=body, headers=hdr(token))


def _upload_notice(client, token, content: bytes, filename="notice.pdf", mime="application/pdf", scheme_id=None):
    data = {}
    if scheme_id:
        data["scheme_id"] = scheme_id
    return client.post(
        "/v1/rejection/analyze-notice",
        files={"file": (filename, content, mime)},
        data=data,
        headers=hdr(token),
    )


# ---------- auth & validation ----------

def test_rejection_endpoints_require_auth_and_validation(client, registered):
    assert client.post("/v1/rejection/analyze", json={"text": "Rejected due to expired income certificate"}).status_code == 401
    assert client.get("/v1/rejection/analyses").status_code == 401
    t = registered["access_token"]
    assert _analyse(client, t, "too short").status_code == 422
    assert client.post("/v1/rejection/analyze", json={"text": "Rejected due to expired certificate", "extra": 1},
                       headers=hdr(t)).status_code == 422


# ---------- confirmed vs possible ----------

def test_confirmed_reasons_are_separate_from_possible_causes(client, registered):
    t = registered["access_token"]
    fill_profile(client, t)
    text = (
        "Your Post-Matric Scholarship (SC) application was rejected: the income certificate expired "
        "and the bank account is not Aadhaar seeded. Please submit fresh documents."
    )
    res = _analyse(client, t, text, "nsp-post-matric")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["isOfficialDecision"] is False
    assert body["schemeId"] == "nsp-post-matric"
    assert body["officialUrl"].startswith("https://")
    assert body["disclaimer"] and "only the scheme authority" in body["disclaimer"].lower()

    confirmed = {item["code"]: item for item in body["confirmedReasons"]}
    assert "income_certificate_expired" in confirmed
    assert "bank_seeding" in confirmed
    for item in confirmed.values():
        assert item["basis"] == "confirmed_from_notice"
        assert item["quote"] and item["simpleExplanation"] and item["correctiveAction"]
        assert item["quote"].lower() in text.lower() or "income certificate" in item["quote"].lower()

    assert body["possibleCauses"]
    assert all(item["basis"] in ("portfolio_check", "document_check", "ai_possibility", "manual_review")
               for item in body["possibleCauses"])
    assert body["plainLanguageSummary"] and "explicitly mentions" in body["plainLanguageSummary"]
    assert body["correctiveActions"] and body["officialAssistance"]
    assert body["documentChecklist"]["scheme_id"] == "nsp-post-matric"
    assert body["sourceType"] == "text" and body["ocr"] is None


def test_no_explicit_reason_yields_no_confirmed_reasons(client, registered):
    t = registered["access_token"]
    body = _analyse(client, t, "Your application status has been updated after review.", "pm-vidyalaxmi").json()
    assert body["confirmedReasons"] == []
    assert body["possibleCauses"]
    assert "No explicit rejection reason" in body["plainLanguageSummary"]
    assert body["notice"] is None or "consent" in body["notice"].lower()


def test_scheme_inferred_from_text_with_confirmation_notice(client, registered):
    t = registered["access_token"]
    body = _analyse(client, t, "PM-KISAN application rejected: e-KYC pending.").json()
    assert body["schemeId"] == "pm-kisan"
    assert body["notice"] and "guessed" in body["notice"].lower()
    assert any(c["code"] == "ekyc_pending" for c in body["confirmedReasons"])


# ---------- notice upload & OCR ----------

def test_rejection_notice_pdf_ocr_and_no_file_persistence(client, registered):
    t = registered["access_token"]
    pdf = _pdf_with_text("Rejection remark: family income exceeds the prescribed limit. Documents incomplete.")
    res = _upload_notice(client, t, pdf, scheme_id="nsp-post-matric")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["sourceType"] == "notice"
    assert body["ocr"]["status"] == "done" and body["ocr"]["engine"] == "pdf-text"
    codes = {c["code"] for c in body["confirmedReasons"]}
    assert "income_exceeds" in codes and "documents_incomplete" in codes

    # The notice itself and raw OCR text are never saved to the vault or the analysis row.
    with SessionLocal() as db:
        assert db.query(VaultDocument).count() == 0
        row = db.get(RejectionAnalysis, body["id"])
        assert row is not None and "ocr_text" not in row.result_json.lower()
        assert "BT /F1" not in row.result_json


def test_bad_file_type_and_unreadable_notice_are_handled_honestly(client, registered):
    t = registered["access_token"]
    bad = _upload_notice(client, t, b"just plain text", "note.txt", "text/plain")
    assert bad.status_code == 415
    assert bad.json()["error"]["code"] == "FILE_TYPE_NOT_ALLOWED"

    blank_pdf = _pdf_with_text("   ")
    res = _upload_notice(client, t, blank_pdf)
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "unable_to_read"
    assert body["confirmedReasons"] == [] and body["possibleCauses"] == []
    assert body["ocr"]["status"] != "done"
    assert "could not read" in body["plainLanguageSummary"].lower()


# ---------- persistence & isolation ----------

def test_analysis_history_owner_scoped_and_deletable(client, registered):
    t = registered["access_token"]
    other = client.post("/v1/auth/register", json={
        **VALID_USER, "email": "other.reject@example.in", "mobile": "9123456789", "full_name": "Riya Nair",
    }).json()["access_token"]

    first = _analyse(client, t, "Application rejected: name mismatch with Aadhaar records.").json()
    second = _analyse(client, t, "Application rejected: duplicate application already submitted.").json()
    listed = client.get("/v1/rejection/analyses", headers=hdr(t)).json()
    assert listed["total"] == 2
    assert {i["id"] for i in listed["items"]} == {first["id"], second["id"]}
    assert any(i["confirmedCount"] >= 1 for i in listed["items"])

    assert client.get(f"/v1/rejection/analyses/{first['id']}", headers=hdr(other)).status_code == 404
    assert client.delete(f"/v1/rejection/analyses/{first['id']}", headers=hdr(other)).status_code == 404
    assert client.get(f"/v1/rejection/analyses/{first['id']}", headers=hdr(t)).json()["id"] == first["id"]

    assert client.delete(f"/v1/rejection/analyses/{first['id']}", headers=hdr(t)).json()["deleted"] is True
    assert client.get("/v1/rejection/analyses", headers=hdr(t)).json()["total"] == 1
