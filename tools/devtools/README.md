# Development tools

Not part of the website. These only exist to check it without opening a browser
window and taking over your screen. macOS only.

## shot.swift

Loads a page in an offscreen WebKit view, waits, and writes a PNG. It also
forwards anything the page logs, and any uncaught error, back to the terminal.

```sh
swiftc -O -o tools/devtools/shot tools/devtools/shot.swift

# a screenshot
tools/devtools/shot http://localhost:8123/#/c/academia out.png 1440 900 3

# light mode instead of dark
SHOT_THEME=light tools/devtools/shot http://localhost:8123/ out.png 1440 900 3

# a phone-sized window
tools/devtools/shot http://localhost:8123/#/map phone.png 390 844 3
```

Each run starts with empty browser storage, so a setting left behind by an
earlier run cannot quietly change the next screenshot. Set `SHOT_PERSIST=1` when
you actually want to test that storage survives.

Two things are worth knowing. An offscreen view has no window, so WebKit
suspends CSS animations; the tool switches animations off entirely so every
element falls back to its settled state. And screenshots are taken at a scale of
1, so they will look less sharp than the same page on a real display.

`SHOT_JS_TIMEOUT` raises the ten-second-ish limit on a driving script (the
default is 90 seconds, which the full check needs).

## make_card.py

Draws the 1200 x 630 picture that shows when the site is shared, by rendering
`card.html` and photographing it. Needs the site being served:

```sh
python3 tools/devtools/serve.py &
python3 tools/devtools/make_card.py
```

## units.sh

The pure logic — the Markdown renderer and the address parser. No browser and no
server needed; it runs in JavaScriptCore.

```sh
sh tools/devtools/units.sh
```

It ends by running `order_check.py`, which checks what comes first in a list:
pinned things, then the newest, with sub-categories following the newest post
anywhere inside them. The phone app's `BrowseTest` holds the same cases.

## browser_check.js

A script that drives the real site and asserts on what happens: clicking through
levels, opening a post, following a category chip, pressing Escape, and checking
that a cross-linked category shows up under both of its parents.

```sh
python3 -m http.server 8123 &
sh tools/devtools/check.sh
```

`check.sh` builds the screenshot tool if needed and runs the script at three
window sizes, because the layout is worked out from the real viewport and the
overlap check only means anything at the size it ran at. Every line should
start with `ok`.

The checks worth keeping honest are the geometric ones, because they fail
silently rather than throwing:

- no two chips overlap, and none overlaps the central chip
- no post chip enters the central chip's box
- every trace segment is purely horizontal or vertical
- no trace runs along the same line as another
- every child is actually drawn — a bug where two of four went missing on a
  narrow screen is exactly what this caught

## profile_to_phone.py

Copies named fields of `content/profile.json` onto the phone and leaves the
rest of the phone's profile alone. It is for a profile change made on the
laptop, such as a new introduction. The profile stays marked as edited, so the
app publishes it. The phone's database is copied to `.phone-sync-backups/`
first, and the app is closed while it runs.

```sh
python3 tools/devtools/profile_to_phone.py intro
```
