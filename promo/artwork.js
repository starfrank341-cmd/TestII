async () => {
  const img = async (src) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    return im;
  };
  const bg = await img("art/dawn.webp"),
    logo = await img("art/title.webp"),
    paint = await img("art/brush.svg");
  await document.fonts.load("800 32px Mont", "Тест 11");
  const media = {};
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const save = (file, mime = "image/png") =>
    (media[file] = canvas.toDataURL(mime, 0.94).split(",")[1]);
  for (let id = 0; id < 4; id++) {
    canvas.width = 480;
    canvas.height = 390;
    ctx.translate(240, 0);
    legacy.firstSun = id === 3 ? 2 : 1;
    cel(ctx, id % 3, [11, 0, 9, 0][id], 300, 352);
    save(["ronin", "aya", "ren", "first-sun"][id] + ".png");
  }
  canvas.width = 1200;
  canvas.height = 630;
  ctx.drawImage(bg, 0, -22, 1200, 675);
  ctx.drawImage(logo, 86, 68, 470, 276);
  ctx.drawImage(paint, 61, 361, 520, 99);
  const label = (t, f, col, x, y) => {
    ctx.fillStyle = col;
    ctx.textAlign = "center";
    ctx.font = "800 " + f + "px Mont";
    ctx.fillText(t, x, y);
  };
  label("ОТКРЫТЫЙ ТЕСТ", 31, "#fff1c8", 317, 420);
  label("Бесплатно  /  Android и браузер", 24, "#2c1913", 317, 500);
  save("cover.jpg", "image/jpeg");
  canvas.width = canvas.height = 640;
  ctx.drawImage(bg, 0, 0, 910, 910, 0, 0, 640, 640);
  oval(ctx, "#b92210", 320, 315, 285);
  oval(ctx, "#ffe3a2", 320, 315, 262);
  oval(ctx, "#281a1c", 320, 315, 255);
  ctx.translate(342, 0);
  cel(ctx, 0, 0, 484, 562);
  save("avatar.png");
  const small = document.createElement("canvas");
  small.width = small.height = 112;
  small.getContext("2d").drawImage(canvas, 0, 0, 112, 112);
  media["icon.png"] = small.toDataURL().split(",")[1];
  return media;
};
