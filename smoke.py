"""Browser checks on the actual offline build, including touch controls."""
from threading import Thread
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from shutil import which

from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(('127.0.0.1', 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/dist/ronin.html'
errors = []


def boot(browser, width, height, touch=False):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=touch)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    assert page.evaluate('document.querySelector("h1 img").naturalWidth > 0')
    assert page.evaluate("Array.from(document.images).filter(img=>img.naturalWidth>0).length>=5")
    page.evaluate('document.fonts.ready')
    return page


def classic_checks(browser):
    p = boot(browser, 1280, 720)
    p.click('#how')
    p.wait_for_function("playingTrack?.key==='dawn' && playingTrack.node.loop", timeout=5000)
    p.get_by_text('Враги',exact=True).click()
    assert p.locator('.guide canvas').count()==3
    p.wait_for_timeout(120)
    p.get_by_text('Назад').click()
    p.click('#panel .primary')
    p.wait_for_function("playingTrack?.key==='maple' && playingTrack.node.loop", timeout=5000)
    p.click('#music')
    assert p.evaluate("!musicOn && sound && !playingTrack && localStorage.roninMusic==='off'")
    p.click('#music')
    p.keyboard.down('d')
    p.wait_for_function('hero.x > W/2+15')
    p.keyboard.up('d')
    p.keyboard.press('Space')
    assert p.evaluate('hero.cd > 0')
    p.keyboard.press('Escape')
    paused = p.evaluate('time')
    p.wait_for_timeout(200)
    assert p.evaluate("mode==='pause' && time") == paused
    p.click('#panel .primary')
    assert p.evaluate("""() => {
        start();foes=[];
        for(const name of ["Сияние","Сбор душ","Второе дыхание"])skillRegistry.get(name)();
        if(hero.need!==8||hero.max!==8||!hero.vigor)return false;
        spawn("wisp",hero.x+120,hero.y);
        gainSparks(7);
        if(kills)return false;
        gainSparks(1);
        if(kills!==1||drops.length||hero.charge)return false;
        chapter=3;wave=4;nextWave();skipScene();
        const boss=foes[0];boss.wait=0;
        moveEnemy(boss,.01);moveEnemy(boss,.01);
        if(!boss.pulse||boss.pulse.r<=1)return false;
        boss.hp=boss.max/2;moveEnemy(boss,.01);
        boss.wait=0;moveEnemy(boss,.01);moveEnemy(boss,.01);
        return boss.second&&boss.pulse.r<boss.pulse.limit;
    }""")
    # Exercise special enemies and the optional companion in isolation.
    assert p.evaluate("""() => {
        start();foes=[];
        spawn('guard',hero.x+100,hero.y);
        hurt(foes[0],10,0);
        if(foes[0].hp!==5)return false;
        dash(0);
        for(let i=0;i<24;i++)step(1/120);
        if(foes.length)return false;
        spawn('lantern',hero.x,hero.y);
        spawn('wisp',hero.x+50,hero.y);
        hero.inv=0;specialMove(foes[0],1.2,0,0);
        if(hero.hp!==5||foes.some(e=>e.hp>0))return false;
        foes=[];spawn('caller',200,300);
        specialMove(foes[0],.01,250,0);
        foes[0].wait=0;moveEnemy(foes[0],.01);
        if(foes.length!==3)return false;
        for(const seal of [...seals]){
            hero.x=seal.x;hero.y=seal.y;events(.01);
        }
        if(!fox||!shots.some(s=>s.gold)||!$('#kitsune').naturalWidth)return false;
        draw();
        nextWave();
        return !fox&&seals.length===3;
    }""")
    # Deterministic formation and fixed time steps test the chain reward.
    assert p.evaluate("""() => {
        start(); foes=[]; hero.hp=4;
        for(let i=1;i<=3;i++)spawn('wisp',hero.x+60*i,hero.y);
        dash(0);
        for(let i=0;i<24;i++)step(1/120);
        return streak.n===3 && streak.until>time && kills===3 && hero.hp===5 && hero.cd<=0;
    }""")
    # Skip countdowns, then check all four real selections and the boss result.
    for wave in range(1,5):
        p.evaluate('remaining=0.005')
        p.wait_for_selector('.choice')
        assert p.locator('.choice').count() == 3
        p.locator('.choice').first.click()
        if p.evaluate("mode==='fork'"): p.locator(".routeCard").first.click()
        if p.evaluate("mode==='style'"): p.locator(".routeCard").first.click()
        assert p.evaluate('wave') == wave+1
    p.evaluate("skipScene();hurt(foes.find(e=>e.type==='lord'),1000,0)")
    p.get_by_text('Босс повержен').wait_for()
    saved = p.evaluate('[score,kills,hero.skills,hero.power,hero.range,runId]')
    p.get_by_text('Сохранить и выйти').click()
    p.reload()
    p.click('#continue', timeout=3000)
    p.locator(".routeCard").first.click(timeout=3000)
    assert p.evaluate('totalWave()===6 && !localStorage.roninCheckpoint')
    assert saved == p.evaluate('[score,kills,hero.skills,hero.power,hero.range,runId]')
    assert p.evaluate("""() => {
        strikeIn=0;updateStrikes(.01);
        if(hazards.length!==3)return false;
        hero.inv=0;hero.shield=false;const hp=hero.hp;updateStrikes(1.5);
        return hero.hp===hp-1 && hazards.length===0;
    }""")
    # Keep advancing until the unique upgrades are exhausted.
    for chapter in range(1,5):
        for wave in range(1,5):
            p.evaluate('remaining=0.005')
            p.wait_for_selector('.choice', timeout=3000)
            assert len(set(p.locator('.choice').all_text_contents())) == 3
            p.locator('.choice').first.click()
            if p.evaluate("mode==='fork'"): p.locator(".routeCard").first.click()
            if p.evaluate("mode==='style'"): p.locator(".routeCard").first.click()
            assert p.evaluate('totalWave()') == chapter*5+wave+1
        p.evaluate("skipScene();hurt(foes.find(e=>e.type==='lord'),1000,0)")
        p.get_by_text('Босс повержен').wait_for(timeout=6500)
        if chapter<4:
            p.get_by_text('Идти дальше').click()
            p.locator(".routeCard").first.click(timeout=3000)
            assert p.evaluate('cleared===chapter && hero.hp===hero.max')
            if chapter==1:
                assert p.evaluate("""() => {
                    strikeIn=0;updateStrikes(.01);updateStrikes(1.2);
                    return shots.length===8;
                }""")
    p.get_by_text('Завершить с победой').click()
    p.get_by_text('Рассвет спасён').wait_for()
    assert p.evaluate("records.length===1 && records[0].wave===25 && stats.wins===1")
    p.click('#panel .primary')
    p.evaluate('hero.inv=0;hero.hp=1;damage()')
    p.get_by_text('Ронин пал').wait_for()
    p.reload()
    p.click('#scores')
    assert p.locator('td').count() == 8
    assert p.evaluate('stats') == dict(runs=2, wins=1, boss=1)
    # Five chapters grant 5 × (4 + 3) jade plus 2 for the snow objective. Restoring must not pay twice.
    assert p.evaluate("legacy.jade===37")
    p.keyboard.press("Escape")
    p.click("#pick")
    p.locator(".character").nth(1).click()
    p.reload()
    p.click("#start")
    p.wait_for_function("hero.kind===1 && shots.some(s=>s.spirit)",timeout=3000)
    assert p.evaluate("legacy.jade===34 && hero.max===4")
    p.evaluate("home()")
    p.click("#pick")
    p.locator(".character").nth(2).click()
    p.click("#panel .primary")
    assert p.evaluate("""() => {
        if(legacy.jade!==27 || hero.kind!==2 || hero.max!==5)return false;
        foes=[];spawn("brute",hero.x+120,hero.y);
        classSkills(.01,true);
        if(foes[0].hp!==4||!fx.some(f=>f.kind==="bolt"))return false;
        for(const name of paths.flatMap(p=>p.pair)){
           hero.skills.push(name);skillRegistry.get(name)();
        }
        nextWave();
        if(!paths.every(p=>hero[p.key]))return false;
        gainSparks(hero.need);
        if(!hero.shield)return false;
        foes=[];spawn("brute",hero.x+75,hero.y);
        hero.swings=2;freeze=0;step(1/120);
        if(!fx.some(f=>f.kind==="nova"&&f.r===hero.range*2)||shots.length!==3)return false;
        shots.push({x:hero.x,y:hero.y,vx:0,vy:0});
        dash(0);step(1/120);
        return shots.every(s=>s.hits);
    }""")
    # Ward absorbs the first hit. Only actual HP loss can trigger the mask.
    assert p.evaluate("""()=>{
        resetRun(0);
        for(const name of ["Оберег","Маска они"])skillRegistry.get(name)();
        nextWave();
        const hp=hero.hp;
        function hit(){hero.inv=0;damage()}
        hero.cd=1;hero.recharge=10;hit();
        if(hero.hp!==hp||hero.shield||hero.maskUsed||hero.cd!==1||hero.recharge!==10)return false;
        hit();
        if(hero.hp!==hp-1||!hero.shield||!hero.maskUsed||hero.cd||hero.recharge)return false;
        hero.cd=1;hero.recharge=9;hit();hit();
        if(hero.hp!==hp-2||hero.shield||hero.cd!==1||hero.recharge!==9)return false;
        nextWave();
        if(!hero.shield||hero.maskUsed)return false;
        hero.shield=false;hero.charm=-1;hero.hp=1;hit();
        return hero.hp===0&&!hero.shield&&!hero.maskUsed;
    }""")
    # Count the actual first groups of each chapter without incidental enemies.
    assert p.evaluate("""()=>[3,4,5,6,9].every(depth=>{
        resetRun(0);chapter=depth;nextWave();
        for(let i=1;i<=8;i++){
            foes=[];spawnIn=0;step(1/120);
            const interval=Math.max(2,8-depth);
            const extra=depth>=4&&i%interval===0;
            if(foes.length!==(extra?2:1))return false;
            if(extra&&foes[1].type!==(i/interval%2?"hunter":"brute"))return false;
        }
        nextWave();
        return spawnGroup===0;
    })""")
    # The first dash segment counts even moving away. No double hit.
    assert p.evaluate("""()=>{
        resetRun(0);nextWave();foes=[];
        spawn("brute",hero.x-54,hero.y);
        const b=foes[0];
        dash(0);step(1/120);step(1/120);
        if(b.max-b.hp!==hero.force)return false;
        resetRun(2);nextWave();foes=[];
        spawn("guard",hero.x+140,hero.y);
        const g=foes[0];
        lightning(hero);lightning(hero);
        if(g.hp!==g.max||fx.filter(f=>f.msg==="Щит · рывок!").length!==1)return false;
        technique();
        if(g.armored||g.hp>0)return false;
        hero.inv=0;hero.shield=true;
        const hp=hero.hp;
        damage();damage();
        if(hero.shield||hero.hp!==hp)return false;
        hero.inv=0;damage();damage();
        return hero.hp===hp-1;
    }""")
    # Aya fires shadows on ranged casts. No extra damage at point blank.
    assert p.evaluate("""()=>[44,240].every(range=>{
        resetRun(1);nextWave();foes=[];hero.shadow=hero.echo=hero.mirror=true;
        spawn('lord',hero.x+range,hero.y);
        const boss=foes[0];boss.wait=99;boss.v=0;
        for(let i=0;i<54;i++)step(1/120);
        const shadows=shots.filter(s=>!s.spirit);
        return shadows.length===4 && new Set(shadows.map(s=>s.hits)).size===1 &&
            boss.max-boss.hp===(range===44?3:5);
    })""")
    # Keep one hit per volley for melee heroes.
    assert p.evaluate("""() => [0,2].every(kind=>{
        resetRun(kind);nextWave();foes=[];hero.orb=99;
        hero.shadow=hero.echo=true;
        spawn('lord',hero.x+44,hero.y);
        const boss=foes[0];
        for(let i=0;i<20;i++)step(1/120);
        if(shots.length!==3||boss.max-boss.hp!==hero.power+3)return false;
        const oldHits=shots[0].hits;
        hero.attack=0;step(1/120);
        return shots.length===6 && shots[3].hits!==oldHits;
    })""")
    assert p.evaluate("""() => {
        resetRun(0);nextWave();foes=[];hero.shadow=hero.echo=true;
        spawn('lord',hero.x+44,hero.y);
        for(const a of [-.42,.42])spawn('brute',hero.x+210*Math.cos(a),hero.y+210*Math.sin(a));
        const side=foes.slice(1);
        for(let i=0;i<42;i++)step(1/120);
        return side.every(e=>e.hp===e.max-3);
    }""")
    assert p.evaluate("""() => {
        resetRun(0);nextWave();shots=[{x:hero.x,y:hero.y}];hero.charm=1;technique();
        if(!fx.some(f=>f.kind==='moonCut'))return false;
        draw();
        if(shots.length||hero.recharge!==15)return false;
        resetRun(1);nextWave();technique();tickArt(.01);
        if(!fx.some(f=>f.kind==='constellation'))return false;
        draw();
        if(shots.length!==12||new Set(shots.map(s=>s.hits)).size!==1)return false;
        resetRun(2);nextWave();dash(0);technique();
        if(!fx.some(f=>f.kind==='tempest'))return false;
        draw();
        if(hero.cd||hero.thunder!==5)return false;
        hero.dash=0;dash(0);
        if(hero.cd!==.65)return false;
        hero.charm=2;hero.inv=0;hero.hp=1;damage();
        if(!hero.revived||hero.hp!==2)return false;
        hero.inv=0;hero.hp=1;damage();
        home();return hero.hp===0;
    }""")
    p.click('#modes')
    p.click('#daily')
    p.click('#panel .primary')
    p.wait_for_function("playingTrack?.key==='moon' && playingTrack.node.loop", timeout=5000)
    assert p.evaluate("""() => {
        const before=legacy.jade,runs=stats.runs;
        if(hero.charm!==-1||duration()!==75)return false;
        time=25;step(.01);if(hero.phase!==1)return false;
        time=50;step(.01);if(hero.phase!==2)return false;
        remaining=.001;step(.01);
        startDaily();remaining=.001;step(.01);
        home();return legacy.jade===before+5&&stats.runs===runs&&validSave(snapshot());
    }""")
    p.click('#profile')
    with p.expect_download() as downloaded:
        p.click('#panel .primary')
    jade=p.evaluate('legacy.jade')
    p.evaluate('legacy.jade=0')
    p.set_input_files('#file',dict(name='bad.json',mimeType='application/json',buffer=b'{}'))
    p.wait_for_function('document.querySelector("#transferNote").textContent.length>0')
    p.set_input_files('#file',downloaded.value.path())
    p.get_by_text("Заменить прогресс",exact=True).click(timeout=2500)
    p.reload()
    assert p.evaluate('legacy.jade')==jade
    assert p.evaluate("history4.length===2 && history4[0].reason==='Контакт' && history4[1].wave===25")
    p.click('#scores')
    p.get_by_text('Журнал забегов',exact=True).click()
    assert p.locator('#logEntries p').count()==2
    p.keyboard.press('Escape')
    p.click('#modes')
    p.click('#dojo')
    assert p.locator('.duel').count()==10
    p.locator('.duel').nth(4).click()
    p.wait_for_function("playingTrack?.key==='dragon' && playingTrack.node.loop", timeout=5000)
    assert p.evaluate("""() => {
        const before=JSON.stringify(snapshot()),n=history4.length;
        if(!hero.practice||totalWave()!==25)return false;
        for(const i of [1,2,4]){
          practice(i);skipScene();
          const boss=foes[0];hero.shield=false;hero.inv=0;
          const hp=hero.hp;
          castSpirit(boss);
          if(boss.cast.lines.length!==[0,3,0,0,2][i])return false;
          draw();moveSpirit(boss,1.41);
          if(i===2 ? shots.length!==6 : hero.hp!==hp-1)return false;
          boss.hp=boss.max/2;shots=[];castSpirit(boss);draw();
          if(!boss.cast.second||boss.cast.lines.length!==[0,5,0,0,3][i])return false;
          hero.inv=2;moveSpirit(boss,1.15);
          if(i===2 ? shots.length!==9 : hero.hp!==hp-1)return false;
          hurt(boss,10000,0);step(.01);if(scene?.kind!=="victory")return false;skipScene();
          if(mode!=='result')return false;
        }
        practice(1);skipScene();finish(false,true);
        return JSON.stringify(snapshot())===before&&history4.length===n;
    }""")
    assert p.evaluate("""() => {
        start();wave=4;const jade=legacy.jade;reward();
        if(!choices.some(u=>rarity(u[1])===3))return false;
        const old=choices;
        document.querySelector('.reroll').click();
        if(choices.some(u=>old.includes(u))||legacy.jade!==jade+1||document.querySelector('.reroll'))return false;
        resetRun(0);nextWave();hero.hourglass=true;hero.ember=true;hero.wind=true;
        hero.recharge=10;
        for(let i=0;i<3;i++){
          foes=[];hero.x=W/2;hero.y=H/2;
          for(let j=0;j<3;j++)spawn('brute',hero.x+30,hero.y+10*j);
          dash(0);if(i===2&&hero.cd!==0)return false;
          step(1/120);
          if(hero.cd>0||hero.longest!==i+1||foes[0].burn!==4)return false;
          hero.dash=0;
        }
        if(hero.recharge>4)return false;
        time+=3;chainDash(hero);
        return hero.chain===1&&hero.longest===3;
    }""")
    # Footfalls track travel, without advancing on idle, knockback or a rush.
    assert p.evaluate("""() => {
        start();foes=[];
        for (const [type,row] of Object.entries({wisp:0,hunter:0,brute:1,guard:1,caller:2,monk:2,lantern:-1})){
            spawn(type,100,200);
            const e=foes.at(-1);
            if(gaitRow(e)!==row)return false;
            advanceGait(e,99,200,.01);paintEnemy(c,e);
            if(row<0){if(e.gait!==undefined)return false;continue}
            if(!e.walking||e.heading!==1)return false;
            const first=e.gait;
            advanceGait(e,100,200,.01);
            if(e.walking||e.gait!==first)return false;
            e.kx=180;advanceGait(e,98,200,.01);
            if(e.walking||!e.skid||e.gait!==first)return false;
            e.kx=0;e.rush=.2;advanceGait(e,94,200,.01);
            if(e.walking||e.gait!==first)return false;
            e.rush=0;advanceGait(e,101,200,.01);
            if(e.heading!==-1||e.gait===first)return false;
        }
        draw();home();return true;
    }""")
    # Intro, victory and defeat use a separate clock and allow skipping.
    assert p.evaluate("""() => {
        if(!['march','lands','ronin','aya','ren'].every(id=>document.getElementById(id).naturalWidth>0))return false;
        practice(2);
        if(scene?.kind!=='intro'||mode!=='scene')return false;
        const before=time;sceneFrame(.24);drawScene();
        return time===before && hero.hp===hero.max;
    }""")
    p.keyboard.press('Space')
    assert p.evaluate("mode==='run' && hero.cd<=0")
    p.evaluate("hero.shield=false;hero.inv=0;hero.hp=1;damage();step(.01)")
    assert p.evaluate("scene?.kind==='fallen'")
    p.mouse.click(600,300)
    assert p.evaluate("mode==='result'")
    p.emulate_media(reduced_motion="reduce")
    assert p.evaluate("""() => {
        practice(4);
        if(scene||mode!=='run')return false;
        hurt(foes[0],10000,0);step(.01);
        return !scene && mode==='result';
    }""")
    p.emulate_media(reduced_motion="no-preference")
    assert p.evaluate("""() => {
        for(const kind of [0,1,2]){
            resetRun(kind);nextWave();foes=[];keys.add('KeyD');
            step(.01);draw();
            if(!hero.running||!hero.walk)return false;
            spawn("wisp",hero.x+30,hero.y);hero.attack=0;step(.01);draw();
            if(!hero.swing)return false;
            hero.inv=0;damage();draw();if(!hero.recoil)return false;
        }
        home();return true;
    }""")
    assert p.evaluate("""() => {
        const stage=document.createElement("canvas");
        stage.width=stage.height=160;
        const pen=stage.getContext("2d");
        pen.translate(80,115);
        const pictures=new Set();
        for(let id=0;id<3;id++){
            const img=document.getElementById(costume[id].sheet);
            for(const [j,[x,y,w,h]] of costume[id].frames.entries()){
                if(x<0||y<0||x+w>img.naturalWidth||y+h>img.naturalHeight)return false;
                pen.clearRect(-80,-115,160,160);
                cel(pen,id,j,90,20);
                if(!pen.getImageData(0,0,160,160).data.some(x=>x))return false;
                pictures.add(stage.toDataURL());
            }
            const frames=new Set();
            for(const pose of ["rest","move","strike","rush","wound","skill","win","fall"]){
                for(let n=0;n<=100;n++){
                    const [f]=choreography[id](pose,n/100);
                    if(!costume[id].frames[f])return false;
                    frames.add(f);
                    perform(pen,id,90,20,pose,n/100);
                }
            }
            if(frames.size!==16)return false;
        }
        resetRun();nextWave();hero.x=W-20;hero.y=H/2;
        keys.clear();keys.add('KeyD');step(.01);keys.clear();
        return pictures.size===48&&!hero.running&&!hero.walk;
    }""")
    p.close()

    m = boot(browser, 390, 844, True)
    assert m.evaluate('rotated && W>H && field.width>field.height')
    # Comparison includes locked heroes without mutating the profile.
    before_gallery=m.evaluate("JSON.stringify(snapshot())")
    m.tap('#pick')
    m.tap('.compareLink')
    assert m.evaluate('mode==="compare" && !hero')
    m.tap('#slow')
    assert m.evaluate('study.speed===.5')
    m.tap('#still')
    for i in range(8):
        m.locator('.poses button').nth(i).tap()
        assert m.evaluate('study.index')==i
    age=m.evaluate('study.age')
    m.wait_for_timeout(120)
    assert m.evaluate('study.age')==age
    m.tap('#still')
    assert m.evaluate('study.speed===.5')
    m.tap('#choices')
    assert m.evaluate('mode==="roster" && JSON.stringify(snapshot())')==before_gallery
    m.keyboard.press('Escape')
    m.evaluate('practice(0)')
    m.touchscreen.tap(180,420)
    assert m.evaluate("mode==='run' && hero.dash===0")
    m.evaluate('home()')
    m.tap('#start')
    session = m.context.new_cdp_session(m)
    for action, x in [('touchStart', 90), ('touchMove', 150)]:
        session.send('Input.dispatchTouchEvent', dict(type=action, touchPoints=[dict(x=130,y=x)]))
    m.wait_for_function('hero.x > W/2 + 20')
    session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    m.tap('#technique')
    assert m.evaluate('hero.recharge>0')
    m.tap('#boost')
    assert m.evaluate('hero.cd > 0')
    m.wait_for_selector('#boost.charging', timeout=1500)
    assert float(m.locator('#boost span').text_content()) > 0
    m.wait_for_selector('#boost:not(.charging)', timeout=3500)
    m.set_viewport_size(dict(width=844,height=390))
    m.wait_for_function("!rotated && mode==='pause' && W>H")
    m.tap('#panel .primary')
    m.tap('#stop')
    assert m.evaluate("mode==='pause'")
    m.get_by_text("Положение рывка").tap()
    for action, x, y in [('touchStart',776,277), ('touchMove',80,265)]:
        session.send('Input.dispatchTouchEvent', dict(type=action,touchPoints=[dict(x=x,y=y)]))
    session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    m.tap('#done')
    m.wait_for_function("mode==='pause'", timeout=3000)
    m.reload()
    m.tap('#start')
    box=m.locator('#boost').bounding_box()
    assert abs(box['x']+42-80)<3 and abs(box['y']+42-265)<3, box
    assert m.evaluate("""() => {
        chapter=3;wave=1;nextWave();gateIn=0;
        advanceGate(.01);
        if(!gate||gate.warning<=0)return false;
        gate.warning=0;gate.progress=.5;gate.gap=.5;
        hero.inv=0;advanceGate(0);
        if(hero.hp!==6)return false;
        spawn("hunter",hero.x+10,hero.y);
        const enemy=foes.at(-1);enemy.rush=.2;enemy.a=Math.PI;
        moveEnemy(enemy,.01);
        if(!tailwind()||dist(enemy,hero)<70||enemy.rush||hero.hp!==6)return false;
        hero.y=60;advanceGate(0);advanceGate(0);
        if(hero.hp!==5)return false;
        gate.hit=false;dash(0);advanceGate(0);
        return hero.hp===5;
    }""")
    assert m.evaluate("""() => {
        start();chapter=4;wave=2;nextWave();
        hero.inv=0;hero.shield=true;damage("test");
        if(!impact.blocked||hero.hp!==6)return false;
        hero.inv=0;damage("test");
        if(impact.blocked||impact.cause!=="test"||hero.hp!==5)return false;
        for(let i=0;i<3;i++){
          updateHunt(5,false);
          hero.x=hunt.x;hero.y=hunt.y;hero.cd=1;
          updateHunt(0,true);
          if(hero.cd!==0)return false;
        }
        return !hunt&&score===1500&&hero.hp===6;
    }""")
    # Rotated routes keep chapter difficulty, save the origin and use unique hazards.
    m.close()
    a = boot(browser, 980, 490, True)
    a.tap('#scores')
    a.get_by_text("Альбом странствий", exact=False).tap()
    assert a.locator('.destination:disabled').count() == 8
    assert a.evaluate("""() => {
        if(!validSave(snapshot()))return false;
        for(let i=0;i<7;i++){
            resetRun(0);hero.origin=i;nextWave();draw();
            if(stopIndex()!==i||cachedMap!==i||totalWave()!==1)return false;
            strikeIn=0;
            if(i)updateStrikes(.01);
            if(hazards.length!==[0,3,1,5,8,7,4][i])return false;
            if(i===6){
                const gift=hazards.find(z=>z.gift);
                hero.x=gift.x;hero.y=gift.y;hero.cd=2;hero.inv=0;
                updateStrikes(1.6);
                if(hero.cd||hero.hp!==6)return false;
            }
            recordStop();recordStop();
            if(collected(0)!==i+1||!unlocked((i+1)%7))return false;
        }
        const invalid=structuredClone(snapshot());invalid.legacy.stamps[1]=1024;
        if(validSave(invalid))return false;
        saveLegacy();album();return true;
    }""")
    a.locator('.destination').nth(6).tap()
    assert a.evaluate('hero.origin===6 && hero.badges===7 && wave===1')
    a.evaluate("""() => {
        hero.skills=Array.from(skillRegistry.keys()).slice(0,4);
        wave=5;reward();suspendRun();
    }""")
    a.reload()
    a.tap('#continue')
    a.locator(".routeCard").first.click(timeout=3000)
    assert a.evaluate('chapter===1 && hero.origin===6 && stopIndex()===0 && collected(0)===7')
    assert a.evaluate("""() => {
        for(let k=0;k<3;k++){
          resetRun(k);wave=4;nextWave();beginScene("victory");
          for(let i=0;i<24;i++){scene.age=scene.duration*i/24;drawScene()}
          const jade=legacy.jade;skipScene();skipScene();
          if(legacy.jade!==jade+3||mode!=="passage")return false;
        }
        return true;
    }""")
    assert a.evaluate("""() => {
        const old=structuredClone(snapshot());
        delete old.legacy.stamps;delete old.legacy.unlockedThrough;
        old.records=[{wave:23,score:7400,best:1,time:441,win:true}];
        old.checkpoint=null;
        return restore(old)&&unlocked(4)&&!unlocked(5)&&collected(0)===0;
    }""")
    a.close()
    six=boot(browser,1100,550)
    assert six.evaluate("""()=>{
      const initial=JSON.stringify(snapshot());
      for(const i of [5,6]){
        practice(i);skipScene();
        const e=foes[0];
        if(encounter()!==i||region().id!==i)return false;
        for(const second of [false,true]){
          e.hp=second?e.max/2:e.max;castSpirit(e);draw();
          const p=e.cast;
          hero.shield=false;hero.inv=0;hero.cd=1;
          const hp=hero.hp;
          if(i===5)hero.x=p.end;
          else Object.assign(hero, {x:p.petals[1].x,y:p.petals[1].y});
          moveSpirit(e,p.duration+.01);
          if(hero.hp!==hp||(i===6&&hero.cd!==0))return false;
          castSpirit(e);hero.inv=0;
          if(i===5)hero.x=e.cast.end+140;
          moveSpirit(e,e.cast.duration+.01);
          if(hero.hp!==hp-1)return false;
        }
        practiceResult(true);
      }
      if(JSON.stringify(snapshot())!==initial)return false;
      for(let i=0;i<7;i++){
        resetRun(i%3);hero.origin=i;hero.longest=2;wave=4;nextWave();skipScene();
        hurt(foes[0],10000,0);step(.01);skipScene();
        if(sealCount()!==i+1)return false;
      }
      return mode==="ending"&&legacy.trials===7&&validSave(snapshot());
    }""")
    six.click('#panel .primary')
    six.get_by_text("Идти дальше",exact=True).click()
    six.locator(".routeCard").first.click()
    assert six.evaluate("mode==='run'&&wave===1&&encounter()===0")
    six.reload()
    six.evaluate('sanctuary()')
    six.get_by_text('Финал · Семь дорог').click()
    six.keyboard.press("Escape")
    six.get_by_text('Обычный режим · Сменить').click()
    six.locator('.trophy').last.click()
    six.get_by_text('Надеть · Зимний странник').click()
    six.reload()
    assert six.evaluate("""()=>{
      start();
      if(!veteran()||!hasRelic(6)||legacy.looks!==1||foes[0].max!==3)return false;
      hero.hp=3;technique();hero.recharge=0;technique();
      if(hero.hp!==4)return false;
      hero.omen={wait:0,x:hero.x,y:hero.y,star:false};omenTick(.01);
      if(!hero.shield||hero.hp!==5)return false;
      hero.omen={wait:0,x:hero.x,y:hero.y,star:true,count:0};
      for(let i=0;i<3;i++){hero.x=hero.omen.x;hero.y=hero.omen.y;omenTick(.01)}
      if(hero.omen||hero.recharge!==0)return false;
      hero.skills=Array.from(skillRegistry.keys()).slice(0,4);wave=5;reward();suspendRun();
      if(!validSave(snapshot()))return false;
      const bad=structuredClone(snapshot());bad.legacy.seven=0;
      return !validSave(bad);
    }""")
    six.reload()
    six.click('#continue')
    six.locator(".routeCard").first.click(timeout=3000)
    assert six.evaluate("veteran()&&hasRelic(6)&&chapter===1")
    assert six.evaluate("""()=>{
      legacy.hard=false;legacy.relic=-1;
      resetRun(1);nextWave();foes=[];hero.star=true;
      for(let i=0;i<9;i++)spawn("brute",hero.x+40*i,hero.y);
      technique();draw();
      if(!foes.every((e,i)=>e.max-e.hp===(i<6?5:0)))return false;
      for(const depth of [0,2,6]){
        resetRun(2);chapter=depth;nextWave();foes=[];
        for(let i=0;i<4;i++)spawn("lord",hero.x+100+i*45,hero.y);
        technique();draw();
        if(!foes.every((e,i)=>e.max-e.hp===(i<3?Math.min(20,10+depth*2):0)))return false;
      }
      hero.skills=[...upgrades,...advanced,...relics,...legends].map(u=>u[1]);
      return rollSkills().every(u=>mastery.includes(u));
    }""")
    six.evaluate('home()')
    six.click('#pick')
    assert six.evaluate("""async()=>{
      const keys=new Set();
      for(let i=0;i<7;i++){
        resetRun();hero.origin=i;nextWave();
        for(const boss of [false,true]){
          if(boss){wave=4;nextWave()}
          const key=boss?bossThemes[i]:areaThemes[i];
          for(let n=0;n<150&&playingTrack?.key!==key;n++)
              await new Promise(resolve=>setTimeout(resolve,20));
          if(playingTrack?.key!==key||playingTrack.node.buffer.duration<20)return false;
          keys.add(key);
        }
      }
      return keys.size===14;
    }""")
    # Alternate branches survive both local checkpoints and portable saves.
    six.close()
    seven=boot(browser,780,360,True)
    seven.tap("#pick")
    seven.tap(".looksLink")
    assert seven.locator(".outfit").last.is_disabled()
    for i in range(3):
        seven.locator(".tailors button").nth(i).tap()
        assert seven.evaluate("""()=> {
          const cards=[...document.querySelectorAll(".outfit canvas")];
          return cards.length===(+cards[0].dataset.hero===0?3:2)&&cards[0].toDataURL()!==cards[1].toDataURL()&&!legacy.looks;
        }""")
    seven.evaluate("legacy.trials=1;wardrobe(0)")
    seven.locator(".outfit").nth(1).tap()
    seven.reload()
    assert seven.evaluate("legacy.looks===1")
    seven.evaluate("""()=>{
        resetRun(0);nextWave();
        hero.skills=[...paths[4].pair,...paths[0].pair];
        hero.skills.forEach(n=>skillRegistry.get(n)());
        forkAfterCard("Тень ронина");
    }""")
    seven.tap(".other")
    assert seven.evaluate("""()=>{
        if(hero.echo||!hero.siphon||!alternate("echo"))return false;
        hero.style=2;
        cleared=1;suspendRun();
        const good=snapshot(),bad=structuredClone(good);
        bad.checkpoint.branches=["storm"];
        return validSave(good)&&!validSave(bad);
    }""")
    seven.reload()
    seven.tap("#continue")
    assert seven.evaluate("mode==='road'&&hero.style===2&&alternate('echo')")
    seven.tap(".curse")
    assert seven.evaluate("""()=>{
      if(hero.echo||!hero.siphon||!hero.pact.task)return false;
      shots=[];shadowVolley(hero,0);
      if(shots.length!==1||shots[0].power!==7)return false;
      const jade=legacy.jade;
      for(let i=0;i<5;i++)progressTask("clean");
      if(legacy.jade!==jade+2)return false;
      for(let i=1;i<=7;i++){
        resetRun();chapter=i;crossroads();
        document.querySelector(".routeCard").click();
        if(hero.pact.name!==shrines[i%7][1])return false;
      }
      return true;
    }""")
    assert seven.evaluate("""()=>{
      const types=new Set();
      for(let i=0;i<3;i++){
        resetRun();hero.origin=i;wave=2;nextWave();foes=[];
        eliteIn=0;events(.01);
        const e=foes[0];types.add(e.type);
        if(!e.elite)return false;
        e.x=hero.x+120;e.y=hero.y;e.warn=.001;e.a=0;moveEnemy(e,.01);
        if(e.type==="monk"&&shots.length!==8)return false;
        if(e.type==="hunter"&&e.wait!==1.25)return false;
        if(e.type==="brute"){
          const v=e.v;hurt(e,Math.ceil(e.hp/2),0);
          if(!e.enraged||e.v<=v)return false;
        }
        draw();
      }
      return types.size===3;
    }""")
    assert seven.evaluate("""()=>{
      resetRun();hero.skills=paths.flatMap(p=>p.pair);
      hero.skills.forEach(n=>skillRegistry.get(n)());
      hero.branches=paths.map(p=>p.key);
      nextWave();foes=[];
      if(paths.some(p=>hero[p.key]))return false;
      hero.recharge=10;chainDash(hero);if(hero.recharge!==4)return false;
      spawn("lord",hero.x+310,hero.y);
      const e=foes[0];gainSparks(hero.need);
      if(e.hp!==e.max-hero.nova||hero.shield)return false;
      e.x=hero.x+50;hero.swings=2;freeze=0;step(1/120);
      if(!shots.some(s=>s.gold&&s.power===9))return false;
      shots=[];e.x=hero.x+125;e.burn=4;e.burnTimer=0;
      const hp=e.hp;hero.dash=.001;hero.hits=new Set([e.id]);step(1/120);
      return e.hp===hp-7-2;
    }""")
    # Four distinct tactics per chapter, safe arrivals, no campaign mechanics in practice.
    assert seven.evaluate("""()=>{
      resetRun(0);runId="test-road";chapter=6;
      const order=[];
      for(let w=1;w<=4;w++){
        nextWave();order.push(plan.index);
        hero.x=20;hero.y=82;foes=[];waveReinforcements(4.01);
        if(foes.length<4||foes.some(e=>dist(e,hero)<215||!e.arrival))return false;
        draw();
        if(plan.index===1){
          const e=foes[0];e.arrival=0;e.warn=.001;moveEnemy(e,.01);
          if(shots.length!==3)return false;
        }
        foes=[];eventIn=100;events(6.01);events(8);
        if(foes.filter(e=>e.elite).length!==2||foes[0].type===foes[1].type)return false;
      }
      if(new Set(order).size!==4)return false;
      wave=0;nextWave();
      if(plan.index!==order[0]||foes[0].max!==5)return false;
      resetRun(0);nextWave();
      if(!hero.pact.task||plan||foes[0].max!==2)return false;
      practice(5);
      return !plan&&!hero.pact.task&&eliteIn===Infinity;
    }""")
    # Switching outfits should change the outline, including the cached shadow.
    assert seven.evaluate("""()=>{
      for(let id=0;id<3;id++){
        legacy.looks=0;const plain=shadowFigure(id).toDataURL();
        legacy.looks=1<<id;
        if(plain===shadowFigure(id).toDataURL())return false;
        const ctx=document.createElement("canvas").getContext("2d");
        for(let n=0;n<16;n++)cel(ctx,id,n,92,104,1);
      }
      return true;
    }""")
    # Manual attacks use the simulation clock and do not spend a technique.
    seven.close()
    duel=boot(browser,1100,600)
    duel.click("#start")
    assert duel.evaluate("""()=>{
      function setup(kind,positions){
        resetRun(kind);nextWave();foes=[];hero.attack=hero.orb=99;
        for(const [x,y] of positions)spawn("lord",hero.x+x,hero.y+y);
      }
      const lost=()=>foes.map(e=>e.max-e.hp).join();
      const fire=(age=0,a=0)=>{
        if(!beginStrike(91))throw Error("attack unavailable");
        strikePress.angle=a;tickStrike(age);releaseStrike(91);draw();
      }
      setup(0,[[100,0],[90,90],[-100,0],[240,0]]);
      fire();
      if(lost()!=="4,4,0,0"||beginStrike(92)||hero.recharge)return false;
      setup(0,[[100,0],[90,90],[-100,0],[240,0]]);
      fire(.55);
      if(lost()!=="9,0,0,9")return false;
      setup(1,[[42,0]]);
      fire();
      if(shots.length!==3||new Set(shots.map(s=>s.hits)).size!==1)return false;
      for(let i=0;i<82;i++)step(1/120);
      if(lost()!=="3"||shots.some(s=>s.manualRange!==undefined))return false;
      setup(1,[[100,0],[500,0],[510,100],[700,0]]);
      fire(.56);
      if(lost()!=="7,7,0,0")return false;
      setup(2,[[90,0],[225,0],[360,0],[490,0]]);
      fire();if(lost()!=="4,4,4,0")return false;
      setup(2,[[90,0],[225,0]]);fire(.6);
      if(lost()!=="10,0")return false;
      setup(2,[]);fire();if(hero.strikeCD)return false;
      for(let i=0;i<3;i++){
        setup(i,[]);spawn("guard",hero.x+120,hero.y);fire(.56);
        if(foes[0].armored||foes[0].hp>0)return false;
      }
      setup(0,[[100,0]]);hero.skills=["Попутный ветер"];hero.power+=5;
      dash(0);fire();
      if(lost()!=="9"||hero.strikeCombo||hero.strikeCD!==1.45*.85)return false;
      setup(0,[[100,0]]);hero.strikeCombo=.2;fire(.6);
      return lost()==="9";
    }""")
    duel.evaluate("start();foes=[];hero.attack=99")
    duel.keyboard.down("f")
    duel.wait_for_function("strikePress?.age>=.55",timeout=3500)
    duel.keyboard.press("Escape")
    duel.keyboard.up("f")
    assert duel.evaluate("mode==='pause'&&!strikePress&&!hero.strikeCD")
    duel.keyboard.press("Escape")
    duel.mouse.click(220,300,button="right")
    assert duel.evaluate("hero.strikeCD>0&&hero.cd<=0&&hero.face===-1")
    duel.evaluate("start();foes=[]")
    duel.keyboard.press("f")
    assert duel.evaluate("hero.strikeCD>0")
    duel.close()
    pad=boot(browser,390,844,True)
    pad.tap("#start")
    pad.tap("#strikeButton")
    assert pad.evaluate("hero.strikeCD>0 && !hero.recharge")
    pad.evaluate("resetRun(1);nextWave();hero.orb=hero.attack=99;foes=[]")
    box=pad.locator("#strikeButton").bounding_box()
    session=pad.context.new_cdp_session(pad)
    for action,dy in [('touchStart',0),('touchMove',-70)]:
        session.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=[dict(x=box['x']+34,y=box['y']+34+dy)]))
    pad.wait_for_function("strikePress?.age>=.55&&Math.cos(strikeAngle())<-.99",timeout=3500)
    session.send('Input.dispatchTouchEvent',dict(type="touchEnd",touchPoints=[]))
    assert pad.evaluate("hero.strikeCD>1.45&&!strikePress&&!hero.recharge")
    pad.close()
    raid=boot(browser,812,375,True)
    assert raid.evaluate("""()=>{
      function fire(k,style,points){
        resetRun(k);nextWave();foes=[];hero.style=style;
        for(const [x,y] of points)spawn('lord',hero.x+x,hero.y+y);
        manualCombat(hero,0,style===2,false,foes);draw();
        return foes.map(e=>e.max-e.hp).join()
      }
      if(fire(0,1,[[-120,0],[120,0]])!=="4,4")return false;
      if(fire(0,2,[[110,0],[270,0],[270,95]])!=="9,14,5")return false;
      fire(1,1,[]);
      if(shots.length!==5||new Set(shots.map(s=>s.hits)).size!==1)return false;
      if(fire(1,2,[[24,0],[400,98],[400,-98]])!=="7,7,7")return false;
      if(fire(2,1,[[90,0],[290,0],[490,0],[690,0],[890,0],[1090,0]])!=="4,4,4,4,4,0")return false;
      if(fire(2,2,[[120,0],[210,0],[370,0]])!=="10,6,0")return false;
      home();return true;
    }""")
    raid.tap('#modes')
    raid.tap('#raid')
    raid.locator('.raidRow button').nth(1).tap()
    raid.locator('.raidRow button').last.tap()
    raid.tap('.routeCard.other')
    raid.wait_for_function("playingTrack?.key==='lake'",timeout=5000)
    assert raid.evaluate("""()=>{
      const r=hero.raid;
      if(!r.hard||hero.kind!==1||hero.style!==2||legacy.chosen!==0||campaign()||plan||seals.length)return false;
      for(let i=0;i<3;i++){
        Object.assign(hero,beacon(i));raidTick(1);
        hero.x=0;raidTick(.3);
        if(r.lit!==i||r.hold!==1)return false;
        Object.assign(hero,beacon(i));raidTick(1);
      }
      if(r.guards.length!==2)return false;
      for(const e of r.guards)hurt(e,100,0);
      raidTick(.01);draw();
      const b=r.boss;
      b.hp=110;b.wait=0;clockMove(b,.01);
      if(b.pulse.angles.length!==3)return false;
      const hp=hero.hp;hero.inv=0;
      clockMove(b,.9);draw();
      if(hero.hp!==hp-1)return false;
      clockMove(b,.3);if(!(b.open>0))return false;clockMove(b,1);clockMove(b,2);clockMove(b,1);
      return shots.length===14;
    }""")
    raid.wait_for_function("playingTrack?.key==='watch'",timeout=5000)
    raid.evaluate("hurt(hero.raid.boss,999,0);for(let n=0;n<12&&mode==='run';n++)step(1/120);skipScene()")
    assert raid.evaluate("""()=>{
      const data=structuredClone(snapshot());
      if(mode!=='result'||legacy.jade!==3||!legacy.raids[4]||stats.runs||!validSave(data))return false;
      data.legacy.raids[4]=-1;
      return !validSave(data)
    }""")
    raid.tap('#panel .primary')
    assert raid.evaluate("""()=>{
      if(!hero.raid.hard||hero.kind!==1||hero.style!==2)return false;
      time=70;endRaid(true);
      if(legacy.jade!==3||legacy.raids[4]>=700)return false;
      startRaid(0,1,false);remaining=.005;step(.01);
      if(mode!=='result'||!document.querySelector('#panel').textContent.includes('Время вышло'))return false;
      startRaid(2,2,true);hero.hp=0;step(.01);skipScene();
      return mode==='result'&&legacy.jade===3&&stats.runs===0
    }""")
    raid.reload()
    assert raid.evaluate("legacy.raids[4]>0&&legacy.chosen===0&&legacy.owned.length===1")
    raid.close()
    # Charged hero techniques share a cooldown with the quick variant.
    art=boot(browser,1100,600)
    art.click("#start")
    art.keyboard.down("e")
    art.keyboard.press("Escape")
    art.keyboard.up("e")
    assert art.evaluate("mode==='pause'&&!hero.focus&&!hero.recharge")
    art.keyboard.press("Escape")
    art.keyboard.press("e")
    assert art.evaluate("hero.recharge>0&&hero.recharge<=18&&!hero.special")
    assert art.evaluate("""()=>{
      function setup(k){
        resetRun(k);nextWave();foes=[];hero.attack=hero.orb=99;spawnIn=20;
        for(const x of [140,365,-375,540])spawn("lord",hero.x+x,hero.y)
      }
      function hold(){
        beginArt("key");tickFocus(.56);draw();releaseArt("key");
        if(!hero.special||hero.recharge!==22.5||beginArt("key")||beginStrike("key"))throw Error("charge");
      }
      function finishArt(){
        for(let i=0;i<150&&hero.special;i++){step(1/120);if(i%15===0)draw()}
        if(hero.special)throw Error("stuck");
      }
      setup(0);const x=hero.x,y=hero.y;
      hold();step(.05);pause();resume();finishArt();
      if(hero.x!==x||hero.y!==y||foes.map(e=>e.max-e.hp).join()!=="16,16,16,0")return false;
      setup(0);foes=[];beginArt(22);tickFocus(.7);releaseArt(22);
      if(hero.recharge||hero.special)return false;
      setup(1);hold();finishArt();
      if(time>.12||shots.length!==12||new Set(shots.map(s=>s.hits)).size!==1||hero.rings!==3)return false;
      for(let i=0;i<3;i++)tickArt(.34);
      if(shots.length!==48||new Set(shots.map(s=>s.hits)).size!==4)return false;
      setup(2);hero.cd=1;hold();finishArt();
      return hero.thunder===5&&hero.cd===0&&foes[0].max-foes[0].hp===18&&foes[1].hp===foes[1].max;
    }""")
    art.emulate_media(reduced_motion="reduce")
    assert art.evaluate("""()=>{
      resetRun(2);nextWave();technique(true);return !hero.special&&hero.thunder===5
    }""")
    art.close()
    phone=boot(browser,390,844,True)
    phone.tap("#start")
    phone.evaluate("resetRun(1);nextWave();foes=[]")
    box=phone.locator("#technique").bounding_box()
    inputs=phone.context.new_cdp_session(phone)
    for action in ("touchCancel","touchEnd"):
        inputs.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=[dict(x=box["x"]+32,y=box["y"]+32)]))
        phone.wait_for_function("hero.focus?.age>=.55",timeout=5000)
        inputs.send("Input.dispatchTouchEvent",dict(type=action,touchPoints=[]))
        if action=="touchCancel":
            assert phone.evaluate("!hero.focus&&!hero.recharge")
    assert phone.evaluate("hero.recharge>20&&!!hero.special")
    phone.close()
    assert not errors, errors
    print('Standalone desktop and touch checks passed')


if __name__ == "__main__":
    import argparse
    from update_checks import update_checks

    parser = argparse.ArgumentParser()
    parser.add_argument("--update", action="store_true", help="Only run version 10 and 11 checks")
    args = parser.parse_args()
    with sync_playwright() as app:
        browser = app.chromium.launch(executable_path=which('chromium'))
        try:
            if not args.update:
                classic_checks(browser)
            update_checks(browser, boot)
            assert not errors, errors
            print("Islands, equipment, saves, mobile, bosses, cards, lessons, wind gate and trails passed")
        finally:
            browser.close()
            server.shutdown()
