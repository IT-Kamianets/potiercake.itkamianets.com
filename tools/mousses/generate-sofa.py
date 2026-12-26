"""Builds the tufted velvet sofa mousse.

Run from the repository root:
  pip install manifold3d numpy && python tools/mousses/generate-sofa.py
Writes sofa.ply (the dessert) and sofa-details.ply (golden rosettes) to src/assets/mousses.
Units are millimetres, Z up, standing on Z = 0 and facing -Y.
"""

import sys
from pathlib import Path

import numpy as np

from sculpt import seal, smax, smin, write

STEP = float(sys.argv[1]) if len(sys.argv) > 1 else 0.35
OUTPUT = Path(sys.argv[2] if len(sys.argv) > 2 else 'src/assets/mousses')

FRONT = -21


def box(p, low, high, r):
    """A box with edges rounded by `r`."""
    q = [np.abs(p[i] - (low[i] + high[i]) / 2) - (high[i] - low[i]) / 2 + r for i in range(3)]
    outside = np.sqrt(sum(np.maximum(c, 0) ** 2 for c in q))
    return outside + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r


def rect(x, z, low, high, r):
    qx = np.abs(x - (low[0] + high[0]) / 2) - (high[0] - low[0]) / 2 + r
    qz = np.abs(z - (low[1] + high[1]) / 2) - (high[1] - low[1]) / 2 + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r


def extrude(outline, along, start, end, r):
    """Gives a flat outline a thickness, with edges rounded by `r`."""
    a, b = outline + r, np.maximum(start - along, along - end) + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


# --- Arms: an upright that rolls outwards into a scroll. ---
ROLL = (44.6, 26.2, 5.4)


def arm_outline(x, z):
    roll = np.hypot(x - ROLL[0], z - ROLL[1]) - ROLL[2]
    return smin(rect(x, z, (37.2, 4), (43.6, 28), 1.5), roll, 3.5)


def spiral(x, z):
    """The scroll line on the front of the roll."""
    dx, dz = x - ROLL[0], z - ROLL[1]
    turn = np.arctan2(dz, -dx) / (2 * np.pi)
    r = np.hypot(dx, dz)
    pitch = 1.75
    line = (r / pitch - turn) - np.round(r / pitch - turn)
    return np.maximum(np.abs(line) * pitch - 0.28, r - 4.4)


def arms(p):
    x, y, z = np.abs(p[0]), p[1], p[2]
    outline = arm_outline(x, z)
    d = extrude(outline, y, FRONT - 1, 17, 1)
    # On the front face: a piped border and the scroll.
    border = np.abs(outline + 1.5) - 0.28
    border = np.maximum(border, 5 - np.hypot(x - ROLL[0], z - ROLL[1]))
    lines = np.minimum(np.maximum(border, 7 - z), spiral(x, z))
    return smax(d, -np.maximum(lines, np.abs(y - FRONT + 1) - 0.7), 0.5)


# --- Back: flared, rolled over at the top, with a diamond-buttoned front. ---
SPACING, ROW = 10.4, 7.6
TOP_ROW = 34.6


def tufting(x, z):
    """0 in the folds, 1 on top of each cushion; folds run straight above and below the diamonds."""
    down = np.clip(TOP_ROW - z, 0, 2 * ROW)
    a = x / SPACING + down / (2 * ROW)
    b = x / SPACING - down / (2 * ROW)
    return np.sqrt(np.abs(np.sin(np.pi * a) * np.sin(np.pi * b)) + 0.015)


def buttons():
    for row in range(3):
        shift = SPACING / 2 * (row % 2)
        for k in range(-4, 5):
            x = k * SPACING + shift
            if abs(x) < 38:
                yield x, TOP_ROW - row * ROW


