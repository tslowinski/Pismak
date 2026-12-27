// The canvas uses its original pixel grid. Only its CSS size changes.
// Powiększenie zmienia tylko rozmiar podglądu. Jedno kliknięcie to jeden piksel próbki.
export function cutControls(t, area, view, state, move, draw) {
  function button(key, action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t(key);
    b.onclick = action;
    return b;
  }
  const panel = document.createElement("div"),
    label = document.createElement("output");
  panel.className = "cutControls";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", t("adjustCuts"));
  function reveal() {
    if (!area.isConnected || !state.zoom) return;
    const x = Number(view.getAttribute("aria-valuenow"));
    area.scrollLeft =
      (x * view.clientWidth) / view.width - area.clientWidth / 2;
  }
  const toggle = button("adjustCuts", () => {
    state.zoom = !state.zoom;
    draw();
    if (!state.zoom) area.scrollLeft = 0;
    reveal();
  });
  function jump(direction) {
    state.index += direction;
    draw();
    reveal();
  }
  const previous = button("previousCut", () => jump(-1)),
    next = button("nextCut", () => jump(1)),
    left = button("cutLeft", () => move(-1)),
    right = button("cutRight", () => move(1));
  panel.append(label, previous, next, left, right);
  function refresh(line) {
    const i = state.index,
      n = line.cuts.length - 2;
    toggle.hidden = n < 1;
    panel.hidden = n < 1 || !state.zoom;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    area.classList.toggle("zoomCuts", !panel.hidden);
    if (panel.hidden) return;
    previous.disabled = i <= 1;
    next.disabled = i >= n;
    left.disabled = line.cuts[i] <= line.cuts[i - 1] + 1;
    right.disabled = line.cuts[i] >= line.cuts[i + 1] - 1;
    const pair = line.chars[i - 1] + " | " + line.chars[i];
    const value = pair + " · " + view.getAttribute("aria-valuetext");
    if (label.textContent !== value) label.textContent = value;
  }
  return { toggle, panel, refresh, reveal };
}
