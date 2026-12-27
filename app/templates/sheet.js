import { deflateSync, strToU8 } from "fflate";
import QR from "qrcode";
import { jsPDF } from "jspdf";
export const sizes = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
};
export const layouts = {
  6: [2, 3],
  12: [3, 4],
  20: [4, 5],
  30: [5, 6],
  42: [6, 7],
  56: [7, 8],
  72: [8, 9],
  80: [8, 10],
  90: [9, 10],
  120: [10, 12],
  165: [11, 15],
  180: [10, 18],
  192: [12, 16],
};
export function canvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
// Geometry is relative to the corner markers. Scale the entire drawing
// uniformly so that the QR reader can locate it before knowing its margin.
export const MIN_CELLS = 4,
  MAX_CELLS = 16;
export function capacities() {
  return Array.from(
    { length: MAX_CELLS - MIN_CELLS + 1 },
    (_, i) => i + MIN_CELLS,
  );
}
export function geometry(o) {
  return scanGeometry({ ...o, size: "A4" }, true);
}
// Older QR codes use the original fixed grids or derive the count from millimetres.
export function scanGeometry(o, current = false) {
  const [short, long] = sizes[o.size];
  const [w, h] = o.land ? [long, short] : [short, long];
  const margin = Number(o.margin ?? 7),
    mm = Number(o.cellMm ?? 0);
  if (!validPaper(margin, mm)) throw Error("badfile");
  const factor = (short - 2 * margin) / (short - 14);
  const dx = (w * (1 - factor)) / 2,
    dy = (h * (1 - factor)) / 2;
  let nx, ny, unit;
  if (current) {
    if (
      !Number.isInteger(o.count) ||
      o.count < MIN_CELLS ||
      o.count > MAX_CELLS
    )
      throw Error("badfile");
    let best = 0;
    for (let cols = 1; cols <= o.count; cols++) {
      const rows = Math.ceil(o.count / cols);
      const side = Math.min((w - 26) / cols, (h - 57) / rows);
      if (side > best || (side === best && cols * rows < nx * ny)) {
        nx = cols;
        ny = rows;
        best = side;
      }
    }
    unit = mm ? mm / factor : best;
  } else if (mm) {
    unit = mm / factor;
    const cols = Math.floor((w - 26) / unit + 1e-8),
      rows = Math.floor((h - 57) / unit + 1e-8);
    nx = ny = 1;
    // Keep a complete rectangular grid within the QR payload budget.
    for (let n = 1; n <= cols; n++) {
      const m = Math.min(rows, Math.floor(192 / n));
      if (
        n * m > nx * ny ||
        (n * m === nx * ny &&
          Math.abs(n / m - cols / rows) < Math.abs(nx / ny - cols / rows))
      ) {
        nx = n;
        ny = m;
      }
    }
  } else {
    [nx, ny] = layouts[o.count];
    if (o.land) [nx, ny] = [ny, nx];
    unit = Math.min((w - 26) / nx, (h - 57) / ny);
  }
  const cell = (i) => [
    (w - unit * nx) / 2 + (i % nx) * unit,
    Math.min(42 + (h - 57 - unit * ny) / 2, h - 16.4 - unit * ny) +
      Math.floor(i / nx) * unit,
    unit,
    unit,
  ];
  return {
    w,
    h,
    nx,
    ny,
    count: current ? o.count : nx * ny,
    side: unit * factor,
    cell,
    factor,
    dx,
    dy,
    anchors: [
      [12, 12],
      [w - 12, 12],
      [w - 12, h - 12],
      [12, h - 12],
    ],
  };
}
export function validPaper(margin, cellMm) {
  return (
    Number.isInteger(margin) &&
    margin >= 7 &&
    margin <= 20 &&
    (cellMm === 0 ||
      (Number.isInteger(2 * cellMm) && cellMm >= 10 && cellMm <= 35))
  );
}
function visibleCells(items) {
  return items.length && items.length < MIN_CELLS
    ? [
        ...items,
        ...Array.from({ length: MIN_CELLS - items.length }, () => ["", 0]),
      ]
    : items;
}
function sheetCode(o, items, index, total) {
  // A PS6 page with no glyphs is a copy exercise, never a grid to segment.
  const model = items.lines;
  if (model) items = [];
  const chars = items.map(([char]) => char).join("");
  const variants = items
    .map(([, v]) => v)
    .join("")
    .replace(/0+$/, "");
  const ligatures = items
    .map(([s], i) =>
      s.length > 1 && /^[a-z]+$/.test(s) ? [i, s.length] : null,
    )
    .filter(Boolean);
  const meta = [
    o.id,
    "A4",
    +o.land,
    +o.count,
    index,
    total,
    chars,
    variants,
    ligatures,
    o.settings,
  ];
  // PS6 stores the chosen page capacity independently of the cell dimensions.
  meta.push(+o.margin, +o.cellMm);
  // Keep QR modules large on photographs. Embed rows only when the selection does not fit.
  if (model && !o.settings) meta.push(model);
  const payload = [
    {
      mode: "byte",
      data: new Uint8Array([
        80,
        83,
        54,
        ...deflateSync(strToU8(JSON.stringify(meta))),
      ]),
    },
  ];
  return QR.create(payload, { errorCorrectionLevel: "M" }).modules;
}
// These marks stay 50 physical millimetres apart even when margins change.
function ruler(factor, line) {
  line(22, 36, 22 + 50 / factor, 36);
  for (let i = 0; i <= 5; i++) {
    const x = 22 + (10 * i) / factor;
    line(x, 36 - (i === 0 || i === 5 ? 1.5 : 0.8), x, 36.8);
  }
}
// Shared by preview, print and the raster layer of the PDF.
function practice(ctx, o, ch, x, y, side, factor) {
  ctx.save();
  ctx.translate(x + side / 2, y + side * 0.77);
  const step = Math.min(5 / factor, side * 0.21);
  const cols = Math.floor((side * 0.45) / step);
  const top = -side * 0.55,
    bottom = side * 0.16;
  const rows = Math.floor(-top / step);
  const last = Math.floor(bottom / step);
  if (o.squares) {
    ctx.strokeStyle = o.eco ? "#f1f1f1" : "#e2e5eb";
    ctx.lineWidth = 0.13 / factor;
    ctx.beginPath();
    for (let i = -cols; i <= cols; i++) {
      ctx.moveTo(i * step, top);
      ctx.lineTo(i * step, bottom);
    }
    for (let i = -rows; i <= last; i++) {
      ctx.moveTo(-side * 0.45, i * step);
      ctx.lineTo(side * 0.45, i * step);
    }
    ctx.stroke();
  }
  if (o.marks === "dots" || o.marks === "drops") {
    ctx.fillStyle = o.eco ? "#e2e2e2" : "#c3cad6";
    const r = Math.min(0.31 / factor, step * 0.085);
    ctx.beginPath();
    for (let i = -cols; i <= cols; i++)
      for (let j = -rows; j <= last; j++) {
        const u = i * step,
          v = j * step;
        if (o.marks === "drops") {
          ctx.moveTo(u, v - 2 * r);
          ctx.bezierCurveTo(u - r, v - r / 2, u - 1.6 * r, v + r, u, v + r);
          ctx.bezierCurveTo(u + 1.6 * r, v + r, u + r, v - r / 2, u, v - 2 * r);
        } else {
          ctx.moveTo(u + r, v);
          ctx.arc(u, v, r, 0, Math.PI * 2);
        }
      }
    ctx.fill();
  }
  if (o.shadows) {
    ctx.fillStyle = o.eco ? "#e7e7e7" : "#cdd3df";
    ctx.font = "550 100px Caveat, Sheet, sans-serif";
    ctx.textAlign = "center";
    const m = ctx.measureText(ch);
    const scale =
      side *
      Math.min(
        0.69 / 100,
        0.52 / Math.max(1, m.actualBoundingBoxAscent),
        0.16 / Math.max(1, m.actualBoundingBoxDescent),
        0.84 / Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      );
    ctx.scale(scale, scale);
    ctx.fillText(
      ch,
      (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      0,
    );
  }
  ctx.restore();
}
const passages = {
  bs: "Jutros smo šetali uz rijeku i slušali pjesmu ptica.",
  cy: "Roedd y plant yn chwarae wrth y dŵr ar ddiwrnod braf.",
  eu: "Gaur goizean txoriak entzun ditugu ibaiaren ondoan.",
  ga: "Bhí an ghrian ag taitneamh ar an loch ar maidin.",
  gd: "Bha a’ ghrian a’ deàrrsadh air an loch sa mhadainn.",
  mk: "Утрово шетавме покрај реката и слушавме како пеат птиците.",
  mt: "Dalgħodu mxejna ħdejn il-baħar u smajna l-għasafar.",
  sq: "Sot në mëngjes ecëm pranë lumit dhe dëgjuam zogjtë.",
  pl: "W piątek Józek wziął łódź i popłynął na wyspę. Tuż przy brzegu bóbr ciągnął gałąź. W cieniu sosny ktoś zaczął grać na flecie. Echo niosło muzykę przez cały dzień. Wieczorem Ewa wygrała quiz o filmach Pixara i Marvela.",
  en: "The quick brown fox jumps over the lazy dog. Five boxing wizards jump quickly.",
  de: "Falsches Üben von Xylophonmusik quält jeden größeren Zwerg.",
  fr: "Portez ce vieux whisky au juge blond qui fume.",
  es: "El veloz murciélago hindú comía feliz cardillo y kiwi. La cigüeña tocaba el saxofón detrás del palenque de paja.",
  it: "Questa mattina abbiamo fatto una passeggiata lungo il fiume.",
  uk: "На березі річки під вербою діти читали цікаву книжку.",
  ru: "Съешь же ещё этих мягких французских булок да выпей чаю.",
  cs: "Příliš žluťoučký kůň úpěl ďábelské ódy.",
  sk: "Kŕdeľ ďatľov učí koňa žrať kôru.",
  pt: "Hoje o céu está azul e as crianças brincam no jardim.",
  nl: "De snelle bruine vos springt over de luie hond.",
  sv: "På morgonen såg vi en räv vid sjön.",
  fi: "Tänään aurinko paistaa ja linnut laulavat metsässä.",
  da: "Den hurtige brune ræv hopper over den dovne hund.",
  no: "Den raske brune reven hopper over den late hunden.",
  ro: "În fiecare dimineață merg pe jos până la școală.",
  hu: "Árvíztűrő tükörfúrógép.",
  tr: "Pijamalı hasta yağız şoföre çabuk güvendi.",
  el: "Το πρωί περπατήσαμε δίπλα στη θάλασσα.",
  be: "Раніцай мы пайшлі да ракі і ўбачылі белую птушку.",
  bg: "В ранното утро птиците запяха край реката.",
  ca: "Aquest matí hem passejat per la plaça del poble.",
  eo: "La suno brilas kaj la birdoj kantas en la ĝardeno.",
  et: "Täna paistab päike ja linnud laulavad õues.",
  hr: "Jutros smo šetali uz rijeku i slušali pjesmu ptica.",
  is: "Í morgun gengum við niður að sjónum.",
  lt: "Šį rytą ėjome prie upės ir klausėmės paukščių.",
  lv: "Šorīt mēs gājām gar upi un klausījāmies putnu dziesmās.",
  sl: "Zjutraj smo se sprehodili ob reki in poslušali ptice.",
  sr: "Јутрос смо шетали поред реке и слушали птице.",
  vi: "Buổi sáng, chúng tôi đi dạo bên bờ sông và nghe chim hót.",
};
export function copyPages(items, language, options) {
  if (!options.appendCopy) return [];
  const letters = [
    ...new Set(items.map(([ch]) => ch).filter((ch) => /^\p{L}+$/u.test(ch))),
  ];
  if (!letters.length) return [];
  const width = options.land ? 54 : 38,
    rows = options.land ? 7 : 9;
  const lines = [];
  const passage = passages[language];
  if (passage) {
    let line = "";
    for (const word of passage.split(" ")) {
      if (line && line.length + word.length + 1 > width) {
        lines.push(line);
        line = "";
      }
      line += (line ? " " : "") + word;
    }
    lines.push(line);
  }
  for (const upper of [false, true]) {
    const group = letters.filter((s) => /^\p{Lu}/u.test(s) === upper);
    let line = "";
    for (const ch of group) {
      if (line.length + ch.length > width) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
    if (line) lines.push(line);
  }
  const pages = [];
  for (let i = 0; i < lines.length; i += rows)
    pages.push({ lines: lines.slice(i, i + rows) });
  return pages;
}
export function copyLayout(count, h) {
  const top = 67 + (count - 1) * 7;
  const start = top + 10,
    end = h - 21;
  const n = Math.max(count, Math.floor((end - start) / 16));
  return { top, start, end, n, pitch: (end - start) / n };
}
function drawCopy(ctx, o, lines, w, h) {
  const pl = o.ui === "pl";
  ctx.fillStyle = "#263451";
  ctx.font = "800 5px Manrope";
  ctx.fillText(pl ? "Pismo ciągłe" : "Continuous writing", 15, 49);
  ctx.font = "4.6px Sheet";
  lines.forEach((line, i) => ctx.fillText(line, 15, 59 + i * 7, w - 30));
  const { top, start, n, pitch } = copyLayout(lines.length, h);
  ctx.fillStyle = "#eff2f8";
  ctx.fillRect(15, top, w - 30, 10);
  ctx.fillStyle = "#364460";
  ctx.font = "800 3.4px Manrope";
  ctx.fillText(pl ? "Twoje pismo" : "Your handwriting", 19, top + 6.3);
  for (let i = 1; i <= n; i++) {
    const y = start + i * pitch;
    ctx.strokeStyle = o.eco ? "#ddd" : "#acb7c9";
    ctx.lineWidth = 0.18;
    ctx.beginPath();
    ctx.moveTo(15, y);
    ctx.lineTo(w - 15, y);
    ctx.stroke();
  }
}
export function draw(o, items, index, total, scale = 7, pdf = false) {
  if (items.length > o.count) throw Error("badfile");
  const { w, h, anchors, cell, factor, dx, dy } = geometry(o);
  const c = canvas(Math.round(w * scale), Math.round(h * scale));
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "black";
  ctx.translate(dx, dy);
  ctx.scale(factor, factor);
  if (!pdf) anchors.forEach(([x, y]) => ctx.fillRect(x - 4, y - 4, 8, 8));
  ctx.font = "800 6px Manrope";
  ctx.fillText("Pismak", 22, 15);
  ctx.font = "3px sans-serif";
  ctx.fillText(o.id + "  •  " + (index + 1) + " / " + total, 22, 22);
  if (!pdf) {
    const code = sheetCode(o, items, index, total);
    const unit = (32 * scale * factor) / code.size;
    ctx.save();
    ctx.resetTransform();
    for (let y = 0; y < code.size; y++)
      for (let x = 0; x < code.size; x++)
        if (code.get(y, x)) {
          const x0 = Math.round(x * unit),
            y0 = Math.round(y * unit);
          ctx.fillRect(
            Math.round((dx + (w - 56) * factor) * scale) + x0,
            Math.round((dy + 7 * factor) * scale) + y0,
            Math.round((x + 1) * unit) - x0,
            Math.round((y + 1) * unit) - y0,
          );
        }
    ctx.restore();
  }
  ctx.font = "2.6px sans-serif";
  ctx.fillText(
    items.lines
      ? o.ui === "pl"
        ? "Przepisuj wiersz po wierszu. Zeskanuj całą stronę razem z kratkami."
        : "Copy one line per rule. Scan this entire page along with the grids."
      : o.ui === "pl"
        ? "Pisz ciemnym pisakiem na dolnej linii."
        : "Write in dark ink on the lower line.",
    22,
    30,
    w - 84,
  );
  ctx.fillText("50 mm", 24 + 50 / factor, 36.8);
  if (!pdf) {
    ctx.lineWidth = 0.2 / factor;
    ctx.beginPath();
    ruler(factor, (x, y, a, b) => {
      ctx.moveTo(x, y);
      ctx.lineTo(a, b);
    });
    ctx.stroke();
  }
  if (items.lines) {
    drawCopy(ctx, o, items.lines, w, h);
    return c;
  }
  for (const [i, [ch, v]] of visibleCells(items).entries()) {
    const [x, y, a, b] = cell(i);
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = o.eco ? "#ddd" : "#b6b9c3";
    if (!pdf) ctx.strokeRect(x, y, a, b);
    if (ch) practice(ctx, o, ch, x, y, a, factor);
    ctx.fillStyle = "#24253b";
    ctx.font = "bold " + Math.min(5, b * 0.145) + "px Sheet, sans-serif";
    ctx.textAlign = o.left ? "right" : "left";
    ctx.fillText(
      ch + (v ? " ·" + (v + 1) : ""),
      x + (o.left ? 0.94 : 0.06) * a,
      y + 0.17 * b,
      0.88 * a,
    );
    ctx.textAlign = "left";
    ctx.strokeStyle = o.eco ? "#ebebeb" : o.level;
    ctx.lineWidth = +o.line / factor;
    if (!pdf && o.guides)
      for (const f of [0.35, 0.56, 0.77]) {
        ctx.setLineDash(f === 0.77 ? [] : [0.9, 0.8]);
        ctx.beginPath();
        ctx.moveTo(x + 0.04 * a, y + f * b);
        ctx.lineTo(x + 0.96 * a, y + f * b);
        ctx.stroke();
      }
  }
  return c;
}
// Keep labels rasterized for script coverage. Draw QR modules in one fill
// to avoid white seams between neighbouring black squares in PDF viewers.
function vectorLayer(doc, o, items, index, total) {
  const { w, anchors, factor: f, dx, dy, cell } = geometry(o);
  const x = (v) => dx + v * f,
    y = (v) => dy + v * f;
  const code = sheetCode(o, items, index, total),
    u = 32 / code.size;
  doc.saveGraphicsState();
  doc.setFillColor(0);
  for (const [a, b] of anchors)
    doc.rect(x(a - 4), y(b - 4), 8 * f, 8 * f, null);
  for (let row = 0; row < code.size; row++) {
    for (let col = 0; col < code.size;) {
      if (!code.get(row, col)) {
        col++;
        continue;
      }
      const start = col;
      while (col < code.size && code.get(row, col)) col++;
      doc.rect(
        x(w - 56 + start * u),
        y(7 + row * u),
        (col - start) * u * f,
        u * f,
        null,
      );
    }
  }
  doc.fill();
  doc.setDrawColor(0).setLineWidth(0.2);
  ruler(f, (a, b, c, d) => doc.line(x(a), y(b), x(c), y(d)));
  doc.setDrawColor(o.eco ? "#dddddd" : "#b6b9c3").setLineWidth(0.25 * f);
  if (items.lines) {
    doc.restoreGraphicsState();
    return;
  }
  const cells = visibleCells(items).map((_, i) => cell(i));
  for (const [a, b, d] of cells) doc.rect(x(a), y(b), d * f, d * f, "S");
  if (o.guides) {
    doc.setDrawColor(o.eco ? "#ebebeb" : o.level).setLineWidth(+o.line);
    for (const k of [0.35, 0.56, 0.77]) {
      doc.setLineDashPattern(k === 0.77 ? [] : [0.9 * f, 0.8 * f], 0);
      for (const [a, b, d] of cells)
        doc.line(x(a + 0.04 * d), y(b + k * d), x(a + 0.96 * d), y(b + k * d));
    }
  }
  doc.restoreGraphicsState();
}
export async function sheetPDF(o, pages, selection, progress) {
  const { w, h } = geometry(o);
  const setup = {
    format: [w, h],
    orientation: o.land ? "landscape" : "portrait",
    unit: "mm",
    compress: true,
  };
  const doc = new jsPDF(setup);
  for (const [i, p] of selection.entries()) {
    if (i) doc.addPage(setup.format, setup.orientation);
    const c = draw(
      o,
      pages[p],
      p,
      pages.length,
      Math.min(10, 3300 / Math.max(w, h)),
      true,
    );
    doc.addImage(c.toDataURL("image/jpeg", 0.97), "JPEG", 0, 0, w, h);
    c.width = 0;
    vectorLayer(doc, o, pages[p], p, pages.length);
    await progress(i + 1, selection.length);
  }
  return doc.output("arraybuffer");
}
// Wrap with the actual font metrics. Keep kerning and ligatures within each line.
// Łam tekst według metryk fontu, zachowując kerning i ligatury w obrębie wiersza.
export function specimenLines(text, fits) {
  const lines = [];
  let segmenter;
  for (const paragraph of text
    .normalize("NFC")
    .split(/\r\n?|\n|\u2028|\u2029/u)) {
    let line = "",
      spaces = "";
    for (const part of paragraph.replaceAll("\t", "    ").split(/( +)/u)) {
      if (!part) continue;
      if (part.startsWith(" ")) {
        spaces = part;
        continue;
      }
      const candidate = line + spaces + part;
      if (fits(candidate)) {
        line = candidate;
        spaces = "";
        continue;
      }
      if (line) lines.push(line);
      line = "";
      spaces = "";
      if (fits(part)) {
        line = part;
        continue;
      }
      // A word can span several lines. Never compress it with fillText(maxWidth).
      if (typeof Intl.Segmenter === "function")
        segmenter ??= new Intl.Segmenter(undefined, {
          granularity: "grapheme",
        });
      const pieces = segmenter
        ? segmenter.segment(part)
        : part.match(/\P{M}\p{M}*|\p{M}+/gu);
      for (const piece of pieces) {
        const letter = piece.segment ?? piece;
        if (line && !fits(line + letter)) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}
export function specimen(text, face, sz) {
  const c = canvas(1240, 1754),
    ctx = c.getContext("2d");
  ctx.font = sz + "px " + face;
  const margin = 60;
  const fits = (s) => {
    const m = ctx.measureText(s);
    return (
      Math.max(0, m.actualBoundingBoxLeft) +
        Math.max(m.width, m.actualBoundingBoxRight) <=
      c.width - 2 * margin
    );
  };
  if (!text.trim()) throw Error("emptySpecimen");
  const lines = specimenLines(text, fits);
  const pages = [[]];
  let top = margin;
  for (const line of lines) {
    const m = ctx.measureText(line);
    const ascent = Math.max(sz * 1.1, m.actualBoundingBoxAscent);
    const descent = Math.max(sz * 0.45, m.actualBoundingBoxDescent);
    if (top + ascent + descent > c.height - margin) {
      if (pages.length === 20) throw Error("specimenLimit");
      pages.push([]);
      top = margin;
    }
    pages
      .at(-1)
      .push([
        line,
        margin + Math.max(0, m.actualBoundingBoxLeft),
        top + ascent,
      ]);
    top += ascent + descent + sz * 0.05;
  }
  const doc = new jsPDF({ format: "a4" });
  for (const [i, lines] of pages.entries()) {
    if (i) doc.addPage();
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    for (const [line, x, y] of lines) if (line) ctx.fillText(line, x, y);
    doc.addImage(c.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
  }
  c.width = 0;
  return doc.output("arraybuffer");
}

export async function printSheets(
  o,
  pages,
  progress,
  selection = pages.map((_, i) => i),
) {
  if (!selection.length) throw Error("empty");
  if (selection.length > 20) throw Error("printLimit");
  const { w, h } = geometry(o);
  const host = document.createElement("div");
  host.id = "printSheets";
  const style = document.createElement("style");
  style.textContent =
    "@media print {@page { size: " +
    w +
    "mm " +
    h +
    "mm; margin:0 } body > :not(#printSheets){display:none!important} #printSheets{display:block} #printSheets canvas{width:" +
    w +
    "mm;height:" +
    h +
    "mm;display:block;break-inside:avoid} #printSheets canvas+canvas{break-before:page}}";
  try {
    document.head.append(style);
    document.body.append(host);
    for (const [position, i] of selection.entries()) {
      host.append(
        draw(o, pages[i], i, pages.length, Math.min(10, 3000 / Math.max(w, h))),
      );
      await progress(position + 1, selection.length);
    }
    document.getElementById("busy").close();
    window.print();
  } finally {
    host.remove();
    style.remove();
  }
}
