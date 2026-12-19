"use strict";
// Combat clock uses simulation time. The three roles are sweep, ranged and chain.
function closestStrikeTarget(from, list) {
  return list.reduce(
    (best, e) => (!best || dist(from, e) < dist(from, best) ? e : best),
    null,
  );
}
function strikeDirection(h, list) {
  const target = closestStrikeTarget(h, list);
  return target ? aim(h, target) : h.face < 0 ? Math.PI : 0;
}
function manualCombat(h, angle, charged, combo, enemies) {
  const kind = h.kind,
    bonus = Math.min(3, Math.max(0, h.power - (kind === 1 ? 1 : 2)));
  const power =
    (charged ? [9, 7, 10] : [4, 3, 4])[kind] +
    bonus +
    (combo ? comboBonus(h) : 0);
  const quick = h.style === 1 && !charged,
    focused = h.style === 2 && charged;
  const reach = strikeReach(kind, charged);
  const rays = kind === 1 && focused ? [-0.24, 0, 0.24] : [0];
  const live = enemies.filter((e) => e.hp > 0);
  const a = angle ?? strikeDirection(h, live);
  const ux = Math.cos(a),
    uy = Math.sin(a);
  const targets = live.filter((e) => {
    const dx = e.x - h.x,
      dy = e.y - h.y,
      d = Math.hypot(dx, dy);
    const along = dx * ux + dy * uy,
      side = Math.abs(dy * ux - dx * uy);
    if (d > reach + e.r) return false;
    if (d <= e.r || (kind === 0 && quick)) return true;
    if (kind === 1 && focused)
      return rays.some((offset) => {
        const b = a + offset;
        return (
          dx * Math.cos(b) + dy * Math.sin(b) >= 0 &&
          Math.abs(dy * Math.cos(b) - dx * Math.sin(b)) <= 18 + e.r
        );
      });
    if (kind === 1 || (charged && kind === 0))
      return along >= 0 && side <= e.r + (kind === 1 ? 18 : 32);
    return along >= d * Math.cos(kind === 0 ? 1.18 : 0.82);
  });
  if (kind === 2 && !targets.length) return false;
  h.face = ux >= 0 ? 1 : -1;
  h.swing = 0.26;
  if (kind === 1 && !charged) {
    const hits = new Set();
    for (const delta of quick ? [-0.7, -0.35, 0, 0.35, 0.7] : [-0.35, 0, 0.35])
      shots.push({
        x: h.x,
        y: h.y,
        vx: 740 * Math.cos(a + delta),
        vy: 740 * Math.sin(a + delta),
        spirit: true,
        hits,
        power,
        manualRange: reach,
      });
  } else if (kind === 2) {
    let origin = h,
      pool = targets;
    const visited = new Set();
    for (let n = 0; n < (charged ? 1 : quick ? 5 : 3) && pool.length; n++) {
      const target = closestStrikeTarget(origin, pool);
      effect("bolt", origin.x, origin.y, 0.24, {
        dx: target.x - origin.x,
        dy: target.y - origin.y,
      });
      if (charged) {
        effect("starlight", target.x, target.y, 0.3, {});
        effect("bolt", target.x, Math.max(0, target.y - 235), 0.28, {
          dx: 0,
          dy: Math.min(target.y, 235),
        });
      }
      hurt(target, power, 90, charged);
      if (focused) {
        effect("nova", target.x, target.y, 0.32, { r: 126 });
        for (const e of live)
          if (e !== target && dist(target, e) <= 126 + e.r)
            hurt(e, 6, 155, true);
      }
      visited.add(target);
      origin = target;
      pool = live.filter(
        (e) =>
          e.hp > 0 &&
          !visited.has(e) &&
          Math.hypot(e.x - origin.x, e.y - origin.y) <=
            (quick ? 220 : 165) + e.r,
      );
    }
  } else {
    for (const offset of rays)
      effect("manualStrike", h.x, h.y, 0.23, {
        a: a + offset,
        circle: quick,
        reach,
        kindIndex: kind,
        charged,
      });
    for (const e of targets) hurt(e, power, charged ? 260 : 120, charged);
    if (kind === 0 && focused) {
      const tip = { x: h.x + ux * reach, y: h.y + uy * reach };
      effect("nova", tip.x, tip.y, 0.32, { r: 104 });
      for (const e of live)
        if (dist(e, tip) <= 104 + e.r) hurt(e, 5, 180, true);
    }
  }
  gearStrike(h, a, charged);
  return true;
}

const strikeNames = [
  ["Рассечение", "Алый прорыв"],
  ["Веер сфер", "Лунный луч"],
  ["Цепная молния", "Удар грома"],
];
const strikeReach = (kind, charged) =>
  (charged ? [270, 620, 415] : [162, 480, 250])[kind];
