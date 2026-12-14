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
    assert not any('bd list -l "$L" --all -n 0 --json' in l for l in lines)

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
