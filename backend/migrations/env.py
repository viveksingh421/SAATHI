"""Alembic environment.

The database URL and metadata always come from the application itself
(`app.db` / `app.models`) so migrations and runtime can never drift apart.

Usage (from `backend/`):
    alembic upgrade head          # apply migrations
    alembic revision --autogenerate -m "describe change"
    alembic downgrade -1
"""

from __future__ import annotations

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app import models  # noqa: F401  (registers every table on Base.metadata)
from app.config import get_settings
from app.db import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# URL precedence: alembic.ini / programmatic override > `-x db_url=` > app settings.
# `alembic.ini` ships the URL empty, so CLI runs pick up the environment.
# Migrations prefer the direct (unpooled) connection string when one is set:
# Neon pooled connections run PgBouncer in transaction mode, which is fine for
# app queries but can break DDL/session state during migrations.
_x_args = context.get_x_argument(as_dictionary=True)
_database_url = _x_args.get("db_url") or config.get_main_option("sqlalchemy.url") or ""
if not _database_url:
    _settings = get_settings()
    _database_url = _settings.database_url_unpooled or _settings.database_url
config.set_main_option("sqlalchemy.url", _database_url)
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Emit SQL to stdout without a DBAPI connection (`alembic upgrade head --sql`)."""
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            render_as_batch=connection.dialect.name == "sqlite",
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
