"""Encrypted document storage.

Files are encrypted with Fernet (AES-128-CBC + HMAC-SHA256) and written to
``{storage_dir}/{user_id}/{document_id}.enc``. The user id always comes from
the authenticated token — never from client input — so one user can never
address another user's file. Raw OCR text kept in the database is encrypted
with the same key via :func:`encrypt_text` / :func:`decrypt_text`.

Nothing sensitive is ever placed on a public blockchain or in a public bucket:
storage is a private server-side directory with 0600 file permissions.
"""

from __future__ import annotations

import base64
import hashlib
import os
from functools import lru_cache
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken

from ..config import get_settings

_BACKEND_DIR = Path(__file__).resolve().parents[2]


@lru_cache(maxsize=1)
def _fernet_for_key(key_material: str) -> Fernet:
    return Fernet(key_material.encode("utf-8"))


def _get_fernet() -> Fernet:
    settings = get_settings()
    key = settings.document_encryption_key.strip()
    if not key:
        if settings.is_production:  # guarded earlier in get_settings()
            raise RuntimeError("DOCUMENT_ENCRYPTION_KEY must be set in production")
        # Development convenience: derive a stable key from the JWT secret so
        # restarts do not orphan files stored during local testing.
        digest = hashlib.sha256(f"saathi-documents:{settings.jwt_secret}".encode("utf-8")).digest()
        key = base64.urlsafe_b64encode(digest).decode("utf-8")
    return _fernet_for_key(key)


def storage_root() -> Path:
    configured = Path(get_settings().document_storage_dir)
    root = configured if configured.is_absolute() else (_BACKEND_DIR / configured)
    root.mkdir(parents=True, exist_ok=True)
    return root


def _path_for(relative_path: str) -> Path:
    root = storage_root()
    path = (root / relative_path).resolve()
    # Defence in depth: never read/write outside the vault root.
    if root.resolve() not in path.parents and path != root.resolve():
        raise ValueError("Invalid storage path")
    return path


def save(user_id: str, document_id: str, data: bytes) -> str:
    """Encrypts and stores the file; returns the vault-relative path."""
    relative = f"{user_id}/{document_id}.enc"
    path = _path_for(relative)
    path.parent.mkdir(parents=True, exist_ok=True)
    token = _get_fernet().encrypt(data)
    tmp = path.with_suffix(".enc.tmp")
    tmp.write_bytes(token)
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    tmp.replace(path)
    return relative


def load(relative_path: str) -> bytes:
    """Decrypts and returns the original file bytes."""
    path = _path_for(relative_path)
    token = path.read_bytes()
    try:
        return _get_fernet().decrypt(token)
    except InvalidToken as exc:
        raise RuntimeError("Stored document cannot be decrypted (wrong encryption key?)") from exc


def secure_delete(relative_path: str) -> bool:
    """Overwrites the file with random bytes, fsyncs, then unlinks it.

    Best-effort on flash/SSD storage (wear levelling may retain old blocks),
    but combined with encryption at rest the plaintext is not recoverable
    from this file afterwards. Returns True if a file was removed.
    """
    path = _path_for(relative_path)
    if not path.exists():
        return False
    size = path.stat().st_size
    with path.open("r+b") as fh:
        remaining = size
        while remaining > 0:
            chunk = os.urandom(min(remaining, 1024 * 1024))
            fh.write(chunk)
            remaining -= len(chunk)
        fh.flush()
        os.fsync(fh.fileno())
    path.unlink()
    return True


def encrypt_text(text: str) -> str:
    return _get_fernet().encrypt(text.encode("utf-8")).decode("utf-8")


def decrypt_text(token: str | None) -> str:
    if not token:
        return ""
    try:
        return _get_fernet().decrypt(token.encode("utf-8")).decode("utf-8", errors="replace")
    except InvalidToken:
        return ""
