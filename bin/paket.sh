#!/usr/bin/env bash
# Baut das Paket für den Live-Gang aus dem committeten Stand: ZIP des Plugins (nur composer.json und src/),
# Prüfsummen und die Helfer für den Ablauf in docs/live-gang.md.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Abbruch: Es gibt nicht committete Änderungen."; exit 1; }
version=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' composer.json)
ziel="paket/$version"
[ -e "$ziel" ] && { echo "Abbruch: $ziel gibt es schon."; exit 1; }
mkdir -p "$ziel"
zip="YwsEisenbahnTheme-$version.zip"
git archive --format=zip --prefix=YwsEisenbahnTheme/ -o "$ziel/$zip" HEAD composer.json src
for f in werkzeug.php eigenschaften.txt alte-themes.sha256; do git show "HEAD:docs/live-gang/$f" > "$ziel/$f"; done
( cd "$ziel" && shasum -a 256 "$zip" werkzeug.php eigenschaften.txt alte-themes.sha256 > SHA256SUMS )
git rev-parse --short HEAD > "$ziel/COMMIT"
cat "$ziel/SHA256SUMS"
