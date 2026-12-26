"""Builds every piece of ink scenery and writes src/art.js.
   blender --background --factory-startup --python-exit-code 1 --python tools/blender/scenery.py -- [out.js] [only,these]"""
import math, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import Geo, Noise, TAU, box, carve, curve, lathe, smin, smooth, tube, write

LIMIT = dict(pine=900, karst=1200, rock=600, pavilion=1500, lantern=300, bamboo=700, grass=30)


# ---------------------------------------------------------------- pines
def pad(G, c, rx, ry, h, rng, m=9, tilt=0., lean=.25, tone=(.60, .36, .05)):
    """One flat cloud of needles: a low dome with a ragged rim, black underneath. Two rim points to each point of the inner ring."""
    n, v = m * 2, []
    w = rng.uniform(0, TAU, 3)
    for i in range(n):
        a = i / n * TAU + rng.uniform(-.06, .06); k = (1. if i % 2 == 0 else .76) * (1 + .13 * math.sin(a * 2 + w[0]) + .1 * math.sin(a * 3 + w[1])) * rng.uniform(.92, 1.08)
        v.append((math.cos(a) * rx * k * (1 + lean * math.cos(a)), math.sin(a) * ry * k, -h * (.12 if i % 2 == 0 else -.06) + rng.uniform(-.05, .05) * h))
    for i in range(m):
        a = (i + .5) / m * TAU; k = .60 * (1 + .13 * math.sin(a * 2 + w[0]))
        v.append((math.cos(a) * rx * k * (1 + lean * math.cos(a)), math.sin(a) * ry * k, h * rng.uniform(.62, .95)))
    v += [(rx * lean * .3, 0, h * 1.02), (rx * lean * .3, 0, h * .16)]
    v = np.array(v); v[:, 2] += v[:, 0] * tilt; f = []
    for j in range(m):
        a, b, d, p, q = 2 * j, 2 * j + 1, (2 * j + 2) % n, n + j, n + (j + 1) % m
        f += [(a, b, p), (b, d, q), (b, q, p), (p, q, n + m), (b, a, n + m + 1), (d, b, n + m + 1)]
    t = np.concatenate([np.where(np.arange(n) % 2 == 0, tone[1] * .8, tone[1]), np.full(m, tone[0]) * rng.uniform(.8, 1.15, m), [tone[0] * 1.05, tone[2]]])
    G.add(v + np.array(c), f, t)


def pine(seed, trunk, arms, crown):
    """trunk: line of (x, y, z, r). arms: (where along the trunk, out x, out y, rise, pad size)."""
    rng, N, G = np.random.default_rng(seed), Noise(seed), Geo()
    line = curve(trunk, 13); wood = lambda v, n: .38 + .16 * N(v[:, 0] * 3, v[:, 1] * 3, v[:, 2] * 1.3)
    v, f = tube(line, 7, .5, N, twist=.3); low = v[:, 2] < .35  # roots grip the ground
    a = np.arctan2(v[:, 1], v[:, 0]); v[low, :2] *= (1 + .55 * np.maximum(0, np.sin(a[low] * 3 + seed)))[:, None]
    G.add(v, f, wood)
    for u, dx, dy, dz, s in arms:
        i = u * (len(line) - 1); p = line[int(i)] + (line[min(int(i) + 1, len(line) - 1)] - line[int(i)]) * (i % 1); r = p[3] * .55
        q = np.array([dx, dy, dz]); mid = p[:3] + q * .5 + [0, 0, -.18 * abs(dx) + .12]
        v, f = tube(curve([(*p[:3], r), (*mid, r * .7), (*(p[:3] + q), r * .3)], 5), 4, .25, N); G.add(v, f, wood)
        end = p[:3] + q; pad(G, end + [.1 * s, 0, .02], s * 1.55, s * 1.2, s * .46, rng, 9, rng.uniform(-.04, .06))
        if s > .95:
            pad(G, p[:3] + q * .55 + [0, rng.uniform(-.3, .3) * s, .42 * s], s * 1.05, s * .85, s * .40, rng, 7)
    top = line[-1, :3]
    for dx, dy, dz, s in crown:
        pad(G, top + [dx, dy, dz], s * 1.45, s * 1.15, s * .50, rng, 9, .03)
    return G.bake(reach=1.6, dark=.5, under=.45)


