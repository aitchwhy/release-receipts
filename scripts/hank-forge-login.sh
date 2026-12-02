#!/bin/bash
# Hank's one terminal step (HANK-308). Copy the Atlassian API token first.
# 1. Logs in using the token on the clipboard. Forge CLI 16 saves the credential
#    in a local file readable and writable only by its owner (mode 0600).
# 2. Registers the app under your account. The Forge CLI shows the Atlassian
#    Developer Terms: read and accept them yourself.
# 3. Provisions the free Rovo demo site the app is tested on.
# 4. Opens a browser window (agent-browser session hank-308-atlassian) for one
#    Atlassian sign-in; the saved session lets agents test the UI and record the demo.
set -euo pipefail
cd "$(dirname "$0")/.."
export FORGE_DISABLE_ANALYTICS=1
read -r -p "Your Atlassian account email: " EMAIL
TOKEN="$(pbpaste | tr -d '[:space:]')"
if [ ${#TOKEN} -lt 20 ]; then echo "The clipboard does not hold an API token. Copy it again and rerun." >&2; exit 1; fi
fnm exec --using=24 npx forge settings set usage-analytics false >/dev/null 2>&1 || true
printf '%s' "$TOKEN" | fnm exec --using=24 npx forge login -u "$EMAIL" --read-token --non-interactive
printf '' | pbcopy
fnm exec --using=24 npx forge whoami
if grep -q 'app/00000000-0000-0000-0000-000000000000' manifest.yml; then
  echo
  echo "Next: the Forge CLI asks you to pick or create a Developer Space and to accept the"
  echo "Atlassian Developer Terms. Read them and answer yourself."
  fnm exec --using=24 npx forge register release-receipts
else
  echo "The app is already registered."
fi
echo
echo "Next: the Forge CLI creates your free demo site (Jira, Service Management, Confluence"
echo "and Rovo, like the judges' sites). Accept anything it shows, if you agree."
fnm exec --using=24 npx forge site provision
echo
echo "Last step: a browser window opens on the Atlassian sign-in page. Sign in there as usual."
echo "The agents reuse that sign-in to test the app on your demo site and record the demo video."
agent-browser --session hank-308-atlassian --restore --restore-save auto --headed open https://start.atlassian.com/ >/dev/null
read -r -p "Press Enter here once you see your Atlassian home page in that window... " _
agent-browser --session hank-308-atlassian --restore --restore-save auto close >/dev/null || true
echo "Done. The clipboard is cleared. You can close this window and tap Done."
