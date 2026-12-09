#!/usr/bin/env python3
"""Check that every image a post points at is actually in the repository.

A post whose photo is missing looks broken on the live site but is invisible in
the JSON, so this runs on every push.
"""

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main():
    problems = []
    checked = 0

    profile = json.loads((ROOT / "content" / "profile.json").read_text(encoding="utf-8"))
    for path in [profile.get("photo")]:
        if path:
            checked += 1
            if not (ROOT / path.lstrip("/")).exists():
                problems.append(f"profile photo is missing: {path}")

    for post_file in sorted((ROOT / "content" / "posts").glob("*.json")):
        post = json.loads(post_file.read_text(encoding="utf-8"))
        for position, item in enumerate(post.get("media", []), start=1):
            for field in ("src", "thumb"):
                reference = item.get(field)
                if not reference:
                    problems.append(f"{post['id']} image {position}: no '{field}'")
                    continue
                checked += 1
                if not (ROOT / reference.lstrip("/")).exists():
                    problems.append(f"{post['id']} image {position}: {reference} is missing")

    for category_file in sorted((ROOT / "content" / "categories").glob("*.json")):
        category = json.loads(category_file.read_text(encoding="utf-8"))
        for position, item in enumerate(category.get("images", []), start=1):
            for field in ("src", "thumb"):
                reference = item.get(field)
                if not reference:
                    problems.append(f"{category['id']} image {position}: no '{field}'")
                    continue
                checked += 1
                if not (ROOT / reference.lstrip("/")).exists():
                    problems.append(f"{category['id']} image {position}: {reference} is missing")

    if problems:
        print("Missing files:\n", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        return 1

    print(f"All {checked} referenced files are present.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
