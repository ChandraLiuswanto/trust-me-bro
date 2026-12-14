# Git-Gud Findings as GitHub Issues: Implementation Plan

**Goal:** git-gud files every unresolved final-review finding as one open bd bead plus one GitHub issue, and closes both when the finding is solved (same run or a later session).

**Architecture:** Two bash scripts do the mechanical work: `file-findings.sh` (create bead + issue, idempotent) and `sync-findings.sh` (reconcile open/closed state between `gg-finding` beads and their issues). They ship as identical copies in `skills-orca/git-gud/scripts/` and `skills-paseo/git-gud/scripts/`. The skill prose in both hosts calls them at three points: spec stage (open findings → `## Resolves`), final-review routing (unresolved → file), and finish (sync, close resolved, file unresolved).

**Tech stack:** bash, `bd` 1.4.0, `gh`, `jq`; tests are pytest (`python3 -m pytest`, pytest 9) with a fake `gh` on `PATH` and a real `bd` in a temp git repo.

**Spec:** `docs/superpowers/specs/2026-12-14-gg-finding-issues-design.md`

## Global Constraints

- Both host copies of each script are byte-identical (`cmp`).
- The new "Unresolved Findings" section of `final-review.md` and the new "Before the Menu: Findings" section of `finish.md` are byte-identical across hosts. Refer to scripts as `<skill dir>/scripts/<name>.sh`, never a host path.
- Bead for a finding: `bd create "<title>" -t bug -p <0 Critical | 1 Important | 3 Minor> -l "$L" -l gg-finding --description "<body>" --silent`. Label for issues: `git-gud`.
- Close texts, exactly: bead `Fixed in <commit> (<run label>)`; issue comment `Fixed in <commit> on <branch>, git-gud run <label>.`; bead closed from GitHub `Closed on GitHub: <url>`.
- A missing GitHub origin, failed `gh auth status` or disabled issues never fails a script: exit 0 and say why.
- Never push or merge. Creating and closing issues is allowed.
- Stage only your task's paths; commit subjects start with the bead ID: `<bead-id>: <summary>`.

## File Map

| File | Responsibility | Task |
|---|---|---|
| `tests/git-gud/conftest.py` (create) | fixtures: fake `gh` on PATH with JSON state, temp git repo with `bd init`, helpers | 1 |
| `tests/git-gud/fakegh.py` (create) | the fake `gh` executable | 1 |
| `tests/git-gud/test_fixture.py` (create) | proves the fixture works | 1 |
| `skills-orca/git-gud/scripts/file-findings.sh` (create) | file findings | 2 |
| `skills-paseo/git-gud/scripts/file-findings.sh` (create, identical copy) | same | 2 |
| `tests/git-gud/test_file_findings.py` (create) | tests for file-findings | 2 |
| `skills-orca/git-gud/scripts/sync-findings.sh` (create) | reconcile states | 3 |
| `skills-paseo/git-gud/scripts/sync-findings.sh` (create, identical copy) | same | 3 |
| `tests/git-gud/test_sync_findings.py` (create) | tests for sync-findings | 3 |
| `skills-{orca,paseo}/git-gud/final-review.md` | Unresolved Findings section + route hooks | 4 |
| `skills-{orca,paseo}/git-gud/finish.md` | Before the Menu: Findings section | 4 |
| `skills-{orca,paseo}/git-gud/beads.md` | done-check excludes `gg-finding` | 4 |
| `skills-{orca,paseo}/git-gud/spec.md` | open findings → `## Resolves` | 4 |
| `skills-{orca,paseo}/git-gud/SKILL.md` | hard-rule done-check, summary line, sync-findings mention | 4 |
| `skills/verification-before-completion/SKILL.md` | done-check excludes `gg-finding` | 4 |
| `tests/git-gud/test_findings_text.py` (create) | prose assertions | 4 |

## Blast Radius

