"use strict";
// Keep the game in landscape even when the browser locks the display upright.
let rotated, viewWidth, viewHeight;
function measureView() {
  rotated = innerWidth < innerHeight;
  viewWidth = Math.max(innerWidth, innerHeight);
  viewHeight = Math.min(innerWidth, innerHeight);
  document.body.classList.toggle("rotated", rotated);
  document.documentElement.style.setProperty("--vmin", viewHeight / 100 + "px");
  document.documentElement.style.setProperty("--vmax", viewWidth / 100 + "px");
}
function gamePoint(e) {
  return rotated
    ? { x: e.clientY, y: viewHeight - e.clientX }
    : { x: e.clientX, y: e.clientY };
}
measureView();
const $ = (s) => document.querySelector(s),
  field = $("#field"),
  c = field.getContext("2d"),
  paper = document.createElement("canvas"),
  g = paper.getContext("2d", { alpha: false });
const TAU = Math.PI * 2,
  ink = "#211c1b",
  red = "#bc2414",
  white = "#fff1d2";
const rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  aim = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const fmt = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
let W,
  H,
  S,
  dpr,
  mode = "menu",
  time = 0,
  clock = 0,
  hero,
  foes,
  shots,
  fx,
  drops,
  score,
  kills,
  wave,
  chapter,
  runId,
  cleared,
  hazards,
  strikeIn,
  formation,
  remaining,
  spawnIn,
  combo,
  comboTime,
  best,
  shake,
  freeze,
  banner,
  serial,
  choices;
let keys = new Set(),
  stick = null,
  touch = matchMedia("(pointer:coarse)").matches;
let records = [],
  sound = true,
  ac;
let stats = { runs: 0, wins: 0, boss: 0 };
try {
  const data = JSON.parse(localStorage.roninStats);
  if (data && Object.keys(stats).every((k) => Number.isSafeInteger(data[k])))
    stats = data;
} catch {}
try {
  records = JSON.parse(localStorage.ronin1 || "[]").filter(
    (r) => r && [r.score, r.wave, r.time, r.best].every(Number.isFinite),
  );
  sound = localStorage.roninSound !== "off";
} catch {}
function audio() {
  if ((!sound && !musicOn) || !window.AudioContext) return;
  if (!ac) ac = new AudioContext();
  if (ac.state === "suspended") ac.resume();
}
function tone(hz, end, len, volume = 0.05, type = "sine", delay = 0) {
  if (!ac || !sound) return;
  const t = ac.currentTime + delay,
    osc = ac.createOscillator(),
    amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + len);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(volume, t + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t);
  osc.stop(t + len);
}
function chime() {
  [293, 440, 587].forEach((n, i) =>
    tone(n, n, 0.56, 0.05, "triangle", i * 0.09),
  );
}
function soundIcon() {
  $("#audio use").setAttribute("href", sound ? "#sound" : "#mute");
  $("#audio").setAttribute("aria-pressed", String(sound));
}
soundIcon();
$("#audio").onclick = () => {
  sound = !sound;
  audio();
  soundIcon();
  tone(550, 550, 0.4);
  try {
    localStorage.roninSound = sound ? "on" : "off";
  } catch {}
};
if (!document.fullscreenEnabled) $("#expand").hidden = true;
$("#expand").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      try {
        await screen.orientation.lock("landscape");
      } catch {}
    }
  } catch {
    $("#expand").hidden = true;
  }
};
let redraw = true,
  lastLeaf = -1;
function change(next) {
  redraw = true;
  if (mode === "run" && next !== "run") acc = 0;
  if (hero) {
    hero.focus = null;
    if (!["pause", "run", "layout", "guide", "paths", "retire"].includes(next))
      hero.special = null;
  }
  cancelStrike();
  mode = next;
  if (mode === "run" && hero.drill)
    document.body.dataset.drill = hero.drill.phase;
  else delete document.body.dataset.drill;
  keys.clear();
  stick = null;
  const home =
    [
      "menu",
      "forge",
      "ranks",
      "islandMap",
      "challenges",
      "relay",
      "rules",
      "scores",
      "album",
      "roster",
      "compare",
      "road",
      "wardrobe",
      "sanctuary",
      "ending",
      "daily",
      "raidMenu",
      "workshop",
      "dojo",
      "profile",
    ].includes(mode) ||
    (["guide", "paths"].includes(mode) && !$("main").hidden);
  document.body.classList.toggle("playing", !home);
  $("main").hidden = $("footer").hidden = !home;
  $("#overlay").hidden = mode === "menu" || mode === "run" || mode === "scene";
  $("#stop").hidden = mode !== "run";
  strikeButton.hidden =
    $("#technique").hidden =
    $("#boost").hidden =
      mode !== "run" || !touch;
  $("main").inert = $("nav").inert = !$("#overlay").hidden;
  if ($("#overlay").hidden) $("#panel").textContent = "";
  document.activeElement?.blur();
  syncMusic();
}
function dialog(next, title, html, buttons, back) {
  change(next);
  const panel = $("#panel");
  panel.style.gridTemplateColumns = "";
  panel.dataset.mode = next;
  panel.setAttribute("aria-label", title);
  panel.classList.toggle(
    "pairMode",
    ["road", "fork", "style", "wardrobe", "duelBreak"].includes(next),
  );
  panel.innerHTML = "<h2>" + title + "</h2>" + html;
  for (const [label, action, style = ""] of buttons) {
    const btn = document.createElement("button");
    btn.className = style;
    btn.innerHTML = label;
    btn.onclick = () => {
      audio();
      tone(392, 294, 0.15);
      action();
    };
    panel.append(btn);
  }
  if (back) {
    const x = document.createElement("button");
    x.innerHTML = '<svg><use href="#close"/></svg>';
    x.className = "close";
    x.ariaLabel = "Закрыть";
    x.onclick = back;
    panel.append(x);
  }
  panel.querySelector("button").focus({ preventScroll: true });
  panel.scrollTop = 0;
}
function home() {
  change("menu");
  if (typeof refreshMenu === "function") refreshMenu();
  menuArt();
}
$("#how").onclick = () => {
  dialog(
    "rules",
    "Как играть",
    `
<button id="learn">Урок за 3 шага · рывок, удар и приём</button><div class="rules"><p>Каждую пятую волну выходит босс. Победи его и реши, идти ли дальше со всеми усилениями. Герои автоматически атакуют врагов. В походе и на островах за каждую волну ты получаешь опыт. После первой волны открой снаряжение в меню и надень сюрикен.</p>
<p><b>Удар</b> — F, правая кнопка мыши или кнопка «Удар». Нажми для быстрой атаки. Удерживай 0,55 с и отпусти для пробития щита. На телефоне тяни от кнопки для прицеливания. Сразу после рывка удар наносит на 2 урона больше.</p>
<p><b>Движение</b> — WASD, стрелки или веди пальцем по экрану.</p>
<p><b>Рывок</b> — пробел по ходу движения, щелчок мышью к цели или кнопка » на экране. Зелёная метка под героем означает готовность. Повторяй рывки через троих каждые 2,5 секунды для серии и дополнительных очков. Пройди сквозь трёх врагов, чтобы сразу повторить рывок и вернуть 1 жизнь (исцеление раз за волну).</p>
<p><b>Алые искры</b> — собери 10 для взрыва вокруг героя. Враги, побеждённые взрывом искр, не оставляют искр. После второй волны выбери школу удара до конца похода. После каждой волны выбери усиление и восстанови 1 жизнь. Перед боссом вернутся все жизни. Выйди из цветных кругов до удара стихии.</p>
<p><b>Поручения</b> выдаются автоматически на главу. Следи за счётчиком под таймером. За выполнение сразу получишь 2 нефрита. После босса выбери дар или проклятие, поручение действует при любом выборе.</p><p><b>Особый приём</b> — E или круглая кнопка рядом с рывком. Нажми и отпусти для быстрого приёма. Удерживай 0,55 с до сигнала и отпусти для усиленного. Он восстанавливается на 25% дольше. Подробности на паузе.</p><p><b>Врата ветра</b> иногда открываются на третьей волне главы. Прорвись рывком через бирюзовое кольцо за 7 секунд. Вражеские снаряды исчезнут, враги замедлятся на 2 секунды, рывок сразу восстановится.</p><p><b>Тануки</b> появляется на второй волне главы. Дважды пройди сквозь него рывком и получи награду. Первый рывок сразу восстановится.</p><p><b>Кицунэ</b> — собери три золотые печати на арене. Лиса будет атаковать ближайшего врага до конца волны.</p><p><b>Пауза</b> — Esc или кнопка Ⅱ.</p></div>`,
    [
      ["Начать забег", start, "primary"],
      ["Враги", () => guide($("#how").onclick)],
    ],
    home,
  );
  $("#learn").onclick = startDrill;
};
$("#scores").onclick = () =>
  dialog(
    "scores",
    "Рекорды",
    records.length
      ? "<p>Забеги: " +
          stats.runs +
          " · До босса: " +
          stats.boss +
          " · Победы: " +
          stats.wins +
          "</p><p>Лучшие забеги на этом устройстве</p><table><tr><th>Очки</th><th>Волна</th><th>Серия</th><th>Время</th></tr>" +
          records
            .map(
              (r) =>
                "<tr><td>" +
                r.score +
                "</td><td>" +
                (r.wave + (r.win ? " ★" : "")) +
                "</td><td>×" +
                r.best +
                "</td><td>" +
                fmt(r.time) +
                "</td></tr>",
            )
            .join("") +
          "</table>"
      : "<p>Здесь появятся результаты после первого завершённого забега.</p>",
    [
      [
        "Альбом странствий · " + collected(legacy.chosen) + "/10",
        album,
        "primary",
      ],
      ["Достижения · " + trailCount() + "/4", trailMenu],
      ["Семь хранителей", sanctuary],
      ["Журнал забегов", showLog],
      ["В меню", home],
    ],
    home,
  );
