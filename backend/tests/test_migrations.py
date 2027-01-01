"""Guards the Alembic baseline: migrations must produce exactly the ORM schema.

If these tests fail, a model changed without a matching migration.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from app import models  # noqa: F401  (registers metadata)
from app.db import Base

BACKEND_DIR = Path(__file__).resolve().parents[1]


def _upgraded_db_url() -> str:
    tmp = tempfile.mkdtemp(prefix="saathi-migrations-")
    return f"sqlite:///{Path(tmp) / 'migrated.db'}"


def _alembic_config(url: str) -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    cfg.set_main_option("sqlalchemy.url", url)
    return cfg


def test_upgrade_head_creates_every_table():
    url = _upgraded_db_url()
    command.upgrade(_alembic_config(url), "head")

    engine = create_engine(url)
    migrated = set(inspect(engine).get_table_names()) - {"alembic_version"}
    expected = set(Base.metadata.tables)
    assert migrated == expected, f"missing: {expected - migrated}, unexpected: {migrated - expected}"


def test_migrations_match_models():
    """Autogenerate against a freshly migrated database must be a no-op."""
    url = _upgraded_db_url()
    command.upgrade(_alembic_config(url), "head")

    engine = create_engine(url)
    with engine.connect() as connection:
        diff = compare_metadata(MigrationContext.configure(connection), Base.metadata)
    assert diff == [], f"model/migration drift detected: {diff}"


def test_downgrade_base_drops_schema():
    url = _upgraded_db_url()
    cfg = _alembic_config(url)
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")

    engine = create_engine(url)
    remaining = set(inspect(engine).get_table_names()) - {"alembic_version"}
    assert remaining == set()
