import filecmp, os, re
import pytest
from conftest import ORCA, PASEO, run, beads

D = pytest.mark.parametrize("d", [ORCA, PASEO])
URL = re.compile(r"-> https://github.com/acme/widgets/issues/\d+$")


def go(d, repo, tsv, label="gg:r1", spec="docs/spec.md"):
    return run(d / "file-findings.sh", repo, label, spec, 1, tsv, cwd=repo)


def tsv(tmp_path, content):
    p = tmp_path / "f.tsv"
    p.write_bytes(content.encode())
    return p


TWO = "Minor\ta.py:1\tfirst\nMinor\tb.py:2\tsecond\n"


def test_copies_identical():
    assert filecmp.cmp(ORCA / "file-findings.sh", PASEO / "file-findings.sh", shallow=False)
    assert os.access(ORCA / "file-findings.sh", os.X_OK) and os.access(PASEO / "file-findings.sh", os.X_OK)


@D
def test_files_two_minor_and_is_idempotent(d, repo, gh, tmp_path):
    t = tsv(tmp_path, TWO)
    r = go(d, repo, t)
    assert r.returncode == 0, r.stdout
    lines = r.stdout.strip().splitlines()
    assert len(lines) == 2 and all(URL.search(l) for l in lines)
    bs = beads(repo, "gg:r1", "gg-finding")
    assert len(bs) == 2
    urls = {l.split(" -> ")[1] for l in lines}
    for b in bs:
        assert b["status"] == "open" and b["issue_type"] == "bug" and b["priority"] == 3
        assert b["external_ref"] in urls
    iss = gh.state()["issues"]
    assert len(iss) == 2
    for i in iss.values():
        assert "git-gud" in i["labels"]
        assert "gg:r1" in i["body"] and "docs/spec.md" in i["body"] and "round 1" in i["body"]
    r2 = go(d, repo, t)
    assert r2.stdout == r.stdout or sorted(r2.stdout.splitlines()) == sorted(lines)
    assert len(beads(repo, "gg:r1", "gg-finding")) == 2
    assert len(gh.state()["issues"]) == 2


@D
def test_severity_priority(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, "Critical\ta:1\tx\nImportant\tb:2\ty\n"))
    pr = {b["title"].split(":")[0]: b["priority"] for b in beads(repo, "gg:r1")}
    assert pr == {"Critical": 0, "Important": 1}


@D
def test_no_github_remote(d, repo, gh, tmp_path):
    import subprocess
    subprocess.run(["git", "remote", "remove", "origin"], cwd=repo, check=True)
    r = go(d, repo, tsv(tmp_path, TWO))
    ls = r.stdout.strip().splitlines()
    assert len(ls) == 2 and all(l.endswith("bead only (no github.com origin remote)") for l in ls)
    assert not [c for c in gh.state()["calls"] if "issue" in c]


@D
def test_no_auth_then_relink(d, repo, gh, tmp_path):
    t = tsv(tmp_path, "Minor\ta:1\tx\n")
    gh.set(auth_ok=False)
    r = go(d, repo, t)
    assert "bead only (gh not authenticated)" in r.stdout
    bid = r.stdout.split()[0]
    gh.set(auth_ok=True)
    r2 = go(d, repo, t)
    assert r2.stdout.split()[0] == bid and URL.search(r2.stdout.strip())
    assert len(gh.state()["issues"]) == 1


@D
def test_issues_disabled(d, repo, gh, tmp_path):
    gh.set(issues_enabled=False)
    r = go(d, repo, tsv(tmp_path, "Minor\ta:1\tx\n"))
    assert "bead only (issues disabled or repo unreachable)" in r.stdout


@D
def test_redacts_secrets(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, "Minor\ta:1\ttoken ghp_abcdefghijklmnop leaked\n"))
    body = list(gh.state()["issues"].values())[0]["body"]
    assert "[redacted]" in body and "ghp_abc" not in body
    desc = beads(repo, "gg:r1")[0]["description"]
    assert "[redacted]" in desc and "ghp_abc" not in desc


@D
def test_redact_keeps_words(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, "Minor\ta:1\tthe task-scheduler leaks; key sk-abcdefghijkl\n"))
    body = list(gh.state()["issues"].values())[0]["body"]
    assert "task-scheduler" in body and "sk-abc" not in body


@D
def test_note_in_body(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, "Minor\ta:1\tx\tjudged invalid: X\n"))
    body = list(gh.state()["issues"].values())[0]["body"]
    assert "**Coordinator note:** judged invalid: X" in body


@D
def test_usage_error(d, repo):
    assert run(d / "file-findings.sh", repo, "l", "s", cwd=repo).returncode == 2


@D
def test_last_line_without_newline(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, TWO.rstrip("\n")))
    assert len(beads(repo, "gg:r1")) == 2


@D
def test_crlf_lines(d, repo, gh, tmp_path):
    go(d, repo, tsv(tmp_path, "Minor\ta:1\tx\tnote1\r\nMinor\tb:2\ty\tnote2\r\n"))
    for b in beads(repo, "gg:r1"):
        assert "\r" not in b["title"] and "\r" not in b["description"]
    for i in gh.state()["issues"].values():
        assert "\r" not in i["title"] and "\r" not in i["body"]