function resume() {
  change("run");
}
function describeKit(h) {
  const entries = [];
  const counts = new Map();
  for (const n of h.skills) counts.set(n, (counts.get(n) || 0) + 1);
  for (const path of paths) {
    const alt = alternate(path.key);
    if (!h[path.key] && !alt) continue;
    const [name, desc] = alt ? branches[path.key] : [path.name, path.desc];
    entries.push("<b>★ " + name + "</b> · " + describeEffect(desc, h.kind));
  }
  for (const [name, count] of counts) {
    const u = skillCards.get(name);
    if (!u) continue;
    const evolved = name === "Тень ронина" && (h.echo || alternate("echo"));
    entries.push(
      "<b>" +
        name +
        (count > 1 ? " ×" + count : "") +
        "</b> · " +
        (evolved ? "Эффект заменён эволюцией." : describeEffect(u[2], h.kind)),
    );
  }
  return entries.join("<br>");
}
function pauseDetails(h) {
  const k = h.kind,
    gear = kitSummary(),
    current = describeKit(h);
  const gearDetails =
    (campaign(h) || h.circuit) && h.kit
      ? h.kit.slots
          .filter((slot) => slot.id >= 0)
          .map(({ id, grade }) => gearItems[id].effect(grade))
          .join(" ")
      : "";
  return `<details class="helpFold"><summary>Удар · ${strikeNames[k].join(" / ")}</summary>
 <p>Удерживай 0,55 с для заряда. После рывка +${comboBonus(h)} урона.
 ${h.style ? schools[k][h.style - 1].join(" · ") : ""}</p></details>
 <details class="helpFold"><summary>Приём · ${arts[k][0]} / ${specials[k][0]}</summary>
 <p><b>Нажми</b> · ${arts[k][1]}<br><b>Держи 0,55 с</b> · ${specials[k][1]} Восстановление на 25% дольше.</p></details>
 <details class="helpFold"><summary>Мой набор · ${h.skills.length}${veteran() ? " · Буря" : ""}</summary>
 <p>${gear ? "<b>" + gear + "</b>" + gearDetails + "<br>" : ""}
 ${campaign(h) && h.relic >= 0 ? trophies[h.relic].join(" · ") + "<br>" : ""}
 ${h.charm >= 0 ? "Талисман · " + charms[h.charm][1] + "<br>" : ""}
 ${h.pact.name ? "<b>" + h.pact.name + "</b> · " + h.pact.desc + "<br>" : ""}
 ${current || "Первая карта появится после волны."}</p></details>
 ${h.pact.task ? "<small>" + taskStatus() + "</small>" : ""}`;
}
function pause() {
  if (mode === "run")
    dialog(
      "pause",
      "Пауза",
      "<p>" +
        roster[hero.kind].name +
        " · " +
        (hero.circuit
          ? "Три стража · " + (chapter + 1) + "/3 · " + raidTime(raidTenths())
          : hero.raid
            ? "Рейд · " + fmt(remaining)
            : hero.practice
              ? "Тренировка"
              : hero.day
                ? "Дозор · " + fmt(remaining)
                : region().title + " · Волна " + totalWave()) +
        " · " +
        score +
        " очков</p>" +
        pauseDetails(hero),
      [
        ["Продолжить", resume, "primary"],
        [
          "Эволюции",
          () =>
            showPaths(() => {
              resume();
              pause();
            }, true),
        ],
        ...(touch ? [["Положение рывка", editButton]] : []),
        [
          "Враги",
          () =>
            guide(() => {
              resume();
              pause();
            }),
        ],
        [
          hero.drill ? "Выйти из урока" : "Завершить забег",
          confirmRetire,
          "retire",
        ],
      ],
      resume,
    );
}
function confirmRetire() {
  if (!campaign()) return finish(false, true);
  const back = () => {
    resume();
    pause();
  };
  dialog(
    "retire",
    "Завершить забег?",
    "<p>Ты сохранишь нефрит, опыт и находки. Продолжить этот забег будет нельзя.</p>",
    [
      ["Вернуться на паузу", back, "primary"],
      ["Завершить забег", () => finish(false, true)],
    ],
    back,
  );
}
$("#stop").onclick = pause;
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
// Render for the actual fighter. A saved run or daily can use a different
// hero from the portrait in the main menu. Keep the saved card IDs stable.
const shadowRules = { power: 3, solo: 7, reach: 120, speed: 620 };
function describeEffect(effect, kind) {
  return typeof effect === "function" ? effect(kind) : effect;
}
function shadowText(kind, side) {
  const direction = side === "mirror" ? "назад" : "вперёд";
  const { power, solo, reach } = shadowRules;
  const trigger = kind === 1 ? "С обычной сферой" : "При ближней автоатаке";
  if (side === "echo")
    return (
      trigger +
      " летят 3 тени веером. " +
      (kind === 1 ? "Бьют после " + reach + " ед. пути. " : "") +
      "Одна цель получает до " +
      power +
      " урона за залп."
    );
  if (side === "solo")
    return (
      trigger +
      " летит одна тень вперёд на " +
      solo +
      " урона. " +
      (kind === 1 ? "Бьёт после " + reach + " ед. пути. " : "") +
      "«Зеркало» бьёт на " +
      power +
      "."
    );
  return (
    trigger +
    " летит сквозная тень " +
    direction +
    ". " +
    power +
    " урона" +
    (kind === 1 ? " после " + reach + " ед. пути." : ".")
  );
}
function attackText(kind) {
  return kind === 1 ? "Ближняя автоатака и обычная сфера" : "Ближняя автоатака";
}
const upgrades = [
  [
    "風",
    "Попутный ветер",
    (kind) =>
      (kind === 1 ? "Автоатаки и сферы" : "Автоатаки") +
      " на 30% чаще. Перезарядка ручного удара −15%",
    () => (hero.rate *= 0.77),
  ],
  [
    "月",
    "Лунный серп",
    (kind) =>
      "Радиус ближней автоатаки +35%." +
      (kind === 1 ? " Дальность сфер прежняя." : ""),
    () => (hero.range *= 1.35),
  ],
  [
    "火",
    "Дух огня",
    (kind) => attackText(kind) + " +1 к урону. Ручной удар +1, максимум +3.",
    () => hero.power++,
  ],
  [
    "雷",
    "Раскат грома",
    "Рывки на 35% чаще и на 3 урона сильнее",
    () => {
      hero.cool *= 0.74;
      hero.force += 3;
    },
  ],
  [
    "命",
    "Второе дыхание",
    "+2 жизни, полное исцеление. При полных жизнях +1 к ближней автоатаке.",
    () => {
      hero.hp = hero.max += 2;
      hero.vigor = true;
    },
  ],
  [
    "光",
    "Сияние",
    "Взрыв за 8 искр. Дальность сбора +50%",
    () => {
      hero.need = 8;
      hero.magnet *= 1.5;
    },
  ],
  [
    "影",
    "Тень ронина",
    (kind) => shadowText(kind, "shadow"),
    () => (hero.shadow = true),
  ],
  [
    "雪",
    "Белая метель",
    "Каждый рывок замедляет врагов на 2 секунды",
    () => (hero.snow = true),
  ],
];
// A chapter has four survival waves and one boss. Keep the local wave
// index for spawn timing and use a continuous number for scores and UI.
function totalWave() {
  return chapter * 5 + wave;
}
function skillList() {
  const counts = new Map();
  for (const name of hero.skills) counts.set(name, 1 + (counts.get(name) || 0));
  for (const key of hero.branches) counts.set("★ " + branches[key][0], 1);
  return Array.from(counts, ([name, n]) =>
    n === 1 ? name : name + " ×" + n,
  ).join(" · ");
}
const advanced = [
  [
    "鏡",
    "Зеркало",
    (kind) => shadowText(kind, "mirror"),
    () => (hero.mirror = true),
  ],
  [
    "心",
    "Оберег",
    "Первый удар по тебе в каждой волне поглощает щит",
    () => (hero.ward = true),
  ],
  [
    "星",
    "Метеор",
    "В конце рывка удар наносит 6 урона вокруг тебя",
    () => (hero.meteor = true),
  ],
  [
    "魂",
    "Сбор душ",
    "+1 искра за рывок через троих",
    () => (hero.harvest = true),
  ],
];
const mastery = [
  [
    "力",
    "Сила",
    (kind) => attackText(kind) + " +1 к урону. Ручной удар +1, максимум +3.",
    () => hero.power++,
  ],
  ["嵐", "Буря", "Урон рывка +4", () => (hero.force += 4)],
  ["炎", "Пламя", "Урон взрыва +8", () => (hero.nova += 8)],
];
const allSkills = [...upgrades, ...advanced, ...relics, ...legends, ...mastery];
const skillCards = new Map(allSkills.map((u) => [u[1], u]));
const skillRegistry = new Map(allSkills.map((u) => [u[1], u[3]]));
const paths = [
  {
    key: "siphon",
    name: "Кровавый закат",
    pair: ["Клятва крови", "Искра пепла"],
    desc: "Гибель пяти горящих врагов возвращает одну жизнь. Один раз за волну.",
  },
  {
    key: "blizzard",
    name: "Буран",
    pair: ["Иней", "Клинок ветра"],
    desc: "Рывок через троих замедляет врагов на 3 секунды и усиливает следующую ближнюю автоатаку на 5.",
  },
  {
    key: "sun",
    name: "Солнечный круг",
    pair: ["Дух огня", "Лунный серп"],
    desc: "Каждая третья ближняя автоатака вызывает вторую волну удвоенного радиуса.",
  },
  {
    key: "storm",
    name: "Полярная буря",
    pair: ["Раскат грома", "Белая метель"],
    desc: "Рывок уничтожает вражеские снаряды на пути и наносит +3 урона.",
  },
  {
    key: "echo",
    name: "Хор теней",
    pair: ["Попутный ветер", "Тень ронина"],
    desc: (kind) => shadowText(kind, "echo"),
  },
  {
    key: "spring",
    name: "Источник жизни",
    pair: ["Сияние", "Второе дыхание"],
    desc: "Первый взрыв искр за волну даёт щит на один удар.",
  },
];
let checkpoint;
function updateContinue() {
  const btn = $("#continue");
  btn.hidden = !checkpoint;
  $("#menu").classList.toggle("saved", !!checkpoint);
  if (checkpoint)
    btn.textContent = "Продолжить · Волна " + (checkpoint.cleared * 5 + 1);
}
try {
  const saved = JSON.parse(localStorage.roninCheckpoint);
  if (
    saved &&
    typeof saved.id === "string" &&
    Array.isArray(saved.skills) &&
    validBranches(saved) &&
    saved.skills.every((name) => skillRegistry.has(name)) &&
    [
      saved.cleared,
      saved.score,
      saved.best,
      saved.kills,
      saved.charge,
      saved.time,
    ].every((v) => Number.isFinite(v) && v >= 0) &&
    Number.isInteger(saved.cleared) &&
    Number.isInteger(saved.origin ?? 0) &&
    (saved.origin ?? 0) >= 0 &&
    (saved.origin ?? 0) < regions.length &&
    saved.cleared > 0 &&
    saved.skills.length === saved.cleared * 4
  ) {
    checkpoint = saved;
  }
} catch {}
updateContinue();
function suspendRun() {
  const save = {
    id: runId,
    kind: hero.kind,
    origin: hero.origin,
    kit: hero.kit,
    relic: hero.relic,
    hard: hero.hard,
    charm: hero.charm,
    revived: !!hero.revived,
    longest: hero.longest,
    dashCount: hero.dashCount,
    moves: hero.moves.slice(),
    recharge: hero.recharge,
    style: hero.style ?? 0,
    branches: hero.branches.slice(),
    skills: hero.skills.slice(),
    charge: hero.charge,
    cleared,
    time,
    score,
    kills,
    best,
  };
  try {
    localStorage.setItem("roninCheckpoint", JSON.stringify(save));
  } catch {
    $("#saveNotice").textContent =
      "Браузер заблокировал сохранение. Можно продолжить сейчас.";
    return;
  }
  checkpoint = save;
  updateContinue();
  home();
}
$("#continue").onclick = () => {
  const data = checkpoint;
  if (!data) return;
  try {
    localStorage.removeItem("roninCheckpoint");
  } catch {}
  checkpoint = null;
  updateContinue();
  resetRun(data.kind === 1 || data.kind === 2 ? data.kind : 0);
  runId = data.id;
  hero.origin = data.origin ?? 0;
  hero.kit = data.kit;
  hero.relic = data.relic ?? -1;
  hero.hard = data.hard ?? false;
  chapter = cleared = data.cleared;
  time = data.time;
  score = data.score;
  kills = data.kills;
  best = data.best;
  hero.style = data.style ?? 0;
  hero.branches = data.branches ?? [];
  hero.skills = data.skills;
  for (const name of data.skills) skillRegistry.get(name)();
  hero.charm = data.charm ?? -1;
  hero.revived = !!data.revived;
  hero.longest = data.longest ?? 0;
  hero.dashCount = data.dashCount ?? 0;
  if (validMoves(data.moves)) hero.moves = data.moves.slice();
  hero.recharge = data.recharge ?? 0;
  hero.saved = true;
  hero.charge = data.charge;
  hero.hp = hero.max;
  crossroads();
};

function passage() {
  cleared++;
  const firstFinal = legacy.seven !== 127;
  const bonus = grantSeal();
  const stamp = recordStop();
  hero.badges = collected(hero.kind);
  saveLegacy();
  score += 2000 + hero.hp * 100;
  chime();
  saveRun();
  const show = () => passageMenu(stamp, bonus);
  if (firstFinal && legacy.seven === 127) return ending(show);
  show();
}
function passageMenu(stamp, bonus) {
  const next = region(chapter + 1);
  dialog(
    "passage",
    "Босс повержен",
    '<div class="passageStory">' +
      lootLine() +
      "<p>" +
      hero.waveXp +
      "<br>" +
      (bonus ? bonus + "<br>" : "") +
      (hero.pact.task ? taskStatus() + "<br>" : "") +
      (islandRoute(encounter())
        ? "Острова · " + islandCount() + "/3"
        : "Печатей " + sealCount() + "/7 · " + trophies[encounter()][0]) +
      " · +" +
      (veteran() ? 4 : 3) +
      " ◆ · Всего " +
      legacy.jade +
      " ◆</p><p>" +
      bossName() +
      " · " +
      stamp +
      '</p></div><div class="passageRoad"><p><b>Глава ' +
      (chapter + 2) +
      " · " +
      next.title +
      "</b><br>" +
      next.hint +
      "</p><p>Все усиления и " +
      score +
      ' очков останутся с тобой.</p><div id="saveNotice" role="status"></div></div>',
    [
      [
        "Идти дальше",
        () => {
          chapter++;
          wave = 0;
          hero.hp = hero.max;
          crossroads();
        },
        "primary",
      ],
      [
        checkpoint ? "Заменить сохранение и выйти" : "Сохранить и выйти",
        suspendRun,
      ],
      ["Завершить с победой", () => finish(true)],
    ],
  );
}
const roster = [
  {
    name: "Ронин",
    price: 0,
    desc: "6 жизней. Круговые атаки и мощный рывок сквозь строй.",
  },
  {
    name: "Ая",
    price: 3,
    desc: "4 жизни. Издалека выпускает сквозные сферы. Вблизи бьёт слабее.",
  },
  {
    name: "Рэн",
    price: 7,
    desc: "5 жизней. Быстрый рывок поражает молнией до трёх целей в точке выхода. Короткая обычная атака.",
  },
];
let legacy = {
  jade: Math.min(
    10,
    Math.max(0, ...records.map((r) => r.wave - (r.win ? 0 : 1))),
  ),
  owned: [0],
  chosen: 0,
};
let persistent = true;
try {
  const data = JSON.parse(localStorage.getItem("roninLegacy"));
  if (
    data &&
    Number.isSafeInteger(data.jade) &&
    Array.isArray(data.owned) &&
    data.owned.includes(data.chosen) &&
    Number.isInteger(data.chosen) &&
    roster[data.chosen]
  ) {
    legacy = data;
    if (!validRaids(legacy.raids)) delete legacy.raids;
    if (!validCircuit(legacy.circuit)) delete legacy.circuit;
  }
} catch {
  persistent = false;
}
function saveLegacy() {
  // Pre-album records prove a chapter was reached, not who beat its boss.
  if (legacy.stamps === undefined) {
    legacy.stamps = [0, 0, 0];
    legacy.unlockedThrough = Math.min(
      6,
      Math.max(
        checkpoint?.cleared || 0,
        ...records.map((r) => Math.floor((r.wave - 1) / 5)),
        0,
      ),
    );
  }
  syncForge();
  if (!validTrail(legacy)) delete legacy.trail;
  try {
    localStorage.roninLegacy = JSON.stringify(legacy);
  } catch {
    persistent = false;
  }
  if (typeof refreshMenu === "function" && mode === "menu") refreshMenu();
}
saveLegacy();
if (checkpoint && !validKit(checkpoint.kit, legacy.forge)) {
  checkpoint = null;
  updateContinue();
}
function paintPortrait(ctx, id, height, y) {
  cel(ctx, id, 0, height * 0.95, y + height);
}
function showRoster() {
  dialog(
    "roster",
    "Герои",
    '<p class="jade">Нефрит ◆ ' +
      legacy.jade +
      "</p><small>За волну +1 ◆, за босса +3 ◆. Открытые герои остаются у тебя.</small>" +
      (persistent ? "" : "<p>Сохранение недоступно в этом браузере.</p>"),
    roster
      .map((r, i) => {
        const owned = legacy.owned.includes(i);
        const action =
          legacy.chosen === i
            ? "Выбран"
            : owned
              ? "Выбрать"
              : "Открыть · " + r.price + " ◆";
        return [
          '<canvas width="170" height="130"></canvas><span><b>' +
            r.name +
            "</b><small>" +
            r.desc +
            "<br>Приём · " +
            arts[i][0] +
            ". " +
            arts[i][1] +
            "<br>Удержание · " +
            specials[i][0] +
            ". " +
            specials[i][1] +
            "</small><strong>" +
            action +
            "</strong></span>",
          () => {
            if (!owned) {
              if (legacy.jade < r.price) return;
              legacy.jade -= r.price;
              legacy.owned.push(i);
              chime();
            }
            legacy.chosen = i;
            saveLegacy();
            showRoster();
          },
          "choice character",
        ];
      })
      .concat([
        ["Начать забег", start, "primary"],
        ["Семь хранителей · " + sealCount() + "/7", sanctuary],
        ["Альбом странствий", album],
        ["Эволюции", () => showPaths(showRoster)],
      ]),
    home,
  );
  const compare = document.createElement("button");
  compare.textContent = "Сравнить в движении";
  compare.className = "compareLink";
  compare.onclick = compareHeroes;
  const outfits = document.createElement("button");
  outfits.textContent = "Облики";
  outfits.className = "looksLink";
  outfits.onclick = () => wardrobe();
  const tools = document.createElement("div");
  tools.className = "tailors";
  tools.append(outfits, compare);
  $("#panel .character").before(tools);
  document.querySelectorAll(".character").forEach((btn, i) => {
    btn.disabled = !legacy.owned.includes(i) && legacy.jade < roster[i].price;
    btn.classList.toggle("selected", legacy.chosen === i);
    const ctx = btn.querySelector("canvas").getContext("2d");
    ctx.translate(85, 0);
    paintPortrait(ctx, i, 119, 5);
  });
}
$("#pick").onclick = showRoster;
function showPaths(back, active = false) {
  const kind = active ? hero.kind : legacy.chosen;
  dialog(
    "paths",
    "Эволюции",
    "<p>Собери пару в походе и выбери одну из двух ветвей. В дозоре и тренировке действует основная.</p>" +
      paths
        .map(
          (p) =>
            '<div class="path"><b>' +
            p.name +
            (active && hero[p.key] ? " ✓" : "") +
            "</b><p>" +
            p.pair
              .map((n) => (active && hero.skills.includes(n) ? "✓ " + n : n))
              .join(" + ") +
            "</p><small>" +
            describeEffect(p.desc, kind) +
            "</small><p><b>" +
            branches[p.key][0] +
            (active && alternate(p.key) ? " ✓" : "") +
            "</b></p><small>" +
            describeEffect(branches[p.key][1], kind) +
            "</small></div>",
        )
        .join(""),
    [["Назад", back]],
    back,
  );
}
function evolutionHint(name) {
  const path = paths.find((p) => p.pair.includes(name));
  if (!path) return "";
  const partner = path.pair.find((n) => n !== name);
  return (
    '<small class="jade">' +
    (hero.skills.includes(partner)
      ? "★ 2/2 · Выбор ветви<br>" + path.name + " / " + branches[path.key][0]
      : "1/2 · Затем возьми «" + partner + "» → " + path.name) +
    "</small>"
  );
}
function evolve() {
  for (const p of paths)
    if (!hero[p.key] && p.pair.every((n) => hero.skills.includes(n))) {
      if (alternate(p.key)) continue;
      hero[p.key] = true;
      chime();
      announce("★ Эволюция · " + p.name);
    }
}
function classSkills(dt, rushing) {
  const h = hero;
  if (h.kind === 1 && (h.orb -= dt) <= 0) {
    const target = foes
      .filter((e) => e.hp > 0 && dist(h, e) < 380)
      .sort((a, b) => dist(h, a) - dist(h, b))[0];
    if (target) {
      const a = aim(h, target);
      shots.push({
        x: h.x,
        y: h.y,
        vx: 650 * Math.cos(a),
        vy: 650 * Math.sin(a),
        hits: new Set(),
        spirit: true,
        power: h.power + 1 + (h.pact.power || 0),
      });
      shadowVolley(h, a);
      h.orb = h.rate;
      h.swing = 0.26;
      if (!rushing) h.face = Math.cos(a) > 0 ? 1 : -1;
    }
  }
  if (h.kind === 2 && rushing && h.dash <= 0) lightning(h);
}
function lightning(h) {
  const charged = h.thunder > 0;
  const radius = charged ? 275 : 200;
  const power = charged ? Math.min(20, 10 + chapter * 2) : 4;
  for (const e of foes
    .filter((e) => e.hp > 0 && dist(h, e) < radius)
    .sort((a, b) => dist(h, a) - dist(h, b))
    .slice(0, 3)) {
    effect("bolt", h.x, h.y, 0.23, { dx: e.x - h.x, dy: e.y - h.y });
    hurt(e, power, 125, charged);
  }
}
function shadowVolley(h, a) {
  if (!h.shadow && !h.mirror) return;
  const hits = new Set();
  const offsets = h.echo ? [0, -0.42, 0.42] : h.shadow ? [0] : [];
  if (h.mirror) offsets.push(Math.PI);
  for (const offset of offsets)
    shots.push({
      x: h.x,
      y: h.y,
      vx: shadowRules.speed * Math.cos(a + offset),
      vy: shadowRules.speed * Math.sin(a + offset),
      hits,
      // Aya's shadows must travel out of melee range before dealing damage.
      power:
        offset === 0 && alternate("echo")
          ? shadowRules.solo
          : shadowRules.power,
      safeTravel: h.kind === 1 ? shadowRules.reach : 0,
    });
}

