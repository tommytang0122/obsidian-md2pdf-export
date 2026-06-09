#!/usr/bin/env bash
# Build windows/dist/md2pdf.exe as a Node SEA (Single Executable Application)
# using the OFFICIAL full-ICU node-win-x64 binary, so zh-Hant stroke-order
# collation works (pkg's base binary is small-ICU and silently breaks it).
#
# Runs from WSL/Linux; cross-builds the Windows exe (blob is platform-agnostic,
# postject edits the PE directly). Requires: node, curl, python3.
set -e
cd "$(dirname "$0")"

VER="${NODE_VER:-v22.22.3}"          # full-ICU official build; match for blob compat
CACHE="/tmp/node-sea-$VER"
FUSE="NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2"
mkdir -p "$CACHE" dist

# 1. fetch official node binaries (linux = blob generator, win = exe base)
if [[ ! -x "$CACHE/linux/bin/node" ]]; then
  echo "[1/5] fetching node $VER (linux)..."
  curl -s -o "$CACHE/l.tgz" "https://nodejs.org/dist/$VER/node-$VER-linux-x64.tar.gz"
  mkdir -p "$CACHE/linux"; tar xzf "$CACHE/l.tgz" -C "$CACHE/linux" --strip-components=1
fi
if [[ ! -f "$CACHE/node.exe" ]]; then
  echo "      fetching node $VER (win-x64)..."
  curl -s -o "$CACHE/w.zip" "https://nodejs.org/dist/$VER/node-$VER-win-x64.zip"
  python3 -c "import zipfile;z=zipfile.ZipFile('$CACHE/w.zip');open('$CACHE/node.exe','wb').write(z.read('node-$VER-win-x64/node.exe'))"
fi
NODE22="$CACHE/linux/bin/node"

# 2. bundle make.js + deps into one file
echo "[2/5] bundling with esbuild..."
npx esbuild make.js --bundle --platform=node --target=node22 --outfile="$CACHE/bundle.js" >/dev/null

# 3. generate the SEA blob (with matching node version)
echo "[3/5] generating SEA blob..."
cat > "$CACHE/sea-config.json" <<JSON
{ "main": "$CACHE/bundle.js", "output": "$CACHE/sea.blob", "disableExperimentalSEAWarning": true }
JSON
"$NODE22" --experimental-sea-config "$CACHE/sea-config.json" >/dev/null

# 4. copy the win base and inject the blob
echo "[4/5] injecting blob into node.exe (postject)..."
cp "$CACHE/node.exe" dist/md2pdf.exe
npx postject dist/md2pdf.exe NODE_SEA_BLOB "$CACHE/sea.blob" --sentinel-fuse "$FUSE" >/dev/null

echo "[5/5] done -> dist/md2pdf.exe ($(du -h dist/md2pdf.exe | cut -f1))"
