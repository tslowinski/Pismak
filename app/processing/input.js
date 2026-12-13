import { canvas } from "../templates/sheet";
export function size(bytes) {
  const d = new DataView(bytes);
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
async function recognise(c) {
  const image = c.getContext("2d").getImageData(0, 0, c.width, c.height);
  c.width = 0;
  const worker = new Worker("/scan.js", { type: "module" });
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("timeout")), 25000);
      worker.onmessage = ({ data }) =>
        data.error ? reject(Error(data.error)) : resolve(data);
      worker.onerror = () => reject(Error("badfile"));
      worker.postMessage(image, [image.data.buffer]);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
export async function readFiles(files, progress, processPage = recognise) {
  const continuous = processPage !== recognise;
  const resolution = continuous && files.length > 1 ? 2000 : 3000;
  if (
    files.length > 20 ||
    files.reduce((s, f) => s + f.size, 0) > 48 * 1024 ** 2
  )
    throw Error("limit");
  const pages = [];
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    if (new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-") {
      const pdf = await import("/runtime/pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = "/runtime/pdf.worker.min.mjs";
      const task = pdf.getDocument({
        data: new Uint8Array(bytes),
        isEvalSupported: false,
        maxImageSize: 32000000,
        canvasMaxAreaInBytes: 48000000,
        stopAtErrors: true,
        wasmUrl: location.origin + "/runtime/wasm/",
        useSystemFonts: true,
      });
      const timeout = setTimeout(() => task.destroy(), 90000);
      try {
        const doc = await task.promise;
        clearTimeout(timeout);
        if (doc.numPages + pages.length > 20) throw Error("limit");
        for (let i = 1; i <= doc.numPages; i++) {
          const deadline = setTimeout(() => task.destroy(), 90000);
          try {
            const page = await doc.getPage(i),
              v = page.getViewport({ scale: 1 });
            const scales = continuous
              ? [doc.numPages > 1 ? 2000 : resolution]
              : [resolution, 3600, 4200];
            for (const pixels of scales) {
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
                pages.push(await processPage(c));
                break;
              } catch (e) {
                if (e.message !== "markers" || pixels === scales.at(-1))
                  throw e;
              } finally {
                c.width = 0;
              }
            }
            page.cleanup();
            await progress(pages.length);
          } finally {
            clearTimeout(deadline);
          }
        }
      } finally {
        clearTimeout(timeout);
        await task.destroy();
      }
    } else {
      const [w, h] = size(bytes);
      if (!w || !h || w * h > 32000000 || pages.length >= 20)
        throw Error("limit");
      const im = await createImageBitmap(file),
        r = Math.min(1, resolution / Math.max(im.width, im.height));
      const c = canvas(Math.round(im.width * r), Math.round(im.height * r)),
        ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(im, 0, 0, c.width, c.height);
      im.close();
      pages.push(await processPage(c));
      await progress(pages.length);
    }
  }
  return pages;
}
