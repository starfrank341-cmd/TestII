// Graphics around the vertical replay. All action comes from capture.py.
async (titles) => {
  const images = {},
    canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  async function asset(file) {
    const image = new Image();
    image.src = "art/" + file;
    await image.decode();
    return image;
  }
  const [bg, logo, brush] = await Promise.all(
    ["dawn.webp", "title.webp", "brush.svg"].map(asset),
  );
  await document.fonts.load("800 40px Mont", "Игра 01");
  const save = (k) => (images[k] = canvas.toDataURL().split(",")[1]);
  function label(text, x, y, size, color, wide = 650) {
    c.textAlign = "center";
    c.font = `800 ${size}px Mont`;
    c.fillStyle = color;
    c.fillText(text, x, y, wide);
  }
  const gold = "#ffdc95",
    ivory = "#fff1d2",
    ink = "#1d1112",
    red = "#a81f10";
  canvas.width = 720;
  canvas.height = 1280;
  c.drawImage(bg, 0, 0, 755, 941, 0, 0, 720, 1280);
  c.drawImage(bg, 835, 0, 838, 941, 0, 472, 720, 808);
  let fade = c.createLinearGradient(0, 462, 0, 554);
  fade.addColorStop(0, "#fae7cd");
  fade.addColorStop(1, "#fae7cd00");
  c.fillStyle = fade;
  c.fillRect(0, 462, 720, 92);
  c.drawImage(logo, 80, 40, 560, 329);
  c.drawImage(brush, 115, 365, 490, 90);
  label("СЫГРАЙ БЕСПЛАТНО", 360, 422, 30, ivory);
  label("Android   /   Браузер", 360, 507, 28, ink);
  save("end");
  for (const [name, title] of Object.entries(titles)) {
    c.fillStyle = ink;
    c.fillRect(0, 0, 720, 1280);
    c.drawImage(bg, 0, 0, 1100, 300, 0, 0, 720, 198);
    c.fillStyle = "#fff0d355";
    c.fillRect(0, 0, 720, 198);
    c.drawImage(brush, 198, 30, 324, 62);
    label("АЛЫЙ РОНИН", 360, 70, 25, ivory);
    label(title, 360, 156, 56, ink, 634);
    c.drawImage(bg, 0, 522, 1560, 419, 0, 1000, 720, 280);
    c.fillStyle = "#1c1012e4";
    c.fillRect(0, 1000, 720, 280);
    c.fillStyle = "#dfab62";
    for (const y of [195, 1000]) c.fillRect(0, y, 720, 5);
    c.fillStyle = "#b58852";
    for (const x of [251, 468]) c.fillRect(x, 1040, 1, 77);
    label("ЖИЗНИ", 144, 1056, 22, gold);
    label("ВОЛНА", 360, 1056, 22, gold);
    c.fillRect(138, 1162, 184, 1);
    c.fillRect(398, 1162, 184, 1);
    c.save();
    c.translate(360, 1162);
    c.rotate(Math.PI / 4);
    c.fillStyle = "#cd3926";
    c.fillRect(-10, -10, 20, 20);
    c.restore();
    save(name);
  }
  canvas.width = 200;
  canvas.height = 40;
  for (const [k, v] of Object.entries({
    bossHP: "ЖИЗНИ БОССА",
    time: "ВРЕМЯ",
    foes: "ВРАГИ",
    chain: "СЕРИЯ",
    got: "ПОБЕДА",
    loss: "ПОРАЖЕНИЕ",
    pick: "ВЫБОР",
    old: "ВЕРСИЯ",
  })) {
    c.clearRect(0, 0, 200, 40);
    label(v, 100, 29, 22, gold, 192);
    save(k);
  }
  return images;
};
