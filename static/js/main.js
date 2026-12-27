import { languages } from "@pismak/catalog";
import { matcher, usable } from "../../app/processing/personal";
import { download } from "./download";
import { notebook } from "./notebook";
import { diagnostics } from "./diagnostics";
import { webExample } from "./web";
import { baseGlyph } from "./base";
import { projectLibrary } from "./library";
import { pairEditor } from "./pairs";
import { inspect, inspectExercise } from "../../app/processing/writing";
import { reviewWriting } from "./samples";
import example from "../../examples/demo.json";
import { zipSync } from "fflate";
import {
  geometry,
  capacities,
  printSheets,
  MAX_CELLS,
  draw,
  sheetPDF,
  copyPages,
  specimen,
  canvas,
} from "../../app/templates/sheet";
import { readFiles } from "../../app/processing/input";
import { trace } from "../../app/processing/vector";
import { paint, prepare, editor, showCrop } from "./draw";
import {
  langs,
  categories,
  calibration,
  defaults,
  key,
  list,
  paginate,
  fresh,
  storage,
  saveProject,
  storedGlyph,
  recoveryKeys,
  recovery,
  validate,
  valid,
  settings,
  fromSheet,
  fillGaps,
} from "./project";
import en from "../../locales/en.json";
import pl from "../../locales/pl.json";
const $ = (id) => document.getElementById(id);
const all = (q) => [...document.querySelectorAll(q)];
const icons = {
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.2",
  eye: "M2 12Q12 -4 22 12Q12 28 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  down: "M6 9l6 6 6-6",
  left: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  right: "M4 12h16m-6-6 6 6-6 6",
  file: "M6 2h8l5 5v15H5V2h1M14 2v6h5M9 12h6M9 16h6",
  expand: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6",
  upload: "M12 15V3m-5 5 5-5 5 5M4 15v6h16v-6",
};
all("[data-icon]").forEach(
  (s) =>
    (s.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[s.dataset.icon] +
      '"/></svg>'),
);
const ui = document.documentElement.lang,
  t = (k) => (ui === "pl" ? pl : en)[k] || "",
  display = new Intl.DisplayNames(ui, { type: "language" });
let scans = [],
  showOriginal = true;
let p = fresh(),
  items = [],
  pages = [],
  sectionLengths = [],
  allChars = [],
  page = 0,
  files = [],
  previous,
  worker,
  active = 0,
  version = 0,
  previewVersion = -1;
let blocked = false,
  queue = Promise.resolve(),
  starting = true;
function storageMessage(code) {
  $("storageMessage").textContent = t(code);
  $("storageNotice").hidden = false;
}
try {
  const stored = await storage();
  if (stored !== undefined) {
    try {
      p = validate(stored);
    } catch {
      blocked = true;
      storageMessage("damaged");
      $("rawBackup").hidden = $("resumeSave").hidden = false;
      $("resumeSave").onclick = run(async () => {
        if (!confirm(t("archiveOriginal"))) return;
        const current = await saveProject(p, true);
        blocked = false;
        $("rawBackup").hidden = $("resumeSave").hidden = true;
        $("rawBackup").onclick = $("resumeSave").onclick = null;
        if (current) $("storageNotice").hidden = true;
        else storageMessage("conflict");
      });
      $("rawBackup").onclick = () =>
        download(JSON.stringify(stored), "recovery.pismak", "application/json");
    }
  }
} catch {
  blocked = true;
  storageMessage("dbError");
}
function notify(code) {
  $("alert").textContent = t(code) || t("failed");
  $("alert").hidden = false;
}
$("alert").onclick = () => ($("alert").hidden = true);
// Keep at most one write in flight and one queued. Snapshot when the
// transaction can start so rapid changes do not retain entire old projects.
// Podczas zapisu czeka tylko najnowszy stan, bez kopii po każdym ruchu suwaka.
let saveQueued = false;
function persist() {
  if (starting || blocked) return Promise.resolve(false);
  if (saveQueued) return queue;
  saveQueued = true;
  queue = queue
    .then(async () => {
      saveQueued = false;
      const current = await saveProject(structuredClone(p));
      if (!current) storageMessage("conflict");
      else $("storageNotice").hidden = true;
      return current;
    })
    .catch(() => {
      storageMessage("quota");
      return false;
    });
  return queue;
}
async function copies() {
  const target = $("copies");
  target.replaceChildren();
  try {
    await queue;
    for (const id of await recoveryKeys()) {
      const label = new Date(Number(id.split("-")[1])).toLocaleString(ui);
      const row = document.createElement("div");
      row.append(
        button(t("recoverCopy") + " " + label, async () => {
          const data = await recovery(id);
          if (data)
            download(JSON.stringify(data), id + ".pismak", "application/json");
        }),
        button(t("remove"), async () => {
          if (confirm(t("deleteCopy"))) {
            await recovery(id, true);
            row.remove();
          }
        }),
      );
      target.append(row);
    }
  } catch {
    storageMessage("dbError");
  }
}
const progress = async (i, n) => {
  const bar = document.querySelector("#busy progress");
  if (n) {
    bar.max = n;
    bar.value = i;
  } else bar.removeAttribute("value");
  $("operation").textContent = t("loading") + "… " + (i || "");
  await new Promise((resolve) => setTimeout(resolve, 10));
};
function run(action) {
  return async () => {
    $("alert").hidden = true;
    $("busy").showModal();
    try {
      await progress();
      await action();
    } catch (e) {
      if (e.message !== "fontStopped") console.error(e);
      notify(e.message);
    } finally {
      $("busy").close();
    }
  };
}
$("busy").oncancel = (e) => {
  e.preventDefault();
  if (!$("cancelFont").hidden) $("cancelFont").click();
  else if (!$("cancelScan").hidden) $("cancelScan").click();
};
function button(text, fn) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  return b;
}
function checkbox(parent, k, label, kind, hint) {
  const l = document.createElement("label"),
    c = document.createElement("input");
  c.type = "checkbox";
  c.value = k;
  c.className = kind;
  l.append(c, document.createTextNode(label));
  if (hint) {
    const sm = document.createElement("small");
    sm.textContent = hint;
    l.append(sm);
  }
  $(parent).append(l);
  c.onchange = () => {
    const selected = all("." + kind + ":checked").map((el) => el.value);
    // The first selected language supplies the handwriting passage. Keep
    // this order even when the interface language changes the sort order.
    p[kind] =
      kind === "languages"
        ? [
            ...new Set([
              ...p.languages.filter((k) => selected.includes(k)),
              ...selected,
            ]),
          ]
        : selected;
    update();
  };
  return l;
}
function foldLanguage(text) {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ł", "l")
    .replaceAll("ø", "o")
    .replaceAll("đ", "d")
    .replaceAll("ß", "ss");
}
const otherNames = new Intl.DisplayNames(ui === "pl" ? "en" : "pl", {
  type: "language",
});
const languageRows = [];
for (const k of [
  "pl",
  ...langs
    .filter((c) => c !== "pl")
    .sort((a, b) => display.of(a).localeCompare(display.of(b), ui)),
]) {
  const local = languages[k].native;
  const title = display.of(k);
  const label = checkbox(
    "choices",
    k,
    title,
    "languages",
    local.toLowerCase() === title.toLowerCase() ? k : local + " · " + k,
  );
  label.querySelector("small").lang = k;
  languageRows.push({
    label,
    code: k,
    names: [title, local, otherNames.of(k)].map(foldLanguage),
  });
}
categories.forEach((g, i) =>
  checkbox(
    i < 4 ? "types" : "extras",
    g,
    t(g),
    "groups",
    ["A–Z", "a–z", "0–9", "! ? ."][i],
  ),
);
const presets = {
  learn: 4,
  calligraphy: 6,
  large: 8,
  standard: 12,
  economy: 14,
  maximum: MAX_CELLS,
};
for (let n = 7; n <= 20; n++) $("margin").add(new Option(String(n), String(n)));
$("cellMm").add(new Option(t("manualGrid"), "0"));
for (let n = 10; n <= 35; n += 0.5)
  $("cellMm").add(new Option(n.toLocaleString(ui), String(n)));