def pines():
    yield 'pine0', pine(3, [(0, 0, -.3, .42), (.1, .05, .7, .30), (-.35, .1, 2., .25), (.15, 0, 3.4, .21), (1.05, -.1, 4.6, .15), (1.9, 0, 5.5, .08)],
                        [(.38, 1.9, .5, .25, 1.25), (.52, -1.5, -.5, .55, .95), (.62, 1.0, -1.35, .5, .9), (.78, 1.3, .9, .3, .95)], [(.2, 0, .05, 1.25), (-.7, .3, .42, .85)])
    yield 'pine1', pine(8, [(0, 0, -.3, .5), (-.15, 0, 1., .37), (.35, .1, 2.6, .31), (-.1, -.1, 4.3, .25), (.55, 0, 6., .19), (1.2, .1, 7.4, .12), (1.9, .1, 8.1, .07)],
                        [(.40, 2.3, -.2, -.1, 1.35), (.53, -1.5, .7, .35, .9), (.66, 1.7, .9, .2, 1.0), (.76, -1.0, -.9, .35, .8), (.88, 1.2, -.7, .1, .8)], [(.2, 0, .08, 1.1)])
    yield 'pine2', pine(15, [(0, 0, -.3, .44), (.25, 0, .6, .34), (.9, .1, 1.5, .28), (1.35, 0, 2.6, .23), (1.1, -.1, 3.5, .19), (1.7, 0, 4.2, .13), (2.7, 0, 4.6, .07)],
                        [(.33, -1.7, .4, .75, 1.05), (.45, 2.3, .6, -.35, 1.25), (.62, -1.35, -.6, .5, .85), (.80, 1.0, -1.1, .15, .85)], [(.35, 0, .05, 1.25), (-.8, .2, .5, .95)])


# ---------------------------------------------------------------- karst peaks
def karst(seed, pillars, trees):
    N, M, rng = Noise(seed), Noise(seed + 50), np.random.default_rng(seed); top = max(p[2] for p in pillars)

    def field(x, y, z):
        d = np.full(x.shape, 99.)
        for k, (cx, cy, H, R, lx, ly) in enumerate(pillars):
            t = np.clip(z / H, 0, 1); X, Y = x - cx - lx * t * t, y - cy - ly * t * t; cap = R * (1.5 + .5 * (k % 2))
            r = R * (.72 + .42 * (1 - t) ** 1.3 + .5 * np.exp(-t * 11)) * np.sqrt(np.clip(1 - np.clip((z - H + cap) / cap, 0, 1) ** 1.8, 0, 1))
            s = (z / (H * .19) + k * .37 + .45 * N(X * .05, Y * .05, z * .02 + k)) % 1  # ledges swell, then break back
            r = r * (1 + .26 * smooth(.05, .72, s) * (1 - smooth(.80, 1., s))) + R * .50 * N(X * .17 + 9 * k, Y * .17, z * .03) + R * .20 * N(X * .42, Y * .42 + 5, z * .06)
            d = smin(d, (np.hypot(X, Y) - r) * .8 + np.maximum(0, z - H) * .7, 1.6)
        return d
    R = max(math.hypot(p[0], p[1]) + p[3] * 2.1 for p in pillars); v, f = carve(field, (-R, -R, -4), (R, R, top + 3), .95, 1020)
    f = f[~(v[f][:, :, 2] < -2.2).all(1)]; use = np.unique(f); mp = np.zeros(len(v), int); mp[use] = np.arange(len(use)); v, f = v[use], mp[f]
    G = Geo(); G.add(v, f, lambda v, n: .66 - .34 * smooth(.05, 1., v[:, 2] / top) + .13 * M(v[:, 0] * .5, v[:, 1] * .5, v[:, 2] * .06) + .10 * smooth(.3, .9, n[:, 2]))
    G.bake(reach=9, dark=.75, under=.3)
    # Pines lean out from the ledges and crown the summits
    n = G.arrays[2]; ok = np.where((n[:, 2] > .35) & (v[:, 2] > top * .22))[0]; got = [ok[v[ok, 2].argmax()]]
    while len(got) < trees:
        d = np.min(np.linalg.norm(v[ok][:, None] - v[got][None], axis=2), 1) * (.6 + v[ok, 2] / top); got.append(ok[d.argmax()])
    for i in got:
        s, p, out = rng.uniform(2., 3.3), v[i], n[i, :2] * 1.3; tip = p + [out[0], out[1], s * 1.7]
        G.add([p + [-.32, 0, -.8], p + [.32, 0, -.8], tip], [(0, 1, 2), (1, 0, 2)], .05)
        for k, (dz, w) in enumerate([(0, 1.), (-.62, 1.35)][: 2 if s > 2.2 else 1]):
            c = tip + [rng.uniform(-.7, .7), rng.uniform(-.5, .5), dz * s]; a = np.arange(7) / 7 * TAU + rng.uniform(0, 1)
            q = rng.uniform(.75, 1.2, 7) * s * w; ring = np.stack([c[0] + np.cos(a) * q, c[1] + np.sin(a) * q, np.full(7, c[2] - s * .1)], 1)
            G.add(np.vstack([ring, c + [0, 0, s * .42]]), [(j, (j + 1) % 7, 7) for j in range(7)], [.10] * 7 + [.22])
    return G


