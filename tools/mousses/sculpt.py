"""Shared tools for sculpting mousses as distance fields and saving them as PLY with exact normals."""

from concurrent.futures import ThreadPoolExecutor
from itertools import permutations

import numpy as np
from manifold3d import Manifold, Mesh


def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k / 4


def smin(a, b, k):
    return -smax(-a, -b, k)


def unit(v):
    return np.array(v, float) / np.linalg.norm(v)


def convex(points, rounding=0.4):
    """Distance field of the hull of `points`, with rounded edges."""
    mesh = Manifold.hull_points(np.array(points, float)).to_mesh()
    a, b, c = np.array(mesh.vert_properties, float)[:, :3][np.array(mesh.tri_verts)].transpose(1, 0, 2)
    normals = np.cross(b - a, c - a)
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    planes = np.column_stack([normals, -(normals * a).sum(1)])
    planes = np.unique(planes.round(3), axis=0)

    def field(p):
        d = None
        for a, b, c, w in planes.astype(np.float32):
            e = p[0] * a + p[1] * b + p[2] * c + w
            d = e if d is None else smax(d, e, rounding)
        return d

    return field


def segment(x, y, a, b, r):
    ax, ay, bx, by = *a, b[0] - a[0], b[1] - a[1]
    t = np.clip(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1)
    return np.hypot(x - ax - t * bx, y - ay - t * by) - r


def seal(x, y):
    """The letters PC, for Potier Cake, in a ring."""
    d = np.abs(np.hypot(x, y) - 8.2) - 0.5
    lean = x - 0.18 * y
    stem = [(-4.6, -3.5), (-4.6, 3.3)]
    bowl = [(-4.6, 3.3), (-2.4, 3.3), (-1.2, 2.7), (-0.8, 1.6), (-1.2, 0.5), (-2.4, -0.1), (-4.6, -0.1)]
    c = [(3.3 + 2.5 * np.cos(t), -0.1 + 3.4 * np.sin(t)) for t in np.radians(np.linspace(48, 312, 13))]
    for line in (stem, bowl, c):
        for a, b in zip(line, line[1:]):
            d = np.minimum(d, segment(lean, y, a, b, 0.62))
    return d


def sample(field, axes, block=8):
    """The field on a grid. Blocks that the surface cannot cross only get their centre value."""
    step = axes[0][1] - axes[0][0]
    shape = [len(a) for a in axes]
    values = np.empty(shape, np.float32)
    starts = [np.arange(0, n, block) for n in shape]
    centres = [a[0] + (i + (block - 1) / 2) * step for a, i in zip(axes, starts)]
    coarse = field(np.meshgrid(*[c.astype(np.float32) for c in centres], indexing='ij'))
    reach = block * step * 0.9 + 2

    def fill(index):
        part = tuple(slice(s[i], s[i] + block) for s, i in zip(starts, index))
        if abs(coarse[index]) > reach:
            values[part] = coarse[index]
        else:
            values[part] = field(np.meshgrid(*[a[p] for a, p in zip(axes, part)], indexing='ij'))

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fill, np.ndindex(coarse.shape)))
    return values


def polygonize(values):
    """Marching tetrahedra: always closed, unlike marching cubes."""
    shape = np.array(values.shape)
    strides = np.array([shape[1] * shape[2], shape[2], 1])
    flat = values.ravel()
    flat = np.where(flat == 0, 1e-6, flat)
    low = np.minimum.reduce([values[i:shape[0]-1+i, j:shape[1]-1+j, k:shape[2]-1+k] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    high = np.maximum.reduce([values[i:shape[0]-1+i, j:shape[1]-1+j, k:shape[2]-1+k] for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    cells = np.argwhere((low <= 0) & (high >= 0)) @ strides
    edges = []
    for order in permutations(range(3)):
        steps = np.cumsum([0] + [strides[i] for i in order])
        tets = cells[:, None] + steps
        if np.linalg.det(np.eye(3)[list(order)]) < 0:
            tets = tets[:, [0, 2, 1, 3]]
        inside = flat[tets] < 0
        code = inside @ [1, 2, 4, 8]
        for mask in range(1, 15):
            t = tets[code == mask]
            if not len(t):
                continue
            i = [k for k in range(4) if mask >> k & 1]
            o = [k for k in range(4) if k not in i]
            if len(i) == 1:
                polys = [[(i[0], k) for k in o]]
            elif len(i) == 3:
                polys = [[(k, o[0]) for k in i]]
            else:
                q = [(i[0], o[0]), (i[0], o[1]), (i[1], o[1]), (i[1], o[0])]
                polys = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            # Orientation is decided on a reference tetrahedron: normals point outwards.
            ref = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1]], float)
            outward = ref[o].mean(0) - ref[i].mean(0)
            for poly in polys:
                m = [(ref[a] + ref[b]) / 2 for a, b in poly]
                if np.cross(m[1] - m[0], m[2] - m[0]) @ outward < 0:
                    poly = poly[::-1]
                edges.append(np.stack([np.stack([t[:, a], t[:, b]], 1) for a, b in poly], 1))
    edges = np.sort(np.concatenate(edges).reshape(-1, 2), axis=1)
    keys, faces = np.unique(edges[:, 0].astype(np.int64) * flat.size + edges[:, 1], return_inverse=True)
    a, b = keys // flat.size, keys % flat.size
    t = (flat[a] / (flat[a] - flat[b]))[:, None]
    pa, pb = (np.column_stack(np.unravel_index(k, shape)) for k in (a, b))
    return pa + (pb - pa) * t, faces.reshape(-1, 3)


def write(field, low, high, step, path, tolerance):
    axes = [np.arange(a, b, step, dtype=np.float32) for a, b in zip(low, high)]
    vertices, faces = polygonize(sample(field, axes))
    shape = Manifold(Mesh(vertices.astype(np.float32), faces.astype(np.uint32)))
    if shape.is_empty():
        raise ValueError(f'{path}: {shape.status()}')
    if shape.volume() < 0:
        shape = Manifold(Mesh(vertices.astype(np.float32), faces[:, ::-1].astype(np.uint32)))
    shape = shape.simplify(tolerance / step)
    out = shape.to_mesh()
    v = np.array(out.vert_properties)[:, :3]
    t = np.array(out.tri_verts)

    # Normals come from the field itself, so flat facets stay perfectly flat.
    v = v * step + np.array(low)
    near = lambda q: field(list(q.T.astype(np.float32)))
    normals = np.column_stack([near(v + e) - near(v - e) for e in np.eye(3) * 0.1])
    length = np.linalg.norm(normals, axis=1, keepdims=True)
    normals = np.where(length > 0, normals / np.maximum(length, 1e-9), (0, 0, 1))

    header = (
        'ply\nformat binary_little_endian 1.0\n'
        f'element vertex {len(v)}\n'
        + ''.join(f'property float {n}\n' for n in ('x', 'y', 'z', 'nx', 'ny', 'nz'))
        + f'element face {len(t)}\nproperty list uchar uint vertex_indices\nend_header\n'
    )
    rows = np.empty(len(t), dtype=[('n', 'u1'), ('v', '<u4', 3)])
    rows['n'], rows['v'] = 3, t
    path.write_bytes(header.encode() + np.hstack([v, normals]).astype('<f4').tobytes() + rows.tobytes())
    print(path, len(t), 'triangles', path.stat().st_size // 1024, 'kB', v.min(0).round(1), v.max(0).round(1))
