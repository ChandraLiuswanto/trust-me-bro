import json, os, pathlib, subprocess, sys
import pytest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ORCA = ROOT / "skills-orca" / "git-gud" / "scripts"
PASEO = ROOT / "skills-paseo" / "git-gud" / "scripts"
FAKEGH = HERE / "fakegh.py"


def run(script, *args, cwd):
    return subprocess.run([str(script), *map(str, args)], cwd=cwd, text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          stdin=subprocess.DEVNULL)


def bd(repo, *args):
    r = subprocess.run(["bd", *args], cwd=repo, text=True, capture_output=True,
                       stdin=subprocess.DEVNULL)
    assert r.returncode == 0, r.stdout + r.stderr
    return r.stdout


def beads(repo, *labels):
    a = ["list"]
    for l in labels:
        a += ["-l", l]
    a += ["--all", "-n", "0", "--json"]
    return json.loads(bd(repo, *a) or "[]")


@pytest.fixture
def repo(tmp_path):
    r = tmp_path / "repo"
    r.mkdir()
    for c in (["git", "init", "-q"], ["git", "config", "user.email", "t@t"],
              ["git", "config", "user.name", "t"],
              ["git", "remote", "add", "origin", "https://github.com/acme/widgets.git"],
              ["git", "commit", "-q", "--allow-empty", "-m", "init"],
              ["bd", "init", "-p", "t", "--non-interactive"]):
        subprocess.run(c, cwd=r, check=True, capture_output=True, stdin=subprocess.DEVNULL)
    return r


class FakeGH:
    def __init__(self, path):
        self.path = path

    def state(self):
        return json.loads(self.path.read_text())

    def _update(self, f):
        s = self.state() if self.path.exists() else {"issues": {}, "calls": [], "labels": [], "cfg": {}}
        f(s)
        self.path.write_text(json.dumps(s))

    def set(self, auth_ok=True, issues_enabled=True, view_errors=None):
        self._update(lambda s: s["cfg"].update(
            auth_ok=auth_ok, issues_enabled=issues_enabled,
            view_errors={str(k): v for k, v in (view_errors or {}).items()}))

    def add_issue(self, title, state="OPEN"):
        out = {}

        def f(s):
            n = str(len(s["issues"]) + 1)
            s["issues"][n] = {"title": title, "body": "", "labels": [], "state": state, "comments": []}
            out["u"] = f"https://github.com/acme/widgets/issues/{n}"
        self._update(f)
        return out["u"]


@pytest.fixture
def gh(tmp_path, monkeypatch):
    b = tmp_path / "bin"
    b.mkdir()
    w = b / "gh"
    w.write_text(f'#!/bin/sh\nexec python3 {FAKEGH} "$@"\n')
    w.chmod(0o755)
    st = tmp_path / "gh.json"
    monkeypatch.setenv("PATH", f"{b}{os.pathsep}{os.environ['PATH']}")
    monkeypatch.setenv("FAKEGH_STATE", str(st))
    g = FakeGH(st)
    g.set()
    return g