function manualGrid(count) {
  if (!+p.options.cellMm) $("paperProfile").value = "manual";
  p.count = count;
  update();
}
for (const count of capacities())
  $("density").append(button(count, () => manualGrid(+count)));
$("paperProfile").onchange = () => {
  const custom = $("paperProfile").value === "custom";
  p.options.cellMm = $("cellMm").value = custom ? "20" : "0";
  update();
};
$("fit").onclick = () => {
  const candidates = [];
  for (const land of [false, true]) {
    const options = { ...p.options, land };
    const extra = copyPages(items, p.languages[0], options).length;
    const counts = +options.cellMm ? [p.count] : capacities(options);
    for (const count of counts) {
      const { side } = geometry({ ...options, count });
      candidates.push({
        land,
        count,
        side,
        length: sectionLengths.reduce(
          (sum, n) => sum + Math.ceil(n / count),
          extra,
        ),
      });
    }
  }
  candidates.sort(
    (a, b) =>
      a.length - b.length ||
      b.side - a.side ||
      b.count - a.count ||
      Number(a.land) - Number(b.land),
  );
  const choice = candidates[0];
  p.options.land = $("land").checked = choice.land;
  if (+p.options.cellMm) update();
  else manualGrid(choice.count);
};
$("select").onclick = () => {
  $("languages").hidden = !$("languages").hidden;
  $("select").setAttribute("aria-expanded", !$("languages").hidden);
  if (!$("languages").hidden) {
    $("search").value = "";
    $("search").oninput();
    $("languages").scrollTop = 0;
    $("search").focus();
  }
};
function hideMenu() {
  $("languages").hidden = true;
  $("select").setAttribute("aria-expanded", false);
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("#languages,#select")) hideMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("languages").hidden) $("select").focus();
    hideMenu();
    $("alert").hidden = true;
  }
});
$("search").oninput = () => {
  const q = foldLanguage($("search").value);
  const codeOnly = langs.includes(q);
  let count = 0;
  for (const { label, code, names } of languageRows) {
    label.hidden = codeOnly
      ? code !== q
      : !names.some((name) => name.includes(q));
    if (!label.hidden) count++;
  }
  $("noLanguages").hidden = !!count;
  $("languages").scrollTop = 0;
};
for (const k in defaults)
  $(k).oninput = () => {
    p.options[k] = typeof defaults[k] === "boolean" ? $(k).checked : $(k).value;
    if (active === 0) update();
    else {
      version++;
      persist();
      $("result").textContent = t("refreshNote");
    }
  };
