#!/usr/bin/env python3
"""Draws assets/img/social-card.png, the 1200 x 630 picture shown when the
site's address is shared, by photographing tools/devtools/card.html.

Needs the site being served (python3 tools/devtools/serve.py) and the
screenshot tool built (sh tools/devtools/check.sh builds it once).

    python3 tools/devtools/make_card.py
"""
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "assets" / "img" / "social-card.png"
URL = os.environ.get("URL", "http://localhost:8123/") + "tools/devtools/card.html"


def main():
    shot = HERE / "shot"
    if not shot.exists():
        sys.exit("Build the screenshot tool first: sh tools/devtools/check.sh")
    subprocess.run([str(shot), URL, str(OUT), "1200", "630", "1", ""], check=True)
    # A sharp screen photographs at twice the size; the card is 1200 wide.
    subprocess.run(["sips", "--resampleWidth", "1200", str(OUT)],
                   check=True, stdout=subprocess.DEVNULL)
    print(f"Wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
