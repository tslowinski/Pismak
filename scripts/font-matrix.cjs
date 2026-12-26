// Run after npm run build. All requests are fulfilled from local fixtures.
const { chromium } = require("@playwright/test");
const { buildSync } = require("esbuild");
const path = require("node:path");
const root = path.resolve(__dirname, ".."),
  dist = path.join(root, "dist");
const bundle = buildSync({
  entryPoints: [path.join(root, "tests/synthetic-font.js")],
  alias: { "@pismak/catalog": path.join(dist, "catalog.json") },
  external: ["/runtime/*"],
  bundle: true,
  write: false,
}).outputFiles[0].text;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://localhost") return route.abort();
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html>",
        });
      const file = path.resolve(dist, "." + url.pathname);
      if (!file.startsWith(dist + path.sep)) return route.abort();
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    await page.goto("http://localhost/");
    await page.addScriptTag({ content: bundle });
    const { languages, profiles } = await page.evaluate(async () => {
      document.fonts.add(
        await new FontFace("Sheet", "url(/DejaVuSans.ttf)").load(),
      );
      return window.matrix;
    });
    const full = process.argv.includes("--full");
    const cases = full
      ? profiles.flatMap((profile) => languages.map((code) => [code, profile]))
      : [
          ["pl", "regular"],
          ["vi", "tilt"],
          ["el", "joined"],
          ["uk", "multi"],
          ["tr", "adjusted"],
        ];
    let total = 0;
    for (const [code, profile] of cases) {
      console.error(code, profile);
      const result = await page.evaluate(
        ([c, p]) => window.fontCase(c, p),
        [code, profile],
      );
      console.log(JSON.stringify(result));
      total += Object.keys(result.bytes).length;
    }
    console.error(total, "fonts / fontów");
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
