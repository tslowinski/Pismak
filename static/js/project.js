import {
  layouts,
  sizes,
  MIN_CELLS,
  MAX_CELLS,
  scanGeometry,
  validPaper,
} from "../../app/templates/sheet";
import { languages, sets, scripts } from "@pismak/catalog";
export const id = () =>
  crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
export const langs = Object.keys(languages);
export const categories = [
  "upper",
  "lower",
  "digits",
  "punctuation",
  ...Object.keys(sets).filter((k) => !["digits", "punctuation"].includes(k)),
];
export const defaults = {
  margin: "7",
  cellMm: "0",
  variants: "1",
  line: "0.15",
  level: "#d4d7df",
  land: false,
  left: false,
  guides: true,
  squares: false,
  shadows: false,
  marks: "none",
  appendCopy: true,
  eco: false,
  order: false,
  separate: false,
  custom: "",
  name: "Pismak",
  author: "",
  version: "1.000",
  license: "",
  copyright: "",
  spacing: "55",
  space: "330",
  weight: "0",
  smoothing: "0",
  slant: "0",
  normalize: true,
  kern: true,
  defaultForm: "auto",
  join: false,
};
export function fresh(preset) {
  const p = {
    schema: 2,
    id: id(),
    options: {
      ...defaults,
      size: "A4",
      squares: true,
      shadows: true,
      marks: "dots",
    },
    languages: ["pl"],
    groups: categories.slice(0, 3),
    excluded: [],
    sheetVersion: 6,
    count: MAX_CELLS,
    ink: {},
    imported: [],
  };
  if (preset === "art") {
    p.count = 6;
    p.options.join = true;
  }
  if (preset === "child") {
    p.count = 12;
    p.options.normalize = false;
  }
  if (preset === "family") {
    p.count = MAX_CELLS;
    p.options.variants = "3";
  }
  if (preset === "icons") {
    p.count = 12;
    p.groups = ["symbols", "arrows"];
  }
  return p;
}
export const key = ([c, v]) => JSON.stringify([c, v]);
export const valid = (s) =>
  typeof s === "string" && /^(?:ffi|ffl|fi|fl|ff|[^\p{C}\s])$/u.test(s);
