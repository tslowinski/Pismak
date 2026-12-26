// A temporary ink page. The guides are CSS only, so they cannot enter OCR.
// Linie pomocnicze są w CSS i nie trafiają do odczytu ani do konturów.
export function notebook($, t, add) {
  const dialog = $("notebook"),
    paper = $("notePaper"),
    d = paper.getContext("2d");
  const undo = $("noteUndo"),
    redo = $("noteRedo"),
    clear = $("noteClear"),
    save = $("noteSave");
  let strokes = [],
    future = [],
    active = null,
    number = 0,
    busy = false;
  function paint(points) {
    d.lineCap = d.lineJoin = "round";
    d.lineWidth = 10;
    d.strokeStyle = "#16234b";
    d.beginPath();
    const [x, y] = points[0];
    d.moveTo(x, y);
    if (points.length === 1) d.lineTo(x + 0.1, y);
    else for (let i = 1; i < points.length; i++) d.lineTo(...points[i]);
    d.stroke();
  }
  function draw() {
    d.clearRect(0, 0, paper.width, paper.height);
    for (const points of strokes) paint(points);
    undo.disabled =
      clear.disabled =
      save.disabled =
        busy || !strokes.length || !!active;
    redo.disabled = busy || !future.length || !!active;
  }
  function reset() {
    strokes = [];
    future = [];
    active = null;
    $("noteError").hidden = true;
    draw();
  }
  function position(e) {
    const r = paper.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * paper.width) / r.width,
      ((e.clientY - r.top) * paper.height) / r.height,
    ];
  }
  paper.onpointerdown = (e) => {
    if (active || busy || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    paper.setPointerCapture(e.pointerId);
    active = { id: e.pointerId, points: [position(e)] };
    draw();
    paint(active.points);
  };
  function extend(e) {
    const points = active.points,
      prev = points.at(-1),
      next = position(e);
    if (Math.hypot(next[0] - prev[0], next[1] - prev[1]) < 1) return;
    points.push(next);
    paint([prev, next]);
  }
  paper.onpointermove = (e) => {
    if (active?.id !== e.pointerId) return;
    const samples = e.getCoalescedEvents?.();
    if (samples?.length) for (const sample of samples) extend(sample);
    else extend(e);
  };
  paper.onpointerup = (e) => {
    if (active?.id !== e.pointerId) return;
    extend(e);
    strokes.push(active.points);
    active = null;
    future = [];
    draw();
  };
  paper.onpointercancel = paper.onlostpointercapture = (e) => {
    if (active?.id !== e.pointerId) return;
    active = null;
    draw();
  };
  undo.onclick = () => {
    future.push(strokes.pop());
    draw();
  };
  redo.onclick = () => {
    strokes.push(future.pop());
    draw();
  };
  clear.onclick = () => {
    if (confirm(t("discardNote"))) reset();
  };
  function canClose() {
    return !busy && (!strokes.length || confirm(t("discardNote")));
  }
  dialog.querySelector(".close").onclick = () => {
    if (canClose()) dialog.close();
  };
  dialog.oncancel = (e) => {
    if (!canClose()) e.preventDefault();
  };
  dialog.onclose = () => {
    if (!dialog.open) reset();
  };
  $("writeHere").onclick = () => {
    reset();
    dialog.showModal();
  };
  save.onclick = async () => {
    busy = true;
    draw();
    const image = document.createElement("canvas");
    // Include a white margin for strokes at the edge.
    image.width = paper.width + 100;
    image.height = paper.height + 100;
    const ctx = image.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, image.width, image.height);
    ctx.drawImage(paper, 50, 50);
    try {
      const blob = await new Promise((resolve) =>
        image.toBlob(resolve, "image/png"),
      );
      if (!blob) throw Error("badfile");
      add(
        new File([blob], "Pismak-" + (number + 1) + ".png", {
          type: "image/png",
        }),
      );
      number++;
      dialog.close();
      $("read").focus();
    } catch (error) {
      $("noteError").hidden = false;
      $("noteError").textContent = t(
        error.message === "limit" ? "limit" : "badfile",
      );
    } finally {
      image.width = 0;
      busy = false;
      draw();
    }
  };
}
