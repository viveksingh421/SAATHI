"""Phase 6: document vault, OCR extraction, verification and the checklist checker."""

import io
from datetime import date, timedelta

from PIL import Image
from sqlalchemy import select

from app.config import get_settings
from app.db import SessionLocal
from app.documents.checklist import classify_required
from app.documents.verify import ProfileFacts, verify_document
from app.models import ConsentRecord, DocumentEvent, VaultDocument
from tests.conftest import VALID_USER


def hdr(token):
    return {"Authorization": f"Bearer {token}"}


def make_png(size=(800, 800), color="white"):
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def _pdf_escape(line: str) -> str:
    return line.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def make_text_pdf(lines: list[str]) -> bytes:
    """Minimal valid PDF with a text layer (readable by pypdf)."""
    stream_lines = ["BT /F1 13 Tf 36 760 Td"]
    for i, line in enumerate(lines):
        if i:
            stream_lines.append("0 -20 Td")
        stream_lines.append(f"({_pdf_escape(line)}) Tj")
    stream_lines.append("ET")
    stream = "\n".join(stream_lines).encode("latin-1")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + body + b"\nendobj\n"
    xref_at = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_at}\n%%EOF\n".encode()
    return bytes(out)


def income_pdf(name="Aarav Ravi Deshpande", income=480000, expiry_days=200, cert_no="INC-2026-MH-44107"):
    expiry = date.today() + timedelta(days=expiry_days)
    return make_text_pdf([
        "Government of Maharashtra",
        "Revenue and Forest Department",
        "Income Certificate",
        f"Certificate No: {cert_no}",
        f"Name: {name}",
        f"Annual Family Income: Rs. {income:,} per annum",
        "Issuing Authority: Taluka Tahsildar Office, Pune",
        f"Valid till: {expiry.strftime('%d %B %Y')}",
        "This certificate is issued on the basis of documents produced by the applicant",
        "and the enquiry conducted by the revenue authorities of the taluka office.",
    ])


def upload(client, token, data, filename, content_type, category, **form):
    payload = {"category": category, "consent_storage": "true", **form}
    return client.post(
        "/v1/documents",
        files={"file": (filename, data, content_type)},
        data=payload,
        headers=hdr(token),
    )


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def vault_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(get_settings(), "document_storage_dir", str(tmp_path / "vault"))


def second_user(client):
    body = {**VALID_USER, "email": "second.user@example.in", "mobile": "9123456780", "full_name": "Meera Iyer"}
    return client.post("/v1/auth/register", json=body).json()


# ---------- access & upload validation ----------

def test_documents_require_authentication(client):
    assert client.get("/v1/documents").status_code == 401
    assert client.get("/v1/documents/categories").status_code == 401
    res = client.post("/v1/documents", files={"file": ("x.png", make_png(), "image/png")},
                      data={"category": "photo", "consent_storage": "true"})
    assert res.status_code == 401


def test_upload_requires_storage_consent(client, registered):
    t = registered["access_token"]
    res = client.post("/v1/documents", files={"file": ("income.pdf", income_pdf(), "application/pdf")},
                      data={"category": "income_certificate", "consent_storage": "false"}, headers=hdr(t))
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "CONSENT_REQUIRED"
    assert client.get("/v1/documents", headers=hdr(t)).json()["total"] == 0


def test_upload_rejects_unsupported_types(client, registered):
    t = registered["access_token"]
    res = upload(client, t, b"just some text", "notes.txt", "text/plain", "other")
    assert res.status_code == 415
    assert res.json()["error"]["code"] == "FILE_TYPE_NOT_ALLOWED"


def test_upload_rejects_damaged_image(client, registered):
    t = registered["access_token"]
    res = upload(client, t, b"\xff\xd8\xff\xe0garbage-not-a-jpeg", "photo.jpg", "image/jpeg", "photo")
    assert res.status_code == 422


def test_upload_validates_category(client, registered):
    t = registered["access_token"]
    res = upload(client, t, make_png(), "photo.png", "image/png", "not-a-category")
    assert res.status_code == 422


def test_upload_size_limit(client, registered, monkeypatch):
    t = registered["access_token"]
    monkeypatch.setattr(get_settings(), "document_max_file_mb", 0)
    res = upload(client, t, make_png(), "photo.png", "image/png", "photo")
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_upload_quota_limit(client, registered, monkeypatch):
    t = registered["access_token"]
    monkeypatch.setattr(get_settings(), "document_max_storage_mb_per_user", 0)
    res = upload(client, t, make_png(), "photo.png", "image/png", "photo")
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "STORAGE_QUOTA_EXCEEDED"


