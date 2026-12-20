const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 85000,
  use: {
    baseURL: "http://127.0.0.1:3010",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command:
      process.env.PISMAK_PORTABLE === "1"
        ? `python -I -S release/Pismak-${require("./package.json").version}.pyz --no-browser --port 3010`
        : "python -m flask --app app.server:app run --port 3010",
    url: "http://127.0.0.1:3010",
    timeout: 15000,
  },
});
