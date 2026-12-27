const { test, expect } = require("@playwright/test");
const { unzipSync } = require("fflate");
const { readFileSync } = require("node:fs");
const AxeBuilder = require("@axe-core/playwright").default;
async function download(page, selector) {
  const [file] = await Promise.all([
    page.waitForEvent("download", { timeout: 20000 }),
    page.click(selector),
  ]);
  return readFileSync(await file.path());
}
async function start(page) {
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 320));
  });
  await page.goto("/");
  await expect(page.locator("#stats")).toContainText("80");
}
test("Polish and English, mobile, selection and accessibility", async ({
  page,
}) => {
  await start(page);
  for (const width of [320, 375, 810, 1024, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
  }
  await page.click("#select");
  await page.locator("#choices input[value=de]").check();
  await page.click("#select");
  await expect(page.locator("#stats")).toContainText("88");
  await page.selectOption("#ui", "en");
  await expect(page.locator("#stats")).toContainText("88");
  await expect(page.locator("#download")).toContainText("Download");
  for (const theme of ["light", "dark"]) {
    await page.selectOption("#theme", theme);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    for (const v of result.violations)
      console.log(
        theme,
        v.id,
        v.nodes.map((n) => n.target),
      );
    expect.soft(result.violations.map((v) => v.id)).toEqual([]);
  }
});
test("offline export, project round trip, editing and undo", async ({
  page,
  context,
}) => {
  await start(page);
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 20000,
  });
  await context.setOffline(true);
  await page.reload();
  await page.click('nav [data-step="1"]');
  await page.click("#demo");
  await page.locator("#glyphs button").first().click();
  await page.click("#clear");
  await page.click("#undo");
  await page.click("#apply");
  await page.click("#project");
  const project = await download(page, "#backup");
  page.on("dialog", (d) => d.accept());
  await page.click("#reset");
  await page.click("#project");
  await page.setInputFiles("#open", {
    name: "sample.pismak",
    mimeType: "application/json",
    buffer: project,
  });
  await expect(page.locator("#manage")).not.toBeVisible();
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#save")).toBeVisible({ timeout: 25000 });
  await page.selectOption("#format", "ZIP");
  const archive = unzipSync(await download(page, "#save"));
  expect(Object.keys(archive).some((name) => name.endsWith(".pismak"))).toBe(
    false,
  );
  for (const ext of ["ttf", "otf", "woff", "woff2"]) {
    const bytes = archive["Pismak." + ext];
    expect(
      await page.evaluate(
        async (data) =>
          (await new FontFace("verify", new Uint8Array(data)).load()).status,
        Array.from(bytes),
      ),
    ).toBe("loaded");
  }
  expect(Object.keys(archive).filter((k) => k.endsWith(".svg")).length).toBe(
    11,
  );
  await page.click('nav [data-step="0"]');
  await page.locator("summary").first().click();
  await page.click("#pick");
  await page.locator("#picks button").first().click();
  await page.click(".closePick");
  await page.click('nav [data-step="3"]');
  const publicFiles = Object.keys(unzipSync(await download(page, "#save")));
  expect(publicFiles).toHaveLength(14);
  expect(publicFiles).not.toContain("svg/U+50-1.svg");
  expect(publicFiles.some((s) => s.endsWith(".pismak"))).toBe(false);
  await page.selectOption("#format", "PDF");
  expect((await download(page, "#save")).subarray(0, 5).toString()).toBe(
    "%PDF-",
  );
});
test("reject blank sheets and invalid files", async ({ page }) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", "tests/legacy-30.pdf");
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("Nie wykryto", {
    timeout: 15000,
  });
  await expect(page.locator("#scanPage option")).toHaveCount(3);
  await page.selectOption("#scanPage", "1");
  await expect(page.locator("#scanGrid button")).toHaveCount(30);
  await page.click("#alert");
  await page.click("#project");
  await page.click("#undoProject");
  await expect(page.locator("#scanGrid button")).toHaveCount(0);
  await expect(page.locator("#scanView")).toBeHidden();
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "fake.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("not a photo"),
  });
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("Nie można");
});
function expectA4(bytes, land = false) {
  const boxes = Array.from(
    Buffer.from(bytes)
      .toString("latin1")
      .matchAll(/\/MediaBox\s*\[([^\]]+)\]/g),
  );
  expect(boxes.length).toBeGreaterThan(0);
  for (const [, box] of boxes) {
    const [x, y, w, h] = box.trim().split(/\s+/).map(Number);
    expect(((w - x) * 25.4) / 72).toBeCloseTo(land ? 297 : 210, 1);
    expect(((h - y) * 25.4) / 72).toBeCloseTo(land ? 210 : 297, 1);
  }
}
for (const [count, land, cols, rows] of [
  [4, false, 2, 2],
  [5, true, 3, 2],
  [6, false, 2, 3],
  [7, true, 4, 2],
  [8, false, 3, 3],
  [9, true, 5, 2],
  [10, false, 3, 4],
  [11, true, 4, 3],
  [12, false, 3, 4],
  [13, true, 5, 3],
  [14, false, 3, 5],
  [15, true, 5, 3],
  [16, false, 4, 4],
]) {
  test("sheet A4 " + count, async ({ page }) => {
    await start(page);
    await page.locator("summary").nth(1).click();
    if (land) await page.check("#land");
    await expect(page.locator("#density button:visible")).toHaveCount(13);
    await page
      .locator("#density button")
      .filter({ hasText: new RegExp("^" + count + "$") })
      .click();
    await page.evaluate(
      ({ count, land, cols, rows }) => {
        const original = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function (...args) {
          if (args[0] === "image/jpeg" && this.width > 800) {
            let [w, h] = [210, 297];
            const nx = cols,
              ny = rows;
            if (land) [w, h] = [h, w];
            const a = Math.min((w - 26) / nx, (h - 57) / ny);
            const ctx = this.getContext("2d");
            ctx.fillStyle = "black";
            ctx.font = a * 0.6 + "px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(
              "A",
              (w - a * nx) / 2 + 0.5 * a,
              Math.min(42 + (h - 57 - a * ny) / 2, h - 16.4 - a * ny) +
                0.77 * a,
            );
          }
          return original.apply(this, args);
        };
      },
      { count, land, cols, rows },
    );
    const pdf = await download(page, "#one");
    expectA4(pdf, land);
    if (count === 4 || count === 13) {
      await page.click("#project");
      await page.click("#reset");
    }
    await page.click('nav [data-step="1"]');
    await page.setInputFiles("#files", {
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await page.click("#read");
    await expect(page.locator("#busy")).not.toBeVisible({ timeout: 22000 });
    expect(await page.locator("#alert").innerText()).toBe("");
    await expect(page.locator("#report")).toContainText("Gotowe 1 / 80");
    await expect(page.locator("#scanGrid button")).toHaveCount(count);
    await expect(page.locator("#stats")).toContainText("A4");
    await expect(
      page.locator("#glyphs button").first().locator("canvas"),
    ).toHaveCount(1);
  });
}
test("individual glyphs, variants, custom NFC text, handwriting and safety", async ({
  page,
}) => {
  await start(page);
  await page.locator("#types input").nth(0).uncheck();
  await page.locator("#types input").nth(1).uncheck();
  await page.locator("#types input").nth(2).uncheck();
  await page.locator("summary").first().click();
  await page.fill("#custom", "a\u0328ą");
  await expect(page.locator("#stats")).toContainText("Znaki 1 ·");
  await page.locator("summary").nth(1).click();
  await page.selectOption("#variants", "2");
  await page.click('nav [data-step="2"]');
  await expect(page.locator("#glyphs button")).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await page.locator("#glyphs button").nth(i).click();
    const box = await page.locator("#pad").boundingBox();
    await page.mouse.move(box.x + 40, box.y + 55);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.7, {
      steps: 10,
    });
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.4, {
      steps: 10,
    });
    await page.mouse.up();
    await page.click("#apply");
  }
  await expect(page.locator("#report")).toContainText("2 / 2");
  await page.click("#make");
  await expect(page.locator("#save")).toBeVisible({ timeout: 20000 });
  expect((await download(page, "#save")).length).toBeGreaterThan(500);
  const resp = await page.request.post("/font", { data: "invalid" });
  expect([404, 405]).toContain(resp.status());
});
test("keyboard and alternative views", async ({ page }) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  for (const action of ["#demo", "#glyphs button", "#apply", "#make"]) {
    await page.locator(action).first().click();
    await expect(page.locator("#busy")).not.toBeVisible({ timeout: 20000 });
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    for (const v of result.violations)
      console.log(
        action,
        v.id,
        v.nodes.slice(0, 2).map((n) => n.target),
      );
    expect.soft(result.violations.map((v) => v.id)).toEqual([]);
  }
});
async function checkScanComparison(page) {
  const size = page.viewportSize();
  const raw = page.locator("#raw");
  const toggle = page.locator("#showScan");
  if (!(await toggle.isVisible())) await expect(raw).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(raw).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(raw).toBeVisible();
  await toggle.click();
  await expect(raw).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize(size);
}
test("rotated photograph and a diacritic", async ({ page }) => {
  await start(page);
  await page.locator("#density button").filter({ hasText: /^16$/ }).click();
  const jpg = await page.evaluate(() => {
    const original = document.querySelector("#paper canvas");
    const c = document.createElement("canvas");
    c.width = original.height + 220;
    c.height = original.width + 220;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#eee";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2 + 0.065);
    ctx.translate(-original.width / 2, -original.height / 2);
    ctx.drawImage(original, 0, 0);
    ctx.scale(5, 5);
    // EN: Replace example writing with one dotted glyph.
    // PL: Zastąp przykładowe pismo pojedynczym znakiem z kropką.
    ctx.fillStyle = "white";
    ctx.fillRect(12, 69, 186, 186);
    ctx.fillStyle = "black";
    ctx.fillRect(33, 95, 5, 10);
    ctx.fillRect(34, 88, 3, 3);
    return c.toDataURL("image/jpeg", 0.92).split(",")[1];
  });
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#report")).toContainText("Gotowe 1 / 80", {
    timeout: 15000,
  });
  await page.click("#project");
  const project = JSON.parse((await download(page, "#backup")).toString());
  expect(Object.values(project.ink)[0].paths).toHaveLength(2);
  expect(project.ink[Object.keys(project.ink)[0]]).not.toHaveProperty("crop");
  await page.click("#manage .close");
  await page.locator("#scanGrid button").first().click();
  await checkScanComparison(page);
  const padImage = () =>
    page.locator("#pad").evaluate((pad) => pad.toDataURL());
  const firstRead = await padImage();
  await page.locator("#threshold").press("Home");
  expect((await padImage()) !== firstRead).toBe(true);
  await page.click("#undo");
  expect((await padImage()) === firstRead).toBe(true);
  await page.click("#clear");
  await page.click("#apply");
  await expect(page.locator("#report")).toContainText("Gotowe 0 / 80");
  await page.click("#processed");
  await page.locator("#scanGrid button").first().click();
  await page.click("#restore");
  await page.click("#apply");
  await expect(page.locator("#report")).toContainText("Gotowe 1 / 80");

  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "repeat.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#collision")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#scanAction")).toHaveValue("keep");
  await page.selectOption("#scanAction", "extra");
  await page.click('#collision button[value="ok"]');
  await expect(page.locator("#report")).toContainText("Gotowe 2 / 81");
});
test("fit and native A4 print", async ({ page }) => {
  await start(page);
  await expect(page.locator("#stats")).toContainText("Strony 6");

  await page.locator("#density button").filter({ hasText: /^4$/ }).click();
  await page.click("#fit");
  await expect(page.locator("#stats")).toContainText("Strony 6 · A4");
  await expect(page.locator("#density .on")).toHaveText("16");
  await page.evaluate(
    () =>
      (window.print = () => {
        window.layout = {
          pages: document.querySelectorAll("#printSheets canvas").length,
          style: document.head.querySelector("style:last-child").textContent,
        };
      }),
  );
  await page.click("#print");
  await expect.poll(() => page.evaluate(() => window.layout?.pages)).toBe(6);
  expect(await page.evaluate(() => window.layout.style)).toContain(
    "210mm 297mm",
  );
  await expect(page.locator("#printSheets")).toHaveCount(0);
});
async function handwrittenPage(page, lines) {
  const data = await page.evaluate(async (lines) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1697;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#1b245b";
    await document.fonts.load("96px Caveat");
    ctx.font = "96px Caveat";
    lines.forEach((s, i) => ctx.fillText(s, 75, 180 + i * 160));
    return canvas.toDataURL().split(",")[1];
  }, lines);
  await page.setInputFiles("#files", {
    name: "hand.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await page.click("#read");
}
test("free handwriting offline OCR, correction, samples and TrueType", async ({
  page,
  context,
}) => {
  await start(page);
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 20000,
  });
  await context.setOffline(true);
  await page.reload();
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await handwrittenPage(page, ["Ala ma kota", "Żółta łódka"]);
  const inputs = page.locator("#lines input");
  await expect(inputs).toHaveCount(2, { timeout: 35000 });
  await expect(inputs.first()).toHaveValue(/\p{L}/u);
  await page.click("#bulk summary");
  await page.fill("#transcript", "Ala ma kota\nŻółta łódka");
  await page.click("#pasteText");
  await expect(inputs.last()).toHaveValue("Żółta łódka");
  await expect(page.locator("#sampleCount")).toHaveText("11 / 11");
  const cell = page.locator("#sampleGrid > div").filter({ hasText: /^a/ });
  const previous = await cell.locator("button").innerText();
  await cell.locator("button").click();
  await expect(cell.locator("button")).not.toHaveText(previous);
  await page.locator("#sampleGrid input").first().uncheck();
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(10);
  await page.locator("#scanGrid button").first().click();
  await checkScanComparison(page);
  await page.click("#apply");
  await page.click("#project");
  const project = JSON.parse((await download(page, "#backup")).toString());
  expect(project.ink[JSON.stringify(["Ż", 0])].paths.length).toBeGreaterThan(1);
  expect(JSON.stringify(project)).not.toContain("Ala ma kota");
  await page.click("#manage .close");
  await page.click('nav [data-step="3"]');
  await page.selectOption("#format", "TTF");
  const ttf = await download(page, "#save");
  expect(
    await page.evaluate(
      async (bytes) =>
        (await new FontFace("sample", new Uint8Array(bytes)).load()).status,
      Array.from(ttf),
    ),
  ).toBe("loaded");
});
test("manual transcription, joined strokes, mobile and empty page", async ({
  page,
}) => {
  await start(page);
  await page.setViewportSize({ width: 375, height: 780 });
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await handwrittenPage(page, []);
  await expect(page.locator("#alert")).toContainText("wierszy");
  await page.click("#alert");
  await page.click("#list button");
  await handwrittenPage(page, ["mam"]);
  await page.fill("#lines input", "mam");
  await expect(page.locator("#sampleGrid input")).toHaveCount(2);
  expect(
    await page
      .locator("#samples")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true);
  const strip = page.locator("#lines canvas");
  const cut = Number(await strip.getAttribute("aria-valuenow"));
  await strip.press("ArrowRight");
  await expect(strip).toHaveAttribute("aria-valuenow", String(cut + 1));
  const box = await strip.boundingBox();
  const before = await strip.evaluate((c) => c.toDataURL());
  await page.mouse.move(box.x + box.width * 0.35, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + 10);
  await page.mouse.up();
  expect(before !== (await strip.evaluate((c) => c.toDataURL()))).toBe(true);
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(2);
});
test("two notebook pages, manual line corrections and alternate glyphs", async ({
  page,
}) => {
  await start(page);
  const { jsPDF } = require("jspdf");
  const pdf = new jsPDF();
  for (const n of [0, 1]) {
    if (n) pdf.addPage();
    pdf.setDrawColor(152, 165, 190);
    for (let y = 10; y < 290; y += 10) pdf.line(8, y, 202, y);
    for (let x = 10; x < 201; x += 10) pdf.line(x, 10, x, 290);
    pdf.setFont(n ? "courier" : "helvetica", n ? "bold" : "normal");
    if (n) pdf.setCharSpace(2);
    pdf.setFontSize(35);
    pdf.text("ma", 22, 48);
    pdf.text("ta", 22, 69);
  }
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await page.setInputFiles("#files", {
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf.output("arraybuffer")),
  });
  await page.click("#read");
  const fields = page.locator("#lines input");
  await expect(fields).toHaveCount(2, { timeout: 16000 });
  const sizes = await page
    .locator("#lines canvas")
    .evaluateAll((rows) => rows.map((c) => [c.width, c.height]));
  for (const [w, h] of sizes) {
    expect(w).toBeLessThan(260);
    expect(h).toBeLessThan(95);
  }
  await fields.first().fill("ma");
  await fields.last().fill("ta");
  await page.getByText("Połącz z następnym", { exact: true }).click();
  await expect(fields).toHaveCount(1);
  await expect(fields).toHaveValue("ma ta");
  await fields.evaluate((el) => el.setSelectionRange(2, 2));
  await page.getByText("Podziel wiersz", { exact: true }).click();
  await expect(fields).toHaveCount(2);
  await page.selectOption("#writingPage", { value: "1" });
  await expect(fields.first()).toHaveValue("");
  await fields.first().fill("ma");
  await fields.last().fill("ta");
  await page.selectOption("#writingPage", "0");
  await expect(fields.first()).toHaveValue("ma");
  await page.selectOption("#sampleVariants", "2");
  await expect(page.locator(".extraForms button")).toHaveCount(3);
  await page.locator(".extraForms button").first().click();
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(5);
  await page.click("#project");
  const project = JSON.parse((await download(page, "#backup")).toString());
  expect(project.ink[JSON.stringify(["a", 1])].paths.length).toBeGreaterThan(0);
  await page.click("#manage .close");
  await page.click('nav [data-step="3"]');
  await page.locator("details:has(#smoothing) > summary").click();
  await page.locator("#smoothing").press("End");
  await page.selectOption("#format", "TTF");
  const bytes = await download(page, "#save");
  expect(bytes.includes(Buffer.from("calt"))).toBe(true);
});
test("perspective on dark background and mixed blank pages", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 1220;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    const blank = c.toDataURL();
    ctx.fillStyle = "#41414c";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "white";
    ctx.fill(new Path2D("M130 160 L815 60 L852 1140 L53 1160 Z"));
    ctx.fillStyle = "black";
    ctx.font = "68px sans-serif";
    ctx.rotate(-0.11);
    ctx.fillText("Ala ma kota", 185, 355);
    ctx.fillText("Kot ma Ale", 185, 480);
    return [blank, c.toDataURL()].map((a) => a.split(",")[1]);
  });
  await page.setInputFiles(
    "#files",
    data.map((d, i) => ({
      name: i + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(d, "base64"),
    })),
  );
  await page.click("#read");
  await expect(page.locator("#emptyPages")).toContainText("1");
  await expect(page.locator("#lines input")).toHaveCount(2);
  expect(
    await page
      .locator("#lines canvas")
      .first()
      .evaluate((c) => c.width / c.height),
  ).toBeGreaterThan(4);
});
test("light pencil with dust and detached dots keeps both contours", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 1100;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#cfcfcf";
    for (const y of [100, 350]) {
      for (const x of [230, 305, 380]) {
        ctx.fillRect(x, y, 12, 12);
        ctx.fillRect(x, y + 30, 12, 64);
      }
    }
    for (let y = 0; y < c.height; y += 4)
      for (let j = 0; j < 3; j++)
        ctx.fillRect((y * 29 + j * 207) % 880, y, 1, 1);
    return c.toDataURL().split(",")[1];
  });
  await page.setInputFiles("#files", {
    name: "pencil.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#lines input")).toHaveCount(2);
  await page.locator("#lines input").first().fill("iii");
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(1);
  await page.click("#project");
  const project = JSON.parse((await download(page, "#backup")).toString());
  expect(project.ink[JSON.stringify(["i", 0])].paths).toHaveLength(2);
});
test("second OCR pass reads slanted handwriting and preserves manual edits", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  const data = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 1400;
    c.height = 920;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#323232";
    await document.fonts.load("88px Caveat");
    ctx.font = "88px Caveat";
    ctx.setTransform(1, 0, -0.43, 1, 340, 0);
    const rows = [
      "Dziś pójdę na spacer.",
      "Wróciły żółte liście.",
      "Pięć gęsi i źrebak.",
      "Łąka pełna kwiatów.",
      "Później zjemy obiad!",
    ];
    rows.forEach((s, i) => ctx.fillText(s, 0, 145 + i * 155));
    return c.toDataURL().split(",")[1];
  });
  await page.setInputFiles("#files", {
    name: "slant.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#lines input")).toHaveCount(5, { timeout: 30000 });
  const values = await page
    .locator("#lines input")
    .evaluateAll((fields) => fields.map((f) => f.value).join(" "));
  expect(values).toMatch(/spacer|liście|źrebak|pełna|obiad/);
  const toggle = page.getByRole("button", { name: "Inny odczyt" }).first();
  const input = toggle.locator("../..").locator("input");
  await input.fill("Ręczna korekta");
  await toggle.click();
  expect(await input.inputValue()).not.toBe("Ręczna korekta");
  const count = Number((await toggle.innerText()).split("/").at(-1));
  expect(count).toBeGreaterThan(1);
  expect(count).toBeLessThanOrEqual(5);
  for (let i = 2; i <= count; i++) {
    await expect(toggle).toContainText(i + " / " + count);
    await toggle.click();
  }
  await expect(toggle).toContainText("1 / " + count);
  await expect(input).toHaveValue("Ręczna korekta");
  await page.click("#undoLines");
  await expect(toggle).toContainText(count + " / " + count);
  await page.click("#redoLines");
  await expect(input).toHaveValue("Ręczna korekta");
});

