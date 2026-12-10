#!/usr/bin/env bash
# Usage: ./scripts/commit.sh --ai antigravity [--ai claude] <<'MSG' ... MSG
#        ./scripts/commit.sh --human <<'MSG' ... MSG   (ONLY when 100% human-authored; NEVER for AI-generated/assisted files)
# Reads the commit message (subject + body, NO trailer) from stdin, appends the
# Co-authored-by trailer after exactly two empty lines (assessment PDF, page 3),
# and commits with --cleanup=verbatim because git's default cleanup collapses
# consecutive empty lines and would destroy the required format.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cfg="$root/.ai-coauthors"
tools=(); human=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --ai) tools+=("${2:?--ai needs a tool key from .ai-coauthors}"); shift 2 ;;
    --human) human=1; shift ;;
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
done
if [[ $human -eq 0 && ${#tools[@]} -eq 0 ]]; then
  echo "Declare authorship explicitly: --ai <tool> (repeatable) or --human (only for 100% human-authored commits)" >&2; exit 2
fi
if [[ $human -eq 1 && ${#tools[@]} -gt 0 ]]; then
  echo "--human and --ai are mutually exclusive" >&2; exit 2
fi
if git diff --cached --quiet; then echo "Nothing staged. git add the files first." >&2; exit 2; fi
body="$(cat | tr -d '\r')"
if [[ -z "${body//[[:space:]]/}" ]]; then echo "Empty commit message." >&2; exit 2; fi
if grep -qi '^co-authored-by:' <<<"$body"; then
  echo "Do not write Co-authored-by yourself; this script adds it." >&2; exit 2
fi
msg="$(mktemp)"; trap 'rm -f "$msg"' EXIT
printf '%s\n' "$body" > "$msg"
first=1
for t in ${tools[@]+"${tools[@]}"}; do
  if [[ ! "$t" =~ ^[a-z0-9_-]+$ ]]; then
    echo "Invalid AI tool key '$t' (expected [a-z0-9_-]+ from .ai-coauthors)" >&2; exit 2
  fi
  line="$(grep -F "${t}=" "$cfg" | grep -E "^${t}=" | head -n1 | cut -d= -f2- | tr -d '\r')" || true
  if [[ -z "$line" ]]; then echo "Unknown AI tool key '$t' (see .ai-coauthors)" >&2; exit 2; fi
  if [[ $first -eq 1 ]]; then printf '\n\n' >> "$msg"; first=0; fi
  printf 'Co-authored-by: %s\n' "$line" >> "$msg"
done
git diff --cached --stat
SEATCRAFT_VIA_SCRIPT=1 git commit --cleanup=verbatim -F "$msg"
