"""Presses the PC seal (Potier Cake) into Juniper's seat.

Run from the repository root:
  pip install manifold3d numpy && python tools/mousses/stamp-juniper.py
Reads juniper-plain.stl next to this script and writes src/assets/mousses/juniper.stl.
The drawing matches `seal` in generate-fox.py: change both together.
"""

import struct
from pathlib import Path

import numpy as np
from manifold3d import CrossSection, Manifold, Mesh, OpType

SOURCE = Path(__file__).with_name('juniper-plain.stl')
OUTPUT = Path('src/assets/mousses/juniper.stl')
SEAT = 13.83
CENTRE = (0, -2)
DEPTH = 1.2


def stroke(points, radius):
    pens = [CrossSection.circle(radius, 24).translate(tuple(map(float, p))) for p in points]
    return CrossSection.batch_boolean(
        [CrossSection.batch_hull([a, b]) for a, b in zip(pens, pens[1:])], OpType.Add
    )


stem = [(-4.6, -3.5), (-4.6, 3.3)]
bowl = [(-4.6, 3.3), (-2.4, 3.3), (-1.2, 2.7), (-0.8, 1.6), (-1.2, 0.5), (-2.4, -0.1), (-4.6, -0.1)]
c = [(3.3 + 2.5 * np.cos(t), -0.1 + 3.4 * np.sin(t)) for t in np.radians(np.linspace(48, 312, 25))]
letters = stroke(stem, 0.62) + stroke(bowl, 0.62) + stroke(c, 0.62)
letters = letters.transform(((1, 0.18, 0), (0, 1, 0)))
seal = letters + (CrossSection.circle(8.7, 96) - CrossSection.circle(7.7, 96))

# The upper lip is a little wider, like an edge softened by the mold.
groove = Manifold()
for grow, depth in ((0, DEPTH), (0.1, 0.25), (0.2, 0.1)):
    groove += seal.offset(grow).extrude(depth + 1).translate((*CENTRE, SEAT - depth))

data = np.frombuffer(SOURCE.read_bytes(), np.dtype([('f', '<f4', 12), ('a', '<u2')]), offset=84)
corners = data['f'][:, 3:].reshape(-1, 3)
vertices, index = np.unique(corners.round(4), axis=0, return_inverse=True)
faces = index.reshape(-1, 3)
faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
juniper = Manifold(Mesh(vertices.astype(np.float32), faces.astype(np.uint32))) - groove

mesh = juniper.to_mesh()
triangles = np.array(mesh.vert_properties, np.float32)[:, :3][np.array(mesh.tri_verts)]
with open(OUTPUT, 'wb') as file:
    file.write(bytes(80) + struct.pack('<I', len(triangles)))
    for a, b, c in triangles:
        normal = np.cross(b - a, c - a)
        normal = normal / (np.linalg.norm(normal) or 1)
        file.write(struct.pack('<12fH', *normal, *a, *b, *c, 0))
print(OUTPUT, len(triangles), 'triangles', juniper.status(), juniper.bounding_box())