async function record(page, invalidate = false) {
  return page.evaluate(
    (invalidate) =>
      new Promise((resolve, reject) => {
        const db = indexedDB.open("pismak", 1);
        db.onsuccess = () => {
          const tx = db.result.transaction("projects", "readwrite"),
            store = tx.objectStore("projects"),
            read = store.get("current");
          read.onsuccess = () => {
            if (invalidate) store.put({ ...read.result, schema: 1 }, "current");
          };
          tx.oncomplete = () => {
            db.result.close();
            resolve(read.result);
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
    invalidate,
  );
}
async function loadDemo(page) {
  await page.click('nav [data-step="1"]');
  await page.click("#demo");
  await expect
    .poll(async () => Object.keys((await record(page))?.ink || {}).length)
    .toBe(11);
}
test("a stale tab saves a separate downloadable copy", async ({
  page,
  context,
}) => {
  await start(page);
  const stale = await context.newPage();
  await start(stale);
  await loadDemo(page);
  await stale.selectOption("#margin", "12");
  await expect(stale.locator("#storageNotice")).toBeVisible();
  await page.reload();
  await expect(page.locator("#stats")).toContainText("11");
  await page.click("#project");
  const copy = JSON.parse(await download(page, "#copies button:first-child"));
  expect(copy.options.margin).toBe("12");
  expect(Object.keys((await record(page)).ink)).toHaveLength(11);
});
test("unsupported local records survive reloads and remain downloadable", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  const original = await record(page, true);
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await expect(page.locator("#rawBackup")).toBeVisible();
    await page.selectOption("#margin", "12");
    expect(await record(page)).toEqual({ ...original, schema: 1 });
  }
  expect(JSON.parse(await download(page, "#rawBackup"))).toEqual({
    ...original,
    schema: 1,
  });
  page.once("dialog", (d) => d.accept());
  await page.click("#resumeSave");
  await expect(page.locator("#storageNotice")).toBeHidden();
  expect((await record(page)).schema).toBe(2);
  await page.click("#project");
  expect(
    JSON.parse(await download(page, "#copies button:first-child")),
  ).toEqual({ ...original, schema: 1 });
});
test("trace failure preserves the drawing and previous outline", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  const original = await record(page);
  await page.locator("#glyphs button").first().click();
  await page.locator("#pad").evaluate((c) => {
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 240, 240);
    for (let i = 8; i < 232; i += 5) ctx.fillRect(i, 20, 2, 190);
  });
  await page.click("#apply");
  await expect(page.locator("#drawError")).toBeVisible();
  expect(await record(page)).toEqual(original);
});
test("21 sheet pages split into independently readable PDF batches", async ({
  page,
}) => {
  await start(page);
  await page.locator("summary").first().click();
  await page.fill(
    "#custom",
    Array.from({ length: 41 }, (_, i) => String.fromCodePoint(0x410 + i)).join(
      "",
    ),
  );
  await page.locator("#density button").filter({ hasText: /^6$/ }).click();
  await page.uncheck("#appendCopy");
  await expect(page.locator("#stats")).toContainText("21 ·");
  await expect(page.locator("#downloadLabel")).toContainText("ZIP");
  await page.fill("#pageRange", "21");
  await expect(page.locator("#downloadLabel")).toContainText("PDF");
  await page.locator("#density button").filter({ hasText: /^16$/ }).click();
  await expect(page.locator("#rangeError")).toBeVisible();
  await page.locator("#density button").filter({ hasText: /^6$/ }).click();
  await page.fill("#pageRange", "");
  const archive = unzipSync(await download(page, "#download"));
  expect(Object.keys(archive)).toEqual(["Pismak-1.pdf", "Pismak-21.pdf"]);
  for (const [name, bytes] of Object.entries(archive)) {
    expectA4(bytes);
    expect(bytes.length).toBeLessThan(48 * 1024 ** 2);
    expect(
      Buffer.from(bytes)
        .toString("latin1")
        .match(/\/Type \/Page\b/g),
    ).toHaveLength(name === "Pismak-1.pdf" ? 20 : 1);
  }
});

test("curved cuts keep both strokes intact and respect manual boundaries", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    stdin: {
      contents:
        'export {refineCuts,assess,sample} from "./app/processing/writing"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "writingTest",
    write: false,
  }).outputFiles[0].text;
  await page.route("**/writing-test.js", (route) =>
    route.fulfill({ contentType: "application/javascript", body: bundle }),
  );
  await start(page);
  await page.addScriptTag({ url: "/writing-test.js" });
  const result = await page.evaluate(() => {
    const { refineCuts, assess, sample } = window.writingTest;
    const strip = document.createElement("canvas");
    strip.width = 80;
    strip.height = 60;
    const ctx = strip.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 80, 60);
    ctx.fillStyle = "black";
    const pixels = new Uint16Array(80),
      centers = [];
    for (let y = 0; y < 60; y++) {
      const c = 40 + Math.round(7 * Math.sin((y * Math.PI) / 30));
      centers.push(c);
      ctx.fillRect(c - 12, y, 10, 1);
      ctx.fillRect(c + 2, y, 10, 1);
      for (let j = 2; j < 12; j++) {
        pixels[c + j]++;
        pixels[c - j - 1]++;
      }
    }
    const line = {
      strip,
      pixels,
      chars: ["a", "b"],
      cuts: [0, 40, 80],
      slant: 0,
      corrected: true,
      words: [],
    };
    refineCuts(line);
    const path = line.seams.get(1);
    const missed = centers.filter((c, y) => Math.abs(path[y] - c) > 2).length;
    const clean = line.chars.map((_, i) => sample(line, i).paths.length);
    const straight = centers.filter((c) => Math.abs(c - 40) > 2).length;
    line.fixed = new Set([1]);
    refineCuts(line);
    return {
      missed,
      straight,
      clean,
      fixed: line.seams.size,
      reason: assess(line, 0).reasons[0],
    };
  });
  expect(result.straight).toBeGreaterThan(30);
  expect(result.missed).toBe(0);
  expect(result.clean).toEqual([1, 1]);
  expect(result.fixed).toBe(0);
  expect(result.reason).toBe("touchingInk");
});
test("mark an undotted ż, filter for review, preserve it on a second import and print missing cells", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await handwrittenPage(page, ["ZZ", "AA"]);
  const inputs = page.locator("#lines input");
  await expect(inputs).toHaveCount(2);
  await inputs.first().fill("ŻŻ");
  await inputs.last().fill("AA");
  await expect(page.locator("#sampleCount")).toHaveText("2 / 2");
  await page.check("#onlyRisk");
  await expect(page.locator("#sampleGrid > div:visible")).toHaveCount(1);
  await expect(page.locator("#sampleGrid")).toContainText("Sprawdź kropkę");
  await expect(page.locator("#sampleGrid > div:visible")).toContainText(
    "wiersz 1",
  );
  await page.click("#acceptSamples");
  await expect(page.locator("#coverage")).toHaveJSProperty("value", 2);
  await expect(page.locator("#gapSummary")).toContainText("78");
  await page.click("#gapSummary");
  const gaps = (await page.innerText("#gapList")).split(" ");
  expect(gaps).toHaveLength(78);
  expect(gaps).not.toContain("Ż");
  expect(gaps).toContain("ż");
  const pdf = await download(page, "#missing");
  expectA4(pdf);
  const before = await record(page);
  await page.click('nav [data-step="1"]');
  await handwrittenPage(page, ["BB"]);
  await inputs.first().fill("ŻŻ");
  await page.click("#acceptSamples");
  await expect(page.locator("#scanAction")).toHaveValue("keep");
  await page.click('#collision button[value="ok"]');
  await expect(page.locator("#samples")).toBeHidden();
  await page.click("#project");
  expect(JSON.parse(await download(page, "#backup")).ink).toEqual(before.ink);
  await page.click("#manage .close");
  await page.click('nav [data-step="1"]');
  await page.click("#sheets");
  await page.setInputFiles("#files", {
    name: "missing.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page.click("#read");
  await expect(page.locator("#scanPage option")).toHaveCount(5, {
    timeout: 60000,
  });
  await expect(page.locator("#scanGrid button")).toHaveCount(16);
  await page.selectOption("#scanPage", "4");
  await expect(page.locator("#scanGrid button")).toHaveCount(14);
  await expect(page.locator("#coverage")).toHaveJSProperty("value", 2);
});

test("A4 print profiles persist and fit across orientations", async ({
  page,
}) => {
  await start(page);
  for (const [profile, a4] of [
    ["learn", 4],
    ["calligraphy", 6],
    ["large", 8],
    ["standard", 12],
    ["economy", 14],
    ["maximum", 16],
  ]) {
    await page.selectOption("#paperProfile", profile);
    await expect(page.locator("#density .on")).toHaveText(String(a4));
  }
  await expect.poll(async () => (await record(page))?.profile).toBe("maximum");
  await page.reload();
  await expect(page.locator("#paperProfile")).toHaveValue("maximum");

  await page.locator("summary").nth(1).click();
  await page.check("#land");
  await expect(page.locator("#density .on")).toHaveText("16");
  await page.selectOption("#paperProfile", "custom");
  await page.selectOption("#cellMm", "22");
  await expect(page.locator("#stats")).toContainText("Strony 6");
  await page.click("#fit");
  await expect(page.locator("#land")).not.toBeChecked();
  await expect(page.locator("#cellMm")).toHaveValue("22");
  await expect(page.locator("#stats")).toContainText("Strony 6");
});

test("custom A4 recovers physical dimensions and first and last handwritten cells from PDF", async ({
  page,
}) => {
  await start(page);

  await page.selectOption("#paperProfile", "custom");
  await page.selectOption("#cellMm", "21.5");
  await page.selectOption("#margin", "12");
  await expect(page.locator("#gridInfo")).toContainText("21,5 mm");
  await expect
    .poll(async () => (await record(page))?.options.margin)
    .toBe("12");
  await page.reload();
  await expect(page.locator("#cellMm")).toHaveValue("21.5");
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (args[0] === "image/jpeg" && this.width === 2100) {
        const ctx = this.getContext("2d");
        ctx.save();
        ctx.resetTransform();
        ctx.fillStyle = "black";
        // Measured positions in tenths of a millimetre on the physical page.
        ctx.fillRect(715, 1290, 25, 48);
        ctx.fillRect(1360, 1935, 25, 48);
        ctx.restore();
      }
      return original.apply(this, args);
    };
  });
  const pdf = await download(page, "#one");
  await page.click("#project");
  await page.click("#reset");
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "custom.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await page.click("#read");
  await expect(page.locator("#scanGrid button")).toHaveCount(16, {
    timeout: 20000,
  });
  await expect(page.locator("#report")).toContainText("Gotowe 2 / 80");
  await expect(
    page.locator("#glyphs button").first().locator("canvas"),
  ).toHaveCount(1);
  await expect(
    page.locator("#glyphs button").nth(15).locator("canvas"),
  ).toHaveCount(1);
  await page.click('nav [data-step="0"]');
  await expect(page.locator("#margin")).toHaveValue("12");
  await expect(page.locator("#stats")).toContainText("A4");
  await expect(page.locator("#cellMm")).toHaveValue("21.5");
});

test("custom geometry respects the requested size, margin and QR budget", () => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["app/templates/sheet.js"],
    write: false,
    bundle: true,
    platform: "node",
  });
  const mod = { exports: {} };
  new Function("module", "require", bundle.outputFiles[0].text)(mod, require);
  const { geometry, sizes } = mod.exports;
  for (const size of Object.keys(sizes))
    for (const land of [true, false]) {
      for (let margin = 7; margin <= 20; margin++)
        for (let cellMm = 10; cellMm <= 35; cellMm += 0.5) {
          const o = { size, land, margin, cellMm, count: 16 };
          const { count, cell, dx, dy, w, h, factor: f, anchors } = geometry(o);
          const [x, y, a] = cell(count - 1);
          const points = [
            ...anchors.flatMap(([l, t]) => [
              [l - 4, t - 4],
              [l + 4, t + 4],
            ]),
            cell(0),
            [x + a, y + a],
            [w - 56, 7],
          ];
          if (
            w !== (land ? 297 : 210) ||
            h !== (land ? 210 : 297) ||
            Math.abs(a * f - cellMm) > 1e-6 ||
            count !== 16 ||
            points.some(
              ([x, y]) =>
                Math.min(
                  dx + x * f,
                  dy + y * f,
                  w - dx - x * f,
                  h - dy - y * f,
                ) <
                margin - 1e-6,
            )
          )
            throw Error(JSON.stringify(o));
        }
    }
  for (const cellMm of [0.1, 9.5, 35.5, Infinity])
    expect(() => geometry({ size: "A4", cellMm })).toThrow();
});