function reward() {
  if (hero.circuit) return duelWon();
  if (hero.practice) return practiceResult(true);
  if (!hero.wounded) progressTask("clean");
  hero.sunGift = firstSunTest && campaign() && wave === 1 && !legacy.firstSun;
  if (hero.sunGift) legacy.firstSun = 1;
  hero.waveXp = earnXp(wave === 5 ? 24 : 10);
  legacy.jade += (wave === 5 ? 3 : 1) + (veteran() ? 1 : 0);
  saveLegacy();
  if (wave === 5) return passage();
  hero.hp =
    wave === 4
      ? hero.max
      : Math.min(hero.max, hero.hp + (hero.pact.noRest ? 0 : 1));
  chime();
  offerSkills(false);
}
function offerSkills(replace) {
  const previous = replace ? choices : [];
  choices = rollSkills(previous);
  dialog(
    "reward",
    "Выбери усиление · " + roster[hero.kind].name,
    '<div class="rewardInfo"><p>Волна ' +
      totalWave() +
      (veteran() ? " · +2 ◆ · Всего " : " · +1 ◆ · Всего ") +
      legacy.jade +
      " ◆ · " +
      hero.waveXp +
      "</p>" +
      lootLine() +
      "</div>" +
      (hero.sunGift
        ? '<small class="jade">Новый облик «Первое солнце» · Герои → Облики</small>'
        : hero.pact.task
          ? '<small class="jade">' + taskStatus() + "</small>"
          : "") +
      (choices.some((u) => paths.some((p) => p.pair.includes(u[1])))
        ? '<small class="evoHelp">Уникальные карты берутся один раз. ★ открывает выбор ветви.</small>'
        : ""),
    [
      ...choices.map(([icon, name, desc, apply]) => [
        "<i>" +
          icon +
          "</i><span>" +
          (mastery.some((u) => u[1] === name)
            ? '<small class="tier t0">Суммируется · ×' +
              (1 + hero.skills.filter((n) => n === name).length) +
              "</small>"
            : rarityBadge(name)) +
          "<b>" +
          name +
          "</b><small>" +
          describeEffect(desc, hero.kind) +
          "</small>" +
          evolutionHint(name) +
          "</span>",
        () => {
          hero.skills.push(name);
          apply();
          forkAfterCard(name);
        },
        evolutionHint(name).includes("★") ? "choice awakened" : "choice",
      ]),
      ...(hero.rerolls <= 0
        ? []
        : [
            [
              "Другие варианты · осталось " + hero.rerolls,
              () => {
                hero.rerolls--;
                offerSkills(true);
              },
              "reroll",
            ],
          ]),
    ],
  );
}
function saveRun() {
  // Update the same record as the player progresses beyond each boss.
  const firstSave = !hero.saved;
  hero.saved = true;
  const win = cleared > 0;
  records = records.filter((r) => r.id !== runId);
  records.push({
    id: runId,
    win,
    score,
    wave: totalWave(),
    best,
    time,
    kills,
    kind: hero.kind,
    skills: hero.skills.slice(),
  });
  records.sort((a, b) => b.score - a.score);
  records = records.slice(0, 8);
  if (firstSave) {
    stats.runs++;
    if (win) stats.wins++;
    if (win || wave === 5) stats.boss++;
  }
  try {
    localStorage.ronin1 = JSON.stringify(records);
    localStorage.roninStats = JSON.stringify(stats);
  } catch {}
}
function finish(win, retired = false) {
  if (hero.drill) return home();
  if (hero.circuit) return circuitResult(win, retired);
  if (hero.raid) return endRaid(false, retired ? "Рейд прерван" : "Герой пал");
  if (hero.practice) return practiceResult(win, retired);
  if (hero.day) return endDaily(win);
  const reason = win
    ? "Победа"
    : retired
      ? "Выход"
      : impact?.cause || "Контакт";
  logResult(reason);
  if (!win) tone(165, 49, 1, 0.1);
  const record = records.every((r) => r.id === runId || r.score < score);
  saveRun();
  dialog(
    "result",
    win
      ? "Рассвет спасён"
      : retired
        ? "Итоги забега"
        : ["Ронин пал", "Ая пала", "Рэн пал"][hero.kind],
    "<p>" +
      roster[hero.kind].name +
      " · Ур. " +
      rankOf() +
      " · +" +
      (hero.earnedXp || 0) +
      " опыта · Нефрит ◆ " +
      legacy.jade +
      "</p><p>" +
      (record ? "Новый рекорд · " : "") +
      "<b>" +
      score +
      " очков</b></p><p>Волна " +
      totalWave() +
      " · Боссы " +
      cleared +
      " · Время " +
      fmt(time) +
      "<br>Побеждено " +
      kills +
      " · Лучшая серия ×" +
      best +
      "<br>Рывки подряд ×" +
      hero.longest +
      " · " +
      reason +
      "</p><p>" +
      skillList() +
      "</p>",
    [
      ["Ещё забег", () => voyage(hero.origin), "primary"],
      [
        "Снаряжение",
        () =>
          forgeScreen(
            legacy.forge.equipped[hero.kind][0] < 0
              ? 0
              : legacy.forge.equipped[hero.kind][0],
          ),
      ],
      ["Выбрать героя", showRoster],
      ["В меню", home],
    ],
  );
}
function resetRun(kind = legacy.chosen) {
  audio();
  runId = Date.now().toString(36) + Math.random().toString(36).slice(2);
  chapter = cleared = time = wave = score = kills = best = serial = 0;
  hero = {
    kind,
    origin: 0,
    kit: makeKit(kind),
    relic: legacy.relic ?? -1,
    hard: !!legacy.hard,
    badges: collected(kind),
    charm: legacy.equipped ?? -1,
    recharge: 0,
    longest: 0,
    dashCount: 0,
    moves: [0, 0, 0, 0],
    thunder: 0,
    rings: 0,
    phase: 0,
    hp: [6, 4, 5][kind],
    max: [6, 4, 5][kind],
    range: [99, 68, 76][kind],
    power: kind === 1 ? 1 : 2,
    rate: 0.58,
    cool: kind === 2 ? 1.55 : 2.1,
    force: 5,
    nova: 10,
    need: 10,
    magnet: 125,
    charge: 0,
    branches: [],
    pact: {},
    skills: [],
    face: 1,
  };
}
function start() {
  resetRun();
  nextWave();
}
$("#start").onclick = start;
function duration() {
  if (hero.raid) return 110;
  if (hero.day) return 75;
  return [0, 18, 24, 28, 30, Infinity][wave];
}
function nextWave() {
  scene = null;
  wave++;
  formation = 0;
  hero.rings = hero.thunder = 0;
  if (wave === 1) {
    hero.drank = false;
    hero.rerolls = campaign() && hero.kit?.rank >= 10 ? 2 : 1;
  }
  hero.previousItems = legacy.forge.levels.slice();
  hero.thief = null;
  hero.chaseDone = false;
  hero.catchUntil = 0;
  if (wave === 1) hero.hammerHits = hero.bellCount = 0;
  resetEvents();
  evolve();
  hazards = [];
  strikeIn = 2.2;
  hero.shield = !!hero.ward;
  hero.wounded = false;
  hero.bloom = false;
  hero.charge = Math.min(
    hero.need - 1,
    hero.charge +
      (campaign() && hero.kit?.rank >= 6 ? 1 : 0) +
      (hasRelic(5) ? 3 : 0) +
      (hero.pact.sparks || 0),
  );
  hero.omen =
    campaign() && wave >= 2 && wave < 5 && Math.random() < 0.24
      ? {
          x: W * 0.32,
          y: H * 0.53,
          star: Math.random() < 0.5,
          wait: 8,
          count: 0,
        }
      : null;
  if (campaign() && wave === 3 && !hero.omen && Math.random() < 0.3)
    hero.omen = { gate: true, wait: 8, x: W * 0.5, y: H * 0.53, r: 27 };
  prepareWave();
  remaining = duration();
  spawnIn = 0.85;
  spawnGroup = 0;
  eliteIn = campaign() && wave < 5 && totalWave() >= 3 ? 6 : Infinity;
  foes = [];
  shots = [];
  fx = [];
  drops = [];
  shake = freeze = combo = comboTime = 0;
  banner = 1.6;
  Object.assign(hero, {
    x: W / 2,
    y: H / 2,
    dx: 1,
    dy: 0,
    dash: 0,
    cd: 0,
    inv: 1,
    attack: 0,
    strikeCD: 0,
    strikeCombo: 0,
    walk: 0,
    swing: 0,
    flourish: 0,
    alternateStrike: false,
    recoil: 0,
    running: false,
    slow: 0,
    healed: false,
    chain: 0,
    chainUntil: -1,
    maskUsed: false,
    burnKills: 0,
    charged: false,
    orb: 0,
    swings: 0,
    springUsed: false,
  });
  if (wave === 1 && campaign() && chapter === 0 && !hero.origin)
    announce("Поручение · " + hero.pact.task.title + " · +2 ◆");
  else if (wave === 1 && (hero.origin || chapter)) announce(region().hint);
  resume();
  tone(130, 46, 0.55, 0.18);
  if (hero.raid) return;
  if (wave === 5) {
    spawn("lord", W / 2, islandRoute(encounter()) ? 178 : 145);
    announce(encounters[encounter()][2]);
    beginScene("intro");
  } else
    for (let i = 0; i < 4 + wave; i++) {
      const a = (i * TAU) / (4 + wave);
      spawn(
        "wisp",
        W / 2 + Math.cos(a) * Math.min(310, W * 0.39),
        H / 2 + Math.sin(a) * H * 0.32,
      );
    }
}
function movement() {
  let x =
      +keys.has("KeyD") +
      keys.has("ArrowRight") -
      keys.has("KeyA") -
      keys.has("ArrowLeft"),
    y =
      +keys.has("KeyS") +
      keys.has("ArrowDown") -
      keys.has("KeyW") -
      keys.has("ArrowUp");
  if (stick) {
    x = stick.dx;
    y = stick.dy;
    if (Math.hypot(x, y) < 6) x = y = 0;
  }
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}
// Include the start of the step, even on a dash away from an enemy.
function crossesDash(e, x, y, h) {
  const dx = h.x - x,
    dy = h.y - y;
  const length2 = dx * dx + dy * dy;
  const t = length2
    ? clamp(((e.x - x) * dx + (e.y - y) * dy) / length2, 0, 1)
    : 0;
  return Math.hypot(e.x - x - t * dx, e.y - y - t * dy) < e.r + 32;
}
function dash(a) {
  if (!drillAllows(0)) return;
  const h = hero;
  if (mode !== "run" || h.special || h.cd > 0 || h.dash > 0) return;
  let [x, y] = movement();
  if (a !== undefined) {
    x = Math.cos(a);
    y = Math.sin(a);
  }
  if (!x && !y) {
    x = h.dx;
    y = h.dy;
  }
  const cooldown =
    (h.thunder > 0 ? 0.65 : h.cool * (hasRelic(1) ? 0.85 : 1)) *
    (h.pact.cool || 1);
  Object.assign(h, {
    dx: x,
    dy: y,
    cd: cooldown,
    dashDuration: cooldown,
    dash: 0.165,
    strikeCombo: 0.865,
    inv: Math.max(h.inv, 0.48),
    hits: new Set(),
  });
  h.dashCount++;
  h.traceStep = 0;
  if (h.hourglass && h.dashCount % 3 === 0) {
    h.cd = 0;
    label(h.x, h.y - 55, "Часы · ещё рывок");
  }
  if (h.snow || h.frost) h.slow = Math.max(h.slow, h.snow ? 2 : 1);
  tone(820, 55, 0.23, 0.09, "triangle");
}
addEventListener("keydown", (e) => {
  if (e.repeat || document.body.classList.contains("loading")) return;
  if (mode === "scene" && ["Space", "Enter", "Escape"].includes(e.code)) {
    e.preventDefault();
    skipScene();
    return;
  }
  if (e.code === "Escape") {
    if (mode === "layout") endLayout();
    else if (mode === "run") pause();
    else if (mode === "pause") resume();
    else if ($("#panel .close")) $("#panel .close").click();
    else if (mode === "sanctuary") home();
    else if (mode === "compare" || mode === "wardrobe") showRoster();
    else if (mode === "guide" || mode === "paths") $("#panel .close").click();
    else if (
      [
        "rules",
        "scores",
        "album",
        "result",
        "roster",
        "daily",
        "raidMenu",
        "workshop",
        "dojo",
        "profile",
      ].includes(mode)
    )
      home();
  }
  if (mode === "run") {
    keys.add(e.code);
    if (e.code === "KeyE") {
      e.preventDefault();
      beginArt("key");
    }
    if (e.code === "KeyF") {
      e.preventDefault();
      beginStrike("key");
    }
    if (e.code === "Space") {
      e.preventDefault();
      dash();
    }
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
field.onpointerdown = (e) => {
  if (mode === "scene") {
    e.preventDefault();
    skipScene();
    return;
  }
  if (mode !== "run") return;
  const { x, y } = gamePoint(e);
  if (e.pointerType === "mouse") {
    if (e.button === 2) {
      e.preventDefault();
      if (beginStrike("mouse")) strikePress.pointer = { x, y };
      return;
    }
    if (e.button !== 0) return;
    dash(Math.atan2(y / S - hero.y, x / S - hero.x));
    return;
  }
  if (stick) return;
  touch = true;
  strikeButton.hidden = $("#technique").hidden = $("#boost").hidden = false;
  field.setPointerCapture(e.pointerId);
  stick = { id: e.pointerId, x, y, dx: 0, dy: 0 };
};
field.onpointermove = (e) => {
  if (stick?.id === e.pointerId) {
    const { x, y } = gamePoint(e);
    stick.dx = x - stick.x;
    stick.dy = y - stick.y;
  }
};
field.onlostpointercapture =
  field.onpointercancel =
  field.onpointerup =
    (e) => {
      if (stick?.id === e.pointerId) stick = null;
    };
const boost = $("#boost");
let layout;
try {
  layout = JSON.parse(localStorage.roninButton);
} catch {}
function positionButton() {
  const pos = layout?.wide;
  const x = Number.isFinite(pos?.x) ? pos.x * viewWidth : viewWidth - 68;
  const y = Number.isFinite(pos?.y) ? pos.y * viewHeight : viewHeight * 0.71;
  boost.style.left = clamp(x, 48, viewWidth - 48) - 42 + "px";
  boost.style.top =
    clamp(y, Math.min(126, viewHeight * 0.45), viewHeight - 49) - 42 + "px";
  placeStrike(
    parseFloat(boost.style.left) + 42,
    parseFloat(boost.style.top) + 42,
  );
  if (typeof placeArt === "function") placeArt();
}
positionButton();

function editButton() {
  change("layout");
  $("#overlay").hidden = true;
  $("#arrange").hidden = boost.hidden = false;
  document.body.classList.add("arranging");
}
function endLayout() {
  if (mode !== "layout") return;
  document.body.classList.remove("arranging");
  $("#arrange").hidden = true;
  try {
    localStorage.roninButton = JSON.stringify(layout);
  } catch {}
  resume();
  pause();
}
$("#done").onclick = endLayout;
$("#done").onpointerup = (e) => {
  if (e.pointerType === "touch") {
    e.preventDefault();
    endLayout();
  }
};
$("#defaultPos").onclick = () => {
  layout = {};
  positionButton();
};
boost.onpointerup = boost.onpointermove = (e) => {
  if (mode !== "layout" || !boost.hasPointerCapture(e.pointerId)) return;
  const { x, y } = gamePoint(e);
  layout = { wide: { x: x / viewWidth, y: y / viewHeight } };
  positionButton();
};
$("#boost").onpointerdown = (e) => {
  if (mode === "layout") {
    boost.setPointerCapture(e.pointerId);
    return;
  }

  e.preventDefault();
  dash();
};
field.oncontextmenu = (e) => e.preventDefault();
const specialists = ["guard", "lantern", "caller"];
const tips = {
  guard: "Страж блокирует удары · Рывок в щит",
  lantern: "Фонарь взорвётся · Выйди из круга",
  caller: "Жрица зовёт духов · Атакуй её первой",
};
const guideText = {
  guard: [
    "Страж",
    "Синий щит блокирует обычные атаки. Пройди сквозь Стража рывком или подведи под взрыв Фонаря.",
  ],
  lantern: [
    "Фонарь",
    "Останавливается рядом с тобой. Когда кольцо сожмётся, взрыв заденет всех внутри, включая врагов.",
  ],
  caller: [
    "Жрица",
    "Когда зелёное кольцо заполнится, появятся два духа. Догони Жрицу и победи её до следующего призыва.",
  ],
};
function guide(back) {
  dialog(
    "guide",
    "Враги",
    specialists
      .map(
        (type) =>
          '<div class="guide"><canvas width="96" height="96"></canvas><p><b>' +
          guideText[type][0] +
          "</b><br>" +
          guideText[type][1] +
          "</p></div>",
      )
      .join("") +
      "<h3>Элита · золотая корона</h3>" +
      Object.values(champions)
        .map(([name, tip]) => "<p><b>" + name + "</b> · " + tip + "</p>")
        .join(""),
    [["Назад", back]],
    back,
  );
  document.querySelectorAll(".guide canvas").forEach((el, i) =>
    paintEnemy(el.getContext("2d"), {
      type: specialists[i],
      x: 48,
      y: 48,
      r: 26,
      armored: true,
      id: i,
      wait: 1,
    }),
  );
}
let eventIn, eventIndex, seals, fox, notice, noticeTime, spawnGroup, eliteIn;
function announce(msg) {
  notice = msg;
  noticeTime = 3;
}
// The gate spans the short side. Preview the safe lane before it moves.
let gate, gateIn;
// The corridor repels nearby pursuers until the wall has passed the hero.
function tailwind() {
  if (!gate) return false;
  const { x, gap } = gateGeometry();
  const along = gate.vertical ? hero.x : hero.y;
  const across = gate.vertical ? hero.y : hero.x;
  return (
    Math.abs(across - gap) <= 68 &&
    (gate.reverse ? x - along : along - x) >= -32
  );
}
function repel(e) {
  if (!tailwind() || dist(e, hero) > e.r + 74 || e.type === "lord" || e.fuse)
    return;
  const a = aim(hero, e);
  e.rush = 0;
  e.kx = Math.cos(a) * 480;
  e.ky = Math.sin(a) * 480;
  const radius = e.r + 78;
  e.x = hero.x + radius * Math.cos(a);
  e.y = hero.y + radius * Math.sin(a);
}

function advanceGate(dt) {
  if (hero.day ? time < 50 : totalWave() < 17 || wave === 5) return;
  if (!gate) {
    gateIn -= dt;
    if (gateIn > 0 || remaining < 4) return;
    const vertical = W >= H;
    const span = vertical ? H : W;
    const reverse = Math.random() < 0.5;
    gate = {
      vertical,
      reverse,
      gap: rnd(vertical ? 175 : 105, span - 105) / span,
      progress: 0,
      warning: 1.55,
      hit: false,
    };
    tone(270, 540, 0.4, 0.06);
    announce("Зелёный путь отталкивает врагов");
    return;
  }
  if (gate.warning > 0) {
    gate.warning -= dt;
    return;
  }
  gate.progress += dt / 3.2;
  const { x, y, gap } = gateGeometry();
  const along = gate.vertical ? hero.x : hero.y;
  const across = gate.vertical ? hero.y : hero.x;
  if (!gate.hit && Math.abs(along - x) < 23 && Math.abs(across - gap) > 68) {
    gate.hit = true;
    damage("Стена");
  }
  if (gate.progress > 1) {
    gate = null;
    gateIn = 3;
  }
}
function gateGeometry() {
  const span = gate.vertical ? H : W;
  return {
    x:
      (gate.reverse ? 1 - gate.progress : gate.progress) *
      (gate.vertical ? W : H),
    y: span,
    gap: gate.gap * span,
  };
}
function paintGate() {
  if (!gate) return;
  const { x, y, gap } = gateGeometry();
  c.save();
  if (!gate.vertical) c.transform(0, 1, 1, 0, 0, 0);
  const start = gate.reverse ? -1 : 1;
  if (gate.warning > 0 || gate.progress < 1) {
    c.fillStyle = "#13997335";
    const begin = gate.reverse ? 0 : x - 32;
    const end = gate.reverse ? x + 32 : gate.vertical ? W : H;
    c.fillRect(begin, gap - 68, end - begin, 136);
    for (const s of [-1, 1])
      line(c, "#006a55", 4, begin, gap + s * 68, end, gap + s * 68);
  }
  for (const [a, b] of [
    [0, gap - 80],
    [gap + 80, y],
  ]) {
    line(c, "#39062f", 20, x, a, x, b);
    line(c, "#f52875", 11, x, a, x, b);
    line(c, "#fff7dd", 3, x, a, x, b);
    for (let j = a + 23; j < b; j += 50)
      line(
        c,
        "#710736",
        5,
        x + 15 * start,
        j - 9,
        x + 26 * start,
        j,
        x + 15 * start,
        j + 9,
      );
  }
  for (const s of [-1, 1]) {
    oval(c, "#063c37", x, gap + s * 80, 14);
    oval(c, "#6cffdd", x, gap + s * 80, 9);
  }
  c.restore();
}

let hunt, impact, streak;
function updateHunt(dt, rushing) {
  if (!hunt) return;
  hunt.age += dt;
  if (hunt.age < 5) return;
  if (!hunt.active) {
    hunt.active = true;
    if (!hunt.caught) announce("Пройди рывком сквозь золотой огонь!");
  }
  const angle = hunt.age * 0.93 + (hunt.offset || 0);
  hunt.x = W / 2 + Math.min(310, W * 0.34) * Math.cos(angle);
  hunt.y = H / 2 + Math.min(250, H * 0.31) * Math.sin(2 * angle);
  if (!rushing || dist(hero, hunt) > 58) return;
  burst(hunt.x, hunt.y, "#ffc533", 24);
  hero.cd = 0;
  score += 500;
  chime();
  if (++hunt.caught === 3) {
    hero.hp = Math.min(hero.max, hero.hp + 1);
    announce("Охота завершена · +1500 очков и лечение");
    hunt = null;
  } else {
    announce("Огонь " + hunt.caught + "/3 · +500 очков");
    hunt.offset = rnd(1, 5);
    hunt.active = false;
    hunt.age = 4;
  }
}
function drawHunt() {
  if (!hunt?.active) return;
  const { x, y } = hunt;
  c.save();
  c.translate(x, y);
  c.shadowColor = "#ffba11";
  c.shadowBlur = 14;
  ring(0, 0, 32, "#542102", 6);
  ring(0, 0, 32, "#ffe673", 3);
  poly(
    c,
    "#a53c07",
    [-17, 5, -11, -19, -6, -9, 4, -33, 17, -1, 15, 12, 0, 22, -14, 14],
  );
  poly(c, "#ffdf40", [-13, 4, -10, -10, -4, -4, 4, -23, 14, 4, 0, 19, -9, 13]);
  oval(c, white, 0, 6, 6, 9);
  c.shadowBlur = 0;
  panelBox(-26, 35, 52, 22, ink);
  text(hunt.caught + "/3", 0, 46, 16, "#ffdf40");
  c.restore();
}
function hitBorder() {
  const h = hero;
  const hit = impact?.until > time;
  const critical = h.hp <= 2;
  if (hit || critical) {
    c.save();
    const pulse = hit && !impact.blocked;
    c.globalAlpha = pulse
      ? Math.min(0.8, (impact.until - time) * 0.95)
      : 0.23 + 0.09 * Math.sin(time * 6);
    const color = hit && impact.blocked ? "#0acdc4" : "#ec1222";
    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const a = x < 0 ? W : 0,
        b = y < 0 ? H : 0;
      const edge = c.createLinearGradient(a, b, a + x * 78, b + y * 78);
      edge.addColorStop(0, color);
      edge.addColorStop(1, color + "00");
      c.fillStyle = edge;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }
}
function healthFeedback() {
  const h = hero,
    hit = impact?.until > time,
    critical = h.hp <= 2;
  if (hit) {
    const x = clamp(h.x, 100, W - 100),
      y = h.y < 215 ? h.y + 96 : h.y - 125;
    const color = impact.blocked ? "#006a65" : "#a30f1b";
    strip(x - 108, y - 21, 216, 44, color);
    text(
      impact.blocked ? "Щит спас" : "−1 ♥  " + impact.cause,
      x,
      y,
      18,
      "white",
    );
    ring(h.x, h.y, 48, color, 4);
  }
  if (hit || critical) {
    const x = clamp(h.x, 46, W - 46),
      y = h.y > H - 85 ? h.y - 87 : h.y + 68;
    meter(x - 40, y, 80, 10, h.hp / h.max, "#ff423b");
  }
  if (!hit && streak?.until > time) {
    const x = W / 2,
      y = Math.max(H * 0.21, W < 1040 ? 171 : 151);
    strip(x - 110, y - 23, 220, 48);
    text("Разгром ×" + streak.n, x, y, 23, "#ffda67");
  }
}

function resetEvents() {
  impact = streak = null;
  hunt =
    totalWave() >= 23 &&
    wave !== 5 &&
    wave !== 2 &&
    !(wave === 4 && hero.kit?.rank >= 9)
      ? { age: 0, caught: 0, active: false }
      : null;
  gate = null;
  gateIn = 5.5;
  eventIn = 2;
  eventIndex = 0;
  noticeTime = 0;
  fox = null;
  seals = [];
  if (hero.raid || wave === 5) return;
  const offset = rnd(0, TAU);
  const goal = hero.charm === 3 ? 2 : 3;
  for (let i = 0; i < goal; i++) {
    const a = offset + (i * TAU) / goal;
    seals.push({
      x: W / 2 + Math.cos(a) * Math.min(W * 0.35, 330),
      y: H / 2 + Math.sin(a) * Math.min(H * 0.31, 280),
    });
  }
}
function events(dt) {
  noticeTime -= dt;
  if (wave === 5) return;
  if ((eliteIn -= dt) <= 0 && foes.length < 65) {
    summonElite();
    plan.eliteCount++;
    eliteIn =
      chapter >= 3 && plan.eliteCount === 1
        ? Math.max(7, 11 - chapter * 0.6)
        : Infinity;
  }
  if ((eventIn -= dt) <= 0 && remaining > 4) {
    const type =
      specialists[
        eventIndex === 0 ? (totalWave() - 1) % 3 : Math.floor(rnd(0, 3))
      ];
    if (!foes.some((e) => e.type === type)) {
      const a = aim(hero, { x: W / 2, y: H / 2 }) + rnd(-0.65, 0.65);
      const x = clamp(hero.x + 300 * Math.cos(a), 40, W - 40),
        y = clamp(hero.y + 300 * Math.sin(a), 130, H - 50);
      spawn(type, x, y);
      burst(x, y, "#6b352e", 14);
      foes[foes.length - 1].intro = 3;
      announce(tips[type]);
    }
    eventIndex++;
    eventIn = rnd(6, 9);
  }
  for (let i = seals.length - 1; i >= 0; i--) {
    if (dist(hero, seals[i]) > 41) continue;
    seals.splice(i, 1);
    burst(hero.x, hero.y, "#cc8309");
    tone(480 + 120 * (3 - seals.length), 900, 0.28);
    if (seals.length)
      label(
        hero.x,
        hero.y - 50,
        "Печати " +
          ((hero.charm === 3 ? 2 : 3) - seals.length) +
          "/" +
          (hero.charm === 3 ? 2 : 3) +
          "",
        ink,
      );
    else {
      fox = { x: hero.x, y: hero.y, wait: 0, face: 1, born: time };
      progressTask("fox");
      score += 300;
      chime();
      announce("Кицунэ с тобой до конца волны! +300");
    }
  }
  if (fox) {
    fox.x = clamp(hero.x + Math.cos(time * 3) * 68, 32, W - 32);
    fox.y = clamp(hero.y + Math.sin(time * 3) * 68, 40, H - 31);
    if ((fox.wait -= dt) <= 0 && foes.length) {
      const target = foes.reduce((a, b) =>
        dist(fox, a) < dist(fox, b) ? a : b,
      );
      const angle = aim(fox, target);
      fox.face = Math.cos(angle) >= 0 ? 1 : -1;
      shots.push({
        x: fox.x,
        y: fox.y,
        vx: 650 * Math.cos(angle),
        vy: 650 * Math.sin(angle),
        hits: new Set(),
        gold: true,
      });
      fox.wait = 0.65;
    }
  }
}
function specialMove(e, dt, d, a) {
  if (e.type === "lantern") {
    if (d < 155 && !e.fuse) e.fuse = 1.15;
    if (!e.fuse) return false;
    e.fuse -= dt;
    if (e.fuse <= 0) {
      if (d < 185) damage("Фонарь");
      effect("nova", e.x, e.y, 0.4, { r: 185 });
      tone(160, 34, 0.42, 0.14);
      for (const other of foes)
        if (dist(e, other) < 185 + other.r)
          hurt(other, other === e ? e.hp : 12, 340, true);
    }
    return true;
  }
  if (e.type !== "caller") return false;
  if (e.wait <= 0) {
    if (foes.length < 60) {
      for (const side of [-1, 1]) spawn("wisp", e.x + side * 35, e.y);
      burst(e.x, e.y, "#11796e");
    }
    e.wait = 3.4;
  }
  const v = clamp((d - 220) * 2, -50, 95);
  e.x = clamp(e.x + Math.cos(a) * dt * v, 25, W - 25);
  e.y = clamp(e.y + Math.sin(a) * dt * v, 110, H - 25);
  return true;
}
function paintEvents() {
  for (const p of seals) {
    const y = p.y + 4 * Math.sin(time * 4);
    oval(c, "#ffca4259", p.x, y, 33);
    ring(p.x, y, 23, "#8c4d08", 2);
    poly(c, "#813e08", [p.x, y - 22, p.x + 16, y, p.x, y + 22, p.x - 16, y]);
    poly(c, "#ffc02d", [p.x, y - 17, p.x + 12, y, p.x, y + 17, p.x - 12, y]);
    oval(c, white, p.x, y, 5);
  }
  for (const e of foes)
    if (e.fuse > 0) {
      oval(c, "#e44a192c", e.x, e.y, 185);
      ring(e.x, e.y, 185, white, 9);
      ring(e.x, e.y, 185, red, 5);
      ring(e.x, e.y, (185 * e.fuse) / 1.15, red, 4);
    }
}
function specialArt(c, e) {
  const ring = (...args) => drawRing(c, ...args);
  if (e.type === "guard" && e.armored) {
    ring(0, 0, 23, "#13304b", 5);
    ring(0, 0, 23, "#59d6ff", 3);
    poly(c, "#206391", [-12, 3, 12, 3, 9, 15, 0, 22, -9, 15]);
    line(c, white, 2, -6, 9, 0, 14, 6, 9);
  }
  if (e.type === "caller") {
    ring(0, 0, 25, "#075951", 4);
    ring(
      0,
      0,
      25,
      "#49edc3",
      3,
      -Math.PI / 2,
      TAU * clamp(1 - e.wait / 3.4, 0, 1),
    );
    poly(c, "#087368", [-22, -10, -11, -22, 11, -22, 22, -10]);
    oval(c, white, 0, -17, 4);
  }
  if (e.type === "lantern") {
    oval(
      c,
      e.fuse && Math.sin(time * 32) > 0 ? white : "#ff790c",
      0,
      0,
      17,
      20,
    );
    for (const y of [-18, -11, 11, 18]) line(c, ink, 3, -12, y, 12, y);
    for (const s of [-1, 1]) line(c, ink, 5, s * 11, -5, s * 3, 1);
    line(c, red, 4, 0, 20, 0, 28);
  }
}

const types = {
  guard: [22, 5, 84, 55],
  lantern: [19, 5, 135, 45],
  caller: [21, 6, 60, 65],
  wisp: [16, 2, 68, 10],
  brute: [25, 8, 50, 35],
  hunter: [17, 4, 91, 25],
  monk: [18, 4, 62, 30],
  lord: [43, 115, 61, 1000],
};
function spawn(type, x, y) {
  const [r, baseHP, v, points] = types[type],
    id = ++serial;
  const hp = Math.ceil(
    (baseHP +
      (type === "wisp"
        ? Math.min(6, Math.floor(chapter / 2))
        : chapter * (type === "lord" ? 65 : 2))) *
      (veteran() ? 1.25 : 1) *
      (hero.pact.life || 1),
  );
  if (x === undefined) {
    const side = Math.floor(rnd(0, 4));
    x = rnd(15, W - 15);
    y = rnd(85, H - 15);
    if (side < 2) x = side ? W + r : -r;
    else y = side === 2 ? -r : H + r;
    if (Math.hypot(x - hero.x, y - hero.y) < 245) {
      x = W - x;
      y = H - y;
    }
  }
  foes.push({
    id,
    type,
    x,
    y,
    r,
    hp,
    max: hp,
    armored: type === "guard",
    v:
      (v + (wave - 1) * 6 + Math.min(chapter * 9, 70)) *
      (veteran() ? 1.15 : 1) *
      (hero.pact.haste || 1),
    points,
    flash: 0,
    wait: rnd(1, 2),
    warn: 0,
    rush: 0,
    kx: 0,
    ky: 0,
  });
}
function effect(kind, x, y, life, props = {}) {
  fx.push({ kind, x, y, life, total: life, ...props });
}
function burst(x, y, color, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU),
      v = rnd(45, 235);
    effect("dot", x, y, rnd(0.15, 0.43), {
      color,
      vx: v * Math.cos(a),
      vy: v * Math.sin(a),
      r: rnd(2, 6),
    });
  }
}
function label(x, y, msg, color = red) {
  effect("text", x, y, 0.85, { msg, color });
}
function hurt(e, power, push, pierce = false, drop = true) {
  if (e.hp <= 0) return;
  if (e.armored) {
    if (!pierce) {
      if (!(e.blockUntil > time)) {
        e.blockUntil = time + 1.6;
        label(
          clamp(e.x, 90, W - 90),
          Math.max(130, e.y - 44),
          hero.drill ? "Удерживай удар!" : "Щит · рывок!",
          "#196ead",
        );
      }
      burst(e.x, e.y, "#196ead", 3);
      return;
    }
    e.armored = false;
    label(e.x, e.y - 36, "Пробит!", "#196ead");
    burst(e.x, e.y, "#196ead");
  }
  e.hp -= power;
  if (
    e.elite &&
    e.type === "brute" &&
    !e.enraged &&
    e.hp > 0 &&
    e.hp <= e.max / 2
  ) {
    e.enraged = true;
    e.v *= 1.8;
    label(e.x, e.y - 62, "Ярость!", red);
  }
  e.flash = 0.13;
  const a = aim(hero, e);
  if (e.type !== "lord") {
    e.kx = push * Math.cos(a);
    e.ky = push * Math.sin(a);
  }
  if (e.hp > 0) {
    burst(e.x, e.y, red, 4);
    return;
  }
  burst(e.x, e.y, ink);
  if (e.type !== "lord" && !quietMotion.matches)
    effect("dissolve", e.x, e.y, 0.32, {
      dir: e.x < hero.x ? -1 : 1,
      actor: { ...e, x: 0, y: 0, flash: 0, hp: e.max, armored: false },
    });
  if (e.elite) progressTask("elite");
  if (e.elite) label(e.x, e.y - 42, "Элита · очки ×3", "#854006");
  kills++;
  if (
    hero.siphon &&
    e.burn > 0 &&
    ++hero.burnKills === 5 &&
    hero.hp < hero.max
  ) {
    hero.hp++;
    label(hero.x, hero.y - 56, "Закат · +1 жизнь");
  }
  if (!streak || time - streak.start > 0.26)
    streak = { start: time, n: 0, until: 0 };
  if (++streak.n >= 3) {
    streak.until = time + 0.85;
    if (streak.n === 3) {
      tone(185, 48, 0.25, 0.13, "triangle");
      tone(494, 740, 0.2, 0.055, "sine", 0.07);
      freeze = Math.max(freeze, 0.055);
      shake = Math.max(shake, 5);
    }
    burst(e.x, e.y, "#ffbe29", 7);
  }
  combo++;
  progressTask("combo", combo);
  comboTime = 2.6;
  best = Math.max(best, combo);
  if (wave !== 5 || e.type === "lord")
    score += e.points * Math.min(5, Math.ceil(combo / 5));
  if (drop && e.type !== "lord") {
    drops.push({ x: e.x, y: e.y, life: 11 });
    bellKill(hero);
  }
  if (combo % 10 === 0) {
    const rank = Math.min(5, combo / 10);
    label(hero.x, hero.y - 82, "Серия ×" + combo);
    tone(294 * rank, 440 * rank, 0.21, 0.045, "triangle");
    burst(hero.x, hero.y, "#ffbc17", 12);
    freeze = Math.max(freeze, 0.045);
  }
}
function damage(cause = "Контакт") {
  if (hero.inv > 0 || hero.hp <= 0) return;
  impact = { cause, blocked: hero.shield, until: time + 0.88 };
  if (hero.shield) {
    tone(650, 330, 0.3);
    hero.shield = false;
    hero.inv = 1.15;
    burst(hero.x, hero.y, "#238387", 14);
    return;
  }
  hero.wounded = true;
  if (hero.hp === 1 && hero.charm === 2 && !hero.revived) {
    hero.revived = true;
    hero.inv = 2;
    hero.hp = 2;
    impact = null;
    chime();
    announce("Феникс · Вторая жизнь");
    return;
  }
  hero.hp--;
  gearHit(hero);
  hero.recoil = 0.21;
  if (hero.mask && !hero.maskUsed && hero.hp > 0) {
    hero.maskUsed = true;
    hero.shield = true;
    hero.cd = hero.recharge = 0;
    label(
      clamp(hero.x, 120, W - 120),
      Math.max(130, hero.y - 60),
      "Маска · щит и приём",
      "#713894",
    );
  }
  hero.inv = hasRelic(3) ? 1.65 : 1.15;
  shake = 9;
  combo = comboTime = 0;
  burst(hero.x, hero.y, red, 16);
  tone(175, 40, 0.34, 0.15, "triangle");
}
function volley(e, n, speed) {
  shotDirections(e, n, (b) => {
    shots.push({
      x: e.x,
      y: e.y,
      vx: Math.cos(b) * speed,
      vy: Math.sin(b) * speed,
    });
  });
  tone(520, 175, 0.22, 0.025);
}
function eclipse() {
  return wave === 5 && encounter() === 3;
}
function bossName() {
  return encounters[encounter()][0];
}
function moveEclipse(e, dt) {
  const second = e.hp <= e.max / 2;
  if (second && !e.second) {
    e.second = true;
    e.wait = 1.6;
    e.pulse = null;
    announce("Теперь кольцо сжимается!");
  }
  if (e.pulse) {
    const p = e.pulse;
    p.r += (second ? -1 : 1) * dt * 245;
    if (Math.abs(dist(hero, p) - p.r) < 19) damage("Кольцо");
    if (p.r <= 0 || p.r >= p.limit) e.pulse = null;
  } else if (e.wait <= 0) {
    const limit = Math.hypot(W, H) * 0.57;
    e.pulse = { x: e.x, y: e.y, r: second ? limit : 1, limit };
    e.wait = limit / 245 + 3;
    tone(144, 510, 0.42, 0.07);
  } else if (e.wait < 1.2) {
    e.telegraph = true;
  } else {
    const a = aim(e, hero);
    e.x += Math.cos(a) * dt * 86;
    e.y += Math.sin(a) * dt * 86;
  }
  if (e.pulse) e.telegraph = false;
  if (dist(e, hero) < e.r + 12) damage();
}
function drawEclipse(e) {
  if (e.telegraph) ring(e.x, e.y, 66 + 8 * Math.sin(time * 16), "#772284", 5);
  if (!e.pulse) return;
  const { x, y, r } = e.pulse;
  ring(x, y, r, "#64216799", 22);
  ring(x, y, r, "#60195e", 10);
  ring(x, y, r, "#ffbcfc", 4);
}

function moveEnemy(e, dt) {
  if (e.clockwork) return clockMove(e, dt);
  const h = hero,
    d = dist(e, h),
    a = aim(e, h),
    boss = e.type === "lord",
    mage = e.type === "monk";
  e.flash -= dt;
  e.wait -= dt;
  if (e.intro > 0) e.intro -= dt;
  if (e.arrival > 0) {
    e.arrival -= dt;
    return;
  }
  if (boss && eclipse()) return moveEclipse(e, dt);
  if (boss && wave === 5 && spiritCell() >= 0) return moveSpirit(e, dt);
  repel(e);
  if (specialMove(e, dt, dist(e, h), a)) return;
  if (e.warn > 0) {
    e.warn -= dt;
    if (e.warn <= 0) {
      if (mage) volley(e, e.elite ? 8 : e.fan ? 3 : 1, 206);
      else {
        e.rush = 0.42;
        if (boss) volley(e, e.hp < e.max / 2 ? 15 : 10, 145);
      }
      e.wait = boss ? 2.45 : e.elite && e.type === "hunter" ? 1.25 : 3;
    }
  } else if (e.rush > 0) {
    e.rush -= dt;
    e.x += Math.cos(e.a) * 680 * dt;
    e.y += Math.sin(e.a) * 680 * dt;
    e.x = clamp(e.x, e.r, W - e.r);
    e.y = clamp(e.y, 75 + e.r, H - e.r);
  } else if ((boss || mage || e.type === "hunter") && e.wait <= 0 && d < 500) {
    e.a = a;
    e.warn = boss ? 0.85 : 0.72;
  } else {
    const v = e.v * (mage && d < 330 ? (d < 240 ? -0.55 : 0) : 1);
    e.x += Math.cos(a) * v * dt;
    e.y += Math.sin(a) * v * dt;
    if (mage && d < 330) {
      e.x = clamp(e.x, 18, W - 18);
      e.y = clamp(e.y, 82, H - 18);
    }
  }
  e.x += e.kx * dt;
  e.y += e.ky * dt;
  e.kx *= 1 - 9 * dt;
  e.ky *= 1 - 9 * dt;
  if (dist(e, h) < e.r + 12) damage();
}
function gainSparks(count) {
  const h = hero;
  h.charge += count;
  tone(520 + h.charge * 44, 740, 0.11, 0.015);
  if (h.charge >= h.need) {
    progressTask("nova");
    h.charge -= h.need;
    if (h.spring && !h.springUsed) {
      h.shield = true;
      h.springUsed = true;
    }
    shake = 7;
    freeze = 0.045;
    tone(250, 40, 0.48, 0.19);
    const radius = alternate("spring") ? 360 : 260;
    effect("nova", h.x, h.y, 0.46, { r: radius });
    burst(h.x, h.y, red, 30);
    for (const e of foes)
      if (dist(e, h) < radius + e.r)
        hurt(
          e,
          h.nova + (h.pact.nova || 0) + (hasRelic(2) ? 6 : 0),
          530,
          false,
          false,
        );
    shots = shots.filter((s) => s.hits || dist(s, h) > radius);
  }
}
function updateStrikes(dt) {
  if (!hero.day && islandRoute(region().id)) return tickIslandField(dt);
  if ((strikeIn -= dt) <= 0) forecast();
  for (const z of hazards) {
    z.left -= dt;
    if (z.left > 0) continue;
    if (dist(z, hero) < z.r) {
      if (z.gift) {
        hero.cd = 0;
        label(hero.x, hero.y - 48, "Рывок готов!");
        chime();
      } else damage("Стихия");
    }
    burst(
      z.x,
      z.y,
      z.gift ? "#0ac495" : hero.day ? regions[1].color : region().color,
      12,
    );
    if (!hero.day && region().id === 2) volley(z, 8, 138);
    tone(140, 46, 0.24, 0.055);
  }
  hazards = hazards.filter((z) => z.left > 0);
}
function paintStrikes() {
  if (wave === 5 && !hero.day) return;
  if (!hero.day && islandRoute(region().id)) return paintIslandField();
  const ice = hero.day || region().id === 1;
  c.fillStyle = ice ? "#c3edf912" : "#ff793510";
  c.fillRect(-6, -6, W + 12, H + 12);
  for (let i = 0; i < 60; i++) {
    const x = (i * 371 + 20 * Math.sin(i + time)) % W;
    const y = (i * 71 + time * (42 + (i % 5) * 11)) % H;
    oval(
      c,
      ice ? "#ffffffca" : region().color + "77",
      x,
      ice ? y : H - y,
      (i % 3) + 1,
    );
  }
  for (const z of hazards) {
    const color = z.gift
      ? "#00876b"
      : hero.day
        ? regions[1].color
        : region().color;
    oval(c, color + "66", z.x, z.y, z.r);
    ring(z.x, z.y, z.r, "#fff9de", 8);
    ring(z.x, z.y, z.r, color, 3);
    ring(z.x, z.y, (z.r * z.left) / z.windup, color, 4);
    oval(c, color, z.x, z.y, 19);
    text(z.gift ? "»" : "!", z.x, z.y, 28, white);
  }
}

function step(dt) {
  if (hero.special) {
    if (!advanceSpecial(dt)) {
      tickEffects(dt);
      return;
    }
    dt *= 0.1;
  }
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  if (hero.raid?.boss?.hp <= 0) return beginScene("victory");
  time += dt;
  tickFocus(dt);
  tickStrike(dt);
  tickArt(dt);
  dailyTick();
  const before = Math.ceil(remaining);
  if (!hero.drill) remaining -= dt;
  if (remaining > 0 && before <= 6 && before !== Math.ceil(remaining))
    tone(500 + (6 - before) * 70, 420, 0.15, 0.035);

  spawnIn -= dt;
  banner -= dt;
  shake = Math.max(0, shake - 38 * dt);
  if (remaining <= 0) {
    if (hero.raid) return endRaid(false, "Время вышло");
    if (hero.day) return endDaily(true);
    score += wave * 100;
    reward();
    return;
  }
  if (hero.raid) raidTick(dt);
  else if (!hero.drill) {
    waveReinforcements(dt);
    events(dt);
    omenTick(dt);
    if (wave === 2 && remaining < 19 - formation * 10) {
      spawn("monk");
      formation++;
    }
    if (!chapter && !hero.origin && wave === 1 && time > 4.5 + formation * 7) {
      // A line of spirits invites the player to chain their first dash.
      const a = aim(hero, { x: W / 2, y: H / 2 });
      const dir =
        dist(hero, { x: W / 2, y: H / 2 }) < 80 ? (formation ? Math.PI : 0) : a;
      for (let i = 0; i < 4; i++) {
        const r = 195 + 40 * i;
        spawn(
          i === 3 ? "hunter" : "wisp",
          hero.x + Math.cos(dir) * r,
          hero.y + Math.sin(dir) * r,
        );
      }
      if (!hero.longest && formation === 0)
        hero.lesson = { target: foes[foes.length - 3], until: time + 1.55 };
      formation++;
    }
    if (spawnIn <= 0 && foes.length < 65) {
      const count =
        wave === 5 ? 1 : 1 + Math.floor(wave / 2) + (remaining < 10 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const r = Math.random();
        spawn(
          (chapter || wave >= 3) && r < 0.13
            ? "monk"
            : (chapter || wave >= 2) && r < 0.26
              ? "hunter"
              : wave < 5 && r < 0.38 && wave > 1
                ? "brute"
                : "wisp",
        );
      }
      // Extra pressure on late survival waves, including the first after a boss.
      spawnGroup++;
      if (campaign() && wave !== 5 && chapter >= 4 && foes.length < 65) {
        const interval = Math.max(2, 8 - chapter);
        if (spawnGroup % interval === 0)
          spawn((spawnGroup / interval) % 2 ? "hunter" : "brute");
      }
      spawnIn =
        wave === 5
          ? hero.circuit
            ? 3.5
            : 1.85
          : Math.max(0.54, 1.04 - 0.086 * wave - 0.065 * chapter);
    }
  }
  if ((comboTime -= dt) <= 0) combo = 0;
  const h = hero;
  h.inv -= dt;
  h.recoil -= dt;
  h.swing -= dt;
  h.flourish = Math.max(0, h.flourish - dt);
  h.attack -= dt;
  if (h.cd > 0 && h.cd <= dt) tone(680, 900, 0.12, 0.028);
  h.cd -= dt;
  h.slow -= dt;
  let [x, y] = h.special || h.drill ? [0, 0] : movement();
  const rushing = h.dash > 0;
  if (rushing) {
    h.dash -= dt;
    if (h.storm) shots = shots.filter((s) => s.hits || dist(s, h) > 78);
    x = h.dx;
    y = h.dy;
    if (!quietMotion.matches) {
      const face = Math.sign(x) || h.face;
      effect("trail", h.x, h.y, 0.2, {
        face,
        a: Math.atan2(y, x * face),
        frame: h.kind === 0 ? roninPose("rush", 1 - h.dash / 0.165)[0] : null,
      });
    }
  } else if (x || y) {
    h.dx = x;
    h.dy = y;
  }
  if (x) h.face = Math.sign(x);
  const beforeX = h.x,
    beforeY = h.y;
  const speed = rushing
    ? 1460
    : (hero.charm === 0 ? 263 : 235) * (h.pact.speed || 1);
  h.x = clamp(h.x + x * dt * speed, 20, W - 20);
  h.y = clamp(h.y + y * dt * speed, 82, H - 22);
  const travel = Math.hypot(h.x - beforeX, h.y - beforeY);
  h.running = !rushing && travel > 0.001;
  if (h.running) h.walk += (travel * TAU) / [66, 60, 62][h.kind];
  if (rushing) {
    if (legacy.trail && !quietMotion.matches) {
      // Space the marks by distance, independent of the frame rate.
      const offset = 1460 * (0.165 - h.dash);
      while (h.traceStep < 6 && offset >= h.traceStep * 41) {
        const back = Math.min(travel, offset - h.traceStep * 41);
        effect("trace", h.x - x * back, h.y - y * back, 0.46, {
          index: h.traceStep++,
          id: legacy.trail,
        });
      }
    }
    if (
      h.omen?.gate &&
      h.omen.active &&
      crossesDash(h.omen, beforeX, beforeY, h)
    )
      openWindGate();
    for (const e of foes)
      if (
        e.hp > 0 &&
        !h.hits.has(e.id) &&
        crossesDash(e, beforeX, beforeY, h)
      ) {
        h.hits.add(e.id);
        if (h.ember) {
          e.burn = 4;
          e.burnTimer = 0.5;
        }
        hurt(
          e,
          h.force +
            (h.pact.dash || 0) +
            (hasRelic(0) ? 2 : 0) +
            (h.storm ? 3 : 0),
          210,
          true,
        );
        shake = 4;
        if (h.hits.size === 3) {
          if (!h.longest) h.lessonWon = time + 1.25;
          progressTask("dash");
          chainDash(h);
          if (h.blizzard) {
            h.slow = 3;
            h.charged = true;
          }
          h.cd = 0;
          if (h.harvest) gainSparks(1);
          const heal = !h.healed && h.hp < h.max;
          if (heal) {
            h.hp++;
            h.healed = true;
          }
          label(h.x, h.y - 46, heal ? "Рывок! +1 жизнь" : "Снова рывок!");
          tone(660, 990, 0.24);
        }
      }
    if (h.dash <= 0) gearDash(h);
    if (alternate("storm") && h.dash <= 0) {
      effect("nova", h.x, h.y, 0.36, { r: 145 });
      for (const e of foes) if (dist(e, h) < 145 + e.r) hurt(e, 7, 320);
    }
    if (h.meteor && h.dash <= 0) {
      effect("nova", h.x, h.y, 0.32, { r: 124 });
      for (const e of foes) if (dist(e, h) < 124 + e.r) hurt(e, 6, 320);
    }
  } else if (h.attack <= 0) {
    let target = null;
    for (const e of foes)
      if (e.hp > 0 && dist(h, e) <= h.range + e.r) {
        if (!target || dist(e, h) < dist(target, h)) target = e;
        hurt(
          e,
          h.power +
            (h.pact.power || 0) +
            (h.vigor && h.hp === h.max ? 1 : 0) +
            (h.blood && 2 * h.hp <= h.max ? 3 : 0) +
            (h.frost && h.slow > 0 ? 2 : 0) +
            (h.charged ? 5 : 0),
          260,
        );
      }
    if (target) {
      const a = aim(h, target);
      h.face = Math.cos(a) > 0 ? 1 : -1;
      h.attack = h.rate;
      h.swing = 0.26;
      if (h.kind !== 1) h.alternateStrike = !h.alternateStrike;
      h.charged = false;
      if (alternate("sun") && ++h.swings % 3 === 0) {
        shots.push({
          x: h.x,
          y: h.y,
          vx: 740 * Math.cos(a),
          vy: 740 * Math.sin(a),
          gold: true,
          power: 9,
          hits: new Set(),
        });
      }
      if (h.sun && ++h.swings % 3 === 0) {
        effect("nova", h.x, h.y, 0.4, { r: h.range * 2 });
        for (const e of foes)
          if (dist(h, e) < h.range * 2 + e.r) hurt(e, h.power, 200);
      }
      effect("cut", h.x, h.y, 0.24, { a, r: h.range });
      tone(450, 72, 0.17, 0.07, "triangle");
      if (h.kind !== 1) shadowVolley(h, a);
    }
  }
  for (const o of drops) {
    o.life -= dt;
    const d = dist(o, h);
    if (d < 26) {
      o.life = 0;
      gainSparks(1);
    } else if (d < h.magnet * (h.pact.magnet || 1)) {
      o.x += ((h.x - o.x) * dt * 510) / d;
      o.y += ((h.y - o.y) * dt * 510) / d;
    }
  }
  drops = drops.filter((o) => o.life > 0);
  classSkills(dt, rushing);
  updateHunt(dt, rushing);
  tickTanuki(dt, rushing, beforeX, beforeY);
  advanceGate(dt);
  if ((region().id && wave !== 5) || (hero.day && time >= 25))
    updateStrikes(dt);
  const slow = dt * (h.slow > 0 ? 0.46 : 1);
  for (const s of shots) {
    let t = s.hits ? dt : slow;
    if (s.manualRange !== undefined) {
      t = Math.min(t, s.manualRange / 740);
      s.manualRange -= 740 * t;
      if (s.manualRange <= 0.0001) s.dead = true;
    }
    s.x += s.vx * t;
    s.y += s.vy * t;
    if (s.hits) {
      if (s.safeTravel > 0 && (s.safeTravel -= shadowRules.speed * t) > 0)
        continue;
      for (const e of foes)
        if (e.hp > 0 && !s.hits.has(e.id) && dist(s, e) < e.r + 12) {
          hurt(e, s.power || 3, 95);
          s.hits.add(e.id);
          if (s.item === 0) {
            s.dead = true;
            break;
          }
        }
    } else if (dist(s, h) < 21) {
      damage(s.cause || "Снаряд");
      s.dead = true;
    }
  }
  shots = shots.filter(
    (s) => !s.dead && s.x > -24 && s.x < W + 24 && s.y > -24 && s.y < H + 24,
  );
  foes = foes.filter((e) => e.hp > 0);
  if (hero.hp <= 0) return beginScene("fallen");
  if (hero.raid?.boss?.hp <= 0) return beginScene("victory");
  if (wave === 5 && !foes.some((e) => e.type === "lord")) {
    beginScene("victory");
    return;
  }
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    for (let j = 0; j < i; j++) {
      const other = foes[j],
        dx = e.x - other.x,
        dy = e.y - other.y,
        r = (e.r + other.r) * 0.88;
      if (Math.abs(dx) >= r || Math.abs(dy) >= r) continue;
      const d = Math.hypot(dx, dy) || 1;
      if (d < r) {
        const k = ((r - d) / d) * 0.35;
        e.x += dx * k;
        e.y += dy * k;
        other.x -= dx * k;
        other.y -= dy * k;
      }
    }
    if (e.burn > 0 && (e.burnTimer -= dt) <= 0) {
      e.burnTimer += 0.5;
      hurt(e, alternate("siphon") ? 2 : 1, 0);
      e.burn--;
      burst(e.x, e.y, "#ff6500", 4);
    }
    if (e.hp > 0) {
      const x = e.x,
        y = e.y;
      if (!h.drill) moveEnemy(e, slow);
      else e.flash = Math.max(0, e.flash - slow);
      advanceGait(e, x, y, slow);
    }
  }
  foes = foes.filter((e) => e.hp > 0);
  tickEffects(dt);
  if (h.drill) tickDrill(dt);
  else if (h.hp <= 0) beginScene("fallen");
}
function tickEffects(dt) {
  for (const f of fx) {
    f.life -= dt;
    if (f.kind === "dot") {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
  }
  fx = fx.filter((f) => f.life > 0);
}

// Ink silhouettes, paper grain and foliage are drawn once per viewport.
function poly(ctx, color, pts) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
}
function oval(ctx, color, x, y, r, b = r) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, b, 0, 0, TAU);
  ctx.fill();
}
function line(ctx, color, width, ...pts) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}
function leaf(ctx, x, y, r, a, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(r / 10, r / 10);
  poly(
    ctx,
    color,
    [
      0, -12, 2, -4, 7, -7, 5, -1, 10, -2, 6, 3, 7, 5, 1, 5, 0, 10, -1, 5, -8,
      6, -6, 3, -11, -1, -5, -1, -7, -7, -2, -4,
    ],
  );
  ctx.restore();
}
const atlas = document.querySelector("#cast");
const backdrops = [
  ...regions.map((r) => (typeof r.map === "string" ? r.map : "lands")),
  "moon",
].map((id) => document.getElementById(id));
let cachedMap;
function landscape() {
  const map = backdrops[stopIndex()];
  cachedMap = stopIndex();
  paper.width = field.width;
  paper.height = field.height;
  const w = paper.width,
    h = paper.height;
  // Some WebViews expose dimensions before the first frame has decoded.
  if (!map.complete || !map.naturalWidth) {
    g.fillStyle = "#ead2b1";
    g.fillRect(0, 0, w, h);
    cachedMap = null;
    return;
  }
  // Mirror the courtyard between fixed architectural borders on narrow screens.
  const sw = map.naturalWidth,
    [sy, sh] = mapSlice(map, cachedMap);
  const scale = Math.min(h, (sh * w) / sw);
  const top = Math.round(scale * 0.26),
    bottom = Math.round(scale * 0.21);
  const count = h > w * 1.14 ? 3 : 1;
  const row = (h - top - bottom) / count;
  g.drawImage(map, 0, sy, sw, sh * 0.26, 0, 0, w, top + 1);
  for (let i = 0; i < count; i++) {
    g.save();
    g.translate(0, top + i * row + (i % 2 ? row : 0));
    if (i % 2) g.scale(1, -1);
    g.drawImage(map, 0, sy + sh * 0.26, sw, sh * 0.53, 0, -0.5, w, row + 1);
    g.restore();
  }
  g.drawImage(map, 0, sy + sh * 0.79, sw, sh * 0.21, 0, h - bottom, w, bottom);
  const veil = g.createRadialGradient(
    w / 2,
    h / 2,
    0,
    w / 2,
    h / 2,
    Math.hypot(w, h) * 0.54,
  );
  veil.addColorStop(0, "#fff4d516");
  veil.addColorStop(0.72, "#fff4d500");
  veil.addColorStop(1, "#15091070");
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);
}
function atmosphere() {
  if (hero.raid) return paintNight();
  if (cachedMap !== stopIndex()) landscape();
  c.drawImage(paper, -4, -4, W + 8, H + 8);
  if (stopIndex()) return;
  for (const [x, y, size, v] of leaves) {
    const t = time * v;
    leaf(
      c,
      (x * W + t * 25 + Math.sin(t) * 32 + W) % W,
      (y * H + t * 38) % H,
      size * 0.76,
      t * 1.6,
      "#b41b0ca6",
    );
  }
}
function resize() {
  redraw = true;
  const flipped = rotated !== innerWidth < innerHeight;
  measureView();
  positionButton();
  if (flipped && mode === "run") pause();
  let oldW = W,
    oldH = H;
  dpr = Math.min(devicePixelRatio, 2);
  S = Math.min(viewHeight / 720, viewWidth / 540);
  W = viewWidth / S;
  H = viewHeight / S;
  field.width = Math.round(viewWidth * dpr);
  field.height = Math.round(viewHeight * dpr);
  if (hero && oldW && Number.isFinite(hero.x)) {
    const sx = W / oldW,
      sy = H / oldH;
    // Keep every telegraph aligned with the actual collision after a window
    // resize. Boss pulse origins and pets are not entries in the enemy list.
    const move = (o) => {
      if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return;
      o.x *= sx;
      o.y *= sy;
      if (Number.isFinite(o.tx)) {
        o.tx *= sx;
        o.ty *= sy;
      }
      if (o.kind === 5 && Number.isFinite(o.start)) {
        o.start *= sx;
        o.end *= sx;
      }
      if (o.lanes) o.lanes = o.lanes.map((n) => n * (o.vertical ? sx : sy));
      for (const field of ["shards", "spirits", "petals"])
        if (o[field]) o[field].forEach(move);
    };
    for (const o of [
      hero,
      hero.omen,
      hero.thief,
      fox,
      hunt,
      ...foes,
      ...shots,
      ...drops,
      ...fx,
      ...hazards,
      ...seals,
    ])
      move(o);
    for (const e of foes) {
      move(e.cast);
      move(e.pulse);
    }
  }
  landscape();
}
resize();
addEventListener("resize", resize);
function text(str, x, y, size, color = ink, align = "center") {
  c.font = "800 " + size + "px Mont,sans-serif";
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function ring(...args) {
  drawRing(c, ...args);
}
function drawRing(c, x, y, r, color, width, a = 0, len = TAU) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, a, a + len);
  c.stroke();
}
const sprites = {
  hero: [0, 0, 700, 548],
  wisp: [710, 0, 440, 548],
  oni: [0, 550, 656, 704],
  monk: [661, 570, 593, 680],
};
function sprite(ctx, key, height, offset) {
  const [x, y, w, h] = sprites[key],
    width = (height * w) / h;
  ctx.drawImage(atlas, x, y, w, h, -width / 2, offset, width, height);
}
function warrior(h) {
  c.save();
  c.translate(h.x, h.y);
  c.scale(h.face, 1);
  if (h === hero) {
    decorations();
    oval(c, "#00665584", 0, 15, 37, 15);
    ring(0, -8, 39, "#033532", 6);
    ring(0, -8, 39, "#56ffdc", 3);
    poly(c, "#033532", [-13, -76, 13, -76, 0, -58]);
    poly(c, "#6bffe1", [-8, -73, 8, -73, 0, -63]);
  }
  oval(c, "#2e191764", 0, 20, 30, 8);
  if (h.inv > 0 && h.inv < 1 && Math.sin(time * 32) > 0 && h.dash <= 0)
    c.globalAlpha *= 0.78;

  c.shadowColor = "#fff3ba";
  c.shadowBlur = 3;
  heroMotion(c, h);
  c.restore();
}
function enemy(e) {
  paintEnemy(c, e);
}
function paintEnemy(c, e) {
  if (e.clockwork) return clockFace(c, e);
  const boss = e.type === "lord",
    big = boss || e.type === "brute",
    monk = ["caller", "monk"].includes(e.type);
  c.save();
  c.translate(e.x, e.y);
  const size = (e.r / 18) * (boss || c.canvas !== field ? 1 : 1.32);
  c.scale(size, size);
  const cell = boss && wave === 5 ? spiritCell() : -1;
  const row = gaitRow(e);
  const grounded = row >= 0 && $("#march").naturalWidth;
  const flight = quietMotion.matches ? 0 : Math.sin(time * 4 + e.id);
  if (cell >= 5) {
    oval(c, "#26191166", 0, 26, cell === 5 ? 16 : 24, 5);
  } else if (grounded) {
    oval(c, "#2f100f5c", 0, 20, 21, 5);
    oval(c, "#35161577", 0, 20, 13, 3);
  } else {
    oval(c, "#27122359", 0, 26, 17 - flight * 3, 5);
    c.translate(0, flight * 4 - 4);
  }

  if (boss)
    drawRing(c, 0, 0, 28, eclipse() ? "#85217e" : region().color || red, 2);
  if (e.type === "hunter") {
    for (const side of [-1, 1])
      poly(c, "#c62512", [
        side * 4,
        -6,
        side * 27,
        -23,
        side * 22,
        -4,
        side * 13,
        5,
      ]);
  }
  c.save();
  const face =
    e.warn > 0 || e.rush > 0
      ? Math.cos(e.a)
      : e.walking && e.heading
        ? e.heading
        : hero && hero.x < e.x
          ? -1
          : 1;
  if (
    cell < 5 &&
    (grounded ? face < 0 : hero && (cell >= 0 ? e.x < hero.x : e.x > hero.x))
  )
    c.scale(-1, 1);
  if (e.flash > 0) c.filter = "brightness(2)";
  else if (e.type === "caller") c.filter = "hue-rotate(-110deg)";
  else if (boss && chapter && cell < 0)
    c.filter = eclipse()
      ? "hue-rotate(260deg)"
      : chapter % 2
        ? "hue-rotate(192deg)"
        : "saturate(1.7)";
  if (grounded) footPose(c, e, row);
  else if (cell >= 5) wardenActor(c, e, cell - 5);
  else if (cell >= 0) spiritImage(c, cell, 62);
  else if (e.type !== "lantern" && atlas.naturalWidth)
    sprite(c, big ? "oni" : monk ? "monk" : "wisp", big ? 56 : 54, -32);
  else oval(c, ink, 0, 0, 15);
  c.restore();
  specialArt(c, e);
  if (e.elite) crown(c, e);
  if (e.burn > 0) drawRing(c, 0, 0, 20, "#ff6200", 2);
  if (!boss && e.hp < e.max) {
    line(c, ink, 4, -14, 24, 14, 24);
    line(c, "#ff5136", 2, -14, 24, -14 + (28 * e.hp) / e.max, 24);
  }
  c.restore();
}
function paintFx(f) {
  const t = 1 - f.life / f.total;
  c.save();
  c.translate(f.x, f.y);
  if (f.kind === "manualStrike") strikeFlash(f, t);
  else if (
    f.kind === "moonCut" ||
    f.kind === "constellation" ||
    f.kind === "tempest"
  )
    flashMagic(f, t);
  else if (f.kind === "step") {
    c.globalAlpha = 0.52 * (1 - t);
    oval(c, "#6e3522", -f.dir * t * f.r, 0, f.r * (1 + t), 1.7);
    for (let i = 0; i < 3; i++)
      oval(
        c,
        "#f8deb4",
        -f.dir * f.r * (0.6 + i * 0.6) * t,
        -(i + 2) * t * 2,
        1.4 + t * 1.3,
      );
  } else if (f.kind === "dissolve") dissolve(f, t);
  else if (f.kind === "starlight") {
    c.globalAlpha = 1 - t;
    line(c, "#ffeda1", 5, -20, -70, 0, 0);
    diamond(0, 0, 20 * (1 - t), "#ffdf55");
    diamond(0, 0, 11 * (1 - t), white);
  } else if (f.kind === "bolt") {
    c.globalAlpha = 1 - t;
    for (const [color, w] of [
      ["#5d1688", 8],
      ["#ffeaff", 3],
    ])
      line(
        c,
        color,
        w,
        0,
        0,
        f.dx * 0.55 + 16,
        f.dy * 0.45,
        f.dx * 0.5 - 10,
        f.dy * 0.53,
        f.dx,
        f.dy,
      );
  } else if (f.kind === "trail") {
    dashEcho(c, f, t);
  } else if (f.kind === "trace") {
    drawTrace(c, f.id, f.index, t);
  } else if (f.kind === "text") {
    c.globalAlpha = Math.min(1, (1 - t) * 4);
    text(f.msg, 0, -45 * t, 20, f.color);
  } else if (f.kind === "dot") oval(c, f.color, 0, 0, f.r * (1 - t));
  else if (f.kind === "nova") {
    const r = f.r * Math.sqrt(t);
    c.globalAlpha = (1 - t) * 0.9;
    oval(
      c,
      f.hammer ? "#8e2bb955" : f.mist ? "#13bdaa44" : "#ee471b44",
      0,
      0,
      r,
    );
    ring(0, 0, r, f.hammer ? "#9736d9" : f.mist ? "#0c8b7e" : red, 10);
    ring(0, 0, r * 0.91, white, 8);
  } else if (f.kind === "cut" && hero.kind) magicSwing(f, t);
  else {
    c.rotate(f.a + 5 * t);
    c.globalAlpha = 1 - t * t;
    const r = f.r * (0.75 + 0.28 * Math.sqrt(t));
    c.shadowColor = "#ea3614";
    c.shadowBlur = 12;
    c.beginPath();
    c.arc(0, 0, r, -3.3, 1.4);
    c.arc(0, 0, r * (0.58 + t * 0.4), 1.4, -3.3, true);
    c.fillStyle = "#ff531552";
    c.fill();
    ring(0, 0, r, "#ff6d35", 7, -3.3, 4.7);
    ring(0, 0, r - 7, white, 8, -2, 3.35);
    ring(0, 0, r + 6, red, 3, -2.6, 3.8);
  }
  c.restore();
}
function panelBox(x, y, w, h, color, r = 6) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fillStyle = color;
  c.fill();
}
function meter(x, y, w, h, fraction, color) {
  panelBox(x - 2, y - 2, w + 4, h + 4, ink, 4);
  panelBox(x, y, w, h, "#645451", 3);
  if (fraction > 0) panelBox(x, y, w * fraction, h, color, 3);
}
function dashIndicator() {
  const h = hero;
  const left = Math.max(0, h.cd, h.dash);
  const ready = left === 0;
  const value = (Math.ceil(left * 10) / 10).toFixed(1);
  const fraction = 1 - left / (h.dashDuration || h.cool);
  const x = clamp(h.x, 43, W - 43);
  const y = h.y > H - 85 ? h.y - 72 : h.y + 29;
  if (h.shield) ring(h.x, h.y, 43, "#218384", 3);
  if (ready) {
    panelBox(x - 22, y, 44, 21, "#074c40", 10);
    for (const i of [-5, 5])
      line(
        c,
        "#85ffce",
        4,
        x + i - 4,
        y + 5,
        x + i + 3,
        y + 10,
        x + i - 4,
        y + 16,
      );
  } else {
    panelBox(x - 35, y, 70, 33, "#1e1817ef");
    text(value + " с", x, y + 12, 18, "#fff9de");
    meter(x - 30, y + 23, 60, 6, fraction, "#72efc5");
  }
  if (touch) {
    const btn = $("#boost");
    btn.classList.toggle("charging", !ready);
    const number = btn.querySelector("span");
    const digits = ready ? "" : value;
    if (number.textContent !== digits) number.textContent = digits;
    btn.style.setProperty("--charge", fraction * 360 + "deg");
  }
}
function waveIndicator(boss) {
  if (hero.drill) return drawDrill();
  const w = Math.min(
    W - (W < 860 ? 402 : W < 950 ? 470 : 650),
    wave === 5 ? 490 : 320,
  );
  const x = W / 2,
    compact = w < 300;
  strip(x - w / 2 - 9, 7, w + 18, 75);
  diamond(x, 12, 6, gold);
  diamond(x, 12, 3, red);
  line(c, "#cd9859", 1, x - w / 2 + 14, 12, x - 10, 12);
  line(c, "#cd9859", 1, x + 10, 12, x + w / 2 - 14, 12);
  if (wave === 5) {
    const fraction = boss ? boss.hp / boss.max : 0;
    const label =
      compact || (w < 370 && bossName().length > 17)
        ? encounters[encounter()][1]
        : bossName();
    text(label, x - w / 2 + 12, 29, compact ? 16 : 21, white, "left");
    text(
      Math.ceil(fraction * 100) + "%",
      x + w / 2 - 12,
      29,
      compact ? 20 : 25,
      "#ffbf74",
      "right",
    );
    meter(x - w / 2 + 12, 46, w - 24, 17, fraction, "#f4432b");
    if (boss) {
      const bx = clamp(boss.x, 56, W - 56);
      const by = boss.y < 168 ? boss.y + 54 : boss.y - 83;
      meter(bx - 52, by, 104, 10, fraction, "#f4432b");
    }
  } else {
    const left = Math.max(0, Math.ceil(remaining));
    const color = left <= 5 ? "#ff8560" : "#ffdc87";
    text(
      hero.raid
        ? medal(raidTenths())
        : hero.day
          ? "Дозор"
          : "Волна " + totalWave(),
      x - w / 2 + 13,
      35,
      hero.raid
        ? Math.min(21, w * 0.078)
        : compact && totalWave() > 9
          ? 16
          : compact
            ? 18
            : 22,
      white,
      "left",
    );
    text(fmt(left), x + w / 2 - 13, 35, compact ? 33 : 39, color, "right");
    meter(
      x - w / 2 + 11,
      56,
      w - 22,
      8,
      clamp(remaining / duration(), 0, 1),
      color,
    );
    if (left > 0 && left <= 5) {
      const y =
        hero.y < 158
          ? hero.y + 88
          : hero.y > H - 64
            ? hero.y - 100
            : hero.y - 64;
      oval(c, "#991f0fee", hero.x, y, 17 + 2 * (remaining % 1));
      text(left, hero.x, y, 23, white);
    }
  }
}