| Changed | Dependents found (file:line) | Handling |
|---|---|---|
| done-check command `bd list -l "$L" --all -n 0 --json` | `skills-orca/git-gud/beads.md:54`, `skills-paseo/git-gud/beads.md:37`, `skills-orca/git-gud/SKILL.md:37`, `skills-paseo/git-gud/SKILL.md:36`, `skills/verification-before-completion/SKILL.md:33` | Task 4 edits all five |
| same command in heartbeat | `skills-orca/git-gud/beads.md:40` (status counts only) | unaffected: counts are informational; no done decision |
| done-check in test rubrics | `tests/git-gud/scenarios.py:53,123`, `scenarios_paseo.py:53,122` | unaffected: rubric accepts "or equivalent" and `--exclude-label` keeps `--all -n 0` |
| `final-review.md` route bullets | read by coordinator only; `tests/git-gud/scenarios*.py` rubrics do not quote them (grep "Remaining or new" → no tests) | Task 4 edits; no test change |
| `finish.md` section numbering | `finish.md` refers to "section 6" for cleanup | unaffected: new section is unnumbered, inserted between 3 and 4 |
| `docs/proposals/*`, older plans/specs | historical documents | unaffected: history, not instructions |

## Tasks

### Task 1: Test fixture (fake gh + temp bd repo)

**Files:** `tests/git-gud/fakegh.py`, `tests/git-gud/conftest.py`, `tests/git-gud/test_fixture.py`

**Interfaces — Produces:**
- fixture `repo(tmp_path) -> pathlib.Path`: git repo with `origin=https://github.com/acme/widgets.git`, one commit, `bd init -p t --non-interactive` done.
- fixture `gh(tmp_path, monkeypatch) -> FakeGH` where `FakeGH.state() -> dict` (`{"issues": {"<n>": {"title","body","labels":[...],"state":"OPEN|CLOSED","comments":[...]}}, "calls": [[argv...]], "labels": [...]}`), `FakeGH.set(auth_ok=True, issues_enabled=True, view_errors={})` (`view_errors` maps an issue number to a stderr text; `issue view` of that number prints it and exits 1), `FakeGH.add_issue(title, state) -> url`. It prepends a dir holding executable `gh` (→ `fakegh.py`) to `PATH` and sets `FAKEGH_STATE=<tmp>/gh.json`.
- helpers `bd(repo, *args) -> str` (runs `bd` in repo, returns stdout, asserts rc 0) and `beads(repo, *labels) -> list[dict]` (`bd list -l ... --all -n 0 --json` parsed).
- constants `ORCA = <repo root>/skills-orca/git-gud/scripts`, `PASEO = <repo root>/skills-paseo/git-gud/scripts`, and `run(script, *args, cwd) -> subprocess.CompletedProcess` (text, captures stdout+stderr, `stdin=subprocess.DEVNULL`).

Fake `gh` behaviour (record every argv in `calls` first):
- `auth status` → exit 0, or exit 1 with "not logged in" when `auth_ok` false.
- `repo view --json hasIssuesEnabled -q .hasIssuesEnabled` → print `true`/`false`.
- `label create <name> ...` → add to `labels`, exit 0.
- `issue create --title T --label L --body B` → next number n, store OPEN, print `https://github.com/acme/widgets/issues/<n>`.
- `issue view <url> --json state -q .state` → print state; unknown number → stderr `GraphQL: Could not resolve to an issue or pull request with the number of <n>.`, exit 1.
- `issue close <url> --comment C` → set CLOSED, append C to comments, print `✓ Closed issue`.
- `issue view` of a number in `view_errors` → that text on stderr, exit 1 (checked before the not-found case).
- anything else → stderr `fakegh: unsupported <argv>`, exit 2.

Steps:
1. Write `tests/git-gud/test_fixture.py`:

```python
import json, subprocess
from conftest import bd, beads

def test_fake_gh_roundtrip(repo, gh):
    out = subprocess.run(["gh", "issue", "create", "--title", "T", "--label", "git-gud", "--body", "B"],
                         cwd=repo, capture_output=True, text=True)
    assert out.stdout.strip() == "https://github.com/acme/widgets/issues/1"
    s = subprocess.run(["gh", "issue", "view", out.stdout.strip(), "--json", "state", "-q", ".state"],
                       cwd=repo, capture_output=True, text=True)
    assert s.stdout.strip() == "OPEN"
    assert gh.state()["calls"][0][:2] == ["issue", "create"]

def test_bd_repo(repo):
    i = bd(repo, "create", "x", "-l", "gg-finding", "--silent").strip()
    assert [b["id"] for b in beads(repo, "gg-finding")] == [i]
```

