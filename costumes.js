"use strict";
// Coordinates in hundredths of standing height, measured from each cel's foot pivot.
// Hat centre and angle, hair pin, and temple respectively.
const fittings = [
  [
    [5, -80, 15],
    [3, -79, 16],
    [9, -66, 17],
    [12, -46, 17],
    [6, -67, 17],
    [7, -69, 17],
    [10, -68, 18],
    [6, -69, 18],
    [11, -52, 18],
    [13, -52, 15],
    [-7, -67, -10],
    [8, -58, 17],
    [-2, -79, -25],
    [9, -52, 18],
    [7, -65, 22],
    [10, -80, 29],
  ],
  [
    [-3, -85],
    [-3, -85],
    [-2, -85],
    [1, -82],
    [1, -81],
    [0, -76],
    [6, -76],
    [1, -76],
    [5, -68],
    [0, -70],
    [-2, -79],
    [16, -64],
    [-15, -79],
    [-4, -55],
    [0, -74],
    [0, -85],
  ],
  [
    [0, -74],
    [-1, -74],
    [5, -70],
    [9, -50],
    [9, -57],
    [11, -63],
    [7, -54],
    [8, -57],
    [1, -65],
    [-3, -68],
    [0, -29],
    [12, -44],
    [-11, -65],
    [0, -42],
    [-12, -72],
    [-6, -73],
  ],
];
function sakuraPen(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(TAU / 5);
    oval(ctx, "#952549", 0, -r * 0.54, r * 0.49, r * 0.64);
    oval(ctx, i % 2 ? "#ff92ab" : "#ffd4d6", 0, -r * 0.54, r * 0.38, r * 0.53);
    oval(ctx, "#dc4269", 0, -r * 0.32, r * 0.12, r * 0.27);
  }
  oval(ctx, "#ffd569", 0, 0, r * 0.26);
  ctx.restore();
}
// Reuse the detailed parasol, drums and pins across animation frames.
const ornaments = new Map();
function enamel(ctx, x, y, r) {
  const g = ctx.createRadialGradient(
    x - r * 0.28,
    y - r * 0.42,
    0.12 * r,
    x,
    y,
    r,
  );
  for (const [t, color] of [
    [0, "#fffde1"],
    [0.28, "#ffe885"],
    [0.62, "#e19d38"],
    [0.85, "#98431e"],
    [1, "#4c1c25"],
  ])
    g.addColorStop(t, color);
  oval(ctx, g, x, y, r);
}
function garment(ctx, id, n, height, feet, x, lift, front) {
  const [dx, dy, degrees = 0] = fittings[id][n];
  ctx.save();
  ctx.translate(height * x, feet - height * lift);
  ctx.scale(height / 100, height / 100);
  ctx.translate(dx, dy);
  if (id === 2 && n === 10) ctx.rotate(Math.PI);
  if (id !== 0) {
    const key = id * 2 + Number(front);
    if (!ornaments.has(key)) {
      const buffer = document.createElement("canvas");
      buffer.width = buffer.height = 384;
      const pen = buffer.getContext("2d");
      pen.translate(192, 192);
      pen.scale(3, 3);
      paintLayer(pen, id, n, dy, degrees, front);
      ornaments.set(key, buffer);
    }
    ctx.drawImage(ornaments.get(key), -64, -64, 128, 128);
  } else {
    ctx.shadowBlur = 0;
    paintLayer(ctx, id, n, dy, degrees, front);
  }
  ctx.restore();
}
function paintLayer(ctx, id, n, dy, degrees, front) {
  ctx.save();
  const navy = "#152336",
    cream = "#fff3cd",
    brass = "#ed9e32";
  if (id === 0) {
    if (!front) {
      // Folds of an ice-blue travelling cloak.
      const hem = Math.min(-dy - 3, 73);
      poly(ctx, navy, [
        -9,
        9,
        -38,
        22,
        -65,
        hem - 6,
        -49,
        hem - 11,
        -52,
        hem,
        -18,
        hem - 8,
        1,
        22,
      ]);
      poly(ctx, "#4684a6", [
        -12,
        12,
        -36,
        23,
        -60,
        hem - 9,
        -42,
        hem - 17,
        -48,
        hem - 4,
        -23,
        hem - 10,
        -3,
        20,
      ]);
      poly(ctx, "#bde6eb", [-19, 15, -40, 28, -58, hem - 11, -46, hem - 17]);
      line(ctx, "#d4ebff", 0.85, -46, hem - 6, -30, hem - 9, -23, hem - 12);
      line(ctx, "#19334a", 1.3, -44, hem - 11, -29, hem - 24, -19, 23);
    } else {
      ctx.translate(3, -1);
      ctx.rotate((degrees * Math.PI) / 180);
      ctx.scale(1.09, 1.08);
      const rim = [
        -32, 6, -18, -5, -5, -11, 5, -11, 23, -2, 32, 6, 26, 10, 5, 12, -20, 11,
      ];
      poly(ctx, navy, rim);
      const ice = ctx.createLinearGradient(-24, -4, 25, 4);
      ["#193353", "#5d9bb4", "#abc5ce", "#5084a3", "#172d4a"].forEach((v, i) =>
        ice.addColorStop(i / 4, v),
      );
      poly(ctx, ice, [-29, 6, -4, -9, 4, -9, 28, 6, 15, 9, -12, 9]);
      for (let k = -13; k <= 13; k++) {
        const bx = k * 2;
        line(
          ctx,
          k % 4 === 0 ? "#0e263d" : "#30547799",
          k % 4 === 0 ? 0.8 : 0.32,
          0,
          -8,
          bx,
          8,
        );
        line(ctx, "#f7f4e685", 0.36, bx * 0.72, 3.8, bx + 0.4, 7.4);
      }
      poly(
        ctx,
        "#d4f4ff",
        [
          -30, 5, -19, -4, -13, -5, -6, -10, 3, -10, 21, -2, 27, 3, 14, 1, 15,
          4, 0, 1, -6, 5, -16, 2,
        ],
      );
      poly(ctx, "#fffcee", [-25, 3, -4, -10, 3, -10, 16, -3, 2, -5, -8, 0]);
      line(ctx, cream, 1.3, -29, 7, -14, 9, 10, 9, 28, 7);
      oval(ctx, navy, 0, -10, 5.8, 2.4);
      for (let k = -2; k <= 2; k++) enamel(ctx, k * 1.9, -10, 1.43);
      for (let k = -3; k <= 3; k++)
        oval(ctx, brass, k * 7, 9.7 - k * k * 0.1, 0.65);
      line(ctx, navy, 3, -17, 7, -18, 27);
      line(ctx, brass, 1, -17, 7, -18, 27);
      oval(ctx, cream, -17, 9, 2.4);
      poly(ctx, "#22608b", [-18, 18, -23, 29, -17, 26, -15, 29, -14, 20]);
      if (n !== 10 && n !== 12) {
        const fur = [
          -27, 19, -34, 18, -30, 22, -36, 26, -29, 26, -32, 33, -22, 30, -21,
          34, -13, 28, -6, 28, -2, 22, -9, 17, -16, 15,
        ];
        poly(ctx, navy, fur);
        poly(
          ctx,
          "#bdd8dd",
          [
            -30, 21, -26, 21, -17, 16, -8, 18, -4, 22, -14, 26, -20, 31, -21,
            27, -29, 30, -25, 25, -31, 25,
          ],
        );
        poly(
          ctx,
          "#fffced",
          [-29, 24, -19, 17, -12, 18, -6, 21, -15, 21, -21, 26, -20, 22],
        );
        oval(ctx, navy, -9, 24, 4);
        enamel(ctx, -9, 24, 3.2);
        oval(ctx, cream, -9, 23, 1.5);
      }
    }
  } else if (id === 1) {
    if (!front) {
      ctx.translate(-14, 17);
      ctx.rotate(-0.27);
      // Wagasa with lacquered ribs and a scalloped floral rim.
      const count = 20;
      const silk = ctx.createLinearGradient(-5, 0, 6, 0);
      silk.addColorStop(0, "#96284c");
      silk.addColorStop(0.4, "#fe94a2");
      silk.addColorStop(1, "#b32151");
      for (let j = 0; j < count; j++) {
        ctx.rotate(TAU / count);
        poly(ctx, "#672238", [0, 0, -6.5, -39, 0, -42, 6.5, -39]);
        poly(
          ctx,
          j % 2 ? silk : "#d94363",
          [0, 0, -5.7, -38, 0, -40, 5.7, -38],
        );
        line(ctx, "#ffdea6", 1, -5.4, -35.5, 0, -37, 5.4, -35.5);
        line(ctx, "#7f234077", 0.6, -4, -27, 0, -29, 4, -27);
        line(ctx, "#fffac68c", 0.62, 0, -37, 0, -20);
        if (j % 2 === 0) sakuraPen(ctx, 0, -31, 3);
      }
    } else {
      line(ctx, "#792548", 2, -6, 2, -13, 17, -12, 25);
      for (let i = 0; i < 3; i++)
        oval(ctx, cream, -12 - (i % 2), 16 + i * 4, 1.55);
      sakuraPen(ctx, -12, 26, 3.8);
      sakuraPen(ctx, -9, -5, 6.3);
      sakuraPen(ctx, -13, 4, 4.7);
      sakuraPen(ctx, -4, 3, 5.6);
    }
  } else {
    if (!front) {
      ctx.translate(-4, 14);
      drawRing(ctx, 0, 0, 36, "#482225", 5, -Math.PI / 2 - 2.01, 2.4);
      drawRing(ctx, 0, 0, 36, brass, 2, -Math.PI / 2 - 2.01, 2.4);
      for (let j = 0; j < 4; j++) {
        ctx.save();
        ctx.rotate(-2.01 + j * 0.8);
        ctx.translate(0, -36);
        oval(ctx, "#412033", 0, 0, 11);
        enamel(ctx, 0, 0, 10);
        oval(ctx, "#822e1a", 0, 0, 8);
        oval(ctx, cream, 0, 0, 7);
        for (let z = 0; z < 12; z++)
          oval(
            ctx,
            "#ffdf89",
            Math.cos((z * TAU) / 12) * 7.5,
            Math.sin((z * TAU) / 12) * 7.5,
            0.47,
          );
        for (let i = 0; i < 3; i++) {
          ctx.rotate(TAU / 3);
          oval(ctx, "#401f35", 0, -3.5, 1.9);
          poly(ctx, "#401f35", [0, -5.4, 4, -4, 5, 0, 2, -3, 0, -2]);
        }
        ctx.restore();
      }
    } else {
      const horns = [
        2, -5, -9, -8, -24, -23, -20, -10, -14, -4, -21, -6, -12, 5, -6, 6,
      ];
      poly(ctx, "#57212a", horns);
      poly(
        ctx,
        "#f3921d",
        [-1, -4, -10, -6, -21, -18, -18, -10, -10, -2, -17, -4, -11, 3, -6, 4],
      );
      poly(ctx, "#fff49e", [-3, -4, -14, -7, -20, -16, -11, -6]);
      oval(ctx, navy, -5, 2, 5);
      enamel(ctx, -5, 2, 4.2);
      oval(ctx, cream, -5, 1, 2);
      line(ctx, "#692c15", 2, -7, 7, -9, 15);
      poly(ctx, "#ffbc24", [-9, 9, -15, 17, -10, 16, -15, 24, -5, 13, -10, 14]);
    }
  }
  ctx.restore();
}

