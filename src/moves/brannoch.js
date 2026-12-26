// Brannoch's moveset: weight, reach, ground shock, and an anchor on a chain that hauls crowds about.
import * as THREE from 'three';
import { m } from './common.js';
import { P, JN } from '../rig.js';
import { PATH } from '../stroke.js';
import { G, TAU, clamp, rand } from '../state.js';
import { strike } from '../combat.js';
import { ATK, ACT, STAG, AIR } from '../crowd.js';
const SEA = 0x58c8dc, WHITE = 0xffffff, IRON = new THREE.Color(1, .72, .35), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), QD = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0), M4 = new THREE.Matrix4();

// ---------------------------------------------------------------- poses
// A 3 m weapon held in both hands is hopeless to pose by joint angle, so a pose here says what matters and the joints are solved from it.
// Body: y hip height, hips, s spine, c chest, n neck, head, spin, st stretch, cl / cr collarbones. Yaw is + to the left, pitch + forwards, roll + to the right.
// Feet: L / R [x, z, height] (left is +x, forward +z, ground 0), fl / fr foot angles, out how far the knees turn out.
// Weapon: h right hand [x, y, z], a where the anchor head points [degrees to the left, degrees up], g where the left hand holds the shaft (metres from the right hand towards the head).
// Left arm when it lets go: arm / fore by angle, or l [x, y, z], a place for that hand.
// aw: where the anchor points in the end, when it should part from the hand's own aim.
// own: true reads feet, hands and anchor as if he stood upright and then turns them with his hips, for rolls and dives.
const E = new THREE.Euler(0, 0, 0, 'YXZ'), qa = new THREE.Quaternion(), pa = new THREE.Vector3(), D = Math.PI / 180, BULK = 1.3;
const turn = (q, x, y, z) => q.multiply(qa.setFromEuler(E.set(x, y, z, 'YXZ'))), go = (p, q, x, y, z) => p.add(pa.set(x, y, z).applyQuaternion(q)), ease01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Damped least squares over a handful of joint angles.
function solve(p, f) {
  const n = p.length; let r = f(p); for (let it = 0; it < 14; it++) {
    const J = p.map((_, i) => { const q = p.slice(); q[i] += 1e-3; return f(q).map((v, k) => (v - r[k]) * 1e3); }), A = J.map((a, i) => [...J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], i === j ? 2e-3 : 0)), -a.reduce((s, v, k) => s + v * r[k], 0)]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = A[j][i] / A[i][i]; for (let c = i; c <= n; c++) A[j][c] -= k * A[i][c]; }
    const d = []; for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * d[j]; d[i] = s / A[i][i]; } const big = Math.max(...d.map(Math.abs)); p = p.map((v, i) => v + d[i] * Math.min(1, .5 / big)); r = f(p); if (big < 5e-3) break;
  } return p;
}
const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), REST = P(), rest = n => [...REST.slice(JN.indexOf(n) * 3, JN.indexOf(n) * 3 + 3)], fresh = () => ({ r: [...rest('armR'), -.9, -.3, 0], l: [...rest('armL'), -1], fl: [-.3, .08, .4], fr: [.18, -.08, .35] });
// An arm from the chest to the wrist, with the same help from the collarbone that the body gives it (Body.set). d is 1 for the left. Leaves the hand in wp and wq.
const reach = (cp, cq, q, k, d) => { const up = ease01(1, 3, Math.abs(q[0])) * .3 + clamp(q[2] * d, 0, 1.6) * .12, fw = Math.sin(clamp(-q[0], -1.6, 1.6)) * .13; wp.copy(cp); wq.copy(cq); go(wp, wq, .07 * BULK * d, .22, 0); turn(wq, k[0], k[1] - d * fw, k[2] + d * up); go(wp, wq, .2 * BULK * d, .01, 0); turn(wq, q[0], q[1] + d * fw * .7, q[2] - d * up * .75); go(wp, wq, 0, -.31, 0); turn(wq, q[3], 0, 0); return go(wp, wq, 0, -.29, 0); };
export const check = []; // what each solve missed by: [where, metres off, degrees off, left hand off, height of the anchor's tip, height of the ring]
export function pose(o, last = fresh(), tag = '') {
  const { y = -.12, s = [.12, 0, 0], c = [0, 0, 0], hips = [0, 0, 0], spin = 0, g = .4, L = [.24, .3], R = [-.26, -.3], cl = [0, 0, 0], cr = [0, 0, 0], out: knee = .22 } = o, out = { y, spine: s, chest: c, hips, spin, st: o.st || 0, clavL: cl, clavR: cr, head: o.head || [-(s[0] + c[0] + hips[0]) * .45, -(s[1] + c[1]) * .4, 0] };
  if (o.n) out.neck = o.n; if (o.fl) out.footL = o.fl; if (o.fr) out.footR = o.fr; const hp = new THREE.Vector3(0, .95 + y, 0), hq = new THREE.Quaternion(); turn(hq, ...hips);
  const put = (x, y1, z) => { const v = new THREE.Vector3(x, y1, z); if (o.own) { v.y -= .95; v.applyQuaternion(hq).add(hp); } return v; };
  for (const [n, f, k] of [['L', L, 1], ['R', R, -1]]) {
    const F = put(f[0], (f[2] || 0) + .05, f[1]), at = q => { wp.copy(hp); wq.copy(hq); go(wp, wq, .11 * BULK * k, -.05, 0); turn(wq, q[0], k * knee, q[1]); go(wp, wq, 0, -.44, 0); turn(wq, q[2], 0, 0); go(wp, wq, 0, -.4, 0); return wp; }, w = 'f' + n.toLowerCase(), was = last[w];
    const q = last[w] = solve(was, q => { const p = at(q); return [p.x - F.x, p.y - F.y, p.z - F.z, Math.min(0, q[2] - .06) * 2, ...q.map((v, i) => (v - was[i]) * .01)]; }); out['leg' + n] = [q[0], k * knee, q[1]]; out['shin' + n] = [Math.max(0, q[2]), 0, 0];
  }
  // The back bends in two places: some of the spine's turn at the waist, the rest and the chest's own at the ribs
  const cp = hp.clone(), cq = hq.clone(); go(cp, cq, 0, .08, 0); turn(cq, s[0] * .5, s[1] * .42, s[2] * .5); go(cp, cq, 0, .2, 0); turn(cq, s[0] * .5 + c[0], s[1] * .58 + c[1], s[2] * .5 + c[2]);
  const a = o.a || [0, 88], dir = new THREE.Vector3(Math.sin(a[0] * D) * Math.cos(a[1] * D), Math.sin(a[1] * D), Math.cos(a[0] * D) * Math.cos(a[1] * D)), h = put(...(o.h || [-.55, .97, .3])), t = new THREE.Vector3(); if (o.own) dir.applyQuaternion(hq);
  const right = q => { reach(cp, cq, q, cr, -1); turn(wq, q[4], 0, q[5]); t.copy(DOWN).applyQuaternion(wq); }, w = .015, was = last.r;
  const miss0 = q => { right(q); return wp.distanceTo(h) + t.angleTo(dir) * .3; }, aim = from => solve(from, q => { right(q); return [wp.x - h.x, wp.y - h.y, wp.z - h.z, (t.x - dir.x) * .6, (t.y - dir.y) * .6, (t.z - dir.z) * .6, Math.max(0, q[3] + .05), Math.min(0, q[3] + 2.5), ...q.map((v, i) => (v - was[i]) * w), q[2] * .03, q[5] * .02]; });
  let q = aim(was); if (miss0(q) > .25) for (const alt of [[-1.4, 0, -.2, -.6, 0, 0], [-2.6, 0, -.2, -.6, 0, 0], [.3, 0, -.3, -.5, 0, 0]]) { const q2 = aim(alt); if (miss0(q2) < miss0(q) - .1) q = q2; }
  last.r = q; right(q); const miss = [wp.distanceTo(h), t.angleTo(dir) / D], tip = wp.y + t.y * 2.25, ring = wp.y - t.y * .93; out.armR = q.slice(0, 3); out.foreR = [q[3], 0, 0]; out.handR = [q[4], 0, q[5]];
  if (o.arm) { out.armL = o.arm; out.foreL = [o.fore ?? -.4, 0, 0]; miss.push(0); } else {
    // The left hand may slide along the shaft to reach it. If the shaft is out of reach, that arm swings free for balance.
    const T = wp.clone(), F = o.l && put(...o.l), was = [...last.l, g], gap = Math.abs(g) < .2 ? 0 : Math.sign(g), left = q => reach(cp, cq, q, cl, 1);
    const q = solve(was, q => { const p = left(q), k = F ? 0 : q[4], A = F || T; return [p.x - A.x - t.x * k, p.y - A.y - t.y * k, p.z - A.z - t.z * k, Math.max(0, q[3] + .05), Math.min(0, q[3] + 2.5), ...q.map((v, i) => (v - was[i]) * w), q[2] * .03, Math.max(0, .2 - q[4] * gap), Math.max(0, Math.abs(q[4]) - (gap > 0 ? 1.05 : .7))]; }), off = F ? left(q).distanceTo(F) : left(q).distanceTo(T.addScaledVector(t, q[4])); miss.push(off);
    if (off > .2 && !F) { out.armL = [-.9, .5, .7]; out.foreL = [-.6, 0, 0]; } else { last.l = q.slice(0, 4); out.armL = q.slice(0, 3); out.foreL = [q[3], 0, 0]; } out.handL = [0, 0, 0];
  }
  check.push([tag, ...miss.map(v => +v.toFixed(2)), +tip.toFixed(2), +ring.toFixed(2)]); const r = P(out); r.aim = o.aw ? [Math.sin(o.aw[0] * D) * Math.cos(o.aw[1] * D), Math.sin(o.aw[1] * D), Math.cos(o.aw[0] * D) * Math.cos(o.aw[1] * D), tip < -.2 ? 1 : 0] : [dir.x, dir.y, dir.z, tip < -.2 ? 1 : 0]; return r;
}
// A clip is solved the first time it is played (a few milliseconds), or earlier, one at a time, while the page is idle.
export const C = (tag, ...k) => { let c; const get = () => { if (!c) { const last = fresh(); c = k.map(([t, o]) => ({ t, p: pose(o, last, tag + ' ' + t) })); } return c; }; clips.push(get); return get; };
export const clips = []; if (typeof requestIdleCallback === 'function') { let i = 0; const next = () => { clips[i++]?.(); if (i < clips.length) requestIdleCallback(next); }; requestIdleCallback(next); }