for (const [size, count] of [
  ["A5", 48],
  ["A3", 192],
  ["Letter", 120],
]) {
  test("legacy " + size + " project exports A4 only", async ({ page }) => {
    await start(page);
    await expect(page.locator("#size")).toHaveCount(0);
    await page.click("#project");
    const project = JSON.parse(await download(page, "#backup"));
    delete project.sheetVersion;
    project.options.size = size;
    project.count = count;
    if (size === "A5")
      Object.assign(project.options, { cellMm: "17.5", margin: "12" });
    await page.setInputFiles("#open", {
      name: "old.pismak",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
    await expect(page.locator("#manage")).toBeHidden();
    await expect(page.locator("#stats")).toContainText("A4");
    if (size === "A5")
      await expect(page.locator("#gridInfo")).toContainText("17,5 mm");
    await expect(page.locator("#stats")).toContainText("Strony 6");
    expectA4(await download(page, "#download"));
    await page.locator("summary").nth(1).click();
    await page.check("#land");
    expectA4(await download(page, "#calibrate"), true);
    await page.click("#project");
    expect(JSON.parse(await download(page, "#backup")).options.size).toBe("A4");
  });
}

for (const [letters, counts] of [
  ["ABCDEFGHIJKLMNOPQ", [13, 4]],
  ["Ąę", [2]],
]) {
  test(
    "short A4 sheets scan only labeled cells for " + letters,
    async ({ page }) => {
      await start(page);
      for (let i = 0; i < 3; i++)
        await page.locator("#types input").nth(i).uncheck();
      await page.locator("summary").first().click();
      await page.fill("#custom", letters);
      const buffer = await download(page, "#download");
      expectA4(buffer);
      await page.click('nav [data-step="1"]');
      await page.setInputFiles("#files", {
        name: "short.pdf",
        mimeType: "application/pdf",
        buffer,
      });
      await page.click("#read");
      await expect(page.locator("#alert")).toContainText("Nie wykryto", {
        timeout: 20000,
      });
      for (const [index, count] of counts.entries()) {
        if (index) await page.selectOption("#scanPage", String(index));
        await expect(page.locator("#scanGrid button")).toHaveCount(count);
      }
    },
  );
}

test("selected pages retain QR numbering and print without duplicates", async ({
  page,
}) => {
  await start(page);
  await page.selectOption("#page", "5");
  await expect(page.locator("#next")).toBeDisabled();
  await page.click("#prev");
  await expect(page.locator("#page")).toHaveValue("4");
  for (const invalid of ["0", "7", "4-2", "2,,3", "1-999999999"]) {
    await page.fill("#pageRange", invalid);
    await expect(page.locator("#rangeError")).toBeVisible();
    await expect(page.locator("#download")).toBeDisabled();
    await expect(page.locator("#print")).toBeDisabled();
  }
  await page.fill("#pageRange", "5, 2–3, 3");
  await page.evaluate(
    () =>
      (window.print = () => {
        window.printed = document.querySelectorAll(
          "#printSheets canvas",
        ).length;
      }),
  );
  await page.click("#print");
  await expect
    .poll(() => page.evaluate(() => window.printed), { timeout: 15000 })
    .toBe(3);
  const buffer = await download(page, "#download");
  expectA4(buffer);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "subset.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  await expect(page.locator("#scanPage option")).toHaveText(
    ["Strona 2 / 6", "Strona 3 / 6", "Strona 5 / 6"],
    { timeout: 20000 },
  );
  await expect(page.locator("#scanGrid button")).toHaveCount(16);
});

test("published Polish A4 sample skips the exercise and reads five grids", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", "Pismak-PL.pdf");
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("Nie wykryto", {
    timeout: 30000,
  });
  await expect(page.locator("#scanPage option")).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await page.selectOption("#scanPage", String(i));
    await expect(page.locator("#scanGrid button")).toHaveCount(16);
  }
});

test("practice guides print on later pages and do not become ink", async ({
  page,
}) => {
  await start(page);
  await page.locator("summary").nth(1).click();
  await page.selectOption("#page", "2");
  const sample = () =>
    page.locator("#paper canvas").evaluate((canvas) => {
      const pixels = canvas
        .getContext("2d")
        .getImageData(80, 410, 200, 148).data;
      let shaded = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] < 230) shaded++;
      return shaded;
    });
  await expect(page.locator("#marks")).toHaveValue("dots");
  const shaded = await sample();
  await page.uncheck("#shadows");
  expect(shaded).toBeGreaterThan(await sample());
  await page.uncheck("#squares");
  await page.selectOption("#marks", "none");
  const bare = await sample();
  await page.selectOption("#marks", "drops");
  expect(await sample()).toBeGreaterThan(bare);
  await page.check("#squares");
  await page.check("#shadows");
  const buffer = await download(page, "#one");
  await page.click("#project");
  await page.click("#reset");
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "practice.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("Nie wykryto", {
    timeout: 20000,
  });
  await expect(page.locator("#scanGrid button")).toHaveCount(16);
  await expect(page.locator("#marks")).toHaveValue("drops");
  await expect(page.locator("#squares")).toBeChecked();
  await expect(page.locator("#shadows")).toBeChecked();
});

test("continuous exercise covers selected letters and is never read as cells", async ({
  page,
}) => {
  await start(page);
  await page.uncheck("#appendCopy");
  await expect(page.locator("#page option")).toHaveCount(5);
  await page.check("#appendCopy");
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText;
    window.printedLines = [];
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.printedLines.push(text);
      return draw.call(this, text, ...args);
    };
  });
  await page.selectOption("#page", "5");
  const lines = await page.evaluate(() => window.printedLines);
  const alphabet = "aąbcćdeęfghijklłmnńoópqrsśtuvwxyzźż";
  expect(lines).toContain(alphabet);
  expect(lines).toContain(alphabet.toUpperCase());
  const text = lines
    .slice(lines.indexOf("Pismo ciągłe") + 1, lines.indexOf(alphabet))
    .join(" ")
    .toLowerCase();
  expect([...alphabet].every((c) => text.includes(c))).toBe(true);
  const buffer = await download(page, "#one");
  expectA4(buffer);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "practice.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("strona ćwiczeniowa", {
    timeout: 20000,
  });
  await expect(page.locator("#scanGrid button")).toHaveCount(0);
});

test("mixed PDF keeps grids and maps handwriting to its original ruled lines", async ({
  page,
}) => {
  await start(page);
  await page.fill("#pageRange", "1,6");
  await page.evaluate(() => {
    let index = 0;
    const encode = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (args[0] === "image/jpeg" && this.width > 800) {
        const ctx = this.getContext("2d");
        ctx.save();
        ctx.fillStyle = "black";
        ctx.textAlign = "left";
        if (index++ === 0) {
          ctx.font = "20px Caveat";
          ctx.fillText("A", 27, 104);
        } else {
          ctx.font = "10px Caveat";
          ctx.fillText("Ala", 17, 142.67);
          ctx.fillText("Żuk", 17, 176);
        }
        ctx.restore();
      }
      return encode.apply(this, args);
    };
  });
  const buffer = await download(page, "#download");
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "mixed.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  const fields = page.locator("#lines input");
  await expect(fields).toHaveCount(2, { timeout: 20000 });
  await expect(fields.first()).toHaveValue("");
  await expect(page.locator("#lines")).toContainText("W piątek");
  await expect(fields.last()).toHaveValue("");
  await expect(page.locator("#lines")).toContainText("gałąź");
  await expect(page.locator("#modelHint")).toBeVisible();
  await fields.first().fill("Ala.");
  await expect(page.locator("#sampleCount")).toHaveText("3 / 4");
  const period = page
    .locator("#sampleGrid label")
    .filter({ hasText: "." })
    .locator("input");
  await expect(period).not.toBeChecked();
  await period.check();
  await expect(page.locator("#sampleCount")).toHaveText("4 / 4");
  await fields.first().fill("Ala");
  await fields.last().fill("Żuk");
  await expect(page.locator("#sampleCount")).toHaveText("6 / 6");
  await page.click("#acceptSamples");
  await expect(page.locator("#collision")).toBeVisible();
  await page.selectOption("#scanAction", "extra");
  await page.click('#collision button[value="ok"]');
  await expect(page.locator("#scanPage option")).toHaveText([
    "Strona 1 / 6",
    "Strona 6 / 6",
  ]);
  await page.selectOption("#scanPage", "1");
  await expect(page.locator("#scanGrid button")).toHaveCount(6);
  await expect(page.locator("#report")).toContainText("Gotowe 7 / 81");
  await page.click("#project");
  const backup = JSON.parse(await download(page, "#backup"));
  expect(backup.ink['["Ż",0]'].paths.length).toBeGreaterThan(1);
  expect(backup.ink['["A",1]']).toBeTruthy();
  // The narrow l in Ala must survive as a full stroke, not fringe pixels.
  const ys = backup.ink['["l",0]'].paths.flat().map(([, y]) => y);
  expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(90);
  expect(JSON.stringify(backup)).not.toContain("Żuk");
});

test("rotated exercise photo keeps the writing area and ignores the printed model", async ({
  page,
}) => {
  await start(page);
  await page.selectOption("#page", "5");
  const jpg = await page.evaluate(() => {
    const source = document.querySelector("#paper canvas");
    const c = document.createElement("canvas");
    c.width = source.height + 160;
    c.height = source.width + 160;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#aaa";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2 + 0.035);
    ctx.translate(-source.width / 2, -source.height / 2);
    ctx.drawImage(source, 0, 0);
    ctx.scale(5, 5);
    ctx.font = "9px Caveat";
    ctx.fillStyle = "#131725";
    ctx.fillText("W piątek Józek wziął łódź i popłynął", 18, 142.6, 173);
    return c.toDataURL("image/jpeg", 0.92).split(",")[1];
  });
  page.on("dialog", (dialog) => dialog.dismiss());
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#busy")).not.toBeVisible({ timeout: 20000 });
  await expect(page.locator("#alert")).toBeHidden();
  await expect(page.locator("#lines input")).toHaveCount(1);
  await expect(page.locator("#lines input")).toHaveValue(/^W piątek/);
  await expect(page.locator("#gridsOnly")).toBeHidden();
  const confirm = page.getByRole("button", { name: "Potwierdź tekst" });
  await confirm.click();
  await expect(confirm).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#lines")).toContainText("Tekst potwierdzony");
  await confirm.click();
  await expect(confirm).toHaveAttribute("aria-pressed", "false");
  await page.click("#samples .close");
  await expect(page.locator("#files")).toBeAttached();
  await expect(page.locator("#read")).toBeEnabled();
});

test("a long custom selection embeds the model and can import only grids", async ({
  page,
}) => {
  await start(page);
  await page.locator("summary").first().click();
  await page.fill("#custom", "a".repeat(120));
  await page.fill("#pageRange", "1,6");
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toDataURL;
    let pageNumber = 0;
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (args[0] === "image/jpeg" && this.width > 800) {
        const ctx = this.getContext("2d");
        ctx.save();
        ctx.textAlign = "left";
        ctx.fillStyle = "#132a46";
        if (pageNumber++ === 0) {
          ctx.font = "20px Caveat";
          ctx.fillText("A", 27, 104);
        } else {
          ctx.font = "9px Caveat";
          ctx.fillText("W piątek Józek wziął łódź i popłynął", 18, 142.6, 173);
        }
        ctx.restore();
      }
      return encode.apply(this, args);
    };
  });
  const buffer = await download(page, "#download");
  await page.click("#project");
  await page.click("#reset");
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "custom.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  await expect(page.locator("#lines input")).toHaveValue(/^W piątek/, {
    timeout: 20000,
  });
  await page.click("#gridsOnly");
  await expect(page.locator("#scanPage option")).toHaveCount(1);
  await expect(page.locator("#report")).toContainText("Gotowe 1 / 16");
});

test("release serves local resources, both languages and licensing offline", async ({
  page,
  context,
  request,
}) => {
  const response = await page.goto("/");
  const headers = require("../static/headers.json");
  for (const [key, value] of Object.entries(headers))
    expect(response.headers()[key.toLowerCase()]).toBe(value);
  for (const [path, kind] of [
    ["/runtime/pyodide.asm.wasm", "application/wasm"],
    ["/runtime/pdf.min.mjs", "javascript"],
    ["/Pismak-PL.pdf", "application/pdf"],
  ]) {
    const resource = await request.head(path);
    expect(resource.status()).toBe(200);
    expect(resource.headers()["content-type"]).toContain(kind);
  }
  const notices = await (await request.get("/notices.txt")).text();
  expect(notices).toContain("10.24432/C5MG6K");
  expect(notices).toContain("pen-digits.json · CC BY 4.0");
  expect((await request.get("/package.json")).status()).toBe(404);
  expect((await request.get("/__main__.py")).status()).toBe(404);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const response = await request.fetch("/", { method, data: "test" });
    expect(response.status()).toBe(405);
    const allowed = response.headers().allow.split(/,\s*/);
    expect(allowed).toEqual(expect.arrayContaining(["GET", "HEAD"]));
    expect(allowed).not.toContain(method);
  }
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 20000,
  });
  await context.setOffline(true);
  await page.click("#licenses");
  await expect(page.locator("#terms")).toContainText("płatnej licencji");
  await page.click("#terms .close");
  await page.click("#privacy");
  await expect(page.locator("#data")).toContainText("adres IP");
  await page.click("#data .close");
  await page.selectOption("#ui", "en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.click("#licenses");
  await expect(page.locator("#terms")).toContainText("paid license");
  const files = await page.evaluate(async () =>
    Promise.all(
      ["/LICENSE.txt", "/notices.txt", "/Pismak-PL.pdf"].map(
        async (path) => (await (await fetch(path)).blob()).size,
      ),
    ),
  );
  expect(files.every((size) => size > 1000)).toBe(true);
});

test("offline preparation offers retry on failure", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "serviceWorker", {
      value: {
        register: async () => {
          throw new Error("unavailable");
        },
      },
    });
  });
  await start(page);
  await expect(page.locator("#retryOffline")).toBeVisible();
  await page.click("#retryOffline");
  await expect(page.locator("#offline")).toContainText("Nie udało");
  await expect(page.locator("#download")).toBeEnabled();
});

test.describe("touch editor", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
  });
  test("one finger draws, a second contact cannot join the stroke", async ({
    page,
  }) => {
    await start(page);
    await page.tap('nav [data-step="2"]');
    await page.selectOption("#filter", "empty");
    const tiles = page.locator("#glyphs button");
    const next = await tiles.nth(1).innerText();
    await tiles.first().tap();
    const dialog = page.locator("#editor");
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await expect(page.locator("#apply")).toBeInViewport();
    await page.tap("#padGuides");
    await expect(page.locator("#pad")).toHaveClass("plain");
    const pad = page.locator("#pad"),
      box = await pad.boundingBox();
    const session = await page.context().newCDPSession(page);
    const send = (type, ...touchPoints) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    const a = { x: box.x + box.width / 4, y: box.y + box.height / 4, id: 1 };
    const b = { ...a, x: box.x + box.width * 0.8, id: 2 };
    await send("touchStart", a);
    await send("touchStart", a, b);
    await send("touchMove", { ...a, y: a.y + box.height / 2 }, b);
    await send("touchEnd");
    const marks = await pad.evaluate((el) => {
      const ctx = el.getContext("2d");
      return [
        ctx.getImageData(55, 105, 10, 20),
        ctx.getImageData(120, 0, 120, 240),
      ].map((im) => im.data.some((v) => v > 0));
    });
    expect(marks).toEqual([true, false]);
    await page.tap("#saveNext");
    await expect(page.locator("#editing")).toContainText(next.trim() + " · 1");
    await expect(page.locator("#undo")).toBeDisabled();
    await expect(tiles).toHaveCount(79);
    await pad.tap();
    await expect(page.locator("#undo")).toBeEnabled();
    page.once("dialog", (d) => d.dismiss());
    await page.tap("#editor .close");
    await expect(dialog).toBeVisible();
    await page.tap("#undo");
    await page.tap("#editor .close");
    await expect(dialog).toBeHidden();
  });
});
test("case-sensitive glyph search, safe image replacement and redo deletion", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  await page.fill("#findGlyph", "x");
  await expect(page.locator("#noGlyph")).toBeVisible();
  await page.fill("#findGlyph", "a\u0328");
  await expect(page.locator("#glyphs button")).toHaveCount(1);
  await page.click("#glyphs button");
  await expect(page.locator("#editing")).toHaveText("ą · 1");
  await expect(page.locator("#saveNext")).toBeHidden();
  const image = () => page.locator("#pad").evaluate((el) => el.toDataURL());
  const before = await image();
  const blank = await page.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await page.setInputFiles("#single", {
    name: "blank.png",
    mimeType: "image/png",
    buffer: Buffer.from(blank, "base64"),
  });
  await expect(page.locator("#drawError")).toBeVisible();
  expect(await image()).toBe(before);
  await page.click("#geometry summary");
  await page.locator("#scale").press("ArrowLeft");
  await expect(page.locator('output[for="scale"]')).toHaveText("99%");
  await page.keyboard.press("Control+z");
  expect(await image()).toBe(before);
  await page.click("#clear");
  await page.keyboard.press("Control+z");
  expect(await image()).toBe(before);
  await page.keyboard.press("Control+Shift+z");
  await page.click("#apply");
  await expect(page.locator("#report")).toContainText("10 / 11");
  await expect(page.locator("#glyphs canvas")).toHaveCount(0);
});

