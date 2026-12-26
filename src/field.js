// The living battlefield: what each stronghold does, things to use, events, morale you can see, and the march on the Black Pavilion.
import { ink } from './ink.js';
import * as THREE from 'three';
import { G, TAU, clamp, damp, rand, pick, angDiff, dampAng } from './state.js';
import { Kit, facet } from './rig.js';
import { strike } from './combat.js';
import { ACT, CRACK } from './crowd.js';
import { BASES, collide } from './world.js';
export const OURS = 0xffa030, CHOIR = 0x9a4dff, ROSE = 0xff4d7a, TIDE = 0x5ff0e0, FIRE = 0xff8a20, hyp = Math.hypot, UI = { [OURS]: '#a5641c', [CHOIR]: '#1a1613', [ROSE]: '#c8321e', [TIDE]: '#1a1613' }, hex = n => { const c = UI[n] || '#1a1613'; return G.level?.night ? NIGHT[c] : c; }, NIGHT = { '#a5641c': '#f0b45c', '#1a1613': '#efe5d2', '#c8321e': '#ff6a4e' }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), away = (o, x, z) => hyp(o.x - x, o.z - z);

// ------------------------------------------------------------------ shapes
const C = (c, r = .9, v = .1) => ({ c, r, v }), E = (c, e = 1.6) => ({ c, e, v: .04 }), GL = (c, g = .8) => ({ c, r: .15, m: .1, g, v: .2 });
const STONE = C(0x8a847a, .92, .12), DUSK = C(0x5f5c5c, .95, .12), WOOD = C(0x5a3f2c, .9, .16), DEEP = C(0x33241a, .9, .1), IRON = C(0x3a3743, .6), RED = C(0xa8401f, .9, .1), CLOTH = C(0xe0912c, .9, .08), LAMP = E(0xffb84a, 2), VIO = GL(0x4a2794, .6), VIO2 = GL(0x2e1a62, .35), VHOT = GL(0x3a1f78, .5);
export const bx = (a, b, c) => new THREE.BoxGeometry(a, b, c), cy = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s), co = (r, h, s = 5) => new THREE.ConeGeometry(r, h, s), oc = r => new THREE.OctahedronGeometry(r), dd = r => new THREE.DodecahedronGeometry(r), HALF = Math.PI / 2;
const wheels = (k, m, x, z, r = .7) => { for (const s of [1, -1]) for (const q of [1, -1]) { k.add(cy(r, r, .2, 10), m, s * x, r, q * z, 0, 0, HALF); k.add(cy(r * .25, r * .25, .34, 6), IRON, s * x, r, q * z, 0, 0, HALF); } };
export const SHAPE = {
  cask(k) { k.add(cy(.4, .34, .5, 9), RED, 0, .78, 0); k.add(cy(.34, .4, .5, 9), RED, 0, .28, 0); for (const y of [.2, .53, .86]) k.add(cy(y === .53 ? .43 : .4, y === .53 ? .43 : .4, .07, 9), IRON, 0, y, 0); k.add(cy(.05, .05, .2, 5), DEEP, 0, 1.1, 0); k.add(oc(.1), E(0xff6a2a, 3), 0, 1.24, 0); },
  jar(k) { k.add(new THREE.LatheGeometry([[.2, 0], [.42, .3], [.42, .55], [.2, .82], [.25, .95]].map(p => new THREE.Vector2(...p)), 8), C(0xb0683a, .8, .12), 0, 0, 0); k.add(cy(.43, .43, .1, 8), C(0x2b2838), 0, .43, 0); k.add(cy(.18, .18, .06, 8), E(0xffb030, 2.2), 0, .92, 0); },
  crate(k) { k.add(bx(.95, .8, .95), WOOD, 0, .4, 0); for (const y of [.08, .72]) k.add(bx(1, .12, 1), DEEP, 0, y, 0); for (const s of [1, -1]) { k.add(bx(.12, .82, 1), DEEP, s * .3, .4, 0); k.add(oc(.14), LAMP, 0, .42, s * .48, 0, 0, 0, 1, 1.4, .5); } k.add(bx(.7, .3, .5), CLOTH, 0, .86, 0, 0, .3); },
  heal(k) { k.add(oc(.3), E(0x6dffa0, 1.5), 0, 0, 0, 0, 0, 0, .8, 1.25, .8); k.add(new THREE.TorusGeometry(.42, .05, 5, 12), LAMP, 0, 0, 0, HALF); },
  gauge(k) { for (let i = 0; i < 4; i++) k.add(oc(.2), E(0x5ff0e0, 1.7), Math.sin(i * 1.57) * .16, i % 2 * .1, Math.cos(i * 1.57) * .16, .3, i, 0, .7, 1.7, .7); },
  pier(k) { let y = 0; for (let i = 0; i < 5; i++) { const h = 1.05; k.add(bx(1.5 - i * .05, h, 1.5 - i * .05), i % 2 ? STONE : DUSK, (i % 2) * .08, y + h / 2, 0, 0, i * .13); y += h; } k.add(bx(1.9, .35, 1.9), DUSK, 0, y + .1, 0); for (let i = 0; i < 5; i++) k.add(bx(.12, .5, 1.56), E(0xff9a3a, 1.1), -.6 + i * .3, .95 + (i % 2) * .22, 0, 0, 0, .7 - i * .3); },
  cairn(k) { let y = 0; for (let i = 0; i < 6; i++) { const r = 1.15 - i * .13; k.add(dd(r), i % 2 ? STONE : DUSK, (i % 2 - .5) * .14, y + r * .42, 0, i, i * 2, 0, 1, .5, 1); y += r * .8; } k.add(oc(.42), VHOT, 0, y + .55, 0, 0, 0, 0, .8, 1.5, .8); for (let i = 0; i < 4; i++) k.add(co(.12, .9, 4), VIO, Math.sin(i * 1.57) * .4, y + .15, Math.cos(i * 1.57) * .4, Math.cos(i * 1.57) * .5, 0, -Math.sin(i * 1.57) * .5); },
  mirror(k) { k.add(cy(1.05, 1.25, .35, 10), DUSK, 0, .17, 0); k.add(cy(.7, .8, .25, 10), IRON, 0, .45, 0); for (const s of [1, -1]) k.add(bx(.18, 3.3, .3), IRON, s * 1.12, 2, 0); k.add(bx(2.1, 3.5, .22), GL(0x4a7f98, .4), 0, 2.4, 0, -.12); k.add(bx(1.8, 3.1, .05), E(0xbfeaff, .55), 0, 2.4, .14, -.12); k.add(bx(2.5, .2, .4), DUSK, 0, 4.2, -.2); k.add(oc(.2), LAMP, 0, 4.5, -.2); },
  ballista(k) { wheels(k, DEEP, .8, .55, .4); k.add(bx(1.3, .25, 1.7), WOOD, 0, .62, 0); k.add(cy(.2, .3, .7, 6), IRON, 0, 1, 0); k.add(bx(.36, .3, 3.2), WOOD, 0, 1.45, .2, -.05); for (const s of [1, -1]) { k.add(bx(1.7, .16, .2), DEEP, s * .85, 1.55, 1.35, 0, s * .38, 0); k.add(cy(.02, .02, 2, 3), C(0xe6dcc4), s * .85, 1.55, .35, HALF, 0, s * 1.0); } k.add(cy(.06, .06, 2.8, 5), C(0xc9b48a), 0, 1.68, .5, HALF); k.add(oc(.17), E(0xffb84a, 1.8), 0, 1.68, 2, 0, 0, 0, .8, .8, 2.2); },
  glass(k) { for (let i = 0; i < 15; i++) { const u = (i - 7) * .76, h = 4.4 - Math.abs(i - 7) * .12 + (i % 2) * .7; k.add(cy(.12, .24, h, 5), i % 3 ? VIO : GL(0x6a3ad0, .9), u, h / 2, 0, 0, i); k.add(co(.24, .9, 5), i % 2 ? VHOT : VIO, u, h + .4, 0); } for (const y of [1.2, 3]) k.add(bx(11.2, .16, .12), VHOT, 0, y, 0, 0, 0, y === 3 ? .03 : -.03); },
  timber(k) { for (let i = 0; i < 11; i++) { k.add(bx(.2, 4.2, .2), WOOD, (i - 5) * 1.04, 2.2, 0); k.add(co(.16, .4, 4), IRON, (i - 5) * 1.04, .1, 0, Math.PI); } for (const y of [1, 2.4, 3.9]) k.add(bx(11, .22, .3), DEEP, 0, y, 0); for (const s of [-3, 0, 3]) k.add(oc(.22), LAMP, s, 2.4, .22); },
  flagA(k) { k.add(cy(.045, .055, 3.6, 5), WOOD, 0, 1.8, 0); k.add(bx(1.1, .06, .06), WOOD, .3, 3.45, 0); for (let i = 0; i < 4; i++) k.add(bx(.27, 1.5 - (i % 2) * .3, .04), i % 2 ? C(0xffc060) : CLOTH, -.1 + i * .28, 2.68 + (i % 2) * .15, .03 * (i % 2)); k.add(oc(.12), LAMP, 0, 3.72, 0); },
  flagB(k) { k.add(cy(.04, .06, 3.8, 5), C(0x241f33), 0, 1.9, 0); for (let i = 0; i < 5; i++) k.add(co(.17, 1.5 - Math.abs(i - 2) * .3, 4), i === 2 ? VHOT : VIO, (i - 2) * .3, 3.1 - Math.abs(i - 2) * .1, 0, Math.PI, 0, 0, 1, 1, .4); k.add(co(.14, .7, 4), VHOT, 0, 4.1, 0); },
  ram(k) { wheels(k, WOOD, 1.25, 1.7, .75); k.add(bx(2.2, .3, 5), WOOD, 0, .95, 0); for (const s of [1, -1]) for (const q of [1.7, -1.7]) k.add(bx(.2, 2.5, .2), DEEP, s * 1, 2.2, q); for (const s of [1, -1]) k.add(bx(1.7, .14, 4.8), RED, s * .72, 3.6, 0, 0, 0, -s * .5); k.add(cy(.42, .42, 6.4, 8), DEEP, 0, 1.9, .8, HALF); for (const z of [-1.4, .6, 2.6]) k.add(cy(.47, .47, .2, 8), IRON, 0, 1.9, z, HALF); k.add(oc(.8), C(0xc8963e, .4), 0, 1.9, 4.2, 0, 0, 0, .9, .9, 1.3); k.add(oc(.3), LAMP, 0, 4.4, 1.8); k.add(oc(.3), LAMP, 0, 4.4, -1.8); },
  wagon(k) { wheels(k, WOOD, 1.1, 1.2, .65); k.add(bx(2, .7, 3.6), WOOD, 0, 1.1, 0); for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(1, .06, 4, 9, Math.PI), DEEP, 0, 1.4, -1.5 + i * .75); k.add(cy(1.04, 1.04, 3.3, 10, 1), C(0xd9c9a4), 0, 1.4, 0, HALF); k.add(oc(.24), LAMP, 0, 1.8, 2); k.add(oc(.24), LAMP, 0, 1.8, -2); },
  dark(k) { wheels(k, VIO2, 1.1, 1.2, .65); k.add(bx(2, .6, 3.6), C(0x2b2540), 0, 1.1, 0); for (let i = 0; i < 9; i++) k.add(co(.4, 1.6 + (i % 3) * .5, 5), i % 3 ? VIO : VHOT, (i % 3 - 1) * .6, 1.9, (i / 3 | 0) * 1.1 - 1.1, (i % 2 - .5) * .4, i, (i % 3 - 1) * -.25); },
  engine(k) { wheels(k, VIO2, 1.9, 1.9, 1); k.add(bx(3.2, .5, 5), C(0x2b2540), 0, 1.3, 0); for (const s of [1, -1]) { k.add(bx(.4, 6.4, .5), DUSK, s * 1.4, 4, -.5, .16); k.add(bx(.4, 6.2, .5), DUSK, s * 1.4, 4, .9, -.16); k.add(co(.4, 2.2, 5), VIO, s * 1.4, 8, .2); } k.add(bx(3.4, .4, .5), IRON, 0, 6.9, .2); k.add(new THREE.LatheGeometry([[.2, 2.4], [.8, 2.1], [1, .8], [1.4, 0]].map(p => new THREE.Vector2(...p)), 9), VIO, 0, 3.7, .2); k.add(oc(.7), VHOT, 0, 3.5, .2, 0, 0, 0, 1, 1.4, 1); for (let i = 0; i < 6; i++) k.add(co(.22, 1.3, 4), i % 2 ? VIO : VHOT, -1.4 + i * .56, 1.9, 2.5, .9); },
  bell(k) { for (let i = 0; i < 3; i++) { const a = i * TAU / 3; k.add(cy(.16, .28, 5.4, 5), DUSK, Math.sin(a) * 1.2, 2.5, Math.cos(a) * 1.2, -Math.cos(a) * .4, 0, Math.sin(a) * .4); } k.add(new THREE.LatheGeometry([[.1, 1.9], [.7, 1.7], [.85, .7], [1.2, 0]].map(p => new THREE.Vector2(...p)), 9), GL(0x5a30b8, .9), 0, 2, 0); k.add(oc(.34), VHOT, 0, 1.9, 0, 0, 0, 0, 1, 1.5, 1); for (let i = 0; i < 7; i++) k.add(co(.3, 1.5, 4), i % 2 ? VIO : VIO2, Math.sin(i * .9) * 1.9, .5, Math.cos(i * .9) * 1.9, Math.cos(i * .9) * .5, 0, -Math.sin(i * .9) * .5); },
  post(k) { k.add(cy(.7, .9, .4, 8), DUSK, 0, .2, 0); k.add(cy(.1, .14, 3, 6), WOOD, 0, 1.7, 0); k.add(bx(.12, .5, 1.7), CLOTH, 0, 2.8, .7); k.add(co(.34, .6, 4), CLOTH, 0, 2.8, 1.8, HALF); k.add(co(.4, 1.5, 7), C(0xc8963e, .4), 0, 1.7, .5, -HALF * .8); k.add(oc(.2), LAMP, 0, 3.4, 0); },
  stone(k) { k.add(cy(1.5, 1.6, .5, 12), DUSK, 0, .3, 0); k.add(cy(1.25, 1.25, .5, 12), STONE, 0, .82, 0); k.add(cy(.9, .9, .4, 12), DUSK, .3, 1.45, 0, 0, 0, HALF); k.add(cy(.12, .16, 2.6, 6), WOOD, 0, 1.6, 0); k.add(bx(2.8, .14, .14), WOOD, 0, 1.5, 0); for (let i = 0; i < 6; i++) k.add(oc(.17), E(0x9affa8, 1.8), Math.sin(i * 1.05) * 1.35, .72, Math.cos(i * 1.05) * 1.35); for (const s of [1, -1]) k.add(bx(.7, .7, .5), C(0xcbb98e), s * 1.6, .35, s * .9, 0, s); },
};
const O = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const place = (it, m) => { Q.setFromEuler(EU.set(it.rx || 0, it.ry || 0, it.rz || 0, 'YXZ')); if (it.tip) Q.premultiply(Q2.setFromAxisAngle(V.set(Math.cos(it.ta), 0, -Math.sin(it.ta)), it.tip)); return m.compose(V.set(it.x, it.y || 0, it.z), Q, S.setScalar(it.s ?? 1)); };
// Every kind of object is one instanced mesh, so a full field costs one draw call for each kind on show
export class Pool {
  constructor(scene, kind, mat, n) { const k = new Kit(); SHAPE[kind](k); this.m = new THREE.InstancedMesh(k.geometry(), mat, n); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.visible = false; this.m.count = 0; this.n = n; this.a = []; scene.add(this.m); }
  add(o) { if (this.a.length >= this.n) return null; this.a.push(o); return o; }
  drop(o) { const i = this.a.indexOf(o); if (i >= 0) this.a.splice(i, 1); }
  draw() { const n = this.a.length; this.m.visible = n > 0; this.m.count = n; if (!n) return; for (let i = 0; i < n; i++) this.m.setMatrixAt(i, place(this.a[i], O)); this.m.instanceMatrix.needsUpdate = true; }
}

