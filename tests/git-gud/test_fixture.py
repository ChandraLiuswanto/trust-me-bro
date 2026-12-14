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
