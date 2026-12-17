#!/usr/bin/env bash
# Pull engine updates from the Dropbox working copy into engine/.
# Excludes everything machine-local (venv, models, builds, node_modules).
set -euo pipefail

SRC="${1:-/Users/roccocatrone/Library/CloudStorage/Dropbox/Behavior Analysis/04 - UIC/BLEND/Applications/explainer-pipeline}"
DST="$(cd "$(dirname "$0")/.." && pwd)/engine"

rsync -av --delete \
  --exclude 'build' --exclude '.venv' --exclude 'node_modules' \
  --exclude 'package-lock.json' \
  --exclude 'models/*.onnx' --exclude 'models/*.bin' \
  --exclude 'assets/fonts/*.woff*' \
  --exclude '*.png' \
  "$SRC/" "$DST/"

echo "Engine synced from: $SRC"
