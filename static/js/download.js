export function download(data, name, type = "application/octet-stream") {
  const a = document.createElement("a"),
    link = URL.createObjectURL(new Blob([data], { type }));
  a.href = link;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(link), 60000);
}