const strikeButton = document.getElementById("strikeButton");
const chargeTime = 0.55;
let strikePress = null;
function cancelStrike() {
  strikePress = null;
}
function beginStrike(source, point) {
  if (!drillAllows(1)) return false;
  if (
    mode !== "run" ||
    hero.hp <= 0 ||
    hero.special ||
    hero.strikeCD > 0 ||
    strikePress
  )
    return false;
  strikePress = { source, start: point, angle: null, age: 0 };
  return true;
}
function strikeAngle() {
  if (strikePress.pointer) {
    const p = strikePress.pointer;
    return Math.atan2(p.y / S - hero.y, p.x / S - hero.x);
  }
  if (strikePress.source === "key" && strikePress.age > 0.12) {
    const [dx, dy] = movement();
    if (dx || dy) return Math.atan2(dy, dx);
  }
  return strikePress.angle;
}
function releaseStrike(source) {
  if (!strikePress || strikePress.source !== source) return;
  const charged = strikePress.age >= chargeTime,
    angle = strikeAngle();
  cancelStrike();
  if (mode !== "run" || hero.hp <= 0 || hero.special || hero.strikeCD > 0)
    return;
  const boost = hero.strikeCombo > 0;
  if (!manualCombat(hero, angle, charged, boost, foes)) {
    label(hero.x, hero.y - 70, "Нет цели");
    return;
  }
  hero.moves[charged ? 1 : 0]++;
  if (hero.drill) {
    hero.drill.miss = charged;
    drillAttempt(!hero.drill.guard.armored);
  }
  hero.strikeCD =
    (charged ? 2.45 : 1.45) *
    (hero.skills.includes("Попутный ветер") ? 0.85 : 1);
  if (boost) label(hero.x, hero.y - 74, "Рывок · +" + comboBonus(hero));
  hero.strikeCombo = 0;
  tone(560, charged ? 80 : 210, 0.18, 0.05);
}
function tickStrike(dt) {
  hero.strikeCD = Math.max(0, hero.strikeCD - dt);
  hero.strikeCombo = Math.max(0, hero.strikeCombo - dt);
  if (strikePress) {
    const was = strikePress.age;
    strikePress.age += dt;
    if (was < chargeTime && strikePress.age >= chargeTime)
      tone(680, 1020, 0.12, 0.04);
  }
}
function placeStrike(x, y) {
  strikeButton.style.left =
    clamp(x + (x > viewWidth / 2 ? -92 : 92) - 34, 4, viewWidth - 72) + "px";
  strikeButton.style.top = clamp(y - 34, 4, viewHeight - 72) + "px";
}
strikeButton.onpointerdown = (e) => {
  e.preventDefault();
  if (beginStrike(e.pointerId, gamePoint(e)))
    strikeButton.setPointerCapture(e.pointerId);
};
strikeButton.onpointermove = (e) => {
  if (strikePress?.source !== e.pointerId) return;
  const p = gamePoint(e),
    x = p.x - strikePress.start.x,
    y = p.y - strikePress.start.y;
  strikePress.angle = Math.hypot(x, y) > 12 ? Math.atan2(y, x) : null;
};
strikeButton.onpointerup = (e) => {
  e.preventDefault();
  releaseStrike(e.pointerId);
};
strikeButton.onlostpointercapture = strikeButton.onpointercancel = (e) => {
  if (strikePress?.source === e.pointerId) cancelStrike();
};
strikeButton.oncontextmenu = (e) => e.preventDefault();
addEventListener("keyup", (e) => {
  if (e.code === "KeyF") releaseStrike("key");
});
addEventListener("pointermove", (e) => {
  if (
    e.pointerType === "mouse" &&
    ["key", "mouse"].includes(strikePress?.source)
  )
    strikePress.pointer = gamePoint(e);
});
addEventListener("pointerup", (e) => {
  if (e.button === 2) releaseStrike("mouse");
});
addEventListener("pointercancel", (e) => {
  if (e.pointerType === "mouse" && strikePress?.source === "mouse")
    cancelStrike();
});
addEventListener("blur", cancelStrike);
function strikeHud() {
  const charged = strikePress?.age >= chargeTime;
  const ready = hero.strikeCD <= 0;
  const timeLeft = (Math.ceil(hero.strikeCD * 10) / 10).toFixed(1);
  const name = strikeNames[hero.kind][charged ? 1 : 0];
  const state = !ready
    ? timeLeft + " с"
    : charged
      ? "Отпусти"
      : strikePress
        ? "Заряд"
        : hero.strikeCombo > 0
          ? "Удар +" + comboBonus(hero)
          : "Удар";
  if (touch) {
    if (strikeButton.textContent !== state) strikeButton.textContent = state;
    strikeButton.style.setProperty(
      "--fill",
      !ready
        ? "#423331"
        : charged
          ? "#007d68"
          : hero.strikeCombo > 0
            ? "#ba651f"
            : "#ae251e",
    );
    strikeButton.ariaLabel = name + " · " + state;
  } else
    keyStrip(
      W / 2 - 118,
      "F",
      name,
      state === "Удар" ? "Держи для заряда" : state,
      ready,
    );
  if (!strikePress) return;
  c.save();
  c.translate(hero.x, hero.y);
  ring(0, 0, 54, "#33221f", 9);
  ring(
    0,
    0,
    54,
    charged ? "#73ffde" : "#ffc940",
    6,
    -Math.PI / 2,
    TAU * Math.min(1, strikePress.age / chargeTime),
  );
  const a =
    strikeAngle() ??
    strikeDirection(
      hero,
      foes.filter((e) => e.hp > 0),
    );
  {
    c.rotate(a);
    const length = strikeReach(hero.kind, charged);
    if (hero.style === (charged ? 2 : 1)) {
      if (!hero.kind)
        ring(charged ? length : 0, 0, charged ? 104 : length, "#ffe066", 3);
      if (hero.kind === 1)
        for (const delta of charged ? [-0.24, 0.24] : [-0.7, -0.35, 0.35, 0.7])
          line(
            c,
            "#ffe066",
            2,
            0,
            0,
            length * Math.cos(delta),
            length * Math.sin(delta),
          );
    }
    line(c, "#2b1721aa", 6, 56, 0, length, 0);
    line(c, charged ? "#73ffde" : "#ffe066", 2, 56, 0, length, 0);
    poly(c, "#ffe066", [length, 0, length - 16, -8, length - 16, 8]);
  }
  c.restore();
}
function strikeFlash(f, t) {
  c.rotate(f.a);
  c.globalAlpha = 1 - t;
  const hue = f.kindIndex === 1 ? "#1398b3" : "#c72f1e";
  if (f.charged) {
    const width = f.kindIndex === 1 ? 18 : 32;
    const pulse = quietMotion.matches ? 1 : 1 - 0.6 * t;
    const glow = c.createLinearGradient(0, -width * 1.6, 0, width * 1.6);
    [hue + "00", hue + "bd", "#fff9ce", hue + "bd", hue + "00"].forEach(
      (col, i) => glow.addColorStop(i / 4, col),
    );
    c.fillStyle = glow;
    c.fillRect(12, -width * 1.6, f.reach - 12, width * 3.2);
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      const edge = width * pulse;
      poly(c, hue, [
        14,
        0,
        45,
        edge,
        f.reach * 0.8,
        edge * 0.65,
        f.reach,
        0,
        f.reach * 0.65,
        edge * 0.26,
        60,
        edge * 0.54,
      ]);
      line(
        c,
        "#ffecad",
        2,
        22,
        0,
        55,
        edge + 3,
        f.reach - 30,
        edge * 0.5,
        f.reach,
        0,
      );
      for (let i = 0; i < 6; i++) {
        const along = (i + (quietMotion.matches ? 0.4 : t)) / 6;
        diamond(
          24 + (f.reach - 30) * along,
          edge * (1.15 + 0.3 * Math.sin(i * 5)),
          3 + (i % 3),
          "#fff5b4",
        );
      }
      c.restore();
    }
    line(c, "#fff9e0", 9 * pulse, 16, 0, f.reach, 0);
    ring(24, 0, 19 * pulse, "#fff5b4", 3);
  } else {
    const r = f.reach * (0.8 + 0.2 * t);
    if (f.circle) {
      ring(0, 0, r, hue, 22);
      ring(0, 0, r, "#fff6bc", 6);
      return;
    }
    ring(0, 0, r, hue, 22, -1.18, 2.36);
    ring(0, 0, r, "#fff6bc", 6, -1.18, 2.36);
    ring(0, 0, r - 21, "#ffbf57", 3, -0.88, 1.76);
  }
}

