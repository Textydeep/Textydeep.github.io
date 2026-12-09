#!/usr/bin/env python3
"""Rebuild (or verify) content/index.json from the individual content files.

The item files under content/categories/ and content/posts/ are the source of
truth. index.json is derived from them: it holds the profile, every category in
full, and a light stub of every post. Full post bodies stay in their own files
and are fetched only when a post is opened.

Usage:
    python3 tools/rebuild_index.py            # rewrite content/index.json
    python3 tools/rebuild_index.py --check    # verify only, never write
"""

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
CATEGORIES_DIR = CONTENT / "categories"
POSTS_DIR = CONTENT / "posts"
PROFILE_FILE = CONTENT / "profile.json"
INDEX_FILE = CONTENT / "index.json"

# Fields copied from a full post into its lightweight stub in index.json.
STUB_FIELDS = ("id", "title", "subtitle", "date", "place", "categories", "tags", "order")


def load_json(path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def read_items(directory):
    items = {}
    problems = []
    for path in sorted(directory.glob("*.json")):
        try:
            item = load_json(path)
        except json.JSONDecodeError as error:
            problems.append(f"{path.relative_to(ROOT)}: not valid JSON ({error})")
            continue
        item_id = item.get("id")
        if not item_id:
            problems.append(f"{path.relative_to(ROOT)}: missing an 'id' field")
            continue
        if item_id != path.stem:
            problems.append(
                f"{path.relative_to(ROOT)}: id '{item_id}' does not match the file name"
            )
            continue
        if item_id in items:
            problems.append(f"{path.relative_to(ROOT)}: duplicate id '{item_id}'")
            continue
        items[item_id] = item
    return items, problems


def find_cycle(categories):
    """Return the first loop found in the category links, or None."""
    UNVISITED, IN_PROGRESS, DONE = 0, 1, 2
    state = {key: UNVISITED for key in categories}

    def walk(node, trail):
        state[node] = IN_PROGRESS
        trail.append(node)
        for target in categories[node].get("links", []):
            if target not in categories:
                continue
            if state[target] == IN_PROGRESS:
                return trail[trail.index(target):] + [target]
            if state[target] == UNVISITED:
                found = walk(target, trail)
                if found:
                    return found
        trail.pop()
        state[node] = DONE
        return None

    for key in categories:
        if state[key] == UNVISITED:
            found = walk(key, [])
            if found:
                return found
    return None


def validate(categories, posts):
    problems = []

    for key, category in categories.items():
        for field in ("title", "blurb"):
            if not category.get(field):
                problems.append(f"category '{key}': missing '{field}'")
        for target in category.get("links", []):
            if target not in categories:
                problems.append(f"category '{key}': links to unknown category '{target}'")
        for pin in post_pins(category):
            if pin not in posts:
                problems.append(f"category '{key}': pins unknown post '{pin}'")
        for pin in category.get("pinnedLinks", []):
            if pin not in category.get("links", []):
                problems.append(
                    f"category '{key}': pins '{pin}', which is not inside it")
        if target_missing := [p for p in category.get("posts", []) if p not in posts]:
            problems.append(
                f"category '{key}': lists unknown posts {sorted(target_missing)}"
            )
        for position, item in enumerate(category.get("images", [])):
            for field in ("src", "thumb", "w", "h"):
                if not item.get(field):
                    problems.append(
                        f"category '{key}' image {position + 1}: missing '{field}'"
                    )

    for key, post in posts.items():
        if not post.get("title"):
            problems.append(f"post '{key}': missing 'title'")
        if not post.get("categories"):
            problems.append(f"post '{key}': belongs to no category")
        for parent in post.get("categories", []):
            if parent not in categories:
                problems.append(f"post '{key}': unknown category '{parent}'")
        for position, item in enumerate(post.get("media", [])):
            for field in ("src", "thumb", "w", "h"):
                if not item.get(field):
                    problems.append(f"post '{key}' image {position + 1}: missing '{field}'")

    cycle = find_cycle(categories)
    if cycle:
        problems.append("category links form a loop: " + " -> ".join(cycle))

    return problems


def post_pins(category):
    """The pinned posts, whichever way the file says it.

    'pinnedPosts' is a list. Files written before there could be several have
    a single 'pinnedPost' instead, which still counts.
    """
    pins = category.get("pinnedPosts") or []
    if not pins and category.get("pinnedPost"):
        pins = [category["pinnedPost"]]
    return list(dict.fromkeys(pins))


def newest_dates(categories, posts):
    """The date of the newest post in each category or anywhere beneath it.

    "" where there are no dated posts at all. ISO dates sort correctly as
    plain text, so nothing is parsed.
    """
    own = {}
    for post in posts.values():
        date = post.get("date") or ""
        for parent in post.get("categories", []):
            if date > own.get(parent, ""):
                own[parent] = date

    def walk(key, seen):
        if key in seen or key not in categories:
            return ""
        seen.add(key)
        best = own.get(key, "")
        for child in categories[key].get("links", []):
            best = max(best, walk(child, seen))
        return best

    return {key: walk(key, set()) for key in categories}


def ordered_links(category, categories, newest):
    """The order a category's sub-categories are shown in.

    Pinned ones first, as pinned; then whichever was added to most recently;
    then the empty ones, by name. The phone app follows the same rule
    (Graph.orderedLinks), and the two must agree.
    """
    links = list(dict.fromkeys(category.get("links", [])))
    pinned = [key for key in dict.fromkeys(category.get("pinnedLinks", []))
              if key in links]
    rest = [key for key in links if key not in pinned]
    rest.sort(key=lambda key: (categories.get(key, {}).get("title", ""), key))
    # Stable, so the names above still decide between equal dates.
    rest.sort(key=lambda key: newest.get(key, ""), reverse=True)
    return pinned + rest


def build_index(profile, categories, posts):
    """Assemble index.json.

    'posts' on each category is rebuilt from what the posts themselves claim, so
    the two directions can never disagree. Roots are the categories nothing
    links to.

    Both 'posts' and 'links' come out in the order they are shown: pinned
    first, then newest first. The site draws them as it finds them. A
    category's own file keeps 'links' as it was written.
    """
    linked_from = {key: [] for key in categories}
    for key, category in categories.items():
        for target in category.get("links", []):
            if target in linked_from:
                linked_from[target].append(key)

    held_posts = {key: [] for key in categories}
    for key, post in posts.items():
        for parent in post.get("categories", []):
            if parent in held_posts:
                held_posts[parent].append(key)

    def post_sort_key(post_id):
        post = posts[post_id]
        # Newest first, with an explicit order winning ties.
        return (-post.get("order", 0), post.get("date") or "", post_id)

    newest = newest_dates(categories, posts)

    out_categories = {}
    for key in sorted(categories):
        category = dict(categories[key])
        ordered = sorted(held_posts[key], key=post_sort_key, reverse=True)
        pinned = [pin for pin in post_pins(category) if pin in ordered]
        category["posts"] = pinned + [p for p in ordered if p not in pinned]
        category["links"] = ordered_links(category, categories, newest)
        category["pinnedPosts"] = post_pins(category)
        category.setdefault("pinnedLinks", [])
        category.pop("pinnedPost", None)
        category["linkedFrom"] = sorted(linked_from[key])
        out_categories[key] = category

    out_posts = {}
    for key in sorted(posts):
        post = posts[key]
        stub = {field: post[field] for field in STUB_FIELDS if field in post}
        first = (post.get("media") or [{}])[0]
        stub["thumb"] = first.get("thumb")
        stub["lqip"] = first.get("lqip")
        stub["mediaCount"] = len(post.get("media") or [])
        out_posts[key] = stub

    roots = sorted(
        (key for key in categories if not linked_from[key]),
        key=lambda key: (categories[key].get("order", 0), categories[key].get("title", "")),
    )

    return {
        "version": 1,
        "profile": profile,
        "roots": roots,
        "categories": out_categories,
        "posts": out_posts,
    }


def main():
    check_only = "--check" in sys.argv

    if not PROFILE_FILE.exists():
        print(f"error: {PROFILE_FILE.relative_to(ROOT)} is missing", file=sys.stderr)
        return 1
    profile = load_json(PROFILE_FILE)

    categories, category_problems = read_items(CATEGORIES_DIR)
    posts, post_problems = read_items(POSTS_DIR)
    problems = category_problems + post_problems + validate(categories, posts)

    if problems:
        print("Content problems found:\n", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        return 1

    index = build_index(profile, categories, posts)
    rendered = json.dumps(index, indent=2, ensure_ascii=False) + "\n"

    if check_only:
        # Compared as parsed data rather than as text. The phone app rebuilds
        # this same file in Kotlin, and no two languages agree on key order and
        # spacing; insisting on identical bytes would fail every push from the
        # phone while catching nothing real.
        if not INDEX_FILE.exists():
            print("error: content/index.json is missing.\n"
                  "       Run: python3 tools/rebuild_index.py", file=sys.stderr)
            return 1
        try:
            current = load_json(INDEX_FILE)
        except json.JSONDecodeError as error:
            print(f"error: content/index.json is not valid JSON ({error})",
                  file=sys.stderr)
            return 1
        if current != index:
            print(
                "error: content/index.json does not match the content files.\n"
                "       Run: python3 tools/rebuild_index.py",
                file=sys.stderr,
            )
            return 1
        print(f"content/index.json is up to date "
              f"({len(categories)} categories, {len(posts)} posts).")
        return 0

    INDEX_FILE.write_text(rendered, encoding="utf-8")
    print(f"Wrote {INDEX_FILE.relative_to(ROOT)} "
          f"({len(categories)} categories, {len(posts)} posts).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