2. Run `python3 -m pytest -q tests/git-gud/test_fixture.py` → errors (fixtures missing).
3. Write `fakegh.py` (python3, `#!/usr/bin/env python3`, chmod +x) and `conftest.py` per the interface above. `repo` runs: `git init -q`, `git config user.email t@t`, `git config user.name t`, `git remote add origin https://github.com/acme/widgets.git`, `git commit -q --allow-empty -m init`, `bd init -p t --non-interactive`. `gh` fixture writes a wrapper script `<tmp>/bin/gh` → `exec python3 <abs fakegh.py> "$@"`.
4. Run again → `2 passed`.
5. Commit: `git add tests/git-gud/fakegh.py tests/git-gud/conftest.py tests/git-gud/test_fixture.py && git commit -m "<bead-id>: test fixture with fake gh and temp bd repo"`.

### Task 2: file-findings.sh

**Files:** `skills-orca/git-gud/scripts/file-findings.sh`, `skills-paseo/git-gud/scripts/file-findings.sh`, `tests/git-gud/test_file_findings.py`

**Interfaces — Consumes:** Task 1 fixtures `repo`, `gh`, helpers `bd`, `beads`, `run`, `ORCA`, `PASEO`.
**Produces:** `file-findings.sh <checkout> <run-label> <spec-path> <round> <findings.tsv>`; TSV columns `severity<TAB>location<TAB>text[<TAB>note]`, severity `Critical|Important|Minor`. Prints per finding `<bead-id> -> <issue URL>`, `<bead-id> -> bead only (<reason>)` or `<bead-id> -> FAILED: gh issue create (rerun to retry)`. Exit 0; exit 2 on usage error, missing checkout/file, or `bd list` failure. Title: `<severity>: <location> <text>` cut to 100 chars.

Script (write exactly; identical copy in paseo, both `chmod +x`):

```bash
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

redact() { sed -E 's/(ghp_|github_pat_|gho_|sk-|xox[bp]-)[A-Za-z0-9_-]{8,}/[redacted]/g; s/AKIA[0-9A-Z]{12,}/[redacted]/g; s/-----BEGIN [A-Z ]*PRIVATE KEY-----/[redacted]/g'; }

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
```

Steps:
1. Write `tests/git-gud/test_file_findings.py` with these tests, each parametrized over `ORCA`/`PASEO` where marked (`@pytest.mark.parametrize("d", [ORCA, PASEO])`):
   - `test_copies_identical`: `filecmp.cmp(ORCA/"file-findings.sh", PASEO/"file-findings.sh", shallow=False)` and both executable.
   - `test_files_two_minor_and_is_idempotent(d)`: TSV with 2 Minor lines; run → rc 0, 2 lines matching `-> https://github.com/acme/widgets/issues/\d+`; `beads(repo, "gg:r1", "gg-finding")` has 2 beads, each `status == "open"`, `issue_type == "bug"`, `priority == 3`, `external_ref` equal to the printed URL; fake state has 2 issues with label `git-gud`, body containing `gg:r1`, the spec path and `round 1`. Run again → still 2 beads, still 2 issues, output lines identical.
   - `test_severity_priority(d)`: Critical → priority 0, Important → 1.
   - `test_no_github_remote(d)`: `git remote remove origin`; run → each line ends `bead only (no github.com origin remote)`; no `issue` calls in fake state.
   - `test_no_auth_then_relink(d)`: `gh.set(auth_ok=False)` → `bead only (gh not authenticated)`; then `gh.set(auth_ok=True)` and rerun → same bead ID, now linked, exactly 1 issue.
   - `test_issues_disabled(d)`: `gh.set(issues_enabled=False)` → `bead only (issues disabled or repo unreachable)`.
   - `test_redacts_secrets(d)`: text `token ghp_abcdefghijklmnop leaked` → issue body and bead description contain `[redacted]` and not `ghp_abc`.
   - `test_note_in_body(d)`: 4th column `judged invalid: X` appears under `**Coordinator note:**`.
   - `test_usage_error(d)`: 3 args → rc 2.
   - `test_last_line_without_newline(d)`: TSV of 2 findings with no trailing newline → 2 beads.
   - `test_crlf_lines(d)`: TSV with `\r\n` line ends → titles and notes carry no `\r`.
