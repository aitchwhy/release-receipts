#!/bin/bash
# Agent step after Hank's forge-login (HANK-308). Run outside the sandbox.
# Deploys to the development environment, installs on the Forge demo site,
# arms the protected live-check web trigger and writes the env file for
# `pnpm test:live`. Idempotent: rerun after code changes.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
STATE="$HOME/.local/state/agent-work/HANK-308"
mkdir -p "$STATE"
forge() { FORGE_DISABLE_ANALYTICS=1 fnm exec --using=24 npx forge "$@"; }

forge whoami
SECRET_FILE="$STATE/live-check-secret"
[ -s "$SECRET_FILE" ] || (umask 077; openssl rand -hex 24 > "$SECRET_FILE")
forge variables set -e development --encrypt LIVE_CHECK_SECRET --read-secret-value --non-interactive < "$SECRET_FILE" >/dev/null
bash scripts/with-live-check.sh env FORGE_DISABLE_ANALYTICS=1 fnm exec --using=24 npx forge deploy -e development --non-interactive

if ! forge install list -e development 2>/dev/null | grep -q "atlassian.net"; then
  forge install --demo-site -p Jira -e development --confirm-scopes --non-interactive
else
  forge install --demo-site -p Jira -e development --upgrade --confirm-scopes --non-interactive || true
fi
SITE="$(forge install list -e development 2>/dev/null | grep -o '[a-z0-9-]*\.atlassian\.net' | head -1)"
echo "site: $SITE"
URL="$(forge webtrigger create -f live-check -s "$SITE" -p Jira -e development --non-interactive 2>&1 | grep -o 'https://[^ ]*' | head -1)"
cat > "$STATE/live.env" <<ENV
export LIVE_CHECK_URL='$URL'
export LIVE_CHECK_SECRET='$(cat "$SECRET_FILE")'
export SITE='$SITE'
export DEV_PROJECT="\${DEV_PROJECT:-}"
export SERVICE_PROJECT="\${SERVICE_PROJECT:-}"
ENV
chmod 600 "$STATE/live.env"
echo "Wrote $STATE/live.env. Set DEV_PROJECT and SERVICE_PROJECT, then: source it && pnpm test:live"
