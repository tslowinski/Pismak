import { matcher } from "../app/processing/personal";
import { trace } from "../app/processing/vector";
import { paint } from "../static/js/draw";
import { inspect } from "../app/processing/writing";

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

window.comparePatterns = async ([data, mode]) => {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 1750;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.lineWidth = mode === "thin" ? 3 : mode === "bold" ? 10 : 6;
  ctx.strokeStyle = mode === "thin" ? "#777" : "#112235";
  const rows = [];
  for (let i = 0; i < data.length; i += 10) {
    let x = 82;
    const row = data.slice(i, i + 10);
    for (const [, points] of row) {
      stroke(ctx, points, x, 38 + rows.length * 116);
      x += Math.max(...points.map(([a]) => a)) + (mode === "close" ? 8 : 22);
    }
    rows.push(row.map(([letter]) => letter));
  }
  const lines = await inspect(c, "off", false);
  return Promise.all(
    readers.map(async (read) => {
      const result = { correct: 0, topTwo: 0, unaligned: 0 };
      for (const [j, letters] of rows.entries()) {
        const line = lines.find(
          (r) => r.start >= j * 116 + 22 && r.end < j * 116 + 143,
        );
        const words = line ? await read(line) : [];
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