def back(p):
    x, y, z = p
    ax = np.abs(x)
    half = 38 + 5.2 * np.clip((z - 26) / 13, 0, 1) ** 2
    outline = np.maximum(ax - half, z - 42.4) * 0.9
    outline = smin(outline, np.hypot(ax - 43, z - 38.6) - 3.6, 1.5)
    # Leans back slightly, and curls over at the top.
    lean = 7.5 + (z - 20) * 0.13 + 3.2 * np.clip((z - 36.5) / 6, 0, 1.2) ** 2
    inside = np.clip((41 - ax) / 4, 0, 1)
    puff = tufting(x, z) * 2.3 * inside
    pit = 0
    for bx, bz in buttons():
        pit = pit + np.exp(-((x - bx) ** 2 + (z - bz) ** 2) / 2.6)
    front = lean - puff + 1.3 * np.minimum(pit, 1)
    body = smax(outline, smax(front - y, y - 18, 2) * 0.8, 2.2)
    roll = np.hypot(y - 15.6, z - 38.4) - 4.1
    d = smin(body, smax(roll, ax - 43.5, 1.5), 1.5)
    for bx, bz in buttons():
        by = 7.5 + (bz - 20) * 0.13 + 0.8
        d = np.minimum(d, np.sqrt((x - bx) ** 2 + ((y - by) * 1.3) ** 2 + (z - bz) ** 2) - 1.05)
    return d


# --- Seat: one long cushion with piping. ---
CUSHION = ((-36.8, FRONT - 0.9, 12.8), (36.8, 9, 20.4))


def cushion(p):
    x, y, z = p
    crown = 1.1 * np.clip(1 - (x / 37) ** 4, 0, 1) * np.clip(1 - ((y + 6) / 15) ** 4, 0, 1)
    d = box([x, y, z - crown * np.clip((z - 14) / 5, 0, 1)], *CUSHION, 2)
    loop = np.abs(rect(x, y, (-36.4, FRONT - 0.6), (36.4, 8.6), 1.8))
    for level in (19.1, 14):
        d = smin(d, np.hypot(loop, z - level) - 0.72, 0.35)
    return d


def fringe(p):
    x, y, z = p
    d = box(p, (-41.8, FRONT + 0.4, -3), (41.8, 16.4, 6), 1.5)
    strands = 0.5 * (np.abs(np.sin(np.pi * x / 1.9)) + np.abs(np.sin(np.pi * y / 1.9)) - 1)
    return d - strands * np.clip((5.4 - z) / 0.8, 0, 1)


def sofa(p):
    x, y, z = p
    d = box(p, (-42, FRONT, 5.2), (42, 17, 13.2), 1.2)
    # The braid above the fringe.
    d = smin(d, box(p, (-42.5, FRONT - 0.5, 5), (42.5, 17.4, 6.6), 0.7), 0.3)
    d = np.minimum(d, fringe(p))
    d = smin(d, back(p), 0.6)
    d = smin(d, cushion(p), 0.4)
    return smin(d, arms(p), 0.5)


def dessert(p):
    x, y, z = p
    d = sofa(p)
    stamp = np.maximum(np.maximum(seal(x, y + 7), -d - 1.1), 17 - z)
    return smax(smax(d, -stamp, 0.4), -z, 0.5)


def rosettes(p):
    """Golden flowers where the arms meet the base."""
    x, y, z = np.abs(p[0]) - 40.4, p[1] - (FRONT - 1), p[2] - 9.4
    r, angle = np.hypot(x, z), np.arctan2(z, x)
    petals = 2.55 + 0.35 * np.cos(8 * angle)
    dome = np.sqrt((r / petals) ** 2 + (y / 1.1) ** 2) - 1
    heart = np.sqrt(r ** 2 + (y + 0.7) ** 2) - 0.95
    return smin(dome * 1.0, heart, 0.2)


if __name__ == '__main__':
    part = sys.argv[3] if len(sys.argv) > 3 else 'all'
    if part != 'details':
        write(dessert, (-53, -25, -1), (53, 22, 45), STEP, OUTPUT / 'sofa.ply', 0.05)
    if part != 'dessert':
        write(rosettes, (-45, -25, 5), (45, -19, 14), STEP / 2, OUTPUT / 'sofa-details.ply', 0.03)
