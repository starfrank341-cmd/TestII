"use strict";
const trophies = [
  ["Клык они", "Рывок наносит на 2 урона больше."],
  ["Перо тэнгу", "Рывок заряжается на 15% быстрее."],
  ["Уголь лисицы", "Взрыв искр наносит на 6 урона больше."],
  ["Зеркало ночи", "После потери жизни неуязвимость длится ещё 0,5 с."],
  ["Жемчуг дракона", "Особый приём заряжается на 20% быстрее."],
  ["Раковина", "В начале волны +3 искры, вплоть до предпоследней."],
  ["Ветка сакуры", "Первый приём за волну возвращает 1 жизнь."],
];
const trials = [
  ["Победи хранителя с полным здоровьем", "Зимний странник"],
  ["Победи хранителя без потери здоровья в этом бою", "Цветущая вишня"],
  [
    "Собери цепь из двух тройных рывков и победи босса за забег",
    "Янтарная молния",
  ],
];
function campaign(h = hero) {
  return !h.day && !h.practice && !h.raid && !h.circuit;
}
function hasRelic(id) {
  return campaign() && hero.relic === id;
}
function veteran() {
  return campaign() && hero.hard;
}
function ownedSeal(i) {
  return !!(legacy.seven & (1 << i));
}
function sealCount() {
  return trophies.filter((_, i) => ownedSeal(i)).length;
}
function grantSeal() {
  const k = hero.kind,
    bit = 1 << k;
  if (!islandRoute(encounter())) legacy.seven |= 1 << encounter();
  if (
    !(legacy.trials & bit) &&
    [hero.hp === hero.max, !hero.wounded, hero.longest >= 2][k]
  ) {
    legacy.trials |= bit;
    return "Облик «" + trials[k][1] + "» открыт";
  }
  return "";
}
function sanctuary() {
  const k = legacy.chosen,
    bit = 1 << k,
    done = legacy.seven === 127;
  dialog(
    "sanctuary",
    "Семь хранителей",
    "<p>Печатей " +
      sealCount() +
      "/7 · " +
      roster[k].name +
      "</p><p>" +
      trials[k][0] +
      ". Награда — «" +
      trials[k][1] +
      "».</p><small>Побеждай боссов в походе любыми героями. «Буря» ускоряет врагов на 15% и даёт им на 25% больше здоровья. Выбери одну реликвию для нового забега. Все семь печатей открывают финал и режим «Буря».</small>",
    [
      ...(legacy.trials & bit
        ? [
            [
              legacy.looks & bit
                ? "Вернуть обычный облик"
                : "Надеть · " + trials[k][1],
              () => {
                if (k === 0 && legacy.firstSun === 2) legacy.firstSun = 1;
                legacy.looks ^= bit;
                saveLegacy();
                sanctuary();
              },
            ],
          ]
        : []),
      ...(done
        ? [
            ["Финал · Семь дорог", () => ending(sanctuary)],
            [
              (legacy.hard ? "Буря ✓" : "Обычный режим") + " · Сменить",
              () => {
                legacy.hard = !legacy.hard;
                saveLegacy();
                sanctuary();
              },
            ],
          ]
        : []),
      ["Начать забег" + (legacy.hard ? " · Буря" : ""), start, "primary"],
      ...trophies.map(([title, desc], i) => [
        "<b>" +
          (legacy.relic === i ? "✓ " : "") +
          title +
          "</b><small>" +
          encounters[i][0] +
          " · " +
          desc +
          "</small>",
        () => {
          if (!ownedSeal(i)) return;
          legacy.relic = legacy.relic === i ? -1 : i;
          saveLegacy();
          sanctuary();
        },
        "choice trophy",
      ]),
      ["К героям", showRoster],
    ],
    home,
  );
  document.querySelectorAll(".trophy").forEach((b, i) => {
    b.disabled = !ownedSeal(i);
    b.setAttribute("aria-pressed", legacy.relic === i);
  });
}
let dawnStart = 0;
function ending(back) {
  dawnStart = clock;
  dialog(
    "ending",
    "Рассвет семи дорог",
    '<canvas id="sunrise" width="840" height="340"></canvas><p>Семь печатей зажглись над перевалом. У пристани снова звенят колокольчики. Впервые за долгую зиму путники идут по дороге без страха.</p><b>Открыта «Буря» · враги быстрее на 15%, здоровье +25%, за волну +1 ◆.</b>',
    [["Дальше", back, "primary"]],
    back,
  );
  paintEnding();
}
function paintEnding() {
  const pen = $("#sunrise").getContext("2d"),
    t = quietMotion.matches ? 5 : clock - dawnStart;
  pen.drawImage($("#maple"), 0, 0, 840, 340);
  pen.fillStyle = "rgba(38,18,37," + (0.8 - 0.42 * windowPhase(t, 0, 3)) + ")";
  pen.fillRect(0, 0, 840, 340);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.37,
      x = 420 + 388 * Math.sin(a),
      y = 228 - 185 * Math.cos(a) + 5 * Math.sin(i + t * 2);
    if (t < i * 0.3) continue;
    oval(pen, "#ffcf4599", x, y, 21);
    oval(pen, "#fff4bf", x, y, 13);
  }
  for (let i = 0; i < 3; i++) {
    pen.save();
    pen.translate(240 + i * 190, 305);
    perform(pen, i, 169, 0, "win", windowPhase(t, 0.17 * i, 2.45 + 0.17 * i));
    pen.restore();
  }
}
// The channel drifts at most 105 units, even on ultrawide screens.
function specialCast(p) {
  if (p.kind === 5) {
    p.start = clamp(hero.x, 110, W - 110);
    p.end = p.start + (p.start > W / 2 ? -105 : 105);
    p.gap = p.second ? 76 : 99;
  } else {
    const angle = aim(hero, { x: W / 2, y: H / 2 });
    p.petals = [{ x: p.x, y: p.y }];
    for (let i = 0; i < 6; i++) {
      const a = angle + (i * TAU) / 6;
      p.petals.push({
        x: p.x + 151 * Math.cos(a),
        y: p.y + 151 * Math.sin(a),
        safe: i === 0,
        ghost: i === 3 && !p.second,
      });
    }
  }
}
function channel(p) {
  return p.start + (p.end - p.start) * clamp(1 - p.life / p.duration, 0, 1);
}
function resolveSpecial(p) {
  if (p.kind === 5) {
    if (Math.abs(hero.x - p.end) > p.gap) damage("Прилив");
  } else
    for (const z of p.petals) {
      if (dist(z, hero) > 65) continue;
      if (z.safe) {
        hero.cd = 0;
        label(hero.x, hero.y - 50, "Рывок готов");
      } else if (!z.ghost) damage("Лепестки");
    }
}
function paintSpecial(p) {
  const left = clamp(p.life / p.duration, 0, 1);
  c.save();
  if (p.kind === 5) {
    const x = channel(p),
      a = x - p.gap,
      b = x + p.gap;
    c.fillStyle = left ? "#004c7188" : "#0096b8bf";
    c.fillRect(0, 0, a, H);
    c.fillRect(b, 0, W - b, H);
    for (let j = 0; j < 13; j++) {
      const y = ((j + 1 - left) * H) / 12;
      for (const edge of [0, b]) {
        c.beginPath();
        c.moveTo(edge, y);
        for (let i = edge; i < (edge ? W : a); i += 44)
          c.quadraticCurveTo(i + 20, y - 16, Math.min(i + 44, edge ? W : a), y);
        c.strokeStyle = "#b9faff90";
        c.lineWidth = 3;
        c.stroke();
      }
    }
    for (const edge of [a, b]) line(c, "#99ffe6", 5, edge, 0, edge, H);
    for (const edge of [p.end - p.gap, p.end + p.gap])
      line(c, "#ffe987", 2, edge, 0, edge, H);
    oval(c, "#104252", x, H * 0.36, 42, 19);
    text("Проход", x, H * 0.36, 16, white);
    ring(x, H * 0.36, 47, "#ffdf84", 4, -Math.PI / 2, TAU * left);
  } else
    for (const z of p.petals) {
      const color = z.safe ? "#00775e" : z.ghost ? "#63405e" : "#ac154d";
      oval(c, color + "65", z.x, z.y, 65);
      ring(z.x, z.y, 65, white, 6);
      ring(z.x, z.y, 65, color, 4);
      ring(z.x, z.y, 65 * left, color, 3);
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8 + left;
        oval(
          c,
          z.safe ? "#83ffe1" : "#ffcedd",
          z.x + 53 * Math.cos(a),
          z.y + 53 * Math.sin(a),
          5,
          8,
        );
      }
      oval(c, color, z.x, z.y, 19);
      text(z.safe ? "»" : z.ghost ? "○" : "!", z.x, z.y, 26, white);
    }
  c.restore();
}
function omenTick(dt) {
  const z = hero.omen;
  if (!z) return;
  z.wait -= dt;
  if (z.wait > 0) return;
  if (!z.active) {
    z.active = true;
    announce(
      z.gate
        ? "Врата ветра · Рывок сквозь кольцо"
        : z.star
          ? "Звездопад · Собери три звезды"
          : "Родник · Войди в золотой круг",
    );
  }
  if (z.wait < -7) {
    hero.omen = null;
    return;
  }
  if (z.gate || dist(z, hero) > 49) return;
  if (z.star && ++z.count < 3) {
    z.x = W * (z.count === 1 ? 0.7 : 0.5);
    z.y = H * (z.count === 1 ? 0.65 : 0.42);
    chime();
    return;
  }
  if (z.star) {
    hero.recharge = 0;
    score += 600;
    announce("Приём готов · +600");
  } else {
    hero.hp = Math.min(hero.max, hero.hp + 1);
    hero.shield = true;
    announce("Родник · Лечение и щит");
  }
  chime();
  hero.omen = null;
}
function openWindGate() {
  const z = hero.omen;
  hero.omen = null;
  hero.cd = 0;
  hero.slow = Math.max(hero.slow, 2);
  shots = shots.filter((s) => s.hits);
  effect("nova", z.x, z.y, 0.35, { r: 160, mist: true });
  announce("Ветер · Замедление и ещё рывок!");
  chime();
}
function drawOmen() {
  const z = hero.omen;
  if (!z?.active) return;
  if (z.gate) {
    oval(c, "#12353fba", z.x, z.y, 49);
    ring(z.x, z.y, 49, "#69ffda", 6, 0, (TAU * (7 + z.wait)) / 7);
    for (const dx of [-16, 2])
      line(
        c,
        "#b2ffef",
        6,
        z.x + dx,
        z.y - 15,
        z.x + dx + 14,
        z.y,
        z.x + dx,
        z.y + 15,
      );
    return;
  }
  oval(c, "#70421bba", z.x, z.y, 49);
  ring(z.x, z.y, 49, "#ffde70", 5, 0, (TAU * (7 + z.wait)) / 7);
  text(z.star ? "★ " + (z.count + 1) + "/3" : "+ ♥", z.x, z.y, 22, "#fff9b8");
}
function validGear(data, seals) {
  const id = data.relic ?? -1;
  return (
    typeof (data.hard ?? false) === "boolean" &&
    (!data.hard || seals === 127) &&
    (id === -1 ||
      (Number.isInteger(id) && id >= 0 && id < 7 && !!(seals & (1 << id))))
  );
}
