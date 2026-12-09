#!/usr/bin/env python3
"""Checks the order things are listed in: pins first, then newest first.

The rule lives in tools/rebuild_index.py, and the phone app follows the same
one (its BrowseTest has the same cases). No browser and no server needed.

    python3 tools/devtools/order_check.py

Every line should start with "ok"; the last line is the tally.
"""

import importlib.util
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
spec = importlib.util.spec_from_file_location(
    "rebuild_index", ROOT / "tools" / "rebuild_index.py")
rebuild = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rebuild)

passed = failed = 0


def check(label, actual, expected):
    global passed, failed
    if actual == expected:
        passed += 1
        print(f"ok   {label}")
    else:
        failed += 1
        print(f"FAIL {label}\n  got:  {actual}\n  want: {expected}")


def category(key, *links, **extra):
    return {"id": key, "title": key.capitalize(), "blurb": "x",
            "links": list(links), **extra}


def post(key, date, *categories, order=0):
    return {"id": key, "title": key, "date": date,
            "categories": list(categories), "order": order}


def index(categories, posts):
    return rebuild.build_index(
        {}, {c["id"]: c for c in categories}, {p["id"]: p for p in posts})


tree = [
    category("top", "research", "alps", "knitting", "conferences"),
    category("research"), category("conferences"), category("knitting"),
    category("alps", "peaks"), category("peaks"),
]
posts = [
    post("a", "2024-03-01", "research"),
    post("b", "2026-02-01", "peaks"),       # two levels below alps
    post("c", "2020-01-01", "alps"),
]

built = index(tree, posts)["categories"]
check("sub-categories follow the newest post inside them, at any depth",
      built["top"]["links"], ["alps", "research", "conferences", "knitting"])
check("empty ones come last, by name",
      built["top"]["links"][-2:], ["conferences", "knitting"])

pinned = [dict(tree[0], pinnedLinks=["knitting", "conferences"])] + tree[1:]
check("pinned sub-categories come first, as pinned",
      index(pinned, posts)["categories"]["top"]["links"],
      ["knitting", "conferences", "alps", "research"])

many = [post("old", "2020-01-01", "research"), post("mid", "2023-01-01", "research"),
        post("new", "2026-01-01", "research"),
        post("held-back", "2026-06-01", "research", order=1)]
check("posts are newest first, an explicit order last",
      index(tree, many)["categories"]["research"]["posts"],
      ["new", "mid", "old", "held-back"])

pins = [dict(c, pinnedPosts=["old", "mid"]) if c["id"] == "research" else c for c in tree]
check("several posts can be pinned, and keep their pinned order",
      index(pins, many)["categories"]["research"]["posts"],
      ["old", "mid", "new", "held-back"])

legacy = [dict(c, pinnedPost="old") if c["id"] == "research" else c for c in tree]
out = index(legacy, many)["categories"]["research"]
check("a single old-style pin still counts", out["posts"][0], "old")
check("and is written the new way", (out["pinnedPosts"], "pinnedPost" in out),
      (["old"], False))

loop = [category("a", "b"), category("b", "a")]
check("a loop in the links does not hang the walk",
      rebuild.newest_dates({c["id"]: c for c in loop},
                           {"p": post("p", "2026-01-01", "b")})["a"], "2026-01-01")

bad = {c["id"]: c for c in [dict(tree[0], pinnedLinks=["peaks"], pinnedPosts=["nope"])] + tree[1:]}
problems = rebuild.validate(bad, {})
check("a pin on something not inside is reported",
      any("pins 'peaks'" in p for p in problems), True)
check("a pin on a post that does not exist is reported",
      any("pins unknown post 'nope'" in p for p in problems), True)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
