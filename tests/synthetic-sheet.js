import { readInk } from "../app/processing/ink";
import { geometry, draw } from "../app/templates/sheet";
import { scan } from "../app/processing/scan";
import { fresh, list, langs, settings } from "../static/js/project";

window.languageCount = langs.length;

async function photograph(c, mode) {
  const photo = document.createElement("canvas");
  const angle =
    {
      tiny: 90,
      low: 90,
      small: 180,
      rotation: 8,
      photo: 4,
      high: 0,
      light: 0,
      faint: 0,
    }[mode] ?? 2;
  const rad = (angle * Math.PI) / 180;
  photo.width = Math.ceil(
    Math.abs(c.width * Math.cos(rad)) + Math.abs(c.height * Math.sin(rad)),
  );
  photo.height = Math.ceil(
    Math.abs(c.height * Math.cos(rad)) + Math.abs(c.width * Math.sin(rad)),
  );
  const d = photo.getContext("2d");
  d.fillStyle = "#444";
  d.fillRect(0, 0, photo.width, photo.height);
  d.translate(photo.width / 2, photo.height / 2);
  d.rotate(rad);
  if (mode === "pencil") d.filter = "brightness(78%) blur(0.55px)";
  if (mode === "photo") d.filter = "brightness(78%) blur(0.65px)";
  d.drawImage(c, -c.width / 2, -c.height / 2);
  d.resetTransform();
  d.filter = "none";
  if (mode === "gradient") {
    const grad = d.createLinearGradient(0, 0, photo.width, photo.height);
    grad.addColorStop(0, "rgba(0,0,0,0.5)");
    grad.addColorStop(1, "rgba(0,0,0,0.05)");
    d.fillStyle = grad;
    d.fillRect(0, 0, photo.width, photo.height);
  }
  if (mode !== "high") {
    const bitmap = await createImageBitmap(
      await new Promise((r) => photo.toBlob(r, "image/jpeg", 0.84)),
    );
    d.drawImage(bitmap, 0, 0);
    bitmap.close();
  }
  const pixels = d.getImageData(0, 0, photo.width, photo.height);
  photo.width = 0;
  return pixels;
}

window.scanCase = async (n, mode) => {
  const lang = langs[n % langs.length],
    count = 4 + (Math.floor(n / langs.length) % 13),
    land = n >= 13 * langs.length;
  const p = fresh();
  p.languages = [lang];
  p.count = count;
  p.id = "ps" + (n + 12345);
  Object.assign(p.options, {
    land,
    margin: String([7, 10, 15, 20][n % 4]),
    cellMm: ["0", "10", "0", "35", "0", "18.5", "0"][n % 7],
    marks: ["dots", "drops", "none"][n % 3],
  });
  const opt = {
    ...p.options,
    id: p.id,
    count,
    ui: "pl",
    settings: settings(p),
  };
  const { pages } = list(p),
    index = (n * 17) % pages.length,
    cells = pages[index],
    { cell } = geometry(opt);
  if (mode === "darkLines")
    Object.assign(opt, { level: "#b6bbc3", line: "0.3" });
  const scale = { small: 3.5, tiny: 3, low: 4, high: 10 }[mode] ?? 6;
  const c = draw(opt, cells, index, pages.length, scale),
    ctx = c.getContext("2d");
  // Two disjoint contours per marked cell. Every third cell has just the printed guides.
  const ink = [];
  cells.forEach((g, i) => {
    if (i % 3 === 1) return;
    ink.push(i);
    const [x, y, a] = cell(i);
    ctx.fillStyle = ["darkLines", "pencil", "gradient", "faint"].includes(mode)
      ? "#999999"
      : mode === "light"
        ? "#a4a4a4"
        : "#1c2741";
    ctx.fillRect(x + 0.46 * a, y + 0.43 * a, a * 0.065, a * 0.34);
    ctx.fillRect(x + 0.46 * a, y + 0.29 * a, a * 0.065, a * 0.065);
  });
  const result = {
    mode,
    n,
    lang,
    count,
    land,
    mm: opt.cellMm,
    margin: opt.margin,
    ink: ink.length,
    empty: cells.length - ink.length,
  };
  const pixels = await photograph(c, mode);
  c.width = 0;
  try {
    const s = scan(pixels);
    if (
      s.id !== p.id ||
      s.index !== index ||
      s.total !== pages.length ||
      s.count !== count ||
      s.land !== land ||
      JSON.stringify(s.glyphs.map((g) => [g.char, g.v])) !==
        JSON.stringify(cells)
    )
      throw Error("mapping");
    const contours = s.glyphs.map((g) => g.paths.length);
    result.loss = ink.filter((i) => !contours[i]).length;
    result.dot = ink.filter((i) => contours[i] === 1).length;
    result.extra = ink.filter((i) => contours[i] > 2).length;
    result.ghost = contours.filter((v, i) => !ink.includes(i) && v).length;
  } catch (e) {
    result.error = e.message;
  }
  return result;
};

// A small compression gap can split one stem. A white gap must remain open.
// Ubytek po kompresji może przeciąć kreskę. Biały odstęp musi zostać.
window.checkInkGaps = () => {
  const spot = new Uint8Array(240 * 240).fill(255);
  for (let y = 183; y < 187; y++) spot.fill(165, 240 * y + 69, 240 * y + 73);
  if (
    readInk(spot, 169, "g").paths.length ||
    readInk(spot, 169, ".").paths.length !== 1
  )
    throw Error("guide fragment or punctuation");
  for (let y = 110; y < 160; y++) spot.fill(165, 240 * y + 110, 240 * y + 120);
  if (readInk(spot, 169, "ą").paths.length !== 2) throw Error("detached mark");
  if (readInk(spot, 169, "1").paths.length !== 1)
    throw Error("guide next to digit");
  for (const [gap, shade, expected] of [
    [5, 173, 1],
    [5, 174, 2],
    [5, 255, 2],
    [6, 170, 2],
    [4, 178, 1],
  ]) {
    for (const horizontal of [false, true]) {
      const pixels = new Uint8Array(240 * 240).fill(255);
      for (let y = 85; y < 155; y++)
        for (let x = 112; x < 126; x++)
          pixels[horizontal ? 240 * x + y : 240 * y + x] =
            y >= 115 && y < 115 + gap ? shade : 160;
      const before = pixels.slice();
      const { paths } = readInk(pixels, 169);
      if (paths.length !== expected || pixels.some((v, i) => v !== before[i]))
        throw Error(
          JSON.stringify({
            gap,
            shade,
            horizontal,
            expected,
            found: paths.length,
          }),
        );
    }
  }
};
