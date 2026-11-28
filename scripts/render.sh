#!/usr/bin/env bash
# Render the film in chunks (resumable), join them losslessly, then add the score.
# Usage: scripts/render.sh [final|preview]
set -euo pipefail
cd "$(dirname "$0")/.."
MODE="${1:-final}"
COMP=BuildTheImpossible
OUT=out/final
[ "$MODE" = preview ] && COMP=Preview && OUT=out/preview
[ "$MODE" = vertical ] && COMP=BuildTheImpossibleVertical && OUT=out/vertical
mkdir -p "$OUT/chunks"
npx tsx scripts/export-events.ts
python3 sound/synth.py
npx remotion bundle --out-dir=build
FRAMES=810
STEP=135
for ((s = 0; s < FRAMES; s += STEP)); do
  e=$((s + STEP - 1))
  f="$OUT/chunks/$(printf '%04d' $s).mp4"
  [ -f "$f" ] && continue
  npx remotion render build "$COMP" "$f.tmp.mp4" --frames="$s-$e" --muted \
    --crf=14 --x264-preset=medium --pixel-format=yuv420p
  mv "$f.tmp.mp4" "$f"
done
ls "$OUT"/chunks/*.mp4 | sed "s#^#file '$PWD/#; s#\$#'#" > "$OUT/list.txt"
ffmpeg -y -f concat -safe 0 -i "$OUT/list.txt" -c copy "$OUT/video.mp4"
ffmpeg -y -i "$OUT/video.mp4" -i public/audio/score.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$OUT/build-the-impossible.mp4"
echo "done: $OUT/build-the-impossible.mp4"
