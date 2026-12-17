"""Record the actual release HTML with a demonstration save and scripted input.

Use python3 docs/showcase10.py after bundle.py. Only game assets and music
are used. No player data or network requests leave the local test server.
"""

from base64 import b64decode
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from subprocess import Popen, PIPE
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
SIZE = (1280, 720)
STAGE = r"""index=>{
  musicOn=sound=false;
  legacy.owned=[0,1,2];
  legacy.chosen=index;
  legacy.forge.xp=400;
  legacy.forge.catches=1;
  legacy.stamps=[896,0,0];
  legacy.jade=12;
  syncForge();
  legacy.forge.equipped[0]=[1,5];
  let seed=22104+index;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  if(index===3){
    legacy.chosen=0;
    voyage(7); wave=1; nextWave();
    remaining=duration()-4;
    hero.x=W*.37;hero.y=H*.57;
    tickTanuki(0,false,hero.x,hero.y);
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      spawn(i%2?"hunter":"wisp",hero.x+375*Math.cos(a),hero.y+230*Math.sin(a));
    }
  }else{
    practice(7+index);skipScene();
    hero.x=W*[.38,.36,.33][index];hero.y=H*[.65,.62,.65][index];
    const boss=foes[0];
    boss.x=W*[.54,.56,.58][index];boss.y=H*[.38,.45,.5][index];
    boss.wait=.25;
    if(index===2)boss.hp=boss.max/2;
  }
  spawnIn=strikeIn=8;
  banner=0;
  draw();
}"""
FRAME = r"""([index,n])=>{
  const b=foes.find(e=>e.type==="lord");
  if(index===3){
    if(n===23||n===44)dash(aim(hero,hero.thief));
    if(n===67)technique();
  }else {
    if(index===0){
      if(n===25)stick={dx:0,dy:-70};
      if(n===42)stick=null;
      if(n===66)dash(aim(hero,b));
    }
    if(index===1&&n===41){
      const crystal=closestStrikeTarget(hero,b.cast.shards);
      dash(aim(hero,crystal));
    }
    if(index===2){
      if(n===19)stick={dx:38,dy:65};
      if(n===37)stick=null;
      if(n===56)dash(aim(hero,b));
    }
    if(n===72&&beginStrike("film")){
      strikePress.angle=aim(hero,b);
      releaseStrike("film");
    }
    if(n===91)technique();
  }
  if(mode!=="run")throw Error(mode);
  for(let k=0;k<4;k++)step(1/120);
  draw();
  return field.toDataURL("image/jpeg",.94).split(",")[1];
}"""


def record(browser, url):
    page = browser.new_page(viewport=dict(width=SIZE[0], height=SIZE[1]))
    page.add_init_script("window.requestAnimationFrame=()=>0")
    page.goto(url)
    page.evaluate("document.fonts.ready")
    ev = page.evaluate
    ev("musicOn=sound=false;home()")
    images = {}

    def photo(name):
        images[name] = page.screenshot(
            type="jpeg",
            quality=95,
            animations="disabled",
            path=ROOT / ("docs/" + name + ".jpg"),
        )

    photo("menu10")
    ev(
        "legacy.forge.xp=400;legacy.forge.catches=1;legacy.stamps=[896,0,0];legacy.jade=12;syncForge();legacy.forge.equipped[0]=[1,5];home();forgeScreen(1)"
    )
    photo("gear10")
    ev("islandMap()")
    photo("islands10")
    # 2 + 3 + 3 seconds of navigation, 3 of chase, 12 of duels.
    path = ROOT / "docs/islands10.mp4"
    out = Popen(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "image2pipe",
            "-framerate",
            str(FPS),
            "-vcodec",
            "mjpeg",
            "-i",
            "-",
            "-stream_loop",
            "-1",
            "-i",
            str(ROOT / "music/crane.mp3"),
            "-af",
            "afade=t=in:st=0:d=0.3,afade=t=out:st=21.5:d=1.5",
            "-pix_fmt",
            "yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-threads",
            "3",
            "-crf",
            "20",
            "-c:a",
            "aac",
            "-b:a",
            "144k",
            "-t",
            "23",
            "-movflags",
            "+faststart",
            str(path),
        ],
        stdin=PIPE,
    )
    try:
        for name, seconds in [("menu10", 2), ("gear10", 3), ("islands10", 3)]:
            for _ in range(FPS * seconds):
                out.stdin.write(images[name])
        for i in [3, 0, 1, 2]:
            ev(STAGE, i)
            assert ev("[field.width,field.height]") == list(SIZE)
            for n in range((3 if i == 3 else 4) * FPS):
                out.stdin.write(b64decode(ev(FRAME, [i, n])))
            print("Recorded", i, flush=True)
    finally:
        out.stdin.close()
        code = out.wait()
    assert code == 0, code
    print(path)


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT / "dist"))
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), handler
    ) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        try:
            record(browser, f"http://127.0.0.1:{server.server_port}/ronin.html")
        finally:
            browser.close()
            server.shutdown()
