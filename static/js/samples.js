import {
  segment,
  sample,
  drawSample,
  reshape,
} from "../../app/processing/writing";
import { canvas } from "../../app/templates/sheet";
import { valid } from "./project";

export function reviewWriting(lines, $, t, commit) {
  const dialog = $("samples"),
    choices = new Map(),
    skip = new Set();
  let groups, timer, selected;
  const pages = [...new Set(lines.map((l) => l.page))];
  const excluded = new WeakMap(),
    saved = new WeakMap();
  $("pageChoice").hidden = pages.length === 1;
  $("writingPage").replaceChildren(
    ...pages.map((page) => new Option(String(page + 1), page)),
  );
  $("sampleVariants").value = "1";
  $("sampleVariants").onchange = render;
  for (const l of lines) {
    l.value = l.words.map((a) => a.text).join(" ");
    Object.assign(l, segment(l, l.value));
  }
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
        selected.set(char, [i]);
        const { l, i: j } = items[i];
        drawSample(tile.getContext("2d"), l, j);
        counter.textContent =
          i + 1 + " / " + items.length + (items.length > 1 ? " ↻" : "");
      }
      // Prefer ink with clear boundaries / preferuj wycięcia z czystymi brzegami.
      const ranked = [];
      for (const [j, { l, i }] of items.entries()) {
        const x = l.cuts[i],
          end = l.cuts[i + 1],
          h = l.strip.height;
        const amount = l.pixels.subarray(x, end).reduce((a, b) => a + b, 0);
        const score =
          (amount < 4 ? 100 : 0) +
          (l.pixels[x] + l.pixels[end - 1]) / h +
          Math.abs((end - x) / h - 0.55) * 0.1;
        const mid = (x + end) / 2;
        const word = l.words.find((a) => a.x <= mid && mid <= a.x + a.w);
        const certainty = l.corrected ? 100 : (word?.confidence ?? 50);
        ranked.push({ j, score: score + (100 - certainty) * 0.0015 });
      }
      ranked.sort((a, b) => a.score - b.score);
      const chosen = choices.get(char);
      const pos = items.findIndex((a) => a.l === chosen?.l && a.i === chosen.i);
      const extras = document.createElement("div");
      extras.className = "extraForms";
      function forms(index) {
        show(index);
        extras.replaceChildren();
        const n = Number($("sampleVariants").value);
        if (n === 1) return;
        const seen = new Set();
        function signature({ l, i }) {
          const c = canvas(24),
            ctx = c.getContext("2d");
          drawSample(ctx, l, i);
          return c.toDataURL();
        }
        seen.add(signature(items[index]));
        for (const { j, score } of ranked) {
          if (j === index || score >= 100 || extras.childElementCount >= n - 1)
            continue;
          const item = items[j],
            id = signature(item);
          if (seen.has(id)) continue;
          seen.add(id);
          const button = document.createElement("button"),
            thumb = canvas(72);
          drawSample(thumb.getContext("2d"), item.l, item.i);
          const disabled = excluded.get(item.l) ?? new Set();
          excluded.set(item.l, disabled);
          button.setAttribute(
            "aria-label",
            t("sampleVariants") + " " + char + " " + (j + 1),
          );
          button.setAttribute("aria-pressed", !disabled.has(item.i));
          if (!disabled.has(item.i)) selected.get(char).push(j);
          button.onclick = () => {
            if (disabled.has(item.i)) disabled.delete(item.i);
            else disabled.add(item.i);
            forms(index);
          };
          button.append(thumb);
          extras.append(button);
        }
      }
      forms(pos >= 0 ? pos : ranked[0].j);
      pick.onclick = () => {
        const index = (selected.get(char)[0] + 1) % items.length;
        choices.set(char, items[index]);
        forms(index);
      };
      cell.append(label, pick, extras);
      grid.append(cell);
    }
    count();
  }
  $("ocrWarning").hidden =
    $("ocr").value === "off" || lines.some((l) => l.words.length);
  const list = $("lines");
  function showPage() {
    list.replaceChildren();
    $("transcript").value = "";
    const current = lines.filter(
      (l) => l.page === Number($("writingPage").value),
    );
    for (const [index, l] of current.entries()) {
      const wrap = document.createElement("div"),
        view = canvas(l.strip.width, l.strip.height),
        input = document.createElement("input");
      input.type = "text";
      input.maxLength = 180;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = t("lineText") + " " + (index + 1);
      input.setAttribute("aria-label", input.placeholder);
      input.value = l.value;
      const tools = document.createElement("div");
      tools.className = "rowTools";
      const badge = document.createElement("small");
      function confidence() {
        badge.textContent =
          l.value.length > 180
            ? t("tooLong")
            : l.corrected || !l.words.length
              ? ""
              : t("confidence") +
                " " +
                Math.round(Math.min(...l.words.map((a) => a.confidence))) +
                "%";
      }
      confidence();
      const cut = document.createElement("select");
      cut.setAttribute("aria-label", t("split"));
      for (let i = 10; i <= 90; i += 5)
        cut.add(new Option(i + "%", i, false, i === 50));
      function change(split) {
        const idx = lines.indexOf(l),
          count = split ? 1 : 2;
        const old = lines.slice(idx, idx + count);
        const text = old
          .map((row) => row.value)
          .join(" ")
          .trim();
        if (!split && text.length > 180) {
          alert(t("tooLong"));
          return;
        }
        let rows;
        try {
          rows = reshape(old, split ? Number(cut.value) : 0);
        } catch {
          alert(t("noLines"));
          return;
        }
        const pos = input.selectionStart || input.value.length;
        for (const [i, row] of rows.entries()) {
          row.value = split
            ? (i ? l.value.slice(pos) : l.value.slice(0, pos)).trim()
            : text;
          row.corrected = true;
          Object.assign(row, segment(row, row.value));
        }
        lines.splice(idx, count, ...rows);
        showPage();
        list.children[index]?.scrollIntoView({ block: "nearest" });
      }
      const split = document.createElement("button");
      split.textContent = t("split");
      split.onclick = () => change(true);
      tools.append(badge);
      if (l.alternatives?.length) {
        const alternate = document.createElement("button");
        alternate.textContent = t("otherRead");
        const hint = () =>
          (alternate.title =
            saved.get(l.alternatives[0])?.value ??
            l.alternatives[0].map((w) => w.text).join(" "));
        hint();
        alternate.onclick = () => {
          // Keep manual text available when cycling through recognition candidates.
          // Zachowaj ręczną korektę przy zmianie propozycji odczytu.
          const next = l.alternatives.shift();
          l.alternatives.push(l.words);
          const previous = {
            value: l.value,
            corrected: l.corrected,
            cuts: l.cuts,
          };
          saved.set(l.words, previous);
          l.words = next;
          const restored = saved.get(next);
          input.value = restored?.value ?? next.map((w) => w.text).join(" ");
          update();
          l.corrected = restored?.corrected ?? false;
          if (restored) {
            l.cuts = restored.cuts;
            draw();
          }
          confidence();
          hint();
          render();
        };
        tools.append(alternate);
      }
      tools.append(cut, split);
      if (index < current.length - 1) {
        const merge = document.createElement("button");
        merge.textContent = t("joinRows");
        merge.onclick = () => change(false);
        tools.append(merge);
      }
      let boundary = 1;
      view.setAttribute("role", "slider");
      view.setAttribute("aria-label", t("cutKeys"));
      view.title = t("cutKeys");
      function draw() {
        boundary = Math.max(1, Math.min(boundary, l.cuts.length - 2));
        view.tabIndex = l.cuts.length >= 3 ? 0 : -1;
        view.setAttribute("aria-valuemin", l.cuts[boundary - 1] + 1 || 0);
        view.setAttribute("aria-valuemax", l.cuts[boundary + 1] - 1 || 0);
        view.setAttribute("aria-valuenow", l.cuts[boundary] || 0);
        view.setAttribute(
          "aria-valuetext",
          boundary +
            " / " +
            Math.max(0, l.cuts.length - 2) +
            " · " +
            (l.cuts[boundary] || 0) +
            " px",
        );
        const ctx = view.getContext("2d");
        ctx.drawImage(l.strip, 0, 0);
        ctx.fillStyle = "#374fea";
        const thick = Math.max(1, Math.round(view.width / 650));
        for (const x of l.cuts.slice(1, -1))
          ctx.fillRect(x - thick / 2, 0, thick, view.height);
        if (document.activeElement === view && l.cuts.length >= 3) {
          ctx.fillStyle = "#be3500";
          ctx.fillRect(l.cuts[boundary] - thick, 0, 2 * thick, view.height);
        }
      }
      view.onfocus = view.onblur = draw;
      view.onkeydown = (e) => {
        if (
          l.cuts.length < 3 ||
          !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
        )
          return;
        e.preventDefault();
        if (e.key === "ArrowUp" || e.key === "ArrowDown")
          boundary += e.key === "ArrowUp" ? -1 : 1;
        else {
          const delta = (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1);
          l.cuts[boundary] = Math.max(
            l.cuts[boundary - 1] + 1,
            Math.min(l.cuts[boundary + 1] - 1, l.cuts[boundary] + delta),
          );
          render();
        }
        draw();
      };
      function update() {
        l.value = input.value;
        l.corrected = true;
        confidence();
        excluded.delete(l);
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
          if (Math.abs(x - l.cuts[i]) < Math.abs(x - l.cuts[moving]))
            moving = i;
        boundary = moving;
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
      draw();
      const area = document.createElement("div");
      area.className = "strip";
      view.style.minWidth = Math.round((36 * view.width) / view.height) + "px";
      area.append(view);
      wrap.append(area, input, tools);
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
  }
  $("writingPage").onchange = showPage;
  showPage();
  $("acceptSamples").onclick = () => {
    render();
    const glyphs = [],
      invalid = [];
    for (const [char, items] of groups)
      if (!skip.has(char)) {
        for (const [v, index] of selected.get(char).entries()) {
          const { l, i } = items[index];
          const g = sample(l, i);
          if (g) glyphs.push({ ...g, v });
          else invalid.push(char);
        }
      }
    if (invalid.length) {
      alert(t("emptySamples") + " " + invalid.join(" "));
      return;
    }
    if (commit(glyphs)) dialog.close();
  };
  dialog.onclose = () => {
    clearTimeout(timer);
    $("writingPage").onchange = $("sampleVariants").onchange = null;
    $("transcript").value = "";
    $("bulk").open = false;
    $("pasteText").onclick = $("acceptSamples").onclick = dialog.onclose = null;
    list.replaceChildren();
    $("sampleGrid").replaceChildren();
  };
  dialog.showModal();
}
