"use strict";
// Ink strips share the brush edges and gold rule of the encounter scenes.
const gold = "#f7cf82",
  rice = "#fff1d2";
function strip(x, y, w, h, fill = "#201719f5") {
  c.save();
  c.translate(x, y);
  poly(c, fill, [
    0,
    3,
    w * 0.44,
    1,
    w - 3,
    0,
    w - 10,
    h * 0.23,
    w,
    h * 0.2,
    w - 9,
    h * 0.75,
    w - 2,
    h - 4,
    w * 0.63,
    h - 2,
    5,
    h,
    11,
    h * 0.73,
    1,
    h * 0.76,
    6,
    h * 0.32,
  ]);
  for (let i = 0; i < 5; i++) {
    const dy = 3 + ((h - 6) * i) / 4;
    line(
      c,
      fill,
      1.8,
      Math.sin(i * 3) * 6,
      dy,
      w + Math.cos(i * 5) * 5,
      dy - 2,
    );
  }
  line(c, "#d4ab6599", 1.3, 12, h - 4, w - 13, h - 6);
  c.restore();
}
function diamond(x, y, r, color) {
  poly(c, color, [x - r, y, x, y - r, x + r, y, x, y + r]);
}
function portraitBadge(id, x, y, r) {
  c.save();
  c.translate(x, y);
  oval(c, "#201619", 0, 0, r + 4);
  ring(0, 0, r + 1, gold, 2.1);
  oval(c, ["#aa3119", "#087c80", "#634589"][id], 0, 0, r - 2);
  c.beginPath();
  c.arc(0, 0, r - 2, 0, TAU);
  c.clip();
  c.translate(-r * 0.1, -r * 1.09);
  paintPortrait(c, id, r * 2.9, 0);
  c.restore();
}
function statusInk(h, small) {
  const tiny = W < 860;
  const w = tiny ? 172 : small ? 205 : 296;
  const low = h.hp <= 2;
  const x = tiny ? 12 : small ? 17 : 86,
    end = w - 9;
  const span = end - x;
  c.save();
  c.translate(11, 10);
  strip(
    tiny || small ? 0 : 32,
    0,
    w - (tiny || small ? 0 : 32) + 10,
    92,
    low ? "#70111bf7" : "#1c1517f5",
  );
  if (!small) portraitBadge(h.kind, 43, 43, 36);
  text("♥", x + 1, 19, 24, "#ff6050", "left");
  text(h.hp + " / " + h.max, end, 19, 26, rice, "right");
  if (!tiny) text(roster[h.kind].name, x + 28, 20, 16, gold, "left");
  const segment = span / h.max;
  for (let i = 0; i < h.max; i++) {
    const a = x + i * segment,
      b = a + segment - 2,
      lit = i < h.hp;
    const bright = h.vigor && h.hp === h.max;
    poly(c, lit ? (bright ? "#f6ae33" : "#ef3932") : "#614542", [
      a + 3,
      36,
      b + 3,
      36,
      b,
      55,
      a,
      55,
    ]);
    if (lit) line(c, bright ? "#fff0ab" : "#ff8b67", 2, a + 4, 38, b + 1, 38);
  }
  for (let i = 0; i < h.need; i++)
    diamond(
      x + ((i + 0.5) * span) / h.need,
      65,
      5.4,
      i < h.charge ? gold : "#856657",
    );
  text(score + " очк.", x, 79, 14, rice, "left");
  if (h.slow > 0) text("❄", end - 6, 78, 19, "#9ae8ff");
  if (combo > 1) {
    strip(4, 92, 159, 33);
    text("Серия ×" + combo, 82, 107, 17, gold);
    line(c, "#eea343", 3, 16, 121, 16 + (130 * comboTime) / 2.6, 121);
  }
  c.restore();
}
function keyStrip(x, key, title, value, ready) {
  const w = 236,
    y = H - 72;
  strip(x, y, w, 56);
  const k = key.length === 1 ? 35 : 79;
  const left = x + 16;
  c.save();
  c.translate(left, y + 10);
  poly(c, ready ? "#a02816" : "#574646", [0, 0, k, 0, k - 2, 34, 0, 36]);
  text(key, k / 2, 18, key.length === 1 ? 20 : 13, rice);
  c.restore();
  text(title, left + k + 10, y + 17, 16, rice, "left");
  text(value, left + k + 10, y + 36, 15, ready ? "#98e5bd" : gold, "left");
}
