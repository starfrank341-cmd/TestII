"use strict";
const specials = [
  [
    "Алый след",
    "Ронин бьёт каждого врага в радиусе 460 один раз на 16 и возвращается. Снаряды остаются.",
  ],
  [
    "Танец звёзд",
    "Ая замедляет время, выпускает дополнительное кольцо сфер, затем три обычных.",
  ],
  [
    "Гром с небес",
    "Молния бьёт всех рядом на 8, затем Рэн запускает Грозовой шаг.",
  ],
];
function beginArt(source) {
  if (!drillAllows(2)) return false;
  if (
    mode !== "run" ||
    hero.hp <= 0 ||
    hero.recharge > 0 ||
    hero.focus ||
    hero.special
  )
    return false;
  hero.focus = { age: 0, source };
  return true;
}
function tickFocus(dt) {
  const f = hero.focus;
  if (!f) return;
  const before = f.age;
  f.age = Math.min(chargeTime, f.age + dt);
  if (before < chargeTime && f.age === chargeTime)
    tone(520, 1150, 0.19, 0.055, "sine");
}
function releaseArt(source) {
  if (hero?.focus?.source !== source) return;
  const charged = hero.focus.age >= chargeTime;
  hero.focus = null;
  if (charged && !hero.kind && !foes.some(inReach)) {
    label(hero.x, hero.y - 72, "Нет цели");
    return;
  }
  technique(charged);
}
function inReach(e) {
  return e.hp > 0 && dist(e, hero) <= 460 + e.r;
}
function startSpecial(h) {
  cancelStrike();
  shake = 0;
  h.flourish = h.swing = 0;
  const s = (h.special = {
    age: 0,
    duration: [0.9, 1.08, 0.82][h.kind],
    hits: 0,
  });
  if (!h.kind) {
    // Fixed targets, nearest next. The real hero stays at the return point.
    const pool = foes.filter(inReach);
    s.path = [];
    let prev = h;
    while (pool.length) {
      const e = closestStrikeTarget(prev, pool);
      s.path.push({ e, face: prev.x <= e.x ? 1 : -1 });
      pool.splice(pool.indexOf(e), 1);
      prev = e;
    }
    s.duration = Math.min(1.12, 0.42 + 0.115 * s.path.length);
  }
  if (h.kind === 1) {
    h.inv = Math.max(h.inv, 0.36);
    s.orbs = new Set();
  }
  if (quietMotion.matches) advanceSpecial(s.duration);
}
// The choreography clock keeps running while the world is stopped or slowed.
function advanceSpecial(dt) {
  const h = hero,
    s = h.special;
  s.age += dt;
  const t = s.age / s.duration;
  if (!h.kind) {
    const n = s.path.length;
    while (s.hits < n && t >= ((s.hits + 0.48) * 0.8) / n) {
      const { e } = s.path[s.hits++];
      hurt(e, 16, 160, true);
      if (s.hits <= 6) tone(550 + s.hits * 90, 85, 0.11, 0.036, "triangle");
    }
  } else if (h.kind === 1) {
    while (s.hits < 12 && t >= (s.hits + 1) / 15) {
      const a = (TAU * s.hits++) / 12;
      shots.push({
        x: h.x,
        y: h.y,
        vx: 540 * Math.cos(a),
        vy: 540 * Math.sin(a),
        hits: s.orbs,
        spirit: true,
        star: true,
        power: 6,
      });
      if (s.hits % 3 === 0) tone(420 + s.hits * 40, 940, 0.2, 0.025);
    }
  } else if (t >= 0.47 && !s.hits) {
    s.hits = 1;
    tone(138, 35, 0.4, 0.14, "triangle");
    for (const e of foes) if (dist(e, h) <= 250 + e.r) hurt(e, 8, 145, true);
  }
  if (h.kind !== 1) foes = foes.filter((e) => e.hp > 0);
  if (t >= 1) {
    h.special = null;
    h.inv = Math.max(h.inv, 0.3);
    if (h.kind) releaseArtPower(h);
    else burst(h.x, h.y, "#ffbf63", 16);
    return false;
  }
  return h.kind === 1;
}
function paintFocus() {
  const h = hero,
    p = h.focus.age / chargeTime,
    ready = p >= 1;
  c.save();
  c.translate(h.x, h.y);
  const tint = ready ? "#77ffda" : "#ffce64";
  ring(0, 0, 66, "#241522", 9);
  ring(0, 0, 66, tint, 6, -Math.PI / 2, TAU * p);
  if (ready) {
    if (h.kind !== 1) ring(0, 0, h.kind ? 250 : 460, "#ffedb18a", 3);
    if (!h.kind)
      for (const e of foes.filter(inReach))
        diamond(e.x - h.x, e.y - h.y - e.r - 27, 8, "#ffda6d");
    const y = h.y > 193 ? -100 : 98;
    c.translate(clamp(h.x, 136, W - 136) - h.x, 0);
    strip(-132, y - 17, 264, 34);
    text(specials[h.kind][0] + " · отпусти", 0, y, 16, tint);
  }
  c.restore();
}
function paintHeroTechnique() {
  const h = hero,
    s = h.special,
    t = s.age / s.duration;
  c.save();
  c.fillStyle = ["#200c20", "#001d35", "#1b0934"][h.kind];
  c.globalAlpha = 0.48 * Math.sin(Math.PI * t);
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 1;
  if (!h.kind) paintRush(s, t);
  if (h.kind === 1) paintDance(t);
  if (h.kind === 2) paintThunder(t);
  c.restore();
}
function paintRush(s, t) {
  const n = s.path.length,
    phase = (t * n) / 0.8,
    i = Math.floor(phase),
    u = phase - i;
  const at = (j) => (j < 0 || j >= n ? hero : s.path[j].e);
  const current = at(i),
    face = s.path[i]?.face || hero.face;
  ring(hero.x, hero.y, 39, "#ffb25d", 3);
  for (let j = 0; j < Math.min(n, i + 1); j++) {
    const e = at(j),
      prev = at(j - 1);
    c.globalAlpha = Math.max(0.08, 1 - (phase - j) * 0.44);
    line(c, "#a01421", 8, prev.x, prev.y, e.x, e.y);
    line(c, "#fff1c1", 2, prev.x, prev.y, e.x, e.y);
    if (j < s.hits) {
      const v = s.path[j].face;
      line(c, "#c42017", 14, e.x - v * 62, e.y + 43, e.x + v * 67, e.y - 50);
      line(c, "#fff5b4", 5, e.x - v * 62, e.y + 43, e.x + v * 67, e.y - 50);
    }
  }
  c.globalAlpha = 1;
  if (i >= n) {
    line(c, "#ffca73", 4, at(n - 1).x, at(n - 1).y, hero.x, hero.y);
    warrior(hero);
    return;
  }
  const x = current.x + face * (u - 0.5) * 100;
  for (let j = 2; j >= 0; j--) {
    c.save();
    c.globalAlpha = j ? 0.19 : 1;
    c.translate(x - j * 20 * face, current.y);
    c.scale(face, 1);
    perform(c, 0, 90, 25, "strike", u, i % 2 === 1);
    c.restore();
  }
  ring(current.x, current.y, 64, "#ffdd9b", 5, u * 4, 2.4);
}
function paintDance(t) {
  const a = t * TAU * 2,
    lift = Math.sin(t * Math.PI);
  c.translate(hero.x, hero.y);
  for (let layer = 0; layer <= 1; layer++) {
    for (let j = 0; j < 12; j++) {
      const b = a + (j * TAU) / 12,
        front = Math.sin(b) > 0;
      if (front !== !!layer || t < (j + 1) / 15) continue;
      const r = 64 + 90 * lift,
        x = r * Math.cos(b),
        y = r * 0.48 * Math.sin(b) - lift * 31;
      line(
        c,
        "#6ffff7aa",
        4,
        x,
        y,
        r * Math.cos(b - 0.25),
        r * 0.48 * Math.sin(b - 0.25) - lift * 31,
      );
      oval(c, "#093958", x, y, 13);
      oval(c, "#2ce5ff", x, y, 10);
      oval(c, "#edffff", x - 2, y - 2, 6);
    }
    if (!layer) {
      oval(c, "#14273a77", 0, 26, 38, 10);
      c.save();
      c.translate(0, -lift * 27);
      c.scale(
        Math.sign(Math.cos(a)) * (0.48 + 0.52 * Math.abs(Math.cos(a))),
        1,
      );
      perform(c, 1, 93, 26, "skill", t);
      c.restore();
    }
  }
}
function paintThunder(t) {
  c.translate(hero.x, hero.y);
  const p = clamp((t - 0.47) / 0.53, 0, 1);
  for (let j = 0; j < 3; j++) {
    const points = [];
    for (let k = 0; k <= 14; k++) {
      const x =
        (14 - k) * (j - 1) * 6 +
        Math.sin(k * 17 + j + t * 25) * 18 * Math.sin((k * Math.PI) / 14);
      points.push(
        x,
        -hero.y + (((hero.y - 22) * k) / 14) * Math.min(1, t / 0.47),
      );
    }
    c.globalAlpha = 1 - p;
    line(c, "#6410c4", 16, ...points);
    line(c, "#cda2ff", 8, ...points);
    line(c, "#fff", 3, ...points);
  }
  if (p > 0) {
    const r = 250 * Math.sqrt(p);
    ring(0, 0, r, "#b86fff", 17);
    ring(0, 0, r, "#fff4ff", 5);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      line(c, "#eabaff", 4, r * 0.58, 0, r * 0.76, 12, r * 0.79, -5, r, 0);
    }
  }
  c.globalAlpha = 1;
  c.scale(hero.face, 1);
  perform(c, 2, 94, 29, "skill", t);
}
