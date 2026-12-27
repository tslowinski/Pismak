"""Reconstruct strokes from the original UCI Character Trajectories ZIP.

Ben Williams, https://doi.org/10.24432/C58G7V (CC BY 4.0).
Optional test utility only. The samples never enter a Pismak release.
"""

from hashlib import sha256
import json
from pathlib import Path
import random
import sys
import zipfile

import numpy as np
from scipy.io import loadmat

DIGEST = "5d2db017ef0d8cf0e65ed060c9e90399f78eb9f1e3cb63e22ca8c3ef4ba67d52"


def trajectories(path):
    if sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the original UCI ZIP / Wymagany oryginalny ZIP UCI")
    with zipfile.ZipFile(path) as archive:
        data = loadmat(archive.open("mixoutALL_shifted.mat"), simplify_cells=True)
    metadata = data["consts"]
    letters = []
    for label, velocities in zip(metadata["charlabels"], data["mixout"], strict=True):
        # Integrate motion, retain pen contact and flip the Y axis for canvas.
        # Całkujemy prędkość, odrzucamy ruch nad papierem i odwracamy oś Y.
        motion = (velocities.T * metadata["datanorm"]).cumsum(0)
        xy = motion[motion[:, 2] > motion[:, 2].max() * 0.1, :2]
        span = np.ptp(xy, axis=0)
        scale = 80 / span.max()
        points = (xy - xy.min(0)) * [scale, -scale] + [0, scale * span[1]]
        letters.append([metadata["key"][int(label) - 1], points.round().astype(int).tolist()])
    random.Random(42).shuffle(letters)
    return letters


if __name__ == "__main__":
    json.dump(trajectories(Path(sys.argv[1])), sys.stdout, separators=(",", ":"))