def karsts():
    yield 'karst0', karst(21, [(0, 0, 60, 6.6, 3, 0), (10, 4, 41, 5., 3, 1), (-9, -4, 27, 4.8, -2, 0)], 9)
    yield 'karst1', karst(34, [(0, 0, 60, 8., -4, 1), (-12, 4, 44, 5.4, -3, 0), (13, -3, 33, 5.6, 3, 0), (4, 11, 21, 5, 0, 1)], 9)
    yield 'karst2', karst(47, [(-7, 0, 60, 5.4, 4, 0), (6, 2, 49, 6., 2, 0), (17, -2, 28, 4.8, 3, 0)], 9)


# ---------------------------------------------------------------- scholar's rocks
def scholar(seed, blobs, holes, size, tris=560):
    N, M = Noise(seed), Noise(seed + 9)

    def field(x, y, z):
        wx, wy, wz = (.16 * size * N(x * 1.1 / size * 3 + k, y * 3.3 / size, z * 2.4 / size) for k in (0, 11, 23)); X, Y, Z = x + wx, y + wy, z + wz; d = np.full(x.shape, 99.)
        for cx, cy, cz, rx, ry, rz in blobs:
            q = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 + ((Z - cz) / rz) ** 2); d = smin(d, (q - 1) * min(rx, ry, rz), .12 * size)
        d = d - .05 * size * np.abs(M(x * 6 / size, y * 6 / size, z * 3 / size)) + .025 * size
        for cx, cz, rx, rz, tilt in holes:  # tunnels run front to back, a little askew
            q = np.sqrt(((X - cx - Y * tilt) / rx) ** 2 + ((Z - cz + Y * tilt * .6) / rz) ** 2); d = -smin(-d, (q - 1) * min(rx, rz), .05 * size)
        return d
    w = max(max(abs(b[0]) + b[3], abs(b[1]) + b[4]) for b in blobs) + .25 * size; h = max(b[2] + b[5] for b in blobs) + .2 * size
    v, f = carve(field, (-w, -w, -.35), (w, w, h), size * .021, tris + 30)
    f = f[~(v[f][:, :, 2] < -.12).all(1)]; use = np.unique(f); mp = np.zeros(len(v), int); mp[use] = np.arange(len(use)); G = Geo()
    G.add(v[use], mp[f], lambda v, n: .68 + .15 * M(v[:, 0] * 9 / size, v[:, 1] * 9 / size, v[:, 2] * 2.4 / size) + .10 * smooth(.2, .9, n[:, 2]))
    return G.bake(reach=.3 * size, dark=.72, under=.35)


