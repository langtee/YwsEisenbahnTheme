#!/usr/bin/env bash
# Gleicht das Theme-Plugin vom Mac auf die Test-VM ab (Mac -> VM). --dry-run zeigt nur, was passieren würde.
set -euo pipefail
ZIEL="projects/shopware/custom/plugins/YwsEisenbahnTheme"
QUELLE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OPT=(-a --delete --itemize-changes --no-owner --no-group --exclude .DS_Store --exclude /vendor --exclude /.git --exclude /paket)
if [ "${1:-}" = "--dry-run" ]; then OPT+=(--dry-run); fi
rsync "${OPT[@]}" "$QUELLE/" "shopware-vm:$ZIEL/"
