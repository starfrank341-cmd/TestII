"use strict";

// The run id is already in every checkpoint. No extra random state to restore.
function roadSeed() {
  let seed = 0;
  for (const ch of runId) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  return seed;
}
const battlePlans = [
  ["Клещи", "Охотники заходят с двух сторон"],
  ["Залп", "Монахи стреляют веером"],
  ["Заслон", "Стражи прикрывают громил"],
  ["Окружение", "Духи сходятся кольцом"],
];
let plan = null;
function prepareWave() {
  plan = null;
  if (!campaign() || wave === 5) return;
  const seed = roadSeed();
  if (!chapter && wave === 1 && !hero.pact.task) {
    const [key, goal, title] =
      commissions[
        islandRoute(hero.origin) ? hero.origin : [0, 3, 4, 6][(seed >>> 8) % 4]
      ];
    hero.pact.task = { key, goal, title, count: 0 };
  }
  if (totalWave() < 2) return;
  // Shuffle once per chapter, reproducibly on resume. Each tactic occurs once.
  const order = [0, 1, 2, 3];
  let state = (seed + Math.imul(chapter, 0x9e3779b9)) >>> 0;
  for (let i = 3; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 4294967296) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const index = order[wave - 1];
  plan = {
    index,
    wait: 4,
    round: 0,
    eliteCount: 0,
    angle: ((seed % 360) * Math.PI) / 180,
  };
}
function waveReinforcements(dt) {
  if (!plan || (plan.wait -= dt) > 0 || remaining < 3) return;
  const level = Math.min(8, chapter);
  plan.wait = chapter ? Math.max(5.4, 10 - level * 0.65) : Infinity;
  const extra = Math.floor(level / 3),
    angle = plan.angle + plan.round++ * 2.4;
  const spots = [];
  function place(type, a, range) {
    // Find an open sector rather than materialising on top of the player at a wall.
    for (let j = 0; j < 16; j++) {
      const dir = a + (Math.ceil(j / 2) * (j % 2 ? 1 : -1) * TAU) / 16;
      const x = clamp(hero.x + range * Math.cos(dir), 30, W - 30);
      const y = clamp(hero.y + range * Math.sin(dir), 125, H - 35);
      if (
        Math.hypot(x - hero.x, y - hero.y) < 215 ||
        spots.some((p) => Math.hypot(x - p.x, y - p.y) < 46)
      )
        continue;
      if (foes.length >= 65) return;
      spawn(type, x, y);
      const e = foes[foes.length - 1];
      spots.push(e);
      e.wait = 0.95 + spots.length * 0.18;
      e.fan = type === "monk";
      e.arrival = 0.8;
      return;
    }
  }
  switch (plan.index) {
    case 0:
      for (let i = 0; i < 2 + extra; i++)
        place("hunter", angle + Math.PI * i + 0.32 * Math.floor(i / 2), 345);
      break;
    case 1:
      for (let i = 0; i < 2 + extra; i++)
        place("monk", angle + (i - 1) * 0.52, 385);
      break;
    case 2:
      place("guard", angle, 265);
      for (let i = 0; i < 2 + extra; i++)
        place("brute", angle + (i - (1 + extra) / 2) * 0.26, 340);
      break;
    case 3:
      for (let i = 0; i < 7 + extra * 3; i++)
        place("wisp", angle + (TAU * i) / (7 + extra * 3), 310);
      break;
  }
}
function shotDirections(e, count, fn) {
  const a = aim(e, hero);
  for (let i = 0; i < count; i++)
    fn(a + (e.fan ? (i - 1) * 0.29 : (TAU * i) / count));
}
function enemySignals() {
  for (const e of foes) {
    if (e.arrival > 0) {
      ring(e.x, e.y, e.r + 6 + e.arrival * 24, "#9f2447", 3);
      ring(e.x, e.y, e.r + 3, "#fff4bf", 2);
    }
    if (e.elite) {
      const r = e.r + 23;
      oval(c, "#ffbe3633", e.x, e.y, r);
      ring(e.x, e.y, r, "#501a31", 7);
      ring(e.x, e.y, r, e.enraged ? "#ff7745" : "#ffcf45", 4);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (quietMotion.matches ? 0 : time * 1.6);
        diamond(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 6, "#fff2a1");
      }
    }
  }
}
function eliteTag(e) {
  const x = clamp(e.x, 86, W - 86);
  const y = e.y < 255 ? e.y + e.r + 55 : e.y - e.r - 79;
  strip(x - 84, y - 21, 168, 45, "#311326f5");
  text(champions[e.type][0], x, y - 6, 18, "#ffe791");
  meter(x - 65, y + 7, 130, 6, clamp(e.hp / e.max, 0, 1), "#ffad38");
}
function taskLabel() {
  const t = hero.pact.task;
  if (hero.catchUntil > time)
    return legacy.forge.catches === 1
      ? "Золотой бубенец · +3 ◆ · +5 опыта"
      : "Тануки пойман · +3 ◆ · +5 опыта";
  if (
    !t ||
    (wave === 5 &&
      (t.count === t.goal ||
        !["dash", "nova", "combo", "art", "crystal", "clean"].includes(t.key)))
  )
    return "";
  return t.count === t.goal
    ? "Поручение выполнено · +2 ◆"
    : t.title + "   " + t.count + "/" + t.goal;
}
function taskPanel() {
  const label = taskLabel();
  if (!label) return;
  const t = hero.pact.task;
  const done = hero.catchUntil > time || t.count === t.goal;
  const w = Math.min(W - 40, 490),
    y = wave === 5 ? H - 94 : W < 1040 ? 123 : 104;
  const size = Math.min(19, (w - 54) / (label.length * 0.65));
  c.save();
  if (Math.abs(hero.y - y) < 65 && Math.abs(hero.x - W / 2) < w / 2 + 20)
    c.globalAlpha = 0.38;
  strip((W - w) / 2, y - 19, w, 38, done ? "#0c5046ef" : "#231629ed");
  diamond((W - w) / 2 + 25, y - 1, 8, done ? "#aaffcb" : gold);
  text(label, W / 2 + 10, y - 2, size, done ? "#aeffdb" : rice);
  c.restore();
}
