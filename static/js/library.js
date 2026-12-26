import { keepProject, savedProject, savedProjects, validate } from "./project";

export function projectLibrary($, t, ui, current, replace, download) {
  const name = $("copyName"),
    save = $("keepProject"),
    list = $("savedList"),
    status = $("libraryStatus");
  const dates = new Intl.DateTimeFormat(ui, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  let request = 0;
  function message(key) {
    status.textContent = key ? t(key) : "";
  }
  async function refresh(note) {
    const token = ++request;
    try {
      const items = await savedProjects();
      if (token !== request) return;
      $("savedCount").textContent = items.length || "";
      list.replaceChildren(...items.reverse().map(row));
      message(note || (items.length ? "" : "noSaved"));
    } catch {
      if (token === request) message("dbError");
    }
  }
  function row({ id, created, name, glyphs }) {
    const li = document.createElement("li"),
      title = document.createElement("strong"),
      details = document.createElement("small");
    title.textContent = name;
    details.textContent =
      dates.format(created) + " · " + t("savedVariants") + " " + glyphs;
    li.append(title, details);
    for (const action of ["openSaved", "downloadSaved", "remove"]) {
      const b = document.createElement("button");
      b.textContent = t(action);
      b.setAttribute("aria-label", t(action) + " " + name);
      b.onclick = async () => {
        b.disabled = true;
        try {
          if (action === "remove") {
            if (!confirm(t("removeSaved") + "\n" + name)) return;
            await savedProject(id, true);
            await refresh("removedSaved");
            save.focus();
            return;
          }
          const data = await savedProject(id);
          if (action === "downloadSaved") {
            const safe =
              name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "Pismak";
            download(
              JSON.stringify(data),
              safe + ".pismak",
              "application/json",
            );
          } else {
            let project;
            try {
              project = validate(data);
            } catch {
              message("badfile");
              return;
            }
            if ($("manage").open) replace(project, true);
          }
        } catch (e) {
          if (e.message === "missingCopy") await refresh("missingCopy");
          else message("dbError");
        } finally {
          b.disabled = false;
        }
      };
      li.append(b);
    }
    return li;
  }
  save.onclick = async () => {
    save.disabled = true;
    try {
      await keepProject(name.value, current());
      name.value = "";
      await refresh("keptProject");
      list.scrollTop = 0;
    } catch {
      message("quota");
    } finally {
      save.disabled = false;
    }
  };
  name.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      save.click();
    }
  };
  $("library").ontoggle = () => {
    if ($("library").open) refresh();
  };
  return () => {
    name.value = "";
    name.placeholder = current().options.name.trim() || "Pismak";
    message("");
    refresh();
  };
}