test("partial sheet import lists rejected pages and waits for approval", async ({
  page,
}) => {
  await start(page);
  await page.setViewportSize({ width: 320, height: 645 });
  const image = await page.locator("#paper canvas").evaluate((canvas) => {
    const c = document.createElement("canvas");
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext("2d");
    g.drawImage(canvas, 0, 0);
    g.fillRect(167, 407, 12, 31);
    return c.toDataURL().split(",")[1];
  });
  const { jsPDF } = require("jspdf");
  const blank = new jsPDF();
  blank.text("Blank page", 20, 20);
  const files = [
    {
      name: "strona.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    },
    {
      name: "<obraz>.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("broken"),
    },
    {
      name: "pusty.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(blank.output("arraybuffer")),
    },
  ];
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", files);
  await page.selectOption("#theme", "dark");
  const contrast = await new AxeBuilder({ page })
    .include("#list")
    .withRules(["color-contrast"])
    .analyze();
  expect(contrast.violations).toEqual([]);
  const before = await record(page);
  await page.click("#read");
  const dialog = page.locator("#partialScan");
  await expect(dialog).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#readCount")).toContainText("1 / 3");
  await expect(page.locator("#skipList li")).toHaveCount(2);
  await expect(page.locator("#skipList")).toContainText("<obraz>.jpg");
  await expect(page.locator("#skipList")).toContainText("pusty.pdf · Strona 1");
  expect(await dialog.evaluate((el) => el.clientWidth >= el.scrollWidth)).toBe(
    true,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await record(page)).toEqual(before);
  await expect(page.locator("#list button")).toHaveCount(3);
  await page.locator("#list button").last().click();
  await page.click("#read");
  await page.click('#partialScan [value="ok"]');
  await expect(page.locator("#report")).toContainText("1 / 80");
  await expect(page.locator("#list button")).toHaveCount(0);
  await expect(page.locator("#skipList li")).toHaveCount(0);
});
test("stopping an active scan terminates work without replacing the project", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  const original = await record(page);
  await page.click('nav [data-step="1"]');
  await page.evaluate(() => {
    const WorkerBase = window.Worker;
    window.Worker = class extends WorkerBase {
      constructor(url, options) {
        super(url, options);
        this.scanner = String(url).endsWith("/scan.js");
      }
      postMessage(...args) {
        if (!this.scanner) return super.postMessage(...args);
        window.pendingScan = true;
        // Hold the recognition response until the user stops reading.
      }
      terminate() {
        if (this.scanner) window.stoppedScan = true;
        super.terminate();
      }
    };
  });
  await page.setInputFiles("#files", "tests/legacy-30.pdf");
  await page.click("#read");
  await page.waitForFunction(() => window.pendingScan);
  await page.click("#cancelScan");
  await expect(page.locator("#scanStopped")).toBeVisible();
  expect(await page.evaluate(() => window.stoppedScan)).toBe(true);
  await expect(page.locator("#read")).toBeEnabled();
  expect(await record(page)).toEqual(original);
  await page.click("#clearFiles");
  await expect(page.locator("#read")).toBeDisabled();
  await expect(page.locator("#fileStats")).toBeHidden();
});
test("skipped files still count against the scan limit", async ({ page }) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  const { jsPDF } = require("jspdf");
  const pdf = new jsPDF();
  for (let i = 1; i < 20; i++) pdf.addPage();
  await page.setInputFiles("#files", [
    { name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("broken") },
    {
      name: "twenty.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf.output("arraybuffer")),
    },
  ]);
  await page.click("#read");
  await expect(page.locator("#alert")).toContainText("limit");
  await expect(page.locator("#partialScan")).toBeHidden();
  await expect(page.locator("#list button")).toHaveCount(2);
});
test("merged strokes can be separated, undone and restored from the grid", async ({
  page,
}) => {
  await start(page);
  for (const box of (await page.locator("#types input").all()).slice(0, 3))
    await box.uncheck();
  await page.locator("summary").first().click();
  await page.fill("#custom", "„iab");
  await page.locator("#density button").filter({ hasText: /^4$/ }).click();
  await expect(page.locator("#stats")).toContainText("Znaki 4");
  const source = await page.locator("#paper canvas").evaluate((canvas) => {
    const d = canvas.getContext("2d");
    d.resetTransform();
    d.fillStyle = "#101010";
    d.fillRect(277, 552, 21, 78);
    d.fillRect(315, 552, 21, 78);
    d.fillRect(738, 552, 21, 130);
    d.fillStyle = "#888";
    d.fillRect(298, 580, 17, 18);
    return canvas.toDataURL().split(",")[1];
  });
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "letter.png",
    mimeType: "image/png",
    buffer: Buffer.from(source, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#report")).toContainText("2 / 4", {
    timeout: 15000,
  });
  const slot = '["„",0]';
  const before = (await record(page)).ink[slot];
  expect(before.paths).toHaveLength(1);
  expect(before.reasons).toContain("checkMarks");
  await page.locator("#scanGrid button").first().click();
  const pad = () =>
    page.locator("#pad").evaluate((canvas) => canvas.toDataURL());
  const initial = await pad();
  const threshold = await page.inputValue("#threshold");
  await page.click("#splitInk");
  const split = await pad();
  expect(split === initial).toBe(false);
  await expect(page.locator("#thresholdValue")).toHaveText(
    await page.inputValue("#threshold"),
  );
  await page.click("#undo");
  expect((await pad()) === initial).toBe(true);
  await expect(page.locator("#thresholdValue")).toHaveText(threshold);
  await page.click("#redo");
  expect((await pad()) === split).toBe(true);
  await page.click("#restore");
  expect((await pad()) === initial).toBe(true);
  await page.click("#undo");
  await page.click("#apply");
  const after = (await record(page)).ink[slot];
  expect(after.paths).toHaveLength(2);
  expect(Object.keys(after)).toEqual(["paths"]);
  await page.locator("#scanGrid button").nth(1).click();
  await expect(page.locator("#splitInk")).toBeHidden();
});
test("faint grid ink and dot checks survive reload without changing contours", async ({
  page,
}) => {
  await start(page);
  for (const box of (await page.locator("#types input").all()).slice(0, 3))
    await box.uncheck();
  await page.locator("summary").first().click();
  await page.fill("#custom", "iżab");
  await page.locator("#density button").filter({ hasText: /^4$/ }).click();
  await expect(page.locator("#stats")).toContainText("Znaki 4");
  const source = await page.locator("#paper canvas").evaluate((canvas) => {
    const d = canvas.getContext("2d");
    d.resetTransform();
    // Two stems, one with a detached dot. Bottom cells have only print guides.
    d.fillStyle = "#a4a4a4";
    d.fillRect(277, 552, 21, 130);
    d.fillStyle = "#121215";
    d.fillRect(738, 552, 21, 130);
    d.fillRect(738, 485, 21, 29);
    return canvas.toDataURL().split(",")[1];
  });
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "letter.png",
    mimeType: "image/png",
    buffer: Buffer.from(source, "base64"),
  });
  await page.click("#read");
  await expect(page.locator("#report")).toContainText("2 / 4", {
    timeout: 15000,
  });
  const first = (await record(page)).ink['["i",0]'];
  expect(first.reasons).toContain("checkDot");
  expect(first.reasons).toContain("paleInk");
  expect(Object.keys(first).sort()).toEqual(["paths", "reasons", "warn"]);
  await page.reload();
  await page.click('nav [data-step="2"]');
  await page.selectOption("#filter", "warn");
  await expect(page.locator("#glyphs button")).toHaveCount(1);
  await page.click("#glyphs button");
  await expect(page.locator("#reviewHints")).toContainText("Sprawdź kropkę");
  await expect(page.locator("#reviewHints")).toContainText("Blada kreska");
  await page.click("#apply");
  await expect(page.locator("#noGlyph")).toBeVisible();
  expect((await record(page)).ink['["i",0]']).toEqual({ paths: first.paths });
});
test.describe("magnified editing", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 640 },
  });
  test("panning preserves the canvas and touch edits use glyph coordinates", async ({
    page,
  }) => {
    await start(page);
    await page.tap('nav [data-step="2"]');
    await page.locator("#glyphs button").first().tap();
    const pad = page.locator("#pad");
    const image = () => pad.evaluate((el) => el.toDataURL());
    const before = await image();
    await page.selectOption("#padZoom", "2");
    await page.tap("#pan");
    const frame = await page.locator("#padView").boundingBox();
    expect(
      await page
        .locator("#editor")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    expect((await pad.boundingBox()).width).toBeCloseTo(
      (frame.width - 2) * 2,
      0,
    );
    const x = frame.x + frame.width / 2,
      y = frame.y + frame.height / 2;
    const session = await page.context().newCDPSession(page);
    const send = (type, ...touchPoints) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", { x, y });
    await send("touchMove", { x: x + frame.width / 4, y });
    await send("touchEnd");
    expect(await image()).toBe(before);
    await expect(page.locator("#undo")).toBeDisabled();
    await page.tap("#pen");
    await expect(page.locator("#pen")).toHaveAttribute("aria-pressed", "true");
    await page.touchscreen.tap(x, y);
    const pixel = await pad.evaluate(
      (el) => el.getContext("2d").getImageData(90, 120, 1, 1).data[3],
    );
    expect(pixel).toBe(255);
    const dot = await image();
    await page.selectOption("#padZoom", "3");
    await page.tap("#pan");
    await pad.press("ArrowRight");
    await page.selectOption("#padZoom", "1");
    await expect(page.locator("#pan")).toBeHidden();
    await expect(page.locator("#pen")).toHaveAttribute("aria-pressed", "true");
    expect(await image()).toBe(dot);
    await page.tap("#undo");
    expect(await image()).toBe(before);
    await page.tap("#redo");
    await page.selectOption("#padZoom", "3");
    await page.tap("#saveNext");
    await expect(page.locator("#padZoom")).toHaveValue("1");
    await expect(page.locator("#undo")).toBeDisabled();
  });
});
test("uppercase ogoneks and below-base marks retain their descenders", () => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["app/processing/vector.js"],
    write: false,
    bundle: true,
    platform: "node",
  });
  const mod = { exports: {} };
  new Function("module", "require", bundle.outputFiles[0].text)(mod, require);
  const coords = [
    [
      [35, 70],
      [120, 70],
      [95, 185],
      [88, 208],
    ],
  ];
  const bottom = (char) =>
    mod.exports
      .vector(char, coords, { normalize: true, slant: 0 })[0]
      .at(-1)[1];
  for (const char of [
    "Ą",
    "Ę",
    "ą",
    "ę",
    "Ç",
    "Ş",
    "Ț",
    "Ģ",
    "Į",
    "a\u0328",
    "ĝ",
    "y",
  ])
    expect(bottom(char)).toBeLessThan(0);
  for (const char of ["A", "a", "É", "Ż", "o"]) expect(bottom(char)).toBe(0);
});
test("preview distinguishes unselected characters from empty cells and keeps the sample private", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  await page.click("#make");
  await expect(page.locator("#test")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#textCheck")).toBeHidden();
  const original = await record(page);
  await page.fill("#test", "a\u0328 P ć! ć! ć");
  await expect(page.locator("#textReport")).toContainText("2");
  await expect(page.locator("#outsideChars")).toHaveText("Poza zestawem ! ć");
  await expect(page.locator("#drawText")).toBeHidden();
  expect(await record(page)).toEqual(original);
  await page.click("#extendSet");
  await expect(page.locator("#report")).toContainText("11 / 13");
  await expect
    .poll(async () => (await record(page)).options.custom)
    .toBe(original.options.custom + "!ć");
  await page.click("#make");
  await expect(page.locator("#outsideSet")).toBeHidden();
  await expect(page.locator("#textGaps")).toHaveText("ć !");
  await page.click("#drawText");
  await expect(page.locator("#editing")).toHaveText("ć · 1");
  await page.locator("#pad").press("Space");
  await page.click("#saveNext");
  await expect(page.locator("#editing")).toHaveText("! · 1");
  await page.locator("#pad").press("Space");
  await page.click("#apply");
  await page.click("#make");
  await expect(page.locator("#test")).toBeVisible();
  await expect(page.locator("#textCheck")).toBeHidden();
  expect(JSON.stringify(await record(page))).not.toContain("ć! ć!");
});

test("English format menu fits a 320 px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en.html");
  await page.click('nav [data-step="1"]');
  await page.click("#demo");
  await page.click("#make");
  await expect(page.locator("#format")).toBeVisible({ timeout: 30000 });
  await page.selectOption("#format", "ZIP");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("edited side bearings and baseline survive undo, next, reload and reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  const original = await record(page);
  await page.locator("#glyphs button").first().click();
  await page.click("#metrics summary");
  expect(
    await page
      .locator("#editor")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true);
  await page.locator("#rise").press("End");
  await page.locator("#lsb").press("Home");
  await page.locator("#rsb").press("ArrowRight");
  await page.click("#undo");
  await expect(page.locator("#rsb")).toHaveValue("0");
  await expect(page.locator("#rise")).toHaveValue("200");
  await page.click("#redo");
  await expect(page.locator("#rsb")).toHaveValue("1");
  await expect
    .poll(() =>
      page.locator("#metricPreview").evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some((n, i) => !(i % 4) && n === 26),
      ),
    )
    .toBe(true);
  await page.click("#saveNext");
  for (const id of ["rise", "lsb", "rsb"])
    await expect(page.locator("#" + id)).toHaveValue("0");
  await page.click("#apply");
  const glyphs = async () =>
    Object.entries((await record(page)).ink).filter(([, g]) => g.metrics);
  await expect.poll(async () => (await glyphs()).length).toBe(1);
  const [[key, glyph]] = await glyphs();
  expect(glyph).toEqual({
    paths: original.ink[key].paths,
    metrics: { rise: 200, lsb: -80, rsb: 1 },
  });
  await page.reload();
  await page.click('nav [data-step="2"]');
  await page.selectOption("#filter", "metrics");
  await expect(page.locator("#glyphs button")).toHaveCount(1);
  await page.click("#glyphs button");
  await page.click("#metrics summary");
  await expect(page.locator("#lsb")).toHaveValue("-80");
  await page.click("#resetMetrics");
  page.once("dialog", (d) => d.dismiss());
  await page.keyboard.press("Escape");
  await expect(page.locator("#editor")).toBeVisible();
  await page.click("#apply");
  await expect.poll(async () => (await record(page)).ink).toEqual(original.ink);
  await expect(page.locator("#glyphs button")).toHaveCount(0);
});

test("high accents scale proportionally around the shifted baseline", () => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["app/processing/vector.js"],
    write: false,
    bundle: true,
    platform: "node",
  });
  const mod = { exports: {} };
  new Function("module", "require", bundle.outputFiles[0].text)(mod, require);
  const shape = [
    [
      [20, 0],
      [40, 1],
      [50, 3],
      [40, 5],
      [25, 3],
    ],
    [
      [20, 58],
      [100, 58],
      [100, 185],
      [20, 240],
    ],
  ];
  for (const rise of [-200, 0, 200]) {
    const [accent, body] = mod.exports.vector(
      "Ẫ",
      shape,
      { normalize: false, slant: 0 },
      { rise },
    );
    const all = accent.concat(body);
    expect(Math.max(...all.map(([x, y]) => y))).toBeLessThanOrEqual(1100);
    expect(Math.min(...all.map(([x, y]) => y))).toBeGreaterThanOrEqual(-450);
    expect(accent[0][1] - accent[2][1]).toBeGreaterThan(10);
    expect(
      Math.abs(
        (body[1][0] - body[0][0]) / (body[1][1] - body[2][1]) - 80 / 127,
      ),
    ).toBeLessThan(0.005);
  }
});

test("faint JPEG strokes in 10 mm fields stay whole and retain their dots", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["tests/synthetic-sheet.js"],
    alias: {
      "@pismak/catalog": require("node:path").resolve("dist/catalog.json"),
    },
    bundle: true,
    write: false,
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  // Includes split stems, narrow pinholes and an L-shaped JPEG artefact.
  for (const n of [85, 379, 603, 792]) {
    const result = await page.evaluate((n) => window.scanCase(n, "light"), n);
    expect(result).toMatchObject({
      mm: "10",
      loss: 0,
      dot: 0,
      extra: 0,
      ghost: 0,
    });
  }
});

test("A4 samples wrap long words by grapheme without distorting glyphs", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["app/templates/sheet.js"],
    write: false,
    bundle: true,
    globalName: "sheet",
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const result = await page.evaluate(() => {
    const { specimen, specimenLines } = window.sheet;
    const wrapped = specimenLines(
      "a b c\r\n\nx\u0301".normalize("NFC") + "👩‍🎨abc",
      (s) => [...s].length <= 3,
    );
    const draws = [];
    const d = CanvasRenderingContext2D.prototype,
      original = d.fillText;
    d.fillText = function (text, x, y, ...args) {
      const m = this.measureText(text);
      draws.push({
        text,
        left: x - m.actualBoundingBoxLeft,
        right: x + m.actualBoundingBoxRight,
        top: y - m.actualBoundingBoxAscent,
        bottom: y + m.actualBoundingBoxDescent,
        scaled: args.length > 0,
      });
      return original.call(this, text, x, y, ...args);
    };
    const source = "Łąka".repeat(140);
    const pdf = new TextDecoder("latin1").decode(
      specimen(source, "sans-serif", 100),
    );
    const errors = [];
    for (const text of ["   ", "a\n".repeat(300)]) {
      try {
        specimen(text, "sans-serif", 100);
      } catch (e) {
        errors.push(e.message);
      }
    }
    return {
      wrapped,
      source,
      draws,
      pages: pdf.match(/\/Type \/Page\b/g)?.length,
      errors,
    };
  });
  expect(result.wrapped).toEqual(["a b", "c", "", "x\u0301", "👩‍🎨", "abc"]);
  expect(result.draws.map((d) => d.text).join("")).toBe(result.source);
  expect(result.draws[0].top).toBeLessThan(110);
  expect(result.pages).toBeGreaterThan(1);
  expect(
    result.draws.every(
      (d) =>
        !d.scaled &&
        d.left >= 59 &&
        d.right <= 1181 &&
        d.top >= 59 &&
        d.bottom <= 1695,
    ),
  ).toBe(true);
  expect(result.errors).toEqual(["emptySpecimen", "specimenLimit"]);
});

test("pair spacing changes real text, survives project export and supports removal on mobile", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  await page.click("#make");
  await expect(page.locator("#pairEditor")).toBeVisible({ timeout: 40000 });
  await page.click("#pairEditor summary");
  const width = () =>
    page.evaluate(() => {
      const d = document.createElement("canvas").getContext("2d");
      d.font = "1000px sample";
      d.fontKerning = "normal";
      return d.measureText("Żż").width;
    });
  const before = await width();
  await page.selectOption("#pairFirst", "Ż");
  await page.selectOption("#pairSecond", "ż");
  await page.locator("#pairDelta").press("End");
  await expect(page.locator("#pairValue")).toHaveText("+200");
  await page.click("#savePair");
  await expect(page.locator("#busy")).toBeHidden({ timeout: 30000 });
  await expect(page.locator("#pairList li")).toHaveCount(1);
  expect(Math.abs((await width()) - before - 200)).toBeLessThan(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.click("#project");
  const project = await download(page, "#backup");
  expect(JSON.parse(project).kerning).toEqual({ Żż: 200 });
  page.on("dialog", (d) => d.accept());
  await page.click("#reset");
  await page.click("#project");
  await page.setInputFiles("#open", {
    name: "pair.pismak",
    mimeType: "application/json",
    buffer: project,
  });
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#busy")).toBeHidden({ timeout: 30000 });
  if (!(await page.locator("#pairEditor").evaluate((d) => d.open)))
    await page.click("#pairEditor summary");
  await page.locator("#pairList li button").first().click();
  await expect(page.locator("#pairDelta")).toHaveValue("200");
  await page.click("#pairList .link");
  await expect(page.locator("#busy")).toBeHidden({ timeout: 30000 });
  await expect(page.locator("#pairList li")).toHaveCount(0);
  expect(await width()).toBe(before);
  await expect.poll(async () => (await record(page)).kerning).toBeUndefined();
});

