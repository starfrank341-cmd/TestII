"use strict";

function nextGoal() {
  const k = legacy.chosen,
    f = legacy.forge;
  if (!f.levels[0] && !stats.runs) {
    try {
      if (!localStorage.roninLesson)
        return [-1, "Урок · 3 шага", "Освой приёмы", startDrill];
    } catch {}
  }
  if (!f.levels[0])
    return [0, "Награда за первую волну", "Алый сюрикен", () => forgeScreen(0)];
  if (f.equipped[k][0] < 0)
    return [0, "Оружие получено", "Надеть сюрикен", () => forgeScreen(0)];
  if (!f.catches)
    return [-1, "Волна 2 · два рывка", "Поймай тануки", () => forgeScreen(5)];
  if (f.equipped[k][1] < 0)
    return [5, "Аксессуар получен", "Надеть бубенец", () => forgeScreen(5)];
  const port = regions.slice(mainlandCount).find((r) => !completedStop(r.id));
  if (port)
    return [
      port.id - 6,
      "Острова · " + port.title,
      gearItems[port.id - 6].name,
      () => islandMap(),
    ];
  if (!legacy.circuit?.[k])
    return [3, "Острова · серия боссов", "Три стража", circuitMenu];
  const slot = f.equipped[k].find((i) => canTemper(i));
  if (slot !== undefined)
    return [
      slot,
      "Доступна закалка",
      gearItems[slot].name,
      () => forgeScreen(slot),
    ];
  if (rankOf() < rankSteps.length)
    return [
      7,
      "Цель · уровень " + (rankOf() + 1),
      rankGifts[rankOf()],
      () => rankScreen(home),
    ];
  return [
    -1,
    "Встреч с тануки · " + f.catches,
    "Отметки · " + collected(k) + "/10",
    album,
  ];
}
function refreshMenu() {
  const k = legacy.chosen,
    f = legacy.forge,
    r = rankOf(),
    base = rankSteps[r - 1],
    target = rankSteps[r];
  $("#start span").textContent = legacy.hard
    ? "В поход · Буря"
    : checkpoint
      ? "Новый поход"
      : "В поход";
  $("#who").innerHTML = roster[k].name + " <b>Ур. " + r + "</b>";
  $("#pick .xpBar i").style.width =
    (target ? (100 * (f.xp - base)) / (target - base) : 100) + "%";
  $("#balance").textContent = legacy.jade;
  $("#islandTrip span").textContent = islandCount() + "/3";
  $("#pick").classList.toggle("champion", !!legacy.circuit?.[k]);
  const portrait = $("#portrait"),
    ctx = portrait.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, portrait.width, portrait.height);
  ctx.translate(72, 0);
  paintPortrait(ctx, k, 151, 9);
  const [i, tag, label, action] = nextGoal();
  const goal = $("#nextGoal");
  goal.innerHTML =
    (i < 0 ? '<i class="mascot"></i>' : itemIcon(i)) +
    `<span><small>${tag}</small>${label}</span><svg viewBox="0 0 24 24"><path d="M7 5L14 12L7 19"/></svg>`;
  goal.onclick = action;
  $("#gearMenu").classList.toggle(
    "waiting",
    !!f.levels[0] && f.equipped[k][0] < 0,
  );
}

function islandMap(back = home) {
  const cards = regions
    .slice(mainlandCount)
    .map(({ title, id, hint }) => {
      const g = id - 6,
        cleared = completedStop(id),
        open = unlocked(id);
      const x = (id - mainlandCount) * 50;
      return `<button data-port="${id}" class="portCard${open ? "" : " blocked"}" ${open ? "" : "disabled"}>
   <span class="vista" style="background-position:50% ${x}%">
    <i class="wardenArt" style="background-position:${x}% center"></i>
    <b>${cleared ? "✓ Пройдено" : open ? "Глава " + g : "Закрыто"}</b>
   </span>
   <span class="portName">${title}</span>
   <span class="portBoss">${encounters[id][0]}</span>
   <span class="portHint">${hint}</span>
   <span class="portPrize">${itemIcon(g)} ${gearItems[g].name} ${cleared ? "✓" : ""}</span>
   <span class="embark">${open ? "Отплыть ›" : "Пройди главу " + (g - 1)}</span>
  </button>`;
    })
    .join("");
  dialog(
    "islandMap",
    "Забытые острова",
    `<p>${roster[legacy.chosen].name} · 5 волн на остров. Победа открывает оружие всем героям.</p><div class="portList">${cards}</div>`,
    [],
    back,
  );
  const finish = document.createElement("button");
  finish.id = "toCircuit";
  finish.disabled = islandCount() !== 3;
  finish.textContent = finish.disabled
    ? "Открой серию «Три стража» · " + islandCount() + "/3 побед над боссами"
    : "Три стража · " +
      (legacy.circuit?.[legacy.chosen]
        ? raidTime(legacy.circuit[legacy.chosen])
        : "Бой с боссами подряд") +
      " ›";
  finish.onclick = circuitMenu;
  $("#panel .portList").after(finish);
  for (const btn of document.querySelectorAll("[data-port]"))
    btn.onclick = () => voyage(+btn.dataset.port);
}
function challenges() {
  const modes = [
    [
      "raid",
      "Ночной рейд",
      "110 секунд",
      "Зажги три фонаря и победи стража. Две сложности.",
      "Открыть рейд",
    ],
    [
      "daily",
      "Лунный дозор",
      "75 секунд",
      "Новая связка героя и эволюции каждый день.",
      legacy.days[today()]?.won ? "Снова в дозор" : "Награда · 5 ◆",
    ],
    [
      "dojo",
      "Тренировка",
      "10 боссов",
      "Выбери любого босса и изучи его атаки без риска.",
      "Выбрать босса",
    ],
  ];
  dialog(
    "challenges",
    "Испытания",
    `<p>Все начинают с готовым набором. Снаряжение и уровень здесь не действуют.</p><div class="portList">${modes.map(([id, title, sub, desc, cta]) => `<button class="trialCard" id="${id}"><i></i><b>${title}</b><strong>${sub}</strong><span>${desc}</span><span class="embark">${cta} ›</span></button>`).join("")}</div>`,
    [],
    home,
  );
  $("#raid").onclick = () => raidMenu();
  $("#daily").onclick = dailyMenu;
  $("#dojo").onclick = dojo;
}
$("#gearMenu").onclick = () =>
  forgeScreen(Math.max(0, legacy.forge.equipped[legacy.chosen][0]));
$("#islandTrip").onclick = () => islandMap();
$("#modes").onclick = challenges;
$("#mapMenu").onclick = album;
refreshMenu();
