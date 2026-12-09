#!/usr/bin/env python3
"""Load this site's content onto the phone, without going through GitHub.

The app normally fills itself by pulling the published repository. Until that
exists, this does the same job over USB: it writes the categories, posts and
profile straight into the app's database, and copies the photographs into the
app's own storage so they show up in the feed.

Everything loaded this way is marked as already published, so none of it is
queued to be pushed. Only what you write on the phone afterwards will be.

Only works on a debug build.

    python3 tools/devtools/to_phone.py              # content and photographs
    python3 tools/devtools/to_phone.py --no-media   # content only, much faster
"""

import base64
import json
import pathlib
import shutil
import sqlite3
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
PACKAGE = "com.deepayan.allofme"
ADB = pathlib.Path.home() / "Library/Android/sdk/platform-tools/adb"


def adb(*args, binary=False, stdin=None, check=True):
    result = subprocess.run([str(ADB), *args], capture_output=True, input=stdin)
    if check and result.returncode != 0:
        raise SystemExit(f"adb {' '.join(args)} failed:\n"
                         f"{result.stderr.decode(errors='replace')}")
    return result.stdout if binary else result.stdout.decode(errors="replace")


def write_private(remote: str, data: bytes):
    """Writes a file into the app's own storage, which only `run-as` may do.

    The whole command goes as one string. Passed as separate arguments, the
    redirect is swallowed by the shell on the phone before `run-as` ever sees
    it, and the file lands nowhere.
    """
    folder = remote.rsplit("/", 1)[0]
    adb("shell", f"run-as {PACKAGE} mkdir -p '{folder}'", check=False)
    # Sent as base64 so no byte of a photograph is mangled on the way.
    adb("shell", f"run-as {PACKAGE} sh -c \"base64 -d > '{remote}'\"",
        stdin=base64.b64encode(data))


def main():
    with_media = "--no-media" not in sys.argv
    if not ADB.exists():
        raise SystemExit(f"No adb at {ADB}")
    if not [line for line in adb("devices").splitlines()[1:] if "\tdevice" in line]:
        raise SystemExit("No phone connected, or USB debugging is off.")

    categories = sorted((ROOT / "content" / "categories").glob("*.json"))
    posts = sorted((ROOT / "content" / "posts").glob("*.json"))
    profile = (ROOT / "content" / "profile.json")
    if not categories:
        raise SystemExit("No content here to load.")

    print(f"Loading {len(categories)} categories and {len(posts)} posts…")

    # The app must not be running, or it will be holding the database open.
    adb("shell", "am", "force-stop", PACKAGE)

    with tempfile.TemporaryDirectory() as work:
        work = pathlib.Path(work)
        local = work / "allofme.db"
        for name in ("allofme.db", "allofme.db-wal", "allofme.db-shm"):
            data = adb("exec-out", "run-as", PACKAGE, "cat", f"databases/{name}",
                       binary=True, check=False)
            if data:
                (work / name).write_bytes(data)
        if not local.exists():
            raise SystemExit("The app has no database yet. Open it on the phone once.")

        connection = sqlite3.connect(local)
        try:
            # Everything from here is already in the repository as far as the
            # app is concerned, so nothing gets queued to push.
            connection.execute("DELETE FROM categories WHERE dirty = 0 AND draft = 0")
            connection.execute("DELETE FROM posts WHERE dirty = 0 AND draft = 0")

            kept_categories = {r[0] for r in connection.execute(
                "SELECT id FROM categories")}
            kept_posts = {r[0] for r in connection.execute("SELECT id FROM posts")}

            # The app's table gained two columns for pins. A phone still on
            # the older app does not have them, and takes one pin at most.
            columns = {r[1] for r in connection.execute("PRAGMA table_info(categories)")}
            lists = "pinnedPosts" in columns

            loaded_categories = []
            for path in categories:
                item = json.loads(path.read_text(encoding="utf-8"))
                if item["id"] in kept_categories:
                    continue
                pins = item.get("pinnedPosts") or (
                    [item["pinnedPost"]] if item.get("pinnedPost") else [])
                connection.execute(
                    "INSERT INTO categories (id, title, blurb, color, icon, links,"
                    " `order`, pinnedPost, images, createdAt, updatedAt, dirty, draft)"
                    " VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0)",
                    # The app's table still has colour and icon columns;
                    # categories no longer carry either, so they stay empty.
                    (item["id"], item["title"], item["blurb"], "",
                     "", json.dumps(item.get("links", [])),
                     item.get("order", 0), None if lists else (pins or [None])[0],
                     json.dumps(item.get("images", [])),
                     item.get("createdAt", ""), item.get("updatedAt", "")),
                )
                if lists:
                    connection.execute(
                        "UPDATE categories SET pinnedPosts = ?, pinnedLinks = ? WHERE id = ?",
                        (json.dumps(pins), json.dumps(item.get("pinnedLinks", [])),
                         item["id"]))
                loaded_categories.append(item)

            loaded_posts = []
            for path in posts:
                item = json.loads(path.read_text(encoding="utf-8"))
                if item["id"] in kept_posts:
                    continue
                connection.execute(
                    "INSERT INTO posts (id, title, subtitle, date, place, categories,"
                    " tags, body, media, `order`, createdAt, updatedAt, dirty, draft)"
                    " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,0)",
                    (item["id"], item["title"], item.get("subtitle", ""),
                     item.get("date"), item.get("place"),
                     json.dumps(item.get("categories", [])),
                     json.dumps(item.get("tags", [])), item.get("body", ""),
                     json.dumps(item.get("media", [])), item.get("order", 0),
                     item.get("createdAt", ""), item.get("updatedAt", "")),
                )
                loaded_posts.append(item)

            if profile.exists():
                connection.execute("DELETE FROM profile WHERE dirty = 0")
                if not list(connection.execute("SELECT id FROM profile")):
                    connection.execute(
                        "INSERT INTO profile (id, json, dirty) VALUES (1, ?, 0)",
                        (profile.read_text(encoding="utf-8"),))

            connection.commit()
            connection.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            connection.commit()
        finally:
            connection.close()

        print("Writing the database back…")
        write_private("databases/allofme.db", local.read_bytes())
        # The journal now belongs to a database that no longer exists.
        for name in ("allofme.db-wal", "allofme.db-shm"):
            adb("shell", "run-as", PACKAGE, "rm", "-f", f"databases/{name}", check=False)

    if not with_media:
        print("Skipped the photographs. Done.")
        return

    # The app looks for a picture in its own storage before reaching for the
    # published site, so putting it there is what makes it show up while
    # nothing is published yet. Draft folders are namespaced by kind now
    # (drafts/posts/<id>, drafts/categories/<id>), matching Images.kt.
    total = (sum(len(p.get("media", [])) for p in loaded_posts)
             + sum(len(c.get("images", [])) for c in loaded_categories)) * 2
    print(f"Copying {total} image files across (this is the slow part)…")
    done = 0
    for kind, items, field in (
        ("posts", loaded_posts, "media"),
        ("categories", loaded_categories, "images"),
    ):
        for item in items:
            for entry in item.get(field, []):
                for key in ("src", "thumb"):
                    source = ROOT / entry[key].lstrip("/")
                    if not source.exists():
                        continue
                    name = entry[key].rsplit("/", 1)[-1]
                    write_private(f"files/drafts/{kind}/{item['id']}/{name}",
                                  source.read_bytes())
                    done += 1
                    if done % 10 == 0:
                        print(f"  {done}/{total}")
    print(f"  {done}/{total}")
    print("\nDone. Open the app — everything should be there.")


if __name__ == "__main__":
    main()
