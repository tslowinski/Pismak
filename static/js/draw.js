import { readInk, splitSuggestion } from "../../app/processing/ink";
import { metricLimits, storedGlyph } from "./project";
import { canvas } from "../../app/templates/sheet";
import { trace, svg, vector } from "../../app/processing/vector";
export function paint(glyph, width = 240) {
  const c = canvas(width),
    ctx = c.getContext("2d");
  ctx.scale(width / 240, width / 240);
  ctx.beginPath();
  for (const path of glyph?.paths || []) {
    ctx.moveTo(...path[0]);
    for (const p of path.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
  }
  ctx.fill("evenodd");
  return c;
}
// Limit displacement and keep tiny marks intact / Chroń kropki i drobne akcenty.
function smooth(line, strength) {
  if (line.length < 8) return line;
  return line.map(([x, y], i) => {
    const a = line[(i + line.length - 1) % line.length],
      b = line[(i + 1) % line.length];
    const dx = (a[0] + b[0]) / 2 - x,
      dy = (a[1] + b[1]) / 2 - y;
    const factor = strength * Math.min(0.45, 2 / Math.hypot(dx, dy));
    return [x + dx * factor, y + dy * factor].map(
      (v) => Math.round(v * 100) / 100,
    );
  });
}
export function prepare(entries, opts, includeSvg = false) {
  const glyphs = [],
    files = {};
  for (const [char, v, g] of entries) {
    let paths = g.paths;
    if (+opts.weight) {
      const c = paint(g),
        ctx = c.getContext("2d");
      ctx.lineWidth = Math.abs(+opts.weight) * 1.25;
      if (+opts.weight < 0) ctx.globalCompositeOperation = "destination-out";
      ctx.stroke();
      paths = trace(c);
    }
    if (!paths.length) throw Error("weightError");
    if (+opts.smoothing)
      paths = paths.map((line) => smooth(line, +opts.smoothing / 100));
    if (includeSvg) {
      const id = [...char].map((c) => c.codePointAt(0).toString(16)).join("-");
      files["svg/U+" + id + "-" + (v + 1) + ".svg"] = new TextEncoder().encode(
        svg(paths),
      );
    }
    glyphs.push({
      char,
      variant: v,
      paths: vector(char, paths, opts, g.metrics),
      metrics: g.metrics,
    });
  }
  return { glyphs, files };
}
export function showCrop(c, crop) {
  const ctx = c.getContext("2d");
  const n = Math.sqrt(crop.length);
  const img = ctx.createImageData(n, n);
  for (let i = 0; i < crop.length; i++) {
    img.data.fill(crop[i], 4 * i, 4 * i + 3);
    img.data[4 * i + 3] = 255;
  }
  if (n === c.width) ctx.putImageData(img, 0, 0);
  else {
    const full = canvas(n);
    full.getContext("2d").putImageData(img, 0, 0);
    ctx.drawImage(full, 0, 0, c.width, c.height);
  }
}
// Render the adjusted outline three times without starting the font worker.
// Podgląd odstępów działa bez uruchamiania generatora fontów.
function metricStrip(c, paths, opts, metrics) {
  const d = c.getContext("2d");
  d.clearRect(0, 0, c.width, c.height);
  const xs = paths.flat().map(([x]) => x);
  if (!xs.length) return;
  const min = Math.min(...xs),
    width = Math.max(...xs) - min;
  const pad = opts.join && width >= 80 && opts.lowercase ? 22 : +opts.spacing;
  const left = pad + (metrics.lsb || 0);
  const advance = Math.max(80, width + left + pad + (metrics.rsb || 0));
  const scale = Math.min(0.134, 960 / (3 * advance + 320));
  const middle = (c.width - advance * scale) / 2;
  const base = c.height / 2 + 325 * scale;
  d.fillStyle = "#e7ebff";
  d.fillRect(middle, 0, advance * scale, c.height);
  d.fillStyle = "#5261d6";
  d.fillRect(0, base, c.width, 2);
  d.save();
  d.translate(middle, base);
  d.scale(scale, -scale);
  d.translate(left - min, 0);
  for (const n of [-1, 1, 0]) {
    d.fillStyle = n ? "#71758c" : "#1a1b31";
    d.beginPath();
    for (const line of paths) {
      for (const [i, [x, y]] of line.entries())
        if (!i) d.moveTo(x + n * advance, y);
        else d.lineTo(x + n * advance, y);
      d.closePath();
    }
    d.fill("evenodd");
  }
  d.restore();
}
// Project the actual ink instead of the four corners of the square pad.
// Uwzględnij także pojedyncze kropki i akcenty poza głównym konturem.
function inkBounds(image, matrix) {
  const { a, b, c, d, e, f } = matrix;
  const pixels = image.getContext("2d").getImageData(0, 0, 240, 240).data;
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] <= 100) continue;
    const x = ((i >> 2) % 240) + 0.5,
      y = Math.floor((i >> 2) / 240) + 0.5;
    const u = a * x + c * y + e,
      v = b * x + d * y + f;
    left = Math.min(left, u);
    right = Math.max(right, u);
    top = Math.min(top, v);
    bottom = Math.max(bottom, v);
  }
  if (!Number.isFinite(left)) return null;
  const dx = (Math.abs(a) + Math.abs(c)) / 2,
    dy = (Math.abs(b) + Math.abs(d)) / 2;
  return {
    left: left - dx,
    top: top - dy,
    right: right + dx,
    bottom: bottom + dy,
  };
}