// Projects retain review hints, never source crops, OCR words or file names.
const reviewHints = [
  "touchingInk",
  "checkDot",
  "checkMarks",
  "weakInk",
  "weakRead",
  "fromModel",
  "manyContours",
  "paleInk",
];
export const MAX_PAIRS = 256;
export const metricLimits = {
  rise: [-200, 200],
  lsb: [-80, 180],
  rsb: [-80, 180],
};
export function storedGlyph(g) {
  const glyph = { paths: g.paths };
  if (g.metrics !== undefined) {
    const m = g.metrics;
    if (!m || typeof m !== "object" || Array.isArray(m)) throw Error("badfile");
    const metrics = {};
    for (const [k, n] of Object.entries(m)) {
      if (!Object.hasOwn(metricLimits, k)) throw Error("badfile");
      const [min, max] = metricLimits[k];
      if (!Number.isInteger(n) || n < min || n > max) throw Error("badfile");
      if (n) metrics[k] = n;
    }
    if (Object.keys(metrics).length) glyph.metrics = metrics;
  }
  if (typeof g.warn === "boolean") glyph.warn = g.warn;
  if (g.warn && Array.isArray(g.reasons)) {
    const reasons = reviewHints.filter((hint) => g.reasons.includes(hint));
    if (reasons.length) glyph.reasons = reasons;
  }
  return glyph;
}
export function validate(data) {
  if (
    data.schema !== 2 ||
    typeof data.id !== "string" ||
    !Array.isArray(data.imported) ||
    data.imported.length > 8000 ||
    Object.keys(data.ink).length > 8000 ||
    !/^[a-z0-9-]{1,16}$/i.test(data.id) ||
    !Number.isInteger(+data.count) ||
    !Object.hasOwn(sizes, data.options.size)
  )
    throw Error("badfile");
  const p = fresh();
  Object.assign(p.options, defaults);
  if (data.kerning !== undefined) {
    const pairs = data.kerning;
    if (
      !pairs ||
      typeof pairs !== "object" ||
      Array.isArray(pairs) ||
      Object.keys(pairs).length > MAX_PAIRS
    )
      throw Error("badfile");
    for (const [pair, n] of Object.entries(pairs)) {
      if (
        [...pair].length !== 2 ||
        ![...pair].every(valid) ||
        !Number.isInteger(n) ||
        n < -150 ||
        n > 200
      )
        throw Error("badfile");
      p.kerning ??= {};
      p.kerning[pair] = n;
    }
  }
  p.id = data.id;
  p.count = +data.count;
  if (typeof data.profile === "string" && data.profile.length <= 16)
    p.profile = data.profile;
  for (const [k, v] of Object.entries(defaults)) {
    const raw = data.options[k];
    if (typeof v === typeof raw && String(raw).length <= 800)
      p.options[k] = raw;
  }
  if (!validPaper(+p.options.margin, +p.options.cellMm)) throw Error("badfile");
  if (data.sheetVersion === 6) {
    if (p.count < MIN_CELLS || p.count > MAX_CELLS) throw Error("badfile");
  } else {
    if (
      data.sheetVersion !== undefined ||
      (!+p.options.cellMm && !Object.hasOwn(layouts, p.count)) ||
      scanGeometry({ ...p.options, size: data.options.size, count: p.count })
        .count !== p.count
    )
      throw Error("badfile");
    p.count = Math.min(MAX_CELLS, p.count);
    delete p.profile;
  }
  for (const [k, min, max] of [
    ["variants", 1, 5],
    ["line", 0.1, 0.4],
    ["spacing", 0, 180],
    ["space", 100, 800],
    ["weight", -2, 5],
    ["smoothing", 0, 100],
    ["slant", -40, 40],
  ]) {
    const n = Number(p.options[k]);
    if (!Number.isFinite(n) || n < min || n > max) throw Error("badfile");
    if (k !== "line" && !/^-?\d+$/u.test(p.options[k])) throw Error("badfile");
  }
  if (
    !["none", "dots", "drops"].includes(p.options.marks) ||
    !["#d4d7df", "#b6bbc3"].includes(p.options.level) ||
    !/^(?:auto|[1-5])$/.test(p.options.defaultForm) ||
    !/^[1-5]$/.test(p.options.variants)
  )
    throw Error("badfile");
  p.languages = [...new Set(data.languages.filter((k) => langs.includes(k)))];
  p.groups = categories.filter((k) => data.groups.includes(k));
  p.excluded = data.excluded.filter(valid);
  const included = new Set(data.imported);
  for (const k of new Set([...included, ...Object.keys(data.ink)])) {
    const item = JSON.parse(k);
    if (
      !Array.isArray(item) ||
      !valid(item[0]) ||
      !Number.isInteger(item[1]) ||
      item[1] < 0 ||
      item[1] > 4 ||
      key(item) !== k
    )
      throw Error("badfile");
    if (included.has(k)) p.imported.push(k);
    const g = data.ink[k];
    if (!g) continue;
    if (
      !g.paths.length ||
      g.paths.flat().length > 14000 ||
      !g.paths.every(
        (path) =>
          path.length >= 3 &&
          path.every(
            (pt) =>
              pt.length === 2 &&
              pt.every((n) => Number.isInteger(n) && n >= 0 && n <= 240),
          ),
      )
    )
      throw Error("badfile");
    p.ink[k] = storedGlyph(g);
  }
  return p;
}
// Copy active slots only. Never reactivate an excluded character or
// overwrite hidden work from the target. No source project metadata is copied.
// Dodajemy tylko aktywne wzory. Zachowujemy wykluczenia i ukryte warianty.
export function fillGaps(target, source) {
  const active = new Set(list(target).items.map(key));
  const excluded = new Set(target.excluded);
  const imported = new Set(target.imported);
  const ink = { ...target.ink };
  let added = 0,
    skipped = 0;
  for (const item of list(source).items) {
    const k = key(item);
    const glyph = source.ink[k];
    if (!glyph) continue;
    if (ink[k] || excluded.has(item[0])) {
      skipped++;
      continue;
    }
    ink[k] = glyph;
    if (!active.has(k)) imported.add(k);
    added++;
  }
  const next = { ...target, ink, imported: [...imported] };
  if (
    Object.keys(ink).length > 8000 ||
    imported.size > 8000 ||
    (added && new Blob([JSON.stringify(next)]).size > libraryLimit)
  )
    throw Error("limit");
  return { next, added, skipped };
}
export function list(p) {
  let upper = [],
    lower = [],
    paired = [];
  for (const code of p.languages) {
    const { script, letters } = languages[code];
    const chars = [...new Set(letters.replace("+", scripts[script]))];
    const cmp = new Intl.Collator(code);
    chars.sort(cmp.compare);
    for (const c of chars) {
      const cap = c === "ß" ? "ẞ" : c.toLocaleUpperCase(code);
      if (p.groups.includes("upper") && valid(cap)) {
        upper.push(cap);
        paired.push(cap);
      }
      if (p.groups.includes("lower")) {
        lower.push(c);
        paired.push(c);
      }
    }
  }
  const groups = [
    ...(p.options.order || p.options.separate ? [upper, lower] : [paired]),
    ...p.groups.filter((g) => sets[g]).map((g) => [...sets[g]]),
    [...p.options.custom.normalize("NFC")].filter(valid),
  ];
  const all = [
    ...new Set([...groups.flat(), ...p.imported.map((k) => JSON.parse(k)[0])]),
  ];
  const seen = new Set(p.excluded);
  const parts = groups.map((group) => {
    const entries = [];
    for (const c of group)
      if (!seen.has(c)) {
        seen.add(c);
        for (let v = 0; v < +p.options.variants; v++) entries.push([c, v]);
      }
    return entries;
  });
  const chosen = new Set(parts.flat().map(key));
  parts.push(
    p.imported
      .filter((k) => !chosen.has(k) && !p.excluded.includes(JSON.parse(k)[0]))
      .map((k) => JSON.parse(k)),
  );
  const items = parts.flat();
  const sections = p.options.separate ? parts : [items];
  return {
    all,
    items,
    lengths: sections.map((section) => section.length),
    pages: paginate(sections, p.count),
  };
}
// A calibration scan should only contain slots from the selected project.
// Arkusz próbny nie może dopisywać znaków spoza wybranego zestawu.
export function calibration(items, count) {
  const limit = Math.min(count, 6);
  const chosen = new Set();
  const letters = new Set();
  const pick = (test) => {
    if (chosen.size >= limit) return;
    const slot = items.find(([ch]) => !letters.has(ch) && test(ch));
    if (slot) {
      chosen.add(slot);
      letters.add(slot[0]);
    }
  };
  const marked = (ch) =>
    /\p{M}/u.test(ch.normalize("NFD")) || /[łŁøØđĐ]/u.test(ch);
  pick((ch) => /^\p{Lu}$/u.test(ch) && !marked(ch));
  pick((ch) => /^\p{Ll}$/u.test(ch) && !marked(ch));
  pick((ch) => /^\p{Lu}$/u.test(ch) && marked(ch));
  pick((ch) => /^\p{Ll}$/u.test(ch) && marked(ch));
  pick((ch) => /^[ijіјżŻİ!?;:]$/u.test(ch));
  pick((ch) => /^[gjpqyуфрцщдβγζημξρφχψ]$/u.test(ch));
  for (const item of items) {
    if (chosen.size >= limit) break;
    if (!letters.has(item[0])) {
      chosen.add(item);
      letters.add(item[0]);
    }
  }
  for (const item of items) {
    if (chosen.size >= limit) break;
    chosen.add(item);
  }
  return [...chosen];
}
export function paginate(parts, count) {
  if (!Number.isInteger(count) || count < MIN_CELLS || count > MAX_CELLS)
    throw Error("badfile");
  const pages = [];
  for (const group of parts) {
    const total = Math.ceil(group.length / count);
    let offset = 0;
    for (let i = 0; i < total; i++) {
      const remaining = group.length - offset;
      // Leave four entries per later page wherever possible. Never duplicate a glyph.
      const take = Math.min(
        count,
        Math.max(MIN_CELLS, remaining - (total - i - 1) * MIN_CELLS),
      );
      pages.push(group.slice(offset, offset + take));
      offset += take;
    }
  }
  return pages;
}
let db;
function databaseConnection() {
  return (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("pismak", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("projects");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
async function transaction(mode, action) {
  const database = await databaseConnection();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("projects", mode);
    const result = action(tx.objectStore("projects"));
    tx.oncomplete = () => resolve(result.result);
    tx.onabort = () => reject(tx.error);
  });
}
const load = (id) => transaction("readonly", (store) => store.get(id));
let base, revision, conflict;
export async function storage() {
  base = await load("current");
  revision = base?.revision;
  return base;
}

// Compare and write within a single transaction, including legacy records.
export async function saveProject(project, archiveOriginal = false) {
  const next = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  await transaction("readwrite", (store) => {
    const read = store.get("current");
    read.onsuccess = () => {
      const current = read.result;
      if (
        !conflict &&
        (revision
          ? current?.revision !== revision
          : JSON.stringify(current) !== JSON.stringify(base))
      ) {
        conflict = "copy-" + Date.now() + "-" + next;
      }
      if (archiveOriginal && !conflict) {
        store.add(current, "copy-" + Date.now() + "-" + next);
      }
      store.put({ ...project, revision: next }, conflict || "current");
    };
    return read;
  });
  revision = next;
  base = undefined;
  return !conflict;
}
export function recoveryKeys() {
  return transaction("readonly", (store) =>
    store.getAllKeys(IDBKeyRange.bound("copy-", "copy-~")),
  );
}
export async function recovery(id, remove = false) {
  if (!id.startsWith("copy-")) throw Error("badfile");
  if (remove) return transaction("readwrite", (store) => store.delete(id));
  return load(id);
}
// Keep lightweight index records separate so opening the project dialog
// never deserializes every outline. Both records commit or roll back together.
export function savedProjects() {
  return transaction("readonly", (store) =>
    store.getAll(IDBKeyRange.bound("shelf-", "shelf-~")),
  );
}
export function keepProject(name, p) {
  const created = Date.now();
  const id =
    created +
    "-" +
    Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const entry = {
    id,
    created,
    name: name.trim().slice(0, 64) || p.options.name.trim() || "Pismak",
    glyphs: Object.keys(p.ink).length,
  };
  const data = structuredClone(p);
  return transaction("readwrite", (store) => {
    store.add(data, "saved-" + id);
    return store.add(entry, "shelf-" + id);
  });
}
export async function savedProject(id, remove = false) {
  if (!/^\d+(?:-\d+){4}$/.test(id)) throw Error("badfile");
  if (remove)
    return transaction("readwrite", (store) => {
      store.delete("saved-" + id);
      return store.delete("shelf-" + id);
    });
  const saved = await load("saved-" + id);
  if (!saved) throw Error("missingCopy");
  return saved;
}
// A library backup contains named snapshots only. No automatic recovery
// records, active tab revisions, OCR drafts or source scans.
const libraryLimit = 64 * 1024 * 1024;
export async function packLibrary() {
  const index = await savedProjects();
  if (!index.length) throw Error("noSaved");
  const parts = ['{"pismakLibrary":1,"copies":['];
  let size = parts[0].length + 2;
  for (const { id, name } of index) {
    const project = await savedProject(id);
    const part = new Blob([
      parts.length === 1 ? "" : ",",
      JSON.stringify({ id, name, project }),
    ]);
    size += part.size;
    if (size > libraryLimit) throw Error("libraryLimit");
    parts.push(part);
  }
  return new Blob([...parts, "]}"], { type: "application/json" });
}

export async function readLibrary(file) {
  if (file.size > libraryLimit) throw Error("libraryLimit");
  const data = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()),
  );
  if (
    data?.pismakLibrary !== 1 ||
    !Array.isArray(data.copies) ||
    !data.copies.length
  )
    throw Error("badfile");
  const unique = new Set();
  return data.copies.map(({ id, name, project }) => {
    if (
      typeof id !== "string" ||
      !/^\d{13}(?:-\d{1,10}){4}$/.test(id) ||
      unique.has(id) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 64
    )
      throw Error("badfile");
    unique.add(id);
    const created = Number(id.split("-")[0]);
    if (!Number.isFinite(new Date(created).getTime())) throw Error("badfile");
    const validated = validate(project);
    return {
      entry: { id, name, created, glyphs: Object.keys(validated.ink).length },
      project: validated,
    };
  });
}