2. Run `python3 -m pytest -q tests/git-gud/test_file_findings.py` → fails (script missing).
3. Write the script above in both places; `chmod +x`.
4. Run again → all tests pass, including the Review Focus tests for this task.
5. Commit the three paths with subject `<bead-id>: file-findings.sh files unresolved findings as beads + issues`.

### Task 3: sync-findings.sh

**Files:** `skills-orca/git-gud/scripts/sync-findings.sh`, `skills-paseo/git-gud/scripts/sync-findings.sh`, `tests/git-gud/test_sync_findings.py`

**Interfaces — Consumes:** Task 1 fixtures and helpers. **Produces:** `sync-findings.sh <checkout>`; reconciles every bead with label `gg-finding` (all runs, all statuses) whose `external_ref` matches `github.com/.../issues/<n>`. Prints one line per change and a final line `sync-findings: <a> issues closed, <b> beads closed, <c> in sync, <d> not found`. Skip line `sync-findings: skipped (<reason>)`, exit 0. Exit 2 on usage or `bd list` failure.

Script (identical copy in paseo, `chmod +x`):

```bash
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
```

Steps:
1. Write `tests/git-gud/test_sync_findings.py` (parametrize over `ORCA`/`PASEO` where marked). Setup helper creates a bead with `bd create "<t>" -l gg-finding -l gg:r1 --silent` then `bd update <id> --external-ref <url>`, with `url = gh.add_issue(t, state)`.
   - `test_copies_identical`.
   - `test_closed_bead_closes_issue(d)`: bead closed with `bd close <id> --reason "Fixed in abc123 (gg:r1)"`, issue OPEN → after run issue CLOSED with comment `Fixed in abc123 (gg:r1)`; output contains `closed issue` and `1 issues closed`.
   - `test_closed_issue_closes_bead(d)`: bead open, issue CLOSED → bead `status == "closed"`, `close_reason == "Closed on GitHub: <url>"`.
   - `test_second_run_changes_nothing(d)`: after both cases above in one repo, run twice; second output ends `0 issues closed, 0 beads closed, 2 in sync, 0 not found` and fake state gets no new `issue close` call.
   - `test_missing_issue(d)`: `external_ref` `https://github.com/acme/widgets/issues/999` (not in fake) → bead stays open, output contains `not found on GitHub`, summary `1 not found`.
   - `test_ignores_non_finding_and_unlinked(d)`: bead without `gg-finding` label but closed with an open issue → issue stays OPEN; `gg-finding` bead without external_ref → no `issue view` call for it.
   - `test_skips_without_auth(d)`: `gh.set(auth_ok=False)` → rc 0, output `sync-findings: skipped (gh not authenticated)`.
   - `test_skips_without_remote(d)`: remove origin → `skipped (no github.com origin remote)`.
2. Run `python3 -m pytest -q tests/git-gud/test_sync_findings.py` → fails.
3. Write the scripts; `chmod +x`.
4. Run again → all tests pass, including the Review Focus tests for this task.
5. Commit the three paths: `<bead-id>: sync-findings.sh reconciles finding beads with issues`.

### Task 4: Skill prose in both hosts

**Files:** `skills-orca/git-gud/{final-review,finish,beads,spec,SKILL}.md`, `skills-paseo/git-gud/{final-review,finish,beads,spec,SKILL}.md`, `skills/verification-before-completion/SKILL.md`, `tests/git-gud/test_findings_text.py`

**Interfaces — Consumes:** script names and arguments from Tasks 2 and 3 (exactly as in their Produces). It does not run them.

