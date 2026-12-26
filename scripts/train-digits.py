"""Train a small digit classifier on the UCI training partition only.

Optional tooling for model maintainers. Requires NumPy and gzip with .Z
support. Supply the official UCI archive as an argument. Never reads .tes.
"""

import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile

import numpy as np

DIGEST = "1e02bea023613c2b11c9492f6f34caf975420455934f3527d270cee9a1f03b64"


def read_training(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the original UCI Pen Digits archive")
    with zipfile.ZipFile(path) as archive:
        compressed = archive.read("pendigits-orig.tra.Z")
    raw = subprocess.run(
        ["gzip", "-dc"], input=compressed, capture_output=True, check=True
    )
    for block in raw.stdout.decode("ascii").split(".SEGMENT DIGIT")[1:]:
        digit = int(re.search(r'"(\d)"', block)[1])
        strokes = []
        for part in block.split(".PEN_DOWN")[1:]:
            coords = np.fromstring(part.split(".PEN_UP")[0], sep=" ").reshape(-1, 2)
            strokes.append(coords * [1, -1])
        yield digit, strokes


def raster(strokes, rng):
    # Rasterize interpolated pen movements at varying stroke widths, then
    # aggregate equal areas. The browser uses the same normalized 16 x 16 grid.
    points = np.concatenate(strokes)
    span = np.maximum(1, np.ptp(points, axis=0))
    scale = 68 / np.max(span)
    strokes = [(s - points.min(0)) * scale for s in strokes]
    dots = []
    for s in strokes:
        if len(s) == 1:
            dots.append(s)
            continue
        dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]
        t = np.linspace(0, dist[-1], int(dist[-1] * 1.3) + 2)
        dots.append(np.column_stack([np.interp(t, dist, a) for a in s.T]))
    dots = np.concatenate(dots)
    for radius in (1, 2, 3, 5):
        d = dots.copy()
        d[:, 0] += d[:, 1] * rng.uniform(-0.15, 0.15)
        d[:, 1] += d[:, 0] * rng.uniform(-0.09, 0.09)
        d -= d.min(0)
        px = np.rint(d).astype(int) + radius
        axis = np.arange(-radius, radius + 1)
        disk = np.stack(np.meshgrid(axis, axis), axis=-1).reshape(-1, 2)
        disk = disk[(disk**2).sum(1) <= radius**2]
        x, y = (px[:, None, :] + disk).reshape(-1, 2).T
        w, h = x.max() + 1, y.max() + 1
        mask = np.zeros((h, w), np.uint8)
        mask[y, x] = 1
        y, x = np.where(mask)
        # Limit the spread of exceptionally narrow marks, such as a plain 1.
        size = max(w, h * 0.4)
        ix = np.floor((x + 0.5 + (size - w) / 2) * 16 / size).astype(int)
        iy = np.floor((y + 0.5) * 16 / h).astype(int)
        features = np.bincount(iy * 16 + ix, minlength=256)
        yield features / np.linalg.norm(features)


def train(x, y, rng):
    params = [
        rng.normal(0, 0.3, (256, 72)),
        np.zeros(72),
        rng.normal(0, 0.16, (72, 10)),
        np.zeros(10),
    ]
    params = [p.astype("float32") for p in params]
    m, v = [[np.zeros_like(p) for p in params] for _ in range(2)]
    w, b, u, c = params
    labels = np.eye(10, dtype="float32")[y]
    for epoch in range(60):
        order = rng.permutation(len(x))
        lr = 0.005 if epoch < 40 else 0.0015
        for start in range(0, len(order), 128):
            ids = order[start : start + 128]
            a = x[ids]
            h = np.maximum(0, a @ w + b)
            logits = h @ u + c
            exp = np.exp(logits - logits.max(axis=1, keepdims=True))
            delta = (exp / exp.sum(axis=1, keepdims=True) - labels[ids]) / len(a)
            grad = (delta @ u.T) * (h > 0)
            for p, g, avg, sq in zip(
                params, [a.T @ grad, grad.sum(0), h.T @ delta, delta.sum(0)], m, v
            ):
                avg *= 0.9
                avg += 0.1 * g
                sq *= 0.999
                sq += 0.001 * g * g
                p -= lr * avg / (np.sqrt(sq) + 1e-8)
        if epoch % 10 == 9:
            acc = ((np.maximum(0, x @ w + b) @ u + c).argmax(1) == y).mean()
            print(epoch + 1, round(float(acc), 4), flush=True)
    return params


def quantize(weights):
    scale = float(abs(weights).max() / 127)
    data = np.rint(weights.T / scale).astype("int8").tobytes()
    return [scale, base64.b64encode(data).decode("ascii")]


if __name__ == "__main__":
    rng = np.random.default_rng(42)
    samples = [
        (f, label)
        for label, paths in read_training(Path(sys.argv[1]))
        for f in raster(paths, rng)
    ]
    if len(samples) != 7494 * 4:
        raise ValueError("Training sample count")
    inputs, targets = zip(*samples)
    model = train(np.stack(inputs).astype("float32"), np.array(targets), rng)
    Path(sys.argv[2]).write_text(json.dumps([quantize(w) for w in model]) + "\n")
