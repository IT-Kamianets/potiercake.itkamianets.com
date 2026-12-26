"""Builds the round sleeping fox mousse (design no. 4).

Run from the repository root:
  pip install manifold3d numpy && python tools/mousses/generate-fox.py
Writes fox.ply (the dessert) and fox-details.ply (nose and eyes, sprayed dark) to src/assets/mousses.
Units are millimetres, Z up, standing on Z = 0 and facing -Y.

The form is a distance field of soft round parts: a domed back, a haunch that wraps round it and a
wide head asleep in front with its nose on the ground.
"""

import sys
from pathlib import Path

import numpy as np
from sculpt import smax, smin, unit, write

OUTPUT = Path(sys.argv[2] if len(sys.argv) > 2 else 'src/assets/mousses')
STEP = float(sys.argv[1]) if len(sys.argv) > 1 else 0.4

# --- Head, in its own frame: forward to the nose, sideways, up. ---
YAW, PITCH, ROLL = np.radians([263, 26, -4])
HEAD_AT = np.array([-18, -20, 22.5])

forward = np.array([np.cos(YAW) * np.cos(PITCH), np.sin(YAW) * np.cos(PITCH), -np.sin(PITCH)])
side = unit(np.cross((0, 0, 1), forward))
up = np.cross(forward, side)
side, up = side * np.cos(ROLL) + up * np.sin(ROLL), up * np.cos(ROLL) - side * np.sin(ROLL)
FRAME = np.column_stack([forward, side, up])


def in_head(p):
    q = [p[i] - np.float32(HEAD_AT[i]) for i in range(3)]
    return [sum(q[i] * np.float32(FRAME[i, j]) for i in range(3)) for j in range(3)]


def from_head(point):
    return HEAD_AT + FRAME @ np.array(point, float)


def ellipsoid(p, centre, radii):
    q = [(p[i] - centre[i]) / radii[i] for i in range(3)]
    a = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2)
    b = np.sqrt(sum((q[i] / radii[i]) ** 2 for i in range(3)))
    return np.where(b > 1e-6, a * (a - 1) / np.maximum(b, 1e-6), -min(radii))


def cone(p, a, b, ra, rb):
    """A rod with round ends that tapers from radius `ra` to `rb`."""
    d = [b[i] - a[i] for i in range(3)]
    t = np.clip(sum((p[i] - a[i]) * d[i] for i in range(3)) / sum(x * x for x in d), 0, 1)
    return np.sqrt(sum((p[i] - a[i] - t * d[i]) ** 2 for i in range(3))) - (ra + (rb - ra) * t)


def face(p):
    h = in_head(p)
    d = ellipsoid(h, (0, 0, 0), (24, 30, 22))
    for s in (1, -1):
        d = smin(d, ellipsoid(h, (3, s * 18.5, -7), (16, 14.5, 14)), 12)
    return smin(d, cone(h, (10, 0, -6), (27.5, 0, -7.5), 16, 5.4), 13)


# Ears stand upright, so they lean back against the pitch of the head.
EAR_BASE, EAR_TIP = np.array([-5, 17, 11.0]), np.array([-14, 25, 34.0])
EAR_AXIS = unit(EAR_TIP - EAR_BASE)
EAR_FRONT = unit(np.array([1, 0.25, 0]) - EAR_AXIS * (np.array([1, 0.25, 0]) @ EAR_AXIS))
EAR_WIDE = np.cross(EAR_AXIS, EAR_FRONT)
EAR_LENGTH = np.linalg.norm(EAR_TIP - EAR_BASE)
EAR_COS, EAR_SIN = np.cos(np.radians(22)), np.sin(np.radians(22))
EAR_PEAK = EAR_LENGTH + 5 / np.tan(np.radians(22))


def ear(p, s):
    f, a, u = in_head(p)
    q = [f - EAR_BASE[0], a * s - EAR_BASE[1], u - EAR_BASE[2]]
    along, wide, front = [sum(q[i] * np.float32(v[i]) for i in range(3)) for v in (EAR_AXIS, EAR_WIDE, EAR_FRONT)]
    # A triangle with a round tip, puffed at the foot and thinner towards the tip.
    outline = np.sqrt(wide ** 2 + 25) * EAR_COS + (along - EAR_PEAK) * EAR_SIN
    rise = np.clip(along / EAR_LENGTH, 0, 1)
    depth = 6.5 - 3.4 * rise
    shell = smax(smax(outline, np.abs(front) - depth, 5), -along - 9, 2)
    # The fold on the front, with a rim left round it.
    fold = smax(outline + 3.2, 1.2 * rise + 0.2 - front, 4)
    return smax(shell, -fold, 1.5)


