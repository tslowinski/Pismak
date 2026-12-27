// Look for necks in both the original and the deskewed ink. Combine narrow
// and broad windows so a single faint column cannot outweigh a wider gap.
// Porównujemy tusz przed i po korekcie pochylenia w kilku skalach.
export function valleys(ink, unit) {
  const width = ink.length,
    sum = new Float64Array(width + 1);
  for (let x = 0; x < width; x++) sum[x + 1] = sum[x] + ink[x];
  const average = sum[width] / width;
  if (!average) return [];
  const radius = Math.max(2, Math.round(unit * 0.055));
  function mean(x, r) {
    const a = Math.max(0, x - r),
      b = Math.min(width, x + r);
    return (sum[b] - sum[a]) / (b - a);
  }
  const points = [{ x: 0, cost: 0, sum: 0 }];
  for (let x = 1; x < width; x++) {
    const cost =
      (0.5 * mean(x, 1) + 0.35 * mean(x, radius) + 0.15 * mean(x, 3 * radius)) /
      average;
    const prev = points.at(-1),
      point = { x, cost, sum: sum[x] };
    if (prev.x && x - prev.x < radius) {
      if (cost < prev.cost) points[points.length - 1] = point;
    } else points.push(point);
  }
  points.push({ x: width, cost: 0, sum: sum[width] });
  return points;
}

// Minimise crossing costs for the whole word. A weak width prior allows
// handwriting to differ from the reference font, especially around i or m.
// Dobieramy wszystkie granice razem, ze swobodą dla liter wąskich i szerokich.
export function joinedCuts(line, widths, left = 0, right = line.pixels.length) {
  const n = widths.length,
    w = right - left,
    unit = w / n;
  if (n < 2 || unit < 5 || !line.columns) return;
  const ink = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const pos = left + i,
      a = line.pixels[pos],
      b = line.columns[pos + line.x] ?? a;
    ink[i] = 0.7 * Math.min(a, b) + 0.3 * Math.max(a, b);
  }
  const options = valleys(ink, unit);
  if (options.length < n + 1) return;
  const total = widths.reduce((a, b) => a + b),
    area = options.at(-1).sum / n;
  let previous = [options[0]],
    center = 0;
  for (let i = 1; i <= n; i++) {
    const span = 0.1 * unit + (0.9 * widths[i - 1] * w) / total;
    center += span;
    const next = [];
    for (const point of i === n ? [options.at(-1)] : options) {
      const { x, sum } = point;
      if (!x || Math.abs(x - center) > 1.7 * unit || (i < n && x === w))
        continue;
      let best = Infinity,
        parent;
      for (const p of previous) {
        const length = x - p.x;
        if (length < unit * 0.16 || sum - p.sum < area * 0.14) continue;
        const cost = p.cost + 0.7 * ((length - span) / unit) ** 2;
        if (cost < best) {
          best = cost;
          parent = p;
        }
      }
      if (parent)
        next.push({
          x,
          sum,
          parent,
          cost: best + point.cost + 0.18 * ((x - center) / unit) ** 2,
        });
    }
    if (!next.length) return;
    previous = next;
  }
  const cuts = [];
  for (let node = previous[0]; node; node = node.parent)
    cuts.unshift(left + node.x);
  return cuts;
}

// An isolated punctuation mark can contain far less ink than a letter.
// Reserve it only when a clear gap and a plausible mark width agree.
// Znaki na brzegu słowa oddzielamy tylko przy wyraźnej przerwie.
function edgeMark(pixels, start, end, reverse, unit, mark) {
  const size = end - start;
  const at = (i) => pixels[reverse ? end - 1 - i : start + i];
  let i = 0;
  while (i < size && !at(i)) i++;
  const first = i;
  let ink = 0;
  while (i < size && at(i)) ink += at(i++);
  const last = i;
  while (i < size && !at(i)) i++;
  const max = /^[.,:;!]$/u.test(mark) ? 0.55 : 1;
  if (
    ink < 3 ||
    last - first > unit * max ||
    i === size ||
    i - last < Math.max(2, unit * 0.06)
  )
    return;
  const mid = Math.round((i + last) / 2);
  return reverse
    ? { cut: end - mid, edge: end - i }
    : { cut: start + mid, edge: start + i };
}

export function wordCuts(line, word, ctx, start, end) {
  const match = word.match(/^([(„“«"‘']?)(\p{L}+)([.,!?;:…»”"’)']?)$/u);
  if (!match) return;
  const [, before, text, after] = match,
    unit = (end - start) / [...word].length;
  const prefix =
    before && edgeMark(line.pixels, start, end, false, unit, before);
  const suffix = after && edgeMark(line.pixels, start, end, true, unit, after);
  if ((before && !prefix) || (after && !suffix)) return;
  const left = prefix ? prefix.edge : start,
    right = suffix ? suffix.edge : end;
  if (right <= left) return;
  const widths = [...text].map((c) => Math.max(4, ctx.measureText(c).width));
  const result =
    widths.length === 1 ? [left, right] : joinedCuts(line, widths, left, right);
  if (!result) return;
  return [
    start,
    ...(prefix ? [prefix.cut] : []),
    ...result.slice(1, -1),
    ...(suffix ? [suffix.cut] : []),
    end,
  ];
}
