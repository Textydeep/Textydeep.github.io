#!/usr/bin/env python3
"""Serve the site for development, with caching turned off.

`python3 -m http.server` sends Last-Modified and lets the browser cache
whatever it likes. That is fine until a file is deleted: an editor's built-in
browser can go on serving an old index.html that asks for a stylesheet which no
longer exists, and since the site loads as a module, one missing file leaves a
blank page. VS Code's Simple Browser is especially stubborn about it.

So every response here says "do not keep this".

    python3 tools/devtools/serve.py          # port 8123
    python3 tools/devtools/serve.py 8200     # somewhere else
"""

import functools
import http.server
import pathlib
import socket
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):

    # Keep-alive, so a browser is not opening a fresh connection for each of the
    # dozen modules, stylesheets and fonts this page pulls in.
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def send_header(self, keyword, value):
        # Nothing may be revalidated, so the browser cannot answer from its own
        # copy even for a file that has not changed.
        if keyword in ("Last-Modified", "ETag"):
            return
        super().send_header(keyword, value)

    def log_message(self, fmt, *args):
        if "200" not in (args[1] if len(args) > 1 else ""):
            super().log_message(fmt, *args)


def lan_address():
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect(("8.8.8.8", 80))
        address = probe.getsockname()[0]
        probe.close()
        return address
    except OSError:
        return None


class Server(http.server.ThreadingHTTPServer):
    """One thread per request.

    A single-threaded server serves one file at a time. The site loads about a
    dozen modules, stylesheets and fonts at once, so every connection after the
    first sits waiting — and an embedded browser with a short patience simply
    gives up and shows nothing. `python3 -m http.server` threads for exactly
    this reason.
    """

    allow_reuse_address = True
    daemon_threads = True


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    handler = functools.partial(Handler, directory=str(ROOT))
    with Server(("", port), handler) as server:
        print(f"  on this machine   http://localhost:{port}")
        address = lan_address()
        if address:
            print(f"  on your phone     http://{address}:{port}")
        print("\nNothing is cached, so a reload always shows the current files.")
        print("Ctrl-C to stop.\n")
        server.serve_forever()


if __name__ == "__main__":
    main()