function sync() {
  $("paperProfile").value = +p.options.cellMm
    ? "custom"
    : Object.hasOwn(presets, p.profile)
      ? p.profile
      : "manual";
  for (const k in defaults)
    $(k)[typeof defaults[k] === "boolean" ? "checked" : "value"] = p.options[k];
  for (const k of ["languages", "groups"])
    all("." + k).forEach((c) => (c.checked = p[k].includes(c.value)));
  update();
}
function update() {
  version++;
  const counts = capacities(p.options);
  const custom = +p.options.cellMm > 0;
  if (!custom && $("paperProfile").value === "custom")
    $("paperProfile").value = "manual";
  p.profile = $("paperProfile").value;
  const target = presets[p.profile];
  if (target) p.count = counts.filter((n) => n <= target).at(-1);
  else if (!counts.includes(p.count)) p.count = counts.at(-1);
  $("mmField").hidden = !custom;

  const data = list(p);
  items = data.items;
  pages = data.pages.concat(copyPages(items, p.languages[0], p.options));
  sectionLengths = data.lengths;
  if ($("pid").textContent !== p.id || pages.length < 2) {
    page = 0;
    $("pageRange").value = "";
  }
  if (
    $("page").options.length !== pages.length ||
    $("page").dataset.grids !== String(data.pages.length)
  ) {
    $("page").dataset.grids = String(data.pages.length);
    $("page").replaceChildren(
      ...pages.map(
        (_, i) =>
          new Option(
            t(pages[i].lines ? "copyTitle" : "page") +
              " " +
              (i + 1) +
              " / " +
              pages.length,
            i,
          ),
      ),
    );
  }
  $("page").disabled = pages.length < 2;
  $("rangeField").hidden = pages.length < 2;
  updateRange();
  allChars = data.all;
  page = Math.min(page, Math.max(0, pages.length - 1));
  $("pid").textContent = p.id;
  $("selected").textContent =
    p.languages.map((k) => display.of(k)).join(", ") || t("choose");
  if (p.languages[0] === "pl") {
    const f = document.createElement("i");
    f.className = "flag";
    $("selected").prepend(f);
  }
  all("#density button").forEach((b) => {
    b.hidden = !counts.includes(+b.textContent);
    b.classList.toggle("on", +b.textContent === p.count);
    b.setAttribute("aria-pressed", +b.textContent === p.count);
  });
  const { side } = geometry({ ...p.options, count: p.count });
  $("gridInfo").textContent = [
    p.options.land ? t("landscape") : t("portrait"),
    t("characters_per_page") + " " + p.count,
    side.toLocaleString(ui, { maximumFractionDigits: 2 }) + " mm",
    ...(side < 15 ? [t("smallCells")] : []),
  ].join(" · ");
  $("sheetNote").hidden = !!settings(p) && pages.length <= 20;
  $("stats").textContent =
    t("chars") +
    " " +
    items.length +
    " · " +
    t("pagesLabel") +
    " " +
    pages.length +
    " · " +
    p.options.size +
    " · " +
    side.toFixed(1) +
    " × " +
    side.toFixed(1) +
    " mm";
  render();
  persist();
}
function options() {
  return { ...p.options, id: p.id, count: p.count, ui, settings: settings(p) };
}
function render() {
  $("prev").disabled = !page;
  $("next").disabled = page >= pages.length - 1;
  $("one").disabled = $("calibrate").disabled = !items.length;
  $("calibrationSet").textContent = calibration(items, p.count)
    .map(([ch]) => ch)
    .join(" ");
  $("page").selectedIndex = pages.length ? page : -1;
  const c = draw(options(), pages[page] || [], page, pages.length, 5);
  $("paper").style.aspectRatio = c.width + "/" + c.height;
  $("paper").replaceChildren(c);
}
$("page").onchange = () => {
  page = $("page").selectedIndex;
  render();
};
$("prev").onclick = () => {
  page--;
  render();
};
$("next").onclick = () => {
  page++;
  render();
};
$("zoom").onclick = () => {
  $("large")
    .querySelector("div")
    .replaceChildren(draw(options(), pages[page] || [], page, pages.length, 6));
  $("large").showModal();
};
function picks() {
  $("picks").replaceChildren(
    ...allChars.map((c) => {
      const b = button(c, () => {
        if (p.excluded.includes(c))
          p.excluded = p.excluded.filter((x) => x !== c);
        else p.excluded.push(c);
        b.setAttribute("aria-pressed", !p.excluded.includes(c));
      });
      b.setAttribute("aria-pressed", !p.excluded.includes(c));
      return b;
    }),
  );
}
$("pick").onclick = () => {
  picks();
  $("chooser").showModal();
};
$("every").onclick = () => {
  p.excluded = [];
  picks();
};
$("none").onclick = () => {
  p.excluded = [...allChars];
  picks();
};
$("chooser").onclose = update;
document.querySelector(".closePick").onclick = () => $("chooser").close();
async function pdf(group, selection, o = options()) {
  if (!group.length) throw Error("empty");
  selection ??= group.map((_, i) => i);
  if (selection.length > 20) {
    const bundles = {};
    for (let start = 0; start < selection.length; start += 20) {
      const subset = selection.slice(start, start + 20);
      bundles["Pismak-" + (subset[0] + 1) + ".pdf"] = new Uint8Array(
        await sheetPDF(o, group, subset, (n) =>
          progress(start + n, selection.length),
        ),
      );
    }
    download(
      zipSync(bundles, { level: 0 }),
      "Pismak-" + p.id + ".zip",
      "application/zip",
    );
    return;
  }
  download(
    await sheetPDF(o, group, selection, progress),
    "Pismak-" + p.id + ".pdf",
    "application/pdf",
  );
}
function selectedPages() {
  const value = $("pageRange").value.trim();
  if (!value) return pages.map((_, i) => i);
  const selected = new Set();
  for (const part of value.split(",")) {
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim());
    if (!match) throw Error("badRange");
    const start = Number(match[1]),
      end = Number(match[2] ?? match[1]);
    if (start < 1 || end < start || end > pages.length) throw Error("badRange");
    for (let n = start; n <= end; n++) selected.add(n - 1);
  }
  return [...selected].sort((a, b) => a - b);
}
function updateRange() {
  let count;
  try {
    count = selectedPages().length;
  } catch {
    count = null;
  }
  $("rangeError").hidden = count !== null;
  $("pageRange").setAttribute("aria-invalid", String(count === null));
  $("print").disabled = $("download").disabled = !count;
  $("downloadLabel").textContent = t(
    count > 20 ? "downloadZip" : "download_pdf_template",
  );
}
$("pageRange").oninput = updateRange;
$("print").onclick = run(() =>
  printSheets(options(), pages, progress, selectedPages()),
);
$("download").onclick = run(() => pdf(pages, selectedPages()));
$("one").onclick = run(() => pdf(pages, [page]));
$("calibrate").onclick = run(() => pdf([calibration(items, p.count)]));
$("missing").onclick = run(() =>
  pdf(paginate([items.filter((c) => !p.ink[key(c)])], p.count)),
);
const refreshLibrary = projectLibrary($, t, ui, () => p, replace, download);
for (const [id, target] of Object.entries({
  help: "guide",
  project: "manage",
  privacy: "data",
  licenses: "terms",
}))
  $(id).onclick = () => {
    if (id === "project") {
      copies();
      refreshLibrary();
      $("undoProject").disabled = !previous;
    }
    $(target).showModal();
  };
all(".close").forEach((b) => {
  b.setAttribute("aria-label", t("close"));
  b.onclick = () => b.parentNode.close();
});
$("ui").value = ui;
$("ui").onchange = async () => {
  if (!canDiscardPages() || !(await persist())) {
    $("ui").value = ui;
    return;
  }
  location.href = $("ui").value === "en" ? "/en.html" : "/";
};
const theme = () =>
  (document.documentElement.dataset.theme =
    $("theme").value === "auto"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : $("theme").value);
// Blocked site storage must not prevent drawing or exporting a project.
// Blokada pamięci witryny nie może uniemożliwić rysowania ani eksportu.
try {
  const preferred = localStorage.getItem("theme");
  if (["auto", "light", "dark"].includes(preferred))
    $("theme").value = preferred;
} catch {
  $("theme").value = "auto";
}
$("theme").onchange = () => {
  theme();
  try {
    localStorage.setItem("theme", $("theme").value);
  } catch {
    // The chosen theme remains active in this tab.
  }
};
matchMedia("(prefers-color-scheme: dark)").onchange = theme;
theme();
function snapshot() {
  previous = structuredClone(p);
}
function clearScans() {
  scans = [];
  showOriginal = true;
  $("scanPage").replaceChildren();
  for (const grid of [$("scanGrid"), $("glyphs")]) {
    observers.get(grid)?.disconnect();
    observers.delete(grid);
    grid.replaceChildren();
  }
  $("raw").width = 120;
  $("scanView").hidden = true;
}
function replace(next, ask = false) {
  if (!canDiscardPages()) return false;
  if ((ask || Object.keys(p.ink).length) && !confirm(t("replace")))
    return false;
  previous = null;
  clearScans();
  p = next;
  files = [];
  setMode(false);
  fileList();
  if (face) document.fonts.delete(face);
  face = previewBytes = null;
  previewVersion = -1;
  available = new Set();
  showPairs([]);
  $("test").value = "";
  $("subset").checked = false;
  $("save").disabled = false;
  $("findGlyph").value = "";
  $("outsideChars").textContent = $("textGaps").textContent = "";
  $("proof").open = false;
  $("proofGrid").replaceChildren();
  proofPage = 0;
  $("manage").close();
  $("filter").value = "all";
  $("alert").hidden = true;
  sync();
  step(0);
  return true;
}
$("undoProject").onclick = () => {
  if (previous) {
    [previous, p] = [p, previous];
    clearScans();
    $("filter").value = "all";
    sync();
    $("manage").close();
    step(2);
  }
};
$("reset").onclick = () => replace(fresh($("preset").value));
$("emergencyBackup").onclick = $("backup").onclick = () =>
  download(JSON.stringify(p), p.id + ".pismak", "application/json");
