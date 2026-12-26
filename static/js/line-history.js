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
