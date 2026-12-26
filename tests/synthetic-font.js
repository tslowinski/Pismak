// Local, synthetic outlines only. Test the shipping worker and the browser's
// font loader together, including the TTF-to-webfont path used by ZIP export.
import { fresh, list, langs } from "../static/js/project";
import { prepare } from "../static/js/draw";
import { trace } from "../app/processing/vector";
import { canvas } from "../app/templates/sheet";

const profiles = {
  regular: {},
  tilt: { normalize: false, slant: "40", spacing: "0", weight: "2" },
  joined: { join: true, smoothing: "45", slant: "15", variants: "2" },
  multi: { smoothing: "100", variants: "5", spacing: "30", slant: "-10" },
  adjusted: { smoothing: "55", slant: "-25", weight: "1", variants: "2" },
};
window.matrix = {
  languages: [...langs, "all"],
  profiles: Object.keys(profiles),
};
const worker = new Worker("/font.js", { type: "module" });
function build(payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("timeout")), 90000);
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) reject(Error(data.error));
      else resolve(data.out);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      reject(Error(e.message));
    };
    worker.postMessage(payload);
  });
}
window.fontCase = async (code, profile) => {
  const p = fresh();
  p.languages = code === "all" ? langs : [code];
  p.groups.push("punctuation", "ligatures");
  const options = Object.assign(p.options, profiles[profile]);
  const tile = canvas(240),
    d = tile.getContext("2d", { willReadFrequently: true });
  const entries = [];
  for (const [char, v] of list(p).items) {
    d.clearRect(0, 0, 240, 240);
    d.save();
    d.font = "150px Sheet";
    d.textAlign = "center";
    d.translate(120, profile === "tilt" ? 201 : 185);
    if (profile === "tilt") d.scale(1.05, 1.32);
    if (v) d.transform(1, 0, v * 0.019, 1 - v * 0.012, 0, 0);
    d.fillText(char, 0, 0, 204);
    d.restore();
    const g = { paths: trace(tile) };
    if (!g.paths.length) throw Error("empty source " + char);
    if (profile === "adjusted")
      g.metrics = {
        lsb: v ? 180 : -80,
        rsb: v ? -80 : 180,
        rise: v ? -200 : 200,
      };
    entries.push([char, v, g]);
  }
  const { glyphs } = prepare(entries, options);
  for (const { char, paths } of glyphs) {
    for (const path of paths) {
      const ys = path.map(([, y]) => y);
      if (
        Math.min(...ys) < -450 ||
        Math.max(...ys) > 1100 ||
        new Set(ys).size < 2
      )
        throw Error("invalid contour " + char);
    }
  }
  const kerning =
    profile === "adjusted"
      ? { AV: 0, Ąą: -80, Łż: 100, АБ: -55, ab: 140, "01": -80 }
      : {};
  const stats = {
    code,
    profile,
    total: glyphs.length,
    bytes: {},
    ms: {},
    maxWidthDiff: 0,
  };
  const presentation = { fi: "ﬁ", fl: "ﬂ", ff: "ﬀ", ffi: "ﬃ", ffl: "ﬄ" };
  const widths = new Map();
  let source;
  for (const format of ["ttf", "otf", "woff", "woff2"]) {
    const start = performance.now();
    const bytes = await build(
      format.startsWith("woff")
        ? { source, format }
        : { glyphs, options, format, kerning },
    );
    if (format === "ttf") source = bytes;
    const face = await new FontFace("verify", bytes).load();
    document.fonts.add(face);
    try {
      d.font = "96px verify";
      for (const [ch, v] of entries) {
        if (v) continue;
        const m = d.measureText(presentation[ch] ?? ch);
        if (
          !m.width ||
          m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= 0
        )
          throw Error("invisible " + ch);
        if (format === "ttf") widths.set(ch, m.width);
        const delta = Math.abs(m.width - widths.get(ch));
        // CFF rasterization can round advances differently at this pixel size.
        if (delta > (format === "otf" ? 2 : 0.1))
          throw Error("advance " + ch + " " + format + " " + delta);
        stats.maxWidthDiff = Math.max(stats.maxWidthDiff, delta);
      }
      stats.bytes[format] = bytes.length;
      stats.ms[format] = Math.round(performance.now() - start);
    } finally {
      document.fonts.delete(face);
    }
  }
  return stats;
};