$("open").onchange = $("mergeFile").onchange = async (e) => {
  const file = e.target.files[0];
  const merge = e.target === $("mergeFile");
  e.target.value = "";
  if (!file) return;
  const before = version;
  try {
    if (file.size > 64 * 1024 ** 2) throw Error("limit");
    const source = validate(JSON.parse(await file.text()));
    if (before !== version || !$("manage").open) return;
    if (!merge) return replace(source);
    const { next, added, skipped } = fillGaps(p, source);
    if (!added) return alert(t("mergeNone"));
    if (
      !confirm(
        t("mergeCount") +
          " " +
          added +
          ". " +
          t("mergeSkipped") +
          " " +
          skipped +
          ".",
      )
    )
      return;
    snapshot();
    p = next;
    $("manage").close();
    sync();
    step(2);
  } catch (error) {
    alert(t(error.message === "limit" ? "limit" : "badfile"));
  }
};
const writtenPages = new WeakSet();
function canDiscardPages(batch = files) {
  return (
    !batch.some((file) => writtenPages.has(file)) || confirm(t("discardPages"))
  );
}
function pendingPageWarning(event) {
  event.preventDefault();
  event.returnValue = true;
}
function fileList() {
  window.removeEventListener("beforeunload", pendingPageWarning);
  if (files.some((file) => writtenPages.has(file)))
    window.addEventListener("beforeunload", pendingPageWarning);
  $("scanStopped").hidden = true;
  const list = $("list");
  list.replaceChildren();
  files.forEach((f, i) => {
    const row = document.createElement("div");
    const name = document.createElement("span");
    name.textContent = f.name;
    if (files.length > 1 && files.length <= 20) {
      const order = document.createElement("select");
      order.setAttribute("aria-label", t("filePosition") + " " + f.name);
      files.forEach((_, j) => order.add(new Option(String(j + 1), String(j))));
      order.value = String(i);
      order.onchange = () => {
        const to = Number(order.value);
        files.splice(i, 1);
        files.splice(to, 0, f);
        fileList();
        list.children[to].querySelector("select").focus();
      };
      row.append(order);
    }
    row.append(name);
    if (writtenPages.has(f)) {
      const save = button("PNG", () => download(f, f.name, f.type));
      save.setAttribute("aria-label", t("savePagePNG") + " " + f.name);
      save.title = t("savePagePNG");
      row.append(save);
    }
    const remove = button(t("remove"), () => {
      if (!canDiscardPages([f])) return;
      files.splice(i, 1);
      fileList();
      (
        list.children[Math.min(i, files.length - 1)]?.lastElementChild ??
        $("files")
      ).focus();
    });
    remove.setAttribute("aria-label", t("remove") + " " + f.name);
    row.append(remove);
    list.append(row);
  });
  $("read").disabled = !files.length;
  $("fileStats").hidden = !files.length;
  $("fileStats").textContent =
    t("fileCount") +
    " " +
    files.length +
    " · " +
    (
      files.reduce((total, file) => total + file.size, 0) /
      1024 ** 2
    ).toLocaleString(ui, { maximumFractionDigits: 2 }) +
    " / 48 MB";
  $("clearFiles").hidden = !files.length;
}
notebook($, t, (file) => {
  if (
    files.length >= 20 ||
    files.reduce((total, f) => total + f.size, file.size) > 48 * 1024 ** 2
  )
    throw Error("limit");
  writtenPages.add(file);
  files.push(file);
  fileList();
});
$("clearFiles").onclick = () => {
  if (!canDiscardPages()) return;
  files = [];
  fileList();
};
for (const id of ["files", "camera"])
  $(id).onchange = (e) => {
    files.push(...e.target.files);
    e.target.value = "";
    fileList();
  };