// Limited to the 11.1 playtest build. Later builds can disable the grant
// without invalidating the saved outfit or requiring a network account.
const firstSunTest = true;
function outfitIndex(id) {
  if (id === 0 && legacy.firstSun === 2) return 2;
  return legacy.looks & (1 << id) ? 1 : 0;
}
function firstSun(ctx, id, n, height, feet, x, lift, front) {
  const [dx, dy] = fittings[0][n];
  const edge = "#251421",
    vermilion = "#cc3019",
    gilt = "#ffce69";
  ctx.save();
  ctx.translate(height * x, feet - height * lift);
  ctx.scale(height / 100, height / 100);
  ctx.translate(dx, dy);
  ctx.shadowBlur = 0;
  if (!front) {
    // The short bamboo shaft ends at the shoulder, even in a low dash.
    const running = n >= 4 && n <= 9;
    const wave = Math.sin(n * 1.7);
    ctx.translate(n === 10 ? -14 : -19, running ? 14 : 18);
    ctx.rotate((running || n === 3 || n === 13 ? -0.48 : -0.28) + 0.035 * wave);
    ctx.lineJoin = "round";
    line(ctx, edge, 2.7, 0, 9, 0, -38);
    line(ctx, "#c47a3f", 1.3, 0, 8, 0, -38);
    line(ctx, gilt, 0.65, -0.5, -12, -0.5, -35);
    poly(ctx, edge, [0, -42, 2.7, -37, 0, -34, -2.7, -37]);
    poly(ctx, gilt, [0, -41, 1.4, -37, 0, -35, -1.4, -37]);
    // The trailing edge flutters independently of the sewn hoist.
    ctx.translate(-1, -33);
    ctx.transform(
      1,
      running ? 0.32 + 0.08 * wave : 0.13 + 0.06 * wave,
      0,
      1,
      0,
      0,
    );
    const tail = wave * 3;
    const silk = ctx.createLinearGradient(-46, 0, 0, 0);
    silk.addColorStop(0, "#571023");
    silk.addColorStop(0.28, "#ab231f");
    silk.addColorStop(0.42, "#791329");
    silk.addColorStop(0.54, "#ad171a");
    silk.addColorStop(0.8, "#e44323");
    silk.addColorStop(1, "#801421");
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-21, -10, -25, 7, -46, tail - 1);
    ctx.quadraticCurveTo(-43, tail + 4, -34, tail + 9);
    ctx.lineTo(-40, tail + 9);
    ctx.lineTo(-35, tail + 12);
    ctx.quadraticCurveTo(-38, tail + 15, -48, tail + 19);
    ctx.bezierCurveTo(-31, tail + 26, -16, 13, 0, 21);
    ctx.closePath();
    ctx.fillStyle = silk;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    for (const dy of [1.5, 19]) {
      ctx.beginPath();
      ctx.moveTo(0, dy);
      ctx.bezierCurveTo(-20, dy - 9, -27, dy + 8, -47, dy + tail - 1);
      ctx.strokeStyle = "#f1ad50";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
    poly(ctx, "#50112ac0", [-27, 1, -29, 14, -23, 18, -26, 20, -31, 20]);
    poly(ctx, "#fc70432e", [-23, 0, -16, -2, -18, 18, -25, 20]);
    // The sun over two brush strokes echoes the trim on the straw hat.
    oval(ctx, gilt, -14, 8, 5.3);
    poly(ctx, "#a71b20", [-22, 10, -10, 9, -7, 11, -19, 12]);
    line(ctx, "#ffe5a0", 1.15, -22, 11, -9, 10);
    line(ctx, gilt, 0.95, -16, 13.4, -5, 12.4);
    ctx.restore();
    for (const v of [1, 18]) {
      line(ctx, edge, 2.6, -2, v, 2.2, v + 1);
      line(ctx, gilt, 1.2, -2, v, 2.2, v + 1);
    }
  } else {
    // Keep the original painted straw, cuts and silhouette. The trim follows
    // both ends of each cel's brim, including the reversed victory pose.
    ctx.translate(-dx, -dy);
    const [left, top, right, bottom] = sunBrims[n];
    ctx.translate(left, top);
    ctx.rotate(Math.atan2(bottom - top, right - left));
    const scale = Math.hypot(bottom - top, right - left) / 50;
    ctx.scale(scale, scale);
    // The sword arm crosses in front of the brim on frame ten.
    if (n !== 10) {
      const ribbon = (color, w, off) => {
        ctx.beginPath();
        ctx.moveTo(2, -0.4 + off);
        ctx.bezierCurveTo(13, 2.7 + off, 35, 3.8 + off, 48, 0.1 + off);
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.lineCap = "round";
        ctx.stroke();
      };
      ribbon("#341415", 4.4, -1.7);
      ribbon("#bf2017", 3, -1.7);
      ribbon("#ffcb53", 0.8, -3.15);
      ribbon("#ffdf88", 0.7, -0.1);
      for (const u of [6, 12, 17, 36, 41, 45]) {
        const v = 1 - ((u - 25) / 25) ** 2;
        line(ctx, "#f8a349", 0.65, u, 2.9 * v - 2.6, u + 0.65, 2.9 * v - 0.9);
      }
      // A small rising sun stitched into the straw.
      oval(ctx, "#652618", 26, -4.7, 4.7, 4.1);
      oval(ctx, "#faad41", 26, -4.7, 4.15, 3.5);
      oval(ctx, "#bf2017", 26, -4.7, 3.25, 2.9);
      line(ctx, "#ffc558", 0.75, 21, -1, 26, -0.7, 31, -1);
      if (n !== 12 && n !== 15) {
        const fall = n >= 4 && n < 10 ? -0.75 : -0.2;
        ctx.translate(4, 0.25);
        ctx.rotate(-fall);
        line(ctx, "#49161c", 1.3, 0, 0, 0, 9);
        enamel(ctx, 0, 1.3, 1.9);
        enamel(ctx, 0, 7.5, 1.5);
        poly(ctx, "#4f1820", [0, 9, -3, 19, 0, 17, 2, 20, 2, 13]);
        poly(ctx, vermilion, [0, 9, -2, 18, 0.3, 16, 1.6, 18, 1, 13]);
        line(ctx, gilt, 0.65, 0, 10, -0.5, 15);
      }
    }
  }
  ctx.restore();
}
const sunBrims = [
  [-20, -80, 30, -70],
  [-16, -78, 32, -69],
  [-13, -67, 36, -55],
  [-5, -52, 41, -37],
  [-9, -70, 39, -56],
  [-10, -74, 38, -60],
  [-6, -72, 42, -55],
  [-10, -75, 37, -59],
  [-8, -57, 37, -41],
  [-6, -54, 45, -44],
  [-18, -57, 32, -57],
  [-10, -64, 35, -49],
  [-22, -66, 22, -89],
  [-8, -58, 38, -41],
  [-9, -69, 40, -47],
  [-6, -86, 39, -68],
];
