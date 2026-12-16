"""Film the charged techniques with scripted opponents and a fixed timestep."""
from base64 import b64decode
from pathlib import Path
from shutil import which
from subprocess import Popen, PIPE
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root/"dist")))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as app:
    browser = app.chromium.launch(executable_path=which('chromium'))
    p = browser.new_page(viewport={"width":960,"height":540})
    p.add_init_script('window.requestAnimationFrame=()=>0')
    p.goto(f"http://127.0.0.1:{server.server_port}/ronin.html")
    p.evaluate('document.fonts.ready')
    out = Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30',
                 '-i','-','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast',
                 '-crf','20','-threads','2','-movflags','+faststart',str(root/'docs/specials91.mp4')],stdin=PIPE)
    for k in range(3):
        p.evaluate("""k=>{
          sound=musicOn=false;resetRun(k);hero.origin=[0,3,1][k];nextWave();
          foes=[];banner=noticeTime=0;hero.attack=hero.orb=9;spawnIn=10;
          for(let i=0;i<7;i++){
            const a=i*TAU/7;
            spawn(["guard","hunter","brute","wisp"][i%4],hero.x+Math.cos(a)*315,hero.y+Math.sin(a)*231)
          }
          beginArt("key")
        }""",k)
        for j in range(96):
            frame=p.evaluate("""j=>{
              if(j===24)releaseArt("key");
              for(let i=0;i<4;i++)step(1/120);
              draw();
              return field.toDataURL("image/jpeg",.94).split(",")[1];
            }""",j)
            out.stdin.write(b64decode(frame))
    out.stdin.close()
    assert out.wait()==0
    browser.close()
