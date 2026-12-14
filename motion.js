"use strict";
const quietMotion = matchMedia("(prefers-reduced-motion: reduce)");
// Coordinates in a normalized 800 x 400 atlas. Preserve the baseline as poses change.
const strides = [
  [0, 133, 267, 400, 535, 670, 800],
  [0, 134, 269, 399, 536, 671, 800],
  [0, 133, 269, 400, 534, 668, 800],
];
const actions = [
  [0, 127, 277, 407, 537, 664, 800],
  [0, 132, 275, 408, 533, 658, 800],
  [0, 131, 274, 405, 535, 661, 800],
];
function pose(ctx, id, action, index, height, feet) {
  const img = document.getElementById(action ? "action" : "stride");
  if (!img.naturalWidth) return paintPortrait(ctx, id, height, feet - height);
  const columns = (action ? actions : strides)[id];
  const x = columns[index],
    w = columns[index + 1] - x;
  const rows = action ? [0, 135, 263, 400] : [0, 131, 262, 400];
  const y = rows[id],
    h = rows[id + 1] - y;
  const factor = img.naturalWidth / 800;
  const s = height / 112;
  const ground = action ? [127, 255, 391][id] : [120, 254, 390][id];
  const anchor = action && index === 1 ? 0.44 : 0.5;
  ctx.drawImage(
    img,
    x * factor,
    y * factor,
    w * factor,
    h * factor,
    -w * anchor * s,
    feet - (ground - y) * s,
    w * s,
    h * s,
  );
}
function heroMotion(ctx, h) {
  const id = hero.kind,
    trail = h !== hero;
  if (trail || h.dash > 0) {
    pose(ctx, id, true, 1, 74, 22);
  } else if (h.hp <= 0) {
    pose(ctx, id, true, 5, 78, 24);
  } else if (h.recoil > 0) {
    ctx.translate(-6 * Math.sin((h.recoil / 0.21) * Math.PI), 0);
    pose(ctx, id, true, 3, 78, 24);
  } else if (h.swing > 0) {
    const f = h.swing > 0.18 ? 1 : h.swing > 0.065 ? 2 : 0;
    ctx.translate(f === 1 ? 7 : 0, 0);
    pose(ctx, id, true, f, 79, 24);
  } else if (h.running) {
    const f = Math.floor(h.walk * 1.1) % 6;
    pose(ctx, id, false, f, 77, 24);
  } else {
    const breath = quietMotion.matches ? 0 : Math.sin(time * 3) * 1.6;
    paintPortrait(ctx, id, 80 + breath, -54 - breath);
  }
}
function dissolve(f, t) {
  const e = f.actor;
  c.globalAlpha = 1 - t * t;
  c.translate(f.dir * t * 26, -Math.sin(Math.PI * t) * 14);
  c.rotate(t * f.dir * 0.85);
  // Rising brush strokes erase the defeated spirit from the feet up.
  c.beginPath();
  c.rect(-90, -96, 180, 158 * (1 - t));
  c.clip();
  paintEnemy(c, e);
}
let scene = null;
function beginScene(kind) {
  if (quietMotion.matches) return resolveScene(kind);
  scene = {
    kind,
    age: 0,
    duration: kind === "intro" ? 1.5 : kind === "victory" ? 1.28 : 0.97,
  };
  change("scene");
  acc = 0;
  if (kind === "intro") {
    tone(109, 49, 0.55, 0.13, "triangle");
    tone(220, 330, 0.66, 0.05, "sine", 0.14);
  } else if (kind === "victory") {
    tone(900, 65, 0.25, 0.12, "triangle", 0.13);
    tone(147, 73, 0.56, 0.11, "triangle", 0.24);
  } else tone(240, 58, 0.65, 0.085);
}
function resolveScene(kind) {
  scene = null;
  if (kind === "intro") {
    banner = 0;
    resume();
    if (document.hidden) pause();
  } else if (kind === "victory") reward();
  else finish(false);
}
function skipScene() {
  if (mode === "scene" && scene) resolveScene(scene.kind);
}
function sceneFrame(dt) {
  if (document.hidden) return;
  scene.age += dt;
  if (scene.age >= scene.duration) {
    skipScene();
    return;
  }
  drawScene();
}
function sceneBoss(x, y, size) {
  c.save();
  c.translate(x, y);
  const cell = spiritCell();
  if (cell >= 0) spiritImage(c, cell, size);
  else if (atlas.naturalWidth) {
    if (eclipse()) c.filter = "hue-rotate(260deg)";
    c.scale(-1, 1);
    sprite(c, "oni", size, -size / 2);
  }
  c.restore();
}
function drawScene() {
  const { kind, age, duration } = scene,
    t = age / duration;
  const entry = kind === "intro",
    fallen = kind === "fallen";
  const accent = fallen
    ? "#9b2518"
    : ["#b12212", "#235e93", "#ce440f", "#702b89", "#06695c"][encounter()];
  const ease = (n) => 1 - (1 - clamp(n, 0, 1)) ** 3;
  const arrive = ease(t * 4);
  const wide = W > 1000;
  const x = W * (wide ? 0.705 : 0.69),
    y = H * 0.49;
  const size = Math.min(380, W * 0.39);
  const left = W * 0.092;
  c.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
  c.save();
  atmosphere();
  c.fillStyle = "#190f13b9";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#120e12";
  c.fillRect(0, 0, W, 56 * arrive);
  c.fillRect(0, H - 56 * arrive, W, 56 * arrive);
  c.translate(0, (1 - arrive) * 35);
  const radius = size * 0.53 * arrive;
  oval(c, accent, x, y, radius);
  ring(x, y, radius + 10, "#ffd78a", 2, -t * 2, TAU * 0.86);
  ring(x, y, radius + 17, "#ffd78a99", 4, t * 3, TAU * 0.51);
  c.save();
  c.translate(left - 32, H * 0.42);
  c.rotate(-0.045);
  const span = W * 0.52 * arrive;
  poly(c, "#191315ee", [
    0,
    -57,
    span * 0.98,
    -68,
    span * 0.91,
    -51,
    span,
    -46,
    span * 0.9,
    23,
    span * 0.96,
    21,
    span * 0.86,
    59,
    0,
    66,
  ]);
  for (let i = 0; i < 8; i++)
    line(
      c,
      "#221517af",
      2,
      4,
      70 + i,
      span * (0.6 + 0.15 * Math.sin(i)),
      55 + i,
    );
  c.restore();
  if (fallen) {
    c.save();
    c.translate(x, y);
    pose(
      c,
      hero.kind,
      true,
      t < 0.18 ? 3 : t < 0.55 ? 4 : 5,
      size * 0.72,
      size * 0.3,
    );
    c.restore();
  } else if (entry) {
    sceneBoss(
      x + (1 - arrive) * size,
      y + Math.sin(age * 5) * 5,
      size * (0.92 + 0.1 * t),
    );
  } else {
    const split = ease((t - 0.2) * 1.2);
    c.save();
    c.globalAlpha = 1 - split;
    for (const side of [-1, 1]) {
      c.save();
      c.translate(x + side * split * 70, y + side * split * 100);
      c.rotate(-0.34);
      c.beginPath();
      c.rect(-size, side < 0 ? -size : 0, 2 * size, size);
      c.clip();
      c.rotate(0.34);
      sceneBoss(0, 0, size);
      c.restore();
    }
    c.restore();
    if (t > 0.12 && t < 0.68) {
      const slash = ease((t - 0.12) * 8);
      c.save();
      c.globalAlpha = 1 - ease((t - 0.29) * 2.5);
      const length = 1.5 * size;
      for (const [color, weight] of [
        ["#ff9345", 20],
        ["#fffadd", 7],
      ])
        line(
          c,
          color,
          weight,
          x - length / 2,
          y + length * 0.177,
          x + length * (slash - 0.5),
          y - length * 0.354 * (slash - 0.5),
        );
      c.restore();
    }
    c.save();
    c.translate(x + size * (0.32 - 0.55 * split), y + size * 0.28);
    pose(c, hero.kind, true, t < 0.2 ? 0 : t < 0.39 ? 1 : 2, size * 0.5, 36);
    c.restore();
  }
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      dist = size * (0.35 + 0.44 * ((i * 0.73 + t * 0.7) % 1));
    leaf(
      c,
      x + Math.cos(a) * dist,
      y + Math.sin(a) * dist,
      4 + (i % 7),
      a + age * 4,
      i % 3 ? "#ffbf57" : "#ed5639",
    );
  }
  c.globalAlpha = arrive;
  const leftX = left + (1 - arrive) * -60;
  text(
    fallen
      ? "КОНЕЦ ПУТИ"
      : entry
        ? "ХРАНИТЕЛЬ  /  " + String(encounter() + 1).padStart(2, "0")
        : "ПОБЕДА",
    leftX,
    H * 0.285,
    22,
    "#ffda89",
    "left",
  );
  const title = fallen ? roster[hero.kind].name : bossName();
  const font = Math.min(62, W * 0.044);
  text(title, leftX, H * 0.417, font, white, "left");
  const subtitle = fallen
    ? "Волна " + totalWave() + "  ·  " + score + " очков"
    : entry
      ? encounters[encounter()][2]
      : "Волна " + totalWave() + " пройдена";
  text(subtitle, leftX, H * 0.56, Math.min(25, W * 0.024), white, "left");
  text(
    hero.practice
      ? "ТРЕНИРОВКА"
      : hero.day
        ? "ЛУННЫЙ ДОЗОР"
        : "АЛЫЙ РОНИН   /   " + totalWave(),
    left,
    29,
    17,
    "#f7d9a9",
    "left",
  );
  text(
    touch ? "Коснись, чтобы пропустить" : "Пропустить   ·   Пробел",
    W - left,
    H - 29,
    17,
    "#f7d9a9",
    "right",
  );
  c.restore();
}

