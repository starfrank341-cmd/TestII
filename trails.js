"use strict";

// Achievements use existing permanent records. Returning players keep their credit.
const trails = [
  ["Золотой след", "Поймай тануки", (p) => p.forge?.catches > 0],
  [
    "Цветение",
    "Получи первую отметку в альбоме",
    (p) => p.stamps?.some(Boolean),
  ],
  ["Северное сияние", "Победи в Ночном рейде", (p) => p.raids?.some(Boolean)],
  ["Звёздный дождь", "Пройди «Три стража»", (p) => p.circuit?.some(Boolean)],
];
function validTrail(p) {
  const id = p.trail ?? 0;
  return (
    id === 0 ||
    (Number.isInteger(id) &&
      id > 0 &&
      id <= trails.length &&
      !!trails[id - 1][2](p))
  );
}
function trailCount() {
  return trails.filter(([, , check]) => check(legacy)).length;
}
function trailMenu() {
  const equip = (id) => {
    if (id && !trails[id - 1][2](legacy)) return;
    legacy.trail = legacy.trail === id ? 0 : id;
    saveLegacy();
    const scroll = $("#panel").scrollTop;
    trailMenu();
    $("#panel").scrollTop = scroll;
  };
  dialog(
    "scores",
    "Достижения · " + trailCount() + "/4",
    "<p>Выбери след рывка. Повторное нажатие снимает его." +
      (quietMotion.matches
        ? " Эффекты скрыты настройками движения устройства."
        : "") +
      "</p>",
    [
      ...trails.map(([title, tip, check], i) => [
        '<canvas aria-hidden="true" width="154" height="76"></canvas><span><b>' +
          title +
          "</b><small>" +
          tip +
          "</small></span><strong>" +
          (legacy.trail === i + 1
            ? "Выбрано"
            : check(legacy)
              ? "Надеть"
              : "Закрыто") +
          "</strong>",
        () => equip(i + 1),
        "trailItem" + (legacy.trail === i + 1 ? " worn" : ""),
      ]),
      ["Назад", $("#scores").onclick],
    ],
    home,
  );
  document.querySelectorAll(".trailItem").forEach((el, i) => {
    el.disabled = !trails[i][2](legacy);
    const ctx = el.querySelector("canvas").getContext("2d");
    ctx.translate(27, 39);
    for (let n = 0; n < 3; n++) {
      drawTrace(ctx, i + 1, n, 0.24);
      ctx.translate(49, 0);
    }
  });
}
function drawTrace(ctx, id, n, t) {
  ctx.save();
  ctx.globalAlpha = 1 - t * t;
  ctx.translate(
    Math.sin(n * 2) * 8 * t,
    Math.sin(n * 8 + 1) * (8 + 13 * t) - 16 * t,
  );
  if (id === 1) {
    ctx.rotate(t * 4 + n);
    oval(ctx, "#602a13", 0, 0, 15);
    oval(ctx, "#ffc54e", 0, 0, 12);
    oval(ctx, "#fff4af", 0, 0, 9);
    ctx.fillStyle = "#a44814";
    ctx.fillRect(-4, -4, 8, 8);
  } else if (id === 2) {
    ctx.rotate(n + t * 3);
    for (let j = 0; j < 5; j++) {
      oval(ctx, "#a12c51", 0, -10, 7, 10);
      oval(ctx, "#ffbdcf", 0, -10, 5, 8);
      ctx.rotate(TAU / 5);
    }
    oval(ctx, "#fff492", 0, 0, 4);
  } else if (id === 3) {
    for (let j = -1; j < 2; j++) {
      const y = j * 9,
        dy = Math.sin(t * 7 + n + j) * 8;
      line(
        ctx,
        ["#4582ca", "#4af5d9", "#defffd"][j + 1],
        6,
        -24,
        y + dy,
        -5,
        y,
        8,
        y - dy,
        24,
        y,
      );
    }
  } else if (id === 4) {
    ctx.rotate(t * 2 + n * 0.4);
    for (let j = 0; j < 4; j++) {
      poly(ctx, "#8765e7", [-8, 2, 0, -24, 8, 2]);
      poly(ctx, "#fff1c1", [-5, 1, 0, -18, 5, 1]);
      ctx.rotate(TAU / 4);
    }
    oval(ctx, "white", 0, 0, 5);
  }
  ctx.restore();
}
