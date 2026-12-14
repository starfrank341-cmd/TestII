"""Record the 5.2 animation comparison from the game. Run from repository root."""
from base64 import b64decode
from pathlib import Path
from shutil import which
from subprocess import Popen, PIPE
from playwright.sync_api import sync_playwright

# 12 seconds of poses, then 3 staged 3-second sequences at full game speed.
with sync_playwright() as app:
    browser = app.chromium.launch(executable_path=which('chromium'))
    p = browser.new_page(viewport=dict(width=1200,height=600),has_touch=True)
    p.add_init_script('window.requestAnimationFrame=()=>1')
    p.route('http://game.local/', lambda route: route.fulfill(
        path='dist/ronin.html', content_type='text/html'))
    p.goto('http://game.local/')
    p.evaluate('document.fonts.ready')
    p.evaluate("""() => {
        sound=false;
        compareHeroes();
        window.studyFrame=(index,age)=>{
            const [action,title]=poseList[index];
            const panel=$("#lineup");
            drawLineup(panel.getContext("2d"),action,age);
            c.setTransform(1,0,0,1,0,0);
            c.drawImage($("#maple"),480,245,400,200,0,0,1200,600);
            c.fillStyle="#ffefd7d9"; c.fillRect(0,0,1200,600);
            c.drawImage(panel,0,99);
            strip(406,32,388,60,"#29171a");
            text(title,600,62,31,"#ffe7b0");
            text("АЛЫЙ РОНИН   /   5.2",600,551,17,"#803326");
        };
        studyFrame(0,0);
    }""")
    Path("docs/cast52.jpg").write_bytes(b64decode(p.evaluate(
        "field.toDataURL('image/jpeg',.97).split(',')[1]")))
    with Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe',
                '-vcodec','mjpeg','-framerate','24','-i','-','-i','music/maple.mp3',
                '-af','afade=t=out:st=20:d=1','-t','21','-c:a','aac',
                '-pix_fmt','yuv420p','-preset','veryfast','-crf','18',
                '-movflags','+faststart','docs/movement52.mp4'],stdin=PIPE) as video:
        for i in range(504):
            frame=p.evaluate("""i=>{
                if(i<288){
                    const end=[40,84,134,154,192,209,230,288];
                    const stage=end.findIndex(f=>i<f);
                    const start=end[stage-1]||0;
                    const u=(i-start)/(end[stage]-start);
                    studyFrame(stage,u*[4.1,1.5,1.13,.32,.88,.36,.97,2.4][stage]);
                }else{
                    const n=(i-288)%72, id=Math.floor((i-288)/72);
                    if(!n){
                        keys.clear();resetRun(id);chapter=[0,4,3][id];wave=1;nextWave();
                        hero.inv=20;spawnIn=10;banner=0;strikeIn=12;eventIn=20;
                        noticeTime=0;keys.add('KeyD');
                    }
                    if(n===14){keys.clear();keys.add('KeyS')}
                    if(n===24){keys.clear();keys.add('KeyA');dash(Math.PI)}
                    if(n===35){keys.clear();keys.add('KeyW')}
                    if(n===47){keys.clear();technique()}
                    for(let j=0;j<5;j++)step(1/120);
                    draw();
                }
                return field.toDataURL('image/jpeg',.94).split(',')[1];
            }""",i)
            video.stdin.write(b64decode(frame))
        video.stdin.close()
        if video.wait():
            raise RuntimeError("FFmpeg failed")
    browser.close()