def test_magic_bytes_decide_type_not_filename(client, registered):
    t = registered["access_token"]
    res = upload(client, t, make_png(), "actually-a-pdf.pdf", "application/pdf", "photo")
    assert res.status_code == 201, res.text
    assert res.json()["content_type"] == "image/png"
    assert res.json()["file_extension"] == ".png"


# ---------- happy path: encrypted at rest, downloadable ----------

def test_upload_photo_is_encrypted_at_rest_and_downloadable(client, registered, tmp_path):
    t = registered["access_token"]
    png = make_png()
    res = upload(client, t, png, "photo.png", "image/png", "photo", title="Passport photo")
    assert res.status_code == 201, res.text
    doc = res.json()
    assert doc["category_label"] == "Photograph"
    assert doc["verification"]["status"] == "verified"
    assert doc["consent"]["ai_ocr"] is False

    # The file on disk must be ciphertext, not the PNG.
    stored = list((tmp_path / "vault").rglob("*.enc"))
    assert len(stored) == 1
    on_disk = stored[0].read_bytes()
    assert on_disk != png and b"PNG" not in on_disk[:16]

    # Download returns the exact original bytes; preview is inline.
    got = client.get(f"/v1/documents/{doc['id']}/download", headers=hdr(t))
    assert got.status_code == 200 and got.content == png
    assert 'attachment' in got.headers["content-disposition"]
    preview = client.get(f"/v1/documents/{doc['id']}/download?inline=true", headers=hdr(t))
    assert preview.headers["content-disposition"].startswith("inline")
    assert preview.headers["x-content-type-options"] == "nosniff"


def test_upload_records_document_storage_consent(client, registered):
    t = registered["access_token"]
    assert upload(client, t, make_png(), "photo.png", "image/png", "photo").status_code == 201
    db = SessionLocal()
    rows = db.scalars(select(ConsentRecord).where(ConsentRecord.purpose == "document_storage")).all()
    assert len(rows) == 1 and rows[0].granted
    # ...and the portfolio view must not break because of the extra purpose.
    assert client.get("/v1/portfolio", headers=hdr(t)).status_code == 200


# ---------- OCR extraction + verification ----------

def test_income_certificate_verified_when_details_match(client, registered):
    t = registered["access_token"]
    res = upload(client, t, income_pdf(), "income.pdf", "application/pdf", "income_certificate",
                 title="Income Certificate")
    assert res.status_code == 201, res.text
    doc = res.json()
    assert doc["extracted"]["name"] == "Aarav Ravi Deshpande"
    assert doc["extracted"]["income_amount"] == 480000
    assert doc["document_number_masked"] == "XXXX-XXXX-4107"
    assert doc["verification"]["status"] == "verified", doc["verification"]
    assert doc["verification"]["disclaimer"]
    assert "does not prove" in doc["verification"]["disclaimer"]


def test_name_mismatch_is_explained(client, registered):
    t = registered["access_token"]
    res = upload(client, t, income_pdf(name="Rahul Verma"), "income.pdf", "application/pdf", "income_certificate")
    assert res.status_code == 201
    doc = res.json()
    assert doc["verification"]["status"] == "needs_attention"
    codes = [w["code"] for w in doc["verification"]["warnings"]]
    assert "name_mismatch" in codes
    reason = next(w["message"] for w in doc["verification"]["warnings"] if w["code"] == "name_mismatch")
    assert "Rahul Verma" in reason and "Aarav Ravi Deshpande" in reason


def test_income_mismatch_against_profile(client, registered):
    t = registered["access_token"]
    client.post("/v1/portfolio/consents", json={"purpose": "portfolio_storage", "granted": True}, headers=hdr(t))
    client.patch("/v1/portfolio/financial",
                 json={"annual_family_income": 200000, "income_certificate_status": "available"}, headers=hdr(t))
    res = upload(client, t, income_pdf(income=480000), "income.pdf", "application/pdf", "income_certificate")
    codes = [w["code"] for w in res.json()["verification"]["warnings"]]
    assert "income_mismatch" in codes


def test_expired_certificate_status(client, registered):
    t = registered["access_token"]
    res = upload(client, t, income_pdf(expiry_days=-5), "income.pdf", "application/pdf", "income_certificate")
    assert res.status_code == 201
    doc = res.json()
    assert doc["verification"]["status"] == "expired"
    assert any(w["code"] == "expiry_passed" for w in doc["verification"]["warnings"])