function hud() {
  hitBorder();
  const h = hero,
    small = W < 950;
  statusInk(h, small);
  waveIndicator(foes.find((e) => e.type === "lord"));
  if (hero.circuit) circuitHud();
  else if (hero.raid) raidHud();
  else taskPanel();
  dashIndicator();
  drawChain();
  healthFeedback();
  const delay = Math.max(0, h.cd, h.dash);
  const ready = !delay;
  if (touch) {
    if (stick) {
      const l = Math.max(1, Math.hypot(stick.dx, stick.dy) / 38);
      ring(stick.x / S, stick.y / S, 53 / S, "#33211077", 3 / S);
      oval(
        c,
        "#301d1599",
        (stick.x + stick.dx / l) / S,
        (stick.y + stick.dy / l) / S,
        23 / S,
      );
    }
  } else {
    keyStrip(
      15,
      "ПРОБЕЛ",
      "Рывок",
      ready ? "Готово" : (Math.ceil(delay * 10) / 10).toFixed(1) + " с",
      ready,
    );
  }
  if (banner > 0) {
    c.globalAlpha = Math.min(1, banner * 2);
    c.shadowColor = "#160d08";
    c.shadowBlur = 6;
    text(
      hero.raid
        ? "Озеро отражений"
        : hero.day
          ? "Лунный дозор"
          : wave === 5
            ? bossName()
            : wave === 1 && (chapter || hero.origin)
              ? region().title
              : "Волна " + totalWave(),
      W / 2,
      H * 0.34,
      38,
      white,
    );
    c.shadowBlur = 0;
    if (plan) {
      const [name, tip] = battlePlans[plan.index];
      strip(W / 2 - 252, H * 0.34 + 26, 504, 44);
      text(name + " · " + tip, W / 2, H * 0.34 + 46, 19, gold);
    }
    c.globalAlpha = 1;
  }
  if (
    campaign() &&
    !chapter &&
    wave === 1 &&
    time > 10 &&
    time < 16 &&
    !hero.strikeHint &&
    noticeTime <= 0
  ) {
    hero.strikeHint = true;
    announce(
      touch
        ? "Удар · удерживай для заряда и тяни для прицела"
        : "F или ПКМ · удерживай и отпусти для мощной атаки",
    );
  }
  if (
    touch &&
    campaign() &&
    !chapter &&
    wave === 2 &&
    time > 22 &&
    !hero.artHint &&
    !hero.recharge &&
    noticeTime <= 0
  ) {
    hero.artHint = true;
    announce("Приём · нажми быстро или держи до сигнала");
  }
  if (noticeTime > 0 || seals.length) {
    const msg =
      noticeTime > 0
        ? notice
        : "◆ " +
          ((hero.charm === 3 ? 2 : 3) - seals.length) +
          "/" +
          (hero.charm === 3 ? 2 : 3) +
          " · Призови кицунэ";
    const y = touch ? H - 41 : H - 106;
    const w =
      noticeTime > 0 ? Math.min(W - 180, Math.max(420, msg.length * 10)) : 270;
    strip(W / 2 - w / 2 - 14, y - 20, w + 28, 43);
    text(msg, W / 2, y, Math.min(16, (w * 1.61) / msg.length), "#ffda82");
  }
  if (
    campaign() &&
    !chapter &&
    !hero.origin &&
    wave === 1 &&
    time < 11 &&
    noticeTime <= 0 &&
    (!hero.longest || time < hero.lessonWon)
  ) {
    const msg = hero.longest
      ? "Отлично! Рывок снова готов"
      : time > 4.5
        ? "Рывок через троих — ещё рывок!"
        : touch
          ? "Веди пальцем для движения  ·  » Рывок"
          : "WASD — движение   ·   Клик — рывок";
    const w = touch ? 390 : 385;
    const y = H - (touch ? 177 : 158);
    strip(W / 2 - w / 2 - 12, y - 21, w + 24, 43, "#faecd4f1");
    text(msg, W / 2, y, 16);
  }
}
function draw() {
  c.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
  c.save();
  if (shake > 0 && !hero.special && !quietMotion.matches)
    c.translate(rnd(-shake, shake), rnd(-shake, shake));
  atmosphere();
  if (eclipse()) {
    for (const e of foes) if (e.type === "lord") drawEclipse(e);
  } else if (region().id || hero.day) paintStrikes();
  for (const e of foes) if (e.cast) drawCast(e.cast);
  paintEvents();
  drawOmen();
  if (
    hero.lesson?.until > time &&
    hero.lesson.target.hp > 0 &&
    !hero.longest &&
    hero.cd <= 0
  ) {
    c.save();
    c.translate(hero.x, hero.y);
    c.rotate(aim(hero, hero.lesson.target));
    for (let i = 72; i < 175; i += 36) {
      for (const sign of [-1, 1]) {
        line(c, "#123533", 9, i, sign * 10, i + 12, 0);
        line(c, "#76ffce", 4, i, sign * 10, i + 12, 0);
      }
    }
    c.restore();
  }
  for (const o of drops) {
    const r = 6 + Math.sin(time * 7 + o.x);
    oval(c, "#e7441644", o.x, o.y, r + 4);
    oval(c, red, o.x, o.y, r);
    oval(c, "#ffb643", o.x, o.y, 3);
  }
  enemySignals();
  for (const e of foes)
    if (e.warn > 0) {
      if (e.type === "lord") {
        const n = e.hp < e.max / 2 ? 15 : 10;
        for (let j = 0; j < n; j++) {
          const a = aim(e, hero) + (TAU * j) / n;
          line(
            c,
            "#83215099",
            3,
            e.x + 42 * Math.cos(a),
            e.y + 42 * Math.sin(a),
            e.x + 83 * Math.cos(a),
            e.y + 83 * Math.sin(a),
          );
        }
      }
      if (e.type === "monk") {
        ring(e.x, e.y, 22 + e.warn * 12, "#952b52", 4);
        if (e.elite || e.fan)
          shotDirections(e, e.elite ? 8 : 3, (a) => {
            line(
              c,
              "#a20e4ac9",
              4,
              e.x + 36 * Math.cos(a),
              e.y + 36 * Math.sin(a),
              e.x + 115 * Math.cos(a),
              e.y + 115 * Math.sin(a),
            );
          });
      } else {
        c.save();
        c.translate(e.x, e.y);
        c.rotate(e.a);
        c.fillStyle = "#c2002260";
        c.fillRect(0, -e.r, 285, e.r * 2);
        line(c, white, 7, 0, 0, 284, 0);
        line(c, red, 4, 0, 0, 284, 0);
        c.restore();
      }
    }
  ring(hero.x, hero.y, hero.range, "#4e2d2338", 1.6);
  for (const f of fx) if (f.kind === "trail" || f.kind === "step") paintFx(f);
  for (const e of [...foes].sort((a, b) => a.y - b.y)) enemy(e);
  for (const e of foes)
    if (e.elite) eliteTag(e);
    else if (e.intro > 0) {
      const x = clamp(e.x, 52, W - 52),
        y = e.y < 145 ? e.y + 52 : e.y - 52;
      panelBox(x - 47, y - 13, 94, 26, "#201914ef");
      text(guideText[e.type][0], x, y, 16, white);
    }
  if (fox) paintKitsune();
  if (hero.thief) paintTanuki();
  drawHunt();
  paintGate();
  if (tailwind()) {
    ring(hero.x, hero.y, 77 + Math.sin(time * 9) * 5, "#007d68", 4);
    ring(hero.x, hero.y, 70, "#baffdf", 3);
  }
  if (!hero.special) warrior(hero);
  for (const s of shots) {
    if (s.hits) projectile(s);
    else {
      oval(c, "#9b286444", s.x, s.y, 15);
      oval(c, "#340923", s.x, s.y, 13);
      oval(c, "#ff168c", s.x, s.y, 9);
      oval(c, "#fffaeb", s.x, s.y, 5);
    }
  }
  for (const f of fx) if (f.kind !== "trail" && f.kind !== "step") paintFx(f);
  if (hero.special) paintHeroTechnique();
  else if (hero.focus) paintFocus();
  c.restore();
  hud();
  if (mode === "run") {
    artHud();
    strikeHud();
  }
}
const leaves = Array.from({ length: 25 }, () => [
  Math.random(),
  Math.random(),
  rnd(3, 10),
  rnd(0.7, 1.5),
]);
function menuArt() {
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, viewWidth, viewHeight);
  for (const [x, y, r, v] of leaves) {
    const t = (quietMotion.matches ? 0 : clock) * v,
      px =
        ((((x - t * 0.025 + 1) % 1) + 1) % 1) * viewWidth +
        30 * Math.sin(t + y * 50),
      py = ((y + t * 0.057) % 1) * viewHeight;
    c.globalAlpha = px < viewWidth * 0.45 ? 0.18 : 0.81;
    leaf(
      c,
      px,
      py,
      r * (0.75 + 0.25 * Math.sin(t * 3)),
      t * 1.6 + y * 23,
      "#ae200d",
    );
  }
  c.globalAlpha = 1;
}
let last = performance.now(),
  acc = 0;
function frame(now) {
  const elapsed = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  clock += elapsed;
  if (mode === "scene") {
    sceneFrame(elapsed);
  } else if (mode === "run") {
    acc += elapsed;
    while (acc >= 1 / 120 && mode === "run") {
      acc -= 1 / 120;
      step(1 / 120);
    }
    if (mode === "scene") drawScene();
    else draw();
  } else if (!$("main").hidden) {
    // Redraw the paper behind a dialog once. Animate only the open main menu.
    if (
      !document.body.classList.contains("loading") &&
      (redraw ||
        (mode === "menu" && !quietMotion.matches && clock - lastLeaf >= 1 / 30))
    ) {
      menuArt();
      lastLeaf = clock;
      redraw = false;
    }
  } else if (redraw) {
    draw();
    redraw = false;
  }
  if (mode === "roster") rosterMotion();
  if (mode === "compare") drawStudy(elapsed);
  if (mode === "wardrobe") paintOutfits();
  if (mode === "ending") paintEnding();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