test("project imports validate pair and side bearing data before replacement", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  const original = await record(page);
  await page.click("#project");
  page.on("dialog", (d) => d.accept());
  for (const corrupt of [
    { lsb: 181 },
    { rise: -201 },
    { rsb: "1" },
    { other: 10 },
    null,
    [],
    { pair: { Żż: 201 } },
    { pair: { ABC: 2 } },
    { pair: { AB: 0.1 } },
    { pair: null },
  ]) {
    const bad = structuredClone(original);
    if (corrupt && Object.hasOwn(corrupt, "pair")) bad.kerning = corrupt.pair;
    else Object.values(bad.ink)[0].metrics = corrupt;
    await page.setInputFiles("#open", {
      name: "x.pismak",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(bad)),
    });
    await expect(page.locator("#manage")).toBeVisible();
    expect(await record(page)).toEqual(original);
  }
});

test("cancel font generation and retry without exporting a stale preview", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    const Real = window.Worker;
    window.sent = [];
    window.pauseNext = true;
    window.Worker = class extends Real {
      postMessage(data, ...rest) {
        if (data.format) {
          window.sent.push([data.format, Boolean(data.source)]);
          if (window.pauseNext) {
            window.pauseNext = false;
            return;
          }
        }
        super.postMessage(data, ...rest);
      }
    };
  });
  await start(page);
  await loadDemo(page);
  const original = await record(page);
  await page.click("#make");
  await expect(page.locator("#operation")).toContainText("TTF");
  await page.click("#cancelFont");
  await expect(page.locator("#busy")).toBeHidden();
  await expect(page.locator("#alert")).toContainText("Przerwano");
  expect(await record(page)).toEqual(original);
  await page.click("#make");
  await expect(page.locator("#save")).toBeVisible({ timeout: 30000 });
  const first = await download(page, "#save");
  await page.selectOption("#format", "ZIP");
  const zip = unzipSync(await download(page, "#save"));
  expect(Buffer.from(zip["Pismak.ttf"]).equals(first)).toBe(true);
  expect(await page.evaluate(() => window.sent)).toEqual([
    ["ttf", false],
    ["ttf", false],
    ["otf", false],
    ["woff", true],
    ["woff2", true],
  ]);
  await page.fill("#name", "Papier");
  await page.selectOption("#format", "TTF");
  await page.evaluate(() => (window.pauseNext = true));
  await page.click("#save");
  await expect(page.locator("#cancelFont")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#busy")).toBeHidden();
  const updated = await download(page, "#save");
  expect(updated.equals(first)).toBe(false);
  expect(updated.toString("latin1")).toContain("Papier");
  await expect(page.locator("#cancelFont")).toBeHidden();
});

test("proof editor follows sample order, switches variants and refreshes the same text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  const project = await record(page);
  project.options.variants = "3";
  for (const [key, g] of Object.entries(project.ink)) {
    const [char] = JSON.parse(key);
    for (const v of [1, 2]) project.ink[JSON.stringify([char, v])] = g;
  }
  page.on("dialog", (d) => d.accept());
  await page.click("#project");
  await page.setInputFiles("#open", {
    name: "variant.pismak",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#test")).toBeVisible({ timeout: 30000 });
  await page.click("#proof summary");
  await expect(page.locator("#proofGrid button")).toHaveCount(24);
  await page.click("#proofNext");
  await expect(page.locator("#proofGrid button")).toHaveCount(9);
  await expect(page.locator("#proofStatus")).toHaveText("2 / 2");
  const text = "Z\u0307Żą.";
  await page.fill("#test", text);
  const letters = page.locator("#proofGrid button");
  await expect(letters).toHaveText([
    "Ż · 1",
    "Ż · 2",
    "Ż · 3",
    "ą · 1",
    "ą · 2",
    "ą · 3",
  ]);
  await letters.nth(1).click();
  await expect(page.locator("#editing")).toHaveText("Ż · 2");
  await page.click("#metrics summary");
  await page.locator("#rise").press("End");
  await page.click("#saveNext");
  await expect(page.locator("#editing")).toHaveText("Ż · 3");
  await page.click("#editor .close");
  await expect
    .poll(async () => (await record(page)).ink['["Ż",1]'].metrics)
    .toEqual({ rise: 200 });
  await expect(page.locator("#busy")).toBeHidden({ timeout: 25000 });
  await expect(page.locator("#test")).toHaveValue(text);
  await expect(page.locator("#proofGrid button").nth(1)).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.fill("#test", "Ź");
  await expect(page.locator("#proofEmpty")).toBeVisible();
  await expect(page.locator("#textCheck")).toBeVisible();
});

test("punctuation review distinguishes ink islands from holes", () => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["app/processing/vector.js"],
    write: false,
    bundle: true,
    platform: "node",
  });
  const mod = { exports: {} };
  new Function("module", "require", bundle.outputFiles[0].text)(mod, require);
  const { markHint } = mod.exports;
  const square = (x, y, n) => [
    [x, y],
    [x + n, y],
    [x + n, y + n],
    [x, y + n],
  ];
  const outer = square(10, 10, 20),
    hole = square(12, 12, 8).reverse(),
    dot = square(15, 35, 5),
    next = square(40, 10, 20);
  for (const ch of ["i", "j", "ż", "Ż", "İ", "!", "?", ":", ";", "¡", "¿"]) {
    expect(markHint(ch, [outer, hole])).toBe("checkDot");
    expect(markHint(ch, [outer, hole, dot])).toBeUndefined();
  }
  for (const ch of ['"', "„", "”", "“", "«", "»"]) {
    expect(markHint(ch, [outer])).toBe("checkMarks");
    expect(markHint(ch, [outer, next])).toBeUndefined();
  }
  expect(markHint("…", [outer, next])).toBe("checkMarks");
  expect(markHint("…", [outer, next, square(70, 10, 20)])).toBeUndefined();
  expect(markHint("8", [outer, hole])).toBeUndefined();
  expect(markHint("?", [])).toBeUndefined();
});

test("named local copies stay independent across reload, export, restore and deletion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  const base = await record(page);
  await page.click("#project");
  await page.click("#library summary");
  await expect(page.locator("#libraryStatus")).toContainText("Brak");
  const name = "Moja Żółć <svg> / wersja 1";
  await page.fill("#copyName", name);
  await page.locator("#copyName").press("Enter");
  await expect(page.locator("#savedList strong")).toHaveText(name);
  await expect(page.locator("#savedList svg")).toHaveCount(0);
  expect(
    await page
      .locator("#manage")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBe(0);
  await page.click("#manage .close");
  await page.locator("#glyphs button").first().click();
  await page.click("#clear");
  await page.click("#apply");
  await expect
    .poll(async () => Object.keys((await record(page)).ink).length)
    .toBe(10);
  await page.click("#project");
  await page.fill("#copyName", "Druga");
  await page.click("#keepProject");
  await expect(page.locator("#savedList li")).toHaveCount(2);
  await page.reload();
  await page.click("#project");
  await page.click("#library summary");
  await expect(page.locator("#savedList strong")).toHaveText(["Druga", name]);
  const first = page.locator("#savedList li").last();
  const copy = JSON.parse(
    await download(page, "#savedList li:last-child button:nth-of-type(2)"),
  );
  expect(copy.ink).toEqual(base.ink);
  expect(copy.id).toBe(base.id);
  expect(copy).not.toHaveProperty("revision");
  expect(JSON.stringify(copy)).not.toContain(name);
  page.once("dialog", (d) => d.dismiss());
  await first.locator("button").first().click();
  await expect(page.locator("#manage")).toBeVisible();
  expect(Object.keys((await record(page)).ink)).toHaveLength(10);
  page.once("dialog", (d) => d.accept());
  await first.locator("button").first().click();
  await expect(page.locator("#manage")).toBeHidden();
  await expect.poll(async () => (await record(page)).ink).toEqual(base.ink);
  await page.click("#project");
  page.once("dialog", (d) => d.accept());
  await first.locator("button").last().click();
  await expect(page.locator("#savedList li")).toHaveCount(1);
  expect((await record(page)).ink).toEqual(base.ink);
  await page.reload();
  await page.click("#project");
  await page.click("#library summary");
  await expect(page.locator("#savedList strong")).toHaveText("Druga");
});

