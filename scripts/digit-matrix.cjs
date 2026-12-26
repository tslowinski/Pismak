// Optional regression test, using only the held-out writers in the UCI ZIP.
// Próba korzysta wyłącznie z części testowej pobranej poza repozytorium.
const { readFileSync } = require("node:fs");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { unzipSync } = require("fflate");
const { buildSync } = require("esbuild");
const { chromium } = require("@playwright/test");

function samples(path) {
  if (!path) throw Error("npm run test:digits -- /path/to/pen.zip");
  const zip = readFileSync(path);
  const expected =
    "1e02bea023613c2b11c9492f6f34caf975420455934f3527d270cee9a1f03b64";
  if (createHash("sha256").update(zip).digest("hex") !== expected)
    throw Error("Expected the original UCI ZIP / Wymagany oryginalny ZIP UCI");
  const name = "pendigits-orig.tes.Z";
  const input = unzipSync(zip, { filter: (f) => f.name === name })[name];
  const raw = execFileSync("gzip", ["-dc"], {
    input,
    maxBuffer: 16000000,
    encoding: "ascii",
  });
  return raw
    .split(".SEGMENT DIGIT")
    .slice(1)
    .map((block) => {
      const digit = block.match(/"(\d)"/)[1];
      const strokes = block
        .split(".PEN_DOWN")
        .slice(1)
        .map((stroke) =>
          stroke
            .split(".PEN_UP")[0]
            .trim()
            .split(/\r?\n/)
            .map((line) => line.trim().split(/\s+/).map(Number)),
        );
      const points = strokes.flat(),
        xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
      const left = Math.min(...xs),
        bottom = Math.min(...ys);
      const width = Math.max(...xs) - left,
        height = Math.max(...ys) - bottom;
      const k = 80 / Math.max(width, height);
      return [
        digit,
        strokes.map((path) =>
          path.map(([x, y]) => [
            Math.round((x - left) * k),
            Math.round(height * k - (y - bottom) * k),
          ]),
        ),
      ];
    });
}
async function run() {
  const data = samples(process.argv[2]);
  if (data.length !== 3498) throw Error("Unexpected test set size");
  const code = buildSync({
    entryPoints: ["tests/synthetic-digits.js"],
    bundle: true,
    write: false,
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (route) => route.abort());
    await page.addScriptTag({ content: code });
    const modes = process.argv.includes("--photos")
      ? ["jpeg", "blur", "shadow", "tilt"]
      : ["clear", "close", "uneven", "thin", "bold"];
    for (const mode of modes) {
      const totals = { mode, correct: 0, wrong: 0, unaligned: 0 };
      for (let i = 0; i < data.length; i += 150) {
        const row = await page.evaluate(
          ([batch, style]) => window.readBatch(batch, style),
          [data.slice(i, i + 150), mode],
        );
        for (const key of ["correct", "wrong", "unaligned"])
          totals[key] += row[key];
      }
      if (totals.correct + totals.wrong + totals.unaligned !== data.length)
        throw Error("Missing samples");
      console.log(JSON.stringify(totals));
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
