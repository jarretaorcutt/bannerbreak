// Soldiers live in flat arrays and are drawn with one instanced mesh for each kind in each army.
import { SEE } from './rig.js';
import * as THREE from 'three';
import { G, TAU, clamp, rand, angDiff, dampAng } from './state.js';
export const MAX = 760, ACT = 1, ATK = 2, STAG = 3, AIR = 4, DOWN = 5, CRACK = 6;
const CELL = 5, W = 64, OFF = W * CELL / 2, HERO = -2;
const F = n => new Float32Array(n);
// Poses. Angles in radians: lL lR legs, aL aR arms (negative raises them forwards), oL oR arms out to the side, wr wrist (turns the weapon in the hand),
// tw waist turn, bd bend at the waist, hd head nod, p r whole-body pitch and roll, y height, s whole-body turn, d lean along the direction of the last blow.
const CH = ['lL', 'lR', 'aL', 'oL', 'aR', 'oR', 'wr', 'tw', 'bd', 'hd', 'p', 'r', 'y', 's', 'd'], NC = CH.length, REST = { lL: -.2, lR: .22, aL: -.35, oL: .08, aR: -.25, oR: -.06, bd: .06 };
const LL = 0, LR = 1, AL = 2, OL = 3, AR = 4, OR = 5, WR = 6, TW = 7, BD = 8, HD = 9, PT = 10, RO = 11, YY = 12, SP = 13, LE = 14;
const clip = (...k) => { const t = F(k.length), v = F(k.length * NC); k.forEach(([a, o], i) => { t[i] = a; o = { ...REST, ...o }; CH.forEach((c, j) => { v[i * NC + j] = o[c] || 0; }); }); return { t, v }; };
const Q = F(NC); // the pose being built
function sample(c, u) {
  const t = c.t, v = c.v, n = t.length; let i = 0; while (i < n - 2 && u >= t[i + 1]) i++; const a = i * NC, b = n > 1 ? a + NC : a;
  let k = n > 1 ? clamp((u - t[i]) / (t[i + 1] - t[i]), 0, 1) : 0; k = k * k * (3 - 2 * k); for (let j = 0; j < NC; j++) Q[j] = v[a + j] + (v[b + j] - v[a + j]) * k;
}
// Attacks: seconds, share of the clip when it lands, reach, damage, knockback. min/max: only started from that far away, covering the gap in the last `lock` seconds.
const thrustBack = { tw: -.95, aR: .95, wr: -.95, aL: -1, lL: -.5, lR: .55, y: -.14, bd: .12 }, thrustOut = { tw: .75, aR: -1.45, wr: 1.45, aL: .5, oL: .6, lL: -1, lR: .8, y: -.28, bd: .3 };
const up = { aR: -2.95, wr: .9, aL: -1.2, oL: .5, bd: -.35, tw: -.3, y: .03, hd: -.2, lL: -.15, lR: .4 }, chopped = { aR: -.6, wr: .95, aL: .3, oL: .4, bd: .8, tw: .25, y: -.24, lL: -.9, lR: .65 };
const hoist = { aR: -2.9, wr: 1, aL: -2.75, bd: -.45, y: .04, lL: -.3, lR: .35, hd: -.2 }, pound = { aR: -.45, wr: .75, aL: -.5, bd: 1.05, y: -.28, lL: -.85, lR: .6, hd: -.3 };
const ATKS = [
  { dur: 1, hit: .55, r: 2.4, dmg: 7.5, kb: 2, c: clip([0, {}], [.36, thrustBack], [.48, { ...thrustBack, tw: -1.15 }], [.56, thrustOut], [.76, thrustOut], [1, {}]) }, // 0 thrust
  { dur: 1.1, hit: .6, r: 2.1, dmg: 8.5, kb: 3, c: clip([0, {}], [.4, up], [.53, { ...up, aR: -3.15 }], [.61, chopped], [.8, chopped], [1, {}]) }, // 1 overhead
  { dur: 1.3, hit: .6, r: 1.9, dmg: 8, kb: 4, min: 2.9, max: 6, lock: .32, c: clip([0, {}], [.3, { ...thrustBack, y: -.3, bd: .6, lL: -1, lR: .7 }], [.37, { ...thrustBack, y: -.3, bd: .6 }], [.45, { ...thrustBack, p: .4, y: .12, lL: -1.2, lR: 1.1 }], [.56, { ...thrustBack, p: .4, y: .1, lL: .9, lR: -1 }], [.62, { ...thrustOut, p: .2, y: -.36, lL: -1.2, lR: 1 }], [.82, { ...thrustOut, p: .15, y: -.36, lL: -1.2, lR: 1 }], [1, {}]) }, // 2 running lunge
  { dur: 1.5, hit: .6, r: 3, dmg: 20, kb: 8, heavy: 1, quake: 1, c: clip([0, {}], [.36, hoist], [.53, { ...hoist, aR: -3.2, bd: -.55 }], [.605, pound], [.82, pound], [1, {}]) }, // 3 hammer slam
  { dur: 1.45, hit: .58, r: 3.2, dmg: 18, kb: 9, heavy: 1, c: clip([0, {}], [.34, { tw: -1.5, aR: -1.3, wr: 1.3, aL: -.9, y: -.14, bd: .15, lL: -.5, lR: .5 }], [.5, { tw: -1.8, aR: -1.35, wr: 1.35, aL: -.9, y: -.18, bd: .15, lL: -.5, lR: .5 }], [.66, { tw: 1.3, s: .7, aR: -1.4, wr: 1.4, aL: .4, oL: .9, y: -.2, bd: .25, lL: -.8, lR: .7 }], [.8, { tw: 1.5, s: .7, aR: -1.3, wr: 1.3, aL: .4, oL: .9, y: -.16, bd: .2, lL: -.7, lR: .6 }], [1, {}]) }, // 4 wide sweep
  { dur: 1.7, hit: .56, r: 2, dmg: 18, kb: 11, heavy: 1, min: 3.6, max: 7, lock: .34, c: clip([0, {}], [.26, { tw: 1, bd: .7, y: -.3, aR: .9, wr: -.6, aL: -.9, lL: -.9, lR: .8, hd: -.4 }], [.36, { tw: 1.1, bd: .85, y: -.34, aR: 1, wr: -.6, aL: -1, lL: -.9, lR: .9, hd: -.5 }], [.43, { tw: 1, bd: .7, p: .3, y: 0, aR: 1, wr: -.6, aL: -1.1, lL: 1, lR: -1.1, hd: -.6 }], [.51, { tw: 1, bd: .7, p: .3, y: 0, aR: 1, wr: -.6, aL: -1.1, lL: -1.1, lR: 1, hd: -.6 }], [.58, { tw: .3, bd: .2, p: .1, aL: -1.6, oL: 1.1, aR: .5, y: -.1, lL: -1, lR: .8 }], [.78, { tw: .2, bd: .35, aL: -1, oL: .8, aR: .2, y: -.12, lL: -.8, lR: .7 }], [1, {}]) }, // 5 shoulder charge
  { dur: 1.7, hit: .6, r: 14, dmg: 6, c: clip([0, {}], [.4, { aR: -1.9, wr: .5, aL: -1.6, oL: .5, bd: -.3, tw: -.5, y: .05 }], [.55, { aR: -2.2, wr: .5, aL: -1.8, oL: .5, bd: -.4, tw: -.7, y: .08 }], [.62, { aR: -1.3, wr: 1.9, aL: .4, oL: .7, bd: .4, tw: .6, y: -.12, lL: -.7, lR: .5 }], [.78, { aR: -1.3, wr: 1.8, aL: .4, oL: .7, bd: .35, tw: .5, y: -.12, lL: -.7, lR: .5 }], [1, {}]) }, // 6 bolt
  { dur: 1.9, hit: .55, r: 14, song: 1, c: clip([0, {}], [.3, { aR: -2.7, wr: 2.4, aL: -2.7, oL: .7, bd: -.3, y: .3, lL: .1, lR: .2, hd: -.3, tw: -.5 }], [.5, { aR: -2.9, wr: 2.6, aL: -2.9, oL: .5, bd: -.45, y: .5, lL: .1, lR: .25, hd: -.4, tw: .5 }], [.62, { aR: -1.5, oR: -1.1, wr: 1.3, aL: -1.5, oL: 1.2, bd: .1, y: .4, lL: .1, lR: .2 }], [.8, { aR: -1.3, oR: -1.2, wr: 1.1, aL: -1.3, oL: 1.3, y: .25, lL: .1, lR: .2 }], [1, {}]) }, // 7 conduct: calls nearby soldiers to rush
  { dur: 1.1, hit: .55, r: 1.9, dmg: 6, kb: 6, c: clip([0, {}], [.36, { tw: .95, aL: -.2, oL: -.1, y: -.2, bd: .3, lL: -.4, lR: .6, aR: .5 }], [.47, { tw: 1.1, aL: -.1, y: -.24, bd: .35, lL: -.4, lR: .7, aR: .6 }], [.56, { tw: -.8, aL: -.75, oL: -.2, y: -.18, bd: .3, p: .2, lL: -1.1, lR: .8, aR: .7 }], [.74, { tw: -.7, aL: -.7, oL: -.2, y: -.18, bd: .25, p: .15, lL: -1.1, lR: .8, aR: .6 }], [1, {}]) }, // 8 shield bash
  { dur: 1.2, hit: .6, r: 1.9, dmg: 7, kb: 4, min: 2.6, max: 6.5, lock: .38, hop: 1.7, c: clip([0, {}], [.2, { y: -.38, bd: .7, lL: -1, lR: .9, aR: .8, aL: .8, hd: -.5 }], [.28, { y: -.4, bd: .75, lL: -1, lR: .9, aR: .9, aL: .9, hd: -.5 }], [.42, { p: .1, bd: -.4, lL: -.5, lR: 1.2, aR: -2.9, aL: -2.8, oL: .4, oR: -.4 }], [.54, { p: .35, bd: -.2, lL: -1.3, lR: .3, aR: -3, aL: -2.9 }], [.61, { bd: 1, y: -.4, lL: -1.1, lR: 1, aR: -.4, wr: .8, aL: -.4 }], [.8, { bd: .85, y: -.38, lL: -1.1, lR: 1, aR: -.2, wr: .7, aL: -.2 }], [1, {}]) }, // 9 leap
  { dur: .85, hit: .5, r: 2, dmg: 5.5, kb: 2, c: clip([0, {}], [.3, { tw: -1.3, aR: -1.3, wr: 1.2, aL: -.6, y: -.16, lL: -.6, lR: .5 }], [.42, { tw: -1.5, aR: -1.4, wr: 1.3, aL: -.6, y: -.18, lL: -.6, lR: .5 }], [.56, { tw: 1.2, s: .5, aR: -1.4, wr: 1.4, aL: .8, oL: .8, y: -.2, lL: -.9, lR: .7 }], [.74, { tw: 1.2, s: .5, aR: -1.2, wr: 1.2, aL: .8, oL: .8, y: -.18, lL: -.9, lR: .7 }], [1, {}]) }, // 10 quick slash
];
ATKS.push({ ...ATKS[10], dur: 1.25, r: 3.2, dmg: 9, kb: 5 }); // 11 pole sweep
// r: distance at which a plain attack starts. set: attacks to draw from, the first one always usable up close.
const KIND = [
  { hp: 34, spd: 3.4, r: 2.1, sc: 1, rad: .5, set: [0, 1, 0, 1, 2] },      // line soldier
  { hp: 150, spd: 2.5, r: 3, sc: 1.55, rad: .9, set: [3, 4, 3, 4, 5] },    // bulwark
  { hp: 24, spd: 3, r: 14, sc: .95, rad: .5, set: [6, 6, 7] },             // caster
  { hp: 58, spd: 2.8, r: 1.9, sc: 1.12, rad: .6, set: [8, 8, 0] },         // warden: light blows stop on the shield until a heavy one opens it
  { hp: 26, spd: 4.6, r: 1.9, sc: .92, rad: .45, set: [10, 9, 9] },        // skirmisher: leaps in from outside the ring
  { hp: 46, spd: 3.6, r: 3, sc: 1.2, rad: .5, set: [11, 11, 0] },          // snuffer: puts out lanterns, and fights with its long pole
];
// Reactions on the ground.
const RECOIL = 0, SPIN = 1, FOLD = 2, STUMBLE = 3, DAZE = 4, OPEN = 5;
const flung = { aL: -.9, oL: 1.15, aR: -.7, oR: -1.05 };
const REACT = [
  clip([0, { ...flung, d: .5, tw: .4 }], [.2, { ...flung, d: .85, tw: .8, hd: -.5, lL: -.6, lR: .1 }], [.55, { d: .4, tw: .4, aL: -.7, oL: .6, aR: -.5, oR: -.5, lL: .3, lR: -.4 }], [1, {}]),
  clip([0, { ...flung, d: .35 }], [.4, { aL: -.3, oL: 1.5, aR: -.3, oR: -1.5, d: .4, s: 3.6, lL: -.7, lR: .5, bd: .2 }], [.75, { aL: -.3, oL: 1.1, aR: -.3, oR: -1.1, d: .25, s: 5.7, y: -.14, lL: .5, lR: -.6, bd: .35 }], [1, { s: TAU }]),
  clip([0, { bd: .7, d: .15 }], [.18, { bd: 1.3, hd: .5, y: -.2, aL: -1.5, oL: -.25, aR: -1.3, oR: .2, wr: 1.4, lL: -.6, lR: -.35, d: .2 }], [.65, { bd: 1.15, hd: .5, y: -.26, aL: -1.1, oL: -.2, aR: -.9, wr: 1.2, lL: -.5, lR: .3 }], [1, {}]),
  clip([0, { ...flung, d: .4 }], [.16, { d: .7, aL: -2.7, oL: .5, aR: .4, oR: -.8, lL: .8, lR: -.9, bd: -.2 }], [.36, { d: .65, aL: .4, oL: .8, aR: -2.6, oR: -.5, lL: -.9, lR: .8, bd: -.2 }], [.56, { d: .5, aL: -2.2, oL: .5, aR: .3, oR: -.7, lL: .7, lR: -.8 }], [.78, { d: .15, aL: -.8, oL: .8, aR: -.8, oR: -.7, y: -.2, bd: .4, lL: -.7, lR: .6 }], [1, {}]),
  clip([0, { bd: .4, hd: .4, y: -.12, aL: -.15, aR: .05, wr: .5, lL: -.35, lR: .4 }]),
  clip([0, { oL: 1.6, aL: .2, d: .5, tw: .8 }], [.2, { oL: 2, aL: .3, oR: -.8, d: .7, tw: 1.1, lL: -.7, lR: .4, hd: -.4 }], [.7, { oL: 1.5, aL: .3, oR: -.4, d: .3, tw: .7, bd: .3, y: -.15, lL: -.5, lR: .5, hd: .3 }], [1, {}]),
];
// In the air: limbs only, the turning comes from the tumble speeds.
const FLOAT = 0, TUMBLE = 1, WHEEL = 2, TWIRL = 3, SPIKED = 4, LAIN = 5;
const LIMBS = [
  clip([0, { aL: -2.3, oL: .7, aR: -2.1, oR: -.7, wr: .5, lL: -.7, lR: .05, bd: -.45, hd: -.4 }]), clip([0, { aL: -1.3, oL: 1.2, aR: -1.3, oR: -1.2, lL: -1.2, lR: -.3, bd: .5, hd: .3 }]),
  clip([0, { aL: -.2, oL: 1.7, aR: -.2, oR: -1.7, lL: -.8, lR: .8 }]), clip([0, { aL: -2.6, oL: 1, aR: -.4, oR: -1.3, lL: -.4, lR: .5, bd: -.3 }]),
  clip([0, { aL: -1.8, oL: .3, aR: -1.6, oR: -.3, wr: .5, lL: -1.35, lR: -1.05, bd: .55, hd: .4 }]), clip([0, { aL: -.6, oL: 1.1, aR: -.5, oR: -1.1, lL: -.35, lR: -.1 }]),
];
// Getting up, from the back (first three) or from the face (last).
const back = { p: -1.5, y: -.7, aL: -.2, oL: 1.2, aR: -.2, oR: -1.2, lL: -.12, lR: .1 }, face = { p: 1.5, y: -.7, aL: -2.6, oL: .6, aR: -2.4, oR: -.5, lL: .08, lR: -.05 }, knee = { y: -.42, bd: .6, lL: -1.25, lR: 1.05, aL: -.9, aR: -.4 }, GETUP = .5;
const RISE = [
  clip([0, back], [.35, { p: -.45, y: -.66, bd: .75, lL: -1.2, lR: -.9, aL: .5, oL: .5, aR: .5, oR: -.5 }], [.68, knee], [1, {}]),
  clip([0, back], [.22, { p: -2.2, y: -.45, bd: 1, lL: -1.7, lR: -1.6, aL: -2.6, aR: -2.6 }], [.5, { p: -4.2, y: -.5, bd: 1.2, lL: -1.7, lR: -1.5, aL: -1.4, aR: -1.4 }], [.75, { ...knee, p: -TAU }], [1, { p: -TAU }]),
  clip([0, back], [.3, { p: -2, y: -.5, bd: .9, lL: -1.9, lR: -1.8, aL: -2.9, aR: -2.9 }], [.6, { p: -.5, y: .32, bd: -.6, lL: .3, lR: .6, aL: -2, oL: .7, aR: -2, oR: -.7 }], [.8, { y: -.26, bd: .5, lL: -.7, lR: .7, aL: -.9, oL: .5, aR: -.6 }], [1, {}]),
  clip([0, face], [.35, { p: 1.05, y: -.5, aL: -1.4, oL: .3, aR: -1.4, oR: -.3, bd: -.2, lL: -.5, lR: .1 }], [.68, knee], [1, {}]),
], BACK = clip([0, back]), FACE = clip([0, face]), KNEEL = clip([0, { y: -.4, bd: .55, hd: .55, lL: -1.2, lR: 1.05, aL: -.5, oL: .1, aR: -.7, wr: 1.1 }]);
// Moods while standing.
const CALM = 0, FLINCH = 1, BRACE = 2, RALLY = 3, RUSH = 4, FLEE = 5, COVER = 6;
const MOOD = [null, clip([0, { aL: -1.6, oL: .1, aR: -1.3, oR: .1, wr: .3, bd: -.4, hd: -.3, p: -.12, y: -.1, lL: -.5, lR: .3 }]), clip([0, { aL: -.9, oL: -.15, aR: -1.05, wr: -.35, tw: .5, bd: .42, y: -.26, lL: -.8, lR: .7, hd: -.2 }]),
  clip([0, { aR: -2.9, wr: 1.6, aL: -.6, oL: .8, bd: -.25, hd: -.4 }]), clip([0, { aR: .3, wr: -.35, aL: -1, tw: -.5, bd: .35, p: .15 }]), clip([0, { aL: -2.5, oL: .5, aR: -2.3, oR: -.5, bd: .2, p: .22, hd: .3 }]),
  clip([0, { aL: -.7, oL: -.1, aR: .35, wr: -.3, tw: .55, bd: .38, y: -.24, lL: -.75, lR: .65, hd: -.2 }])]; // behind a tall shield
