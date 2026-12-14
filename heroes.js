"use strict";
// Original cut-paper figures. Local coordinates in hundredths of standing height.
// Paths are immutable. Both the HUD and the arena use the same joints and ink.
const contourCache = new Map();
function figure(ctx, id, height, feet, state = {}) {
  const {
    phase = 0,
    run = 0,
    dash = 0,
    hit = 0,
    cast = 0,
    bow = 0,
    joy = 0,
    wink = 0,
    clock = 0,
  } = state;
  const aya = id === 1,
    ren = id === 2,
    ronin = id === 0;
  const ink = "#201821",
    gold = "#eab455",
    ivory = "#fff2cf",
    skin = "#ffcf98";
  const cloth = ["#342f38", "#13807d", "#553682"][id],
    shade = ["#211e29", "#104650", "#302146"][id];
  const light = ["#68606a", "#65d8bc", "#a178d5"][id];
  const sin = Math.sin;
  function group(x, y, turn, paint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    paint();
    ctx.restore();
  }
  function path(d, fill, edge = ink, width = 1.65) {
    let p = contourCache.get(d);
    if (!p) {
      p = new Path2D(d);
      contourCache.set(d, p);
    }
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = width;
      ctx.stroke(p);
    }
  }
  const wash = (d, color) => path(d, color, null);
  const stroke = (d, color = ink, w = 1) => path(d, null, color, w);
  function dot(x, y, r, color, b = r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, b, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function star(x, y, r, color) {
    group(x, y, 0, () => {
      ctx.scale(r, r);
      wash("M0 -1L.24 -.25L1 0L.26 .24L0 1L-.25 .26L-1 0L-.22 -.25Z", color);
    });
  }
  const sway = sin(clock * 3.3 + id) * 0.065,
    step = sin(phase) * run;
  const crouch = Math.max(dash, hit, bow * 0.66, ren ? 0.24 * (1 - run) : 0);
  const lean =
    (ren ? 0.14 * (1 - run) : 0) +
    [0.18, 0.08, 0.37][id] * run +
    dash * 0.62 +
    cast * (aya ? -0.11 : 0.21) -
    hit * 0.23 +
    bow * 0.52;
  const bob = -run * sin(phase) ** 2 * (aya ? 4 : 6);
  const spread = ren ? 1.4 : aya ? 0.72 : 1;
  ctx.save();
  ctx.translate(0, feet);
  ctx.scale(height / 100, height / 100);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  ctx.translate(-lean * 11, -31 + 9 * crouch - bob);
  // Bent knees and independently swinging lower legs.
  for (const side of [-1, 1]) {
    // Each leg reaches a ground target. The support foot moves back while
    // the other tucks up, with an independent ankle keeping the sandal level.
    const stride = side * step,
      lift = run * Math.max(0, side * Math.cos(phase));
    const dx =
      side * (8 * spread * (1 - run) + 8 * crouch + 3 * joy) +
      stride * (aya ? 16 : 19) -
      joy * 5;
    const dy = 26 + bob - 9 * crouch - 12 * lift - 10 * joy;
    const length = Math.min(27.99, Math.hypot(dx, dy));
    const bend = Math.acos(length / 28);
    const turn = -Math.atan2(dx, dy) - bend;
    group(5 * side, 0, turn, () => {
      path("M-7 -4L7 -4L7 13L3 18L-6 16L-8 9Z", shade);
      wash("M-5 0L3 5L4 13L-4 9Z", cloth);
      group(0, 14, 2 * bend, () => {
        path("M-5 -3L5 -2L4 13L-4 14Z", ink);
        wash("M-4 0L4 -1L3 10L-3 10Z", aya ? ivory : "#63525b");
        stroke("M-4 4L4 2M-3 8L4 6", gold, 1.3);
        group(
          0,
          13,
          -turn - 2 * bend + 0.68 * lift + 0.35 * joy + 0.32 * stride,
          () => {
            path("M-5 -2L4 -2Q5 1 10 1L11 5L-5 5Z", ink);
            stroke("M-4 3L9 3", gold, 1.2);
            stroke("M1 0L5 2", aya ? "#dc4424" : "#ad7142", 1.3);
          },
        );
      });
    });
  }
  group(0, 0, lean, () => {
    // Long hair and trailing fabric pivot behind the shoulders.
    if (aya)
      group(-8, -43, 0.06 + run * 0.48 + dash * 0.5 + sway, () => {
        path(
          "M5 6Q-15 -28 -34 -1Q-19 -9 -20 2C-23 22 -43 11 -44 30Q-40 24 -34 26Q-49 37 -31 45Q-37 34 -21 33C0 32 -13 8 5 6Z",
          "#292233",
        );
        wash("M-28 25Q-12 25 -17 1Q-9 -13 -3 1C-17 1 1 26 -28 25", "#554052");
        stroke("M-25 -5Q-11 -15 -5 1M-35 22Q-24 23 -21 12", "#927279");
      });
    if (!aya)
      group(-7, -27, sway * 2 - run * 0.18, () => {
        path(
          "M4 -2Q-13 -2 -22 -12Q-28 -18 -46 -10L-36 -9L-43 0Q-34 -7 -28 -3Q-9 13 5 4Z",
          ronin ? "#bc2020" : "#5f378e",
        );
        wash(
          "M-37 -10Q-27 -15 -20 -8L-6 -1Q-21 -4 -28 -10Z",
          ronin ? "#ff6339" : "#c88aee",
        );
        path(
          "M0 1C-13 12 -23 -6 -37 14L-28 11L-31 16Q-24 10 -14 12Q-4 13 3 3",
          ronin ? "#8b1720" : "#422863",
        );
      });
    // Robe, overlaps and sash.
    path(
      "M-12 -26Q-2 -31 10 -26L12 -7L23 10L11 14L4 10L-6 14L-25 8L-14 -6Z",
      aya ? ivory : cloth,
    );
    wash("M-11 -23L-6 -9L-18 7L-8 10L0 -4L1 9L5 6L5 -10Z", aya ? light : shade);
    path(
      "M-8 -27L4 -14L10 -27L13 -21L-1 -5L-4 -9L0 -12L-11 -21Z",
      aya ? cloth : shade,
      ink,
      1,
    );
    stroke("M-8 -24L3 -14L10 -23M-20 7L-7 11L4 7L12 11L19 9", gold, 1.5);
    path("M-12 -10L12 -9L12 -3L-13 -3Z", aya ? "#be392d" : shade);
    stroke("M-11 -7L11 -6", gold, 2);
    dot(2, -6, 4, ink);
    dot(2, -6, 3, gold);
    star(2, -6, 2, shade);
    function arm(side) {
      const near = side < 0;
      const swing = side * step * (aya ? 0.45 : 1.04);
      const rest = aya
        ? near
          ? 0.51
          : -1.3
        : ren
          ? near
            ? 0.8
            : -0.86
          : near
            ? -0.35
            : -0.45;
      const lift = aya
        ? joy * (near ? 1.87 : 0.95)
        : ren && !near
          ? wink * 1.13
          : 0;
      const reach = near
        ? aya
          ? 0.64
          : -0.48
        : aya
          ? -0.62
          : ren
            ? -1.03
            : -1.36;
      const armRun = ren ? 1.1 : aya ? 0.35 : 0.18;
      const normal = rest + run * (armRun - rest) + swing * (ren ? 0.38 : 1);
      const turn =
        normal +
        dash * ((near ? 1.12 : aya ? -1.58 : -0.68) - rest) +
        cast * (reach + rest - normal) -
        side * lift;
      group(side * 10, -22, turn, () => {
        if (aya) {
          path("M-5 -4Q0 -7 6 -2L7 18Q-1 30 -15 30L-8 12Z", ivory);
          wash("M-6 5L-3 16L4 11L6 18Q-1 26 -13 28Z", cloth);
          stroke("M-12 26Q-2 23 5 16", gold, 1.4);
          star(-4, 19, 3, ivory);
        } else {
          path("M-6 -3Q1 -7 7 0L6 13L-6 14L-8 8Z", cloth);
          wash("M-5 -2L4 1L-5 5Z", light);
          stroke("M-6 10L6 8M-5 13L6 11", gold, 1.2);
        }
        group(0, 14, near ? -1.07 : 0.24, () => {
          path("M-4 -1L4 -1L4 9L2 12L-4 10Z", aya ? skin : shade);
          stroke("M-4 3L4 1M-4 6L4 4", gold, 1.25);
          dot(0, 10, 3.8, ink);
          dot(0.3, 10, 2.7, aya ? skin : cloth);
          if (aya && !near) {
            dot(5, 15, 5, "#087574");
            dot(5, 15, 3.6, "#82fff3");
            star(5, 15, 3, "#fffde1");
          }
        });
      });
    }
    if (!aya) {
      wash("M-20 5L-14 -6L-11 -7L-12 1L-14 -1L-15 4L-9 5L-14 7Z", light);
      stroke("M8 5L13 2L17 6L12 8L10 5L13 4", gold, 1);
    } else {
      for (const [x, y] of [
        [-12, 5],
        [11, 4],
        [15, 6],
      ])
        star(x, y, 2.4, "#be3525");
    }
    arm(1);
    if (ronin) {
      path("M-16 -29Q-3 -23 14 -31L13 -23L5 -18L-10 -21Z", "#b62522");
      stroke("M-11 -26Q0 -20 12 -27", "#ff6630", 1.3);
    } else if (ren) {
      for (let i = 0; i < 8; i++) {
        const x = i * 3.3 - 11;
        const y = -22 - x * x * 0.05;
        dot(x, y, 2.9, ink);
        dot(x, y, 2.1, "#d28235");
        dot(x - 0.5, y - 0.7, 0.9, ivory);
      }
    }
    arm(-1);
    if (ren && cast > 0) {
      star(30, -23, cast * 6, "#8649ce");
      star(30, -23, cast * 3.5, "#f5dafa");
    }
    group(
      2,
      -43 + bow * 4 + hit * 2 + sway * 9,
      -lean * 0.48 + bow * 0.45 + (ren ? -0.1 : aya ? -0.04 : 0) + sway * 0.45,
      () => {
        if (ronin) {
          path(
            "M-8 -10Q-15 -29 -31 -20L-23 -19Q-32 -17 -34 -7Q-24 -17 -15 -10L-27 4L-9 0Z",
            ink,
          );
          path(
            "M-15 -6L16 -4L12 12L3 17L-8 14L-16 17L-12 8L-21 10Z",
            "#29222b",
          );
          wash("M-6 4L14 0L10 9L5 9L1 12Z", "#9e5831");
          stroke("M3 8L10 6", "#ffcd73", 1.4);
          path("M-11 10L13 9L12 16Q4 21 -10 17Z", "#a7221e");
          stroke("M-7 13L11 11", "#f45a32", 1.2);
          group(0, -2, 0.045 + bow * 0.18, () => {
            path("M-37 4L-3 -21L3 -21L37 5Q-1 13 -37 4Z", "#bc732e", ink, 2.2);
            wash("M-32 2L-2 -19L-16 1L-4 -13L-8 2L2 -19L24 0Z", "#e8ad50");
            wash("M-34 4Q0 -1 34 5Q-2 10 -34 4Z", "#4a2923");
            for (let i = -5; i <= 5; i++)
              stroke("M0 -18L" + i * 5.7 + " 3", "#754020", 0.8);
            stroke("M-34 4Q-4 -1 34 5", "#ffda83", 1.6);
            stroke("M-26 -3Q-7 -7 25 -3M-18 -9Q1 -12 18 -9", "#895224", 0.75);
            stroke(
              "M-21 -4L-14 -10M-16 -5L-10 -12M9 -11L13 -5M21 -3L25 1",
              ivory,
              0.75,
            );
            path("M-9 -17L-3 -22L3 -22L10 -16Z", "#33252a", ink, 1);
          });
          return;
        }
        const hair = aya ? "#2c2333" : "#efe4d9";
        path("M-16 -4Q-16 -22 5 -19Q23 -17 18 2L15 12L7 17L-2 16L-14 8Z", skin);
        wash("M-14 -3L17 -8L14 -1L3 0L-6 9L0 16L-12 10Z", "#e99a67");
        for (const eye of [-3, 12]) {
          group(eye, 5, eye < 0 ? 0.08 : -0.08, () => {
            if (
              hit ||
              joy > 0.5 ||
              (wink > 0.45 && eye < 0) ||
              clock % 3.8 > 3.67
            ) {
              stroke("M-3 1Q0 -2 3 1", ink, 1.55);
            } else {
              dot(0, 0, 2.8, ink, aya ? 4 : 3.2);
              dot(0.2, 1.2, 1.65, aya ? "#178178" : "#a255db");
              dot(0.8, -1.2, 1, ivory);
              stroke("M-3 -3Q0 -4 3 -2", ink, 1.4);
            }
            if (ren) stroke("M-4 -6L3 -4", ink, 1.5);
            else dot(-1, 5, 3, "#f29070", 1.1);
          });
        }
        stroke(ren ? "M3 12Q7 13 10 10" : "M3 12Q5 14 8 12", ink, 1.1);
        if (aya) {
          path(
            "M-17 15Q-22 5 -19 -9Q-14 -26 5 -21Q20 -20 22 1Q13 -2 10 -11Q8 -4 1 0L3 -8Q-1 -2 -9 1Q-13 8 -8 19L-15 13L-20 21Z",
            hair,
          );
          wash("M-14 -7Q-8 -22 9 -17L3 -15L6 -14L-8 -11L-4 -14Z", "#604354");
          stroke(
            "M-9 -8Q-4 -16 6 -14M-9 1Q-7 -1 -6 -5M11 -14Q16 -11 18 -5",
            "#95625a",
            1,
          );
          group(-16, -9, -0.47, () => {
            path("M-9 -12L-2 -6L4 -6L10 -11L8 2L0 10L-8 2Z", ivory);
            wash(
              "M-7 -8L-3 -5L-6 -4ZM7 -8L4 -5L7 -4ZM0 -5L2 -2L0 1L-2 -2Z",
              "#c12925",
            );
            stroke("M-6 -1L-2 2M6 -1L2 2", "#a21a26", 1.7);
            dot(0, 5, 1, ink);
          });
          dot(-18, 1, 3.5, "#c32a25");
          dot(-18, 1, 1.35, gold);
          stroke("M-18 4L-20 13", gold, 1.8);
        } else {
          path(
            "M-13 13L-24 7L-19 4L-29 -2L-21 -5L-30 -17L-15 -14L-19 -25L-6 -20L-3 -29L6 -21L17 -26L15 -19L24 -20L20 -11L26 -4L12 -6L15 -2L1 -8L-10 -3L-8 5L-14 2Z",
            hair,
          );
          wash(
            "M-23 -13L-12 -9L-10 -16L-5 -9L11 -16L8 -10L18 -8L-12 0L-21 4L-16 -2Z",
            "#ada0b0",
          );
          path("M-17 -4Q0 -11 18 -10L19 -4Q5 -7 -14 2Z", cloth);
          stroke("M-13 -3Q2 -9 16 -7", gold, 1.25);
          stroke(
            "M-19 -13L-10 -9L-6 -15L-4 -11M-12 -19L-5 -16L-3 -23M9 -17L15 -21L12 -16",
            "#fffdf1",
            1.65,
          );
          star(3, -6, 4, ivory);
        }
      },
    );
  });
  ctx.restore();
}
