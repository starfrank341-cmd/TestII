"use strict";
// The first seven chapters introduce one encounter each, then the cycle repeats.
const encounters = [
  ["Владыка они", "Они", "Уйди с красной линии до рывка"],
  ["Ледяной тэнгу", "Тэнгу", "Встань между ледяными полосами"],
  ["Огненная кицунэ", "Кицунэ", "Бей яркую лису, избегай копий"],
  ["Страж затмения", "Затмение", "Пересеки кольцо рывком"],
  ["Небесный дракон", "Дракон", "Уйди со всех зелёных лучей"],
  ["Хозяин прилива", "Прилив", "К удару встань между золотыми линиями"],
  ["Хранительница весны", "Весна", "Уйди от ! · Бирюзовый » вернёт рывок"],
  ["Журавль ветров", "Журавль", "Шагни в просвет между полосами ветра"],
  ["Краб самоцветов", "Краб", "Рывок в кристалл ранит краба"],
  ["Лев рассвета", "Лев", "Ищи просветы или стой в центре"],
];
function encounter() {
  return region().id;
}
function spiritCell() {
  return [-1, 0, 1, -1, 2, 3, 4, 5, 6, 7][encounter()];
}
function spiritImage(ctx, cell, size) {
  if (cell >= 5) {
    const sheet = $("#wardens"),
      w = sheet.naturalWidth / 3;
    if (w)
      ctx.drawImage(
        sheet,
        (cell - 5) * w + 1,
        0,
        w - 2,
        sheet.naturalHeight,
        -size / 2,
        -size / 2,
        size,
        size,
      );
    return;
  }
  const sheet = cell >= 3 ? $("#guardians") : $("#spirits"),
    w = sheet.naturalWidth / (cell >= 3 ? 2 : 3);
  if (cell >= 3) cell -= 3;
  if (w)
    ctx.drawImage(sheet, cell * w, 0, w, w, -size / 2, -size / 2, size, size);
}
function castSpirit(e) {
  const kind = encounter(),
    second = e.hp <= e.max / 2;
  const cast = {
    kind,
    second,
    x: hero.x,
    y: hero.y,
    life: second ? 1.12 : 1.4,
    lines: [],
    spirits: [],
  };
  if (islandRoute(kind)) islandPattern(cast, e);
  else if (kind >= 5) specialCast(cast);
  else if (kind === 1) {
    for (const offset of second ? [-300, -150, 0, 150, 300] : [-174, 0, 174])
      cast.lines.push({ a: 0, offset, width: 36 });
  } else if (kind === 2) {
    const angle = aim(hero, e);
    for (const side of [-1, 1]) {
      const a = angle + side * 2.09;
      cast.spirits.push({
        x: clamp(hero.x + 275 * Math.cos(a), 60, W - 60),
        y: clamp(hero.y + 275 * Math.sin(a), 130, H - 60),
      });
    }
  } else {
    const a = aim(e, hero);
    const count = second ? 3 : 2;
    for (let i = 0; i < count; i++)
      cast.lines.push({ a: a + (i * Math.PI) / count, offset: 0, width: 30 });
  }
  cast.duration = cast.life;
  e.cast = cast;
  tone(220, 770, 0.4, 0.045);
}
function moveSpirit(e, dt) {
  const p = e.cast;
  if (p) {
    breakCrystal(p, e);
    const before = p.life;
    p.life -= dt;
    if (before > 0 && p.life <= 0) {
      if (islandRoute(p.kind)) resolveIslandPattern(p);
      else if (p.kind >= 5) resolveSpecial(p);
      for (const { a, offset, width } of p.lines) {
        const across =
          (hero.y - p.y) * Math.cos(a) - (hero.x - p.x) * Math.sin(a);
        if (Math.abs(across - offset) <= width)
          damage(p.kind === 1 ? "Лёд тэнгу" : "Дыхание дракона");
      }
      if (p.kind === 2) {
        for (const source of [e, ...p.spirits]) {
          const angle = aim(source, hero);
          for (const delta of p.second ? [-0.32, 0, 0.32] : [-0.18, 0.18]) {
            const a = angle + delta;
            shots.push({
              x: source.x,
              y: source.y,
              vx: 230 * Math.cos(a),
              vy: 230 * Math.sin(a),
              cause: "Огонь кицунэ",
            });
          }
        }
      }
      tone(175, 50, 0.24, 0.085);
      shake = 4;
    }
    if (p.life < -0.22) {
      e.cast = null;
      e.wait = p.second ? 1.65 : 2.1;
    }
  } else if (e.wait <= 0) castSpirit(e);
  else if (dist(e, hero) > 84) {
    const a = aim(e, hero);
    e.x += Math.cos(a) * dt * e.v;
    e.y += Math.sin(a) * dt * e.v;
  }
  if (dist(hero, e) < e.r + 12) damage(bossName());
}
function drawCast(p) {
  if (islandRoute(p.kind)) return paintIslandPattern(p);
  if (p.kind >= 5) return paintSpecial(p);
  const ink = p.kind === 1 ? "#13549b" : "#005842",
    light = p.kind === 1 ? "#87ecff" : "#95ffb1";
  const progress = 1 - Math.max(0, p.life) / p.duration;
  for (const { a, width, offset } of p.lines) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(a);
    c.translate(0, offset);
    const reach = W + H;
    c.fillStyle = p.life > 0 ? ink + "68" : light;
    c.fillRect(-reach, -width, 2 * reach, 2 * width);
    for (const side of [-1, 1]) {
      const y = width * side;
      line(c, ink, 5, -reach, y, reach, y);
      line(c, light, 3, -reach, y * (1 - progress), reach, y * (1 - progress));
    }
    if (p.life <= 0) line(c, white, 13, -reach, 0, reach, 0);
    c.restore();
  }
  for (const s of p.spirits) {
    c.save();
    c.translate(s.x, s.y);
    c.globalAlpha = 0.52;
    spiritImage(c, 1, 118);
    c.restore();
    ring(s.x, s.y, 62, "#a72a0b", 5, -Math.PI / 2, TAU * progress);
  }
}