def head(p):
    d = face(p)
    return smin(smin(d, ear(p, 1), 5), ear(p, -1), 5)


def body(p):
    back = ellipsoid(p, (12, 16, 19), (44, 37, 45))
    # The haunch and tail lie over the back as one thick layer that ends in a curved crease.
    # It thins out to the right, which keeps the outline of the body round.
    wrap = ellipsoid(p, (49, -18, 10), (47, 48, 45))
    thick = 3.8 * np.clip((50 - p[0]) / 24, 0, 1)
    return smin(back, smax(back - thick, wrap * 0.8, 2.5), 0.8)


def solid(p):
    return smin(body(p), head(p), 1.6)


def at(field, point):
    return float(field(np.array(point, np.float32).reshape(3, 1))[0])


def surface(origin, direction, field):
    """Follows a ray to the fox: (point, outward normal)."""
    p, direction = np.array(origin, float), unit(direction)
    for _ in range(4000):
        d = at(field, p)
        if d < 0.002:
            break
        p = p + direction * max(d * 0.5, 0.002)
    grad = [at(field, p + e) - at(field, p - e) for e in np.eye(3) * 0.4]
    return p, unit(grad)


class Decal:
    """A flat drawing projected on the surface; x runs along `right`, y up the surface."""

    def __init__(self, point, normal, right):
        self.o, self.n = point, normal
        self.x = unit(right - normal * (right @ normal))
        self.y = np.cross(normal, self.x)

    def local(self, p):
        q = [p[i] - np.float32(self.o[i]) for i in range(3)]
        return [sum(q[i] * np.float32(a[i]) for i in range(3)) for a in (self.x, self.y, self.n)]


def closed_eye(x, y):
    """A lash line: thickest in the middle, pointed at both ends, sagging like a smile."""
    half = 9
    t = np.clip(np.abs(x) / half, 0, 1)
    middle = -1.9 * (1 - t * t)
    return np.maximum(np.abs(y - middle) - 1.25 * (1 - t ** 2.5), np.abs(x) - half)


eyes = []
for s in (1, -1):
    aim = from_head((12, s * 13, 0))
    point, normal = surface(from_head((45, s * 17, 14)), aim - from_head((45, s * 17, 14)), face)
    # Runs from the inner corner by the nose out towards the ear.
    decal = Decal(point, normal, FRAME @ unit((-0.58, s * 0.8, 0.14)) * s)
    if decal.y @ up < 0:
        decal.y = -decal.y
    eyes.append(decal)


def dessert(p):
    base = solid(p)
    d = base
    # Grooves follow the curve of the surface, so they are equally deep everywhere.
    for eye in eyes:
        x, y, n = eye.local(p)
        d = smax(d, -np.maximum(np.maximum(closed_eye(x, y), -base - 1.2), np.abs(n) - 8), 0.5)
    return smax(d, -p[2], 1.2)


def dark(p):
    d = ellipsoid(in_head(p), (32.4, 0, -6.2), (2.8, 3.8, 2.8))
    base = solid(p)
    for eye in eyes:
        x, y, n = eye.local(p)
        d = np.minimum(d, np.maximum(np.maximum(closed_eye(x, y) - 0.15, np.abs(base + 1.2) - 0.7), np.abs(n) - 8))
    return d


if __name__ == '__main__':
    # Optional arguments: grid step (0.7 for a quick draft), output folder, 'fox' or 'dark' alone.
    part = sys.argv[3] if len(sys.argv) > 3 else 'all'
    if part != 'dark':
        write(dessert, (-58, -56, -1), (60, 54, 74), STEP, OUTPUT / 'fox.ply', 0.07)
    if part != 'fox':
        write(dark, (-52, -56, -1), (22, 0, 50), STEP / 1.5, OUTPUT / 'fox-details.ply', 0.05)
