"""Shared sculpting tools: noise, tubes, carved distance fields, baked ink shading and the compact export.
Shapes are built z-up in metres. A shape is a Geo: vertices, triangles, a tone (0 black ink, 1 bare paper) and a pigment (1 is cinnabar)."""
import base64, json, math
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

TAU = math.pi * 2


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Noise:
    """Smooth lattice noise in three dimensions, -1 to 1, repeatable from its seed."""
    def __init__(self, seed, n=32):
        self.n, self.v = n, np.random.default_rng(seed).uniform(-1, 1, (n, n, n))

    def __call__(self, x, y, z):
        x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float))
        i, j, k = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
        f = [q - np.floor(q) for q in (x, y, z)]
        u, v, w = [q * q * (3 - 2 * q) for q in f]
        g = lambda a, b, c: self.v[(i + a) % self.n, (j + b) % self.n, (k + c) % self.n]
        m = lambda a, b, t: a + (b - a) * t
        return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w)

    def fbm(self, x, y, z, o=4):
        return sum(self(x * 2 ** i + i * 7.3, y * 2 ** i + i * 3.1, z * 2 ** i + i * 5.7) * .5 ** i for i in range(o)) / 1.6


def vertex_normals(v, f):
    n = np.zeros_like(v)
    c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3):
        np.add.at(n, f[:, i], c)
    n[np.linalg.norm(n, axis=1) < 1e-9] = 0, 0, 1
    return n / np.linalg.norm(n, axis=1, keepdims=True)


class Geo:
    def __init__(self):
        self.v, self.f, self.n, self.t, self.p, self.count = [], [], [], [], [], 0

    def add(self, v, f, tone=.5, pig=0., flat=False, normals=None):
        """tone may be a number, one per vertex, or a function of (vertices, normals)."""
        v, f = np.asarray(v, float).reshape(-1, 3), np.asarray(f, int).reshape(-1, 3)
        tone = tone if callable(tone) else np.broadcast_to(np.asarray(tone, float), (len(v),)).copy()
        pig = np.broadcast_to(np.asarray(pig, float), (len(v),)).copy()
        if flat:
            # Corners are shared only between triangles of the same flat face
            fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
            fn /= np.maximum(1e-9, np.linalg.norm(fn, axis=1, keepdims=True))
            seen, src, nn, g = {}, [], [], np.zeros_like(f)
            for a, t in enumerate(f):
                for b, i in enumerate(t):
                    k = (int(i), *np.round(fn[a], 2))
                    if k not in seen:
                        seen[k] = len(src); src.append(i); nn.append(fn[a])
                    g[a, b] = seen[k]
            v, f, n, pig = v[src], g, np.array(nn), pig[src]
            tone = tone if callable(tone) else tone[src]
        else:
            n = vertex_normals(v, f) if normals is None else np.asarray(normals, float)
        t = tone(v, n) if callable(tone) else tone
        self.v.append(v); self.f.append(f + self.count); self.n.append(n); self.t.append(np.broadcast_to(t, (len(v),)).copy()); self.p.append(pig)
        self.count += len(v)
        return self

    def done(self):
        for k in 'vfntp':
            setattr(self, k, np.concatenate(getattr(self, k)))
        self.v, self.f, self.n, self.t, self.p = [self.v], [self.f], [self.n], [self.t], [self.p]
        return self

    arrays = property(lambda s: (s.done().v[0], s.f[0], s.n[0], s.t[0], s.p[0]))
    tris = property(lambda s: len(s.arrays[1]))

    def bake(self, reach=2., dark=.8, under=.35, ground=True, rays=96, bias=None):
        """Crevices and undersides take more ink. Rays are cast from every corner over its half of the sky."""
        v, f, n, t, _ = self.arrays
        size = float(np.ptp(v, axis=0).max())
        V, F = [Vector(q) for q in v], [tuple(int(i) for i in q) for q in f]
        if ground:
            k, s = len(V), size * 4
            V += [Vector((-s, -s, 0)), Vector((s, -s, 0)), Vector((s, s, 0)), Vector((-s, s, 0))]
            F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        tree = BVHTree.FromPolygons(V, F, all_triangles=True)
        i = np.arange(rays) + .5
        ph, th = i * 2.399963, np.arccos(np.sqrt(1 - i / rays))
        ring = np.stack([np.cos(ph) * np.sin(th), np.sin(ph) * np.sin(th), np.cos(th)], 1)
        eps, ao = bias or size * .004, np.zeros(len(v))
        for a in range(len(v)):
            N = Vector(n[a]); q = Vector((0, 0, 1)).rotation_difference(N); o = V[a] + N * eps; hit = 0.
            for d in ring:
                h = tree.ray_cast(o, q @ Vector(d), reach)
                if h[0] is not None:
                    hit += 1 - h[3] / reach
            ao[a] = hit / rays
        self.ao = ao
        t *= 1 - dark * np.clip(ao * 1.5, 0, 1)
        t *= 1 - under * smooth(.15, -.8, n[:, 2])
        np.clip(t, 0, 1, t)
        return self

    def mesh(self, name):
        """A Blender mesh with the tone and pigment as a colour attribute."""
        v, f, n, t, p = self.arrays
        m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], f.tolist())
        c = m.color_attributes.new('ink', 'FLOAT_COLOR', 'POINT')
        c.data.foreach_set('color', np.stack([t, p, np.zeros_like(t), np.ones_like(t)], 1).ravel())
        m.shade_smooth(); m.normals_split_custom_set_from_vertices(n.tolist()); m.update()
        return m

    def pack(self):
        """Position in 16 bits an axis, normal in 2 bytes (folded onto an octahedron), tone, pigment, 16-bit indices. Y-up."""
        v, f, n, t, p = self.arrays
        assert len(v) < 65536
        v, n = v[:, [0, 2, 1]] * [1, 1, -1], n[:, [0, 2, 1]] * [1, 1, -1]
        lo, ext = v.min(0), np.maximum(1e-6, np.ptp(v, axis=0))
        q = np.round((v - lo) / ext * 65535).astype('<u2')
        o = n / np.abs(n).sum(1, keepdims=True); xy = o[:, :2].copy(); neg = o[:, 2] < 0
        xy[neg] = (1 - np.abs(o[neg][:, [1, 0]])) * np.where(o[neg][:, :2] >= 0, 1, -1)
        b = q.tobytes() + np.round(xy * 127).astype('i1').tobytes() + np.round(t * 255).astype('u1').tobytes() + np.round(p * 255).astype('u1').tobytes()
        b += b'\0' * (len(b) % 2) + f.astype('<u2').tobytes()
        r = lambda a: [round(float(x), 4) for x in a]
        return [len(v), len(f), r(lo), r(ext), base64.b64encode(b).decode()]


