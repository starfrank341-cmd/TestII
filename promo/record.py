"""Edit replays recorded by capture.py. Only the camera and sound mix change here."""

from base64 import b64decode
from shutil import which
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial, lru_cache
from threading import Thread
from subprocess import Popen, PIPE, check_output
from playwright.sync_api import sync_playwright
from take import ROOT as root, OUT
from scripts import SHORTS
from scipy.ndimage import maximum_filter1d, uniform_filter1d, gaussian_filter1d
import cv2 as cv
import numpy as np
import sys, json, wave

cv.setNumThreads(1)
folder = root / "promo"
rate = 44100
fps = 30


def cuts(edits):
    t = 0
    for name, start, duration, speed in edits:
        first = round(t * fps)
        t += duration
        yield name, start, first, round(t * fps) - first, speed


def sound(file, n):
    data = check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-stream_loop",
            "-1",
            "-i",
            str(file),
            "-t",
            str(n / rate),
            "-ac",
            "1",
            "-ar",
            str(rate),
            "-f",
            "f32le",
            "-",
        ]
    )
    samples = np.frombuffer(data, "<f4")[:n]
    return np.pad(samples, (0, n - len(samples)))


# Match the frequency slide and envelope of the game's Web Audio oscillator.
def tone(track, start, hz, end, length, volume, shape):
    i = round(start * rate)
    t = np.arange(min(round(length * rate), len(track) - i)) / rate
    slope = np.log(end / hz) / length
    phase = 2 * np.pi * hz * (np.expm1(slope * t) / slope if slope else t)
    x = np.sin(phase)
    if shape == "triangle":
        x = np.arcsin(x) * 2 / np.pi
    if shape == "square":
        x = np.sign(x) * 0.63
    if shape == "sawtooth":
        x = (phase / np.pi % 2 - 1) * 0.84
    env = np.where(
        t < 0.008, t / 0.008, (0.0001 / volume) ** ((t - 0.008) / (length - 0.008))
    )
    track[i : i + len(t)] += volume * x * env


@lru_cache(None)
def log(name, kind):
    return json.loads((OUT / name / (kind + ".json")).read_text())


def score(n):
    # The cut from the second wave to the new attempt changes the music.
    # Let the final dash land in a brief lull before the victory theme.
    timeline = np.arange(n) / rate
    result = np.zeros(n)
    for name, start, end in [
        ("tengu", 0, 17),
        ("lights", 17, 30.5),
        ("gate", 30.5, 48.5),
        ("dawn", 48.5, n / rate),
    ]:
        left = max(0, round((start - 0.35) * rate))
        right = min(n, round((end + 0.35) * rate))
        t = timeline[left:right]
        segment = sound(root / "music" / (name + ".mp3"), right - left)
        segment = segment / np.sqrt(np.mean(segment**2))
        fade_in = np.clip((t - start + 0.35) / 0.7, 0, 1) if start else 1
        fade_out = np.clip((end - t + 0.35) / 0.7, 0, 1)
        result[left:right] += segment * np.sqrt(fade_in * fade_out)
    return result * np.interp(
        timeline, [0, 43.5, 46.6, 48.45, 48.85], [1, 1, 0.42, 0.13, 1]
    )


