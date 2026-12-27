// Use the packaged app, not an isolated OCR engine. All inputs are synthetic.
// Sprawdź całą ścieżkę wersji przenośnej, od obrazu JPEG po edytor wiersza.
const assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");
const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
const { version } = require("../package.json");
const groups = require("../tests/ocr-phrases.json");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const directory = process.argv
  .find((a) => a.startsWith("--cursive="))
  ?.slice("--cursive=".length);
const careful = process.argv.includes("--careful");
const faces = [
  "playwritepl",
  "marckscript",
  "dancingscript",
  "pacifico",
  "allura",
];
if (directory === "")
  throw Error("Supply a local directory with five TTF files");

// Use only locally supplied files. The app remains offline throughout the run.
// Wczytaj kroje z lokalnego katalogu już po odłączeniu sieci.
async function installFaces(page) {
  for (const name of faces) {
    const base = readFileSync(path.join(directory, name + ".ttf")).toString(
      "base64",
    );
    await page.evaluate(
      async ([id, encoded]) => {
        const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
        document.fonts.add(await new FontFace("trial" + id, bytes).load());
      },
      [name, base],
    );
  }
}

function distance(target, observed) {
  const a = Array.from(target),
    b = Array.from(observed);
  let prev = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (const [j, y] of b.entries()) {
    const row = [j + 1];
    for (const [i, x] of a.entries())
      row.push(Math.min(row[i] + 1, prev[i + 1] + 1, prev[i] + (x !== y)));
    prev = row;
  }
  return prev[a.length];
}

async function render({ sample, variant, rows }) {
  const c = document.createElement("canvas");
  const short = sample === "examples",
    extra = sample === "extra";
  c.width = !short && variant === "slant" ? 1800 : 1240;
  c.height = 1754;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#121743";
  if (variant === "slant")
    g.transform(
      1,
      0,
      short ? -0.25 : extra ? -0.2 : -0.29,
      1,
      short ? 100 : 480,
      0,
    );
  if (variant === "photo") {
    g.rotate(extra ? -0.035 : -0.05);
    g.filter = "blur(1px)";
  }
  const font = variant.startsWith("trial")
    ? "89px " + variant
    : variant === "plain"
      ? "72px Manrope"
      : (short ? 96 : extra ? 92 : 87) + "px Caveat";
  await document.fonts.load(font);
  g.font = font;
  rows.forEach((s, i) =>
    g.fillText(s, 75, short ? 225 + i * 185 : 130 + i * 180, 1040),
  );
  return c.toDataURL("image/jpeg", 0.88).split(",")[1];
}
async function measure(page, sample, variant, lang, rows) {
  await page.selectOption("#ocr", lang);
  if (careful) await page.check("#careful");
  const encoded = await page.evaluate(render, { rows, variant, sample });
  await page.setInputFiles("#files", {
    name: "qa.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(encoded, "base64"),
  });
  await page.click("#read");
  await page.waitForSelector("#samples[open], #alert:not([hidden])", {
    timeout: 85000,
  });
  const text = await page
    .locator("#lines input")
    .evaluateAll((els) => els.map((el) => el.value));
  assert.equal(text.length, rows.length, [sample, variant, lang].join(" "));
  const errors = text.map((s, i) => distance(rows[i], s));
  const result = {
    sample,
    careful,
    lang,
    variant,
    lines: rows.length,
    characters: rows.reduce((n, r) => n + Array.from(r).length, 0),
    exact: errors.filter((n) => !n).length,
    edits: errors.reduce((a, b) => a + b, 0),
  };
  console.log(JSON.stringify(result));
  await page.click("#samples .close");
  await page.click("#clearFiles");
  return result;
}
async function run() {
  const app = spawn(
    "python",
    [
      "-I",
      "-S",
      "release/Pismak-" + version + ".pyz",
      "--no-browser",
      "--port",
      "0",
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let browser;
  try {
    const lines = createInterface({ input: app.stdout });
    const address = await new Promise((resolve, reject) => {
      lines.once("line", resolve);
      app.once("error", reject);
      app.once("exit", () =>
        reject(Error("Build first / Uruchom npm run release")),
      );
    });
    assert.match(address, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
    });
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(address);
    await page.waitForFunction(
      () => document.querySelector("#offline").textContent.includes("Gotowe"),
      null,
      { timeout: 45000 },
    );
    await ctx.setOffline(true);
    await page.reload();
    await page.click('nav [data-step="1"]');
    await page.click("#writing");
    if (directory) await installFaces(page);
    const variants = directory
      ? faces.map((name) => "trial" + name)
      : ["plain", "hand", "slant", "photo"];
    const totals = { lines: 0, characters: 0, exact: 0, edits: 0 };
    for (const [sample, source] of Object.entries(groups))
      for (const variant of variants)
        for (const [lang, rows] of Object.entries(source)) {
          if (directory && lang === "ukr") continue;
          const result = await measure(page, sample, variant, lang, rows);
          for (const field of Object.keys(totals))
            totals[field] += result[field];
        }
    console.error(JSON.stringify(totals));
  } finally {
    app.kill();
    await browser?.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
