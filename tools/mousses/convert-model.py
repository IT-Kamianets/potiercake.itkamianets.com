"""Turns a finished GLB model into a light PLY for the mousses page.

Run from the repository root:
  pip install manifold3d numpy && python tools/mousses/convert-model.py model.glb fox
Writes fox.ply to src/assets/mousses: Z up, standing on Z = 0, facing -Y, in millimetres and
enlarged to the width the page is framed for. Expects one closed mesh without textures.

Flat areas lose most of their triangles, and the normals still come from the full model, so the
light version shades like the original.
"""

import json
import struct
import sys
from pathlib import Path

import numpy as np
from manifold3d import Manifold, Mesh
from sculpt import save

WIDTH = 104
TOLERANCE = 0.03


def local_matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix'], float).reshape(4, 4).T  # stored by columns
    x, y, z, w = node.get('rotation', (0, 0, 0, 1))
    turn = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ])
    matrix = np.eye(4)
    matrix[:3, :3] = turn * node.get('scale', (1, 1, 1))
    matrix[:3, 3] = node.get('translation', (0, 0, 0))
    return matrix


def placed_meshes(info):
    """Every mesh in the scene with its position, rotation and scale in the world."""
    nodes = info['nodes']
    queue = [(i, np.eye(4)) for i in info['scenes'][info.get('scene', 0)]['nodes']]
    while queue:
        index, parent = queue.pop()
        world = parent @ local_matrix(nodes[index])
        if 'mesh' in nodes[index]:
            yield info['meshes'][nodes[index]['mesh']], world
        queue += [(child, world) for child in nodes[index].get('children', [])]


def read_glb(path):
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    info = json.loads(data[20:20 + length])
    binary = 20 + length + 8
    found = [(primitive, world) for mesh, world in placed_meshes(info) for primitive in mesh['primitives']]
    if len(found) != 1:
        raise ValueError(f'{path}: expected one mesh, found {len(found)}. Join them first.')
    primitive, world = found[0]
    types = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}

    def accessor(index, columns):
        a = info['accessors'][index]
        view = info['bufferViews'][a['bufferView']]
        start = binary + view.get('byteOffset', 0) + a.get('byteOffset', 0)
        kind = np.dtype(types[a['componentType']])
        # Attributes can be interleaved: then a stride leads from one element to the next.
        stride = view.get('byteStride', columns * kind.itemsize)
        return np.ndarray((a['count'], columns), kind, data, start, (stride, kind.itemsize))

    vertices = accessor(primitive['attributes']['POSITION'], 3) @ world[:3, :3].T + world[:3, 3]
    triangles = accessor(primitive['indices'], 1).reshape(-1, 3)
    # A mirrored model has its triangles inside out.
    return vertices, triangles[:, ::-1] if np.linalg.det(world[:3, :3]) < 0 else triangles


def corner_normals(v, t):
    a, b, c = v[t].transpose(1, 0, 2)
    face = np.cross(b - a, c - a)
    n = np.column_stack([sum(np.bincount(t[:, k], face[:, i], len(v)) for k in range(3)) for i in range(3)])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20)


source, name = Path(sys.argv[1]), sys.argv[2]
v, t = read_glb(source)
v = np.column_stack([v[:, 0], -v[:, 2], v[:, 1]])  # glTF is Y up and faces +Z.
low, high = v.min(0), v.max(0)
v = (v - [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2]]) * WIDTH / (high[0] - low[0])
v = v.astype(np.float32)
normals = corner_normals(v.astype(float), t)

# Normals travel with the vertices as extra properties while triangles are removed.
light = Manifold(Mesh(np.hstack([v, normals.astype(np.float32)]), t.astype(np.uint32)))
if light.is_empty():
    raise ValueError(f'{source}: {light.status()}')
mesh = light.simplify(TOLERANCE).to_mesh()
out = np.array(mesh.vert_properties, float)
n = out[:, 3:6] / np.linalg.norm(out[:, 3:6], axis=1, keepdims=True)
save(Path('src/assets/mousses') / f'{name}.ply', out[:, :3], n, np.array(mesh.tri_verts))