def mix(key, music, edits):
    n = round(sum(x[2] for x in edits) * fps) * rate // fps
    speech = sound(folder / "voice" / (key + ".wav"), n)
    bed = score(n) if key == "story" else sound(root / "music" / (music + ".mp3"), n)
    active = uniform_filter1d(
        maximum_filter1d(abs(speech), 15000).clip(0, 0.1) * 10, 8200
    )
    bed = bed / (np.mean(bed**2) ** 0.5) * (0.087 - 0.048 * active)
    if key == "story":
        bed *= 1 - 0.28 * active
    fx = np.zeros(n)
    for name, start, first, count, speed in cuts(edits):
        if not speed or name == "end":
            continue
        for frame, hz, end, length, v, shape, delay in log(name, "audio"):
            offset = (frame - start) / speed
            if 0 <= offset < count:
                tone(fx, (first + offset) / fps + delay, hz, end, length, v, shape)
    if key == "story":
        fx *= 1 - 0.35 * active
    track = 0.96 * np.tanh(speech * 1.08 + bed + 0.30 * np.tanh(fx * 5.2))
    track[-rate // 2 :] *= np.linspace(1, 0, rate // 2)
    dest = OUT / (key + "-mix.wav")
    with wave.open(str(dest), "wb") as w:
        w.setparams((1, 2, rate, 0, "NONE", ""))
        w.writeframes((track * 32767).astype("<i2").tobytes())
    return dest


def plates():
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Quiet, directory=str(root))
    ) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(executable_path=which("chromium"))
        p = b.new_page()
        p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        data = p.evaluate(
            (folder / "film.js").read_text(), {k: v[0] for k, v in SHORTS.items()}
        )
        b.close()
        server.shutdown()
    return {
        k: cv.imdecode(np.frombuffer(b64decode(v), np.uint8), cv.IMREAD_UNCHANGED)
        for k, v in data.items()
    }


def at(img, x, y, w, h, size):
    left = max(0, min(img.shape[1] - w, round(x - w / 2)))
    top = max(0, min(img.shape[0] - h, round(y - h / 2)))
    return cv.resize(img[top : top + h, left : left + w], size)