const relics = [
  [
    "血",
    "Клятва крови",
    "Когда осталось не больше половины жизней, ближняя автоатака наносит +3 урона.",
    () => (hero.blood = true),
  ],
  [
    "灼",
    "Искра пепла",
    "Рывок поджигает врагов. Они получают ещё 4 урона за 2 секунды.",
    () => (hero.ember = true),
  ],
  [
    "刃",
    "Клинок ветра",
    "Рывок через троих сокращает ожидание приёма на 2 секунды.",
    () => (hero.wind = true),
  ],
  [
    "霜",
    "Иней",
    "Рывок замедляет врагов на 1 с. Во время замедления ближняя автоатака наносит +2 урона.",
    () => (hero.frost = true),
  ],
];
const legends = [
  [
    "時",
    "Песочные часы",
    "Каждый третий рывок мгновенно восстанавливается.",
    () => (hero.hourglass = true),
  ],
  [
    "鬼",
    "Маска они",
    "Раз за волну после потери жизни даёт щит на один удар и сразу восстанавливает рывок и приём.",
    () => (hero.mask = true),
  ],
  [
    "星",
    "Падающая звезда",
    "Приём наносит ещё 5 урона шести ближайшим врагам, пробивая щиты.",
    () => (hero.star = true),
  ],
];
function rarity(name) {
  return [upgrades, advanced, relics, legends].findIndex((list) =>
    list.some((u) => u[1] === name),
  );
}
function rarityBadge(name) {
  const tier = Math.max(0, rarity(name));
  return (
    '<small class="tier t' +
    tier +
    '">' +
    ["Обычное", "Редкое", "Эпическое", "Легендарное"][tier] +
    "</small>"
  );
}
function rollSkills(exclude = []) {
  const available = (list) => list.filter((u) => !hero.skills.includes(u[1]));
  const base = available(upgrades),
    rare = available(advanced),
    epic = available(relics),
    gold = available(legends);
  const result = [];
  function take(pool) {
    const free = pool.filter((u) => !result.includes(u));
    const fresh = free.filter((u) => !exclude.includes(u));
    const options = fresh.length ? fresh : free;
    if (options.length)
      result.push(options[Math.floor(Math.random() * options.length)]);
  }
  const pairs = [...base, ...rare, ...epic].filter((u) =>
    evolutionHint(u[1]).includes("★"),
  );
  if (pairs.length && !exclude.length && Math.random() < 0.65) take(pairs);
  const roll = Math.random();
  if (gold.length && (wave === 4 || roll < 0.05)) take(gold);
  else if (epic.length && (wave === 2 || roll < 0.36)) take(epic);
  else take(rare);
  while (result.length < 3) {
    const pool = [...base, ...rare, ...epic].filter((u) => !result.includes(u));
    take(pool.length ? pool : mastery);
  }
  return result;
}
function chainDash(h) {
  h.chain = time <= h.chainUntil ? h.chain + 1 : 1;
  h.chainUntil = time + 2.5;
  h.longest = Math.max(h.longest, h.chain);
  if (h.wind)
    h.recharge = Math.max(0, h.recharge - (alternate("blizzard") ? 6 : 2));
  if (h.chain >= 2) {
    score += 100 * Math.min(h.chain, 5);
    burst(h.x, h.y, "#ffc54f", 15);
    tone(420 + Math.min(8, h.chain) * 80, 1250, 0.19, 0.05);
  }
}
function drawChain() {
  const h = hero;
  if (h.chainUntil <= time || !h.chain) return;
  const x = clamp(h.x, 90, W - 90),
    y = h.y < 180 ? h.y + 76 : h.y - 94;
  strip(x - 90, y - 19, 180, 40);
  text("Рывки ×" + h.chain, x, y, 18, "#ffe295");
  line(
    c,
    "#ffb738",
    4,
    x - 74,
    y + 14,
    x - 74 + (148 * (h.chainUntil - time)) / 2.5,
    y + 14,
  );
}

