// Optional local benchmark. No samples or handwriting are uploaded.
// Opcjonalny pomiar lokalny. Próbek nie wysyłamy poza urządzenie.
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const { buildSync } = require("esbuild");
const { chromium } = require("@playwright/test");

async function main() {
  if (!process.argv[2])
    throw Error("npm run test:patterns -- /path/to/character+trajectories.zip");
  const data = JSON.parse(
    execFileSync(
      "python",
      ["scripts/character-trajectories.py", process.argv[2]],
      { maxBuffer: 4000000, encoding: "utf8" },
    ),
  );
  const references = [],
    test = [],
    seen = new Map();
  for (const item of data) {
    const n = seen.get(item[0]) || 0;
    seen.set(item[0], n + 1);
    (n < 5 ? references : test).push(item);
  }
  assert.equal(seen.size, 20);
  assert.equal(references.length, 100);
  assert.equal(test.length, 2758);
  const script = buildSync({
    entryPoints: ["tests/personal-patterns.js"],
    bundle: true,
    external: ["/runtime/*"],
    alias: { "@pismak/catalog": path.resolve("dist/catalog.json") },
    write: false,
  }).outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (route) => route.abort());
    await page.addScriptTag({ content: script });
    await page.evaluate((arr) => window.preparePatterns(arr), references);
    const marks = process.argv.includes("--punctuation");
    const linked = marks || process.argv.includes("--joined");
    if (linked) {
      const font = require("node:fs")
        .readFileSync("dist/Caveat.ttf")
        .toString("base64");
      await page.evaluate(
        async (data) =>
          document.fonts.add(
            await new FontFace(
              "Caveat",
              Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
            ).load(),
          ),
        font,
      );
    }
    for (const mode of linked
      ? ["joined", "mixed", "thick"]
      : ["clear", "close", "thin", "bold"]) {
      const totals = (linked ? [5] : [1, 3, 5]).map((count) =>
        marks
          ? { mode, rows: 0, dots: 0, near: 0, boundaries: 0 }
          : {
              mode,
              count,
              total: test.length,
              correct: 0,
              topTwo: 0,
              unaligned: 0,
              ...(linked ? { edits: 0, exact: 0, near: 0, boundaries: 0 } : {}),
            },
      );
      for (let i = 0; i < test.length; i += 150) {
        const batch = await page.evaluate(
          (args) => window.comparePatterns(args),
          [test.slice(i, i + 150), mode, marks],
        );
        batch.forEach((result, j) => {
          for (const key of Object.keys(result)) totals[j][key] += result[key];
        });
      }
      for (const row of totals) console.log(JSON.stringify(row));
      if (!linked)
        assert.ok(
          totals[2].correct > totals[0].correct,
          "Five references should improve the result",
        );
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
