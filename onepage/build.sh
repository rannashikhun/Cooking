#!/usr/bin/env bash
# Builds the one-page site into dist/ for GitHub Pages (no npm needed).
# Keeps every file in public/ (recipe pictures in imports/ and assets/, the app preview, privacy.html),
# because the app and its admin still load pictures from rannashikhun.github.io/Cooking/.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir -p dist
cp -r public/. dist/
rm -f dist/_redirects
cp onepage/index.html dist/index.html
cp onepage/index.html dist/404.html
cp onepage/logo.webp onepage/favicon.ico onepage/favicon-32.png onepage/favicon-256.png dist/
mkdir -p dist/assets
grep -v '^#' onepage/old-images.txt | while read -r src hashed; do
  [ -n "$src" ] && cp "src/assets/images/$src" "dist/assets/$hashed"
done
# A new build id makes old site tabs that are still open reload into this page.
printf '{"buildId":"onepage-%s"}' "${GITHUB_SHA:-local}" > dist/version.json
echo "Built dist/ ($(find dist -type f | wc -l) files)"
