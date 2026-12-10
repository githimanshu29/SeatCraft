#!/usr/bin/env bash
# Dedicated Gitleaks secret scanner for Seatcraft (working tree, staged diff, and git history).
# Always passes --redact so detected secret values are never exposed in logs or reports.
# Never modifies or deletes files containing detected secrets.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: ./scripts/scan-secrets.sh [--working-tree | --history | --staged | --all] [--config <path>] [--allow-missing]

Modes:
  --working-tree   Scan current files on disk (no git history)
  --history        Scan full git commit history
  --staged         Scan staged git changes (for pre-commit checks)
  --all            Run both --working-tree and --history (default; pre-submission gate)

Options:
  --config <path>  Path to Gitleaks config (defaults to <repo>/.gitleaks.toml)
  --allow-missing  Exit 0 with warning if gitleaks is not installed on PATH (for local hook fallback only)
  -h, --help       Show this help message
EOF
}

mode="all"
config=""
allow_missing=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --working-tree|--history|--staged|--all)
      mode="${1#--}"
      shift
      ;;
    --config)
      config="${2:?--config requires a path}"
      shift 2
      ;;
    --allow-missing)
      allow_missing=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "scan-secrets: unknown argument '$1'" >&2
      usage >&2
      exit 2
      ;;
  esac
done

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if git rev-parse --show-toplevel >/dev/null 2>&1; then
  repo_root="$(git rev-parse --show-toplevel)"
else
  repo_root="$(cd "$script_dir/.." && pwd)"
fi

if [[ -z "$config" ]]; then
  config="$repo_root/.gitleaks.toml"
fi

if ! command -v gitleaks >/dev/null 2>&1; then
  cat >&2 <<'EOF'
scan-secrets: 'gitleaks' executable was not found on PATH.
Install Gitleaks before running comprehensive secret scans:
  - Windows (winget): winget install Gitleaks.Gitleaks
  - macOS (Homebrew): brew install gitleaks
  - Linux / Releases: https://github.com/gitleaks/gitleaks/releases
  - Docker alternative: docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest git /repo --redact
Note: the built-in pre-commit regex check is only a lightweight guard, not comprehensive secret detection.
EOF
  if [[ $allow_missing -eq 1 ]]; then
    exit 0
  fi
  exit 2
fi

help_text="$(gitleaks --help 2>&1 || true)"
has_modern_cmds=0
if grep -qE '(^|[[:space:]])dir([[:space:]]|$)' <<<"$help_text" && grep -qE '(^|[[:space:]])git([[:space:]]|$)' <<<"$help_text"; then
  has_modern_cmds=1
fi

config_args=()
if [[ -f "$config" ]]; then
  config_args=(--config "$config")
fi

run_working_tree() {
  echo "scan-secrets: scanning working tree with Gitleaks (redacted)..."
  if [[ $has_modern_cmds -eq 1 ]]; then
    gitleaks dir "$repo_root" "${config_args[@]}" --redact --no-banner
  else
    gitleaks detect --source "$repo_root" --no-git "${config_args[@]}" --redact --no-banner
  fi
}

run_history() {
  if ! git -C "$repo_root" rev-parse --verify HEAD >/dev/null 2>&1; then
    echo "scan-secrets: repository has no commits yet; skipping git history scan."
    return 0
  fi
  echo "scan-secrets: scanning git history with Gitleaks (redacted)..."
  if [[ $has_modern_cmds -eq 1 ]]; then
    gitleaks git "$repo_root" "${config_args[@]}" --redact --no-banner
  else
    gitleaks detect --source "$repo_root" "${config_args[@]}" --redact --no-banner
  fi
}

run_staged() {
  echo "scan-secrets: scanning staged changes with Gitleaks (redacted)..."
  if [[ $has_modern_cmds -eq 1 ]]; then
    gitleaks git --staged "$repo_root" "${config_args[@]}" --redact --no-banner
  else
    gitleaks protect --staged --source "$repo_root" "${config_args[@]}" --redact --no-banner
  fi
}

status=0
case "$mode" in
  working-tree)
    run_working_tree || status=$?
    ;;
  history)
    run_history || status=$?
    ;;
  staged)
    run_staged || status=$?
    ;;
  all)
    run_working_tree || status=$?
    run_history || status=$?
    ;;
esac

if [[ $status -ne 0 ]]; then
  echo "scan-secrets: FAILED (exit $status). Potential secret detected (values redacted above). Inspect and remove/rotate manually; no files were modified." >&2
  exit "$status"
fi

echo "scan-secrets: PASSED (no leaks detected)."
exit 0
