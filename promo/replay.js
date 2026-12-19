({ seed, profile, kind = 0, style = "hunt", old = false, stop = 50 }) => {
  // Isolated browser. Seed the game once, never change waves, health, cooldowns or enemies.
  const rush = {};
  let state = seed,
    n = 0,
    log = [],
    calls = [],
    lastHP = 0,
    lastWave = 0,
    lastChain = 0,
    active = 0,
    render = false;
  const rand = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  Math.random = rand;
  Date.now = () => 1782503010200 + seed;
  sound = false;
  if (typeof musicOn !== "undefined") musicOn = false;
  const event = (type, ...info) => log.push([n, totalWave(), type, ...info]);
  tone = (a, b, len, v = 0.06, type = "sine", delay = 0) => {
    if (render) calls.push([n, a, b, len, v, type, delay]);
  };
  if (!old) {
    const show = drawScene;
    drawScene = () => {
      if (render) {
        const restore = state;
        show();
        state = restore;
      }
    };
    if (kind || profile) {
      showRoster();
      document.querySelectorAll(".character")[kind].click();
      if (legacy.chosen !== kind) throw Error("Need an earned unlock");
      if (kind === 0 && legacy.firstSun === 1) {
        wardrobe(0);
        document.querySelectorAll(".outfit")[2].click();
      }
      home();
    }
  }
  start();
  function menu() {
    if (mode === "passage") event("choice");
    let btn;
    if (mode === "reward") {
      const order = [
        "Тень ронина",
        "Зеркало",
        "Попутный ветер",
        "Раскат грома",
        "Дух огня",
        "Оберег",
        "Маска они",
        "Метеор",
        "Лунный серп",
        "Второе дыхание",
        "Сияние",
        "Белая метель",
        "Сила",
        "Буря",
      ];
      const priority = (c) =>
        order.includes(c[1]) ? order.indexOf(c[1]) : 100;
      const i = choices.indexOf(
        [...choices].sort((a, b) => priority(a) - priority(b))[0],
      );
      btn = document.querySelectorAll(".choice")[i];
      event("card", choices[i][1]);
    } else if (mode === "road" || mode === "fork") btn = $(".routeCard");
    else if (mode === "style") btn = $(".other");
    else if (mode === "passage" || mode === "ending")
      btn = $("#panel .primary");
    if (!btn) throw Error(mode + " " + $("#panel").textContent.slice(0, 40));
    btn.click();
  }
  function move() {
    const h = hero,
      boss = foes.find((e) => e.type === "lord");
    let dx = 0,
      dy = 0;
    const angle = n * 0.0045,
      radius = boss ? 155 : 230;
    const to = boss || { x: W / 2, y: H / 2 };
    const a = aim(h, to);
    if (boss) {
      dx = Math.cos(a) * 0.95 - 0.52 * Math.sin(a);
      dy = Math.sin(a) * 0.95 + 0.52 * Math.cos(a);
    } else {
      dx = to.x + Math.cos(angle) * radius - h.x;
      dy = to.y + Math.sin(angle) * 155 - h.y;
    }
    const wait = style === "risk" && totalWave() > 5;
    const clutch = style === "clutch" && !boss;
    const siege = style === "duel" && boss;
    const cautious = wait || clutch || siege;
    if (cautious) {
      dx = dy = 0;
    }
    const norm = Math.hypot(dx, dy) || 1;
    stick = { dx: (45 * dx) / norm, dy: (45 * dy) / norm };
    if (h.special || h.dash > 0) return;
    const nearby = foes.filter((e) => dist(h, e) < 305);
    const closest = nearby.sort((a, b) => dist(h, a) - dist(h, b))[0];
    let best = -1,
      dir = null,
      count = 0;
    if (h.cd <= 0) {
      for (let k = 0; k < 48; k++) {
        const d = (k * Math.PI) / 24,
          x = h.x + 244 * Math.cos(d),
          y = h.y + 244 * Math.sin(d);
        const hit = (e) => {
          const u = Math.max(
            0,
            Math.min(
              1,
              ((e.x - h.x) * (x - h.x) + (e.y - h.y) * (y - h.y)) / 59536,
            ),
          );
          return (
            Math.hypot(e.x - h.x - (x - h.x) * u, e.y - h.y - (y - h.y) * u) <
            e.r + 29
          );
        };
        const num = nearby.filter(hit).length;
        if (!num) continue;
        const value =
          num * 5 +
          (num >= 3 ? 13 : 0) +
          (boss && hit(boss) ? 8 : 0) -
          Math.hypot(x - W / 2, y - H / 2) / 270;
        if (value > best) {
          best = value;
          dir = d;
          count = num;
        }
      }
    }
    const last = h.hp === 1;
    if (
      dir !== null &&
      (count >= 3 ||
        (!cautious &&
          (boss || count >= 2 || (closest && dist(h, closest) < 100))) ||
        (last && !wait)) &&
      (!cautious || (last && !wait))
    ) {
      dash(dir);
      event("dash", count, h.hp);
      return;
    }
    if (old) return;
    if (h.focus) {
      if (h.focus.age >= 0.55) {
        releaseArt("film");
        event("art", foes.length, h.hp);
      }
      return;
    }
    if (strikePress) {
      if (strikePress.age >= 0.55) {
        releaseStrike("film");
        event("strike", h.hp);
      }
      return;
    }
    if (wait || (cautious && !last)) return;
    if (
      !h.recharge &&
      (nearby.length >= 4 ||
        (boss && dist(h, boss) < 390) ||
        (foes.length >= 9 && closest))
    ) {
      beginArt("film");
    } else if (
      !h.strikeCD &&
      closest &&
      (boss || nearby.length > 1 || h.cd > 0)
    ) {
      beginStrike("film");
    }
  }
  function advance() {
    while (!["run", "scene", "result"].includes(mode)) {
      menu();
    }
    if (mode === "result" || totalWave() > stop) return false;
    if (lastWave !== totalWave()) {
      lastWave = totalWave();
      event("wave", hero.hp, hero.skills.length);
      active = 0;
    }
    const before = old ? null : scene?.kind;
    if (mode === "scene") sceneFrame(1 / 30);
    else {
      if (n % 3 === 0) move();
      for (let i = 0; i < 4 && mode === "run"; i++) step(1 / 120);
      if (render && mode === "run") {
        const restore = state;
        draw();
        state = restore;
      }
    }
    if (!old && scene?.kind !== before && scene) event(scene.kind, hero.hp);
    if (hero.hp !== lastHP) {
      event("hp", hero.hp, foes.length, +hero.cd.toFixed(2));
      lastHP = hero.hp;
    }
    if (hero.chain !== lastChain) {
      lastChain = hero.chain;
      if (lastChain) event("chain", lastChain, hero.hp);
    }
    if (n % 30 === 0)
      event(
        "tick",
        hero.hp,
        foes.length,
        Math.round(foes.find((e) => e.type === "lord")?.hp || 0),
        Math.round(hero.x),
        Math.round(hero.y),
        kills,
      );
    if (!old && hero.special?.path && !hero.kind) {
      const s = hero.special;
      const phase = ((s.age / s.duration) * s.path.length) / 0.8;
      const hit = s.path[Math.floor(phase)];
      if (hit)
        rush[n] = [
          Math.round(hit.e.x + hit.face * ((phase % 1) - 0.5) * 100),
          Math.round(hit.e.y),
        ];
    }
    clock += 1 / 30;
    n++;
    active++;
    return true;
  }
  window.tape = {
    portrait() {
      hud = () => {};
      if (!old) {
        artHud = strikeHud = () => {};
      }
    },
    scan(max) {
      while (n < max && advance());
      return { n, log, rush, profile: JSON.stringify(legacy), mode };
    },
    seek(target) {
      while (n < target && advance());
      return n;
    },
    frame() {
      render = true;
      const ok = advance();
      render = false;
      if (!ok) throw Error("End " + n);
      return [
        field.toDataURL("image/jpeg", 0.95).split(",")[1],
        Math.round(hero.x),
        Math.round(hero.y),
        mode,
        hero.hp,
        totalWave(),
        hero.max,
        +Math.max(0, hero.cd).toFixed(2),
        Math.ceil(remaining),
        foes.length,
        hero.chain || 0,
        Math.ceil(foes.find((e) => e.type === "lord")?.hp || 0),
      ];
    },
    pick() {
      menu();
      return mode;
    },
    data() {
      return { n, log, calls };
    },
  };
};