# ---------------------------------------------------------------- strokes and slabs
def curve(points, n):
    """A smooth line through the given points (x, y, z, radius)."""
    p = np.asarray(points, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for u in np.linspace(0, len(p) - 3 - 1e-6, n):
        i = int(u); t = u - i; a, b, c, d = p[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def tube(line, sides=6, lump=0., noise=None, tip=True, twist=0.):
    line = np.asarray(line, float); c, r = line[:, :3], line[:, 3]; m = len(line); v, f = [], []
    d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.cross(d[0], [0, 1, 0]); side = np.array([1., 0, 0]) if np.linalg.norm(side) < .1 else side
    for i in range(m):
        side = side - d[i] * (side @ d[i]); side /= np.linalg.norm(side); up = np.cross(d[i], side)
        for j in range(sides):
            a = j / sides * TAU + twist * i; k = r[i] * (1 + (lump * float(noise(j * 1.7, i * .9, 3.3)) if noise else 0))
            v.append(c[i] + (side * math.cos(a) + up * math.sin(a)) * k)
    for i in range(m - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            f += [(a, b, a + sides), (b, b + sides, a + sides)]
    if tip:
        k = len(v); v.append(c[-1] + d[-1] * r[-1]); f += [((m - 1) * sides + j, (m - 1) * sides + (j + 1) % sides, k) for j in range(sides)]
    return np.array(v), np.array(f)


def lathe(profile, sides, phase=0., bulge=None, cap=True):
    """Turn a list of (radius, height). bulge(angle, i) scales the radius and may lift: returns (scale, dz)."""
    v, f, m = [], [], len(profile)
    for i, (r, z) in enumerate(profile):
        for j in range(sides):
            a = j / sides * TAU + phase; s, dz = bulge(j, i) if bulge else (1, 0)
            v.append((math.cos(a) * r * s, math.sin(a) * r * s, z + dz))
    for i in range(m - 1):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            f += [(a, b, a + sides), (b, b + sides, a + sides)]
    if cap:
        k = len(v); v.append((0, 0, profile[-1][1])); f += [((m - 1) * sides + j, (m - 1) * sides + (j + 1) % sides, k) for j in range(sides)]
    return np.array(v), np.array(f)


def box(cx, cy, cz, sx, sy, sz, yaw=0., bottom=True):
    v = np.array([(x, y, z) for z in (-.5, .5) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]) * [sx, sy, sz]
    c, s = math.cos(yaw), math.sin(yaw); v = v @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + [cx, cy, cz]
    f = [(4, 5, 6), (4, 6, 7)] + [t for i in range(4) for t in ((i, (i + 1) % 4, i + 4), ((i + 1) % 4, (i + 1) % 4 + 4, i + 4))]
    return v, np.array(f + ([(0, 2, 1), (0, 3, 2)] if bottom else []))


# ---------------------------------------------------------------- carving
def carve(field, lo, hi, step, tris, seed=0):
    """Turn a distance field into a surface, then thin it down to a triangle budget."""
    import openvdb
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    d = field(*np.meshgrid(*ax, indexing='ij')).astype('f')
    d[[0, -1]] = d[:, [0, -1]] = d[:, :, [0, -1]] = step * 3
    g = openvdb.FloatGrid(background=step * 3); g.copyFromArray(np.clip(d, -step * 3, step * 3))
    p, tr, qu = g.convertToPolygons(isovalue=0., adaptivity=0.)
    p = p * step + np.array(lo); f = np.vstack([qu[:, [0, 1, 2]], qu[:, [0, 2, 3]]] + ([tr] if len(tr) else []))
    # Outside must be on the outside: check the sign of the volume
    if np.einsum('ij,ij->i', p[f[:, 0]], np.cross(p[f[:, 1]], p[f[:, 2]])).sum() < 0: f = f[:, ::-1]
    # Keep only the largest piece, so no crumbs float
    root = np.arange(len(p))
    while True:
        m = root[f].min(1); new = root.copy()
        for i in range(3): np.minimum.at(new, f[:, i], m)
        new = new[new]
        if (new == root).all(): break
        root = new
    k = np.bincount(root).argmax(); f = f[root[f[:, 0]] == k]
    m = bpy.data.meshes.new('carve'); m.from_pydata(p.tolist(), [], f.tolist()); o = bpy.data.objects.new('carve', m); bpy.context.scene.collection.objects.link(o)
    q = o.modifiers.new('thin', 'DECIMATE'); q.ratio = min(1, tris / len(f)); q.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    v = np.array([x.co[:] for x in e.vertices]); t = np.array([x.vertices[:] for x in e.loop_triangles])
    used = np.unique(t); mp = np.full(len(v), -1); mp[used] = np.arange(len(used)); bpy.data.objects.remove(o)
    return v[used], mp[t]


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def write(path, shapes):
    rows = ',\n'.join(f'  {k}: {json.dumps(g.pack(), separators=(",", ":"))}' for k, g in shapes.items())
    open(path, 'w', newline='\n').write(HEAD + 'const DATA = {\n' + rows + ',\n};\n' + TAIL)


HEAD = """// Sculpted scenery, made by tools/blender/scenery.py. Do not edit by hand: change the script and run it again.
import * as THREE from 'three';
// Each row: corners, triangles, lowest point, size, then packed bytes
"""
TAIL = """// tone runs from black ink to bare paper; pigment 1 is cinnabar
export function art(name) {
  const [n, m, lo, ext, b64] = DATA[name], s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  const q = new Uint16Array(u.buffer, 0, n * 3), o = new Int8Array(u.buffer, n * 6, n * 2), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), at = n * 10;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) P[i * 3 + k] = lo[k] + q[i * 3 + k] / 65535 * ext[k];
    let x = o[i * 2] / 127, y = o[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = x; x = (1 - Math.abs(y)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (y < 0 ? -1 : 1); } const l = Math.hypot(x, y, z) || 1; N.set([x / l, y / l, z / l], i * 3);
    const t = u[n * 8 + i] / 255, v = Math.pow(t, 2.2), r = u[n * 9 + i] / 255, c = .6 + .4 * t; C.set([v * 1.02 * (1 - r) + .56 * c * r, v * (1 - r) + .045 * c * r, v * .94 * (1 - r) + .02 * c * r], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, at, m * 3), 1)); g.name = name; return g;
}
export const NAMES = Object.keys(DATA);
"""