export function editor($, t, commit) {
  const pad = $("pad"),
    ctx = pad.getContext("2d", { willReadFrequently: true });
  const dialog = $("editor");
  let thresholdBefore = 160,
    adjusting = false;
  function setThreshold(value) {
    $("threshold").value = value;
    $("thresholdValue").value = thresholdBefore = +$("threshold").value;
  }

  let metrics = {},
    options,
    frame,
    adjustingMetric;
  function showMetrics() {
    for (const id of Object.keys(metricLimits)) {
      const n = metrics[id] || 0;
      $(id).value = n;
      dialog.querySelector('output[for="' + id + '"]').value =
        n > 0 ? "+" + n : String(n);
    }
    $("resetMetrics").disabled = !Object.keys(metrics).length;
    redraw();
  }
  function redraw() {
    if (!$("metrics").open || frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!dialog.open || !$("metrics").open) return;
      const paths = currentPaths();
      const char = current[0];
      metricStrip(
        $("metricPreview"),
        vector(char, paths, options, metrics),
        {
          ...options,
          lowercase: char.toLowerCase() === char && char.toUpperCase() !== char,
        },
        metrics,
      );
    });
  }
  $("metrics").ontoggle = redraw;
  for (const [id, [min, max]] of Object.entries(metricLimits)) {
    const input = $(id);
    input.min = min;
    input.max = max;
    input.oninput = () => {
      if (adjustingMetric !== id) save(true);
      adjustingMetric = id;
      const n = +input.value;
      metrics = { ...metrics };
      if (n) metrics[id] = n;
      else delete metrics[id];
      showMetrics();
    };
    input.onchange = () => (adjustingMetric = null);
  }
  $("resetMetrics").onclick = () => {
    save(true);
    metrics = {};
    showMetrics();
  };
  const transforms = ["dx", "dy", "angle", "scale"];
  const units = { angle: "°", scale: "%" };
  function updateValues() {
    for (const id of [...transforms, "brush"])
      dialog.querySelector('output[for="' + id + '"]').value =
        $(id).value + (units[id] || " px");
  }
  $("brush").oninput = updateValues;
  function reset() {
    for (const k of transforms) $(k).value = k === "scale" ? 100 : 0;
    snapshot = null;
    $("clipNotice").hidden = true;
    updateValues();
  }
  let baseImage,
    savedGlyph,
    current,
    next,
    last,
    snapshot,
    activePointer,
    initial,
    undo = [],
    redo = [],
    cleared = false,
    erase = false,
    revision = 0;
  const copy = () => ctx.getImageData(0, 0, 240, 240);
  function refresh() {
    revision++;
    adjusting = false;
    adjustingMetric = null;
    redraw();
    $("drawError").hidden = true;
    $("useBase").hidden = !$("useBase").onclick || undo.length > 0;
    $("undo").disabled = !undo.length;
    $("redo").disabled = !redo.length;
  }
  function state() {
    return {
      image: copy(),
      cleared,
      metrics,
      threshold: thresholdBefore,
      geometry: snapshot
        ? { snapshot, values: transforms.map((id) => $(id).value) }
        : null,
    };
  }
  function save(metricsOnly = false) {
    undo.push(state());
    if (undo.length > 25) undo.shift();
    redo = [];
    if (!metricsOnly) cleared = false;
    reset();
    refresh();
  }
  function replay(from, to) {
    if (!from.length || activePointer != null) return;
    to.push(state());
    restore(from.pop());
  }
  function restore(previous) {
    ctx.putImageData(previous.image, 0, 0);
    cleared = previous.cleared;
    metrics = previous.metrics;
    showMetrics();
    setThreshold(previous.threshold);
    reset();
    if (previous.geometry) {
      snapshot = previous.geometry.snapshot;
      transforms.forEach((id, i) => {
        $(id).value = previous.geometry.values[i];
      });
      updateValues();
      checkBounds();
    }
    refresh();
  }
  $("clear").onclick = () => {
    save();
    cleared = true;
    ctx.clearRect(0, 0, 240, 240);
  };
  $("undo").onclick = () => replay(undo, redo);
  $("redo").onclick = () => replay(redo, undo);
  dialog.onkeydown = (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k !== "z" && k !== "y") return;
    e.preventDefault();
    $(k === "y" || e.shiftKey ? "redo" : "undo").click();
  };
  // Zoom and pan use CSS coordinates only. The 240 x 240 bitmap is never resampled.
  let zoom = 1,
    panX = 0,
    panY = 0,
    panning = false;
  function setView(x, y) {
    const limit = (1 - 1 / zoom) / 2;
    const clamp = (n) => Math.min(limit, Math.max(-limit, n));
    panX = clamp(x);
    panY = clamp(y);
    pad.style.setProperty("--magnification", zoom * 100 + "%");
    pad.style.transform =
      "translate(" + (panX - limit) * 100 + "%," + (panY - limit) * 100 + "%)";
  }
  function changeZoom() {
    zoom = Number($("padZoom").value);
    $("pan").hidden = zoom === 1;
    if (zoom === 1) chooseTool(erase);
    setView(panX, panY);
  }
  $("padZoom").onchange = () => {
    if (activePointer != null) {
      $("padZoom").value = String(zoom);
      return;
    }
    changeZoom();
  };
  function chooseTool(rubber, move = false) {
    if (activePointer != null) return;
    panning = move;
    pad.classList.toggle("panning", move);
    pad.setAttribute("aria-label", t(panning ? "panHelp" : "pad"));
    $("pan").setAttribute("aria-pressed", move);

    erase = rubber;
    $("pen").setAttribute("aria-pressed", !move && !erase);
    $("eraser").setAttribute("aria-pressed", !move && erase);
  }
  // Chromium can suppress the click immediately after a touch drag.
  // Selecting a tool is idempotent, including when both events fire.
  for (const id of ["pan", "pen", "eraser"]) {
    const button = $(id);
    const select = () =>
      chooseTool(id === "pan" ? erase : id === "eraser", id === "pan");
    button.onclick = select;
    button.onpointerup = (e) => {
      if (
        e.pointerType === "touch" &&
        e.isPrimary &&
        document.elementFromPoint(e.clientX, e.clientY) === button
      )
        select();
    };
  }
  $("padGuides").onclick = () => {
    $("padGuides").setAttribute("aria-pressed", !pad.classList.toggle("plain"));
  };
  $("showScan").onclick = () => {
    $("showScan").setAttribute(
      "aria-expanded",
      $("comparison").classList.toggle("expanded"),
    );
  };
  function canDiscard() {
    return (
      !undo.length ||
      (!changed() && !metricsChanged()) ||
      confirm(t("discardGlyph"))
    );
  }
  function metricsChanged() {
    return Object.keys(metricLimits).some(
      (id) => (metrics[id] || 0) !== (savedGlyph?.metrics?.[id] || 0),
    );
  }
  function currentPaths() {
    return savedGlyph && !changed() ? savedGlyph.paths : trace(pad);
  }
  function changed(reference = initial) {
    return copy().data.some((v, i) => v !== reference.data[i]);
  }
  dialog.oncancel = (e) => {
    if (!canDiscard()) e.preventDefault();
  };
  dialog.querySelector(".close").onclick = () => {
    if (canDiscard()) dialog.close();
  };
  let gesture;
  function stroke(pt) {
    ctx.lineWidth = +$("brush").value;
    ctx.lineCap = "round";
    ctx.globalCompositeOperation =
      erase || gesture?.rubber ? "destination-out" : "source-over";
    ctx.beginPath();
    if (!last || (last[0] === pt[0] && last[1] === pt[1])) {
      ctx.arc(...pt, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(...last);
      ctx.lineTo(...pt);
      ctx.stroke();
    }
    last = pt;
    ctx.globalCompositeOperation = "source-over";
  }
  function point(e) {
    const rect = pad.getBoundingClientRect();
    return [
      ((e.clientX - rect.left - pad.clientLeft) * 240) / pad.clientWidth,
      ((e.clientY - rect.top - pad.clientTop) * 240) / pad.clientHeight,
    ];
  }
  pad.onpointerdown = (e) => {
    const rubber = e.pointerType === "pen" && e.button === 5;
    if (activePointer != null || !e.isPrimary || (e.button !== 0 && !rubber))
      return;
    pad.setPointerCapture(e.pointerId);
    activePointer = e.pointerId;
    // Keep references only. The first save already captures the bitmap.
    // Przerwany gest nie może wyczyścić stosu ponawiania.
    gesture = { rubber, panX, panY, undo: undo.slice(), redo };
    if (panning) {
      last = [e.clientX, e.clientY];
      return;
    }
    save();
    gesture.before = undo.at(-1);
    stroke(point(e));
  };
  pad.onpointermove = (e) => {
    if (activePointer !== e.pointerId) return;
    if (panning) {
      setView(
        panX + (e.clientX - last[0]) / pad.clientWidth,
        panY + (e.clientY - last[1]) / pad.clientHeight,
      );
      last = [e.clientX, e.clientY];
      return;
    }
    const samples = e.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [e]) stroke(point(sample));
  };
  pad.onpointerup = (e) => {
    if (activePointer !== e.pointerId) return;
    if (!panning && last) {
      const end = point(e);
      if (Math.hypot(end[0] - last[0], end[1] - last[1]) > 0.25) stroke(end);
    }
    activePointer = last = gesture = null;
    redraw();
  };
  pad.onpointercancel = pad.onlostpointercapture = (e) => {
    if (activePointer !== e.pointerId) return;
    activePointer = last = null;
    if (panning) setView(gesture.panX, gesture.panY);
    else {
      undo = gesture.undo;
      redo = gesture.redo;
      restore(gesture.before);
    }
    gesture = null;
  };
  let cursor = [120, 120];
  pad.onkeydown = (e) => {
    if (activePointer != null) return;
    if (
      !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
    )
      return;
    e.preventDefault();
    const horizontal = (e.key === "ArrowRight") - (e.key === "ArrowLeft");
    const vertical = (e.key === "ArrowDown") - (e.key === "ArrowUp");
    if (panning) {
      setView(panX - horizontal * 0.08, panY - vertical * 0.08);
      return;
    }
    const [x, y] = cursor;
    const clamp = (n) => Math.min(239, Math.max(1, n));
    cursor = [clamp(x + 3 * horizontal), clamp(y + 3 * vertical)];
    if (zoom > 1) {
      const offset = (v, pan) =>
        Math.abs(v / 240 - 0.5 + pan) * zoom > 0.46 ? 0.5 - v / 240 : pan;
      setView(offset(cursor[0], panX), offset(cursor[1], panY));
    }
    pad.style.setProperty("--x", cursor[0] / 2.4 + "%");
    pad.style.setProperty("--y", cursor[1] / 2.4 + "%");
    if (e.shiftKey || e.key === " ") {
      save();
      last = [x, y];
      stroke(cursor);
      last = null;
    }
  };
  function geometry() {
    const scale = Number($("scale").value) / 100;
    return new DOMMatrix()
      .translate(120 + Number($("dx").value), 120 + Number($("dy").value))
      .rotate(Number($("angle").value))
      .scale(scale)
      .translate(-120, -120);
  }
  function checkBounds() {
    const bounds = inkBounds(snapshot, geometry());
    $("clipNotice").hidden =
      !bounds ||
      (bounds.left >= -0.001 &&
        bounds.top >= -0.001 &&
        bounds.right <= 240.001 &&
        bounds.bottom <= 240.001);
  }
  function drawTransform(image, matrix) {
    ctx.clearRect(0, 0, 240, 240);
    ctx.save();
    ctx.setTransform(matrix);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
    redraw();
  }
  $("fitInk").onclick = () => {
    if (activePointer != null) return;
    const source = snapshot ?? pad;
    const matrix = snapshot ? geometry() : new DOMMatrix();
    const box = inkBounds(source, matrix);
    if (!box) return;
    // Use the uncut source. Fit inside a six-pixel margin without upscaling.
    // Przesuń i ewentualnie zmniejsz znak z kopii sprzed przycięcia.
    const factor = Math.min(
      1,
      228 / (box.right - box.left),
      228 / (box.bottom - box.top),
    );
    const fit = new DOMMatrix()
      .translate(120, 120)
      .scale(factor)
      .translate(-(box.left + box.right) / 2, -(box.top + box.bottom) / 2)
      .multiply(matrix);
    const original = canvas(240);
    original.getContext("2d").drawImage(source, 0, 0);
    save();
    drawTransform(original, fit);
  };
  for (const k of transforms)
    $(k).oninput = () => {
      if (!snapshot) {
        const value = $(k).value;
        save();
        $(k).value = value;
        snapshot = canvas(240);
        snapshot.getContext("2d").drawImage(pad, 0, 0);
      }
      updateValues();
      drawTransform(snapshot, geometry());
      checkBounds();
    };
  $("single").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const request = revision;
    try {
      if (f.size > 12000000) throw Error("limit");
      const { size } = await import("../../app/processing/input");
      const [w, h] = size(await f.arrayBuffer());
      if (w * h > 32000000) throw Error("limit");
      const img = await createImageBitmap(f),
        r = 200 / Math.max(img.width, img.height);
      const stage = canvas(240);
      stage
        .getContext("2d")
        .drawImage(
          img,
          120 - (img.width * r) / 2,
          120 - (img.height * r) / 2,
          img.width * r,
          img.height * r,
        );
      img.close();
      if (request !== revision || !dialog.open) return;
      const paths = trace(stage);
      if (!paths.length) {
        drawError();
        return;
      }
      save();
      ctx.clearRect(0, 0, 240, 240);
      ctx.drawImage(paint({ paths }), 0, 0);
    } catch {
      if (request === revision && dialog.open) alert(t("badfile"));
    }
  };
  function drawError(message = "traceError") {
    $("drawError").textContent = t(message);
    $("drawError").hidden = false;
  }
  function apply(advance) {
    if (activePointer != null) return;
    if (baseImage && !changed(baseImage)) return drawError("finishBase");
    const paths = currentPaths();
    if (
      !paths.length &&
      (!cleared || copy().data.some((v, i) => i % 4 === 3 && v))
    ) {
      drawError();
      return;
    }
    if (changed() || metricsChanged() || savedGlyph?.warn)
      commit(current, paths.length ? storedGlyph({ paths, metrics }) : null);
    if (advance && next) next();
    else dialog.close();
  }
  $("apply").onclick = () => apply(false);
  $("saveNext").onclick = () => apply(true);
  return (item, g, original, advance, opts, base) => {
    baseImage = null;
    $("useBase").onclick = null;
    if (base) {
      const [letter, index, glyph] = base;
      $("useBase").textContent =
        t("useBase") + " · " + letter + " (" + (index + 1) + ")";
      $("useBase").onclick = () => {
        if (activePointer != null || changed()) return;
        save();
        ctx.drawImage(paint(glyph), 0, 0);
        baseImage = copy();
        chooseTool(false);
        pad.focus();
      };
    }
    options = opts;
    metrics = g?.metrics || {};
    showMetrics();
    next = advance;
    $("saveNext").hidden = !next;
    $("comparison").classList.remove("expanded");
    $("showScan").hidden = !original;
    $("showScan").setAttribute("aria-expanded", false);
    cleared = false;
    $("source").hidden =
      $("adjust").hidden =
      $("editedLabel").hidden =
        !original;
    $("comparison").classList.toggle("compare", !!original);
    const startValue = original?.threshold ?? 160;
    adjusting = false;
    setThreshold(startValue);
    $("splitInk").hidden = true;
    if (original) {
      showCrop($("raw"), original.crop);
      function reprocess(value) {
        setThreshold(value);
        ctx.clearRect(0, 0, 240, 240);
        let paths;
        if (value === startValue) paths = original.paths;
        else if (original.crop.length === 240 * 240)
          paths = readInk(original.crop, value).paths;
        else {
          ctx.drawImage($("raw"), 0, 0, 240, 240);
          ctx.clearRect(0, 0, 240, 51);
          ctx.clearRect(0, 230, 240, 10);
          ctx.clearRect(0, 0, 10, 240);
          ctx.clearRect(230, 0, 10, 240);
          paths = trace(pad, value);
          ctx.clearRect(0, 0, 240, 240);
        }
        ctx.drawImage(paint({ paths }), 0, 0);
        redraw();
      }
      $("restore").onclick = () => {
        save();
        reprocess(startValue);
      };
      const alternative = splitSuggestion(item[0], original);
      if (alternative) {
        $("splitInk").hidden = false;
        $("splitInk").onclick = () => {
          save();
          reprocess(alternative);
        };
      }
      $("threshold").oninput = () => {
        if (!adjusting) save();
        adjusting = true;
        reprocess(+$("threshold").value);
      };
      $("threshold").onchange = () => (adjusting = false);
    }
    dialog.onclose = () => {
      if (dialog.open) return;
      $("useBase").onclick = null;
      initial = next = snapshot = savedGlyph = baseImage = null;
      activePointer = last = gesture = null;
      undo = [];
      redo = [];
      $("threshold").onchange = null;
      $("restore").onclick = $("splitInk").onclick = null;
      $("threshold").oninput = null;
      $("raw").width = 120;
    };
    activePointer = last = gesture = null;
    $("padZoom").value = "1";
    changeZoom();
    chooseTool(false);
    cursor = [120, 120];
    pad.style.removeProperty("--x");
    pad.style.removeProperty("--y");
    current = item;
    savedGlyph = g;
    $("reviewHints").hidden = !g?.warn;
    $("reviewHints").textContent = [
      t("review"),
      ...(g?.reasons || []).map(t),
    ].join(" · ");
    undo = [];
    redo = [];
    reset();
    $("editing").textContent = item[0] + " · " + (item[1] + 1);

    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(paint(g), 0, 0);
    initial = copy();
    refresh();
    if (!dialog.open) dialog.showModal();
    else $("pen").focus();
    dialog.scrollTop = 0;
  };
}