// ------------------------------------------------------------------ what the player is told
const ROLE = {
  1: ['A barred gate', 'Your gates bar the western road'],
  2: ['Its eye hunts you with falling ink', 'Your watch rains fire on the Blot near you'],
  3: ['Its mirrors burn whatever they face', 'Its light slowly fills your Tempest'],
  4: ['Every column of the Blot crosses here', 'You choose the road the companies take'],
  5: ['It mends the garrison and their officers', 'It heals you, wherever you fight'],
};
// How much each kill counts towards taking a stronghold: least where there is a better way in
const WORTH = { 1: .28, 2: .3, 3: .28, 4: .2, 5: .43 };
const WORDS = { march: ['The outer ward falls', 'Bring the ram to the doors of the Pavilion'], there: ['The ram is at the doors', 'Hold them off while it strikes'], down: ['The doors are down', 'Into the Black Pavilion'], push: 'Bring the ram to the Pavilion', hold: 'Hold the ram at the doors', cart: 'Ram', sealed: ['The Pavilion is warded', 'The ram breaks it, or your own blows'] };
const EVENTS = {
  rescue: { name: a => `${a.name.split(' ')[0]} is surrounded`, text: 'Cut the ring around them', t: 55, col: ROSE },
  engine: { name: () => 'A toll engine is crawling home', text: 'Wreck it before it reaches home', t: 110, col: ROSE },
  courier: { name: () => 'A courier is running', text: 'Bring them down before the orders arrive', t: 45, col: TIDE },
  convoy: { name: () => 'Supplies are on the road', text: 'Keep the Blot off the wagon', t: 110, col: OURS },
  raid: { name: () => 'A Blot wagon is moving', text: 'Smash it and take what it carries', t: 80, col: TIDE },
  counter: { name: b => `Counter-attack at ${b.name}`, text: 'Throw back the column', t: 60, col: ROSE },
  bell: { name: () => 'A summoning bell is tolling', text: 'Break it before the last toll', t: 60, col: ROSE },
};
const CSS = `#fd{inset:0}#fd>*{position:absolute}#fdev{top:82px;left:50%;translate:-50% 0;width:min(330px,32vw);display:grid;gap:12px}.fdv{padding:0 2px 8px;position:relative;font-size:15px;line-height:1.2;animation:n .3s 2.9s both}.fdv b{display:block;font:700 17px/1.2 var(--head);padding-right:44px}.fdv span{color:var(--dim)}.fdv i{position:absolute;left:0;right:0;bottom:0;height:6px;background:var(--c);transform-origin:left;-webkit-mask:var(--brush) 0 0/100% 100%;mask:var(--brush) 0 0/100% 100%}.fdv em{position:absolute;right:4px;top:1px;font-weight:700;font-style:normal;font-variant-numeric:tabular-nums;color:var(--c)}
#fdhint{left:50%;bottom:24px;translate:-50% 0;text-align:center;width:max-content;max-width:min(400px,36vw);font-size:15px;line-height:1.25;opacity:0;transition:opacity .3s}#fdhint.on{opacity:1}#fdhint b{display:block;font-size:16px;line-height:1.25;text-wrap:balance}#fdhint span{color:var(--dim)}
#fduse{left:50%;bottom:92px;translate:-50% 0;isolation:isolate;color:var(--paper);font-weight:700;padding:7px 46px 8px 18px;text-shadow:none;opacity:0;transition:opacity .12s;white-space:nowrap}#fduse.on{opacity:1}#fduse::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--ink);-webkit-mask:var(--brush) 0 0/100% 100%;mask:var(--brush) 0 0/100% 100%}#fduse u{text-decoration:none;background:var(--red);color:var(--paper);padding:1px 9px;margin-right:10px}
.fdt{left:0;top:0;text-align:center;white-space:nowrap;font-size:13px;line-height:1.15;will-change:transform;color:var(--c)}.fdt>div{translate:-50% -100%}.fdt u{display:block;width:11px;height:11px;margin:3px auto 0;background:var(--c);rotate:45deg;box-shadow:0 0 0 2.5px var(--paper)}.fdt b{display:block;font-size:15px;color:var(--ink)}.fdt s{display:block;width:54px;height:6px;margin:3px auto 0;background:#f7f0e1d9;border:1px solid var(--ink)}.fdt s i{display:block;height:100%;background:var(--c);transform-origin:left}.fdt.sm b,.fdt.sm em{display:none}.fdt em{font-style:normal;font-weight:700}.fdt.off u{border-radius:50%}
#pad .fdb{left:50%;margin-left:-33px;bottom:24px}#fdhint.up{bottom:140px}#hud:has(#str.on) #fdhint{opacity:0}#hud:has(#str.on) #fduse{bottom:142px}@media(min-width:1700px) and (min-height:900px){#hud:has(#str.on) #fduse{bottom:172px}}.touch #fdhint,.touch #fdev span{display:none}.touch #fdev{top:86px;width:38vw}@media(max-width:800px){#fdhint{display:none}}`;

