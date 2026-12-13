import { canvas } from "../../app/templates/sheet";
import { trace, svg, vector } from "../../app/processing/vector";
export function paint(glyph, width = 240) {
  const c = canvas(width),
    ctx = c.getContext("2d");
  ctx.scale(width / 240, width / 240);
  ctx.beginPath();
  for (const path of glyph?.paths || []) {
    ctx.moveTo(...path[0]);
    for (const p of path.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
  }
  ctx.fill("evenodd");
  return c;
}
// Limit displacement and keep tiny marks intact / Chroń kropki i drobne akcenty.
function smooth(line, strength) {
  if (line.length < 8) return line;
  return line.map(([x, y], i) => {
    const a = line[(i + line.length - 1) % line.length],
      b = line[(i + 1) % line.length];
    const dx = (a[0] + b[0]) / 2 - x,
      dy = (a[1] + b[1]) / 2 - y;
    const factor = strength * Math.min(0.45, 2 / Math.hypot(dx, dy));
    return [x + dx * factor, y + dy * factor].map(
      (v) => Math.round(v * 100) / 100,
    );
  });
}
export function prepare(entries, opts) {
  const glyphs = [],
    files = {};
  for (const [char, v, g] of entries) {
    let paths = g.paths;
    if (+opts.weight) {
      const c = paint(g),
        ctx = c.getContext("2d");
      ctx.lineWidth = Math.abs(+opts.weight) * 1.25;
      if (+opts.weight < 0) ctx.globalCompositeOperation = "destination-out";
      ctx.stroke();
      paths = trace(c);
    }
    if (!paths.length) throw Error("weightError");
    if (+opts.smoothing)
      paths = paths.map((line) => smooth(line, +opts.smoothing / 100));
    const id = [...char].map((c) => c.codePointAt(0).toString(16)).join("-");
    files["svg/U+" + id + "-" + (v + 1) + ".svg"] = new TextEncoder().encode(
      svg(paths),
    );
    glyphs.push({ char, paths: vector(char, paths, opts) });
  }
  return { glyphs, files };
}
export function showCrop(c, crop) {
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(120, 120);
  for (let i = 0; i < crop.length; i++) {
    img.data.fill(crop[i], 4 * i, 4 * i + 3);
    img.data[4 * i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
export function editor($, t, commit) {
  const pad = $("pad"),
    ctx = pad.getContext("2d", { willReadFrequently: true });
  const reset = () => {
    for (const k of ["dx", "dy", "angle", "scale"])
      $(k).value = k === "scale" ? 100 : 0;
  };
  let current,
    last,
    undo = [],
    redo = [],
    snapshot,
    erase = false;
  const copy = () => ctx.getImageData(0, 0, 240, 240);
  function replace(im) {
    cleared = false;
    ctx.putImageData(im, 0, 0);
    reset();
    snapshot = null;
  }
  function save() {
    cleared = false;
    undo.push(copy());
    undo = undo.slice(-25);
    redo = [];
    reset();
    snapshot = null;
  }
  let cleared = false;
  $("clear").onclick = () => {
    save();
    cleared = true;
    ctx.clearRect(0, 0, 240, 240);
  };
  $("undo").onclick = () => {
    if (undo.length) {
      redo.push(copy());
      replace(undo.pop());
    }
  };
  $("redo").onclick = () => {
    if (redo.length) {
      undo.push(copy());
      replace(redo.pop());
    }
  };
  $("eraser").onclick = () => {
    $("eraser").setAttribute("aria-pressed", (erase = !erase));
  };
  function stroke(pt) {
    ctx.lineWidth = +$("brush").value;
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.beginPath();
    ctx.moveTo(...(last || pt));
    ctx.lineTo(...pt);
    ctx.stroke();
    last = pt;
    ctx.globalCompositeOperation = "source-over";
  }
  const point = (e) => [
    (e.offsetX * 240) / pad.clientWidth,
    (e.offsetY * 240) / pad.clientHeight,
  ];
  pad.onpointerdown = (e) => {
    save();
    pad.setPointerCapture(e.pointerId);
    stroke(point(e));
  };
  pad.onpointermove = (e) => {
    if (last && pad.hasPointerCapture(e.pointerId)) stroke(point(e));
  };
  pad.onlostpointercapture =
    pad.onpointercancel =
    pad.onpointerup =
      () => (last = null);
  let cursor = [120, 120];
  pad.onkeydown = (e) => {
    if (
      !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)
    )
      return;
    e.preventDefault();
    const [x, y] = cursor;
    const clamp = (n) => Math.min(239, Math.max(1, n));
    cursor = [
      clamp(x + 3 * ((e.key === "ArrowRight") - (e.key === "ArrowLeft"))),
      clamp(y + 3 * ((e.key === "ArrowDown") - (e.key === "ArrowUp"))),
    ];
    pad.style.setProperty("--x", cursor[0] / 2.4 + "%");
    pad.style.setProperty("--y", cursor[1] / 2.4 + "%");
    if (e.shiftKey || e.key === " ") {
      save();
      last = [x, y];
      stroke(cursor);
      last = null;
    }
  };
  for (const k of ["dx", "dy", "angle", "scale"])
    $(k).oninput = () => {
      if (!snapshot) {
        snapshot = canvas(240);
        snapshot.getContext("2d").drawImage(pad, 0, 0);
        undo.push(copy());
        redo = [];
      }
      ctx.clearRect(0, 0, 240, 240);
      ctx.save();
      ctx.translate(120 + Number($("dx").value), 120 + Number($("dy").value));
      ctx.rotate((+$("angle").value * Math.PI) / 180);
      const s = +$("scale").value / 100;
      ctx.scale(s, s);
      ctx.drawImage(snapshot, -120, -120);
      ctx.restore();
    };
  $("single").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 12000000) throw Error("limit");
      const { size } = await import("../../app/processing/input");
      const [w, h] = size(await f.arrayBuffer());
      if (w * h > 32000000) throw Error("limit");
      const img = await createImageBitmap(f),
        r = 200 / Math.max(img.width, img.height);
      save();
      ctx.clearRect(0, 0, 240, 240);
      ctx.drawImage(
        img,
        120 - (img.width * r) / 2,
        120 - (img.height * r) / 2,
        img.width * r,
        img.height * r,
      );
      img.close();
      const paths = trace(pad);
      if (!paths.length) {
        drawError();
        return;
      }
      replace(paint({ paths }).getContext("2d").getImageData(0, 0, 240, 240));
    } catch {
      alert(t("badfile"));
    }
  };
  function drawError() {
    $("drawError").textContent = t("traceError");
    $("drawError").hidden = false;
  }
  $("apply").onclick = () => {
    const paths = trace(pad);
    if (
      !paths.length &&
      (!cleared || copy().data.some((v, i) => i % 4 === 3 && v))
    ) {
      drawError();
      return;
    }
    commit(current, paths.length ? { paths } : null);
    $("editor").close();
  };
  return (item, g, original) => {
    cleared = false;
    $("drawError").hidden = true;
    $("source").hidden =
      $("adjust").hidden =
      $("editedLabel").hidden =
        !original;
    $("comparison").classList.toggle("compare", !!original);
    $("threshold").value = 160;
    if (original) {
      showCrop($("raw"), original.crop);
      $("restore").onclick = () => {
        save();
        ctx.clearRect(0, 0, 240, 240);
        ctx.drawImage(paint(original), 0, 0);
        $("threshold").value = 160;
      };
      let adjusting = false;
      $("threshold").oninput = () => {
        if (!adjusting) save();
        adjusting = true;
        ctx.clearRect(0, 0, 240, 240);
        ctx.drawImage($("raw"), 0, 0, 240, 240);
        ctx.clearRect(0, 0, 240, 51);
        ctx.clearRect(0, 230, 240, 10);
        ctx.clearRect(0, 0, 10, 240);
        ctx.clearRect(230, 0, 10, 240);
        const paths = trace(pad, +$("threshold").value);
        ctx.clearRect(0, 0, 240, 240);
        ctx.drawImage(paint({ paths }), 0, 0);
      };
      $("threshold").onchange = () => (adjusting = false);
    }
    $("editor").onclose = () => {
      $("restore").onclick = null;
      $("threshold").oninput = null;
      $("raw").width = 120;
    };
    erase = false;
    $("eraser").setAttribute("aria-pressed", "false");
    current = item;
    undo = [];
    redo = [];
    snapshot = null;
    reset();
    $("editing").textContent = item[0] + " · " + (item[1] + 1);
    pad.setAttribute("aria-label", t("pad"));
    ctx.clearRect(0, 0, 240, 240);
    ctx.drawImage(paint(g), 0, 0);
    $("editor").showModal();
  };
}