$("drop").ondragover = (e) => e.preventDefault();
$("drop").ondrop = (e) => {
  e.preventDefault();
  files.push(...e.dataTransfer.files);
  fileList();
};
let continuous = false;
$("ocr").onchange = () => {
  $("digitHint").hidden = $("ocr").value !== "digits";
  const joined = $("ocr").value === "joined";
  const personal = joined || $("ocr").value === "personal";
  $("carefulOption").hidden =
    personal || ["digits", "off"].includes($("ocr").value);
  $("personalHint").hidden = !personal;
  if (personal) {
    const count = new Set(
      ready()
        .filter(usable)
        .map(([ch]) => ch),
    ).size;
    $("personalHint").textContent = count
      ? t(joined ? "joinedHelp" : "personalHelp") + " " + count
      : t("needPatterns");
  }
};
$("ocr").value = ui === "pl" ? "pol" : "eng";
function setMode(on) {
  continuous = on;
  $("sheets").setAttribute("aria-pressed", !on);
  $("writing").setAttribute("aria-pressed", on);
  $("plainOptions").hidden = !on;
  if (on) $("ocr").onchange();
  $("sheetHelp").hidden = on;
  $("read").textContent = t(on ? "findSamples" : "read_scans");
}
$("sheets").onclick = () => setMode(false);
$("writing").onclick = () => setMode(true);
async function scanFiles(processPage, onSkip) {
  const operation = new AbortController();
  const cancel = $("cancelScan");
  cancel.hidden = false;
  cancel.onclick = () => operation.abort();
  try {
    return await readFiles(files, progress, processPage, {
      signal: operation.signal,
      onSkip,
    });
  } catch (e) {
    if (!operation.signal.aborted) throw e;
    $("scanStopped").hidden = false;
    return null;
  } finally {
    cancel.hidden = true;
    cancel.onclick = null;
  }
}
async function acceptPartial(skipped, count) {
  const dialog = $("partialScan");
  $("readCount").textContent =
    t("readCount") + " " + count + " / " + (count + skipped.length);
  const list = $("skipList");
  list.replaceChildren(
    ...skipped.map(({ name, page, reason }) => {
      const row = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = name + (page ? " · " + t("page") + " " + page : "");
      row.append(title, document.createElement("br"), t(reason));
      return row;
    }),
  );
  $("busy").close();
  dialog.returnValue = "";
  dialog.showModal();
  await new Promise((resolve) =>
    dialog.addEventListener("close", resolve, { once: true }),
  );
  list.replaceChildren();
  return dialog.returnValue === "ok";
}
$("read").onclick = run(async () => {
  $("scanStopped").hidden = true;
  const skipped = [];
  const onSkip = (failure) => skipped.push(failure);
  if (continuous) {
    const joined = $("ocr").value === "joined";
    const personal = joined || $("ocr").value === "personal";
    const language = personal ? "off" : $("ocr").value,
      clean = $("rules").checked,
      careful = $("careful").checked;
    let match;
    let pixels = 0;
    const batch = await scanFiles(async (c, signal) => {
      try {
        const rows = await inspect(c, language, clean, signal, careful);
        for (const row of rows) pixels += row.strip.width * row.strip.height;
        if (pixels > 44000000) throw Error("limit");
        if (personal) {
          match ??= await matcher(ready(), paint, signal);
          for (const row of rows) {
            row.personal = true;
            row.joined = joined;
            row.words = await match(row, joined);
          }
        }
        return rows;
      } finally {
        c.width = 0;
      }
    }, onSkip);
    if (!batch) return;
    const lines = batch.flatMap((rows, page) =>
      rows.map((l) => Object.assign(l, { page })),
    );
    if (!lines.length)
      throw Error(
        skipped.find((f) => f.reason !== "noLines")?.reason ?? "noLines",
      );
    if (
      skipped.some((f) => f.reason !== "noLines") &&
      !(await acceptPartial(skipped, batch.length - skipped.length))
    )
      return;
    $("emptyPages").textContent = batch.some((r) => !r.length)
      ? t("ignoredPages") +
        " " +
        batch.flatMap((r, i) => (r.length ? [] : [i + 1])).join(", ")
      : "";

    $("busy").close();
    reviewWriting(lines, $, t, async (glyphs) => {
      const batch = [{ id: p.id, index: 0, total: 1, writing: true, glyphs }];
      const changes = await planSheets(batch, p);
      if (!changes) return false;
      snapshot();
      importScans(batch, changes);
      return true;
    });
    return;
  }
  const batch = await scanFiles(undefined, onSkip);
  if (!batch) return;
  if (!batch.length) {
    const failure = skipped.find((row) => row.reason !== "markers");
    if (failure) throw Error(failure.reason);
    if (!confirm(t("tryWriting"))) throw Error("markers");
    setMode(true);
    $("busy").close();
    return $("read").onclick();
  }
  if (skipped.length && !(await acceptPartial(skipped, batch.length))) return;
  const grids = batch.filter((s) => !s.copyPage);
  const exercises = batch
    .filter((s) => s.copyPage)
    .sort((a, b) => a.index - b.index);
  if (
    batch.some((s) => s.id !== p.id) &&
    Object.keys(p.ink).length &&
    !confirm(t("merge"))
  )
    return;
  const first = grids[0] ?? exercises[0];
  const target =
    !Object.keys(p.ink).length && first.id !== p.id && first.id !== "legacy"
      ? fromSheet(first)
      : p;
  const lines = [],
    unknown = [];
  for (const sheet of exercises) {
    let model = sheet.model;
    if (!model) {
      // Rebuild standard exercise rows from the selection, including v0.14.5 sheets.
      const source = sheet.settings
        ? fromSheet(sheet)
        : sheet.id === p.id
          ? p
          : null;
      if (source) {
        const copies = copyPages(list(source).items, source.languages[0], {
          appendCopy: true,
          land: sheet.land,
        });
        model = copies[sheet.index - sheet.total + copies.length]?.lines;
      }
    }
    if (model) {
      for (const row of inspectExercise(sheet.writingArea, model)) {
        row.page = sheet.index;
        row.sheet = sheet;
        lines.push(row);
      }
    } else unknown.push(sheet.index + 1);
    delete sheet.writingArea;
  }
  if (
    unknown.length &&
    !confirm(t("unknownExercise") + " " + unknown.join(", "))
  )
    return;
  async function commit(glyphs) {
    const combined = [...grids];
    for (const sheet of exercises) {
      const samples = glyphs.filter((g) => g.sheet === sheet);
      if (samples.length)
        combined.push({
          id: sheet.id,
          index: sheet.index,
          total: sheet.total,
          writing: true,
          glyphs: samples,
        });
    }
    if (!combined.length) {
      notify("onlyCopy");
      return false;
    }
    const changes = await planSheets(combined, target);
    if (!changes) return false;
    snapshot();
    p = target;
    importScans(combined, changes);
    if (!combined.some((s) => s.glyphs.some((g) => g.paths.length)))
      notify("blank");
    return true;
  }
  if (lines.length) {
    $("emptyPages").textContent = "";
    $("busy").close();
    const preferred =
      first.settings || first.id === p.id
        ? new Set(list(target).items.map(([char]) => char))
        : null;
    reviewWriting(lines, $, t, commit, grids.length > 0, preferred);
  } else await commit([]);
});

