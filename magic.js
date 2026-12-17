"use strict";
// The fox stays distinct from the white masks on hostile runners.
function paintKitsune() {
  const img = $("#kitsune"),
    w = img.naturalWidth / 3;
  if (!w) return;
  const age = time - fox.born;
  const k = quietMotion.matches ? 1 : Math.floor(age * 12) % 6;
  c.save();
  c.translate(fox.x, fox.y);
  oval(c, "#4d23125c", 0, 21, 24, 5);
  const scale = quietMotion.matches ? 1 : Math.min(1, age * 5);
  c.scale(fox.face * scale, scale);
  if (!quietMotion.matches) {
    for (let i = 0; i < 4; i++) {
      const p = (age * 1.6 + i * 0.25) % 1;
      diamond(
        -22 - 28 * p,
        Math.sin(i * 3 + time * 5) * 8,
        3 * (1 - p),
        "#fff0a5",
      );
    }
  }
  c.shadowBlur = 6;
  c.shadowColor = "#ffba21";
  c.drawImage(img, (k % 3) * w, Math.floor(k / 3) * w, w, w, -35, -36, 70, 70);
  c.restore();
}
const silhouettes = [];
function shadowFigure(id) {
  const key = id + (legacy.looks & (1 << id) ? 3 : 0);
  if (!silhouettes[key]) {
    const mask = document.createElement("canvas");
    mask.width = 128;
    mask.height = 100;
    const ctx = mask.getContext("2d");
    ctx.translate(53, 53);
    perform(ctx, id, 92, 40, "rush", 0.5);
    ctx.globalCompositeOperation = "source-in";
    const fill = ctx.createLinearGradient(-60, 0, 64, 0);
    fill.addColorStop(0, "#2c124033");
    fill.addColorStop(0.58, "#25112e");
    fill.addColorStop(1, "#4c197e");
    ctx.fillStyle = fill;
    ctx.fillRect(-53, -53, 128, 100);
    if (document.getElementById(costume[id].sheet).naturalWidth)
      silhouettes[key] = mask;
    return mask;
  }
  return silhouettes[key];
}
function projectile(s) {
  if (s.safeTravel > 0) return;
  c.save();
  c.translate(s.x, s.y);
  c.rotate(Math.atan2(s.vy, s.vx));
  const p = quietMotion.matches ? 0 : Math.sin(time * 22 + s.x * 0.023);
  if (s.item !== undefined) paintGearShot(s);
  else if (s.gold) {
    // Amber fox fire, with a white core and three flame tongues.
    oval(c, "#ffc83456", 0, 0, 18);
    for (const [color, factor] of [
      ["#763015", 1],
      ["#ffac1d", 0.83],
      ["#fff9b0", 0.52],
    ]) {
      c.save();
      c.scale(factor, factor);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(13, 0);
      c.bezierCurveTo(9, -16, -7, -13, -35, -10 + p * 5);
      c.lineTo(-18, -5);
      c.lineTo(-55, 4 * p);
      c.lineTo(-16, 5);
      c.quadraticCurveTo(-22, 8, -35, 11 + p * 4);
      c.quadraticCurveTo(7, 15, 13, 0);
      c.fill();
      c.restore();
    }
    diamond(1, 0, 6, "white");
  } else if (s.spirit) {
    poly(c, "#00737ebe", [10, 0, -6, -10, -42, p * 4, -6, 10]);
    line(c, "#94ffff", 2, -34, p * 4, 2, 0);
    oval(c, "#142c49", 0, 0, 11);
    oval(c, "#39e0e6", 0, 0, 9);
    c.rotate(time * 3);
    diamond(0, 0, 9, "#f1ffff");
    if (s.manualRange !== undefined) {
      ring(0, 0, 13, "#fff1a0", 2);
      diamond(0, 0, 5, "#ffd954");
    }
    if (s.star) ring(0, 0, 14, "#d4ffff", 1.6);
  } else {
    for (const side of [-1, 1]) {
      line(
        c,
        "#38164cbe",
        5,
        -9,
        side * 5,
        -39,
        side * (7 + p * 3),
        -64,
        side * 2,
      );
      line(c, "#cf8bff", 1.5, -11, side * 6, -50, side * (5 + p * 3));
    }
    if (s.vx < 0) c.scale(1, -1);
    c.drawImage(shadowFigure(hero.kind), -44, -23, 64, 50);
    line(c, "#dcaaff", 2, 3, -7, 11, -9);
  }
  c.restore();
}
function flashMagic(f, t) {
  const a = 1 - t,
    ease = 1 - a * a;
  c.globalAlpha = a * (quietMotion.matches ? 0.45 : 1);
  if (f.kind === "moonCut") {
    const r = 290 * (0.27 + 0.73 * ease);
    ring(0, 0, r, "#67150f", 9);
    for (let i = 0; i < 3; i++) {
      c.rotate(TAU / 3);
      c.save();
      c.rotate(ease * 2.7);
      c.beginPath();
      c.arc(0, 0, r, -1.7, 0.2);
      c.arc(0, 0, r * 0.81, 0.2, -1.7, true);
      c.fillStyle = "#ce2911c9";
      c.fill();
      ring(0, 0, r - 4, "#ffe599", 6, -1.68, 1.87);
      ring(0, 0, r - 14, "#fff9db", 2, -1.36, 1.55);
      c.restore();
    }
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4,
        d = r * (0.66 + (i % 5) * 0.084);
      leaf(
        c,
        Math.cos(angle) * d,
        Math.sin(angle) * d,
        9,
        angle + t * 6,
        i % 2 ? "#a4000b" : "#ffba3c",
      );
    }
  } else if (f.kind === "constellation") {
    const r = 50 + ease * 108;
    c.rotate(t * 0.7);
    ring(0, 0, r, "#063c67", 5);
    ring(0, 0, r, "#97ffff", 3);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      line(c, "#74fbff", 2, r, 0, r * 0.5, r * 0.866);
      diamond(r, 0, 9, "#073853");
      diamond(r, 0, 6, "#efffff");
    }
  } else {
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      const d = 44 + ease * 147;
      const pts = [25, 0, d * 0.42, 16, d * 0.55, -9, d * 0.74, 9, d, 0];
      line(c, "#451189", 10, ...pts);
      line(c, "#cfacff", 5, ...pts);
      line(c, "white", 2, ...pts);
      diamond(d, 0, 6, "#fff3ff");
    }
  }
}
function thunderAura(h) {
  const angle = quietMotion.matches ? 0 : time * 4;
  ring(h.x, h.y, 57, "#381056", 7, angle, (TAU * h.thunder) / 5);
  ring(h.x, h.y, 57, "#d393ff", 4, angle, (TAU * h.thunder) / 5);
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * TAU) / 3;
    const x = h.x + 57 * Math.cos(a),
      y = h.y + 57 * Math.sin(a);
    diamond(x, y, 7, "#6827a2");
    diamond(x, y, 4, "#fff4ff");
  }
}
