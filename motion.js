"use strict";
const quietMotion = matchMedia("(prefers-reduced-motion: reduce)");
// Paint one transparent dash impression per hero, reused by all trailing ghosts.
const impressions = [];
function dashPose(ctx, id) {
  if (!impressions[id]) {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 220;
    const pen = canvas.getContext("2d");
    pen.translate(150, 140);
    figure(pen, id, 148, 48, { dash: 1 });
    impressions[id] = canvas;
  }
  ctx.drawImage(impressions[id], -75, -70, 150, 110);
}
function heroMotion(ctx, h) {
  const id = hero.kind;
  if (h !== hero || h.dash > 0) return dashPose(ctx, id);
  const moving = h.running && h.hp > 0 && h.recoil <= 0;
  const cast =
    h.swing > 0 ? Math.sin(Math.PI * clamp(h.swing / 0.26, 0, 1)) : 0;
  const clock = quietMotion.matches ? 0 : time;
  figure(ctx, id, 74, 24, {
    clock,
    run: moving ? 1 : 0,
    phase: h.walk,
    cast,
    hit: h.hp <= 0 ? 1 : clamp(h.recoil / 0.21, 0, 1),
  });
}
function celebrate(x, y, size, t) {
  const id = hero.kind,
    u = clamp((t - 0.29) / 0.71, 0, 1);
  const part = (a, b) => clamp((u - a) / (b - a), 0, 1);
  const arc = (p) => 4 * p * (1 - p);
  const color = ["#ffb341", "#69ffff", "#e4a4ff"][id];
  const ground = y + size * 0.35;
  c.save();
  c.translate(x, ground);
  c.scale(size / 380, size / 380);
  oval(c, "#24141b77", 0, 0, 105, 14);
  if (t < 0.29) {
    const wind = clamp(t / 0.16, 0, 1);
    if (id === 0) {
      c.translate(-125 + 118 * wind, 0);
      figure(c, 0, 215, 0, { dash: 1 - wind, cast: wind });
    } else if (id === 1) {
      figure(c, 1, 218, -32 * wind, { cast: wind });
      for (let i = 0; i < 6; i++)
        diamond(
          88 * Math.cos(t * 10 + (i * TAU) / 6),
          -140 + 80 * Math.sin(t * 10 + (i * TAU) / 6),
          8,
          color,
        );
    } else {
      c.translate(100 - 110 * wind, 0);
      c.scale(-1, 1);
      figure(c, 2, 220, 0, { dash: 1 - wind * 0.4, cast: wind });
    }
  } else if (id === 0) {
    // Recover, stand, bow from the feet, then look back up.
    const bow = Math.sin(Math.PI * part(0.34, 0.91)) ** 2;
    const stand = part(0.1, 0.32);

    figure(c, 0, 235, 0, { bow, cast: 1 - stand, clock: t * 3 });
  } else if (id === 1) {
    const p = part(0.12, 0.83),
      lift = arc(p);
    const orbit = (front) => {
      for (let j = 0; j < 10; j++) {
        const a = (j * TAU) / 10 + u * 7;
        if (Math.sin(a) > 0 !== front) continue;
        const dx = 145 * Math.cos(a),
          dy = -83 - 95 * lift + 42 * Math.sin(a) - dx * 0.32;
        diamond(dx, dy, 5 + 6 * lift, color);
        diamond(dx, dy, 3, "#fffde6");
      }
    };
    orbit(false);
    c.save();
    c.translate(20 * Math.sin(TAU * p), -78 * lift);
    c.rotate(-0.15 * Math.sin(TAU * p));
    figure(c, 1, 230, 0, { joy: lift, clock: t * 3, cast: 1 - part(0, 0.15) });
    c.restore();
    orbit(true);
  } else {
    const p = part(0.13, 0.69),
      lift = arc(p);
    if (p > 0 && p < 1) {
      c.translate(0, -95 - 104 * lift);
      c.rotate(TAU * p);
      figure(c, 2, 205, 96, { joy: lift, clock: t * 3 });
    } else {
      if (u > 0.69) {
        const k = part(0.69, 0.94);
        c.globalAlpha = 1 - k;
        for (const d of [-1, 1])
          line(
            c,
            color,
            5,
            0,
            0,
            d * 94,
            -38 * k,
            d * 84,
            -60 * k,
            d * 160,
            -140 * k,
          );
        c.globalAlpha = 1;
      }
      figure(c, 2, 235, 0, {
        wink: part(0.75, 0.91),
        dash: 1 - part(0.69, 0.86),
        clock: t * 3,
      });
    }
  }
  c.restore();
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
    duration: kind === "intro" ? 1.5 : kind === "victory" ? 2.28 : 0.97,
  };
  change("scene");
  acc = 0;
  if (kind === "intro") {
    tone(109, 49, 0.55, 0.13, "triangle");
    tone(220, 330, 0.66, 0.05, "sine", 0.14);
  } else if (kind === "victory") {
    tone(900, 65, 0.25, 0.12, "triangle", 0.29);
    tone(147, 73, 0.56, 0.11, "triangle", 0.39);
    const chord = [
      [330, 494, 660],
      [523, 659, 784, 1047],
      [392, 784, 587, 1175],
    ][hero.kind];
    chord.forEach((hz, i) =>
      tone(
        hz,
        hz * 1.005,
        0.34,
        0.055,
        "sine",
        0.86 + i * [0.23, 0.14, 0.12][hero.kind],
      ),
    );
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
    c.rotate(-0.29 * t);
    figure(c, hero.kind, size * 0.64, size * 0.3, { hit: ease(t * 2) });
    c.restore();
  } else if (entry) {
    sceneBoss(
      x + (1 - arrive) * size,
      y + Math.sin(age * 5) * 5,
      size * (0.92 + 0.1 * t),
    );
  } else {
    const split = ease((t - 0.16) * 3.4);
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
        [["#ff9345", "#21dbde", "#a366ff"][hero.kind], 20],
        ["#fffadd", 7],
      ]) {
        if (hero.kind === 0) {
          line(
            c,
            color,
            weight,
            x - length / 2,
            y + length * 0.177,
            x + length * (slash - 0.5),
            y - length * 0.354 * (slash - 0.5),
          );
        } else if (hero.kind === 1) {
          ring(x, y, size * 0.56 * slash, color, weight * 0.45);
          for (let j = 0; j < 8; j++) {
            const angle = (j * TAU) / 8 + t * 2,
              r = size * slash * (j % 2 ? 0.43 : 0.7);
            diamond(
              x + r * Math.cos(angle),
              y + r * Math.sin(angle),
              weight * 1.35,
              color,
            );
          }
        } else {
          for (const d of [-1, 1])
            line(
              c,
              color,
              weight,
              x + d * size * 0.35,
              y - size * 0.5 * slash,
              x + d * size * 0.06,
              y - size * 0.08 * slash,
              x + d * size * 0.19,
              y - size * 0.09 * slash,
              x - d * size * 0.25,
              y + size * 0.45 * slash,
            );
        }
      }
      c.restore();
    }
    celebrate(x, y, size, t);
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
  if (kind === "victory") {
    const voices = [
      ["Путь свободен.", "Честь достойному сопернику.", "Пора в дорогу."],
      [
        "Слышишь? Птицы вернулись!",
        "Теперь здесь снова тихо.",
        "Смотри, ещё одна звезда!",
      ],
      ["И кто тут молния?", "А можно ещё раз?", "Даже шарф не помял!"],
    ];
    const quote = voices[hero.kind][encounter() % 3];
    text(
      roster[hero.kind].name + "  «" + quote + "»",
      leftX,
      H * 0.666,
      Math.min(21, W * 0.019),
      "#ffda89",
      "left",
    );
  }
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

// Short-range attacks share a collision radius, but keep the hero's visual language.
function magicSwing(f, t) {
  const r = f.r * (0.68 + 0.32 * Math.sqrt(t));
  c.globalAlpha = 1 - t * t;
  c.rotate(f.a);
  if (hero.kind === 1) {
    ring(0, 0, r, "#087c80", 6);
    ring(0, 0, r, "#bafff7", 3);
    for (let j = 0; j < 6; j++) {
      const a = (j * TAU) / 6 + t * 1.4;
      const x = r * Math.cos(a),
        y = r * Math.sin(a);
      diamond(x, y, 10, "#086776");
      diamond(x, y, 6, "#d1fff6");
    }
  } else {
    for (let j = 0; j < 3; j++) {
      c.rotate(TAU / 3);
      const pts = [
        0.24 * r,
        0,
        0.68 * r,
        -0.32 * r,
        0.55 * r,
        -0.13 * r,
        r,
        -0.21 * r,
        0.75 * r,
        0.08 * r,
      ];
      line(c, "#672ca1", 9, ...pts);
      line(c, "#f8e8ff", 4, ...pts);
    }
  }
}