// Stage every choice before committing so cancelling leaves the project intact.
async function planSheets(batch, target) {
  const changes = [],
    conflicts = [],
    taken = new Set(Object.keys(target.ink)),
    seen = new Set();
  let empty = 0,
    repeated = 0;
  for (const s of batch)
    for (const g of s.glyphs) {
      const k = key([g.char, g.v]);
      if (!g.paths.length) {
        empty++;
        continue;
      }
      if (seen.has(k)) repeated++;
      seen.add(k);
      if (!taken.has(k)) {
        taken.add(k);
        changes.push(g);
      } else conflicts.push({ g, page: s.index + 1, k });
    }
  if (!conflicts.length) return changes;
  const dialog = $("collision"),
    selector = $("whichScan"),
    action = $("scanAction");
  $("scanSummary").textContent = [
    ["newCount", changes.length],
    ["existingCount", conflicts.length - repeated],
    ["blankCount", empty],
    ["duplicateCount", repeated],
  ]
    .map(([k, n]) => t(k) + " " + n)
    .join(" · ");
  selector.replaceChildren(
    ...conflicts.map(
      ({ g, page }, i) =>
        new Option(
          i +
            1 +
            ". " +
            g.char +
            " · " +
            (g.v + 1) +
            " / " +
            t("page") +
            " " +
            page,
          i,
        ),
    ),
  );
  const choices = new Map(),
    reserved = new Set();
  const free = (char) =>
    [0, 1, 2, 3, 4].find(
      (v) => !taken.has(key([char, v])) && !reserved.has(key([char, v])),
    );
  function show() {
    const row = conflicts[selector.selectedIndex],
      { g, k } = row;
    const before =
      target.ink[k] || changes.find((x) => key([x.char, x.v]) === k);
    $("compareScans").replaceChildren(paint(before, 100), paint(g, 100));
    action.value = choices.get(row)?.action || "keep";
    $("asVariant").disabled =
      action.value !== "extra" && free(g.char) === undefined;
  }
  selector.onchange = show;
  action.onchange = () => {
    const row = conflicts[selector.selectedIndex],
      old = choices.get(row);
    if (old?.action === "extra") reserved.delete(key([row.g.char, old.v]));
    choices.delete(row);
    if (action.value === "extra") {
      const v = free(row.g.char);
      if (v !== undefined) {
        reserved.add(key([row.g.char, v]));
        choices.set(row, { action: "extra", v });
      }
    } else if (action.value === "replace") {
      for (const [other, choice] of choices)
        if (other.k === row.k && choice.action === "replace")
          choices.delete(other);
      choices.set(row, { action: "replace", v: row.g.v });
    }
    show();
  };
  show();
  $("busy").close();
  dialog.returnValue = "";
  dialog.showModal();
  await new Promise((resolve) =>
    dialog.addEventListener("close", resolve, { once: true }),
  );
  selector.onchange = action.onchange = null;
  if (dialog.returnValue !== "ok") return null;
  for (const [{ g }, choice] of choices) {
    g.v = choice.v;
    changes.push(g);
  }
  return changes;
}
function importScans(batch, changes = batch.flatMap((s) => s.glyphs)) {
  const selected = new Set(list(p).items.map(key));
  scans = batch.sort((a, b) => a.index - b.index);
  showOriginal = true;
  $("scanPage").replaceChildren(
    ...scans.map(
      (s, i) =>
        new Option(t("page") + " " + (s.index + 1) + " / " + s.total, i),
    ),
  );
  for (const g of changes) {
    const k = key([g.char, g.v]);

    if (g.paths.length) p.ink[k] = storedGlyph(g);
  }
  const imported = new Set(p.imported);
  for (const s of scans)
    for (const g of s.glyphs) {
      const k = key([g.char, g.v]);
      if (!selected.has(k) && !p.excluded.includes(g.char)) imported.add(k);
    }
  p.imported = [...imported];
  files = [];
  fileList();
  sync();
  $("filter").value = "all";
  step(2);
}
$("demo").onclick = async () => {
  const demo = fresh();
  demo.groups = [];
  demo.options.custom = Object.keys(example).join("");
  for (const c of demo.options.custom) {
    const tile = canvas(240),
      ctx = tile.getContext("2d");
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 11;
    ctx.stroke(new Path2D(example[c]));
    demo.ink[key([c, 0])] = { paths: trace(tile) };
  }
  if (replace(demo)) {
    $("test").value = "Pismak  Ąą  Żż";
    step(2);
  }
};
const edit = editor($, t, (item, g) => {
  snapshot();
  if (g) p.ink[key(item)] = g;
  else delete p.ink[key(item)];
  version++;
  persist();
  gallery();
});
function editSequence(sequence, index, sources) {
  const item = sequence[index];
  const next =
    index + 1 < sequence.length
      ? () => editSequence(sequence, index + 1, sources)
      : null;
  edit(
    item,
    p.ink[key(item)],
    sources?.[index] ?? sourceFor(item),
    next,
    p.options,
    p.ink[key(item)] ? null : baseGlyph(item, ready()),
  );
}
function sourceFor(a) {
  const current = scans[+$("scanPage").value];
  for (const s of [current, ...scans]) {
    const source = s?.glyphs.find((g) => g.char === a[0] && g.v === a[1]);
    if (source) return source;
  }
}
// Reserve the same square for each preview. In large projects only nearby
// buttons need a backing bitmap. Keep every button in the keyboard sequence.
// W dużych projektach rysuj tylko widoczne miniatury i sąsiednie wiersze.
const observers = new WeakMap();
function thumbnails(root, total) {
  observers.get(root)?.disconnect();
  observers.delete(root);
  if (total < 96 || typeof IntersectionObserver !== "function")
    return (cell, draw) => cell.append(draw());
  const sources = new WeakMap();
  const observer = new IntersectionObserver(
    (entries) => {
      if (observers.get(root) !== observer) return;
      for (const { target, isIntersecting } of entries) {
        const { slot, draw } = sources.get(target);
        if (isIntersecting && !slot.firstChild) slot.append(draw());
        else if (!isIntersecting && slot.firstChild) {
          slot.firstChild.width = 0;
          slot.replaceChildren();
        }
      }
    },
    { root, rootMargin: "180px 0px" },
  );
  observers.set(root, observer);
  return (cell, draw) => {
    const slot = document.createElement("div");
    slot.className = "thumbnail";
    slot.setAttribute("aria-hidden", "true");
    cell.append(slot);
    sources.set(cell, { slot, draw });
    observer.observe(cell);
  };
}
function review() {
  const s = scans[+$("scanPage").value];
  const visible = active === 2 && !!s;
  $("scanView").hidden = !visible;
  $("templateView").hidden = visible;
  if (!visible) return;
  const columns = s.writing ? 6 : s.id === "legacy" ? 5 : s.columns;
  $("original").setAttribute("aria-pressed", showOriginal);
  $("processed").setAttribute("aria-pressed", !showOriginal);
  const grid = $("scanGrid");
  const thumb = thumbnails(grid, s.glyphs.length),
    original = showOriginal;
  grid.style.gridTemplateColumns = "repeat(" + columns + ",minmax(36px,1fr))";
  grid.replaceChildren(
    ...s.glyphs.map((g, i) => {
      const a = [g.char, g.v],
        current = p.ink[key(a)];
      const cell = button("", () =>
        editSequence(
          s.glyphs.map(({ char, v }) => [char, v]),
          i,
          s.glyphs,
        ),
      );
      cell.setAttribute(
        "aria-label",
        t("edit") + " " + g.char + " · " + (g.v + 1),
      );
      cell.title = g.char + " · " + (g.v + 1);
      if (!original) {
        const label = document.createElement("span");
        label.textContent = g.char;
        cell.append(label);
      }
      if (current?.warn) cell.className = "warning";
      thumb(cell, () => {
        if (!original) return paint(current, 120);
        const image = canvas(120);
        showCrop(image, g.crop);
        return image;
      });
      return cell;
    }),
  );
}
$("original").onclick = () => {
  showOriginal = true;
  review();
};
$("processed").onclick = () => {
  showOriginal = false;
  review();
};
$("scanPage").onchange = review;
function ready() {
  return items
    .map((a) => [...a, p.ink[key(a)]])
    .filter((a) => a[2]?.paths.length);
}
function gallery() {
  review();
  const filled = ready();
  all("nav button")[3].disabled = $("make").disabled = !filled.length;
  const gaps = items.filter((a) => !p.ink[key(a)]),
    chars = new Set(gaps.map((a) => a[0]));
  $("missing").disabled = !gaps.length;
  $("coverage").max = Math.max(1, items.length);
  $("coverage").value = filled.length;
  $("gaps").hidden = !gaps.length;
  $("gapSummary").textContent =
    t("missing") +
    " · " +
    chars.size +
    " " +
    t("uniqueChars") +
    " / " +
    gaps.length +
    " " +
    t("slots");
  $("gapList").textContent = [...chars].join(" ");
  $("gapPages").textContent =
    t("pagesLabel") +
    " " +
    Math.ceil(gaps.length / p.count) +
    " · " +
    p.options.size;
  $("report").textContent =
    t("readyLabel") +
    " " +
    filled.length +
    " / " +
    items.length +
    " · " +
    t("reviewLabel") +
    " " +
    filled.filter((a) => a[2].warn).length;
  const scroll = $("glyphs").scrollTop;
  const grid = $("glyphs"),
    thumb = thumbnails(grid, filled.length);
  const fragment = document.createDocumentFragment();
  const filter = $("filter").value;
  const query = $("findGlyph").value.normalize("NFC");
  const matches = [];
  for (const a of items) {
    const g = p.ink[key(a)];
    if (
      !a[0].includes(query) ||
      (filter === "empty" && g) ||
      (filter === "ready" && !g) ||
      (filter === "metrics" && !g?.metrics) ||
      (filter === "warn" && !g?.warn)
    )
      continue;
    const label =
      a[0] + (a[1] ? " ·" + (a[1] + 1) : "") + (g?.warn ? " ⚠" : "");
    const index = matches.push(a) - 1;
    const b = button(label, () => editSequence(matches, index));
    b.setAttribute(
      "aria-label",
      label +
        " " +
        (g?.warn ? t("review") : g ? t("readyLabel") : t("missing")),
    );
    if (g?.warn) {
      b.classList.add("reviewGlyph");
      b.title = g.reasons?.map(t).join(" · ") || t("review");
    }
    if (g) thumb(b, () => paint(g, 80));
    fragment.append(b);
  }
  grid.replaceChildren(fragment);
  $("noGlyph").hidden = !!matches.length;
  $("glyphs").hidden = !matches.length;
  $("glyphs").scrollTop = scroll;
}
$("filter").onchange = $("findGlyph").oninput = () => {
  $("glyphs").scrollTop = 0;
  gallery();
};
function step(n) {
  active = n;
  if (n !== 2) review();
  if (n === 1 && continuous) $("ocr").onchange();
  all(".stage").forEach((s, i) => (s.hidden = n !== i));
  all("nav button").forEach((b, i) => {
    b.classList.toggle("active", i === n);
    b.setAttribute("aria-current", i === n ? "step" : "false");
  });
  if (n === 2) {
    $("findGlyph").value = "";
    $("filter").value = "all";
    gallery();
  }
  all("nav button")[3].disabled = !ready().length;
  window.scrollTo(0, 0);
}
function generate(format, glyphs, source) {
  if (!source && !glyphs?.length) throw Error("blank");
  const task = (worker ??= new Worker("/font.js", { type: "module" }));
  const cancel = $("cancelFont");
  const bar = document.querySelector("#busy progress");
  const index = bar.hasAttribute("value")
    ? " · " + bar.value + "/" + bar.max
    : "";
  $("operation").textContent =
    t("buildingFont") + " · " + format.toUpperCase() + index;
  cancel.hidden = false;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail("fontTimeout"), 90000);
    function done() {
      clearTimeout(timer);
      task.onerror = task.onmessage = task.onmessageerror = null;
      cancel.hidden = true;
      cancel.onclick = null;
    }
    function fail(code, error) {
      done();
      if (error) console.error(error);
      task.terminate();
      if (worker === task) worker = null;
      reject(Error(code));
    }
    cancel.onclick = () => fail("fontStopped");
    task.onerror = task.onmessageerror = (e) => fail("failed", e.message);
    task.onmessage = ({ data }) => {
      if (data.error) return fail("failed", data.error);
      done();
      resolve(data.out);
    };
    try {
      task.postMessage(
        source
          ? { format, source }
          : { format, glyphs, options: p.options, kerning: p.kerning || {} },
      );
    } catch (e) {
      fail("failed", e);
    }
  });
}
// A ligature is also mapped to its Unicode presentation form in build.py.
// A typed sequence still requires the separate letters in the cmap.
const presentation = { fi: "ﬁ", fl: "ﬂ", ff: "ﬀ", ffi: "ﬃ", ffl: "ﬄ" };
const PROOF_PAGE_SIZE = 24;
let available = new Set(),
  proofPage = 0;
