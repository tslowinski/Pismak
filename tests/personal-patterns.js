import { matcher } from "../app/processing/personal";
import { trace } from "../app/processing/vector";
import { paint } from "../static/js/draw";
import { inspect, segment, refineCuts } from "../app/processing/writing";

function stroke(ctx, points, x, y) {
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  for (const [a, b] of points) ctx.lineTo(x + a, y + b);
  ctx.stroke();
}
let readers;
window.preparePatterns = async (data) => {
  const entries = data.map(([ch, points]) => {
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const ctx = c.getContext("2d");
    ctx.lineWidth = 6;
    stroke(ctx, points, 30, 30);
    return [ch, 0, { paths: trace(c) }];
  });
  readers = await Promise.all(
    [1, 3, 5].map((count) => {
      const seen = new Map();
      return matcher(
        entries.filter(([ch]) => {
          const n = seen.get(ch) || 0;
          seen.set(ch, n + 1);
          return n < count;
        }),
        paint,
      );
    }),
  );
};

function edits(a, b) {
  let costs = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const [i, ch] of a.entries()) {
    const next = [i + 1];
    b.forEach((v, j) =>
      next.push(
        Math.min(next[j] + 1, costs[j + 1] + 1, costs[j] + Number(v !== ch)),
      ),
    );
    costs = next;
  }
  return costs[b.length];
}
// Connect the recorded strokes with artificial pen bridges. No word model.
// Łączniki między odręcznymi literami są sztuczne. To nie jest próbka zeszytu.
function join(ctx, from, to, weight) {
  ctx.save();
  ctx.lineWidth = weight;
  const x = (from[0] + to[0]) / 2;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.bezierCurveTo(x, from[1], x, to[1], ...to);
  ctx.stroke();
  ctx.restore();
}
window.comparePatterns = async ([data, mode, period = false]) => {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 1750;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.lineWidth = mode === "thin" ? 3 : mode === "bold" ? 10 : 6;
  ctx.strokeStyle = mode === "thin" ? "#777" : "#112235";
  const dots = [],
    rows = [],
    boundaries = [];
  const linked = ["joined", "mixed", "thick"].includes(mode);
  for (let i = 0; i < data.length; i += 10) {
    let x = 82;
    const row = data.slice(i, i + 10);
    let previous;
    const marks = [];
    for (const [index, [, points]] of row.entries()) {
      stroke(ctx, points, x, 38 + rows.length * 116);
      const y = 38 + rows.length * 116;
      const span = Math.max(...points.map(([a]) => a));
      if (linked) {
        const anchor = (edge) =>
          points.reduce((best, p) => {
            const dist = ([a, b]) =>
              Math.abs(a - edge) + 0.3 * Math.abs(b - 52);
            return dist(p) < dist(best) ? p : best;
          });
        if (previous) {
          marks.push((previous.end + x) / 2);
          const [a, b] = anchor(0);
          if (mode !== "mixed" || index % 3)
            join(ctx, previous.point, [x + a, y + b], mode === "thick" ? 6 : 3);
        }
        const [a, b] = anchor(span);
        previous = { point: [x + a, y + b], end: x + span };
      }
      x +=
        span +
        (linked
          ? mode === "mixed" && (index + 1) % 3 === 0
            ? 28
            : 12
          : mode === "close"
            ? 8
            : 22);
    }
    if (period) {
      ctx.fillStyle = "#112235";
      ctx.fillRect(x + 4, 38 + rows.length * 116 + 66, 9, 10);
      dots.push({ left: previous.end + 3, right: x + 4 });
    }
    boundaries.push(marks);
    rows.push(row.map(([letter]) => letter));
  }
  const lines = await inspect(c, "off", false);
  return Promise.all(
    (linked ? readers.slice(-1) : readers).map(async (read) => {
      const result = period
        ? { rows: rows.length, dots: 0, near: 0, boundaries: 0 }
        : { correct: 0, topTwo: 0, unaligned: 0 };
      if (linked && !period)
        Object.assign(result, { edits: 0, exact: 0, near: 0, boundaries: 0 });
      for (const [j, letters] of rows.entries()) {
        const line = lines.find(
          (r) => r.start >= j * 116 + 22 && r.end < j * 116 + 143,
        );
        const words = line && !period ? await read(line, linked) : [];
        if (linked) {
          if (!period) {
            const errors = edits(
              letters,
              words.map((w) => w.text),
            );
            result.edits += errors;
            if (!errors) result.exact++;
          }
          result.boundaries += boundaries[j].length;
          if (line) {
            // Evaluate cuts separately with the correct transcript, without OCR hints.
            const known = {
              ...line,
              words: [],
              ...segment(
                { ...line, words: [] },
                letters.join("") + (period ? "." : ""),
              ),
            };
            refineCuts(known);
            if (period) {
              const cut = known.cuts[letters.length] + line.x;
              if (cut >= dots[j].left && cut <= dots[j].right) result.dots++;
            }
            for (const [k, target] of boundaries[j].entries()) {
              const x =
                known.seams.get(k + 1)?.[Math.floor(line.strip.height / 2)] ??
                known.cuts[k + 1];
              if (Math.abs(x + line.x - target) <= 8) result.near++;
            }
          }
        }
        if (period) continue;
        if (words.length !== letters.length) {
          result.unaligned += letters.length;
          continue;
        }
        words.forEach(({ text, runnerUp }, i) => {
          if (text === letters[i]) result.correct++;
          if (text === letters[i] || runnerUp === letters[i]) result.topTwo++;
        });
      }
      return result;
    }),
  );
};
