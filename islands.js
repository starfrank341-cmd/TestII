"use strict";

// The original seven-road loop remains unchanged for existing checkpoints.
// Island runs start from their own first chapter and cycle through three ports.
const mainlandCount = 7;
function islandRoute(id) {
  return id >= mainlandCount;
}
function routeStop(index, origin) {
  return islandRoute(origin)
    ? mainlandCount +
        ((origin - mainlandCount + index) % (regions.length - mainlandCount))
    : (origin + index) % mainlandCount;
}
function islandCount() {
  return regions.slice(mainlandCount).filter(({ id }) => completedStop(id))
    .length;
}
function completedStop(id) {
  return roster.some((_, k) => stamps(k) & (1 << id));
}
function voyage(id) {
  if (!unlocked(id)) return;
  resetRun();
  hero.origin = id;
  nextWave();
}

// A terrain hazard teaches each warden's attack before the boss arrives.
// Rendering and resolution use the same positions, radii, angles and clock.
function islandPattern(p, boss) {
  const full = !!boss;
  p.boss = full;
  p.life = full ? (p.second ? 1.46 : 1.75) : 1.6;
  p.duration = p.life;
  p.x = hero.x;
  p.y = hero.y;
  if (p.kind === 7) {
    // The crane alternates the direction of the gusts. Safe gaps are always walkable.
    if (full) boss.sweep = (boss.sweep || 0) + 1;
    p.vertical = full && boss.sweep % 2 === 0;
    p.halfWidth = p.second ? 56 : 49;
    p.lanes = [];
    const axis = p.vertical ? hero.x : hero.y;
    const min = p.vertical ? 24 : 86,
      max = p.vertical ? W - 24 : H - 26;
    const space = p.second ? 211 : 246;
    const n = !full ? 0 : p.second ? 3 : 1;
    for (let i = -n; i <= n; i++) {
      const center = axis + i * space;
      if (center > min - p.halfWidth && center < max + p.halfWidth)
        p.lanes.push(center);
    }
    p.sign = axis < (min + max) / 2 ? 1 : -1;
  } else if (p.kind === 8) {
    // The nearest crystal is reachable in a dash even on small displays.
    const a = aim(hero, { x: W * 0.5, y: H * 0.53 });
    const d = 132;
    p.shards = [];
    const count = !full ? 2 : p.second ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const b = a + (i * TAU) / count;
      const pos = { x: p.x + d * Math.cos(b), y: p.y + d * Math.sin(b) };
      if (pos.x < 30 || pos.y < 100 || pos.x > W - 30 || pos.y > H - 30)
        continue;
      p.shards.push(pos);
    }
    p.radius = full ? 156 : 147;
    p.life = p.duration = p.second ? 1.65 : 1.9;
  } else {
    // The last half-second of the sun dial is locked.
    p.x = full ? boss.x : W / 2;
    p.y = full ? boss.y : H * 0.54;
    p.count = !full ? 2 : p.second ? 5 : 3;
    p.core = full ? 103 : 82;
    p.base = aim(p, hero);
    p.arc = TAU / p.count;
    p.sweep = (full && boss.sunSide ? -1 : 1) * p.arc * 0.29;
    if (full) boss.sunSide = !boss.sunSide;
    p.life = p.duration = p.second ? 1.72 : 2;
  }
}
function solarHeading(p) {
  return p.base - p.sweep * clamp((p.life - 0.68) / (p.duration - 0.68), 0, 1);
}
function solarHit(p, target) {
  const angle = (aim(p, target) - solarHeading(p)) / p.arc;
  return dist(p, target) > p.core && Math.abs(angle - Math.round(angle)) < 0.22;
}
function breakCrystal(p, boss) {
  if (p.kind !== 8 || p.broken || p.life <= 0 || hero.dash <= 0) return;
  const z = p.shards.find((z) => dist(z, hero) < 50);
  if (!z) return;
  p.broken = true;
  progressTask("crystal");
  for (const node of p.shards) burst(node.x, node.y, "#a6fff7", 13);
  tone(510, 1120, 0.22, 0.035);
  if (boss) {
    effect("bolt", z.x, z.y, 0.23, { dx: boss.x - z.x, dy: boss.y - z.y });
    hurt(boss, 12, 0, true);
    label(boss.x, boss.y - 57, "Осколки · −12", "#6c2165");
  } else {
    gainSparks(2);
    label(hero.x, hero.y - 56, "+2 искры", "#105454");
  }
}
function resolveIslandPattern(p) {
  if (p.kind === 7) {
    const axis = p.vertical ? hero.x : hero.y;
    if (p.lanes.some((x) => Math.abs(axis - x) <= p.halfWidth)) damage("Шквал");
  } else if (p.kind === 8) {
    if (!p.broken && p.shards.some((z) => dist(hero, z) < p.radius))
      damage("Кристаллы");
  } else if (solarHit(p, hero)) damage("Солнечный веер");
}
function tickIslandField(dt) {
  if ((strikeIn -= dt) <= 0) {
    const p = { kind: region().id, second: false };
    islandPattern(p, null);
    hazards.push(p);
    strikeIn = Math.max(4.5, 6.6 - chapter * 0.17);
    tone(370, 660, 0.16, 0.03);
  }
  for (const p of hazards) {
    breakCrystal(p, null);
    const before = p.life;
    p.life -= dt;
    if (before > 0 && p.life <= 0) {
      resolveIslandPattern(p);
      if (!p.broken) tone(170, 79, 0.16, 0.04);
    }
  }
  hazards = hazards.filter((p) => p.life > -0.22);
}
function paintIslandField() {
  const id = region().id;
  for (let i = 0; i < 28; i++) {
    const t = quietMotion.matches ? 0 : time;
    const x = (i * 317 + t * (id === 7 ? 85 : 11)) % W,
      y = (i * 143 + Math.sin(i + t) * 10 + H) % H;
    if (id === 7) line(c, "#fff4bfaa", 2, x, y, x + 12, y - 2);
    else
      diamond(
        x,
        y,
        1.8 + Math.sin(i + t),
        id === 8 ? "#8ffffcaa" : "#f09e61aa",
      );
  }
  for (const p of hazards) paintIslandPattern(p);
}
function paintIslandPattern(p) {
  const left = clamp(p.life / p.duration, 0, 1);
  c.save();
  if (p.kind === 7) {
    if (p.vertical) {
      c.translate(0, H);
      c.rotate(-Math.PI / 2);
    }
    const width = p.vertical ? H : W;
    for (const axis of p.lanes) {
      const size = p.halfWidth;
      c.fillStyle = left ? "#aa172653" : "#ffe6c1";
      c.fillRect(0, axis - size, width, size * 2);
      for (const sign of [-1, 1]) {
        const edge = axis + size * sign;
        line(c, "#75162c", 5, 0, edge, width, edge);
        line(c, "#fff2bd", 3, 0, edge, width, edge);
        line(
          c,
          "#e84e32",
          4,
          0,
          axis + sign * size * left,
          width,
          axis + sign * size * left,
        );
      }
      for (let x = -100; x < width + 120; x += 110) {
        const edge = x + p.sign * (1 - left) * 105;
        for (const color of ["#861336", "#fff3d4"])
          line(
            c,
            color,
            color === "#861336" ? 8 : 4,
            edge - p.sign * 12,
            axis - 11,
            edge,
            axis,
            edge - p.sign * 12,
            axis + 11,
          );
      }
    }
  } else if (p.kind === 8) {
    if (!p.broken) {
      c.beginPath();
      for (const z of p.shards) {
        c.moveTo(z.x + p.radius, z.y);
        c.arc(z.x, z.y, p.radius, 0, TAU);
      }
      c.fillStyle = left ? "#de306b5c" : "#ffc0df";
      c.fill();
      for (const z of p.shards) {
        ring(z.x, z.y, p.radius, "#6b113b", 6);
        ring(z.x, z.y, p.radius, "#ffd7e8", 3);
        ring(z.x, z.y, p.radius * left, "#ff8cb4", 3);
        const x = z.x,
          y = z.y;
        ring(x, y, 42, "#75fff2", 3);
        poly(c, "#25103d", [
          x - 22,
          y - 6,
          x,
          y - 46,
          x + 22,
          y - 6,
          x + 11,
          y + 26,
          x - 11,
          y + 26,
        ]);
        poly(c, "#52e9e9", [
          x - 18,
          y - 5,
          x,
          y - 38,
          x + 18,
          y - 5,
          x + 9,
          y + 22,
          x - 9,
          y + 22,
        ]);
        poly(c, "#277dc9", [
          x,
          y - 38,
          x + 18,
          y - 5,
          x + 8,
          y + 21,
          x,
          y + 12,
        ]);
        line(c, "#ecffff", 3, x - 16, y - 5, x, y - 13, x + 16, y - 5);
        text("»", x, y + 3, 28, "#171344");
      }
    }
  } else {
    c.translate(p.x, p.y);
    c.rotate(solarHeading(p));
    const radius = W + H,
      half = p.arc * 0.22;
    for (let i = 0; i < p.count; i++) {
      c.rotate(p.arc);
      c.beginPath();
      c.arc(0, 0, radius, -half, half);
      c.arc(0, 0, p.core, half, -half, true);
      c.closePath();
      c.fillStyle = left ? "#d3271f64" : "#fff8c7";
      c.fill();
      for (const side of [-1, 1]) {
        const b = side * half,
          x = Math.cos(b),
          y = Math.sin(b);
        line(c, "#8d2337", 6, p.core * x, p.core * y, radius * x, radius * y);
        line(c, "#fff4a8", 3, p.core * x, p.core * y, radius * x, radius * y);
      }
      line(c, "#ffea94aa", left ? 5 : 30, p.core, 0, radius, 0);
    }
    ring(0, 0, p.core, "#842116", 7);
    ring(0, 0, p.core, "#ffdc76", 4);
    ring(0, 0, p.core - 7, "#fffeee", 5, 0, left * TAU);
  }
  c.restore();
}

