"use strict";
// Index by difficulty and hero. Zero means no clear, otherwise elapsed tenths.
function validRaids(a) {
  return (
    a === undefined ||
    (Array.isArray(a) &&
      a.length === 6 &&
      a.every((n) => Number.isInteger(n) && n >= 0 && n <= 1100))
  );
}
function raidTenths() {
  return Math.ceil(time * 10 - 1e-7);
}
function medal(n) {
  return n <= 420 ? "Золото" : n <= 700 ? "Серебро" : "Бронза";
}
function raidTime(n) {
  return (n / 10).toFixed(1).replace(".", ",") + " с";
}
function raidMenu(kind = legacy.chosen, hard = false) {
  const record = legacy.raids?.[kind + (hard ? 3 : 0)];
  const row = (items, id) =>
    '<div class="raidRow">' +
    items
      .map(
        (v, i) =>
          '<button aria-pressed="' + (i === id) + '">' + v + "</button>",
      )
      .join("") +
    "</div>";
  dialog(
    "raidMenu",
    "Ночной рейд",
    "<p>За 110 секунд зажги три маяка, одолей двух стражей и Часового луны.</p>" +
      row(
        roster.map((h, i) => {
          const best = legacy.raids?.[i + (hard ? 3 : 0)];
          return h.name + (best ? " · " + medal(best) : "");
        }),
        kind,
      ) +
      row(["Обычный", "Затмение · враги сильнее"], +hard) +
      "<p><b>" +
      (record
        ? medal(record) + " · " + raidTime(record)
        : "Первая победа · +" + (hard ? 3 : 2) + " ◆") +
      '</b>　Золото до 42 с · Серебро до 70 с</p><div class="raidStart">Выбери школу для старта</div>',
    schoolCards(kind, (s) => startRaid(kind, s, hard)),
    home,
  );
  document
    .querySelectorAll(".raidRow button")
    .forEach(
      (btn, i) =>
        (btn.onclick = () =>
          i < 3 ? raidMenu(i, hard) : raidMenu(kind, i === 4)),
    );
}
function startRaid(kind, style, hard) {
  resetRun(kind);
  hero.charm = hero.relic = -1;
  hero.hard = false;
  hero.style = style;
  hero.raid = { hard, lit: 0, hold: 0, guards: [], round: 0 };
  nextWave();
  spawnIn = 0.3;
}
function endRaid(win, reason) {
  const { kind, style, raid: r } = hero;
  if (r.finished) return;
  r.finished = true;
  const slot = kind + (r.hard ? 3 : 0),
    elapsed = Math.max(1, Math.min(1100, raidTenths())),
    prev = legacy.raids?.[slot] || 0;
  const prize = win && !prev ? (r.hard ? 3 : 2) : 0;
  let detail = win ? medal(elapsed) + " · " + raidTime(elapsed) : raidGoal();
  if (win && (!prev || elapsed < prev)) {
    legacy.raids = legacy.raids ?? Array(6).fill(0);
    legacy.raids[slot] = elapsed;
    legacy.jade += prize;
    if (prize) earnXp(15);
    saveLegacy();
    detail += prize ? " · +" + prize + " ◆ · +15 опыта" : " · Новый рекорд";
    if (!persistent) detail += " · Запись недоступна";
  } else if (prev) detail += " · Рекорд " + raidTime(prev);
  dialog(
    "result",
    win ? "Озеро свободно" : reason,
    "<p>" +
      roster[kind].name +
      " · " +
      schools[kind][style - 1][0] +
      " · " +
      (r.hard ? "Затмение" : "Обычный") +
      "</p><p><b>" +
      detail +
      "</b><br>Побеждено врагов · " +
      kills +
      "</p>",
    [
      ["Ещё раз", () => startRaid(kind, style, r.hard), "primary"],
      ["Сменить героя или школу", () => raidMenu(kind, r.hard)],
      ["В меню", home],
    ],
  );
}
function beacon(i) {
  const [x, y] = [
    [0.22, 0.44],
    [0.53, 0.74],
    [0.745, 0.36],
  ][i];
  return { x: x * W, y: y * H };
}
function raidGoal() {
  const r = hero.raid;
  return r.boss
    ? "Часовой луны · " +
        Math.max(0, Math.ceil((r.boss.hp / r.boss.max) * 100)) +
        "%"
    : r.lit < 3
      ? "Стой в круге маяка · " + r.lit + "/3"
      : "Победи стражей в золоте · " +
        r.guards.filter((e) => e.hp <= 0).length +
        "/2";
}
function raidTick(dt) {
  const r = hero.raid;
  noticeTime -= dt;
  if (r.lit < 3) {
    const p = beacon(r.lit);
    if (dist(hero, p) < 89) r.hold += dt;
    if (r.hold >= 2) {
      burst(p.x, p.y, "#aaffde", 25);
      chime();
      r.hold = 0;
      r.lit++;
      if (r.lit === 3) {
        for (const [type, x, y] of [
          ["brute", 0.32, 0.42],
          ["hunter", 0.6, 0.79],
        ]) {
          spawn(type, x * W, y * H);
          const e = foes[foes.length - 1];
          e.elite = true;
          e.points *= 3;
          e.r *= 1.22;
          e.arrival = 0.8;
          e.hp = e.max = (type === "hunter" ? 24 : 32) * (r.hard ? 1.5 : 1);
          r.guards.push(e);
        }
      }
    }
  } else if (!r.boss && r.guards.every((e) => e.hp <= 0)) {
    spawn("lord", hero.x < W / 2 ? W * 0.73 : W * 0.27, H * 0.46);
    const b = (r.boss = foes[foes.length - 1]);
    b.clockwork = true;
    b.hp = b.max = r.hard ? 255 : 170;
    b.wait = 1.6;
    b.turn = 0;
    hero.hp = Math.min(hero.max, hero.hp + 2);
    hero.inv = 1.4;
    shots = shots.filter((s) => s.hits);
    announce("Часовой луны · уходи с красных линий");
    syncMusic();
  }
  if (spawnIn <= 0) {
    spawnIn = (r.boss ? 2.9 : 1.55) * (r.hard ? 0.72 : 1);
    if (foes.length < 15) {
      const pack = r.boss
        ? ["wisp", "hunter", "wisp", "monk"]
        : ["wisp", "hunter", "brute", "wisp", "monk", "guard"];
      spawn(pack[r.round++ % pack.length]);
      if (r.hard) foes[foes.length - 1].v *= 1.25;
      if (!r.boss) spawn("wisp");
    }
  }
}
// A cast locks both its origin and directions until the flash resolves.
function clockMove(e, dt) {
  e.flash -= dt;
  const rage = e.hp <= e.max / 2,
    hard = hero.raid.hard;
  if (rage && !e.awake) {
    e.awake = true;
    announce("Затмение · берегись перекрёстных лучей");
    chime();
  }
  if (e.open > 0) {
    e.open -= dt;
    return;
  }
  if (dist(hero, e) < e.r + 10) damage("Часовой луны");
  if (e.pulse) {
    const p = e.pulse;
    p.left -= dt;
    if (p.left <= 0 && !p.fired) {
      p.fired = true;
      tone(320, 55, 0.24, 0.1);
      for (const a of p.angles) {
        const x = Math.cos(a),
          y = Math.sin(a);
        if (p.bolts)
          shots.push({
            x: p.x,
            y: p.y,
            vx: x * 215,
            vy: y * 215,
            cause: "Лунный залп",
          });
        else if (Math.abs((hero.x - p.x) * y - (hero.y - p.y) * x) < 29)
          damage("Луч затмения");
      }
    }
    if (p.left < -0.21) {
      e.pulse = null;
      if (!p.bolts) {
        e.open = 0.95;
        label(e.x, e.y - 74, "В атаку!", "#a7ffdf");
      }
    }
    return;
  }
  const a = aim(e, hero);
  if ((e.wait -= dt) <= 0) {
    const bolts = ++e.turn % 2 === 0;
    const n = bolts ? (rage ? 14 : 9) : rage ? 3 : 1;
    const delay = hard ? 0.84 : 1.12;
    e.pulse = {
      x: e.x,
      y: e.y,
      bolts,
      left: delay,
      delay,
      angles: Array.from(
        { length: n },
        (_, i) => a + ((bolts ? TAU : Math.PI) * i) / n,
      ),
    };
    e.wait = (rage ? 1.1 : 1.65) * (hard ? 0.76 : 1);
    tone(340, 750, 0.23);
  } else if (dist(hero, e) > 108) {
    e.x += Math.cos(a) * dt * 86;
    e.y += Math.sin(a) * dt * 86;
  }
}
function clockFace(ctx, e) {
  const t = quietMotion.matches ? 0 : time,
    glow = e.flash > 0 ? "#fff" : e.hp <= e.max / 2 ? "#ff674c" : "#54fff3";
  ctx.save();
  ctx.translate(e.x, e.y);
  oval(ctx, "#09182888", 0, 46, 49, 10);
  if (e.open > 0) {
    drawRing(ctx, 0, 0, 77, "#1b2435", 9);
    drawRing(ctx, 0, 0, 77, "#74ffca", 6, -Math.PI / 2, (TAU * e.open) / 0.95);
  }
  ctx.rotate(t * 0.64);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    poly(ctx, "#542439", [-14, -37, 0, -72, 14, -37]);
    poly(ctx, "#ffd77d", [-10, -38, 0, -67, 10, -38]);
    poly(ctx, i % 3 ? "#a5482e" : glow, [-6, -40, 0, -58, 6, -40]);
  }
  oval(ctx, "#1b1529", 0, 0, 45);
  drawRing(ctx, 0, 0, 45, "#ffd98a", 4);
  ctx.rotate(-t * 1.52);
  for (let j = 0; j < 4; j++)
    drawRing(ctx, 0, 0, 36, glow, 3, (j * Math.PI) / 2, 1.3);
  ctx.rotate(t * 0.88);
  oval(ctx, "#fff4cf", 0, 0, 32, 19);
  const a = aim(e, hero),
    x = 9 * Math.cos(a),
    y = 4 * Math.sin(a);
  oval(ctx, "#48182b", x, y, 16);
  oval(ctx, glow, x, y, 13);
  oval(ctx, "#1c1128", x, y, 5, 12);
  oval(ctx, "white", x - 5, y - 6, 4);
  ctx.restore();
}
function raidHud() {
  const r = hero.raid,
    y = W < 1040 ? 123 : 106;
  c.save();
  if (Math.abs(hero.x - W / 2) < 240 && hero.y < y + 65) c.globalAlpha = 0.48;
  strip(W / 2 - 203, y - 19, 406, r.boss ? 53 : 40, "#10152af0");
  text(raidGoal(), W / 2, y, 20, "#fff0c8");
  if (r.boss)
    meter(
      W / 2 - 188,
      y + 15,
      376,
      12,
      clamp(r.boss.hp / r.boss.max, 0, 1),
      "#ff5949",
    );
  c.restore();
}

