#!/usr/bin/env bash
# One-time setup: install Node and Python dependencies.
set -e
cd "$(dirname "$0")"
command -v node >/dev/null    || { echo "Install Node.js in WSL first (e.g. nvm)." >&2; exit 1; }
command -v python3 >/dev/null  || { echo "Install python3 in WSL first." >&2; exit 1; }
echo "[1/2] npm install (markdown-it)..."
npm install
echo "[2/2] pip install pypdf..."
python3 -m pip install --user --break-system-packages pypdf
echo "Done. Usage: ./run.sh \"<folder-or-md-file>\""
