#!/bin/bash
# Narration for every line of media/scenes.json with OpenAI TTS, one mp3 per line (cost: well under $0.10 per full run).
# Run outside the sandbox: pulumi env run told/app/local-web -- bash scripts/video/narrate.sh <out-dir>
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${1:?out dir}"; mkdir -p "$OUT"
if ! jq -en 'env.OPENAI_API_KEY | (type == "string" and length > 0)' >/dev/null; then echo "OPENAI_API_KEY missing" >&2; exit 1; fi
jq -r '.[] | .id as $id | .lines | to_entries[] | "\($id).\(.key)\t\(.value)"' media/scenes.json | while IFS=$'\t' read -r name text; do
  [ -s "$OUT/$name.mp3" ] && continue
  jq -n --arg t "$text" '{model:"gpt-4o-mini-tts", voice:"sage", input:$t, response_format:"mp3",
    instructions:"Calm, clear product demo narrator. Even pace, friendly, not salesy."}' > "$OUT/$name.req.json"
  curl --disable -sS --fail-with-body --variable %OPENAI_API_KEY --expand-header 'Authorization: Bearer {{OPENAI_API_KEY}}' \
    -H 'Content-Type: application/json' --data-binary @"$OUT/$name.req.json" -o "$OUT/$name.mp3" https://api.openai.com/v1/audio/speech
  rm "$OUT/$name.req.json"
  echo "$name ok"
done
