"use strict";

// Only the alternate choices need storing. An old save always takes the classic path.
const branches = {
  siphon: [
    "Тлеющий след",
    "Огонь рывка наносит 8 урона за 2 секунды вместо 4.",
  ],
  blizzard: [
    "Второе дыхание зимы",
    "Рывок сквозь троих сокращает ожидание приёма ещё на 4 с. Всего −6 с.",
  ],
  sun: [
    "Солнечная стрела",
    "Каждая третья ближняя автоатака выпускает сквозную стрелу на 9 урона.",
  ],
  storm: [
    "Громовой круг",
    "В конце каждого рывка взрыв бьёт на 7 урона в радиусе 145.",
  ],
  echo: ["Одинокая тень", (kind) => shadowText(kind, "solo")],
  spring: [
    "Прилив",
    "Каждый взрыв искр задевает врагов и убирает снаряды в радиусе 360 вместо 260.",
  ],
};
function validBranches(data) {
  if (![0, 1, 2].includes(data.style ?? 0)) return false;
  const keys = data.branches;
  return (
    keys === undefined ||
    (Array.isArray(keys) &&
      new Set(keys).size === keys.length &&
      keys.every((key) =>
        paths.some(
          (p) => p.key === key && p.pair.every((n) => data.skills.includes(n)),
        ),
      ))
  );
}
function alternate(key) {
  return hero.branches.includes(key);
}
function forkAfterCard(name) {
  const p = paths.find(
    (p) =>
      p.pair.includes(name) && p.pair.every((n) => hero.skills.includes(n)),
  );
  if (!p) return afterRewardPick();
  const [title, desc] = branches[p.key];
  dialog(
    "fork",
    "Выбери эволюцию",
    "<p>" + p.pair.join(" + ") + "<br>Одна ветвь до конца похода</p>",
    [
      [
        card("Основная", p.name, describeEffect(p.desc, hero.kind)),
        afterRewardPick,
        "routeCard",
      ],
      [
        card("Альтернатива", title, describeEffect(desc, hero.kind)),
        () => {
          hero.branches.push(p.key);
          afterRewardPick();
        },
        "routeCard other",
      ],
    ],
  );
}
function card(type, name, desc) {
  return (
    "<small>" + type + "</small><b>" + name + "</b><span>" + desc + "</span>"
  );
}

