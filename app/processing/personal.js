import { readRun } from "./connected";
// Compare a 16 × 16 ink map and local gradient orientations. Each part
// contributes half of the cosine similarity. Keep the two best distinct labels.
// Porównujemy gęstość kreski i kierunki krawędzi. Wzory istnieją tylko podczas odczytu.
const side = 16;
function descriptor(x0, x1, y0, y1, ink) {
  const w = x1 - x0,
    h = y1 - y0;
  if (w < 1 || h < 3) return null;
  const width = Math.max(w, h * 0.32);
  const values = new Float32Array(side * side);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (ink(x, y)) {
        const col = Math.floor(
          ((x - x0 + 0.5 + (width - w) / 2) * side) / width,
        );
        const row = Math.floor(((y - y0 + 0.5) * side) / h);
        values[row * side + col]++;
      }
  // Smooth over neighboring bins to tolerate small pen displacements.
  const filtered = values.map(
    (v, i) =>
      v * 4 +
      (i % side ? values[i - 1] : 0) +
      (i % side < side - 1 ? values[i + 1] : 0) +
      (values[i - side] || 0) +
      (values[i + side] || 0),
  );
  const norm = Math.hypot(...filtered);
  if (!norm) return null;
  // Six unsigned directions, interpolated over a 5 × 5 grid.
  const hog = new Float32Array(6 * 5 * 5);
  for (let y = 1; y < side - 1; y++)
    for (let x = 1; x < side - 1; x++) {
      const i = y * side + x;
      const dx = filtered[i + 1] - filtered[i - 1],
        dy = filtered[i + side] - filtered[i - side];
      if (!dx && !dy) continue;
      const theta = (Math.atan2(dy, dx) / Math.PI + 1) * 6;
      const k = Math.floor(theta),
        f = theta - k;
      const w = Math.hypot(dx, dy);
      const sx = (x * 5) / side - 0.5,
        sy = (y * 5) / side - 0.5;
      for (let yy = Math.floor(sy); yy <= Math.floor(sy) + 1; yy++)
        for (let xx = Math.floor(sx); xx <= Math.floor(sx) + 1; xx++) {
          if (xx < 0 || yy < 0 || xx >= 5 || yy >= 5) continue;
          const weight = w * (1 - Math.abs(yy - sy)) * (1 - Math.abs(xx - sx));
          const p = 6 * (yy * 5 + xx);
          hog[p + (k % 6)] += (1 - f) * weight;
          hog[p + ((k + 1) % 6)] += f * weight;
        }
    }
  const scale = Math.hypot(...hog) || 1;
  return {
    ratio: w / h,
    vec: Float32Array.from([
      ...filtered.map((v) => (v / norm) * Math.SQRT1_2),
      ...hog.map((v) => (v / scale) * Math.SQRT1_2),
    ]),
  };
}
function template(c) {
  const { width: w, height: h } = c;
  const pixels = c.getContext("2d").getImageData(0, 0, w, h).data;
  const ink = (x, y) => pixels[(y * w + x) * 4 + 3] > 100;
  let left = w,
    right = 0,
    top = h,
    bottom = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (ink(x, y)) {
        left = Math.min(x, left);
        right = Math.max(x + 1, right);
        top = Math.min(y, top);
        bottom = Math.max(y + 1, bottom);
      }
  return descriptor(left, right, top, bottom, ink);
}
function similarity(a, b, floor) {
  const scale = Math.pow(
    Math.min(a.ratio, b.ratio) / Math.max(a.ratio, b.ratio),
    0.22,
  );
  // Normalised vectors have a dot product at most one. Leave a margin
  // for Float32 rounding before skipping an impossible top-two candidate.
  // Pomiń wzory, które nawet przy idealnym kształcie nie wejdą do pierwszej dwójki.
  if (scale * 1.00001 <= floor) return 0;
  const left = a.vec,
    right = b.vec,
    n = left.length;
  let score = 0;
  for (let i = 0; i < n; i++) score += left[i] * right[i];
  return score * scale;
}
export function usable([ch, , glyph]) {
  return !glyph.warn && /^[\p{L}\p{Nd}]$/u.test(ch);
}
export async function matcher(entries, paint, signal) {
  let checkpoint = performance.now();
  async function pause() {
    await new Promise((r) => setTimeout(r, 0));
    signal?.throwIfAborted();
    checkpoint = performance.now();
  }
  signal?.throwIfAborted();
  const bank = new Map();
  for (const [ch, , glyph] of entries.filter(usable)) {
    if (performance.now() - checkpoint > 40) await pause();
    const c = paint(glyph, 96),
      sample = template(c);
    c.width = 0;
    if (!sample) continue;
    if (!bank.has(ch)) bank.set(ch, []);
    bank.get(ch).push(sample);
  }
  return async (line, joined = false) => {
    signal?.throwIfAborted();
    if (!bank.size) return [];
    const { source, width, columns } = line;
    const ink = (x, y) => {
      const i = y * width + x;
      return source[i >> 3] & (1 << (i % 8));
    };
    const height = line.end - line.start;
    // Candidate intervals overlap. Find each column's limits once.
    // Wiele wycinków wykorzystuje tę samą kolumnę obrazu.
    const topAt = new Uint32Array(width).fill(height);
    const endAt = new Uint32Array(width);
    for (let x = 0; x < width; x++)
      if (columns[x]) {
        let y = 0;
        while (y < height && !ink(x, y)) y++;
        topAt[x] = y;
        y = height;
        while (y > topAt[x] && !ink(x, y - 1)) y--;
        endAt[x] = y;
      }
    function identify(left, right, minimum) {
      let top = height,
        bottom = 0;
      for (let x = left; x < right; x++) {
        top = Math.min(top, topAt[x]);
        bottom = Math.max(bottom, endAt[x]);
      }
      if (bottom - top < minimum) return null;
      const shape = descriptor(left, right, top, bottom, ink);
      if (!shape) return null;
      let text = "",
        runnerUp = "",
        best = 0,
        second = 0;
      for (const [ch, samples] of bank) {
        let score = 0;
        for (const entry of samples)
          score = Math.max(
            score,
            similarity(shape, entry, Math.max(second, score)),
          );
        if (score > best) {
          second = best;
          runnerUp = text;
          best = score;
          text = ch;
        } else if (score > second) {
          second = score;
          runnerUp = ch;
        }
      }
      return {
        text,
        runnerUp,
        x: left - line.x,
        w: right - left,
        confidence: Math.min(100, 100 * best),
      };
    }
    const words = [];
    for (let i = 0; i < columns.length;) {
      if (!columns[i]) {
        i++;
        continue;
      }
      if (performance.now() - checkpoint > 40) await pause();
      const left = i;
      while (i < columns.length && columns[i]) i++;
      if (joined) {
        const group = await readRun(line, left, i, identify, pause);
        // Keep the entire row manual when a segment cannot be matched.
        // Nie przesuwaj kolejnych podpisów po pominięciu fragmentu.
        if (
          !group.length ||
          group.reduce((sum, w) => sum + w.confidence, 0) / group.length < 50
        )
          return [];
        words.push(...group);
      } else {
        const match = identify(left, i, 5);
        if (!match || match.confidence < 50) return [];
        words.push(match);
      }
      if (words.length > 180) return [];
    }
    return words.map((w) => w.text).join("").length <= 180 ? words : [];
  };
}
