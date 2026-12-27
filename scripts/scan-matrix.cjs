// Run after npm run build. A small isolated browser page exercises the actual
// renderer, QR decoder and vectorizer without importing any private scans.
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const bundle = buildSync({
  entryPoints: [path.join(root, "tests/synthetic-sheet.js")],
  alias: { "@pismak/catalog": path.join(root, "dist/catalog.json") },
  bundle: true,
  write: false,
}).outputFiles[0].text;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    await page.route("http://localhost/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    await page.goto("http://localhost/");
    await page.addScriptTag({ content: bundle });
    await page.evaluate(() => window.checkInkGaps());
    const languageCount = await page.evaluate(() => window.languageCount);
    const full = process.argv.includes("--full");
    const stress = process.argv.includes("--stress");
    const group = stress
      ? [
          "darkLines",
          "small",
          "tiny",
          "rotation",
          "light",
          "pencil",
          "gradient",
        ]
      : ["high", "photo", "low", "faint"];
    const filter = process.argv.find((arg) => arg.startsWith("--mode="));
    const modes = filter
      ? group.filter((mode) => mode === filter.slice(7))
      : group;
    if (!modes.length) throw Error("Choose a mode from " + group.join(", "));
    const total = languageCount * 13 * 2;
    const cases = full ? total : stress ? Math.min(total, 144) : languageCount;
    const shard =
      process.argv.find((arg) => arg.startsWith("--shard=")) ?? "--shard=1/1";
    if (!/^--shard=\d+\/\d+$/.test(shard)) throw Error("Expected --shard=1/2");
    const [part, parts] = shard.slice(8).split("/").map(Number);
    if (part < 1 || part > parts || parts > cases)
      throw Error("Invalid shard range");
    const totals = {};
    let failed = 0;
    for (let i = part - 1; i < cases; i += parts) {
      // The stride cycles through both orientations and every density even in a short run.
      const n = (i * 173) % total;
      for (const mode of modes) {
        const result = await page.evaluate(
          ({ n, mode }) => window.scanCase(n, mode),
          { n, mode },
        );
        const stats = (totals[mode] ??= {
          pages: 0,
          unreadable: 0,
          filled: 0,
          empty: 0,
          missed: 0,
          ghost: 0,
          missingDot: 0,
          extra: 0,
        });
        stats.pages++;
        if (result.error) stats.unreadable++;
        else {
          stats.filled += result.ink;
          stats.empty += result.empty;
          stats.missed += result.loss;
          stats.ghost += result.ghost;
          stats.missingDot += result.dot;
          stats.extra += result.extra;
        }
        if (
          result.error ||
          result.loss ||
          result.ghost ||
          result.dot ||
          (result.extra && process.argv.includes("--strict-contours"))
        )
          failed++;
        if (
          process.argv.includes("--json") ||
          result.error ||
          result.loss ||
          result.ghost ||
          result.dot ||
          result.extra
        )
          console.log(JSON.stringify(result));
      }
    }
    console.error(JSON.stringify(totals, null, 2));
    if (failed) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