// Gifts are tied to the destination. A saved journey keeps its offered curse.
const shrines = [
  [
    "Клён желаний",
    "Красный лист",
    "В начале каждой волны +2 искры.",
    { sparks: 2 },
  ],
  [
    "Горная застава",
    "Снежные сандалии",
    "Рывок восстанавливается на 10% быстрее.",
    { cool: 0.9 },
  ],
  [
    "Забытая кузница",
    "Горячая сталь",
    "Рывок наносит на 2 урона больше.",
    { dash: 2 },
  ],
  [
    "Лавка фонарщика",
    "Золотая нить",
    "Радиус сбора искр увеличен на 40%.",
    { magnet: 1.4 },
  ],
  ["Бамбуковый мост", "Лёгкая поступь", "Бег на 10% быстрее.", { speed: 1.1 }],
  [
    "Лодка на рассвете",
    "Морская пена",
    "Особый приём восстанавливается на 10% быстрее.",
    { art: 0.9 },
  ],
  [
    "Старая сакура",
    "Розовая пыльца",
    "Взрывы искр наносят на 5 урона больше.",
    { nova: 5 },
  ],
  [
    "Крылья мельницы",
    "Ветер в спину",
    "Рывок заряжается на 14% быстрее.",
    { cool: 0.86 },
  ],
  [
    "Шахта мастера",
    "Чистый кварц",
    "Взрывы искр наносят на 6 урона больше.",
    { nova: 6 },
  ],
  [
    "Пагода солнца",
    "Первый луч",
    "Особый приём восстанавливается на 12% быстрее.",
    { art: 0.88 },
  ],
];
const curses = [
  [
    "Кровавый долг",
    (kind) => attackText(kind) + " +3 к урону.",
    "Нет автоматического лечения после первых трёх волн.",
    { power: 3, noRest: true },
  ],
  [
    "Поступь демона",
    "Рывок наносит ещё 7 урона.",
    "Враги бегут на 25% быстрее.",
    { dash: 7, haste: 1.25 },
  ],
  [
    "Зов бездны",
    "Приём восстанавливается на 40% быстрее.",
    "Перезарядка рывка на 35% дольше.",
    { art: 0.6, cool: 1.35 },
  ],
  [
    "Чёрное солнце",
    "Взрывы искр получают +16 урона. Каждая волна начинается с 4 дополнительных искр.",
    "У врагов и боссов на 25% больше здоровья.",
    { nova: 16, sparks: 4, life: 1.25 },
  ],
];
const commissions = [
  ["fox", 2, "Призови Кицунэ дважды"],
  ["clean", 2, "Пройди две волны без потери жизней"],
  ["elite", 3, "Победи трёх элитных врагов"],
  ["nova", 5, "Вызови пять взрывов искр"],
  ["dash", 4, "Выполни четыре рывка сквозь троих"],
  ["combo", 20, "Собери серию из 20 врагов"],
  ["art", 5, "Примени особый приём пять раз"],
  ["dash", 3, "Пройди рывком через троих трижды"],
  ["crystal", 3, "Разбей рывком три кристалла"],
  ["clean", 2, "Пройди две волны без потери жизней"],
];
function progressTask(key, value) {
  const task = hero.pact.task;
  if (!task || task.key !== key || task.count >= task.goal) return;
  task.count = Math.min(
    task.goal,
    value === undefined ? task.count + 1 : Math.max(task.count, value),
  );
  if (task.count === task.goal) {
    legacy.jade += 2;
    earnXp(6);
    saveLegacy();
    announce("Поручение выполнено · +2 ◆ · +6 опыта");
  }
}
function taskStatus() {
  const t = hero.pact.task;
  return t
    ? t.title +
        " · " +
        t.count +
        "/" +
        t.goal +
        (t.count === t.goal ? " ✓ +2 ◆" : " · +2 ◆")
    : "";
}
function crossroads() {
  let seed = chapter;
  for (const char of runId) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const place = region(),
    [title, gift, giftText, bonus] = shrines[place.id];
  const [name, bonusText, penaltyText, cost] = curses[seed % curses.length];
  const help = describeEffect(giftText, hero.kind),
    good = describeEffect(bonusText, hero.kind),
    bad = describeEffect(penaltyText, hero.kind);
  const [key, goal, objective] = commissions[place.id];
  const enter = (name, desc, mods) => {
    hero.pact = {
      name,
      desc,
      ...mods,
      task: { key, goal, title: objective, count: 0 },
    };
    nextWave();
  };
  hero.pact = {};
  dialog(
    "road",
    title,
    "<p>" +
      place.title +
      " · Глава " +
      (chapter + 1) +
      " · " +
      roster[hero.kind].name +
      " · Выбор на главу</p><div class=mission><b>Поручение · +2 ◆</b><br>" +
      objective +
      "<small>Действует с любым выбором. Награда начисляется автоматически.</small></div>",
    [
      [card("Дар", gift, help), () => enter(gift, help, bonus), "routeCard"],
      [
        card("Проклятие", name, good + "<em>" + bad + "</em>"),
        () => enter(name, good + " " + bad, cost),
        "routeCard curse",
      ],
    ],
  );
}

