"""Secure document vault, OCR and AI-assisted verification (Phase 6).

Modules:
- constants: document categories, expected fields and checklist matching rules
- storage:   Fernet-encrypted file storage with secure deletion
- ocr:       text extraction (PDF text layer, Tesseract, optional AI vision)
- extract:   structured field extraction from OCR text
- verify:    rule-based verification against the user's saved profile
- checklist: pre-submission comparison of a scheme's document list with the vault
- service:   business logic used by the HTTP router
- schemas:   API contracts
"""