// Footfall phase advances only on travel under the actor's own power.
function gaitRow(e) {
  if (e.type === "lantern") return -1;
  if (e.type === "lord") return spiritCell() >= 0 ? -1 : 1;
  if (e.type === "monk" || e.type === "caller") return 2;
  return e.type === "brute" || e.type === "guard" ? 1 : 0;
}
function advanceGait(e, x, y, dt) {
  const dx = e.x - x,
    dy = e.y - y,
    travel = Math.hypot(dx, dy);
  const row = gaitRow(e);
  if (row < 0) return;
  const pushed = Math.hypot(e.kx, e.ky) > 65 || travel > dt * 800;
  e.skid = pushed;
  e.walking = !pushed && travel > dt * 6 && !(e.rush > 0 || e.warn > 0);
  if (!e.walking) return;
  if (Math.abs(dx) > travel * 0.12) e.heading = Math.sign(dx);
  const period = e.r * (row === 1 ? 2.45 : 2.15);
  const old = e.gait ?? (e.id * 0.381966) % 1;
  const next = old + travel / period;
  e.gait = next % 1;
  if (
    !quietMotion.matches &&
    Math.floor(old * 2) !== Math.floor(next * 2) &&
    fx.length < 160
  ) {
    const side = e.gait < 0.5 ? 1 : -1;
    effect(
      "step",
      e.x + side * e.r * 0.35,
      e.y + e.r * (e.type === "lord" ? 1.17 : 1.55),
      0.22,
      { r: e.r * 0.38, dir: e.heading || 1 },
    );
  }
}
function footPose(ctx, e, row) {
  const sheet = $("#march");
  const phase = e.gait || 0;
  const index =
    e.rush > 0
      ? 0
      : e.skid
        ? 3
        : e.warn > 0
          ? 2
          : e.walking
            ? Math.floor(phase * 6)
            : 1;
  const factor = sheet.naturalWidth / 900;
  const y = [0, 144, 302][row],
    height = [144, 158, 148][row];
  const base = [140, 298, 447][row];
  const scale = (e.type === "lord" ? 57 : 53) / height;
  const lean = e.rush > 0 ? 0.29 : e.warn > 0 ? -0.12 : e.skid ? -0.21 : 0;
  ctx.translate(0, 21);
  ctx.rotate(lean);
  if (e.warn > 0) ctx.scale(1.05, 0.87);
  const lift =
    !quietMotion.matches && e.walking ? Math.sin(phase * Math.PI * 4) * 1.1 : 0;
  ctx.drawImage(
    sheet,
    index * 150 * factor,
    y * factor,
    150 * factor,
    height * factor,
    -75 * scale,
    (y - base) * scale + lift,
    150 * scale,
    height * scale,
  );
}
