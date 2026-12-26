import { inspect } from "../../app/processing/writing";
import { version } from "../../package.json";

// Use the real recognition path, including thresholding, but no user images.
// Testuj ten sam tor odczytu na sztucznym obrazie bez dostępu do skanów.
async function digits() {
  const page = document.createElement("canvas");
  page.width = 600;
  page.height = 450;
  const d = page.getContext("2d");
  d.fillStyle = "white";
  d.fillRect(0, 0, page.width, page.height);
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
  const lines = await inspect(page, "digits", true);
  return (
    lines.length === 1 && lines[0].words.map((w) => w.text).join("") === "017"
  );
}

export function diagnostics($, t, download, offline) {
  const button = $("runChecks"),
    save = $("saveChecks"),
    preview = $("checkReport");
  button.onclick = async () => {
    button.disabled = true;
    save.hidden = true;
    // Allow only fixed labels and boolean results into the downloadable report.
    // Pomijamy m.in. komunikaty wyjątków, adres strony i dane przeglądarki.
    const lines = ["Pismak " + version];
    const checks = [
      [
        "WebAssembly",
        () =>
          WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
      ],
      ["Web Workers", () => typeof Worker === "function"],
      ["IndexedDB", () => Boolean(window.indexedDB)],
      ["FontFace", () => typeof FontFace === "function"],
      [t("checkDigits"), digits],
    ];
    try {
      for (const [name, check] of checks) {
        let ok = false;
        try {
          ok = await check();
        } catch {}
        lines.push(name + " · " + t(ok ? "checkYes" : "checkNo"));
      }
      lines.push("Offline · " + t(offline()));
      const report = lines.join("\n");
      preview.textContent = report;
      save.onclick = () =>
        download(
          report,
          "Pismak-" + version + "-beta.txt",
          "text/plain;charset=utf-8",
        );
      save.hidden = false;
    } finally {
      button.disabled = false;
    }
  };
}