// The island finale is separate from the expedition. Health, item charges and
// elapsed combat time carry through. Films and choices never cost record time.
function validCircuit(times) {
  return (
    times === undefined ||
    (Array.isArray(times) &&
      times.length === 3 &&
      times.every((n) => Number.isSafeInteger(n) && n >= 0 && n < 1e8))
  );
}
function circuitSummary() {
  const k = legacy.chosen;
  const best = legacy.circuit?.[k];
  return best
    ? roster[k].name + " · Рекорд " + raidTime(best)
    : "Первая победа героем · +5 ◆ и +30 опыта";
}
function circuitMenu() {
  if (islandCount() !== 3) return islandMap();
  const k = legacy.chosen,
    items = legacy.forge.equipped[k];
  const equipped = items
    .filter((i) => i >= 0)
    .map((i) => gearItems[i].name + " " + gradeNames[legacy.forge.levels[i]])
    .join(" · ");
  dialog(
    "relay",
    "Три стража",
    `<div class="parade">${[0, 50, 100].map((x) => `<i style="background-position:${x}% 50%"></i>`).join("")}</div><p><b>${roster[k].name}</b> · ${equipped || "Без снаряжения"}</p><p>Победи трёх боссов подряд. Здоровье и заряд приёма переходят в следующий бой. Между боями выбери лечение или силу. Учитывается только время боя.</p><p class="jade">${circuitSummary()}</p>`,
    [
      ["Начать серию", startCircuit, "primary"],
      ["Выбрать снаряжение", () => forgeScreen(Math.max(0, items[0]))],
    ],
    () => islandMap(),
  );
}
function startCircuit() {
  if (islandCount() !== 3) return;
  resetRun();
  hero.origin = mainlandCount;
  hero.circuit = { wins: 0, rounds: [], start: 0 };
  hero.charm = hero.relic = -1;
  hero.hard = false;
  hero.skills = [
    "Дух огня",
    hero.kind === 1 ? "Попутный ветер" : "Лунный серп",
    ["Раскат грома", "Тень ронина", "Искра пепла"][hero.kind],
    "Второе дыхание",
  ];
  for (const skill of hero.skills) skillRegistry.get(skill)();
  launchDuel();
}
function launchDuel() {
  const track = hero.circuit;
  chapter = track.wins;
  wave = 4;
  track.start = time;
  nextWave();
  const boss = foes.find((e) => e.type === "lord");
  boss.hp = boss.max = [150, 205, 255][chapter];
  boss.wait = 1.1;
  spawnIn = 3;
}
function chooseDuel(power) {
  if (mode !== "duelBreak") return;
  if (power) {
    hero.power++;
    hero.force += 2;
  } else {
    hero.hp = Math.min(hero.max, hero.hp + 2);
    hero.recharge = Math.max(0, hero.recharge - 5);
  }
  launchDuel();
}
function duelWon() {
  const track = hero.circuit;
  if (track.finished || track.wins !== chapter) return;
  track.rounds.push(Math.max(1, Math.round((time - track.start) * 10)));
  if (++track.wins === 3) return circuitResult(true);
  dialog(
    "duelBreak",
    "Страж повержен",
    `<p>${bossName()} · ${raidTime(track.rounds[chapter])} · Жизни ${hero.hp}/${hero.max}</p><p>Впереди · ${encounters[encounter() + 1][0]}</p>`,
    [
      [
        card(
          "Восстановление",
          "Передышка",
          "Верни до двух жизней и сократи ожидание особого приёма на 5 с.",
        ),
        () => chooseDuel(false),
        "routeCard",
      ],
      [
        card(
          "Сила",
          "Закалка",
          "До конца серии +1 к ударам и +2 к урону рывка. Здоровье останется прежним.",
        ),
        () => chooseDuel(true),
        "routeCard curse",
      ],
    ],
  );
}
function circuitResult(win, retired = false) {
  const h = hero,
    track = h.circuit;
  if (track.finished) return;
  track.finished = true;
  const elapsed = Math.max(1, raidTenths()),
    best = legacy.circuit?.[h.kind] || 0;
  let earned = "";
  if (win && (!best || elapsed < best)) {
    legacy.circuit = legacy.circuit ?? [0, 0, 0];
    legacy.circuit[h.kind] = elapsed;
    if (!best) {
      legacy.jade += 5;
      earnXp(30);
      earned = "Знак трёх стражей · +5 ◆ · +30 опыта";
    } else earned = "Личный рекорд! Быстрее на " + raidTime(best - elapsed);
    saveLegacy();
  }
  const rounds = track.rounds.map(
    (t, i) => encounters[mainlandCount + i][1] + " · " + raidTime(t),
  );
  dialog(
    "result",
    win ? "Три стража побеждены" : retired ? "Серия прервана" : "Страж устоял",
    `<p>${roster[h.kind].name} · ${track.wins}/3 · ${raidTime(elapsed)}</p><p>${rounds.join("<br>")}</p>${earned ? "<b class=jade>" + earned + "</b>" : ""}<p>${win ? circuitSummary() : encounters[encounter()][2]}</p>`,
    [
      ["Ещё серия", startCircuit, "primary"],
      ["Острова", () => islandMap()],
      ["В меню", home],
    ],
  );
}
function circuitHud() {
  const x = W / 2,
    y = H - 94,
    h = hero;
  c.save();
  if (Math.abs(h.y - y) < 65 && Math.abs(h.x - x) < 150) c.globalAlpha = 0.43;
  strip(x - 132, y - 17, 264, 34);
  text(
    "Бой " + (chapter + 1) + "/3  ·  " + raidTime(raidTenths()),
    x,
    y,
    21,
    "#ffdd8a",
  );
  c.restore();
}

