import subprocess, pytest
from conftest import ORCA, PASEO, run, bd, beads

D = pytest.mark.parametrize("d", [ORCA, PASEO], ids=["orca", "paseo"])


def mk(repo, gh, t, state, status="open", labels=("gg-finding", "gg:r1"), ref=True, reason="Fixed in abc123 (gg:r1)"):
    a = ["create", t, "--silent"]
    for l in labels:
        a += ["-l", l]
    bid = bd(repo, *a).strip()
    url = gh.add_issue(t, state)
    if ref:
        bd(repo, "update", bid, "--external-ref", url)
    if status == "closed":
        bd(repo, "close", bid, "--reason", reason)
    return bid, url


def bead(repo, bid):
    return next(b for b in beads(repo) if b["id"] == bid)


def test_copies_identical():
    assert (ORCA / "sync-findings.sh").read_bytes() == (PASEO / "sync-findings.sh").read_bytes()


@D
def test_closed_bead_closes_issue(d, repo, gh):
    mk(repo, gh, "a", "OPEN", "closed")
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.returncode == 0, r.stdout
    assert gh.state()["issues"]["1"]["state"] == "CLOSED"
    assert gh.state()["issues"]["1"]["comments"] == ["Fixed in abc123 (gg:r1)"]
    assert "closed issue" in r.stdout and "1 issues closed" in r.stdout


@D
def test_closed_issue_closes_bead(d, repo, gh):
    bid, url = mk(repo, gh, "a", "CLOSED")
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.returncode == 0, r.stdout
    b = bead(repo, bid)
    assert b["status"] == "closed" and b["close_reason"] == f"Closed on GitHub: {url}"


@D
def test_second_run_changes_nothing(d, repo, gh):
    mk(repo, gh, "a", "OPEN", "closed")
    mk(repo, gh, "b", "CLOSED")
    run(d / "sync-findings.sh", repo, cwd=repo)
    n = sum(1 for c in gh.state()["calls"] if c[:2] == ["issue", "close"])
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.stdout.strip().endswith("0 issues closed, 0 beads closed, 2 in sync, 0 not found"), r.stdout
    assert sum(1 for c in gh.state()["calls"] if c[:2] == ["issue", "close"]) == n


@D
def test_missing_issue(d, repo, gh):
    bid = bd(repo, "create", "a", "-l", "gg-finding", "--silent").strip()
    bd(repo, "update", bid, "--external-ref", "https://github.com/acme/widgets/issues/999")
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert "not found on GitHub" in r.stdout and "1 not found" in r.stdout
    assert bead(repo, bid)["status"] == "open"


@D
def test_ignores_non_finding_and_unlinked(d, repo, gh):
    mk(repo, gh, "x", "OPEN", "closed", labels=("other",))
    mk(repo, gh, "y", "OPEN", ref=False)
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.returncode == 0, r.stdout
    assert gh.state()["issues"]["1"]["state"] == "OPEN"
    assert not [c for c in gh.state()["calls"] if c[:2] == ["issue", "view"]]


@D
def test_skips_without_auth(d, repo, gh):
    gh.set(auth_ok=False)
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.returncode == 0 and r.stdout.strip() == "sync-findings: skipped (gh not authenticated)"


@D
def test_skips_without_remote(d, repo, gh):
    subprocess.run(["git", "remote", "remove", "origin"], cwd=repo, check=True)
    r = run(d / "sync-findings.sh", repo, cwd=repo)
    assert r.returncode == 0 and "skipped (no github.com origin remote)" in r.stdout
