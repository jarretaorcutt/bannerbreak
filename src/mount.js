// Mounts. The keld is a horned runner painted in few strokes: a horse's body, a hound's bounding gallop, and a
// loose mane and tail that lift off it as it moves. One skeleton, three breeds, no clips: every gait is computed.
// Hero.steed is always a Steed. It takes over the hero's frame while riding (st 'ride', 'guard', 'charge', 'atk') or vaulting up (st 'vault').
import * as THREE from 'three';
import { G, TAU, clamp, damp, rand, angDiff, dampAng } from './state.js';
import { Kit, facet, skin, pull, wash, tea, P, JN } from './rig.js';
import { m, clip, mirror } from './moves/common.js';
import { AIR, DOWN } from './crowd.js';
import { save } from './save.js';
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, mix = (a, b, t) => a + (b - a) * t, fract = v => v - Math.floor(v);
export const BREED = {
  sael: { name: 'Eddy', s: 1.06, w: 1.04, hide: 0xcfc8b8, dark: 0x4d6a70, plate: 0xf2ead6, gem: 0x2aa9a6, cloth: 0xe0702a, trim: 0xd9a24a, glow: 0x5ff0e0, horn: 'crescent' },
  brannoch: { name: 'Ballast', s: 1.24, w: 1.36, hide: 0x7a4631, dark: 0x33262a, plate: 0xa4abb0, gem: 0xb8481c, cloth: 0x2f7488, trim: 0xb9bfc4, glow: 0xff7a3a, horn: 'anchor' },
  ione: { name: 'Tallow', s: 1.1, w: 1.06, hide: 0x3b3340, dark: 0x1d1a24, plate: 0xe2d3ae, gem: 0xb87a24, cloth: 0x8a2f4a, trim: 0xc8963e, glow: 0xffc23a, horn: 'candle' },
};
// ---------------------------------------------------------------- body
const UP = new THREE.Vector3(0, 1, 0), cy = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s);
// Hull through rings of [position along +Z, height, half width, half depth], and a limb through rings of [distance down, shift forwards, half width, half depth]
const hull = (r, o) => skin(r.map(([z, y, w, h]) => [z, w, h, 0, -y]), { n: 9, ...o }).rotateX(Math.PI / 2), limb = (r, o) => skin(r.map(([d, z, w, h]) => [-d, w, h, 0, z]), { n: 6, ...o });
const L1 = [.38, .5, .4], L2 = [.46, .52, .46], SOLE = .08, STAND = 1.38; // foreleg, hindleg, sole height, height of the back
// Three washes, one for each breed: coat, legs, mane and tail, horns, eye
const BLACK = wash(0x1f1c1f, { st: .4 }), TACK = wash(0x2b2628, { st: .2 }), CLOTH = wash(0xc8321e, { e: .25 }), EDGE = wash(0x1b191c), FELT = wash(0xecebe8, { e: .4, st: -.3 });
const COAT = {
  crescent: { hide: wash(0xecebe8, { e: .42, st: -.42 }), leg: wash(0xa9a5a0, { e: .1, st: -.7 }), hair: { ...BLACK, dry: .5 }, horn: wash(0x2b282b), eye: EDGE, muzzle: wash(0x8b8784, { st: -.4 }) },
  anchor: { hide: wash(0x3b3734, { st: .5 }), leg: wash(0x292627, { st: .4 }), hair: wash(0xe6e3dd, { e: .35, st: -.7, dry: .65 }), horn: wash(0xc9c7c2, { e: .2, st: -.4 }), eye: wash(0xf2f1ee, { e: 1 }), muzzle: wash(0x211e1f) },
  candle: { hide: wash(0x6d6664, { st: .4 }), leg: wash(0x373233, { st: .4 }), hair: wash(0xd8d4cc, { e: .3, st: -.7, dry: .6 }), horn: wash(0x231f21), eye: wash(0xf2f1ee, { e: 1 }), muzzle: wash(0x373233) },
};
const BODIES = new Map();
function build(b) {
  if (BODIES.has(b)) return BODIES.get(b); const K = {}, k = n => K[n] ||= new Kit(), w = b.w, heavy = b.horn === 'anchor', wick = b.horn === 'candle', { hide, leg, hair, horn, eye, muzzle } = COAT[b.horn], q = heavy ? 1.35 : 1;
  const C = k('chest'), Ru = k('rump'), S = k('saddle'), H = k('head'), hw = mix(1, w, .5); // deep chest, tucked waist, round haunches
  C.add(hull([[-.36, .01, .16, .19], [-.18, -.02, .215, .26], [.05, -.06, .25, .325], [.28, -.07, .25, .34], [.48, -.04, .21, .3], [.63, .0, .14, .21], [.7, .02, .05, .09], [.71, .02, .0, .0]]), hide, 0, 0, 0, 0, 0, 0, w, 1, 1);
  Ru.add(hull([[.34, .0, .17, .19], [.12, .01, .185, .215], [-.12, .02, .222, .25], [-.36, .02, .226, .25], [-.54, .02, .17, .2], [-.64, .03, .07, .1], [-.66, .03, .0, .0]]), hide, 0, 0, 0, 0, 0, 0, w, 1, 1);
  k('neck').add(hull([[-.2, -.06, .15, .27], [.02, -.03, .135, .22], [.24, .0, .105, .165], [.47, .01, .084, .125]]), hide, 0, 0, 0, 0, 0, 0, w, 1, 1); k('neck2').add(hull([[-.08, .0, .09, .13], [.14, .01, .08, .112], [.32, .01, .076, .1], [.42, .0, .06, .08]]), hide, 0, 0, 0, 0, 0, 0, mix(1, w, .6), 1, 1);
  // Mane: single strokes that turn over the crest, lie down the neck and run dry. The last of each stands on its own pivot and streams back at speed.
  const lock = (n, x, y, z, l, r) => k(n).add(pull([[x * .15, y - .06, z], [x * .5, y + .05 * q, z - .06], [x * 1.25, y - .03, z - l * .5], [x * 1.5, y - .16 * q, z - l]], r * q, { n: 4, m: 4, flat: .45, side: [0, .6, 1], root: .7 }), hair);
  for (let i = 0; i < 4; i++) { lock('neck', i % 2 ? .1 : -.1, .15 - i * .012, .08 + i * .13, .42, .08); if (i < 2) lock('neck2', i % 2 ? -.09 : .09, .1, .16 + i * .16, .36, .07); } for (const n of ['crest0', 'crest1']) for (const [x, l, h] of [[0, .72, .26], [.12, .58, .17], [-.12, .62, .2]]) k(n).add(pull([[x * .2, -.06, .14], [x * .5, h * .7, .02], [x, h, -l * .45], [x * 1.3, h * .55, -l]], .085 * q, { n: 4, m: 5, flat: .5, side: [0, 1, .4], root: .6 }), hair);
  if (heavy || wick) for (const [x, z] of [[.055, .3], [-.055, .3], [0, .42]]) k('neck').add(pull([[x, -.08, z], [x * 1.2, -.2, z - .14], [x, -.32, z - .34], [x * .4, -.42, z - .52]], .1, { n: 5, m: 5, flat: .6, root: .7 }), hair); // and a beard down the throat
  H.add(hull([[-.12, .0, .04, .06], [-.07, .01, .078, .1], [.04, .015, .092, .108], [.16, -.0, .074, .086], [.3, -.03, .052, .06], [.42, -.05, .05, .056], [.48, -.058, .034, .036], [.495, -.06, .0, .0]]), hide, 0, 0, 0, 0, 0, 0, hw, 1, 1); H.add(hull([[.36, -.043, .054, .061], [.43, -.052, .053, .059], [.488, -.06, .034, .036], [.503, -.06, .0, .0]]), muzzle, 0, 0, 0, 0, 0, 0, hw, 1, 1);
  k('jaw').add(hull([[-.05, .01, .05, .04], [.08, -.01, .05, .045], [.26, -.02, .036, .028], [.37, -.02, .02, .014]], { n: 6 }), hide);
  for (const s of [1, -1]) { H.add(pull([[s * .083 * hw, .03, .06], [s * .09 * hw, .055, .11], [s * .072 * hw, .035, .17]], .014, { n: 4, m: 5, flat: .7, side: [0, 1, 0] }), eye); H.add(pull([[s * .05 * hw, -.035, .43], [s * .046 * hw, -.03, .465]], .01, { n: 4, m: 3 }), EDGE); k(s > 0 ? 'earL' : 'earR').add(pull([[0, -.02, 0], [s * .03, .09, .01], [s * .04, .2, -.03]], .042, { n: 5, m: 5, flat: .4, root: .6, at: .4 }), hide); }
  for (const s of [1, -1]) H.add(pull([[s * .02, .08, -.06], [s * .035, .15, .02], [s * .05, .1, .12], [s * .045, .02, .23]], .05, { n: 4, m: 5, flat: .5 }), hair); // forelock
  const tine = (p, r, o) => H.add(pull(p, r, { n: 5, m: 8, root: .9, at: .1, tip: .08, ...o }), horn);
  for (const s of [1, -1]) if (heavy) { tine([[s * .05, .09, -.03], [s * .22, .14, -.09], [s * .4, .06, -.1], [s * .48, -.14, -.02], [s * .4, -.32, .1]], .068); H.add(hull([[-.06, .1, .07, .03], [.0, .115, .09, .045], [.09, .09, .07, .03]], { n: 8 }), horn); }
    else if (wick) { tine([[s * .04, .08, 0], [s * .12, .26, -.1], [s * .2, .44, -.14], [s * .17, .64, -.1]], .03, { n: 4, m: 6, tip: .5 }); tine([[s * .13, .27, -.1], [s * .26, .34, -.17], [s * .32, .5, -.19]], .022, { n: 4, m: 5, tip: .5 }); tine([[s * .08, .17, -.05], [s * .14, .26, .06], [s * .13, .4, .1]], .02, { n: 4, m: 5, tip: .5 }); for (const [x, y, z, r] of [[.17, .63, -.1, 1.2], [.32, .5, -.19, 1], [.13, .4, .1, .9]]) { H.add(cy(.04 * r, .02, .03, 7), horn, s * x, y, z); H.add(pull([[s * x, y, z], [s * x, y + .06 * r, z], [s * x + .008, y + .16 * r, z - .02]], .034 * r, { n: 4, m: 4, at: .35 }), wash(0xf0b060, { e: .9 })); } } // flames that never go out
    else tine([[s * .045, .08, .01], [s * .11, .22, -.1], [s * .19, .34, -.28], [s * .2, .5, -.44], [s * .11, .68, -.5]], .04);
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', f = i => k('F' + n + i), h = i => k('H' + n + i), lw = mix(1, w, .9) * 1.12, ld = mix(1, w, .6) * 1.1, add = (t, g, l) => t.add(g, l, 0, 0, 0, 0, 0, 0, lw, 1, ld);
    add(f(0), limb([[-.24, -.02, .02, .04], [-.18, -.02, .075, .13], [-.04, .0, .1, .17], [.12, .0, .09, .135], [.28, .0, .065, .088], [.42, .0, .05, .062]], { n: 8 }), hide); add(f(1), limb([[-.07, .0, .05, .06], [.05, .01, .06, .072], [.24, .005, .046, .054], [.42, .0, .036, .042], [.52, .0, .042, .046]]), leg); add(f(2), limb([[-.03, .0, .042, .046], [.1, .0, .032, .036], [.28, .0, .03, .036], [.42, .01, .044, .05]]), leg);
    add(h(0), limb([[-.24, -.03, .03, .05], [-.16, -.03, .09, .15], [-.02, .0, .125, .21], [.16, .02, .115, .175], [.34, .01, .078, .11], [.5, .0, .054, .066]], { n: 8 }), hide); add(h(1), limb([[-.07, .0, .054, .066], [.08, -.015, .066, .086], [.28, -.005, .046, .056], [.46, .0, .038, .046], [.54, -.01, .044, .054]]), leg); add(h(2), limb([[-.03, -.01, .043, .052], [.12, .0, .034, .04], [.34, .0, .032, .037], [.48, .01, .044, .05]]), leg);
    for (const [t, sh, at] of [[f(3), f(2), .37], [h(3), h(2), .42]]) { t.add(limb([[-.06, .01, .044, .05], [-.01, .02, .05, .058], [.076, .045, .068, .084], [.078, .045, .0, .0]], { n: 8 }), EDGE, 0, 0, 0, 0, 0, 0, lw * (heavy ? 1.25 : 1), 1, 1); for (let i = 0; i < 3; i++) { const a = Math.PI + (i - 1) * 1.15, x = Math.sin(a), z = Math.cos(a); sh.add(pull([[x * .03, -at + .1, z * .035], [x * .07 * q, -at - .02, z * .08 * q], [x * .08 * q, -at - .1, z * .13 * q]], .036 * q, { n: 3, m: 3, flat: .6 }), hair); } } // hooves under feathered fetlocks
  }
  for (let i = 0; i < 6; i++) { const T = k('tail' + i), r = [.045, .075, .1, .1, .085, .06][i] * (heavy ? 1.2 : 1), L = i < 5 ? .62 : .95; for (const [x, y] of i < 1 ? [[0, 0]] : [[.5, .5], [-.5, -.5]]) T.add(pull([[x * r * .4, y * r, .05], [x * r, y * r + .01, -L * .35], [x * r * 1.5, y * r * 1.4, -L * .7], [x * r * 1.2, y * r * 2 - (i === 5 ? .05 : 0), -L]], r * (i > 4 ? .95 : 1.3), { n: 4, m: 4, flat: .8, side: [1, 0, 0], root: i > 4 ? .95 : .7 }), i > 3 ? { ...hair, dry: .85 } : hair); } // each link carries strokes that lap over the next
  // Tack: a red cloth edged in black, a leather seat, a roll behind it
  const y = .22; S.add(hull([[-.36, y - .035, .2, .06], [-.2, y - .02, .235, .066], [.05, y - .02, .24, .066], [.26, y - .015, .2, .06]]), CLOTH, 0, 0, 0, 0, 0, 0, w, 1, 1); S.add(hull([[-.32, y + .14, .1, .02], [-.27, y + .1, .15, .07], [-.18, y + .045, .16, .055], [-.02, y + .03, .15, .05], [.1, y + .06, .115, .06], [.17, y + .15, .06, .05], [.19, y + .19, .0, .0]]), TACK, 0, 0, 0, 0, 0, 0, w, 1, 1);
  for (const z of [.13, -.2]) S.add(new THREE.TorusGeometry(1, .03, 3, 12), TACK, 0, -.055, z, 0, 0, 0, .258 * w, .325, 1.1); for (const [z, a, c] of [[-.37, .204, .062], [.27, .2, .062]]) S.add(new THREE.TorusGeometry(1, .06, 3, 8, Math.PI), EDGE, 0, y - .035, z, 0, 0, 0, a * w, c, .3);
  for (const [n, s] of [['flapL', 1], ['flapR', -1]]) { const F = k(n), p = (l, a, c, x) => F.add(skin([[.02, .0, .2], [-.2, .02, .235], [-.42, .025, .245], [-.52, .02, .2]].map(([Y, X, Z]) => [Y * a, .012 + X, Z * c]), { n: 8, fold: 3, amp: .006 }), l, s * x, 0, 0, 0, 0, s * .1); p(EDGE, 1.06, 1.06, 0); p(CLOTH, .98, .93, .012); for (const z of [-.14, 0, .14]) F.add(pull([[s * .05, -.5, z], [s * .07, -.6, z], [s * .075, -.7, z]], .026, { n: 3, m: 2, root: .7, tip: .6 }), { ...EDGE, dry: .5 }); }
  C.add(new THREE.TorusGeometry(1, .05, 3, 12), TACK, 0, -.03, .52, -.2, 0, 0, .215 * w, .3, .5); C.add(pull([[0, -.28, .62], [0, -.4, .63], [0, -.56, .6]], .05, { n: 6, m: 5, root: .7, tip: .75 }), { ...CLOTH, dry: .5 }); // a red tassel at the breast
  S.add(cy(heavy ? .09 : .07, heavy ? .09 : .07, .46, 8), FELT, 0, y + .06, -.42, 0, 0, Math.PI / 2, 1, w, 1); for (const s of [1, -1]) { S.add(cy(heavy ? .096 : .076, heavy ? .096 : .076, .035, 8), TACK, s * .13 * w, y + .06, -.42, 0, 0, Math.PI / 2); if (heavy) S.add(new THREE.TorusGeometry(.1, .028, 5, 12), tea(.92), s * .27 * w, .1, -.38, 0, 1.4); if (wick) { S.add(cy(.006, .006, .14, 4), EDGE, s * .31, .1, -.42); S.add(skin([[.055, .035], [.03, .058], [-.03, .058], [-.055, .035]], { n: 9 }), wash(0xf6f5f2, { e: 1 }), s * .31, -.02, -.42); for (const t of [1, -1]) S.add(cy(.038, .038, .014, 8), EDGE, s * .31, -.02 + t * .06, -.42); } }
  const g = {}; for (const n in K) g[n] = K[n].geometry(); BODIES.set(b, g); return g;
}
// ---------------------------------------------------------------- how high each obstacle stands, so low ones can be jumped
const TALL = new WeakMap(), LOW = 2.1;
function survey() {
  if (survey.done === G.world) return; survey.done = G.world; const cells = new Map(), key = (x, z) => (x / 8 | 0) + 40 + ((z / 8 | 0) + 40) * 100, v = new THREE.Vector3(), I = new THREE.Matrix4(); G.scene.updateMatrixWorld(true);
  for (const o of G.world.obstacles) { TALL.set(o, [0, 0, 0]); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = key(o.x + a * 8, o.z + b * 8); if (!cells.has(q)) cells.set(q, []); cells.get(q).push(o); } }
  const put = (slot) => { const L = cells.get(key(v.x, v.z)); if (L) for (const o of L) { const dx = v.x - o.x, dz = v.z - o.z, r = o.r + .1; if (dx * dx + dz * dz < r * r) { const h = TALL.get(o); if (v.y > h[slot]) h[slot] = v.y; } } };
  // Slot 0 is stone, 1 and 2 the dressing shown for each owner
  G.scene.traverse(q => { if (!q.isMesh || !q.receiveShadow || q.geometry.type === 'PlaneGeometry') return; const p = q.geometry.attributes.position, L = G.world.bases, i = L.findIndex(b => b.look.includes(q)), slot = i < 0 ? 0 : 1 + L[i].look.indexOf(q); if (!p) return;
    for (let k = 0; k < (q.isInstancedMesh ? q.count : 1); k++) { if (q.isInstancedMesh) { q.getMatrixAt(k, I); I.premultiply(q.matrixWorld); if (Math.hypot(I.elements[12], I.elements[14]) > 175) continue; } else I.copy(q.matrixWorld); for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j).applyMatrix4(I); put(slot); } } });
}
// Obstacles added later may carry their own height as h.
function height(o) { const h = TALL.get(o); if (!h) return o.h ?? 3.2; let T = 1; for (const b of G.bases) if (Math.hypot(b.x - o.x, b.z - o.z) < b.r + 8) T = b.owner; return Math.max(h[0], h[1 + T]); }
// ---------------------------------------------------------------- mounted moves
const SEAT = { hips: [0, 0, 0], legL: [-1.12, .1, .62], shinL: [1.2, 0, 0], legR: [-1.12, -.1, -.62], shinR: [1.2, 0, 0], y: 0 }, REIN = { armL: [-.7, -.05, .12], foreL: [-.75, 0, 0], handL: [.95, 0, .3] };
const up = (...k) => clip(...k.map(([t, o]) => [t, { ...SEAT, ...REIN, ...o }])), rest = { spine: [.2, 0, 0], head: [-.1, 0, 0], armR: [.1, -.1, -.35], foreR: [-.35, 0, 0], handR: [.7, 0, 0] };
const cutA = { spine: [-.1, -.55, .1], head: [0, .3, 0], armR: [-2.6, -.75, -.3], foreR: [-.9, 0, 0], handR: [-.2, 0, 0] }, cutB = { spine: [.42, -.35, .5], head: [.1, .1, -.2], armR: [-.75, -.55, -.55], foreR: [0, 0, 0], handR: [0, 0, 0] }, cutC = { spine: [.35, -.85, .42], head: [.1, .4, -.1], armR: [.75, -.4, -.5], foreR: [-.1, 0, 0], handR: [.2, 0, 0] };
const crossA = { spine: [-.05, -.35, .1], armR: [-2.7, .5, 0], foreR: [-1, 0, 0], handR: [-.2, 0, 0] }, crossB = { spine: [.45, .75, -.5], head: [.1, -.4, .15], armR: [-.95, .75, 0], foreR: [0, 0, 0], handR: [0, 0, 0] }, crossC = { spine: [.35, 1.2, -.42], head: [.1, -.7, .1], armR: [-.75, 1.25, .1], foreR: [-.25, 0, 0], handR: [.3, 0, 0] };
const right = up([0, cutA], [.26, cutA], [.44, cutB], [.6, cutC], [.8, cutC], [1, rest]), left = up([0, crossA], [.26, crossA], [.44, crossB], [.6, crossC], [.8, crossC], [1, rest]);
const scoop = up([0, cutC], [.3, { ...cutC, spine: [.5, -.9, .5] }], [.46, { ...cutB, spine: [.3, -.3, .45], armR: [-1.1, -.4, -.5] }], [.6, { spine: [-.3, .2, 0], head: [-.2, 0, 0], armR: [-2.8, .1, 0], foreR: [-.1, 0, 0], handR: [0, 0, 0] }], [.82, { spine: [-.25, .2, 0], armR: [-2.8, .1, 0], foreR: [-.1, 0, 0] }], [1, rest]);
const wound = { spine: [.1, -1.25, .15], head: [0, .9, 0], armR: [-1.25, -1.1, 0], foreR: [-.35, 0, 0], handR: [.2, 0, 0], armL: [-1, .2, 0] };
const sweep = up([0, wound], [.22, wound], [.36, { spine: [.35, -.5, .2], armR: [-1.4, -.9, 0], foreR: [0, 0, 0], handR: [0, 0, 0] }], [.5, { spine: [.35, .7, -.2], armR: [-1.4, .5, 0], foreR: [0, 0, 0], handR: [0, 0, 0] }], [.62, { spine: [.2, 1.35, -.2], head: [0, -.8, 0], armR: [-1.3, 1.2, 0], foreR: [0, 0, 0] }], [.82, { spine: [.2, 1.35, -.2], head: [0, -.8, 0], armR: [-1.2, 1.2, 0], foreR: [-.1, 0, 0] }], [1, rest]);
const CLIPS = {
  charge: up([0, wound]), guard: up([0, { spine: [.15, 0, 0], armR: [-1.35, .5, 0], foreR: [-1.1, 0, 0], handR: [-1, 0, 0], armL: [-1.2, -.35, 0], foreL: [-1.1, 0, 0], handL: [-.8, 0, 0] }]), hurt: up([0, { spine: [-.4, .3, .25], head: [-.3, 0, 0], armR: [-.4, -.9, 0] }], [1, rest]),
  cheer: up([0, rest], [.35, { spine: [-.1, -.2, 0], head: [-.2, 0, 0], armR: [-2.95, -.15, 0], foreR: [-.1, 0, 0], handR: [0, 0, 0] }]),
  vault: clip([0, { spine: [.45, 0, 0], armL: [-1.5, -.2, 0], armR: [.5, -.2, -.3], legL: [-.9, 0, .1], shinL: [1.3, 0, 0], legR: [.5, 0, -.1], shinR: [.4, 0, 0], y: -.2 }], [.42, { spine: [.55, .35, -.35], head: [-.2, 0, .2], armL: [-1.1, -.2, .1], foreL: [-.3, 0, 0], armR: [-.5, -.9, -.4], legL: [-.2, 0, .1], shinL: [.7, 0, 0], legR: [.35, 0, -1.35], shinR: [.35, 0, 0], y: 0 }], [.78, { ...SEAT, ...REIN, spine: [.4, .1, -.1], armR: [-.3, -.8, -.4], legR: [-.5, 0, -1.15], shinR: [.7, 0, 0] }], [1, { ...SEAT, ...REIN, ...rest }]),
};
// Light alternates sides. side turns the strike itself towards that flank.
const table = two => ({
  L: m(right, .46, 1.1, 1.25, 17, { kb: 6, side: -.75 }), LL: m(two ? mirror(right) : left, .46, 1.1, 1.25, 17, { kb: 6, side: .75 }), LLL: m(scoop, .52, 1.15, 1.35, 20, { kb: 3, up: 8, hits: [.5], side: -.55, heavy: true, name: 'Furrow' }), LLLL: m(two ? mirror(sweep) : left, .56, 1.25, 1.7, 26, { kb: 11, up: 4, heavy: true, side: .5, name: 'Outrider' }),
  H: m(sweep, .62, 1.3, 2, 30, { kb: 11, up: 4, heavy: true, hits: [.42], name: 'Wide sweep' }), full: m(sweep, .72, 1.75, 3.2, 38, { kb: 13, up: 7, heavy: true, hits: [.36, .56], ring: 1, name: 'Reaping ring' }), C: m(sweep, .5, 1.5, 2.2, 54, { kb: 12, up: 4, heavy: true, hits: [.4], brk: 35, name: 'Saddle counter' }),
  // Leaves the saddle. then is the string the landing counts as, so the next press carries on from a dash heavy.
  crash: m('slam', .42, 1.22, 3.2, 20, { name: 'Breaking wave', heavy: true, kb: 11, up: 9, quake: 1, plunge: true, then: 'DH' }),
});
// ---------------------------------------------------------------- sound
const whistle = () => G.audio?.whistle?.(), hoof = g => G.audio?.hoof?.(g), cry = () => G.audio?.cry?.();
// ---------------------------------------------------------------- page pieces
let ui; const panel = () => {
  if (ui) return ui; const s = document.createElement('style'); s.textContent = '#steed{left:26px;bottom:116px;width:min(190px,24vw);opacity:0;transition:opacity .25s}#steed.on{opacity:1}#steed b{display:block;font-size:15px;line-height:1.2;margin-bottom:2px}#steed .bar{height:9px}#steed .bar i{background:var(--tea)}#steed.low .bar i{background:var(--red)}#hud:has(#steed.on) #tip{bottom:164px}.touch #hud:has(#steed.on) #tip{bottom:auto}.touch #steed{bottom:auto;top:74px;left:14px;width:26vw}#pad [data-a=use]{right:256px;bottom:30px}'; document.head.append(s);
  ui = document.createElement('div'); ui.id = 'steed'; ui.innerHTML = '<b></b><div class="bar"><i></i></div>'; document.querySelector('#hud')?.append(ui); const b = document.createElement('button'); b.type = 'button'; b.dataset.a = 'use'; b.textContent = 'Mount'; document.querySelector('#pad')?.append(b); return ui;
};
// ---------------------------------------------------------------- the animal
const GAIT = [[.25, .75, 0, .5], [.5, 1, 0, .5], [.58, .48, 0, .1]], LEGS = ['FL', 'FR', 'HL', 'HR'], V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), FWD = new THREE.Vector3(), PALE = new THREE.Color(.62, .66, .64), GRAV = 21;
export class Steed {
  constructor(h, scene) {
    const b = this.b = BREED[h.id] || BREED.sael, geo = build(b), col = new THREE.Color(b.glow); this.h = h; this.scene = scene; this.s = b.s; this.top = h.c.spd * 2.15; this.moves = table(h.c.rig.weapons.length > 1); this.col = col;
    this.mat = facet(b.glow, 0, {}, 4, true); this.root = new THREE.Group(); this.root.visible = false; this.root.scale.setScalar(b.s); scene.add(this.root); this.j = {};
    const J = (n, p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; p.add(g); if (geo[n]) { const q = new THREE.Mesh(geo[n], this.mat); q.castShadow = true; g.add(q); } return this.j[n] = g; };
    const body = J('body', this.root, 0, STAND), chest = J('chest', body, 0, 0, .02), rump = J('rump', body, 0, 0, -.1); J('saddle', body); this.seatAt = new THREE.Object3D(); this.seatAt.position.set(0, .33, -.06); body.add(this.seatAt); const n1 = J('neck', chest, 0, .07, .56), n2 = J('neck2', n1, 0, 0, .43), hd = J('head', n2, 0, .01, .4); J('jaw', hd, 0, -.05, .06); J('earL', hd, .075, .07, -.04); J('earR', hd, -.075, .07, -.04); J('crest0', n1, 0, .13, 0); J('crest1', n2, 0, .09, 0); J('flapL', body, .235 * b.w, .1, -.06); J('flapR', body, -.235 * b.w, .1, -.06);
    let t = rump; for (let i = 0; i < 6; i++) t = J('tail' + i, t, 0, i ? 0 : .05, i ? -.28 : -.6);
    this.L = LEGS.map((n, i) => { const fore = i < 2, S = fore ? L1 : L2, sx = i % 2 ? -1 : 1, at = fore ? [-.06, .42] : [-.02, -.36], a = J(n + 0, fore ? chest : rump, sx * (fore ? .185 : .165) * b.w, at[0], at[1]), q = J(n + 1, a, 0, -S[0]), c = J(n + 2, q, 0, -S[1]), f = J(n + 3, c, 0, -S[2]); return { a, q, c, f, S, fore, at, off: GAIT[0][i], p: 0, z: 0, y: 0 }; });
    this.reins = [0, 1].map(() => { const q = new THREE.Mesh(cy(.011, .011, 1, 4), new THREE.MeshStandardMaterial({ color: 0x33231a, roughness: .9 })); q.visible = false; scene.add(q); return q; }); this.bits = [1, -1].map(s => { const o = new THREE.Object3D(); o.position.set(s * .07, -.03, .2); hd.add(o); return o; });
    this.ridePose = P({ ...SEAT, ...REIN, ...rest }); this.ride1 = [{ t: 0, p: this.ridePose }]; this.tx = new Float32Array(6); this.ty = new Float32Array(6); this.st = 'away'; this.cool = 0; this.clear(); this.each = this.each.bind(this); this.blow = { kx: 0, kz: 0, kb: 0, up: 0, heavy: false, src: 'hero' }; this.camW = 0; this.tilt = 0; this.told = 0; panel(); survey();
  }
  clear() { Object.assign(this, { x: 0, z: 0, y: 0, vy: 0, yaw: 0, va: 0, sp: 0, turn: 0, t: 0, ph: 0, time: 0, nerve: 100, calm: 0, slowT: 0, bump: 0, boost: 0, boostCd: 0, rearT: 0, flinch: 0, skid: false, wR: 0, wS: 0, wL: 0, wF: 0, lean: 0, flash: 0, nod: 0, fold: 0, along: 0, touched: -9, heldT: -9 }); }
  dispose() { this.scene.remove(this.root, ...this.reins); this.mat.dispose(); for (const r of this.reins) { r.geometry.dispose(); r.material.dispose(); } ui?.classList.remove('on'); }
  get ridden() { return this.st === 'ridden'; }
  // Called at the top of the hero's frame. True means the hero is in the saddle, or on the way there, and this file has moved them.
  update(dt, I, W, l) {
    const h = this.h; this.cool = Math.max(0, this.cool - dt); if (this.ridden !== h.riding) h.riding = this.ridden;
    if (this.after && h.y <= 0 && h.st === 'free') { this.after = false; if (I.buf) I.buf.tempest = .1; }
    if (this.ridden) { this.ride(dt, I, W, l); this.hud(); return true; }
    if (h.alive && !G.field?.canUse && I.take('use')) this.call();
    if (this.st === 'vault') { if (h.st === 'vault') { this.vault(dt, W, l); this.hud(); return true; } this.go('leave'); this.rearT = .4; }
    if (this.st === 'wait' && I.q.length) this.eager = 0; this.teach(); this.hud(); return false;
  }
  go(st) { this.st = st; this.t = 0; }
  show(x, z, yaw) { this.clear(); this.x = x; this.z = z; this.yaw = this.va = yaw; this.root.visible = true; for (const l of this.L) l.p = 0; }
  // ---------------------------------------------------------------- whistle and vault
  call() {
    const h = this.h, d = Math.hypot(this.x - h.x, this.z - h.z); if (this.cool > 0) { G.hud.flash(`${this.b.name} is still shaken`); return; } if (this.st === 'fall' || this.st === 'coming' || this.st === 'vault') return;
    if (this.st !== 'away' && d < 3.4 && h.y < .3 && this.free) { this.mount(); return; } whistle(); this.eager = 1.6; if (this.st !== 'away' && d < 34) { this.go('coming'); return; }
    // Come from behind the camera along the clearest line
    G.camera.getWorldDirection(FWD); const back = Math.atan2(-FWD.x, -FWD.z), cx = G.camera.position.x, cz = G.camera.position.z; let best = null, bs = 1e9;
    for (const R of h.wish?.l > .5 ? [20, 14, 27] : [27, 19, 13]) { for (let i = 0; i < 11; i++) { const a = back + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .22, x = h.x + Math.sin(a) * R, z = h.z + Math.cos(a) * R; if (Math.abs(x) > 115 || Math.abs(z) > 119 || (x - cx) * FWD.x + (z - cz) * FWD.z > -1) continue; const N = G.bases[6]; if (G.game.locked && Math.hypot(x - N.x, z - N.z) < N.r + 6) continue; let s = i * .15 + (27 - R) * .12;
      for (const o of G.world.obstacles) { const ox = o.x - x, oz = o.z - z, k = clamp(-(ox * Math.sin(a) + oz * Math.cos(a)), 0, R), ex = ox + Math.sin(a) * k, ez = oz + Math.cos(a) * k; if (Math.hypot(ex, ez) < o.r + .8) s += k < .1 ? 40 : height(o) < LOW ? .6 : 6; } if (s < bs) { bs = s; best = [x, z, a + Math.PI]; } } if (bs < 5) break; }
    if (!best) best = [h.x + Math.sin(back) * 9, h.z + Math.cos(back) * 9, back + Math.PI]; this.show(...best); this.sp = 20; this.nerve = 100; this.go('coming'); cry();
  }
  get free() { const h = this.h; return h.alive && (h.st === 'free' || h.st === 'guard') && h.y < .5; }
  mount() { const h = this.h, R = h.rig; this.go('vault'); h.st = 'vault'; h.t = 0; h.route = ''; h.lockT = 0; this.air = h.y; this.from = { x: h.x - this.x, y: h.y, z: h.z - this.z }; R.play(CLIPS.vault, .46); G.audio.dash(); h.ix = h.iz = 0; h.vy = 0; if (this.sp < 3.5) this.sp = 3.5; }
  vault(dt, W, l) {
    const h = this.h, u = clamp(this.t / .46, 0, 1), e = u * u * (3 - 2 * u); this.t += dt; h.t = this.t; this.move(dt, l > .2 ? W.a : this.yaw, l > .2 ? Math.max(6, this.sp) : 4); this.seatAt.getWorldPosition(V); const f = this.from, k = h.rig.root.scale.x, sy = V.y - .95 * k;
    h.x = this.x + f.x * (1 - e); h.z = this.z + f.z * (1 - e); this.air = mix(f.y, sy, e) + Math.sin(u * Math.PI) * .55; h.y = 0; h.yaw = dampAng(h.yaw, this.yaw, 12, dt);
    if (u >= 1) { this.go('ridden'); h.riding = true; h.st = 'ride'; h.t = 0; h.x = this.x; h.z = this.z; h.yaw = this.yaw; h.rig.play(this.ride1); G.input.buf.jump = G.input.buf.use = 0; if (!save.data.rode && !G.bot) { save.write(d => { d.rode = true; }); const ps = G.input.device === 'pad'; G.hud.note('In the saddle', ps ? 'Circle to surge, Triangle to leap off striking' : 'Shift to surge, heavy to leap off striking'); } }
  }
  // ---------------------------------------------------------------- in the saddle
  ride(dt, I, W, l) {
    const h = this.h, R = h.rig, st = h.st; I.busy = st === 'atk'; for (const k of ['slowT', 'bump', 'boost', 'boostCd', 'rearT', 'flinch', 'calm']) this[k] = Math.max(0, this[k] - dt); if (!this.calm) this.nerve = Math.min(100, this.nerve + dt * 9);
    const v = h.mv, can = st === 'ride' || st === 'guard' || (st === 'atk' && h.hi >= v.hits.length && h.t > v.dur * (v.hits[v.hits.length - 1] + .14)); let slow = 1;
    if (G.game.over) { if (G.game.win && !this.won) { this.won = true; this.rearT = 1.1; cry(); R.play(CLIPS.cheer, .9); } h.st = G.game.win ? 'victory' : 'ride'; }
    else if (h.alive) {
      if (!G.field?.canUse && I.take('use') || I.take('jump')) { this.dismount(); this.finish(dt); return; }
      if (h.gauge >= 100 && I.take('tempest')) { this.after = true; this.dismount(3); this.finish(dt); return; }
      if (I.take('dash') && !this.boostCd) { this.boost = 1.1; this.boostCd = 2.4; this.slowT = 0; h.inv = Math.max(h.inv, .28); this.sp = Math.max(this.sp + 4, this.top * .8); G.audio.dash(); cry(); G.fx.ring(this.x, .1, this.z, 3.4, this.b.glow, .35); }
      if (I.take('guard') && (can || st === 'charge' || h.t < .15)) { h.st = 'guard'; h.t = 0; h.route = ''; h.full = false; R.play(CLIPS.guard); }
      else if (can && I.q.length) { if (h.counter > 0) { I.next(); h.counter = 0; this.swing('C'); } else if (I.next() === 'H') { h.st = 'charge'; h.t = 0; h.full = false; R.play(CLIPS.charge); } else { const k = h.route + 'L'; h.route = this.moves[k] ? k : 'L'; h.routeT = .9; this.swing(h.route); } }
      else if ((st === 'ride' || (st === 'atk' && can)) && I.held.guard) { h.st = 'guard'; h.t = .3; R.play(CLIPS.guard); }
    }
    switch (h.st) {
      case 'atk': { const v = h.mv, p = h.t / v.dur; if (h.hi < v.hits.length && p >= v.hits[h.hi]) { const y = h.yaw; h.yaw += v.side || 0; h.land(v, h.hi === v.hits.length - 1); h.yaw = y; h.hi++; } if (p >= 1) this.settle(); break; }
      case 'charge': { const full = h.t > .75; if (full && !h.full) { h.full = true; G.fx.ring(this.x, .6, this.z, 3, h.c.col, .3); G.audio.chime(); } if (!I.held.heavy || h.t > 1.6) { if (h.t < .24 && this.sp > 8.5) { this.crash(); this.finish(dt); return; } h.route = ''; this.swing(full ? 'full' : 'H'); h.full = false; } break; }
      case 'guard': slow = .7; if (!I.held.guard && h.t > .24) this.settle(); break;
      case 'hurt': if (h.t > .34) this.settle(); break;
    }
    const max = this.boost > 0 ? this.top * 1.27 : this.top * slow, want = G.game.over || l < .1 ? 0 : l < .55 ? 1.6 + l * 4 : max * clamp(l, .6, 1); this.move(dt, l > .1 && !G.game.over ? W.a : this.yaw, want);
    this.x += h.ix * dt; this.z += h.iz * dt; const f = Math.exp(-9 * dt); h.ix *= f; h.iz *= f; this.charge(dt); this.finish(dt);
  }
  // Copy the animal's place to its rider; everything else in the game follows the hero.
  finish(dt) { const h = this.h; if (this.ridden) { h.x = this.x; h.z = this.z; h.y = this.y; h.vy = 0; h.yaw = this.yaw; } h.hp = Math.min(h.maxHp, h.hp + dt * .6 * (h.alive ? 1 : 0)); h.rig.run += (0 - h.rig.run) * Math.min(1, dt * 12); }
  settle() { const h = this.h; h.st = 'ride'; h.t = 0; h.rig.play(this.ride1); }
  // Blows from the saddle are lighter and shorter than the same warrior's on foot: riding is for crossing ground and breaking lines
  swing(key) { const h = this.h, a = this.moves[key], v = h.mv = { ...a, key, mounted: true, then: key[0] === 'L' && this.moves[key + 'L']?.name, dur: a.dur * h.c.tempo, r: a.r * h.c.r * h.b.reach * .84, dmg: a.dmg * (key === 'C' ? 1 : .62) }; h.st = 'atk'; h.t = 0; h.hi = 0; h.rig.play(v.clip, v.dur); G.audio.whoosh(v.heavy, h.id); G.hud.move?.(h, v); }
  // Leave the saddle. The rider keeps the animal's momentum and may go straight into the air strings.
  off(vy, keep) { const h = this.h, y = h.rig.root.position.y; h.riding = false; h.st = 'free'; h.t = 0; h.route = ''; h.full = false; h.y = Math.max(.35, y); h.vy = vy; h.carry = true; h.ix = Math.sin(this.va) * this.sp * keep; h.iz = Math.cos(this.va) * this.sp * keep; h.yaw = this.yaw; this.go('leave'); this.side = rand() < .5 ? -1 : 1; for (const r of this.reins) r.visible = false; }
  dismount(vy = 8.5) { this.off(vy, .55); this.h.rig.play('air'); G.audio.dash(); }
  crash() { const h = this.h, v = this.moves.crash; this.off(8.2, .95); h.st = 'plunge'; h.pv = v; h.rig.play(v.clip, 1.35); h.inv = Math.max(h.inv, .35); G.audio.whoosh(true, h.id); G.hud.move?.(h, { ...v, key: 'H', mounted: true }); }
  // A blow that got past the guard. Nerve is how much the animal will bear: heavy blows make it rear, and at nothing it goes down.
  struck(o, from) {
    const h = this.h, big = o.heavy; h.hp -= o.dmg * .85; h.taken += o.dmg * .85; h.rig.flash = 1; this.flash = 1; G.shake = Math.max(G.shake, big ? .6 : .22); G.audio.hurt(); G.hud.hurt(); h.gain(o.dmg * .15); h.hits = 0; h.full = false;
    if (h.hp <= 0) { h.hp = 0; h.alive = false; this.off(4, .5); h.st = 'dead'; h.rig.play('down'); this.rearT = .8; G.game.end(false, 'You fell in battle'); return true; }
    this.nerve -= o.unblock ? 100 : (o.actor ? 22 : 7) + (big ? (o.actor ? 40 : 30) : 0); this.calm = 3.5; if (this.nerve <= 0) { this.fall(from); return true; }
    if (big) { this.sp *= .25; this.rearT = .75; this.slowT = 1; h.route = ''; h.inv = .8; h.st = 'hurt'; h.t = 0; h.rig.play(CLIPS.hurt, .5); cry(); } else { this.sp *= .84; this.flinch = .3; h.inv = .4; } G.input.rumble(big ? .8 : .3, 140); return true;
  }
  fall(from) { const h = this.h; this.off(6.5, .45); h.st = 'down'; h.inv = 1.35; h.rig.play('down'); h.ix -= Math.sin(from) * 5; h.iz -= Math.cos(from) * 5; this.go('fall'); this.cool = 24; this.rollTo = angDiff(this.yaw, from) > 0 ? 1 : -1; G.shake = .7; G.audio.boom(.7); cry(); G.fx.burst(this.x, .4, this.z, 0xcfd8d2, 24, 9, .5, .5); G.hud.flash(`${this.b.name} is down`); }
  // ---------------------------------------------------------------- moving over the ground
  // One set of physics for ridden and riderless: heading a, wanted speed. Turns widen with speed, the body slides a little behind the head.
  move(dt, a, want, ghost = false) {
    this.wish = a; if (this.along > 0 && want > 1) { this.along -= dt; a = this.tan; if (this.sp < 7) want = Math.min(want, 7); }
    const sp0 = this.sp, d = angDiff(this.yaw, a), g = clamp(this.sp / this.top, 0, 1.3), fast = this.sp > 6.5; if (this.y > 0) { this.fly(dt, ghost); return; }
    if (fast && want > 1 && Math.abs(d) > 2.05) this.skid = true; else if (fast && want === 0 && this.ridden && !G.game.over && this.sp > this.top * .55 && this.wasPush) this.skid = true; if (this.skid && (this.sp < 3 || (Math.abs(d) < 1 && want > 1))) this.skid = false; this.wasPush = want > this.top * .5;
    const rate = this.skid ? 1.1 : mix(4.6, 1.75, smooth(1, this.top * .85, this.sp)) * (this.boost > 0 ? .8 : 1) * (ghost || this.st === 'coming' ? 2.2 : 1); let turn = clamp(d * 5, -rate, rate); if (want < .1) turn = 0;
    // Read the ground ahead: lift over what is low, lean away from what is not
    const fx = Math.sin(this.va), fz = Math.cos(this.va); let push = 0;
    if (this.sp > 5) for (const o of G.world.obstacles) {
      const ox = o.x - this.x, oz = o.z - this.z, s = ox * fx + oz * fz; if (s < 0 || s > 13 + o.r) continue; const q = ox * fz - oz * fx, wide = o.r + .75; if (Math.abs(q) > wide + .5) continue;
      const H = height(o); if (H < (this.st === 'coming' ? 4.6 : LOW) && Math.abs(q) < wide && this.sp > 8) { const vy = Math.sqrt(2 * GRAV * (H + .55)), lead = this.sp * vy / GRAV; if (s < lead + .3) { if (s > o.r + .5 && this.lands(fx, fz, lead * 2, o)) { this.vy = vy; this.y = .01; hoof(1); this.puff(8); this.skid = false; return this.fly(dt, ghost); } } else continue; }
      const near = 1 - Math.max(0, s - o.r) / (3 + this.sp * .4); if (near > 0) push -= (q >= 0 ? 1 : -1) * near * (1.2 - Math.abs(q) / (wide + .5)) * 2.6;
    }
    if (!ghost && want > 1) turn += clamp(push, -2, 2); this.turn = damp(this.turn, turn, 9, dt); this.yaw += this.turn * dt;
    const acc = this.skid ? 21 : want > this.sp ? (this.boost > 0 ? 26 : this.sp < 6 ? 15 : 9.5) * (this.slowT > 0 ? .35 : 1) : this.st === 'coming' ? 30 : want === 0 ? 8 : 11; this.sp = this.sp < want && !this.skid ? Math.min(want, this.sp + acc * dt) : Math.max(this.skid ? 0 : want, this.sp - acc * dt); if (this.rearT > 0) this.sp = Math.min(this.sp, 4);
    this.va = this.sp < 2 ? this.yaw : dampAng(this.va, this.yaw, this.skid ? 2.5 : mix(16, 7, g), dt); this.x += Math.sin(this.va) * this.sp * dt; this.z += Math.cos(this.va) * this.sp * dt; if (this.skid && rand() < .7) this.puff(1);
    this.pull = damp(this.pull || 0, (this.sp - sp0) / Math.max(dt, .001), 6, dt); if (!ghost) this.blocked(dt);
  }
  fly(dt, ghost) { if (this.st === 'coming') { const k = 1 - Math.exp(-5 * dt); this.va += angDiff(this.va, this.wish) * k; this.yaw += angDiff(this.yaw, this.wish) * k; } this.turn = damp(this.turn, 0, 5, dt); this.vy -= GRAV * dt; this.y += this.vy * dt; this.x += Math.sin(this.va) * this.sp * dt; this.z += Math.cos(this.va) * this.sp * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.nod = 1; hoof(1.4); this.puff(12); if (this.ridden) { G.shake = Math.max(G.shake, .22); G.input.rumble(.4, 90); } } if (!ghost) this.blocked(dt); }
  // Is the far side of a jump open ground?
  lands(fx, fz, far, skip) { const x = this.x + fx * far, z = this.z + fz * far; if (Math.abs(x) > 117 || Math.abs(z) > 121) return false; const N = G.bases[6]; if (G.game.locked && Math.hypot(x - N.x, z - N.z) < N.r + 6) return false; for (const o of G.world.obstacles) { if (o === skip) continue; const ox = o.x - this.x, oz = o.z - this.z, k = clamp(ox * fx + oz * fz, 0, far + 1), R = o.r + .7, ex = ox - fx * k, ez = oz - fz * k; if (ex * ex + ez * ez < R * R && (k > far * .72 || height(o) > (this.st === 'coming' ? 4.6 : LOW))) return false; } return true; }
  blocked(dt) {
    if (this.st === 'coming') return; // it steers round things on the way in, but a whistle must never end against a wall
    const r = .72 * this.s; let hit = 0, nx = 0, nz = 0;
    for (const o of G.world.obstacles) { const dx = this.x - o.x, dz = this.z - o.z, q = o.r + r, d2 = dx * dx + dz * dz; if (d2 >= q * q || d2 < 1e-6) continue; if (this.y > .05 && this.y > height(o) - .5) continue; const d = Math.sqrt(d2), e = Math.min(q - d, .05 + 26 * dt); this.x += dx / d * e; this.z += dz / d * e; hit = 1; nx += dx / d * (q - d + .02); nz += dz / d * (q - d + .02); }
    // Two blocks at once count as one wall facing the way their pushes add up to
    if (hit) { const l = Math.hypot(nx, nz); if (l > 1e-4) { nx /= l; nz /= l; } else { nx = -Math.sin(this.va); nz = -Math.cos(this.va); } }
    if (G.game.locked) { const b = G.bases[6], dx = this.x - b.x, dz = this.z - b.z, d = Math.hypot(dx, dz) || 1, q = b.r + 5.4; if (d < q) { this.x = b.x + dx / d * q; this.z = b.z + dz / d * q; hit = 1; nx = dx / d; nz = dz / d; if (this.ridden && G.time - (this.h.bn || -9) > 6) { this.h.bn = G.time; G.hud.note('The Pavilion is sealed', 'Take any four strongholds to break the ward'); } } }
    if (Math.abs(this.x) > 117) { this.x = Math.sign(this.x) * 117; hit = 1; nx = -Math.sign(this.x); nz = 0; } if (Math.abs(this.z) > 121) { this.z = Math.sign(this.z) * 121; hit = 1; nz = -Math.sign(this.z); nx = 0; } if (!hit) return;
    // Glancing contact slides and steers along the wall; head on it stops dead and rears
    const into = -(Math.sin(this.va) * nx + Math.cos(this.va) * nz); if (into <= .05) return; if (into > .8 && this.sp > 10 && this.y <= 0) { this.sp *= .15; this.rearT = .6; this.slowT = .5; G.shake = Math.max(G.shake, .3); cry(); } else this.sp *= Math.exp(-into * into * 7 * dt);
    // Keep to one side of an obstacle until clear of it, or notches between wall blocks would hold the animal still
    const w = this.wish ?? this.yaw; if (this.time - (this.touched ?? -9) > .9) this.hug = Math.sin(w) * nz - Math.cos(w) * nx >= 0 ? 1 : -1; if (this.time - (this.heldT ?? -9) > .7) { if (this.time - (this.heldT ?? -9) < 1.2 && Math.hypot(this.x - this.heldX, this.z - this.heldZ) < .7) this.hug = -this.hug; this.heldT = this.time; this.heldX = this.x; this.heldZ = this.z; } this.touched = this.time; this.tan = this.hug > 0 ? Math.atan2(nz, -nx) : Math.atan2(-nz, nx); this.along = Math.cos(angDiff(this.tan, w)) > -.6 ? .3 : 0;
    const k = 1 - Math.exp(-(2 + this.sp * .45) * dt); this.va += angDiff(this.va, this.tan) * k; this.yaw += angDiff(this.yaw, this.tan) * k * .8;
  }
  puff(n) { for (let i = 0; i < n; i++) G.fx.spark(this.x + rand(-.5, .5) - Math.sin(this.va) * .4, rand(.05, .3), this.z + rand(-.5, .5) - Math.cos(this.va) * .4, rand(-2, 2) + Math.sin(this.va) * this.sp * .25, rand(.8, 3), rand(-2, 2) + Math.cos(this.va) * this.sp * .25, PALE, rand(.25, .5), rand(.3, .6)); }
  // ---------------------------------------------------------------- through the crowd
  charge(dt) {
    this.fx = Math.sin(this.va); this.fz = Math.cos(this.va); this.n = 0; this.dt = dt; if (this.y < 1.1) G.crowd.near(this.x + this.fx * .4, this.z + this.fz * .4, 2.6, this.each); const h = this.h;
    if (this.n) { h.landed(this.n, false); G.shake = Math.max(G.shake, .1 + .03 * this.n); if (this.n > 1) G.hitstop = Math.max(G.hitstop, .02); G.input.rumble(.35, 60); }
    if (this.y < 1.6) for (const a of G.officers) { if (!a.team || !a.alive || a.y > 1.5) continue; const dx = a.x - this.x, dz = a.z - this.z, d = Math.hypot(dx, dz) || 1, q = a.rad + .85 * this.s; if (d > q) continue; this.x -= dx / d * (q - d); this.z -= dz / d * (q - d); if ((dx * this.fx + dz * this.fz) / d > .3) this.stop(this.sp, () => a.hit({ team: 0, src: 'hero', x: this.x, y: 0, z: this.z, yaw: this.yaw, dmg: 1.6 * this.sp * h.dmg, kb: 4, heavy: false }), .2); }
  }
  // Something too big to bowl over: a heavy knock both ways, then a slow start again
  stop(sp, hit, keep) { if (sp < 6 || this.bump > 0) { this.sp = Math.min(this.sp, 5); return; } hit(); this.bump = 1; this.sp *= keep; this.slowT = 1.5; this.rearT = keep < .3 ? .55 : .3; this.boost = 0; this.nerve -= 8; this.calm = 2; this.h.landed(1, true, true); G.audio.boom(.5, this.x, this.z); G.input.rumble(.8, 140); this.puff(8); }
  each(i, d, X, Z) {
    const C = G.crowd; if (C.dead[i] || C.y[i] > 1) return; const dx = C.x[i] - this.x, dz = C.z[i] - this.z, along = dx * this.fx + dz * this.fz, lat = dx * this.fz - dz * this.fx, big = C.kind[i] === 1, w = (big ? 1.25 : .95) * this.s; if (along < -1.1 || along > 1.75 || Math.abs(lat) > w) return; const s = lat >= 0 ? 1 : -1, B = this.blow, h = this.h, f = Math.min(1.35, this.sp / 15);
    if (!C.team[i] || this.sp < 6) { const k = Math.min(1, this.dt * 7) * (w - Math.abs(lat)); C.x[i] += this.fz * s * k; C.z[i] -= this.fx * s * k; if (!C.team[i] && this.sp > 6) { C.vx[i] += this.fz * s * this.dt * 60; C.vz[i] -= this.fx * s * this.dt * 60; } return; }
    if (C.st[i] === AIR || C.st[i] === DOWN) return; B.kx = this.fx * .75 + this.fz * s * .66; B.kz = this.fz * .75 - this.fx * s * .66;
    if (big) { if (along > .2) this.stop(this.sp, () => { B.kb = 14 * f; B.up = 3; B.heavy = true; C.hurt(i, 24 * f * h.dmg, B); B.heavy = false; }, this.boost > 0 ? .5 : .3); return; }
    B.kb = 4 + 11 * f * rand(.75, 1.2); B.up = 3 + 5.5 * f * rand(.7, 1.2); C.hurt(i, (3 + 7 * f) * h.dmg, B); this.sp -= .62 / this.b.w; this.n++;
  }
  // ---------------------------------------------------------------- on its own
  roam(dt) {
    const h = this.h, dx = h.x - this.x, dz = h.z - this.z, d = Math.hypot(dx, dz); this.t += dt; for (const k of ['rearT', 'slowT', 'flinch']) this[k] = Math.max(0, this[k] - dt);
    if (this.st === 'coming') { // aim for a point just beside the hero, a moment ahead
      const hv = h.wish?.l > .1 && h.st === 'free' ? h.c.spd * h.wish.l : 0, hx = Math.sin(h.yaw) * hv, hz = Math.cos(h.yaw) * hv, lead = Math.min(.9, d / 20), tx = h.x + hx * lead, tz = h.z + hz * lead, ax = tx - this.x, az = tz - this.z, a = Math.atan2(ax, az), s = angDiff(this.yaw, a) > 0 ? 1 : -1, off = d < 9 ? Math.atan2(.9, Math.max(1.5, d)) * -s : 0;
      this.move(dt, a + off, Math.min(25, 4 + hv + d * 1.5) * clamp(.35 + Math.cos(angDiff(this.yaw, a)), .35, 1));
      // Ease onto the runner's line for the last strides, so it draws alongside instead of rushing past
      if (d < 9 && d > 1) { const p = Math.min(d, 4.5 * dt); this.x += ax / d * p; this.z += az / d * p; } this.eager -= dt; if (d < 2.7 && this.y < .5) { if (this.free && !G.game.over) this.mount(); else { this.go('wait'); this.eager = 1.2; } } else if (this.t > 5) this.ghostTo();
    } else if (this.st === 'wait') { this.eager -= dt; this.move(dt, d > 5 ? Math.atan2(dx, dz) : this.yaw, d > 6 ? 7 : 0); if (this.eager > 0 && this.free && d < 3.4 && !G.game.over) this.mount(); else if (this.t > 9 || G.game.over) this.go('leave'); if (!this.side) this.side = 1; }
    else if (this.st === 'leave') { const away = Math.atan2(-dx, -dz); this.move(dt, this.t < .8 ? this.yaw : away + this.side * .5, 19, this.t > 2.5); if (d > 22 && (d > 70 || !this.seen())) this.hide(); }
    else if (this.st === 'fall') { this.sp *= Math.exp(-3.2 * dt); this.x += Math.sin(this.va) * this.sp * dt; this.z += Math.cos(this.va) * this.sp * dt; this.y = 0; this.turn = 0; this.blocked(dt); if (this.sp > 3) this.puff(1); if (this.t > 1.9) { this.go('leave'); this.t = .9; this.side = 1; this.sp = 0; this.yaw = this.va; } }
  }
  ghostTo() { const h = this.h; this.x = h.x - Math.sin(this.yaw) * 3; this.z = h.z - Math.cos(this.yaw) * 3; this.y = 0; this.go('wait'); this.eager = 1; }
  hide() { this.go('away'); this.root.visible = false; }
  seen() { V.set(this.x, 1.2, this.z).project(G.camera); return V.z < 1 && Math.abs(V.x) < 1.25 && Math.abs(V.y) < 1.3; }
  // ---------------------------------------------------------------- drawing
  draw(dt) { if (this.st === 'away') { this.camW = damp(this.camW, 0, 4, dt); return; } if (!this.ridden && this.st !== 'vault') this.roam(dt); this.camW = damp(this.camW, this.ridden ? 1 : 0, 4, dt); this.animate(dt); }
  animate(dt) {
    const j = this.j, s = this.s, t = this.time += dt, v = this.sp / s, spin = this.sp < 2.5 ? Math.min(1.5, Math.abs(this.turn) * .55) : 0, u = Math.max(v, spin), W = smooth(.1, 1.1, u), T = smooth(3.4, 5.5, u), Ga = smooth(7, 10.5, u);
    const freq = u < 3.5 ? mix(.95, 1.75, u / 3.5) : u < 9 ? mix(1.75, 2.15, (u - 3.5) / 5.5) : mix(2.15, 2.75, Math.min(1.4, (u - 9) / 10)), duty = mix(mix(.62, .42, T), mix(.25, .18, clamp((u - 9) / 10, 0, 1)), Ga), A = Math.min(.74, u * duty / freq / 2), lift = mix(mix(.13, .2, T), .34, Ga) * W, k5 = 1 - Math.exp(-7 * dt);
    this.wR += ((this.rearT > 0 ? 1 : 0) - this.wR) * (1 - Math.exp(-(this.rearT > 0 ? 9 : 6) * dt)); this.wS += ((this.skid ? 1 : 0) - this.wS) * (1 - Math.exp(-11 * dt)); this.wL += ((this.y > 0 ? 1 : 0) - this.wL) * (1 - Math.exp(-(this.y > 0 ? 13 : 15) * dt)); const down = this.st === 'fall' && this.t < 1.35; this.wF += ((down ? 1 : 0) - this.wF) * (1 - Math.exp(-(down ? 8 : 5) * dt)); this.nod = damp(this.nod, 0, 6, dt); const { wR, wS, wL, wF } = this, on = (1 - wS) * (1 - wL) * (1 - wF);
    const ph0 = this.ph; if (this.y <= 0) this.ph += freq * dt * (W > .01 ? 1 : 0) * (1 - wS * .9); const ph = this.ph, c = (o, n = 1) => Math.cos(TAU * n * (ph - o)), idle = 1 - W, br = Math.sin(t * 1.7);
    this.lean = damp(this.lean, clamp(-this.turn * this.sp * .0145, -.42, .42), 7, dt); const q = clamp(this.vy / 7, -1, 1), acc = clamp((this.pull || 0) * .012, -.16, .14);
    // Trunk: double-suspension gallop bends the back like a bow; slower gaits only roll the shoulders
    const flex = Ga * c(.92) * on, By = STAND - .015 * idle * br - .1 * Ga - .05 * T + on * (Ga * .115 * c(.395, 2) + (1 - Ga) * W * mix(.018, .05, T) * c(.12, 2)) - wS * .24 - this.nod * .2 - wR * .02 + wL * .04, pitch = on * (-Ga * .11 * c(.3) + (1 - Ga) * W * .018 * c(.3, 2)) - acc * on - wR * .78 - wS * .24 + wL * (-.34 * q + .04) + this.nod * .1 + this.flinch * .3, Bz = -wR * .42 - wS * .1;
    const roll = this.lean + on * (1 - Ga) * W * .035 * c(.1) + wF * 1.42 * (this.rollTo || 1) + wS * .06, bodyY = By * Math.cos(roll) + Math.abs(Math.sin(roll)) * .3 * wF; this.root.position.set(this.x, this.y, this.z); this.root.rotation.y = this.yaw; j.body.position.set(-Math.sin(roll) * By * (1 - wF * .4), bodyY, Bz); j.body.rotation.set(pitch, this.wS * .4 * (this.side || 1), roll);
    const cx = .2 * flex + wL * (.1 + .12 * -q) - wR * .1, rx = -.3 * flex + wL * -.16 + wS * -.3 + wR * .12, bend = clamp(this.turn * .11, -.24, .24); j.chest.rotation.set(cx, bend + on * (1 - Ga) * W * .05 * c(.35), 0); j.rump.rotation.set(rx, -bend * .8 - on * (1 - Ga) * W * .06 * c(.35), 0);
    // Legs: feet are planted at ground speed, then solved back up to the hip
    const Pg = GAIT; for (let i = 0; i < 4; i++) {
      const l = this.L[i], off = mix(mix(Pg[0][i], Pg[1][i], T), Pg[2][i], Ga); l.off += (off - l.off) * k5; const p = fract(ph - l.off), was = fract(ph0 - l.off), th = pitch + (l.fore ? cx : rx), pz = l.fore ? .02 : -.1, cp = Math.cos(pitch), sp = Math.sin(pitch), ct = Math.cos(th), st = Math.sin(th), Sy = By - pz * sp + l.at[0] * ct - l.at[1] * st, Sz = Bz + pz * cp + l.at[0] * st + l.at[1] * ct;
      let z, y = 0, fold = 0; const rest = (l.fore ? .46 : -.5) + (l.fore ? .03 : -.02) * Ga; if (p < duty) z = A * (1 - 2 * p / duty); else { const w = (p - duty) / (1 - duty), w2 = w * w, w3 = w2 * w, k = -2 * A / duty * (1 - duty) * .42; z = -A * (2 * w3 - 3 * w2 + 1) + A * (3 * w2 - 2 * w3) + k * (w3 - 2 * w2 + w + w3 - w2); y = lift * Math.sin(Math.PI * Math.pow(w, .8)); fold = Math.sin(Math.PI * Math.min(1, Math.pow(w, .72))) * W; }
      if (was > p + .5 && on > .5 && W > .4 && this.y <= 0) { hoof(.35 + .65 * Ga); if (Ga > .5) this.puff(2); }
      z += rest; const stand = (i === 0 || i === 3 ? .05 : -.05) * idle; z += stand; let phi = clamp((Sz - z) * (l.fore ? .62 : .55), -.6, .75) + (l.fore ? .0 : -.26) + fold * (l.fore ? mix(.8, 1.5, Ga) : mix(.5, .95, Ga)), toe = p < duty ? Math.max(0, (p / duty - .7)) * 1.6 * W : fold * .9;
      const over = (w, oz, oy, ph2, to) => { z = mix(z, oz, w); y = mix(y, oy, w); phi = mix(phi, ph2, w); toe = mix(toe, to, w); };
      if (wS > .01) over(wS, rest + (l.fore ? .5 : .52) + (i % 2 ? .1 : -.04), 0, l.fore ? -.5 : -.75, -.1);
      if (wR > .01) { const paw = Math.sin(t * 13 + i * 2.4) * .12; l.fore ? over(wR, Sz + .34 + paw, Sy - .62 + paw, 1.15, .9) : over(wR, Sz + .16 + (i % 2 ? .12 : -.06), 0, -.42, 0); }
      if (wL > .01) { const r = (q + 1) / 2, e = i % 2 ? .1 : 0; l.fore ? over(wL, Sz + mix(.62, .3, r) - e, Sy - mix(1.12, .62, r), mix(-.45, 1.5, r), .5) : over(wL, Sz + mix(.16, -.9, r) + e, Sy - mix(.66, .95, r), mix(.6, .95, r), .9); }
      if (wF > .01) { const kick = Math.sin(t * 9 + i * 1.9) * .16; over(wF, Sz + (l.fore ? .42 : -.15) + kick, Sy - .95, l.fore ? .7 : .1, .5); }
      const Ay = y + SOLE + l.S[2] * Math.cos(phi), Az = z + l.S[2] * Math.sin(phi), dz = Az - Sz, dy = Ay - Sy, [a, b] = l.S, D = clamp(Math.hypot(dz, dy), Math.abs(a - b) + .06, a + b - .004), dir = Math.atan2(-dz, -dy), al = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1)), ga = Math.acos(clamp((b * b + D * D - a * a) / (2 * b * D), -1, 1)), sg = l.fore ? 1 : -1, t1 = dir + sg * al, t2 = dir - sg * ga;
      l.a.rotation.x = t1 - th; l.q.rotation.x = t2 - t1; l.c.rotation.x = phi - t2; l.f.rotation.x = toe - phi; l.a.rotation.z = wF * (l.fore ? .1 : -.1) * (i % 2 ? -1 : 1) + wS * .1 * (i % 2 ? -1 : 1);
    }
    // Neck and head: high and curious at rest, a level spear at speed, always looking into the turn
    const look = idle * Math.sin(t * .55) * .4 * (Math.sin(t * .31) > .1 ? 1 : 0), n1 = mix(-1.02, -.5, Math.max(T * .5, Ga)) + on * (Ga * .13 * c(.72) + (1 - Ga) * W * .07 * c(.2, 2)) - cx * .7 - pitch * .5 - wS * .35 - wR * .2 - wL * .1 * q + this.nod * .35 + wF * .7, n2 = mix(.34, .02, Ga) + idle * br * .02 + wS * .35 + wR * .25, hx = mix(.86, .5, Ga) - on * Ga * .08 * c(.72) - pitch * .35 + wS * .5 + wR * .4 - this.nod * .1 + idle * Math.sin(t * .9) * .05;
    const ny = clamp(this.turn * .2, -.42, .42) + look * .5 + this.flinch * Math.sin(t * 40) * .4; j.neck.rotation.set(n1, ny, -roll * .35 * (1 - wF)); j.neck2.rotation.set(n2, ny * .8 + look * .4, 0); j.head.rotation.set(hx, ny * .5 + look * .5, -roll * .3 * (1 - wF)); j.jaw.rotation.x = .06 + wR * .4 + wF * .3 + Ga * (.06 + .05 * c(.6)) + Math.max(0, this.flinch) * .8;
    const ear = -.7 - Ga * .75 - wR * .3; j.earL.rotation.set(ear + idle * Math.max(0, Math.sin(t * 1.3 + 1) - .8) * 2, 0, -.5); j.earR.rotation.set(ear + idle * Math.max(0, Math.sin(t * 1.1 + 4) - .8) * 2, 0, .5); this.fold = damp(this.fold, -Ga * .85 - T * .25 + wR * .25 + wF * .2, 6, dt); const fl = Math.sin(t * 21) * .05 * Ga; j.crest0.rotation.x = this.fold * .8 + fl; j.crest1.rotation.x = this.fold + Math.sin(t * 21 + 1.4) * .07 * Ga;
    // Tail: each link follows the one before it
    for (let i = 0; i < 6; i++) { const e = i / 5, tx = (i === 0 ? mix(-1.0, -.1, Math.max(Ga, T * .6)) - rx * .6 - wR * .3 : mix(.06 + e * .3, .03, Ga)) + Math.sin(t * mix(1.6, 7, Ga) - i * .8) * mix(.035, .05, Ga) + Ga * .1 * c(.2 + i * .09) - wL * .1 * q + wS * .22, ty = -this.turn * .085 - bend * .3 + Math.sin(t * mix(1.1, 4.5, Ga) - i * .75) * mix(.07, .05, Ga); const kk = 1 - Math.exp(-(13 - i * 1.4) * dt); this.tx[i] += (tx - this.tx[i]) * kk; this.ty[i] += (ty - this.ty[i]) * kk; j['tail' + i].rotation.set(this.tx[i], this.ty[i], 0); }
    const fa = .12 + Ga * .5 + Math.abs(flex) * .1 + Math.sin(t * 15) * .05 * Ga; j.flapL.rotation.set(Ga * .3, 0, .06 + fa * .25); j.flapR.rotation.set(Ga * .3, 0, -.06 - fa * .25); if (this.flash > 0 || this._f) { this.flash = Math.max(0, this.flash - dt * 6); this._f = this.flash > 0; this.mat.emissive.setScalar(this.flash * .22); }
    this.Ga = Ga; this.pitch = pitch; this.roll = roll; this.beat = on * Ga * c(.395, 2); this.root.updateMatrixWorld(true);
  }
  // Put the rider's hips on the saddle. Called by Hero.draw after its own placing, before the rig is posed.
  seat(R, dt) {
    const h = this.h, B = R.body, k = R.root.scale.x; if (this.st === 'vault' && h.st === 'vault') { R.saddle = null; R.root.position.y = this.air; return; }
    if (!this.ridden) { R.saddle = null; if (this.tilt) { this.tilt = 0; } B.rotation.x = damp(B.rotation.x, 0, 14, dt); B.rotation.z = damp(B.rotation.z, 0, 14, dt); return; }
    // The rider stands in the stirrups at a gallop and lets the back rise and fall underneath
    const g = this.Ga, p = this.ridePose, set = (n, x, y, z) => { const i = JN.indexOf(n) * 3; p[i] = x; p[i + 1] = y; p[i + 2] = z; }, b = this.beat || 0, tn = clamp(this.turn * .12, -.25, .25), air = this.wL;
    set('spine', .14 + .5 * g - this.wS * .4 + this.wR * .55 + air * .15 - b * .04, tn * .6, -this.roll * .25); set('head', -.05 - .42 * g + this.wS * .2 - this.wR * .3, tn * 1.4, this.roll * -.3); set('armL', -.68 - .42 * g + b * .1 + this.wS * .35, -.1, .12); set('foreL', -.78 + .3 * g - b * .12, 0, 0); set('armR', .05 + .5 * g + Math.sin(this.time * 9) * .02 * g, -.1, -.32 - .16 * g); set('foreR', -.35, 0, 0); set('handR', .75 + .25 * g, 0, 0);
    const kn = 1.2 + g * .22 - b * .06; set('legL', -1.12 + .08 * g, .1, .62); set('legR', -1.12 + .08 * g, -.1, -.62); set('shinL', kn, 0, 0); set('shinR', kn, 0, 0);
    this.seatAt.getWorldPosition(V); this.tilt = damp(this.tilt, this.pitch * .45, 16, dt); B.rotation.order = 'ZXY'; B.rotation.x = this.tilt; B.rotation.z = this.roll; const lift = (.05 + .07 * g - b * .035) * k, len = (.95 + R.cur[JN.length * 3]) * k; V2.set(0, len - lift, 0).applyEuler(B.rotation).applyAxisAngle(UP, h.yaw); R.root.position.copy(V).sub(V2);
    this.drape(R, k);
  }
  // The robe lies over the haunches rather than through them. The body's cloth reads this while it moves.
  drape(R, k) { const M = R.saddle ||= {}; M.x = this.x; M.z = this.z; M.yaw = this.yaw; M.s = this.s; M.y = this.y + (STAND + .3) * this.s; M.w = .42 * this.b.w * this.s; }
  // Reins run from the left hand to the bit
  lines(R) { const show = this.ridden && this.st !== 'fall'; for (let i = 0; i < 2; i++) { const r = this.reins[i]; r.visible = show; if (!show) continue; R.j.handL.getWorldPosition(V); this.bits[i].getWorldPosition(V2); FWD.copy(V2).sub(V); const l = FWD.length(); r.position.copy(V).add(V2).multiplyScalar(.5); r.scale.set(1, l, 1); r.quaternion.copy(Q.setFromUnitVectors(UP, FWD.multiplyScalar(1 / l))); } }
  // Extra pull for the camera. Each term is worked back through the smoothing that view() applies next, so it adds an offset without a second smoother.
  camera(cam, dt) {
    const w = this.camW, h = this.h; if (w < .01) return; const g = clamp(this.sp / this.top, 0, 1.3), e = k => Math.exp(k * dt) - 1, L = G.input.look, k = e(16) * w, fx = Math.sin(this.va), fz = Math.cos(this.va); cam.dist += (1.2 + 2.5 * g) * w * e(4); cam.fov += (9 * g + (this.boost > 0 ? 4 : 0)) * w * e(8); cam.l.x += fx * 2.8 * g * k; cam.l.z += fz * 2.8 * g * k; cam.l.y += .75 * k; cam.p.x += fx * .7 * g * k; cam.p.z += fz * .7 * g * k; cam.p.y += .75 * k;
    const I = G.input; if (this.ridden && !h.lock && !L.x && I.lookT <= 0 && (G.bot || I.device === 'pad' || I.device === 'touch') && h.wish.l > .3) { const d = angDiff(cam.yaw, this.yaw); if (Math.abs(d) < 2.5) cam.yaw += d * dt * 1.5 * Math.min(1, this.sp / 8); }
  }
  // ---------------------------------------------------------------- teaching, status, autoplay
  teach() { if (save.data.rode || G.bot || G.game.yard || this.told > 1 || G.game.t < (this.told ? 70 : 7) || this.st !== 'away' || (G.near || 0) > 3) return; this.told++; G.hud.note(`Whistle for ${this.b.name}`, G.input.device === 'pad' ? 'D-pad up to ride' : G.input.device === 'touch' ? 'Tap Mount to ride' : 'Press G to ride'); }
  hud() { const on = this.ridden || this.cool > 0, e = ui; if (e._on !== on) { e._on = on; e.classList.toggle('on', on); } if (!on) return; const v = this.ridden ? this.nerve / 100 : 1 - this.cool / 24, t = this.ridden ? this.b.name : `${this.b.name} returns in ${Math.ceil(this.cool)}`; if (e._t !== t) { e._t = t; e.firstChild.textContent = t; } const r = Math.round(v * 100); if (e._v !== r) { e._v = r; e.querySelector('i').style.transform = `scaleX(${clamp(v, 0, 1)})`; e.classList.toggle('low', this.ridden && v < .4); } }
  // Autoplay rides between distant strongholds and leaps off into whatever is waiting there. d is how far its goal is.
  bot(I, d, near, foe) { const h = this.h; if (!this.ridden) { if (this.st === 'away' && !this.cool && d > 38 && h.st === 'free' && near < 0 && !G.field?.canUse && !(foe && foe[1] < 18)) I.press('use', 'b'); else I.release('use', 'b'); this.still = 0; return; }
    // Wedged against a wall: get down and walk round it
    this.still = this.sp < 3.2 && d > 3 ? (this.still || 0) + 1 / 60 : 0; if (this.still > 1.2 && h.st !== 'charge') { this.still = 0; I.release('jump', 'b'); I.press('jump', 'b'); return; }
    if ((d < 13 || (foe && foe[1] < 12)) && h.st === 'ride' && !I.q.length) { if (this.sp > 9) I.press('heavy', 'b'); else I.press('jump', 'b'); } else if (h.st === 'charge') I.release('heavy', 'b'); }
}
