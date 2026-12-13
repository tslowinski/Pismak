import { segment, sample, drawSample } from "../../app/processing/writing";
import { canvas } from "../../app/templates/sheet";
import { valid } from "./project";

export function reviewWriting(lines, $, t, commit) {
  const dialog = $("samples"),
    choices = new Map(),
    skip = new Set();
  let groups, timer, selected;
  function render() {
    clearTimeout(timer);
    groups = new Map();
    selected = new Map();
    for (const l of lines)
      l.chars.forEach((c, i) => {
        if (!valid(c)) return;
        if (!groups.has(c)) groups.set(c, []);
        groups.get(c).push({ l, i });
      });
    const grid = $("sampleGrid");
    grid.replaceChildren();
    function count() {
      const n = [...groups.keys()].filter((c) => !skip.has(c)).length;
      $("sampleCount").textContent = n + " / " + groups.size;
      $("acceptSamples").disabled = !n;
    }
    for (const [char, items] of groups) {
      const cell = document.createElement("div"),
        pick = document.createElement("button"),
        label = document.createElement("label"),
        include = document.createElement("input"),
        counter = document.createElement("span");
      include.type = "checkbox";
      include.checked = !skip.has(char);
      include.onchange = () => {
        if (include.checked) skip.delete(char);
        else skip.add(char);
        count();
      };
      label.append(include, document.createTextNode(char));
      const tile = canvas(120);
      pick.append(tile, counter);
      pick.disabled = items.length === 1;
      pick.setAttribute("aria-label", t("nextSample") + " " + char);
      function show(i) {
        selected.set(char, i);
        const { l, i: j } = items[i];
        drawSample(tile.getContext("2d"), l, j);
        counter.textContent =
          i + 1 + " / " + items.length + (items.length > 1 ? " ↻" : "");
      }
      // Prefer ink with clear boundaries / preferuj wycięcia z czystymi brzegami.
      let best = 0,
        low = Infinity;
      for (const [j, { l, i }] of items.entries()) {
        const x = l.cuts[i],
          end = l.cuts[i + 1],
          h = l.strip.height;
        const amount = l.pixels.subarray(x, end).reduce((a, b) => a + b, 0);
        const score =
          (amount < 4 ? 100 : 0) +
          (l.pixels[x] + l.pixels[end - 1]) / h +
          Math.abs((end - x) / h - 0.55) * 0.1;
        if (score < low) {
          best = j;
          low = score;
        }
      }
      show(choices.has(char) ? choices.get(char) % items.length : best);
      pick.onclick = () => {
        const index = (selected.get(char) + 1) % items.length;
        choices.set(char, index);
        show(index);
      };
      cell.append(label, pick);
      grid.append(cell);
    }
    count();
  }
  $("ocrWarning").hidden =
    $("ocr").value === "off" || lines.some((l) => l.words.length);
  const list = $("lines");
  list.replaceChildren();
  for (const [index, l] of lines.entries()) {
    const wrap = document.createElement("div"),
      view = canvas(l.strip.width, l.strip.height),
      input = document.createElement("input");
    input.type = "text";
    input.maxLength = 180;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = t("lineText") + " " + (index + 1);
    input.setAttribute("aria-label", input.placeholder);
    input.value = l.words
      .map((a) => a.text)
      .join(" ")
      .slice(0, 180);
    function draw() {
      const ctx = view.getContext("2d");
      ctx.drawImage(l.strip, 0, 0);
      ctx.fillStyle = "#374fea";
      const thick = Math.max(1, Math.round(view.width / 650));
      for (const x of l.cuts.slice(1, -1))
        ctx.fillRect(x - thick / 2, 0, thick, view.height);
    }
    function update() {
      Object.assign(l, segment(l, input.value));
      draw();
    }
    input.oninput = () => {
      update();
      clearTimeout(timer);
      timer = setTimeout(render, 180);
    };
    input.onchange = render;
    let moving;
    const coord = (e) =>
      Math.round(
        ((e.clientX - view.getBoundingClientRect().left) * view.width) /
          view.getBoundingClientRect().width,
      );
    view.onpointerdown = (e) => {
      if (l.cuts.length < 3) return;
      const x = coord(e);
      moving = 1;
      for (let i = 2; i < l.cuts.length - 1; i++)
        if (Math.abs(x - l.cuts[i]) < Math.abs(x - l.cuts[moving])) moving = i;
      view.setPointerCapture(e.pointerId);
    };
    view.onpointermove = (e) => {
      if (!moving) return;
      l.cuts[moving] = Math.max(
        l.cuts[moving - 1] + 1,
        Math.min(l.cuts[moving + 1] - 1, coord(e)),
      );
      draw();
    };
    view.onlostpointercapture = () => {
      moving = 0;
      render();
    };
    update();
    const area = document.createElement("div");
    area.className = "strip";
    view.style.minWidth = Math.round((36 * view.width) / view.height) + "px";
    area.append(view);
    wrap.append(area, input);
    list.append(wrap);
  }
  const inputs = [...list.querySelectorAll("input")];
  $("pasteText").onclick = () => {
    const text = $("transcript")
      .value.trim()
      .split(/\r?\n/)
      .filter((s) => s.trim());
    if (text.length !== inputs.length || text.some((s) => s.length > 180)) {
      alert(t("lineMismatch") + " " + inputs.length);
      return;
    }
    choices.clear();
    inputs.forEach((field, i) => {
      field.value = text[i];
      field.oninput();
    });
    render();
    $("bulk").open = false;
  };
  render();
  $("acceptSamples").onclick = () => {
    render();
    const glyphs = [],
      invalid = [];
    for (const [char, items] of groups)
      if (!skip.has(char)) {
        const { l, i } = items[selected.get(char)];
        const g = sample(l, i);
        if (g) glyphs.push(g);
        else invalid.push(char);
      }
    if (invalid.length) {
      alert(t("emptySamples") + " " + invalid.join(" "));
      return;
    }
    if (commit(glyphs)) dialog.close();
  };
  dialog.onclose = () => {
    clearTimeout(timer);
    $("transcript").value = "";
    $("bulk").open = false;
    $("pasteText").onclick = $("acceptSamples").onclick = dialog.onclose = null;
    list.replaceChildren();
    $("sampleGrid").replaceChildren();
  };
  dialog.showModal();
}
