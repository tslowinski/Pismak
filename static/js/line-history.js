import { refineCuts } from "../../app/processing/writing";

// Keep the original row objects so chosen samples survive undo. Never copy
// page images. Only a split or join keeps extra strips in the history.
// Przy cofnięciu przywracamy te same wiersze wraz z wyborem próbek.
// Tylko podział lub połączenie wymaga zachowania dodatkowych wycinków.
export function lineHistory(lines, excluded, $, refresh) {
  const undo = [],
    redo = [];
  let typing;
  function buttons() {
    $("undoLines").disabled = !undo.length;
    $("redoLines").disabled = !redo.length;
  }
  function capture(rows, replace) {
    const first = rows[0];
    const state = rows.map((row) => ({
      row,
      excluded: excluded.has(row) ? new Set(excluded.get(row)) : null,
      data: {
        value: row.value,
        corrected: row.corrected,
        reviewed: row.reviewed,
        confirmed: row.confirmed,
        words: row.words,
        alternatives: row.alternatives?.slice(),
        chars: row.chars,
        cuts: row.cuts.slice(),
        vertical: row.vertical,
        fixed: new Set(row.fixed),
      },
    }));
    return {
      start: lines.indexOf(first),
      page: first.page,
      replace,
      state,
      pixels:
        rows.length === replace
          ? 0
          : rows.reduce((n, r) => n + r.strip.width * r.strip.height, 0),
    };
  }
  function remember(rows, replace = rows.length, isTyping = false) {
    if (isTyping && typing === rows[0] && !redo.length) return;
    typing = isTyping ? rows[0] : null;
    undo.push(capture(rows, replace));
    while (
      undo.length > 25 ||
      (undo.length > 1 && undo.reduce((n, e) => n + e.pixels, 0) > 8000000)
    )
      undo.shift();
    redo.length = 0;
    buttons();
  }
  function replay(from, to) {
    if (!from.length) return;
    typing = null;
    const { start, page, replace, state } = from.pop();
    to.push(capture(lines.slice(start, start + replace), state.length));
    const restored = state.map(({ row, data, excluded: disabled }) => {
      Object.assign(row, data);
      if (disabled) excluded.set(row, disabled);
      else excluded.delete(row);
      refineCuts(row);
      return row;
    });
    lines.splice(start, replace, ...restored);
    buttons();
    refresh(page, restored[0]);
  }
  $("undoLines").onclick = () => replay(undo, redo);
  $("redoLines").onclick = () => replay(redo, undo);
  buttons();
  return {
    remember,
    endTyping() {
      typing = null;
    },
  };
}

// Map explicit cuts through a local transcript edit. Positions are character
// indices (not UTF-16 offsets). A cut right at an insertion is ambiguous.
// Zachowujemy granice poza zmienionym fragmentem, bez odwracania kolejności.
export function retainCuts(line, next) {
  const a = line.chars,
    b = next.chars,
    m = a.length,
    n = b.length;
  const fixed = new Set();
  if (!line.fixed?.size || !m || !n) return { ...next, fixed };
  if (m === n)
    return {
      ...next,
      cuts: line.cuts.slice(),
      vertical: line.vertical,
      fixed: new Set(line.fixed),
    };
  let left = 0,
    right = 0;
  while (left < Math.min(m, n) && a[left] === b[left]) left++;
  while (right < Math.min(m, n) - left && a[m - 1 - right] === b[n - 1 - right])
    right++;
  const replacement = left + right < Math.min(m, n);
  const cuts = next.cuts.slice(),
    width = cuts[n];
  let last = 0;
  for (const i of [...line.fixed].sort((a, b) => a - b)) {
    let k;
    if (i < left || (replacement && i === left)) k = i;
    else if (i > m - right || (replacement && i === m - right)) k = i + n - m;
    else continue;
    if (k <= last || k >= n) continue;
    const x = line.cuts[i];
    // A narrow crop still needs one column per character.
    if (x < cuts[last] + k - last || x > width - (n - k)) continue;
    cuts[k] = x;
    fixed.add(k);
    last = k;
  }
  // Limit automatic cuts to the free space between the remaining anchors.
  let start = 0;
  for (const end of [...fixed, n]) {
    const count = end - start;
    const available = cuts[end] - cuts[start];
    const min = Math.max(1, Math.floor((available / count) * 0.2));
    for (let i = start + 1; i < end; i++) {
      const lo = cuts[i - 1] + min,
        hi = cuts[end] - (end - i) * min;
      // If the suggested cut would clip a neighbour, share the remaining width.
      if (cuts[i] < lo || cuts[i] > hi)
        cuts[i] = Math.round(
          cuts[i - 1] + (cuts[end] - cuts[i - 1]) / (end - i + 1),
        );
    }
    start = end;
  }
  return { ...next, cuts, fixed };
}
