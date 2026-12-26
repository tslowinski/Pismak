import { inflateSync, strFromU8 } from "fflate";
import jsQR from "jsqr";
import {
  MIN_CELLS,
  MAX_CELLS,
  scanGeometry,
  layouts,
  sizes,
  validPaper,
} from "../templates/sheet";
import { markHint, trace, project } from "./vector";

const legacy = [
  "1010001011011001010111100",
  "0000111000000011011100110",
  "1101011110000111011011101",
  "0011010001011110000100001",
  "1010000001011011011110001",
  "1010100101011101000111111",
];
const pl = [..."abcdefghijklmnopqrstuvwxyząćęłńóśźż"]
  .flatMap((c) => [c.toUpperCase(), c])
  .concat([..."0123456789"]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function corners(gray, w, h) {
  const queue = new Int32Array(w * h),
    used = new Uint8Array(w * h),
    boxes = [];
  const min = Math.min(w, h) * 0.013,
    max = Math.max(w, h) * 0.09;
  for (let i = 0; i < gray.length; i++) {
    if (used[i] || gray[i] > 100) continue;
    let lo = w,
      hi = 0,
      top = h,
      bt = 0,
      n = 1;
    queue[0] = i;
    used[i] = 1;
    for (let j = 0; j < n; j++) {
      const p = queue[j],
        x = p % w,
        y = Math.floor(p / w);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
      top = Math.min(top, y);
      bt = Math.max(bt, y);
      for (const q of [p - w, p + w, p - 1, p + 1]) {
        if (!used[q] && gray[q] <= 100) {
          queue[n++] = q;
          used[q] = 1;
        }
      }
    }
    const a = hi - lo + 1,
      b = bt - top + 1;
    if (
      Math.min(a, b) < min ||
      Math.max(a, b) > max ||
      n < 0.43 * a * b ||
      a / b < 0.6 ||
      a / b > 1.65
    )
      continue;
    boxes.push([(hi + lo) / 2, (bt + top) / 2, Math.sqrt(a * b), n / (a * b)]);
  }
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ].map((pt) => {
    const score = (b) => dist(b, pt) / Math.min(w, h) - 0.06 * b[3];
    const best = boxes.sort((a, b) => score(a) - score(b))[0];
    if (!best || score(best) > 0.55) throw Error("markers");
    return best;
  });
}

