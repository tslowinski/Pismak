import { trace, markHint } from "./vector";

// Both the scanner and the editor use the same source pixels and margins.
// Skaner i edytor korzystają z tych samych pikseli i marginesów.
export function readInk(luma, threshold, character = "") {
  const n = 240,
    c = new OffscreenCanvas(n, n),
    ctx = c.getContext("2d"),
    image = ctx.createImageData(n, n);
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
    luma = luma.slice();
    function bridge(q, step) {
      let left = 1,
        right = 1;
      while (left <= 5 && luma[q - left * step] >= threshold) left++;
      while (right <= 5 && luma[q + right * step] >= threshold) right++;
      // A 10 mm cell can stretch one compressed pixel across five samples.
      // Permit that extra sample only when the entire gap is almost ink.
      // W małych polach nie łączymy jasnych prześwitów pomiędzy kreskami.
      if (left + right > 6) return false;
      if (left + right === 6) {
        for (let i = 1 - left; i < right; i++)
          if (luma[q + i * step] > threshold + 4) return false;
      }
      return (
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

  // At a printed guide a tiny pale block can be JPEG noise. Keep
  // punctuation and detached marks on letters with a real stem.
  // Zachowaj interpunkcję oraz akcenty liter mających właściwy trzon.
  if (
    pale &&
    ((paths.length === 1 && /^\p{L}$/u.test(character)) ||
      /^[0-9]$/.test(character))
  ) {
    for (let i = paths.length - 1; i >= 0; i--) {
      const path = paths[i],
        left = path[0][0];
      if (path.some(([x]) => Math.abs(x - left) > 6)) continue;
      const xs = path.map(([x]) => x);
      if (Math.max(...xs) - Math.min(...xs) > 6) continue;
      if (
        [84, 134, 185].some((y) => path.every(([, h]) => Math.abs(h - y) <= 3))
      )
        paths.splice(i, 1);
    }
  }
  return { paths, edge, pale, ink };
}

// Suggest only a split that keeps most of the ink. Never apply automatically.
// Tylko podpowiedź rozdzielenia z zachowaniem większości tuszu.
export function splitSuggestion(char, original) {
  if (original.crop.length !== 240 * 240 || !markHint(char, original.paths))
    return;
  const { threshold, crop } = original;
  const minInk = readInk(crop, threshold).ink * 0.75;
  for (const fraction of [0.95, 0.9, 0.85, 0.8, 0.75, 0.7]) {
    const value = Math.round(threshold * fraction);
    if (value < 60) break;
    const { paths, ink } = readInk(crop, value);
    if (ink < minInk) break;
    if (paths.length === (char === "…" ? 3 : 2) && !markHint(char, paths))
      return value;
  }
}
