"""Offline test of the game files in the signed APK and save migration.

The native picker and Android lifecycle still need device tests. Playwright
intercepts all requests, serving the same paths and MIME types as GameActivity.
"""

import argparse
import hashlib
import json
from pathlib import Path
from shutil import which
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
apk = root / "dist/ronin.apk"
origin = "https://appassets.androidplatform.net/"
types = {
    ".html": "text/html; charset=UTF-8",
    ".js": "text/javascript; charset=UTF-8",
    ".css": "text/css; charset=UTF-8",
    ".mp3": "audio/mpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
}


def make_legacy_save(browser, html):
    old = browser.new_page(viewport={"width": 960, "height": 480})
    old.route(
        "**/*",
        lambda route: (
            route.fulfill(path=html, content_type=types[".html"])
            if route.request.url == "https://legacy.test/"
            else route.abort()
        ),
    )
    old.goto("https://legacy.test/", timeout=120000)
    old.evaluate("""() => {
        legacy.jade=12;
        legacy.owned=[0,1];
        legacy.chosen=1;
        saveLegacy();
        start();
        hero.skills=Array.from(skillRegistry.keys()).slice(0,4);
        wave=5;
        reward();
        suspendRun();
        profile();
    }""")
    with old.expect_download() as downloading:
        old.get_by_text("Скачать копию", exact=True).click()
    data = json.loads(downloading.value.path().read_bytes())
    assert data["checkpoint"]["kind"] == 1 and data["checkpoint"]["cleared"] == 1
    assert ("forge" in data["legacy"]) == ("kit" in data["checkpoint"])
    old.close()
    return data


def run(browser, files, legacy, exported):
    errors = []
    prompts = []

    def intercept(route):
        url = route.request.url
        key = url.removeprefix(origin)
        name = "assets/" + key
        if url.startswith(origin) and name in files.namelist():
            return route.fulfill(
                body=files.read(name), content_type=types[Path(name).suffix]
            )
        errors.append("Unexpected request " + url)
        route.abort()

    def prompt(d):
        prompts.append((d.message, d.default_value))
        d.accept("")

    page = browser.new_page(viewport={"width": 812, "height": 375}, has_touch=True)
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", prompt)
    page.route("**/*", intercept)
    page.goto(origin + "index.html")
    ev = page.evaluate
    assert ev("nativeGame && touch && $('#expand').hidden && $('#prelude').hidden")
    assert ev(
        "!androidBack() && Array.from(document.images).every(i=>i.naturalWidth>0)"
    )
    page.tap("#islandTrip")
    page.tap('[data-port="7"]')
    page.wait_for_function("playingTrack?.key==='mills'")
    assert ev("region().id===7 && androidBack() && mode==='pause'")
    assert ev("androidBack() && mode==='run'")
    ev("remaining=0.001")
    page.wait_for_selector(".choice")
    assert ev("legacy.forge.levels[0]===1")
    ev("home()")
    page.tap("#gearMenu")
    page.tap("#equipGear")
    assert ev("androidBack() && mode==='menu' && legacy.forge.equipped[0][0]===0")
    page.tap("#profile")
    page.get_by_text("Скачать копию", exact=True).tap()
    exported_name, raw = prompts.pop()
    assert exported_name == "ronin:export"
    assert ev("raw=>validSave(JSON.parse(raw))", raw)
    page.get_by_text("Загрузить копию", exact=True).tap()
    assert prompts.pop() == ("ronin:import", "")
    ev("reviewSave('{invalid file')")
    assert "не распознан" in page.locator("#transferNote").inner_text()
    assert ev("JSON.stringify(snapshot())") == raw
    ev("raw=>reviewSave(raw)", raw)
    page.get_by_text("Отмена", exact=True).tap()
    assert ev("JSON.stringify(snapshot())") == raw
    if exported:
        ev("raw=>reviewSave(raw)", exported.read_text())
        page.get_by_text("Заменить прогресс", exact=True).tap()
        page.reload()
        assert ev("validSave(snapshot())")
        print("Android document accepted and reloaded")
    for previous in legacy or []:
        data = make_legacy_save(browser, previous)
        ev("home()")
        page.tap("#profile")
        ev("raw=>reviewSave(raw)", json.dumps(data, ensure_ascii=False))
        page.get_by_text("Заменить прогресс", exact=True).tap()
        page.reload()
        assert ev("legacy.jade") == data["legacy"]["jade"]
        assert ev("legacy.chosen===1 && validSave(snapshot())")
        assert ev("legacy.forge.xp") == data["legacy"].get("forge", {}).get("xp", 0)
        page.tap("#continue")
        page.locator(".routeCard").first.tap()
        assert ev(
            "hero.kind===1 && totalWave()===6 && !gearRank(0) && hero.skills.length===4"
        )
        assert ev("hero.skills") == data["checkpoint"]["skills"]
        print("Legacy export accepted, Aya resumed wave 6 with all four upgrades")
    ev("home()")
    page.tap("#profile")
    ev("raw=>reviewSave(raw)", raw)
    page.get_by_text("Заменить прогресс", exact=True).tap()
    page.reload()
    assert ev("legacy.forge.equipped[0][0]===0 && rankOf()===2 && !checkpoint")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--legacy",
        action="append",
        type=Path,
        help="Previous standalone HTML, repeat for each version",
    )
    parser.add_argument(
        "--exported",
        type=Path,
        help="Optional test save written via Android's Files app",
    )
    args = parser.parse_args()
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    assert digest == apk.with_suffix(".apk.sha256").read_text().split()[0]
    with sync_playwright() as pw, ZipFile(apk) as files:
        assert files.testzip() is None
        for name in files.namelist():
            if name.startswith("assets/"):
                assert files.read(name) == (root / name[7:]).read_bytes(), name
        browser = pw.chromium.launch(executable_path=which("chromium"))
        try:
            run(browser, files, args.legacy, args.exported)
        finally:
            browser.close()
    print("APK assets, audio, touch, back navigation and save tests passed")