// An alternate sampling grid can recover narrow QR modules on small phone photos.
// Only retry a crop with plausible dark module coverage.
function readCode(sample, w, h) {
  for (const n of [400, 240, 200, 260, 340]) {
    const data = new Uint8ClampedArray(n * n * 4);
    let dark = 0;
    for (let y = 0; y < n; y++) {
      const v = ((y * 40) / n - 9) / (h - 24);
      for (let x = 0; x < n; x++) {
        const val = sample(1 + ((x * 40) / n - 48) / (w - 24), v);
        const start = (x + y * n) * 4;
        data[start] = data[start + 1] = data[start + 2] = val;
        data[start + 3] = 255;
        if (val < 128) dark++;
      }
    }
    const qr = jsQR(data, n, n, { inversionAttempts: "dontInvert" });
    if (qr) return qr;
    if (dark < n * n * 0.14 || dark > n * n * 0.57) break;
  }
}
function findPage(points, gray, w) {
  for (let r = 0; r < 4; r++) {
    const p = points.slice(r).concat(points.slice(0, r)),
      sample = project(p, gray, w);
    const bits = [0, 1, 2, 3].map((i) => {
      let s = "";
      for (let y = -2; y <= 2; y++)
        for (let x = -2; x <= 2; x++)
          s +=
            sample(
              +(i === 1 || i === 2) + (x * 4) / 536,
              +(i > 1) + (y * 4) / 784,
            ) > 128
              ? "1"
              : "0";
      return legacy.findIndex(
        (key) => [...key].filter((v, j) => v !== s[j]).length <= 2,
      );
    });
    if (bits[0] >= 0 && bits[0] < 3 && bits.slice(1).join() === "3,4,5") {
      const index = bits[0];
      return {
        id: "legacy",
        index,
        total: 3,
        items: pl.slice(index * 30, index * 30 + 30).map((ch) => [ch, 0]),
        sample,
        cell: (i) => [
          (8 + (i % 5) * 104) / 536,
          (50 + Math.floor(i / 5) * 117) / 784,
          104 / 536,
          117 / 784,
        ],
      };
    }
    const ratio = dist(p[0], p[1]) / dist(p[0], p[3]);
    for (const size of ["A4", "Letter", "A5", "A3"]) {
      const land = ratio > 1;
      const { w: W, h: H } = scanGeometry({ size, land, count: 30 });
      const qr = readCode(sample, W, H);
      if (!qr) continue;
      const packed =
        qr.binaryData[0] === 80 &&
        qr.binaryData[1] === 83 &&
        [52, 53, 54].includes(qr.binaryData[2]);
      const current = packed && qr.binaryData[2] === 54;
      const custom = current || (packed && qr.binaryData[2] === 53);
      if (!packed && !qr.data.startsWith("PS3")) continue;
      const payload = packed
        ? strFromU8(
            inflateSync(Uint8Array.from(qr.binaryData.slice(3)), {
              out: new Uint8Array(4096),
            }),
          )
        : qr.data.slice(3);
      const [
        id,
        format,
        wide,
        count,
        index,
        total,
        chars,
        variants,
        ligatures,
        settings,
        margin = 7,
        cellMm = 0,
        model,
      ] = JSON.parse(payload);
      if (
        (model !== undefined &&
          (!current ||
            chars !== "" ||
            !Array.isArray(model) ||
            !model.length ||
            model.length > (wide ? 7 : 9) ||
            !model.every(
              (s) =>
                typeof s === "string" &&
                s.length > 0 &&
                s.length <= 54 &&
                !/\p{C}/u.test(s),
            ))) ||
        typeof id !== "string" ||
        !/^[a-z0-9-]{1,16}$/i.test(id) ||
        !Object.hasOwn(sizes, format) ||
        !Number.isInteger(count) ||
        count < (current ? MIN_CELLS : 6) ||
        count > (current ? MAX_CELLS : 192) ||
        (current && format !== "A4") ||
        ![0, 1].includes(wide) ||
        !validPaper(margin, cellMm) ||
        (!custom && (margin !== 7 || cellMm !== 0)) ||
        (!current && !cellMm && !Object.hasOwn(layouts, count)) ||
        typeof chars !== "string" ||
        !Number.isInteger(index) ||
        !Number.isInteger(total) ||
        index < 0 ||
        index >= total ||
        total > 4096 ||
        typeof variants !== "string" ||
        variants.length > count ||
        !/^[0-4]*$/.test(variants)
      )
        throw Error("markers");
      const lengths = new Map(ligatures),
        symbols = [...chars],
        items = [];
      while (symbols.length) {
        const n = lengths.get(items.length) ?? 1;
        if (![1, 2, 3].includes(n) || items.length >= count)
          throw Error("markers");
        const s = symbols.splice(0, n).join("");
        if (!/^(?:ffi|ffl|fi|fl|ff|[^\p{C}\s])$/u.test(s))
          throw Error("markers");
        items.push([s, Number(variants[items.length] || 0)]);
      }
      const geo = scanGeometry(
        {
          size: format,
          land: wide,
          count,
          margin,
          cellMm,
        },
        current,
      );
      if (geo.count !== count) throw Error("markers");
      return {
        id,
        index,
        total,
        items,
        sample,
        settings,
        size: format,
        land: !!wide,
        margin,
        cellMm,
        current,
        columns: geo.nx,
        count,
        model,
        copyPage: current && items.length === 0,
        cell: (i) => {
          const [x, y, a, b] = geo.cell(i);
          return [
            (x - 12) / (geo.w - 24),
            (y - 12) / (geo.h - 24),
            a / (geo.w - 24),
            b / (geo.h - 24),
          ];
        },
      };
    }
  }
  throw Error("markers");
}

