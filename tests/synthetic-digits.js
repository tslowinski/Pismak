import { inspect } from "../app/processing/writing";
import { canvas } from "../app/templates/sheet";

// Degrade only the simulated page. Keep labels and stroke coordinates fixed.
// Zmieniamy wyłącznie obraz, zachowując wzorcowe opisy i punkty trajektorii.
async function simulatePhoto(c, d, mode) {
  const copy = canvas(c.width, c.height);
  const g = copy.getContext("2d");
  g.fillStyle = "white";
  g.fillRect(0, 0, c.width, c.height);
  if (mode === "tilt") {
    g.translate(750, 875);
    g.rotate(-0.05);
    g.scale(0.92, 0.92);
    g.translate(-750, -875);
  }
  if (mode === "shadow" || mode === "blur") g.filter = "blur(1.2px)";
  g.drawImage(c, 0, 0);
  if (mode === "shadow") {
    g.filter = "none";
    const gradient = g.createLinearGradient(0, 0, 1500, 1750);
    gradient.addColorStop(0, "#00000000");
    gradient.addColorStop(1, "#00000088");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 1500, 1750);
  }
  const blob = await new Promise((r) => copy.toBlob(r, "image/jpeg", 0.74));
  const bitmap = await createImageBitmap(blob);
  d.drawImage(bitmap, 0, 0);
  bitmap.close();
}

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
  const photo = ["jpeg", "blur", "shadow", "tilt"].includes(mode);
  if (photo) await simulatePhoto(c, d, mode);
  const lines = await inspect(c, "digits", photo);
  // Transformed rows no longer have fixed y coordinates. If a line is
  // missing, charge the whole page instead of guessing its position.
  if (photo && lines.length !== rows.length)
    return { correct: 0, wrong: 0, unaligned: data.length };
  const totals = { correct: 0, wrong: 0, unaligned: 0 };
  rows.forEach((text, j) => {
    const line = photo
      ? lines[j]
      : lines.find((r) => r.start >= j * 116 + 22 && r.end < j * 116 + 143);
    const output = line?.words.map((w) => w.text).join("");
    // Score a length mismatch against the whole row. Never shift later labels.
    if (output?.length !== text.length) totals.unaligned += text.length;
    else
      for (let i = 0; i < text.length; i++)
        totals[output[i] === text[i] ? "correct" : "wrong"]++;
  });
  return totals;
};
