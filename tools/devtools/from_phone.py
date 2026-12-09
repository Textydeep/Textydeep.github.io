#!/usr/bin/env python3
"""Bring what is on the phone into the website — a preview copy, or for real.

The app writes every edit to a local database before it pushes. This reads that
database straight off the device over USB and turns it into the same files a
push would produce — no GitHub involved, nothing sent anywhere.

By default it lands in a throwaway copy, so you can look before anything real
changes. --apply writes directly into this repository instead: that's the one
command to run after editing on the phone, whenever you're ready for it to
count. Since there's no git history here yet to undo a mistake with, --apply
backs up whatever content/categories and content/posts held beforehand into
.phone-sync-backups/<timestamp>/ first.

Only works on a debug build, which is what `./gradlew installDebug` produces.

    python3 tools/devtools/from_phone.py            # build the preview copy
    python3 tools/devtools/from_phone.py --serve    # and serve it on 8124
    python3 tools/devtools/from_phone.py --apply    # write it into the real site
"""

import json
import pathlib
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
PACKAGE = "com.deepayan.allofme"
ADB = pathlib.Path.home() / "Library/Android/sdk/platform-tools/adb"
APPLY = "--apply" in sys.argv
STAGING = ROOT if APPLY else ROOT.parent / "All of me Website (from phone)"
BACKUPS = ROOT / ".phone-sync-backups"
PORT = 8124


def adb(*args, binary=False):
    result = subprocess.run([str(ADB), *args], capture_output=True)
    if result.returncode != 0:
        raise SystemExit(f"adb {' '.join(args)} failed:\n"
                         f"{result.stderr.decode(errors='replace')}")
    return result.stdout if binary else result.stdout.decode(errors="replace")


def pull_private(remote: str, local: pathlib.Path):
    """Reads a file the app owns. `run-as` is what makes that allowed."""
    data = adb("exec-out", "run-as", PACKAGE, "cat", remote, binary=True)
    local.parent.mkdir(parents=True, exist_ok=True)
    local.write_bytes(data)


def list_private(remote: str):
    out = adb("shell", "run-as", PACKAGE, "ls", remote)
    return [line.strip() for line in out.splitlines() if line.strip()]


def load_rows(db: pathlib.Path):
    connection = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    try:
        def table(name):
            try:
                return [dict(row) for row in connection.execute(f"SELECT * FROM {name}")]
            except sqlite3.Error:
                return []
        return table("categories"), table("posts"), table("profile")
    finally:
        connection.close()


def parse(value, fallback):
    try:
        return json.loads(value) if value else fallback
    except (TypeError, json.JSONDecodeError):
        return fallback


