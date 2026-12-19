"""Versions 10 and 11 integration tests. Uses the same embedded HTML as smoke.py."""


def update_checks(browser, boot):
    p = boot(browser, 812, 375, True)
    p.set_default_timeout(5000)
    # The entire landing page remains clickable on landscape, rotated and tablet views.
    for width, height in [
        (640, 320),
        (568, 320),
        (844, 390),
        (360, 800),
        (1280, 720),
        (1024, 768),
        (768, 768),
        (812, 375),
    ]:
        p.set_viewport_size(dict(width=width, height=height))
        p.wait_for_function(
            "viewWidth===Math.max(innerWidth,innerHeight)&&viewHeight===Math.min(innerWidth,innerHeight)"
        )
        bad = p.evaluate("""() => {
            const targets = document.querySelectorAll('#menu button:not([hidden]),nav button:not([hidden])');
            return Array.from(targets).filter(btn=>{
              const r=btn.getBoundingClientRect();
              const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
              return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
                !btn.contains(hit)||Math.min(r.width,r.height)<30;
            }).map(el=>el.id)
        }""")
        assert not bad, (width, height, bad)
    assert p.evaluate(
        "$('#prelude').hidden && rankOf()===1 && legacy.forge.levels.every(t=>!t)"
    )
    p.tap("#islandTrip")
    assert p.locator(".portCard:disabled").count() == 2
    assert p.locator("#toCircuit").is_disabled()
    p.tap(".close")
    p.tap("#start")
    p.evaluate("remaining=0.001")
    p.wait_for_selector(".choice")
    assert p.evaluate(
        "legacy.forge.xp===10 && rankOf()===2 && legacy.forge.levels[0]===1"
    )
    assert p.locator(".lootLine .itemArt").count() == 1
    assert "Алый сюрикен" in p.locator(".lootLine").inner_text()
    p.tap(".reroll")
    assert p.evaluate("legacy.forge.xp===10 && hero.rerolls===0")
    p.set_viewport_size(dict(width=568, height=320))
    p.wait_for_function("viewWidth===568")
    assert p.evaluate("""() => {
      const panel=$('#panel');
      return [...panel.querySelectorAll('.choice,.lootLine,.reroll')].every(e=>e.offsetWidth>0&&e.offsetLeft+e.offsetWidth<=panel.clientWidth+1)
    }""")
    p.set_viewport_size(dict(width=812, height=375))
    p.wait_for_function("viewWidth===812")
    p.locator(".choice").first.tap()
    # Crossing the thief twice in one dash, including its initial position,
    # gives no duplicate payout. A separate second dash captures it.
    assert p.evaluate("""() => {
       if(wave!==2||mode!=="run")return false;
       remaining=19;foes=[];tickTanuki(0,false,hero.x,hero.y);
       const t=hero.thief, before=legacy.jade,xp=legacy.forge.xp;
       if(!t||!t.left)return false;
       draw();
       hero.x=t.x-44;hero.y=t.y;dash(0);
       for(let i=0;i<20;i++)step(1/120);
       if(t.dashes!==1||hero.cd>0||hero.thief!==t||legacy.forge.catches)return false;
       dash(aim(hero,t));
       for(let i=0;i<20;i++)step(1/120);
       if(hero.thief||legacy.jade!==before+3||legacy.forge.xp!==xp+5)return false;
       tickTanuki(.1,false,hero.x,hero.y);
       announce("Приём");
       if(!taskLabel().includes("Золотой бубенец"))return false;
       draw();
       time+=2.7;
       return !taskLabel().includes("бубенец")&&!hero.thief&&legacy.forge.catches===1&&legacy.forge.levels[5]===1;
    }""")
    p.reload()
    p.tap("#gearMenu")
    assert p.locator(".gearSlot").count() == 8
    p.tap("#equipGear")
    assert p.locator("#temper").is_disabled()
    p.tap('[data-gear="5"]')
    p.tap("#equipGear")
    p.tap("#rankPath")
    assert p.locator(".rankTable>div").count() == 10
    p.keyboard.press("Escape")
    assert p.evaluate("mode==='forge'&&legacy.forge.equipped[0].join()==='0,5'")
    p.keyboard.press("Escape")
    p.reload()
    assert p.evaluate("""()=>{
      if(legacy.forge.equipped[1].join()!=="-1,-1")return false;
      start(); if(gearRank(0)!==1||gearRank(5)!==1||gearRank(1))return false;
      legacy.jade=20;earnXp(55);saveLegacy();
      if(rankOf()!==4||!temper(0)||temper(0)||legacy.jade!==16||gearRank(0)!==1)return false;
      hero.skills=Array.from(skillRegistry.keys()).slice(0,4);
      wave=5;reward();suspendRun();
      if(!validSave(snapshot())||checkpoint.kit.slots[0].grade!==1)return false;
      legacy.forge.equipped[0]=[-1,-1];saveLegacy();return true;
    }""")
    p.reload()
    p.tap("#continue")
    p.set_viewport_size(dict(width=780, height=360))
    p.wait_for_function("mode==='road'&&viewWidth===780")
    p.locator(".routeCard").first.tap()
    assert p.evaluate(
        "chapter===1&&gearRank(0)===1&&gearRank(5)===1&&legacy.forge.levels[0]===2"
    )
    p.evaluate("pause()")
    p.tap(".retire")
    assert p.evaluate(
        "mode==='retire' && androidBack() && mode==='pause' && hero.kit.slots[0].grade===1"
    )
    # Old exports have no kit. New exports reject impossible slot types, ranks
    # and empty arrays, while preserving the original profile on failure.
    assert p.evaluate("""()=>{
      const ok=snapshot(), baseline=JSON.stringify(ok);
      for(const mutate of [
        a=>a.legacy.forge.levels[0]=4,
        a=>a.legacy.forge.levels[1]=-1,
        a=>a.legacy.forge.levels[0]=3,
        a=>a.legacy.forge.levels[1]=1,
        a=>a.legacy.forge.levels[7]=1,
        a=>a.legacy.forge.catches=0,
        a=>a.legacy.forge.equipped[0]=[5,-1],
        a=>a.legacy.forge.equipped[2][1]=7,
        a=>a.legacy.forge.xp=1.5,
        a=>a.legacy.forge.catches=-1,
        a=>a.legacy.circuit=[1,-1,2],
        a=>a.legacy.circuit=[1,2],
        a=>a.legacy.stamps[1]=1024
      ]){
        const copy=structuredClone(ok);mutate(copy);
        if(restore(copy)||JSON.stringify(snapshot())!==baseline)return false;
      }
      const old=structuredClone(ok);delete old.legacy.forge;
      return restore(old)&&rankOf()===1&&validSave(snapshot());
    }""")
    p.close()

    items = boot(browser, 1200, 660)
    assert items.evaluate("""() => {
      const f=legacy.forge;
      f.xp=700;f.catches=1;legacy.stamps=[896,0,0];legacy.jade=14;
      syncForge();
      if(f.levels.some(n=>n!==1)||!temper(0)||!temper(0)||temper(0)||legacy.jade!==1)return false;
      const equip=(w,a,kind=0)=>{
        f.equipped[kind]=[w,a];resetRun(kind);nextWave();foes=[];hero.attack=500;hero.inv=0;
      };
      equip(0,4);
      if(hero.charge!==1||hero.rerolls!==2||gearRank(0)!==3)return false;
      hero.hp=3;damage();if(hero.hp!==3||!hero.drank)return false;
      nextWave();hero.inv=0;damage();if(hero.hp!==2)return false;
      foes=[];shots=[];hero.attack=99;
      spawn("brute",hero.x+120,hero.y);spawn("brute",hero.x+210,hero.y);
      gearDash(hero);draw();
      for(let i=0;i<45;i++)step(1/120);
      if(foes[0].max-foes[0].hp!==4||foes[1].hp!==foes[1].max||shots.some(s=>s.item===0))return false;
      equip(1,6);
      shots=[{x:hero.x,y:hero.y},{x:hero.x+130,y:hero.y}];gearDash(hero);
      if(shots.length!==1)return false;
      shots=[];spawn("lord",hero.x+24,hero.y);const b=foes[0];
      manualCombat(hero,0,false,false,foes);
      if(shots.length!==2||shots[0].hits!==shots[1].hits)return false;
      draw();step(1/120);if(b.max-b.hp!==6)return false;
      equip(2,7);
      spawn("guard",hero.x+78,hero.y);hero.recharge=5;
      for(let i=0;i<3;i++)manualCombat(hero,Math.PI,false,false,foes);
      if(foes[0].armored||foes[0].hp!==foes[0].max-4)return false;
      manualCombat(hero,0,true,false,foes);
      if(hero.recharge!==4.5)return false;
      equip(3,5);
      spawn("lord",hero.x+98,hero.y);manualCombat(hero,0,false,true,foes);
      if(foes[0].max-foes[0].hp!==8||comboBonus(hero)!==4)return false;
      for(let i=1;i<=7;i++){spawn("wisp",90,70);hurt(foes[i],99,0)}
      if(hero.charge!==2)return false;
      hero.charge=hero.need-1;
      for(let i=0;i<14;i++)spawn("wisp",hero.x,hero.y);
      gainSparks(1);if(hero.charge!==0)return false;
      for(let k=0;k<3;k++)f.equipped[k]=[3,7];
      const before=JSON.stringify(snapshot());
      for(const setup of [()=>practice(7),()=>startRaid(0,1,false),startDaily]){
        setup();skipScene();
        if(gearRank(3)||gearRank(7)||comboBonus(hero)!==2||hero.charge)return false;
      }
      return before===JSON.stringify(snapshot());
    }""")
    items.close()

    # A full trip unlocks the three weapons one at a time. Check both boss
    # phases, caster cooldown, telegraph and damage, and a real island save.
    island = boot(browser, 844, 390, True)
    island.tap("#islandTrip")
    island.tap('[data-port="7"]')
    island.wait_for_function("playingTrack?.key==='mills'", timeout=10000)
    assert island.evaluate(
        "region().id===7&&hero.pact.task.key==='dash'&&!unlocked(8)&&!unlocked(9)"
    )
    assert island.evaluate("""async()=>{
      for(const key of ['geode','palace','crane','claws','shishi']){
        const decoded=await scoreBuffer(key);if(!decoded||decoded.duration<10)return false;
      }
      return Object.keys(scoresheets).length===24;
    }""")
    assert island.evaluate("""()=>{
      for(const i of [7,8,9]){
        resetRun();hero.origin=i;nextWave();
        strikeIn=0;updateStrikes(.01);draw();
        if(stopIndex()!==i||cachedMap!==i||hazards.length!==1||hazards[0].kind!==i)return false;
        if(i===8){
          const p=hazards[0],z=p.shards[0];
          hero.x=z.x;hero.y=z.y;hero.dash=.1;
          updateStrikes(.01);updateStrikes(.01);
          if(hero.charge!==2||!p.broken||hero.pact.task.count!==1)return false;
        }
        updateStrikes(3);if(hazards.length)return false;
        wave=4;nextWave();skipScene();
        const b=foes[0];
        for(const second of [false,true]){
          b.hp=second?b.max/2:b.max;
          hero.x=W*.55;hero.y=H*.65;hero.inv=0;hero.hp=6;hero.dash=0;
          castSpirit(b);const p=b.cast,initial=b.hp;
          draw();if(p.kind!==i||p.second!==second)return false;
          if(i===7){
            if(p.vertical!==second||p.lanes.length<2)return false;
            moveSpirit(b,p.duration+.001);
            if(hero.hp!==5)return false;
          }else if(i===8){
            if(second){
              moveSpirit(b,p.duration+.001);if(hero.hp!==5)return false;
            }else{
              hero.x=p.shards[0].x;hero.y=p.shards[0].y;hero.dash=.1;
              moveSpirit(b,.01);moveSpirit(b,.01);hero.dash=0;
              if(!p.broken||initial-b.hp!==12)return false;
              moveSpirit(b,p.duration);if(hero.hp!==6)return false;
            }
          }else{
            const theta=p.base+(second?.5*p.arc:0);
            hero.x=p.x+220*Math.cos(theta);hero.y=p.y+220*Math.sin(theta);
            moveSpirit(b,p.duration+.001);
            if(hero.hp!==(second?6:5)||solarHit(p,{x:p.x,y:p.y}))return false;
          }
          moveSpirit(b,.28);if(b.cast)return false;
        }
      }
      return true;
    }""")
    assert island.evaluate("""()=>{
      startCircuit(); if(hero.circuit)return false;
      voyage(7);const old=JSON.stringify(legacy.seven??0);
      for(const i of [7,8,9]){
        if(!unlocked(i)||encounter()!==i||legacy.forge.levels[i-6])return false;
        hero.skills.push(...Array.from(skillRegistry.keys()).slice(0,4));wave=4;
        nextWave();skipScene();hurt(foes[0],2000,0);step(.01);skipScene();
        if(mode!=="passage"||islandCount()!==i-6||legacy.forge.levels[i-6]!==1||
          !$("#panel").textContent.includes(gearItems[i-6].name))return false;
        if(i!==9){$("#panel .primary").click();$("#panel .routeCard").click();}
      }
      suspendRun();
      if(JSON.stringify(legacy.seven??0)!==old||!validSave(snapshot())||!checkpoint)return false;
      const original=JSON.stringify(snapshot());
      for(const mutate of [
        c=>c.kit.rank=11,
        c=>c.kit.slots[0]={id:4,grade:1},
        c=>c.kit.slots[1]={id:6,grade:3},
        c=>c.origin=10
      ]){
         const data=structuredClone(snapshot());mutate(data.checkpoint);
         if(restore(data)||JSON.stringify(snapshot())!==original)return false;
      }
      return true;
    }""")
    island.reload()
    island.tap("#islandTrip")
    island.tap("#toCircuit")
    island.tap("#panel .primary")
    assert island.evaluate("""()=>{
      const save=JSON.stringify(checkpoint),xp=legacy.forge.xp,jade=legacy.jade,stats0=JSON.stringify(stats);
      const clear=(elapsed)=>{
        for(let i=0;i<3;i++){
          skipScene();
          if(!hero.circuit||wave!==5||encounter()!==7+i||!foes[0])return false;
          time=(i+1)*elapsed;
          hero.hp=3;hero.recharge=6;const force=hero.force;
          hurt(foes[0],999,0);step(.01);skipScene();
          if(i===2)break;
          if(mode!=="duelBreak")return false;
          const left=hero.recharge;
          if(Math.abs(left-5.99)>.00001)return false;
          document.querySelectorAll(".routeCard")[i].click();
          if(i===0?(hero.hp!==5||hero.recharge!==left-5):(hero.hp!==3||hero.recharge!==left||hero.force!==force+2))return false;
        }
        return mode==="result"&&hero.circuit.wins===3;
      };
      if(!clear(16)||legacy.jade!==jade+5||legacy.forge.xp!==xp+30)return false;
      const best=legacy.circuit[0];
      startCircuit();if(!clear(17)||legacy.circuit[0]!==best)return false;
      startCircuit();if(!clear(14)||legacy.circuit[0]>=best)return false;
      startCircuit();skipScene();finish(false,true);
      if(legacy.jade!==jade+5||legacy.forge.xp!==xp+30)return false;
      return JSON.stringify(checkpoint)===save&&JSON.stringify(stats)===stats0&&validSave(snapshot());
    }""")
    island.reload()
    island.tap("#continue")
    island.locator(".routeCard").first.tap()
    assert island.evaluate(
        "chapter===3&&region().id===7&&totalWave()===16&&hero.origin===7&&islandCount()===3"
    )
    island.evaluate(
        "wave=4;nextWave();skipScene();castSpirit(foes[0]);castSpirit(foes[0]);pause()"
    )
    lane = island.evaluate("[foes[0].cast.lanes[0]/W,foes[0].x/W,hero.x/W]")
    island.set_viewport_size(dict(width=667, height=375))
    island.wait_for_function("viewWidth===667")
    changed = island.evaluate("[foes[0].cast.lanes[0]/W,foes[0].x/W,hero.x/W]")
    assert all(abs(x - y) < 1e-6 for x, y in zip(lane, changed))
    assert island.evaluate(
        "mode==='pause'&&androidBack()&&mode==='run'&&androidBack()&&mode==='pause'"
    )
    island.close()

    # A resumed run and the daily hero can differ from the selected portrait.
    p = boot(browser, 568, 320, True)
    p.set_default_timeout(10000)
    assert p.evaluate("""() => {
      const roll=rollSkills, date=today;
      try{
        for(let k=0;k<3;k++){
          legacy.chosen=(k+1)%3;
          resetRun(k);nextWave();
          const correct=(node,trigger=k===1?"С обычной сферой":"При ближней автоатаке")=>{
            const s=node.textContent;
            if(!s.includes(trigger)||/undefined|=>|function /.test(s))throw Error(s);
            if(k!==1&&/сфер|120 ед|Аи/.test(s))throw Error(s);
          };
          rollSkills=()=>[upgrades[6],advanced[0],upgrades[1]];
          reward();
          const cards=document.querySelectorAll(".choice");
          correct(cards[0]);correct(cards[1]);
          if((k===1)!==cards[0].textContent.includes("120 ед"))return false;
          if([...cards].some(el=>el.scrollWidth>el.clientWidth+1))return false;
          hero.skills=paths.find(p=>p.key==="echo").pair.slice();
          forkAfterCard("Тень ронина");
          document.querySelectorAll(".routeCard").forEach(el=>correct(el));
          showPaths(home,true);correct($("#panel"));
          today=()=>[6,10,2][k];dailyMenu();correct($("#panel"));
          runId="a";chapter=1;wave=0;crossroads();
          correct($(".curse"),k===1?"и обычная сфера":"Ближняя автоатака");
          $(".curse").click();
          pause();
          correct($("#panel"));
          if(!$("#panel").textContent.includes("Кровавый долг"))return false;
          resume();
          hero.shadow=true;hero.mirror=true;shots=[];
          shadowVolley(hero,0);
          if(shots.length!==4||shots.some(s=>s.safeTravel!==(k===1?120:0)))return false;
          if(!shots.every(s=>s.hits===shots[0].hits))return false;
        }
        return true;
      }finally{rollSkills=roll;today=date;}
    }""")
    p.close()

    p = boot(browser, 812, 375, True)
    p.set_default_timeout(12000)
    p.tap("#nextGoal")
    p.tap("#boost")
    p.wait_for_function("hero.drill.phase===1")
    p.tap("#strikeButton")
    p.wait_for_function("hero.drill.retry && hero.drill.guard.armored")
    # Use genuine multi-event touchscreen holds in Chromium.
    session = p.context.new_cdp_session(p)
    for button, ready, passed in [
        ("#strikeButton", "strikePress?.age>=chargeTime", "hero.drill.phase===2"),
        ("#technique", "hero.focus?.age>=chargeTime", "mode==='result'"),
    ]:
        box = p.locator(button).bounding_box()
        point = dict(x=box["x"] + box["width"] / 2, y=box["y"] + box["height"] / 2)
        session.send(
            "Input.dispatchTouchEvent", dict(type="touchStart", touchPoints=[point])
        )
        p.wait_for_function(ready)
        session.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
        p.wait_for_function(passed)
    assert p.evaluate(
        "localStorage.roninLesson==='done' && !legacy.forge.xp && !history4.length"
    )
    p.evaluate("home()")
    p.tap("#how")
    p.tap("#learn")
    p.tap("#stop")
    p.tap(".retire")
    assert p.evaluate("mode==='menu' && !document.body.hasAttribute('data-drill')")
    assert p.evaluate("""() => {
      const advance=seconds=>{for(let n=0;n<seconds*120&&mode==="run";n++)step(1/120)};
      for(let k=0;k<3;k++){
        legacy.owned=[0,1,2];legacy.chosen=k;
        const before=JSON.stringify(snapshot());
        startDrill();advance(22);
        if(foes.length!==3||remaining!==18)return false;
        dash(Math.PI);advance(2);
        if(!hero.drill.retry)return false;
        dash(0);advance(2);
        beginStrike("key");advance(.6);releaseStrike("key");advance(2);
        if(hero.drill.phase!==2)return false;
        beginArt("key");releaseArt("key");advance(2);
        if(!hero.drill.retry || hero.recharge)return false;
        beginArt("key");advance(.6);releaseArt("key");pause();resume();advance(4);
        if(mode!=="result"||JSON.stringify(snapshot())!==before)return false;
        home();
      }
      return true;
    }""")
    p.close()

    p = boot(browser, 960, 440)
    assert p.evaluate("""() => {
      const save=snapshot();
      save.legacy={...save.legacy,trail:1};
      if(validSave(save))return false;
      legacy.forge.catches=1;legacy.stamps[0]=1;legacy.raids=[100,0,0,0,0,0];legacy.circuit=[100,0,0];
      trailMenu();
      if(trailCount()!==4 || getComputedStyle($(".trailItem canvas")).position!=="static")return false;
      for(let n=1;n<=4;n++){
        document.querySelectorAll(".trailItem")[n-1].click();
        if(legacy.trail!==n||!validTrail(legacy))return false;
      }
      start();wave=2;nextWave();foes=[];seals=[];
      const h=hero;
      h.omen={gate:true,wait:0,r:27,x:h.x+100,y:h.y};
      omenTick(.01);draw();
      shots=[{x:50,y:110,vx:0,vy:0},{x:90,y:100,vx:0,vy:0,hits:new Set()}];
      dash(0);for(let n=0;n<24;n++)step(1/120);draw();
      if(h.omen||h.cd>0||h.slow<1.6||shots.length!==1||!shots[0].hits)return false;
      h.omen={gate:true,wait:-6.95};omenTick(.1);if(h.omen)return false;
      beginStrike("key");tickStrike(.7);releaseStrike("key");technique(false);
      if(h.moves.join()!=="0,1,1,0")return false;
      h.skills=upgrades.slice(0,4).map(u=>u[1]);cleared=1;suspendRun();
      const saved=snapshot();
      if(!validSave(saved))return false;
      saved.checkpoint={...saved.checkpoint,moves:[-1,0,0,0]};
      if(validSave(saved))return false;
      $("#continue").click();$(".routeCard").click();finish(false,true);showLog();
      return history4[0].moves.join()==="0,1,1,0" && history4[0].dashes===1 && $("#logEntries").textContent.includes("с зарядом 1");
    }""")
    p.close()

    # A test reward is bound to the profile. No practice or lesson farming.
    p = boot(browser, 780, 360, True)
    p.evaluate("startDrill(); finish(false,true); practice(0); skipScene(); reward()")
    assert p.evaluate("!legacy.firstSun")
    p.evaluate("home(); start(); reward()")
    assert "Первое солнце" in p.locator("#panel").inner_text()
    p.evaluate("home(); wardrobe(0)")
    p.locator('[data-look="2"]').tap()
    p.reload()
    assert p.evaluate("""() => {
      if(legacy.firstSun!==2 || outfitIndex(0)!==2 || !validSave(snapshot()))return false;
      const save=snapshot();
      save.legacy={...legacy,firstSun:3};if(validSave(save))return false;
      save.legacy={...legacy,firstSun:2,looks:1,trials:1};if(validSave(save))return false;
      const mask=shadowFigure(0).toDataURL();
      legacy.trials=1;wardrobe(0);
      document.querySelectorAll(".outfit")[1].click();
      if(legacy.firstSun!==1||outfitIndex(0)!==1||mask===shadowFigure(0).toDataURL())return false;
      document.querySelectorAll(".outfit")[2].click();
      if(legacy.looks||outfitIndex(0)!==2)return false;
      home();start();reward();return !hero.sunGift;
    }""")
    p.close()
