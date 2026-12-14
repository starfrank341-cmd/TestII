"use strict";
// Per-frame source bounds and horizontal body pivots. A centred rectangle
// would make long scarves and outstretched hands push the body sideways.
const costume = [
  {
    sheet: "ronin",
    unit: 276,
    frames: [
      [22, 11, 227, 276, 138],
      [338, 16, 251, 269, 145],
      [650, 36, 268, 246, 142],
      [962, 75, 269, 205, 147],
      [40, 341, 250, 246, 135],
      [353, 332, 239, 258, 130],
      [662, 338, 259, 252, 139],
      [989, 338, 236, 252, 124],
      [21, 662, 243, 220, 140],
      [318, 671, 329, 206, 139],
      [647, 638, 239, 244, 148],
      [941, 657, 310, 225, 129],
      [14, 964, 273, 259, 130],
      [328, 1005, 261, 218, 153],
      [649, 979, 262, 241, 150],
      [967, 947, 228, 282, 119],
    ],
  },
  {
    sheet: "aya",
    unit: 282,
    frames: [
      [44, 17, 232, 282, 148],
      [357, 17, 236, 282, 150],
      [670, 17, 230, 282, 145],
      [985, 18, 220, 281, 145],
      [32, 336, 287, 273, 154],
      [352, 329, 262, 256, 141],
      [662, 321, 259, 256, 140],
      [977, 340, 264, 260, 150],
      [26, 654, 247, 255, 140],
      [337, 656, 285, 251, 142],
      [654, 644, 262, 272, 153],
      [972, 656, 275, 247, 125],
      [29, 962, 251, 267, 145],
      [358, 999, 233, 235, 142],
      [648, 948, 274, 254, 143],
      [982, 956, 215, 285, 132],
    ],
  },
  {
    sheet: "ren",
    unit: 287,
    frames: [
      [30, 14, 219, 287, 137],
      [335, 14, 237, 288, 139],
      [650, 35, 243, 265, 131],
      [971, 76, 251, 224, 142],
      [25, 339, 267, 245, 140],
      [353, 342, 247, 243, 138],
      [646, 343, 280, 225, 149],
      [990, 351, 249, 232, 135],
      [23, 651, 264, 265, 120],
      [326, 630, 283, 264, 126],
      [654, 645, 212, 243, 104],
      [947, 659, 300, 198, 147],
      [23, 966, 280, 265, 136],
      [335, 1003, 261, 229, 149],
      [638, 946, 244, 293, 142],
      [955, 951, 259, 294, 145],
    ],
  },
];