test("language switch in a stale tab preserves work and offers a local copy", async ({
  page,
  context,
}) => {
  await start(page);
  const other = await context.newPage();
  await start(other);
  await loadDemo(page);
  await other.selectOption("#margin", "12");
  await expect(other.locator("#storageNotice")).toBeVisible();
  await other.selectOption("#ui", "en");
  await expect(other.locator("#ui")).toHaveValue("pl");
  await expect(other.locator("#margin")).toHaveValue("12");
  await other.click("#project");
  await other.click("#library summary");
  await other.fill("#copyName", "Z drugiej karty");
  await other.click("#keepProject");
  await expect(other.locator("#savedList strong")).toHaveText(
    "Z drugiej karty",
  );
  await page.click("#project");
  await page.click("#library summary");
  await expect(page.locator("#savedList li")).toHaveCount(1);
  const copy = JSON.parse(
    await download(page, "#savedList li button:nth-of-type(2)"),
  );
  expect(copy.options.margin).toBe("12");
  expect(Object.keys((await record(page)).ink)).toHaveLength(11);
  page.once("dialog", (d) => d.accept());
  await page.locator("#savedList li button").last().click();
  await expect(page.locator("#savedList li")).toHaveCount(0);
  await other.locator("#savedList li button").first().click();
  await expect(other.locator("#libraryStatus")).toContainText("nie jest");
  await expect(other.locator("#savedList li")).toHaveCount(0);
});
test("missing accents reuse an independent matching variant on a small screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await page.locator("summary").nth(1).click();
  await page.selectOption("#variants", "2");
  await page.click('nav [data-step="2"]');
  const open = async (char, index = 0) => {
    await page.fill("#findGlyph", char);
    await page.locator("#glyphs button").nth(index).click();
  };
  const pad = page.locator("#pad");
  const button = page.locator("#useBase");
  for (let i = 0; i < 2; i++) {
    await open("a", i);
    await expect(button).toBeHidden();
    if (i) for (let k = 0; k < 8; k++) await pad.press("ArrowRight");
    await pad.press("Space");
    await page.click("#apply");
  }
  const original = (await record(page)).ink;
  await open("ą", 1);
  await expect(button).toHaveText("Użyj jako bazy · a (2)");
  await button.click();
  await expect(button).toBeHidden();
  await page.click("#apply");
  await expect(page.locator("#drawError")).toContainText("Dorysuj");
  await page.click("#undo");
  await expect(button).toBeVisible();
  await page.click("#redo");
  await page.click("#apply");
  await expect(page.locator("#editor")).toBeVisible();
  await pad.press("Space");
  await page.click("#apply");
  const after = (await record(page)).ink;
  expect(after['["ą",1]'].paths).toHaveLength(2);
  expect(after['["a",1]']).toEqual(original['["a",1]']);
  await open("ą", 1);
  await expect(button).toBeHidden();
  await page.click("#apply");
  await open("ą");
  await expect(button).toHaveText("Użyj jako bazy · a (1)");
  await pad.press("Space");
  await expect(button).toBeHidden();
});
test("accent bases respect script, case, review flags and partial accents", () => {
  const bundle = require("esbuild").buildSync({
    entryPoints: ["static/js/base.js"],
    platform: "node",
    bundle: true,
    write: false,
  });
  const mod = { exports: {} };
  new Function("module", "require", bundle.outputFiles[0].text)(mod, require);
  const find = (ch) =>
    mod.exports.baseGlyph(
      [ch, 1],
      [
        ["a", 0, {}],
        ["â", 0, {}],
        ["a", 1, { warn: true }],
        ["L", 0, {}],
        ["α", 0, {}],
        ["і", 1, {}],
        ["o", 0, {}],
      ],
    );
  for (const [ch, target] of [
    ["ậ", "â"],
    ["ą", "a"],
    ["Ł", "L"],
    ["ά", "α"],
    ["ї", "і"],
    ["ø", "o"],
  ])
    expect(find(ch)?.[0]).toBe(target);
  for (const ch of ["Ą", "а", "o", "fi", "a", "Ł́", "😀"])
    expect(find(ch)).toBeUndefined();
});
test("web kit hosts the generated fonts without preview text or executable metadata", async ({
  page,
  context,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#demo");
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#save")).toBeVisible({ timeout: 30000 });
  const name = "Żółć & <img src=x>";
  await page.fill("#name", name);
  await page.fill("#test", "Private preview 123");
  await page.selectOption("#format", "WEB ZIP");
  const kit = unzipSync(await download(page, "#save"));
  expect(Object.keys(kit).sort()).toEqual([
    "font.css",
    "hand.woff",
    "hand.woff2",
    "index.html",
  ]);
  const html = Buffer.from(kit["index.html"]).toString();
  expect(html).not.toContain("Private preview");
  for (const fallback of [false, true]) {
    const sample = await context.newPage();
    await sample.setViewportSize({ width: 320, height: 640 });
    const requests = [];
    await sample.route("**/*", (route) => {
      const req = route.request().url();
      requests.push(req);
      const file = req.split("/").pop();
      if (!Object.hasOwn(kit, file) || (fallback && file === "hand.woff2"))
        return route.abort();
      return route.fulfill({
        contentType: {
          "index.html": "text/html; charset=utf-8",
          "font.css": "text/css",
          "hand.woff2": "font/woff2",
          "hand.woff": "font/woff",
        }[file],
        body: Buffer.from(kit[file]),
      });
    });
    await sample.goto("http://localhost/site/index.html");
    await expect(sample.locator("h1")).toHaveText(name);
    await expect(sample.locator("img,script")).toHaveCount(0);
    expect(
      await sample.evaluate(async () => {
        const faces = await document.fonts.load('36px "PismakHand"', "P");
        return [faces[0]?.status, document.documentElement.scrollWidth];
      }),
    ).toEqual(["loaded", 320]);
    expect(
      requests.every((url) => url.startsWith("http://localhost/site/")),
    ).toBe(true);
    expect(requests).toContain("http://localhost/site/hand.woff2");
    expect(requests.includes("http://localhost/site/hand.woff")).toBe(fallback);
    await sample.close();
  }
});
test("continuous writing keeps the original page numbers across unreadable photos and PDFs", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  const { jsPDF } = require("jspdf");
  const note = new jsPDF();
  note.setFontSize(40);
  note.text("Pismak", 30, 60);
  note.addPage();
  note.text("Polska", 30, 60);
  const pdf = (name, doc) => ({
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(doc.output("arraybuffer")),
  });
  const locked = new jsPDF({ encryption: { userPassword: "example" } });
  locked.text("example", 30, 60);
  await page.setInputFiles("#files", [
    { name: "torn.jpg", mimeType: "image/jpeg", buffer: Buffer.from("broken") },
    {
      name: "partial.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.6\ninvalid"),
    },
    pdf("locked.pdf", locked),
    pdf("notes.pdf", note),
  ]);
  const before = await record(page);
  await page.click("#read");
  await expect(page.locator("#partialScan")).toBeVisible({ timeout: 20000 });
  await expect(page.locator("#readCount")).toContainText("2 / 5");
  await expect(page.locator("#skipList li")).toHaveCount(3);
  await expect(page.locator("#skipList")).toContainText("PDF wymaga hasła");
  await page.keyboard.press("Escape");
  expect(await record(page)).toEqual(before);
  await expect(page.locator("#list button")).toHaveCount(4);
  await page.click("#read");
  await page.click('#partialScan [value="ok"]');
  await expect(page.locator("#emptyPages")).toContainText("1, 2, 3");
  await expect(page.locator("#writingPage option")).toHaveText(["4", "5"]);
  await page.selectOption("#writingPage", { value: "4" });
  await expect(page.locator("#lines input")).toHaveCount(1);
  expect(await record(page)).toEqual(before);
});
test("line history restores text, cuts, splits, drafts and joins across notebook pages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  const { jsPDF } = require("jspdf");
  const pdf = new jsPDF();
  for (let i = 0; i < 2; i++) {
    if (i) pdf.addPage();
    pdf.setFontSize(40);
    pdf.text("ma", 30, 60);
    pdf.text("ta", 30, 84);
  }
  await page.setInputFiles("#files", {
    name: "history.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf.output("arraybuffer")),
  });
  await page.click("#read");
  const inputs = page.locator("#lines input"),
    first = inputs.first(),
    last = inputs.last();
  const undo = page.locator("#undoLines"),
    redo = page.locator("#redoLines");
  await expect(inputs).toHaveCount(2, { timeout: 16000 });
  await expect(undo).toBeDisabled();
  await page.click("#bulk summary");
  await page.fill("#transcript", "ma\nta");
  await page.selectOption("#writingPage", { value: "1" });
  await expect(page.locator("#transcript")).toHaveValue("");
  await first.fill("ok");
  await page.selectOption("#writingPage", "0");
  await expect(page.locator("#transcript")).toHaveValue("ma\nta");
  await page.click("#pasteText");
  await expect(first).toHaveValue("ma");
  await expect(last).toHaveValue("ta");
  await undo.click();
  await expect(last).toHaveValue("");
  await expect(first).toHaveValue("");
  await undo.click();
  await expect(page.locator("#writingPage")).toHaveValue("1");
  await expect(first).toHaveValue("");
  await redo.click();
  await expect(first).toHaveValue("ok");
  await redo.click();
  await expect(first).toHaveValue("ma");
  const view = page.locator("#lines canvas").first();
  const x = Number(await view.getAttribute("aria-valuenow"));
  await view.press("ArrowRight");
  await expect(view).toHaveAttribute("aria-valuenow", String(x + 1));
  await page.getByRole("button", { name: "Przywróć podział liter" }).click();
  await expect(view).toHaveAttribute("aria-valuenow", String(x));
  await undo.click();
  await expect(view).toHaveAttribute("aria-valuenow", String(x + 1));
  await page.getByText("Połącz z następnym", { exact: true }).click();
  await expect(redo).toBeDisabled();
  await expect(inputs).toHaveCount(1);
  await first.evaluate((el) => el.setSelectionRange(0, 0));
  await page.getByText("Podziel wiersz", { exact: true }).click();
  await expect(first).toHaveValue("");
  await expect(last).toHaveValue("ma ta");
  await undo.click();
  await expect(inputs).toHaveCount(1);
  await expect(first).toHaveValue("ma ta");
  await undo.click();
  await expect(inputs).toHaveCount(2);
  await expect(view).toHaveAttribute("aria-valuenow", String(x + 1));
  await expect(last).toHaveValue("ta");
  await page.selectOption("#writingPage", { value: "1" });
  await expect(first).toHaveValue("ok");
  await page.getByRole("link", { name: /Pokaż w tekście znak m ·/ }).click();
  await expect(page.locator("#writingPage")).toHaveValue("0");
  await expect(first).toBeFocused();
  await first.fill("m z\u0307");
  await expect(view).toHaveAttribute("aria-valuenow", String(x + 1));
  await page.getByRole("link", { name: /Pokaż w tekście znak ż ·/ }).click();
  await expect(first).toBeFocused();
  expect(
    await first.evaluate((e) =>
      e.value.slice(e.selectionStart, e.selectionEnd),
    ),
  ).toBe("z\u0307");
  await first.fill("maz");
  await expect(
    page.getByRole("button", { name: "Przywróć podział liter" }),
  ).toHaveCount(1);
  await undo.click();
  await expect(first).toHaveValue("m z\u0307");
  await expect(view).toHaveAttribute("aria-valuenow", String(x + 1));
});
test("fixed export variant uses the sheet number, with a fallback for gaps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  const project = await record(page);
  project.options.variants = "3";
  delete project.options.defaultForm;
  project.ink['["Ż",2]'] = { ...project.ink['["Ż",0]'], metrics: { lsb: 140 } };
  page.on("dialog", (d) => d.accept());
  await page.click("#project");
  await page.setInputFiles("#open", {
    name: "variant.pismak",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#save")).toBeVisible({ timeout: 30000 });
  await page.click("details:has(#defaultForm) summary");
  await expect(page.locator("#defaultForm")).toHaveValue("auto");
  const widths = (data) =>
    page.evaluate(async (data) => {
      const d = document.createElement("canvas").getContext("2d");
      if (data)
        document.fonts.add(
          await new FontFace("saved", new Uint8Array(data)).load(),
        );
      d.font = "1000px " + (data ? "saved" : "sample");
      return ["Ż", "ą"].map((c) => d.measureText(c).width);
    }, data);
  const before = await widths();
  await page.selectOption("#defaultForm", "3");
  await page.selectOption("#format", "WOFF2");
  const exported = await widths(Array.from(await download(page, "#save")));
  expect(exported[0] - before[0]).toBeCloseTo(140, 0);
  expect(exported[1]).toBe(before[1]);
  await page.click("#refresh");
  await expect(page.locator("#busy")).toBeHidden({ timeout: 20000 });
  expect(await widths()).toEqual(exported);
  await page.selectOption("#defaultForm", "2");
  await page.click("#refresh");
  await expect(page.locator("#busy")).toBeHidden({ timeout: 20000 });
  expect(await widths()).toEqual(before);
  expect((await record(page)).options.defaultForm).toBe("2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
test("an OCR correction keeps unrelated words, low confidence flags and undo", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    stdin: {
      contents:
        'export {reviewWriting} from "./static/js/samples"; export {wordSuggestions} from "./app/processing/writing";',
      resolveDir: process.cwd(),
    },
    alias: {
      "@pismak/catalog": require("node:path").resolve("dist/catalog.json"),
    },
    bundle: true,
    format: "iife",
    globalName: "wordTest",
    write: false,
  }).outputFiles[0].text;
  await page.route("**/word-test.js", (r) =>
    r.fulfill({ contentType: "application/javascript", body: bundle }),
  );
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.addScriptTag({ url: "/word-test.js" });
  const ambiguous = await page.evaluate(() => {
    const strip = document.createElement("canvas");
    strip.width = 300;
    strip.height = 60;
    const c = strip.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, 300, 60);
    const pixels = new Uint16Array(300);
    c.fillStyle = "black";
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(i / 3) * 100 + 5 + (i % 3) * 26;
      c.fillRect(x, 10, 14, 40);
      pixels.fill(40, x, x + 14);
    }
    const words = ["kat", "las", "dom"].map((text, i) => ({
      text,
      x: i * 100,
      w: 80,
      confidence: [52, 68, 97][i],
    }));
    const other = words.map((w, i) => ({
      ...w,
      text: ["kąt", "lis", "dóm"][i],
    }));
    const line = {
      strip,
      pixels,
      page: 0,
      slant: 0,
      words,
      alternatives: [other],
    };
    wordTest.reviewWriting(
      [line],
      (id) => document.getElementById(id),
      (k) => k,
      async () => true,
    );
    return wordTest.wordSuggestions({
      ...line,
      alternatives: [[other[0], { ...other[0], text: "kot" }]],
    });
  });
  expect(ambiguous).toHaveLength(0);
  const buttons = page.locator(".ocrWords button");
  await page.click(".ocrWords summary");
  await expect(buttons).toHaveText(["1. kat → kąt", "2. las → lis"]);
  await buttons.first().click();
  await expect(page.locator("#lines input")).toHaveValue("kąt las dom");
  await expect(page.locator("#lines .rowTools small")).toContainText("68%");
  await expect(buttons).toHaveText(["2. las → lis"]);
  await buttons.click();
  await expect(page.locator("#lines input")).toHaveValue("kąt lis dom");
  await expect(page.locator(".ocrWords")).toBeHidden();
  await page.click("#undoLines");
  await expect(page.locator("#lines input")).toHaveValue("kąt las dom");
  await expect(page.locator("#lines .rowTools small")).toContainText("68%");
  await page.fill("#lines input", "kąt  las  sad");
  await page.click(".ocrWords summary");
  await buttons.click();
  await expect(page.locator("#lines input")).toHaveValue("kąt  lis  sad");
});
test("blocked browser storage still allows drawing, changing theme and downloading a project", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    for (const key of ["indexedDB", "localStorage"])
      Object.defineProperty(window, key, {
        configurable: true,
        get() {
          throw new DOMException("Site data disabled", "SecurityError");
        },
      });
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await expect(page.locator("#storageNotice")).toBeVisible();
  await page.selectOption("#theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.click('nav [data-step="2"]');
  await page.locator("#glyphs button").first().click();
  await page.locator("#pad").press("Space");
  await page.click("#apply");
  const backup = await download(page, "#emergencyBackup");
  expect(Object.values(JSON.parse(backup).ink)[0].paths).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.selectOption("#ui", "en");
  await expect(page.locator("#ui")).toHaveValue("pl");
  expect(await download(page, "#emergencyBackup")).toEqual(backup);
  expect(errors).toEqual([]);
});
test("A4 calibration uses selected letters, preserves variants and excludes unrelated scripts", async ({
  page,
}) => {
  await start(page);
  await page.locator("summary").nth(1).click();
  await expect(page.locator("#calibrationSet")).toHaveText("A a Ą ą i g");
  for (const input of (await page.locator("#types input").all()).slice(0, 3))
    await input.uncheck();
  await expect(page.locator("#calibrate")).toBeDisabled();
  await page.locator("summary").first().click();
  await page.fill("#custom", "ЖжЇїіу");
  await page.selectOption("#variants", "2");
  await expect(page.locator("#calibrationSet")).toHaveText("Ж ж Ї ї і у");
  await page.locator("#density button").filter({ hasText: /^4$/ }).click();
  await expect(page.locator("#calibrationSet")).toHaveText("Ж ж Ї ї");
  await page.fill("#custom", "Жж");
  await expect(page.locator("#calibrationSet")).toHaveText("Ж ж Ж ж");
  const buffer = await download(page, "#calibrate");
  expectA4(buffer);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", {
    name: "probe.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.click("#read");
  await expect(page.locator("#scanGrid button")).toHaveCount(4, {
    timeout: 16000,
  });
  expect(
    await page
      .locator("#scanGrid button")
      .evaluateAll((cells) => cells.map((c) => c.title)),
  ).toEqual(["Ж · 1", "ж · 1", "Ж · 2", "ж · 2"]);
  expect((await record(page)).ink).toEqual({});
});
test("the two-page Polish starter restores the intended slots from QR without ghost ink", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.setInputFiles("#files", "examples/Start-A4.pdf");
  await page.click("#read");
  const cells = page.locator("#scanGrid button");
  await expect(cells).toHaveCount(16, { timeout: 30000 });
  expect(
    await cells.evaluateAll((nodes) =>
      nodes.map((n) => n.title.split(" ·")[0]).join(""),
    ),
  ).toBe("Zażółćgęśląjźń!?");
  const data = await record(page);
  const starter = JSON.parse(readFileSync("examples/Start.pismak", "utf8"));
  expect(data.id).toBe(starter.id);
  expect(data.count).toBe(starter.count);
  expect(data.ink).toEqual({});
  expect(data.options).toMatchObject({
    size: "A4",
    marks: "drops",
    squares: true,
    shadows: true,
    appendCopy: true,
  });
  await expect(page.locator("#report")).toContainText("0 / 16");
});
test("visible gaps guide unequal handwritten letters, including a manual cut on a slanted row", async ({
  page,
}) => {
  const script = require("esbuild").buildSync({
    stdin: {
      contents: 'export {segment,refineCuts} from "./app/processing/writing"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "gapTest",
    write: false,
  }).outputFiles[0].text;
  await page.addScriptTag({ content: script });
  const result = await page.evaluate(() => {
    const strip = document.createElement("canvas");
    strip.width = 180;
    strip.height = 60;
    const pixels = new Uint16Array(180).fill(10);
    const columns = new Uint16Array(220);
    for (const [a, b] of [
      [20, 95],
      [105, 110],
      [120, 130],
      [148, 200],
    ])
      columns.fill(15, a, b);
    const line = { strip, pixels, columns, x: 20, slant: 0.5, words: [] };
    const { segment, refineCuts } = gapTest;
    Object.assign(line, segment(line, "Wilu"));
    refineCuts(line);
    const first = line.seams.get(1);
    const withTilt = [first[0], first[30], first[59]];
    line.fixed = new Set([2]);
    line.cuts[2] = 89;
    refineCuts(line);
    const ordered = [...line.seams.get(1)].every(
      (x, y) => x < 89 && line.seams.get(3)[y] > 89,
    );
    return {
      cuts: line.cuts,
      withTilt,
      ordered,
      fixed: line.seams.has(2),
      changed: segment(line, "Wil").vertical,
      standalone: segment(
        { ...line, pixels: columns.slice(20, 200), slant: 0 },
        "Wilu",
      ).cuts,
    };
  });
  expect(result).toEqual({
    cuts: [0, 80, 89, 119, 180],
    withTilt: [65, 80, 95],
    ordered: true,
    fixed: false,
    changed: false,
    standalone: [0, 80, 95, 119, 180],
  });
});

test("offline handwriting digit mode keeps zeroes and supports correction", async ({
  page,
  context,
}) => {
  await start(page);
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 20000,
  });
  await context.setOffline(true);
  await page.reload();
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "digits");
  await expect(page.locator("#digitHint")).toBeVisible();
  const image = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 450;
    const d = c.getContext("2d");
    d.fillStyle = "white";
    d.fillRect(0, 0, 600, 450);
    d.lineWidth = 7;
    d.lineCap = "round";
    d.beginPath();
    d.ellipse(145, 150, 28, 40, 0, 0, 2 * Math.PI);
    d.stroke();
    d.beginPath();
    d.moveTo(220, 108);
    d.lineTo(220, 190);
    d.stroke();
    d.beginPath();
    d.moveTo(270, 110);
    d.lineTo(327, 110);
    d.lineTo(284, 190);
    d.stroke();
    return c.toDataURL().split(",")[1];
  });
  await page.setInputFiles("#files", {
    name: "digits.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  await page.click("#read");
  const input = page.locator("#lines input");
  await expect(input).toHaveValue("017", { timeout: 12000 });
  await input.fill("097");
  await page.click("#undoLines");
  await expect(input).toHaveValue("017");
  await expect(page.locator("#sampleCount")).toHaveText("3 / 3");
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(3);
});

test("beta report shows only fixed capabilities and synthetic digit results offline", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 20000,
  });
  await context.setOffline(true);
  await page.evaluate(() => {
    document.querySelector("#author").value = "PRYWATNE";
    document.querySelector("#name").value = "PRYWATNE";
    history.replaceState(null, "", "/?secret=PRYWATNE");
  });
  const external = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) external.push(r.url());
  });
  await page.click("#help");
  await page.click("#betaChecks summary");
  await expect(page.locator("#saveChecks")).toBeHidden();
  await page.click("#runChecks");
  const report = page.locator("#checkReport");
  await expect(report).toContainText("Odczyt 017 · OK");
  await expect(report).toContainText("Offline · Gotowe do pracy offline");
  const txt = (await download(page, "#saveChecks")).toString();
  expect(txt).toBe(await report.textContent());
  expect(txt).not.toContain("PRYWATNE");
  expect(txt.split("\n")).toHaveLength(7);
  expect(
    await page
      .locator("#guide")
      .evaluate((e) => e.scrollWidth <= e.clientWidth),
  ).toBe(true);
  expect(external).toEqual([]);
  await page.evaluate(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw Error("PRYWATNE");
      },
    }),
  );
  await page.click("#runChecks");
  await expect(report).toContainText("IndexedDB · Sprawdź");
  await expect(report).not.toContainText("PRYWATNE");
});

test("screen notebook keeps strokes in the local queue for OCR and review", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await page.click("#writeHere");
  const paper = page.locator("#notePaper");
  const save = page.locator("#noteSave");
  await expect(save).toBeDisabled();
  expect(
    await page
      .locator("#notebook")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  ).toBe(true);
  await paper.scrollIntoViewIfNeeded();
  const r = await paper.boundingBox();
  async function write(points) {
    const go = ([x, y]) =>
      page.mouse.move(r.x + x * r.width, r.y + y * r.height);
    await go(points[0]);
    await page.mouse.down();
    for (const point of points.slice(1)) await go(point);
    await page.mouse.up();
  }
  await write([
    [0.12, 0.1],
    [0.22, 0.1],
    [0.15, 0.26],
  ]);
  await page.click("#noteUndo");
  await expect(save).toBeDisabled();
  await page.click("#noteRedo");
  await expect(save).toBeEnabled();
  await write([
    [0.3, 0.1],
    [0.3, 0.26],
  ]);
  await write([
    [0.12, 0.43],
    [0.12, 0.59],
  ]);
  await save.click();
  await expect(page.locator("#list")).toContainText("Pismak-1.png");
  const png = await download(page, '#list [aria-label^="Pobierz PNG"]');
  expect(png.readUInt32BE(16)).toBe(1300);
  expect(png.readUInt32BE(20)).toBe(940);
  page.once("dialog", (d) => d.dismiss());
  await page.selectOption("#ui", "en");
  await expect(page.locator("#ui")).toHaveValue("pl");
  page.once("dialog", (d) => d.dismiss());
  await page.click("#clearFiles");
  await expect(page.locator("#list")).toContainText("Pismak-1.png");
  await page.click("#writeHere");
  await expect(save).toBeDisabled();
  await page.click("#notebook .close");
  await page.click("#read");
  const inputs = page.locator("#lines input");
  await expect(inputs).toHaveCount(2, { timeout: 15000 });
  await inputs.first().fill("71");
  await inputs.last().fill("1");
  await expect(page.locator("#sampleCount")).toHaveText("2 / 2");
  await page.click("#acceptSamples");
  await expect(page.locator("#scanGrid button")).toHaveCount(2);
});