Edits (apply to both hosts unless noted):

a. `final-review.md`, route bullet "Remaining or new Critical/Important findings after that re-review": insert at its start "file them under **Unresolved Findings** below, then " so it reads "...: file them under **Unresolved Findings** below, then report unresolved blockers and stop for the user. ..." In the Minor bullet, replace "Every other Minor finding becomes a report note." with "Every other Minor finding becomes a report note and is filed at finish under **Unresolved Findings**." Append this section at the end of the file, verbatim:

```markdown
## Unresolved Findings

A finding the run leaves unfixed becomes one open bead and one GitHub issue, so the follow-up is tracked in both. Unresolved means a Critical/Important finding still reported after the re-review, or a Minor finding outside the three capped fixes. A finding the re-review cleared, or one fixed under the Minor cap, is resolved: never file it. A finding you judge invalid is still filed, with your judgement as its note; the user closes it.

Write one line per unresolved finding to `$(git -C <P> rev-parse --absolute-git-dir)/gg-findings-$L.tsv` (inside the git dir, so never committed; in a linked worktree `<P>/.git` is a file): `severity<TAB>file:line<TAB>reviewer text verbatim<TAB>your note or empty`, severity `Critical`, `Important` or `Minor`. Replace any secret or `.env` value with `[redacted]`. Then run, with `<skill dir>` the directory holding this file:

    <skill dir>/scripts/file-findings.sh <P> "$L" <spec path> <review round> "$(git -C <P> rev-parse --absolute-git-dir)/gg-findings-$L.tsv"

It prints `<bead-id> -> <issue URL>` per finding, or `bead only (<reason>)` when the project has no GitHub origin, `gh` is not authenticated or issues are disabled. Put those lines in the summary. Rerunning is safe: it skips findings already filed and links any bead still missing its issue, so after a `FAILED` line rerun once and report what still fails. No unresolved findings: file nothing and say "no unresolved findings".

A filed finding that a later re-review clears (a resumed run) is closed in both places: `bd close <id> --reason "Fixed in <commit> (<run label>)"` and `gh issue close <url> --comment "Fixed in <commit> on <branch>, git-gud run <label>."`.
```

b. `finish.md`: insert this section between "## 3. Confirm the Target" and "## 4. Present the Menu", verbatim:

```markdown
## Before the Menu: Findings

Run these in P, in order, every time before the menu is shown (all three are safe to repeat), with `<skill dir>` the directory holding this file:

1. `<skill dir>/scripts/sync-findings.sh <P>`: closes the GitHub issue of every closed `gg-finding` bead and the bead of every closed issue, across all runs. Report the lines it prints.
2. For each bead under the spec's `## Resolves` whose finding the final review and re-review did not report again: `bd close <id> --reason "Fixed in <commit> (<run label>)"`, then `gh issue close <url> --comment "Fixed in <commit> on <branch>, git-gud run <label>."`, with `<commit>` the commit that fixed it. Skip the `gh` call when the bead has no issue URL. A finding still reported stays open in both; say so.
3. File this run's unresolved findings as `final-review.md` **Unresolved Findings** describes, and list each `<bead-id> -> <issue URL>` in the summary.
```

c. `beads.md` Done-check: replace `` `cd <P> && bd list -l "$L" --all -n 0 --json` `` with `` `cd <P> && bd list -l "$L" --exclude-label gg-finding --all -n 0 --json` `` and after the sentence "The run is done only when every bead in it is `closed`." add " Beads labelled `gg-finding` are follow-ups for unresolved findings, open by design; they never count."

d. `spec.md`, end of "## Look Before You Ask" paragraph, add a new paragraph:

```markdown
Then run `bd list -l gg-finding --status open -n 0 --json` in the project: these are findings earlier runs left unfixed. If the request touches one (same files or behaviour), tell the user. When it is in scope, list it in the spec under `## Resolves` as `<bead-id> <issue URL> — <finding>`; its fix is a requirement with its own test.
```

and in "## What the Spec Covers" add the bullet "- `## Resolves`: open findings this work fixes (only when there are any)" after "edge cases and failure inputs the build must handle".

