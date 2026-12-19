"use strict";

// Use the real dash, shield, charge timers and specials in a stationary practice room.
function startDrill() {
  resetRun();
  hero.practice = true;
  hero.charm = hero.relic = -1;
  hero.drill = { phase: 0 };
  nextWave();
  seals = [];
  banner = 0;
  drillTargets(0);
}
function drillTargets(phase, retry = false) {
  const h = hero,
    x = W / 2,
    y = H * 0.56;
  h.drill = { phase, retry };
  h.lesson = null;
  Object.assign(h, {
    x: x - (phase === 2 ? 0 : 115),
    y,
    dx: 1,
    dy: 0,
    face: 1,
    cd: 0,
    inv: 0,
    attack: Infinity,
    orb: Infinity,
    recharge: 0,
    strikeCD: 0,
    strikeCombo: 0,
    slow: 0,
    charge: 0,
  });
  shots = [];
  foes = [];
  drops = [];
  fx = [];
  noticeTime = 0;
  if (phase === 0) {
    for (const d of [80, 150, 220]) spawn("wisp", h.x + d, y);
    h.lesson = { target: foes[1], until: Infinity };
  } else if (phase === 1) {
    spawn("guard", x + 80, y);
    h.drill.guard = foes[0];
  } else {
    for (let i = 0; i < 6; i++)
      spawn(
        "wisp",
        x + 180 * Math.cos((TAU * i) / 6),
        y + 142 * Math.sin((TAU * i) / 6),
      );
  }
  document.body.dataset.drill = phase;
}
function drillAllows(phase) {
  return !hero?.drill || (hero.drill.phase === phase && !hero.drill.wait);
}
function drillAttempt(ok) {
  const d = hero.drill;
  d.ok = ok;
  d.wait = ok ? 1.15 : 0.72;
  if (ok) chime();
}
function tickDrill(dt) {
  const h = hero,
    d = h.drill;
  noticeTime = 0;
  if (d.wait) {
    d.wait -= dt;
    if (d.wait > 0) return;
    if (!d.ok) return drillTargets(d.phase, true);
    if (d.phase < 2) return drillTargets(d.phase + 1);
    try {
      localStorage.roninLesson = "done";
    } catch {}
    dialog(
      "result",
      "Урок пройден",
      "<p>" +
        roster[h.kind].name +
        " · Три из трёх</p><p>Рывок сквозь троих сразу готов снова. Удерживай удар, чтобы пробить щит. Заряженный приём «" +
        specials[h.kind][0] +
        "» восстанавливается на 25% дольше обычного.</p><p>Первая награда в походе — Алый сюрикен. Надень его в меню снаряжения.</p>",
      [
        ["Начать забег", start, "primary"],
        ["Повторить урок", startDrill],
        ["В меню", home],
      ],
      home,
    );
  } else if (d.phase === 0 && h.hits && h.dash <= 0) {
    drillAttempt(h.hits.size >= 3);
    h.hits = null;
  }
}
function drawDrill() {
  const h = hero,
    d = h.drill,
    i = d.phase,
    x = W / 2;
  const age = i === 1 ? strikePress?.age : h.focus?.age;
  const button = touch ? ["»", "«Удар»", "приём"][i] : ["Пробел", "F", "E"][i];
  const title = ["Рывок", "Пробей щит", specials[h.kind][0]][i];
  const msg = d.wait
    ? d.ok
      ? ["Рывок сразу восстановлен!", "Щит пробит!", "Приём усилен!"][i]
      : i === 0
        ? "Пройди сквозь троих"
        : d.miss
          ? "Цель справа"
          : "Слишком рано! Держи до сигнала"
    : i === 0
      ? "Нажми " + button + " для рывка сквозь троих"
      : age >= chargeTime
        ? "Отпусти!"
        : age != null
          ? "Держи до сигнала…"
          : "Зажми " + button + " на 0,55 с и отпусти";
  strip(x - 118, 8, 236, 68);
  text("Урок  " + (i + 1) + " / 3", x, 31, 23, gold);
  for (let n = 0; n < 3; n++)
    diamond(
      x + (n - 1) * 32,
      59,
      8,
      n < i || (n === i && d.ok) ? "#7cfbc7" : n === i ? gold : "#a48f81",
    );
  const width = Math.min(W - 40, 680);
  strip(x - width / 2, 105, width, 104);
  text(title, x, 134, 25, gold);
  text(
    msg,
    x,
    173,
    Math.min(26, (width - 24) / (msg.length * 0.64)),
    d.ok || age >= chargeTime ? "#7cfbc7" : white,
  );
  if (i && !d.wait) {
    line(c, "#6b5444", 6, x - width * 0.43, 197, x + width * 0.43, 197);
    if (age)
      line(
        c,
        "#7cfbc7",
        6,
        x - width * 0.43,
        197,
        x - width * 0.43 + width * 0.86 * Math.min(1, age / chargeTime),
        197,
      );
  }
}