test("reorder input files before recognition without changing PDF page order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  const { jsPDF } = require("jspdf");
  function make(name, n) {
    const pdf = new jsPDF();
    for (let i = 0; i < n; i++) {
      if (i) pdf.addPage();
      pdf.setFontSize(40);
      for (let j = 0; j <= n + i - 1; j++) pdf.text("ma", 30, 60 + 24 * j);
    }
    return {
      name,
      mimeType: "application/pdf",
      buffer: Buffer.from(pdf.output("arraybuffer")),
    };
  }
  await page.setInputFiles("#files", [make("a.pdf", 1), make("b.pdf", 2)]);
  const order = page.locator("#list select");
  await order.last().selectOption("0");
  await expect(order.first()).toBeFocused();
  await expect(page.locator("#list span")).toHaveText(["b.pdf", "a.pdf"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.click("#read");
  await expect(page.locator("#lines input")).toHaveCount(2, { timeout: 15000 });
  await page.selectOption("#writingPage", { value: "1" });
  await expect(page.locator("#lines input")).toHaveCount(3);
  await page.selectOption("#writingPage", { value: "2" });
  await expect(page.locator("#lines input")).toHaveCount(1);
});

test("TXT drafts preserve blank lines and accents, reject invalid inputs and undo as a group", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await handwrittenPage(page, ["ma", "pa", "za"]);
  const inputs = page.locator("#lines input");
  await expect(inputs).toHaveCount(3, { timeout: 15000 });
  await inputs.nth(1).fill("pa");
  await page.click("#bulk summary");
  const txt = page.locator("#transcript");
  const load = (buffer) =>
    page.setInputFiles("#textFile", {
      name: "p.txt",
      mimeType: "text/plain",
      buffer,
    });
  await load(Buffer.from([0xff, 0xff]));
  await expect(page.locator("#textStatus")).toContainText("UTF-8");
  await load(Buffer.from("ma\0pa"));
  await expect(txt).toHaveValue("");
  await load(Buffer.from("\ufeffma\r\n\r\nz\u0307a\r\n"));
  await expect(page.locator("#textStatus")).toContainText("3 / 3");
  await expect(inputs.nth(1)).toHaveValue("pa");
  await page.click("#pasteText");
  await expect(inputs.nth(1)).toHaveValue("");
  await expect(inputs.nth(2)).toHaveValue("ża");
  await page.click("#bulk summary");
  expect((await download(page, "#saveTranscript")).toString()).toBe(
    "ma\r\n\r\nża\r\n",
  );
  await page.click("#undoLines");
  await expect(inputs.nth(1)).toHaveValue("pa");
  await expect(inputs.nth(2)).toHaveValue("");
  await txt.fill("ma\npa\n" + "z".repeat(181));
  await expect(page.locator("#pasteText")).toBeDisabled();
  await expect(page.locator("#textStatus")).toContainText("180");
  await txt.fill("ma\npa");
  await expect(page.locator("#pasteText")).toBeDisabled();
  await page.click("#samples .close");
  await page.click("#read");
  await expect(inputs).toHaveCount(3, { timeout: 15000 });
  await expect(txt).toHaveValue("");
});

test("fitting a cropped, rotated glyph recovers ink from its source and supports undo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  await page.fill("#findGlyph", "ą");
  await page.click("#glyphs button");
  const image = () => page.locator("#pad").evaluate((c) => c.toDataURL());
  const startImage = await image();
  await page.click("#geometry summary");
  await page.locator("#scale").press("End");
  await page.locator("#dx").press("End");
  await page.locator("#angle").evaluate((el) => {
    el.value = "25";
    el.dispatchEvent(new Event("input"));
  });
  await expect(page.locator("#clipNotice")).toBeVisible();
  const clipped = await image();
  await page.click("#fitInk");
  await expect(page.locator("#clipNotice")).toBeHidden();
  const fitted = await image();
  const bounds = await page.locator("#pad").evaluate((c) => {
    const d = c.getContext("2d").getImageData(0, 0, 240, 240).data;
    let left = 240,
      top = 240,
      right = 0,
      bottom = 0;
    for (let i = 0; i < 240 * 240; i++)
      if (d[4 * i + 3] > 100) {
        const x = i % 240,
          y = Math.floor(i / 240);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    return { left, top, right, bottom };
  });
  expect(
    Math.min(bounds.top, bounds.left, 239 - bounds.right, 239 - bounds.bottom),
  ).toBeGreaterThanOrEqual(4);
  expect(
    Math.max(bounds.bottom - bounds.top, bounds.right - bounds.left),
  ).toBeGreaterThan(220);
  await page.click("#undo");
  expect(await image()).toBe(clipped);
  await expect(page.locator("#clipNotice")).toBeVisible();
  await expect(page.locator("#angle")).toHaveValue("25");
  await page.click("#redo");
  expect(await image()).toBe(fitted);
  await page.click("#undo");
  await page.click("#undo");
  expect(await image()).toBe(startImage);
  await expect(page.locator("#clipNotice")).toBeHidden();
  await page.click("#redo");
  await page.click("#fitInk");
  expect(await image()).toBe(fitted);
  await page.click("#apply");
  await expect(page.locator("#editor")).toBeHidden();
});

test("cancelled pointer moves preserve glyph redo and line boundaries", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  async function cancelDrag(target) {
    await target.scrollIntoViewIfNeeded();
    await target.evaluate((c) =>
      c.addEventListener(
        "pointerdown",
        (e) => (c.dataset.active = e.pointerId),
        { once: true },
      ),
    );
    const r = await target.boundingBox();
    await page.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.6, r.y + r.height * 0.55, {
      steps: 5,
    });
    const during = await target.evaluate((c) => c.toDataURL());
    await target.evaluate((c) =>
      c.dispatchEvent(
        new PointerEvent("pointercancel", {
          pointerId: Number(c.dataset.active),
        }),
      ),
    );
    await page.mouse.up();
    return during;
  }
  await page.click('nav [data-step="2"]');
  await page.locator("#glyphs button").first().click();
  const pad = page.locator("#pad");
  const image = () => pad.evaluate((c) => c.toDataURL());
  const blank = await image();
  await pad.press("Space");
  const dot = await image();
  await page.click("#undo");
  expect(await image()).toBe(blank);
  expect(await cancelDrag(pad)).not.toBe(blank);
  expect(await image()).toBe(blank);
  await expect(page.locator("#undo")).toBeDisabled();
  await page.click("#redo");
  expect(await image()).toBe(dot);
  await page.click("#undo");
  await page.click("#editor .close");
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await handwrittenPage(page, ["ma"]);
  const input = page.locator("#lines input");
  await input.fill("ma");
  const row = page.locator("#lines canvas");
  const cut = await row.getAttribute("aria-valuenow");
  const original = await row.evaluate((c) => c.toDataURL());
  expect(await cancelDrag(row)).not.toBe(original);
  await expect(row).toHaveAttribute("aria-valuenow", cut);
  await page.click("#undoLines");
  await expect(input).toHaveValue("");
});

test("library backup validates every copy and merges without touching the active project", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await loadDemo(page);
  const src = await record(page);
  await page.click("#project");
  await page.click("#library summary");
  await expect(page.locator("#backupShelf")).toBeDisabled();
  for (const name of ["Kopia ą", "Żółć <svg>"]) {
    await page.fill("#copyName", name);
    await page.click("#keepProject");
    await expect(page.locator("#savedList strong").first()).toHaveText(name);
  }
  const archive = await download(page, "#backupShelf");
  const parsed = JSON.parse(archive);
  expect(parsed.copies).toHaveLength(2);
  expect(parsed.copies[0].project.ink).toEqual(src.ink);
  expect(parsed.copies[0].project).not.toHaveProperty("revision");
  const second = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    viewport: { width: 320, height: 680 },
  });
  try {
    const target = await second.newPage();
    await start(target);
    await target.click("#project");
    await target.click("#library summary");
    const names = target.locator("#savedList strong"),
      status = target.locator("#libraryStatus");
    const upload = (buffer) =>
      target.setInputFiles("#shelfFile", {
        name: "test.pismak-library",
        mimeType: "application/json",
        buffer,
      });
    const bad = structuredClone(parsed);
    bad.copies[1].project.schema = -1;
    await upload(Buffer.from(JSON.stringify(bad)));
    await expect(status).toHaveText(require("../locales/pl.json").badfile);
    await expect(names).toHaveCount(0);
    // Force a background refresh after the import error, even on fast machines.
    // The list should update without erasing the result of the user's action.
    await target.evaluate(() => {
      const probe = document.createElement("li");
      probe.id = "pendingRefresh";
      document.getElementById("savedList").append(probe);
      document.getElementById("library").dispatchEvent(new Event("toggle"));
    });
    await expect(target.locator("#pendingRefresh")).toHaveCount(0);
    await expect(status).toHaveText(require("../locales/pl.json").badfile);
    target.on("dialog", (d) => d.accept());
    await upload(archive);
    await expect(status).toContainText("2 / 2");
    await expect(names).toHaveText(["Żółć <svg>", "Kopia ą"]);
    await expect(target.locator("#savedList svg")).toHaveCount(0);
    await upload(archive);
    await expect(status).toContainText("0 / 2");
    await expect(names).toHaveCount(2);
    expect(
      await target
        .locator("#manage")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
    ).toBe(true);
    await target.click("#manage .close");
    await target.click("#project");
    const active = JSON.parse(await download(target, "#backup"));
    expect(active.ink).toEqual({});
    await target
      .locator("#savedList li")
      .first()
      .locator("button")
      .first()
      .click();
    await expect(target.locator("#manage")).toBeHidden();
    await expect.poll(async () => (await record(target)).ink).toEqual(src.ink);
  } finally {
    await second.close();
  }
});

test("large projects draw nearby previews, keep the full keyboard order and release offscreen images", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  await page.click("#project");
  const p = JSON.parse(await download(page, "#backup"));
  p.groups = [];
  p.languages = [];
  p.options.custom = "";
  for (let n = 0; n < 400; n++) {
    const k = JSON.stringify([String.fromCodePoint(0x4e00 + n), 0]);
    p.imported.push(k);
    p.ink[k] = {
      paths: [
        [
          [35, 80],
          [100, 15],
          [160, 200],
          [60, 160],
        ],
      ],
    };
  }
  await page.setInputFiles("#open", {
    name: "large.pismak",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator("#manage")).toBeHidden();
  await page.click('nav [data-step="2"]');
  const buttons = page.locator("#glyphs button");
  await expect(buttons).toHaveCount(400);
  await expect(buttons.first().locator("canvas")).toBeVisible();
  expect(await page.locator("#glyphs canvas").count()).toBeLessThan(100);
  const height = () => page.locator("#glyphs").evaluate((g) => g.scrollHeight);
  const before = await height();
  await buttons.last().focus();
  await expect(buttons.last().locator("canvas")).toBeVisible();
  await expect(buttons.first().locator("canvas")).toHaveCount(0);
  expect(await height()).toBe(before);
  await page.keyboard.press("Enter");
  const last = String.fromCodePoint(0x4e00 + 399);
  await expect(page.locator("#editing")).toContainText(last);
  await page.click("#editor .close");
  await page.fill("#findGlyph", last);
  await expect(buttons).toHaveCount(1);
  await expect(buttons.first().locator("canvas")).toBeVisible();
  await page.fill("#findGlyph", "");
  await expect(buttons.first().locator("canvas")).toBeVisible();
  await expect(buttons).toHaveCount(400);
});

test("starting a new project drops old thumbnails and the previous preview font", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  await page.click("#make");
  await expect(page.locator("#test")).toBeVisible({ timeout: 30000 });
  const fonts = () =>
    page.evaluate(
      () =>
        Array.from(document.fonts).filter((face) => face.family === "sample")
          .length,
    );
  expect(await fonts()).toBe(1);
  await page.fill("#test", "Pismak #");
  await page.click("#project");
  page.once("dialog", (d) => d.accept());
  await page.click("#reset");
  await expect(page.locator("#manage")).toBeHidden();
  expect(await fonts()).toBe(0);
  await expect(
    page.locator("#glyphs canvas,#scanGrid canvas,#pairFirst option"),
  ).toHaveCount(0);
  await expect(page.locator("#test")).toHaveValue("");
});

test("project patterns require review and preserve unrelated warnings", async ({
  page,
}) => {
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "personal");
  await expect(page.locator("#personalHint")).toBeVisible();
  await loadDemo(page);
  const { ink } = await record(page);
  const image = await page.evaluate((ink) => {
    const c = document.createElement("canvas");
    c.width = 1100;
    c.height = 560;
    const d = c.getContext("2d");
    d.fillStyle = "white";
    d.fillRect(0, 0, c.width, c.height);
    d.fillStyle = "#13214f";
    [..."PąŻ"].forEach((ch, i) => {
      d.save();
      d.translate(60 + i * 285, 100);
      d.beginPath();
      for (const path of ink[JSON.stringify([ch, 0])].paths) {
        d.moveTo(...path[0]);
        for (const pt of path.slice(1)) d.lineTo(...pt);
        d.closePath();
      }
      d.fill("evenodd");
      d.restore();
    });
    return c.toDataURL().split(",")[1];
  }, ink);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "personal");
  await expect(page.locator("#personalHint")).toContainText("11");
  await page.setInputFiles("#files", {
    name: "patterns.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  await page.click("#read");
  const row = page.locator("#lines input");
  await expect(row).toHaveValue("PąŻ");
  const warn = page.locator("#sampleGrid").getByText(/Niepewny odczyt/);
  await expect(warn).toHaveCount(3);
  let message;
  page.once("dialog", async (dialog) => {
    message = dialog.message();
    await dialog.dismiss();
  });
  await page.click("#acceptSamples");
  expect(message).toContain("P ą Ż");
  await expect(row).toBeVisible();
  await page.click("#lines summary");
  await expect(page.locator("#lines details button")).toHaveCount(3);
  await row.fill("Pa Ż");
  await expect(warn).toHaveCount(2);
  await page.getByRole("button", { name: "Potwierdź tekst" }).click();
  await expect(warn).toHaveCount(0);
  await page.click("#undoLines");
  await expect(warn).toHaveCount(2);
  await row.fill("Pa");
  await expect(page.locator("#sampleCount")).toHaveText("2 / 2");
  await expect(warn).toHaveCount(2);
});

test("subset export handles NFC, preview caching, missing glyphs and web fonts", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  await page.click('nav [data-step="3"]');
  await expect(page.locator("#save")).toBeVisible({ timeout: 25000 });
  const full = await download(page, "#save");
  await page.check("#subset");
  await page.fill("#test", " ");
  await expect(page.locator("#save")).toBeDisabled();
  await page.fill("#test", "Pę");
  await expect(page.locator("#save")).toBeDisabled();
  await page.selectOption("#format", "PDF");
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#subset")).toBeHidden();
  await page.selectOption("#format", "ZIP");
  await expect(page.locator("#save")).toBeDisabled();
  await page.fill("#test", "P a\u0328 P");
  await expect(page.locator("#subsetReport")).toContainText("2 / 11");
  const zip = unzipSync(await download(page, "#save"));
  expect(
    Object.keys(zip)
      .filter((k) => k.endsWith(".svg"))
      .sort(),
  ).toEqual(["svg/U+105-1.svg", "svg/U+50-1.svg"]);
  expect(zip["Pismak.ttf"].length).toBeLessThan(full.length);
  for (const ext of ["ttf", "otf", "woff", "woff2"]) {
    const bytes = zip["Pismak." + ext];
    expect(
      await page.evaluate(
        async (data) =>
          (await new FontFace("subset", new Uint8Array(data)).load()).status,
        Array.from(bytes),
      ),
    ).toBe("loaded");
  }
  await page.selectOption("#format", "WEB ZIP");
  const web = unzipSync(await download(page, "#save"));
  expect(Buffer.from(web["index.html"]).toString()).toContain("ą");
  expect(Buffer.from(web["index.html"]).toString()).not.toContain("Ż");
  await page.uncheck("#subset");
  await page.selectOption("#format", "TTF");
  expect((await download(page, "#save")).equals(full)).toBe(true);
  expect(Object.keys((await record(page)).ink)).toHaveLength(11);
});

test("rapid edits share pending saves and flush the last change when switching languages", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    window.written = [];
    const burst = (start, end) => {
      const field = document.querySelector("#name");
      for (let i = start; i <= end; i++) {
        field.value = "Pismo " + i;
        field.dispatchEvent(new Event("input"));
      }
    };
    IDBObjectStore.prototype.put = function (value, key) {
      const result = put.apply(this, arguments);
      if (key === "current") {
        window.written.push(value.options.name);
        if (window.written.length === 1) burst(101, 200);
      }
      return result;
    };
    burst(1, 100);
  });
  await expect
    .poll(async () => (await record(page))?.options.name)
    .toBe("Pismo 200");
  expect(await page.evaluate(() => window.written)).toEqual([
    "Pismo 100",
    "Pismo 200",
  ]);
  await page.evaluate(() => {
    const field = document.querySelector("#name");
    field.value = "Żółw";
    field.dispatchEvent(new Event("input"));
    const ui = document.querySelector("#ui");
    ui.value = "en";
    ui.dispatchEvent(new Event("change"));
  });
  await expect(page).toHaveURL(/en\.html$/);
  await expect(page.locator("#name")).toHaveValue("Żółw");
  expect(Object.keys((await record(page)).ink)).toHaveLength(11);
});