function editProof(sequence, index) {
  const before = version;
  $("editor").addEventListener(
    "close",
    async () => {
      if (version === before || active !== 3) return;
      if (!ready().length) {
        step(2);
        return;
      }
      await run(preview)();
      // Refresh may be cancelled. Keep the current drawings editable either way.
      if (version !== previewVersion) {
        $("result").textContent = t("refreshNote");
        showProof();
      }
      const position = index % PROOF_PAGE_SIZE;
      const buttons = $("proofGrid").children;
      (
        buttons[Math.min(position, buttons.length - 1)] ||
        $("proof").querySelector("summary")
      ).focus({ preventScroll: true });
    },
    { once: true },
  );
  editSequence(sequence, index);
}
function showProof() {
  if (!$("proof").open) return;
  const text = $("test").value.normalize("NFC");
  const matches = [];
  for (const [ch, v, g] of ready()) {
    const direct = text.indexOf(ch);
    const ligature = presentation[ch] ? text.indexOf(presentation[ch]) : -1;
    const at =
      direct < 0
        ? ligature
        : ligature < 0
          ? direct
          : Math.min(direct, ligature);
    if (at >= 0) matches.push({ at, item: [ch, v], g });
  }
  matches.sort((a, b) => a.at - b.at);
  const sequence = matches.map((m) => m.item);
  const pages = Math.ceil(matches.length / PROOF_PAGE_SIZE);
  proofPage = Math.max(0, Math.min(proofPage, pages - 1));
  const start = proofPage * PROOF_PAGE_SIZE;
  const grid = $("proofGrid");
  const scroll = grid.scrollTop;
  grid.replaceChildren(
    ...matches
      .slice(start, start + PROOF_PAGE_SIZE)
      .map(({ item: [ch, v], g }, i) => {
        const label = ch + " · " + (v + 1);
        const b = button(label, () => editProof(sequence, start + i));
        b.setAttribute("aria-label", t("editor") + " " + label);
        b.append(paint(g, 96));
        return b;
      }),
  );
  grid.scrollTop = scroll;
  $("proofHint").hidden = !matches.length;
  $("proofEmpty").hidden = !!matches.length;
  $("proofPages").hidden = pages <= 1;
  $("proofPrev").disabled = !proofPage;
  $("proofNext").disabled = proofPage + 1 >= pages;
  $("proofStatus").textContent = proofPage + 1 + " / " + pages;
}
$("proof").ontoggle = showProof;
for (const [id, direction] of [
  ["proofPrev", -1],
  ["proofNext", 1],
]) {
  $(id).onclick = () => {
    proofPage += direction;
    $("proofGrid").scrollTop = 0;
    showProof();
    $("proofGrid").firstElementChild?.focus();
  };
}
// Include every variant and only ligatures that can occur in the sample.
// Zachowujemy warianty i ligatury występujące w tekście próbnym.
function subsetEntries(entries) {
  const text = $("test").value.normalize("NFC");
  const chars = new Set([...text].filter(valid));
  return entries.filter(
    ([ch]) =>
      chars.has(presentation[ch] ?? ch) ||
      (presentation[ch] && text.includes(ch)),
  );
}
function updateSubset() {
  const pdf = $("format").value === "PDF";
  const active = !pdf && $("subset").checked;
  $("subsetOptions").hidden = pdf;
  $("subsetReport").hidden = !active;
  $("save").disabled = false;
  if (!active) return;
  const entries = ready(),
    count = subsetEntries(entries).length;
  const missing = !$("textCheck").hidden;
  $("subsetReport").textContent = missing
    ? t("subsetMissing")
    : !count
      ? t("subsetEmpty")
      : t("subsetCount") + " " + count + " / " + entries.length;
  $("save").disabled = missing || !count;
}
$("format").onchange = $("subset").onchange = updateSubset;
function checkText() {
  showProof();
  const requested = new Set(
    [...$("test").value.normalize("NFC")].filter(valid),
  );
  const missing = [...requested].filter((char) => !available.has(char));
  $("textCheck").hidden = !missing.length;
  updateSubset();
  $("textReport").textContent = t("textReport") + " " + missing.length;
  const selected = new Map();
  for (const item of items)
    if (!selected.has(item[0])) selected.set(item[0], item);
  const blanks = missing.filter((char) => selected.has(char));
  const outside = missing.filter((char) => !selected.has(char)).sort();
  $("textGaps").hidden = $("drawText").hidden = !blanks.length;
  $("textGaps").textContent = blanks.join(" ");
  $("outsideSet").hidden = !outside.length;
  $("outsideChars").textContent = t("outsideSet") + " " + outside.join(" ");
  const known = new Set(allChars);
  const extra = outside.filter((char) => !known.has(char)).join("");
  const overflow =
    p.options.custom.length + extra.length > $("custom").maxLength;
  $("extendSet").disabled = overflow;
  $("textHint").textContent = t(overflow ? "textOverflow" : "textHint");
  $("drawText").onclick = () => {
    const sequence = blanks.map((char) => selected.get(char));
    step(2);
    editSequence(sequence, 0);
  };
  $("extendSet").onclick = () => {
    snapshot();
    const restore = new Set(outside);
    p.excluded = p.excluded.filter((char) => !restore.has(char));
    p.options.custom += extra;
    sync();
    step(2);
  };
}
$("test").oninput = () => {
  proofPage = 0;
  $("proofGrid").scrollTop = 0;
  checkText();
};
let face, previewBytes;
const showPairs = pairEditor($, t, (pairs) => {
  snapshot();
  if (Object.keys(pairs).length) p.kerning = pairs;
  else delete p.kerning;
  version++;
  persist();
  showPairs(ready(), p.kerning);
  $("result").textContent = t("refreshNote");
  run(preview)();
});
async function preview() {
  const entries = ready();
  if (version !== previewVersion) {
    const { glyphs } = prepare(entries, p.options);
    const bytes = await generate("ttf", glyphs);
    const next = await new FontFace("sample", bytes).load();
    if (face) document.fonts.delete(face);
    document.fonts.add((face = next));
    previewBytes = bytes;
    previewVersion = version;
  }
  showPairs(entries, p.kerning);
  if (!$("test").value)
    $("test").value = [...new Set(entries.map(([ch]) => ch))].join(" ");
  available = new Set(entries.map(([char]) => presentation[char] ?? char));
  checkText();
  $("result").textContent =
    t("readyLabel") +
    " " +
    entries.length +
    " / " +
    items.length +
    ". " +
    t("fallback");
  if (active !== 3) step(3);
}
$("make").onclick = $("refresh").onclick = run(preview);
$("zoomText").oninput = () =>
  ($("test").style.fontSize = $("zoomText").value + "px");
