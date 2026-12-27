// Pick a sparse set of possible boundaries on the source image. Keep distinct
// valleys even when the join has no white pixels between adjacent letters.
// Szukaj przewężeń również wtedy, gdy sąsiednie litery są połączone tuszem.
function candidates(columns, start, end, height) {
  const size = end - start,
    sum = new Uint32Array(size + 1);
  for (let i = 0; i < size; i++) sum[i + 1] = sum[i] + columns[start + i];
  const average = sum[size] / size,
    r = Math.max(2, Math.round(height * 0.03));
  const density = (x, radius) =>
    (sum[x + radius] - sum[x - radius]) / (2 * radius);
  const choices = [];
  for (let i = 3 * r; i <= size - 3 * r; i++) {
    const cost =
      (0.4 * density(i, 1) + 0.4 * density(i, r) + 0.2 * density(i, 3 * r)) /
      average;
    if (cost < 1.12) choices.push({ x: start + i, cost });
  }
  choices.sort((a, b) => a.cost - b.cost);
  const blocked = new Uint8Array(size);
  const keep = [];
  const distance = Math.ceil(height * 0.12);
  for (const point of choices) {
    const i = point.x - start;
    if (blocked[i]) continue;
    keep.push(point);
    blocked.fill(1, Math.max(0, i - distance + 1), i + distance);
  }
  return [
    { x: start, cost: 0 },
    ...keep.sort((a, b) => a.x - b.x),
    { x: end, cost: 0 },
  ];
}

// Optimise the whole sequence, without supplying the character count.
// Weight the similarity by width to avoid earning extra points by splitting.
// Szerokość próbki waży ocenę, by dodatkowe cięcie nie dawało premii.
export async function readRun(line, left, right, identify, pause) {
  const height = line.end - line.start;
  const points = candidates(line.columns, left, right, height);
  const best = new Float64Array(points.length).fill(-Infinity),
    steps = [];
  best[0] = 0;
  let checkpoint = performance.now();
  for (let i = 0; i < points.length - 1; i++) {
    if (!Number.isFinite(best[i])) continue;
    const start = points[i].x;
    for (let j = i + 1; j < points.length; j++) {
      const end = points[j].x;
      const ratio = (end - start) / height;
      const whole = i === 0 && j === points.length - 1;
      if (ratio > 1.35 && !(whole && ratio <= 2)) break;
      if (ratio < 0.13 && points.length > 2) continue;
      if (performance.now() - checkpoint > 25) {
        await pause();
        checkpoint = performance.now();
      }
      const match = identify(start, end, Math.max(5, height * 0.2));
      if (!match) continue;
      const score =
        best[i] + (ratio * match.confidence) / 100 - 0.065 * points[j].cost;
      if (score > best[j]) {
        best[j] = score;
        steps[j] = { previous: i, match };
      }
    }
  }
  if (!steps[points.length - 1]) return [];
  const result = [];
  for (let j = points.length - 1; j > 0; j = steps[j].previous) {
    result.push(steps[j].match);
    if (result.length > 180) return [];
  }
  return result.reverse();
}
