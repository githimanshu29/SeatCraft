#!/usr/bin/env bash
# One-time setup: points git at the versioned hooks directory.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git config core.hooksPath scripts/hooks
chmod +x scripts/hooks/* scripts/*.sh 2>/dev/null || true
echo "Hooks installed (core.hooksPath=scripts/hooks)."