const schools = [
  [
    ["Багряный вихрь", "Быстрый взмах бьёт вокруг героя, даже за спиной."],
    [
      "Раскол земли",
      "На конце заряженного удара взрыв наносит ещё 5 урона. Держи дистанцию.",
    ],
  ],
  [
    [
      "Хвост кометы",
      "Быстрый веер выпускает пять сфер вместо трёх. Одна цель получает один удар.",
    ],
    [
      "Три луны",
      "Заряд выпускает три пробивающих луча. Урон вблизи не складывается.",
    ],
  ],
  [
    [
      "Грозовая сеть",
      "Быстрая молния прыгает по пяти целям. Дальность скачка растёт со 165 до 220.",
    ],
    [
      "Раскат",
      "Заряженная молния пробивает щиты и бьёт соседей цели на 6 урона.",
    ],
  ],
];
function schoolCards(kind, choose) {
  return schools[kind].map(([name, desc], i) => [
    card(i ? "Заряд · 0,55 с" : "Быстрый удар", name, desc),
    () => choose(i + 1),
    i ? "routeCard other" : "routeCard",
  ]);
}
function afterRewardPick() {
  if (!campaign() || hero.style || wave !== 2) return nextWave();
  dialog(
    "style",
    "Школа удара",
    "<p>" + roster[hero.kind].name + " · Выбери один стиль до конца похода</p>",
    schoolCards(hero.kind, (style) => {
      hero.style = style;
      nextWave();
    }),
  );
}
