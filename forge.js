"use strict";
// Experience and item upgrades belong to the profile. A run uses a frozen
// copy of just the selected weapon, accessory and effects of the earned rank.
const rankSteps = [0, 10, 35, 70, 120, 190, 275, 385, 525, 700];
const rankGifts = [
  "Путь ученика",
  "Алый сюрикен",
  "Настой травника",
  "Закалка вещей до II",
  "Плащ тумана",
  "В начале каждой волны +1 искра",
  "Нефритовые чётки",
  "Закалка вещей до III",
  "Тануки приходит и на 4-й волне",
  "Две замены усилений за главу",
];
const gearItems = [
  {
    name: "Алый сюрикен",
    level: 2,
    effect: (n) =>
      `После рывка бросает звезду в ближайшего врага в радиусе 380. Урон · ${n + 1}.`,
  },
  {
    name: "Веер бури",
    boss: 7,
    effect: (n) =>
      `Быстрый ручной удар выпускает два лезвия ветра. По ${n + 1} урона каждой цели за залп.`,
  },
  {
    name: "Молот граней",
    boss: 8,
    effect: (n) =>
      `Каждый третий ручной удар пробивает щиты и наносит ${2 + 2 * n} урона в круге вокруг тебя.`,
  },
  {
    name: "Клинок солнца",
    boss: 9,
    effect: (n) =>
      `Бонус к ручному удару сразу после рывка растёт с +2 до +${n + 3}.`,
  },
  {
    name: "Настой травника",
    level: 3,
    effect: (n) =>
      `Когда останется 1–2 жизни, вернёт ${n === 1 ? "1 жизнь" : n + " жизни"}. Один раз за главу.`,
  },
  {
    name: "Золотой бубенец",
    catch: true,
    effect: (n) =>
      `Каждый ${[0, 7, 5, 3][n]}-й враг, оставивший искру, даёт ещё одну прямо в запас.`,
  },
  {
    name: "Плащ тумана",
    level: 5,
    effect: (n) =>
      `В конце рывка рассеивает вражеские снаряды в радиусе ${50 + 45 * n}.`,
  },
  {
    name: "Нефритовые чётки",
    level: 7,
    effect: (n) =>
      `Заряженный ручной удар сокращает ожидание особого приёма на ${["", "0,5", "0,8", "1,2"][n]} с.`,
  },
];
const gradeNames = ["", "I", "II", "III"];
const gradeCosts = [0, 4, 9];
function rankAt(xp) {
  return rankSteps.filter((mark) => xp >= mark).length;
}
function rankOf() {
  return rankAt(legacy.forge.xp);
}
function emptyForge() {
  return {
    xp: 0,
    catches: 0,
    levels: gearItems.map(() => 0),
    equipped: [
      [-1, -1],
      [-1, -1],
      [-1, -1],
    ],
  };
}
function allowedItem(i, slot) {
  return (
    Number.isInteger(i) &&
    (i === -1 || (i >= 0 && i < gearItems.length && Math.floor(i / 4) === slot))
  );
}
function validForge(f) {
  if (f === undefined) return true;
  return (
    !!f &&
    [f.xp, f.catches].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    Array.isArray(f.levels) &&
    f.levels.length === gearItems.length &&
    f.levels.every((t) => Number.isInteger(t) && t >= 0 && t <= 3) &&
    Array.isArray(f.equipped) &&
    f.equipped.length === 3 &&
    f.equipped.every(
      (slots) =>
        Array.isArray(slots) &&
        slots.length === 2 &&
        slots.every(
          (i, slot) => allowedItem(i, slot) && (i === -1 || f.levels[i] > 0),
        ),
    )
  );
}
// A backup may predate equipment. When present, a bought upgrade must
// have both its item unlock and the required mastery rank.
function validUnlocks(profile) {
  const f = profile.forge;
  if (!f) return true;
  const rank = rankAt(f.xp);
  return f.levels.every((grade, i) => {
    if (!grade) return true;
    if ((grade - 1) * 4 > rank) return false;
    const g = gearItems[i];
    return g.level
      ? rank >= g.level
      : g.catch
        ? f.catches > 0
        : profile.stamps?.some((bits) => bits & (1 << g.boss));
  });
}
function validKit(kit, f) {
  if (kit === undefined) return true;
  return (
    !!kit &&
    Number.isInteger(kit.rank) &&
    kit.rank >= 1 &&
    kit.rank <= rankSteps.length &&
    kit.rank <= rankAt(f?.xp || 0) &&
    Array.isArray(kit.slots) &&
    kit.slots.length === 2 &&
    kit.slots.every(
      (o, slot) =>
        o &&
        allowedItem(o.id, slot) &&
        Number.isInteger(o.grade) &&
        (o.id === -1
          ? o.grade === 0
          : o.grade > 0 &&
            (o.grade - 1) * 4 <= kit.rank &&
            o.grade <= (f?.levels[o.id] || 0)),
    )
  );
}
function syncForge() {
  if (!legacy.forge || !validForge(legacy.forge)) legacy.forge = emptyForge();
  const f = legacy.forge;
  gearItems.forEach((g, i) => {
    if (f.levels[i]) return;
    if (
      g.level <= rankOf() ||
      (g.boss && completedStop(g.boss)) ||
      (g.catch && f.catches)
    )
      f.levels[i] = 1;
  });
}
function earnXp(amount) {
  const before = rankOf();
  legacy.forge.xp = Math.min(Number.MAX_SAFE_INTEGER, legacy.forge.xp + amount);
  if (hero) hero.earnedXp = (hero.earnedXp || 0) + amount;
  syncForge();
  const rank = rankOf();
  return (
    `+${amount} опыта` +
    (rank > before
      ? ` · Ур. ${rank}` +
        (gearItems.some((g) => g.level === rank)
          ? ""
          : " · " + rankGifts[rank - 1])
      : "")
  );
}
function lootLine() {
  const ids = gearItems
    .map((_, i) => i)
    .filter((i) => hero.previousItems?.[i] === 0 && legacy.forge.levels[i] > 0);
  if (!ids.length) return "";
  return (
    '<div class="lootLine">' +
    ids.map((i) => "<b>" + itemIcon(i) + gearItems[i].name + "</b>").join("") +
    "<span>В меню → Снаряжение</span></div>"
  );
}
function makeKit(kind) {
  const f = legacy.forge;
  return {
    rank: rankOf(),
    slots: f.equipped[kind].map((id) => ({ id, grade: f.levels[id] || 0 })),
  };
}
function gearRank(id, h = hero) {
  if (!h?.kit || (!campaign(h) && !h.circuit)) return 0;
  const slot = h.kit.slots[id < 4 ? 0 : 1];
  return slot.id === id ? slot.grade : 0;
}
function kitSummary() {
  if ((!campaign() && !hero.circuit) || !hero.kit) return "";
  const names = hero.kit.slots
    .filter((o) => o.id >= 0)
    .map((o) => gearItems[o.id].name + " " + gradeNames[o.grade]);
  return names.length ? names.join(" · ") + "<br>" : "";
}
function comboBonus(h) {
  const n = gearRank(3, h);
  return n ? n + 3 : 2;
}
function gearShot(h, a, grade, item, hits) {
  shots.push({
    x: h.x,
    y: h.y,
    vx: 740 * Math.cos(a),
    vy: 740 * Math.sin(a),
    item,
    hits,
    power: grade + 1,
    manualRange: item ? 320 : 380,
  });
}
function gearDash(h) {
  const star = gearRank(0, h),
    mist = gearRank(6, h);
  if (star) {
    const best = closestStrikeTarget(
      h,
      foes.filter((e) => e.hp > 0),
    );
    if (best && dist(h, best) <= 380)
      gearShot(h, aim(h, best), star, 0, new Set());
  }
  if (mist) {
    const radius = 50 + 45 * mist;
    shots = shots.filter((s) => s.hits || dist(s, h) > radius);
    effect("nova", h.x, h.y, 0.32, { r: radius, mist: true });
  }
}
function gearStrike(h, a, charged) {
  const fan = gearRank(1, h),
    hammer = gearRank(2, h),
    beads = gearRank(7, h);
  if (fan && !charged) {
    const hits = new Set();
    for (const d of [-0.57, 0.57]) gearShot(h, a + d, fan, 1, hits);
  }
  if (hammer && (h.hammerHits = (h.hammerHits || 0) + 1) >= 3) {
    h.hammerHits = 0;
    effect("nova", h.x, h.y, 0.33, { r: 155, hammer: true });
    tone(155, 40, 0.22, 0.07);
    for (const e of foes)
      if (dist(e, h) <= 155 + e.r) hurt(e, 2 + 2 * hammer, 150, true);
  }
  if (beads && charged && h.recharge > 0) {
    h.recharge = Math.max(0, h.recharge - [0, 0.5, 0.8, 1.2][beads]);
    burst(h.x, h.y, "#16b492", 6);
  }
}
function gearHit(h) {
  const n = gearRank(4, h);
  if (n && h.hp <= 2 && h.hp > 0 && !h.drank) {
    h.drank = true;
    const amount = Math.min(n, h.max - h.hp);
    h.hp += amount;
    burst(h.x, h.y, "#00A077", 12);
    label(h.x, h.y - 87, "Настой · +" + amount, "#00674f");
    chime();
  }
}
function bellKill(h) {
  const bell = gearRank(5, h);
  if (!bell) return;
  if ((h.bellCount = (h.bellCount || 0) + 1) >= [0, 7, 5, 3][bell]) {
    h.bellCount = 0;
    gainSparks(1);
    burst(h.x, h.y, "#ed9e18", 4);
  }
}
function paintGearShot(s) {
  if (s.item === 0) {
    const image = $("#gear");
    if (!quietMotion.matches) c.rotate(time * 21);
    if (image.naturalWidth)
      c.drawImage(
        image,
        0,
        0,
        image.naturalWidth / 4,
        image.naturalHeight / 2,
        -21,
        -21,
        42,
        42,
      );
  } else {
    for (const [color, width] of [
      ["#18576f", 12],
      ["#99f7ff", 8],
      ["#fffbee", 3],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(-24, 0, 32, -1, 1);
      c.stroke();
    }
  }
}
function rankMeter() {
  const f = legacy.forge,
    rank = rankOf(),
    goal = rankSteps[rank],
    base = rankSteps[rank - 1];
  const fraction = goal ? (f.xp - base) / (goal - base) : 1;
  return `<span class="rankLine">Ур. ${rank} <span>${goal ? f.xp + " / " + goal + " опыта" : "Мастер"}</span></span><i class="xpBar"><i style="width:${100 * fraction}%"></i></i>`;
}
function itemIcon(i) {
  return `<i aria-hidden="true" class="itemArt" style="background-position:${((i % 4) * 100) / 3}% ${i < 4 ? 0 : 100}%"></i>`;
}
function unlockHint(g) {
  if (g.boss) return "Победи босса локации «" + regions[g.boss].title + "»";
  if (g.catch)
    return "Поймай тануки на второй волне. Дважды пройди сквозь него рывком.";
  return (
    "Достигни уровня " + g.level + " · " + rankSteps[g.level - 1] + " опыта"
  );
}
function canTemper(id) {
  const t = legacy.forge.levels[id];
  return t > 0 && t < 3 && rankOf() >= t * 4 && legacy.jade >= gradeCosts[t];
}
function temper(id) {
  if (!canTemper(id)) return false;
  legacy.jade -= gradeCosts[legacy.forge.levels[id]++];
  saveLegacy();
  chime();
  return true;
}
function forgeScreen(selected = 0) {
  const f = legacy.forge,
    k = legacy.chosen,
    slots = f.equipped[k],
    g = gearItems[selected],
    t = f.levels[selected];
  const on = slots.includes(selected),
    slot = selected < 4 ? 0 : 1;
  const buttons = gearItems.map(
    (item, i) =>
      `<button class="gearSlot${i === selected ? " chosen" : ""}${!f.levels[i] ? " locked" : ""}" data-gear="${i}" aria-label="${item.name}" aria-pressed="${selected === i}">${itemIcon(i)}<strong>${f.levels[i] ? gradeNames[f.levels[i]] : ""}</strong>${slots.includes(i) ? "<span>✓</span>" : !f.levels[i] ? '<span class="padlock"></span>' : ""}</button>`,
  );
  const bag = `<div class="bag"><div class="gearLabels"><b>Оружие</b>${gearItems[slots[0]]?.name || "Выбери одно"}</div><div>${buttons.slice(0, 4).join("")}</div><div class="gearLabels"><b>Аксессуар</b>${gearItems[slots[1]]?.name || "Выбери один"}</div><div>${buttons.slice(4).join("")}</div></div>`;
  const detail = `<div class="itemInfo"><div>${itemIcon(selected)}<h3>${g.name} ${gradeNames[t]}</h3></div><p>${g.effect(t || 1)}</p>${
    t
      ? `<div class="gearActions"><button id="equipGear" class="${on ? "" : "primary"}">${on ? "Снять" : slots[slot] >= 0 ? "Заменить" : "Надеть"}</button>${t === 3 ? "<b>Высший ранг</b>" : `<button id="temper" ${canTemper(selected) ? "" : "disabled"}>Закалить · ${gradeCosts[t]} ◆</button>`}</div>${t < 3 ? `<small>${rankOf() < t * 4 ? "С уровня " + t * 4 + " · " : ""}${gradeNames[t + 1]} · ${g.effect(t + 1)}</small>` : ""}`
      : `<strong>${unlockHint(g)}</strong>${g.boss ? '<button id="toIslands">К островам</button>' : ""}`
  }</div>`;
  dialog(
    "forge",
    "Снаряжение",
    `<div class="forgeTop"><b>${roster[k].name} · ${legacy.jade} ◆</b><button id="rankPath">${rankMeter()}</button></div><div class="forgeBody">${bag}${detail}</div><small class="equipNote">Отдельный набор для каждого героя. Изменения действуют с нового забега в походе и на островах.</small>`,
    [],
    home,
  );
  for (const b of document.querySelectorAll("[data-gear]"))
    b.onclick = () => forgeScreen(+b.dataset.gear);
  $("#rankPath").onclick = () => rankScreen(() => forgeScreen(selected));
  if ($("#equipGear"))
    $("#equipGear").onclick = () => {
      slots[slot] = on ? -1 : selected;
      saveLegacy();
      tone(560, 960, 0.16);
      forgeScreen(selected);
    };
  if ($("#temper"))
    $("#temper").onclick = () => {
      if (temper(selected)) forgeScreen(selected);
    };
  if ($("#toIslands"))
    $("#toIslands").onclick = () => islandMap(() => forgeScreen(selected));
}
function rankScreen(back) {
  const rank = rankOf();
  const rows = rankGifts.map(
    (gift, i) =>
      `<div class="${i === rank ? "nextGift" : i < rank ? "earnedGift" : ""}"><b>${i + 1}</b><span>${gift}</span><small>${i < rank ? "✓" : rankSteps[i] + " оп."}</small></div>`,
  );
  dialog(
    "ranks",
    "Путь мастера",
    `<div class="rankIntro">${rankMeter()}</div><div class="rankTable">${rows.join("")}</div><p>Опыт общий для трёх героев. Волна даёт 10, босс 24, поручение 6, тануки 5. Первая победа в рейде даёт 15, в дозоре за день 20, в серии стражей 30.</p>`,
    [],
    back,
  );
}

// Optional encounter. Crossing a trail twice in one long dash never counts
// as two catches. The first catch refunds the dash so players can turn around.
function tickTanuki(dt, rushing, x, y) {
  const h = hero;
  if (!campaign(h) || !(wave === 2 || (wave === 4 && h.kit?.rank >= 9))) return;
  if (!h.chaseDone && remaining <= duration() - 4 && remaining > 8) {
    h.chaseDone = true;
    const dir = h.x < W / 2 ? 1 : -1;
    h.thief = {
      x: clamp(h.x + dir * 235, 80, W - 80),
      y: clamp(h.y - 55, 180, H - 125),
      r: 26,
      face: -dir,
      left: 14,
      born: time,
      wait: 1.55,
      dashes: 0,
      last: -1,
      turn: 0,
    };
    announce("Тануки · пройди сквозь него рывком дважды");
    tone(650, 900, 0.16, 0.045);
    tone(950, 1250, 0.19, 0.04, "sine", 0.14);
  }
  const t = h.thief;
  if (!t) return;
  t.left -= dt;
  if (t.left <= 0) {
    burst(t.x, t.y, "#d6921b");
    h.thief = null;
    return;
  }
  t.wait -= dt;
  if (t.wait <= 0) {
    if ((t.turn -= dt) <= 0 || Math.hypot(t.tx - t.x, t.ty - t.y) < 25) {
      t.turn = rnd(1.35, 2.25);
      t.tx = clamp(
        t.x +
          (t.x > W * 0.65
            ? -1
            : t.x < W * 0.35
              ? 1
              : Math.sign(t.x - h.x) || 1) *
            rnd(165, 355),
        90,
        W - 90,
      );
      t.ty = clamp(
        t.y + (t.y > H * 0.55 ? -1 : 1) * rnd(75, 220),
        172,
        H - 112,
      );
    }
    t.face = t.tx > t.x ? 1 : -1;
    const a = Math.atan2(t.ty - t.y, t.tx - t.x),
      speed = t.dashes ? 164 : 118;
    t.x += Math.cos(a) * speed * dt;
    t.y += Math.sin(a) * speed * dt;
  }
  if (!rushing || t.last === h.dashCount || !crossesDash(t, x, y, h)) return;
  t.last = h.dashCount;
  burst(t.x, t.y, "#efab16", 10);
  if (++t.dashes === 1) {
    h.cd = 0;
    t.wait = 0;
    t.turn = 0;
    tone(720, 1260, 0.2);
    label(t.x, t.y - 75, "Ещё рывок!", "#784004");
    return;
  }
  h.thief = null;
  legacy.forge.catches = Math.min(
    Number.MAX_SAFE_INTEGER,
    legacy.forge.catches + 1,
  );
  legacy.jade += 3;
  earnXp(5);
  saveLegacy();
  chime();
  effect("starlight", t.x, t.y, 0.5, {});
  // Keep the reward on the task strip even if an ability or a group of
  // enemies takes over the bottom tutorial text on the same frame.
  if (notice?.startsWith("Тануки")) noticeTime = 0;
  h.catchUntil = time + 2.6;
}
function paintTanuki() {
  const t = hero.thief,
    img = $("#tanuki"),
    w = img.naturalWidth / 3;
  if (!w) return;
  const moving = t.wait <= 0 && !quietMotion.matches;
  const frame = moving ? 1 + (Math.floor(time * 9) % 2) : 0;
  c.save();
  c.translate(t.x, t.y);
  oval(c, "#512b1155", 0, 28, 30, 7);
  ring(0, 0, 40, "#47201c", 7);
  ring(
    0,
    0,
    40,
    t.left < 3 ? "#ff7848" : "#ffd34d",
    4,
    -TAU / 4,
    (TAU * t.left) / 14,
  );
  c.save();
  c.scale(t.face, 1);
  c.drawImage(
    img,
    frame * w,
    0,
    w,
    img.naturalHeight,
    -39,
    -41 + (moving ? Math.sin(time * 28) * 3 : 0),
    78,
    78,
  );
  c.restore();
  panelBox(-34, -68, 68, 24, "#392212ee");
  text("» " + t.dashes + "/2", 0, -55, 19, "#ffdf78");
  c.restore();
}