const wrap = a => a - Math.round(a / TAU) * TAU;
// Reused so that blows between soldiers allocate nothing.
const CRASH = { kx: 0, kz: 0 }, BLOW = { kx: 0, kz: 0, kb: 0, up: 0, heavy: false, src: 'unit' };
// One kind of soldier's mesh, holding only the pieces that kind wears.
function figure(enemy, kind) {
  const pos = [], part = [], piv = [], mat = [], sh = []; const LINE = 1, BIG = 2, CAST = 4, WARD = 8, SKIR = 16, SNUF = 32, ALL = 63; let v = ALL; // one bit per kind of soldier that wears a piece
  // Geometry, position, limb (0 body, 1-2 legs, 3-4 arms, 5 weapon in the right hand, 6 head), limb pivot height, material, tilt x, tilt z
  const add = (g, x, y, z, p, py, m, rx = 0, rz = 0) => {
    if (!(v >> kind & 1)) return;
    g = g.index ? g.toNonIndexed() : g; g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); part.push(p); piv.push(p === 3 ? .3 : p === 4 || p === 5 ? -.3 : 0, py, 0); mat.push(m); const t = Math.sin((pos.length / 9 | 0) * 12.9898) * 43758.5; sh.push(.84 + (t - Math.floor(t)) * .32); }
  };
  const cy = (a, b, h, s = 5) => new THREE.CylinderGeometry(a, b, h, s), oc = (r, x = 1, y = 1, z = 1) => new THREE.OctahedronGeometry(r).scale(x, y, z), co = (r, h, s = 4) => new THREE.ConeGeometry(r, h, s), bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  // material: 0 dark, 1 team colour, 2 glow, 3 pale metal, 4 team colour, deeper
  if (enemy) {
    // The Blot: robes of running ink with frayed brush-tail hems. Only the eyes and a blade's edge are left unpainted.
    const wg = (x, y, z) => new THREE.CylinderGeometry(x * .5, x * .22, y, 3).scale(1, 1, z / x);
    add(cy(.2, .15, .5, 7), 0, 1.24, 0, 0, 0, 1); add(cy(.15, .33, .62, 9), 0, .72, 0, 0, 0, 4); add(cy(.175, .175, .1, 8), 0, 1, 0, 0, 0, 3); add(cy(.1, .23, .14, 7), 0, 1.52, 0, 0, 0, 1);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, h = .3 + (i * 5 % 4) * .09; add(co(.12, h, 3), Math.sin(a) * .29, .46 - h * .5 + .06, Math.cos(a) * .27, 0, 0, i % 3 ? 4 : 1, Math.PI + Math.cos(a) * .22, Math.sin(a) * .22); }
    add(new THREE.IcosahedronGeometry(.135, 1).scale(.88, 1.12, .95), 0, 1.71, 0, 6, 0, 1); add(bx(.17, .026, .05), 0, 1.725, .112, 6, 0, 2);
    for (const s of [1, -1]) { add(cy(.07, .04, .5, 5), .1 * s, .26, 0, s > 0 ? 1 : 2, .85, 0); add(bx(.1, .06, .24), .1 * s, .04, .05, s > 0 ? 1 : 2, .85, 0); add(cy(.07, .16, .56, 6), .3 * s, 1.18, 0, s > 0 ? 3 : 4, 1.4, 1, 0, s * .14); add(co(.13, .3, 4), .35 * s, .82, -.05, s > 0 ? 3 : 4, 1.4, 4, Math.PI, 0); }
    add(bx(.05, .62, .02), -.09, 1.22, -.3, 0, 0, 4, .5, .12); add(bx(.05, .75, .02), .06, 1.14, -.34, 0, 0, 1, .62, -.1);
    v = LINE; add(co(.36, .24, 12), 0, 1.89, 0, 6, 0, 4); add(cy(.018, .022, 2.5), -.32, .86, .55, 5, 1.4, 0, Math.PI / 2); add(oc(.075, .35, .8, 4.2), -.32, .86, 2.02, 5, 1.4, 3); for (let i = 0; i < 3; i++) add(co(.05, .3 - i * .05, 3), -.32, .72 - i * .02, 1.7 - i * .09, 5, 1.4, 4, Math.PI);
    v = WARD; add(co(.1, .26, 6), 0, 1.9, -.03, 6, 0, 4, -.3); add(cy(.36, .3, .06, 10).scale(1, 1, 1.75), .2, 1, .36, 3, 1.4, 1, Math.PI / 2); add(new THREE.TorusGeometry(.2, .022, 4, 12, 5.2).scale(1, 1.6, 1), .2, 1, .4, 3, 1.4, 3); add(oc(.07, .35, .9, 5.2), -.32, .84, .5, 5, 1.4, 3);
    v = SKIR; add(co(.15, .34, 6), 0, 1.86, -.07, 6, 0, 4, -.55); for (const s of [1, -1]) { add(oc(.06, .35, 1, 4.6), .32 * s, .84, .34, s > 0 ? 3 : 5, 1.4, 3, -.12); add(wg(.14, 1, .03), .09 * s, 1.36, -.55, 0, 0, s > 0 ? 1 : 4, 1.15, s * .2); }
    v = SNUF; add(co(.3, .1, 12), 0, 1.86, 0, 6, 0, 4); add(co(.17, .85, 10), 0, 2.28, -.04, 6, 0, 1, -.08); add(cy(.176, .18, .06, 10), 0, 1.92, 0, 6, 0, 3); add(cy(.2, .42, .85, 9), 0, .5, 0, 0, 0, 4); add(cy(.02, .024, 3.1, 6), -.32, .86, .75, 5, 1.4, 3, Math.PI / 2); add(co(.17, .34, 9), -.32, .72, 2.3, 5, 1.4, 1); add(cy(.175, .175, .035, 9), -.32, .55, 2.3, 5, 1.4, 3); // a tall hat, and a hood on a long pole
    v = BIG; for (const s of [1, -1]) { add(cy(.13, .27, .3, 7), .36 * s, 1.5, 0, 0, 0, 4, 0, s * .5); add(co(.05, .24, 6), .1 * s, 1.92, .03, 6, 0, 3, 0, -s * .35); add(co(.035, .2, 6), .165 * s, 2.09, .03, 6, 0, 3, 0, s * .15); } add(cy(.27, .24, .42, 8), 0, 1.22, .02, 0, 0, 4); add(cy(.04, .05, .8), -.32, .82, .35, 5, 1.4, 0, Math.PI / 2); add(cy(.17, .09, 1.05, 8), -.32, .82, 1.15, 5, 1.4, 1, Math.PI / 2); for (let i = 0; i < 6; i++) { const a = i * 2.1; add(co(.04, .11), -.32 + Math.cos(a) * .15, .82 + Math.sin(a) * .15, .9 + i * .13, 5, 1.4, 3, 0, a - 1.57); }
    v = CAST; add(co(.44, .17, 14), 0, 1.9, 0, 6, 0, 1); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(bx(.05, .3, .012), Math.sin(a) * .36, 1.68, Math.cos(a) * .36, 6, 0, 4); } add(cy(.18, .42, .95, 9), 0, .52, 0, 0, 0, 4); add(cy(.028, .028, 1.7, 6), -.32, 1.05, .25, 5, 1.4, 3, 0, .12); add(cy(.05, .1, .12, 7), -.42, 1.93, .25, 5, 1.4, 0, 0, .12); add(co(.12, .46, 8), -.45, 2.2, .25, 5, 1.4, 1, 0, .12); // a caster carries a great brush
  } else {
    // Free companies: paper robes with tea sashes, topknots and bound shins. Pale where the Blot is black, so the two sides never mix up.
    add(cy(.19, .15, .5, 8), 0, 1.23, 0, 0, 0, 1); add(cy(.15, .29, .5, 10), 0, .77, 0, 0, 0, 1); add(cy(.168, .176, .13, 9), 0, 1, 0, 0, 0, 4); add(cy(.075, .2, .13, 8), 0, 1.51, 0, 0, 0, 4);
    for (const s of [1, -1]) add(bx(.045, .46, .02), .055 * s, 1.27, .168, 0, 0, 0, -.06, -s * .3);
    v = ALL - CAST; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, h = .16 + (i * 5 % 3) * .06; add(co(.115, h, 3), Math.sin(a) * .245, .54 - h * .5, Math.cos(a) * .235, 0, 0, i % 4 ? 1 : 3, Math.PI + Math.cos(a) * .16, Math.sin(a) * .16); }
    v = ALL; add(bx(.07, .5, .02), .1, .78, .285, 0, 0, 4, -.26, .06); add(bx(.05, .38, .02), .02, .83, .27, 0, 0, 4, -.26, -.1);
    add(new THREE.IcosahedronGeometry(.12, 1).scale(.9, 1.12, .95), 0, 1.68, .01, 6, 0, 5); add(new THREE.IcosahedronGeometry(.132, 1).scale(.95, .95, .95), 0, 1.735, -.03, 6, 0, 0); add(cy(.128, .13, .035, 9), 0, 1.715, .004, 6, 0, 4); add(bx(.13, .016, .03), 0, 1.68, .112, 6, 0, 0);
    for (const s of [1, -1]) { add(cy(.075, .05, .5, 6), .1 * s, .27, 0, s > 0 ? 1 : 2, .85, 3); add(bx(.1, .07, .24), .1 * s, .04, .05, s > 0 ? 1 : 2, .85, 0); add(cy(.07, .135, .5, 7), .28 * s, 1.2, 0, s > 0 ? 3 : 4, 1.4, 1, 0, s * .1); add(cy(.137, .125, .05, 7), .305 * s, .955, 0, s > 0 ? 3 : 4, 1.4, 4, 0, s * .1); add(oc(.055, 1, 1.2, 1), .3 * s, .88, 0, s > 0 ? 3 : 4, 1.4, 5); }
    v = LINE | WARD | BIG; add(oc(.06, 1, 1.3, 1), 0, 1.89, -.05, 6, 0, 0); add(co(.03, .16, 5), 0, 1.96, -.12, 6, 0, 0, -1.1);
    v = LINE; add(cy(.018, .022, 2.3), -.29, .86, .5, 5, 1.4, 0, Math.PI / 2); add(oc(.07, .4, .9, 4), -.29, .86, 1.76, 5, 1.4, 3); add(co(.055, .24, 5), -.29, .75, 1.44, 5, 1.4, 4, Math.PI); add(co(.29, .09, 12), .34, .97, .17, 3, 1.4, 1, Math.PI / 2); add(new THREE.TorusGeometry(.2, .014, 4, 14), .34, .97, .16, 3, 1.4, 0); add(oc(.05), .34, .97, .22, 3, 1.4, 4);
    v = WARD; add(cy(.31, .31, .05, 12).scale(1, 1, 1.75), .26, .98, .32, 3, 1.4, 1, Math.PI / 2); add(new THREE.TorusGeometry(.3, .022, 4, 16).scale(1, 1.75, 1), .26, .98, .34, 3, 1.4, 0); add(new THREE.TorusGeometry(.15, .035, 4, 12).scale(1, 1.3, 1), .26, .98, .35, 3, 1.4, 4); add(oc(.07, .35, .9, 5), -.29, .84, .45, 5, 1.4, 3); add(cy(.2, .17, .3, 8), 0, 1.27, 0, 0, 0, 3);
    v = SKIR; add(co(.07, .42, 5), 0, 1.72, -.24, 6, 0, 0, -1.95); for (const s of [1, -1]) { add(oc(.065, .35, 1, 4.4), .3 * s, .84, .34, s > 0 ? 3 : 5, 1.4, 3, -.1); add(bx(.09, .85, .02), .07 * s, 1.3, -.46, 0, 0, 4, 1.05, s * .18); }
    v = BIG; add(co(.4, .34, 12), 0, 1.5, -.01, 0, 0, 4); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; add(co(.07, .22, 3), Math.sin(a) * .36, 1.28, Math.cos(a) * .35, 0, 0, i % 2 ? 4 : 3, Math.PI); } add(cy(.035, .04, 1.1), -.29, .86, .45, 5, 1.4, 0, Math.PI / 2); add(cy(.15, .15, .46, 9), -.29, .86, 1, 5, 1.4, 3); for (const y of [.68, 1.04]) add(cy(.158, .158, .05, 9), -.29, y, 1, 5, 1.4, 0);
    v = CAST; add(co(.4, .2, 14), 0, 1.86, 0, 6, 0, 1); add(cy(.17, .36, .85, 10), 0, .58, 0, 0, 0, 1); add(cy(.022, .022, 1.9, 6), -.29, 1.1, .3, 5, 1.4, 0, .16); add(new THREE.SphereGeometry(.15, 9, 6).scale(1, 1.25, 1), -.29, 1.84, .56, 5, 1.4, 2); for (const y of [1.67, 2.01]) add(cy(.075, .075, .05, 8), -.29, y, .56, 5, 1.4, 0); // a lamplighter's paper lantern
  }
  const g = new THREE.InstancedBufferGeometry(), put = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); put('position', pos, 3); put('aPart', part, 1); put('aPiv', piv, 3); put('aMat', mat, 1); put('aSh', sh, 1); g.computeVertexNormals(); return g;
}
const FILM = { value: 0 }; // filming: G.lens hides whole soldiers within that many metres of the camera, in place of the dotted fade
const ATTR = ['iPos', 'iFx', 'iA', 'iB', 'iC'];
// One instanced mesh for each kind in an army, so the graphics card never works on pieces a soldier does not wear. The army shares one material.
function armyMeshes(enemy) { // allies between the camera and the hero open up; foes stay solid, so a blow is never hidden
  const m = new THREE.MeshStandardMaterial({ flatShading: true, roughness: .9 });
  const col = enemy ? 'vec3(.030,.027,.034)' : 'vec3(.72,.685,.61)', deep = enemy ? 'vec3(.011,.010,.013)' : 'vec3(.40,.235,.10)', glow = enemy ? 'vec3(.80,.76,.68)' : 'vec3(.86,.62,.30)';
  // Both armies share this function's source, so each needs its own program key.
  m.customProgramCacheKey = () => enemy ? 'choir' : 'company';
  // iA: legs, left arm swing and spread. iB: right arm swing and spread, wrist, waist turn. iC: waist bend, head, body pitch and roll. Angles are worked out in render().
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float aPart,aMat,aSh; attribute vec3 aPiv; attribute vec4 iPos,iFx,iA,iB,iC; varying vec3 vTint,vHot;
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}`).replace('#include <begin_vertex>', `
float hot=iFx.w, torso=1.; vec3 q=position;
if(aPart<.5) torso=smoothstep(.78,1.02,q.y);
else if(aPart<2.5) { torso=0.; q=rx(q-aPiv,aPart<1.5?iA.x:iA.y)+aPiv; }
else if(aPart<3.5) q=rz(rx(q-aPiv,iA.z),iA.w)+aPiv;
else if(aPart<5.5) { vec3 h=vec3(aPiv.x,.84,0.); q=rz(rx(rx(q-h,iB.z)+h-aPiv,iB.x),iB.y)+aPiv; }
else q=rx(q-vec3(0.,1.52,0.),iC.y)+vec3(0.,1.52,0.);
q.y-=.9; q=rx(ry(q,iB.w*torso),iC.x*torso); q=rz(rx(q,iC.z),iC.w); q.y+=.9; q*=iFx.x;
vec3 transformed=ry(q,iPos.w)+iPos.xyz;
vTint = aMat<.5? vec3(.030,.028,.032) : aMat<1.5? ${col} : aMat<2.5? ${glow} : aMat<3.5? vec3(.30,.29,.27) : aMat<4.5? ${deep} : vec3(.42,.29,.19); vTint*=aSh;
if(aMat>1.5&&aMat<2.5) vTint=mix(vTint,vec3(.62,.03,.012),min(1.,hot*1.3)); vHot = (aMat>1.5&&aMat<2.5? vTint*.55 : vec3(0.)) + iFx.y*vec3(.8,.76,.68) + iFx.z*vec3(.62,.36,.12);`);
    s.uniforms.uFilm = FILM; s.uniforms.uSee = SEE.at; s.uniforms.uSeeR = SEE.size; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint,vHot; uniform float uFilm,uSeeR; uniform vec4 uSee;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vTint; float nd=length(vViewPosition)+uFilm; if(nd<3.4 && fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))*.99+.01>(nd-2.9)/.5) discard;' + (enemy ? '' : ' if(uSeeR>0.&&vViewPosition.z<uSee.z-.7){ vec2 sq=(gl_FragCoord.xy-uSee.xy)/(uSeeR*.46); sq.x*=1.2; float so=length(sq)+.05*sin(atan(sq.y,sq.x)*7.)+.04*sin(atan(sq.y,sq.x)*17.); if(so<1.&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))*.9+.05>smoothstep(.80,1.,so)) discard; }')).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vHot;').replace('#include <opaque_fragment>', `#include <opaque_fragment>
  // Bare paper is left around the hero: whoever stands close by on the page thins to a pale wash, most of all in front. A soldier who is lit up keeps his colour.
  if(uSeeR>0.){ vec2 hq=(gl_FragCoord.xy-uSee.xy)/(uSeeR*.86); float ha=1.-smoothstep(.34,1.,length(hq)); ha*=mix(.62,.86,step(vViewPosition.z,uSee.z-.5))*(1.-min(1.,dot(vHot,vec3(1.)))); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.50,.47,.41)+gl_FragColor.rgb*.5,ha); }
  gl_FragColor.a=.5; /* marks a figure: at night the page is turned over but the people on it are not (see PAPER in ink.js) */`);
  };
  return KIND.map((K, kind) => { const g = figure(enemy, kind); for (const n of ATTR) { const a = new THREE.InstancedBufferAttribute(F(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return mesh; });
}
export class Crowd {
  constructor(scene) {
    // hx hz: last blow, in the soldier's own frame. tp wp: tumble angle and speed. sa sw: twirl. ty: yaw to turn to in the air. td: length of the stagger. op: seconds a warden's shield stays open.
    // jo: jolt that fades. mt: mood timer. lv: speed of an attack that closes the gap.
    this.F = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'hp', 't', 'ph', 'mv', 'fl', 'think', 'cd', 'hx', 'hz', 'tp', 'wp', 'sa', 'sw', 'ty', 'td', 'op', 'jo', 'mt', 'lv']; for (const k of this.F) this[k] = F(MAX);
    // rea: which reaction or limb pose. plan: next attack. way: how it moves while waiting. jug: blows taken in the air. spk: spiked. bowl: bodies it may still knock over. rise: how it gets up. eng: has someone to fight. raw: pose not started yet.
    this.U = ['on', 'team', 'st', 'kind', 'dead', 'tok', 'hitme', 'rea', 'plan', 'mood', 'way', 'jug', 'spk', 'bowl', 'rise', 'eng', 'raw']; for (const k of this.U) this[k] = new Uint8Array(MAX);
    this.mir = new Int8Array(MAX); this.P = F(MAX * NC); this.fear = this.rally = this.lifted = this.rt = 0; this.gang = new Int32Array(6);
    this.tgt = new Int32Array(MAX); this.dest = new Int8Array(MAX); this.home = new Int8Array(MAX); this.head = new Int32Array(W * W); this.next = new Int32Array(MAX); this.count = [0, 0]; this.head.fill(-1); this.next.fill(-1);
    this.mesh = [...armyMeshes(false), ...armyMeshes(true)]; this.n = new Int32Array(this.mesh.length); scene.add(...this.mesh); // army * kinds + kind
    const sg = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(.55, 10).rotateX(-Math.PI / 2)); this.sPos = new THREE.InstancedBufferAttribute(F(MAX * 4), 4); sg.setAttribute('iPos', this.sPos); sg.instanceCount = 0;
    this.shadow = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iPos; varying float a; varying vec2 u; void main(){u=position.xz/.55; vec4 m=modelViewMatrix*vec4(position*iPos.w+vec3(iPos.x,.03,iPos.z),1.); a=(1.-smoothstep(40.,75.,-m.z))/(1.+iPos.y*.6); gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float a; varying vec2 u; void main(){gl_FragColor=vec4(.02,.02,.024,.62*a*smoothstep(1.,.35,dot(u,u)));}' })); this.shadow.frustumCulled = false; scene.add(this.shadow);
  }
  clear() { this.on.fill(0); this.count = [0, 0]; this.head.fill(-1); this.next.fill(-1); this.fear = 0; this.rally = 4; }
  spawn(team, x, z, kind = 0, home = -1, dest = -1) {
    const i = this.on.indexOf(0); if (i < 0) return -1; if (!KIND[kind]) kind = 0; const K = KIND[kind]; for (const k of this.F) this[k][i] = 0; for (const k of this.U) this[k][i] = 0;
    this.on[i] = this.raw[i] = 1; this.team[i] = team; this.x[i] = x; this.z[i] = z; this.yaw[i] = rand(TAU); this.hp[i] = K.hp * (team ? G.diff.hp : 1.3); this.st[i] = ACT; this.kind[i] = kind; this.ph[i] = rand(TAU); this.think[i] = rand(.5); this.cd[i] = rand(1.5); this.tgt[i] = -1; this.home[i] = home; this.dest[i] = dest; this.mir[i] = i % 2 ? 1 : -1; this.plan[i] = K.set[0]; this.count[team]++; return i;
  }
  free(i) { this.on[i] = 0; this.tok[i] = 0; this.count[this.team[i]]--; }
  cell(x, z) { return clamp((z + OFF) / CELL | 0, 0, W - 1) * W + clamp((x + OFF) / CELL | 0, 0, W - 1); }
  build() { this.head.fill(-1); for (let i = 0; i < MAX; i++) if (this.on[i]) { const c = this.cell(this.x[i], this.z[i]); this.next[i] = this.head[c]; this.head[c] = i; } }
  // Fixed scenery only. Anything marked field: true may move or vanish at any moment and is pushed against separately in update().
  // Which obstacles touch each cell, worked out once: checking every one for every soldier used to cost more than the rest of the movement.
  fence(obs) {
    this.obs = obs; this.obsN = obs.length; this.obsAt = new Int32Array(W * W + 1); const L = [], R = CELL / 2;
    for (let c = 0; c < W * W; c++) { this.obsAt[c] = L.length; const cx = (c % W) * CELL - OFF + R, cz = (c / W | 0) * CELL - OFF + R; obs.forEach((o, k) => { const dx = Math.max(0, Math.abs(o.x - cx) - R), dz = Math.max(0, Math.abs(o.z - cz) - R), q = o.r + .4; if (dx * dx + dz * dz < q * q) L.push(k); }); }
    this.obsAt[W * W] = L.length; this.obsL = Int16Array.from(L);
  }
  near(x, z, r, fn) {
    const x0 = clamp((x - r + OFF) / CELL | 0, 0, W - 1), x1 = clamp((x + r + OFF) / CELL | 0, 0, W - 1), z0 = clamp((z - r + OFF) / CELL | 0, 0, W - 1), z1 = clamp((z + r + OFF) / CELL | 0, 0, W - 1);
    for (let a = z0; a <= z1; a++) for (let b = x0; b <= x1; b++) for (let i = this.head[a * W + b]; i >= 0; i = this.next[i]) { if (!this.on[i]) continue; const dx = this.x[i] - x, dz = this.z[i] - z, d = dx * dx + dz * dz; if (d <= r * r) fn(i, Math.sqrt(d), dx, dz); }
  }
  nearest(team, x, z, r, ok) { let b = -1, bd = 1e9; this.near(x, z, r, (i, d) => { if (this.team[i] === team && !this.dead[i] && d < bd && (!ok || ok(i))) { bd = d; b = i; } }); return b; }
  countNear(team, x, z, r) { let n = 0; this.near(x, z, r, i => { if (this.team[i] === team && !this.dead[i]) n++; }); return n; }
  // Optional on a strike: pull gathers targets in front of the attacker, stun is seconds of dazed stagger, pop a small lift for targets already off their feet, negative up spikes an airborne target into the ground.
  strike(o) {
    let n = 0; this.lifted = 0; this.near(o.x, o.z, o.r + 1, (i, d, dx, dz) => {
      if (this.team[i] === o.team || this.dead[i]) return; if (d > o.r + KIND[this.kind[i]].rad || Math.abs(this.y[i] - o.y) > (o.h || 2.8)) return;
      if (d > .9 && Math.abs(angDiff(o.yaw || 0, Math.atan2(dx, dz))) > o.arc) return;
      const l = d || 1, k = o.pull ? -1 : 1; o.kx = k * dx / l; o.kz = k * dz / l; o.gap = d; this.hurt(i, o.dmg * rand(.88, 1.12), o); n++;
    });
    if (this.lifted && o.src === 'hero' && G.time > this.fear) this.dread(o);
    return n;
  }
  // Comrades thrown about: those still standing nearby shrink back, and run for it when morale is against them.
  dread(o) {
    this.fear = G.time + .55; let left = Math.min(12, 3 + this.lifted * 2); const h = this.heart(1 - o.team);
    this.near(o.x, o.z, o.r + 3.5, i => { const k = this.kind[i]; if (left <= 0 || this.team[i] === o.team || this.st[i] !== ACT || this.dead[i] || k === 1 || rand() < .4) return; left--; const run = rand() > h + .25 && k !== 3; this.mood[i] = run ? FLEE : k === 3 ? BRACE : FLINCH; this.mt[i] = run ? rand(.7, 1.3) : rand(.35, .8); });
  }
  heart(T) { const m = (G.morale - 50) / 75; return clamp(1 + (T ? -m : m), .4, 1.3); }
  // Push (or gather) velocity. A pulled soldier ends up a couple of metres away, within easy reach, however strong the pull is.
  shove(i, o, kb, rest) {
    if (o.pull && o.gap !== undefined) { const go = clamp(Math.min(o.gap - 1.9 - (i % 5) * .25, o.kb * .45 * o.pull), 0, 9); kb = go / rest * (this.kind[i] === 1 ? .6 : 1); }
    this.vx[i] = o.kx * kb; this.vz[i] = o.kz * kb;
  }
  // Leave the ground: light launches float on their back, heavy ones tumble, cartwheel or twirl.
  toss(i, o, vy, heavy) {
    const big = this.kind[i] === 1, k = this.hz[i] <= .35 ? -1 : 1, down = this.st[i] === DOWN; this.st[i] = AIR; this.vy[i] = vy; this.ty[i] = Math.atan2(k * o.kx, k * o.kz); this.spk[i] = 0; this.jug[i] = 0; if (o.pull) this.ty[i] = Math.atan2(o.kx, o.kz);
    this.tp[i] = down ? (this.rise[i] === 3 ? 1.5 : -1.5) : k * .5; this.sa[i] = 0; const r = rand(); this.rea[i] = !heavy ? (r < .8 ? FLOAT : TWIRL) : big || r < .55 ? TUMBLE : r < .8 ? WHEEL : TWIRL;
    this.wp[i] = k * (this.rea[i] === FLOAT ? 2.6 : this.rea[i] === TWIRL ? 1.2 : big ? 5 : rand(8, 12)); this.sw[i] = this.rea[i] === TWIRL ? this.mir[i] * rand(9, 13) : 0; this.bowl[i] = heavy ? 3 : 2;
  }
  hurt(i, d, o) {
    if (G.dim && this.team[i]) d *= G.dim(this.x[i], this.z[i]) > 0 ? 1.25 : .75; // thin in the light, thick in the dark
    const kind = this.kind[i], big = kind === 1, hero = o.src === 'hero', st = this.st[i], y = this.y[i], air = st === AIR || y > .1, yaw = this.yaw[i], s = Math.sin(yaw), c = Math.cos(yaw); if (st === CRACK) d *= 3;
    this.hx[i] = o.kx * c - o.kz * s; this.hz[i] = o.kx * s + o.kz * c; this.jo[i] = 1; const block = kind === 3 && !o.heavy && !air && st !== DOWN && st !== CRACK && this.op[i] <= 0 && this.hz[i] < -.1; if (block) d *= .25;
    this.hp[i] -= d; this.fl[i] = block ? .4 : 1; const kb = o.kb * (big ? .4 : 1), up = o.up || 0;
    if (o.src !== 'unit') { G.fx.hit(this.x[i], y + 1.1, this.z[i], this.team[i], o.heavy, o); if (block && hero) G.audio.block(); }
    if (this.hp[i] <= 0) {
      this.dead[i] = 1; this.tok[i] = 0; this.shove(i, o, kb + rand(3), .5); this.toss(i, o, up < 0 && y > .3 ? up : Math.max(up, rand(3, 7)), o.heavy || kb > 5); this.t[i] = rand(.35, .8); if (o.finish) this.t[i] = 0; this.lifted++;
      G.game.onKill(this.team[i], this.x[i], this.z[i], hero, big); return;
    }
    if (o.src === 'unit' && st !== ACT) return;
    if (block) { this.vx[i] = o.kx * 1.5; this.vz[i] = o.kz * 1.5; if (st === ACT) { this.mood[i] = BRACE; this.mt[i] = .8; } return; }
    if (big && !o.heavy && st !== AIR) return;
    this.tok[i] = 0; this.mood[i] = CALM; if (kind === 3 && o.heavy) this.op[i] = 3;
    if (hero && o.heavy && up <= 0 && st !== AIR && this.hp[i] < KIND[kind].hp * .65) { this.st[i] = CRACK; this.t[i] = 6; this.y[i] = 0; this.shove(i, o, kb * .5, .14); return; }
    if (st === CRACK && !up && !o.heavy) { this.shove(i, o, kb * .3, .14); return; } // light blows leave a cracked soldier open to a sunder
    if (up < 0 && y > .3) { // spiked: straight down, then a bounce
      this.st[i] = AIR; this.spk[i] = 1; this.rea[i] = SPIKED; this.vy[i] = Math.min(up, -14); this.shove(i, o, kb * .25, .3); this.tp[i] = wrap(this.tp[i]); this.wp[i] = (-1.45 - this.tp[i]) * 9; this.sw[i] = 0; return;
    }
    if (air) { // juggled: lift again, stay near the attacker, change the tumble
      const pop = Math.max(up, o.pop || 0, 3.2); if (st !== AIR) this.toss(i, o, pop, o.heavy); else { this.rea[i] = o.heavy ? TUMBLE : this.jug[i] % 3 === 2 ? TWIRL : FLOAT; this.wp[i] = (this.wp[i] < 0 ? -1 : 1) * (o.heavy ? 11 : rand(2.5, 5)); this.sw[i] = this.rea[i] === TWIRL ? this.mir[i] * 11 : 0; }
      this.jug[i] = Math.min(200, this.jug[i] + 1); this.spk[i] = 0; this.vy[i] = pop * (big ? .7 : y > 5 ? .5 : 1); this.shove(i, o, o.heavy ? kb : Math.min(kb * .5, 3), .55); if (o.heavy) this.bowl[i] = 3; return;
    }
    if (up > 0) { this.toss(i, o, big ? up * .7 : up, o.heavy && o.kb > 4); this.shove(i, o, kb, .5); this.lifted++; return; }
    if (st === DOWN) { this.toss(i, o, Math.max(o.pop || 0, 2.6), false); this.wp[i] = this.sw[i] = 0; this.rea[i] = LAIN; this.shove(i, o, kb * .5, .3); return; } // hops off the ground, still lying
    this.shove(i, o, kb, .14); if (st === STAG && this.rea[i] === DAZE && this.t[i] > .35 && !o.heavy && !o.stun) return;
    const side = Math.abs(this.hx[i]); let r = RECOIL, t = .45; this.mir[i] = this.hx[i] > 0 ? 1 : -1; this.st[i] = STAG;
    if (o.stun > 0) { r = DAZE; t = o.stun * (big ? .6 : 1); } else if (kind === 3 && o.heavy) { r = OPEN; t = 1; } else if (o.heavy) { r = o.kb >= 8 ? STUMBLE : FOLD; t = .62; }
    else if (o.arc < .8) { r = FOLD; t = .5; } else if (o.kb >= 5) { r = STUMBLE; t = .55; } else if (side > .75 || (o.src !== 'unit' && rand() < .22)) { r = SPIN; t = .55; }
    this.rea[i] = r; this.t[i] = this.td[i] = t;
  }
  // A soldier flying low and fast knocks over the comrades it hits.
  crash(i) {
    const x = this.x[i], z = this.z[i], T = this.team[i]; let n = 0;
    for (let j = this.head[this.cell(x, z)]; j >= 0 && n < 10 && this.bowl[i]; j = this.next[j], n++) {
      if (j === i || !this.on[j] || this.team[j] !== T || this.dead[j] || this.kind[j] === 1 || this.y[j] > .1 || (this.st[j] !== ACT && this.st[j] !== STAG)) continue; const dx = this.x[j] - x, dz = this.z[j] - z; if (dx * dx + dz * dz > 1.3) continue;
      const v = Math.hypot(this.vx[i], this.vz[i]) || 1, o = CRASH; o.kx = this.vx[i] / v; o.kz = this.vz[i] / v; const s = Math.sin(this.yaw[j]), c = Math.cos(this.yaw[j]); this.hx[j] = o.kx * c - o.kz * s; this.hz[j] = o.kx * s + o.kz * c;
      this.tok[j] = 0; this.mood[j] = CALM; this.toss(j, o, rand(2.4, 3.8), false); this.wp[j] = this.hz[j] <= .35 ? -4.5 : 4.5; this.bowl[j] = 0; this.vx[j] = o.kx * v * .5; this.vz[j] = o.kz * v * .5; this.fl[j] = .4; this.vx[i] *= .75; this.vz[i] *= .75; this.bowl[i]--;
    }
  }
  // Every few seconds a few soldiers around the hero raise their weapons and rush in together. Attack tokens still decide who may strike.
  muster(x, z, r, most, wait) {
    let n = 0; this.near(x, z, r, i => { if (n < most && this.team[i] === 1 && this.st[i] === ACT && !this.dead[i] && (this.kind[i] === 0 || this.kind[i] === 4) && this.tgt[i] === HERO && this.mood[i] !== RUSH) this.gang[n++] = i; });
    if (n < 2) return 0; for (let k = 0; k < n; k++) { const i = this.gang[k]; this.mood[i] = RALLY; this.mt[i] = wait + rand(.35); this.cd[i] = Math.min(this.cd[i], wait + .4); } return n;
  }
  update(dt) {
    this.build(); const H = G.hero, D = G.diff, all = G.world.obstacles, x = this.x, z = this.z; let tok = 0; for (let i = 0; i < MAX; i++) if (this.on[i] && this.tok[i]) tok++;
    let fixed = 0; for (let k = 0; k < all.length; k++) if (!all[k].field) fixed++; if (this.obsN !== fixed) { this.fence(all.filter(o => !o.field)); } const obs = this.obs, obsAt = this.obsAt, obsL = this.obsL;
    const heart = [this.heart(0), this.heart(1)], busy = H.st === 'atk';
    if (D.tokens && H.alive && (this.rally -= dt) <= 0) { this.rally = rand(5, 8) / heart[1]; const a = rand(TAU); this.muster(H.x + Math.sin(a) * 4.5, H.z + Math.cos(a) * 4.5, 3, 4, .6); }
    for (let i = 0; i < MAX; i++) {
      if (!this.on[i]) continue; const K = KIND[this.kind[i]], T = this.team[i]; this.fl[i] = Math.max(0, this.fl[i] - dt * 6); this.jo[i] = Math.max(0, this.jo[i] - dt * 5); this.op[i] -= dt; this.cd[i] -= dt; let mvx = 0, mvz = 0, st = this.st[i], sp = K.spd; if (T && G.dim) sp *= G.dim(x[i], z[i]) > 0 ? .85 : 1.12;
      if (st === AIR) {
        const hang = this.jug[i] || this.vy[i] > 0 ? Math.abs(this.vy[i]) < 3 && !this.spk[i] && this.y[i] > 1 ? 12 : 21 : 21; // hangs a moment at the top of its flight, so there is time to hit it again
        this.vy[i] -= hang * dt; this.y[i] += this.vy[i] * dt; this.t[i] -= dt; this.tp[i] += this.wp[i] * dt; this.sa[i] += this.sw[i] * dt; if (this.rea[i] === FLOAT || this.rea[i] === SPIKED) this.wp[i] *= Math.exp(-(this.rea[i] === SPIKED ? 9 : 1.6) * dt); this.yaw[i] = dampAng(this.yaw[i], this.ty[i], 12, dt);
        if (this.bowl[i] && this.y[i] < 1.7 && this.vx[i] * this.vx[i] + this.vz[i] * this.vz[i] > 30) this.crash(i);
        if (this.dead[i] && (this.t[i] <= 0 || (this.y[i] <= 0 && this.vy[i] <= 0))) { G.fx.shatter(x[i], this.y[i] + .9, z[i], T, this.vx[i], this.vz[i], K.sc); this.free(i); continue; }
        if (this.y[i] <= 0 && this.vy[i] <= 0) {
          this.y[i] = 0;
          if (this.spk[i] === 1) { this.spk[i] = 2; this.vy[i] = 6.5; this.rea[i] = SPIKED; this.wp[i] = -5; G.fx.burst(x[i], .15, z[i], 0xd8d2c4, 6, 7, .45, .35); } // the bounce
          else { this.vy[i] = 0; this.st[i] = DOWN; const p = wrap(this.tp[i]), quick = this.kind[i] === 4; this.rise[i] = p > 0 ? 3 : quick ? 2 : i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0; this.t[i] = GETUP + rand(.15, .4); }
        }
      } else if (st === DOWN || st === STAG) { this.t[i] -= dt; if (this.t[i] <= 0) { this.st[i] = ACT; this.cd[i] = rand(.2, 1.1); this.think[i] = 0; } }
      else if (st === CRACK) { this.t[i] -= dt; if (this.t[i] <= 0) { this.st[i] = ACT; } }
      else {
        this.think[i] -= dt; if (this.think[i] <= 0) { this.think[i] = rand(.35, .65); this.retarget(i); if (rand() < .45) this.way[i] = rand(8); }
        if (this.mood[i] && (this.mt[i] -= dt) <= 0) { if (this.mood[i] === RALLY) { this.mood[i] = RUSH; this.mt[i] = 2; } else this.mood[i] = CALM; }
        const g = this.tgt[i]; let tx, tz, tr = .4, live = false;
        if (g === HERO && H.alive) { tx = H.x; tz = H.z; live = true; } else if (g <= -10) { const a = G.officers[-g - 10]; if (a && a.alive && a.team !== T) { tx = a.x; tz = a.z; tr = a.rad; live = true; } } else if (g >= 0 && this.on[g] && !this.dead[g] && this.team[g] !== T) { tx = x[g]; tz = z[g]; live = true; }
        this.eng[i] = live ? 1 : 0;
        if (st === ATK) {
          const A = ATKS[this.plan[i]], p = this.t[i], q = this.t[i] = p + dt / A.dur, hit = A.hit, lock = hit - (A.lock || 0) / A.dur; if (live && p < (A.lock ? lock : hit - .2)) this.yaw[i] = dampAng(this.yaw[i], Math.atan2(tx - x[i], tz - z[i]), 7, dt);
          const tell = hit - .34 / A.dur; if (A.heavy && g === HERO && p < tell && q >= tell) { G.fx.glint(x[i] + Math.sin(this.yaw[i]) * .5, 2.5, z[i] + Math.cos(this.yaw[i]) * .5); G.audio.tell(false); }
          // Attacks that close the gap commit to a direction and arrive just as they land, so a sidestep beats them.
          if (A.lock) { if (p < lock && q >= lock) this.lv[i] = live ? clamp((Math.hypot(tx - x[i], tz - z[i]) - 1.2 - tr) / A.lock, 0, A.max / A.lock) : 0; if (q >= lock && q < hit) { x[i] += Math.sin(this.yaw[i]) * this.lv[i] * dt; z[i] += Math.cos(this.yaw[i]) * this.lv[i] * dt; if (A.hop) this.y[i] = Math.sin((q - lock) / (hit - lock) * Math.PI) * A.hop; } else this.y[i] = 0; }
          if (p < hit && q >= hit && live) this.land(i, g, tx, tz, tr, A);
          if (this.t[i] >= 1 && this.st[i] === ATK) { this.st[i] = ACT; this.t[i] = 0; this.tok[i] = 0; this.cd[i] = this.kind[i] === 2 ? rand(3, 5.5) : rand(1.1, 2.8); this.plan[i] = K.set[rand(K.set.length) | 0]; this.way[i] = 5; }
        } else if (live) {
          const dx = tx - x[i], dz = tz - z[i], d = Math.hypot(dx, dz) || 1, me = g === HERO, mood = this.mood[i], away = mood === FLEE; this.yaw[i] = dampAng(this.yaw[i], away ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz), 8, dt);
          let A = ATKS[this.plan[i]]; const calm = mood === CALM || mood === BRACE || mood === RUSH, ready = calm && this.cd[i] <= 0 && (!me || tok < D.tokens); let want = this.kind[i] === 2 ? 11 : me && !ready ? 3.4 + (i % 7) * .6 + (1 - Math.min(1, heart[T])) * 1.2 : A.min ? (A.min + A.max) / 2 : K.r * .75;
          if (ready && A.min && d < A.min) { this.plan[i] = K.set[0]; A = ATKS[K.set[0]]; want = K.r * .75; }
          if (away || mood === FLINCH) { const s = away ? 1.25 : .5; mvx = -dx / d * s; mvz = -dz / d * s; } else if (mood === RALLY) { /* stands and calls */ }
          else if (d > want + .3) { const s = mood === RUSH ? 1.5 : 1; mvx = dx / d * s; mvz = dz / d * s; } else if (d < want - .8) { mvx = -dx / d * .5; mvz = -dz / d * .5; }
          else if (me) { // in the ring: circle either way, stop and shift, test the distance, or cover up
            const w = this.way[i]; if (w < 4) { const s = w % 2 ? .42 : -.42; mvx = dz / d * s; mvz = -dx / d * s; } else if (w === 4) { mvx = dx / d * .35; mvz = dz / d * .35; } else if (w === 5) { mvx = -dx / d * .3; mvz = -dz / d * .3; } else if (w === 6 && busy && d < 5.5 && mood === CALM && (this.kind[i] === 0 || this.kind[i] === 3)) { this.mood[i] = BRACE; this.mt[i] = rand(.7, 1.4); }
            if (mood === BRACE) { mvx *= .4; mvz *= .4; }
          }
          if (ready && d < (A.max || K.r) + tr) { this.st[i] = ATK; this.t[i] = .001; this.mood[i] = CALM; if (me) { this.tok[i] = 1; tok++; } }
        } else {
          const h = this.home[i] >= 0 ? this.home[i] : this.dest[i], b = G.bases[h];
          if (b) { const a = i * 2.4, r = b.r * (.25 + (i % 9) * .075), dx = b.x + Math.cos(a) * r - x[i], dz = b.z + Math.sin(a) * r - z[i], d = Math.hypot(dx, dz); if (d > 1.5) { mvx = dx / d; mvz = dz / d; this.yaw[i] = dampAng(this.yaw[i], Math.atan2(dx, dz), 6, dt); } else if (this.home[i] < 0 && b.owner === T) { const n = G.game.nextGoal(b.id, T); if (n >= 0) this.dest[i] = n; } }
        }
      }
      const fr = st === AIR ? .6 : 7; this.vx[i] *= Math.exp(-fr * dt); this.vz[i] *= Math.exp(-fr * dt);
      let ax = 0, az = 0; if (!this.dead[i] && this.y[i] < .5) { const c = this.cell(x[i], z[i]); let n = 0; for (let j = this.head[c]; j >= 0 && n < 9; j = this.next[j], n++) { if (j === i || !this.on[j]) continue; const dx = x[i] - x[j], dz = z[i] - z[j], q = dx * dx + dz * dz, R = K.rad + KIND[this.kind[j]].rad; if (q < R * R && q > 1e-5) { const d = Math.sqrt(q), f = (R - d) / d; ax += dx * f; az += dz * f; } } if (H.alive && T) { const dx = x[i] - H.x, dz = z[i] - H.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1 && d > .01 && H.y < 1) { ax += dx / d * (1 - d) * 2; az += dz / d * (1 - d) * 2; } } }
      const m = Math.sqrt(mvx * mvx + mvz * mvz); x[i] += (mvx * sp + this.vx[i] + ax * 6) * dt; z[i] += (mvz * sp + this.vz[i] + az * 6) * dt;
      this.mv[i] += (Math.min(1.3, m) - this.mv[i]) * Math.min(1, dt * 9); this.ph[i] += dt * 11 * this.mv[i];
      const oc = this.cell(x[i], z[i]); for (let k = obsAt[oc]; k < obsAt[oc + 1]; k++) { const o = obs[obsL[k]], dx = x[i] - o.x, dz = z[i] - o.z, R = o.r + .4, q = dx * dx + dz * dz; if (q < R * R && q > 1e-4) { const d = Math.sqrt(q); x[i] = o.x + dx / d * R; z[i] = o.z + dz / d * R; } }
      if (T === 0 && G.game.locked) { const b = G.bases[6], dx = x[i] - b.x, dz = z[i] - b.z, d = Math.hypot(dx, dz), R = b.r + 5; if (d < R) { x[i] = b.x + dx / d * R; z[i] = b.z + dz / d * R; } }
      x[i] = clamp(x[i], -118, 118); z[i] = clamp(z[i], -122, 122);
    }
    for (let k = 0; k < all.length; k++) { const o = all[k]; if (o.field) this.near(o.x, o.z, o.r + 1, i => { const dx = x[i] - o.x, dz = z[i] - o.z, R = o.r + .4, q = dx * dx + dz * dz; if (q < R * R && q > 1e-4) { const d = Math.sqrt(q); x[i] = o.x + dx / d * R; z[i] = o.z + dz / d * R; } }); }
  }
  retarget(i) {
    const T = this.team[i], x = this.x[i], z = this.z[i], H = G.hero;
    if (T === 1 && H.alive) { const d = Math.hypot(H.x - x, H.z - z); if (d < 17) { this.tgt[i] = HERO; return; } }
    for (let k = 0; k < G.officers.length; k++) { const a = G.officers[k]; if (a.alive && a.team !== T && Math.hypot(a.x - x, a.z - z) < 7 && (i + k) % 3 === 0) { this.tgt[i] = -10 - k; return; } }
    this.tgt[i] = this.nearest(1 - T, x, z, 11);
  }
  land(i, g, tx, tz, tr, A) {
    const T = this.team[i], x = this.x[i], z = this.z[i], d = Math.hypot(tx - x, tz - z), dmg = A.dmg * (T ? G.diff.dmg * (G.dim ? G.dim(x, z) > 0 ? .8 : 1.25 : 1) : 1);
    if (A.song) { if (T && g === HERO) { G.fx.ring(x, .1, z, 5, 0xb060ff, .5); G.fx.burst(x, 2.4, z, 0xc080ff, 8, 4, .5, .5); this.muster(x + (tx - x) * .6, z + (tz - z) * .6, 6, 4, .25); } else G.fx.bolt(T, x, 1.3, z, tx, tz, 6 * (T ? G.diff.dmg : 1)); return; }
    if (this.kind[i] === 2) { G.fx.bolt(T, x, 1.3, z, tx, tz, dmg); return; }
    if (A.quake && (g === HERO || Math.hypot(G.hero.x - x, G.hero.z - z) < 14)) G.fx.ring(x + Math.sin(this.yaw[i]) * 1.6, .1, z + Math.cos(this.yaw[i]) * 1.6, 2.4, T ? 0xa070ff : 0xffb050, .35);
    if (d > A.r + tr + .5 || (d > 1.2 && Math.abs(angDiff(this.yaw[i], Math.atan2(tx - x, tz - z))) > 1.1)) return; const heavy = !!A.heavy, o = BLOW; o.kx = (tx - x) / (d || 1); o.kz = (tz - z) / (d || 1); o.kb = A.kb; o.heavy = heavy; o.arc = 1;
    if (g === HERO) { const guarded = G.hero.st === 'guard', r = G.hero.hit({ team: 1, x, z, dmg, kb: A.kb, heavy, unit: i }); if (guarded && r && !heavy && this.st[i] === ATK) { o.kx *= -1; o.kz *= -1; o.kb = 4; const s = Math.sin(this.yaw[i]), c = Math.cos(this.yaw[i]); this.hx[i] = o.kx * c - o.kz * s; this.hz[i] = o.kx * s + o.kz * c; this.vx[i] = o.kx * 4; this.vz[i] = o.kz * 4; this.st[i] = STAG; this.rea[i] = RECOIL; this.t[i] = this.td[i] = .45; this.tok[i] = 0; } } // the weapon bounces off the guard
    else if (g <= -10) G.officers[-g - 10].hit({ team: T, x, z, dmg: dmg * .35, kb: 0, src: 'unit' });
    else this.hurt(g, dmg * (T ? 1.35 - G.morale / 140 : .65 + G.morale / 140), o);
  }
  // Works out one soldier's pose and eases towards it, leaving the result in P.
  pose(i, k0, time) {
    const st = this.st[i], b = i * NC, P = this.P, t = this.t[i], m = this.mir[i]; let k = k0, rawP = false, rawS = false;
    if (st === ATK) { sample(ATKS[this.plan[i]].c, t); k = 1 - (1 - k0) * (1 - k0); }
    else if (st === STAG) {
      const r = this.rea[i]; sample(REACT[r], 1 - t / this.td[i]); k = 1 - (1 - k0) * (1 - k0);
      if (r === DAZE) { const a = time * 5 + i; Q[RO] += Math.sin(a) * .2; Q[PT] += Math.cos(a) * .16; Q[HD] += Math.cos(a * 1.3) * .5; Q[TW] += Math.sin(a * .7) * .35; Q[LL] += Math.sin(a) * .3; Q[LR] -= Math.sin(a) * .3; }
      Q[TW] *= m; Q[SP] *= m; rawS = r === SPIN;
    } else if (st === AIR) { const r = this.rea[i]; sample(LIMBS[r], 0); rawP = rawS = true; Q[PT] = this.tp[i]; Q[SP] = this.sa[i]; if (r === WHEEL) { Q[RO] = this.tp[i] * m; Q[PT] = -.4; } else if (r === TWIRL) Q[PT] = -1.2 * Math.sign(-this.tp[i] || 1); if (r !== LAIN) { const a = time * 14 + i; Q[AL] += Math.sin(a) * .25; Q[AR] += Math.cos(a) * .25; Q[LL] += Math.cos(a) * .2; Q[LR] -= Math.cos(a) * .2; } if (this.y[i] < .5 && r === LAIN) Q[YY] = -.7; }
    else if (st === DOWN) { if (t < GETUP) { sample(RISE[this.rise[i]], 1 - t / GETUP); rawP = this.rise[i] === 1; } else sample(this.rise[i] === 3 ? FACE : BACK, 0); }
    else if (st === CRACK) { sample(KNEEL, 0); Q[RO] += Math.sin(time * 40 + i) * .03; Q[BD] += Math.sin(time * 5 + i) * .06; }
    else {
      // Standing and walking. The legs swing with the pace, and the arms and waist take the mood.
      const mv = this.mv[i], sw = Math.sin(this.ph[i]) * mv, md = this.mood[i], e = this.eng[i], w = Math.min(1, mv * 1.6), br = Math.sin(time * 2.2 + i * 1.7); if (md) sample(MOOD[md === BRACE && this.kind[i] === 3 ? COVER : md], 0); else { Q.fill(0); const c = this.kind[i]; Q[LL] = e ? -.38 : -.04; Q[LR] = e ? .36 : .04; Q[YY] = e ? -.07 : 0; Q[TW] = e ? (c === 3 ? .35 : -.35) : 0; Q[AL] = (e ? -.6 : -.3) - sw * .5; Q[OL] = .1; Q[AR] = (e && c !== 2 ? .12 : -.22) + sw * .25; Q[WR] = e && c !== 2 ? -.2 : 0; Q[OR] = -.08; Q[BD] = .06 + mv * .12 + (e ? .1 : 0); }
      if (md === RALLY) Q[AR] += Math.max(0, Math.sin(time * 13 + i)) * .7;
      Q[BD] += br * .035; Q[AL] += br * .05; Q[LL] = Q[LL] * (1 - w) + sw * .95; Q[LR] = Q[LR] * (1 - w) - sw * .95; Q[YY] += Math.abs(Math.cos(this.ph[i])) * .06 * mv; Q[PT] += mv > 1 ? .15 : 0;
    }
    // Lean along the last blow: backwards and forwards through waist and body, sideways through the roll. The jolt also shows on soldiers who shrug a blow off.
    const le = Q[LE] + this.jo[i] * (st === AIR || st === DOWN ? 0 : .28); if (le) { const f = le * this.hz[i]; Q[PT] += f * .45; Q[BD] += f * .6; Q[HD] += f * .4; Q[RO] -= le * this.hx[i] * .6; }
    if (this.raw[i]) { this.raw[i] = 0; k = 1; }
    if (!rawP) { P[b + PT] = wrap(P[b + PT]); P[b + RO] = wrap(P[b + RO]); } if (!rawS) P[b + SP] = wrap(P[b + SP]);
    for (let j = 0; j < SP; j++) P[b + j] += (Q[j] - P[b + j]) * k; if (rawP) { P[b + PT] = Q[PT]; if (st === AIR && this.rea[i] === WHEEL) P[b + RO] = Q[RO]; } P[b + SP] = rawS ? Q[SP] : P[b + SP] + (Q[SP] - P[b + SP]) * k;
  }
  render() {
    FILM.value = G.lens ? 99 : 0; const cam = G.camera, time = G.time, k = 1 - Math.exp(-16 * clamp(time - this.rt, 0, .2)); this.rt = time; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, tan = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, n = this.n; n.fill(0); let s = 0; const w = this.sPos.array, P = this.P;
    for (let i = 0; i < MAX; i++) {
      if (!this.on[i]) continue; const x = this.x[i], y = this.y[i], z = this.z[i], dx = x - e[12], dy = y + 1 - e[13], dz = z - e[14], f = -(dx * e[8] + dy * e[9] + dz * e[10]);
      if (G.lens && dx * dx + dy * dy + dz * dz < G.lens * G.lens) { this.raw[i] = 1; continue; } if (f < -3 || Math.abs(dx * e[0] + dy * e[1] + dz * e[2]) > f * tan + 4) { this.raw[i] = 1; continue; } // out of view: neither posed nor drawn
      this.pose(i, k, time); const M = this.team[i] * KIND.length + this.kind[i], g = this.mesh[M].geometry.attributes, o = n[M]++ * 4, b = i * NC, st = this.st[i], sc = KIND[this.kind[i]].sc * (.94 + (i * 37 % 13) / 100);
      const p = g.iPos.array, h = g.iFx.array, A = g.iA.array, B = g.iB.array, C = g.iC.array; p[o] = x; p[o + 1] = y + P[b + YY] * sc; p[o + 2] = z; p[o + 3] = this.yaw[i] + P[b + SP];
      h[o] = sc; h[o + 1] = this.fl[i] * .55; h[o + 2] = st === CRACK ? .45 + Math.sin(time * 12) * .25 : 0; h[o + 3] = st === ATK && this.t[i] < .6 && this.tok[i] ? 1 : this.mood[i] === RALLY ? .35 : 0;
      A[o] = P[b]; A[o + 1] = P[b + 1]; A[o + 2] = P[b + 2]; A[o + 3] = P[b + 3]; B[o] = P[b + 4]; B[o + 1] = P[b + 5]; B[o + 2] = P[b + 6]; B[o + 3] = P[b + 7]; C[o] = P[b + 8]; C[o + 1] = P[b + 9]; C[o + 2] = P[b + 10]; C[o + 3] = P[b + 11];
      const q = s++ * 4; w[q] = x; w[q + 1] = Math.max(0, y); w[q + 2] = z; w[q + 3] = KIND[this.kind[i]].sc;
    }
    // Only the part of each buffer in use is sent to the graphics card.
    const send = (a, n) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * 4); a.needsUpdate = true; } };
    this.mesh.forEach((m, k) => { m.visible = n[k] > 0; if (!m.visible) return; const g = m.geometry; g.instanceCount = n[k]; for (const a of ATTR) send(g.attributes[a], n[k]); });
    this.shadow.geometry.instanceCount = s; send(this.sPos, s);
  }
}
