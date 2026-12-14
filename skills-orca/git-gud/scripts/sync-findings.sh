#!/usr/bin/env bash
# git-gud: reconcile open/closed state between gg-finding beads and their GitHub issues.
# Usage: sync-findings.sh <checkout>
#   closed bead + open issue  -> close the issue, commenting the bead's close reason
#   open bead + closed issue  -> close the bead: "Closed on GitHub: <url>"
# Safe to rerun; never creates anything.
set -u
[ $# -eq 1 ] || { echo "usage: $0 <checkout>"; exit 2; }
cd "$1" || exit 2
skip=""
case "$(git remote get-url origin 2>/dev/null)" in
  *github.com[:/]*) ;;
  *) skip="no github.com origin remote" ;;
esac
[ -z "$skip" ] && ! gh auth status >/dev/null 2>&1 && skip="gh not authenticated"
[ -n "$skip" ] && { echo "sync-findings: skipped ($skip)"; exit 0; }

rows=$(bd list -l gg-finding --all -n 0 --json) || { echo "bd list failed"; exit 2; }
a=0 b=0 c=0 d=0
while IFS=$'\t' read -r -u 3 id status ref reason || [ -n "${id:-}" ]; do
  [ -z "${id:-}" ] && continue
  state=$(gh issue view "$ref" --json state -q .state 2>/tmp/sync-findings.$$) ; rc=$?
  if [ $rc -ne 0 ]; then
    if grep -qiE 'could not resolve|not found' /tmp/sync-findings.$$; then
      echo "$id: issue $ref not found on GitHub; bead left as is"; d=$((d+1))
    else
      echo "$id: gh error for $ref: $(head -1 /tmp/sync-findings.$$)"
    fi
    continue
  fi
  if [ "$status" = closed ] && [ "$state" = OPEN ]; then
    gh issue close "$ref" --comment "${reason:-Closed in bd.}" >/dev/null && { echo "$id: closed issue $ref"; a=$((a+1)); }
  elif [ "$status" != closed ] && [ "$state" = CLOSED ]; then
    bd close "$id" --reason "Closed on GitHub: $ref" -q >/dev/null && { echo "$id: closed bead (issue closed on GitHub)"; b=$((b+1)); }
  else
    c=$((c+1))
  fi
done 3< <(jq -r '.[] | select((.external_ref // "") | test("github\\.com/.+/issues/[0-9]+$")) | [.id, .status, .external_ref, (.close_reason // "")] | @tsv' <<<"$rows")
rm -f /tmp/sync-findings.$$
echo "sync-findings: $a issues closed, $b beads closed, $c in sync, $d not found"
exit 0
