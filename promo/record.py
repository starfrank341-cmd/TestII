"""Record actual game frames, scripted actions, titles, original music and Foley."""

from pathlib import Path
from base64 import b64decode
from shutil import which
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from tempfile import TemporaryDirectory
from threading import Thread
from subprocess import Popen, PIPE, run
import sys, wave
import numpy as np
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
cuts = {
    "trailer": (
        "crane",
        [
            ("ronin", 2, "Ронин", "Один против всех"),
            ("chain", 2, "Рывок", "Задень троих и повтори"),
            ("aya", 3, "Ая", "Замедли время"),
            ("ren", 2, "Рэн", "Обрушь молнию"),
            ("crane", 3, "Долина мельниц", "Ускользни от ветра"),
            ("crab", 3, "Грот самоцветов", "Разбей кристалл"),
            ("lion", 3, "Город над облаками", "Выдержи натиск льва"),
            ("gift", 2, "Первое солнце", "Открой облик Ронина"),
            ("end", 3),
        ],
    ),
    "heroes": (
        "dragon",
        [
            ("ronin", 2, "КОГО ВЫБЕРЕШЬ?", "Ронин", "Рывки от цели к цели"),
            ("aya", 3, "КОГО ВЫБЕРЕШЬ?", "Ая", "Замедление и кольца сфер"),
            ("ren", 2, "КОГО ВЫБЕРЕШЬ?", "Рэн", "Молния бьёт по площади"),
            ("gift", 2, "ОБЛИК ТЕСТЕРА", "Первое солнце", "Пройди волну в версии 11.1"),
            ("end", 2),
        ],
    ),
    "islands": (
        "shishi",
        [
            (
                "crane",
                3,
                "ТРИ СТРАЖА   /   01",
                "Журавль ветров",
                "Успеешь уйти с линии?",
            ),
            (
                "crab",
                3,
                "ТРИ СТРАЖА   /   02",
                "Краб самоцветов",
                "Рывком по кристаллу!",
            ),
            ("lion", 3, "ТРИ СТРАЖА   /   03", "Лев рассвета", "Увернись от лучей"),
            ("end", 2),
        ],
    ),
    "dash": (
        "eclipse",
        [
            ("chain", 2, "ПРИЁМ   /   01", "Рывок за рывком", "Задень троих за рывок"),
            (
                "mist",
                2,
                "ПРИЁМ   /   02",
                "Снова готов!",
                "Прорвись через следующую тройку",
            ),
            ("ren", 2, "ПРИЁМ   /   03", "Гром с небес", "Зажми приём на 0,55 с"),
            ("crab", 3, "ПРОВЕРКА", "Твой ход", "Разбей кристалл рывком"),
            ("end", 2),
        ],
    ),
}


def sound(file, shots):
    rate = 44100
    total = sum(x[1] for x in shots)
    mix = np.zeros(total * rate)
    rng = np.random.default_rng(44)

    def hit(at, freq, vol):
        i = int(at * rate)
        t = np.arange(min(len(mix) - i, rate // 2)) / rate
        env = np.exp(-t * 11) * np.minimum(1, t * 400)
        wavelet = np.sin(np.pi * 2 * freq * (t + 0.052 * (1 - np.exp(-21 * t))))
        noise = np.convolve(rng.standard_normal(len(t)), np.ones(8) / 8, "same")
        mix[i : i + len(t)] += env * vol * (wavelet + noise * 0.68)

    stamp = 0
    for name, length, *_ in shots:
        hit(stamp, 66, 0.34)
        for dt in {
            "chain": [0.24, 0.84, 1.44],
            "mist": [0.24, 0.84, 1.44],
            "ronin": [0.73, 0.91, 1.12, 1.31],
            "gift": [0.73, 0.91, 1.12, 1.31],
            "ren": [1.03],
            "aya": [0.84, 1.19, 1.55, 1.85],
            "end": [0.26],
        }.get(name, [1.42, 2.14]):
            hit(stamp + dt, {"aya": 664, "ren": 46, "end": 330}.get(name, 115), 0.22)
        stamp += length
    with wave.open(str(file), "wb") as w:
        w.setparams((1, 2, rate, 0, "NONE", ""))
        w.writeframes((mix * 30000).astype("<i2").tobytes())


def record(page, key, tmp):
    song, shots = cuts[key]
    folder = root / ("play" if key == "trailer" else "promo")
    seconds = sum(s[1] for s in shots)
    sound(tmp / "fx.wav", shots)
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        "30",
        "-vcodec",
        "mjpeg",
        "-i",
        "-",
        "-i",
        str(root / "music" / (song + ".mp3")),
        "-i",
        str(tmp / "fx.wav"),
        "-filter_complex",
        f"[1:a]volume=0.88[m];[m][2:a]amix=inputs=2:normalize=0,alimiter=limit=0.94,afade=t=out:st={seconds-1}:d=1[a]",
        "-map",
        "0:v",
        "-map",
        "[a]",
        "-pix_fmt",
        "yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-threads",
        "3",
        "-crf",
        "19",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-t",
        str(seconds),
        "-movflags",
        "+faststart",
        str(folder / (key + ".mp4")),
    ]
    proc = Popen(cmd, stdin=PIPE)
    try:
        for name, length, *copy in shots:
            print(key, name, flush=True)
            for n in range(30 * length):
                frame = b64decode(
                    page.evaluate(
                        "args=>filmFrame(args)",
                        [name, n, 30 * length, key != "trailer", *copy],
                    )
                )
                proc.stdin.write(frame)
    finally:
        proc.stdin.close()
        status = proc.wait()
    assert not status
    if key == "trailer":
        run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-ss",
                "5.21",
                "-i",
                str(folder / "trailer.mp4"),
                "-frames:v",
                "1",
                "-q:v",
                "3",
                str(folder / "poster.jpg"),
            ],
            check=True,
        )


if __name__ == "__main__":
    with TemporaryDirectory() as td, ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(root))
    ) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(executable_path=which("chromium"))
        p = b.new_page(viewport={"width": 1280, "height": 720})
        p.add_init_script(
            "window.requestAnimationFrame=()=>0; let seed0=12;Math.random=()=>((seed0=(Math.imul(seed0,1664525)+1013904223)>>>0)/4294967296)"
        )
        p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        p.evaluate((root / "promo/film.js").read_text())
        for key in sys.argv[1:] or cuts:
            record(p, key, Path(td))
        b.close()
        server.shutdown()