test("merging a project fills empty slots only and can be cancelled or undone", async ({
  page,
}) => {
  await start(page);
  await loadDemo(page);
  const orig = await record(page);
  const source = structuredClone(orig);
  source.options.name = "Inny";
  source.options.custom = "PΩŹ";
  source.options.variants = "2";
  source.excluded = ["Ź"];
  const glyph = orig.ink['["ą",0]'];
  source.ink = {
    '["P",0]': glyph,
    '["P",1]': glyph,
    '["Ω",0]': glyph,
    '["Ź",0]': glyph,
  };
  await page.click("#project");
  await page
    .locator("#manage details")
    .filter({ has: page.locator("#mergeFile") })
    .locator("summary")
    .click();
  async function merge(project, accept) {
    const dialog = page.waitForEvent("dialog");
    const pending = page.setInputFiles("#mergeFile", {
      name: "additional.pismak",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
    const d = await dialog;
    if (accept) await d.accept();
    else await d.dismiss();
    await pending;
    return d.message();
  }
  expect(await merge({ ...source, id: "invalid id" }, true)).toContain(
    "Nie można",
  );
  expect(await merge(source, false)).toContain("2. Pominięte wzory 1");
  expect((await record(page)).ink).toEqual(orig.ink);
  await merge(source, true);
  await expect(page.locator("#manage")).toBeHidden();
  await expect
    .poll(async () => Object.keys((await record(page)).ink).length)
    .toBe(13);
  const after = await record(page);
  expect(after.options).toEqual(orig.options);
  expect(after.id).toBe(orig.id);
  expect(after.ink).toEqual({
    ...orig.ink,
    '["P",1]': glyph,
    '["Ω",0]': glyph,
  });
  await page.click("#project");
  expect(await merge(source, true)).toContain("Nie znaleziono");
  await page.click("#undoProject");
  await expect.poll(async () => (await record(page)).ink).toEqual(orig.ink);
  expect((await record(page)).imported).toEqual(orig.imported);
});

test("eight additional sheet languages print diacritics in both cases and native practice text", async ({
  page,
}) => {
  await start(page);
  await expect(page.locator("#choices input")).toHaveCount(40);
  for (const [code, marks, word] of [
    ["bs", "đž", "šetali"],
    ["cy", "ŵŷ", "dŵr"],
    ["eu", "ñü", "txoriak"],
    ["ga", "áí", "ghrian"],
    ["gd", "àò", "deàrrsadh"],
    ["mk", "ѓќѕ", "Утрово"],
    ["mt", "ħż", "ħdejn"],
    ["sq", "çë", "mëngjes"],
  ]) {
    const text = await page.evaluate((code) => {
      const choices = document.querySelectorAll("#choices input");
      for (const c of choices) c.checked = c.value === code;
      choices[0].dispatchEvent(new Event("change"));
      const draw = CanvasRenderingContext2D.prototype.fillText,
        lines = [];
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        lines.push(text);
        return draw.call(this, text, ...args);
      };
      try {
        const select = document.querySelector("#page");
        select.selectedIndex = select.options.length - 1;
        select.dispatchEvent(new Event("change"));
        return lines.join(" ");
      } finally {
        CanvasRenderingContext2D.prototype.fillText = draw;
      }
    }, code);
    expect(text).toContain(word);
    for (const letter of marks) {
      expect(text).toContain(letter);
      expect(text).toContain(letter.toLocaleUpperCase(code));
    }
  }
  const pdf = await download(page, "#one");
  expectA4(pdf);
});

test("language search accepts native names, accents and codes without changing selection order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click("#select");
  await page.uncheck("#choices input[value=pl]");
  const search = page.locator("#search");
  await search.fill("  Cymraeg  ");
  await page.check("#choices input[value=cy]");
  await search.fill("DE");
  await expect(page.locator("#choices label:visible")).toHaveCount(1);
  await page.check("#choices input[value=de]");
  await search.fill("Francais");
  await expect(page.locator("#choices input[value=fr]")).toBeVisible();
  await search.fill("wloski");
  await expect(page.locator("#choices input[value=it]")).toBeVisible();
  await search.fill("Irish");
  await expect(page.locator("#choices input[value=ga]")).toBeVisible();
  await search.fill("niewystepujacy");
  await expect(page.locator("#noLanguages")).toBeVisible();
  await search.press("Escape");
  await expect(page.locator("#select")).toBeFocused();
  await page.click("#select");
  await expect(search).toHaveValue("");
  await expect(page.locator("#choices label:visible")).toHaveCount(40);
  expect(
    await page
      .locator("#languages")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThan(2);
  await expect
    .poll(async () => (await record(page)).languages)
    .toEqual(["cy", "de"]);
  await page.click("#select");
  await page.selectOption("#ui", "en");
  await expect(page.locator("#selected")).toHaveText(/Welsh, German/i);
});

test("joined words follow narrow bridges and keep manual cuts and real spaces", async ({
  page,
}) => {
  const script = require("esbuild").buildSync({
    stdin: {
      contents: 'export {segment,refineCuts} from "./app/processing/writing"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "joinedTest",
    write: false,
  }).outputFiles[0].text;
  await start(page);
  await page.route("**/joined-test.js", (r) =>
    r.fulfill({ contentType: "application/javascript", body: script }),
  );
  await page.addScriptTag({ url: "/joined-test.js" });
  const result = await page.evaluate(async () => {
    await document.fonts.load("48px Caveat");
    const { segment, refineCuts } = joinedTest;
    const strip = document.createElement("canvas");
    strip.width = 256;
    strip.height = 70;
    const d = strip.getContext("2d");
    d.fillStyle = "white";
    d.fillRect(0, 0, 256, 70);
    d.fillStyle = "black";
    const pixels = new Uint16Array(256);
    for (const [x, end, n] of [
      [0, 54, 38],
      [54, 67, 3],
      [67, 98, 36],
      [98, 110, 4],
      [110, 144, 39],
      [173, 193, 35],
      [193, 206, 3],
      [206, 256, 40],
    ]) {
      pixels.fill(n, x, end);
      d.fillRect(x, 50 - n, end - x, n);
    }
    const l = {
      strip,
      pixels,
      columns: pixels.slice(),
      slant: 0,
      x: 0,
      words: [],
    };
    Object.assign(l, segment(l, "mał ia"));
    refineCuts(l);
    const auto = l.cuts.slice();
    function punctuated(prefix, suffix) {
      const strip = document.createElement("canvas");
      strip.width = 256 + (prefix ? 21 : 0) + (suffix ? 22 : 0);
      strip.height = 70;
      const pixels = new Uint16Array(strip.width);
      if (prefix) pixels.fill(14, 0, 9);
      pixels.set(l.pixels, prefix ? 21 : 0);
      if (suffix) pixels.fill(7, pixels.length - 8);
      return segment(
        { ...l, strip, pixels, columns: pixels.slice() },
        prefix + "mał ia" + suffix,
      ).cuts;
    }
    const sentence = punctuated("", ".");
    const quoted = punctuated("„", "”");
    l.cuts[1] = 43;
    l.fixed = new Set([1]);
    refineCuts(l);
    return {
      auto,
      sentence,
      quoted,
      held: l.cuts[1],
      fixed: !l.seams.has(1),
      order: l.cuts.every((x, i, a) => i === 0 || x > a[i - 1]),
    };
  });
  expect(result.auto).toHaveLength(6);
  expect(result.sentence).toEqual([...result.auto.slice(0, -1), 263, 278]);
  expect(result.quoted).toEqual([
    0,
    15,
    ...result.auto.slice(1, -1).map((x) => x + 21),
    284,
    299,
  ]);
  for (const [i, x] of [60, 104, 159, 199].entries())
    expect(Math.abs(result.auto[i + 1] - x)).toBeLessThan(8);
  expect(result.held).toBe(43);
  expect(result.fixed && result.order).toBe(true);
});

test("connected project writing reads joined shapes with a space offline and keeps cuts after undo", async ({
  page,
  context,
}) => {
  await start(page);
  await loadDemo(page);
  await expect(page.locator("#offline")).toHaveText("Gotowe do pracy offline", {
    timeout: 30000,
  });
  await context.setOffline(true);
  const { ink } = await record(page);
  const image = await page.evaluate((ink) => {
    const c = document.createElement("canvas");
    c.width = 1100;
    c.height = 560;
    const d = c.getContext("2d");
    d.fillStyle = "white";
    d.fillRect(0, 0, c.width, c.height);
    d.fillStyle = d.strokeStyle = "#142254";
    let x = 80,
      last;
    for (const ch of "Pą Ża") {
      if (ch === " ") {
        x += 100;
        last = null;
        continue;
      }
      const paths = ink[JSON.stringify([ch, 0])].paths;
      const points = paths.flat();
      const min = Math.min(...points.map(([a]) => a)),
        max = Math.max(...points.map(([a]) => a));
      const edge = (side) =>
        points.reduce((best, p) => {
          const score = ([a, b]) =>
            Math.abs(a - side) + Math.abs(b - 140) * 0.15;
          return score(p) < score(best) ? p : best;
        });
      const offset = x - min;
      d.save();
      d.translate(offset, 100);
      d.beginPath();
      for (const path of paths) {
        d.moveTo(...path[0]);
        for (const pt of path.slice(1)) d.lineTo(...pt);
        d.closePath();
      }
      d.fill("evenodd");
      d.restore();
      if (last) {
        const [a, b] = edge(min);
        d.beginPath();
        d.lineWidth = 4;
        d.moveTo(...last);
        d.lineTo(offset + a, 100 + b);
        d.stroke();
      }
      const [a, b] = edge(max);
      last = [a + offset, b + 100];
      x += max - min + 17;
    }
    return c.toDataURL().split(",")[1];
  }, ink);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "joined");
  await expect(page.locator("#personalHint")).toContainText("11");
  await page.setInputFiles("#files", {
    name: "joined.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  await page.click("#read");
  const row = page.locator("#lines input");
  await expect(row).toHaveValue("Pą Ża", { timeout: 15000 });
  const slider = page.locator("#lines [role=slider]");
  const original = await slider.getAttribute("aria-valuenow");
  await slider.press("ArrowRight");
  await expect(slider).not.toHaveAttribute("aria-valuenow", original);
  await page.click("#undoLines");
  await expect(slider).toHaveAttribute("aria-valuenow", original);
  await page.click("#lines summary");
  await expect(page.locator("#lines details button")).toHaveCount(4);
  await page.locator("#lines details button").last().click();
  await expect(row).toHaveValue(/^Pą Ż./u);
  await page.click("#undoLines");
  await expect(row).toHaveValue("Pą Ża");
  await page.getByRole("button", { name: "Potwierdź tekst" }).click();
  await expect(
    page.locator("#sampleGrid").getByText(/Niepewny odczyt/),
  ).toHaveCount(0);
});

test("template matcher skips warnings, gives two distinct choices and supports cancellation", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    stdin: {
      contents: 'export {matcher} from "./app/processing/personal"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "matchTest",
    write: false,
  }).outputFiles[0].text;
  await page.route("**/matcher-test.js", (r) =>
    r.fulfill({ contentType: "application/javascript", body: bundle }),
  );
  await start(page);
  await page.addScriptTag({ url: "/matcher-test.js" });
  const result = await page.evaluate(async () => {
    const n = 96;
    const ink = new Uint8Array((n * n) / 8),
      columns = new Uint16Array(n);
    for (let y = 10; y < 86; y++)
      for (let x = 28; x < 67; x++) {
        const i = y * n + x;
        ink[i >> 3] |= 1 << (i % 8);
        columns[x]++;
      }
    const line = { source: ink, columns, width: n, start: 0, end: n, x: 28 };
    const seen = [];
    const paint = (glyph) => {
      seen.push(glyph.id);
      const c = document.createElement("canvas");
      c.width = c.height = n;
      c.getContext("2d").fillRect(28, 10, glyph.id === 3 ? 29 : 39, 76);
      return c;
    };
    const items = [
      ["l", 0, { id: 1 }],
      ["l", 1, { id: 2 }],
      ["ł", 0, { id: 3 }],
      ["W", 0, { warn: true, id: 4 }],
      ["fi", 0, { id: 5 }],
    ];
    const controller = new AbortController();
    const read = await matchTest.matcher(items, paint, controller.signal);
    const [first] = await read(line);
    const [joined] = await read(line, true);
    const none = await (
      await matchTest.matcher(items.slice(3), paint)
    )(line, true);
    controller.abort();
    const problem = await read(line, true).catch((e) => e.name);
    return { seen, first, joined, none, problem };
  });
  expect(result.seen).toEqual([1, 2, 3]);
  expect(result.first).toMatchObject({ text: "l", runnerUp: "ł", x: 0, w: 39 });
  expect(result.joined).toEqual(result.first);
  expect(result.none).toEqual([]);
  expect(result.problem).toBe("AbortError");
});

test("joined edits preserve unaffected manual cuts and leave valid space for inserted letters", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    stdin: {
      contents: 'export {retainCuts} from "./static/js/line-history"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: "iife",
    globalName: "cutsTest",
    write: false,
  }).outputFiles[0].text;
  await page.route("**/retained-test.js", (r) =>
    r.fulfill({ contentType: "application/javascript", body: bundle }),
  );
  await start(page);
  await page.addScriptTag({ url: "/retained-test.js" });
  const result = await page.evaluate(() => {
    const { retainCuts } = cutsTest;
    const before = {
      chars: [..."żamby"],
      cuts: [0, 32, 55, 104, 121, 160],
      fixed: new Set([4, 1, 3, 2]),
    };
    const replacement = retainCuts(before, {
      chars: [..."żarnby"],
      cuts: [0, 20, 45, 113, 115, 133, 160],
    });
    const back = retainCuts(replacement, {
      chars: [..."żamby"],
      cuts: [0, 20, 55, 99, 140, 160],
    });
    const inserted = retainCuts(before, {
      chars: [..."żamiby"],
      cuts: [0, 18, 44, 55, 84, 108, 160],
    });
    let valid = true;
    for (let i = 0; i < 40; i++) {
      const n = i + 1;
      const changed = retainCuts(before, {
        chars: [...("ża" + "r".repeat(n) + "by")],
        cuts: Array.from({ length: n + 5 }, (_, k) =>
          Math.floor((k * 160) / (n + 4)),
        ),
      });
      if (changed.cuts.some((x, j, a) => j > 0 && x <= a[j - 1])) valid = false;
    }
    return {
      original: before.cuts,
      cuts: replacement.cuts,
      fixed: [...replacement.fixed],
      back: back.cuts,
      inserted: [...inserted.fixed],
      valid,
    };
  });
  expect(result).toEqual({
    original: [0, 32, 55, 104, 121, 160],
    cuts: [0, 32, 55, 80, 104, 121, 160],
    fixed: [1, 2, 4, 5],
    back: [0, 32, 55, 104, 121, 160],
    inserted: [1, 2, 5],
    valid: true,
  });
});

test("extra OCR readings keep original confidence, alternatives and language controls", async ({
  page,
}) => {
  const bundle = require("esbuild").buildSync({
    stdin: {
      contents:
        'export {consensus, wordSuggestions} from "./app/processing/writing"',
      resolveDir: process.cwd(),
    },
    alias: {
      "@pismak/catalog": require("node:path").resolve("dist/catalog.json"),
    },
    bundle: true,
    format: "iife",
    globalName: "extraTest",
    write: false,
  }).outputFiles[0].text;
  await page.route("**/extra-test.js", (r) =>
    r.fulfill({ contentType: "application/javascript", body: bundle }),
  );
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  const check = page.locator("#careful");
  await expect(check).not.toBeChecked();
  await check.check();
  for (const lang of [
    "off",
    "joined",
    "personal",
    "digits",
    "ukr",
    "eng",
    "pol",
  ]) {
    await page.selectOption("#ocr", lang);
    await expect(check).toBeVisible({
      visible: ["ukr", "eng", "pol"].includes(lang),
    });
  }
  await expect(check).toBeChecked();
  await page.addScriptTag({ url: "/extra-test.js" });
  const result = await page.evaluate(() => {
    const word = (text, confidence, x = 0) => ({ text, confidence, x, w: 60 });
    const line = { words: [word("Kąt", 96), word("laki", 40, 80)] };
    const former = line.words;
    extraTest.consensus(line, [
      [word("Kat", 70), word("łąki", 81, 79)],
      [word("Kot", 75), word("łąki", 80, 82)],
    ]);
    line.value = line.words.map((w) => w.text).join(" ");
    const split = { words: [word("zielona", 68)] };
    extraTest.consensus(split, [[word("zie", 73), word("lona", 75, 35)], []]);
    return [
      line.value,
      line.words[1].confidence,
      former[1].text,
      extraTest.wordSuggestions(line).map((x) => x.replacement),
      split.words.map((w) => w.text),
    ];
  });
  expect(result).toEqual(["Kąt łąki", 81, "laki", ["Kąt laki"], ["zielona"]]);
});

test("zoom cuts moves one pixel on narrow screens and keeps the selected pair on undo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.click('nav [data-step="1"]');
  await page.click("#writing");
  await page.selectOption("#ocr", "off");
  await handwrittenPage(page, ["Łąka pełna kwiatów"]);
  const row = page.locator("#lines canvas");
  const input = page.locator("#lines input");
  await input.fill("Łąka pełna kwiatów");
  const panel = page.locator(".cutControls");
  const toggle = page.getByRole("button", { name: "Powiększ podział" });
  await toggle.click();
  await expect(panel.locator("output")).toContainText("Ł | ą");
  await expect(panel.getByText("Poprzednia")).toBeDisabled();
  await panel.getByText("Następna").click();
  await expect(panel.locator("output")).toContainText("ą | k");
  await expect(row).toHaveAttribute("aria-valuetext", /ą \| k/);
  const x = Number(await row.getAttribute("aria-valuenow"));
  await panel.getByText("W prawo").click();
  await expect(row).toHaveAttribute("aria-valuenow", String(x + 1));
  await page.click("#undoLines");
  await expect(row).toHaveAttribute("aria-valuenow", String(x));
  await expect(panel.locator("output")).toContainText("ą | k");
  await page.click("#redoLines");
  await panel.getByText("W lewo").click();
  await expect(row).toHaveAttribute("aria-valuenow", String(x));
  await row.press("ArrowDown");
  await expect(panel.locator("output")).toContainText("k | a");
  await expect
    .poll(() => page.locator("#lines .strip").evaluate((e) => e.scrollLeft))
    .toBeGreaterThan(0);
  expect(
    await page
      .locator("#samples")
      .evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(1);
  await toggle.click();
  await expect(panel).toBeHidden();
  await input.fill("m");
  await expect(toggle).toBeHidden();
  await expect(row).toHaveAttribute("role", "img");
  expect(await row.getAttribute("aria-valuenow")).toBeNull();
  await input.fill("ma");
  await expect(row).toHaveAttribute("role", "slider");
  await expect(row).toHaveAttribute("aria-valuetext", /m \| a/);
});

test("the editable starter project opens with sixteen blank Polish slots", async ({
  page,
}) => {
  await start(page);
  page.on("dialog", (d) => d.accept());
  await page.click("#project");
  await page.setInputFiles("#open", "examples/Start.pismak");
  await expect(page.locator("#manage")).not.toBeVisible();
  await page.click("#project");
  const saved = JSON.parse(await download(page, "#backup"));
  expect(saved).toMatchObject({
    id: JSON.parse(readFileSync("examples/Start.pismak", "utf8")).id,
    count: 16,
    ink: {},
    options: {
      author: "",
      size: "A4",
      custom: "Zażółćgęśląjźń!?",
      marks: "drops",
      squares: true,
      shadows: true,
      appendCopy: true,
    },
  });
  expect(Object.keys(saved.ink)).toHaveLength(0);
});
