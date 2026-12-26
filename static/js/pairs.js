import { MAX_PAIRS } from "./project";

// The first variant of each character is shown without shaping. This isolates
// the signed advance change even before the next OpenType build.
export function pairEditor($, t, save) {
  const first = $("pairFirst"),
    second = $("pairSecond"),
    slider = $("pairDelta");
  let stored = {},
    chars = new Set();
  const key = () => first.value + second.value;
  const signed = (n) => (n > 0 ? "+" + n : String(n));
  function paint() {
    const n = Number(slider.value);
    $("pairValue").value = signed(n);
    $("pairA").textContent = first.value;
    $("pairB").textContent = second.value;
    $("pairA").style.marginRight = n / 1000 + "em";
    const full =
      !Object.hasOwn(stored, key()) && Object.keys(stored).length >= MAX_PAIRS;
    $("pairFull").hidden = !full;
    $("savePair").disabled = full || stored[key()] === n;
  }
  function select() {
    slider.value = stored[key()] ?? 0;
    paint();
  }
  first.onchange = second.onchange = select;
  slider.oninput = paint;
  $("savePair").onclick = () =>
    save({ ...stored, [key()]: Number(slider.value) });
  function list() {
    const entries = Object.entries(stored);
    $("pairCount").textContent = entries.length || "";
    $("pairList").replaceChildren(
      ...entries.map(([pair, delta]) => {
        const [a, b] = pair;
        const row = document.createElement("li");
        const choose = document.createElement("button");
        choose.textContent = pair + "  ·  " + signed(delta);
        choose.disabled = !chars.has(a) || !chars.has(b);
        if (choose.disabled) choose.textContent += " · " + t("pairInactive");
        choose.onclick = () => {
          first.value = a;
          second.value = b;
          select();
          slider.focus();
        };
        const remove = document.createElement("button");
        remove.className = "link";
        remove.textContent = t("deletePair");
        remove.setAttribute("aria-label", t("deletePair") + " " + pair);
        remove.onclick = () => {
          const next = { ...stored };
          delete next[pair];
          save(next);
        };
        row.append(choose, remove);
        return row;
      }),
    );
  }
  return (entries, pairs = {}) => {
    stored = pairs;
    chars = new Set(
      entries.map(([ch]) => ch).filter((ch) => [...ch].length === 1),
    );
    $("pairEditor").hidden = !chars.size && !Object.keys(stored).length;
    $("pairControls").hidden = !chars.size;
    for (const input of [first, second]) {
      const old = input.value;
      input.replaceChildren(...Array.from(chars, (ch) => new Option(ch, ch)));
      if (chars.has(old)) input.value = old;
      else if (input === second && chars.size > 1) input.selectedIndex = 1;
    }
    select();
    list();
  };
}
