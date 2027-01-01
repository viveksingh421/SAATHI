#!/bin/sh
# Container entrypoint: apply database migrations, then serve the API.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "Applying database migrations..."
  alembic upgrade head
fi

# Hosts such as Render/Koyeb/Railway inject PORT (Render defaults to 10000);
# binding a hardcoded 8000 makes the service unreachable there. Local Docker
# does not set PORT, so fall back to 8000.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
