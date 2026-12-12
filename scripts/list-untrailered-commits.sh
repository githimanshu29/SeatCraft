#!/usr/bin/env bash
# Lists commits lacking a Co-authored-by trailer (defaults to --all reachable commits).
# Usage: ./scripts/list-untrailered-commits.sh [git-rev-args...]
set -euo pipefail

if [[ $# -eq 0 ]]; then
  set -- --all
fi

count=0
total=0

while IFS= read -r sha; do
  [[ -z "$sha" ]] && continue
  total=$((total + 1))
  body="$(git show -s --format=%B "$sha" | tr -d '\r')"
  if ! grep -qiE '^Co-authored-by:' <<<"$body"; then
    short="$(git show -s --format=%h "$sha")"
    date_iso="$(git show -s --format=%cI "$sha")"
    parents="$(git show -s --format=%P "$sha")"
    subject="$(git show -s --format=%s "$sha")"
    kind="commit"
    if [[ "$parents" == *" "* ]]; then
      kind="merge"
    fi
    printf '%s | %s | %-6s | %s\n' "$short" "$date_iso" "$kind" "$subject"
    count=$((count + 1))
  fi
done < <(git rev-list "$@")

echo "---"
echo "Untrailered commits: ${count} / ${total} scanned ($*)"
