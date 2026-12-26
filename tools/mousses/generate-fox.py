"""Builds the faceted sleeping fox mousse (design no. 5).

Run from the repository root:
  pip install manifold3d numpy && python tools/mousses/generate-fox.py
Writes fox.ply (the dessert) and fox-details.ply (nose and eyes, sprayed dark) to src/assets/mousses.
Units are millimetres, Z up, standing on Z = 0 and facing -Y.

The form is a distance field made of convex low-poly parts, so every edge gets the small soft
rounding a silicone mold leaves, and the files carry exact normals for clean shading.
"""

import sys
from pathlib import Path

import numpy as np
from sculpt import convex, seal, smax, smin, unit, write

OUTPUT = Path(sys.argv[2] if len(sys.argv) > 2 else 'src/assets/mousses')
STEP = float(sys.argv[1]) if len(sys.argv) > 1 else 0.4


def both(points):
    """Mirrors head points to the other side of the face."""
    return [(f, s * side, u) for f, side, u in points for s in ((1, -1) if side else (1,))]


# --- Head, in its own frame: forward to the nose, sideways, up. ---
YAW, PITCH, ROLL = np.radians([212, 15, -8])
HEAD_AT = np.array([15, -14, 54])
HEAD_SIZE = 1.22

forward = np.array([np.cos(YAW) * np.cos(PITCH), np.sin(YAW) * np.cos(PITCH), -np.sin(PITCH)])
side = unit(np.cross((0, 0, 1), forward))
up = np.cross(forward, side)
side, up = side * np.cos(ROLL) + up * np.sin(ROLL), up * np.cos(ROLL) - side * np.sin(ROLL)
FRAME = np.column_stack([forward, side, up])


def head(points):
    return [HEAD_AT + FRAME @ np.array(p, float) * HEAD_SIZE for p in points]


skull = convex(head(both([
    (2, 8, 14), (-15, 9, 12), (-20, 8, 0),
    (12, 6.2, 7.4),
    (0, 20, -3), (-13, 17, -2),
    (6, 13, -11), (-12, 12, -13),
])))
muzzle = convex(head(both([
    (2, 8, 13.9), (0, 14, -2), (4, 11, -11),
    (31, 2.6, -5.5), (31.5, 2.4, -9.5), (28, 2.8, -11.5),
])))


def ear(s):
    tip = (-7, 14.5, 28)
    shell = convex(head([(f, s * a, u) for f, a, u in [
        (4, 3.5, 11), (2, 16.5, -3), (-18, 13, -2), (-17, 4, 9), tip,
    ]]))
    # A shallow fold down the front of the ear.
    fold = convex(head([(f, s * a, u) for f, a, u in [
        (6, 6.5, 13), (5, 15, 5), (-4.6, 13.8, 23.5), (-3.6, 11, 11), (14, 11, 14),
    ]]), 0.4)
    return lambda p: smax(shell(p), -fold(p), 0.6)


ears = [ear(1), ear(-1)]

# --- Body: a cut gem, open towards the front where the head lies. ---
body = convex([
    (-30, -16, 0), (-12, -26, 0), (22, -24, 0), (36, -10, 0), (37, 16, 0), (16, 33, 0), (-16, 33, 0), (-34, 12, 0),
    (-41, -20, 15), (45, -15, 14), (45, 20, 13), (2, 42, 14), (-41, 22, 13),
    (-50, -4, 29), (-37, -25, 32), (36, -24, 26), (51, 2, 30), (43, 30, 31), (14, 45, 28), (-18, 44, 31), (-45, 24, 28),
    (-42, 2, 50), (-27, -12, 56), (-30, 29, 48), (0, 38, 49), (29, 32, 50), (45, 10, 48), (42, -12, 45),
    (-14, 0, 69), (-12, 22, 66), (14, 24, 65), (30, 8, 64), (12, 6, 74),
])

# --- Tail: comes round from the right and ends in front, under the chin. ---
tail = convex([
    (-31, -33, 0), (4, -42, 0), (34, -29, 0), (43, -8, 0), (0, -10, 0),
    (-35, -38, 20), (11, -47, 9), (41, -34, 13), (51, -6, 27),
    (-12, -35, 33), (12, -36, 38), (38, -22, 34), (-26, -14, 26), (12, -10, 38),
])