e. `SKILL.md` hard rule "Every bead carries this run's unique label; ... done means every labelled bead is `closed` (`bd list -l "$L" --all -n 0 --json`)": change the command to `bd list -l "$L" --exclude-label gg-finding --all -n 0 --json` and add after it ", not counting `gg-finding` follow-ups". In section 5, replace "unresolved findings and blockers." with "unresolved findings (each `<bead-id> -> <issue URL>`, from `final-review.md` **Unresolved Findings**) and blockers. Any session can reconcile finding beads with their GitHub issues by running `scripts/sync-findings.sh <checkout>` from this skill's directory."

f. `skills/verification-before-completion/SKILL.md` line 33: command becomes `bd list -l "$L" --exclude-label gg-finding --all -n 0 --json`; append " `gg-finding` beads are open follow-ups and do not count."

Steps:
1. Write `tests/git-gud/test_findings_text.py`:

```python
import pathlib, re, pytest
ROOT = pathlib.Path(__file__).resolve().parents[2]
HOSTS = ["skills-orca", "skills-paseo"]

def section(path, title):
    t = (ROOT / path).read_text()
    m = re.search(rf"^## {re.escape(title)}\n.*?(?=^## |\Z)", t, re.S | re.M)
    assert m, f"{path}: no section {title}"
    return m.group(0)

def test_final_review_section_identical():
    a, b = (section(f"{h}/git-gud/final-review.md", "Unresolved Findings") for h in HOSTS)
    assert a == b and "scripts/file-findings.sh" in a and "rev-parse --absolute-git-dir)/gg-findings-$L.tsv" in a

def test_finish_section_identical_and_before_menu():
    a, b = (section(f"{h}/git-gud/finish.md", "Before the Menu: Findings") for h in HOSTS)
    assert a == b and "scripts/sync-findings.sh" in a and "## Resolves" in a
    for h in HOSTS:
        t = (ROOT / f"{h}/git-gud/finish.md").read_text()
        assert t.index("## 3. Confirm the Target") < t.index("## Before the Menu: Findings") < t.index("## 4. Present the Menu")

@pytest.mark.parametrize("h", HOSTS)
def test_routes_hook(h):
    t = (ROOT / f"{h}/git-gud/final-review.md").read_text()
    assert "file them under **Unresolved Findings** below, then report unresolved blockers" in t
    assert "is filed at finish under **Unresolved Findings**" in t

@pytest.mark.parametrize("p", [f"{h}/git-gud/{f}" for h in HOSTS for f in ("beads.md", "SKILL.md")] + ["skills/verification-before-completion/SKILL.md"])
def test_done_check_excludes_findings(p):
    lines = [l for l in (ROOT / p).read_text().splitlines()
             if "Done-check" in l or "done means" in l or "all beads in the run are done" in l]
    assert lines, f"{p}: no done-check line"
    assert all('bd list -l "$L" --exclude-label gg-finding --all -n 0 --json' in l for l in lines)
    assert not any('bd list -l "$L" --all -n 0 --json' in l for l in lines)  # heartbeat line keeps the old command

@pytest.mark.parametrize("h", HOSTS)
def test_spec_resolves(h):
    t = (ROOT / f"{h}/git-gud/spec.md").read_text()
    assert "bd list -l gg-finding --status open -n 0 --json" in t and "`## Resolves`" in t

@pytest.mark.parametrize("h", HOSTS)
def test_skill_summary_mentions_sync(h):
    t = (ROOT / f"{h}/git-gud/SKILL.md").read_text()
    assert "scripts/sync-findings.sh <checkout>" in t and "<bead-id> -> <issue URL>" in t

def test_spec_md_still_identical():
    assert (ROOT / "skills-orca/git-gud/spec.md").read_text() == (ROOT / "skills-paseo/git-gud/spec.md").read_text()
