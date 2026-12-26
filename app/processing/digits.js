import model from "../../data/models/pen-digits.json";

// Quantized model parameters only. See docs/licenses/pen-digits.txt.
// Wyłącznie skwantowane parametry modelu. Źródło w docs/licenses/pen-digits.txt.
let layers;
function unpack([scale, bytes]) {
  const values = new Int8Array(
    Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer,
  );
  return Float32Array.from(values, (v) => v * scale);
}
function dense(x, weights, bias) {
  const output = bias.slice();
  let pos = 0;
  for (let i = 0; i < output.length; i++) {
    let sum = output[i];
    for (let j = 0; j < x.length; j++) sum += x[j] * weights[pos++];
    output[i] = sum;
  }
  return output;
}
function predict(features) {
  layers ??= model.map(unpack);
  const [w, b, u, c] = layers;
  const norm = Math.hypot(...features);
  if (!norm) return;
  const hidden = dense(
    features.map((n) => n / norm),
    w,
    b,
  );
  const logits = dense(
    hidden.map((a) => Math.max(0, a)),
    u,
    c,
  );
  const ranks = Array.from(logits.keys()).sort((a, b) => logits[b] - logits[a]);
  const [first, second] = ranks;
  const margin = logits[first] - logits[second];
  // Score for review ordering, not a calibrated probability.
  return {
    text: String(first),
    runnerUp: String(second),
    confidence: Math.min(98, 100 * (1 - Math.exp(-margin / 8))),
  };
}
function classify(line, left, right) {
  const { width, source, start, end } = line;
  const ink = (x, y) => {
    const i = y * width + x;
    return source[i >> 3] & (1 << (i % 8));
  };
  let top = end - start,
    bottom = 0;
  for (let y = 0; y < end - start; y++)
    for (let x = left; x < right; x++)
      if (ink(x, y)) {
        top = Math.min(top, y);
        bottom = y;
        break;
      }
  const w = right - left,
    h = bottom - top + 1;
  if (h < Math.max(5, (end - start) * 0.35) || w > 1.65 * h) return;
  const size = Math.max(w, h * 0.4),
    features = new Float32Array(256);
  for (let y = top; y <= bottom; y++) {
    const row = Math.floor(((y - top + 0.5) * 16) / h);
    for (let x = left; x < right; x++)
      if (ink(x, y)) {
        const col = Math.floor(((x - left + 0.5 + (size - w) / 2) * 16) / size);
        features[16 * row + col]++;
      }
  }
  const guess = predict(features);
  if (!guess) return;
  return { ...guess, x: left - line.x, w };
}

// Only handle unjoined digits. Reject an ambiguous row instead of quietly
// dropping a small or connected component from the transcript.
// Dla niejasnego podziału poproś o przepisanie całego wiersza.
export function readDigits(line) {
  const { columns } = line;
  const words = [];
  for (let i = 0; i < columns.length;) {
    if (!columns[i]) {
      i++;
      continue;
    }
    const left = i;
    while (i < columns.length && columns[i]) i++;
    if (words.length >= 180) return [];
    const digit = classify(line, left, i);
    if (!digit) return [];
    words.push(digit);
  }
  return words;
}
