#!/usr/bin/env python3
"""Put chosen fields of this site's profile onto the phone, and nothing else.

to_phone.py reloads everything and leaves a profile edited on the phone alone.
This is for the opposite case: the profile was changed here (say, a new
introduction was written on the laptop) and the phone should have it too,
without losing whatever else was changed on the phone.

Only the fields named are copied; the rest of the phone's profile is kept. The
profile is left marked as edited, so the app publishes it on its next push.
The phone's database is copied into .phone-sync-backups/ first.

Only works on a debug build. The app is closed while this runs.

    python3 tools/devtools/profile_to_phone.py intro
    python3 tools/devtools/profile_to_phone.py intro tagline
"""

import base64
import json
import pathlib
import sqlite3
import subprocess
import sys
import tempfile
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
PACKAGE = "com.deepayan.allofme"
ADB = pathlib.Path.home() / "Library/Android/sdk/platform-tools/adb"
FILES = ("allofme.db", "allofme.db-wal", "allofme.db-shm")


def adb(*args, binary=False, stdin=None, check=True):
    result = subprocess.run([str(ADB), *args], capture_output=True, input=stdin)
    if check and result.returncode != 0:
        raise SystemExit(f"adb {' '.join(args)} failed:\n"
                         f"{result.stderr.decode(errors='replace')}")
    return result.stdout if binary else result.stdout.decode(errors="replace")


def main():
    fields = [arg for arg in sys.argv[1:] if not arg.startswith("-")]
    if not fields:
        raise SystemExit("Name the fields to copy, for example: intro")
    site = json.loads((ROOT / "content" / "profile.json").read_text(encoding="utf-8"))
    missing = [name for name in fields if name not in site]
    if missing:
        raise SystemExit(f"The site's profile has no {', '.join(missing)}.")
    if not [line for line in adb("devices").splitlines()[1:] if "\tdevice" in line]:
        raise SystemExit("No phone connected, or USB debugging is off.")

    # The app must not be running, or it will be holding the database open.
    adb("shell", "am", "force-stop", PACKAGE)

    with tempfile.TemporaryDirectory() as work:
        work = pathlib.Path(work)
        backup = ROOT / ".phone-sync-backups" / (
            "phone-db-" + datetime.now().strftime("%Y%m%d-%H%M%S"))
        backup.mkdir(parents=True)
        for name in FILES:
            data = adb("exec-out", "run-as", PACKAGE, "cat", f"databases/{name}",
                       binary=True, check=False)
            if data:
                (work / name).write_bytes(data)
                (backup / name).write_bytes(data)
        local = work / "allofme.db"
        if not local.exists():
            raise SystemExit("The app has no database yet. Open it on the phone once.")
        print(f"Backed up the phone's database to {backup.relative_to(ROOT)}")

        connection = sqlite3.connect(local)
        try:
            row = connection.execute("SELECT id, json FROM profile").fetchone()
            theirs = json.loads(row[1]) if row else {}
            for name in fields:
                theirs[name] = site[name]
            text = json.dumps(theirs, ensure_ascii=False)
            if row:
                connection.execute(
                    "UPDATE profile SET json = ?, dirty = 1 WHERE id = ?", (text, row[0]))
            else:
                connection.execute(
                    "INSERT INTO profile (id, json, dirty) VALUES (1, ?, 1)", (text,))
            connection.commit()
            connection.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            connection.commit()
        finally:
            connection.close()

        adb("shell", f"run-as {PACKAGE} sh -c \"base64 -d > 'databases/allofme.db'\"",
            stdin=base64.b64encode(local.read_bytes()))
        # The journal now belongs to a database that no longer exists.
        for name in FILES[1:]:
            adb("shell", "run-as", PACKAGE, "rm", "-f", f"databases/{name}", check=False)

    print(f"Copied {', '.join(fields)} onto the phone. Open the app to see it.")


if __name__ == "__main__":
    main()
