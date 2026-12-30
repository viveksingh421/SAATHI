#!/usr/bin/env bash
# End-to-end check of the mobile auth service layer against a RUNNING backend.
# It compiles src/services (the same code the app ships) to plain JS, then drives
# register, login, refresh rotation, session restore, logout and password reset over HTTP.
#
# Usage: API_URL=http://127.0.0.1:8000 scripts/auth-e2e/run.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
API_URL="${API_URL:-http://127.0.0.1:8000}"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

(cd "$ROOT" && npx tsc src/services/authApi.ts src/utils/validation.ts src/data/locations.ts \
  --ignoreConfig --outDir "$OUT" --module commonjs --target es2020 --moduleResolution node \
  --skipLibCheck --esModuleInterop --strict >/dev/null 2>&1 || true)

mkdir -p "$OUT/config"
cat > "$OUT/config/env.js" <<JS
exports.env = { apiBaseUrl: '$API_URL', apiTimeoutMs: 5000 };
JS
cp "$ROOT/scripts/auth-e2e/harness.js" "$OUT/harness.js"
cd "$OUT" && node harness.js