// ---------------------------------------------------------------- the anchor on its chain
// A move calls wield() every step: once it stops, by ending or by being interrupted, the anchor swings back to his hand and the chain reels in.
let linkGeo; function chain() {
  if (!linkGeo) { const pos = [], nor = [], n = 64; for (let i = 0; i < n; i++) { const g = new THREE.TorusGeometry(.095, .032, 4, 7).scale(.75, 1.25, 1).rotateY(i % 2 ? 1.57 : 0).translate(0, .98 + i * .19, 0).toNonIndexed(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); g.dispose(); } linkGeo = new THREE.BufferGeometry(); linkGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); linkGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); linkGeo.userData.link = pos.length / 3 / n; }
  return new THREE.Mesh(linkGeo.clone(), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: .9, flatShading: true }));
}
const UP = new THREE.Vector3(), PQ = new THREE.Quaternion(), HAND = new THREE.Vector3(), base = THREE.Object3D.prototype.updateMatrixWorld;
// The anchor points along dir [left, up, forward] from the hero, out metres down its chain. dig: how far into the ground it may go. The hand only carries it, so it is set right whenever the hand has moved.
function aloft(h, out, dir, dig = 0) {
  const b = h.rig.blades[0], u = b.userData, s = Math.sin(h.yaw), c = Math.cos(h.yaw), k = Math.hypot(...dir) || 1; if (!u.chain) {
    u.chain = chain(); u.chain.frustumCulled = false; b.add(u.chain); u.dir = new THREE.Vector3(); u.off = 0;
    b.updateMatrixWorld = function (f) {
      if (u.live !== G.time) { if (u.off || b.quaternion.w < .9999) { u.off = u.off < .08 ? 0 : u.off * .74; b.quaternion.slerp(QD.identity(), .3); if (b.quaternion.w > .9999) b.quaternion.identity(); u.chain.visible = u.off > .8; lay(b); } }
      else { const P = b.parent.matrixWorld; HAND.setFromMatrixPosition(P); UP.copy(u.dir); const low = (-.06 - u.dig * 1.6 - HAND.y) / ((2.25 + u.off) * 1.13); if (UP.y < low) { UP.y = Math.max(low, -1); const r = Math.sqrt(Math.max(.05, 1 - UP.y * UP.y)) / (Math.hypot(UP.x, UP.z) || 1); UP.x *= r; UP.z *= r; } PQ.setFromRotationMatrix(M4.extractRotation(P)).invert(); b.quaternion.setFromUnitVectors(DOWN, UP.applyQuaternion(PQ).normalize()); u.chain.visible = u.off > .8; lay(b); }
      base.call(b, f);
    };
  }
  u.live = G.time; u.off = out; u.dig = dig; u.dir.set((c * dir[0] + s * dir[2]) / k, dir[1] / k, (c * dir[2] - s * dir[0]) / k);
}
const at = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)];
function lay(b) { const u = b.userData; b.position.set(0, -u.off, 0).applyQuaternion(b.quaternion); u.chain.geometry.setDrawRange(0, clamp(Math.floor((u.off - .85) / .19), 0, 64) * linkGeo.userData.link); }
// The weight at the end of the shaft. Between the poses of a clip the anchor flies on its own path from aim to aim, on a stiff spring, so it starts late and overshoots.
const AIM = [0, 0, 0, 0]; function aimed(c, p) {
  const n = c.length; let i = 1; while (i < n - 1 && p > c[i].t) i++; const a = c[i - 1], b = c[i], z = c[Math.max(0, i - 2)], y = c[Math.min(n - 1, i + 1)], h = b.t - a.t || 1, t = clamp((p - a.t) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  for (let k = 0; k < 4; k++) { const A = a.p.aim[k], B = b.p.aim[k], m0 = z === a ? 0 : (B - z.p.aim[k]) / (b.t - z.t) * h, m1 = y === b ? 0 : (y.p.aim[k] - A) / (y.t - a.t) * h, lim = 1.5 * Math.abs(B - A) + .15; AIM[k] = A * (2 * t3 - 3 * t2 + 1) + clamp(m0, -lim, lim) * (t3 - 2 * t2 + t) + B * (3 * t2 - 2 * t3) + clamp(m1, -lim, lim) * (t3 - t2); } return AIM;
}
function wield(h, v, p, dt) {
  const c = v.clip, A = v.dir ? [...v.dir(p), v.dig || 0] : aimed(c, clamp(p, 0, 1)), r = v.dir ? 0 : h.rig.body.rotation.y, s = Math.sin(r), q = Math.cos(r), l = Math.hypot(A[0], A[1], A[2]) || 1; let T = [A[0] / l, A[1] / l, A[2] / l];
  const S = v.w ||= { d: null, v: [0, 0, 0] }; if (!S.d) { const b = h.rig.blades[0].getWorldQuaternion(Q), e = UP.copy(DOWN).applyQuaternion(b), ys = Math.sin(h.yaw), yc = Math.cos(h.yaw), x = e.x * yc - e.z * ys, z = e.x * ys + e.z * yc; S.d = [x * q - z * s, e.y, x * s + z * q]; }
  const n = Math.max(1, Math.ceil(dt * 240)), e = dt / n, f = (v.loose || 9.5) * TAU, z = .62; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { S.v[k] += (f * f * (T[k] - S.d[k]) - 2 * z * f * S.v[k]) * e; S.d[k] += S.v[k] * e; }
  const d = S.d; aloft(h, v.chain ? v.chain(p) : 0, [d[0] * q + d[2] * s, d[1], d[2] * q - d[0] * s], A[3]);
}
const ease = (p, a, b) => { const u = clamp((p - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }, ramp = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

// ---------------------------------------------------------------- moving crowds
let tx = 0, tz = 0, tk = 0, tm = 0; const loose = i => { const C = G.crowd, s = C.st[i]; if (C.kind[i] !== 1 && (s === ACT || s === ATK)) { C.st[i] = STAG; C.tok[i] = 0; } if (C.st[i] === STAG) C.t[i] = Math.max(C.t[i], .3); };
const tug = i => { const C = G.crowd; if (!C.team[i] || C.dead[i]) return; const x = tx - C.x[i], z = tz - C.z[i], l = Math.hypot(x, z) || 1, s = Math.min(tm, l * tk) / l * (C.kind[i] === 1 ? .5 : 1); C.vx[i] = x * s; C.vz[i] = z * s; loose(i); };
const spin = (i, d, dx, dz) => { const C = G.crowd; if (!C.team[i] || C.dead[i]) return; const s = C.kind[i] === 1 ? .5 : 1, q = (tm - d) * 5 / (d || 1); C.vx[i] = (dz * tk + dx * q) * s; C.vz[i] = (-dx * tk + dz * q) * s; loose(i); };
const drop = i => { const C = G.crowd; if (C.team[i] && C.y[i] > .15) { C.st[i] = AIR; C.vy[i] = -26; } };
// Draw everyone within r of a point (at, metres ahead) to another point (to, metres ahead).
const haul = (h, at, r, to, k = 9, max = 17) => { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); tx = h.x + s * to; tz = h.z + c * to; tk = k; tm = max; G.crowd.near(h.x + s * at, h.z + c * at, r, tug); };
const swirl = (h, r, w, rad) => { tk = w; tm = rad; G.crowd.near(h.x, h.z, r, spin); }; // carry everyone round at w radians a second, settling at rad metres
const smash = (h, r) => G.crowd.near(h.x, h.z, r, drop); // anyone in the air comes straight down

// ---------------------------------------------------------------- effects
const spot = (h, d, a = 0) => { V.set(h.x + Math.sin(h.yaw + a) * d, 0, h.z + Math.cos(h.yaw + a) * d); return V; };
const spray = (h, d, a = 0, n = 10, sp = 9) => { const { x, z } = spot(h, d, a); G.fx.burst(x, .25, z, SEA, n, sp, .5, .5); };
const grind = h => { const t = h.rig.blades[0].userData.tip.getWorldPosition(W); G.fx.spark(t.x, Math.max(.1, t.y), t.z, rand(-3, 3), rand(2, 6), rand(-3, 3), IRON, .4, .3); }; // iron on stone
// A strike away from the hero: d metres ahead, turned by a.
const blow = (h, d, r, dmg, o = {}) => { const { x, z } = spot(h, d, o.at || 0); const n = strike({ team: 0, src: 'hero', x, y: 0, z, yaw: h.yaw, r: r * h.b.reach, dmg: dmg * h.dmg, kb: 8, heavy: true, ...o }); h.landed(n, !o.soft, true); return n; };
// A crack running outwards from the hero, one strike per step.
const run = (h, v, p, a, b, n, d0, d1, r, dmg, o) => steps(v, p, a, b, n, i => { const d = d0 + (d1 - d0) * i / (n - 1), { x, z } = spot(h, d); G.fx.marks.add(x, z, .7, h.yaw + rand(-1, 1), 1.6); blow(h, d, r, dmg, { soft: true, up: 6, kb: 5, ...o }); G.shake = Math.max(G.shake, .25); if (!(i % 2)) G.audio.boom(.5, x, z); });
// Something that happens each time p passes the next mark.
const steps = (v, p, a, b, n, f) => { const c = Math.floor(ramp(p, a, b) * n + 1e-6); v.n ||= 0; while (v.n < c) f(v.n++); };

// A move and its clip. dir: the anchor's own path, chain: how far out it is, by share of the move; without them it follows the clip's aims.
const M = (clip, dur, r, arc, dmg, o = {}) => Object.defineProperty(m(null, dur, r, arc, dmg, { ...o, tick(h, v, p, dt) { if (p < .97) wield(h, v, p, dt); o.tick?.(h, v, p, dt); } }), 'clip', { get: clip, enumerable: true });

// ---------------------------------------------------------------- stances
// At rest the anchor stands on its ring like a mast and he leans on it.
export const STAND = { L: [.31, .2], R: [-.3, -.18], y: -.09, hips: [0, -.12, .05], s: [.1, .1, -.04], h: [-.58, .98, .3], a: [-20, 88], l: [.3, 1.02, .2] };
const BAR = [88, 2]; // the shaft held level across the body
const lift = { L: [.24, .2], R: [-.26, -.16], y: -.14, s: [.18, .1, 0], h: [-.5, 1.02, .32], a: [-24, 34], g: .4 }; // the end of most recoveries: the anchor coming up off the ground

// ---------------------------------------------------------------- light string: the anchor drags him into motion, and each blow is where it took him
// Haul: it lies behind him; the hips go, the chest follows, and it comes round at knee height long after.
const haulEnd = { L: [.4, .6], R: [-.36, -.5, .05], y: -.4, hips: [-.18, .55, -.24], s: [.02, .75, -.3], c: [-.1, .3, 0], h: [.24, .8, .46], a: [112, -8], g: .42 };
const haul1 = C('haul',
  [0, { L: [.2, .4, .04], R: [-.36, -.36], y: -.22, hips: [.1, -.5, 0], s: [.25, -.7, 0], c: [0, -.25, 0], h: [-.72, .9, -.35], a: [-160, -18], arm: [-1.1, .1, .3], fore: -.6 }],
  [.18, { L: [.18, .42, .12], R: [-.38, -.34], y: -.3, hips: [.15, -.75, .1], s: [.3, -.9, .1], c: [0, -.3, 0], h: [-.72, .85, -.42], a: [-172, -16], arm: [-1.4, .0, .2], fore: -.4, st: -.05 }],
  [.3, { L: [.32, .6], R: [-.36, -.45], y: -.34, hips: [.2, .25, 0], s: [.3, -.5, 0], c: [0, -.2, 0], h: [-.6, .85, .15], a: [-110, -14], g: .4 }],
  [.39, { L: [.32, .62], R: [-.36, -.45, .04], y: -.4, hips: [-.12, .4, -.12], s: [.08, .3, -.15], c: [0, .1, 0], h: [-.02, .8, .64], a: [5, -14], g: .42 }],
  [.46, { ...haulEnd, a: [80, -10] }], [.7, { ...haulEnd, y: -.42, a: [118, -6] }], [1, { ...lift, a: [60, -8], h: [-.1, .95, .45], s: [.25, .3, 0] }]);
// Heave: he steps through and it goes back the other way, up past his shoulder, until it has him on his toes.
const heaveEnd = { L: [.26, -.42, .1], R: [-.26, .5], y: -.02, hips: [-.12, -.5, .05], s: [-.3, -.6, .1], c: [-.2, -.3, 0], h: [-.75, 1.72, -.05], a: [-122, 46], arm: [-.5, .3, 1.4], fore: -.25, st: .05, fl: [.7, 0, 0] };
const heave = C('heave', [0, haulEnd],
  [.17, { ...haulEnd, y: -.4, hips: [.2, .62, -.05], s: [.35, .75, 0], a: [130, -13], h: [.24, .82, .36], st: -.06 }],
  [.29, { L: [.3, .3], R: [-.14, .3, .14], y: -.22, hips: [.05, .05, 0], s: [.1, .25, 0], h: [.02, 1.0, .6], a: [45, -4], g: .4 }],
  [.38, { L: [.28, -.34], R: [-.26, .55], y: -.1, hips: [-.05, -.35, 0], s: [-.1, -.35, 0], c: [-.1, -.2, 0], h: [-.62, 1.35, .42], a: [-60, 22], arm: [-.8, .3, 1], fore: -.4 }],
  [.47, heaveEnd], [.68, { ...heaveEnd, a: [-140, 54], s: [-.34, -.66, .1] }], [1, { L: [.26, .3], R: [-.3, -.12], y: -.16, s: [.05, -.2, 0], h: [-.42, 1.42, .2], a: [178, 28], g: -.35 }]);
// Fell: over the top like an axe, and it takes him down on one knee.
const fellEnd = { L: [.28, .58], R: [-.24, -.4, .08], y: -.41, hips: [.35, .1, 0], s: [.55, 0, 0], c: [.25, 0, 0], h: [-.06, .6, .66], a: [2, -14], g: -.35 };
const fell = C('fell', [0, heaveEnd],
  [.22, { L: [.2, .34, .52], R: [-.2, -.1], y: .0, hips: [-.25, 0, 0], s: [-.62, -.2, .1], c: [-.35, 0, 0], h: [-.2, 2.02, -.05], a: [-170, 42], g: -.35, st: .1 }],
  [.34, { L: [.26, .55, .1], R: [-.24, -.3], y: -.06, hips: [.1, 0, 0], s: [.05, 0, 0], h: [-.12, 1.8, .42], a: [0, 62], g: -.35, st: .06 }],
  [.42, { ...fellEnd, st: -.12 }], [.52, { ...fellEnd, y: -.38, s: [.45, 0, 0] }], [.72, fellEnd], [1, { ...lift, y: -.3, L: [.28, .45], s: [.35, 0, 0], a: [-8, 6], h: [-.3, .92, .45] }]);
// Cross-sea: three crossing cuts, the whole trunk swaying under them like a deck.
const seaEnd = { L: [.55, .3], R: [-.42, -.3], y: -.34, hips: [.3, .15, 0], s: [.6, .1, 0], c: [.15, 0, 0], h: [-.05, .78, .66], a: [20, -14], g: .4 };
const swayR = { L: [.62, .0], R: [-.5, .1], y: -.26, hips: [0, -.2, .3], s: [.1, -.3, .5] }, swayL = { L: [.5, .1], R: [-.62, 0], y: -.26, hips: [0, .2, -.3], s: [.1, .3, -.5] };
const sea = C('sea', [0, fellEnd],
  [.1, { ...swayR, y: -.14, hips: [-.1, -.4, .2], s: [-.2, -.5, .3], h: [-.75, 1.5, 0], a: [-150, 48], arm: [-1.2, .4, .8], fore: -.4 }],
  [.22, { ...swayR, h: [-.12, 1.05, .6], a: [0, -14], g: .4 }],
  [.29, { ...swayL, h: [.2, 1.1, .45], a: [105, 4], g: .4 }], [.35, { ...swayL, y: -.14, s: [-.15, .6, -.4], h: [.1, 1.72, .25], a: [150, 48], g: .4 }],
  [.42, { ...swayL, h: [-.05, 1.05, .6], a: [0, -14], g: .4 }],
  [.49, { ...swayR, s: [.1, -.6, .4], h: [-.72, 1.1, .25], a: [-105, 6], g: .4 }], [.54, { ...swayR, y: -.05, hips: [-.1, -.4, .1], s: [-.3, -.4, .2], h: [-.5, 1.85, .05], a: [-160, 50], g: .4 }],
  [.61, { ...seaEnd, st: -.1 }], [.8, seaEnd], [1, { ...lift, y: -.26, s: [.4, -.2, 0], a: [-30, -6], h: [-.45, .85, .35] }]);
// Broach: wound right round, thrown off both feet, and brought down in a squat.
const broachEnd = { L: [.55, .22], R: [-.55, .1], y: -.52, hips: [.2, -.85, .28], s: [.5, .55, .35], c: [.2, .3, 0], h: [-.1, .5, .66], a: [-6, -11], g: -.35, spin: TAU, out: .5 };
const broach = C('broach', [0, seaEnd],
  [.13, { L: [.34, .3], R: [-.45, -.2], y: -.44, hips: [.2, -.5, .1], s: [.3, -.8, .1], c: [0, -.3, 0], h: [-.7, .8, -.1], a: [-140, -12], arm: [-1, .2, .4], fore: -.7, spin: -.5 }],
  [.33, { L: [.3, .1, .5], R: [-.3, .1, .34], y: .26, hips: [-.1, -.6, -.3], s: [-.4, -.3, -.3], c: [-.25, 0, 0], h: [-.28, 2.2, -.05], a: [-175, 48], g: -.35, spin: TAU * .86, st: .08 }],
  [.45, { ...broachEnd, st: -.16 }], [.53, { ...broachEnd, y: -.46, s: [.4, .5, .3], st: .02 }], [.76, broachEnd], [1, { L: [.4, .2], R: [-.4, 0], y: -.3, hips: [.1, 0, 0], s: [.2, -.2, 0], h: [-.35, .95, .35], a: [-20, -8], g: -.35, spin: TAU }]);

// ---------------------------------------------------------------- up, then out or down
// Weigh Anchor: down on his hams with both hands on it, a strain that goes nowhere, then the whole back straightens and it stands over his head.
const weighEnd = { L: [.28, .06], R: [-.28, -.04], y: .06, hips: [-.08, 0, 0], s: [-.2, 0, 0], c: [-.25, 0, 0], h: [-.1, 2.08, .2], a: [0, 88], g: -.4, st: .13, head: [-.55, 0, 0], fl: [.6, 0, 0], fr: [.6, 0, 0] };
const weigh = C('weigh', [0, haulEnd],
  [.17, { L: [.44, .2], R: [-.44, .12], y: -.54, hips: [.6, 0, 0], s: [.45, 0, 0], c: [.2, 0, 0], h: [-.1, .55, .62], a: [0, -12], g: -.35, out: .5 }],
  [.29, { L: [.44, .2], R: [-.44, .12], y: -.48, hips: [.75, 0, 0], s: [.2, 0, 0], c: [-.1, 0, 0], h: [-.1, .62, .6], a: [0, -9], g: -.35, out: .5, st: -.08, head: [-.7, 0, 0] }],
  [.4, { L: [.36, .1], R: [-.36, .04], y: -.08, hips: [.1, 0, 0], s: [-.15, 0, 0], c: [-.15, 0, 0], h: [-.1, 1.5, .55], a: [0, 42], g: -.35, st: .1 }],
  [.49, weighEnd], [.62, { ...weighEnd, y: .08, st: .15 }], [.74, weighEnd], [1, { ...lift, y: -.12, h: [-.36, 1.45, .3], a: [175, 40], g: -.35 }]);
// Cast Off: a hammer thrower's turn. He lets everything go and is left standing on one leg.
const castEnd = { L: [.14, .16], R: [-.3, -.85, .72], y: -.1, hips: [.42, .85, -.1], s: [.05, .5, 0], c: [-.2, .2, 0], h: [.18, 1.62, .4], a: [150, 34], g: .35, fr: [.8, 0, 0] };
const castoff = C('castoff', [0, weighEnd],
  [.2, { L: [.08, .32, .42], R: [-.3, -.1], y: -.14, hips: [-.05, -.8, .15], s: [-.1, -.85, .1], c: [0, -.3, 0], h: [-.72, 1.42, -.25], a: [-165, 24], arm: [-1.5, -.1, .2], fore: -.3 }],
  [.32, { L: [.3, .66], R: [-.34, -.4], y: -.28, hips: [.1, .3, 0], s: [.05, -.4, 0], h: [-.6, 1.2, .3], a: [-85, 2], g: .4 }],
  [.4, { L: [.26, .6], R: [-.3, -.55, .1], y: -.2, hips: [.15, .6, 0], s: [0, .3, 0], h: [.02, 1.3, .62], a: [12, 8], g: .4, st: .05 }],
  [.48, { ...castEnd, R: [-.32, -.75, .4], a: [105, 20], h: [.25, 1.42, .5] }], [.6, castEnd], [.76, { ...castEnd, R: [-.3, -.85, .8], hips: [.5, .9, -.12], a: [160, 38] }],
  [1, { ...lift, L: [.24, .4], y: -.22, s: [.2, .4, 0], h: [.05, 1.2, .5], a: [95, 20] }]);
// Run Aground: he tips forward like a felled mast, straight as a board, and the keel goes into the shore.
const agroundEnd = { L: [.3, -.92, .1], R: [-.3, -.96, .1], y: -.66, hips: [1.3, 0, 0], s: [-.05, 0, 0], c: [-.1, 0, 0], h: [-.12, .2, 1.2], a: [0, -2], g: -.32, head: [-.75, 0, 0], fl: [.8, 0, 0], fr: [.8, 0, 0] };
const aground = C('aground', [0, weighEnd],
  [.14, { ...weighEnd, y: .02, hips: [-.2, 0, 0], s: [-.3, 0, 0], h: [-.12, 2.0, -.15], a: [180, 62], L: [.26, .25, .1], fl: [0, 0, 0] }],
  [.29, { L: [.24, -.22], R: [-.24, -.3], y: -.04, hips: [.42, 0, 0], s: [-.1, 0, 0], c: [-.1, 0, 0], h: [-.12, 1.85, .85], a: [0, 42], g: -.35, st: .1, fl: [.5, 0, 0], fr: [.5, 0, 0] }],
  [.39, { ...agroundEnd, st: -.08 }], [.46, { ...agroundEnd, y: -.6, hips: [1.2, 0, 0], s: [-.2, 0, 0] }], [.56, agroundEnd], [.78, agroundEnd], [1, { L: [.3, .3], R: [-.26, -.42, .08], y: -.4, hips: [.4, 0, 0], s: [.3, 0, 0], h: [-.25, .7, .5], a: [-5, -8], g: -.35 }]);

// ---------------------------------------------------------------- under
// Undertow: hooks them low and far, then sits down and lets his weight do the pulling.
const towEnd = { L: [.3, .74, .03], R: [-.3, .7, .03], y: -.74, hips: [-.62, 0, 0], s: [-.05, -.1, 0], c: [.05, 0, 0], h: [-.14, .72, .22], a: [2, 5], g: -.4, head: [.5, 0, 0], fl: [-.5, 0, 0], fr: [-.5, 0, 0] };
const undertow = C('undertow', [0, heaveEnd],
  [.15, { L: [.25, .4, .34], R: [-.26, -.2], y: -.08, hips: [-.05, -.5, .1], s: [-.05, -.45, .1], h: [-.15, 1.85, .3], a: [0, 66], g: -.35 }],
  [.28, { L: [.28, .74], R: [-.28, -.45, .08], y: -.24, hips: [.25, .1, 0], s: [.45, 0, 0], c: [.1, 0, 0], h: [-.05, 1.0, .9], a: [0, -20], g: -.35 }],
  [.42, { L: [.3, .78], R: [-.3, .45], y: -.6, hips: [-.35, 0, 0], s: [.3, 0, 0], h: [-.12, .8, .64], a: [0, -12], g: -.35 }],
  [.58, { ...towEnd, st: -.06 }], [.8, { ...towEnd, hips: [-.85, 0, 0], y: -.72 }], [1, { L: [.34, .36], R: [-.34, .3], y: -.58, hips: [.3, 0, 0], s: [.4, 0, 0], h: [-.25, .7, .55], a: [-6, -6], g: -.35, out: .5 }]);
// Keelhaul: the shaft over his shoulder like a towing line, bent double, trudging two turns with the load behind him, and over it goes.
const tow = (L, R, spin, o) => ({ L, R, y: -.24, hips: [.65, 0, 0], s: [.35, .1, 0], c: [.1, 0, 0], h: [-.5, .95, .55], a: [178, -14], g: -.42, head: [-.35, 0, 0], spin, ...o }), stepA = [[.22, .55], [-.24, -.55, .1]], stepB = [[.24, -.55, .1], [-.22, .55]];
const keelEnd = { L: [.34, .66], R: [-.3, -.62, .08], y: -.42, hips: [.5, .3, 0], s: [.7, .3, 0], c: [.1, .1, 0], h: [.1, .6, .72], a: [20, -13], g: -.38, spin: TAU * 2 };
const keelhaul = C('keelhaul', [0, towEnd], [.1, tow(...stepA, -.2)], [.22, tow(...stepB, TAU * .3, { y: -.3 })], [.34, tow(...stepA, TAU * .72)], [.46, tow(...stepB, TAU * 1.12, { y: -.3 })], [.58, tow(...stepA, TAU * 1.52)], [.68, tow(...stepB, TAU * 1.86, { y: -.32 })],
  [.76, { L: [.28, .4, .1], R: [-.3, -.35], y: -.08, hips: [.1, 0, 0], s: [-.1, 0, 0], h: [-.2, 1.95, .2], a: [0, 88], g: -.38, spin: TAU * 2, st: .1 }], [.83, { ...keelEnd, st: -.12 }], [.94, keelEnd], [1, { ...keelEnd, y: -.36 }]);
// Depth Charge: up on the flukes with his knees under his chin, a held breath, down like a pile, and the water throws him back.
const chargeEnd = { L: [.5, -.1], R: [-.46, -.34], y: -.16, hips: [-.25, -.1, 0], s: [-.3, -.15, 0], c: [-.25, 0, 0], h: [-.42, 1.4, .42], a: [0, -84], arm: [-2, .3, .9], fore: -.3, head: [-.3, 0, 0] };
const depth = C('depth', [0, towEnd],
  [.11, { L: [.34, .2], R: [-.34, .1], y: -.5, hips: [.5, 0, 0], s: [.4, 0, 0], h: [-.1, 1.0, .55], a: [0, -28], g: -.35, out: .5 }],
  [.2, { L: [.2, .28, .7], R: [-.2, .26, .66], y: .02, hips: [.35, 0, 0], s: [.45, 0, 0], c: [.2, 0, 0], h: [-.08, 1.6, .5], a: [0, -86], g: -.4, out: .6 }],
  [.3, { L: [.2, .3, .84], R: [-.2, .28, .8], y: .04, hips: [.4, 0, 0], s: [.55, 0, 0], c: [.3, 0, 0], h: [-.08, 1.62, .48], a: [0, -88], g: -.4, out: .6 }],
  [.37, { L: [.4, .34], R: [-.4, .3], y: -.52, hips: [.4, 0, 0], s: [.5, 0, 0], c: [.2, 0, 0], h: [-.08, .95, .5], a: [0, -88], g: -.4, out: .5, st: -.16 }],
  [.44, { L: [.42, .3], R: [-.42, .2], y: -.44, hips: [.3, 0, 0], s: [.3, 0, 0], h: [-.1, 1.0, .5], a: [0, -88], g: -.4, out: .5 }],
  [.54, { ...chargeEnd, st: .1 }], [.8, chargeEnd], [1, { ...lift, a: [0, -70], h: [-.35, 1.3, .4], y: -.16, l: [.4, 1.2, .3] }]);

// ---------------------------------------------------------------- straight through
// Icebreaker: the anchor couched like a prow. The bow rides up, the weight comes down, five times, and the last one throws the ice over.
const prow = (up, L, R, o) => up ? { L, R, y: -.12, hips: [-.12, .1, 0], s: [-.1, 0, 0], c: [-.1, 0, 0], h: [-.46, 1.12, .28], a: [0, 16], g: .42, ...o } : { L, R, y: -.4, hips: [.42, .1, 0], s: [.35, 0, 0], c: [.1, 0, 0], h: [-.4, .82, .55], a: [0, -10], g: .42, st: -.06, ...o };
const iceEnd = { L: [.3, -.42, .1], R: [-.26, .55], y: 0, hips: [-.25, -.1, 0], s: [-.4, 0, 0], c: [-.2, 0, 0], h: [-.28, 1.95, .35], a: [0, 78], g: .35, st: .1, fl: [.6, 0, 0] };
const icebreaker = C('icebreaker', [0, fellEnd], [.08, prow(1, [.24, .5, .22], [-.26, -.4])], [.16, prow(0, [.28, .66], [-.28, -.5, .08])], [.23, prow(1, [.26, -.35], [-.24, .5, .22])], [.3, prow(0, [.28, -.5, .08], [-.28, .66])], [.37, prow(1, [.24, .5, .22], [-.26, -.35])], [.44, prow(0, [.28, .66], [-.28, -.5, .08])], [.51, prow(1, [.26, -.35], [-.24, .5, .22])], [.58, prow(0, [.28, -.5, .08], [-.28, .66])],
  [.68, { L: [.3, -.5], R: [-.3, .6], y: -.5, hips: [.65, 0, 0], s: [.5, 0, 0], h: [-.3, .5, .7], a: [0, -10], g: .4, st: -.1 }], [.78, iceEnd], [.92, iceEnd], [1, { ...lift, h: [-.4, 1.4, .35], a: [0, 60] }]);
// Broadside: he lies side-on like a ship and fires the ring end, comes about, and fires the other.
const sideR = { L: [.0, .62], R: [-.06, -.55], y: -.3, hips: [.05, -1.25, 0], s: [.05, -.15, -.15] }, broadEnd = { L: [.05, -.6], R: [-.02, .68], y: -.34, hips: [.05, 1.3, 0], s: [.05, .2, .25], c: [0, .1, 0], h: [-.08, 1.12, .98], a: [2, 0], arm: [-.4, -.2, 1.45], fore: -.1, spin: TAU };
const broadside = C('broadside', [0, iceEnd],
  [.16, { ...sideR, L: [.02, .3, .15], hips: [0, -1.2, .15], y: -.18, h: [-.1, 1.3, -.25], a: [180, 4], g: -.4 }], [.29, { ...sideR, h: [-.04, 1.22, .3], a: [180, 0], g: -.4, st: -.05 }], [.38, { ...sideR, h: [-.04, 1.22, .28], a: [180, 0], g: -.4 }],
  [.46, { L: [.2, .3], R: [-.3, -.2], y: -.28, hips: [.05, -.3, .1], s: [.05, -.5, .1], h: [-.8, 1.15, .1], a: [-110, -2], arm: [-.8, .3, 1], fore: -.3, spin: TAU * .5 }],
  [.56, { ...broadEnd, st: .05 }], [.8, broadEnd], [1, { ...lift, a: [-20, 8], spin: TAU, y: -.2 }]);
// Fault Line: a pick into the stone, a beat, then his boot on the flukes, and the ground lets go.
const faultEnd = { L: [.2, -.35], R: [-.12, .66, .42], y: -.14, hips: [.1, 0, 0], s: [.3, .1, 0], c: [.1, 0, 0], h: [-.14, 1.3, .55], a: [0, -44], g: -.38, fr: [.1, 0, 0] };
const fault = C('fault', [0, iceEnd],
  [.22, { L: [.24, .0], R: [-.2, .3, .5], y: .04, hips: [-.2, 0, 0], s: [-.35, 0, 0], c: [-.25, 0, 0], h: [-.15, 2.0, -.2], a: [180, 48], g: -.35, st: .12 }],
  [.35, { L: [.28, -.45, .06], R: [-.26, .6], y: -.34, hips: [.35, 0, 0], s: [.55, 0, 0], c: [.1, 0, 0], h: [-.06, 1.02, .7], a: [0, -40], g: -.35, st: -.1 }],
  [.44, { L: [.26, -.35], R: [-.14, .5, .75], y: -.06, hips: [-.12, 0, 0], s: [.1, 0, 0], h: [-.14, 1.32, .5], a: [0, -42], g: -.38 }],
  [.5, { ...faultEnd, y: -.22, st: -.08, s: [.45, .1, 0] }], [.8, faultEnd], [1, { ...lift, L: [.26, -.2], R: [-.26, .3], a: [0, -30], h: [-.3, 1.05, .5] }]);

// ---------------------------------------------------------------- walls of water
// Breakwater: the anchor stamped upright in front of him, one palm out, his whole weight leaning into the sea.
const wallEnd = { L: [.34, .52], R: [-.36, -.85, .06], y: -.36, hips: [.32, -.2, 0], s: [.25, .5, .1], c: [-.05, .2, 0], h: [-.62, .98, .42], a: [-20, 88], arm: [-1.6, .45, .2], fore: -.05, cl: [0, -.25, 0], head: [.1, 0, 0] };
const breakwater = C('breakwater', [0, seaEnd],
  [.16, { L: [.4, .2], R: [-.4, 0], y: -.4, hips: [.3, 0, 0], s: [.3, -.3, 0], h: [-.5, .8, .3], a: [-40, 20], g: .4 }],
  [.29, { L: [.24, .35, .4], R: [-.28, -.1], y: .04, hips: [-.12, 0, 0], s: [-.2, -.2, 0], c: [-.15, 0, 0], h: [-.42, 1.62, .4], a: [0, 88], arm: [-1.1, -.2, .2], fore: -1.6, st: .08 }],
  [.39, { ...wallEnd, st: -.12 }], [.48, { ...wallEnd, y: -.32, hips: [.22, -.2, 0] }], [.78, { ...wallEnd, R: [-.36, -.92, .08], hips: [.38, -.2, 0] }], [1, { ...STAND, y: -.16 }]);
// Backwash: on one knee as if in a boat, a long pull down one side and a long pull down the other.
const boat = { L: [.3, .5], R: [-.3, -.36, .08], y: -.42 };
const backwash = C('backwash', [0, seaEnd],
  [.13, { ...boat, hips: [.35, .35, .05], s: [.4, .3, .1], h: [-.35, .92, .85], a: [-28, -18], g: -.45 }], [.22, { ...boat, hips: [.25, .1, .15], s: [.35, 0, .25], h: [-.55, .75, .5], a: [-55, -14], g: -.45 }],
  [.33, { ...boat, hips: [-.12, -.45, .2], s: [-.15, -.7, .3], c: [-.1, -.2, 0], h: [-.78, .92, -.15], a: [-112, -14], g: -.45 }], [.42, { ...boat, hips: [-.15, -.5, .18], s: [-.2, -.75, .25], c: [-.1, -.2, 0], h: [-.75, 1.05, -.18], a: [-120, -6], g: -.45 }],
  [.52, { ...boat, hips: [.2, .1, 0], s: [.25, .3, -.1], h: [-.05, 1.35, .75], a: [25, 12], g: -.35 }], [.57, { ...boat, hips: [.35, -.2, -.1], s: [.45, .2, -.25], h: [.12, .92, .8], a: [42, -16], g: -.35 }],
  [.69, { ...boat, hips: [-.12, .5, -.2], s: [-.15, .7, -.35], c: [-.1, .2, 0], h: [.3, 1.02, .3], a: [118, -13], g: -.4 }], [.86, { ...boat, hips: [-.15, .55, -.22], s: [-.2, .8, -.35], c: [-.1, .25, 0], h: [.3, 1.08, .28], a: [126, -10], g: -.4 }], [1, { ...lift, y: -.3, a: [50, 0], h: [-.1, 1, .5] }]);
// Second Swell: the shaft across his shoulders like a yoke; a small stamp, a leg swung high, and a great one.
const yoke = { h: [-.62, 1.5, -.02], a: [90, 0], g: 1.05, head: [-.1, 0, 0] }, swellEnd = { ...yoke, L: [.66, .08], R: [-.66, .08], y: -.52, hips: [.12, 0, 0], s: [.25, 0, 0], h: [-.62, 1.0, .1], out: .9 };
const sumo = C('sumo', [0, seaEnd],
  [.08, { ...yoke, L: [.4, .1, .22], R: [-.36, 0], y: -.08, hips: [0, 0, .14], h: [-.6, 1.5, .02], out: .6 }], [.15, { ...yoke, L: [.56, .06], R: [-.44, 0], y: -.3, hips: [.05, 0, -.05], s: [.15, 0, -.05], h: [-.6, 1.24, .06], out: .8, st: -.06 }],
  [.29, { ...yoke, L: [.12, 0], R: [-1.02, .1, .86], y: -.04, hips: [0, 0, -.62], s: [0, 0, .12], c: [0, 0, .05], h: [-.52, 1.68, .02], a: [90, -26], fr: [-.3, 0, 0], out: .5, st: .05 }],
  [.41, { ...swellEnd, st: -.16 }], [.5, { ...swellEnd, y: -.46, h: [-.62, 1.08, .08] }], [.8, swellEnd], [1, { ...yoke, L: [.4, .1], R: [-.4, 0], y: -.2, h: [-.6, 1.35, .04] }]);
// Drop Anchor: it goes up out of sight; he hangs off the chain like a bell-ringer, and the sky comes down with it.
const dropEnd = { L: [.34, .58], R: [-.28, -.42, .08], y: -.44, hips: [.45, .1, 0], s: [.6, -.1, 0], c: [.2, 0, 0], h: [-.3, .62, .62], a: [-6, -12], l: [.34, .12, .62] };
const dropped = C('dropped', [0, broachEnd],
  [.13, { L: [.44, .2], R: [-.44, .05], y: -.5, hips: [.5, 0, 0], s: [.4, 0, 0], h: [-.15, .7, .5], a: [0, -10], g: -.35, out: .5, spin: TAU }],
  [.28, { L: [.16, -.2, .1], R: [-.18, -.1, .3], y: .1, hips: [-.12, 0, 0], s: [-.2, 0, 0], c: [-.15, 0, 0], h: [-.1, 2.12, .15], a: [0, 88], g: -.3, st: .16, spin: TAU, fl: [.9, 0, 0], fr: [.9, 0, 0] }],
  [.46, { L: [.22, -.42, .4], R: [-.22, -.5, .52], y: .1, hips: [.12, 0, 0], s: [-.45, 0, 0], c: [-.3, 0, 0], h: [-.1, 2.1, .0], a: [0, 88], g: -.3, st: .1, spin: TAU }],
  [.55, { L: [.24, .34, .72], R: [-.24, .3, .66], y: .05, hips: [-.1, 0, 0], s: [.75, 0, 0], c: [.35, 0, 0], h: [-.1, .98, .5], a: [0, 40], g: -.3, spin: TAU }],
  [.61, { ...dropEnd, spin: TAU, st: -.16 }], [.7, { ...dropEnd, spin: TAU, y: -.4 }], [.86, { ...dropEnd, spin: TAU }], [1, { ...lift, y: -.3, a: [-10, 0], spin: TAU }]);

// ---------------------------------------------------------------- heavies
// Boathook: a lunge that uses all of him, one line from heel to point.
const hookEnd = { L: [.24, -1.02, .08], R: [-.2, .82], y: -.44, hips: [.62, .15, 0], s: [.2, .35, 0], c: [0, .15, 0], h: [-.02, 1.02, 1.12], a: [0, -5], arm: [.95, .3, .35], fore: -.15, cr: [0, .3, 0], fl: [.3, 0, 0] };
const boathook = C('boathook', [0, { L: [.3, .3], R: [-.3, -.42], y: -.3, hips: [.0, -.6, 0], s: [.05, -.6, 0], c: [0, -.2, 0], h: [-.62, 1.12, -.2], a: [0, 0], g: .6 }],
  [.18, { L: [.28, .42], R: [-.32, -.5], y: -.38, hips: [-.1, -.75, .1], s: [0, -.75, .1], c: [0, -.25, 0], h: [-.62, 1.05, -.42], a: [2, 4], g: .7, st: -.05 }],
  [.3, { ...hookEnd, st: .08 }], [.42, { ...hookEnd, hips: [.66, .15, 0] }], [.68, hookEnd], [1, { ...lift, L: [.26, -.3], R: [-.26, .3], y: -.24, a: [-5, 6], h: [-.35, 1.02, .5] }]);
// Reel In: hand over hand. Three hauls, each a step back and a twist, and the last one lands it.
const pullR = o => ({ hips: [-.1, -.35, 0], s: [0, -.5, 0], c: [0, -.15, 0], h: [-.66, 1.02, -.1], a: [6, 0], l: [.1, 1.14, .66], ...o }), pullL = o => ({ hips: [-.1, .3, 0], s: [.05, .5, 0], c: [0, .15, 0], h: [-.08, 1.12, .62], a: [-2, -2], l: [.55, 1.05, .0], ...o });
const reelEnd = { L: [.32, .62, .36], R: [-.24, -.2], y: -.22, hips: [-.45, -.5, 0], s: [-.3, -.55, 0], c: [-.15, -.2, 0], h: [-.7, 1.1, -.12], a: [12, 12], l: [.1, 1.2, .52], fl: [-.5, 0, 0] };
const reelin = C('reelin', [0, hookEnd],
  [.12, pullR({ L: [.3, -.3], R: [-.26, .5], y: -.34 })], [.21, pullL({ L: [.28, -.35], R: [-.28, .2, .14], y: -.26 })], [.3, pullL({ L: [.3, -.1], R: [-.3, -.3], y: -.36 })], [.37, pullR({ L: [.28, .3, .12], R: [-.3, -.35], y: -.3 })],
  [.46, pullL({ L: [.3, .35], R: [-.3, -.35], y: -.4, hips: [.05, .3, 0] })], [.58, { ...reelEnd, st: .05 }], [.76, { ...reelEnd, hips: [-.52, -.55, 0] }], [1, { ...lift, a: [-15, 10], y: -.18 }]);
// Stove In: his back to them, all of it stored up, and one blow through the planking that stops dead.
const stoveEnd = { L: [.5, .34], R: [-.46, -.22], y: -.36, hips: [.22, .35, .05], s: [.3, .3, .05], c: [.05, .1, 0], h: [-.06, .98, .78], a: [4, -4], g: -.36, st: -.05, out: .4 };
const stove = C('stove', [0, reelEnd],
  [.17, { L: [.42, .36], R: [-.44, -.3], y: -.3, hips: [.1, -.95, .1], s: [.1, -.9, .1], c: [0, -.3, 0], h: [-.66, 1.25, -.4], a: [-170, 10], g: -.3, arm: [-1.4, -.4, .1], fore: -.9 }],
  [.32, { L: [.3, .5, .25], R: [-.44, -.36], y: -.08, hips: [-.05, -1.2, .15], s: [-.15, -.95, .15], c: [-.1, -.35, 0], h: [-.62, 1.72, -.35], a: [-150, 32], arm: [-1.6, -.4, .1], fore: -.8, st: .07 }],
  [.4, { ...stoveEnd, hips: [.2, .1, 0], s: [.25, -.1, 0], h: [-.3, 1.05, .68], a: [-35, 0] }], [.44, { ...stoveEnd, st: -.17 }], [.5, { ...stoveEnd, hips: [.1, .1, 0], s: [.1, .1, 0], y: -.28, h: [-.16, 1.1, .62], a: [-14, 5], st: .03 }], [.6, { ...stoveEnd, y: -.34, h: [-.12, 1.02, .7], a: [-6, 0] }], [.76, stoveEnd], [1, { ...lift, y: -.24 }]);
// Hawser: bowled out low on its chain; then he turns his back, takes the line over his shoulder, and walks away with them.
const hawserEnd = { L: [.24, .66], R: [-.26, -.62, .1], y: -.36, hips: [.75, -.1, 0], s: [.25, -.1, 0], c: [.1, 0, 0], h: [-.3, 1.0, .62], a: [180, 8], g: -.3, head: [-.2, 0, 0], spin: Math.PI };
const hawser = C('hawser', [0, hookEnd],
  [.15, { L: [.24, .2, .22], R: [-.28, -.1], y: -.16, hips: [.2, -.55, 0], s: [.35, -.6, 0], c: [.1, -.2, 0], h: [-.7, 1.02, -.5], a: [-178, 8], arm: [-1.3, .1, .2], fore: -.3 }],
  [.27, { L: [.28, .74], R: [-.34, -.62, .1], y: -.46, hips: [.45, .3, -.15], s: [.35, .5, -.1], c: [0, .2, 0], h: [-.42, .78, .75], a: [2, 0], arm: [.3, .3, 1.1], fore: -.2 }],
  [.36, { L: [.28, .74], R: [-.34, -.66, .2], y: -.42, hips: [.5, .35, -.1], s: [.2, .5, 0], c: [0, .2, 0], h: [-.35, 1.2, .95], a: [2, 8], arm: [.5, .3, 1], fore: -.2, st: .06 }],
  [.44, { L: [.3, .6], R: [-.3, -.2], y: -.34, hips: [.1, .3, 0], s: [.1, .3, 0], h: [-.2, 1.15, .6], a: [0, 6], g: -.3, spin: .3 }],
  [.54, { L: [.2, .1], R: [-.26, .42, .15], y: -.26, hips: [.35, .1, 0], s: [.2, 0, 0], h: [-.42, 1.32, .3], a: [178, 8], g: -.3, spin: Math.PI * .92 }],
  [.64, { ...hawserEnd }], [.72, { ...hawserEnd, L: [.24, .2, .18], R: [-.26, -.1], y: -.3 }], [.84, { ...hawserEnd, L: [.24, -.6, .1], R: [-.26, .64] }], [1, { ...lift, y: -.2, spin: TAU }]);
// Capstan: chest to the bar and round he tramps, the anchor swinging wide on its chain.
const bar = (L, R, spin, o) => ({ L, R, y: -.26, hips: [.55, 0, .1], s: [.2, 0, 0], c: [-.05, 0, 0], h: [-.36, 1.12, .8], a: [-88, -5], g: -.72, head: [-.4, 0, 0], spin, ...o });
const capstan = C('capstan', [0, { ...hawserEnd, spin: 0 }], [.1, bar([.24, .5], [-.26, -.6, .1], -.1, { h: [-.36, 1.02, .55], y: -.34 })], [.2, bar([.26, -.62, .1], [-.24, .5], TAU * .3)], [.3, bar([.24, .5], [-.26, -.62, .1], TAU * .66)], [.4, bar([.26, -.62, .1], [-.24, .5], TAU * 1.02)], [.5, bar([.24, .5], [-.26, -.62, .1], TAU * 1.4)], [.6, bar([.26, -.62, .1], [-.24, .5], TAU * 1.76)], [.7, bar([.24, .5], [-.26, -.62, .1], TAU * 2.12)],
  [.8, { L: [.5, .3], R: [-.45, -.3], y: -.34, hips: [-.2, -.2, .15], s: [-.1, -.4, .1], h: [-.8, 1.1, .25], a: [-88, 4], arm: [-.7, .3, 1.2], fore: -.3, spin: TAU * 2.6 }], [.92, { L: [.5, .2], R: [-.5, -.2], y: -.36, hips: [-.12, -.1, .1], s: [.1, -.3, .1], h: [-.72, 1.0, .3], a: [-60, -8], arm: [-.6, .3, .9], fore: -.5, spin: TAU * 3 }], [1, { ...lift, spin: TAU * 3 }]);
// Dead Weight: he throws it over his head, and it is heavier than he is.
const deadEnd = { L: [.34, -.42, .08], R: [-.34, -.46, .08], y: -.44, hips: [1.0, 0, 0], s: [.25, 0, 0], c: [.15, 0, 0], h: [-.14, .3, 1.02], a: [0, 0], g: -.32, head: [.35, 0, 0] };
const deadweight = C('deadweight', [0, { ...hawserEnd, spin: 0 }],
  [.14, { L: [.4, .3], R: [-.4, -.1], y: -.5, hips: [.35, -.2, 0], s: [.4, -.3, 0], h: [-.3, .72, .4], a: [178, -8], g: -.3, out: .5, st: -.08 }],
  [.3, { L: [.3, .05], R: [-.3, -.1], y: .06, hips: [-.28, 0, 0], s: [-.4, 0, 0], c: [-.3, 0, 0], h: [-.12, 2.02, -.3], a: [180, 62], g: -.32, st: .16, fl: [.8, 0, 0], fr: [.8, 0, 0], head: [-.7, 0, 0] }],
  [.41, { L: [.28, .3, .5], R: [-.28, .1, .3], y: .12, hips: [.2, 0, 0], s: [.0, 0, 0], h: [-.12, 2.05, .5], a: [0, 60], g: -.32, st: .16 }],
  [.52, { ...deadEnd, st: -.14 }], [.6, { ...deadEnd, y: -.4, hips: [.9, 0, 0] }], [.8, { ...deadEnd, head: [.55, 0, 0] }], [1, { L: [.36, -.1], R: [-.34, -.4, .08], y: -.42, hips: [.3, 0, 0], s: [.3, 0, 0], h: [-.25, .7, .55], a: [0, -8], g: -.35 }]);

// ---------------------------------------------------------------- charged
// Groundswell: the whole anchor over his head like a yard-arm, and broken flat across the ground; the ground rolls away.
const spar = { a: [88, 0], g: .86, h: [-.44, 1, .4] };
const swellLow = { ...spar, L: [.62, .16], R: [-.62, .1], y: -.6, hips: [.55, 0, 0], s: [.6, 0, 0], c: [.2, 0, 0], h: [-.44, .2, .7], a: [89, 0], out: .8 };
const groundswell = C('groundswell', [0, { ...spar, L: [.34, .26], R: [-.36, -.3], y: -.34, hips: [.1, -.3, 0], s: [.2, -.3, 0], h: [-.55, .95, .3] }],
  [.13, { ...spar, L: [.5, .16], R: [-.5, .06], y: -.56, hips: [.5, 0, 0], s: [.45, 0, 0], h: [-.44, .6, .6], out: .7, st: -.08 }],
  [.3, { ...spar, L: [.34, .1, .42], R: [-.34, .0, .4], y: .3, hips: [-.12, 0, 0], s: [-.3, 0, 0], c: [-.2, 0, 0], h: [-.44, 2.0, .05], a: [90, 0], st: .1, out: .6 }],
  [.38, { ...spar, L: [.4, .16, .4], R: [-.4, .06, .38], y: .24, hips: [-.05, 0, 0], s: [-.25, 0, 0], c: [-.15, 0, 0], h: [-.44, 2.02, .1], a: [90, 0], out: .7 }],
  [.46, { ...swellLow, st: -.18 }], [.54, { ...swellLow, y: -.54 }], [.78, swellLow], [1, { ...spar, L: [.4, .1], R: [-.4, 0], y: -.3, hips: [.3, 0, 0], s: [.2, 0, 0], h: [-.44, .8, .5], out: .4 }]);
// Break Ground: spade and crowbar. His boot drives the flukes in, his whole weight goes on the shaft, and the field comes up.
const pryEnd = { L: [.38, .5], R: [-.36, .36], y: -.46, hips: [.55, 0, 0], s: [.75, 0, 0], c: [.15, 0, 0], h: [-.14, .5, .5], a: [0, 44], g: -.4, head: [-.6, 0, 0], out: .5 };
const pry = C('pry', [0, swellLow],
  [.13, { L: [.26, -.2], R: [-.14, .42, .62], y: -.02, hips: [0, 0, 0], s: [.05, 0, 0], h: [-.14, 1.5, .55], a: [0, -56], g: -.38, st: .05 }],
  [.22, { L: [.26, -.3], R: [-.14, .52, .16], y: -.24, hips: [.25, 0, 0], s: [.35, 0, 0], h: [-.14, 1.12, .62], a: [0, -58], g: -.38, st: -.08 }],
  [.3, { L: [.34, .1], R: [-.3, .5], y: -.36, hips: [-.1, 0, 0], s: [.1, 0, 0], h: [-.14, .95, .5], a: [0, -14], g: -.4 }],
  [.38, { ...pryEnd, st: -.06 }], [.5, { ...pryEnd, a: [0, 54], y: -.52 }], [.76, { ...pryEnd, a: [0, 46] }], [1, { ...lift, y: -.3, a: [0, 30] }]);
// Maelstrom: a slow turn, leaning back against the load with his arms straight; each turn is faster, and the last one goes over his head.
const drift = (spin, o) => ({ L: [.3, .4], R: [-.3, .34], y: -.3, hips: [-.5, 0, 0], s: [-.1, 0, 0], c: [.05, 0, 0], h: [-.14, 1.16, .52], a: [0, -8], g: -.4, head: [.25, 0, 0], spin, ...o });
const maelEnd = { L: [.36, .7], R: [-.34, -.66, .08], y: -.46, hips: [.6, .2, 0], s: [.75, 0, 0], c: [.25, 0, 0], h: [-.1, .46, .86], a: [6, -8], g: -.36, spin: TAU * 3, st: -.05 };
const maelstrom = C('maelstrom', [0, { ...swellLow, spin: 0 }], [.08, drift(-.4, { y: -.42, hips: [-.3, 0, 0], a: [-14, -12] })], [.24, drift(TAU * .5, { y: -.36, L: [.3, .2], R: [-.3, .44, .12] })], [.4, drift(TAU * 1.2, { hips: [-.6, 0, .05], a: [0, -2], L: [.28, .46, .12], R: [-.3, .2] })], [.52, drift(TAU * 1.9, { y: -.2, hips: [-.68, 0, -.05], a: [0, 4], L: [.3, .24], R: [-.28, .5, .14] })], [.64, drift(TAU * 2.62, { y: -.12, hips: [-.72, 0, 0], a: [0, 10], L: [.24, .44], R: [-.24, .4, .08] })],
  [.72, { L: [.28, .3, .3], R: [-.28, -.1, .1], y: .08, hips: [-.15, 0, 0], s: [-.35, 0, 0], c: [-.25, 0, 0], h: [-.12, 2.06, -.1], a: [180, 60], g: -.36, spin: TAU * 3, st: .14 }], [.79, { ...maelEnd, st: -.18 }], [.92, maelEnd], [1, { ...maelEnd, y: -.4 }]);

// ---------------------------------------------------------------- from guard
export const GUARD = { L: [.34, .36], R: [-.36, -.42], y: -.3, hips: [.1, -.5, 0], s: [.25, .1, 0], c: [.05, .1, 0], h: [-.38, 1.22, .42], a: [70, 34], g: .72, head: [.05, 0, 0], cl: [0, 0, .25], cr: [0, 0, -.25] };
// Gunwale: the ship's rail in the face. He goes from a crouch to one long straight push.
const railEnd = { L: [.26, -.72, .12], R: [-.28, .66], y: -.18, hips: [.38, 0, 0], s: [-.05, 0, 0], c: [-.05, 0, 0], h: [-.44, 1.62, 1.02], a: [89, 0], g: .86, st: .08, cl: [0, -.2, 0], cr: [0, .2, 0], fl: [.4, 0, 0] };
const gunwale = C('gunwale', [0, GUARD], [.18, { L: [.36, .1], R: [-.36, -.3], y: -.48, hips: [-.1, 0, 0], s: [.3, 0, 0], h: [-.44, 1.12, .2], a: [89, 0], g: .86, st: -.1, out: .4 }], [.32, railEnd], [.42, { ...railEnd, y: -.22, st: 0 }], [.64, railEnd], [1, { ...GUARD, y: -.2 }]);
// Ring the Buoy: he swings the ring end up from the bilge, knee and all.
const buoyEnd = { L: [.18, -.12], R: [-.22, .42, .62], y: .04, hips: [-.15, .4, -.1], s: [-.25, .5, -.15], c: [-.2, .2, 0], h: [-.1, 1.86, .5], a: [186, -52], g: -.45, st: .1, fl: [.8, 0, 0], head: [-.5, -.3, 0] };
const buoy = C('buoy', [0, railEnd], [.2, { L: [.42, .3], R: [-.42, -.05], y: -.54, hips: [.35, -.5, .15], s: [.5, -.6, .3], c: [0, -.2, 0], h: [-.6, .72, .1], a: [172, 24], g: -.45, out: .5, st: -.08 }], [.29, { L: [.26, .1], R: [-.3, .2], y: -.24, hips: [.1, 0, .05], s: [.1, 0, 0], h: [-.3, 1.15, .58], a: [180, -12], g: -.45 }], [.36, buoyEnd], [.5, { ...buoyEnd, st: .14, a: [188, -60] }], [.7, buoyEnd], [1, { ...lift, a: [175, -20], h: [-.45, 1.2, .3], g: -.4 }]);
// Capsize: he goes right over, hull up, and the flukes scythe round under him.
const keelUp = (z, o) => ({ own: true, L: [.6, .06], R: [-.6, .06], y: -.06, hips: [0, 1.35, z], s: [0, 0, .12], h: [-.62, 1.85, .0], a: [-90, 30], l: [.5, 1.95, .05], ...o });
const rollEnd = { L: [.62, .1], R: [-.42, -.2], y: -.5, hips: [.25, .75, TAU], s: [.3, .4, 0], h: [-.7, .75, .15], a: [-105, -8], arm: [-.9, .4, .8], fore: -.4, out: .6 };
const capsize = C('capsize', [0, buoyEnd], [.13, { L: [.3, -.1], R: [-.3, .5, .3], y: -.12, hips: [0, .9, -.1], s: [0, .2, -.2], h: [-.7, 1.6, .2], a: [-120, 30], arm: [-2.6, .2, .5], fore: -.2 }],
  [.22, keelUp(1.0, { y: -.26 })], [.33, keelUp(2.5, { y: .04 })], [.42, keelUp(3.7, { y: .06 })], [.54, keelUp(5.3, { y: -.2, L: [.6, .1], R: [-.5, .1, .3] })], [.64, { ...rollEnd, st: -.1 }], [.82, rollEnd], [1, { ...lift, y: -.26, hips: [0, .2, TAU] }]);
// Harbour Wall: no anchor at all. His fist goes into the ground, and the ground stands up.
const fistEnd = { L: [.36, .4], R: [-.32, -.46, .08], y: -.44, hips: [.5, .1, -.1], s: [.65, -.25, -.15], c: [.2, -.2, 0], h: [-.62, 1.02, -.12], a: [-160, 40], l: [.22, .06, .74], head: [-.1, 0, 0] };
const harbour = C('harbour', [0, GUARD], [.24, { L: [.28, .3, .4], R: [-.3, -.1], y: .04, hips: [-.2, .2, .1], s: [-.3, .45, .1], c: [-.2, .2, 0], h: [-.62, 1.52, .1], a: [-165, 42], arm: [-3.0, .1, .25], fore: -.8, st: .13 }], [.32, { L: [.32, .5, .12], R: [-.32, -.3], y: -.02, hips: [0, .1, 0], s: [-.1, .4, 0], h: [-.62, 1.5, .05], a: [-165, 42], arm: [-2.8, 0, .2], fore: -.7, st: .08 }],
  [.4, { ...fistEnd, st: -.16 }], [.5, { ...fistEnd, y: -.4 }], [.78, fistEnd], [1, { ...lift, y: -.3, a: [-150, 38], h: [-.55, 1.2, .1], l: [.34, .72, .4] }]);

// ---------------------------------------------------------------- out of a dash
const lope = (L, R, up, o) => ({ L, R, y: -.24, hips: [.45, -.25, 0], s: [.25, -.4, 0], c: [.05, -.15, 0], h: [-.7, .82, -.42], a: [-172, -17], arm: up ? [-1.1, .1, .15] : [.5, .1, .25], fore: -1.1, head: [-.4, .3, 0], ...o });
// Drag Line: three strides with it ploughing behind, his heels go in, and it goes on without him.
const dragEnd = { L: [.2, .34], R: [-.55, -.45, .3], y: -.24, hips: [.2, 1.1, -.2], s: [.1, .85, -.2], c: [0, .3, 0], h: [.42, 1.32, .3], a: [140, 16], g: .4 };
const dragline = C('dragline', [0, lope([.22, .7, .05], [-.24, -.7, .15], 0)], [.13, lope([.24, -.7, .15], [-.22, .7, .05], 1)], [.26, lope([.22, .7, .05], [-.24, -.6, .15], 0, { y: -.28 })],
  [.35, { L: [.28, .78], R: [-.36, .2], y: -.42, hips: [-.28, -.4, 0], s: [-.1, -.6, 0], h: [-.75, .92, -.2], a: [-135, -14], arm: [-1.2, .2, .5], fore: -.3 }], [.45, { L: [.3, .7], R: [-.4, -.1], y: -.4, hips: [0, .5, 0], s: [.1, .1, 0], h: [-.15, .98, .62], a: [-10, -10], g: .4 }], [.54, dragEnd], [.76, { ...dragEnd, a: [152, 22], hips: [.22, 1.25, -.22] }], [1, { ...lift, a: [70, 5], y: -.2 }]);
// Boarding Kick: he plants the anchor behind him for a third leg and puts his boot through the rail.
const bootEnd = { L: [.16, -.12], R: [-.12, .82, 1.02], y: -.06, hips: [-.62, .1, 0], s: [-.1, -.35, 0], c: [0, -.1, 0], h: [-.62, .98, -.52], a: [-176, -20], arm: [-1.2, .6, .7], fore: -.7, fr: [-.5, 0, 0], head: [.4, 0, 0] };
const boarding = C('boarding', [0, dragEnd], [.18, { L: [.18, .1], R: [-.2, .32, .72], y: -.12, hips: [.1, .3, 0], s: [.45, -.2, 0], c: [.2, 0, 0], h: [-.6, 1.05, -.25], a: [-165, -14], arm: [-1.1, .3, .4], fore: -1.4, st: -.06 }], [.33, { ...bootEnd, st: .08 }], [.42, { ...bootEnd, y: -.1 }], [.6, bootEnd], [.8, { L: [.26, -.4], R: [-.24, .55], y: -.3, hips: [.2, 0, 0], s: [.25, 0, 0], h: [-.6, .95, .1], a: [-120, -10], arm: [-.8, .4, .6], fore: -.7 }], [1, { ...lift, a: [-60, 0] }]);
// Overboard: scooped off their feet and thrown over his own head, his back bent like a bow.
const boardEnd = { L: [.38, .22], R: [-.38, .18], y: -.2, hips: [-.62, 0, 0], s: [-.75, 0, 0], c: [-.4, 0, 0], h: [-.14, 1.22, -1.05], a: [180, -14], g: -.36, head: [-.6, 0, 0], fl: [.4, 0, 0], fr: [.4, 0, 0], out: .5 };
const overboard = C('overboard', [0, bootEnd], [.2, { L: [.42, .36], R: [-.42, .3], y: -.56, hips: [.6, 0, 0], s: [.45, 0, 0], c: [.1, 0, 0], h: [-.12, .42, .8], a: [0, -5], g: -.36, out: .6, st: -.08 }], [.36, { L: [.38, .28], R: [-.38, .22], y: -.2, hips: [0, 0, 0], s: [-.05, 0, 0], h: [-.12, 1.52, .62], a: [0, 34], g: -.36, out: .5 }], [.45, { L: [.38, .24], R: [-.38, .2], y: -.06, hips: [-.35, 0, 0], s: [-.45, 0, 0], c: [-.3, 0, 0], h: [-.14, 1.95, -.4], a: [180, 58], g: -.36, st: .1 }], [.54, boardEnd], [.76, { ...boardEnd, st: .05 }], [1, { ...lift, y: -.24, hips: [-.1, 0, 0], a: [178, 30], h: [-.4, 1.4, .1], g: -.35 }]);
// Shoulder of Stone: he tucks his chin and becomes the thing that hits them.
const barge = o => ({ y: -.3, hips: [.4, -.75, 0], s: [.35, -.45, -.1], c: [.1, -.15, 0], h: [-.55, .92, -.35], a: [180, -14], arm: [-.75, -.75, .15], fore: -2.2, cl: [.1, .3, .45], head: [.1, .9, 0], ...o });
const stoneEnd = barge({ L: [.18, .74], R: [-.24, -.86, .1], y: -.36, hips: [.5, -1.1, -.2], s: [.3, -.5, -.3], a: [184, -10], st: -.05 });
const shoulder = C('shoulder', [0, barge({ L: [.22, .7, .06], R: [-.24, -.6, .12] })], [.14, barge({ L: [.24, -.6, .12], R: [-.22, .7, .06] })], [.27, barge({ L: [.22, .3, .3], R: [-.24, -.5, .1], y: -.42, st: -.08 })], [.4, { ...stoneEnd, st: .1 }], [.48, { ...stoneEnd, st: -.14, y: -.4 }], [.76, stoneEnd], [1, { ...lift, a: [-140, -8], h: [-.6, .95, 0] }]);
// Figurehead: arms flung back, chest and brow out over the water.
const figureEnd = { L: [.12, .5], R: [-.22, -.78, .5], y: -.16, hips: [.72, .1, 0], s: [-.05, 0, 0], c: [-.2, 0, 0], h: [-.72, 1.0, -.62], a: [184, -4], arm: [1.0, .2, .5], fore: -.05, head: [.35, 0, 0], n: [.35, 0, 0], fr: [.7, 0, 0], st: .05 };
const figurehead = C('figurehead', [0, stoneEnd], [.23, { L: [.24, .5, .24], R: [-.28, -.3], y: -.14, hips: [-.38, 0, 0], s: [-.35, 0, 0], c: [-.3, 0, 0], h: [-.82, 1.2, -.25], a: [-150, 8], arm: [.5, .2, 1], fore: -.2, head: [-.6, 0, 0], n: [-.3, 0, 0], st: .1 }], [.35, { ...figureEnd, st: -.08, head: [.6, 0, 0], n: [.5, 0, 0] }], [.44, { ...figureEnd, head: [.1, 0, 0], n: [0, 0, 0] }], [.72, { ...figureEnd, head: [-.35, 0, 0], n: [-.1, 0, 0], c: [-.3, 0, 0] }], [1, { ...lift, a: [-150, -8], h: [-.6, 1, .05], y: -.2 }]);
// Hull Down: up, over on his back, and the whole ship's width of him comes down flat with his boots in the air.
const hullEnd = { L: [.4, .42, .86], R: [-.4, .5, .74], y: -.7, hips: [-1.42, 0, 0], s: [.1, 0, 0], c: [.05, 0, 0], h: [-.44, .62, -.35], a: [89, 0], g: .86, head: [.4, 0, 0], out: .5 };
const hulldown = C('hulldown', [0, stoneEnd], [.13, { L: [.4, .2], R: [-.4, 0], y: -.52, hips: [.4, 0, 0], s: [.45, 0, 0], h: [-.44, .8, .55], a: [89, 0], g: .86, out: .5, st: -.1 }], [.3, { L: [.3, .4, .62], R: [-.3, .1, .4], y: .1, hips: [-.35, 0, 0], s: [-.05, 0, 0], h: [-.44, 1.98, .15], a: [89, 0], g: .86, st: .1 }], [.42, { L: [.34, .55, .9], R: [-.34, .55, .8], y: .0, hips: [-1.1, 0, 0], s: [.1, 0, 0], h: [-.44, 1.5, -.2], a: [89, 0], g: .86 }],
  [.51, { ...hullEnd, st: -.1 }], [.57, { ...hullEnd, y: -.62, L: [.44, .36, 1.0], R: [-.44, .4, .92] }], [.68, hullEnd], [.8, hullEnd], [1, { L: [.36, .5], R: [-.36, .44], y: -.68, hips: [-.2, 0, 0], s: [.3, 0, 0], h: [-.44, .7, .4], a: [88, 0], g: .86, out: .4 }]);

// ---------------------------------------------------------------- counters
// Turn the Tide: one turn takes the blow past him, and then the whole sea goes the other way.
const tideMid = { L: [.3, .6], R: [-.3, -.45, .08], y: -.16, hips: [.05, .6, 0], s: [0, .65, .05], c: [0, .25, 0], h: [.2, 1.55, .45], a: [118, 22], g: .4 };
const tideEnd = { L: [.26, .1], R: [-1.0, .22], y: -.56, hips: [.15, -.35, .1], s: [.4, -.6, .1], c: [.05, -.2, 0], h: [-.86, .72, .1], a: [-118, -9], arm: [-1.0, .2, 1.1], fore: -.2, spin: -TAU, out: .5 };
const tide = C('tide', [0, GUARD], [.09, { L: [.3, .2], R: [-.34, -.4], y: -.24, hips: [0, -.7, 0], s: [0, -.7, 0], h: [-.66, 1.35, -.05], a: [-130, 20], g: .4 }], [.19, { ...tideMid, a: [40, 12], h: [0, 1.4, .65] }], [.27, tideMid], [.33, { ...tideMid, y: -.3, s: [.15, .7, .05], a: [130, 6] }], [.44, { L: [.3, 0], R: [-.5, .4, .1], y: -.4, hips: [.1, .1, 0], s: [.25, -.1, 0], h: [-.35, .9, .7], a: [-30, -8], g: .4, spin: -TAU * .8 }], [.5, tideEnd], [.76, { ...tideEnd, s: [.42, -.7, .1], a: [-130, -8] }], [1, { ...lift, y: -.28, a: [-60, -4], spin: -TAU }]);
// Paddlewheel: the man is the wheel. Two rolls straight through them, the flukes slapping down four times.
const roll = (u, o) => ({ own: true, L: [.2, .34, .36], R: [-.2, .28, .3], y: -.42, hips: [u * TAU, 0, 0], s: [.75, 0, 0], c: [.35, 0, 0], n: [.4, 0, 0], h: [-.42, 1.02, .52], a: [0, 0], arm: [-1, -.1, .1], fore: -1.6, ...o });
const wheelEnd = { L: [.3, .5], R: [-.3, -.2, .06], y: -.44, hips: [TAU * 2 + .35, 0, 0], s: [.45, 0, 0], c: [.15, 0, 0], h: [-.3, .85, .72], a: [0, -10], arm: [-1.0, .3, .8], fore: -.3 };
const paddle = C('paddle', [0, tideEnd].map(x => typeof x === 'number' ? x : { ...x, spin: 0 }), [.09, roll(.06, { L: [.24, .2, .1], R: [-.24, -.1, .1], y: -.4, s: [.5, 0, 0] })], [.2, roll(.36)], [.28, roll(.62, { y: -.38 })], [.38, roll(.96, { y: -.4 })], [.47, roll(1.24)], [.56, roll(1.52, { y: -.38 })], [.65, roll(1.8, { y: -.4 })], [.75, wheelEnd], [.88, wheelEnd], [1, { ...lift, y: -.3, hips: [TAU * 2, 0, 0] }]);
// No Safe Harbour: the longest swing he has. He hangs off the far side of it with one hand on the ground.
const safeEnd = { L: [.92, .1], R: [-.42, .02], y: -.5, hips: [.45, .5, -.35], s: [.35, .35, -.25], c: [0, .2, 0], h: [-.05, .85, .82], a: [100, -5], l: [.72, .1, .5], out: .5 };
const noharbour = C('noharbour', [0, { ...tideEnd, spin: 0 }], [.24, { L: [.36, .35, .1], R: [-.7, -.1], y: -.44, hips: [.1, -.95, .2], s: [.05, -.95, .15], c: [0, -.35, 0], h: [-.72, 1.05, -.5], a: [-165, 4], arm: [-1.5, -.5, .1], fore: -.3, st: -.06 }], [.34, { L: [.55, .4], R: [-.6, -.1], y: -.46, hips: [.15, -.4, .1], s: [.15, -.7, 0], c: [0, -.3, 0], h: [-.86, .95, -.05], a: [-110, -4], arm: [-1.0, .1, .9], fore: -.2 }],
  [.44, { L: [.8, .25], R: [-.5, 0], y: -.46, hips: [.3, .1, -.2], s: [.2, 0, -.15], h: [-.5, .92, .75], a: [-15, -5], arm: [-.4, .3, 1.2], fore: -.2 }], [.55, safeEnd], [.78, { ...safeEnd, a: [124, -4] }], [1, { ...lift, y: -.3, a: [90, -4], h: [0, .9, .5] }]);

// ---------------------------------------------------------------- in the air
const hang = { L: [.25, .35, .5], R: [-.25, -.35, .3], y: 0 };
const gullEnd = { L: [.34, -.55, .5], R: [-.36, .5, .4], y: 0, hips: [.35, .45, 0], s: [.4, .6, -.15], c: [.1, .2, 0], h: [.25, .95, .5], a: [108, -30], g: .4 };
const swoop = C('swoop', [0, { ...hang, hips: [0, -.4, .1], s: [-.1, -.7, .15], c: [-.1, -.3, 0], h: [-.7, 1.6, -.1], a: [-140, 30], arm: [-1.4, .2, .5], fore: -.4 }], [.18, { ...hang, hips: [-.1, -.6, .15], s: [-.15, -.85, .15], c: [-.1, -.3, 0], h: [-.68, 1.7, -.2], a: [-155, 36], arm: [-1.6, 0, .4], fore: -.4 }], [.32, { ...hang, hips: [.2, .1, 0], s: [.3, .0, 0], h: [-.1, 1.25, .65], a: [-5, -14], g: .4 }], [.42, gullEnd], [.75, { ...gullEnd, a: [122, -34] }], [1, { ...hang, h: [-.3, 1.15, .4], a: [40, -6], g: .4 }]);
// The second goes round behind him: he turns in the air and it follows.
const galeEnd = { L: [.4, .3, .7], R: [-.3, -.7, .55], y: 0, hips: [-.35, -.5, .2], s: [-.4, -.65, .2], c: [-.25, -.3, 0], h: [-.7, 1.85, .0], a: [-120, 50], arm: [-1.0, .4, 1.3], fore: -.2, spin: -TAU };
const gale = C('gale', [0, gullEnd], [.18, { ...gullEnd, hips: [.3, .7, 0], s: [.4, .8, -.1], a: [135, -30], spin: .2 }], [.36, { L: [.2, .1, .5], R: [-.2, -.1, .6], y: 0, hips: [0, -.2, 0], s: [.1, -.3, 0], h: [-.62, 1.3, .5], a: [-60, 4], g: .4, spin: -TAU * .75 }], [.46, galeEnd], [.76, galeEnd], [1, { ...hang, h: [-.4, 1.3, .3], a: [-60, 30], spin: -TAU }]);
// The third: laid out flat in the air and turning like a log.
const logEnd = { own: true, L: [.24, -.05, .08], R: [-.24, -.1, .1], y: .1, hips: [1.35, 0, 0], s: [-.2, 0, 0], c: [-.15, 0, 0], h: [-.72, 1.3, .3], a: [-92, 4], arm: [-.4, .2, 1.5], fore: -.1, head: [-.6, 0, 0] };
const squall = C('squall', [0, { ...galeEnd, spin: 0 }], [.14, { ...logEnd, hips: [1.0, 0, 0], L: [.24, .2, .3], spin: -.2 }], [.3, { ...logEnd, spin: TAU * .7 }], [.72, { ...logEnd, hips: [1.45, 0, 0], spin: TAU * 2.6 }], [.84, { ...logEnd, hips: [1.0, 0, 0], spin: TAU * 2.95 }], [1, { ...hang, h: [-.6, 1.3, .3], a: [-80, 6], spin: TAU * 3 }]);
// Hammer the Deck: heels over head once, and the hammer arrives with all of it.
const deckEnd = { L: [.34, .55, .75], R: [-.34, .5, .7], y: 0, hips: [TAU + .3, 0, 0], s: [.75, 0, 0], c: [.3, 0, 0], h: [-.08, .72, .62], a: [0, -52], g: -.36 };
const deck = C('deck', [0, { ...hang, h: [-.6, 1.3, .3], a: [-80, 6], g: -.3 }], [.12, { own: true, L: [.24, .3, .5], R: [-.24, .25, .45], y: 0, hips: [.9, 0, 0], s: [.5, 0, 0], c: [.2, 0, 0], h: [-.12, 1.75, .5], a: [0, 60], g: -.36 }], [.24, { own: true, L: [.24, .36, .6], R: [-.24, .3, .55], y: 0, hips: [3.5, 0, 0], s: [.6, 0, 0], c: [.25, 0, 0], h: [-.12, 1.8, .4], a: [0, 70], g: -.36 }], [.33, { L: [.26, -.1, .5], R: [-.26, -.2, .5], y: 0, hips: [TAU - .3, 0, 0], s: [-.3, 0, 0], c: [-.2, 0, 0], h: [-.12, 2.0, .15], a: [0, 70], g: -.36 }], [.4, deckEnd], [.76, { ...deckEnd, a: [0, -58] }], [1, { ...hang, hips: [TAU, 0, 0], h: [-.35, 1.15, .4], a: [0, -10] }]);
// Sounding Line: straight as a plumb-bob, one hand to his brow, letting it run out below him.
const lineEnd = { L: [.2, .24, .5], R: [-.14, -.06, .02], y: 0, hips: [.05, .1, -.1], s: [.2, .15, -.12], h: [-.42, .98, .3], a: [0, -86], l: [.2, 1.78, .3], head: [.55, 0, 0], st: .12, fl: [.9, 0, 0], fr: [.9, 0, 0] };
const sounding = C('sounding', [0, { ...hang, h: [-.6, 1.3, .3], a: [-80, 6] }], [.2, { L: [.2, .3, .7], R: [-.2, .2, .6], y: 0, hips: [-.1, 0, 0], s: [.35, 0, 0], c: [.15, 0, 0], h: [-.35, 1.7, .35], a: [0, -80], l: [.05, 1.5, .4], st: -.06 }], [.33, lineEnd], [.62, lineEnd], [.8, { ...lineEnd, L: [.2, .25, .5], R: [-.2, .1, .4], h: [-.35, 1.5, .3], st: 0 }], [1, { ...hang, h: [-.35, 1.2, .3], a: [0, 0] }]);
// Haul Down: hooks the sky, folds up, and brings it to his belly.
const downEnd = { L: [.26, .5, .78], R: [-.26, .46, .72], y: 0, hips: [-.35, 0, 0], s: [.95, 0, 0], c: [.4, 0, 0], h: [-.14, .98, .34], a: [0, -48], g: -.36, n: [.3, 0, 0] };
const hauldown = C('hauldown', [0, { ...galeEnd, spin: 0 }], [.2, { L: [.2, -.3, .3], R: [-.2, -.4, .4], y: 0, hips: [.1, 0, 0], s: [-.35, 0, 0], c: [-.3, 0, 0], h: [-.12, 2.05, .1], a: [0, 74], g: -.36, st: .14 }], [.3, { L: [.22, 0, .4], R: [-.22, -.1, .4], y: 0, hips: [0, 0, 0], s: [.1, 0, 0], h: [-.12, 1.7, .5], a: [0, 25], g: -.36 }], [.39, { ...downEnd, st: -.08 }], [.76, downEnd], [1, { ...hang, h: [-.35, 1.2, .3], a: [0, 0] }]);
// Full Fathom, after three: standing on the flukes, riding it to the bottom.
const ride = C('ride', [0, { ...logEnd, spin: 0 }], [.24, { L: [.16, .3, .62], R: [-.18, .22, .5], y: .05, hips: [-.05, 0, 0], s: [.1, 0, 0], h: [-.1, 1.75, .42], a: [0, -86], g: -.36, st: .06 }], [.5, { L: [.14, .34, .3], R: [-.16, .26, .22], y: 0, hips: [-.3, 0, 0], s: [-.1, 0, 0], h: [-.1, 1.42, .48], a: [0, -87], g: -.38, head: [.5, 0, 0], st: .08 }]);
// Full Fathom, after four: head first, arms out along the shaft, the way a gannet goes in.
const gannet = C('gannet', [0, { ...deckEnd, hips: [.3, 0, 0] }], [.22, { own: true, L: [.2, -.1, .3], R: [-.2, -.2, .4], y: .1, hips: [1.3, 0, 0], s: [.1, 0, 0], h: [-.12, 1.9, .3], a: [0, 70], g: -.36 }], [.5, { own: true, L: [.13, -.06, .02], R: [-.13, -.12, .06], y: .1, hips: [2.55, 0, 0], s: [-.12, 0, 0], c: [-.1, 0, 0], h: [-.1, 2.02, .12], a: [0, 84], g: -.36, st: .1, head: [-.4, 0, 0], fl: [.9, 0, 0], fr: [.9, 0, 0] }]);
// Deep Six: heels behind him, the anchor behind that, all of it falling.
const sixth = C('sixth', [0, { ...hang, s: [-.4, 0, 0], h: [-.15, 2.0, 0], a: [180, 60], g: -.35 }], [.2, { L: [.36, -.5, .7], R: [-.36, -.6, .8], y: .05, hips: [.2, 0, 0], s: [-.6, 0, 0], c: [-.35, 0, 0], h: [-.15, 1.9, -.45], a: [180, 24], g: -.35, st: .06 }], [.5, { L: [.4, -.3, .5], R: [-.4, -.45, .7], y: .05, hips: [.45, 0, 0], s: [.3, 0, 0], h: [-.1, 1.55, .72], a: [0, 10], g: -.35 }]);
// What each plunge does when it meets the ground
const landRide = C('landRide', [0, { ...lineEnd, L: [.42, .25], R: [-.42, .15], y: -.54, hips: [.2, 0, 0], s: [.45, 0, 0], h: [-.12, 1.0, .5], a: [0, -86], l: undefined, g: -.38, st: -.16, out: .6 }], [.4, { L: [.42, .25], R: [-.42, .15], y: -.48, hips: [.2, 0, 0], s: [.35, 0, 0], h: [-.12, 1.02, .5], a: [0, -86], g: -.38, out: .6 }], [1, { ...lift, a: [0, -60], h: [-.3, 1.2, .5] }]);
const landGannet = C('landGannet', [0, { own: true, L: [.24, .1, .2], R: [-.24, 0, .3], y: -.2, hips: [3.0, 0, 0], s: [.6, 0, 0], c: [.3, 0, 0], h: [-.12, 1.6, .5], a: [0, 60], g: -.36, st: -.12 }], [.3, { own: true, L: [.24, .3, .4], R: [-.24, .2, .4], y: -.55, hips: [5.0, 0, 0], s: [.75, 0, 0], c: [.3, 0, 0], h: [-.12, 1.3, .6], a: [0, 40], g: -.36 }], [.55, { L: [.36, .5], R: [-.3, -.4, .08], y: -.44, hips: [TAU + .4, 0, 0], s: [.5, 0, 0], h: [-.2, .65, .72], a: [0, -10], g: -.36 }], [1, { ...lift, y: -.3, hips: [TAU, 0, 0] }]);
const landSix = C('landSix', [0, { L: [.6, .15], R: [-.5, -.3], y: -.54, hips: [.4, 0, 0], s: [.75, -.2, 0], c: [.2, 0, 0], h: [-.3, .5, .6], a: [-35, -11], g: -.35, st: -.18, out: .5 }], [.5, { L: [.6, .15], R: [-.5, -.3], y: -.52, hips: [.4, 0, 0], s: [.7, -.2, 0], c: [.2, 0, 0], h: [-.3, .5, .6], a: [-38, -11], g: -.35, out: .5 }], [1, { ...lift, y: -.28 }]);

// ---------------------------------------------------------------- Seabreaker
const whirl = (x, z, o) => ({ L: [.5, .15], R: [-.5, -.12], y: -.2, hips: [x, 0, z], s: [x * 1.2, 0, z * 1.2], c: [-.1, 0, 0], h: [-.35, 2.02, .1], a: [-90, 10], arm: [-.9, .3, 1.3], fore: -.3, out: .4, ...o });
const seawhirl = C('seawhirl', [0, whirl(.1, .1, { y: -.4, h: [-.6, 1.5, .2] })], [.14, whirl(-.15, .12)], [.27, whirl(-.05, -.2)], [.38, whirl(.16, -.06)], [.48, whirl(.08, .2)], [.57, whirl(-.18, .08)], [.65, whirl(-.05, -.24, { y: -.12 })], [.73, whirl(.18, -.05, { y: -.1 })], [.8, whirl(.06, .24, { y: -.06 })], [.87, whirl(-.2, .05, { y: -.02 })], [1, whirl(-.1, -.1, { y: 0, st: .08 })]);
const seafall = C('seafall', [0, whirl(-.1, 0)], [.16, { ...dropEnd, L: [.44, .2], R: [-.44, .05], y: -.52, hips: [.5, 0, 0], h: [-.15, .8, .5], l: undefined, g: -.35, out: .5 }], [.34, { L: [.2, -.35, .4], R: [-.2, -.45, .5], y: .1, hips: [0, 0, 0], s: [-.5, 0, 0], c: [-.35, 0, 0], h: [-.12, 2.1, -.1], a: [180, 60], g: -.33, st: .16 }], [.5, { L: [.3, -.5, .6], R: [-.3, -.6, .7], y: .1, hips: [.15, 0, 0], s: [-.55, 0, 0], c: [-.35, 0, 0], h: [-.12, 2.0, -.3], a: [180, 45], g: -.33, st: .1 }], [.58, { ...maelEnd, spin: 0, st: -.2 }], [.68, { ...maelEnd, spin: 0, y: -.42 }], [.86, { ...maelEnd, spin: 0 }], [1, { ...lift, y: -.24 }]);

// ---------------------------------------------------------------- shared behaviour
// Leap: the hero is carried by code, not by gravity, so the landing always meets the blow at time b.
const leap = (h, p, a, b, top, dash = 0) => { if (p < b) { const u = ramp(p, a, b), y = Math.sin(Math.min(1, u * 1.5) * Math.PI * .5) * (u < .66 ? 1 : 1 - ((u - .66) / .34) ** 2); h.y = Math.max(.001, y * top); h.vy = 0; if (dash && u > 0) h.impulse(dash); } else if (h.y > 0) { h.y = 0; h.vy = 0; } };
// Paying out chain: from a to b it runs out to n metres, from c to d it comes home
const pay = (n, a, b, c, d) => p => n * ease(p, a, b) * (1 - ease(p, c, d));
// The ground takes the blow: weight, sound and wet marks, no borrowed shapes
const thud = (h, d, o = {}) => { const { x, z } = spot(h, d), r = o.r || 2, n = Math.min(3, Math.ceil((o.n ?? 2) / 2)); for (let i = 0; i < n; i++) { const a = h.yaw + (i + .5) / n * TAU + rand(-.5, .5), k = i ? rand(.5, .9) * r : r * .15; G.fx.marks.add(x + Math.sin(a) * k, z + Math.cos(a) * k, Math.min(1.5, r * (i ? rand(.2, .32) : .42)), a, i ? 1.8 : 1.2); } G.shake = Math.max(G.shake, o.shake || .5); G.audio.boom(o.s || .9); }; // the marks stay half a minute, so few and small
const plunge = (clip, land, o, ink, shake) => { const v = M(clip, .5, o.r, 3.2, o.dmg, { name: o.name, heavy: true, kb: o.kb, up: o.up, plunge: true, stroke: { style: 'slam', size: o.size }, hit(h, w) { w.clip = land(); w.w = null; h.rig.play(w.clip, .5); thud(h, .6, { r: o.r * 1.6, n: 6, shake, s: 1.2 }); G.hitstop = .11; }, ink }); return v; };

// ---------------------------------------------------------------- brushwork
// One wide wet brush. Points are [left, up, forward]; flat lays a stroke on the ground.
const flat = { face: [0, 1, 0], ground: true, drift: [0, 0, 0] }, slow = { drift: [0, .04, 0] };
const swell = (r, a, hump, y = .35, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, t = (a[0] + (a[1] - a[0]) * u) * TAU; return [Math.sin(t) * r, y + hump * Math.sin(u * Math.PI) ** 2, Math.cos(t) * r]; });
const curl = (x, z, r, from, turns, lead) => [...lead, ...Array.from({ length: 13 }, (_, i) => { const u = i / 12, a = (from + turns * u) * TAU, q = r * (1 - u * .8); return [x + Math.sin(a) * q, .08, z + Math.cos(a) * q]; })];
const fan = (n, f) => { for (let i = 0; i < n; i++) f(i, n > 1 ? i / (n - 1) * 2 - 1 : 0); };

export default {
  ground: {
    L: M(haul1, .46, 1, 1.6, 13, { hits: [.38], cancel: .5, lunge: 6, stroke: { style: 'sweep', size: .5 } }),
    LL: M(heave, .46, 1, 1.6, 13, { hits: [.38], cancel: .5, lunge: 6, kb: 5, stroke: { style: 'rise', size: .5 } }),
    LLL: M(fell, .52, 1.1, .9, 22, { hits: [.42], cancel: .52, heavy: true, kb: 5, up: 1.5, lunge: 8, stroke: { style: 'slam', size: .5 }, hit(h) { thud(h, 3, { n: 2, r: 1.4, shake: .3, s: .5 }); } }),
    LLLL: M(sea, .56, 1.1, 2.3, 11, { hits: [.22, .42, .61], cancel: .64, kb: 6, lunge: 6, loose: 12, stroke: { style: 'sweep', size: .45 }, cuts: [[.36, 'sweep', .5], [.55, 'slam', .55]] }),
    LLLLL: M(broach, .6, 1.25, 1.9, 37, { hits: [.46], cancel: .62, kb: 12, up: 5, heavy: true, lunge: 7, stroke: { style: 'spin', size: .6 }, cuts: [[.38, 'slam', .75]], hit(h) { thud(h, 3, { n: 5, r: 3, shake: .6 }); } }),

    // Two steps: up into the air, then either out of the field or straight back down.
    LH: M(weigh, .56, 1.1, 1.3, 22, { name: 'Weigh Anchor', heavy: true, hits: [.42], cancel: .56, up: 12, kb: 1, launch: true, lunge: 5, stroke: { style: 'rise', size: .75 }, hit(h) { spray(h, 2.4, 0, 9, 11); },
      ink: [[.34, (h, F) => F.brush(h, [[0, .1, 2.6], [0, 1.6, 2.9], [0, 3.3, 2.5], [0, 5.2, 1.6]], { w: .3, grow: .13, hold: .16, dry: .34, root: .9, tip: .35, drift: [0, 1.5, 0] })], [.42, (h, F) => F.brush(h, [[1.5, 1.7, 2.5], [1.25, .9, 2.6], [.6, .35, 2.7], [0, .2, 2.7], [-.6, .35, 2.7], [-1.25, .9, 2.6], [-1.5, 1.7, 2.5]], { w: .22, grow: .09, hold: .14, dry: .34, root: .1, tip: .1, drift: [0, 1.5, 0] })]] }), // the sign for an anchor, hoisted
    LHL: M(castoff, .56, 1.25, 1.7, 26, { name: 'Cast Off', heavy: true, hits: [.41], cancel: .58, kb: 19, up: 5, h: 5.5, lunge: 5, stroke: { style: 'spin', size: .7 }, cuts: [[.46, 'thrust', .5]], hit(h, v, i, n) { if (n) { G.shake = .4; G.audio.boom(.7); } },
      ink: [[.28, (h, F, A) => F.brush(h, A.round({ r: [2.4, 3.3], y: [.9, 1.7], from: -.42, to: .2 }), { w: .34, grow: .12, hold: .08, dry: .34, root: .2 })], [.44, (h, F) => { for (const [x, y, d] of [[1.2, 1.9, 0], [.2, 1.5, .04]]) F.brush(h, [[x + .9, y - .3, 2.4], [x, y, 4], [x - .3, y + .5, 8], [x - .3, y + 1.4, 13]], { w: .09, grow: .1, hold: .04, dry: .3, root: .8, delay: d }); }]] }),
    LHH: M(aground, .72, 1.45, 3.2, 40, { name: 'Run Aground', heavy: true, hits: [.4], cancel: .62, kb: 3, h: 7, lunge: 3, stroke: { style: 'rise', size: .3 }, cuts: [[.3, 'slam', .9]], start(h, v) { v.vy = 0; }, hit(h) { smash(h, 8); thud(h, 1.6, { n: 6, r: 3.6, shake: .75, s: 1.1 }); },
      ink: [[.39, (h, F) => { F.brush(h, [[0, .06, .6], [.12, .06, 3], [-.1, .06, 6], [.05, .06, 9]], { ...flat, w: .55, grow: .13, hold: .12, dry: .42, root: .3, tip: .05 }); for (const s of [1, -1]) F.brush(h, [[s * .5, .1, 1.4], [s * 1.2, .55, 2.6], [s * 2.6, .8, 3.6], [s * 4.6, .3, 4]], { w: .22, grow: .12, dry: .36, root: .8, delay: .05 }); }]] }), // a keel through sand, and the sand thrown off it
    // Three: rake them in, then swing them round or blow them up.
    LLH: M(undertow, .66, 1.75, 1.7, 17, { name: 'Undertow', heavy: true, pull: true, hits: [.3, .58], cancel: .68, kb: 6, up: 1.5, lunge: -3, stroke: { style: 'slam', size: .4 }, cuts: [[.4, 'sweep', .7]], tick(h, v, p) { if (p > .28 && p < .72) { haul(h, 4, 5.6, 2.1); grind(h); } },
      ink: [[.34, (h, F) => fan(3, (i, u) => F.brush(h, [[u * 5.4, .07, 6.6], [u * 4.1 + .7, .07, 5.2], [u * 3.3 - .65, .07, 3.9], [u * 2.2 + .5, .07, 2.6], [u * 1.2, .07, 1.3]], { ...flat, w: .6 - Math.abs(u) * .15, grow: .24, hold: .1, dry: .34, root: .12, tip: .5, delay: i * .035 }))]] }),
    LLHL: M(keelhaul, .88, 1.15, 3.2, 17, { name: 'Keelhaul', heavy: true, hits: [.3, .55, .84], cancel: .9, kb: 17, up: 4, lunge: 0, armor: true, stroke: { style: 'sweep', size: .4 }, cuts: [[.42, 'sweep', .5], [.72, 'slam', .85]], tick(h, v, p) { if (p > .1 && p < .72) { swirl(h, 6, 13, 3); grind(h); } }, hit(h, v, i) { if (i === 2) thud(h, 3, { r: 3, n: 4 }); },
      ink: [[.14, (h, F, A) => F.brush(h, A.round({ r: [3.3, 3], y: .09, from: .45, to: 1.35 }), { ...flat, w: .4, grow: .34, hold: .04, dry: .4, root: .1 })], [.46, (h, F, A) => F.brush(h, A.round({ r: [2.7, 2.3], y: .1, from: .5, to: 1.4 }), { ...flat, w: .26, grow: .3, hold: .03, dry: .32, root: .1 })], [.76, (h, F, A) => F.brush(h, A.wheel({ r: 3, y: 1.1, z: .4, x: -.9, turn: .11, from: .4, to: .03 }), { w: .24, grow: .08, hold: .08, dry: .36, root: .05, tip: .8 })]] }),
    LLHH: M(depth, .74, 1.5, 3.2, 44, { name: 'Depth Charge', heavy: true, hits: [.4], cancel: .62, kb: 7, up: 12, lunge: 0, stroke: { style: 'rise', size: .35 }, cuts: [[.31, 'slam', .8], [.46, 'rise', .9]], tick(h, v, p) { leap(h, p, .1, .37, 1.35); }, hit(h) { thud(h, .8, { shake: .75, s: 1.1, r: 3, n: 5 }); },
      ink: [[.37, (h, F, A) => F.brush(h, A.round({ r: 1.5, y: .08, from: .1, to: .95 }).map(([x, y, z]) => [x, y, z + .7]), { ...flat, w: .2, grow: .08, hold: .05, dry: .25 })], [.46, (h, F) => fan(5, (i, u) => F.brush(h, [[u * .5, .1, 1.2], [u * .7, 2.6, 1.3], [u * 1.3, 5.2 - Math.abs(u) * 1.6, 1.4], [u * 2.5, 6.4 - Math.abs(u) * 3, 1.5], [u * 3.3, 5.2 - Math.abs(u) * 3.4, 1.6]].slice(0, u ? 5 : 4), { w: u ? .2 : .42, grow: .12, hold: .05, dry: .36, root: .9, tip: .15, delay: Math.abs(u) * .06, drift: [0, 1, 0] }))]] }), // nothing, nothing, and then the water
    // Four: a charge that ploughs the line in front, then a sweep or a fissure.
    LLLH: M(icebreaker, .88, .9, 1.6, 11, { name: 'Icebreaker', heavy: true, armor: true, hits: [.17, .31, .45, .59, .78], cancel: .84, kb: 15, up: 7, lunge: 13, loose: 8, stroke: { style: 'thrust', size: .4 }, cuts: [[.26, 'thrust', .4], [.4, 'thrust', .45], [.54, 'thrust', .5], [.7, 'rise', .8]], tick(h, v, p) { if (p > .06 && p < .66) { h.impulse(13); haul(h, 2, 2.6, 2.6, 14, 20); } }, hit(h, v, i) { if (i === 4) thud(h, 2, { r: 2.6, n: 4 }); else G.audio.boom(.35); },
      ink: [.16, .3, .44, .58].map((p, k) => [p, (h, F) => { for (const s of [1, -1]) { const q = (k % 2 ? s : -s) > 0 ? 1 : .6; F.brush(h, [[0, .35, 3.5], [s * .8 * q, .5, 2.9], [s * 2.3 * q, .9 * q, 1.9], [s * 3.2 * q, .4, .9]], { w: .2 * q, grow: .06, hold: .03, dry: .26, root: .9 }); } }]).concat([[.73, (h, F) => fan(4, (i, u) => F.brush(h, [[u * .9, .1, 2.6], [u * 1.6, 1.6, 2.9], [u * 2.7, 3.2 - Math.abs(u), 2.5]], { w: .34, grow: .08, hold: .1, dry: .34, root: .7, tip: .5, delay: i * .02 }))]]) }),
    LLLHL: M(broadside, .62, 1.4, 3.2, 21, { name: 'Broadside', heavy: true, hits: [.32, .56], cancel: .68, kb: 14, lunge: 4, stroke: { style: 'thrust', size: .6 }, cuts: [[.4, 'spin', .8]], hit(h) { G.audio.boom(.7); G.shake = Math.max(G.shake, .4); },
      ink: [[.29, (h, F) => fan(4, (i, u) => F.brush(h, [[u * 1.7, 1.0, 2], [u * 2.9, 1.3, 3.8], [u * 4.6, 1.2, 6]], { w: .2, grow: .05, hold: .03, dry: .3, root: 1, tip: .05, delay: i * .04, ...slow }))], [.53, (h, F) => fan(5, (i, u) => F.brush(h, [[-u * 2.1, 1.3, 2], [-u * 3.7, 1.9, 4.2], [-u * 6, 1.7, 7]], { w: .26, grow: .05, hold: .04, dry: .34, root: 1, tip: .05, delay: i * .035, ...slow }))]] }), // her guns, one after another down the side
    LLLHH: M(fault, .86, .95, .8, 26, { name: 'Fault Line', heavy: true, hits: [.37], cancel: .72, kb: 5, up: 6, lunge: 6, stroke: { style: 'slam', size: .8 }, cuts: [[.47, 'slam', .6]], hit(h) { thud(h, 3, { n: 2, r: 1.6 }); }, tick(h, v, p) { run(h, v, p, .37, .68, 6, 4.6, 14, 2.4, 15); },
      ink: [[.37, (h, F) => { const P = [[0, 1.4], [1.3, 2.3], [-1, 3.5], [1.7, 5], [-1.3, 6.6], [1.8, 8.6], [-1.5, 10.6], [1.1, 13], [0, 15]].flatMap(([x, z]) => [[x - .05, .06, z - .06], [x, .06, z], [x + .05, .06, z + .06]]); F.brush(h, P, { ...flat, w: .42, grow: .32, hold: .16, dry: .4, root: .9, tip: .25 }); }], [.42, (h, F) => { for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = 2.4 + i * 1.7, k = 1 + i * .12; F.brush(h, [[s * .5, .05, z], [s * 1.1 * k, .9 * k, z + .1], [s * 2.1 * k, 1.5 * k, z + .2]], { w: .34, grow: .05, hold: .07, dry: .32, root: 1, tip: .15, delay: i * .045, drift: [0, 0, 0] }); } }], [.5, (h, F) => { for (const [x, z, s] of [[-1, 3.5, -1], [1.7, 5, 1], [-1.3, 6.6, -1], [1.8, 8.6, 1]]) F.brush(h, [[x, .06, z], [x + s * 1.2, .06, z + .3], [x + s * 1.7, .06, z + 1.2], [x + s * 3.2, .06, z + 1.5]], { ...flat, w: .2, grow: .08, hold: .12, dry: .36, root: 1, tip: 0, delay: (z - 4) * .012 }); }]] }),
    // Five: a wall of water, then its backwash or a second swell.
    LLLLH: M(breakwater, .78, 1.1, 1.5, 22, { name: 'Breakwater', heavy: true, hits: [.41], cancel: .6, kb: 9, up: 5, lunge: 3, stroke: { style: 'rise', size: .4 }, cuts: [[.34, 'slam', .85]], hit(h) { thud(h, 1.4, { r: 2, n: 3, shake: .6 }); const c = Math.cos(h.yaw), s = Math.sin(h.yaw); for (const k of [-1, 0, 1]) G.fx.wave({ ...h.pose, y: 0, x: h.x + s * 1.5 + c * 3 * k, z: h.z + c * 1.5 - s * 3 * k, r: 2, sp: 17, l: .6, dmg: 9 * h.dmg, heavy: true, up: 4, kb: 11, col: k ? h.c.col : SEA }); },
      ink: [[.4, (h, F) => fan(7, (i, u) => F.brush(h, [[u * 3.6, .05, 2.9 - u * u * .9], [u * 3.65, 1.3, 3 - u * u * .9], [u * 3.7, 2.5 - u * u * .8, 2.8 - u * u * .9]], { w: .24, grow: .07, hold: .12, dry: .34, root: 1, tip: .55, delay: Math.abs(u) * .09, ...slow }))]] }), // seven piles, driven from the middle out
    LLLLHL: M(backwash, .84, 2.1, 1.3, 16, { name: 'Backwash', heavy: true, pull: true, hits: [.31, .67], cancel: .76, kb: 6, up: 1.5, lunge: 0, armor: true, stroke: { style: 'sweep', size: .55 }, cuts: [[.58, 'sweep', .65]], tick(h, v, p) { if ((p > .16 && p < .4) || (p > .52 && p < .78)) haul(h, 5, 6, 2, 8, 18); },
      ink: [[.17, (h, F) => F.brush(h, curl(-2.6, .2, 1.1, .1, -1.15, [[-.7, .08, 6.4], [-1.2, .08, 4.4], [-1.8, .08, 2.4]]), { ...flat, w: .34, grow: .22, hold: .1, dry: .38, root: .1, tip: .3 })], [.55, (h, F) => F.brush(h, curl(2.6, .2, 1.1, -.1, 1.15, [[.7, .08, 6.4], [1.2, .08, 4.4], [1.8, .08, 2.4]]), { ...flat, w: .34, grow: .22, hold: .1, dry: .38, root: .1, tip: .3 })]] }), // the hole an oar leaves in the water, right and then left
    LLLLHH: M(sumo, .76, 1.7, 3.2, 44, { name: 'Second Swell', heavy: true, hits: [.42], cancel: .64, kb: 10, up: 8, lunge: 0, armor: true, loose: 11, stroke: { style: 'slam', size: .3 }, cuts: [[.36, 'slam', 1]], hit(h) { thud(h, 0, { shake: .8, r: 4, n: 7 }); }, tick(h, v, p) { steps(v, p, .1, .14, 1, () => { G.audio.boom(.4); G.shake = Math.max(G.shake, .2); }); },
      ink: [[.14, (h, F, A) => F.brush(h, A.round({ r: 1.7, y: .07, from: .1, to: .85 }), { ...flat, w: .13, grow: .1, hold: .04, dry: .25 })], [.42, (h, F, A) => fan(3, i => F.brush(h, A.round({ r: 3 + i * 2.2, y: .07, from: i * .37, to: i * .37 + .88 }), { ...flat, w: .42 - i * .1, grow: .14, hold: .08, dry: .36, delay: i * .07, root: .6 }))]] }),
    // Six: the anchor comes down out of the sky on its chain.
    LLLLLH: M(dropped, 1.1, 2, 3.2, 62, { name: 'Drop Anchor', heavy: true, armor: true, hits: [.58], cancel: .8, kb: 10, up: 11, lunge: 4, chain: pay(3.2, .2, .42, .6, .76), loose: 11, stroke: { style: 'rise', size: .6 }, cuts: [[.5, 'slam', 1]], tick(h, v, p) { leap(h, p, .16, .56, 3.2, 5); }, hit(h) { thud(h, 3, { shake: .9, s: 1.3, r: 5, n: 8 }); G.hitstop = .12; G.cut = { roll: .04, fov: 5 }; },
      ink: [[.53, (h, F) => { F.brush(h, [[.1, 12, 3.6], [0, 8, 3.5], [.06, 4, 3.4], [0, .1, 3.4]], { ground: true, w: .55, grow: .06, hold: .07, dry: .34, root: .15, tip: .95, drift: [0, 0, 0] }); F.brush(h, [[.7, 10, 3.6], [.62, 5, 3.5], [.6, .1, 3.4]], { ground: true, w: .1, grow: .07, hold: .12, dry: .36, root: .2, tip: .7, red: true, drift: [0, 0, 0] }); }], [.58, (h, F) => fan(7, (i, u) => { const a = u * 2.3, s = Math.sin(a), c = Math.cos(a); F.brush(h, [[s * 1, .08, 3.4 + c * 1], [s * 3, .08, 3.4 + c * 3], [s * 5.4, .08, 3.4 + c * 5.4]], { ...flat, w: .3, grow: .08, hold: .08, dry: .36, root: .9, tip: .05 }); })]] }),

    H: M(boathook, .52, 1.7, .5, 34, { name: 'Boathook', heavy: true, hits: [.32], cancel: .5, lunge: 18, kb: 7, up: 1.5, loose: 14, stroke: { style: 'thrust', size: .7 },
      ink: [[.27, (h, F) => F.brush(h, [[-1.5, 1.0, .6], [-1.1, 1.3, 2.4], [-.6, 1.7, 4.6], [.1, 2.0, 6.4], [1.1, 2.0, 6.9], [1.8, 1.7, 5.9], [1.6, 1.3, 4.9]], { w: .22, grow: .1, hold: .1, dry: .34, root: .6, tip: .3 })]] }), // one line, with the barb on the end of it
    HL: M(reelin, .58, 1.9, .9, 20, { name: 'Reel In', heavy: true, pull: true, hits: [.38], cancel: .6, kb: 8, up: 1.5, lunge: -6, dir: p => at(4 * Math.sin(p * 20), -5 + 20 * ease(p, .46, .6)), chain: p => 2.6 * (1 - ease(p, .1, .2) * .34 - ease(p, .26, .36) * .33 - ease(p, .42, .54) * .33), stroke: { style: 'flick', size: .4 }, cuts: [[.26, 'flick', .45], [.42, 'sweep', .6]], tick(h, v, p) { if (p > .1 && p < .7) haul(h, 5, 4.6, 1.9, 10, 20); },
      ink: [.12, .29, .45].map((p, i) => [p, (h, F, A) => { F.brush(h, [[.1, 1.15, 7 - i * 1.5], [.02, 1.05, 5.4 - i * 1.4], [0, 1.15, 3.6 - i * .9]], { w: .11, grow: .06, hold: .03, dry: .22, root: .1, tip: .8 }); F.brush(h, A.round({ r: .62 - i * .06, y: .16 + i * .2, from: .05 + i * .3, to: 1.0 + i * .3 }).map(([x, y, z]) => [x + 1.25, y, z - .1]), { w: .09, grow: .08, hold: .3 - i * .06, dry: .3, drift: [0, 0, 0] }); }]) }), // three dashes coming home, three loops of line on the deck
    HLH: M(stove, .72, 1.35, 1.5, 48, { name: 'Stove In', heavy: true, hits: [.44], cancel: .64, kb: 15, lunge: 6, loose: 11, stroke: { style: 'sweep', size: .35 }, cuts: [[.38, 'slam', .95]], hit(h) { thud(h, 3, { shake: .75, r: 2, n: 4, s: 1.1 }); G.hitstop = .1; },
      ink: [[.44, (h, F) => fan(8, i => { const a = i / 8 * TAU + .3, r = i % 2 ? 2.3 : 1.5, s = Math.sin(a), c = Math.cos(a); F.brush(h, [[s * .35, 1.3 + c * .3, 3.6], [s * r * .6, 1.3 + c * r * .5, 3.8], [s * r, Math.max(.1, 1.3 + c * r * .9), 4]], { w: i % 2 ? .12 : .2, grow: .035, hold: .1, dry: .32, root: 1, tip: .1, drift: [0, 0, 0] }); })]] }), // planks, broken outward
    HH: M(hawser, .86, 2.35, .3, 19, { name: 'Hawser', heavy: true, hits: [.36, .62], cancel: .74, kb: 6, up: 1.5, pull: true, lunge: 0, chain: pay(5.6, .24, .37, .54, .74), stroke: { style: 'thrust', size: .75 }, cuts: [[.52, 'sweep', .7]], tick(h, v, p) { if (p > .54 && p < .78) haul(h, 6, 5.6, 1.9, 10, 24); }, hit(h, v, i) { if (!i) thud(h, 8, { shake: .3, n: 2, r: 1.8, s: .6 }); },
      ink: [[.29, (h, F) => { for (const s of [1, -1]) F.brush(h, Array.from({ length: 15 }, (_, i) => [-1.4 + i * .1 + Math.sin(i * 1.25) * .26 * s, 1.0 + i * .1 + Math.cos(i * 1.25) * .26 * s, 1 + i * .6]), { w: .11, grow: .12, hold: .1, dry: .28, root: .8, tip: .5 }); }], [.56, (h, F) => F.brush(h, [[.1, .5, 9.4], [.5, 1.5, 7.2], [-.35, .7, 5.2], [.25, 1.6, 3.4], [0, 1.4, 1.4]], { w: .15, grow: .13, hold: .05, dry: .3, root: .1, tip: .7 })]] }), // two strands laid up, then the jerk running down them
    HHL: M(capstan, .94, 1.5, 3.2, 16, { name: 'Capstan', heavy: true, hits: [.24, .46, .68], cancel: .82, kb: 13, lunge: 0, armor: true, chain: pay(1.7, .04, .26, .78, .92), stroke: { style: 'spin', size: .45 }, cuts: [[.3, 'spin', .55], [.54, 'spin', .65]], tick(h, v, p) { if (p > .1 && p < .8) grind(h); }, hit() { G.audio.boom(.4); },
      ink: [.12, .34, .56].map((p, i) => [p, (h, F, A) => F.brush(h, A.round({ r: 4.3 - i * .45, y: .35 + i * .6, from: -.25 + p * 2.6, to: .7 + p * 2.6 }), { w: .19 - i * .02, grow: .22, hold: .12 - i * .03, dry: .34, root: .3, tip: .3, drift: [0, 0, 0] })]) }), // three turns of cable on the drum
    HHH: M(deadweight, .9, 0, 1, 56, { name: 'Dead Weight', heavy: true, hits: [.52], cancel: .7, lunge: 0, chain: pay(3.3, .12, .36, .66, .86), stroke: { style: 'rise', size: .5 }, cuts: [[.42, 'slam', 1]], hit(h, v) { blow(h, 5.6, 5, v.dmg, { kb: 11, up: 11 }); thud(h, 5.8, { shake: .9, s: 1.3, r: 4.6, n: 6 }); G.cut = { fov: 4 }; },
      ink: [[.38, (h, F) => F.brush(h, [[-2.4, .7, -1.6], [-2.5, 3.6, -1.2], [-1.9, 5.7, .4], [-.8, 5.6, 3], [0, 3.2, 5.2], [0, .15, 6]], { w: .28, grow: .13, hold: .04, dry: .36, root: .05, tip: 1 })], [.53, (h, F) => { for (const s of [1, -1]) F.brush(h, [[s * 2.6, .5, 4.6], [s * 1.6, .1, 5.6], [s * .3, .07, 5.9]], { w: .5, grow: .05, hold: .12, dry: .34, root: .2, tip: 1, drift: [0, 0, 0] }); }]] }),

    full: M(groundswell, .9, 2.3, 3.2, 75, { name: 'Groundswell', heavy: true, armor: true, hits: [.47], cancel: .62, kb: 10, up: 9, lunge: 5, stroke: { style: 'rise', size: .5 }, cuts: [[.41, 'slam', 1], [.56, 'sweep', .6]], hit(h) { thud(h, .8, { shake: .9, s: 1.3, r: 5, n: 8 }); G.hitstop = .11; G.cut = { fov: 5 }; },
      ink: [[.48, (h, F) => { fan(3, i => { F.brush(h, swell(3.6 + i * 2.7, [-.21 + i * .02, .21 - i * .02], 1.7 - i * .35), { w: .46 - i * .09, grow: .14, hold: .06, dry: .34, root: .1, tip: .1, delay: i * .1, drift: [0, .5, 0] }); if (i < 2) F.brush(h, swell(3.6 + i * 2.7, [.36, .64], .9), { w: .26, grow: .12, dry: .3, root: .1, tip: .1, delay: i * .1 }); }); }]] }), // three rollers going out from him
    fullL: M(pry, .62, 1.5, 1.6, 30, { name: 'Break Ground', heavy: true, hits: [.38], cancel: .6, kb: 2, up: 12, launch: true, lunge: 4, stroke: { style: 'slam', size: .5 }, cuts: [[.3, 'rise', .85]], hit(h) { thud(h, 2.8, { r: 2.6, n: 5 }); },
      ink: [[.35, (h, F) => fan(5, (i, u) => F.brush(h, [[u * .5, .05, 2.6], [u * 1.1, 1.1, 3 - Math.abs(u) * .3], [u * 2.1, 2.7 - Math.abs(u) * .9, 3.3 - Math.abs(u) * .6], [u * 2.9, 3 - Math.abs(u) * 1.6, 3.4]], { w: .4 - Math.abs(u) * .14, grow: .07, hold: .06, dry: .34, root: 1, tip: .2, delay: ((i * 3) % 5) * .02, drift: [0, .8, 0] }))]] }), // sods
    fullH: M(maelstrom, 1.2, 1.8, 3.2, 11, { name: 'Maelstrom', heavy: true, armor: true, pull: true, hits: [.2, .36, .52, .66], cancel: .9, kb: 3, lunge: 0, chain: pay(1.5, .06, .3, .58, .7), stroke: { style: 'spin', size: .5 }, cuts: [[.28, 'spin', .6], [.44, 'spin', .7], [.58, 'spin', .8], [.73, 'slam', 1]], tick(h, v, p) { if (p < .72) swirl(h, 9, 9, 3.4 - p * 1.6); steps(v, p, .78, .8, 1, () => { blow(h, .5, 7, 40, { kb: 16, up: 8 }); thud(h, 2.4, { r: 5, n: 8, shake: .9, s: 1.3 }); G.cut = { roll: -.05, fov: 5 }; }); },
      ink: [[.08, (h, F, A) => F.brush(h, A.round({ r: [5.6, 3], y: [.15, 1.6], from: 0, to: 1.7 }), { w: .32, grow: .5, hold: .02, dry: .34, root: .1 })], [.36, (h, F, A) => F.brush(h, A.round({ r: [4.6, 2.2], y: [.6, 4.2], from: .5, to: 2.3 }), { w: .24, grow: .42, hold: .02, dry: .32, root: .1 })], [.77, (h, F, A) => { F.brush(h, A.wheel({ r: 3.4, y: 1.4, z: .2, from: .42, to: -.03 }), { w: .4, grow: .06, hold: .08, dry: .36, root: .05, tip: .9 }); F.brush(h, A.round({ r: [2.6, 6.6], y: .08, from: .1, to: 1.0 }), { ...flat, w: .4, grow: .16, hold: .05, dry: .36, root: .8 }); }]] }),

    GL: M(gunwale, .42, 1.1, 1.9, 17, { name: 'Gunwale', heavy: true, hits: [.33], cancel: .5, lunge: 9, kb: 11, up: 1.5, stroke: { style: 'thrust', size: .55 }, hit(h, v, i, n) { if (n) G.audio.boom(.5); },
      ink: [[.29, (h, F) => F.brush(h, [[2.4, 1.55, 1.5], [1.2, 1.62, 2.2], [0, 1.6, 2.4], [-1.2, 1.62, 2.2], [-2.4, 1.55, 1.5]], { w: .3, grow: .07, hold: .08, dry: .3, root: .6, tip: .5, drift: [Math.sin(h.yaw) * 3, 0, Math.cos(h.yaw) * 3] })]] }), // the rail itself, shoved on ahead
    GLL: M(buoy, .52, .95, 1.1, 22, { name: 'Ring the Buoy', heavy: true, hits: [.36], cancel: .54, up: 11, kb: 1.5, launch: true, lunge: 9, brk: 10, stroke: { style: 'rise', size: .65 }, hit(h, v, i, n) { if (n) G.audio.boom(.6); },
      ink: [[.3, (h, F) => F.brush(h, [[-.6, .4, 1.2], [-.3, 1.1, 2], [0, 2.2, 2]], { w: .2, grow: .06, hold: .04, dry: .26, root: .2, tip: .7 })], [.37, (h, F, A) => { for (const [r, d] of [[.75, 0], [1.35, .07], [2.0, .14]]) F.brush(h, A.wheel({ r, x: 0, y: 3, z: 2, from: .3 + d, to: 1.18 + d, turn: .25 }), { w: .15 - d * .5, grow: .09, hold: .05, dry: .28, delay: d }); }]] }), // a bell note, going out in rings
    GLH: M(capsize, .64, 1.4, 1.8, 32, { name: 'Capsize', heavy: true, hits: [.38], cancel: .6, up: 9, kb: 4, lunge: 6, loose: 8, dir: p => at(-130 + 330 * ease(p, .14, .62) - 70 * ease(p, .66, .95), 30 - 44 * ease(p, .1, .24) + 4 * ease(p, .5, .7)), stroke: { style: 'spin', size: .7 }, cuts: [[.46, 'slam', .5]], tick(h, v, p) { if (p > .2 && p < .55) grind(h); }, hit() { G.audio.boom(.6); },
      ink: [[.2, (h, F, A) => F.brush(h, A.round({ r: 3.3, y: [.7, .4], from: -.28, to: .42 }), { w: .26, grow: .2, hold: .03, dry: .3, root: .2 })], [.3, (h, F) => F.brush(h, [[3, .15, .4], [2.5, 1.9, 1.1], [1, 3.3, 1.4], [-1, 3.3, 1.4], [-2.5, 1.9, 1.1], [-3, .15, .4]], { w: .34, grow: .14, hold: .08, dry: .36, root: .4, tip: .4, drift: [0, -.9, 0] })]] }), // a hull, keel to the sky, settling
    GH: M(harbour, .7, 1.5, 3.2, 34, { name: 'Harbour Wall', heavy: true, armor: true, hits: [.4], cancel: .6, lunge: 0, kb: 12, up: 5, loose: 11, stroke: { style: 'slam', size: .85 }, hit(h) { thud(h, .9, { r: 1.6, n: 3, shake: .7, s: 1.1 }); },
      ink: [[.41, (h, F) => { const c = [[3, 3.2], [-3, 3.2], [-3, -2.4], [3, -2.4]]; c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 4]; F.brush(h, [0, .33, .66, 1].map(u => [x + (x2 - x) * u, .1, z + (z2 - z) * u]), { ...flat, w: .34, grow: .07, hold: .1, dry: .36, root: 1, tip: .7, delay: i * .035 }); F.brush(h, [[x, .05, z], [x, .9, z], [x, 1.8, z]], { w: .26, grow: .06, hold: .1, dry: .34, root: 1, tip: .8, delay: i * .035, drift: [0, 0, 0] }); }); }]] }), // four walls and four bollards

    DL: M(dragline, .52, 1.25, 1.8, 24, { name: 'Drag Line', heavy: true, hits: [.46], cancel: .6, lunge: 15, kb: 7, up: 3, stroke: { style: 'sweep', size: .3 }, cuts: [[.38, 'sweep', .75]], tick(h, v, p) { if (p < .34) { h.impulse(15); grind(h); grind(h); } },
      ink: [[.35, (h, F) => F.brush(h, [[-.7, .08, -6.5], [-.8, .08, -4], [-1.5, .1, -2.2], [-2.8, .4, -.2], [-2.7, .8, 1.7], [-1, 1, 3.1], [1.2, 1.2, 3.1], [2.8, 1.6, 1.4]], { w: .26, grow: .17, hold: .05, dry: .36, root: .1, tip: .4 })]] }), // the furrow, and where it went when he stopped
    DLL: M(boarding, .56, .95, .9, 28, { name: 'Boarding Kick', heavy: true, hits: [.35], cancel: .6, lunge: 11, kb: 21, up: 3, brk: 12, stroke: { style: 'thrust', size: .85 }, hit(h, v, i, n) { if (n) G.audio.boom(.7); },
      ink: [[.33, (h, F) => { F.brush(h, [[.15, 1.2, 3.8], [.02, 2, 4.1], [-.12, 3, 4]], { w: .5, grow: .04, hold: .1, dry: .3, root: .9, tip: .8, drift: [Math.sin(h.yaw) * 5, 0, Math.cos(h.yaw) * 5] }); for (const [x, y, l] of [[1.1, .8, 5], [-1.2, 1.25, 6.4], [.9, 2.1, 5.6]]) F.brush(h, [[x, y, 2.7], [x * 1.1, y, 4], [x * 1.3, y, l]], { w: .08, grow: .06, hold: .02, dry: .24, root: .9, delay: .03 }); }]] }), // a sole
    DLH: M(overboard, .72, 1.35, 1.1, 38, { name: 'Overboard', heavy: true, hits: [.38], cancel: .64, lunge: 7, pull: true, kb: 9, up: 11, stroke: { style: 'rise', size: .8 }, cuts: [[.48, 'slam', .5]], hit(h) { spray(h, 2.6, 0, 10, 13); G.audio.boom(.6); }, tick(h, v, p) { steps(v, p, .52, .54, 1, () => thud(h, -3.2, { r: 1.8, n: 3, shake: .35, s: .5 })); },
      ink: [[.31, (h, F) => { F.brush(h, [[-.3, .3, 3.2], [-.8, 2.2, 3.1], [-1.3, 4, 1.6], [-1.7, 4.3, -.6], [-1.6, 2.8, -2.6], [-1.2, .4, -3.4]], { w: .28, grow: .15, hold: .05, dry: .36, root: .7, tip: .2 }); F.brush(h, [[.5, .6, 2.9], [1, 2.5, 2.3], [1.5, 3.4, .4], [1.7, 2.4, -1.9]], { w: .1, grow: .14, dry: .3, delay: .03 }); }], [.52, (h, F) => { for (const s of [1, -1]) F.brush(h, [[s * .4, .1, -3.6], [s * 1.2, 1.1, -3.8], [s * 2, .9, -3.9], [s * 2.1, .4, -3.7]], { w: .15, grow: .08, dry: .28, root: .8 }); }]] }),
    DH: M(shoulder, .56, .95, 1.4, 20, { name: 'Shoulder of Stone', heavy: true, armor: true, hits: [.14, .43], cancel: .58, lunge: 22, kb: 18, up: 4, brk: 10, stroke: { style: 'sweep', size: .4 }, cuts: [[.36, 'thrust', .9]], tick(h, v, p) { if (p < .4) { h.impulse(20); haul(h, 1.6, 1.8, 2.2, 14, 22); } }, hit(h, v, i, n) { if (i && n) thud(h, 1.8, { n: 3, r: 1.6 }); },
      ink: [[.41, (h, F) => { F.brush(h, [[1.7, 2.7, 1.2], [.9, 2.1, 2.3], [.05, 1.35, 2.9]], { w: .36, grow: .05, hold: .1, dry: .34, root: .5, tip: .9, drift: [0, 0, 0] }); F.brush(h, [[-1.7, .3, 1.2], [-.9, .7, 2.3], [-.05, 1.2, 2.9]], { w: .36, grow: .05, hold: .1, dry: .34, root: .5, tip: .9, drift: [0, 0, 0] }); for (const [x, y] of [[.7, .6], [-.8, 2.2], [1.6, 1.4]]) F.brush(h, [[x, y, 2.6], [x * 1.4, y * 1.05, 3.4]], { w: .17, grow: .04, hold: .06, dry: .26, root: 1, tip: .3, delay: .04 }); }]] }), // two slabs and the chips off them
    DHL: M(figurehead, .54, .75, 1, 34, { name: 'Figurehead', heavy: true, hits: [.36], cancel: .58, lunge: 9, kb: 10, brk: 30, stroke: { style: 'thrust', size: .6 }, hit(h, v, i, n) { if (n) { G.hitstop = .12; G.audio.boom(.6); G.shake = .5; } },
      ink: [[.35, (h, F) => { for (const s of [1, -1]) { F.brush(h, [[s * .15, 1.55, 2], [s * 1, 2.2, 1.5], [s * 2, 2.5, .3], [s * 2.7, 2.3, -1.3]], { w: .2, grow: .1, hold: .08, dry: .34, root: .9 }); F.brush(h, [[s * .2, 1.2, 2], [s * 1.1, 1.3, 1.6], [s * 2.1, 1.1, .5]], { w: .1, grow: .09, dry: .3, root: .9, delay: .03 }); } F.brush(h, [[.3, 1.75, 2.1], [0, 1.6, 2.3], [-.35, 1.5, 2.1]], { w: .13, grow: .03, hold: .1, dry: .28, red: true, root: .6, tip: .3 }); }]] }), // the bow wave parting at his brow
    DHH: M(hulldown, .84, 1.3, 3.2, 46, { name: 'Hull Down', heavy: true, armor: true, hits: [.53], cancel: .76, lunge: 6, kb: 9, up: 9, stroke: { style: 'rise', size: .5 }, cuts: [[.47, 'slam', .95]], tick(h, v, p) { leap(h, p, .1, .51, 1.7, 9); }, hit(h) { thud(h, 0, { shake: .85, s: 1.2, r: 3.2, n: 6 }); },
      ink: [[.52, (h, F) => { for (const s of [1, -1]) { F.brush(h, [[s * .5, .08, -3.4], [s * 2, .08, -2.3], [s * 2.6, .08, 0], [s * 1.8, .08, 2.6], [0, .08, 5]], { ...flat, w: .36, grow: .13, hold: .1, dry: .36, root: .5, tip: .3 }); fan(3, (i, u) => F.brush(h, [[s * 2.7, .1, u * 1.7], [s * 3.6, 1.1, u * 2.1], [s * 4.5, .8, u * 2.5]], { w: .15, grow: .07, dry: .28, root: .9, delay: .04 + i * .02 })); } }]] }), // her lines, and the water she pushes out

    C: M(tide, .66, 1.4, 1.7, 37, { name: 'Turn the Tide', heavy: true, armor: true, hits: [.19, .46], cancel: .62, lunge: 13, kb: 10, up: 3, brk: 18, stroke: { style: 'sweep', size: .55 }, cuts: [[.36, 'sweep', .85]], hit(h, v, i) { if (i) thud(h, 2.8, { shake: .6, n: 3, r: 2 }); },
      ink: [[.12, (h, F, A) => F.brush(h, A.round({ r: [3.2, 2.5], y: [1.2, 2.1], from: -.2, to: .3 }), { w: .28, grow: .12, hold: .1, dry: .34, root: .15, tip: .5 })], [.37, (h, F, A) => F.brush(h, A.round({ r: [2.6, 4.2], y: [.7, .25], from: .34, to: -.42 }), { w: .44, grow: .16, hold: .06, dry: .36, root: .5, tip: .05 })]] }), // one crescent, and a greater one back through it
    CL: M(paddle, .84, 1.15, .9, 15, { name: 'Paddlewheel', heavy: true, hits: [.2, .38, .56, .74], cancel: .84, lunge: 6, kb: 8, up: 2, loose: 14, dir: p => { const a = p > .74 ? -.1 : -(p - .2) / .18 * TAU; return [.12, Math.max(-.5, Math.sin(a)), Math.cos(a)]; }, stroke: { style: 'spin', size: .4 }, cuts: [[.34, 'slam', .4], [.52, 'slam', .45], [.7, 'slam', .55]], tick(h, v, p) { if (p < .78) h.impulse(6.5); }, hit(h, v, i) { thud(h, 2.8, { n: 1, r: 1.3, shake: .28, s: .4 }); },
      ink: [.15, .33, .51, .69].map((p, i) => [p, (h, F) => { const x = i % 2 ? .85 : -.85; F.brush(h, [[x * .8, 3.5, .6], [x, 3, 2.3], [x * 1.1, 1.5, 3.4], [x, .1, 3.3]], { w: .24, grow: .08, hold: .02, dry: .26, root: .15, tip: .9, drift: [0, -.6, 0] }); }]) }), // four floats of the wheel, left and right
    CH: M(noharbour, 1, 2.3, 1.8, 78, { name: 'No Safe Harbour', heavy: true, armor: true, hits: [.45], cancel: .72, lunge: 0, kb: 15, up: 5, chain: pay(5, .08, .34, .64, .84), stroke: { style: 'sweep', size: .4 }, cuts: [[.33, 'sweep', 1]], tick(h, v, p) { if (p > .24 && p < .62) { grind(h); grind(h); } }, hit(h) { G.shake = .85; G.audio.boom(1.1); G.cut = { roll: .05, fov: 4 }; },
      ink: [[.32, (h, F, A) => { F.brush(h, A.round({ r: [5.6, 6.8], y: [1.5, .5], from: -.4, to: .34, n: 26 }), { w: .46, grow: .2, hold: .06, dry: .38, root: .05, tip: .2 }); F.brush(h, A.round({ r: [5, 6], y: [1.4, .5], from: -.24, to: .28, n: 20 }), { w: .08, grow: .18, hold: .1, dry: .36, red: true, delay: .04 }); }]] }),
  },
  air: {
    L: M(swoop, .4, 1.05, 1.8, 15, { hits: [.35], cancel: .55, up: 5.5, h: 3.5, kb: 1, lunge: 4, stroke: { style: 'sweep', size: .45 } }),
    LL: M(gale, .4, 1.05, 1.8, 15, { hits: [.4], cancel: .55, up: 5.5, h: 3.5, kb: 1, lunge: 4, stroke: { style: 'spin', size: .5 } }),
    LLL: M(squall, .56, 1.2, 3.2, 12, { hits: [.22, .42, .62], cancel: .72, up: 6, h: 3.5, kb: 2, vy: 5, lunge: 3, stroke: { style: 'spin', size: .45 }, cuts: [[.34, 'spin', .5], [.54, 'spin', .5]] }),
    LLLL: M(deck, .5, 1.2, 1.4, 26, { name: 'Hammer the Deck', heavy: true, hits: [.39], cancel: .6, h: 4.5, kb: 8, vy: 4.5, lunge: 4, dir: p => { const a = -(p - .4) / .3 * TAU - .9; return p > .4 ? at(0, -52) : [0, Math.sin(a), Math.cos(a)]; }, stroke: { style: 'spin', size: .4 }, cuts: [[.34, 'slam', .8]], hit(h) { smash(h, 6); G.audio.boom(.6); },
      ink: [[.31, (h, F) => F.brush(h, [[0, 4.4, -.6], [0, 4.1, 1.4], [0, 2.4, 2.8], [0, -.2, 2.7]], { w: .32, grow: .08, hold: .05, dry: .32, root: .1, tip: 1 })], [.4, (h, F) => F.brush(h, [[2.3, -.35, 2.6], [.8, -.42, 2.9], [-.8, -.42, 2.9], [-2.3, -.35, 2.6]], { w: .26, grow: .06, hold: .08, dry: .3, root: .7, tip: .3, drift: [0, 0, 0] })]] }), // the nail and the plank
    LH: M(sounding, .7, 0, 1, 30, { name: 'Sounding Line', heavy: true, hits: [.36], cancel: .66, vy: 7, lunge: 0, stroke: { style: 'flick', size: .3 }, cuts: [[.27, 'thrust', .8]], tick(h, v, p) { v.out = Math.max(.4, (h.y + .5) / 1.13 - 1) * ease(p, .24, .35) * (1 - ease(p, .56, .8)); }, start(h, v) { v.out = 0; v.chain = () => v.out; }, hit(h, v) { blow(h, 1.2, 5.6, v.dmg, { up: 10, kb: 3 }); thud(h, .5, { r: 2.4, n: 4 }); },
      ink: [[.3, (h, F, A) => { const n = Math.min(6, Math.ceil(h.y)); F.brush(h, [[-.55, 1, .4], [-.52, -h.y * .4, .42], [-.55, -h.y + .1, .4]], { w: .07, grow: .1, hold: .12, dry: .34, root: .8, tip: 1, drift: [0, 0, 0] }); for (let i = 0; i < n; i++) F.brush(h, [[-.2, .3 - i, .4], [-.6, .34 - i, .4], [-1.05, .28 - i, .4]], { w: .075, grow: .04, hold: .1, dry: .3, root: .9, tip: .3, delay: .03 + i * .025, drift: [0, 0, 0] }); }], [.36, (h, F, A) => { for (const r of [1.6, 3.4]) F.brush(h, A.round({ r, y: .07, from: r, to: r + .86 }), { ...flat, w: .2, grow: .12, hold: .06, dry: .34, delay: r * .02 }); }]] }), // marked at every fathom
    LLH: M(hauldown, .54, 1.3, 2, 24, { name: 'Haul Down', heavy: true, hits: [.38], cancel: .6, h: 5, kb: 4, pull: true, vy: 5, lunge: 2, stroke: { style: 'slam', size: .75 }, hit(h) { smash(h, 7); G.shake = .3; G.audio.boom(.5); },
      ink: [[.28, (h, F) => { for (const s of [1, -1]) F.brush(h, [[s * 1.3, 3.6, 1.6], [s * 2.3, 3.9, 2.4], [s * 2.2, 2.4, 3], [s * .9, .6, 2.6], [s * .12, -.7, 1.9]], { w: .2, grow: .12, hold: .05, dry: .32, root: .2, tip: .6, drift: [0, -1.5, 0] }); }]] }), // two hooks closing
    LLLH: plunge(ride, landRide, { name: 'Full Fathom', r: 1.8, dmg: 50, kb: 11, up: 12, size: 1 }, [[0, (h, F) => { for (const s of [1, -1]) { F.brush(h, [[s * .5, 5.5, .6], [s * .46, 2.8, .6], [s * .5, .1, .6]], { w: .16, grow: .05, hold: .06, dry: .34, root: .1, tip: .8, drift: [0, 0, 0] }); F.brush(h, [[0, .08, 3.2], [s * 1.6, .08, 2.8], [s * 3.4, .08, 1.4], [s * 4, .08, -.6], [s * 3.3, .08, -.2]], { ...flat, w: .36, grow: .12, hold: .1, dry: .36, root: .9, tip: .4 }); } }]], .85), // rails, and the flukes printed flat
    LLLLH: plunge(gannet, landGannet, { name: 'Full Fathom', r: 1.8, dmg: 50, kb: 11, up: 12, size: 1 }, [[0, (h, F) => { F.brush(h, [[0, 8, -.4], [.03, 4, .3], [0, .1, .8]], { w: .13, grow: .05, hold: .05, dry: .34, root: .1, tip: 1, red: true, drift: [0, 0, 0] }); fan(6, (i, u) => { const a = i / 6 * TAU + .5, s = Math.sin(a), c = Math.cos(a); F.brush(h, [[s * 1.1, .1, .8 + c * 1.1], [s * 1.9, 1.7, .8 + c * 1.9], [s * 3.1, 2.7, .8 + c * 3.1], [s * 4.8, 1.9, .8 + c * 4.8]], { w: .14, grow: .12, hold: .03, dry: .34, root: .9, tip: .1, delay: .02 }); }); }]], .85), // a needle, and a crown of water
    H: plunge(sixth, landSix, { name: 'Deep Six', r: 1.55, dmg: 35, kb: 10, up: 10, size: .9 }, [[0, (h, F) => { F.brush(h, [[-.3, 4.4, -2.2], [-.2, 5, .2], [0, 3.4, 2.4], [0, .1, 3.2]], { w: .36, grow: .06, hold: .06, dry: .34, root: .05, tip: 1, drift: [0, 0, 0] }); fan(6, i => { const a = i / 6 * TAU, s = Math.sin(a), c = Math.cos(a); F.brush(h, [[s * 2, .08, .8 + c * 2], [s * 3.4, .08, .8 + c * 3.4], [s * 5, .08, .8 + c * 5]], { ...flat, w: .3, grow: .07, hold: .06, dry: .32, root: .5, tip: .5 }); }); }]], .75), // six
  },
  // Whirl the anchor overhead until the field turns with it, then bring the whole sea down in three rings.
  tempest: {
    name: 'Seabreaker', update(h, dt, T) {
      const S = h.sb && T >= h.sb.t ? h.sb : (h.sb = { t: 0, n: 0, tick: 0, k: 0 }), F = G.fx; S.t = T;
      if (T < 2.35) {
        if (S.n < 1) { S.n = 1; h.rig.play(seawhirl(), 2.4); } const a = T * T * 235 + T * 200; aloft(h, 5.2 * ease(T, .1, .8) * (1 - ease(T, 1.95, 2.35)), at(a, 4 + 8 * ease(T, .3, 1.4))); h.ix = h.iz = 0; swirl(h, 14, 3 + T * 3.4, 7.5 - T * 2.2); S.tick -= dt;
        if (T > .4 && S.tick <= 0) { S.tick = .17; S.k++; h.landed(strike({ ...h.pose, y: 0, r: 10.5, arc: 3.2, dmg: 15 * h.dmg, kb: 0, h: 9 }), false); const r = 10 - T * 2.4, f = a / 360 % 1; if (S.k % 2) F.brush(h, PATH.round({ r: [r, r * .82], y: [.3 + T * .5, .9 + T * 1.3], from: f, to: f + .8 }), { w: .2 + T * .08, grow: .2, hold: .02, dry: .34, root: .1, tip: .1 }); G.shake = Math.max(G.shake, .16 + T * .06); }
        return false;
      }
      if (S.n < 2) { S.n = 2; h.rig.play(seafall(), 1.2); h.rig.ct = .16; G.audio.whoosh(true, h.id); } const p = .13 + (T - 2.35) / 1.2; leap(h, p, .13, .57, 5); if (p < .7) aloft(h, 4.5 * ease(p, .2, .42) * (1 - ease(p, .54, .7)), at(0, 95 + 60 * ease(p, .3, .48) - 164 * ease(p, .5, .58)), 1);
      if (p < .57) swirl(h, 11, 10, 2.8); if (p >= .55 && S.n < 3 && !S.f) { S.f = 1; F.brush(h, [[0, 15, 2.6], [.1, 9, 2.6], [0, .1, 2.6]], { ground: true, w: .8, grow: .06, hold: .08, dry: .4, root: .2, tip: 1, drift: [0, 0, 0] }); F.brush(h, [[-.9, 13, 2.6], [-.8, 6, 2.6], [-.85, .1, 2.6]], { ground: true, w: .13, grow: .08, hold: .16, dry: .4, red: true, drift: [0, 0, 0] }); }
      if (p >= .57 && S.n < 5) { const w = S.n - 2; if (T >= 2.88 + w * .17) { S.n++; const r = 7 + w * 4.5; h.landed(strike({ ...h.pose, y: 0, r, arc: 3.2, dmg: (w ? 34 : 60) * h.dmg, kb: w === 2 ? 18 : 3, up: w === 2 ? 11 : 9, heavy: true, h: 9, brk: w ? 10 : 25 }), !w, true); for (let i = 0; i < 3 + w; i++) { const f = i / (3 + w) + w * .13; F.brush(h, swell(r * .82, [f, f + .8 / (3 + w)], 1.8 + w * .5), { w: .5, grow: .12, hold: .05, dry: .4, root: .1, tip: .1, delay: i * .015, drift: [0, .6, 0] }); } thud(h, w * 2, { r: 3 + w * 2.5, n: 6, shake: 1.1, s: 1.4 - w * .2 }); if (!w) { G.hitstop = .13; G.cut = { roll: .06, fov: 6 }; } } }
      return p >= 1;
    },
  },
};
