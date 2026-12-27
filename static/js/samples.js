import { cutControls } from "./cut-controls";
import { transcriptTools } from "./transcript";
import { lineHistory, retainCuts } from "./line-history";
import {
  wordSuggestions,
  segment,
  assess,
  refineCuts,
  sample,
  drawSample,
  reshape,
} from "../../app/processing/writing";
import { canvas } from "../../app/templates/sheet";
import { valid } from "./project";

export function reviewWriting(
  lines,
  $,
  t,
  commit,
  hasGrids = false,
  preferred = null,
) {
  const exercise = lines.some((l) => l.model !== undefined);
  $("modelHint").hidden = !exercise;
  $("gridsOnly").hidden = !hasGrids;
  $("gridsOnly").onclick = async () => {
    if (await commit([])) dialog.close();
  };
  const dialog = $("samples"),
    choices = new Map(),
    skip = new Set(),
    encountered = new Set();
  let groups, timer, selected;
  const pages = [...new Set(lines.map((l) => l.page))];
  const readings = new WeakMap(),
    excluded = new WeakMap(),
    saved = new WeakMap();
  $("pageChoice").hidden = pages.length === 1;
  $("writingPage").replaceChildren(
    ...pages.map((page) => new Option(String(page + 1), page)),
  );
  $("onlyRisk").checked = false;
  $("onlyRisk").onchange = render;
  $("sampleVariants").value = "1";
  $("sampleVariants").onchange = render;
  for (const l of lines) {
    l.value = l.short
      ? ""
      : (l.model ??
        l.words.map((a) => a.text).join(l.digits || l.personal ? "" : " "));
    if (l.joined) {
      const phrase = l.words
        .map((word, i) => {
          const prev = l.words[i - 1];
          return (
            (prev &&
            word.x - prev.x - prev.w > Math.max(4, l.strip.height * 0.3)
              ? " "
              : "") + word.text
          );
        })
        .join("");
      if (phrase.length <= 180) l.value = phrase;
    }
    Object.assign(l, segment(l, l.value));
    refineCuts(l);
  }
  function render() {
    clearTimeout(timer);
    groups = new Map();
    selected = new Map();
    const lineNumbers = new Map(),
      pageCounts = new Map();
    for (const l of lines) {
      pageCounts.set(l.page, (pageCounts.get(l.page) || 0) + 1);
      lineNumbers.set(
        l,
        l.rule === undefined ? pageCounts.get(l.page) : l.rule + 1,
      );
    }
    for (const l of lines)
      l.chars.forEach((c, i) => {
        if (!valid(c)) return;
        if (preferred?.size && !encountered.has(c)) {
          encountered.add(c);
          if (!preferred.has(c)) skip.add(c);
        }
        if (!groups.has(c)) groups.set(c, []);
        groups.get(c).push({ l, i });
      });
    const grid = $("sampleGrid");
    grid.replaceChildren();
    const flags = new Set();
    function count() {
      const risks = flags.size;
      $("riskCount").textContent = risks;
      const n = [...groups.keys()].filter((c) => !skip.has(c)).length;
      $("sampleCount").textContent = n + " / " + groups.size;
      $("acceptSamples").disabled = !n;
    }
    for (const [char, items] of groups) {
      const cell = document.createElement("div"),
        pick = document.createElement("button"),
        label = document.createElement("label"),
        include = document.createElement("input"),
        counter = document.createElement("span"),
        note = document.createElement("small"),
        source = document.createElement("a");
      source.href = "#lines";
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
        source.textContent =
          t("page") +
          " " +
          (l.page + 1) +
          " · " +
          t("rowNumber") +
          " " +
          lineNumbers.get(l);
        source.setAttribute(
          "aria-label",
          t("sampleOrigin") + " " + char + " · " + source.textContent,
        );
        source.onclick = (event) => {
          event.preventDefault();
          if (l.chars[j] !== char) return render();
          if (Number($("writingPage").value) !== l.page) {
            $("writingPage").value = l.page;
            showPage();
          }
          const target = editors.get(l);
          if (target) target(j);
        };
        counter.textContent =
          i + 1 + " / " + items.length + (items.length > 1 ? " ↻" : "");
      }
      const ranked = items.map(({ l, i }, j) => ({ j, ...assess(l, i) }));
      function quality() {
        const reasons = new Set(
          selected
            .get(char)
            .flatMap((index) => assess(items[index].l, items[index].i).reasons),
        );
        if (reasons.size) flags.add(char);
        else flags.delete(char);
        note.textContent = [...reasons].map(t).join(" · ");
        cell.classList.toggle("risk", !!reasons.size);
        cell.hidden = $("onlyRisk").checked && !reasons.size;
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
        if (n === 1) return quality();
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
            count();
          };
          button.append(thumb);
          extras.append(button);
        }
        quality();
      }
      forms(pos >= 0 ? pos : ranked[0].j);
      pick.onclick = () => {
        const index = (selected.get(char)[0] + 1) % items.length;
        choices.set(char, items[index]);
        forms(index);
        count();
      };
      cell.append(label, pick, source, extras, note);
      grid.append(cell);
    }
    count();
  }
  $("ocrWarning").textContent = t(
    lines.some((l) => l.joined)
      ? "joinedEmpty"
      : lines.some((l) => l.personal)
        ? "personalEmpty"
        : lines.some((l) => l.digits)
          ? "digitsEmpty"
          : "noOcr",
  );
  $("ocrWarning").hidden =
    exercise || $("ocr").value === "off" || lines.some((l) => l.words.length);
  const list = $("lines");
  const drafts = new Map();
  let activePage;
  const { remember, endTyping } = lineHistory(
    lines,
    excluded,
    $,
    (page, row) => {
      $("writingPage").value = page;
      showPage();
      const index = lines.filter((l) => l.page === page).indexOf(row);
      list.children[index]?.scrollIntoView({ block: "nearest" });
    },
  );
  const editors = new Map();
  const positions = new WeakMap();
  function showPage() {
    editors.clear();
    list.replaceChildren();
    if (activePage !== undefined) drafts.set(activePage, $("transcript").value);
    activePage = $("writingPage").value;
    $("transcript").value = drafts.get(activePage) ?? "";
    const current = lines.filter(
      (l) => l.page === Number($("writingPage").value),
    );
    let bulk = false;
    for (const [index, l] of current.entries()) {
      const wrap = document.createElement("div"),
        view = canvas(l.strip.width, l.strip.height),
        input = document.createElement("input");
      input.type = "text";
      input.maxLength = 180;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = t("lineText") + " " + ((l.rule ?? index) + 1);
      input.setAttribute("aria-label", input.placeholder);
      input.value = l.value;
      const tools = document.createElement("div");
      tools.className = "rowTools";
      const badge = document.createElement("small");
      const suggestions = document.createElement("details");
      suggestions.className = "ocrWords";
      function confidence() {
        const pending = l.confirmed
          ? []
          : l.words.filter(
              (word) => !l.corrected || (l.reviewed && !l.reviewed.has(word)),
            );
        const options = wordSuggestions(l);
        suggestions.hidden = !options.length;
        suggestions.replaceChildren();
        if (options.length) {
          const summary = document.createElement("summary");
          summary.textContent =
            t(
              l.personal
                ? "patternSuggestions"
                : l.digits
                  ? "digitSuggestions"
                  : "wordSuggestions",
            ) +
            " · " +
            options.length;
          suggestions.append(summary);
          for (const {
            index,
            start,
            word,
            alternative,
            replacement,
          } of options) {
            const use = document.createElement("button");
            use.textContent = index + 1 + ". " + word + " → " + alternative;
            use.onclick = () => {
              remember([l]);
              const reviewed = new Set(l.reviewed);
              reviewed.add(l.words[index]);
              input.value = replacement;
              update(reviewed);
              render();
              input.focus();
              input.setSelectionRange(start, start + alternative.length);
            };
            suggestions.append(use);
          }
        }

        badge.textContent =
          l.rule !== undefined && !l.corrected
            ? t("rowNumber") +
              " " +
              (l.rule + 1) +
              " · " +
              t(
                l.confirmed
                  ? "modelChecked"
                  : l.model
                    ? "fromModel"
                    : "lineText",
              )
            : l.value.length > 180
              ? t("tooLong")
              : !pending.length
                ? ""
                : t(
                    l.personal
                      ? "patternMatch"
                      : l.digits
                        ? "digitConfidence"
                        : "confidence",
                  ) +
                  " " +
                  Math.round(Math.min(...pending.map((a) => a.confidence))) +
                  (l.personal || l.digits ? "/100" : "%");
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
        let pos = input.selectionStart ?? input.value.length;
        // Never bisect a surrogate pair or separate an accent from its letter.
        if (pos > 0 && /[\uDC00-\uDFFF]/u.test(l.value[pos] ?? "")) pos++;
        if (pos > 0) pos += l.value.slice(pos).match(/^\p{M}*/u)[0].length;
        for (const [i, row] of rows.entries()) {
          row.value = split
            ? (i ? l.value.slice(pos) : l.value.slice(0, pos)).trim()
            : text;
          row.sheet = l.sheet;
          row.corrected = true;
          Object.assign(row, segment(row, row.value));
          refineCuts(row);
        }
        remember(old, rows.length);
        lines.splice(idx, count, ...rows);
        showPage();
        list.children[index]?.scrollIntoView({ block: "nearest" });
      }
      const split = document.createElement("button");
      split.textContent = t("split");
      split.onclick = () => change(true);
      tools.append(badge);
      let checkButton;
      if (l.personal && l.words.length) {
        const check = document.createElement("button");
        check.textContent = t("confirmModel");
        check.setAttribute("aria-pressed", !!l.confirmed);
        check.onclick = () => {
          remember([l]);
          l.confirmed = !l.confirmed;
          check.setAttribute("aria-pressed", l.confirmed);
          confidence();
          render();
        };
        tools.append(check);
        checkButton = check;
      }
      if (l.model && !l.short) {
        const verified = document.createElement("button");
        verified.textContent = t("confirmModel");
        verified.setAttribute("aria-pressed", !!l.confirmed);
        verified.hidden = !!l.corrected;
        verified.onclick = () => {
          remember([l]);
          l.confirmed = !l.confirmed;
          verified.setAttribute("aria-pressed", l.confirmed);
          confidence();
          render();
        };
        input.addEventListener("input", () => {
          verified.hidden = true;
        });
        tools.append(verified);
      }
      if (l.short) {
        const hint = document.createElement("p");
        hint.textContent = t("shortModel") + " " + l.model;
        wrap.append(hint);
      }
      if (l.alternatives?.length) {
        const alternate = document.createElement("button");
        if (!readings.has(l)) readings.set(l, [l.words, ...l.alternatives]);
        const order = readings.get(l);
        const hint = () => {
          alternate.textContent =
            t("otherRead") +
            " · " +
            (order.indexOf(l.words) + 1) +
            " / " +
            order.length;
          alternate.title =
            saved.get(l.alternatives[0])?.value ??
            l.alternatives[0].map((w) => w.text).join(" ");
        };
        hint();
        alternate.onclick = () => {
          // Keep manual text available when cycling through recognition candidates.
          // Zachowaj ręczną korektę przy zmianie propozycji odczytu.
          remember([l]);
          const next = l.alternatives.shift();
          l.alternatives.push(l.words);
          const previous = {
            value: l.value,
            corrected: l.corrected,
            reviewed: l.reviewed,
            cuts: l.cuts.slice(),
            vertical: l.vertical,
            fixed: new Set(l.fixed),
          };
          saved.set(l.words, previous);
          l.words = next;
          const restored = saved.get(next);
          input.value = restored?.value ?? next.map((w) => w.text).join(" ");
          update(undefined, false);
          l.corrected = restored?.corrected ?? false;
          l.reviewed = restored?.reviewed;
          if (restored) {
            l.cuts = restored.cuts.slice();
            l.vertical = restored.vertical;
            l.fixed = new Set(restored.fixed);
            refineCuts(l);
            draw();
          }
          confidence();
          hint();
          render();
        };
        tools.append(alternate);
      }
      tools.append(cut, split);
      if (index < current.length - 1 && current[index + 1].sheet === l.sheet) {
        const merge = document.createElement("button");
        merge.textContent = t("joinRows");
        merge.onclick = () => change(false);
        tools.append(merge);
      }
      const auto = document.createElement("button");
      auto.textContent = t("resetCuts");
      auto.onclick = () => {
        remember([l]);
        l.fixed = new Set();
        Object.assign(l, segment(l, l.value));
        refineCuts(l);
        draw();
        render();
      };
      tools.append(auto);
      const area = document.createElement("div");
      area.className = "strip";
      view.style.minWidth = Math.round((36 * view.width) / view.height) + "px";
      area.append(view);
      let moving, original, pointer;
      const position = positions.get(l) ?? { index: 1, zoom: false };
      positions.set(l, position);
      const controls = cutControls(t, area, view, position, moveCut, draw);
      tools.append(controls.toggle);
      function moveCut(delta) {
        if (moving || l.cuts.length < 3) return;
        const i = position.index;
        const x = Math.max(
          l.cuts[i - 1] + 1,
          Math.min(l.cuts[i + 1] - 1, l.cuts[i] + delta),
        );
        if (x === l.cuts[i]) return;
        remember([l]);
        l.cuts[i] = x;
        (l.fixed ??= new Set()).add(i);
        refineCuts(l);
        render();
        draw();
        controls.reveal();
      }
      function draw() {
        auto.hidden = !l.fixed?.size;
        position.index = Math.max(
          1,
          Math.min(position.index, l.cuts.length - 2),
        );
        const adjustable = l.cuts.length >= 3;
        view.tabIndex = adjustable ? 0 : -1;
        view.setAttribute("role", adjustable ? "slider" : "img");
        view.title = adjustable ? t("cutKeys") : t("scanView");
        view.setAttribute("aria-label", view.title);
        if (adjustable) {
          const i = position.index;
          view.setAttribute("aria-valuemin", l.cuts[i - 1] + 1);
          view.setAttribute("aria-valuemax", l.cuts[i + 1] - 1);
          view.setAttribute("aria-valuenow", l.cuts[i]);
          const pair = l.chars[i - 1] + " | " + l.chars[i];
          view.setAttribute(
            "aria-valuetext",
            pair +
              " · " +
              i +
              " / " +
              (l.cuts.length - 2) +
              " · " +
              l.cuts[i] +
              " px",
          );
        } else {
          for (const attr of ["min", "max", "now", "text"])
            view.removeAttribute("aria-value" + attr);
        }
        controls.refresh(l);
        const ctx = view.getContext("2d");
        ctx.drawImage(l.strip, 0, 0);
        ctx.fillStyle = "#374fea";
        const thick = Math.max(1, Math.round(view.width / 650));
        for (let i = 1; i < l.cuts.length - 1; i++) {
          const path = l.seams.get(i),
            active =
              (document.activeElement === view || !controls.panel.hidden) &&
              i === position.index;
          ctx.strokeStyle = active ? "#be3500" : "#374fea";
          ctx.lineWidth = active ? thick * 2 : thick;
          ctx.beginPath();
          if (path)
            for (let y = 0; y < path.length; y++) ctx.lineTo(path[y], y);
          else {
            ctx.moveTo(l.cuts[i], 0);
            ctx.lineTo(l.cuts[i], view.height);
          }
          ctx.stroke();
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
          position.index += e.key === "ArrowUp" ? -1 : 1;
        else {
          moveCut((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1));
          return;
        }
        draw();
        controls.reveal();
      };
      function update(reviewed, keepCuts = true) {
        // Editing one OCR word does not approve every other word in the row.
        // Korekta jednego słowa nie potwierdza pozostałych odczytów.
        if (!bulk && !reviewed && l.words.length) {
          const words =
            l.digits || l.personal
              ? [...input.value.normalize("NFC").replace(/\s/gu, "")]
              : input.value.trim().split(/\s+/u);
          if (words.length === l.words.length)
            reviewed = new Set(
              l.words.filter((word, i) => word.text !== words[i]),
            );
        }
        if (l.personal) {
          if (!bulk && l.words.length) reviewed ??= new Set();
          l.confirmed = false;
          checkButton?.setAttribute("aria-pressed", false);
        }
        l.reviewed = reviewed;
        l.value = input.value;
        l.corrected = true;
        confidence();
        excluded.delete(l);
        // Preserve the crop geometry when only labels change.
        // Sama zmiana opisów nie przesuwa ręcznie rozdzielonych próbek.
        const next = segment(l, input.value);
        Object.assign(
          l,
          keepCuts ? retainCuts(l, next) : { ...next, fixed: new Set() },
        );
        refineCuts(l);
        draw();
      }
      input.onblur = endTyping;
      input.oninput = () => {
        if (!bulk) remember([l], 1, true);
        update();
        clearTimeout(timer);
        $("acceptSamples").disabled = true;
        timer = setTimeout(render, 180);
      };
      const coord = (e) =>
        Math.round(
          ((e.clientX - view.getBoundingClientRect().left) * view.width) /
            view.getBoundingClientRect().width,
        );
      view.onpointerdown = (e) => {
        if (l.cuts.length < 3 || moving || !e.isPrimary || e.button !== 0)
          return;
        pointer = e.pointerId;
        original = null;
        const x = coord(e);
        moving = 1;
        for (let i = 2; i < l.cuts.length - 1; i++)
          if (Math.abs(x - l.cuts[i]) < Math.abs(x - l.cuts[moving]))
            moving = i;
        position.index = moving;
        draw();
        view.setPointerCapture(e.pointerId);
      };
      view.onpointermove = (e) => {
        if (!moving || pointer !== e.pointerId || !e.buttons) return;
        original ??= l.cuts[moving];
        l.seams.clear();
        l.cuts[moving] = Math.max(
          l.cuts[moving - 1] + 1,
          Math.min(l.cuts[moving + 1] - 1, coord(e)),
        );
        draw();
      };
      function finishCut(e, commit) {
        if (!moving || pointer !== e.pointerId) return;
        const index = moving;
        moving = 0;
        if (original == null) return;
        const next = l.cuts[index];
        l.cuts[index] = original;
        if (commit && next !== original) {
          remember([l]);
          (l.fixed ??= new Set()).add(index);
          l.cuts[index] = next;
        }
        refineCuts(l);
        draw();
        render();
      }
      view.onpointerup = (e) => finishCut(e, true);
      view.onpointercancel = view.onlostpointercapture = (e) =>
        finishCut(e, false);
      draw();
      editors.set(l, (j) => {
        // Map normalized code points back to UTF-16 offsets in the original input.
        // Zaznacz cały znak razem z jego akcentami w oryginalnym tekście.
        const requested = j;
        let start, end;
        for (const m of input.value.matchAll(/[^\s\p{C}]\p{M}*/gu)) {
          const count = [...m[0].normalize("NFC")].length;
          if (j < count) {
            start = m.index;
            end = m.index + m[0].length;
            break;
          }
          j -= count;
        }
        input.focus({ preventScroll: true });
        if (start !== undefined) input.setSelectionRange(start, end);
        wrap.scrollIntoView({ block: "center" });
        const mid = (l.cuts[requested] + l.cuts[requested + 1]) / 2;
        area.scrollLeft =
          (mid * view.clientWidth) / view.width - area.clientWidth / 2;
        position.index = requested + 1;
        draw();
      });
      wrap.append(area, controls.panel, input, tools, suggestions);
      list.append(wrap);
      if (position.zoom) requestAnimationFrame(controls.reveal);
    }
    const inputs = [...list.querySelectorAll("input")];
    transcriptTools($, t, inputs, Number(activePage) + 1, (text) => {
      remember(current);
      bulk = true;
      inputs.forEach((field, i) => {
        field.value = text[i];
        field.dispatchEvent(new Event("input"));
      });
      bulk = false;
      render();
      $("bulk").open = false;
    });
    render();
  }
  $("writingPage").onchange = showPage;
  showPage();
  $("acceptSamples").onclick = async () => {
    render();
    const glyphs = [],
      pending = new Set(),
      invalid = [];
    for (const [char, items] of groups)
      if (!skip.has(char)) {
        for (const [v, index] of selected.get(char).entries()) {
          const { l, i } = items[index];
          if (l.personal && assess(l, i).pendingPattern) pending.add(char);
          const g = sample(l, i);
          if (g) glyphs.push({ ...g, v, sheet: l.sheet });
          else invalid.push(char);
        }
      }
    if (invalid.length) {
      alert(t("emptySamples") + " " + invalid.join(" "));
      return;
    }
    if (
      pending.size &&
      !confirm(t("confirmPatterns") + " " + [...pending].join(" "))
    )
      return;
    if (await commit(glyphs)) dialog.close();
  };
  dialog.onclose = () => {
    clearTimeout(timer);
    $("onlyRisk").onchange =
      $("writingPage").onchange =
      $("sampleVariants").onchange =
        null;
    $("transcript").value = "";
    $("bulk").open = false;
    $("undoLines").onclick =
      $("redoLines").onclick =
      $("gridsOnly").onclick =
      $("textFile").onchange =
      $("transcript").oninput =
      $("openTranscript").onclick =
      $("saveTranscript").onclick =
      $("pasteText").onclick =
      $("acceptSamples").onclick =
      dialog.onclose =
        null;
    list.replaceChildren();
    $("sampleGrid").replaceChildren();
  };
  dialog.showModal();
}