// One marked enemy joins the ordinary spawns. Its actions share existing warnings.
const champions = {
  hunter: ["Ловчий", "Частые броски · уходи вбок"],
  monk: ["Звездочёт", "Восемь снарядов · встань между ними"],
  brute: ["Багряный они", "Ускоряется при половине здоровья"],
};
function summonElite() {
  const type =
    Object.keys(champions)[(totalWave() + hero.origin + plan.eliteCount) % 3];
  const a = aim(hero, { x: W / 2, y: H / 2 });
  spawn(
    type,
    clamp(hero.x + 340 * Math.cos(a), 60, W - 60),
    clamp(hero.y + 340 * Math.sin(a), 160, H - 70),
  );
  const e = foes[foes.length - 1];
  e.elite = true;
  e.r *= 1.22;
  tone(260, 132, 0.35, 0.08);
  e.max = e.hp = Math.ceil(e.max * 1.6) + 4;
  e.points *= 3;
  e.intro = 3;
  const [name, tip] = champions[type];
  announce("ЭЛИТА · " + name + " · " + tip);
}
function crown(ctx, e) {
  const y = -32;
  poly(ctx, "#37182a", [
    -13,
    y - 8,
    -6,
    y - 4,
    0,
    y - 13,
    6,
    y - 4,
    13,
    y - 8,
    10,
    y + 3,
    -10,
    y + 3,
  ]);
  poly(ctx, e.enraged ? "#ff5738" : "#ffd05a", [
    -10,
    y - 5,
    -5,
    y - 1,
    0,
    y - 9,
    5,
    y - 1,
    10,
    y - 5,
    8,
    y + 1,
    -8,
    y + 1,
  ]);
}
function wardrobe(id = legacy.chosen) {
  const bit = 1 << id,
    worn = outfitIndex(id);
  const titles = ["Обычный", trials[id][1]];
  if (id === 0 && (legacy.firstSun || firstSunTest))
    titles.push("Первое солнце");
  const locked = (i) =>
    i === 2 ? !legacy.firstSun : i === 1 && !(legacy.trials & bit);
  dialog(
    "wardrobe",
    "Облики",
    '<div class="tailors">' +
      roster
        .map(
          (r, i) =>
            '<button aria-pressed="' + (i === id) + '">' + r.name + "</button>",
        )
        .join("") +
      "</div>",
    titles.map((title, i) => [
      '<canvas width="360" height="250" data-look="' +
        i +
        '"></canvas><b>' +
        title +
        "</b><span>" +
        (locked(i)
          ? i === 2
            ? "Пройди волну в походе в 11.1.1"
            : trials[id][0]
          : worn === i
            ? "Надет ✓"
            : "Надеть") +
        "</span>",
      () => {
        if (locked(i)) return;
        if (id === 0 && legacy.firstSun) legacy.firstSun = i === 2 ? 2 : 1;
        legacy.looks = i === 1 ? legacy.looks | bit : legacy.looks & ~bit;
        saveLegacy();
        wardrobe(id);
      },
      "routeCard outfit" + (worn === i ? " equipped" : ""),
    ]),
    showRoster,
  );
  document
    .querySelectorAll(".tailors button")
    .forEach((el, i) => (el.onclick = () => wardrobe(i)));
  $("#panel").style.gridTemplateColumns =
    titles.length === 3 ? "repeat(3,minmax(0,1fr))" : "";
  document.querySelectorAll(".outfit").forEach((el, i) => {
    el.disabled = worn === i || locked(i);
    el.querySelector("canvas").dataset.hero = id;
  });
  $('.tailors [aria-pressed="true"]').focus({ preventScroll: true });
  paintOutfits();
}
function paintOutfits() {
  document.querySelectorAll(".outfit canvas").forEach((el) => {
    const id = +el.dataset.hero,
      ctx = el.getContext("2d");
    ctx.save();
    ctx.clearRect(0, 0, 360, 250);
    ctx.translate(180, 0);
    oval(ctx, "#66301630", 0, 228, 94, 12);
    perform(
      ctx,
      id,
      209,
      228,
      "rest",
      quietMotion.matches ? 0 : (clock / idlePeriod[id]) % 1,
    );
    ctx.restore();
  });
}
