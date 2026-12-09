#!/usr/bin/env python3
"""Turn a source photo into the three sizes the site expects.

Uses macOS `sips`, so it needs no third-party packages. The phone app does the
same job in Kotlin and writes WebP; here we write JPEG, because `sips` can read
WebP but not write it. The site does not care which format it gets.

Every picture on the site is shown in a 1:1 frame — a category's own picture,
and a post's swipeable panel — so the source is cropped to a centred square
first, matching the app's default framing when nobody chose one by hand.

Produces, for one source image:
  <name>.jpg        1:1, long edge 1600, quality 80  - what the post view shows
  <name>.thumb.jpg  1:1, long edge 400,  quality 62  - the marker on the orbit
  a base64 data URI, long edge 20                     - the blurred stand-in
"""

import base64
import pathlib
import subprocess
import tempfile

FULL_EDGE = 1600
THUMB_EDGE = 400
LQIP_EDGE = 16


def dimensions(path):
    out = subprocess.run(
        ["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
        capture_output=True, text=True, check=True,
    ).stdout
    width = height = 0
    for line in out.splitlines():
        parts = line.strip().split(":")
        if parts[0].strip() == "pixelWidth":
            width = int(parts[1])
        elif parts[0].strip() == "pixelHeight":
            height = int(parts[1])
    return width, height


def _square(source, target):
    """Crops to a centred square. `sips -c` crops from the centre on its own."""
    width, height = dimensions(source)
    side = min(width, height)
    target.parent.mkdir(parents=True, exist_ok=True)
    if side == width and side == height:
        subprocess.run(["cp", str(source), str(target)], check=True)
        return
    subprocess.run(
        ["sips", "-c", str(side), str(side), str(source), "--out", str(target)],
        capture_output=True, check=True,
    )


def _resample(source, target, long_edge, quality):
    target.parent.mkdir(parents=True, exist_ok=True)
    command = ["sips", "-s", "format", "jpeg", "-s", "formatOptions", str(quality)]
    width, height = dimensions(source)
    # Never scale a small image up; that only wastes bytes.
    if max(width, height) > long_edge:
        command += ["-Z", str(long_edge)]
    command += [str(source), "--out", str(target)]
    subprocess.run(command, capture_output=True, check=True)
    return dimensions(target)


def process(source, out_dir, name):
    """Write the full and thumbnail files, and return the media record."""
    source = pathlib.Path(source)
    out_dir = pathlib.Path(out_dir)

    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=True) as squared_handle:
        squared = pathlib.Path(squared_handle.name)
        _square(source, squared)

        full = out_dir / f"{name}.jpg"
        width, height = _resample(squared, full, FULL_EDGE, 80)
        _resample(squared, out_dir / f"{name}.thumb.jpg", THUMB_EDGE, 62)

        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=True) as handle:
            tiny = pathlib.Path(handle.name)
            _resample(squared, tiny, LQIP_EDGE, 35)
            encoded = base64.b64encode(tiny.read_bytes()).decode("ascii")

    return {
        "width": width,
        "height": height,
        "lqip": f"data:image/jpeg;base64,{encoded}",
    }
