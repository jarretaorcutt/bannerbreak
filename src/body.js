// A hero's body: one bending skin over a fuller skeleton, joints on springs, cloth that swings, and limbs that smear into brushwork.
// Moves still give poses for the joints in rig.js. This file adds everything between the poses. Each hero's shape, cloth and way of moving are in src/heroes.
import * as THREE from 'three';
import { JN, EX, N, HY, SP, XT, ST, LEN, P, CL, Kit, facet, weapon } from './rig.js';
import { ink } from './ink.js';
import { G, smoothNormals } from './state.js';
const TAU = Math.PI * 2, V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), COL = new THREE.Color();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, ex = (k, dt) => 1 - Math.exp(-k * dt);
export const at = n => { const i = JN.indexOf(n); return i < 0 ? XT + EX.indexOf(n) * 3 : i * 3; };
// ---------------------------------------------------------------- clips
// A clip is read as one flowing curve through its poses: it slows only where the movement turns back or rests, never at a pose it is passing through.
// Two poses at almost the same time that differ by whole turns are a joint being wound back; the curve is kept unbroken across them.
const DONE = new WeakMap();
export function flow(clip) {
  let c = DONE.get(clip); if (c) return c; const T = [], Y = [], off = new Float32Array(LEN);
  clip.forEach(({ t, p }, i) => {
    const q = new Float64Array(LEN), prev = Y[Y.length - 1], close = i && t - T[T.length - 1] < .002; for (let j = 0; j < LEN; j++) { if (close && j !== HY && j < SP + 1) off[j] += Math.round((prev[j] - p[j] - off[j]) / TAU) * TAU; q[j] = p[j] + off[j]; }
    if (close) return; T.push(t); Y.push(q);
  });
  const n = T.length, D = Y.map(() => new Float64Array(LEN)); // slopes that never overshoot a pose
  for (let i = 1; i < n - 1; i++) { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; for (let j = 0; j < LEN; j++) { const a = (Y[i][j] - Y[i - 1][j]) / h0, b = (Y[i + 1][j] - Y[i][j]) / h1; D[i][j] = a * b <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b); } }
  DONE.set(clip, c = { T, Y, D, n, loop: clip.loop }); return c;
}
export function read(c, j, t) {
  const { T, Y, D, n } = c; if (n < 2) return Y[0][j]; if (c.loop) t = ((t % T[n - 1]) + T[n - 1]) % T[n - 1]; if (t <= T[0]) return Y[0][j]; if (t >= T[n - 1]) return Y[n - 1][j]; let i = 1; while (t > T[i]) i++;
  const h = T[i] - T[i - 1], u = (t - T[i - 1]) / h, u2 = u * u, u3 = u2 * u; return Y[i - 1][j] * (2 * u3 - 3 * u2 + 1) + D[i - 1][j] * h * (u3 - 2 * u2 + u) + Y[i][j] * (3 * u2 - 2 * u3) + D[i][j] * h * (u3 - u2);
}
// ---------------------------------------------------------------- how each joint carries weight
// lag: seconds behind the pose (hips lead, hands arrive last). f: quickness of its spring, z: how soon it stops swinging, r: how much it hurries to keep up.
const FEEL = { hips: [-.03, 10, .85, .95], legL: [-.02, 12, .9, .95], legR: [-.02, 12, .9, .95], shinL: [-.012, 12, .85, .9], shinR: [-.012, 12, .85, .9], spine: [-.018, 9, .72, .85], chest: [-.004, 8, .6, .75], neck: [.0, 7, .6, .5], head: [-.012, 7, .55, .5], clavL: [0, 9, .7, .7], clavR: [0, 9, .7, .7], armL: [0, 11, .68, .85], armR: [0, 11, .68, .85], foreL: [.012, 10, .58, .75], foreR: [.012, 10, .58, .75], handL: [.026, 9, .46, .6], handR: [.026, 9, .46, .6], footL: [0, 11, .7, .7], footR: [0, 11, .7, .7] };
const LAG = new Float32Array(LEN), F = new Float32Array(LEN).fill(10), Z = new Float32Array(LEN).fill(.85), R = new Float32Array(LEN).fill(.9); for (const n in FEEL) for (let a = 0, i = at(n); a < 3; a++) [LAG[i + a], F[i + a], Z[i + a], R[i + a]] = FEEL[n]; LAG[HY] = LAG[SP] = -.02; F[SP] = 16; Z[SP] = 1; R[SP] = 1; F[ST] = 9; Z[ST] = .4;
// ---------------------------------------------------------------- walking and running
// One leg through a stride, as [part of the stride, thigh, knee, foot]. 0 is the moment the heel lands.
const STEP = { run: [[0, -.62, .22, -.28], [.1, -.42, .62, .1], [.24, .02, .46, .18], [.42, .62, .22, .72], [.55, .55, 1.15, .75], [.7, -.15, 1.95, .35], [.86, -.98, 1.25, -.1]], walk: [[0, -.42, .08, -.22], [.12, -.34, .3, .1], [.3, .02, .14, .0], [.5, .36, .18, .45], [.62, .2, .85, .5], [.78, -.3, .95, .1], [.92, -.5, .3, -.15]] };
const ring = T => { const n = T.length; return (u, k) => { u -= Math.floor(u); let i = n - 1; while (i > 0 && T[i][0] > u) i--; const g = (q, w) => { const m = ((q % n) + n) % n; return w ? T[m][k] : T[m][0] + Math.floor(q / n); }, a = g(i), b = g(i + 1), s = (u - a) / (b - a), y = q => g(q, 1), d = q => (y(q + 1) - y(q - 1)) / (g(q + 1) - g(q - 1)) * (b - a), s2 = s * s, s3 = s2 * s; return y(i) * (2 * s3 - 3 * s2 + 1) + d(i) * (s3 - 2 * s2 + s) + y(i + 1) * (3 * s2 - 2 * s3) + d(i + 1) * (s3 - s2); }; };
const RUN = ring(STEP.run), WALK = ring(STEP.walk);
export const loop = clip => (clip.loop = true, clip);
const STILL = loop([{ t: 0, p: P() }, { t: 1, p: P({ y: -.075, spine: [.14, -.15, 0] }) }, { t: 2, p: P() }]);
// A hero's own manner. stride: metres a full stride covers. The run and idle poses hold everything the stride itself does not move.
export const MANNER = { stride: 3.5, walk: 1.9, lift: 1, bounce: .06, sway: .1, roll: .06, twist: .22, swing: .75, lean: .34, bank: .05, run: P({ spine: [.3, 0, 0], head: [-.2, 0, 0], armL: [.1, .1, .2], armR: [.1, -.1, -.2], foreL: [-1, 0, 0], foreR: [-1, 0, 0] }), idle: STILL, air: null, fall: null };
// ---------------------------------------------------------------- skin
// Where each bone rests, in the old spine's space where that is simplest. w widens the shoulders and hips.
const BONES = w => ({ hips: [null, 0, .95, 0], waist: ['hips', 0, .08, 0], chest: ['waist', 0, .2, 0], neck: ['chest', 0, .28, 0], head: ['neck', 0, .07, 0], clavL: ['chest', .07 * w, .22, 0], clavR: ['chest', -.07 * w, .22, 0], armL: ['clavL', .2 * w, .01, 0], armR: ['clavR', -.2 * w, .01, 0], foreL: ['armL', 0, -.31, 0], foreR: ['armR', 0, -.31, 0], handL: ['foreL', 0, -.29, 0], handR: ['foreR', 0, -.29, 0], legL: ['hips', .11 * w, -.05, 0], legR: ['hips', -.11 * w, -.05, 0], shinL: ['legL', 0, -.44, 0], shinR: ['legR', 0, -.44, 0], footL: ['shinL', 0, -.4, 0], footR: ['shinR', 0, -.4, 0] });
const BN = Object.keys(BONES(1)), FACE = BN.indexOf('head'), bi = n => BN.indexOf(n);
// Which bones a point follows. Points near a joint follow both sides of it, so the skin bends instead of breaking.
function weigh(part, x, y, w) {
  const s = part.slice(-1), up = part.slice(0, -1), mix = (a, b, k) => [[a, 1 - k], [b, k]];
  if (part === 'hips') return mix('hips', 'waist', sm(-.02, .14, y) * .75); if (part === 'head') return mix('neck', 'head', sm(-.02, .06, y));
  if (part === 'spine') { const c = sm(.02, .32, y), sh = sm(.13, .24, Math.abs(x) / w) * sm(.25, .38, y) * .7, nk = sm(.47, .56, y) * sm(.16, .08, Math.abs(x)) * .5, k = 1 - sh - nk; return [['waist', (1 - c) * k], ['chest', c * k], [x > 0 ? 'clavL' : 'clavR', sh], ['neck', nk]]; }
  if (up === 'arm') { const a = sm(.1, -.05, y) * .6 + .4, e = sm(-.23, -.35, y) * .5; return [['clav' + s, 1 - a], [part, a * (1 - e)], ['fore' + s, a * e]]; }
  if (up === 'fore') { const e = sm(-.08, .06, y) * .5; return mix(part, 'arm' + s, e); }
  if (up === 'leg') { const h = sm(-.08, .06, y) * .45, e = sm(-.36, -.48, y) * .5; return [['hips', h], [part, (1 - h) * (1 - e)], ['shin' + s, (1 - h) * e]]; }
  if (up === 'shin') { const e = sm(-.07, .06, y) * .5, f = sm(-.345, -.39, y); return [['leg' + s, e], [part, (1 - e) * (1 - f)], ['foot' + s, (1 - e) * f]]; }
  return [[part, 1]];
}
// ---------------------------------------------------------------- cloth
// Skirts, sleeves, coat tails: a net of points hung from one bone. at(u, t) is where a point rests, in that bone's space: u runs round, t from the seam (0) to the hem (1).
// { on, cols, rows, closed, at, hold: [seam, hem] pull back to shape, give: how far pleats may open, heavy, wind, pleats, amp, look, clear: [[bone, bone, radius]...] what it slides over, tatter, dry }
export class Drape {
  constructor(o, mat) {
    this.o = o = { cols: 12, rows: 7, closed: false, hold: [.5, .02], give: 1.5, heavy: 1, wind: 1, pleats: 7, amp: .03, clear: [], tatter: 0, thin: .02, ...o }; const C = this.C = o.cols, Rw = this.R = o.rows, n = C * Rw; this.q = new Float64Array(n * 3); this.b = new Float64Array(n * 3); this.l = new Float32Array(n * 3); this.dn = new Float32Array(n); this.ac = new Float32Array(n); this.first = true; this.h0 = 1 / 90; this.t = 0; this.span = o.closed ? C : C - 1;
    for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) { const t = r / (Rw - 1), i = r * C + c, u = c / this.span, tt = r === Rw - 1 ? t - o.tatter * (.5 + .5 * Math.sin(c * 2.4 + 1)) / (Rw - 1) : t; this.l.set(o.at(u, tt), i * 3); }
    const d = (i, j) => Math.hypot(this.l[i * 3] - this.l[j * 3], this.l[i * 3 + 1] - this.l[j * 3 + 1], this.l[i * 3 + 2] - this.l[j * 3 + 2]); for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) { const i = r * C + c; if (r) this.dn[i] = d(i, i - C); if (o.closed || c < C - 1) this.ac[i] = d(i, r * C + (c + 1) % C); }
    const FC = this.FC = this.span * 2 + 1, FR = this.FR = Rw * 2 - 1, K = FC * FR, col = new Float32Array(K * 3), am = new Float32Array(K * 4), au = new Float32Array(K * 4), ix = [], L = o.look, A = ink(L.c, L.e).multiplyScalar(L.dim || 1); this.d = new Float32Array(K * 3); this.fold = new Float32Array(K);
    for (let r = 0; r < FR; r++) for (let c = 0; c < FC; c++) { const i = r * FC + c, t = r / (FR - 1), u = c / (FC - 1), f = this.fold[i] = Math.sin(u * o.pleats * TAU) * .7 + Math.sin(u * Math.round(o.pleats * 1.7) * TAU + 1.3) * .3; COL.copy(A).multiplyScalar((1 - .55 * Math.min(1, t * 1.5) * Math.max(0, .3 - f) / 1.3) * (1 - (o.wash || 0) * t * t)); col.set([COL.r, COL.g, COL.b], i * 3); am.set([L.e || 0, 0, .9, 0], i * 4); au.set([u * this.ac.slice(C * (Rw >> 1), C * ((Rw >> 1) + 1)).reduce((a, b) => a + b, 0), t, o.dry ?? L.dry ?? .12, L.st || 0], i * 4); if (r < FR - 1 && c < FC - 1) o.flip ? ix.push(i, i + 1, i + FC, i + 1, i + FC + 1, i + FC) : ix.push(i, i + FC, i + 1, i + 1, i + FC, i + FC + 1); }
    const g = this.g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.d, 3], ['normal', new Float32Array(K * 3), 3], ['color', col, 3], ['aM', am, 4], ['aU', au, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  update(rig, dt) {
    const { o, C, R: Rw, q, b, l } = this, bone = rig.j[o.on], m = bone.matrixWorld, s = Math.max(.02, rig.root.scale.x), n = C * Rw, W = this.w ||= new Float32Array(n * 3); for (let i = 0; i < n; i++) { V.fromArray(l, i * 3).applyMatrix4(m); W[i * 3] = V.x; W[i * 3 + 1] = V.y; W[i * 3 + 2] = V.z; }
    const far = !this.first && Math.hypot(W[0] - q[0], W[1] - q[1], W[2] - q[2]) > 2.5; if (this.first || far) { q.set(W); b.set(W); this.first = false; this.h0 = 1 / 90; }
    if (dt > 0) { const k = clamp(Math.ceil(dt / .0125), 1, 4), h = Math.min(dt, .05) / k, A = this.a ||= new Float32Array(C * 3); for (let i = 0; i < C * 3; i++) A[i] = q[i]; for (let i = 1; i <= k; i++) this.step(rig, h, i / k, A, W, s); }
    const inv = M4.copy(rig.root.matrixWorld).invert().elements, p = this.p ||= new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2]; p[i] = inv[0] * x + inv[4] * y + inv[8] * z + inv[12]; p[i + 1] = inv[1] * x + inv[5] * y + inv[9] * z + inv[13]; p[i + 2] = inv[2] * x + inv[6] * y + inv[10] * z + inv[14]; } this.draw();
  }
  step(rig, h, f, A, W, s) {
    const { o, C, R: Rw, q, b, dn, ac } = this, h2 = h * h, keep = Math.exp(-3.2 * h) * Math.min(2, h / this.h0), cl = o.closed; this.h0 = h; this.t += h; const g = 17 * o.heavy * s, t0 = this.t, wx = rig.windX * o.wind, wz = rig.windZ * o.wind;
    for (let c = 0; c < C * 3; c++) q[c] = b[c] = A[c] + (W[c] - A[c]) * f;
    for (let r = 1; r < Rw; r++) { const t = r / (Rw - 1), hold = 1 - Math.pow(1 - (o.hold[0] + (o.hold[1] - o.hold[0]) * Math.sqrt(t)), h * 60); for (let c = 0; c < C; c++) { const i = (r * C + c) * 3, w = Math.sin(t0 * 2.6 + c * .9 + r * .7) * 1.1 * o.wind; for (let a = 0; a < 3; a++) { const v = clamp((q[i + a] - b[i + a]) * keep, -.28, .28); b[i + a] = q[i + a]; q[i + a] += v; } q[i] += (wx * t + w * t) * h2; q[i + 1] -= g * h2; q[i + 2] += (wz * t + w * .6 * t) * h2; for (let a = 0; a < 3; a++) q[i + a] += (W[i + a] - q[i + a]) * hold; } }
    if (rig.saddle) this.lie(rig.saddle); const caps = o.clear; for (let it = 0; it < 2; it++) for (let r = 1; r < Rw; r++) {
      for (let c = 0; c < (cl ? C : C - 1); c++) { const i = (r * C + c) * 3, j = (r * C + (c + 1) % C) * 3, dx = q[j] - q[i], dy = q[j + 1] - q[i + 1], dz = q[j + 2] - q[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, a = ac[r * C + c] * s, lo = a * .45, hi = a * o.give, w = d < lo ? lo : d > hi ? hi : 0; if (!w) continue; const k = (d - w) / d * .5; q[i] += dx * k; q[i + 1] += dy * k; q[i + 2] += dz * k; q[j] -= dx * k; q[j + 1] -= dy * k; q[j + 2] -= dz * k; }
      for (const [n0, n1, rad] of caps) { const e = rig.j[n0].matrixWorld.elements, e1 = rig.j[n1].matrixWorld.elements, ax = e[12], ay = e[13], az = e[14], bx = e1[12] - ax, by = e1[13] - ay, bz = e1[14] - az, L2 = bx * bx + by * by + bz * bz || 1e-6, rr = (rad + o.thin) * s; for (let c = 0; c < C; c++) { const i = (r * C + c) * 3, px = q[i] - ax, py = q[i + 1] - ay, pz = q[i + 2] - az, u = clamp((px * bx + py * by + pz * bz) / L2, 0, 1), dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, d2 = dx * dx + dy * dy + dz * dz; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1e-4, k = (rr - d) / d; q[i] += dx * k; q[i + 1] += dy * k; q[i + 2] += dz * k; } } }
      for (let c = 0; c < C; c++) { const i = (r * C + c) * 3, j = i - C * 3, dx = q[i] - q[j], dy = q[i + 1] - q[j + 1], dz = q[i + 2] - q[j + 2], k = dn[r * C + c] * s / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4); q[i] = q[j] + dx * k; q[i + 1] = Math.max(.03, q[j + 1] + dy * k); q[i + 2] = q[j + 2] + dz * k; }
    }
  }
  // A mount's back under the cloth: a long low hump at x, z, heading yaw, top y, half as wide as w
  lie(M) { const q = this.q, sx = Math.sin(M.yaw), cz = Math.cos(M.yaw); for (let i = this.C * 3; i < q.length; i += 3) { const dx = q[i] - M.x, dz = q[i + 2] - M.z, a = dx * sx + dz * cz, l = (dx * cz - dz * sx) / M.w; if (a > .7 * M.s || a < -1.1 * M.s || Math.abs(l) >= 1) continue; const top = M.y - M.w * .9 * (1 - Math.sqrt(1 - l * l)); if (q[i + 1] < top) q[i + 1] += (top - q[i + 1]) * .6; } }
  draw() {
    const { o, C, R: Rw, FC, FR, p, d, fold, span } = this, cl = o.closed, col = c => cl ? ((c % C) + C) % C : clamp(c, 0, C - 1), g = (r, c, a) => p[(clamp(r, 0, Rw - 1) * C + col(c)) * 3 + a], mid = (a, b, c, e) => (b + c) * .5625 - (a + e) * .0625;
    for (let r = 0; r < FR; r += 2) for (let c = 0; c < FC; c++) for (let a = 0; a < 3; a++) { const i = r >> 1, j = c >> 1; d[(r * FC + c) * 3 + a] = c & 1 ? mid(g(i, j - 1, a), g(i, j, a), g(i, j + 1, a), g(i, j + 2, a)) : g(i, j, a); }
    const w = FC * 3; for (let r = 1; r < FR; r += 2) for (let c = 0; c < w; c++) { const i = r * w + c, u = i - w, v = i + w; d[i] = mid(r > 2 ? d[u - 2 * w] : d[u], d[u], d[v], r < FR - 2 ? d[v + 2 * w] : d[v]); }
    smoothNormals(this.g); const nm = this.g.attributes.normal, A = nm.array; if (cl) for (let r = 0; r < FR; r++) { const i = r * FC * 3, j = i + (FC - 1) * 3; for (let a = 0; a < 3; a++) A[i + a] = A[j + a] = (A[i + a] + A[j + a]) * .5; }
    if (o.amp) { for (let r = 1; r < FR; r++) for (let c = 0; c < FC; c++) { const i = r * FC + c, k = fold[i] * o.amp * Math.pow(r / (FR - 1), .8); d[i * 3] += A[i * 3] * k; d[i * 3 + 1] += A[i * 3 + 1] * k; d[i * 3 + 2] += A[i * 3 + 2] * k; } smoothNormals(this.g); if (cl) for (let r = 0; r < FR; r++) { const i = r * FC * 3, j = i + (FC - 1) * 3; for (let a = 0; a < 3; a++) A[i + a] = A[j + a] = (A[i + a] + A[j + a]) * .5; } }
    this.g.attributes.position.needsUpdate = true; nm.needsUpdate = true;
  }
}
// ---------------------------------------------------------------- the body
const SKINS = new Map(); // merged skins are shared between bodies built alike
function make(o, def) {
  const id = o.id + JSON.stringify(o); if (SKINS.has(id)) return SKINS.get(id); const K = {}, loose = [], w = o.bulk || 1; for (const n of JN) K[n] = new Kit();
  const Fm = (type, on, x, y, z, k = 0) => { const kit = new Kit(); loose.push({ type, on: JN.find(n => K[n] === on), x, y, z, k, kit }); return kit; }, extra = def.build(o, K, Fm) || {}, B = BONES(w), rest = {}; for (const n of BN) { const [p, x, y, z] = B[n], q = p ? rest[p] : [0, 0, 0]; rest[n] = [q[0] + x, q[1] + y, q[2] + z]; }
  const base = { ...rest, spine: rest.waist }, all = { p: [], n: [], c: [], m: [], u: [], si: [], sw: [] };
  for (const n of JN) { const k = K[n], [bx, by, bz] = base[n]; for (let i = 0; i < k.p.length; i += 3) { const x = k.p[i], y = k.p[i + 1], z = k.p[i + 2]; all.p.push(x + bx, y + by, z + bz); const W = weigh(n, x, y, w).filter(e => e[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), t = W.reduce((a, e) => a + e[1], 0); for (let a = 0; a < 4; a++) { all.si.push(W[a] ? bi(W[a][0]) : 0); all.sw.push(W[a] ? W[a][1] / t : 0); } } for (const a of ['n', 'c', 'm', 'u']) for (const v of k[a]) all[a].push(v); }
  const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', all.p, 3); f('normal', all.n, 3); f('color', all.c, 3); f('aM', all.m, 4); f('aU', all.u, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(all.si, 4)); f('skinWeight', all.sw, 4);
  const r = { g, rest, B, loose: loose.map(l => ({ ...l, geo: l.kit.geometry(), kit: null })), drapes: extra.drapes || [] }; SKINS.set(id, r); return r;
}
const GR = Object.fromEntries([...'rdlaetnpouv'].map(k => [k, new THREE.Vector3()])); for (const k of 'qkw') GR[k] = new THREE.Quaternion();
export class Body {
  // def: { build(o, K, F) => { drapes }, manner }  o: the hero's rig options
  constructor(o, def) {
    this.o = o; this.def = def; this.man = { ...MANNER, ...def.manner }; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.j = {}; this.cur = P(); this.x = Float64Array.from(this.cur); this.v = new Float64Array(LEN); this.want = Float64Array.from(this.cur); this.pv = new Float64Array(LEN); this.fresh = true;
    this.clip = null; this.ct = 0; this.cd = 1; this.phase = 0; this.run = 0; this.flash = 0; this.time = 0; this.sway = 0; this.go = 0; this.air = false; this.look = null; this.ease = 0; this.windX = this.windZ = 0; this.vel = new THREE.Vector3(); this.acc = new THREE.Vector3(); this.was = null; this.turn = 0; this.gl = 0; this.w = { p: 0, r: 0, y: 0 };
    const S = make(o, def); this.uWas = { value: BN.map(() => new THREE.Matrix4()) }; this.uPull = { value: 0 }; const mat = facet(o.glow, 0, {}, 4, true, { uWas: this.uWas, uPull: this.uPull }), cloth = facet(o.glow, 0, {}, 4, true); this.mats = [mat, cloth];
    for (const n of BN) { const b = new THREE.Bone(), [p, x, y, z] = S.B[n]; b.position.set(x, y, z); b.rotation.order = 'YXZ'; (p ? this.j[p] : this.body).add(b); this.j[n] = b; }
    const sp = this.j.spine = new THREE.Group(); sp.position.y = -.2; this.j.chest.add(sp); // the old spine's space, carried by the chest: cloth, scarves and films hang from it
    this.bones = BN.map(n => this.j[n]); this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); const mesh = this.mesh = new THREE.SkinnedMesh(S.g, mat); mesh.frustumCulled = false; mesh.castShadow = true; this.root.add(mesh); mesh.bind(this.skeleton, new THREE.Matrix4());
    this.loose = S.loose.map(l => { const q = new THREE.Mesh(l.geo, cloth); q.castShadow = true; q.position.set(l.x, l.y, l.z); this.j[l.on].add(q); return { q, k: l.k, type: l.type }; });
    this.drapes = S.drapes.map(d => { const q = new Drape(d, cloth); this.root.add(q.mesh); return q; }); this.blades = []; for (const [h, kind] of o.weapons) { const g = weapon(kind, o.glow); this.j['hand' + h].add(g); this.blades.push(g); }
    this.past = []; this.root.scale.setScalar(o.scale || 1);
  }
  play(c, d) {
    this.clip = typeof c === 'string' ? this.def.clips?.[c] || CL[c] : c; this.ct = 0; this.cd = d || 1; this.name = typeof c === 'string' ? c : 'own'; this.curve = flow(this.clip); const Y = this.curve.Y[0]; this.settle(j => Y[j]); this.hot = 1;
  }
  stop() { this.clip = null; this.name = null; this.curve = null; const Y = flow(this.man.idle).Y[0]; this.settle(j => Y[j]); }
  // Whole turns left over from a spin are dropped, so a joint always goes on by the short way
  settle(to) { for (let j = 0; j < LEN; j++) if (j !== HY && j !== ST) { const n = Math.round((this.x[j] - to(j)) / TAU) * TAU; if (n) { this.x[j] -= n; this.want[j] -= n; } } this.fresh = true; }
  // What the pose should be right now, before weight and cloth have their say
  aim(p, dt) {
    const c = this.curve, L = this.clip?.lag ?? 1, M = this.man, sp = this.go, r = this.run;
    if (c && !(c.n < 2 && this.name === 'air')) { const cap = .07 * this.cd; for (let j = 0; j < LEN; j++) p[j] = read(c, j, c.loop ? this.ct : clamp((this.ct - clamp(LAG[j] * L, -cap, cap)) / this.cd, 0, 1)); if (this.name === 'guard' && sp > .4) this.legs(p, Math.min(1, sp / 2), 0); return; }
    if (this.air) { const u = clamp(.5 - this.vel.y / 16, 0, 1), A = M.air || flow(CL.air).Y[0], B = M.fall || A; for (let j = 0; j < LEN; j++) p[j] = A[j] + (B[j] - A[j]) * u * u * (3 - 2 * u); return; }
    const I = flow(M.idle), Rn = M.run, q = sm(0, .35, r); for (let j = 0; j < LEN; j++) p[j] = read(I, j, this.time) * (1 - q) + Rn[j] * q; if (r > .02) this.legs(p, q, sm(.3, .8, r));
  }
  // A stride laid over a pose. k: how much of it, g: 0 a walk, 1 a run
  legs(p, k, g) {
    const M = this.man, u = this.phase, set = (n, a, v) => { const i = at(n) + a; p[i] += (v - p[i]) * k; }, add = (n, a, v) => { p[at(n) + a] += v * k; }; for (const [s, o, d] of [['L', 0, 1], ['R', .5, -1]]) { const A = i => { const w = WALK(u + o, i), r = RUN(u + o, i); return w + (r - w) * g; }; set('leg' + s, 0, A(1) * M.lift); set('leg' + s, 1, .04 * d); set('leg' + s, 2, .03 * d); set('shin' + s, 0, A(2) * M.lift); set('foot' + s, 0, A(3) * .8); }
    const a = u * TAU, s = Math.sin(a + .5), c = Math.cos(a * 2 - .5); add('hips', 1, s * M.twist * .6); add('hips', 2, Math.sin(a + .2) * M.roll); add('hips', 0, .06 * g); add('spine', 1, -s * M.twist * 1.2); add('spine', 2, -Math.sin(a + .1) * M.sway * .6); add('chest', 1, -Math.sin(a + .25) * M.twist * .8); add('head', 1, s * M.twist * .9); p[HY] += (-.05 * g - c * M.bounce * (.35 + .65 * g)) * k; p[ST] += c * -.02 * g * k;
    if (g > 0) { const w = Math.cos(a + .1) * M.swing * g; add('armR', 0, -w); add('armL', 0, w); add('foreR', 0, Math.min(0, -w) * .5); add('foreL', 0, Math.min(0, w) * .5); }
  }
  update(dt, k = 20) {
    const T = this.root.position, M = this.man, h = Math.max(dt, 1e-4), W = this.was, yaw = this.root.rotation.y; this.time += dt; this.ct += dt; const hot = k > 26;
    if (W && dt > 0) { const f = ex(18, dt), vx = clamp((T.x - W.x) / h, -40, 40), vy = clamp((T.y - W.y) / h, -40, 40), vz = clamp((T.z - W.z) / h, -40, 40), ax = (vx - this.vel.x) * f / h, az = (vz - this.vel.z) * f / h; this.vel.x += (vx - this.vel.x) * f; this.vel.y += (vy - this.vel.y) * ex(40, dt); this.vel.z += (vz - this.vel.z) * f; this.acc.x += (ax - this.acc.x) * ex(9, dt); this.acc.z += (az - this.acc.z) * ex(9, dt); let d = yaw - W.r; d -= Math.round(d / TAU) * TAU; this.turn += (clamp(d / h, -14, 14) - this.turn) * ex(12, dt); if (Math.hypot(T.x - W.x, T.z - W.z) > 3) { this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.past.length = 0; } } this.was = { x: T.x, y: T.y, z: T.z, r: yaw };
    const sn = Math.sin(yaw), cs = Math.cos(yaw), fwd = this.vel.x * sn + this.vel.z * cs, side = this.vel.x * cs - this.vel.z * sn; this.go = Math.hypot(this.vel.x, this.vel.z); this.sway += (this.run - this.sway) * ex(6, dt); this.windX = -this.vel.x * 2.2 - sn * 1.5; this.windZ = -this.vel.z * 2.2 - cs * 1.5;
    if (this.go > .3) { const g = sm(.3, .8, this.run), was = this.phase; this.phase += (Math.abs(fwd) > Math.abs(side) * .5 && fwd < 0 ? -1 : 1) * Math.min(this.go, 14) * dt / (M.walk + (M.stride - M.walk) * g) / (this.root.scale.x || 1); if (this.onStep && this.run > .4 && Math.floor(this.phase * 2) !== Math.floor(was * 2)) this.onStep(Math.floor(this.phase * 2) & 1 ? 'R' : 'L', this); }
    // Springs carry every joint towards the pose, in small even steps so any frame rate looks the same
    const p = this.pose ||= new Float64Array(LEN); this.aim(p, dt); const X = this.x, U = this.v, w0 = this.want, soft = this.clip ? 1 : .6; this.ease += ((hot ? 1.15 : soft) - this.ease) * (this.clip ? 1 : ex(7, dt)); const n = clamp(Math.ceil(dt * 240), 1, 24), s = dt / n;
    for (let j = 0; j < LEN; j++) { const vt = this.fresh || !dt ? 0 : clamp((p[j] - w0[j]) / h, -60, 60) * R[j], f = F[j] * TAU * this.ease, z = 2 * Z[j] * f, d = (p[j] - w0[j]) / n; let g = this.fresh ? p[j] : w0[j]; for (let i = 0; i < n; i++) { if (!this.fresh) g += d; U[j] += (f * f * (g - X[j]) + z * (vt - U[j])) * s / (1 + z * s + f * f * s * s); X[j] += U[j] * s; } w0[j] = p[j]; } this.fresh = false;
    if (!Number.isFinite(X[0] + X[9] + X[HY])) { X.set(p); U.fill(0); }
    for (let j = 0; j < LEN; j++) this.cur[j] = X[j]; this.set(dt); this.floor(dt); if (M.grip) this.grip(dt); this.after(dt);
  }
  // From joint angles to bones: the back bends in two places, shoulders follow the arms, the head keeps its eyes on the fight
  set(dt) {
    const c = this.cur, J = this.j, i = at, free = !this.clip && !this.seated, lean = this.w, M = this.man, yaw = this.root.rotation.y, sn = Math.sin(yaw), cs = Math.cos(yaw), k = free && !this.air ? 1 : 0, f = ex(9, dt), af = this.acc.x * sn + this.acc.z * cs, as = this.acc.x * cs - this.acc.z * sn;
    lean.p += (clamp(af * .011, -.34, .3) * k - lean.p) * f; lean.r += (clamp(-as * .006 - this.turn * this.go * M.bank * .11, -.34, .34) * k - lean.r) * f; const br = Math.sin(this.time * 1.9) * .018, H = i('hips'), S = i('spine'), E = i('chest'), A = i('neck'), D = i('head');
    J.hips.rotation.set(c[H] + lean.p * .5, c[H + 1], c[H + 2] + lean.r * .7); J.waist.rotation.set(c[S] * .5 + lean.p * .3, c[S + 1] * .42, c[S + 2] * .5 + lean.r * .2); J.chest.rotation.set(c[S] * .5 + c[E] + br + lean.p * .2, c[S + 1] * .58 + c[E + 1], c[S + 2] * .5 + c[E + 2]);
    // Look where the danger is, as far as a neck can turn
    let ly = 0, lp = 0; if (this.look && !(this.clip && Math.abs(c[SP]) > .8)) { const dx = this.look.x - this.root.position.x, dz = this.look.z - this.root.position.z, d = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - yaw - c[SP] - c[H + 1] - c[S + 1] - c[E + 1]; a -= Math.round(a / TAU) * TAU; if (Math.abs(a) < 2 && d > .5) { ly = clamp(a, -.95, .95); lp = clamp((1.5 - (this.look.y ?? 1.4)) / d, -.4, .3); } } this.lk ||= { y: 0, p: 0 }; const lf = ex(8, dt); this.lk.y += (ly - this.lk.y) * lf; this.lk.p += (lp - this.lk.p) * lf;
    J.neck.rotation.set(c[A] + c[D] * .35 + this.lk.p * .4, c[A + 1] + c[D + 1] * .35 + this.lk.y * .4, c[A + 2] + c[D + 2] * .4 - lean.r * .4); J.head.rotation.set(c[D] * .65 + this.lk.p * .6, c[D + 1] * .65 + this.lk.y * .6, c[D + 2] * .6 - lean.r * .3);
    for (const [s, d] of [['L', 1], ['R', -1]]) { const a = i('arm' + s), q = i('clav' + s), up = sm(1, 3, Math.abs(c[a])) * .3, fw = Math.sin(clamp(-c[a], -1.6, 1.6)) * .13, wd = clamp(c[a + 2] * d, 0, 1.6) * .12; J['clav' + s].rotation.set(c[q], c[q + 1] - d * fw, c[q + 2] + d * (up + wd)); J['arm' + s].rotation.set(c[a], c[a + 1] + d * fw * .7, c[a + 2] - d * (up + wd) * .75); }
    for (const n of ['foreL', 'foreR', 'handL', 'handR', 'legL', 'legR', 'shinL', 'shinR']) J[n].rotation.set(c[i(n)], c[i(n) + 1], c[i(n) + 2]);
    J.hips.position.y = .95 + c[HY]; this.body.rotation.y = c[SP]; const sq = clamp(c[ST] + clamp(this.vel.y * .006, -.06, .09) - (this.gl || 0), -.22, .28); this.body.scale.set(1 / Math.sqrt(1 + sq), 1 + sq, 1 / Math.sqrt(1 + sq)); this.gl *= Math.exp(-11 * dt);
    if (this.air && !this.wasAir) this.wasAir = true; else if (!this.air && this.wasAir) { this.wasAir = false; this.gl = .13; }
    if (this.flash > 0 || this._f) { this.flash = Math.max(0, this.flash - dt * 6); this._f = this.flash > 0; for (const m of this.mats) m.emissive.setScalar(this.flash * .42); }
  }
  // A long weapon hangs from the right hand. When the left hand is meant to be on its shaft, bring it there exactly, whatever the back is doing.
  grip(dt) {
    const J = this.j, g = this.blades[0], s = this.root.scale.x || 1, Y = GR; this.root.updateMatrixWorld(true); J.handR.getWorldPosition(Y.r); g.getWorldQuaternion(Y.q); Y.d.set(0, -1, 0).applyQuaternion(Y.q); J.handL.getWorldPosition(Y.l); J.armL.getWorldPosition(Y.a); J.foreL.getWorldPosition(Y.e);
    const A = Y.a.distanceTo(Y.e), B = Y.e.distanceTo(Y.l), full = (A + B) * .985; let u = Y.t.copy(Y.l).sub(Y.r).dot(Y.d) / s; u = Math.abs(u) < .2 ? (u < 0 ? -.2 : .2) : clamp(u, -.75, 1.1); this.slide = this.gw > .05 ? (this.slide ?? u) + (u - (this.slide ?? u)) * ex(22, dt) : u; Y.t.copy(Y.r).addScaledVector(Y.d, this.slide * s);
    const miss = Y.t.distanceTo(Y.l) / s, reach = Y.t.distanceTo(Y.a), want = sm(.5, .3, miss) * sm(full * 1.12, full, reach); this.gw = (this.gw || 0) + (want - (this.gw || 0)) * ex(want > (this.gw || 0) ? 30 : 16, dt); if (this.gw < .02) return;
    Y.t.lerpVectors(Y.l, Y.t, this.gw); const D = clamp(Y.t.distanceTo(Y.a), Math.abs(A - B) + .02, full); // elbow keeps the side it was already bent to
    Y.n.copy(Y.t).sub(Y.a).normalize(); Y.p.copy(Y.e).sub(Y.a); Y.p.addScaledVector(Y.n, -Y.p.dot(Y.n)); if (Y.p.lengthSq() < 1e-5) Y.p.set(0, -1, 0).addScaledVector(Y.n, Y.n.y); Y.p.normalize(); const c = clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1), k = Math.sqrt(1 - c * c); Y.o.copy(Y.a).addScaledVector(Y.n, A * c).addScaledVector(Y.p, A * k);
    this.swing(J.armL, Y.a, Y.e, Y.o); this.root.updateMatrixWorld(true); J.foreL.getWorldPosition(Y.e); J.handL.getWorldPosition(Y.l); this.swing(J.foreL, Y.e, Y.l, Y.t); this.root.updateMatrixWorld(true);
  }
  // Turn a bone about its own joint so that what pointed at a now points at b
  swing(bone, from, a, b) { const Y = GR; Y.u.copy(a).sub(from).normalize(); Y.v.copy(b).sub(from).normalize(); Y.k.setFromUnitVectors(Y.u, Y.v); bone.parent.getWorldQuaternion(Y.q); Y.w.copy(Y.q).invert().multiply(Y.k).multiply(Y.q); bone.quaternion.premultiply(Y.w); }
  // Soles lie on the ground when they are near it and point when they are not. The hips sink or rise so the lower foot always touches.
  floor(dt) {
    const J = this.j, c = this.cur, H = at('hips'), s = this.root.scale.x || 1, up = this.air || this.seated, flat = 1 - sm(.5, 1, Math.abs(Math.sin(c[H] * .5)) * 2 + Math.abs(Math.sin(c[H + 2] * .5)) * 2); this.root.updateMatrixWorld(true); const g = this.root.position.y, low = [], fy = this.root.rotation.y + c[SP] + c[H + 1], fs = Math.sin(fy), fc = Math.cos(fy);
    for (const n of ['L', 'R']) { const y = (J['foot' + n].matrixWorld.elements[13] - g) / s, e = J['shin' + n].matrixWorld.elements, near = up ? 0 : sm(.42, .12, y) * flat, pitch = Math.asin(clamp((e[4] * fs + e[6] * fc) / (Math.hypot(e[4], e[5], e[6]) || 1), -1, 1)), i = at('foot' + n), own = c[i]; J['foot' + n].rotation.set(clamp(-pitch * near + own * (1 - near * .35) + (1 - near) * .45 * (up || y > .3 ? 1 : 0), -1, 1.1), c[i + 1], c[i + 2]); low.push(y); }
    const m = Math.min(low[0], low[1]) - .045, knee = Math.min(J.shinL.matrixWorld.elements[13], J.shinR.matrixWorld.elements[13]), sink = Math.min(m, (knee - g) / s - .09, (J.hips.matrixWorld.elements[13] - g) / s - .16); let want = 0; if (!up) { if (sink < 0) want = -sink; else if (c[HY] < .1 && flat > .5) want = -Math.min(m, .3) * flat * (this.clip ? .85 : this.go > 4 ? .35 : 1); } this.lift ??= 0; this.lift += (want - this.lift) * (want > this.lift ? ex(45, dt) : ex(16, dt)); J.hips.position.y += this.lift; this.root.updateMatrixWorld(true);
  }
  after(dt) {
    for (const l of this.loose) this.hang(l, dt); for (const d of this.drapes) d.update(this, dt);
    // Where every bone was about a thirtieth of a second ago, for the smear. Slow motion keeps its long streaks.
    const S = this.past, inv = this.skeleton.boneInverses; if (dt > 0) { const e = S.length > 7 ? S.shift() : { t: 0, m: BN.map(() => new THREE.Matrix4()) }; e.t = this.time; e.x = this.root.position.x; e.y = this.root.position.y; e.z = this.root.position.z; this.bones.forEach((b, i) => e.m[i].multiplyMatrices(b.matrixWorld, inv[i])); S.push(e); } let e = S[0]; for (const q of S) if (this.time - q.t >= .03) e = q; if (e) { const d = Math.max(.016, this.time - e.t); const T = this.root.position, c = 1 - .4 * sm(12, 22, this.go), dx = (T.x - e.x) * c, dy = (T.y - e.y) * c, dz = (T.z - e.z) * c; // running does not smear; only a dash, or a limb moving fast against the body
      this.uWas.value.forEach((m, i) => { m.copy(e.m[i]); const q = m.elements; if (i === FACE || i === FACE - 1) { const n = M4.multiplyMatrices(this.bones[i].matrixWorld, inv[i]).elements; for (let a = 0; a < 16; a++) q[a] = n[a] + (q[a] - n[a]) * .3; q[12] += dx * .3; q[13] += dy * .3; q[14] += dz * .3; } else { q[12] += dx; q[13] += dy; q[14] += dz; } }); this.uPull.value = S.length > 2 ? clamp(.033 / d, .2, 1.2) * (this.smear ?? .8) : 0; }
  }
  // A small pendulum: whatever the limb does, the part falls towards the ground, trails behind a movement and stirs in the air
  hang(l, dt) {
    const q = l.q, s = Math.max(.02, this.root.scale.x), h = Math.min(dt, .033), a = this.root.rotation.y + this.body.rotation.y, T = l.tip ||= new THREE.Vector3(), O = l.was ||= new THREE.Vector3(); V.setFromMatrixPosition(q.matrixWorld); if (!l.on || T.distanceToSquared(V) > 4) { l.on = true; T.copy(V); T.y -= .5 * s; O.copy(T); }
    V2.copy(T).sub(O).multiplyScalar(Math.exp(-3 * h)); if (V2.length() > .35) V2.setLength(.35); O.copy(T); T.add(V2); const w = (l.k + Math.sin(this.time * 1.9 + V.x) * .07) * 15 * h * h; T.y -= 15 * s * h * h; T.x -= Math.sin(a) * w * s; T.z -= Math.cos(a) * w * s; T.sub(V).setLength(.5 * s); V3.copy(T).normalize(); T.add(V); q.parent.getWorldQuaternion(QT); q.quaternion.setFromUnitVectors(DOWN, V3.applyQuaternion(QT.invert())); q.updateMatrixWorld(true);
  }
}
// ---------------------------------------------------------------- patterns for cloth
// A wrapped skirt hung from the hips. gap: how far it stands open, in turns, centred on mid (0 front). r at the waist, R at the hem, as [half width, half depth].
export const wrap = ({ L = .8, r = [.17, .135], R = [.33, .3], y = .06, gap = .06, mid = 0, w = 1, lift = 0, ...o }) => ({ on: 'hips', cols: 15, rows: 8, flip: false, at: (u, t) => { const a = (mid + gap / 2 + u * (1 - gap)) * TAU, e = Math.pow(t, .75), rx = (r[0] + (R[0] - r[0]) * e) * w, rz = (r[1] + (R[1] - r[1]) * e) * w; return [Math.sin(a) * rx, y - L * t + lift * t * (1 - Math.abs(u * 2 - 1)), Math.cos(a) * rz]; }, clear: [['legL', 'shinL', .115 * w], ['legR', 'shinR', .115 * w], ['shinL', 'footL', .085 * w], ['shinR', 'footR', .085 * w], ['hips', 'waist', .13 * w]], ...o });
// A hanging sleeve on a forearm. L long, r where it leaves the elbow, R at its mouth, drop: how far the lower edge hangs past the wrist
export const sleeve = (s, { L = .3, r = .085, R = .16, y = .07, drop = .12, w = 1, ...o } = {}) => ({ on: 'fore' + s, cols: 9, rows: 6, closed: true, at: (u, t) => { const a = u * TAU, q = (r + (R - r) * Math.pow(t, .8)) * w; return [Math.sin(a) * q * .82, y - L * t - drop * t * (.5 - .5 * Math.cos(a)), Math.cos(a) * q - drop * .5 * t]; }, hold: [.6, .03], pleats: 4, amp: .012, clear: [['fore' + s, 'hand' + s, .052 * w]], ...o });
// A cape or coat tail from the shoulders or the belt: an open sheet across the back
export const cape = ({ on = 'spine', L = 1, r = [.2, .15], R = [.42, .36], y = .42, from = .3, to = .7, w = 1, ...o }) => ({ on, cols: 9, rows: 9, at: (u, t) => { const a = (from + (to - from) * u) * TAU, e = Math.pow(t, .8); return [Math.sin(a) * (r[0] + (R[0] - r[0]) * e) * w, y - L * t, Math.cos(a) * (r[1] + (R[1] - r[1]) * e) * w]; }, hold: [.4, .008], pleats: 3.5, amp: .03, clear: [['hips', 'chest', .17 * w], ['legL', 'shinL', .12 * w], ['legR', 'shinR', .12 * w], ['shinL', 'footL', .09 * w], ['shinR', 'footR', .09 * w]], ...o });