```

2. Run `python3 -m pytest -q tests/git-gud/test_findings_text.py` → fails.
3. Make edits a–f.
4. Run again → all pass (`14 passed`).
5. Commit the twelve paths with subject `<bead-id>: git-gud prose files and resolves findings (both hosts)`.

## Gates

- `full:` `cd <P> && python3 -m pytest -q tests/git-gud`
- Task 1: `python3 -m pytest -q tests/git-gud/test_fixture.py` | owns: tests/git-gud/fakegh.py, tests/git-gud/conftest.py, tests/git-gud/test_fixture.py
- Task 2: `python3 -m pytest -q tests/git-gud/test_file_findings.py` | owns: skills-orca/git-gud/scripts/file-findings.sh, skills-paseo/git-gud/scripts/file-findings.sh, tests/git-gud/test_file_findings.py
- Task 3: `python3 -m pytest -q tests/git-gud/test_sync_findings.py` | owns: skills-orca/git-gud/scripts/sync-findings.sh, skills-paseo/git-gud/scripts/sync-findings.sh, tests/git-gud/test_sync_findings.py
- Task 4: `python3 -m pytest -q tests/git-gud/test_findings_text.py` | owns: skills-orca/git-gud/final-review.md, skills-orca/git-gud/finish.md, skills-orca/git-gud/beads.md, skills-orca/git-gud/spec.md, skills-orca/git-gud/SKILL.md, skills-paseo/git-gud/final-review.md, skills-paseo/git-gud/finish.md, skills-paseo/git-gud/beads.md, skills-paseo/git-gud/spec.md, skills-paseo/git-gud/SKILL.md, skills/verification-before-completion/SKILL.md, tests/git-gud/test_findings_text.py

Dependencies: Tasks 2 and 3 are blocked by Task 1 (fixtures). Task 4 is independent. Tasks 2 and 3 own disjoint files and run in parallel.

## Coordinator Verification (spec criterion 8)

Before final review, the coordinator (not a worker) runs the existing LLM scenario harness on the scenarios whose files this change touches, candidate vs control, both hosts, and applies its documented pass rule (candidate total >= control total; read every FAIL reason):

```bash
cd <P>
mkdir -p tests/git-gud/out/control-orca tests/git-gud/out/control-paseo
for f in SKILL.md spec.md beads.md final-review.md finish.md plan-review.md routing.md workers.md; do
  git show main:skills-orca/git-gud/$f > tests/git-gud/out/control-orca/$f
  git show main:skills-paseo/git-gud/$f > tests/git-gud/out/control-paseo/$f
done
ONLY=S3-done,H3-done,S6-cap,S7-close,S9-rereview,T4-findings,H7-cleanup,C1-stuck-rows
python3 tests/git-gud/run.py gg-findings-control tests/git-gud/out/control-orca --only=$ONLY --reps=opus=2
python3 tests/git-gud/run.py gg-findings-cand skills-orca/git-gud --only=$ONLY --reps=opus=2
python3 tests/git-gud/run.py gg-findings-control-paseo tests/git-gud/out/control-paseo --only=$ONLY --reps=opus=2 --host=paseo
python3 tests/git-gud/run.py gg-findings-cand-paseo skills-paseo/git-gud --only=$ONLY --reps=opus=2 --host=paseo
```

Scenario IDs absent from the paseo set are skipped by the harness. `tests/git-gud/out/` is listed in `$(git rev-parse --git-common-dir)/info/exclude` and never committed. A candidate total below control is a blocker reported to the user.

## Review Focus

- A findings TSV line containing quotes, backticks, `$()` or a trailing CR: the script must not execute or break on it (Task 2: add a test line `Minor<TAB>a.py:1<TAB>uses $(rm -rf x) and "quotes"`; assert the title round-trips in the bead).
- `gh`/`bd` reading stdin inside the loop and eating later lines: both scripts read on fd 3 (covered by the two-line tests).
- Titles over 100 chars: two findings that differ only after char 100 collapse into one bead. Accepted; Task 2 adds a test that a 150-char text is cut to 100 and filed once.
- `sync-findings.sh` against an issue that `gh` cannot view for reasons other than not found (network): no state change (Task 3: fake returns exit 1 with `HTTP 502` for a configured number; assert bead unchanged and `gh error` line).
- Empty findings file: nothing created, exit 0 (Task 2 test).
