import { download } from "./download";

// Keep empty rows positional. Only remove the final newline often inserted
// by text editors if there is exactly one more row than the scan contains.
// Pusty wiersz pomija próbkę i nie przesuwa późniejszych etykiet.
function parse(text, count) {
  const rows = text
    .replace(/^\uFEFF/u, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  if (rows.length === count + 1 && rows.at(-1) === "") rows.pop();
  return rows.map((row) => row.replace(/\t/g, " ").normalize("NFC"));
}

export function transcriptTools($, t, inputs, number, apply) {
  const box = $("transcript"),
    status = $("textStatus"),
    file = $("textFile"),
    match = $("pasteText");
  function update() {
    const rows = parse(box.value, inputs.length);
    const long = rows.findIndex((s) => s.length > 180);
    const bad = rows.some((s) => /\p{Cc}/u.test(s));
    status.textContent = bad
      ? t("badTranscript")
      : long >= 0
        ? t("draftLimit") + " · " + (long + 1)
        : t("draftLines") +
          " " +
          (box.value ? rows.length : 0) +
          " / " +
          inputs.length;
    match.disabled =
      bad || long >= 0 || rows.length !== inputs.length || !box.value.trim();
    return rows;
  }
  box.oninput = update;
  update();
  $("saveTranscript").onclick = () =>
    download(
      inputs.map((field) => field.value).join("\r\n") + "\r\n",
      "Pismak-" + number + ".txt",
      "text/plain;charset=utf-8",
    );
  $("openTranscript").onclick = () => file.click();
  file.onchange = async function load() {
    const selected = file.files[0];
    file.value = "";
    if (!selected) return;
    try {
      if (selected.size > 256 * 1024) throw Error();
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await selected.arrayBuffer(),
      );
      // Ignore results for a page the user has left.
      if (file.onchange !== load) return;
      if (
        !text.trim() ||
        parse(text, inputs.length).some((row) => /\p{Cc}/u.test(row))
      )
        throw Error();
      if (box.value && !confirm(t("replaceDraft"))) return;
      box.value = text;
      update();
      box.focus();
    } catch {
      if (file.onchange === load) status.textContent = t("badTranscript");
    }
  };
  match.onclick = () => {
    const rows = update();
    if (!match.disabled) apply(rows);
  };
}
