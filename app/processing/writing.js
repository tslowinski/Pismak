import { createWorker } from "tesseract.js";
import { canvas } from "../templates/sheet";
import { trace, project } from "./vector";

// Adaptive threshold removes slow variations in paper brightness.
// Lokalny próg kompensuje nierównomierne oświetlenie papieru.
// Require a bright sheet on a dark background with all four edges visible.
// Prostuj jasną kartkę wyłącznie przy widocznych krawędziach na ciemnym tle.
function rectify(page) {
  const { width: w, height: h } = page;
  if (Math.min(w, h) < 200) return;
  const ctx = page.getContext("2d", { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (d[i * 4] + 2 * d[i * 4 + 1] + d[i * 4 + 2]) >> 2;
  const corners = [];
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    let best = Infinity,
      point;
    for (let j = 0; j < h * 0.32; j += 2) {
      const y = sy === 1 ? j : h - 1 - j;
      for (let i = 0; i < w * 0.32; i += 2) {
        const x = sx === 1 ? i : w - 1 - i;
        const index = y * w + x;
        if (
          gray[index] < 188 ||
          gray[index + sx * 4] < 188 ||
          gray[index + sy * 4 * w] < 188
        )
          continue;
        const cost = i / w + j / h;
        if (cost < best) {
          point = [x, y];
          best = cost;
        }
        break;
      }
    }
    if (
      !point ||
      point[0] < 5 ||
      point[0] > w - 6 ||
      point[1] < 5 ||
      point[1] > h - 6
    )
      return;
    corners.push(point);
  }
  const sample = project(corners, gray, w);
  for (let edge = 0; edge < 4; edge++) {
    let valid = 0;
    for (let i = 1; i <= 19; i++) {
      const t = i / 20;
      const at = (r) =>
        [
          () => sample(t, r),
          () => sample(1 - r, t),
          () => sample(t, 1 - r),
          () => sample(r, t),
        ][edge]();
      if (at(0.012) - at(-0.008) > 38) valid++;
    }
    if (valid < 15) return;
  }
  const dist = (i, j) =>
    Math.hypot(corners[i][0] - corners[j][0], corners[i][1] - corners[j][1]);
  const width = Math.min(w, Math.round(Math.max(dist(0, 1), dist(2, 3))));
  const height = Math.min(h, Math.round(Math.max(dist(1, 2), dist(3, 0))));
  const out = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      out.data[i] =
        out.data[i + 1] =
        out.data[i + 2] =
          sample(0.006 + (0.988 * x) / width, 0.006 + (0.988 * y) / height);
      out.data[i + 3] = 255;
    }
  page.width = width;
  page.height = height;
  ctx.putImageData(out, 0, 0);
}

