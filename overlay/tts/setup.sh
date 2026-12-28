#!/usr/bin/env bash
# Installs the overlay's voices into this folder (about 700 MB, all git-ignored). Free, and
# everything runs on this PC afterwards. Safe to run again: it skips what is already there.
#   bash overlay/tts/setup.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
PY=python; command -v python >/dev/null 2>&1 || PY=python3
[[ -d .venv ]] || "$PY" -m venv .venv
VPY=.venv/bin/python; [[ -f .venv/Scripts/python.exe ]] && VPY=.venv/Scripts/python.exe
"$VPY" -m pip install -q --disable-pip-version-check -r requirements.txt
mkdir -p models
U=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [[ -f "models/$f" ]] || { curl -fL -o "models/$f.part" "$U/$f"; mv "models/$f.part" "models/$f"; }
done
[[ -f models/en_US-ryan-high.onnx ]] || "$VPY" -m piper.download_voices --download-dir models en_US-ryan-high
echo "Voices ready. The voice in use is the one named in $(pwd)/voice.txt"