def number(out, text, x, red=False):
    col = (92, 94, 255) if red else (213, 244, 255)
    face = cv.FONT_HERSHEY_DUPLEX
    text = str(text)
    w = cv.getTextSize(text, face, 1.48, 3)[0][0]
    cv.putText(out, text, (x - w // 2, 1116), face, 1.48, col, 3, cv.LINE_AA)


def status(out, art, key, stat, source):
    x, y, mode, hp, wave_no, maximum, cd, sec, enemies, chain, boss = stat
    number(out, f"{hp}/{maximum}", 144, hp <= 1)
    number(out, wave_no, 360)
    tag, value = "time", "0:%02d" % max(0, sec) if np.isfinite(sec) else "-"
    if boss:
        tag, value = "bossHP", boss
    elif key == "dash":
        tag, value = "chain", "x" + str(chain)
    elif key == "history":
        tag, value = "old", "4.0" if source == "old8" else "11.1.1"
    elif key in ("last", "risk"):
        tag, value = "foes", enemies
    if mode == "reward":
        tag, value = "pick", ""
    if mode == "scene" and not boss:
        tag, value = ("got" if hp else "loss"), ""
    sprite = art[tag]
    alpha = sprite[:, :, 3:] / 255.0
    band = out[1027:1067, 475:675]
    band[:] = band * (1 - alpha) + sprite[:, :, :3] * alpha
    if value != "":
        number(out, value, 575)


# Focus on the actual selected card, leaving its label and description legible.
cards = {
    "cleared": (640, 245, 600),
    "mirror": (360, 440, 358),
    "shadow": (920, 407, 358),
    "wind": (360, 440, 358),
    "echo": (470, 423, 420),
    "save": (640, 360, 600),
}


def render(art, key):
    _, music, edits, _ = SHORTS[key]
    wide = key == "trailer"
    audio = mix(key, music, edits)
    size = "1280x720" if wide else "720x1280"
    target = (root / "play" if wide else folder) / (key + ".mp4")
    cmd = (
        f"ffmpeg -v error -y -f rawvideo -s {size} -pix_fmt bgr24 -r 30 -i - -i".split()
        + [str(audio)]
        + (
            "-c:v libx264 -preset veryfast -threads 3 -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart".split()
        )
        + [str(target)]
    )
    with Popen(cmd, stdin=PIPE) as enc:
        for name, start, first, count, speed in cuts(edits):
            section = key
            if key == "story":
                if name == "clutch4" or name == "cleared":
                    section = "last"
                elif 17 * fps <= first < 30.5 * fps:
                    section = "shadows"
                elif first > 0:
                    section = "boss"
            if name == "end":
                if wide:
                    frame = cv.imread(str(root / "play/cover.jpg"))
                    canvas = cv.copyMakeBorder(frame, 23, 22, 0, 0, cv.BORDER_REPLICATE)
                    canvas = cv.resize(canvas, (1280, 720))
                else:
                    canvas = art["end"][:, :, :3].copy()
                for _ in range(count):
                    enc.stdin.write(canvas)
                continue
            if not speed:
                frame = cv.imread(str(OUT / (name + ".jpg")))
                x, y, width = cards[name]
            else:
                path = name if wide else "portrait/" + name
                info = log(path, "frames")
                ids = [start + int(j * speed) for j in range(count)]
                stats = [info[str(n)] for n in ids]
                rush = json.loads((OUT / (name + ".json")).read_text()).get("rush", {})
                attacks = [rush[str(n)] for n in ids if str(n) in rush]
                spread = np.zeros(count)
                if attacks and not wide:
                    xmin, xmax = np.percentile(np.array(attacks)[:, 0], [0, 100])
                    center = (xmin + xmax) / 2
                    reach = min(1280, max(780, round(xmax - xmin) + 195))
                    mask = [int(str(n) in rush) for n in ids]
                    spread = gaussian_filter1d(
                        maximum_filter1d(np.array(mask, float), 19), 3
                    )
                track = gaussian_filter1d(
                    np.array([s[:2] for s in stats], float), 6, axis=0
                )
            last = -1
            for j in range(count):
                if speed:
                    if last != ids[j]:
                        last = ids[j]
                        frame = cv.imread(str(OUT / path / f"{last}.jpg"))
                    stat = stats[j]
                if wide:
                    enc.stdin.write(frame)
                    continue
                out = art[section][:, :, :3].copy()
                if not speed:
                    w = width + round(50 * (1 - j / count))
                    stat = prev.copy()
                    if section == "shadows":
                        before = {
                            "mirror": "583",
                            "shadow": "1359",
                            "wind": "3276",
                            "echo": "3276",
                        }
                        stat = log("portrait/hunt32", "frames")[before[name]]
                    if name == "cleared":
                        stat[2] = "scene"
                        stat[3] = next(
                            e[3]
                            for e in json.loads((OUT / "clutch4.json").read_text())[
                                "log"
                            ]
                            if e[:3] == [1348, 2, "hp"]
                        )
                elif stat[2] == "scene":
                    x, y = 902, 360
                    w = 530
                else:
                    w = 648 if key in ("waves", "dash", "heroes", "risk") else 558
                    x, y = np.clip(
                        track[j], np.array(stat[:2]) - 150, np.array(stat[:2]) + 150
                    )
                    if spread[j] > 0.001:
                        x += (center - x) * spread[j]
                        w = round(w + (reach - w) * spread[j])
                    if key == "dash" and first == 0:
                        x, w = 780, 965
                height = min(720, round(w * 800 / 720))
                h = min(800, round(height * 720 / w))
                shot = at(frame, x, y, w, height, (720, h))
                if h < 800:
                    # Keep the entire slash in view. Blurred margins preserve the arena aspect.
                    low = cv.resize(shot, (25, 26))
                    out[200:1000] = (
                        cv.resize(cv.GaussianBlur(low, (7, 7), 2), (720, 800)) // 2
                    )
                top = 200 + (800 - h) // 2
                out[top : top + h] = shot
                status(out, art, section, stat, name)
                prev = stat
                enc.stdin.write(out)
        enc.stdin.close()
        if enc.wait():
            raise RuntimeError(key)
    print(key, target.stat().st_size, flush=True)


if __name__ == "__main__":
    art = plates()
    for key in sys.argv[1:] or SHORTS:
        render(art, key)
