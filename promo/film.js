async () => {
  // Only this isolated recording page receives scripted controls and spawns.
  const sheet = async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    return im;
  };
  const paperArt = await sheet("art/dawn.webp"),
    titleArt = await sheet("art/title.webp"),
    swash = await sheet("art/brush.svg");
  await document.fonts.load("800 32px Mont", "Ронин 012");
  const film = document.createElement("canvas"),
    pen = film.getContext("2d", { alpha: false });
  let seed = 5;
  Math.random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  musicOn = sound = false;
  legacy.owned = [0, 1, 2];
  // Show a fresh line with each new heading, like the opening drill.
  const lineUp = (a) => {
    for (const d of [110, 178, 246])
      spawn("guard", hero.x + d * Math.cos(a), hero.y + d * Math.sin(a));
  };
  // Keep the game HUD in full-width boss shots. Avoid clipping the interface in close-ups.
  const wideHud = hud;
  hud = () => {
    dashIndicator();
    drawChain();
    hitBorder();
  };
  strikeHud = artHud = () => {};
  const closeHud = hud;
  const startShot = (name, vertical) => {
    film.width = vertical ? 720 : 1280;
    film.height = vertical ? 1280 : 720;
    hud =
      !vertical && ["crane", "crab", "lion"].includes(name)
        ? wideHud
        : closeHud;
    seed = 741;
    clock = 0;
    stick = null;
    legacy.firstSun = name === "gift" ? 2 : 1;
    if (name === "end") return;
    const k = { aya: 1, ren: 2, crab: 1, lion: 2, mist: 2 }[name] ?? 0;
    legacy.chosen = k;
    if (["crane", "crab", "lion"].includes(name)) {
      practice(7 + k);
      skipScene();
      hero.x = W / 2 - 120;
      hero.y = 490;
      const b = foes[0];
      b.x = W / 2 + 74;
      b.y = 255;
      b.wait = 0.22;
      if (k === 2) b.hp = b.max / 2;
    } else {
      resetRun(k);
      hero.origin = { aya: 3, ren: 1, mist: 2, gift: 6 }[name] ?? 0;
      nextWave();
      foes = [];
      hero.x = W / 2;
      hero.y = H / 2;
      if (name === "chain" || name === "mist") {
        hero.x -= 125;
        hero.y += 108;
        lineUp(0);
      } else {
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9;
          spawn(
            ["guard", "hunter", "brute", "wisp"][i % 4],
            hero.x + Math.cos(a) * 233,
            hero.y + Math.sin(a) * 207,
          );
        }
        beginArt("film");
      }
    }
    banner = noticeTime = 0;
    seals = [];
    spawnIn = strikeIn = 10;
  };
  const penText = (str, x, y, size, color, limit, align = "center") => {
    pen.fillStyle = color;
    pen.font = "800 " + size + "px Mont";
    pen.textAlign = align;
    pen.textBaseline = "middle";
    pen.fillText(str, x, y, limit);
  };
  const leafFall = (u, v) => {
    for (let j = 0; j < 16; j++)
      leaf(
        pen,
        (j * 411 + u * 50) % film.width,
        (j * 149 + u * 86) % (v ? 1280 : 720),
        4 + (j % 4) * 2,
        u * 2 + j,
        "#ae2418be",
      );
  };
  const brush = (x, y, w, h, write) => {
    pen.drawImage(swash, x, y, w, h);
    penText(write, x + w * 0.5, y + h * 0.51, h * 0.39, "#fff4d2", w * 0.77);
  };
  function frame([name, n, total, v, tag, line1, line2]) {
    if (n === 0) startShot(name, v);
    clock += 1 / 30;
    const t = n / 30,
      mid = film.width / 2;
    if (name === "end") {
      if (v) {
        pen.drawImage(paperArt, 0, 0, 435, 915, 0, 0, 720, 1280);
        pen.drawImage(paperArt, 730, 0, 942, 941, 0, 340, 720, 720);
        const wash = pen.createLinearGradient(0, 320, 0, 550);
        wash.addColorStop(0, "#f7e6c9");
        wash.addColorStop(1, "#f7e6c900");
        pen.fillStyle = wash;
        pen.fillRect(0, 338, 720, 220);
        pen.drawImage(titleArt, 100, 92, 520, 305);
        brush(44, 946, 632, 120, "Сыграй бесплатно");
        penText("Android  /  Браузер", 360, 1111, 32, "#301812", 605);
      } else {
        pen.drawImage(paperArt, 0, 0, 1280, 720);
        pen.drawImage(titleArt, 88, 103, 515, 302);
        brush(79, 430, 538, 99, "Сыграй бесплатно");
        penText("Android  /  Браузер", 342, 564, 26, "#331c16", 485);
      }
      leafFall(t, v);
    } else {
      const boss = foes.find((e) => e.type === "lord");
      if (["chain", "mist"].includes(name)) {
        if (n === 20 || n === 38) lineUp(n === 20 ? -Math.PI / 2 : Math.PI);
        if (n === 7 || n === 25 || n === 43)
          dash({ 7: 0, 25: -Math.PI / 2, 43: Math.PI }[n]);
        if (n === 55 && hero.longest !== 3)
          throw Error("Missed dash " + hero.longest);
        if (n === 56) technique();
      } else if (boss) {
        if (name === "crane") {
          if (n === 22) stick = { dx: -15, dy: -70 };
          if (n === 37) stick = null;
        }
        if (name === "crab" && n === 34 && boss.cast?.shards?.length)
          dash(aim(hero, closestStrikeTarget(hero, boss.cast.shards)));
        if (n === 45 && name !== "crab") dash(aim(hero, boss));
        if (n === 54 && beginStrike("film")) {
          strikePress.angle = aim(hero, boss);
          releaseStrike("film");
        }
        if (n === 64) technique();
      } else if (n === 19) releaseArt("film");
      if (mode !== "run") throw Error(mode + " " + name + " " + n);
      for (let k = 0; k < 4; k++) step(1 / 120);
      draw();
      const enter = Math.min(1, n / 6);
      if (v) {
        pen.fillStyle = "#22151a";
        pen.fillRect(0, 0, 720, 1280);
        pen.drawImage(paperArt, 0, 0, 1440, 480, 0, 0, 720, 240);
        pen.drawImage(field, 370, 95, 540, 540, 0, 216, 720, 720);
        for (const y of [216, 936]) {
          line(pen, "#26181b", 10, 0, y, 720, y);
          line(pen, "#eeae50", 3, 0, y, 720, y);
        }
        const fade = pen.createLinearGradient(375, 0, 594, 0);
        fade.addColorStop(0, "#faeacc");
        fade.addColorStop(1, "#faeacc00");
        pen.fillStyle = fade;
        pen.fillRect(365, 0, 286, 210);
        penText(tag, 50, 83, 27, "#a92614", 458, "left");
        penText(line1, 47, 146, 48, "#24100d", 475, "left");
        penText(line2, 45, 1003, 36, "#ffe7bb", 590, "left");
        penText("АЛЫЙ  РОНИН", 47, 1094, 26, "#eba948", 410, "left");
        line(pen, "#7d5140", 3, 45, 1050, 605, 1050);
        line(pen, "#f7c066", 3, 45, 1050, 45 + (560 * n) / total, 1050);
        pen.save();
        pen.translate(543, 0);
        perform(pen, hero.kind, 135, 1180, "rest", t / 4);
        pen.restore();
      } else {
        // Keep the boss bar visible on wide shots. Punch in for the three melee actions.
        const scale = boss ? 1 : 1.415;
        pen.drawImage(
          field,
          640 - 640 / scale,
          360 - 360 / scale,
          1280 / scale,
          720 / scale,
          0,
          0,
          1280,
          720,
        );
        const grad = pen.createLinearGradient(0, 504, 0, 720);
        grad.addColorStop(0, "#130c1400");
        grad.addColorStop(1, "#130c14ed");
        pen.fillStyle = grad;
        pen.fillRect(0, 505, 1280, 215);
        pen.save();
        pen.translate(-28 * (1 - enter), 0);
        brush(28, 572, 370, 86, tag);
        penText(line1, 409, 616, 43, "#fff5d8", 775, "left");
        pen.restore();
      }
      if (n < 3) {
        pen.fillStyle = "rgba(255,230,177," + (0.18 - 0.06 * n) + ")";
        pen.fillRect(0, 0, film.width, film.height);
      }
    }
    return film.toDataURL("image/jpeg", 0.955).split(",")[1];
  }
  window.filmFrame = frame;
};
