#!/bin/bash
# Narration for each scene in media/scenes.json with OpenAI TTS (cost: well under $0.10 per full run).
# Run outside the sandbox: pulumi env run told/app/local-web -- bash scripts/video/narrate.sh <out-dir>
set -euo pipefail
cd "$(dirname "$0")/../.."
OUT="${1:?out dir}"; mkdir -p "$OUT"
if ! jq -en 'env.OPENAI_API_KEY | (type == "string" and length > 0)' >/dev/null; then echo "OPENAI_API_KEY missing" >&2; exit 1; fi
jq -c '.[]' media/scenes.json | while read -r scene; do
  id=$(jq -r .id <<<"$scene")
  [ -s "$OUT/$id.mp3" ] && continue
  jq -n --arg t "$(jq -r .narration <<<"$scene")" '{model:"gpt-4o-mini-tts", voice:"sage", input:$t, response_format:"mp3",
    instructions:"Calm, clear product demo narrator. Even pace, friendly, not salesy."}' > "$OUT/$id.req.json"
  curl --disable -sS --fail-with-body --variable %OPENAI_API_KEY --expand-header 'Authorization: Bearer {{OPENAI_API_KEY}}' \
    -H 'Content-Type: application/json' --data-binary @"$OUT/$id.req.json" -o "$OUT/$id.mp3" https://api.openai.com/v1/audio/speech
  rm "$OUT/$id.req.json"
  echo "$id ok"
done