// Source rectangles are measured on the 1254 px sheet. The pivot at the
// feet is independent of wing height. The last pose coincides with damage.
const wardenFrames = [
  [
    [33, 25, 369, 349, 225],
    [4, 425, 424, 340, 222],
    [3, 793, 414, 443, 218],
  ],
  [
    [438, 65, 371, 283, 625],
    [445, 405, 383, 363, 637],
    [421, 816, 409, 413, 624],
  ],
  [
    [851, 39, 381, 319, 1047],
    [848, 387, 385, 385, 1043],
    [838, 793, 409, 427, 1043],
  ],
];
function wardenPose(index, cast, phase, moving) {
  if (cast) {
    if (cast.broken) return 0;
    if (cast.life <= 0.11) return 2;
    if (cast.life < cast.duration * (index === 2 ? 0.32 : 0.56)) return 1;
    return 0;
  }
  if (quietMotion.matches) return 3;
  if (index === 0) return [0, 1, 3, 1][Math.floor(time * 6) % 4];
  if (!moving) return 3;
  return [3, 1, 3, 1][Math.floor(phase * 4) % 4];
}
function wardenSprite(ctx, index, frame, size, mirror = false) {
  const image = $("#wardance");
  if (frame === 3 || !image.naturalWidth)
    return spiritImage(ctx, index + 5, size);
  const [x, y, w, h, pivot] = wardenFrames[index][frame];
  const scale = size / 410;
  const lift = index === 0 ? [0, 14, 30][frame] : 0;
  ctx.save();
  if (mirror) ctx.scale(-1, 1);
  ctx.drawImage(
    image,
    x,
    y,
    w,
    h,
    (x - pivot) * scale,
    (193 - lift - h) * scale,
    w * scale,
    h * scale,
  );
  ctx.restore();
}
function wardenActor(ctx, e, index) {
  const p = e.cast,
    phase = e.gait || 0;
  const frame = wardenPose(index, p, phase, e.walking);
  const level = index === 0 ? -5 : 0;
  const lift = quietMotion.matches
    ? 0
    : index === 0
      ? 2.1 * Math.sin(time * 9.42)
      : e.walking && !p
        ? 1.7 * Math.abs(Math.sin(phase * TAU))
        : 0;
  ctx.save();
  ctx.translate(0, level - lift);
  wardenSprite(
    ctx,
    index,
    frame,
    60,
    !!(!p && e.walking && phase >= 0.5 && index !== 0),
  );
  if (p && !p.broken && p.life > 0) {
    const amount = 1 - p.life / p.duration;
    const glow = ["#cffffb", "#8bdfff", "#ffda6d"][index];
    const r = 1 + 3.1 * amount;
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * amount;
    for (const side of [-1, 1]) {
      const x = side * 19;
      const y = [-7, -9, -18][index];
      diamondOn(ctx, x, y, r, glow);
      drawRing(ctx, x, y, r + 2, glow, 0.65);
    }
    ctx.restore();
  }
  ctx.restore();
}
function diamondOn(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.5);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r * 1.5);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