// Keep the ink at its authored proportions, even in a crouch or jump.
// Lifts and offsets are fractions of the standing height.
function cel(ctx, id, n, height, feet, x = 0, lift = 0) {
  const { sheet, unit, frames } = costume[id],
    img = document.getElementById(sheet);
  if (!img.naturalWidth) return;
  const [sx, sy, w, h, pivot] = frames[n],
    scale = height / unit;
  const dressed =
    ctx.canvas.dataset?.look !== undefined
      ? ctx.canvas.dataset.look === "1"
      : legacy.looks & (1 << id);
  if (dressed) garment(ctx, id, n, height, feet, x, lift, false);
  ctx.drawImage(
    img,
    sx,
    sy,
    w,
    h,
    height * x - pivot * scale,
    feet - height * lift - h * scale,
    w * scale,
    h * scale,
  );
  if (dressed) garment(ctx, id, n, height, feet, x, lift, true);
}
const jumpArc = (t) => 4 * t * (1 - t);
function cycle(t, frames) {
  return frames[Math.floor(t * frames.length) % frames.length];
}
function windowPhase(t, a, b) {
  return clamp((t - a) / (b - a), 0, 1);
}
// A track alternates the cel number and the instant the next cel begins.
// Keeping these points nonuniform gives each pose a distinct windup and hold.
function track(t, ...keys) {
  for (let i = 1; i < keys.length; i += 2) if (t < keys[i]) return keys[i - 1];
  return keys[keys.length - 1];
}
const flourishDuration = [0.52, 0.72, 0.54];
const idlePeriod = [4.1, 3.8, 2.7];
// A feeling of weight comes from holding the recovery and following through.
// Inputs are elapsed fractions, not remaining combat cooldowns.
function roninPose(pose, t, alternate) {
  switch (pose) {
    case "rest":
      return [track(t, 0, 0.62, 1, 0.77, 2, 0.9, 1)];
    case "move":
      return [
        cycle(t, [4, 5, 6, 7]),
        0,
        0.024 * Math.max(0, Math.cos(t * TAU * 2)),
      ];
    case "strike":
      return [
        alternate
          ? track(t, 10, 0.25, 11, 0.66, 2)
          : track(t, 8, 0.18, 9, 0.6, 11, 0.8, 2),
        0.045 * jumpArc(t),
      ];
    case "rush":
      return [track(t, 3, 0.17, 9, 0.75, 11), 0, 0.03];
    case "skill":
      return [
        track(t, 3, 0.14, 10, 0.33, 11, 0.53, 9, 0.76, 8),
        0.06 * Math.sin(t * TAU),
      ];
    case "wound":
      return [t < 0.62 ? 12 : 8, -0.055 * jumpArc(t)];
    case "fall":
      return [track(t, 12, 0.2, 14, 0.56, 13)];
    case "win":
      if (t < 0.14) return [t < 0.08 ? 3 : 8, -0.39 + (0.22 * t) / 0.14];
      if (t < 0.32)
        return [t < 0.24 ? 9 : 11, -0.17 + 0.28 * windowPhase(t, 0.14, 0.23)];
      return [
        track(t, 10, 0.4, 2, 0.52, 1, 0.64, 15, 0.89, 0),
        0.11 * (1 - windowPhase(t, 0.32, 0.49)),
      ];
  }
}
function ayaPose(pose, t) {
  switch (pose) {
    case "rest":
      return [track(t, 0, 0.36, 1, 0.51, 2, 0.73, 1, 0.82, 3, 0.95, 0)];
    case "move":
      return [cycle(t, [4, 5, 6, 7]), 0, 0.055 + 0.045 * Math.sin(TAU * t)];
    case "strike":
      return [track(t, 8, 0.24, 9, 0.7, 1), 0, 0.025 * jumpArc(t)];
    case "rush":
      return [track(t, 7, 0.23, 11, 0.8, 4), 0, 0.07 + 0.08 * jumpArc(t)];
    case "skill":
      return [
        track(t, 3, 0.12, 5, 0.3, 10, 0.44, 6, 0.6, 9, 0.76, 15),
        0,
        0.19 * jumpArc(t),
      ];
    case "wound":
      return [t < 0.72 ? 12 : 3, -0.03 * jumpArc(t), 0.075 * jumpArc(t)];
    case "fall":
      return [
        track(t, 12, 0.28, 3, 0.52, 13),
        0,
        0.08 * (1 - windowPhase(t, 0, 0.45)),
      ];
    case "win": {
      const p = windowPhase(t, 0.29, 0.82);
      const n = track(
        t,
        3,
        0.09,
        8,
        0.16,
        9,
        0.29,
        4,
        0.39,
        5,
        0.46,
        10,
        0.53,
        14,
        0.7,
        7,
        0.8,
        1,
        0.9,
        15,
      );
      return [n, 0.1 * Math.sin(TAU * p), 0.35 * jumpArc(p)];
    }
  }
}
function renPose(pose, t, alternate) {
  switch (pose) {
    case "rest":
      return [track(t, 0, 0.29, 1, 0.47, 0, 0.61, 2, 0.92, 3)];
    case "move":
      return [cycle(t, [4, 5, 6, 7]), 0, 0.045 * Math.abs(Math.sin(t * TAU))];
    case "strike":
      return [
        alternate
          ? track(t, 3, 0.2, 9, 0.76, 2)
          : track(t, 2, 0.18, 8, 0.65, 3),
        0.06 * jumpArc(t),
        alternate ? 0.13 * jumpArc(t) : 0,
      ];
    case "rush":
      return [track(t, 3, 0.16, 11, 0.76, 9), 0, 0.13 * jumpArc(t)];
    case "skill":
      return [
        track(t, 3, 0.12, 14, 0.3, 10, 0.53, 9, 0.76, 3),
        0,
        0.22 * jumpArc(t),
      ];
    case "wound":
      return [t < 0.5 ? 12 : 3, -0.09 * jumpArc(t)];
    case "fall":
      return [
        t < 0.33 ? 12 : 13,
        -0.11 * windowPhase(t, 0, 0.33),
        0.16 * jumpArc(windowPhase(t, 0, 0.33)),
      ];
    case "win": {
      const p = windowPhase(t, 0.33, 0.79);
      const n = track(
        t,
        2,
        0.06,
        4,
        0.13,
        11,
        0.21,
        8,
        0.3,
        3,
        0.39,
        14,
        0.49,
        10,
        0.62,
        9,
        0.73,
        3,
        0.84,
        1,
        0.9,
        15,
      );
      return [
        n,
        -0.42 + 0.5 * windowPhase(t, 0.05, 0.22) - 0.1 * p,
        0.42 * jumpArc(p),
      ];
    }
  }
}
const choreography = [roninPose, ayaPose, renPose];
function perform(ctx, id, height, feet, pose, t, alternate = false) {
  const [frame, x, lift] = choreography[id](pose, clamp(t, 0, 1), alternate);
  // Ren tucks in midair. Rotate around his tucked centre only for the
  // airborne segment, between the takeoff and the landing kick.
  if (id === 2 && frame === 10 && !quietMotion.matches) {
    const p =
      pose === "win" ? windowPhase(t, 0.49, 0.62) : windowPhase(t, 0.3, 0.53);
    ctx.save();
    ctx.translate(x * height, feet - height * (lift + 0.425));
    ctx.rotate((p - 0.5) * Math.PI * 1.35);
    cel(ctx, id, frame, height, height * 0.425);
    ctx.restore();
    return;
  }
  cel(ctx, id, frame, height, feet, x, lift);
}
function heroMotion(ctx, h) {
  const id = h.kind;
  let pose = "rest",
    t = quietMotion.matches ? 0 : (time / idlePeriod[id]) % 1;
  if (h.hp <= 0) {
    pose = "fall";
    t = 1;
  } else if (h.dash > 0) {
    pose = "rush";
    t = 1 - h.dash / 0.165;
  } else if (h.recoil > 0) {
    pose = "wound";
    t = 1 - h.recoil / 0.21;
  } else if (h.flourish > 0) {
    pose = "skill";
    t = 1 - h.flourish / flourishDuration[id];
  } else if (h.swing > 0) {
    pose = "strike";
    t = 1 - h.swing / 0.26;
  } else if (h.running) {
    pose = "move";
    t = id === 1 ? (time * 1.52) % 1 : (h.walk / TAU) % 1;
  }
  perform(ctx, id, 74, 24, pose, t, h.alternateStrike);
}
function rosterMotion() {
  document.querySelectorAll(".character canvas").forEach((el, id) => {
    const pen = el.getContext("2d");
    pen.clearRect(-85, 0, 170, 130);
    perform(
      pen,
      id,
      119,
      124,
      "rest",
      quietMotion.matches ? 0 : (clock / idlePeriod[id]) % 1,
    );
  });
}
// Each afterimage is tied to the pose at the instant it was left behind.
function dashEcho(ctx, f, t) {
  const id = hero.kind;
  ctx.scale(f.face, 1);
  ctx.globalAlpha = (1 - t) * 0.34;
  if (id === 0) cel(ctx, 0, f.frame, 74, 24);
  if (id === 1) {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(-9 * i, Math.sin(i * 2 + f.x * 0.06 + t * 4) * 16 - 10);
      ctx.rotate(t * 4 + i);
      oval(ctx, i === 0 ? "#185876" : "#61fff6", 0, 0, 3, 7 * (1 - t));
      ctx.restore();
    }
  }
  if (id === 2) {
    ctx.rotate(f.a);
    const k = Math.sin(f.x * 0.09 + f.y * 0.11) * 14;
    for (const [color, w] of [
      ["#6733a1", 8],
      ["#fff6ff", 3],
    ])
      line(ctx, color, w, 15, 0, -6, k, -2, -k, -30, 0);
  }
}

