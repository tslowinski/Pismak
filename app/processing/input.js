import { canvas } from "../templates/sheet";
export function size(bytes) {
  const d = new DataView(bytes);
  if (bytes.byteLength < 24) throw Error("badfile");
  if (d.getUint32(0) === 0x89504e47 && d.getUint32(4) === 0x0d0a1a0a)
    return [d.getUint32(16), d.getUint32(20)];
  if (d.getUint16(0) === 0xffd8)
    for (let i = 2; i < bytes.byteLength - 9;) {
      const marker = d.getUint16(i);
      if ([0xffc0, 0xffc1, 0xffc2].includes(marker))
        return [d.getUint16(i + 7), d.getUint16(i + 5)];
      i += 2 + d.getUint16(i + 2);
    }
  throw Error("badfile");
}
async function recognise(c, signal) {
  const image = c.getContext("2d").getImageData(0, 0, c.width, c.height);
  c.width = 0;
  const worker = new Worker("/scan.js", { type: "module" });
  let timer, abort;
  try {
    return await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal?.addEventListener("abort", abort, { once: true });
      timer = setTimeout(() => reject(Error("timeout")), 25000);
      worker.onmessage = ({ data }) =>
        data.error ? reject(Error(data.error)) : resolve(data);
      worker.onerror = () => reject(Error("badfile"));
      worker.postMessage(image, [image.data.buffer]);
    });
  } finally {
    signal?.removeEventListener("abort", abort);
    clearTimeout(timer);
    worker.terminate();
  }
}
async function decodePhoto(bytes, file, resolution, signal) {
  const [w, h] = size(bytes);
  if (!w || !h || w * h > 32000000) throw Error("limit");
  const im = await createImageBitmap(file).catch(() => {
    throw Error("badfile");
  });
  try {
    signal?.throwIfAborted();
    const r = Math.min(1, resolution / Math.max(im.width, im.height));
    const c = canvas(
      Math.max(1, Math.round(im.width * r)),
      Math.max(1, Math.round(im.height * r)),
    );
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally {
    im.close();
  }
}
// Keep failed pages in the quota even when the user can skip them.
export async function readFiles(
  files,
  progress,
  processPage = recognise,
  { signal, onSkip } = {},
) {
  const continuous = processPage !== recognise;
  const resolution = continuous && files.length > 1 ? 2000 : 3000;
  if (
    files.length > 20 ||
    files.reduce((s, f) => s + f.size, 0) > 48 * 1024 ** 2
  )
    throw Error("limit");
  const pages = [];
  let attempted = 0;
  const skip = (file, page, reason) => {
    signal?.throwIfAborted();
    if (
      !onSkip ||
      !["markers", "badfile", "lockedPdf", "noLines"].includes(reason)
    )
      throw Error(reason);
    // Keep notebook page numbers stable even when an earlier upload fails.
    // Pominięcie pliku nie może zmienić numerów dalszych stron tekstu.
    if (continuous) pages.push([]);
    onSkip({ name: file.name, page, reason });
  };
  for (const file of files) {
    signal?.throwIfAborted();
    const bytes = await file.arrayBuffer();
    signal?.throwIfAborted();
    if (new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-") {
      const pdf = await import("/runtime/pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = "/runtime/pdf.worker.min.mjs";
      signal?.throwIfAborted();
      const task = pdf.getDocument({
        data: new Uint8Array(bytes),
        isEvalSupported: false,
        maxImageSize: 32000000,
        canvasMaxAreaInBytes: 48000000,
        stopAtErrors: true,
        wasmUrl: location.origin + "/runtime/wasm/",
        useSystemFonts: true,
      });
      let destroying;
      const destroy = () => (destroying ??= task.destroy());
      signal?.addEventListener("abort", destroy, { once: true });
      const timeout = setTimeout(destroy, 90000);
      try {
        let doc;
        try {
          doc = await task.promise;
        } catch (e) {
          signal?.throwIfAborted();
          if (!["InvalidPDFException", "PasswordException"].includes(e.name))
            throw e;
          // Unable to enumerate the pages. Count the rejected file once.
          if (++attempted > 20) throw Error("limit");
          skip(
            file,
            null,
            e.name === "PasswordException" ? "lockedPdf" : "badfile",
          );
          await progress(attempted);
          continue;
        }
        clearTimeout(timeout);
        if (doc.numPages + attempted > 20) throw Error("limit");
        for (let i = 1; i <= doc.numPages; i++) {
          signal?.throwIfAborted();
          const deadline = setTimeout(destroy, 90000);
          try {
            const page = await doc.getPage(i),
              v = page.getViewport({ scale: 1 });
            const scales = continuous
              ? [doc.numPages > 1 ? 2000 : resolution]
              : [resolution, 3600, 4200];
            for (const pixels of scales) {
              signal?.throwIfAborted();
              const viewport = page.getViewport({
                scale: pixels / Math.max(v.width, v.height),
              });
              const c = canvas(
                Math.round(viewport.width),
                Math.round(viewport.height),
              );
              try {
                await page.render({
                  canvasContext: c.getContext("2d"),
                  viewport,
                }).promise;
                signal?.throwIfAborted();
                pages.push(await processPage(c, signal));
                break;
              } catch (e) {
                if (
                  e.message === "badfile" ||
                  (continuous && e.message === "noLines")
                ) {
                  skip(file, i, e.message);
                  break;
                }
                if (e.message !== "markers") throw e;
                if (pixels === scales.at(-1)) skip(file, i, e.message);
              } finally {
                c.width = 0;
              }
            }
            page.cleanup();
            await progress(
              ++attempted,
              files.length === 1 ? doc.numPages : undefined,
            );
          } finally {
            clearTimeout(deadline);
          }
        }
      } finally {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", destroy);
        await destroy();
      }
    } else {
      if (++attempted > 20) throw Error("limit");
      try {
        const c = await decodePhoto(bytes, file, resolution, signal);
        try {
          pages.push(await processPage(c, signal));
        } finally {
          c.width = 0;
        }
      } catch (e) {
        skip(file, null, e.message);
      }
      await progress(attempted);
    }
  }
  signal?.throwIfAborted();
  return pages;
}
