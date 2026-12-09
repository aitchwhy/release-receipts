#!/bin/bash
# Run a command with the test-only live-check web trigger added to manifest.yml,
# then put the shipped manifest back. Production stays free of web triggers
# (Runs on Atlassian: no module that can egress data). Development deploys only.
set -euo pipefail
cd "$(dirname "$0")/.."
cp manifest.yml .manifest.shipped.yml
trap 'mv .manifest.shipped.yml manifest.yml' EXIT
python3 -I - <<'PY'
s = open("manifest.yml").read()
s = s.replace("  function:\n", "  webtrigger:\n    - key: live-check\n      function: live-check-fn\n  function:\n    - key: live-check-fn\n      handler: index.liveCheck\n", 1)
open("manifest.yml", "w").write(s)
PY
"$@"