// A read-only view of the same poses used in combat. No run state is created.
const poseList = [
  ["rest", "Стойка", 4.1],
  ["move", "Движение", 1.9],
  ["strike", "Атака", 1.25],
  ["rush", "Рывок", 0.82],
  ["skill", "Приём", 1.1],
  ["wound", "Урон", 0.76],
  ["fall", "Поражение", 1.5],
  ["win", "Победа", 2.7],
];
let study;
function compareHeroes() {
  study = { index: 0, age: 0, speed: quietMotion.matches ? 0 : 1 };
  dialog(
    "compare",
    "Герои в движении",
    '<canvas id="lineup" width="1200" height="452" aria-label="Ронин, Ая и Рэн"></canvas><div class="poses">' +
      poseList.map(([, label]) => "<button>" + label + "</button>").join("") +
      '</div><div class="playback"><button id="slow">× 0,5</button><button id="still"></button><button id="choices">К героям</button></div>',
    [],
    showRoster,
  );
  const buttons = document.querySelectorAll(".poses button");
  function choose(i) {
    study.index = i;
    study.age = study.speed
      ? 0
      : [0, 0.17, 0.1, 0.09, 0.24, 0.08, 0.8, 1.42][i];
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    drawStudy(0);
  }
  let resumeSpeed = 1;
  function speed(x) {
    if (x) resumeSpeed = x;
    study.speed = x;
    $("#still").textContent = x ? "Пауза" : "Играть";
    $("#slow").setAttribute("aria-pressed", x === 0.5);
  }
  buttons.forEach((b, i) => (b.onclick = () => choose(i)));
  $("#choices").onclick = showRoster;
  $("#slow").onclick = () => speed(study.speed === 0.5 ? 1 : 0.5);
  $("#still").onclick = () => speed(study.speed ? 0 : resumeSpeed);
  speed(study.speed);
  choose(0);
}
function drawStudy(dt) {
  const [pose, , duration] = poseList[study.index];
  if (!document.hidden) study.age = (study.age + dt * study.speed) % duration;
  drawLineup($("#lineup").getContext("2d"), pose, study.age);
}
function samplePose(id, pose, age) {
  if (pose === "rest") return [pose, (age / idlePeriod[id]) % 1, false];
  if (pose === "move") return [pose, (age * [3.55, 1.52, 3.8][id]) % 1, false];
  const second = pose === "strike" && age >= 0.59;
  const elapsed = age - (second ? 0.59 : 0);
  const duration = {
    strike: 0.26,
    rush: 0.165,
    skill: flourishDuration[id],
    wound: 0.21,
    win: 2.28,
    fall: 0.97,
  }[pose];
  if (elapsed > duration && pose !== "fall" && pose !== "win")
    return ["rest", 0, false];
  return [pose, Math.min(1, elapsed / duration), second];
}
function drawLineup(pen, pose, age) {
  pen.clearRect(0, 0, 1200, 452);
  for (let id = 0; id < 3; id++) {
    const accent = ["#a42a16", "#116c69", "#593778"][id];
    const [action, t, second] = samplePose(id, pose, age);
    const [, x = 0, lift = 0] = choreography[id](action, t, second);
    const height = pose === "win" ? 232 : 273;
    pen.save();
    pen.translate(200 + 400 * id, 0);
    oval(pen, accent, 0, 198, 147);
    for (const [radius, alpha, width] of [
      [153, 1, 2],
      [140, 0.56, 1.6],
      [144, 0.36, 1],
    ]) {
      pen.globalAlpha = alpha;
      pen.strokeStyle = radius > 147 ? accent : "#ffe1a0";
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(0, 198, radius, id + 0.3, id + 6.32);
      pen.stroke();
    }
    pen.globalAlpha = 1;
    for (let j = 0; j < 15; j++) {
      const a = j * 2.4 + id * 3,
        r = 154 + (j % 4) * 6;
      leaf(
        pen,
        Math.cos(a) * r,
        198 + Math.sin(a) * r,
        3 + (j % 6),
        a,
        j % 3 ? accent : "#cd9045",
      );
    }
    oval(pen, "#37191655", x * height, 334, 82 - 70 * lift, 12 - lift * 10);
    perform(pen, id, height, 334, action, t, second);
    pen.font = "800 34px Mont,sans-serif";
    pen.textAlign = "center";
    pen.fillStyle = "#321817";
    pen.fillText(roster[id].name, 0, 407);
    pen.restore();
  }
}