const lake = document.createElement("canvas");
function lakeArt() {
  lake.width = Math.ceil(W);
  lake.height = Math.ceil(H);
  const g = lake.getContext("2d");
  let seed = 786;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function glow(x, y, r, color) {
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    oval(g, light, x, y, r);
  }
  const grad = g.createLinearGradient(0, 0, 0, H);
  for (const [t, hue] of [
    [0, "#17152e"],
    [0.235, "#6dc1c1"],
    [0.24, "#286682"],
    [0.63, "#174665"],
    [1, "#11253e"],
  ])
    grad.addColorStop(t, hue);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const moon = W * 0.71;
  for (let i = 0; i < 140; i++)
    oval(g, "#fff9c1a6", W * rand(), rand() * 151, rand() * 1.7);
  glow(moon, 109, 220, "#ffeec7");
  oval(g, "#fff6cf", moon, 109, 63);
  for (let j = 0; j < 3; j++) {
    let ridge = [-20, 174];
    for (let x = -20; x < W + 31; x += 30)
      ridge.push(
        x,
        105 + 22 * j + Math.sin(j * 2.7 + x * 0.016) * 21 + rand() * 22,
      );
    poly(g, ["#3a688598", "#254860", "#182e47"][j], [...ridge, W + 30, 178]);
  }
  for (let i = 0; i < 1100; i++) {
    const y = 178 + rand() * (H - 178),
      x = rand() * W;
    line(
      g,
      Math.abs(moon - x) < (y - 80) * rand() * 0.65 ? "#fff0b328" : "#89ccef1f",
      1 + rand() * 2,
      x,
      y,
      x + 12 + rand() * 64,
      y,
    );
  }
  for (const x of [W * 0.16, W * 0.87]) {
    for (const sign of [-1, 1]) {
      const u = x + sign * 50;
      line(g, "#13203a", 12, u, 97, u + sign * 7, 189);
      line(g, "#e2693a", 3, u, 102, u + sign * 7, 172);
      line(g, "#141d34", 3, x + sign * 73, 92, x + sign * 73, 121);
      glow(x + sign * 73, 124, 44, "#ff7b32");
      oval(g, "#ff7839", x + sign * 73, 124, 9, 13);
      oval(g, "#ffe69a", x + sign * 73, 124, 5, 11);
    }
    line(g, "#11192e", 9, x - 75, 120, x + 75, 120);
    line(g, "#c35336", 9, x - 87, 82, x - 54, 93, x + 54, 93, x + 87, 82);
    line(g, "#13182c", 10, x - 95, 74, x - 54, 86, x + 54, 86, x + 95, 74);
  }
  const shore = 218;
  poly(g, "#193849", [
    -6,
    shore + 58,
    93,
    shore,
    W - 93,
    shore,
    W + 6,
    shore + 58,
    W + 6,
    H,
    0,
    H,
  ]);
  for (let j = 0; j < 10; j++) {
    const y = shore + j * 56;
    for (let x = -(j % 2) * 82; x < W; x += 164) {
      if (!j && (x < 0 || x + 164 > W)) continue;
      g.fillStyle = ["#39636c", "#335a66", "#335d6a", "#365e69"][
        Math.floor(rand() * 4)
      ];
      g.fillRect(x + 1, y + 1, 162, 54);
      line(g, "#a4ded32c", 2, x + 2, y + 2, x + 161, y + 2);
    }
  }
  for (let i = 0; i < 8300; i++)
    oval(
      g,
      "#13203326",
      rand() * W,
      shore + rand() * (H - shore),
      rand() * 3,
      rand() * 1.5,
    );
  for (const r of [131, 144, 228, 237])
    drawRing(g, W / 2, H * 0.63, r, "#b8e4ce27", 3);
  for (let i = 0; i < 16; i++) {
    g.save();
    g.translate(W / 2, H * 0.63);
    g.rotate((i * TAU) / 16);
    poly(g, "#e0db9320", [-25, 152, 0, 218, 25, 152, 0, 165]);
    g.restore();
  }
  for (let x of [20, W - 20])
    for (let y of [228, H - 67]) {
      line(g, "#14152a", 10, x, y - 20, x, y + 55);
      glow(x, y, 97, "#fc7b3d");
      oval(g, "#e65b3b", x, y, 17, 26);
      oval(g, "#ffd280", x, y, 11, 23);
      for (let j = -1; j < 2; j++)
        line(g, "#af4926", 2, x - 17, y + j * 10, x + 17, y + j * 10);
      poly(g, "#15142a", [x - 28, y - 22, x, y - 43, x + 28, y - 22]);
    }
}
function paintNight() {
  if (lake.width !== Math.ceil(W) || lake.height !== Math.ceil(H)) lakeArt();
  c.drawImage(lake, -4, -4, W + 8, H + 8);
  const r = hero.raid,
    t = quietMotion.matches ? 0 : time;
  for (let i = 1; i <= 53; i++)
    diamond(
      (i * 97 + t * 9) % W,
      H - ((i * 193 + t * 19) % H),
      2 + Math.sin(i + t * 2),
      "#fbdd8dbb",
    );
  for (let i = 0; i < 3; i++) {
    const { x, y } = beacon(i);
    if (i === r.lit) {
      oval(c, "#49fbd933", x, y, 89);
      ring(x, y, 89, "#163143", 10);
      ring(x, y, 89, "#7afce5", 3);
      if (r.hold)
        ring(x, y, 89, "#ffd05e", 10, -Math.PI / 2, (TAU * r.hold) / 2);
      for (let j = 0; j < 4; j++)
        ring(
          x,
          y,
          98 + 3 * Math.sin(t * 4),
          "#fff0a6",
          4,
          t + (j * TAU) / 4,
          0.43,
        );
      diamond(x, y, 25, "#164252");
      diamond(x, y, 17, "#9effef");
      diamond(x, y, 10, "#127772");
    } else if (i < r.lit) {
      ring(x, y, 28, "#d1fff98a", 2);
      diamond(x, y, 12, "#ffd77c");
    }
  }
  const p = r.boss?.pulse;
  if (!p) return;
  const length = Math.hypot(W, H);
  for (const a of p.angles) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(a);
    if (p.bolts) {
      line(c, "#700d37", 8, 45, 0, 163, 0);
      line(c, "#ffcb71", 4, 45, 0, 163, 0);
    } else {
      line(c, p.fired ? "#fff3b3" : "#ff193e66", 58, -length, 0, length, 0);
      for (const y of [-29, 29]) line(c, "#ffc397", 3, -length, y, length, y);
      line(
        c,
        p.fired ? "white" : "#ff3e42",
        p.fired ? 26 : 2 + 10 * (1 - p.left / p.delay),
        -length,
        0,
        length,
        0,
      );
    }
    c.restore();
  }
}
