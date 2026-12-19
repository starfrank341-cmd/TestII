"""Export cover and cutouts from the live game renderer."""

from take import ROOT as root
from base64 import b64decode
from shutil import which
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(
    ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root))
) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    b = pw.chromium.launch(executable_path=which("chromium"))
    p = b.new_page(viewport={"width": 1280, "height": 720})
    p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    for name, payload in p.evaluate((root / "promo/artwork.js").read_text()).items():
        (root / "play" / name).write_bytes(b64decode(payload))
    b.close()
    server.shutdown()