def rocks():
    yield 'rock0', scholar(5, [(0, 0, .5, 1.05, .8, .8), (-.25, 0, 1.6, .55, .45, .9), (.25, 0, 2.7, .8, .5, .8), (-.35, .05, 3.7, .95, .55, .75), (.55, 0, 4.5, .6, .42, .6)],
                           [(.25, 1.55, .20, .34, .2), (-.25, 2.75, .24, .42, -.2), (.2, 3.65, .30, .24, .1), (-.75, 3.9, .22, .28, .2), (.5, .55, .24, .22, 0)], 4.6)
    yield 'rock1', scholar(12, [(-1.1, 0, .6, .85, .8, 1.0), (1.15, 0, .5, .8, .75, .9), (-.7, 0, 1.7, .85, .6, .7), (.45, 0, 2.0, 1.1, .6, .6), (1.4, 0, 1.4, .5, .5, .8), (-1.0, 0, 2.5, .5, .4, .6)],
                           [(.15, .75, .52, .72, .1), (-.95, 1.75, .26, .34, .2), (.75, 1.95, .32, .22, -.2), (-1.3, .7, .2, .28, .1)], 3.4)
    yield 'rock2', scholar(29, [(0, 0, .6, 1.2, .95, .9), (.3, 0, 2.0, .75, .6, 1.2), (-.1, 0, 3.5, .85, .6, 1.0), (.4, 0, 4.9, .65, .5, 1.0), (.1, 0, 6.0, .4, .36, .9), (-.85, 0, 2.6, .4, .4, .9)],
                           [(-.35, 1.9, .26, .55, .15), (.35, 3.2, .26, .42, -.2), (.15, 4.75, .22, .40, .15), (.45, .75, .28, .26, 0), (-.35, 4.0, .2, .25, 0)], 6.2)


# ---------------------------------------------------------------- built things
def pavilion():
    G, N = Geo(), Noise(2); K, S, ROWS = 6, 8, 5; R, z0, H = 3.25, 3.35, 2.75
    corner = lambda i: np.array([math.cos((i + .5) / K * TAU), math.sin((i + .5) / K * TAU)])

    def roof(s, t, i, drop=0.):  # s runs along a side from -1 to 1, t from the eave up to the point
        lift = abs(s) ** 2.6 * (1 - t) ** 2; p = (corner(i) * (1 - s) + corner(i + 1) * (1 + s)) * .5 * (R * (1 - t) ** 1.12 * (1 + .13 * lift) + .10)
        return (*p, z0 + H * (.36 * t + .64 * t ** 2.1) + .85 * lift - drop)
    for i in range(K):
        v = [roof(j / S * 2 - 1, t, i) for t in (0, .16, .36, .62, 1.) for j in range(S + 1)]; f = []
        for r in range(ROWS - 1):
            for j in range(S):
                a = r * (S + 1) + j; f += [(a, a + 1, a + S + 1), (a + 1, a + S + 2, a + S + 1)]
        G.add(v, f, [(.17 if j % 2 else .36) * (1 + .25 * (r == 0)) for r in range(ROWS) for j in range(S + 1)])  # tiles run down the slope
        e, u = [roof(j / S * 2 - 1, 0, i) for j in range(S + 1)], [roof(j / S * 2 - 1, .015, i, .14) for j in range(S + 1)]
        G.add(e + u, [q for j in range(S) for q in ((j, j + S + 1, j + 1), (j + 1, j + S + 1, j + S + 2))], [.62] * (S + 1) + [.3] * (S + 1))
        inn = [(*((corner(i) * (1 - s) + corner(i + 1) * (1 + s)) * .5 * 2.0), z0 + .10) for s in np.linspace(-1, 1, S + 1)]
        G.add(u + inn, [q for j in range(S) for q in ((j, j + S + 1, j + 1), (j + 1, j + S + 1, j + S + 2))], [.16 if j % 2 else .3 for j in range(S + 1)] * 2)
        hip = [(*(corner(i) * q), z, r) for q, z, r in [(R * 1.30, z0 + 1.32, .035), (R * 1.13, z0 + .94, .075)]] + [(*roof(-1, t, i)[:2], roof(-1, t, i)[2] + .05, .085) for t in (.12, .34, .62, .97)]
        G.add(*tube(hip, 4), .12)
        c, d = corner(i), corner(i + 1); m, yaw = (c + d) / 2, math.atan2(*(d - c)[::-1]); L = float(np.linalg.norm(d - c))
        v, f = tube([(*(c * 2.15), .5, .15), (*(c * 2.15), 3.5, .125)], 6, tip=False); G.add(v, f, lambda v, n: .55 + .25 * smooth(.5, 3., v[:, 2]), 1)
        G.add(*box(*(c * 2.15), .60, .46, .46, .22, yaw, False), .55, flat=True)
        G.add(*box(*(m * 2.12), 3.22, L * 2.1, .14, .30, yaw), .62, 1, flat=True)
        if i != 4:  # the way in
            G.add(*box(*(m * 2.12), 1.22, L * 2.05, .09, .10, yaw), .7, 1, flat=True); G.add(*box(*(m * 2.12), .84, L * 2.05, .07, .08, yaw), .7, 1, flat=True)
            for q in (-.3, .3): p = m * 2.12 + (d - c) / L * q * 2.1 * L * .55; G.add(*box(*p, .95, .07, .07, .6, yaw, False), .7, 1, flat=True)
    G.add(*lathe([(3.1, -.1), (3.1, .24), (2.85, .24), (2.85, .52)], 6, TAU / 12), lambda v, n: .66 + .1 * N(v[:, 0] * 2, v[:, 1] * 2, v[:, 2] * 4), flat=True)
    p = (corner(4) + corner(5)) / 2
    G.add(*box(*(p * 3.12), .1, 1.5, .7, .24, math.pi / 2 + math.atan2(p[1], p[0]), False), .7, flat=True)
    G.add(*lathe([(.22, z0 + H - .12), (.13, z0 + H + .16), (.27, z0 + H + .38), (.2, z0 + H + .62), (.05, z0 + H + .85), (.02, z0 + H + 1.25)], 6), .6, 1)
    return G.bake(reach=1.7, dark=.7, under=.35)