def test_expiring_soon_warns(client, registered):
    t = registered["access_token"]
    res = upload(client, t, income_pdf(expiry_days=30), "income.pdf", "application/pdf", "income_certificate")
    doc = res.json()
    assert doc["verification"]["status"] == "needs_attention"
    assert any(w["code"] == "expiring_soon" for w in doc["verification"]["warnings"])


def test_unreadable_image_is_unable_to_verify(client, registered):
    # A blank image has no readable text (with or without a local OCR engine
    # the outcome must be an honest "unable", never a guessed verification).
    t = registered["access_token"]
    res = upload(client, t, make_png(), "blank.png", "image/png", "marksheet")
    assert res.status_code == 201
    assert res.json()["verification"]["status"] == "unable_to_verify"


def test_reverify_endpoint_reruns_checks(client, registered):
    t = registered["access_token"]
    doc = upload(client, t, income_pdf(name="Rahul Verma"), "income.pdf", "application/pdf", "income_certificate").json()
    assert doc["verification"]["status"] == "needs_attention"
    res = client.post(f"/v1/documents/{doc['id']}/verify", headers=hdr(t))
    assert res.status_code == 200
    assert res.json()["verification"]["status"] == "needs_attention"


# ---------- vault management ----------

def test_list_search_and_filters(client, registered):
    t = registered["access_token"]
    upload(client, t, income_pdf(), "income.pdf", "application/pdf", "income_certificate", title="Income Certificate")
    upload(client, t, make_png(), "photo.png", "image/png", "photo", title="Passport photo")

    listing = client.get("/v1/documents", headers=hdr(t)).json()
    assert listing["total"] == 2
    assert listing["summary"]["total"] == 2
    assert listing["summary"]["verified"] == 2

    by_cat = client.get("/v1/documents?category=photo", headers=hdr(t)).json()
    assert by_cat["total"] == 1 and by_cat["items"][0]["title"] == "Passport photo"
    assert by_cat["summary"]["total"] == 2  # summary stays global

    by_q = client.get("/v1/documents?q=income", headers=hdr(t)).json()
    assert by_q["total"] == 1 and by_q["items"][0]["category"] == "income_certificate"

    by_status = client.get("/v1/documents?status=expired", headers=hdr(t)).json()
    assert by_status["total"] == 0


def test_rename_recategorise_and_declared_expiry(client, registered):
    t = registered["access_token"]
    doc = upload(client, t, income_pdf(), "income.pdf", "application/pdf", "income_certificate").json()

    renamed = client.patch(f"/v1/documents/{doc['id']}", json={"title": "My Income Certificate 2026"}, headers=hdr(t)).json()
    assert renamed["title"] == "My Income Certificate 2026"

    past = (date.today() - timedelta(days=1)).isoformat()
    expired = client.patch(f"/v1/documents/{doc['id']}", json={"user_declared_expiry": past}, headers=hdr(t)).json()
    assert expired["verification"]["status"] == "expired"
    assert expired["effective_expiry"] == past


def test_replace_document(client, registered):
    t = registered["access_token"]
    doc = upload(client, t, make_png(color="white"), "photo.png", "image/png", "photo").json()
    res = client.post(f"/v1/documents/{doc['id']}/replace",
                      files={"file": ("new.jpg", make_png(color="black", size=(900, 900)), "image/png")},
                      data={"consent_storage": "true"}, headers=hdr(t))
    assert res.status_code == 200, res.text
    assert res.json()["id"] == doc["id"]
    assert res.json()["sha256"] != doc["sha256"]


def test_delete_removes_file_and_keeps_audit_event(client, registered):
    t = registered["access_token"]
    doc = upload(client, t, make_png(), "photo.png", "image/png", "photo").json()
    res = client.delete(f"/v1/documents/{doc['id']}", headers=hdr(t))
    assert res.status_code == 200 and res.json()["deleted"] is True
    assert client.get(f"/v1/documents/{doc['id']}", headers=hdr(t)).status_code == 404

    db = SessionLocal()
    events = db.scalars(select(DocumentEvent).where(DocumentEvent.event_type == "deleted")).all()
    assert len(events) == 1 and events[0].document_id is None  # trail survives deletion
    assert db.get(VaultDocument, doc["id"]) is None


