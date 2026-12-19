"use strict";

// Hero techniques share one cooldown. They are independent of passive attacks.
const arts = [
  [
    "Багряная луна",
    "Удар вокруг героя на 16 урона. Пробивает щиты и убирает вражеские снаряды поблизости.",
    "#af2217",
  ],
  [
    "Звёздный дождь",
    "Три кольца по 12 сквозных сфер. Каждая цель получает до 6 урона от кольца.",
    "#007c85",
  ],
  [
    "Грозовой шаг",
    "Молния сразу и после рывков в течение 5 с. Пробивает щиты до трёх целей, 10–20 урона. Рывок каждые 0,65 с.",
    "#673696",
  ],
];
const charms = [
  ["風", "Перо ветра", "Скорость бега +12%.", 6],
  [
    "月",
    "Лунная нить",
    "Особый приём восстанавливается на 3 секунды быстрее.",
    10,
  ],
  [
    "火",
    "Печать феникса",
    "Один раз за забег переживи смертельный удар с двумя жизнями.",
    16,
  ],
  [
    "狐",
    "Маска лисы",
    "Кицунэ приходит после двух печатей. Третья больше не нужна.",
    12,
  ],
];
legacy.charms = legacy.charms ?? [];
legacy.equipped = legacy.equipped ?? -1;
legacy.days = legacy.days ?? {};
function workshop() {
  dialog(
    "workshop",
    "Талисманы",
    '<p class="jade">Нефрит ◆ ' +
      legacy.jade +
      "</p><p>Один талисман на забег. Покупки остаются навсегда. Выбор действует со следующего старта.</p>",
    charms.map(([icon, name, desc, price], i) => {
      const own = legacy.charms.includes(i),
        on = legacy.equipped === i;
      const action = on
        ? "Снять"
        : own
          ? "Надеть"
          : "Купить и надеть · " + price + " ◆";
      return [
        "<i>" +
          icon +
          "</i><span><b>" +
          name +
          "</b><small>" +
          desc +
          '</small><small class="jade">' +
          action +
          "</small></span>",
        () => {
          if (!own) {
            if (price > legacy.jade) return;
            legacy.jade -= price;
            legacy.charms.push(i);
            chime();
          }
          legacy.equipped = on ? -1 : i;
          saveLegacy();
          workshop();
        },
        "choice charm" + (on ? " selected" : ""),
      ];
    }),
    home,
  );
  document
    .querySelectorAll(".charm")
    .forEach(
      (el, i) =>
        (el.disabled =
          !legacy.charms.includes(i) && legacy.jade < charms[i][3]),
    );
}
$("#shop").onclick = workshop;
function technique(charged = false) {
  if (!drillAllows(2)) return;
  if (mode !== "run" || hero.hp <= 0 || hero.special || hero.recharge > 0)
    return;
  const h = hero;
  if (h.drill) drillAttempt(charged);
  h.moves[charged ? 3 : 2]++;
  h.swing = 0.28;
  h.flourish = flourishDuration[h.kind];
  h.recharge =
    (h.charm === 1 ? 15 : 18) * (hasRelic(4) ? 0.8 : 1) * (h.pact.art || 1);
  if (hasRelic(6) && !h.bloom) {
    h.hp = Math.min(h.max, h.hp + 1);
    h.bloom = true;
  }
  chime();
  if (charged) h.recharge *= 1.25;
  announce((charged ? specials : arts)[h.kind][0]);
  progressTask("art");
  if (h.star) {
    for (const e of foes
      .filter((e) => e.hp > 0)
      .sort((a, b) => dist(a, h) - dist(b, h))
      .slice(0, 6)) {
      effect("starlight", e.x, e.y, 0.32);
      hurt(e, 5, 120, true);
    }
  }
  if (charged) return startSpecial(h);
  releaseArtPower(h);
}
function releaseArtPower(h) {
  if (h.kind === 0) {
    effect("moonCut", h.x, h.y, 0.59);
    shots = shots.filter((s) => s.hits || dist(h, s) > 290);
    for (const e of foes) if (dist(h, e) < 290 + e.r) hurt(e, 16, 420, true);
    shake = 7;
  } else if (h.kind === 1) {
    effect("constellation", h.x, h.y, 0.85);
    h.rings = 3;
    h.ringIn = 0;
  } else {
    effect("tempest", h.x, h.y, 0.54);
    h.thunder = 5;
    lightning(h);
    h.cd = 0;
    burst(h.x, h.y, "#a257ff", 24);
  }
}
function tickArt(dt) {
  const h = hero;
  h.recharge = Math.max(0, h.recharge - dt);
  h.thunder = Math.max(0, h.thunder - dt);
  if (h.rings > 0 && (h.ringIn -= dt) <= 0) {
    const hits = new Set();
    for (let i = 0; i < 12; i++) {
      const a = ((i + h.rings / 3) * TAU) / 12;
      shots.push({
        x: h.x,
        y: h.y,
        vx: 540 * Math.cos(a),
        vy: 540 * Math.sin(a),
        hits,
        spirit: true,
        star: true,
        power: 6,
      });
    }
    h.rings--;
    h.ringIn = 0.32;
    tone(440 + h.rings * 110, 880, 0.25, 0.045);
  }
}
const artButton = $("#technique");
artButton.onpointerdown = (e) => {
  e.preventDefault();
  if (beginArt(e.pointerId)) artButton.setPointerCapture(e.pointerId);
};
artButton.onpointerup = (e) => {
  e.preventDefault();
  releaseArt(e.pointerId);
};
artButton.onpointercancel = artButton.onlostpointercapture = (e) => {
  if (hero?.focus?.source === e.pointerId) hero.focus = null;
};
artButton.oncontextmenu = (e) => e.preventDefault();
artButton.onclick = (e) => {
  if (e.detail === 0 && !e.pointerType && !hero.focus) technique();
};
addEventListener("keyup", (e) => {
  if (e.code === "KeyE") releaseArt("key");
});
function placeArt() {
  const x = parseFloat(boost.style.left) + 42,
    y = parseFloat(boost.style.top) + 42;
  const dy = y > 205 || y + 122 > viewHeight ? -84 : 84;
  artButton.style.left = clamp(x - 32, 5, viewWidth - 69) + "px";
  artButton.style.top = clamp(y + dy - 32, 6, viewHeight - 70) + "px";
}
function artHud() {
  const h = hero,
    wait = Math.ceil(h.recharge),
    [name, , color] = arts[h.kind];
  const holding = h.focus,
    full = holding?.age >= chargeTime;
  const value = wait
    ? wait + " с"
    : full
      ? "Отпусти"
      : holding
        ? "Заряд"
        : "Держи для заряда";
  if (touch) {
    const label = wait
      ? String(wait)
      : full
        ? "Пуск"
        : holding
          ? "Заряд"
          : "Приём";
    if (artButton.textContent !== label) artButton.textContent = label;
    artButton.style.setProperty(
      "--art",
      wait ? "#352825" : full ? "#008266" : color,
    );
    artButton.ariaLabel = name + " · " + value;
  } else {
    keyStrip(W - 251, "E", full ? specials[h.kind][0] : name, value, !wait);
  }
  if (h.thunder > 0) thunderAura(h);
}
function today() {
  const date = new Date();
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}
function dailyInfo(day) {
  return { kind: day % 3, path: paths[2 + (day % 4)] };
}
function dailyMenu() {
  const day = today(),
    { kind, path } = dailyInfo(day);
  const saved = legacy.days[day];
  dialog(
    "daily",
    "Лунный дозор",
    '<div class="night"><b>' +
      roster[kind].name +
      " · " +
      path.name +
      "</b></div><p>Продержись 75 секунд. Через 25 секунд начнут падать осколки льда, а через 50 появится стена.</p><p>" +
      describeEffect(path.desc, kind) +
      "</p><p><b>" +
      arts[kind][0] +
      "</b> · " +
      arts[kind][1] +
      '</p><p>Герой дня доступен всем. Талисманы отключены.</p><p class="jade">' +
      (saved?.won ? "Награда получена" : "Первая победа сегодня · +5 ◆") +
      "<br>Рекорд дня · " +
      (saved?.score || 0) +
      "</p>",
    [["В дозор", startDaily, "primary"]],
    home,
  );
}
function startDaily() {
  const day = today(),
    { kind, path } = dailyInfo(day);
  resetRun(kind);
  hero.day = day;
  hero.charm = -1;
  hero.skills = [...path.pair];
  for (const skill of hero.skills) skillRegistry.get(skill)();
  wave = 2;
  nextWave();
}
function endDaily(win) {
  const day = hero.day;
  const last = legacy.days[day] || { score: 0, won: false };
  const bonus = win && !last.won ? 5 : 0;
  const record = Math.max(last.score, score);
  legacy.jade += bonus;
  if (bonus) earnXp(20);
  legacy.days[day] = { score: record, won: win || last.won };
  saveLegacy();
  if (win) chime();
  dialog(
    "result",
    win ? "Дозор окончен" : "Дозор прерван",
    "<p>" +
      roster[hero.kind].name +
      " · " +
      fmt(time) +
      " · " +
      score +
      " очков</p><p>Рекорд дня · " +
      record +
      '</p><p class="jade">' +
      (bonus
        ? "Первая победа · +5 ◆ · +20 опыта"
        : win
          ? "Награда уже получена"
          : "Попытки не ограничены") +
      "</p>",
    [
      ["Ещё попытка", startDaily, "primary"],
      ["В меню", home],
    ],
  );
}
function dailyTick() {
  if (!hero.day) return;
  const phase = Math.floor(time / 25);
  if (phase === hero.phase) return;
  hero.phase = phase;
  if (phase === 1) {
    strikeIn = 1.3;
    announce("Ледопад · Выйди из синих кругов");
  }
  if (phase === 2) {
    gateIn = 0.5;
    announce("Последний рубеж · Ищи просвет");
  }
}
placeArt();