// Suppress long notebook rules, preserving strokes that cross them.
// Usuń długie linie zeszytu, zachowując przecinające je kreski.
function removeRules(mask, w, h) {
  function sweep(n, count, step, stride) {
    const before = mask.slice();
    for (let j = 0; j < count; j++) {
      let start = 0;
      for (let i = 0; i <= n; i++) {
        if (i < n && before[j * stride + i * step]) continue;
        if (i - start > n * 0.32) {
          for (let k = start; k < i; k++) {
            const index = j * stride + k * step;
            let a = j,
              b = j;
            while (a > 0 && j - a < 8 && before[index - (j - a + 1) * stride])
              a--;
            while (
              b < count - 1 &&
              b - j < 8 &&
              before[index + (b - j + 1) * stride]
            )
              b++;
            if (b - a < Math.max(3, Math.round(n / 300))) mask[index] = 0;
          }
        }
        start = i + 1;
      }
    }
  }
  sweep(w, h, 1, w);
  sweep(h, w, w, 1);
}
function inkMask(page, clean) {
  const { width: w, height: h } = page,
    ctx = page.getContext("2d", { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, w, h),
    d = image.data,
    stride = w + 1;
  const integral = new Uint32Array(stride * (h + 1)),
    radius = Math.max(12, Math.round(w / 48));
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) {
      const k = 4 * (y * w + x);
      d[k] = (d[k] + 2 * d[k + 1] + d[k + 2]) >> 2;
      sum += d[k];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + sum;
    }
  }
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const a = Math.max(0, y - radius),
      b = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const l = Math.max(0, x - radius),
        r = Math.min(w, x + radius + 1);
      const avg =
        (integral[b * stride + r] -
          integral[a * stride + r] -
          integral[b * stride + l] +
          integral[a * stride + l]) /
        ((r - l) * (b - a));
      mask[y * w + x] = d[4 * (y * w + x)] < Math.min(200, avg - 34);
    }
  }
  if (clean) removeRules(mask, w, h);
  // Estimate the skew using horizontal projections of sampled ink pixels.
  // Oszacuj nachylenie wierszy z rzutów poziomych próbek atramentu.
  const points = [];
  for (
    let i = 0;
    i < mask.length;
    i += Math.max(1, Math.floor(mask.length / 250000))
  )
    if (mask[i]) points.push(i % w, Math.floor(i / w));
  let slope = 0,
    best = 0;
  for (let k = -24; k <= 24; k++) {
    const bins = new Uint32Array(h + w),
      m = k / 240;
    let score = 0;
    for (let j = 0; j < points.length; j += 2)
      score += bins[
        Math.round(points[j + 1] + w / 2 - m * (points[j] - w / 2))
      ]++;
    if (score > best) {
      best = score;
      slope = m;
    }
  }
  const rows = new Uint32Array(h),
    corrected = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    const dy = Math.round((x - w / 2) * slope);
    for (let y = 0; y < h; y++) {
      const i = y * w + x,
        dark = mask[i + dy * w] || 0;
      corrected[i] = dark;
    }
  }
  if (clean) removeRules(corrected, w, h);
  for (let i = 0; i < corrected.length; i++) {
    rows[Math.floor(i / w)] += corrected[i];
    d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = corrected[i] ? 0 : 255;
  }
  ctx.putImageData(image, 0, 0);
  return { rows, d };
}
function detect(page, clean) {
  const { width: w, height: h } = page,
    { rows, d } = inkMask(page, clean);
  const bands = [],
    gap = Math.max(3, Math.round(w / 160));
  for (let y = 0; y < h; y++)
    if (rows[y] >= Math.max(2, w / 900) && rows[y] < w * 0.82) {
      const last = bands.at(-1);
      if (!last || y - last.end > gap) bands.push({ start: y, end: y + 1 });
      else last.end = y + 1;
    }
  return extract(page, d, bands);
}
function extract(page, d, bands) {
  const w = page.width,
    lines = [];
  for (const { start, end } of bands) {
    const height = end - start;
    if (height < Math.max(5, w / 220)) continue;
    const projection = new Uint16Array(w);
    for (let y = start; y < end; y++)
      for (let x = 0; x < w; x++) if (!d[4 * (y * w + x)]) projection[x]++;
    const x = projection.findIndex((n) => n > 1),
      right = projection.findLastIndex((n) => n > 1) + 1;
    if (right - x < 5) continue;
    // Cut parallel to the dominant stroke angle, then restore the original slant.
    // Tnij wzdłuż kresek i przywróć pierwotne pochylenie podczas wycinania.
    const pad = Math.ceil(height * 0.32),
      width = right - x + 2 * pad;
    let slant = 0,
      score = 0;
    const bins = new Uint16Array(width);
    for (let m = -0.6; m < 0.61; m += 0.05) {
      bins.fill(0);
      let energy = 0;
      for (let j = 0; j < height; j++) {
        const dx = Math.round((j - height / 2) * m) + pad;
        for (let i = 0; i < right - x; i++)
          if (!d[4 * ((j + start) * w + x + i)]) energy += bins[i + dx]++;
      }
      energy *= 1 - 0.14 * m * m;
      if (energy > score) {
        score = energy;
        slant = m;
      }
    }
    const temp = canvas(width, height),
      ctx = temp.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
    ctx.setTransform(1, 0, slant, 1, pad - (height * slant) / 2, 0);
    ctx.drawImage(page, x, start, right - x, height, 0, 0, right - x, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    bins.fill(0);
    for (let i = 0; i < width * height; i++)
      if (data[4 * i] < 160) bins[i % width]++;
    const left = bins.findIndex((n) => n > 1),
      limit = bins.findLastIndex((n) => n > 1) + 1;
    if (limit - left < 5) continue;
    const strip = canvas(limit - left, height);
    strip.getContext("2d").drawImage(temp, -left, 0);
    const source = new Uint8Array(Math.ceil((w * height) / 8));
    for (let i = 0; i < w * height; i++)
      if (!d[4 * (start * w + i)]) source[i >> 3] |= 1 << (i % 8);
    lines.push({
      source,
      width: w,
      x: x + left - pad,
      start,
      end,
      strip,
      slant,
      pixels: bins.slice(left, limit),
      words: [],
    });
  }
  if (!lines.length) throw Error("noLines");
  if (lines.length > 100) throw Error("limit");
  return lines;
}
// Rebuild only the affected rows from a packed monochrome copy.
// Odtwórz zmieniane wiersze z jednobitowej kopii skanu.
export function reshape(rows, percent) {
  const { width: w, start, page: pageNumber } = rows[0],
    end = rows.at(-1).end,
    h = end - start;
  const c = canvas(w, h),
    ctx = c.getContext("2d"),
    im = ctx.createImageData(w, h);
  im.data.fill(255);
  for (const row of rows)
    for (let i = 0; i < w * (row.end - row.start); i++) {
      if (row.source[i >> 3] & (1 << (i % 8))) {
        const pos = 4 * ((row.start - start) * w + i);
        im.data[pos] = im.data[pos + 1] = im.data[pos + 2] = 0;
      }
    }
  ctx.putImageData(im, 0, 0);
  const cut = Math.round((h * percent) / 100);
  const bands = percent
    ? [
        { start: 0, end: cut },
        { start: cut, end: h },
      ]
    : [{ start: 0, end: h }];
  const result = extract(c, im.data, bands);
  if (result.length !== bands.length) throw Error("noLines");
  for (const l of result) {
    l.start += start;
    l.end += start;
    l.page = pageNumber;
  }
  return result;
}
async function recognize(page, lang) {
  let worker,
    timer,
    expired = false;
  const task = async () => {
    worker = await createWorker(lang, 1, {
      workerPath: "/runtime/worker.min.js",
      corePath: "/runtime/tesseract-core-lstm.wasm.js",
      langPath: "/runtime",
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: () => {},
    });
    if (expired) {
      await worker.terminate();
      return;
    }
    await worker.setParameters({ tessedit_pageseg_mode: "6" });
    return (await worker.recognize(page, {}, { tsv: true })).data.tsv;
  };
  try {
    return await Promise.race([
      task(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), 60000);
      }),
    ]);
  } finally {
    expired = true;
    clearTimeout(timer);
    await worker?.terminate();
  }
}
export async function inspect(page, lang, clean) {
  rectify(page);
  const lines = detect(page, clean);
  if (lang !== "off") {
    try {
      const tsv = await recognize(page, lang);
      for (const record of tsv.split("\n")) {
        const parts = record.split("\t");
        if (parts[0] !== "5" || !parts[11]?.trim()) continue;
        const [x, y, w, h] = parts.slice(6, 10).map(Number);
        const line = lines.find(
          (l) => l.start <= y + h / 2 && l.end > y + h / 2,
        );
        if (line)
          line.words.push({
            x: x - line.x,
            w,
            confidence: Number(parts[10]),
            text: parts[11].trim(),
          });
      }
    } catch (e) {
      console.warn("OCR", e);
    }
  }
  page.width = 0;
  for (const l of lines) l.words.sort((a, b) => a.x - b.x);
  return lines;
}
// Align the transcription to valleys between strokes, even when letters touch.
// Dopasuj transkrypcję do przerw i przewężeń między połączonymi literami.
export function segment(line, value) {
  const { pixels, strip } = line;
  const words = value
    .normalize("NFC")
    .replace(/\p{C}/gu, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const chars = [...words.join("")],
    n = chars.length,
    w = pixels.length;
  if (!n || n > w || n > 180) return { chars: [], cuts: [] };
  const ctx = strip.getContext("2d");
  ctx.font = "48px Caveat, sans-serif";
  const targets = [0];
  const aligned = words.length === line.words.length;
  const full = ctx.measureText(words.join(" ")).width;
  let offset = 0;
  for (const [i, word] of words.entries()) {
    const box = aligned
      ? line.words[i]
      : { x: (offset * w) / full, w: (ctx.measureText(word).width * w) / full };
    const widths = [...word].map((c) => Math.max(4, ctx.measureText(c).width));
    const sum = widths.reduce((a, b) => a + b, 0);
    let pos = box.x;
    if (i) targets[targets.length - 1] = (targets.at(-1) + pos) / 2;
    for (const a of widths) {
      pos += (a * box.w) / sum;
      targets.push(pos);
    }
    offset += ctx.measureText(word + " ").width;
  }
  targets[n] = w;
  const prefix = new Uint32Array(w + 1);
  for (let i = 0; i < w; i++) prefix[i + 1] = prefix[i] + pixels[i];
  const unit = w / n;
  let prev = [{ x: 0, cost: 0 }];
  for (let i = 1; i <= n; i++) {
    const center = Math.min(w - n + i, Math.max(i, Math.round(targets[i])));
    const radius = i === n ? 0 : Math.min(75, Math.ceil(unit * 0.85));
    const next = [];
    for (
      let x = Math.max(i, center - radius);
      x <= Math.min(w - n + i, center + radius);
      x++
    ) {
      const ink = i === n ? 0 : (pixels[x - 1] + pixels[x]) / strip.height;
      const penalty = ink * 3 + ((x - center) / unit) ** 2;
      let cost = Infinity,
        parent;
      for (const p of prev)
        if (p.x < x) {
          const c =
            p.cost +
            penalty +
            (prefix[x] - prefix[p.x] < 3 ? 50 : 0) +
            0.95 * ((x - p.x - (targets[i] - targets[i - 1])) / unit) ** 2;
          if (c < cost) {
            cost = c;
            parent = p;
          }
        }
      if (parent) next.push({ x, cost, parent });
    }
    prev = next;
  }
  const cuts = [];
  for (let node = prev[0]; node; node = node.parent) cuts.unshift(node.x);
  if (cuts.length !== n + 1) return { chars: [], cuts: [] };
  return { chars, cuts };
}
export function drawSample(ctx, { strip, cuts, slant }, i) {
  const x = cuts[i],
    w = cuts[i + 1] - x,
    h = strip.height;
  const scale = Math.min(154 / h, 210 / (w + h * Math.abs(slant)));
  ctx.save();
  const ratio = ctx.canvas.width / 240;
  ctx.scale(ratio, ratio);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 240, 240);
  ctx.translate(120, 135);
  ctx.scale(scale, scale);
  ctx.transform(1, 0, -slant, 1, 0, 0);
  ctx.drawImage(strip, x, 0, w, h, -w / 2, -h / 2, w, h);
  ctx.restore();
}
export function sample(line, i) {
  const { chars } = line;
  const char = chars[i];
  const c = canvas(240),
    ctx = c.getContext("2d");
  drawSample(ctx, line, i);
  const paths = trace(c);
  if (!paths.length) return;
  const small = canvas(120),
    s = small.getContext("2d");
  s.drawImage(c, 0, 0, 120, 120);
  const data = s.getImageData(0, 0, 120, 120).data;
  const crop = Uint8Array.from({ length: 14400 }, (_, j) => data[j * 4]);
  return { char, v: 0, paths, crop, warn: true };
}
