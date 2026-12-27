import { joinedCuts } from "./joins";
import { readDigits } from "./digits";
import { createWorker } from "tesseract.js";
import { canvas, copyLayout } from "../templates/sheet";
import { markHint, trace, project } from "./vector";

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
    // Require page-spanning ink before removing short vertical rule fragments.
    // Krótkie fragmenty usuwaj tylko w kolumnach z długą linią.
    const shortRun = Math.round(n * 0.08);
    for (let j = 0; j < count; j++) {
      let start = 0;
      let threshold = n * 0.32;
      if (step === w) {
        let coverage = 0;
        for (let i = 0; i < n; i++) coverage += before[j * stride + i * step];
        if (coverage > n * 0.4) threshold = shortRun;
      }
      for (let i = 0; i <= n; i++) {
        if (i < n && before[j * stride + i * step]) continue;
        if (i - start > threshold) {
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
// Remove isolated dust by component size, keeping connected strokes and dots.
// Usuwaj drobiny według wielkości, zachowując połączone kreski i kropki.
function denoise(mask, w, h) {
  const min = Math.max(3, Math.min(10, Math.round((w * h) / 900000)));
  const queue = new Int32Array(min);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== 1) continue;
    let size = 1,
      connected = false;
    queue[0] = i;
    mask[i] = 2;
    for (let j = 0; j < size && size < min && !connected; j++) {
      const k = queue[j],
        x = k % w;
      for (let dy = -1; dy <= 1 && size < min; dy++) {
        for (let dx = -1; dx <= 1 && size < min; dx++) {
          if (x + dx < 0 || x + dx >= w) continue;
          const q = k + dy * w + dx;
          if (mask[q] === 3) connected = true;
          if (mask[q] !== 1) continue;
          mask[q] = 2;
          queue[size++] = q;
        }
      }
    }
    for (let j = 0; j < size; j++)
      mask[queue[j]] = connected || size >= min ? 3 : 0;
  }
  for (let i = 0; i < mask.length; i++) mask[i] = mask[i] ? 1 : 0;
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
  const strong = new Uint32Array(h);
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
      const gray = d[4 * (y * w + x)];
      if (gray < Math.min(200, avg - 34)) {
        mask[y * w + x] = 1;
        strong[y]++;
      } else if (gray < Math.min(232, avg - 22)) mask[y * w + x] = 2;
    }
  }
  // Enable light pencil strokes only where there is little dark ink.
  // Wzmocnij jasne kreski tylko w pasach bez wyraźnego ciemnego pisma.
  for (let y = 0; y < h; y++) {
    let dark = 0;
    for (let j = Math.max(0, y - radius); j <= Math.min(h - 1, y + radius); j++)
      dark += strong[j];
    const weak = dark < Math.max(3, radius * w * 0.002) ? 1 : 0;
    for (let i = y * w; i < (y + 1) * w; i++) if (mask[i] === 2) mask[i] = weak;
  }
  if (clean) removeRules(mask, w, h);
  denoise(mask, w, h);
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
  denoise(corrected, w, h);
  for (let i = 0; i < corrected.length; i++) {
    rows[Math.floor(i / w)] += corrected[i];
    d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = corrected[i] ? 0 : 255;
  }
  ctx.putImageData(image, 0, 0);
  return { rows, d };
}
// Keep the physical row number even when the writer skipped one or more rules.
export function inspectExercise(area, model) {
  const { pixels, width: w, height: h, scale, origin, H } = area;
  const { start, pitch, n } = copyLayout(model.length, H);
  const mask = new Uint8Array(w * h);
  const first = Math.round((start - origin + 0.6) * scale);
  // Local background estimate rejects light rules and uneven illumination.
  for (let y = first; y < h; y += 32)
    for (let x = 0; x < w; x += 32) {
      let light = 0;
      const bottom = Math.min(h, y + 32),
        right = Math.min(w, x + 32);
      for (let j = y; j < bottom; j += 2)
        for (let i = x; i < right; i += 2)
          light = Math.max(light, pixels[j * w + i]);
      const threshold = Math.min(157, light * 0.68);
      for (let j = y; j < bottom; j++)
        for (let i = x; i < right; i++)
          mask[j * w + i] = pixels[j * w + i] < threshold ? 1 : 0;
    }
  removeRules(mask, w, h);
  denoise(mask, w, h);
  const page = canvas(w, h),
    ctx = page.getContext("2d"),
    image = ctx.createImageData(w, h);
  image.data.fill(255);
  const rows = new Uint16Array(h);
  for (let i = 0; i < mask.length; i++)
    if (mask[i]) {
      image.data.fill(0, 4 * i, 4 * i + 3);
      rows[Math.floor(i / w)]++;
    }
  const bands = [];
  for (let i = 0; i < n; i++) {
    const boundary = (k) =>
      Math.min(h, Math.round((start + (k + 0.26) * pitch - origin) * scale));
    let a = i ? boundary(i) : first,
      b = boundary(i + 1);
    while (a < b && rows[a] < 2) a++;
    while (b > a && rows[b - 1] < 2) b--;
    if (b - a < Math.max(8, scale * pitch * 0.1)) continue;
    let mass = 0;
    for (let y = a; y < b; y++) mass += rows[y];
    if (mass >= 35) bands.push({ start: a, end: b, row: i });
  }
  if (!bands.length) return [];
  ctx.putImageData(image, 0, 0);
  try {
    const lines = extract(page, image.data, bands);
    for (const l of lines) {
      l.rule = bands.find((b) => b.start === l.start).row;
      l.model = model[l.rule] ?? "";
      // A few strokes cannot account for a whole sentence. Keep the model as a hint.
      const letters = [...l.model.replace(/\s/g, "")].length;
      l.short =
        letters >= 5 &&
        l.strip.width < letters * Math.max(5, l.strip.height * 0.18);
    }
    return lines;
  } catch (e) {
    if (e.message === "noLines") return [];
    throw e;
  } finally {
    page.width = 0;
  }
}
function detect(page, clean) {
  const { width: w, height: h } = page,
    { rows, d } = inkMask(page, clean);
  const bands = [],
    gap = Math.max(3, Math.round(w / 160));
  for (let y = 0; y < h; y++)
    if (rows[y] >= Math.max(3, w / 900) && rows[y] < w * 0.82) {
      const last = bands.at(-1);
      if (!last || y - last.end > gap) bands.push({ start: y, end: y + 1 });
      else last.end = y + 1;
    }
  // Group detached accents and dots with the body directly below.
  // Przypisz odłączone kropki i akcenty do liter tuż pod nimi.
  for (let i = bands.length - 2; i >= 0; i--) {
    const mark = bands[i],
      body = bands[i + 1],
      height = body.end - body.start;
    if (
      mark.end - mark.start > Math.min(height * 0.4, w / 50) ||
      body.start - mark.end > Math.min(height * 0.52, w / 30)
    )
      continue;
    let matches = 0,
      total = 0;
    const columns = new Uint8Array(w);
    for (let y = body.start; y < body.end; y++)
      for (let x = 0; x < w; x++) if (!d[4 * (y * w + x)]) columns[x] = 1;
    const range = Math.ceil(height * 0.35);
    for (let y = mark.start; y < mark.end; y++)
      for (let x = 0; x < w; x++)
        if (!d[4 * (y * w + x)]) {
          total++;
          if (
            columns.subarray(Math.max(0, x - range), x + range + 1).includes(1)
          )
            matches++;
        }
    if (total && matches >= total * 0.65) {
      body.start = mark.start;
      bands.splice(i, 1);
    }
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
      columns: projection,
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
// Keep original outlines and use a separate OCR view for upright, scaled rows.
// Oryginalne kontury pozostają w projekcie. OCR czyta wyprostowaną kopię.
function upright(lines, shear = 0, stretch = 1) {
  const regions = [];
  let y = 14,
    width = 0;
  for (const l of lines) {
    const scale = Math.min(
      48 / l.strip.height,
      3200 / (stretch * l.strip.width),
      2,
    );
    const w = Math.round(scale * stretch * l.strip.width),
      h = Math.max(1, Math.round(scale * l.strip.height));
    regions.push({ line: l, scale: scale * stretch, start: y, end: y + h, w });
    width = Math.max(width, w);
    y += h + 24;
  }
  const c = canvas(width + 40, y),
    ctx = c.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  for (const { line, start, end, w } of regions) {
    // Change the OCR copy only, around each row's midline. The 20px margin
    // covers the largest displacement (48 * 0.23 / 2).
    // Pochylamy tylko kopię do OCR względem środka każdego wiersza.
    ctx.setTransform(1, 0, shear, 1, (-shear * (start + end)) / 2, 0);
    ctx.drawImage(line.strip, 20, start, w, end - start);
  }
  return { c, regions };
}
function collect(tsv, regions) {
  for (const record of tsv.split("\n")) {
    const parts = record.split("\t");
    if (parts[0] !== "5" || !parts[11]?.trim()) continue;
    const [x, y, w, h] = parts.slice(6, 10).map(Number);
    const region = regions.find(
      (r) => r.start <= y + h / 2 && r.end > y + h / 2,
    );
    if (!region) continue;
    const { line, scale } = region;
    const left = scale ? (x - 20) / scale : x - line.x;
    region.words.push({
      x: left,
      w: w / (scale || 1),
      confidence: Number(parts[10]),
      text: parts[11].trim(),
    });
  }
  for (const r of regions) r.words.sort((a, b) => a.x - b.x);
}
function quality(words) {
  if (!words.length) return -1;
  let total = 0,
    length = 0;
  for (const word of words) {
    const n = word.text.length;
    total += word.confidence * n;
    length += n;
  }
  return total / length;
}
// Compare overlapping words only. Never slide labels along the rest of the line.
// Łącz tylko pokrywające się słowa, bez przesuwania dalszych etykiet.
function overlaps(word, other) {
  return (
    Math.min(word.x + word.w, other.x + other.w) - Math.max(word.x, other.x) >
    0.65 * Math.max(word.w, other.w)
  );
}

// Offer an individual replacement only if the boxes match in both directions.
// Wymagaj jednoznacznego dopasowania słów w obu odczytach.
export function wordSuggestions(line) {
  if (line.digits || line.personal) {
    const chars = [...line.value.matchAll(/\S/gu)];
    if (chars.length !== line.words.length) return [];
    return line.words.flatMap(({ text, runnerUp, confidence }, index) => {
      if (
        !runnerUp ||
        chars[index][0] !== text ||
        (!line.personal && confidence >= 75)
      )
        return [];
      const start = chars[index].index;
      const replacement =
        line.value.slice(0, start) +
        runnerUp +
        line.value.slice(start + text.length);
      return replacement.length <= 180
        ? [{ index, start, word: text, alternative: runnerUp, replacement }]
        : [];
    });
  }
  const tokens = [...line.value.matchAll(/\S+/gu)];
  if (tokens.length !== line.words.length || !line.alternatives?.length)
    return [];
  const options = [];
  for (const [index, word] of line.words.entries()) {
    const token = tokens[index];
    if (word.confidence >= 86 || token[0] !== word.text) continue;
    const seen = new Set([word.text]);
    for (const reading of line.alternatives) {
      const matches = reading.filter((other) => overlaps(word, other));
      if (matches.length !== 1) continue;
      const [candidate] = matches;
      if (
        seen.has(candidate.text) ||
        /[\s\p{C}]/u.test(candidate.text) ||
        line.words.some((other) => other !== word && overlaps(other, candidate))
      )
        continue;
      seen.add(candidate.text);
      const start = token.index,
        end = start + token[0].length;
      const replacement =
        line.value.slice(0, start) + candidate.text + line.value.slice(end);
      if (replacement.length <= 180)
        options.push({
          index,
          start,
          word: word.text,
          alternative: candidate.text,
          replacement,
        });
    }
  }
  return options;
}

function combine(line, other) {
  const original = line.words;
  const [first, second] =
    !original.length ||
    (quality(original) < 80 && quality(other) > quality(original) + 10)
      ? [other, original]
      : [original, other];
  const best = first.map((word) => {
    const matches = second.filter((b) => overlaps(word, b));
    const candidate = matches[0];
    if (
      matches.length !== 1 ||
      first.some((a) => a !== word && overlaps(a, candidate)) ||
      word.confidence >= 80 ||
      candidate.confidence < 88 ||
      candidate.confidence <= word.confidence + 15
    )
      return word;
    return candidate;
  });
  line.words = best;
  keepAlternatives(line, [original, ...(line.alternatives ?? []), other]);
}

function keepAlternatives(line, candidates) {
  const text = (words) => words.map((a) => a.text).join(" ");
  const seen = new Set([text(line.words)]);
  line.alternatives = candidates.filter((words) => {
    const value = text(words);
    if (!value || seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
// Look at the same ink twice more. Keep the engine's original confidence and
// coordinates so a repeated mistake still appears in the review queue.
// Zgodność odczytów służy tylko do wyboru. Nie zawyżaj pewności OCR.
export function consensus(line, additional) {
  const sources = [line.words, ...additional];
  const ranked = sources.map((words, index) =>
    words.map((word) => {
      const support = sources.filter(
        (row, i) =>
          i !== index &&
          row.some((b) => word.text === b.text && overlaps(word, b)),
      ).length;
      return {
        ...word,
        confidence: word.confidence + 8 * support,
        original: word,
      };
    }),
  );
  let best = ranked[0];
  for (const row of ranked.slice(1)) {
    if (
      !best.length ||
      (quality(best) < 80 && quality(row) > quality(best) + 10)
    )
      best = row;
  }
  line.words = best.map((word) => {
    if (word.confidence >= 80) return word.original;
    let choice = word;
    for (const row of ranked) {
      const matches = row.filter((b) => overlaps(word, b));
      const candidate = matches[0];
      if (
        matches.length !== 1 ||
        best.some((a) => a !== word && overlaps(a, candidate))
      )
        continue;
      if (
        candidate.confidence >= 88 &&
        candidate.confidence > Math.max(choice.confidence, word.confidence + 15)
      )
        choice = candidate;
    }
    return choice.original;
  });
  keepAlternatives(line, [...sources, ...(line.alternatives ?? [])]);
}

// Erode the OCR copy by a single pixel. Read small bands with a one-row halo
// to bound scratch memory even for a long page. Never touch the font samples.
// Zmniejsz grubość kreski na kopii do OCR, z zapasem jednego wiersza pikseli.
function thin(c) {
  const ctx = c.getContext("2d"),
    w = c.width,
    step = w * 4;
  let previous;
  for (let y = 1; y < c.height - 1; y += 64) {
    const count = Math.min(64, c.height - 1 - y);
    const image = ctx.getImageData(0, y - 1, w, count + 2),
      pixels = image.data;
    if (previous) pixels.set(previous);
    previous = pixels.slice(step * count, step * (count + 1));
    const result = ctx.createImageData(w, count);
    for (let i = step; i < step * (count + 1); i += 4) {
      const v = Math.max(
        pixels[i],
        pixels[i - 4],
        pixels[i + 4],
        pixels[i - step],
        pixels[i + step],
      );
      const j = i - step;
      result.data[j] = result.data[j + 1] = result.data[j + 2] = v;
      result.data[j + 3] = 255;
    }
    ctx.putImageData(result, 0, y);
  }
}

async function extraReadings(worker, lines, lang, stopped) {
  const retry = lines.filter(
    (l) => !l.words.length || l.words.some((w) => w.confidence < 86),
  );
  if (!retry.length) return;
  const readings = new Map(retry.map((l) => [l, []]));
  for (const shear of [0, -0.2]) {
    if (stopped()) return;
    const { c, regions } = upright(retry, shear, shear ? 1.25 : 1);
    try {
      if (!shear) thin(c);
      const { data } = await worker.recognize(c, {}, { tsv: true });
      if (stopped()) return;
      for (const r of regions) r.words = [];
      collect(data.tsv, regions);
      for (const { line, words } of regions) {
        readings.get(line).push(words);
        keepAlternatives(line, [...(line.alternatives ?? []), words]);
      }
    } finally {
      c.width = 0;
    }
  }
  for (const [line, others] of readings)
    if (lang !== "ukr" || !line.words.length) consensus(line, others);
}

async function recognize(page, lang, lines, signal, careful) {
  signal?.throwIfAborted();
  let cancel;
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
    const raw = lines.map((line) => ({
      start: line.start,
      end: line.end,
      line,
      words: line.words,
    }));
    const rawResult = await worker.recognize(page, {}, { tsv: true });
    if (expired) return;
    collect(rawResult.data.tsv, raw);
    for (const [shear, threshold] of [
      [0, 86],
      [-0.23, 80],
    ]) {
      const retry = lines.filter(
        (l) => !l.words.length || l.words.some((w) => w.confidence < threshold),
      );
      if (!retry.length || expired) break;
      const { c, regions } = upright(retry, shear);
      try {
        for (const r of regions) r.words = [];
        const { data } = await worker.recognize(c, {}, { tsv: true });
        if (expired) return;
        collect(data.tsv, regions);
        for (const { line, words } of regions) {
          // Extra shear can confuse Cyrillic letters and punctuation.
          // W ukraińskim dodatkowy odczyt pozostaje propozycją do wyboru.
          if (shear && lang === "ukr" && line.words.length)
            keepAlternatives(line, [...(line.alternatives ?? []), words]);
          else combine(line, words);
        }
      } finally {
        c.width = 0;
      }
    }
    if (careful && !expired)
      await extraReadings(worker, lines, lang, () => expired);
  };
  try {
    return await Promise.race([
      task(),
      new Promise((_, reject) => {
        cancel = () => reject(signal.reason);
        signal?.addEventListener("abort", cancel, { once: true });
        timer = setTimeout(() => reject(Error("timeout")), 60000);
      }),
    ]);
  } finally {
    signal?.removeEventListener("abort", cancel);
    expired = true;
    clearTimeout(timer);
    await worker?.terminate();
  }
}
export async function inspect(page, lang, clean, signal, careful = false) {
  rectify(page);
  const lines = detect(page, clean);
  if (lang === "digits") {
    for (const l of lines) {
      l.digits = true;
      l.words = readDigits(l);
    }
  } else if (lang !== "off") {
    try {
      await recognize(page, lang, lines, signal, careful);
    } catch (e) {
      signal?.throwIfAborted();
      console.warn("OCR", e);
    }
  }
  page.width = 0;
  for (const l of lines) l.words.sort((a, b) => a.x - b.x);
  return lines;
}
// Only anchor words when blank gaps agree with the lengths in the transcript.
function exerciseWords(pixels, words) {
  const n = words.reduce((sum, word) => sum + [...word].length, 0);
  const unit = pixels.length / n;
  const gaps = [];
  for (let i = 0; i < pixels.length;) {
    if (pixels[i]) {
      i++;
      continue;
    }
    const start = i;
    while (i < pixels.length && !pixels[i]) i++;
    if (start > 0 && i < pixels.length && i - start >= Math.max(3, unit * 0.35))
      gaps.push({ start, end: i, size: i - start });
  }
  if (gaps.length < words.length - 1) return [];
  const breaks = gaps
    .sort((a, b) => b.size - a.size)
    .slice(0, words.length - 1)
    .sort((a, b) => a.start - b.start);
  const boxes = words.map((word, i) => {
    const x = breaks[i - 1]?.end ?? 0;
    return { x, w: (breaks[i]?.start ?? pixels.length) - x };
  });
  return boxes.every((box, i) => {
    const ratio = box.w / (unit * [...words[i]].length);
    return ratio >= 0.25 && ratio <= 2.1;
  })
    ? boxes
    : [];
}
// Align the transcription to valleys between strokes, even when letters touch.
// Dopasuj transkrypcję do przerw i przewężeń między połączonymi literami.
// A distinct island per letter is stronger evidence than estimated text widths.
// Wyraźne przerwy między znakami są pewniejsze od szerokości kroju wzorcowego.
function gapCuts(columns, n, offset, width) {
  if (!columns) return;
  const gaps = [];
  let total = 0,
    ink = 0;
  for (let i = 0; i < columns.length;) {
    if (columns[i]) {
      total += columns[i];
      ink += columns[i++];
      continue;
    }
    const start = i;
    while (i < columns.length && !columns[i]) i++;
    if (!start || i === columns.length) continue;
    gaps.push({
      size: i - start,
      x: Math.round((start + i) / 2) - offset,
      ink,
    });
    ink = 0;
  }
  if (gaps.length !== n - 1) return;
  const minimum = Math.max(4, (total / n) * 0.07);
  if (
    ink < minimum ||
    gaps.some((g) => g.ink < minimum || g.x < 1 || g.x >= width)
  )
    return;
  return {
    cuts: [0, ...gaps.map((g) => g.x), width],
    gap: Math.min(...gaps.map((g) => g.size)),
  };
}
export function segment(line, value) {
  const result = splitLine(line, value);
  return { vertical: false, ...result };
}
function splitLine(line, value) {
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
  // The matcher already located cuts in source coordinates. Reuse them
  // for substitutions but recalculate if a character is inserted or removed.
  if (line.joined && line.words.length === n) {
    const cuts = [0];
    for (let i = 1; i < n; i++) {
      const before = line.words[i - 1],
        after = line.words[i];
      cuts.push(
        Math.max(
          cuts[i - 1] + 1,
          Math.min(w - n + i, Math.round((before.x + before.w + after.x) / 2)),
        ),
      );
    }
    return { chars, cuts: [...cuts, w], vertical: true };
  }
  if (n > 1 && chars.every((ch) => /^[\p{L}\p{Nd}]$/u.test(ch))) {
    const upright = gapCuts(pixels, n, 0, w);
    const original = gapCuts(line.columns, n, line.x, w);
    if (original && (!upright || original.gap > upright.gap))
      return { chars, cuts: original.cuts, vertical: true };
    if (upright) return { chars, cuts: upright.cuts };
  }
  const ctx = strip.getContext("2d");
  ctx.font = "48px Caveat, sans-serif";
  // Preserve unambiguous gaps and punctuation. Where words have clear
  // boundaries, solve each separately to keep a long word from drifting.
  if (
    chars.every((ch) => /^\p{L}$/u.test(ch)) &&
    (!line.personal || line.joined) &&
    !line.digits
  ) {
    const blocks =
      words.length === 1 ? [{ x: 0, w }] : exerciseWords(pixels, words);
    if (blocks.length === words.length) {
      const result = [0];
      for (const [i, word] of words.entries()) {
        const { x, w: span } = blocks[i];
        const widths = [...word].map((c) =>
          Math.max(4, ctx.measureText(c).width),
        );
        const cuts =
          widths.length === 1
            ? [x, x + span]
            : joinedCuts(line, widths, x, x + span);
        if (!cuts) break;
        result.push(...cuts.slice(1, -1));
        result.push(
          i + 1 === blocks.length
            ? w
            : Math.round((x + span + blocks[i + 1].x) / 2),
        );
      }
      if (result.length === n + 1) return { chars, cuts: result };
    }
  }
  const targets = [0];
  const boxes =
    line.model !== undefined && words.length > 1
      ? exerciseWords(pixels, words)
      : line.words;
  const aligned = words.length === boxes.length;
  const full = ctx.measureText(words.join(" ")).width;
  let offset = 0;
  for (const [i, word] of words.entries()) {
    const box = aligned
      ? boxes[i]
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
  // A few antialiased edge pixels are not a narrow letter. Scale the minimum
  // with the row, while allowing real punctuation to occupy much less ink.
  const minimumInk = Math.max(
    4,
    Math.min(strip.height * 1.15, (prefix[w] / n) * 0.17),
  );
  let prev = [{ x: 0, cost: 0 }];
  for (let i = 1; i <= n; i++) {
    const required = /\p{L}/u.test(chars[i - 1]) ? minimumInk : 3;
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
            (prefix[x] - prefix[p.x] < required ? 50 : 0) +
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
// Follow whitespace between overlapping strokes. Neighbouring search bands
// cannot cross. A manually moved boundary always stays where it was placed.
export function refineCuts(line) {
  const { cuts, strip, pixels } = line,
    h = strip.height;
  const seams = new Map();
  let data;
  for (let i = 1; i < cuts.length - 1; i++) {
    const x = cuts[i];
    if (line.fixed?.has(i)) continue;
    if (line.vertical && line.slant) {
      // A vertical gap in the source is oblique in the deskewed editor.
      // Keep boundaries ordered, including after a manual edit.
      const last = cuts.length - 1;
      let min = i,
        max = strip.width - (last - i);
      for (const fixed of line.fixed ?? []) {
        if (fixed < i) min = Math.max(min, cuts[fixed] + i - fixed);
        if (fixed > i) max = Math.min(max, cuts[fixed] + i - fixed);
      }
      seams.set(
        i,
        Uint16Array.from({ length: h }, (_, y) =>
          Math.min(
            max,
            Math.max(min, Math.round(x + line.slant * (y - h / 2))),
          ),
        ),
      );
      continue;
    }
    if (!pixels[x - 1] || !pixels[x]) continue;
    const r = Math.min(
      24,
      Math.floor(h * 0.18),
      Math.floor(0.4 * Math.min(x - cuts[i - 1], cuts[i + 1] - x)),
    );
    if (r < 2) continue;
    data ??= strip.getContext("2d").getImageData(0, 0, strip.width, h).data;
    const size = 2 * r + 1,
      previous = new Int8Array(h * size);
    let cost = new Float32Array(size),
      next = new Float32Array(size);
    for (let y = 0; y < h; y++) {
      for (let j = 0; j < size; j++) {
        const pos = (y * strip.width + x + j - r) * 4;
        const ink = (data[pos] < 160 ? 1 : 0) + (data[pos - 4] < 160 ? 1 : 0);
        let best = cost[j],
          step = 0;
        for (const d of [-1, 1]) {
          if (j + d >= 0 && j + d < size && cost[j + d] + 0.18 < best) {
            best = cost[j + d] + 0.18;
            step = d;
          }
        }
        next[j] = best + ink + 0.25 * ((j - r) / r) ** 2;
        previous[y * size + j] = step;
      }
      [cost, next] = [next, cost];
    }
    const path = new Uint16Array(h);
    let j = cost.indexOf(Math.min(...cost)),
      crossing = 0,
      straight = 0;
    for (let y = h - 1; y >= 0; y--) {
      path[y] = x + j - r;
      const pos = 4 * (y * strip.width + path[y]);
      if (data[pos] < 160 && data[pos - 4] < 160) crossing++;
      const a = 4 * (y * strip.width + x);
      if (data[a] < 160 && data[a - 4] < 160) straight++;
      j += previous[y * size + j];
    }
    if (
      crossing < straight ||
      (!straight && !crossing && path.some((v) => v !== x))
    )
      seams.set(i, path);
  }
  line.seams = seams;
  line.samples = new Map();
}

// Build a single shared crop for ranking, preview, variants and export.
function cropFor(line, i, draw = false) {
  const cached = line.samples?.get(i);
  if (cached && (!draw || !cached.masked)) return cached;
  const { strip, cuts, seams } = line,
    h = strip.height;
  const left = seams?.get(i),
    right = seams?.get(i + 1);
  const x = left ? Math.min(...left) : cuts[i],
    end = right ? Math.max(...right) : cuts[i + 1],
    w = end - x;
  const im = strip.getContext("2d").getImageData(x, 0, w, h);
  let ink = 0,
    edge = 0;
  const rows = new Uint32Array(h);
  for (let y = 0; y < h; y++) {
    const a = (left?.[y] ?? cuts[i]) - x,
      b = (right?.[y] ?? cuts[i + 1]) - x;
    for (let j = 0; j < w; j++) {
      const index = (y * w + j) * 4;
      if (j < a || j >= b) im.data.fill(255, index, index + 4);
      else if (im.data[index] < 160) {
        ink++;
        rows[y]++;
        if ((i > 0 && j === a) || (i + 1 < cuts.length - 1 && j === b - 1))
          edge++;
      }
    }
  }

  const upper = rows.findIndex((n) => n > 0);
  const lower = rows.findLastIndex((n) => n > 0);
  const gap = upper >= 0 && rows.subarray(upper, lower).includes(0);
  const result = {
    source: strip,
    offset: x,
    w,
    ink,
    edge,
    gap,
    masked: !!(left || right),
  };
  line.samples?.set(i, result);
  if (draw && result.masked) {
    const source = canvas(w, h);
    source.getContext("2d").putImageData(im, 0, 0);
    return { ...result, source, offset: 0 };
  }
  return result;
}

export function assess(line, i) {
  const { ink, edge, gap, w } = cropFor(line, i);
  const h = line.strip.height,
    char = line.chars[i];
  const mid = (line.cuts[i] + line.cuts[i + 1]) / 2;
  const word =
    (line.digits || line.personal) && line.chars.length === line.words.length
      ? line.words[i]
      : line.words.find((a) => a.x <= mid && mid <= a.x + a.w);
  const confidence =
    line.confirmed ||
    (line.corrected && (!line.reviewed || line.reviewed.has(word)))
      ? 100
      : line.personal
        ? 0
        : (word?.confidence ?? 0);
  const dot = /^[ijżŻİ]$/u.test(char);
  const reasons = [];
  if (ink < 4) reasons.push("weakInk");
  else {
    if (edge > Math.max(1, h * 0.055)) reasons.push("touchingInk");
    if (dot && !gap) reasons.push("checkDot");
    if (confidence < 75) reasons.push(line.model ? "fromModel" : "weakRead");
  }
  const score =
    (ink < 4 ? 100 : 0) +
    edge / h +
    (dot && !gap ? 0.28 : 0) +
    Math.abs(w / h - 0.55) * 0.1 +
    (100 - confidence) * 0.002;
  return {
    reasons,
    score,
    pendingPattern: !!line.personal && confidence === 0,
  };
}
export function drawSample(ctx, line, i) {
  const { strip, slant } = line;
  const { source, offset, w } = cropFor(line, i, true),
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
  ctx.drawImage(source, offset, 0, w, h, -w / 2, -h / 2, w, h);
  ctx.restore();
  if (source !== strip) source.width = 0;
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
  const { reasons } = assess(line, i);
  const hint = markHint(char, paths);
  if (hint && !reasons.includes(hint)) reasons.push(hint);
  return { char, v: 0, paths, crop, warn: reasons.length > 0, reasons };
}
