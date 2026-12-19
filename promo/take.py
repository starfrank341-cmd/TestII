"""Fast-forward regular game inputs in a clean browser and save the event log."""

from pathlib import Path
from playwright.sync_api import sync_playwright
from shutil import which
from contextlib import contextmanager
import json, sys

ROOT = Path(__file__).resolve().parents[1]
OUT = Path("/tmp/dub")


@contextmanager
def browser():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=which("chromium"))
        try:
            yield b
        finally:
            b.close()


def open_run(b, seed, style, kind=0, profile=None, stop=50):
    p = b.new_page(viewport={"width": 1280, "height": 720})
    p.on("pageerror", lambda e: print("Page error:", e, flush=True))
    old = style == "old"
    setup = "window.requestAnimationFrame=()=>0;let rng=93;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);"
    if profile:
        setup += "localStorage.roninLegacy=" + json.dumps(profile) + ";"
    p.add_init_script(setup)
    from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
    from threading import Thread

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args):
            super().__init__(*args, directory=str(OUT / "old" if old else ROOT))

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=lambda: server.serve_forever(0.01), daemon=True).start()
        p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        server.shutdown()
    p.evaluate("document.fonts.ready")
    p.evaluate(
        (ROOT / "promo/replay.js").read_text(),
        dict(
            seed=seed, kind=kind, style=style, old=old, profile=bool(profile), stop=stop
        ),
    )
    return p


def scan(b, name, seed, style, kind=0, profile=None, stop=50):
    p = open_run(b, seed, style, kind, profile, stop)
    r = p.evaluate("tape.scan(52000)")
    r["setup"] = [seed, style, kind, profile, stop]
    (OUT / (name + ".json")).write_text(json.dumps(r, ensure_ascii=False))
    print(
        name,
        r["n"],
        r["log"][-1],
        len([e for e in r["log"] if e[2] == "victory"]),
        max([e[3] for e in r["log"] if e[2] == "chain"] + [0]),
        flush=True,
    )
    p.close()
    return r


if __name__ == "__main__":
    with browser() as b:
        for i in sys.argv[1:]:
            style, seed, stop = i.split("-")
            scan(b, style + seed, int(seed), style, stop=int(stop))
