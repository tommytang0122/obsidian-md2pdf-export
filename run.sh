#!/usr/bin/env bash
# Convert an Obsidian folder (all *.md) or a single .md file into one PDF
# with in-doc jump links, a clickable TOC, and PDF bookmarks.
#
# Usage:
#   ./run.sh <folder-or-md-file> [output.pdf]
# Examples:
#   ./run.sh "/mnt/c/workspace/obsidian/base/+專案部分-資料治理"
#   ./run.sh "C:\workspace\obsidian\base\某資料夾"          # Windows path also OK
#   ./run.sh ../base/某筆記.md  output/某筆記.pdf
#
# Optional ordering overrides (env):
#   LEAD="筆記名"  HUB="筆記名"  ./run.sh <src>
set -e
cd "$(dirname "$0")"

# ---- dependency bootstrap (first run installs what's missing) ----
command -v node >/dev/null   || { echo "node not found. Install Node.js in WSL." >&2; exit 1; }
command -v python3 >/dev/null || { echo "python3 not found. Install python3 in WSL." >&2; exit 1; }
[[ -d node_modules/markdown-it ]] || { echo "[setup] installing markdown-it..."; npm install --silent; }
python3 -c "import pypdf" 2>/dev/null || { echo "[setup] installing pypdf..."; python3 -m pip install --user --break-system-packages --quiet pypdf; }

raw="${1:?usage: ./run.sh <folder-or-md-file> [output.pdf]}"
# accept Windows-style paths too
if [[ "$raw" == *:* || "$raw" == *\\* ]]; then SRC="$(wslpath -u "$raw")"; else SRC="$(realpath "$raw")"; fi
[[ -e "$SRC" ]] || { echo "not found: $SRC" >&2; exit 1; }

base="$(basename "$SRC")"; base="${base%.md}"
OUT_WSL="${2:-$PWD/output/$base.pdf}"   # default: ./output/<name>.pdf
mkdir -p "$(dirname "$OUT_WSL")"
OUT_WSL="$(realpath -m "$OUT_WSL")"
OUT_WIN="$(wslpath -w "$OUT_WSL")"
HTML_URL="file:///$(wslpath -m "$PWD/combined.html")"

# locate a Chromium browser; override with CHROME_BIN=/path/to/chrome.exe
CHROME="${CHROME_BIN:-}"
if [[ -z "$CHROME" ]]; then
  for c in \
    "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe" \
    "/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe" \
    "/mnt/c/Program Files/Microsoft/Edge/Application/msedge.exe" \
    "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"; do
    [[ -f "$c" ]] && { CHROME="$c"; break; }
  done
fi
[[ -n "$CHROME" && -f "$CHROME" ]] || { echo "No Chrome/Edge found. Set CHROME_BIN=/path/to/chrome.exe" >&2; exit 1; }

node build.js "$SRC"
"$CHROME" --headless=new --disable-gpu --no-pdf-header-footer \
  --run-all-compositor-stages-before-draw --virtual-time-budget=30000 \
  --print-to-pdf="$OUT_WIN" "$HTML_URL" 2>/dev/null
python3 add_bookmarks.py "$OUT_WSL"
echo "PDF: $OUT_WSL"
