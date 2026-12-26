// EN: Trace oriented pixel boundaries. Hole contours have opposite winding.
// PL: Obrysuj granice pikseli. Otwory mają przeciwny kierunek obrysu.
function simplify(pts, tolerance) {
  let [a, b] = pts[0],
    [c, d] = pts.at(-1),
    i = 0,
    max = tolerance;
  const len = Math.hypot(c - a, d - b);
  for (let j = 1; j < pts.length - 1; j++) {
    const [x, y] = pts[j];
    const dist = len
      ? Math.abs((c - a) * (y - b) - (d - b) * (x - a)) / len
      : Math.hypot(x - a, y - b);
    if (dist > max) {
      i = j;
      max = dist;
    }
  }
  return i
    ? simplify(pts.slice(0, i + 1), tolerance)
        .slice(0, -1)
        .concat(simplify(pts.slice(i), tolerance))
    : [pts[0], pts.at(-1)];
}
export function trace(c, threshold = 160) {
  const w = c.width,
    h = c.height,
    step = w + 1;
  const pixels = c.getContext("2d").getImageData(0, 0, w, h).data;
  const on = (i) => pixels[i * 4 + 3] > 100 && pixels[i * 4 + 1] < threshold;
  const edges = new Map();
  function add(a, b) {
    if (!edges.has(a)) edges.set(a, []);
    edges.get(a).push(b);
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        a = y * step + x;
      if (!on(i)) continue;
      if (!y || !on(i - w)) add(a, a + 1);
      if (x === w - 1 || !on(i + 1)) add(a + 1, a + step + 1);
      if (y === h - 1 || !on(i + w)) add(a + step + 1, a + step);
      if (!x || !on(i - 1)) add(a + step, a);
    }
  if (edges.size > 14000) return [];
  const paths = [];
  while (edges.size) {
    const start = edges.keys().next().value;
    let v = start,
      pts = [],
      area = 0;
    do {
      const x = v % step,
        y = Math.floor(v / step);
      pts.push([x, y]);
      const list = edges.get(v),
        next = list.pop();
      if (!list.length) edges.delete(v);
      area += x * Math.floor(next / step) - y * (next % step);
      v = next;
    } while (v !== start);
    if (Math.abs(area) > 20) {
      const path = simplify([...pts, pts[0]], 0.95).slice(0, -1);
      if (path.length > 2) paths.push(path);
    }
  }
  return paths;
}
// Count ink islands, not holes. Flag uncertain punctuation for review without
// changing the writer's strokes (joined quotation marks may be intentional).
export function markHint(char, paths) {
  const dotted = /^[ijżŻİ!?:;¡¿]$/u.test(char);
  if (!paths.length || (!dotted && !/^["“”„‟«»…]$/u.test(char))) return;
  const islands = paths.filter(
    (line) =>
      line.reduce((area, [x, y], i) => {
        const [nextX, nextY] = line[(i + 1) % line.length];
        return area + x * nextY - y * nextX;
      }, 0) > 0,
  ).length;
  if (islands < (char === "…" ? 3 : 2))
    return dotted ? "checkDot" : "checkMarks";
}

export function vector(char, paths, opt, { rise = 0 } = {}) {
  const pts = paths.flat();
  if (!pts.length) return [];
  const ys = pts.map((p) => p[1]),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  let base = 240 * 0.77,
    scale = 1450 / 240;
  const decomposed = char.normalize("NFD");
  const root = decomposed[0];
  if (opt.normalize && /^\p{L}$/u.test(root) && bottom - top > 35) {
    if (
      // Preserve descenders and below-base marks such as ogoneks and cedillas.
      !/[gjpqyQJфруцщдβγζημξρφχψ]/u.test(decomposed) &&
      !/[\u0316-\u0319\u031c-\u0333]/u.test(decomposed) &&
      Math.abs(bottom - base) < 36
    )
      base = bottom;
    if (char === root && /^[A-Zaceimnorsuvwxz]$/.test(char)) {
      const target = /[A-Zi]/.test(char) ? 660 : 450;
      scale *= Math.max(0.75, Math.min(1.3, target / ((bottom - top) * scale)));
    }
  }
  // Fit the whole shape, including detached marks, around the adjusted baseline.
  // Dopasuj cały znak z akcentami względem przesuniętej linii bazowej.
  if (top < base) scale = Math.min(scale, (1100 - rise) / (base - top));
  if (bottom > base) scale = Math.min(scale, (450 + rise) / (bottom - base));
  return paths.map((line) =>
    line.map(([x, y]) => {
      const height = (base - y) * scale;
      return [
        Math.round(x * scale + (height * opt.slant) / 100),
        Math.round(height) + rise,
      ];
    }),
  );
}
export function svg(paths) {
  const d = paths
    .map((line) => "M" + line.map(([x, y]) => x + " " + y).join("L") + "Z")
    .join("");
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><path fill-rule="evenodd" d="' +
    d +
    '"/></svg>'
  );
}

// EN: Map a unit square to the four marker centres by a projective transform.
// PL: Przekształcenie rzutowe odwzorowuje kwadrat na środki znaczników.
export function project([a, b, c, d], gray, w) {
  const dx = b[0] - c[0],
    ex = d[0] - c[0],
    dy = b[1] - c[1],
    ey = d[1] - c[1];
  const sx = a[0] - b[0] + c[0] - d[0],
    sy = a[1] - b[1] + c[1] - d[1],
    det = dx * ey - ex * dy;
  if (Math.abs(det) < 1000) throw Error("markers");
  const g = (sx * ey - ex * sy) / det,
    k = (dx * sy - sx * dy) / det;
  return (u, v) => {
    const div = 1 + u * g + v * k;
    const x =
      (a[0] + u * ((1 + g) * b[0] - a[0]) + v * ((1 + k) * d[0] - a[0])) / div;
    const y =
      (a[1] + u * ((1 + g) * b[1] - a[1]) + v * ((1 + k) * d[1] - a[1])) / div;
    return gray[Math.round(x) + Math.round(y) * w] ?? 255;
  };
}