// Portable saves contain only game data. Read and validate before asking to replace anything.
function snapshot() {
  return {
    format: "ronin-3",
    legacy,
    stats,
    records,
    checkpoint: checkpoint ?? null,
  };
}
function validSave(save) {
  const count = (v) => Number.isSafeInteger(v) && v >= 0;
  const heroId = (i) => count(i) && i < roster.length;
  const l = save?.legacy,
    cp = save?.checkpoint;
  if (
    save?.format !== "ronin-3" ||
    !l ||
    !validRaids(l.raids) ||
    !validForge(l.forge) ||
    !validCircuit(l.circuit) ||
    (l.stamps !== undefined &&
      (!Array.isArray(l.stamps) ||
        l.stamps.length !== 3 ||
        !l.stamps.every((n) => count(n) && n < 1 << regions.length))) ||
    !validUnlocks(l) ||
    !count(l.unlockedThrough ?? 0) ||
    (l.unlockedThrough ?? 0) >= mainlandCount ||
    !count(l.seven ?? 0) ||
    (l.seven ?? 0) > 127 ||
    !count(l.trials ?? 0) ||
    (l.trials ?? 0) > 7 ||
    (l.firstSun !== undefined && ![1, 2].includes(l.firstSun)) ||
    (l.firstSun === 2 && l.looks & 1) ||
    !count(l.looks ?? 0) ||
    (l.looks ?? 0) > 7 ||
    (l.looks ?? 0) & ~(l.trials ?? 0) ||
    !validGear(l, l.seven ?? 0) ||
    !validTrail(l) ||
    !count(l.jade) ||
    !Array.isArray(l.owned) ||
    !l.owned.every(heroId) ||
    !l.owned.includes(0) ||
    !l.owned.includes(l.chosen)
  )
    return false;
  if (
    !Array.isArray(l.charms) ||
    !l.charms.every((i) => count(i) && i < charms.length) ||
    !(l.equipped === -1 || l.charms.includes(l.equipped))
  )
    return false;
  if (
    !l.days ||
    Array.isArray(l.days) ||
    typeof l.days !== "object" ||
    !Object.entries(l.days).every(
      ([day, r]) =>
        /^\d+$/.test(day) && count(r?.score) && typeof r.won === "boolean",
    )
  )
    return false;
  if (![save.stats?.runs, save.stats?.wins, save.stats?.boss].every(count))
    return false;
  if (
    !Array.isArray(save.records) ||
    save.records.length > 8 ||
    !save.records.every(
      (r) =>
        [r?.score, r?.wave, r?.best].every(count) &&
        Number.isFinite(r.time) &&
        r.time >= 0,
    )
  )
    return false;
  if (cp === null) return true;
  return (
    cp &&
    validGear(cp, l.seven ?? 0) &&
    validKit(cp.kit, l.forge) &&
    typeof cp.id === "string" &&
    count(cp.origin ?? 0) &&
    (cp.origin ?? 0) < regions.length &&
    heroId(cp.kind ?? 0) &&
    [cp.charge, cp.score, cp.best, cp.kills, cp.cleared].every(count) &&
    cp.cleared > 0 &&
    Number.isFinite(cp.time) &&
    cp.time >= 0 &&
    count(cp.dashCount ?? 0) &&
    (cp.moves === undefined || validMoves(cp.moves)) &&
    count(cp.longest ?? 0) &&
    Number.isFinite(cp.recharge ?? 0) &&
    [...l.charms, -1].includes(cp.charm ?? -1) &&
    Array.isArray(cp.skills) &&
    cp.skills.length === 4 * cp.cleared &&
    validBranches(cp) &&
    cp.skills.every((n) => skillRegistry.has(n))
  );
}
function restore(save) {
  if (!validSave(save)) return false;
  const changes = {
    ronin1: JSON.stringify(save.records),
    roninStats: JSON.stringify(save.stats),
    roninLegacy: JSON.stringify(save.legacy),
    roninCheckpoint: JSON.stringify(save.checkpoint),
  };
  const original = {};
  try {
    for (const [key, value] of Object.entries(changes)) {
      original[key] = localStorage.getItem(key);
      localStorage.setItem(key, value);
    }
  } catch {
    try {
      for (const [k, v] of Object.entries(original))
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
    } catch {}
    return false;
  }
  ({ legacy, records, stats, checkpoint } = save);
  saveLegacy();
  updateContinue();
  return true;
}
function reviewSave(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {}
  if (!validSave(data)) {
    $("#transferNote").textContent =
      "Файл не распознан. Текущий прогресс сохранён.";
    return;
  }
  dialog(
    "profile",
    "Замена прогресса",
    "<p>В файле " +
      data.legacy.jade +
      " ◆, героев " +
      data.legacy.owned.length +
      ", уровень " +
      rankAt(data.legacy.forge?.xp || 0) +
      ", предметов " +
      (data.legacy.forge?.levels.filter(Boolean).length || 0) +
      ", забегов " +
      data.stats.runs +
      '.</p><p>Текущие покупки, рекорды и сохранённый забег будут заменены. Сначала сохрани копию, если они тебе нужны.</p><p id="transferNote"></p>',
    [
      ["Отмена", profile],
      [
        "Заменить прогресс",
        () => {
          if (restore(data)) home();
          else
            $("#transferNote").textContent =
              "Не удалось записать данные в этом браузере.";
        },
      ],
    ],
    profile,
  );
}
function profile() {
  dialog(
    "profile",
    "Перенос",
    '<p>Сохрани файл с героями, уровнем, снаряжением, нефритом, талисманами, рекордами и отложенным забегом. В новой версии открой это меню и загрузи файл.</p><input hidden type="file" id="file" accept=".json,application/json"><p id="transferNote" role="status"></p>',
    [
      [
        "Скачать копию",
        () => {
          exportJson(
            "ronin-" + new Date().toISOString().slice(0, 10) + ".json",
            snapshot(),
          );
        },
        "primary",
      ],
      [
        "Загрузить копию",
        () =>
          nativeGame ? window.prompt("ronin:import", "") : $("#file").click(),
      ],
    ],
    home,
  );
  const input = $("#file");
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 2e6) throw Error();
      const raw = await file.text();
      if (input.isConnected) reviewSave(raw);
    } catch {
      if (input.isConnected)
        $("#transferNote").textContent = "Не удалось прочитать файл.";
    }
    input.value = "";
  };
}
$("#profile").onclick = profile;
