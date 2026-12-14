#!/usr/bin/env bash
# git-gud: coordinator check after a worker_done.
# Usage: check-bead.sh <checkout> <bead-id> <claimed-passed> <owned-files> <gate-cmd> [base-red-file]
#   owned-files: comma-separated paths for this task from the plan's file map
#   gate-cmd:    the task's targeted pytest command from the plan's Gates block
#   base-red-file: test IDs already failing on base, one per line (optional)
# Exit 0 = PASS (close the bead). Exit 1 = FAIL. Exit 2 = usage/setup error.
# Lines starting "FINDING:" are non-blocking and go to final review.
set -u
[ $# -ge 5 ] || { echo "usage: $0 <checkout> <bead-id> <claimed-passed> <owned-files> <gate-cmd> [base-red-file]"; exit 2; }
P=$1 ID=$2 CLAIM=$3 OWNED=$4 GATE=$5 RED=${6:-}
cd "$P" || exit 2
fail=0

# 1. Commit for this bead (subject starts with "<bead-id>:")
commits=$(git log --format=%H --grep="^$ID:" HEAD)
if [ -z "$commits" ]; then
  echo "FAIL: no commit whose subject starts with '$ID:'"; fail=1
else
  changed=$(for c in $commits; do git show --name-only --format= "$c"; done | sort -u)
  IFS=',' read -ra own <<<"$OWNED"
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    hit=0; for o in "${own[@]}"; do o=$(echo "$o" | xargs); [ "$f" = "$o" ] && hit=1; done
    [ $hit = 1 ] || echo "FINDING: $ID changed $f, which is not in its file map"
  done <<<"$changed"
  echo "files: $(echo "$changed" | tr '\n' ' ')"
fi

# 2. Re-run the gate
out=$(bash -c "$GATE" 2>&1); rc=$?
summary=$(echo "$out" | grep -E '(passed|failed|errors?|no tests ran|deselected).* in [0-9.]+s' | tail -1 | sed -E 's/^=+ //; s/ =+$//')
echo "gate: $GATE"
echo "exit: $rc  summary: ${summary:-<none>}"
passed=$(echo "$summary" | grep -oE '[0-9]+ passed' | grep -oE '[0-9]+'); passed=${passed:-0}

if [ $rc = 5 ] || echo "$summary" | grep -q "no tests ran"; then
  echo "FAIL: gate ran zero tests"; fail=1
elif [ -z "$summary" ]; then
  echo "FAIL: no pytest summary line (crash or wrong command)"; echo "$out" | tail -15; fail=1
elif [ $rc != 0 ]; then
  bad=$(echo "$out" | grep -E '^(FAILED|ERROR) ' | awk '{print $2}' | sort -u)
  new=$bad
  [ -n "$RED" ] && [ -f "$RED" ] && new=$(comm -23 <(echo "$bad") <(sort -u "$RED"))
  if [ -n "$(echo "$new" | xargs)" ]; then
    echo "FAIL: failing tests not on the base-red list:"; echo "$new"; fail=1
  else
    echo "note: only base-red tests failed"
  fi
fi
if [ "$passed" -lt "$CLAIM" ] 2>/dev/null; then
  echo "FAIL: $passed passed, worker claimed $CLAIM"; fail=1
fi

[ $fail = 0 ] && echo "PASS: $ID" || echo "RESULT: FAIL $ID"
exit $fail
