import { inspect } from "../app/processing/writing";
import { canvas } from "../app/templates/sheet";

// Re-render the same movements at five widths/spacing settings.
// Pięć wariantów tych samych trajektorii i odstępów między cyframi.
window.readBatch = async (data, mode) => {
  const c = canvas(1500, 1750);
  const d = c.getContext("2d", { willReadFrequently: true });
  d.fillStyle = "white";
  d.fillRect(0, 0, c.width, c.height);
  d.lineWidth = mode === "thin" ? 3 : mode === "bold" ? 10 : 6;
  d.strokeStyle = mode === "thin" ? "#777" : "#112235";
  d.lineCap = d.lineJoin = "round";
  const rows = [];
  for (let i = 0; i < data.length; i += 10) {
    let x = 82,
      text = "";
    for (const [ch, paths] of data.slice(i, i + 10)) {
      text += ch;
      let max = 0;
      for (const path of paths) {
        d.beginPath();
        for (const [a, b] of path) {
          d.lineTo(x + a, 38 + Math.floor(i / 10) * 116 + b);
          max = Math.max(max, a);
        }
        d.stroke();
      }
      x +=
        max +
        (mode === "close"
          ? 8
          : mode === "uneven"
            ? [11, 48, 20, 10, 37, 8, 56, 16, 19, 30][text.length - 1]
            : 22);
    }
    rows.push(text);
  }
  const lines = await inspect(c, "digits", false);
  const totals = { correct: 0, wrong: 0, unaligned: 0 };
  rows.forEach((text, j) => {
    const line = lines.find(
      (r) => r.start >= j * 116 + 22 && r.end < j * 116 + 143,
    );
    const output = line?.words.map((w) => w.text).join("");
    // Score a length mismatch against the whole row. Never shift later labels.
    if (output?.length !== text.length) totals.unaligned += text.length;
    else
      for (let i = 0; i < text.length; i++)
        totals[output[i] === text[i] ? "correct" : "wrong"]++;
  });
  return totals;
};
