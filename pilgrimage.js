"use strict";
// Chapter controls difficulty. The first stop rotates the itinerary without
// granting any of the stats, jade or upgrades of a longer run.
const regions = [
  [
    "Кленовая роща",
    "Пройди рывком через троих, чтобы сразу повторить рывок.",
    "#ad361d",
    "maple",
  ],
  [
    "Снежный перевал",
    "Уходи из синих кругов до падения льда.",
    "#125c92",
    "snow",
  ],
  [
    "Огненный храм",
    "От огненного круга разлетаются восемь искр.",
    "#bf390d",
    "fire",
  ],
  [
    "Ночь фонарей",
    "Фонари вспыхивают крестом. Выходи по диагонали.",
    "#772388",
    0,
  ],
  [
    "Бамбуковая чаща",
    "Оставайся в просвете внутри кольца или выйди за него.",
    "#176043",
    1,
  ],
  [
    "Янтарная пристань",
    "Полоса прилива накатывает по порядку. Шагни в сторону.",
    "#984614",
    2,
  ],
  [
    "Сад сакуры",
    "Встань в мятный круг к концу отсчёта, чтобы вернуть рывок.",
    "#b31959",
    3,
  ],
  [
    "Долина мельниц",
    "Выйди из полосы ветра до сближения линий.",
    "#863126",
    "islands",
  ],
  [
    "Грот самоцветов",
    "Пройди рывком сквозь кристалл или выйди из круга.",
    "#8e2356",
    "islands",
  ],
  [
    "Город над облаками",
    "Уйди из красного сектора или встань в центр.",
    "#b44019",
    "islands",
  ],
].map(([title, hint, color, map], id) => ({ title, hint, color, map, id }));
function region(index = chapter) {
  return regions[routeStop(index || 0, hero?.origin || 0)];
}
function stamps(id) {
  return legacy.stamps?.[id] ?? 0;
}
function collected(id) {
  return regions.filter((r) => stamps(id) & (1 << r.id)).length;
}
function unlocked(id) {
  if (!regions[id]) return false;
  if (islandRoute(id))
    return id === mainlandCount || completedStop(id) || completedStop(id - 1);
  return (
    id <= (legacy.unlockedThrough ?? 0) ||
    roster.some((_, k) => stamps(k) & (3 << (id - 1)))
  );
}
function recordStop() {
  const id = hero.kind,
    bit = 1 << region().id;
  if (stamps(id) & bit) return "Отметка уже в альбоме";
  legacy.stamps = legacy.stamps ?? [0, 0, 0];
  legacy.stamps[id] |= bit;
  const n = collected(id);
  return (
    "Новая отметка · " +
    roster[id].name +
    " " +
    n +
    "/10" +
    (n === 3 ? " · Светлячки!" : n === 7 ? " · Золотой след!" : "")
  );
}
function album() {
  const k = legacy.chosen;
  dialog(
    "album",
    "Альбом странствий",
    "<p>" +
      roster[k].name +
      " · " +
      collected(k) +
      "/10　✦　Всего " +
      roster.reduce((s, _, i) => s + collected(i), 0) +
      "/30</p><small>Выбери начало пути. Победа над боссом открывает следующий старт для всех. За 3 отметки герой получит светлячков, за 7 — золотой след.</small>",
    regions
      .map(({ title, id, hint }) => [
        '<canvas width="250" height="90"></canvas><span><b>' +
          title +
          "</b><small>" +
          (unlocked(id)
            ? hint
            : "Сначала пройди «" + regions[id - 1].title + "»") +
          "</small><small>" +
          roster
            .map((r, j) => (stamps(j) & (1 << id) ? "★ " : "☆ ") + r.name)
            .join("　") +
          "</small></span>",
        () => {
          if (unlocked(id)) {
            resetRun();
            hero.origin = id;
            nextWave();
          }
        },
        "choice destination",
      ])
      .concat([["Выбрать героя", showRoster]]),
    home,
  );
  document.querySelectorAll(".destination").forEach((btn, i) => {
    btn.disabled = !unlocked(i);
    const ctx = btn.querySelector("canvas").getContext("2d");
    const img = backdrops[i];
    if (!img.naturalWidth) return;
    const [y, h] = mapSlice(img, i);
    ctx.drawImage(img, 0, y, img.naturalWidth, h, 0, 0, 250, 90);
  });
}
function mapSlice(img, i) {
  if (regions[i]?.map === "islands") {
    const h = img.naturalHeight / 3;
    return [(i - mainlandCount) * h + 3, h - 6];
  }
  const row = regions[i]?.map;
  if (typeof row !== "number") return [0, img.naturalHeight];
  const bounds = [0, 314, 627, 941, 1254];
  return [bounds[row] + 3, bounds[row + 1] - bounds[row] - 6];
}
function stopIndex() {
  return hero?.day ? regions.length : region().id;
}
function decorations() {
  if (hero.day || hero.practice || quietMotion.matches) return;
  const n = hero.badges;
  if (n >= 3)
    for (let i = 0; i < 2; i++) {
      const a = time * 3 + i * Math.PI;
      diamond(44 * Math.cos(a), -6 + 20 * Math.sin(a), 4, "#ffe589");
    }
  if (n >= 7 && hero.running)
    for (let j = 1; j <= 4; j++)
      diamond(-j * 12, 18 + 4 * Math.sin(j + time * 8), 6 - j, "#ffd450");
}
function forecast() {
  const id = hero.day ? 1 : region().id,
    a = rnd(0, TAU);
  function add(dx, dy, r, delay = 0, gift = false) {
    const windup = 1.1 + delay;
    hazards.push({
      x: hero.x + dx,
      y: hero.y + dy,
      r,
      left: windup,
      windup,
      gift,
    });
  }
  function radial(angle, d, r, delay) {
    add(Math.cos(angle) * d, Math.sin(angle) * d, r, delay);
  }
  switch (id) {
    case 1:
      add(0, 0, 77);
      radial(a, 126, 77, 0.09);
      radial(a, -126, 77, 0.18);
      break;
    case 2:
      add(0, 0, 62);
      break;
    case 3:
      add(0, 0, 59);
      for (let i = 0; i < 4; i++) radial((i * TAU) / 4, 120, 56, 0.25);
      break;
    case 4:
      for (let i = 0; i < 8; i++) radial(a + (i * TAU) / 8, 150, 62, 0.32);
      break;
    case 5:
      for (let i = -3; i <= 3; i++) radial(a, i * 99, 58, (i + 3) * 0.18);
      break;
    case 6: {
      const inward = aim(hero, { x: W / 2, y: H / 2 });
      add(0, 0, 68, 0.4);
      add(Math.cos(inward) * 154, Math.sin(inward) * 154, 60, 0.4, true);
      for (const side of [-1, 1]) radial(inward + side * 1.25, 145, 60, 0.4);
      break;
    }
  }
  strikeIn = 5.1 - Math.min(1.3, chapter * 0.13);
  tone(294, 587, 0.35, 0.035);
}