// Device-only playtest log, separate from portable progression.
let history4 = [];
try {
  const rows = JSON.parse(localStorage.roninLog || "[]");
  if (Array.isArray(rows)) history4 = rows.slice(0, 50);
} catch {}
function validMoves(moves) {
  return (
    Array.isArray(moves) &&
    moves.length === 4 &&
    moves.every((n) => Number.isSafeInteger(n) && n >= 0)
  );
}
function logResult(reason) {
  const row = {
    hero: roster[hero.kind].name,
    wave: totalWave(),
    seconds: Math.round(time),
    reason,
    chain: hero.longest,
    version: 11,
    origin: hero.origin,
    dashes: hero.dashCount,
    moves: hero.moves.slice(),
    skills: [
      ...hero.skills,
      ...hero.branches.map((k) => branches[k][0]),
      ...(hero.pact.name ? [hero.pact.name] : []),
    ],
  };
  history4 = [row, ...history4].slice(0, 50);
  try {
    localStorage.roninLog = JSON.stringify(history4);
  } catch {}
}
function showLog() {
  dialog(
    "scores",
    "Журнал забегов",
    "<p>До 50 последних завершённых обычных забегов на этом устройстве. Данные не отправляются.</p><div id='logEntries'></div>",
    [
      ...(history4.length
        ? [
            [
              "Скачать журнал",
              () => {
                exportJson("ronin-runs.json", history4);
              },
              "primary",
            ],
          ]
        : []),
      ["Назад", $("#scores").onclick],
    ],
    home,
  );
  const box = $("#logEntries");
  if (!history4.length)
    box.textContent = "Здесь появятся твои завершённые забеги.";
  const recent = history4.filter((r) => validMoves(r?.moves));
  if (recent.length) {
    const charged = recent.filter((r) => r.moves[1] || r.moves[3]).length;
    const summary = document.createElement("div");
    summary.textContent =
      "Заряженные атаки за последние забеги · " +
      charged +
      " из " +
      recent.length +
      " забегов";
    box.append(summary);
  }
  const counts = new Map();
  for (const r of history4) {
    const el = document.createElement("p");
    el.textContent =
      r.hero +
      " · Волна " +
      r.wave +
      " · " +
      fmt(r.seconds) +
      " · " +
      r.reason +
      " · Серия ×" +
      r.chain;
    const list = document.createElement("small");
    const skills = Array.isArray(r.skills) ? r.skills : [];
    if (validMoves(r.moves)) {
      const [f, fc, e, ec] = r.moves,
        info = document.createElement("small");
      info.textContent =
        "Рывков " +
        r.dashes +
        " · Ударов " +
        (f + fc) +
        " (с зарядом " +
        fc +
        ") · Приёмов " +
        (e + ec) +
        " (с зарядом " +
        ec +
        ")";
      el.append(info);
    }
    list.textContent = skills.join(" · ");
    for (const key of new Set(skills))
      counts.set(key, 1 + (counts.get(key) || 0));
    el.append(list);
    box.append(el);
  }
  if (counts.size) {
    const top = document.createElement("b");
    top.textContent =
      "Чаще всего брали " +
      [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => k + " (" + v + ")")
        .join(", ");
    box.prepend(top);
  }
}