def lantern():
    G, N = Geo(), Noise(6); st = lambda v, n: .60 + .13 * N(v[:, 0] * 6, v[:, 1] * 6, v[:, 2] * 3) + .08 * smooth(.3, 1, n[:, 2])
    G.add(*lathe([(.46, -.06), (.46, .12), (.30, .24)], 6), st, flat=True)
    G.add(*lathe([(.17, .2), (.135, .55), (.15, 1.0)], 6, cap=False), st)
    G.add(*lathe([(.17, .96), (.38, 1.12), (.38, 1.22)], 6), st, flat=True)
    for i in range(6): a = i / 6 * TAU; v, f = box(math.cos(a) * .245, math.sin(a) * .245, 1.4, .06, .06, .40, a, False); G.add(v, f[2:], .3, flat=True)
    roof = lambda j, i: (1.12 if j % 2 == 0 else .9, (.13 if j % 2 == 0 else 0) * (i < 2)) if i < 3 else (1, 0)
    G.add(*lathe([(.30, 1.55), (.56, 1.58), (.55, 1.66), (.34, 1.80), (.13, 1.98)], 12, bulge=roof), st)
    G.add(*lathe([(.08, 1.96), (.15, 2.06), (.12, 2.17), (.01, 2.34)], 6, cap=False), st)
    G.bake(reach=.5, dark=.75, under=.45)
    return G.add(*lathe([(.235, 1.2), (.235, 1.6)], 6), 1., flat=True).done()  # lit paper windows, after the baking so they stay bright