export class Field {
  constructor(scene) {
    this.scene = scene; const mat = this.mat = facet(0xb070ff, 0x18202c, { roughness: .9 }, 1.4), P = this.p = {}, cut = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => { cut.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat fdN=length(vViewPosition); if(fdN<6.5 && fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))*.99+.01>(fdN-3.)/3.5) discard;'); }; mat.customProgramCacheKey = () => 'facet-near'; // an engine must never fill the camera
    for (const [k, n] of Object.entries({ cask: 40, jar: 34, crate: 26, heal: 12, gauge: 12, flagA: 12, flagB: 12, wagon: 1, dark: 1, engine: 1, bell: 1, post: 1, ...this.stock() })) P[k] = new Pool(scene, k, mat, n);
    const add = o => ({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...o }), rg = bx(1, 1, 1).translate(0, 0, .5); // light shafts fade towards the top
    { const g = new THREE.CylinderGeometry(.55, 1, 1, 12, 5, true).translate(0, .5, 0), q = g.attributes.position, v = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) v.fill((1 - q.getY(i)) ** 2, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(v, 3)); this.shafts = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial(add({ vertexColors: true, opacity: .5 }))); m.visible = false; scene.add(m); return m; }); }
    this.rays = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial(add({}))); m.visible = false; m.rotation.order = 'YXZ'; m.frustumCulled = false; scene.add(m); return m; });
    const disc = new THREE.RingGeometry(.8, 1, 40).rotateX(-HALF); this.spots = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(disc, new THREE.MeshBasicMaterial(add({ opacity: .8 }))); m.visible = false; m.position.y = .09; scene.add(m); return m; });
    this.icons = []; this.iconStore = Array.from({ length: 14 }, () => ({ x: 0, z: 0, kind: '', colour: '' })); this.canUse = null; this.won = 0; this.deck = []; this.tg = []; this.obs = []; this.live = false; this.lastOpen = ''; this.dom(); this.survey();
  }
  // What a level brings of its own. The valley's answers are here; city.js has the city's.
  stock() { return { pier: 10, cairn: 3, mirror: 3, ballista: 3, glass: 3, timber: 3, ram: 1, stone: 1 }; }
  get role() { return ROLE; }
  get worth() { return WORTH; }
  get words() { return WORDS; }
  dom() {
    if (!Field.styled) { Field.styled = true; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); } const d = (id, cls) => { const e = document.createElement('div'); if (id) e.id = id; if (cls) e.className = cls; return e; };
    const root = this.root = d('fd'); this.evBox = d('fdev'); this.hintBox = d('fdhint'); this.hb = document.createElement('b'); this.hs = document.createElement('span'); this.hintBox.append(this.hb, this.hs); this.useBox = d('fduse'); this.uk = document.createElement('u'); this.ut = document.createElement('span'); this.useBox.append(this.uk, this.ut);
    this.tags = Array.from({ length: 12 }, () => { const e = d('', 'fdt'), i = d(), b = document.createElement('b'), m = document.createElement('em'), s = document.createElement('s'), f = document.createElement('i'), u = document.createElement('u'); s.append(f); i.append(b, m, s, u); e.append(i); e.hidden = true; return { e, b, m, s, f, c: {} }; });
    root.append(this.evBox, this.hintBox, this.useBox, ...this.tags.map(t => t.e)); document.querySelector('#hud').append(root);
    const t = this.touchUse = document.createElement('button'); t.type = 'button'; t.className = 'fdb'; t.textContent = 'Use'; t.hidden = true; t.addEventListener('pointerdown', e => { e.preventDefault(); G.input.press('use', 'touch'); G.input.release('use', 'touch'); }); document.querySelector('#pad').append(t);
  }
  put(e, k, v) { if (e.c[k] !== v) { e.c[k] = v; return true; } return false; } // only touch the page when something changed
  // Work out, once, where things can stand without blocking a gate or sinking into a rock
  free(x, z, r) { return Math.abs(x) < 112 && Math.abs(z) < 114 && G.world.obstacles.every(o => hyp(o.x - x, o.z - z) > o.r + r); }
  near(x, z, r) { for (let d = 0; d < 14; d += 1.2) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + d, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (this.free(X, Z, r)) return { x: X, z: Z }; } return { x, z }; }
  survey() {
    this.gateA = BASES.map(b => b.link.map(l => Math.atan2(BASES[l].x - b.x, BASES[l].z - b.z))); const off = (id, a) => Math.min(...this.gateA[id].map(g => Math.abs(wrap(a - g))));
    // Three spots inside a stronghold, spread out and clear of the lanes that run through its gates
    this.inner = BASES.map((b, id) => { const L = []; for (const gap of [1.5, 1.1, .7]) for (let i = 0; i < 48 && L.length < 3; i++) { const a = i / 48 * TAU + .3, d = b.r * .52, x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (off(id, a) > .5 && this.free(x, z, 1.1) && L.every(s => Math.abs(wrap(s.a - a)) > gap)) L.push({ x, z, a }); } while (L.length < 3) { const a = L.length * 2.1 + .8, s = this.near(b.x + Math.sin(a) * b.r * .5, b.z + Math.cos(a) * b.r * .5, 1); L.push({ ...s, a }); } return L; });
    this.slots = []; BASES.forEach((b, i) => { for (const l of b.link) if (l > i) for (const u of [.36, .5, .64]) for (const s of [6, -6]) { const c = BASES[l], dx = c.x - b.x, dz = c.z - b.z, L = hyp(dx, dz), x = b.x + dx * u - dz / L * s, z = b.z + dz * u + dx / L * s; if (this.free(x, z, 2) && BASES.every(q => away(q, x, z) > q.r + 3)) this.slots.push({ x, z, road: true }); } });
    BASES.forEach((b, id) => { if (id === 6) return; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = b.r * (i % 2 ? .72 : .4), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d; if (this.free(x, z, .9) && this.inner[id].every(s => away(s, x, z) > 2.6)) this.slots.push({ x, z, base: id }); } });
    this.lay();
  }
  lay() {
    this.piers = [[4, 0, 5.4], [4, 1, 5.4], [4, 2, 5.4], [2, 1, 17], [1, 1, 17], [3, 1, 18], [5, 1, 18]].map(([id, g, d]) => { const b = BASES[id], a = this.gateA[id][g] + (d > 10 ? .3 : .72); return this.near(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, 1.2); });
    this.guns = [[0, 9, -80, 0], [4, -21, -14, .4], [4, 22, 34, 0]].map(([base, x, z, yaw]) => ({ base, ...this.near(x, z, 1.9), yaw }));
  }
  ob(x, z, r, h) { const o = { x, z, r, h, field: true }; G.world.obstacles.push(o); return o; }
  unob(o) { const i = G.world.obstacles.indexOf(o); if (i >= 0) G.world.obstacles.splice(i, 1); }
  // A thing weapons can hit. take(damage, blow) is called for every hit.
  target(o) { const t = { r: .6, y: 0, h: 3, hp: 1, on: true, ...o }; t.max = t.hp; this.tg.push(t); return t; }
  untarget(t) { if (!t) return; t.on = false; const i = this.tg.indexOf(t); if (i >= 0) this.tg.splice(i, 1); }
  clear() {
    this.live = false; for (const k in this.p) this.p[k].a.length = 0; G.world.obstacles = G.world.obstacles.filter(o => !o.field); this.tg.length = 0; this.evs = []; this.carts = []; this.casks = []; this.drops = []; this.bolts = []; this.later = []; this.beams = []; this.falling = []; this.marks = []; this.route = 0; this.march = null; this.sealed = false; this.canUse = null; this.icons.length = 0; this.mood = 0; for (const m of [...this.rays, ...this.shafts, ...this.spots]) m.visible = false; this.evBox.replaceChildren(); this.hush = 0;
  }
  after(t, fn) { this.later.push({ t, fn }); }
  // ---------------------------------------------------------------- a new battle
  begin() {
    this.clear(); this.live = true; this.t = 0; this.won = 0; this.evCount = 0; this.armed = [true, true]; this.surge = 0; this.surgeCd = 0; this.taken = 0; this.kos = 0; this.burnt = false; this.surgeFrom = rand(100, 220); this.tick = 0; this.span = 14; this.wakes = 9; this.cry = 0; this.supply = 25; this.hold = 0; this.standT = 0; this.stand = [[], []];
    this.setup(); this.ready = true;
    this.stores();
  }
  // The seven strongholds' own machinery, set up fresh
  setup() {
    this.eye = { x: BASES[2].x, z: BASES[2].z, cd: 4, on: 0 };
    this.gates = this.gateA[1].map(a => { const b = BASES[1], n = b.r * Math.cos(.46), g = { a, n, x: b.x + Math.sin(a) * n, z: b.z + Math.cos(a) * n, up: 1, wob: 0 }; return g; }); this.setGates(1);
    this.cairns = []; this.setCairns(); this.mirrors = this.inner[3].map((s, i) => { const m = { ...s, i, ry: s.a, owner: 1, cd: 3 + i * 2.4, st: 'idle', t: 0, ready: 0 }; this.p.mirror.add(m); this.ob(s.x, s.z, 1.15, 4.2); m.t0 = this.target({ x: s.x, z: s.z, r: 1.3, hp: 1e9, quiet: true, take: (d, o) => { if (!o.heavy || o.blast || o.r > 9 || m.ready > 0 || m.owner === 0) return; m.knock = (m.knock || 0) + d; if (m.knock > 90) { m.knock = 0; this.turnMirror(m); } } }); return m; });
    { const s = this.inner[5][0], it = this.p.stone.add({ x: s.x, z: s.z, ry: 0 }); this.mill = { it, jam: false, last: 0, ob: this.ob(s.x, s.z, 1.5, 1.6) }; this.mill.t = this.target({ x: s.x, z: s.z, r: 1.5, hp: 300 * G.diff.hp, take: () => { if (this.mill.t.hp <= 0) this.jamMill(); } }); }
    { const s = this.inner[4][1]; this.post = this.p.post.add({ x: s.x, z: s.z, ry: Math.PI }); this.ob(s.x, s.z, .8, 3); }
    for (const s of this.piers) this.pier(s.x, s.z);
    this.arms = this.guns.map(g => { const a = { ...g, ry: g.yaw, owner: G.bases[g.base].owner, cd: G.bases[g.base].owner ? 5 : 0, ammo: 4, st: '', t: 0, lent: 0 }; this.p.ballista.add(a); this.ob(g.x, g.z, 1.3, 1.6); return a; });
  }
  stores() {
    // Stores are laid out afresh every battle: some roads get powder, some oil, some supplies
    const roads = this.slots.filter(s => s.road).sort(() => rand() - .5); roads.forEach((s, i) => { s.used = 0; if (i < 5) this.cluster(s, 'cask'); else if (i < 9) this.cluster(s, 'jar'); else if (i < 13) this.cluster(s, 'crate'); });
    for (let id = 0; id < 6; id++) this.slots.filter(s => s.base === id).sort(() => rand() - .5).slice(0, 5).forEach((s, i) => { s.used = 0; this.cluster(s, id === 0 ? (i < 3 ? 'crate' : 'cask') : i === 0 ? 'crate' : (id === 5 || id === 3 ? i < 4 : i < 2) ? 'jar' : 'cask', id === 0 ? 1 : 2); });
    // Deal the events so a battle never opens the way the last one did
    const all = Object.keys(EVENTS).sort(() => rand() - .5); if (all[0] === this.lastOpen) all.push(all.shift()); this.deck = all; this.lastOpen = all[0]; this.nextEv = rand(34, 48);
    // One stronghold is packed with soldiers but rich, so the best route changes too
    const m = this.massed = G.bases[1 + (rand(5) | 0)]; for (let i = 0; i < 14; i++) G.game.guard(m); this.slots.filter(s => s.base === m.id && !s.used).slice(0, 3).forEach(s => this.cluster(s, 'crate')); this.after(5, () => { if (m.owner) G.hud.note('Scouts: ' + m.name + ' is massed', 'More soldiers, and three crates of supplies'); });
  }
  cluster(s, kind, n = kind === 'crate' ? 1 : 3) { s.used = 1; for (let i = 0; i < n; i++) { const a = i * 2.1 + s.x, d = n > 1 ? .75 : 0, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; if (kind === 'crate') this.crate(x, z, s); else this.pot(kind, x, z, s); } }

  // ---------------------------------------------------------------- blows from the hero land here too (called by combat.js)
  strike(o) {
    if (!this.live || o.team !== 0 || o.src !== 'hero') return 0; let n = 0;
    for (let i = this.tg.length - 1; i >= 0; i--) { const t = this.tg[i]; if (!t || !t.on) continue; const dx = t.x - o.x, dz = t.z - o.z, d = hyp(dx, dz); if (d > o.r + t.r || Math.abs((t.y || 0) - (o.y || 0)) > (o.h || 2.6) + t.h * .4) continue; if (d > t.r + .6 && Math.abs(angDiff(o.yaw || 0, Math.atan2(dx, dz))) > o.arc + Math.atan2(t.r, d)) continue; this.wound(t, o); n++; }
    if (this.sealed) { const b = BASES[6], d = b.r + 5 - away(b, o.x, o.z); if (d > -o.r - .5 && Math.abs(wrap((o.yaw || 0) - Math.atan2(b.x - o.x, b.z - o.z))) < o.arc + .5 && G.time > (this.wardT || 0)) { this.wardT = G.time + .12; this.ward = Math.max(this.ward - o.dmg * (o.blast ? 2 : 1), this.wardMax * (this.march.st === 'go' ? .7 : .04)); const a = Math.atan2(o.x - b.x, o.z - b.z); G.fx.hit(b.x + Math.sin(a) * (b.r + 4), 1.5, b.z + Math.cos(a) * (b.r + 4), 1, o.heavy); n++; } }
    return n;
  }
  wound(t, o) { const d = o.dmg * (o.heavy ? 1.4 : 1) * (o.blast ? 2.2 : 1) * (o.shaft ? 2 : 1); t.hp -= d; t.seen = G.time; if (!t.quiet) G.fx.hit(t.x, (t.y || 0) + 1, t.z, 1, o.heavy); if (t.it) t.it.wob = .25; t.take?.(d, o); }
  blast(x, z, r = 6, dmg = 120, o = {}) {
    const H = G.hero, n = strike({ team: 0, src: 'hero', x, y: 0, z, yaw: 0, r, arc: 3.2, dmg: dmg * Math.sqrt(H.dmg), kb: 13, up: 9, heavy: true, h: 6, brk: 22, blast: true, ...o }); H.landed(n, false); const k = clamp(1.2 - away(H, x, z) / 26, 0, 1);
    G.fx.ring(x, .15, z, r * 1.15, 0xffb050, .45); G.fx.pillar(x, z, r * .5, 7 + r, FIRE, .5); G.fx.burst(x, .8, z, FIRE, 26, 15, .9, .6); G.fx.burst(x, .6, z, 0xfff0c0, 12, 20, .5, .35); G.audio.boom(1.1, x, z); G.shake = Math.max(G.shake, .75 * k); if (n > 5 && k > .4) G.hitstop = Math.max(G.hitstop, .06); return n;
  }
  // A burning line: everything along it is struck, a short step at a time
  line(x, z, yaw, len, w, o) { let n = 0; for (let d = 1.5; d < len; d += w * 1.7) n += strike({ y: 0, yaw, arc: 3.2, h: 3, r: w, kb: 1.5, ...o, x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d }); return n; }

  // ---------------------------------------------------------------- powder, oil and supplies
  pot(kind, x, z, slot) { const it = this.p[kind].add({ kind, x, y: 0, z, ry: rand(6), rx: 0, vx: 0, vz: 0, vy: 0, fuse: 0, slot }); if (!it) return; this.casks.push(it); it.tg = this.target({ x, z, r: .55, h: 1.6, quiet: true, take: (d, o) => this.kick(it, o) }); return it; }
  kick(it, o) {
    if (it.fuse) return; const a = o.shaft || o.blast ? 0 : Math.atan2(it.x - o.x, it.z - o.z), hot = o.blast || o.kb <= 1 || !o.kb; it.tg.on = false; G.audio.hit(true, it.x, it.z);
    if (it.kind === 'jar') { it.fuse = hot ? rand(.08, .25) : .02; return; }
    if (hot) { it.fuse = rand(.12, .34); it.vy = 3; return; }
    const k = clamp(8 + o.kb * .9, 9, 18); it.vx = Math.sin(a) * k; it.vz = Math.cos(a) * k; it.vy = 5.5; it.fuse = .95; it.fly = true; // struck casks fly the way they were hit
  }
  pots(dt) {
    for (let i = this.casks.length - 1; i >= 0; i--) { const c = this.casks[i]; if (!c.fuse) continue; c.fuse -= dt; if (rand() < dt * 40) G.fx.burst(c.x, c.y + 1.1, c.z, 0xffa040, 1, 4, .5, .3);
      if (c.fly) { c.vy -= 16 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.rx += dt * 11; c.ry = Math.atan2(c.vx, c.vz); if (c.y < 0) { c.y = 0; c.vy = 0; c.vx *= .96; c.vz *= .96; } if (c.fuse < .8 && (G.crowd.nearest(1, c.x, c.z, 1.1) >= 0 || this.casks.some(q => q !== c && !q.fuse && away(q, c.x, c.z) < 1.2))) c.fuse = 0; for (const o of G.world.obstacles) if (hyp(o.x - c.x, o.z - c.z) < o.r + .3) { c.fuse = 0; break; } }
      if (c.fuse <= 0) { this.casks.splice(i, 1); this.p[c.kind].drop(c); this.untarget(c.tg); if (c.slot) c.slot.used = 0; if (c.kind === 'cask') this.blast(c.x, c.z, 6, 120); else { this.blast(c.x, c.z, 3.4, 34, { up: 2, kb: 4 }); G.fx.zone({ team: 0, src: 'hero', x: c.x, y: 0, z: c.z, yaw: 0, arc: 3.2, r: 4.2, l: 5.5, dmg: 9 * G.hero.dmg, col: FIRE }); } } }
  }
  crate(x, z, slot) { const it = this.p.crate.add({ x, z, ry: rand(6), slot }); if (!it) return; const t = this.target({ x, z, r: .7, h: 1.6, hp: 1, take: () => { this.p.crate.drop(it); this.untarget(t); if (slot) slot.used = 0; G.fx.burst(x, .5, z, 0xb08050, 14, 8, .4, .5); G.audio.hit(true, x, z); this.spill(x, z, rand() < .4 ? 2 : 1); } }); return it; }
  spill(x, z, n = 1, all) { const H = G.hero; for (let i = 0; i < n; i++) { const low = H.hp / H.maxHp, kind = all || (rand() < (low < .45 ? .85 : low < .75 ? .55 : .25) ? 'heal' : 'gauge'), a = rand(TAU), it = this.p[kind].add({ x, y: .8, z, vx: Math.sin(a) * 3.2, vz: Math.cos(a) * 3.2, vy: 6, ry: 0, l: 32, kind }); if (it) this.drops.push(it); } }
  pickups(dt) {
    const H = G.hero; for (let i = this.drops.length - 1; i >= 0; i--) { const p = this.drops[i]; p.l -= dt; p.ry += dt * 3; const dx = H.x - p.x, dz = H.z - p.z, d = hyp(dx, dz); if (p.vy > -9 && (p.y > .75 || p.vy > 0)) { p.vy -= 16 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.y <= .75) { p.y = .75; p.vy = -10; } } else p.y = .8 + Math.sin(G.time * 3 + i) * .12;
      if (d < 4.5 && p.l < 31.3) { const k = Math.min(1, dt * (14 / Math.max(.8, d))); p.x += dx * k; p.z += dz * k; } p.s = p.l < 5 && Math.sin(p.l * 14) < 0 ? .55 : 1;
      if (d < 1.5 && p.l < 31.4 && H.alive) { if (p.kind === 'heal') { H.hp = Math.min(H.maxHp, H.hp + H.maxHp * .16); G.fx.burst(H.x, 1.2, H.z, 0x6dffa0, 18, 6, .6, .6); G.hud.flash('Health restored'); } else { H.gain(20); G.fx.burst(H.x, 1.2, H.z, TIDE, 18, 6, .6, .6); G.hud.flash('Tempest rises'); } G.audio.chime(); p.l = 0; } if (p.l <= 0) { this.drops.splice(i, 1); this.p[p.kind].drop(p); } }
    // Stores are slowly replaced, never where the player is looking
    if ((this.supply -= dt) <= 0) { this.supply = 16; const L = this.slots.filter(s => !s.used && away(s, H.x, H.z) > 32), s = pick(L); if (s) { const w = this.p, k = w.crate.a.length < 7 ? 'crate' : w.cask.a.length < 16 ? 'cask' : w.jar.a.length < 14 ? 'jar' : ''; if (k) this.cluster(s, k, k === 'crate' ? 1 : 2); } }
  }

  // ---------------------------------------------------------------- stones that fall on people
  pier(x, z, kind = 'pier', done) {
    const it = this.p[kind].add({ kind, x, z, ry: rand(6), tip: 0, ta: 0 }); if (!it) return null; it.ob = this.ob(x, z, kind === 'pier' ? .95 : 1.1, 4.5); const len = kind === 'pier' ? 6.4 : 5.6;
    it.tg = this.target({ x, z, r: 1, h: 5, hp: (kind === 'pier' ? 50 : 230) * G.diff.hp, it, take: (d, o) => { if (it.tg.hp <= 0) it.go(Math.atan2(x - o.x, z - o.z)); } });
    it.go = a => { if (it.down) return; it.down = true; it.ta = a; it.v = .7; it.len = len; it.done = done; this.untarget(it.tg); this.unob(it.ob); this.falling.push(it); G.audio.hit(true, x, z); G.fx.burst(x, .5, z, 0xcfc4b0, 14, 7, .6, .6); }; return it;
  }
  fallers(dt) { for (let i = this.falling.length - 1; i >= 0; i--) { const f = this.falling[i]; f.v += dt * 6.5 * (.35 + Math.sin(f.tip)); f.tip += f.v * dt; if (f.tip >= 1.5 && !f.hit) { f.tip = 1.5; f.v = 0; f.hit = 3; const n = this.line(f.x, f.z, f.ta, f.len, 1.9, { team: 0, src: 'hero', dmg: 95 * Math.sqrt(G.hero.dmg), kb: 8, up: 5, heavy: true, brk: 30 }); G.hero.landed(n, false); for (let d = 1; d < f.len; d += 1.6) G.fx.burst(f.x + Math.sin(f.ta) * d, .3, f.z + Math.cos(f.ta) * d, 0xd8ccb8, 9, 9, .8, .7); G.audio.boom(1.1, f.x, f.z); G.shake = Math.max(G.shake, .7 * clamp(1.2 - away(G.hero, f.x, f.z) / 24, 0, 1)); f.done?.(f); } else if (f.hit) { f.v = 0; f.tip = 1.5; f.hit -= dt; if (f.hit < 1) f.y = -(1 - f.hit) * 1.6; if (f.hit <= 0) { this.falling.splice(i, 1); this.p[f.kind].drop(f); } } } }

  // ---------------------------------------------------------------- Saltgate: a gate that must be broken
  setGates(T) { for (const g of this.gates) { if (g.it) this.p[g.kind].drop(g.it); this.untarget(g.t); g.kind = T ? 'glass' : 'timber'; g.owner = T; g.it = this.p[g.kind].add({ x: g.x, z: g.z, ry: g.a, y: -4.6, wob: 0 }); g.open = false; g.lift = 0; g.side = 0; g.t = this.target({ x: g.x, z: g.z, r: 2.2, h: 5, hp: T ? 950 * G.diff.hp : 420, it: g.it, take: () => {} }); if (!T) g.t.on = false; } }
  gateBreak(g, by) { g.open = true; g.it.y = -9; this.untarget(g.t); for (let i = -5; i < 6; i++) { const x = g.x + Math.cos(g.a) * i, z = g.z - Math.sin(g.a) * i; if (g.owner) G.fx.shatter(x, rand(.8, 3.5), z, 1, Math.sin(g.a) * -5, Math.cos(g.a) * -5, 1.35); else G.fx.burst(x, rand(1, 3), z, 0xb08050, 8, 9, .6, .7); } G.audio.boom(1.2, g.x, g.z); G.shake = Math.max(G.shake, .7 * clamp(1.2 - away(G.hero, g.x, g.z) / 26, 0, 1)); g.back = 40;
    if (g.owner) { const b = G.bases[1], n = this.gates.filter(q => q.open).length; b.floor = 0; if (!b.cap) b.def = Math.max(0, b.def - (n > 1 ? 6 : 14)); if (n > 1) { G.hud.note(n > 2 ? 'Every gate is down' : 'A second gate is down', 'The garrison is wavering'); return; } G.hud.banner('The gate is down', by ? 'Inkstone Gate lies open' : 'The companies have broken into Inkstone Gate'); G.morale = clamp(G.morale + 3, 5, 95); } else G.hud.note('Inkstone Gate is broken', 'The Blot is coming through'); }
  saltgate(b, dt) {
    const C = G.crowd, H = G.hero, shut = this.gates.every(g => !g.open); if (b.owner !== this.gates[0].owner && (b.owner === 0 || away(H, b.x, b.z) > b.r + 4)) this.setGates(b.owner); b.floor = b.owner && shut ? 100 : 0;
    for (const g of this.gates) {
      const T = g.owner; if (g.open) { if (!T && (g.back -= dt) <= 0 && C.countNear(1, g.x, g.z, 10) === 0) { this.setGates(0); break; } continue; } const foe = this.tick1 ? C.countNear(1 - T, g.x, g.z, 7.5) : g.foe || 0; g.foe = foe;
      if (foe > 2 && T !== undefined) { g.t.hp -= dt * Math.min(T ? 9 : 13, foe * (T ? .7 : .9)); if (rand() < dt * 5) { G.fx.burst(g.x + rand(-4, 4), rand(.5, 2), g.z + rand(-2, 2), T ? 0xc090ff : 0xffc070, 4, 6, .4, .3); g.it.wob = .12; } } if (g.t.hp <= 0) { this.gateBreak(g, G.time - (g.t.seen || -9) < 1); continue; }
      // Ours is raised for friends and drops when the Blot comes near
      g.lift = damp(g.lift, !T && foe < 1 ? 3.6 : 0, 5, dt); g.it.y = damp(g.it.y, g.lift, 6, dt); g.it.wob = Math.max(0, g.it.wob - dt); g.it.rx = Math.sin(G.time * 60) * g.it.wob * .12;
      const sx = Math.sin(g.a), cz = Math.cos(g.a), hold = (o, side, tol = 1) => { const dx = o.x - b.x, dz = o.z - b.z, n = dx * sx + dz * cz, u = dx * cz - dz * sx; if (Math.abs(u) > 6 || Math.abs(n - g.n) > tol) return false; const N = g.n + (side ?? (n > g.n - .7 ? 1 : -1)); // a shoving crowd may lean in a little without slipping through
        o.x += (N - n) * sx; o.z += (N - n) * cz; return true; };
      if (T) { const n = (H.x - b.x) * sx + (H.z - b.z) * cz, u = (H.x - b.x) * cz - (H.z - b.z) * sx; if (Math.abs(u) < 6 && g.side && Math.sign(n - g.n) !== g.side && Math.abs(n - g.n) < 4) hold(H, g.side, 4); else hold(H, g.side || undefined); g.side = Math.sign((H.x - b.x) * sx + (H.z - b.z) * cz - g.n) || 1; }
      for (const a of G.officers) if (a.alive && a.team !== T && !a.d.boss) hold(a); if (foe) C.near(g.x, g.z, 7, i => { if (C.team[i] !== T && !C.dead[i] && C.y[i] < 2) { SOL.x = C.x[i]; SOL.z = C.z[i]; if (hold(SOL, undefined, 1.4)) { C.x[i] = SOL.x; C.z[i] = SOL.z; } } });
    }
  }
  // ---------------------------------------------------------------- Cairnwatch: an eye that finds you until its three cairns are down
  setCairns() { this.blind = false; for (const c of this.cairns) { this.p.cairn.drop(c); if (!c.down) { this.unob(c.ob); this.untarget(c.tg); } } this.falling = this.falling.filter(f => !this.cairns.includes(f)); this.cairns = this.inner[2].map(s => this.pier(s.x, s.z, 'cairn', () => { const b = G.bases[2], n = this.cairns.filter(c => !c.down).length; if (!b.owner) return; b.def = Math.max(0, b.def - 8); if (!n && this.blind) return; if (!n) { this.blind = true; b.def = Math.min(b.def, 60); G.hud.banner('The watch is blind', 'Finish the garrison'); G.audio.chime(); } else G.hud.note(n === 1 ? 'One cairn still stands' : 'Two cairns still stand', 'The eye is dimming'); })).filter(Boolean); }
  cairnwatch(b, dt) {
    const H = G.hero, C = G.crowd, e = this.eye, left = this.cairns.filter(c => !c.down).length; this.left = left; b.floor = b.owner ? left * 26 : 0; e.cd -= dt; e.on = 0;
    if (b.owner === 1 && !this.cairns.length) this.setCairns(); if (b.owner === 1 && !left && this.cairnBack && away(H, b.x, b.z) > 30) { this.cairnBack = false; this.setCairns(); }
    if (b.owner && left && this.tick1 && this.t > 130 && G.morale > 57 && away(H, b.x, b.z) > 34 && rand() < .035 && C.countNear(0, b.x, b.z, b.r) > 11) { const c = this.cairns.find(c => !c.down); c.go(rand(TAU)); }
    let tx, tz; if (b.owner) { if (!left || away(H, b.x, b.z) > 46 || !H.alive) { e.lock = 0; return; } tx = H.x; tz = H.z; } else { if (this.tick1 || e.i === undefined) e.i = away(H, b.x, b.z) < 58 ? C.nearest(1, H.x, H.z, 17, i => hyp(C.x[i] - H.x, C.z[i] - H.z) > 5) : -1; if (e.i < 0 || !C.on[e.i]) return; tx = C.x[e.i]; tz = C.z[e.i]; }
    e.on = 1; const dx = tx - e.x, dz = tz - e.z, d = hyp(dx, dz) || 1, sp = Math.min(d, dt * (d > 30 ? 40 : b.owner ? 7.6 : 14)); e.x += dx / d * sp; e.z += dz / d * sp; e.lock = d < 2.6 ? (e.lock || 0) + dt : 0;
    if (e.lock > (b.owner ? .7 : .2) && e.cd <= 0) { e.cd = b.owner ? (G.diff.dmg < 1 ? 6.5 : 4.6) : 4.5; e.lock = 0; if (b.owner) { G.audio.tell(true); for (let i = 0; i < left; i++) G.fx.mark({ team: 1, src: 'field', x: e.x + (i ? rand(-5, 5) : 0), y: 0, z: e.z + (i ? rand(-5, 5) : 0), yaw: 0, arc: 3.2, r: 2.6, l: 1 + i * .18, dmg: 24 * G.diff.dmg, col: 0xb070ff, unblock: true }); } else this.fire(e.x, e.z, 3.4, 60); }
  }
  // Fire called down by our side: an amber ring, then the blow
  fire(x, z, r, dmg, l = .7) { G.fx.ring(x, .1, z, r, OURS, l); this.after(l, () => { const n = strike({ team: 0, src: 'hero', x, y: 0, z, yaw: 0, r, arc: 3.2, dmg, kb: 7, up: 6, heavy: true, h: 5 }); G.hero.landed(n, false); G.fx.pillar(x, z, r * .7, 11, OURS, .45); G.fx.burst(x, .5, z, OURS, 14, 11, .7, .5); G.audio.boom(.6, x, z); }); }
  // ---------------------------------------------------------------- Mirror Quarry: turn the mirrors
  turnMirror(m) { const b = G.bases[3]; m.owner = 0; m.st = 'burn'; m.t = 2.8; m.hit = 0; m.keep = 24; m.ready = b.owner ? 5 : 11; m.aim = G.hero.yaw; G.audio.tempest(); G.fx.ring(m.x, 2, m.z, 3, 0xffe0a0, .4, true); if (b.owner) { const n = this.mirrors.filter(q => q.owner).length; if (!n) { if (!this.burnt) { this.burnt = true; this.after(1.1, () => this.quarryBurn()); } } else G.hud.note(n === 1 ? 'One mirror left' : 'Two mirrors left', 'Turn them all before they swing back'); } }
  quarryBurn() { const b = G.bases[3]; if (!b.owner) return; for (const m of this.mirrors) { m.st = 'focus'; m.t = 1.5; m.keep = 60; } G.hud.banner('The quarry burns', 'Every mirror on the garrison'); this.after(.5, () => { this.blast(b.x, b.z, 11, 150); b.def = Math.max(0, b.def - 45); }); this.after(30, () => { this.burnt = false; }); }
  quarry(b, dt) {
    const H = G.hero, near = away(H, b.x, b.z) < b.r + 7, busy = this.mirrors.some(m => m.owner && m.st !== 'idle' || m.st === 'warn'); b.floor = 0; if (!b.owner) H.gain(dt * 1.5);
    for (const m of this.mirrors) {
      if (!b.owner) m.owner = 0; else if (m.owner === 0 && m.st === 'idle' && (m.keep -= dt) <= 0) { m.owner = 1; m.cd = 3; G.fx.ring(m.x, 2, m.z, 3, CHOIR, .4, true); } m.ready -= dt; m.t -= dt; const toHero = Math.atan2(H.x - m.x, H.z - m.z);
      if (m.st === 'idle') { const inward = Math.atan2(b.x - m.x, b.z - m.z); m.ry = dampAng(m.ry, m.owner ? (near ? toHero : m.a) : inward, 2, dt); if (m.owner && b.owner && near && H.alive && !busy && (m.cd -= dt) <= 0) { m.st = 'warn'; m.t = 1.15; m.ry = toHero; G.audio.tell(true); } }
      else if (m.st === 'warn') { m.ry = dampAng(m.ry, toHero, m.t > .45 ? 4 : 0, dt); if (m.t <= 0) { m.st = 'burn'; m.t = 1.1; m.hit = 0; m.sw = Math.sign(wrap(toHero - m.ry)) || 1; } }
      else if (m.st === 'focus') { m.ry = dampAng(m.ry, Math.atan2(b.x - m.x, b.z - m.z), 9, dt); if (m.t <= 0) m.st = 'idle'; }
      else if (m.st === 'burn') {
        if (m.owner) m.ry += m.sw * dt * .3; else { m.aim = H.yaw; m.ry = dampAng(m.ry, m.aim, 5, dt); }
        if ((m.hit -= dt) <= 0) { m.hit = .17; if (m.owner) this.line(m.x, m.z, m.ry, 24, 1, { team: 1, src: 'field', dmg: 15 * G.diff.dmg, kb: 3 }); else { const n = this.line(m.x, m.z, m.ry, 28, 1.35, { team: 0, src: 'hero', dmg: 21 * H.dmg, kb: 2 }); H.landed(n, false); } for (let i = 0; i < 3; i++) { const d = rand(2, 24); G.fx.burst(m.x + Math.sin(m.ry) * d, .2, m.z + Math.cos(m.ry) * d, m.owner ? 0xc090ff : 0xffd080, 3, 6, .6, .4); } }
        if (m.t <= 0) { m.st = 'idle'; m.cd = rand(3.4, 5) * (G.diff.dmg < 1 ? 1.5 : 1); }
      }
    }
  }
  // ---------------------------------------------------------------- The Broken Span: hold the crossing
  brokenSpan(b, dt) {
    const H = G.hero, C = G.crowd, d = away(H, b.x, b.z), here = d < 9.5 && H.alive; this.holding = false; b.floor = 0;
    if (b.owner) {
      if (!b.cap) { if (here && b.def > 0) { this.holding = true; b.def = Math.max(0, b.def - dt * .7); } else if (d > b.r + 8 && b.def < 100 && this.tick1 && C.countNear(0, b.x, b.z, b.r) < 6) b.def = Math.min(100, b.def + 1.2); }
      if (d < b.r + 4 && !b.cap && (this.span -= dt) <= 0 && C.count[1] < 430) { this.span = 11; const a = this.gateA[4][2]; G.hud.note('A column is crossing', 'Topple a pier on it'); for (let i = 0; i < 10; i++) C.spawn(1, b.x + Math.sin(a) * (b.r + 3 + i * .7) + rand(-1.5, 1.5), b.z + Math.cos(a) * (b.r + 3 + i * .7), i % 9 === 8 ? 1 : 0, 4); }
    }
    // Whoever holds the crossing sends an extra column along it
    if ((this.wakes -= dt) <= 0) { this.wakes = b.owner ? 27 : 22; const T = b.owner, g = G.game.nextGoal(4, T); if (g >= 0 && C.count[T] < (T ? 390 : 150)) { const a = Math.atan2(BASES[g].x - b.x, BASES[g].z - b.z); for (let i = 0; i < (T ? 9 : 12); i++) C.spawn(T, b.x + Math.sin(a) * (b.r - 3 + i * .5) + rand(-2, 2), b.z + Math.cos(a) * (b.r - 3 + i * .5), i === 4 ? 1 : 0, -1, g); } }
  }
  roads() { return G.bases.filter(b => b.id && b.id < 6 && b.owner); }
  cycleRoad() { const L = this.roads(); if (!L.length) return; const i = L.findIndex(b => b.id === this.route); this.route = L[(i + 1) % L.length].id; const g = this.way(4, 0), C = G.crowd; for (let i = 0; i < C.on.length; i++) if (C.on[i] && !C.team[i] && C.home[i] < 0) { let c = C.dest[i]; if (c < 0 || c > 6) c = 4; const w = this.way(c, 0); C.dest[i] = G.bases[c].owner ? c : w >= 0 ? w : c; } for (const a of G.officers) if (!a.team) a.dest = this.route; this.post.want = Math.atan2(BASES[g >= 0 ? g : 4].x - this.post.x, BASES[g >= 0 ? g : 4].z - this.post.z); G.audio.tempest(); G.hud.banner('March on ' + G.bases[this.route].name, 'Signal again to change the road'); }
  hop(a, z) { const seen = new Set([a]), q = BASES[a].link.map(l => [l, l]); while (q.length) { const [n, f] = q.shift(); if (n === z) return f; if (seen.has(n)) continue; seen.add(n); if (n !== 6) for (const l of BASES[n].link) q.push([l, f]); } return -1; }
  // Where a side marches next, if the field has an opinion (asked by game.nextGoal)
  way(id, T) { if (!this.live || T) return -1; const to = this.march ? 6 : G.bases[this.route]?.owner && this.route ? this.route : 0; return to && to !== id ? this.hop(id, to) : -1; }
  // ---------------------------------------------------------------- Thornlight Mill: strike fast, or stop the stone
  jamMill() { const m = this.mill; if (m.jam) return; m.jam = true; this.untarget(m.t); G.world.millStop = true; G.hud.banner('The millstone cracks', 'Flour in the air. Stand clear!'); G.audio.parry(); for (let i = 0; i < 5; i++) this.after(i * .22, () => G.fx.burst(m.it.x + rand(-4, 4), rand(1, 3), m.it.z + rand(-4, 4), 0xd8ccb0, 16, 6, 1.6, 1.4)); this.after(1.3, () => { this.blast(m.it.x, m.it.z, 9.5, 140); m.it.s = .7; const b = G.bases[5]; if (b.owner) b.def = Math.max(0, b.def - 36); }); }
  thornlight(b, dt) {
    const H = G.hero, C = G.crowd, m = this.mill, d = away(H, b.x, b.z); b.floor = 0; if (!m.jam) m.it.ry += dt * (b.owner ? .6 : 1.3); m.it.wob = Math.max(0, (m.it.wob || 0) - dt); m.it.rx = Math.sin(G.time * 50) * m.it.wob * .1;
    if (b.owner) {
      if (!m.jam && !b.cap && b.def > 0 && G.time - m.last > 1.6) b.def = Math.min(100, b.def + dt * 3.2); if (!m.jam && this.tick1) { C.near(b.x, b.z, b.r, i => { if (C.team[i] && !C.dead[i] && C.hp[i] < 40) { C.hp[i] += 5; } }); if (d < 30) G.fx.burst(m.it.x, 1.2, m.it.z, 0x9affa8, 8, 8, .6, .9); }
      if (!m.jam) for (const a of G.officers) if (a.alive && a.team && !a.d.boss && a.hp < a.maxHp && G.time - (a.seen || -99) > 7) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * .006 * dt);
    } else { if (m.jam) { m.jam = false; m.it.s = 1; G.world.millStop = false; } if (H.alive) H.hp = Math.min(H.maxHp, H.hp + dt * (d < b.r ? 14 : 1.7)); }
  }

  // ---------------------------------------------------------------- the great bows
  arm(dt) {
    const H = G.hero, C = G.crowd; for (const a of this.arms) {
      a.cd -= dt; a.t -= dt; const base = G.bases[a.base]; if (a.lent > 0 && (a.lent -= dt) <= 0 && base.owner) G.hud.note('The Blot has its bow back', 'Seize it again to turn it'); a.owner = a.lent > 0 ? 0 : base.owner; if (a.ammo < 4 && (a.fill = (a.fill || 0) + dt) > 9) { a.fill = 0; a.ammo++; }
      if (a.owner) { const d = away(H, a.x, a.z), y = Math.atan2(H.x - a.x, H.z - a.z); if (a.st !== 'aim') { if (d > 9 && d < 42 && H.alive) { a.ry = dampAng(a.ry, y, 2.5, dt); if (a.cd <= 0) { a.st = 'aim'; a.t = 1.25; G.audio.tell(false); } } } else { if (a.t > .32) a.ry = dampAng(a.ry, y, 7, dt); if (a.t <= 0) { a.st = ''; a.cd = rand(6, 8.5) * (G.diff.dmg < 1 ? 1.5 : 1); this.loose(a, 1); } } }
      else if (a.st === 'turn') { a.ry = dampAng(a.ry, a.want, 16, dt); if (a.t <= 0) { a.st = ''; this.loose(a, 0); } }
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.l -= dt; const st = 3; for (let k = 0; k < st; k++) { b.x += Math.sin(b.yaw) * 58 * dt / st; b.z += Math.cos(b.yaw) * 58 * dt / st; const n = strike({ team: b.team, src: b.team ? 'field' : 'hero', x: b.x, y: 0, z: b.z, yaw: b.yaw, arc: 3.2, r: b.team ? 1 : 1.7, h: 3, dmg: b.team ? 32 * G.diff.dmg : 150 * Math.sqrt(H.dmg), kb: 11, up: b.team ? 0 : 5, heavy: true, shaft: true, brk: 40 }); if (!b.team) H.landed(n, false); } G.fx.burst(b.x, 1.4, b.z, b.team ? 0xb070ff : 0xffc060, 2, 3, .8, .3); if (b.l <= 0) { if (!b.team) this.blast(b.x, b.z, 4.5, 70); this.bolts.splice(i, 1); } }
  }
  loose(a, team) { this.bolts.push({ team, x: a.x, z: a.z, yaw: a.ry, l: .85 }); G.audio.whoosh(true); G.audio.boom(.7, a.x, a.z); G.fx.ring(a.x + Math.sin(a.ry) * 2, 1.6, a.z + Math.cos(a.ry) * 2, 2, team ? CHOIR : OURS, .25, true); }
  shoot(a) { const C = G.crowd, cam = G.game && Math.atan2(G.camera.getWorldDirection(V).x, V.z), base = Number.isFinite(cam) ? cam : G.hero.yaw; let best = base, bs = 0; const test = (x, z, w) => { const d = hyp(x - a.x, z - a.z), y = Math.atan2(x - a.x, z - a.z), off = Math.abs(angDiff(base, y)); if (d < 3 || d > 50 || off > .7) return; const s = w * (1 - off * .8); if (s > bs) { bs = s; best = y; } }; for (const c of this.carts) if (c.team) test(c.x, c.z, 60); for (const o of G.officers) if (o.team && o.alive) test(o.x, o.z, 30); for (let k = 0; k < 17; k++) { const y = base + (k / 16 - .5) * 1.2; let n = 0; for (let D = 7; D < 48; D += 5) n += C.countNear(1, a.x + Math.sin(y) * D, a.z + Math.cos(y) * D, 2.6); test(a.x + Math.sin(y) * 20, a.z + Math.cos(y) * 20, n); }
    if (a.owner || (G.bases[a.base].owner && a.lent <= 0)) { a.lent = 45; a.owner = 0; G.hud.banner('The bow is yours', 'Four shots before they take it back'); a.ammo = 4; } a.want = best; a.st = 'turn'; a.t = .3; a.cd = 1.05; a.ammo--; }

  // ---------------------------------------------------------------- things that roll along the roads
  // Bases are passed on the outside, so a cart never has to squeeze through a gate
  path(ids, from, to) { const P = [from]; for (let i = 1; i < ids.length - 1; i++) { const a = BASES[ids[i - 1]], b = BASES[ids[i]], c = BASES[ids[i + 1]], l1 = away(a, b.x, b.z), l2 = away(c, b.x, b.z); let dx = (a.x - b.x) / l1 + (c.x - b.x) / l2, dz = (a.z - b.z) / l1 + (c.z - b.z) / l2; if (hyp(dx, dz) < .3) { dx = -(c.z - b.z); dz = c.x - b.x; } const l = hyp(dx, dz); P.push({ x: b.x + dx / l * (b.r + 6), z: b.z + dz / l * (b.r + 6) }); } P.push(to); return P; }
  routeIds(a, z) { const L = [a]; let n = a; for (let i = 0; i < 6 && n !== z; i++) { n = this.hop(n, z); if (n < 0) return null; L.push(n); } return L; }
  edge(id, to, d = 4) { const b = BASES[id], q = BASES[to], a = Math.atan2(q.x - b.x, q.z - b.z); return { x: b.x + Math.sin(a) * (b.r + d), z: b.z + Math.cos(a) * (b.r + d) }; }
  cart(kind, team, P, spd, hp) { const it = this.p[kind].add({ x: P[0].x, z: P[0].z, ry: Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z), wob: 0 }); if (!it) return null; const c = { kind, team, it, P, i: 1, spd, x: it.x, z: it.z, hp, max: hp, len: 0, gone: 0, slow: 1, ob: this.ob(it.x, it.z, 1.7, kind === 'engine' ? 6 : 3) }; for (let i = 1; i < P.length; i++) c.len += hyp(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (team) c.t = this.target({ x: c.x, z: c.z, r: 1.9, h: 4, hp, it }); this.carts.push(c); return c; }
  uncart(c) { if (!c || c.dead) return; c.dead = true; this.p[c.kind].drop(c.it); this.unob(c.ob); this.untarget(c.t); const i = this.carts.indexOf(c); if (i >= 0) this.carts.splice(i, 1); }
  roll(c, dt) { // returns true on arrival
    const g = c.P[c.i]; if (!g) return true; const dx = g.x - c.x, dz = g.z - c.z, d = hyp(dx, dz) || 1, s = Math.min(d, c.spd * c.slow * dt), ox = c.x, oz = c.z; c.x += dx / d * s; c.z += dz / d * s; this.unob(c.ob); if (!c.ghost) collide(c, 1.2); G.world.obstacles.push(c.ob); const mv = hyp(c.x - ox, c.z - oz); c.jam = mv < s * .35 && s > 0 ? (c.jam || 0) + dt : 0; if (c.jam > 1) c.ghost = 2; if (c.ghost) c.ghost = Math.max(0, c.ghost - dt); c.gone += s; if (s > 0) c.it.ry = dampAng(c.it.ry, Math.atan2(dx, dz), 2.5, dt);
    c.it.x = c.ob.x = c.x; c.it.z = c.ob.z = c.z; c.it.wob = Math.max(0, (c.it.wob || 0) - dt); c.it.y = Math.abs(Math.sin(c.gone * 2.2)) * .06; c.it.rz = Math.sin(c.gone * 1.7) * .02 + Math.sin(G.time * 55) * c.it.wob * .14; if (c.t) { c.t.x = c.x; c.t.z = c.z; c.hp = c.t.hp; } if (d < 1.2) c.i++; return c.i >= c.P.length;
  }

  // ---------------------------------------------------------------- events
  ring(n, x, z, r0, r1, kinds = .08, home = -1, dest = -1) { const L = []; n = Math.min(n, Math.max(4, 410 - G.crowd.count[1])); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = rand(r0, r1), j = G.crowd.spawn(1, clamp(x + Math.sin(a) * r, -115, 115), clamp(z + Math.cos(a) * r, -118, 118), rand() < kinds ? 1 : rand() < .1 ? 2 : 0, home, dest); if (j >= 0) L.push(j); } return L; }
  // Friends who join the march. The field never holds more than a set number of them.
  pals(n, x, z, r, dest, every = 6) { const C = G.crowd; n = Math.min(n, 135 - C.count[0]); for (let i = 0; i < n; i++) C.spawn(0, x + rand(-r, r), z + rand(-r, r), i % every ? 0 : 1, -1, dest); }
  crowdLeft(L) { const C = G.crowd; let n = 0; for (const i of L) if (C.on[i] && C.team[i] && !C.dead[i]) n++; return n; }
  prize(x, z, n, m, txt) { this.won++; for (let i = 0; i < n; i++) this.spill(x, z); G.morale = clamp(G.morale + m, 5, 95); G.hero.gainXp(35); G.hud.banner(txt[0], txt[1]); G.audio.chime(); G.fx.pillar(x, z, 3, 18, OURS, .9); }
  loss(m, txt) { G.morale = clamp(G.morale - m, 5, 95); G.hud.banner(txt[0], txt[1]); G.audio.tell(true); }
  // Try to start one kind of event. Returns false if the battle has no room for it now.
  launch(id) {
    const H = G.hero, C = G.crowd, bs = G.bases, mine = bs.filter(b => b.id && b.id < 6 && !b.owner), theirs = this.roads(), ev = { id, t: EVENTS[id].t, x: 0, z: 0, col: EVENTS[id].col }; let who = null; if (C.count[1] > 440 && id !== 'courier') return false;
    const far = (o, a = 22, b = 95) => { const d = away(H, o.x, o.z); return d > a && d < b; };
    if (id === 'rescue') { who = pick(G.officers.filter(a => !a.team && a.alive && a.d.hp < 3000 && far(a, 20, 80))); if (!who) return false; ev.a = who; ev.L = this.ring(24, who.x, who.z, 5, 8.5, .1); ev.need = 7; }
    else if (id === 'engine') { const open = [3, 4, 5].filter(i => bs[i].owner), s = pick(open); if (!s) return false; const ids = this.routeIds(s, 0), via = ids[ids.length - 2], P = this.path(ids, this.edge(s, ids[1], 5), this.edge(0, via, 7)); ev.c = this.cart('engine', 1, P, 1.95, 1900 * G.diff.hp); if (!ev.c) return false; if (ev.c.len / 1.95 > 75) ev.c.spd = ev.c.len / 75; ev.t = ev.c.len / ev.c.spd + 26; ev.L = this.ring(12, ev.c.x, ev.c.z, 3, 6, .2, -1, 0); }
    else if (id === 'courier') { const L = theirs.flatMap(a => theirs.filter(b => b !== a && away(a, b.x, b.z) > 60).map(b => [a, b])).filter(([a]) => far(a, 18, 85)); if (!L.length) return false; const [a, b] = pick(L), ids = this.routeIds(a.id, b.id); ev.P = this.path(ids, this.edge(a.id, ids[1], 2), this.edge(b.id, ids[ids.length - 2], 1)); ev.i = 1; ev.to = b; const k = C.spawn(1, ev.P[0].x, ev.P[0].z, 0, -1, -1); if (k < 0) return false; C.hp[k] = 90 * G.diff.hp; ev.k = k; let len = 0; for (let i = 1; i < ev.P.length; i++) len += hyp(ev.P[i].x - ev.P[i - 1].x, ev.P[i].z - ev.P[i - 1].z); ev.spd = clamp(len / 26, 4.2, 6.2); ev.t = len / ev.spd; }
    else if (id === 'convoy') { const b = mine.sort((a, b) => b.z - a.z)[0]; if (!b) return false; const ids = this.routeIds(0, b.id); ev.b = b; const from = ids[1], P = this.path(ids, this.edge(0, from, 3), this.edge(b.id, ids[ids.length - 2], 2)); ev.c = this.cart('wagon', 0, P, 3.4, 100); if (!ev.c) return false; ev.t = ev.c.len / 3.4 + 45; ev.raids = ev.c.len > 90 ? [.2, .48, .75] : ev.c.len > 50 ? [.25, .65] : [.4]; for (let i = 0; i < 6; i++) C.spawn(0, P[0].x + rand(-3, 3), P[0].z + rand(-3, 3), i === 0 ? 1 : 0, -1, from); }
    else if (id === 'raid') { const L = theirs.flatMap(a => theirs.filter(b => b !== a && away(a, b.x, b.z) > 45).map(b => [a, b])).filter(([a]) => far(a, 16, 90)); if (!L.length) return false; const [a, b] = pick(L), ids = this.routeIds(a.id, b.id); ev.b = b; ev.c = this.cart('dark', 1, this.path(ids, this.edge(a.id, ids[1], 4), this.edge(b.id, ids[ids.length - 2], 2)), 2.6, 800 * G.diff.hp); if (!ev.c) return false; ev.t = ev.c.len / 2.6; ev.L = this.ring(12, ev.c.x, ev.c.z, 3, 6, .16); }
    else if (id === 'counter') { who = pick(mine); if (!who) return false; const from = who.link.find(l => bs[l].owner) ?? who.link[0], p = this.edge(who.id, from, 15); ev.b = who; ev.x = who.x; ev.z = who.z; ev.L = this.ring(26, p.x, p.z, 1, 6, .14, -1, who.id); ev.need = 6; }
    else if (id === 'bell') { const s = this.slots.filter(s => s.road && !s.used && far(s, 28, 75) && s.z > -70); const p = pick(s); if (!p) return false; const it = this.p.bell.add({ x: p.x, z: p.z, ry: rand(6), wob: 0 }); if (!it) return false; ev.it = it; ev.ob = this.ob(p.x, p.z, 1.4, 4); ev.x = p.x; ev.z = p.z; ev.tg = this.target({ x: p.x, z: p.z, r: 1.7, h: 4, hp: 750 * G.diff.hp, it }); ev.toll = 2; ev.L = this.ring(12, p.x, p.z, 3, 6, .12); }
    ev.max = ev.t; ev.name = EVENTS[id].name(who); ev.text = EVENTS[id].text; this.evs.push(ev); this.evCount++; this.card(ev); G.hud.banner(ev.name, ev.text); G.audio.tell(ev.col === ROSE); G.audio.chime(); return true;
  }
  card(ev) { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'), i = document.createElement('i'), m = document.createElement('em'); e.className = 'fdv'; e.style.setProperty('--c', hex(ev.col)); b.textContent = ev.name; s.textContent = ev.text; e.append(b, s, m, i); this.evBox.append(e); ev.dom = { e, i, m, c: {} }; }
  finish(ev) { const i = this.evs.indexOf(ev); if (i < 0) return; this.evs.splice(i, 1); ev.dom.e.remove(); this.uncart(ev.c); if (ev.it) { this.p.bell.drop(ev.it); this.unob(ev.ob); this.untarget(ev.tg); } if (ev.L) for (const k of ev.L) if (G.crowd.on[k] && G.crowd.team[k] && G.crowd.home[k] < 0 && G.crowd.dest[k] < 0) G.crowd.dest[k] = G.game.nextGoal(6, 1) >= 0 ? G.game.nextGoal(6, 1) : 0; this.nextEv = this.t + rand(26, 44); }
  events(dt) {
    const C = G.crowd, H = G.hero; for (const ev of [...this.evs]) { ev.t -= dt; this['ev_' + ev.id](ev, dt); }
    const room = this.t > 240 ? 2 : 1; if (G.game.locked && this.t > this.nextEv && this.evs.length < room) { this.nextEv = this.t + (this.evs.length ? 30 : 6); for (let k = 0; k < this.deck.length; k++) { const id = this.deck.shift(); this.deck.push(id); if (!this.evs.some(e => e.id === id || (e.id === 'engine' && id === 'counter')) && this.launch(id)) { if (this.evs.length < room && this.t > 240) this.nextEv = this.t + rand(22, 40); break; } } }
  }
  ev_rescue(ev, dt) { const a = ev.a, n = this.crowdLeft(ev.L); ev.x = a.x; ev.z = a.z; ev.left = n; if (a.alive) { a.hp = Math.max(a.hp, a.maxHp * .15); for (const i of ev.L) if (G.crowd.on[i] && G.crowd.home[i] < 0 && G.crowd.team[i] && away(G.hero, G.crowd.x[i], G.crowd.z[i]) > 14) { const d = hyp(a.x - G.crowd.x[i], a.z - G.crowd.z[i]); if (d > 9 && d < 40) { G.crowd.x[i] += (a.x - G.crowd.x[i]) / d * dt * 2; G.crowd.z[i] += (a.z - G.crowd.z[i]) / d * dt * 2; } } }
    if (!a.alive) this.finish(ev); else if (n < ev.need) { a.hp = a.maxHp; this.pals(12, a.x, a.z, 4, a.dest >= 0 ? a.dest : 1); this.prize(a.x, a.z, 2, 7, [a.name.split(' ')[0] + ' is free', 'Twelve fighters rally to you']); this.finish(ev); } else if (ev.t <= 0) { this.finish(ev); a.hp = 0; a.die(false); } }
  ev_engine(ev, dt) { const c = ev.c, b = G.bases[0]; ev.x = c.x; ev.z = c.z; if (c.hp <= 0) { this.blast(c.x, c.z, 9, 150); for (let i = 0; i < 10; i++) G.fx.shatter(c.x + rand(-2, 2), rand(1, 6), c.z + rand(-2, 2), 1, 0, 0, 1.6); this.prize(c.x, c.z, 3, 8, ['The toll engine is wrecked', BASES[0].name + ' breathes again']); this.finish(ev); return; }
    if (this.roll(c, dt)) { ev.there = true; if ((ev.pound = (ev.pound || .5) - dt) <= 0) { ev.pound = 2.6; G.fx.ring(c.x, .2, c.z, 9, CHOIR, .6); G.audio.boom(1.1, c.x, c.z); c.it.wob = .4; if (b.def > 34) b.def = Math.max(34, b.def - 7); strike({ team: 1, src: 'field', x: c.x, y: 0, z: c.z, yaw: 0, arc: 3.2, r: 7, dmg: 14 * G.diff.dmg, kb: 9, up: 3 }); } } if (ev.t <= 0) { this.loss(8, [BASES[0].name + ' is battered', 'The toll engine has spent itself']); for (let i = 0; i < 12; i++) G.crowd.spawn(1, c.x + rand(-4, 4), c.z + rand(-4, 4), i % 6 ? 0 : 1, -1, 0); this.finish(ev); } }
  ev_courier(ev, dt) { const C = G.crowd, k = ev.k; if (!C.on[k] || C.dead[k] || !C.team[k]) { this.quiet = this.t + 34; this.prize(ev.x, ev.z, 2, 6, ['The orders are yours', 'No column of the Blot marches for half a minute']); this.finish(ev); return; }
    ev.x = C.x[k]; ev.z = C.z[k]; C.tgt[k] = -1; C.think[k] = 1; C.dest[k] = -1; const g = ev.P[ev.i], dx = g.x - ev.x, dz = g.z - ev.z, d = hyp(dx, dz) || 1; if (C.st[k] === ACT) { C.x[k] += dx / d * ev.spd * dt; C.z[k] += dz / d * ev.spd * dt; C.yaw[k] = Math.atan2(dx, dz); C.mv[k] = 1; } if (rand() < dt * 14) G.fx.burst(ev.x, 1, ev.z, TIDE, 1, 2, .8, .7); if (d < 1.5 && ++ev.i >= ev.P.length) { const b = ev.to; if (b.owner) b.def = 100; this.loss(5, ['The orders got through', b.name + ' is reinforced']); this.ring(16, b.x, b.z, 4, b.r - 2, .2, b.id); C.dest[k] = b.id; this.finish(ev); } else ev.t = Math.max(ev.t, .1); }
  ev_convoy(ev, dt) { const c = ev.c, C = G.crowd, foe = this.tick1 ? C.countNear(1, c.x, c.z, 7) : ev.foe || 0; ev.foe = foe; ev.x = c.x; ev.z = c.z; c.slow = foe > 2 ? 0 : away(G.hero, c.x, c.z) < 20 ? 1.25 : 1; if (foe > 2) { c.hp -= dt * Math.min(4.2, foe * .34); if (rand() < dt * 4) c.it.wob = .2; } const p = c.gone / c.len; if (ev.raids.length && p > ev.raids[0]) { ev.raids.shift(); const a = rand(TAU); this.ring(9, c.x + Math.sin(a) * 13, c.z + Math.cos(a) * 13, 1, 3, .1, -1, ev.b.id); G.hud.note('Raiders on the road', 'They want the wagon'); }
    if (this.roll(c, dt)) { ev.b.def = 100; ev.b.stores = 1; this.pals(12, c.x, c.z, 4, ev.b.id); for (let i = 0; i < 3; i++) this.crate(c.x + i * 1.5 - 1.5, c.z + 2.4); this.prize(c.x, c.z, 2, 6, ['The wagon is through', ev.b.name + ' has fresh fighters and stores']); this.finish(ev); } else if (c.hp <= 0 || ev.t <= 0) { this.blast(c.x, c.z, 4, 30); this.loss(6, ['The wagon is lost', 'The Blot drowns what it cannot use']); this.finish(ev); } }
  ev_raid(ev, dt) { const c = ev.c; ev.x = c.x; ev.z = c.z; if (c.hp <= 0) { this.blast(c.x, c.z, 6, 90); this.prize(c.x, c.z, 5, 5, ['The wagon breaks open', 'Take what you need']); this.finish(ev); return; } for (const i of ev.L) { const C = G.crowd; if (C.on[i] && C.team[i] && C.tgt[i] === -1 && C.st[i] === ACT) { const d = hyp(c.x - C.x[i], c.z - C.z[i]); if (d > 5 && d < 30) { C.x[i] += (c.x - C.x[i]) / d * 3 * dt; C.z[i] += (c.z - C.z[i]) / d * 3 * dt; C.mv[i] = 1; } } } if (this.roll(c, dt)) { const b = ev.b; if (b.owner) b.def = Math.min(130, b.def + 40); this.ring(12, b.x, b.z, 4, b.r - 2, .5, b.id); this.loss(4, ['The Blot wagon got through', b.name + ' has bulwarks now']); this.finish(ev); } }
  ev_counter(ev) { const b = ev.b, n = this.crowdLeft(ev.L); ev.left = n; if (b.owner) { this.finish(ev); return; } if (n < ev.need || (ev.t <= 0 && b.def > 35)) { this.pals(10, b.x, b.z, 5, b.id); b.def = 100; this.prize(b.x, b.z + 3, 2, 6, [b.name + ' holds', 'Ten fighters join its march']); this.finish(ev); } else if (ev.t <= 0) { b.def = 0; this.finish(ev); } }
  ev_bell(ev, dt) { const it = ev.it; it.wob = Math.max(0, it.wob - dt); it.rz = Math.sin(G.time * 40) * it.wob * .12; if (ev.tg.hp <= 0) { this.blast(ev.x, ev.z, 8, 130); for (let i = 0; i < 8; i++) G.fx.shatter(ev.x + rand(-1, 1), rand(1, 4), ev.z + rand(-1, 1), 1, 0, 0, 1.5); for (const i of ev.L) if (G.crowd.on[i] && G.crowd.team[i] && !G.crowd.dead[i]) { G.crowd.st[i] = CRACK; G.crowd.t[i] = 7; } this.prize(ev.x, ev.z, 2, 6, ['The bell is broken', 'All it called are cracking']); this.finish(ev); return; }
    if ((ev.toll -= dt) <= 0) { ev.toll = 7.5; it.wob = 1; G.audio.boom(.8, ev.x, ev.z); G.fx.ring(ev.x, 1, ev.z, 13, CHOIR, 1); if (G.crowd.count[1] < 420) ev.L.push(...this.ring(5, ev.x, ev.z, 3, 5, .1)); } if (ev.t <= 0) { this.loss(9, ['The last toll', 'The Blot answers and comes on']); const g = G.game.nextGoal(4, 1); for (const i of ev.L) if (G.crowd.on[i] && G.crowd.team[i]) G.crowd.dest[i] = g >= 0 ? g : 0; this.finish(ev); } }

  // ---------------------------------------------------------------- morale you can see
  morale(dt) {
    const C = G.crowd, H = G.hero, held = this.held; G.morale += (44 + held * 6 - G.morale) * dt * .011; this.surgeCd -= dt; const m = G.morale; if (m < 62) this.armed[0] = true; if (m > 44) this.armed[1] = true;
    if (this.surge && (this.surge = Math.max(0, Math.abs(this.surge) - dt) * Math.sign(this.surge)) === 0) this.surgeCd = 45; if (this.surgeCd <= 0 && !this.surge && this.t > 20) { if (m > 76 && this.t > this.surgeFrom && this.armed[0]) this.rally(0); else if (m < 29 && this.armed[1]) this.rally(1); }
    // Out of the hero's reach the losing side is pushed back along the road and the winning side presses on
    const v = clamp((m - 50) / 40, -1, 1) + Math.sign(this.surge) * .9; for (let i = 0; i < C.on.length; i++) { if (!C.on[i] || C.dead[i] || C.home[i] >= 0 || C.st[i] !== ACT) continue; const q = C.dest[i]; if (q < 0 || q > 6) continue; const s = C.team[i] ? -v : v, b = BASES[q], dx = b.x - C.x[i], dz = b.z - C.z[i], d = hyp(dx, dz); if (d < 11 || Math.abs(s) < .12 || hyp(H.x - C.x[i], H.z - C.z[i]) < 9) continue; const k = (s > 0 ? 1.3 : C.tgt[i] === -1 ? .7 : 1.5) * s * dt / d; C.x[i] += dx * k; C.z[i] += dz * k; }
    // The companies finish what they surround, if they are winning and the hero is elsewhere
    if (this.tick1) { for (const b of G.bases) { if (!b.owner || b.id === 6 || away(H, b.x, b.z) < 34) continue; const a = C.countNear(0, b.x, b.z, b.r + 4), e = C.countNear(1, b.x, b.z, b.r + 4), k = this.t > 130 ? clamp((m - 57) / 22, 0, 1.3) : 0; if (a < 9 || !k || this.taken >= 2) continue; if (b.cap) { b.cap.hp -= b.cap.maxHp * .012 * k; if (b.cap.hp <= 0 && b.cap.alive) { this.taken++; b.cap.die(false); G.hud.banner('The companies take ' + b.name, 'They did it without you'); } } else if (a > e * .55 && b.def > b.floor) b.def = Math.max(b.floor, b.def - 1.1 * k * Math.min(2, a / 14)); } }
    if ((this.standT -= dt) <= 0) { this.standT = .7; for (const T of [0, 1]) { const L = this.stand[T], P = this.p[T ? 'flagB' : 'flagA']; for (let j = L.length - 1; j >= 0; j--) { const i = L[j].i; if (!C.on[i] || C.dead[i] || C.team[i] !== T) { P.drop(L[j]); L.splice(j, 1); } } for (let n = 0, i = rand(C.on.length) | 0; n < C.on.length && L.length < 11; n++, i = (i + 1) % C.on.length) if (C.on[i] && C.team[i] === T && !C.dead[i] && C.kind[i] !== 2 && C.home[i] < 0 && L.every(q => hyp(q.x - C.x[i], q.z - C.z[i]) > 7)) { const f = P.add({ x: C.x[i], z: C.z[i], y: 0, ry: 0, tip: 0, ta: 0, i }); if (f) L.push(f); } } }
    for (const T of [0, 1]) { const low = clamp((T ? m - 52 : 48 - m) / 26, 0, 1); for (const f of this.stand[T]) { const i = f.i; if (!C.on[i]) continue; const y = C.yaw[i]; f.x = C.x[i] - Math.sin(y) * .3; f.z = C.z[i] - Math.cos(y) * .3; f.y = C.y[i]; f.s = clamp((away(f, G.camera.position.x, G.camera.position.z) - 5) / 3, .01, 1); f.ry = y; f.ta = y; f.tip = low * .8 + Math.sin(G.time * 4 + i) * (.05 + (this.surge && (this.surge > 0) === !T ? .22 : 0)); } }
  }
  get held() { let n = 0; for (const b of G.bases) if (b.id && b.id < 6 && !b.owner) n++; return n; }
  rally(T) {
    const C = G.crowd, H = G.hero; this.armed[T] = false; this.surge = T ? -11 : 12; const front = G.bases.filter(b => b.owner === T && b.id !== 6 && b.link.some(l => G.bases[l].owner !== T)).sort((a, b) => away(H, a.x, a.z) - away(H, b.x, b.z))[0] || G.bases[T ? 6 : 0]; G.shake = Math.max(G.shake, .5); G.audio.tempest(); G.audio.fanfare(!T);
    if (T) { G.hud.banner('The Blot spreads', 'Your line gives ground. Take something back'); if (C.count[1] < 420) this.ring(16, front.x, front.z, 3, 8, .15, -1, Math.max(0, G.game.nextGoal(front.id, 1))); } else {
      G.hud.banner('The line surges', 'They are breaking. Press them'); H.gain(30); H.hp = Math.min(H.maxHp, H.hp + H.maxHp * .1); const g = G.game.nextGoal(front.id, 0); this.pals(14, front.x, front.z, 6, g < 0 ? front.id : g);
      C.near(H.x, H.z, 24, (i, d) => { if (C.team[i] && !C.dead[i] && C.st[i] === ACT && rand() < .4) { C.st[i] = CRACK; C.t[i] = rand(5, 8); C.tok[i] = 0; } }); G.fx.ring(H.x, .2, H.z, 24, OURS, 1.1); for (const f of this.stand[0]) G.fx.pillar(f.x, f.z, 1, 9, OURS, .9);
    }
  }

  // ---------------------------------------------------------------- the last act: the march on the Black Pavilion
  startMarch() {
    const H = G.hero, C = G.crowd; for (const e of [...this.evs]) this.finish(e); const from = [3, 4, 5].filter(i => !G.bases[i].owner).sort((a, b) => away(H, BASES[a].x, BASES[a].z) - away(H, BASES[b].x, BASES[b].z))[0] ?? 4, P = [this.edge(from, 6, 4), this.edge(6, from, 9.5)], c = this.cart(this.words.kind || 'ram', 0, P, 1.2, 1);
    this.sealed = true; this.wardMax = this.ward = 4200 * G.diff.hp; this.march = { c, t: 0, organ: 4, foes: 5, from, st: 'go', blow: 0 }; this.pals(34, c.x, c.z, 7, 6, 9); for (const a of G.officers) if (!a.team && a.alive) a.dest = 6; for (let i = 0; i < C.on.length; i++) if (C.on[i] && !C.team[i] && C.home[i] < 0) { const w = this.way(C.dest[i] < 0 ? 4 : C.dest[i], 0); C.dest[i] = w < 0 ? 6 : w; } for (let i = 0; i < 2; i++) this.crate(c.x + 4 * (i ? 1 : -1), c.z - 4); G.hud.banner(...this.words.march); this.route = 0;
  }
  nave(dt) {
    const M = this.march, C = G.crowd, H = G.hero, b = BASES[6]; if (!M) return; M.t += dt; const c = M.c; if (!this.sealed) return; G.bases[6].def = clamp(this.ward / this.wardMax * 100, 0, 100);
    // The ward keeps everyone out until the doors go
    const R = b.r + 5; for (const a of [H, ...G.officers]) if (!a.team && a.alive !== false) { const d = away(b, a.x, a.z) || 1; if (d < R) { a.x = b.x + (a.x - b.x) / d * R; a.z = b.z + (a.z - b.z) / d * R; } } C.near(b.x, b.z, R, (i, d, dx, dz) => { if (!C.team[i]) { C.x[i] = b.x + dx / d * R; C.z[i] = b.z + dz / d * R; } });
    const near = away(H, c.x, c.z) < 15, foe = this.tick1 ? C.countNear(1, c.x, c.z, 5.5) : M.foe || 0, pal = this.tick1 ? C.countNear(0, c.x, c.z, 9) : M.pal || 0; M.foe = foe; M.pal = pal; c.slow = clamp((near ? .75 : .2) + pal * .035 - foe * .09, .12, 1.15);
    const a = Math.atan2(b.x - c.x, b.z - c.z), D = away(b, c.x, c.z);
    if (M.st === 'go') { if (this.roll(c, dt)) { M.st = 'blow'; M.blow = 1; M.n = 0; G.hud.banner(...this.words.there); } }
    else if ((M.blow -= dt * (foe > 9 && !near ? .4 : 1)) <= 0) { M.blow = 3.6; M.n++; this.ward -= this.wardMax * .2; G.shake = .8; G.hitstop = Math.max(G.hitstop, .05); G.audio.boom(1.3, c.x, c.z); G.audio.parry(); G.fx.ring(b.x - Math.sin(a) * (b.r + 4), 3, b.z - Math.cos(a) * (b.r + 4), 6 + M.n * 2, 0xffe0b0, .5, true); for (let i = 0; i < 6; i++) G.fx.shatter(b.x - Math.sin(a + rand(-.25, .25)) * (b.r + 4), rand(1, 6), b.z - Math.cos(a + rand(-.25, .25)) * (b.r + 4), 1, 0, 0, 1.4); }
    if (M.st === 'blow') { const u = M.blow; c.it.x = c.x + Math.sin(a) * (u < .25 ? 3 * (1 - u * 4) : u > 3.2 ? 3 * (u - 3.2) * 2.5 : -Math.min(1, (3.2 - u)) * .8); c.it.z = c.z + Math.cos(a) * (u < .25 ? 3 * (1 - u * 4) : u > 3.2 ? 3 * (u - 3.2) * 2.5 : -Math.min(1, (3.2 - u)) * .8); }
    // The organ fires a row of falling notes across the road, always with a gap to run through
    if ((M.organ -= dt) <= 0) { M.organ = G.diff.dmg < 1 ? 6.4 : 5; const q = near || away(H, c.x, c.z) < 40 ? H : c, y = Math.atan2(b.x - q.x, b.z - q.z), gap = rand(5) | 0, k = Math.min(rand(1, 8), away(b, q.x, q.z) - b.r - 4); G.audio.tempest(); for (let i = 0; i < 5; i++) { if (i === gap) continue; const u = (i - 2) * 5; G.fx.mark({ team: 1, src: 'field', x: q.x + Math.sin(y) * k + Math.cos(y) * u, y: 0, z: q.z + Math.cos(y) * k - Math.sin(y) * u, yaw: 0, arc: 3.2, r: 2.7, l: 1.35, dmg: 28 * G.diff.dmg, col: 0xc090ff, unblock: true }); } for (let i = 0; i < 5; i++) { const p = Math.PI / 2 + (i - 2) * .4; G.fx.pillar(b.x + Math.cos(p) * (b.r + 5), b.z + Math.sin(p) * (b.r + 5), 2, 44, CHOIR, 1); } }
    if ((M.foes -= dt) <= 0 && C.count[1] < 330) { M.foes = 8; const g = Math.atan2(c.x - b.x, c.z - b.z); for (let i = 0; i < 9; i++) { const j = C.spawn(1, b.x + Math.sin(g) * (b.r + 3) + rand(-5, 5), b.z + Math.cos(g) * (b.r + 3) + rand(-2, 2), i === 4 ? 1 : 0, -1, M.from); if (j < 0) break; } }
    if (this.ward <= 0 || M.t > 170) { this.sealed = false; this.ward = 0; G.hud.banner(...this.words.down); G.audio.fanfare(true); G.audio.boom(1.4); G.shake = 1; G.slow = Math.max(G.slow, .5); for (let i = 0; i < 26; i++) { const q = i / 26 * TAU; G.fx.shatter(b.x + Math.sin(q) * (b.r + 4), rand(1, 8), b.z + Math.cos(q) * (b.r + 4), 1, 0, 0, 1.6); } const q = Math.atan2(c.x - b.x, c.z - b.z); this.blast(b.x + Math.sin(q) * (b.r + 1), b.z + Math.cos(q) * (b.r + 1), 9, 160); G.fx.ring(b.x, .3, b.z, b.r + 12, 0xc090ff, 1.2); G.morale = clamp(G.morale + 8, 5, 95); G.bases[6].def = 100; this.spill(c.x, c.z, 2, 'heal'); this.spill(c.x, c.z, 1, 'gauge'); this.after(6, () => this.uncart(c)); }
  }

  // ---------------------------------------------------------------- called by the game
  killed(T, x, z, hero, big) {
    if (!this.live || !T) return; for (const b of G.bases) if (b.owner && !b.cap && b.def > 0 && b.id && b.id < 6 && hyp(b.x - x, b.z - z) < b.r + 5) { const d = (hero ? b.id > 2 ? .9 : 1.15 : .16) * (big ? 2 : 1); b.def = clamp(b.def + d * (1 - this.worth[b.id]), 0, 100); if (b.id === 5 && this.mill) this.mill.last = G.time; }
    if (hero && ++this.kos % 55 === 0) this.spill(x, z);
  }
  officer(a, hero) { if (this.live && a.team && !a.d.boss) this.spill(a.x, a.z, hero ? 3 : 1); }
  captured(b, T) {
    if (!this.live) return; if (!T && b.id) { b.dug = (b.dug || 0) + 1; if (b.dug === 2) this.after(5, () => { if (!b.owner) G.hud.note(b.name, 'The companies are digging in this time'); }); } if (this.route === b.id) this.route = 0; this.passed(b, T); if (!T && this.role[b.id]) this.after(2.6, () => { if (!b.owner) G.hud.note(b.name, this.role[b.id][1]); });
    if (!G.game.locked && !this.march) this.startMarch();
  }
  passed(b, T) {
    if (T && b.id === 2) this.cairnBack = true; if (T && b.id === 5) this.mill.t.hp = this.mill.t.max;
    if (T && b.id === 5 && this.mill.jam) { this.mill.jam = false; this.mill.it.s = 1; G.world.millStop = false; this.tg.push(this.mill.t); this.mill.t.on = true; } if (T && b.id === 3) for (const m of this.mirrors) { m.owner = 1; m.cd = 5; }
  }
  goal() { return this.sealed ? (this.march.st === 'go' ? this.words.push : this.words.hold) : ''; }
  // ---------------------------------------------------------------- one step of the battle, before the strongholds are counted
  update(dt) {
    if (!this.live) return; const H = G.hero, B = G.bases; this.t += dt; this.tick -= dt; this.tick1 = this.tick <= 0; if (this.tick1) this.tick = .5;
    for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].t -= dt) <= 0) this.later.splice(i, 1)[0].fn();
    this.wards(B, dt); this.pots(dt); this.pickups(dt); this.fallers(dt); this.events(dt); this.morale(dt); this.nave(dt);
    if (this.quiet > this.t && G.game.wave <= dt) { G.game.wave = 2.4; const f = pick(B.filter(b => !b.owner)), g = f ? G.game.nextGoal(f.id, 0) : -1; if (g >= 0) this.pals(6, f.x, f.z, 5, g); } for (const b of B) { if (b.owner && !b.cap && b.floor && b.def < b.floor) b.def = b.floor; if (!b.owner && b.def < b.was) b.def += (b.was - b.def) * (b.id ? Math.min(.93, .5 + Math.max(0, this.t - 200) * .0006 + ((b.dug || 1) - 1) * .22) : .45); b.was = b.owner ? 0 : b.def; if (b.cap && !b.cap.stout) { b.cap.stout = true; b.cap.hp = b.cap.maxHp *= 1.35; } } // what you hold falls slowly enough to go back for, and slower still once retaken, so no battle goes round for ever
    if (this.post.want !== undefined) this.post.ry = dampAng(this.post.ry, this.post.want, 5, dt); this.reach(H); if (this.canUse && H.alive && G.input.take('use')) this.canUse.go();
  }
  uses(t) {
    for (const a of this.arms) if (a.cd <= 0 || a.owner) if (a.ammo > 0 && a.st !== 'turn') t(a.x, a.z, a.owner ? 'Seize the bow' : `Loose a bolt (${a.ammo})`, () => { if (a.cd > 0 && !a.owner) return; this.shoot(a); }); for (const m of this.mirrors) if (m.ready <= 0 && m.st !== 'focus' && !(m.st === 'burn' && !m.owner)) t(m.x, m.z, G.bases[3].owner && !m.owner ? 'Burn with this mirror' : 'Turn the mirror', () => this.turnMirror(m));
  }
  wards(B, dt) { this.saltgate(B[1], dt); this.cairnwatch(B[2], dt); this.quarry(B[3], dt); this.brokenSpan(B[4], dt); this.thornlight(B[5], dt); this.arm(dt); }
  reach(H) {
    let u = null, bd = 3.6; const t = (x, z, text, go) => { const d = hyp(x - H.x, z - H.z); if (d < bd) { bd = d; u = { x, z, text, go }; } }; if (H.y < 1 && H.st !== 'tempest') {
      this.uses(t); if (!G.bases[4].owner && this.roads().length && !this.march) t(this.post.x, this.post.z, 'Signal the next road', () => this.cycleRoad()); } this.canUse = u;
  }
  // What the player should know about the stronghold they are standing in
  lesson(b) {
    if (b.id === 0) return ['', '']; if (b.id === 6) return this.sealed ? this.words.sealed : this.words.open || ['', '']; if (!b.owner) return this.kept(b); if (b.cap) return ['', '']; return this.task(b);
  }
  kept(b) { return [ROLE[b.id][1], b.id === 3 ? 'Use a mirror to burn a line' : b.id === 4 ? 'Use the signal post to turn the march' : '']; }
  task(b) {
    if (b.id === 1) return this.gates.every(g => !g.open) ? ['Barred. Break any gate', 'Powder casks do it fastest'] : ['The gate is down', this.gates.some(g => !g.open) ? 'Cut the garrison down, or open another gate' : 'Break the garrison']; if (b.id === 2) return this.left ? [`Topple the cairns: ${this.left} left`, 'The eye loses you if you keep moving'] : ['The eye is blind', 'Break the garrison'];
    if (b.id === 3) { const n = this.mirrors.filter(m => !m.owner).length; return [`Turn all three mirrors: ${n} of 3`, 'They swing back. Or cut the garrison down']; } if (b.id === 4) return [this.holding ? 'Holding the crossing' : 'Stand in the middle and hold it', 'Topple the piers on the columns']; return this.mill.jam ? ['The stone is broken', 'It cannot mend them now'] : ['The mill mends them. Do not let up', 'Or break the millstone'];
  }
  // Autoplay only: somewhere better to be than the middle of the nearest stronghold
  guide(H, goal, foe) {
    if (!this.live || !H.alive) return null; if (foe && foe[1] < 7) return null; if (this.sealed) { const c = this.march.c; if (this.march.st === 'go') return away(H, c.x, c.z) > 5 ? { x: c.x, z: c.z } : null; const b = BASES[6]; return G.crowd.nearest(1, H.x, H.z, 4) < 0 ? { x: b.x, z: b.z, hit: b.r + 6.5 } : null; }
    const home = G.bases[0]; this.back = home.def < (this.back ? 80 : 45); if (this.back) return away(H, home.x, home.z) > home.r ? { x: home.x, z: home.z + 6 } : null;
    const ev = this.evs.map(e => [e, away(H, e.x, e.z)]).sort((a, b) => a[1] - b[1])[0]; if (ev && ev[1] < 62 && ev[0].id !== 'convoy' && !(goal && goal.cap)) { const e = ev[0]; if (ev[1] > 5 || e.c || e.it) return { x: e.x, z: e.z, hit: e.c || e.it ? 4.4 : 0 }; }
    if (!goal || !goal.owner) return null; const d = away(H, goal.x, goal.z), first = (L, r) => { const t = L.sort((a, b) => away(H, a.x, a.z) - away(H, b.x, b.z))[0]; return t && { x: t.x, z: t.z, hit: r }; }; return this.advice(goal, d, first, H);
  }
  advice(goal, d, first) {
    if (goal.id === 1 && this.gates.every(g => !g.open) && d < 34) return first([...this.gates], 5); if (goal.id === 1 && d > goal.r - 2 && d < 34) return first(this.gates.filter(g => g.open), 0); if (goal.id === 2 && this.left && d < goal.r + 2) return first(this.cairns.filter(c => !c.down), 3.4); if (goal.id === 5 && !this.mill.jam && goal.def > 30 && d < goal.r) return { x: this.mill.it.x, z: this.mill.it.z, hit: 4 }; if (goal.id === 4 && !goal.cap && d > 8 && d < goal.r + 2) return { x: goal.x + 2, z: goal.z + 2 }; return null;
  }

  // ---------------------------------------------------------------- drawing, every frame in every mode (called by world.js)
  ray(x, y, z, yaw, len, w, h, col, op, pitch = 0) { const m = this.rays[this.rn++]; if (!m) return; m.visible = true; m.position.set(x, y, z); m.rotation.set(pitch, yaw, 0); m.scale.set(w, h, len); m.material.color.copy(ink(col)); m.material.opacity = Math.min(.8, op * 1.2); }
  draw() {
    for (const k in this.p) this.p[k].draw(); for (const m of this.rays) m.visible = false; for (const m of this.spots) m.visible = false; for (const m of this.shafts) m.visible = false; const play = G.mode === 'play' && this.live && !G.game.over; this.root.hidden = !this.live || G.mode === 'title'; if (!this.live || !this.ready) return; const t = G.time, H = G.hero; this.rn = 0;
    this.show(t, H);
    let n = 0; const L = this.marks; L.length = 0; const mark = (x, y, z, col, text, bar) => { const q = this.mk[n] || (this.mk[n] = {}); n++; q.x = x; q.y = y; q.z = z; q.col = col; q.text = text; q.bar = bar; L.push(q); };
    if (play) { for (const v of this.evs) mark(v.x, v.c?.kind === 'engine' ? 9.5 : v.id === 'bell' ? 5.6 : v.id === 'counter' ? 11 : 4, v.z, v.col, v.id === 'rescue' ? v.a.name.split(' ')[0] : { engine: 'Toll engine', courier: 'Courier', convoy: 'Wagon', raid: 'Blot wagon', counter: 'Defend', bell: 'Bell' }[v.id], v.c ? v.c.hp / v.c.max : v.tg ? v.tg.hp / v.tg.max : undefined); if (this.sealed) mark(this.march.c.x, 5.4, this.march.c.z, OURS, this.words.cart, undefined); }
    const big = n; for (let i = 0; i < big && i < 4; i++) { const s = this.shafts[i], q = L[i]; s.visible = true; s.position.set(q.x, 0, q.z); s.scale.set(1.5, 34, 1.5); s.material.color.copy(ink(q.col)); s.material.opacity = (.3 + Math.sin(t * 3) * .08) * clamp((away(H, q.x, q.z) - 6) / 34, .12, 1); }
    if (play) { const near = (o, d) => away(H, o.x, o.z) < d; this.points(mark, near); }
    this.icons.length = 0; if (play) { const icon = (x, z, kind, c) => { const q = this.iconStore[this.icons.length]; if (!q) return; q.x = x; q.z = z; q.kind = kind; q.colour = hex(c); this.icons.push(q); }; for (const v of this.evs) icon(v.x, v.z, 'event', v.col); if (this.sealed) icon(this.march.c.x, this.march.c.z, 'event', OURS); if (this.route && G.bases[this.route].owner) icon(BASES[this.route].x, BASES[this.route].z, 'road', OURS); this.signs(icon); }
    this.page(play, big);
  }
  show(t, H) {
    const W = G.world;
    for (const m of this.mirrors) { const c = m.owner ? 0xb070ff : 0xffd890; if (m.st === 'warn') this.ray(m.x, 1.4, m.z, m.ry, 24, .1, .1, 0xff4060, .8); else if (m.st === 'burn') { this.ray(m.x, 1.3, m.z, m.ry, m.owner ? 24 : 28, 1.1 + Math.sin(t * 40) * .15, 1.1, c, .42); this.ray(m.x, 1.3, m.z, m.ry, m.owner ? 24 : 28, .4, .4, 0xffffff, .75); } else if (m.st === 'focus') this.ray(m.x, 2, m.z, m.ry, away(m, BASES[3].x, BASES[3].z), .9, .9, c, .6); }
    for (const a of this.arms) if (a.owner && a.st === 'aim') this.ray(a.x, 1.5, a.z, a.ry, 46, a.t < .32 ? .16 : .06, .06, 0xff4060, a.t < .32 ? .9 : .5);
    const e = this.eye; if (e.on) { const top = W.watch, dx = e.x - top.x, dz = e.z - top.z, d = hyp(dx, dz), T = G.bases[2].owner, c = T ? 0xa060ff : OURS; this.ray(top.x, top.y, top.z, Math.atan2(dx, dz), hyp(d, top.y), .7, .7, c, .3 + (e.lock ? .22 : 0), Math.atan2(top.y, d)); const s = this.spots[0]; s.visible = true; s.position.x = e.x; s.position.z = e.z; s.scale.setScalar(2.6 - (e.lock ? .5 : 0)); s.material.color.copy(ink(c)); s.material.opacity = .55; }
    if (G.bases[4]?.owner && away(H, BASES[4].x, BASES[4].z) < 34 && !G.bases[4].cap) { const s = this.spots[1]; s.visible = true; s.position.x = BASES[4].x; s.position.z = BASES[4].z; s.scale.setScalar(9.5); s.material.color.copy(ink(this.holding ? OURS : CHOIR)); s.material.opacity = this.holding ? .7 + Math.sin(t * 6) * .2 : .45; }
  }
  points(mark, near) {
    if (G.bases[1].owner && !G.bases[1].cap) for (const g of this.gates) if (!g.open && near(g, 24)) mark(g.x, 5.6, g.z, OURS, '', g.t.hp / g.t.max); if (G.bases[2].owner) for (const c of this.cairns) if (!c.down && near(c, 24)) mark(c.x, 6, c.z, OURS, '', c.tg.hp / c.tg.max); if (G.bases[3].owner && !G.bases[3].cap) for (const m of this.mirrors) if (m.owner && near(m, 24)) mark(m.x, 5, m.z, OURS, ''); if (G.bases[5].owner && !this.mill.jam && near(this.mill.it, 22)) mark(this.mill.it.x, 3.4, this.mill.it.z, OURS, '', this.mill.t.hp / this.mill.t.max);
  }
  signs(icon) { for (const a of this.arms) icon(a.x, a.z, 'bow', a.owner ? CHOIR : OURS); }
  mk = [];
  page(play, big) {
    const cam = G.camera, w = innerWidth, h = innerHeight, H = G.hero; for (let i = 0; i < this.tags.length; i++) { const T = this.tags[i], q = play ? this.marks[i] : null; if (this.put(T, 'on', !!q)) T.e.hidden = !q; if (!q) continue; V.set(q.x, q.y, q.z).project(cam); let x = (V.x * .5 + .5) * w, y = (-V.y * .5 + .5) * h, off = V.z > 1 || x < 40 || x > w - 40 || y < 70 || y > h - 60; if (off) { if (i >= big) { x = -999; } else { let a = V.x, b = -V.y; if (V.z > 1) { a = -a; b = Math.abs(b) + .3; } const k = 1 / Math.max(Math.abs(a) / .86, Math.abs(b) / .72, .001); if (V.z > 1 || k < 1) { a *= k; b *= k; } x = clamp((a * .5 + .5) * w, w * .08, w * .92); y = clamp((b * .5 + .5) * h, h * .3, h * .82); } }
      if (i < big && y < 170) y = 170; T.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; const sm = i >= big; if (this.put(T, 'sm', sm)) T.e.classList.toggle('sm', sm); if (this.put(T, 'off', off)) T.e.classList.toggle('off', off); if (this.put(T, 'col', q.col)) T.e.style.setProperty('--c', hex(q.col)); if (this.put(T, 'tx', q.text)) T.b.textContent = q.text; const m = Math.round(hyp(q.x - H.x, q.z - H.z)) + ' m'; if (!sm && this.put(T, 'm', m)) T.m.textContent = m; const bar = q.bar === undefined ? -1 : Math.round(clamp(q.bar, 0, 1) * 50) / 50; if (this.put(T, 'bar', bar)) { T.s.style.display = bar < 0 ? 'none' : ''; T.f.style.transform = `scaleX(${Math.max(0, bar)})`; } }
    for (const e of this.evs) { const p = Math.round(clamp(e.t / e.max, 0, 1) * 200) / 200; if (this.put(e.dom, 'p', p)) e.dom.i.style.transform = `scaleX(${p})`; const s = Math.ceil(Math.max(0, e.t)) + ' s'; if (this.put(e.dom, 's', s)) e.dom.m.textContent = s; }
    const D = this.D ||= { c: {} }, b = G.bases.find(b => away(H, b.x, b.z) < b.r + 8), [a1, a2] = play && b && this.ready ? this.lesson(b) : ['', '']; if (this.put(D, 'h', !!a1)) this.hintBox.classList.toggle('on', !!a1); if (a1) { if (this.put(D, 'a', a1)) this.hb.textContent = a1; if (this.put(D, 'b', a2)) this.hs.textContent = a2; }
    const u = play ? this.canUse : null; if (this.put(D, 'u', !!u)) { this.useBox.classList.toggle('on', !!u); this.touchUse.hidden = !u; } if (u) { const k = G.input.device === 'pad' ? 'D-pad up' : G.input.device === 'touch' ? 'Use' : 'G'; if (this.put(D, 'k', k)) this.uk.textContent = k; if (this.put(D, 't', u.text)) this.ut.textContent = this.touchUse.textContent = u.text; }
    // First time inside each stronghold, say what it is for
    if (play && b && b.id && b.id < 6 && !this.met?.[b.id + ' ' + b.owner]) { if (this.metFor !== G.bases) { this.metFor = G.bases; this.met = {}; } this.met[b.id + ' ' + b.owner] = 1; if (b.owner) G.hud.banner(b.name, this.role[b.id][0]); }
  }
}
const SOL = { x: 0, z: 0 };