all("[data-step]").forEach(
  (b) =>
    (b.onclick =
      +b.dataset.step === 3 ? run(preview) : () => step(+b.dataset.step)),
);
$("save").onclick = run(async () => {
  const fmt = $("format").value.toLowerCase(),
    name = p.options.name.replace(/[^\p{L}\p{N} -]/gu, "") || "Pismak";
  if (fmt === "pdf") {
    if (version !== previewVersion) await preview();
    download(
      specimen($("test").value, "sample", +$("zoomText").value),
      name + ".pdf",
      "application/pdf",
    );
    return;
  }
  const web = fmt === "web zip";
  const archive = fmt.endsWith("zip") && !web;
  const subset = $("subset").checked;
  const entries = subset ? subsetEntries(ready()) : ready();
  const filename = name + (subset ? "-subset" : "");
  // The preview always represents the entire project.
  let ttf = !subset && previewVersion === version ? previewBytes : null;
  const { glyphs, files } =
    archive || fmt === "otf" || !ttf
      ? prepare(entries, p.options, archive)
      : {};
  async function encode(ext) {
    if (ext === "otf") return generate(ext, glyphs);
    if (!ttf && ext !== "ttf") return generate(ext, glyphs);
    ttf ??= await generate("ttf", glyphs);
    return ext === "ttf" ? ttf : generate(ext, null, ttf);
  }
  if (web) {
    const files = webExample(
      ui,
      t,
      p.options.name,
      entries.map(([ch]) => presentation[ch] ?? ch),
    );
    ttf ??= await generate("ttf", glyphs);
    for (const [index, ext] of ["woff2", "woff"].entries()) {
      await progress(index + 1, 2);
      files["hand." + ext] = await encode(ext);
    }
    download(zipSync(files), filename + "-web.zip", "application/zip");
  } else if (archive) {
    if (fmt === "zip") {
      const formats = ["ttf", "otf", "woff", "woff2"];
      for (const [i, ext] of formats.entries()) {
        await progress(i + 1, formats.length);
        files[name + "." + ext] = await encode(ext);
      }
    }
    download(zipSync(files), filename + ".zip", "application/zip");
  } else download(await encode(fmt), filename + "." + fmt, "font/" + fmt);
});
await Promise.all([
  document.fonts.load("16px Sheet"),
  document.fonts.load("550 16px Caveat"),
  document.fonts.load("800 16px Manrope"),
]);
sync();
starting = false;
step(0);
let offlineState = "preparing";
diagnostics($, t, download, () => offlineState);
function offlineStatus(key) {
  offlineState = key;
  $("offline").textContent = t(key);
  $("retryOffline").hidden = key !== "offlineFailed";
}
async function prepareOffline() {
  if (!("serviceWorker" in navigator)) return offlineStatus("needsHttps");
  offlineStatus("preparing");
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", {
      updateViaCache: "none",
    });
    function status() {
      if (reg.waiting && reg.active) return offlineStatus("updateReady");
      if (reg.active?.state === "activated") return offlineStatus("available");
      if (!reg.installing && !reg.waiting && !reg.active)
        offlineStatus("offlineFailed");
    }
    function watch() {
      const worker = reg.installing || reg.waiting || reg.active;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "redundant" && !reg.active)
          offlineStatus("offlineFailed");
        else status();
      });
      status();
    }
    reg.addEventListener("updatefound", watch);
    watch();
  } catch {
    offlineStatus("offlineFailed");
  }
}
$("retryOffline").onclick = prepareOffline;
prepareOffline();
