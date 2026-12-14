"""Capture staged training scenes for 6.0 with Playwright and FFmpeg."""
from base64 import b64decode
from pathlib import Path
from shutil import which
from subprocess import Popen, PIPE
from playwright.sync_api import sync_playwright

with sync_playwright() as app:
    browser = app.chromium.launch(executable_path=which('chromium'))
    p = browser.new_page(viewport=dict(width=1200,height=600),has_touch=True)
    p.add_init_script('window.requestAnimationFrame=()=>1')
    p.route('http://game.local/', lambda route: route.fulfill(
        path='dist/ronin.html', content_type='text/html'))
    p.goto('http://game.local/')
    p.evaluate('document.fonts.ready')
    with Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe',
                '-vcodec','mjpeg','-framerate','24','-i','-','-i','music/gate.mp3',
                '-af','afade=t=out:st=9:d=1','-t','10','-c:a','aac',
                '-pix_fmt','yuv420p','-preset','veryfast','-crf','18',
                '-movflags','+faststart','docs/guardians.mp4'],stdin=PIPE) as video:
        for i in range(240):
            frame=p.evaluate("""i=>{
                const n=i%120;
                if(!n){keys.clear();practice(i<120?5:6)}
                if(n<36){scene.age=n/24;drawScene()}
                else{
                    if(n===36){skipScene();castSpirit(foes[0]);hero.cd=2}
                    if(n===45)keys.add("KeyD");
                    if(n===60)keys.clear();
                    if(n===78)dash(-2.2);
                    if(n===94)technique();
                    for(let j=0;j<5;j++)step(1/120);
                    draw();
                }
                return field.toDataURL('image/jpeg',.95).split(',')[1];
            }""",i)
            data=b64decode(frame)
            if i in (27,147): Path(f'docs/guardian{i//120+5}.jpg').write_bytes(data)
            video.stdin.write(data)
        video.stdin.close()
        if video.wait():
            raise RuntimeError("FFmpeg failed")
    browser.close()
