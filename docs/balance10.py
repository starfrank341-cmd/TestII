"""Reproducible, offline combat probes, not player statistics. Run at repo root."""

from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from shutil import which
from statistics import median

from playwright.sync_api import sync_playwright

SIMULATE = r"""([actor, item, seed, tactic]) => {
  // Synthetic progression is set up before the fight. During it, the script
  // only moves, presses the usual buttons and selects a route after victory.
  let state=seed;
  Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  legacy.stamps=[896,0,0];
  legacy.chosen=actor;
  legacy.owned=[0,1,2];
  legacy.forge=emptyForge();
  legacy.forge.xp=205;
  legacy.forge.catches=1;
  syncForge();
  if(item>=0){
    legacy.forge.equipped[actor]=[item,4];
    legacy.forge.levels[item]=legacy.forge.levels[4]=2;
  }
  musicOn=sound=false;
  startCircuit();
  const period=20+(seed%7);
  for(let n=0;n<120*180;n++){
    if(mode==="scene")skipScene();
    if(mode==="duelBreak"){chooseDuel(hero.hp>=hero.max-1);continue;}
    if(mode==="result")break;
    if(mode!=="run")throw Error(mode);
    const h=hero,boss=foes.find(e=>e.type==="lord");
    if(boss&&n%period===0){
      const a=aim(h,boss),d=dist(h,boss),limit=[114,306,105][actor];
      let direction=a;
      if(tactic){
        // Keep a useful attack distance and circle. Dash into crystals.
        const target=Math.max(-1,Math.min(1,(d-limit)/65));
        direction=a+(seed%2?-1:1)*Math.acos(target);
      }
      stick={dx:80*Math.cos(direction),dy:80*Math.sin(direction)};
      if(tactic){
        if(!h.recharge&&d<260)technique();
        if(!h.cd||h.cd<0){
          const p=boss.cast;
          if(p?.kind===8&&!p.broken)dash(aim(h,closestStrikeTarget(h,p.shards)));
          else if(d<255||d>415)dash(a);
        }
        if(d<=strikeReach(actor,false)+boss.r&&beginStrike("probe")){
          strikePress.angle=a;releaseStrike("probe");
        }
      }
    }
    step(1/120);
  }
  return {wins:hero.circuit.wins,t:Math.round(time*10)/10,hp:hero.hp};
}"""


def measure(file, attempts=8):
    handler = partial(SimpleHTTPRequestHandler, directory=str(file.parent))
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), handler
    ) as server, sync_playwright() as app:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = app.chromium.launch(executable_path=which("chromium"))
        p = browser.new_page(viewport={"width": 844, "height": 390})
        p.goto(f"http://127.0.0.1:{server.server_port}/{file.name}")
        p.evaluate("document.fonts.ready")
        print("Hero         weapon   victories   median bosses   median winning time")
        for hero, name in enumerate(("Ronin", "Aya", "Ren")):
            for weapon in (-2, -1, 0, 1, 2, 3):
                runs = [
                    p.evaluate(SIMULATE, [hero, weapon, 75199 + i, weapon != -2])
                    for i in range(attempts)
                ]
                wins = [r["t"] for r in runs if r["wins"] == 3]
                elapsed = round(median(wins), 1) if wins else "–"
                count = median(r["wins"] for r in runs)
                label = {-2: "approach", -1: "bare"}.get(weapon, str(weapon))
                print(
                    f"{name:<10} {label:>8}   {len(wins):>3}/{attempts}          {count:>3}              {elapsed}",
                    flush=True,
                )
        browser.close()
        server.shutdown()


if __name__ == "__main__":
    measure(Path(__file__).resolve().parents[1] / "index.html")
