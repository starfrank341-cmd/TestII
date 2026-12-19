"""Run in chronological order. Compare rendered gameplay against an independent pass without drawing."""

from take import ROOT, OUT, browser, scan, open_run
import sys, json
from base64 import b64decode
from subprocess import run
from concurrent.futures import ProcessPoolExecutor

PLAN = {
    "hunt32": [
        (0, 150),
        (350, 584),
        (945, 1120),
        (1358, 1360),
        (1360, 1570),
        (2010, 2200),
        (3275, 3277),
        (3277, 3607),
        (3750, 4060),
        (6980, 7210),
        (18060, 18290),
        (21450, 21750),
        (29040, 29280),
        (36580, 36850),
        (36878, 37203),
    ],
    "clutch4": [(938, 1349)],
    "hero0": [(2920, 3150)],
    "hero1": [(1410, 1640)],
    "hero2": [(2940, 3190)],
    "hunt2": [(3400, 3566), (3630, 3800), (6350, 6750)],
    "old8": [(120, 450)],
}
# Inspect card, fork and save screens exactly as the player sees them.
MENUS = {
    ("clutch4", 1349): ["cleared"],
    ("hunt32", 584): ["mirror"],
    ("hunt32", 1360): ["shadow"],
    ("hunt32", 3277): ["wind", "echo"],
    ("hunt2", 3566): ["save"],
}


def prepare():
    (OUT / "old").mkdir(exist_ok=True, parents=True)
    run(
        "git archive 030284d | tar -xf - -C /tmp/dub/old",
        cwd=ROOT,
        shell=True,
        check=True,
    )
    with browser() as b:
        r = scan(b, "hunt32", 32, "hunt")
        for i in range(3):
            scan(b, "hero" + str(i), 21 + i, "hunt", i, r["profile"], 5)
        scan(b, "clutch4", 4, "clutch", stop=6)
        scan(b, "hunt2", 2, "hunt", stop=16)
        scan(b, "old8", 8, "old", stop=1)


def take(job):
    name, vertical = job
    config = json.loads((OUT / (name + ".json")).read_text())
    folder = (OUT / "portrait" if vertical else OUT) / name
    folder.mkdir(exist_ok=True, parents=True)
    info = {}
    with browser() as b:
        p = open_run(b, *config["setup"])
        if vertical:
            p.evaluate("tape.portrait()")
        for a, z in PLAN[name]:
            assert p.evaluate("a=>tape.seek(a)", a) == a
            for n in range(a, z):
                jpeg, *stat = p.evaluate("tape.frame()")
                (folder / f"{n}.jpg").write_bytes(b64decode(jpeg))
                info[n] = stat
            print(name, z, flush=True)
            data = p.evaluate("tape.data()")
            expected = [e for e in config["log"] if e[0] < z]
            if expected != data["log"]:
                print(
                    "Divergence",
                    name,
                    next(
                        ((e, o) for e, o in zip(expected, data["log"]) if e != o),
                        [expected[-1], data["log"][-1]],
                    ),
                    flush=True,
                )
                raise ValueError(name)
            for tag in MENUS.get((name, z), []):
                print(name, tag, p.evaluate("mode"), flush=True)
                if not vertical:
                    p.screenshot(path=str(OUT / (tag + ".jpg")), quality=96)
                p.evaluate("tape.pick()")
        (folder / "frames.json").write_text(json.dumps(info))
        (folder / "audio.json").write_text(json.dumps(data["calls"]))


if __name__ == "__main__":
    if not sys.argv[1:]:
        prepare()
    with ProcessPoolExecutor(max_workers=2) as pool:
        args = sys.argv[1:]
        modes = [True] if "--portrait" in args else [False, True]
        names = [a for a in args if a != "--portrait"] or PLAN
        list(pool.map(take, [(n, v) for v in modes for n in names]))