# Room beside the far cheek, so the face lies free of the flank.
nook = convex(head([
    (-3, -21, 34), (-3, -21, -8), (48, -28, 34), (48, -28, -8), (-3, 8, 34), (48, 8, 34), (-3, 2, -14), (48, 2, -14),
]))


def solid(p):
    d = smin(skull(p), muzzle(p), 1)
    for e in ears:
        d = smin(d, e(p), 1)
    d = smin(d, tail(p), 0.8)
    return smin(d, smax(body(p), -nook(p), 0.6), 0.8)


def at(field, point):
    return float(field(np.array(point, np.float32).reshape(3, 1))[0])


def surface(origin, direction, field=solid):
    """Follows a ray to the fox: (point, outward normal)."""
    p, direction = np.array(origin, float), unit(direction)
    for _ in range(2000):
        d = at(field, p)
        if d < 0.002:
            break
        p = p + direction * max(d * 0.7, 0.002)
    grad = [at(field, p + e) - at(field, p - e) for e in np.eye(3) * 0.4]
    return p, unit(grad)


class Decal:
    """A flat drawing pressed into the surface; x runs along `right`, y up the surface."""

    def __init__(self, point, normal, right):
        self.o, self.n = point, normal
        self.x = unit(right - normal * (right @ normal))
        self.y = np.cross(normal, self.x)

    def local(self, p):
        q = [p[i] - np.float32(self.o[i]) for i in range(3)]
        return [sum(q[i] * np.float32(a[i]) for i in range(3)) for a in (self.x, self.y, self.n)]


def closed_eye(x, y):
    """A lash line: thickest in the middle, pointed at both ends, sagging slightly."""
    half = 7.2
    t = np.clip(np.abs(x) / half, 0, 1)
    middle = -1.1 * (1 - t * t)
    return np.maximum(np.abs(y - middle) - 1.05 * (1 - t ** 2.5), np.abs(x) - half)


face = lambda p: smin(skull(p), muzzle(p), 1)
eyes = []
for s in (1, -1):
    origin = head([(24, s * 30, 12)])[0]
    aim = head([(9.5, s * 9.5, 1.5)])[0]
    point, normal = surface(origin, aim - origin, face)
    # Runs from the inner corner by the nose out towards the ear.
    along = FRAME @ unit((-0.8, s * 0.62, 0.12))
    decal = Decal(point, normal, along * s)
    if decal.y @ up < 0:
        decal.y = -decal.y
    eyes.append(decal)

SEAL_X = 23.5
point, normal = surface((SEAL_X, -90, 24), (0, 1, 0))
stamp = Decal(point, normal, np.array([1.0, 0, 0]))
print('seal', point.round(1), normal.round(2), 'eyes', [e.o.round(1).tolist() for e in eyes])

nose_at = head([(31.3, 0, -6.6)])[0]


def dessert(p):
    d = solid(p)
    for eye in eyes:
        x, y, n = eye.local(p)
        d = smax(d, -np.maximum(closed_eye(x, y), np.abs(n) - 1.3), 0.5)
    x, y, n = stamp.local(p)
    d = smax(d, -np.maximum(seal(x, y), np.abs(n) - 1.3), 0.4)
    return smax(d, -p[2], 0.6)


def dark(p):
    q = [p[i] - np.float32(nose_at[i]) for i in range(3)]
    f, a, u = [sum(q[i] * np.float32(FRAME[i, j]) for i in range(3)) for j in range(3)]
    d = (np.sqrt((f / 2.6) ** 2 + (a / 3.3) ** 2 + (u / 2.5) ** 2) - 1) * 2.5
    base = solid(p)
    for eye in eyes:
        x, y, n = eye.local(p)
        d = np.minimum(d, np.maximum(np.maximum(closed_eye(x, y) - 0.15, base + 0.45), np.abs(n) - 2))
    return d


if __name__ == '__main__':
    # Optional arguments: grid step (0.7 for a quick draft), output folder, 'fox' or 'dark' alone.
    part = sys.argv[3] if len(sys.argv) > 3 else 'all'
    if part != 'dark':
        write(dessert, (-54, -53, -1), (56, 49, 98), STEP, OUTPUT / 'fox.ply', 0.07)
    if part != 'fox':
        write(dark, (-30, -53, 25), (42, 6, 78), STEP / 1.5, OUTPUT / 'fox-details.ply', 0.05)