def bamboo():
    rng, G = np.random.default_rng(41), Geo(); left = 690
    for k in range(7):
        a = k * 2.4; d = .18 + .10 * k; h = rng.uniform(5.2, 8.4); bend = rng.uniform(.5, 1.5); x, y = math.cos(a) * d, math.sin(a) * d; dx, dy = .8 + .35 * math.cos(a), .45 * math.sin(a); r = rng.uniform(.045, .07)
        at = lambda t: np.array([x + dx * bend * t * t, y + dy * bend * t * t, h * (t - .07 * t ** 4) - .1])
        v, f = tube([(*at(t), r * (1 - .7 * t)) for t in np.linspace(0, 1, 6)], 3, tip=False); G.add(v, f, lambda v, n: .42 + .12 * np.sin(v[:, 2] * 5)); left -= len(f)
        for t in (.22, .42, .6): v, f = tube([(*at(t), r * (1.5 - .7 * t)), (*at(t + .012), r * (1.5 - .7 * t))], 3, tip=False); G.add(v, f, .05); left -= len(f)
    n = left // 8
    for k in range(n):  # leaves hang in threes and fours from thin sprays, like brush flicks
        j, u, ang = k % 7, rng.uniform(.38, 1.02), rng.uniform(0, TAU); out = rng.uniform(.15, .95) * (1.15 - .5 * u)
        part = G.v[j * 4]; seg = part.reshape(6, 3, 3).mean(1); s = min(u, .999) * 5; c = seg[int(s)] + (seg[int(s) + 1] - seg[int(s)]) * (s % 1) + [math.cos(ang) * out + .15, math.sin(ang) * out, rng.uniform(-.1, .15)]
        for q in range(4):
            b = ang + (q - 1.5) * .62 + rng.uniform(-.15, .15); L = rng.uniform(.50, .85); w = L * .11; dn = -rng.uniform(.25, .75); D = np.array([math.cos(b) + .35, math.sin(b), dn]); D /= np.linalg.norm(D); side = np.cross(D, [0, 0, 1]); side /= np.linalg.norm(side); m = c + D * L * .38
            t = rng.uniform(.08, .26); nn = np.array([0, 0, 1]) - D * D[2]; nn /= np.linalg.norm(nn)
            G.add([c, m + side * w - [0, 0, .02], c + D * L - [0, 0, L * .12], m - side * w - [0, 0, .02]], [(0, 1, 2), (0, 2, 3)], [t, t * 1.2, t * .7, t], normals=[nn] * 4)
    G.done(); return G


def grass():
    """Six long blades, each a single stroke that rises, bends and flicks out."""
    rng, G = np.random.default_rng(4), Geo()
    for k in range(6):
        a = k * 2.4 + rng.uniform(-.3, .3); d = .02 + .02 * k; h = [1.15, .9, .72, 1.0, .5, .62][k]; w = .021; o = h * [.42, .75, .95, .60, 1.1, .8][k]
        p, D, s = np.array([math.cos(a) * d, math.sin(a) * d, -.03]), np.array([math.cos(a) + .45, math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]); v = []
        for t, q in ((0, .7), (.36, 1.), (.72, .8)): c = p + D * o * t ** 2.1 + [0, 0, h * (1.35 * t - .42 * t ** 3)]; v += [c - s * w * q, c + s * w * q]
        v.append(p + D * o + [0, 0, h * .90]); G.add(v, [(0, 1, 3), (0, 3, 2), (2, 3, 5), (2, 5, 4), (4, 5, 6)], [.62, .62, .46, .46, .32, .32, .15], normals=[(0, 0, 1)] * 7)
    G.done(); return G


def build(only=None):
    out = {}
    for name, make in [('pine', pines), ('karst', karsts), ('rock', rocks), ('pavilion', pavilion), ('lantern', lantern), ('bamboo', bamboo), ('grass', grass)]:
        if only and name not in only: continue
        got = make(); got = dict(got) if not isinstance(got, Geo) else {name: got}
        for k, g in got.items():
            v = g.arrays[0]; print(f'{k:9} {g.tris:5} triangles {len(v):5} corners, {np.ptp(v, axis=0).round(1)} m', flush=True); assert g.tris <= LIMIT[name], k
        out.update(got)
    return out


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; path = a[0] if a else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'art.js')
    write(path, build(a[1].split(',') if len(a) > 1 else None)); print(round(os.path.getsize(path) / 1024), 'KB')