// Read existing IDs and append new snapshots within a single transaction.
// Jedna transakcja dla indeksu i rysunków. Nie zastępuj kopii ani bieżącej pracy.
export function restoreLibrary(copies) {
  return transaction("readwrite", (store) => {
    const report = { result: 0 };
    const keys = store.getAllKeys(IDBKeyRange.bound("shelf-", "shelf-~"));
    keys.onsuccess = () => {
      const present = new Set(keys.result);
      for (const { entry, project } of copies) {
        if (present.has("shelf-" + entry.id)) continue;
        store.add(project, "saved-" + entry.id);
        store.add(entry, "shelf-" + entry.id);
        report.result++;
      }
    };
    return report;
  });
}
// Keep the original five flag positions for earlier QR codes.
const sheetFlags = [
  "order",
  "separate",
  "left",
  "guides",
  "eco",
  "squares",
  "shadows",
];
export function settings(p) {
  const mask = categories.reduce(
    (n, k, i) => (p.groups.includes(k) ? n + (1 << i) : n),
    0,
  );
  const flags = sheetFlags.reduce(
    (n, k, i) => (p.options[k] ? n + (1 << i) : n),
    0,
  );
  const compact = [
    p.languages.join(""),
    mask,
    flags |
      (p.options.appendCopy ? 512 : 0) |
      (p.options.marks === "dots"
        ? 128
        : p.options.marks === "drops"
          ? 256
          : 0),
    +p.options.variants,
    p.options.custom,
    p.excluded,
  ];
  return !p.imported.length && JSON.stringify(compact).length <= 96
    ? compact
    : null;
}
export function fromSheet(s) {
  const next = fresh();
  Object.assign(next.options, defaults);
  next.id = s.id;
  if (!s.current) delete next.sheetVersion;
  next.options.size = s.size;
  next.options.land = s.land;
  next.options.margin = String(s.margin ?? 7);
  next.options.cellMm = String(s.cellMm ?? 0);
  next.count = s.count;
  next.groups = [];
  if (s.settings) {
    const [codes, mask, flags, v, custom, excluded] = s.settings;
    next.languages = codes.match(/../g) || [];
    next.groups = categories.filter((k, i) => mask & (1 << i));
    next.options.variants = String(v);
    next.options.custom = custom;
    next.excluded = excluded;
    next.options.appendCopy = !!(flags & 512);
    next.options.marks = flags & 128 ? "dots" : flags & 256 ? "drops" : "none";
    sheetFlags.forEach((k, i) => (next.options[k] = !!(flags & (1 << i))));
  }
  return validate(next);
}
