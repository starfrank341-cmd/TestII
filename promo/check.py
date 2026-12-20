"""Check the invitation, downloadable build and player journey. No feedback is sent."""

from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from urllib.parse import urlparse, parse_qs, urljoin
from shutil import which
from subprocess import check_output
import json, wave
from scripts import SHORTS
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def inspect():
    for path in [
        root / "play/trailer.mp4",
        *(root / "promo" / (name + ".mp4") for name in SHORTS if name != "trailer"),
    ]:
        meta = json.loads(
            check_output(
                [
                    "ffprobe",
                    "-loglevel",
                    "error",
                    "-show_streams",
                    "-of",
                    "json",
                    str(path),
                ]
            )
        )
        video, audio = meta["streams"]
        wide = path.stem == "trailer"
        assert video["codec_name"] == "h264" and video["pix_fmt"] in (
            "yuvj420p",
            "yuv420p",
        )
        assert (video["width"], video["height"]) == (
            (1280, 720) if wide else (720, 1280)
        )
        assert video["r_frame_rate"] == "30/1" and int(video["nb_frames"]) == (
            round(30 * sum(e[2] for e in SHORTS[path.stem][2]))
        )
        assert (
            audio["codec_name"] == "aac"
            and abs(float(video["duration"]) - float(audio["duration"])) < 0.1
        )
        speech = root / "promo/voice" / (path.stem + ".wav")
        subtitles = speech.with_suffix(".vtt")
        with wave.open(str(speech)) as w:
            assert (
                abs(w.getnframes() / w.getframerate() - float(video["duration"])) < 0.02
            )
            assert any(w.readframes(w.getnframes()))
        assert subtitles.read_text().splitlines()[3::3] == [
            line for t, line in SHORTS[path.stem][3]
        ]
        with ZipFile(root / "promo/kit.zip") as kit:
            for file in (path, subtitles, speech):
                assert kit.read(file.name) == file.read_bytes(), file
        print(path.name, video["nb_frames"], audio["codec_name"], flush=True)


def run(browser, url):
    p = browser.new_page(viewport={"width": 1366, "height": 850}, has_touch=True)
    p.set_default_timeout(30000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "response",
        lambda r: errors.append((r.url, r.status)) if r.status >= 400 else None,
    )
    p.goto(url, timeout=75000)
    assert "Открытый тест" in p.locator(".copy").text_content()
    p.evaluate("document.fonts.ready")
    for w, h in [(1366, 850), (812, 375), (390, 844), (320, 620)]:
        p.set_viewport_size(dict(width=w, height=h))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert p.locator(".sweep").is_visible()
        assert p.locator(".download").is_visible()
    p.locator("video").scroll_into_view_if_needed()
    p.evaluate(
        "async()=>{const v=document.querySelector('video');v.muted=true;await v.play()}"
    )
    p.wait_for_function("document.querySelector('video').currentTime>.2")
    p.evaluate("document.querySelector('video').pause()")
    p.evaluate("document.querySelector('video').textTracks[0].mode='hidden'")
    p.wait_for_function("document.querySelector('video').textTracks[0].cues?.length>0")
    p.locator(".links a").last.tap()
    assert p.url.endswith("#feedback")
    p.fill("[name=note]", "Ая & Рэн + 100% <b>тест</b>")
    p.fill("[name=wave]", "8")
    p.tap("form button[type=submit]")
    note = p.input_value("#result")
    query = parse_qs(urlparse(p.get_attribute("#issue", "href")).query)
    assert note == query["body"][0] and "Волна 8" in note and "Ая & Рэн" in note
    p.fill("[name=note]", "Правка")
    assert not p.locator("#draft").is_visible()
    with p.expect_download(timeout=60000) as download:
        p.locator(".download").click()
    assert (
        sha256(download.value.path().read_bytes()).digest()
        == sha256((root / "dist/ronin.apk").read_bytes()).digest()
    )
    p.set_viewport_size(dict(width=812, height=375))
    with p.expect_popup() as popup:
        p.tap(".sweep")
    game = popup.value
    game.on("pageerror", lambda e: errors.append(str(e)))
    game.wait_for_selector("#start", timeout=60000)
    assert game.locator("footer").inner_text() == "11.1.2"
    assert game.url == urljoin(url, "../")
    game.tap("#start")
    game.wait_for_function("mode==='run' && time>.25")
    game.tap("#stop")
    assert game.evaluate("mode==='pause'")
    game.close()
    p.locator('a[href="story.html"]').tap()
    p.wait_for_url(urljoin(url, "story.html"))
    for w, h in [(320, 630), (390, 844), (844, 390), (1280, 720)]:
        p.set_viewport_size(dict(width=w, height=h))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert p.locator("video").is_visible()
        assert p.locator(".sweep").is_visible()
    p.evaluate("""async()=>{
        const v=document.querySelector('video');
        v.textTracks[0].mode='hidden';
        v.muted=true;
        await v.play()
    }""")
    p.wait_for_function("document.querySelector('video').currentTime>.25")
    p.wait_for_function("document.querySelector('video').textTracks[0].cues?.length>0")
    assert p.evaluate(
        "document.querySelector('video').textTracks[0].cues.length"
    ) == len(SHORTS["story"][3])
    assert abs(p.evaluate("document.querySelector('video').duration") - 54) < 0.1
    assert not errors, errors
    print(
        "Landing page, trailer, story with captions, form, matching APK, game launch and pause OK",
        url,
        flush=True,
    )


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--public", action="store_true")
    args = parser.parse_args()
    inspect()
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root))
    ) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(executable_path=which("chromium"))
        try:
            run(
                b,
                (
                    "https://starfrank341-cmd.github.io/TestII/play/"
                    if args.public
                    else f"http://127.0.0.1:{server.server_port}/play/"
                ),
            )
        finally:
            b.close()
            server.shutdown()