def main():
    if not ADB.exists():
        raise SystemExit(f"No adb at {ADB}")

    devices = [line for line in adb("devices").splitlines()[1:] if "\tdevice" in line]
    if not devices:
        raise SystemExit("No phone connected, or USB debugging is off.")

    print("Reading the app's database off the phone…")
    with tempfile.TemporaryDirectory() as work:
        work = pathlib.Path(work)
        for name in ("allofme.db", "allofme.db-wal", "allofme.db-shm"):
            try:
                pull_private(f"databases/{name}", work / name)
            except SystemExit:
                if name == "allofme.db":
                    raise SystemExit(
                        "The app has no database yet. Open it on the phone first."
                    )
        categories, posts, profile = load_rows(work / "allofme.db")

    print(f"  {len(categories)} categories, {len(posts)} posts")
    if not posts and not categories:
        raise SystemExit("Nothing written on the phone yet.")

    if APPLY:
        # No git history to fall back on here, so the current content gets a
        # copy of its own before anything is replaced.
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup = BACKUPS / stamp
        for folder in ("categories", "posts"):
            source = ROOT / "content" / folder
            if source.exists():
                shutil.copytree(source, backup / folder)
        print(f"Backed up the current content to {backup.relative_to(ROOT)}")
    else:
        # A throwaway copy, so the real content is never touched.
        if STAGING.exists():
            shutil.rmtree(STAGING)
        shutil.copytree(
            ROOT, STAGING,
            ignore=shutil.ignore_patterns(".git", "__pycache__", "shot", "*.pyc",
                                           ".phone-sync-backups"),
        )
        print(f"Copied the site to {STAGING.name}")

    # Everything the phone knows replaces the copy's content outright, which is
    # what the repository would look like after a push.
    for folder in ("categories", "posts"):
        target = STAGING / "content" / folder
        shutil.rmtree(target, ignore_errors=True)
        target.mkdir(parents=True)

    photos = 0
    for row in categories:
        images = parse(row["images"], []) if "images" in row.keys() else []
        # A phone still on the older app has one pinned post and no lists.
        columns = row.keys()
        pinned_posts = parse(row["pinnedPosts"], []) if "pinnedPosts" in columns else []
        if not pinned_posts and row["pinnedPost"]:
            pinned_posts = [row["pinnedPost"]]
        pinned_links = parse(row["pinnedLinks"], []) if "pinnedLinks" in columns else []
        record = {
            "id": row["id"], "title": row["title"], "blurb": row["blurb"],
            "links": parse(row["links"], []), "posts": [],
            "order": row["order"],
            "pinnedPosts": pinned_posts, "pinnedLinks": pinned_links,
            "images": images,
            "createdAt": row["createdAt"], "updatedAt": row["updatedAt"],
        }
        (STAGING / "content" / "categories" / f"{row['id']}.json").write_text(
            json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        # A category written on the phone still has its pictures there.
        try:
            names = list_private(f"files/drafts/categories/{row['id']}")
        except SystemExit:
            names = []
        if names:
            folder = STAGING / "media" / "categories" / row["id"]
            folder.mkdir(parents=True, exist_ok=True)
            for name in names:
                pull_private(f"files/drafts/categories/{row['id']}/{name}", folder / name)
                photos += 1
    for row in posts:
        media = parse(row["media"], [])
        record = {
            "id": row["id"], "title": row["title"], "subtitle": row["subtitle"],
            "date": row["date"], "place": row["place"],
            "categories": parse(row["categories"], []),
            "tags": parse(row["tags"], []), "body": row["body"], "media": media,
            "order": row["order"],
            "createdAt": row["createdAt"], "updatedAt": row["updatedAt"],
        }
        (STAGING / "content" / "posts" / f"{row['id']}.json").write_text(
            json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        # A post written on the phone still has its photographs there.
        try:
            names = list_private(f"files/drafts/posts/{row['id']}")
        except SystemExit:
            names = []
        if names:
            folder = STAGING / "media" / "posts" / row["id"]
            folder.mkdir(parents=True, exist_ok=True)
            for name in names:
                pull_private(f"files/drafts/posts/{row['id']}/{name}", folder / name)
                photos += 1

    # The phone's copy of the profile can lack fields the site depends on (the
    # SEO text, say), so it is laid over the site's own copy, never swapped in.
    # For real, that only happens when the profile was edited on the phone.
    if profile and (not APPLY or profile[0].get("dirty")):
        target = STAGING / "content" / "profile.json"
        merged = json.loads(target.read_text(encoding="utf-8")) if target.exists() else {}
        if APPLY:
            shutil.copy2(target, backup / "profile.json")
        merged.update(parse(profile[0]["json"], {}))
        target.write_text(
            json.dumps(merged, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        try:
            names = list_private("files/drafts/profile/me")
        except SystemExit:
            names = []
        for name in names:
            pull_private(f"files/drafts/profile/me/{name}",
                         STAGING / "media" / "profile" / "me" / name)
            photos += 1

    print(f"  {photos} photographs pulled across")

    rebuild = subprocess.run(
        ["python3", "tools/rebuild_index.py"], cwd=STAGING,
        capture_output=True, text=True)
    print(rebuild.stdout.strip() or rebuild.stderr.strip())
    if rebuild.returncode != 0:
        raise SystemExit("The content from the phone would not build an index.")

    check = subprocess.run(
        ["python3", "tools/check_media.py"], cwd=STAGING,
        capture_output=True, text=True)
    print(check.stdout.strip() or check.stderr.strip())

    if APPLY:
        print("\nApplied. If a dev server is already running from this folder, "
              "just refresh the browser — nothing was sent to GitHub.")
    else:
        print(f"\nReady. Serve it with:\n  cd '{STAGING}' && python3 -m http.server {PORT}")
        if "--serve" in sys.argv:
            print(f"\nServing on http://localhost:{PORT} — Ctrl-C to stop.")
            subprocess.run(["python3", "-m", "http.server", str(PORT)], cwd=STAGING)


if __name__ == "__main__":
    main()