def test_users_cannot_access_each_others_documents(client, registered):
    t = registered["access_token"]
    other = second_user(client)
    ot = other["access_token"]
    doc = upload(client, t, income_pdf(), "income.pdf", "application/pdf", "income_certificate").json()

    assert client.get(f"/v1/documents/{doc['id']}", headers=hdr(ot)).status_code == 404
    assert client.get(f"/v1/documents/{doc['id']}/download", headers=hdr(ot)).status_code == 404
    assert client.patch(f"/v1/documents/{doc['id']}", json={"title": "Hacked"}, headers=hdr(ot)).status_code == 404
    assert client.delete(f"/v1/documents/{doc['id']}", headers=hdr(ot)).status_code == 404
    assert client.get("/v1/documents", headers=hdr(ot)).json()["total"] == 0
    # Mine is untouched.
    assert client.get(f"/v1/documents/{doc['id']}", headers=hdr(t)).status_code == 200


def test_categories_endpoint(client, registered):
    t = registered["access_token"]
    upload(client, t, make_png(), "photo.png", "image/png", "photo")
    res = client.get("/v1/documents/categories", headers=hdr(t)).json()
    keys = [c["key"] for c in res["categories"]]
    assert "income_certificate" in keys and "aadhaar_identity" in keys and "bank_document" in keys
    photo = next(c for c in res["categories"] if c["key"] == "photo")
    assert photo["count"] == 1
    assert res["allowed_types"] == ["PDF", "JPG", "JPEG", "PNG"]
    assert res["ai_ocr_available"] is False


# ---------- pre-submission checklist ----------

def test_classify_required_documents():
    assert classify_required("Aadhaar Card") == ("aadhaar_identity", False)
    assert classify_required("Aadhaar-seeded Bank Passbook") == ("bank_document", False)
    assert classify_required("Income Certificate (current year)") == ("income_certificate", False)
    assert classify_required("Caste Certificate (if applicable)") == ("caste_certificate", True)
    assert classify_required("Passport-size Photograph") == ("photo", False)
    assert classify_required("Age Proof (Birth Certificate / voter ID / PAN)")[0] == "age_proof"
    assert classify_required("Bonafide / Institution Certificate")[0] == "institution_certificate"
    assert classify_required("Self-Declaration Form")[0] == "other"


def test_checklist_matches_vault_and_flags_missing(client, registered):
    t = registered["access_token"]
    upload(client, t, income_pdf(), "income.pdf", "application/pdf", "income_certificate", title="Income Certificate")
    res = client.post("/v1/documents/checklist", json={"scheme_id": "nsp-post-matric"}, headers=hdr(t))
    assert res.status_code == 200, res.text
    out = res.json()
    assert out["summary"]["total"] == 7
    income_item = next(i for i in out["items"] if i["category"] == "income_certificate")
    assert income_item["status"] == "satisfied"
    assert income_item["matched_document"]["title"] == "Income Certificate"
    aadhaar_item = next(i for i in out["items"] if i["category"] == "aadhaar_identity")
    assert aadhaar_item["status"] == "missing"
    assert out["summary"]["missing"] >= 1


def test_checklist_flags_expired_document(client, registered):
    t = registered["access_token"]
    upload(client, t, income_pdf(expiry_days=-1), "income.pdf", "application/pdf", "income_certificate")
    out = client.post("/v1/documents/checklist", json={"scheme_id": "nsp-post-matric"}, headers=hdr(t)).json()
    income_item = next(i for i in out["items"] if i["category"] == "income_certificate")
    assert income_item["status"] == "needs_attention"
    assert "expired" in income_item["reasons"][0]


def test_checklist_unknown_scheme(client, registered):
    t = registered["access_token"]
    res = client.post("/v1/documents/checklist", json={"scheme_id": "nope"}, headers=hdr(t))
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "SCHEME_NOT_FOUND"


# ---------- verification unit checks ----------

def test_verify_flags_dob_mismatch():
    outcome = verify_document(
        category="age_proof",
        extracted={"name": "Aarav Ravi Deshpande", "date_of_birth": "2010-05-01"},
        ocr_status="done", ocr_detail="", ocr_word_count=40, ocr_confidence=95,
        user_declared_expiry=None,
        profile=ProfileFacts(full_name="Aarav Ravi Deshpande", date_of_birth=date(2011, 5, 1)),
    )
    assert outcome.status == "needs_attention"
    assert any(w["code"] == "date_mismatch" for w in outcome.warnings)


def test_verify_unable_when_ocr_unavailable():
    outcome = verify_document(
        category="income_certificate",
        extracted={},
        ocr_status="unavailable", ocr_detail="No OCR engine available.", ocr_word_count=0, ocr_confidence=None,
        user_declared_expiry=None,
        profile=ProfileFacts(full_name="Aarav Ravi Deshpande"),
    )
    assert outcome.status == "unable_to_verify"
    assert any(w["code"] == "ocr_unavailable" for w in outcome.warnings)
