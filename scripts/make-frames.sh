#!/usr/bin/env bash
set -euo pipefail

# Convert mascot-intro JPG frames (ezgif-frame-001.jpg .. 050.jpg) to desktop & mobile WebP
# Usage: ./scripts/make-frames.sh [input_dir] [output_dir]

INPUT_DIR="${1:-./media/Mascot/frames-raw}"
OUTPUT_DIR="${2:-./public/frames/mascot-intro}"

mkdir -p "$OUTPUT_DIR/desktop" "$OUTPUT_DIR/mobile"

ffmpeg -y -i "$INPUT_DIR/ezgif-frame-%03d.jpg" \
  -vf "scale=1280:-2" -c:v libwebp -q:v 80 \
  "$OUTPUT_DIR/desktop/frame_%04d.webp"

ffmpeg -y -i "$INPUT_DIR/ezgif-frame-%03d.jpg" \
  -vf "scale=720:-2" -c:v libwebp -q:v 75 \
  "$OUTPUT_DIR/mobile/frame_%04d.webp"

echo "Frames converted to $OUTPUT_DIR/desktop and $OUTPUT_DIR/mobile."
