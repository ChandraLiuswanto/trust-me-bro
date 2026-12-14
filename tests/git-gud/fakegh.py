#!/usr/bin/env python3
import json, os, sys

P = os.environ["FAKEGH_STATE"]
URL = "https://github.com/acme/widgets/issues/"


def load():
    if os.path.exists(P):
        return json.load(open(P))
    return {"issues": {}, "calls": [], "labels": [], "cfg": {}}


def save(s):
    json.dump(s, open(P, "w"))


def opt(a, name):
    return a[a.index(name) + 1]


def main():
    a = sys.argv[1:]
    s = load()
    s["calls"].append(a)
    cfg = s.setdefault("cfg", {})
    rc = 0
    if a[:2] == ["auth", "status"]:
        if not cfg.get("auth_ok", True):
            print("not logged in", file=sys.stderr)
            rc = 1
    elif a[:2] == ["repo", "view"]:
        print("true" if cfg.get("issues_enabled", True) else "false")
    elif a[:2] == ["label", "create"]:
        s["labels"].append(a[2])
    elif a[:2] == ["issue", "create"]:
        n = str(len(s["issues"]) + 1)
        s["issues"][n] = {"title": opt(a, "--title"), "body": opt(a, "--body"),
                          "labels": [opt(a, "--label")] if "--label" in a else [],
                          "state": "OPEN", "comments": []}
        print(URL + n)
    elif a[:2] == ["issue", "view"]:
        n = a[2].rstrip("/").split("/")[-1]
        if n in cfg.get("view_errors", {}):
            print(cfg["view_errors"][n], file=sys.stderr)
            rc = 1
        elif n not in s["issues"]:
            print(f"GraphQL: Could not resolve to an issue or pull request with the number of {n}.", file=sys.stderr)
            rc = 1
        else:
            print(s["issues"][n]["state"])
    elif a[:2] == ["issue", "close"]:
        n = a[2].rstrip("/").split("/")[-1]
        i = s["issues"].get(n)
        if i is None:
            print("not found", file=sys.stderr)
            rc = 1
        else:
            i["state"] = "CLOSED"
            if "--comment" in a:
                i["comments"].append(opt(a, "--comment"))
            print("✓ Closed issue")
    else:
        print(f"fakegh: unsupported {a}", file=sys.stderr)
        rc = 2
    save(s)
    sys.exit(rc)


main()
