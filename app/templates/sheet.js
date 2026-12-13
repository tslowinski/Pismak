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
export function geometry(o) {
  let [w, h] = sizes[o.size],
    [nx, ny] = layouts[o.count];
  if (o.land) {
    [w, h] = [h, w];
    [nx, ny] = [ny, nx];
  }
  const side = Math.min((w - 26) / nx, (h - 57) / ny);
  const cell = (i) => [
    (w - side * nx) / 2 + (i % nx) * side,
    Math.min(42 + (h - 57 - side * ny) / 2, h - 16.4 - side * ny) +
      Math.floor(i / nx) * side,
    side,
    side,
  ];
  return {
    w,
    h,
    cell,
    side,
    anchors: [
      [12, 12],
      [w - 12, 12],
      [w - 12, h - 12],
      [12, h - 12],
    ],
  };
}
// EN: Keep the original presets for existing sheets. Dense grids need 15 mm cells.
// PL: Zachowaj starsze układy. Gęste siatki wymagają pól o boku 15 mm.
export function capacities(options) {
  return Object.keys(layouts)
    .map(Number)
    .filter((count) => {
      if (count <= 90) return true;
      if ((count === 180 && !options.land) || (count === 192 && options.land))
        return false;
      return geometry({ ...options, count }).side >= 15;
    });
}
export function draw(o, items, index, total, scale = 7, preview = false) {
  const { w, h, anchors, cell } = geometry(o);
  const c = canvas(Math.round(w * scale), Math.round(h * scale));
  const ctx = c.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "black";
  anchors.forEach(([x, y]) => ctx.fillRect(x - 4, y - 4, 8, 8));
  ctx.font = "800 6px Manrope";
  ctx.fillText("Pismak", 22, 15);
  ctx.font = "3px sans-serif";
  ctx.fillText(o.id + "  •  " + (index + 1) + " / " + total, 22, 22);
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
  const body = JSON.stringify([
    o.id,
    o.size,
    +o.land,
    +o.count,
    index,
    total,
    chars,
    variants,
    ligatures,
    o.settings,
  ]);
  const payload =
    o.count > 90
      ? [
          {
            mode: "byte",
            data: new Uint8Array([80, 83, 52, ...deflateSync(strToU8(body))]),
          },
        ]
      : "PS3" + body;
  const code = QR.create(payload, { errorCorrectionLevel: "M" }).modules;
  const unit = (32 * scale) / code.size;
  ctx.save();
  ctx.resetTransform();
  for (let y = 0; y < code.size; y++)
    for (let x = 0; x < code.size; x++)
      if (code.get(y, x)) {
        const x0 = Math.round(x * unit),
          y0 = Math.round(y * unit);
        ctx.fillRect(
          Math.round((w - 56) * scale) + x0,
          Math.round(7 * scale) + y0,
          Math.round((x + 1) * unit) - x0,
          Math.round((y + 1) * unit) - y0,
        );
      }
  ctx.restore();
  ctx.font = "2.6px sans-serif";
  ctx.fillText(
    o.ui === "pl"
      ? "Pisz ciemnym pisakiem na dolnej linii."
      : "Write in dark ink on the lower line.",
    22,
    30,
    w - 84,
  );
  for (const [i, [ch, v]] of items.entries()) {
    const [x, y, a, b] = cell(i);
    ctx.lineWidth = 0.25;
    ctx.strokeStyle = o.eco ? "#ddd" : "#b6b9c3";
    ctx.strokeRect(x, y, a, b);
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
    ctx.lineWidth = +o.line;
    if (o.guides)
      for (const f of [0.35, 0.56, 0.77]) {
        ctx.setLineDash(f === 0.77 ? [] : [0.9, 0.8]);
        ctx.beginPath();
        ctx.moveTo(x + 0.04 * a, y + f * b);
        ctx.lineTo(x + 0.96 * a, y + f * b);
        ctx.stroke();
      }
    if (
      preview &&
      index === 0 &&
      i < 8 &&
      /^[a-zA-ZąĄćĆęĘłŁńŃóÓśŚźŹżŻ]$/.test(ch)
    ) {
      ctx.fillStyle = "#3046cc";
      ctx.font = "550 " + b * 0.69 + "px Caveat";
      ctx.textAlign = "center";
      ctx.fillText(ch, x + a * 0.5, y + b * 0.77);
      ctx.textAlign = "left";
    }
  }
  return c;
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
    );
    doc.addImage(c.toDataURL("image/jpeg", 0.97), "JPEG", 0, 0, w, h);
    c.width = 0;
    await progress(i + 1, selection.length);
  }
  return doc.output("arraybuffer");
}
export function specimen(text, face, sz) {
  const doc = new jsPDF();
  let c, ctx, x, y;
  function page() {
    c = canvas(1240, 1754);
    ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    ctx.font = sz + "px " + face;
    x = 60;
    y = 60 + sz;
  }
  const emit = () =>
    doc.addImage(c.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 210, 297);
  page();
  for (const s of text.normalize("NFC").split(/(\s)/u)) {
    const w = ctx.measureText(s).width;
    if (x + w > 1180 || s === "\n") {
      x = 60;
      y += sz * 1.35;
    }
    if (y > 1690) {
      emit();
      doc.addPage();
      page();
    }
    ctx.fillText(s, x, y, 1120);
    x += w;
  }
  emit();
  return doc.output("arraybuffer");
}

export async function printSheets(o, pages, progress) {
  if (!pages.length) throw Error("empty");
  if (pages.length > 20) throw Error("printLimit");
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
    for (let i = 0; i < pages.length; i++) {
      host.append(
        draw(o, pages[i], i, pages.length, Math.min(10, 3000 / Math.max(w, h))),
      );
      await progress(i + 1, pages.length);
    }
    document.getElementById("busy").close();
    window.print();
  } finally {
    host.remove();
    style.remove();
  }
}
