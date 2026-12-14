#!/usr/bin/env bash
# git-gud: file unresolved final-review findings as open bd beads + GitHub issues.
# Usage: file-findings.sh <checkout> <run-label> <spec-path> <round> <findings.tsv>
#   findings.tsv: one finding per line: severity<TAB>file:line<TAB>reviewer text[<TAB>coordinator note]
#   severity: Critical | Important | Minor
# Prints "<bead-id> -> <issue URL>", "<bead-id> -> bead only (<reason>)" or "<bead-id> -> FAILED: ...".
# Safe to rerun: skips findings already filed under this run label, links beads still missing an issue.
set -u
[ $# -eq 5 ] || { echo "usage: $0 <checkout> <run-label> <spec-path> <round> <findings.tsv>"; exit 2; }
P=$1 L=$2 SPEC=$3 ROUND=$4 IN=$5
[ -f "$IN" ] || { echo "no findings file: $IN"; exit 2; }
IN=$(cd "$(dirname "$IN")" && pwd)/$(basename "$IN")
cd "$P" || exit 2
branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null); head=$(git rev-parse --short HEAD 2>/dev/null)

skip=""
case "$(git remote get-url origin 2>/dev/null)" in
  *github.com[:/]*) ;;
  *) skip="no github.com origin remote" ;;
esac
[ -z "$skip" ] && ! gh auth status >/dev/null 2>&1 && skip="gh not authenticated"
if [ -z "$skip" ]; then
  [ "$(gh repo view --json hasIssuesEnabled -q .hasIssuesEnabled 2>/dev/null)" = true ] || skip="issues disabled or repo unreachable"
fi
[ -z "$skip" ] && gh label create git-gud --force --description "git-gud final-review finding" >/dev/null 2>&1

redact() { sed -E 's/(^|[^A-Za-z0-9_-])(ghp_|github_pat_|gho_|sk-|xox[bp]-)[A-Za-z0-9_-]{8,}/\1[redacted]/g; s/AKIA[0-9A-Z]{12,}/[redacted]/g; s/-----BEGIN [A-Z ]*PRIVATE KEY-----.*/[redacted]/'; }

existing=$(bd list -l "$L" -l gg-finding --all -n 0 --json) || { echo "bd list failed"; exit 2; }
while IFS=$'\t' read -r -u 3 sev loc text note || [ -n "${sev:-}" ]; do
  sev=${sev%$'\r'}; [ -z "${sev:-}" ] && continue
  note=${note:-}; note=${note%$'\r'}; text=${text%$'\r'}
  case "$sev" in Critical) pr=0 ;; Important) pr=1 ;; Minor) pr=3 ;; *) echo "skip: unknown severity '$sev'"; continue ;; esac
  text=$(printf '%s' "$text" | redact); note=$(printf '%s' "${note:-}" | redact)
  title=$(printf '%s: %s %s' "$sev" "$loc" "$text" | cut -c1-100)
  body=$(printf '**Severity:** %s\n**Location:** `%s`\n\n%s\n' "$sev" "$loc" "$text")
  [ -n "$note" ] && body=$(printf '%s\n\n**Coordinator note:** %s\n' "$body" "$note")
  body=$(printf '%s\n\n---\nFound in git-gud final review (round %s). Run `%s`, spec `%s`, branch `%s` at `%s`.\n' "$body" "$ROUND" "$L" "$SPEC" "$branch" "$head")
  id=$(jq -r --arg t "$title" '[.[] | select(.title == $t)][0].id // empty' <<<"$existing")
  ref=$(jq -r --arg t "$title" '[.[] | select(.title == $t)][0].external_ref // empty' <<<"$existing")
  if [ -z "$id" ]; then
    id=$(bd create "$title" -t bug -p "$pr" -l "$L" -l gg-finding --description "$body" --silent) || { echo "FAILED: bd create '$title'"; continue; }
  fi
  if [ -n "$ref" ]; then echo "$id -> $ref"; continue; fi
  if [ -n "$skip" ]; then echo "$id -> bead only ($skip)"; continue; fi
  url=$(gh issue create --title "$title" --label git-gud --body "$body" 2>/dev/null | grep -oE 'https://github\.com/[^ ]+/issues/[0-9]+' | tail -1)
  if [ -z "$url" ]; then echo "$id -> FAILED: gh issue create (rerun to retry)"; continue; fi
  bd update "$id" --external-ref "$url" -q >/dev/null
  echo "$id -> $url"
done 3<"$IN"
exit 0