function dojo() {
  dialog(
    "dojo",
    "Тренировка",
    "<p>" +
      roster[legacy.chosen].name +
      " · Готовый набор усилений. Без наград и записи в рекорды.</p>",
    encounters.map(([name, , hint], i) => [
      '<canvas width="86" height="86"></canvas><span><b>' +
        name +
        "</b><small>Волна " +
        (islandRoute(i) ? i - mainlandCount + 1 : i + 1) * 5 +
        " · " +
        hint +
        "</small></span>",
      () => practice(i),
      "choice duel",
    ]),
    home,
  );
  document.querySelectorAll(".duel canvas").forEach((el, i) => {
    const ctx = el.getContext("2d");
    ctx.translate(43, 43);
    const cell = [-1, 0, 1, -1, 2, 3, 4, 5, 6, 7][i];
    if (cell >= 0) spiritImage(ctx, cell, 80);
    else if (atlas.naturalWidth) {
      if (i === 3) ctx.filter = "hue-rotate(260deg)";
      sprite(ctx, "oni", 80, -40);
    }
  });
}
function practice(index) {
  resetRun();
  hero.origin = islandRoute(index) ? mainlandCount : 0;
  chapter = index - hero.origin;
  wave = 4;
  hero.practice = true;
  hero.charm = -1;
  const kit = [
    "Дух огня",
    "Лунный серп",
    "Раскат грома",
    "Белая метель",
    "Второе дыхание",
    "Клинок ветра",
    "Попутный ветер",
    "Иней",
    "Метеор",
    "Искра пепла",
    "Клятва крови",
    "Падающая звезда",
    "Тень ронина",
    "Оберег",
    "Зеркало",
    "Сияние",
    "Маска они",
    "Сбор душ",
    "Песочные часы",
    "Сила",
  ];
  hero.skills = kit.slice(0, 4 * (chapter + 1));
  for (const name of hero.skills) skillRegistry.get(name)();
  nextWave();
}
function practiceResult(won, retired = false) {
  const index = encounter();
  dialog(
    "result",
    won
      ? "Победа в тренировке"
      : retired
        ? "Тренировка завершена"
        : "Попробуй ещё",
    "<p>" +
      bossName() +
      " · " +
      fmt(time) +
      "</p><p>" +
      (won ? "Осталось жизней · " + hero.hp : encounters[index][2]) +
      "</p>",
    [
      ["Повторить", () => practice(index), "primary"],
      ["Другой босс", dojo],
      ["В меню", home],
    ],
  );
}