export function scan({ width: w, height: h, data }) {
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++)
    gray[i] = Math.round(
      data[i * 4] * 0.3 + data[i * 4 + 1] * 0.6 + data[i * 4 + 2] * 0.1,
    );
  const { sample, cell, items, ...meta } = findPage(
    corners(gray, w, h),
    gray,
    w,
  );
  if (meta.copyPage) {
    // Project the whole possible writing area. Old PS6 sheets carry no model.
    const [W, H] = meta.land ? [297, 210] : [210, 297];
    const scale = 8,
      origin = 77,
      width = (W - 30) * scale,
      height = (H - 15 - origin) * scale;
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        pixels[y * width + x] = sample(
          (3 + x / scale) / (W - 24),
          (origin - 12 + y / scale) / (H - 24),
        );
    return {
      ...meta,
      glyphs: [],
      writingArea: { pixels, width, height, scale, origin, H },
    };
  }
  const glyphs = items.map(([char, v], i) => {
    const [x, y, a, b] = cell(i),
      n = 240,
      c = new OffscreenCanvas(n, n),
      ctx = c.getContext("2d");
    const image = ctx.createImageData(n, n),
      luma = new Uint8Array(n * n);
    // EN: Keep a small grayscale crop only in memory for visual comparison.
    // PL: Zachowaj mały wycinek w skali szarości tylko w pamięci do porównania.
    const crop = new Uint8Array(120 * 120);
    for (let row = 0; row < 120; row++)
      for (let col = 0; col < 120; col++)
        crop[row * 120 + col] = sample(
          x + (col * a) / 120,
          y + (row * b) / 120,
        );
    let sum = 0,
      amount = 0;
    for (let j = 51; j < 231; j++)
      for (let k = 9; k < 231; k++) {
        const val = sample(x + (k * a) / n, y + (j * b) / n);
        luma[j * n + k] = val;
        sum += val;
        amount++;
      }
    const threshold = Math.min(172, (sum / amount) * 0.7);
    let edge = false,
      ink = 0,
      inkSum = 0;
    for (let j = 52; j < 230; j++)
      for (let k = 10; k < 230; k++) {
        const q = j * n + k;
        if (luma[q] >= threshold) continue;
        let dark = 0;
        for (let r = -1; r <= 1; r++)
          for (let t = -1; t <= 1; t++)
            if (luma[q + r * n + t] < threshold) dark++;
        if (dark >= 4) {
          image.data[4 * q + 3] = 255;
          ink++;
          inkSum += luma[q];
          if (j < 55 || j > 226 || k < 14 || k > 226) edge = true;
        }
      }
    // A single JPEG sample may span several crop pixels. Only bridge a
    // near-threshold gap bracketed by ink on both sides along the same axis.
    // W jasnym piśmie uzupełnij ubytki otoczone tuszem na jednej osi.
    const pale = ink > 0 && inkSum / ink > threshold * 0.86;
    if (pale) {
      function bridge(q, step) {
        let left = 1,
          right = 1;
        while (left <= 4 && luma[q - left * step] >= threshold) left++;
        while (right <= 4 && luma[q + right * step] >= threshold) right++;
        return (
          left + right <= 5 &&
          luma[q - (left + 1) * step] < threshold &&
          luma[q + (right + 1) * step] < threshold
        );
      }
      // Defer writes so that the result does not depend on scan order.
      // Two passes also cover small L-shaped compression artefacts.
      for (let pass = 0; pass < 2; pass++) {
        const gaps = [];
        for (let j = 56; j < 226; j++) {
          for (let k = 14; k < 226; k++) {
            const q = j * n + k;
            if (luma[q] < threshold || luma[q] > threshold + 12) continue;
            if (bridge(q, 1) || bridge(q, n)) gaps.push(q);
          }
        }
        if (!gaps.length) break;
        for (const q of gaps) {
          luma[q] = 0;
          image.data[4 * q + 3] = 255;
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    // Ignore detached fragments of printed descenders along the label boundary.
    // Keep marks above the writing line, including central dots and accents.
    const paths = trace(c).filter(
      (path) =>
        !(
          path.some(([, y]) => y === 52) &&
          path.every(([x, y]) => y <= 56 && (x < 65 || x > 175))
        ),
    );
    const reasons = [];
    if (edge) reasons.push("touchingInk");
    if (paths.length > 12) reasons.push("manyContours");
    if (paths.length && pale) reasons.push("paleInk");
    const hint = markHint(char, paths);
    if (hint) reasons.push(hint);
    return {
      char,
      v,
      paths,
      crop,
      warn: reasons.length > 0,
      reasons,
      threshold: Math.round(threshold),
    };
  });
  return { ...meta, glyphs };
}
