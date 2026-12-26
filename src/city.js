// City of Lanterns: the field for a level fought at night. Street lanterns push back the dark, snuffers put them out again,
// and each ward has its own trick. Everything the levels share (stores, events, morale, carts) is in field.js.
import * as THREE from 'three';
import { G, TAU, clamp, damp, rand, pick, dampAng } from './state.js';
import { LIT, ink } from './ink.js';
import { strike } from './combat.js';
import { ACT, CRACK } from './crowd.js';
import { BASES } from './levels.js';
import { Field, SHAPE, OURS, CHOIR, ROSE, bx, cy } from './field.js';
const hyp = Math.hypot, away = (o, x, z) => hyp(o.x - x, o.z - z), FIRE = 0xff8a20, HALF = Math.PI / 2;
const C = (c, v = .08, r = .9) => ({ c, r, v }), E = (c, e = 1.8) => ({ c, e, v: .04 }), TIMBER = C(0x2a2220), DARK = C(0x1d1a1c), PAPER = C(0xf0e6d0, .04), GREY = C(0x8f897d), STONE = C(0xa9a294), GLOW = E(0xffc46a, 2), INKY = C(0x121014, .03);
// A paper lantern: ribbed drum, dark caps, and a glowing or dead heart
const drum = (k, x, y, z, r, h, lit) => { k.add(cy(r * .8, r, h * .3, 10), lit ? GLOW : GREY, x, y + h * .35, z); k.add(cy(r, r, h * .4, 10), lit ? GLOW : GREY, x, y, z); k.add(cy(r, r * .8, h * .3, 10), lit ? GLOW : GREY, x, y - h * .35, z); for (const v of [-.5, -.2, .2, .5]) k.add(cy(r * (Math.abs(v) > .4 ? .82 : 1.02), r * (Math.abs(v) > .4 ? .82 : 1.02), h * .05, 10), DARK, x, y + h * v, z); k.add(cy(r * .5, r * .5, h * .1, 8), TIMBER, x, y + h * .58, z); k.add(cy(r * .5, r * .5, h * .1, 8), TIMBER, x, y - h * .58, z); };
Object.assign(SHAPE, {
  lampOn(k) { drum(k, 0, 0, 0, .52, 1.15, true); k.add(cy(.025, .025, .5, 4), DARK, 0, .85, 0); },
  lampOff(k) { drum(k, 0, 0, 0, .5, 1.1, false); k.add(cy(.025, .025, .5, 4), DARK, 0, .85, 0); },
  standOn(k) { k.add(cy(.8, 1, .4, 8), STONE, 0, .2, 0); k.add(cy(.22, .34, 1.2, 8), STONE, 0, .95, 0); drum(k, 0, 2.2, 0, .75, 1.5, true); },
  standOff(k) { k.add(cy(.8, 1, .4, 8), STONE, 0, .2, 0); k.add(cy(.22, .34, 1.2, 8), STONE, 0, .95, 0); drum(k, 0, 2.2, 0, .72, 1.45, false); },
  stall(k) { k.add(bx(3, .9, 1.1), TIMBER, 0, .45, 0); k.add(bx(3.2, .1, 1.3), PAPER, 0, .95, 0); for (const s of [1, -1]) k.add(cy(.07, .09, 3, 6), TIMBER, s * 1.5, 1.5, -.4); for (let i = 0; i < 6; i++) k.add(bx(.52, .06, 2.1), i % 2 ? GREY : PAPER, -1.35 + i * .54, 2.95, .2, .28); for (let i = 0; i < 4; i++) k.add(cy(.12, .12, .9, 7), PAPER, -1 + i * .5, 1.12, .1, 0, i, HALF); for (let i = 0; i < 3; i++) k.add(bx(.5, .3 + i * .1, .4), PAPER, .6 + i * .28, 1.2, -.25); },
  vat(k) { k.add(cy(1.25, 1.05, 1.5, 12), TIMBER, 0, .75, 0); for (const y of [.25, .8, 1.32]) k.add(cy(1.12 + y * .12, 1.12 + y * .12, .1, 12), GREY, 0, y, 0); k.add(cy(1.12, 1.12, .06, 12), INKY, 0, 1.5, 0); k.add(cy(.05, .05, 2.4, 5), PAPER, .4, 1.9, 0, .1, 0, -.5); },
  screen(k) { k.add(bx(7, .3, 1), TIMBER, 0, .15, 0); for (const s of [-3.4, 0, 3.4]) k.add(cy(.12, .16, 4.4, 6), TIMBER, s, 2.2, 0); for (const y of [.5, 4.2]) k.add(bx(7, .16, .16), TIMBER, 0, y, 0); for (const s of [-1.7, 1.7]) k.add(bx(3.2, 3.6, .05), PAPER, s, 2.35, 0); for (const [u, h, w] of [[-2.4, 2, .5], [-1.2, 2.5, .42], [1, 1.8, .55], [2.4, 2.3, .4]]) for (const z of [.05, -.05]) { k.add(bx(w, h, .03), INKY, u, .7 + h / 2, z); k.add(cy(w * .5, w * .5, .03, 9), INKY, u, .9 + h, z, HALF); } },
  tether(k) { k.add(cy(.34, .42, .7, 8), STONE, 0, .35, 0); k.add(cy(.16, .16, 1.3, 7), TIMBER, 0, 1.1, 0); for (let i = 0; i < 4; i++) k.add(cy(.24, .24, .08, 8), PAPER, 0, .8 + i * .14, 0); k.add(cy(.035, .035, 11, 4), PAPER, 0, 7, 0); drum(k, 0, 12.6, 0, 1, 1.9, true); },
  great(k) { drum(k, 0, 0, 0, 2.3, 4.6, true); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; k.add(bx(.08, 4.2, .08), DARK, Math.sin(a) * 2.32, 0, Math.cos(a) * 2.32); } k.add(cy(.06, .06, 5, 5), DARK, 0, 4.8, 0); },
  greatOff(k) { drum(k, 0, 0, 0, 2.2, 4.4, false); k.add(cy(.06, .06, 5, 5), DARK, 0, 4.7, 0); },
  float(k) { for (const s of [1, -1]) for (const q of [1.5, -1.5]) { k.add(cy(.75, .75, .2, 12), TIMBER, s * 1.25, .75, q, 0, 0, HALF); k.add(cy(.2, .2, .34, 6), GREY, s * 1.25, .75, q, 0, 0, HALF); } k.add(bx(2.3, .3, 5), TIMBER, 0, .95, 0); k.add(bx(2, .5, 3.6), PAPER, 0, 1.3, 0); drum(k, 0, 3.4, 0, 1.35, 3.2, true); for (const s of [1, -1]) { k.add(cy(.05, .05, 6.4, 5), TIMBER, s * .7, 1.1, .3, HALF); drum(k, s * .95, 2.3, 2.3, .28, .6, true); drum(k, s * .95, 2.3, -2.3, .28, .6, true); } },
});
const ROLES = {
  1: ['Light its three stalls together', 'Its stalls send supplies to the street'],
  2: ['Its vats spill ink at you', 'Its vats burn the Blot near you'],
  3: ['A paper screen keeps making shades', 'Friendly shadows fight beside you'],
  4: ['Its Great Lantern is dark', 'You choose the street the companies take'],
  5: ['Kites drop ink from above', 'Its kites rain fire on the Blot near you'],
};
const WORTH = { 1: .3, 2: .3, 3: .3, 4: .25, 5: .3 };
const WORDS = { kind: 'float', march: ['The streets are yours', 'Bring the great lantern to the tower'], there: ['The lantern is at the tower', 'Hold them off while its light breaks the seal'], down: ['The seal burns away', 'Into the Snuffed Tower'], push: 'Bring the great lantern to the tower', hold: 'Hold the lantern at the tower', cart: 'Great lantern', sealed: ['The tower is sealed in the dark', 'The great lantern breaks it, or your own blows'], open: ['Light the lanterns around him', 'With all six burning he cannot hide'] };
const REACH = 13, SNUFF = 5;

export class City extends Field {
  stock() { return { pier: 1, lampOn: 21, lampOff: 21, standOn: 6, standOff: 6, stall: 3, vat: 3, screen: 1, tether: 3, great: 1, greatOff: 1, float: 1 }; }
  get role() { return ROLES; }
  get worth() { return WORTH; }
  get words() { return WORDS; }
  lay() {
    // Walking distance between wards, so the companies' carts and the autoplayer keep to the streets
    const n = BASES.length, D = this.D2 = BASES.map((a, i) => BASES.map((b, j) => i === j ? 0 : a.link.includes(j) ? away(a, b.x, b.z) : 1e6)); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) D[i][j] = Math.min(D[i][j], D[i][k] + D[k][j]);
    this.lamps = []; this.pools = [];
  }
  get streets() { return G.world.land.roads; }
  // ---------------------------------------------------------------- light
  // Which side of the page a spot is on: 1 in the light, -1 in the dark. Reads the very picture the frame is drawn with.
  dim = (x, z) => { const n = LIT.n, i = ((x / LIT.span + .5) * n) | 0, j = ((z / LIT.span + .5) * n) | 0; return LIT.a[j * n + i] > 14 ? 1 : -1; };
  lamp(o) { const l = { lit: false, r: 0, out: 0, reach: REACH, on: 'lampOn', off: 'lampOff', y: 3.25, ...o }; l.it = this.p[l.off].add({ x: l.hx ?? l.x, y: l.y, z: l.hz ?? l.z, ry: l.a || 0 }); l.tg = this.target({ x: l.x, z: l.z, r: 1, h: 4.4, quiet: true, take: (d, b) => { if (!l.lit) this.light(l, b.src === 'hero'); } }); if (l.arena) l.tg.on = false; this.lamps.push(l); return l; }
  swap(l, lit) { this.p[l.lit ? l.on : l.off].drop(l.it); l.lit = lit; l.it = this.p[lit ? l.on : l.off].add({ ...l.it, wob: 0 }) || l.it; }
  light(l, mine = true) {
    if (l.lit) return; this.swap(l, true); l.out = 0; l.tg.on = false; l.since = this.t; const x = l.x, z = l.z, H = G.hero;
    G.fx.ring(x, .15, z, l.reach, OURS, .7); G.fx.pillar(x, z, 2.4, 13, OURS, .6); G.fx.burst(x, l.y, z, FIRE, 22, 9, .7, .8); G.audio.boom(.5, x, z); G.audio.chime();
    const n = strike({ team: 0, src: mine ? 'hero' : 'unit', x, y: 0, z, yaw: 0, r: 8.5, arc: 3.2, dmg: 26 * Math.sqrt(H.dmg), kb: 9, up: 4, heavy: true, h: 5 });
    if (mine) { H.landed(n, false); H.gain(12); this.lit++; if (this.lit === 1) G.hud.banner('A lantern burns', 'In the light they are only ink. In the dark they are strong'); else if (!l.arena && this.lamps.filter(q => q.road === l.road).every(q => q.lit)) { G.morale = clamp(G.morale + 3, 5, 95); G.hud.note('The whole street is lit', 'The companies walk it gladly'); } }
    if (l.arena) for (const a of G.officers) if (a.alive && a.d.boss && away(a, x, z) < l.reach) { a.brk += 14; a.stagger?.('heavy', .9, { x, z }, 6); }
    if (l.arena && G.game.bossUp && this.lamps.every(q => !q.arena || q.lit)) { for (const q of this.lamps) if (q.arena) q.reach = 17; for (const a of G.officers) if (a.alive && a.d.boss) { a.brk += 30; a.stagger?.('heavy', 1.4, { x: a.x, z: a.z + .1 }, 0); } G.hud.banner('Nowhere left to hide', 'Every lantern burns. He is weak in the light'); } // all six: the light meets in the middle
  }
  douse(l, loud = true) { if (!l.lit) return; this.swap(l, false); l.out = 0; l.tg.on = true; if (l.arena) for (const q of this.lamps) if (q.arena) q.reach = 8.5; if (!this.tg.includes(l.tg)) this.tg.push(l.tg); G.fx.burst(l.x, l.y, l.z, 0x222222, 20, 5, 1.2, 1.1); G.fx.ring(l.x, .15, l.z, 7, CHOIR, .7); G.audio.hit(true, l.x, l.z); if (loud && this.t > (this.noteT || 0)) { this.noteT = this.t + 9; G.hud.note('A lantern is out', 'Snuffers are in the streets'); } }
  // A patch of light that fades: r metres for t seconds
  pool(x, z, r, t) { this.pools.push({ x, z, r: 0, R: r, t }); if (this.pools.length > 8) this.pools.shift(); }
  shine(dt) {
    const L = LIT.lamps, B = G.bases; L.length = 0; const k = 1 - Math.exp(-4 * dt);
    if (G.mode === 'title' || !this.live) { const H = G.hero; if (H) L.push({ x: H.x + 1.5, z: H.z + 1, r: G.mode === 'title' ? 8 : 24 }); L.push({ x: BASES[0].x, z: BASES[0].z, r: 17 }); this.paint(1); return; }
    for (const l of this.lamps) { l.r += ((l.lit ? l.reach * (l.out ? 1 - l.out / 2.5 * .55 : 1) : 0) - l.r) * k; if (l.r > .5) L.push(l); }
    this.wardR ||= []; for (const b of B) { const to = b.id === 6 ? 0 : b.owner ? 0 : b.r + 4; this.wardR[b.id] = (this.wardR[b.id] ?? to) + (to - (this.wardR[b.id] ?? to)) * k * .6; if (this.wardR[b.id] > .5) L.push({ x: b.x, z: b.z, r: this.wardR[b.id] }); }
    if (this.raised >= 1) { this.greatR = (this.greatR || 0) + (28 - (this.greatR || 0)) * k * .4; L.push({ x: BASES[4].x, z: BASES[4].z, r: this.greatR }); } else { this.greatR = 0; if (this.raised > .02) L.push({ x: BASES[4].x, z: BASES[4].z, r: this.raised * 11 }); }
    for (const s of this.stalls || []) if (s.lit > 0) L.push({ x: s.x, z: s.z, r: 5.5 * Math.min(1, s.lit / 3 + .3) });
    for (const c of this.carts) if (!c.team) L.push({ x: c.x, z: c.z, r: c.kind === 'float' ? 15 : 8 });
    for (let i = this.pools.length - 1; i >= 0; i--) { const p = this.pools[i]; p.t -= dt; p.r += ((p.t > .5 ? p.R : 0) - p.r) * k; if (p.t <= 0) this.pools.splice(i, 1); else L.push(p); } this.paint(dt);
  }
  // The picture is only repainted when a light has moved
  paint() { let h = 0; for (const l of LIT.lamps) h = (h * 31 + l.x * 7 + l.z * 13 + Math.round(l.r * 6) * 3) % 1e9; if (h !== this.hash) { this.hash = h; LIT.draw(); } }

  // ---------------------------------------------------------------- a new battle
  setup() {
    G.dim = this.dim; this.lit = 0; this.lamps = []; this.pools = []; this.wardR = null; this.raised = 0; this.snuffers = []; this.snuffT = 24; this.noteT = 0; this.kiteT = 5; this.spillT = 5; this.gift = 14; this.shadeT = 3; this.rainT = 4; this.wakes = 12; this.hash = -1;
    for (const s of G.world.land.spots) this.lamp({ x: s.x, z: s.z, a: s.a, road: s.road, hx: s.x + Math.sin(s.a) * 1.05, hz: s.z + Math.cos(s.a) * 1.05 });
    { const b = BASES[6]; for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, x = b.x + Math.sin(a) * 12.5, z = b.z + Math.cos(a) * 12.5; this.lamp({ x, z, road: -1, arena: true, reach: 8.5, on: 'standOn', off: 'standOff', y: 0 }); this.ob(x, z, .95, 3); } }
    { const s = this.inner[4][1]; this.post = this.p.post.add({ x: s.x, z: s.z, ry: Math.PI }); this.ob(s.x, s.z, .8, 3); }
    const g = G.world.great || BASES[4]; this.big = this.p.greatOff.add({ x: g.x, y: 3.4, z: g.z, ry: 0 });
    this.stalls = this.inner[1].map(s => { const o = { x: s.x, z: s.z, lit: 0, it: this.p.stall.add({ x: s.x, z: s.z, ry: s.a }) }; this.ob(s.x, s.z, 1.5, 3); o.tg = this.target({ x: s.x, z: s.z, r: 1.5, h: 3, quiet: true, take: () => this.kindle(o) }); return o; });
    this.vats = this.inner[2].map(s => { const o = { x: s.x, z: s.z }; this.ob(s.x, s.z, 1.3, 1.6); o.it = this.p.vat.add({ x: s.x, z: s.z, ry: s.a, wob: 0 }); o.tg = this.target({ x: s.x, z: s.z, r: 1.35, h: 2, hp: 170 * G.diff.hp, it: o.it, take: (d, b) => { if (o.tg.hp <= 0) this.tip(o, Math.atan2(o.x - b.x, o.z - b.z)); } }); return o; });
    { const s = this.inner[3][0]; this.screen = { x: s.x, z: s.z, it: this.p.screen.add({ x: s.x, z: s.z, ry: s.a, wob: 0 }) }; this.screen.ob = this.ob(s.x, s.z, 1.7, 4); this.screen.tg = this.target({ x: s.x, z: s.z, r: 2.4, h: 4, hp: 420 * G.diff.hp, it: this.screen.it, take: () => { if (this.screen.tg.hp <= 0) this.burn(); } }); }
    this.kites = this.inner[5].map(s => { const o = { x: s.x, z: s.z }; this.ob(s.x, s.z, .5, 2); o.it = this.p.tether.add({ x: s.x, z: s.z, ry: s.a, wob: 0 }); o.tg = this.target({ x: s.x, z: s.z, r: .8, h: 3, hp: 90 * G.diff.hp, it: o.it, take: () => { if (o.tg.hp <= 0) this.cut(o); } }); return o; });
    this.after(7, () => { if (!this.lit) G.hud.note('Light the street lanterns', 'Strike one, or press use beside it'); });
  }
  clear() { super.clear(); this.lamps = []; this.pools = []; this.stalls = []; this.snuffers = []; this.raised = 0; this.hash = -1; }

  // ---------------------------------------------------------------- the five wards
  // Paper Market: three stalls that must burn at the same time
  kindle(s) { if (s.lit > 0 || this.done1) return; const b = G.bases[1]; s.lit = 20; G.fx.pillar(s.x, s.z, 1.4, 9, OURS, .5); G.fx.burst(s.x, 1.4, s.z, FIRE, 18, 7, .7, .7); G.audio.chime(); const n = this.stalls.filter(q => q.lit > 0).length; if (!b.owner) return; if (n < 3) { G.hud.note(n === 1 ? 'One stall is lit' : 'Two stalls are lit', 'Light the others before it gutters out'); return; }
    this.done1 = true; b.floor = 0; for (const q of this.stalls) { q.lit = 1e9; this.after(.2 + rand(.5), () => this.blast(q.x, q.z, 7, 110)); } this.after(.8, () => { if (b.owner && !b.cap) b.def = Math.max(0, b.def - 35); }); G.hud.banner('The market is alight', 'Finish the garrison'); }
  market(b, dt) {
    if (!b.owner) this.done1 = true; else if (this.done1 && b.was0 === 0) { this.done1 = false; for (const s of this.stalls) s.lit = 0; } b.was0 = b.owner; let n = 0; for (const s of this.stalls) { if (!b.owner) s.lit = 1e9; if (s.lit > 0) { n++; if (!this.done1 && (s.lit -= dt) <= 0) { s.lit = 0; G.hud.note('A stall has gutted out', 'Light all three together'); } if (rand() < dt * 5) G.fx.burst(s.x, 1.6, s.z, FIRE, 2, 3, .6, .5); } }
    b.floor = b.owner && !this.done1 ? (3 - n) * 24 : 0; if (!b.owner && (this.gift -= dt) <= 0) { this.gift = 26; const H = G.hero, p = this.near(H.x + rand(-7, 7), H.z + rand(-7, 7), 1); if (H.alive && !this.evs.some(e => e.id === 'convoy')) { this.crate(p.x, p.z); G.hud.note('Supplies from the market', 'A crate, close by'); } }
  }
  // Dyers' Court: oil vats that spill a burning line the way they are knocked
  tip(o, a) { if (o.down) return; o.down = true; this.untarget(o.tg); o.it.rx = 1.35; o.it.ry = a; o.it.y = .5; const b = G.bases[2], H = G.hero; for (let d = 2; d < 13; d += 2.6) { const x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; this.after(d * .035, () => { G.fx.zone({ team: 0, src: 'hero', x, y: 0, z, yaw: 0, arc: 3.2, r: 2.6, l: 5, dmg: 10 * H.dmg, col: FIRE }); G.fx.burst(x, .4, z, FIRE, 9, 7, .6, .7); }); } const n = this.line(o.x, o.z, a, 13, 2.2, { team: 0, src: 'hero', dmg: 85 * Math.sqrt(H.dmg), kb: 6, up: 5, heavy: true, brk: 25 }); H.landed(n, false); this.pool(o.x + Math.sin(a) * 6, o.z + Math.cos(a) * 6, 8, 6); G.audio.boom(1, o.x, o.z); if (b.owner && !b.cap) b.def = Math.max(0, b.def - 14); const left = this.vats.filter(v => !v.down).length; if (b.owner) G.hud.note(left ? `${left === 1 ? 'One vat' : 'Two vats'} left` : 'The last vat is down', left ? 'It burns the way you knock it' : 'Finish the garrison'); }
  righted() { for (const o of this.vats) if (o.down) { o.down = false; o.it.rx = 0; o.it.y = 0; o.tg.hp = o.tg.max; o.tg.on = true; if (!this.tg.includes(o.tg)) this.tg.push(o.tg); } }
  dyers(b, dt) {
    const H = G.hero, left = this.vats.filter(v => !v.down), d = away(H, b.x, b.z); this.left2 = left.length; b.floor = b.owner ? left.length * 20 : 0; for (const o of this.vats) o.it.wob = Math.max(0, o.it.wob - dt);
    if ((this.spillT -= dt) > 0) return; if (b.owner) { this.spillT = G.diff.dmg < 1 ? 6.5 : 4.6; if (left.length && d < b.r + 4 && H.alive) { G.audio.tell(true); for (let i = 0; i < left.length; i++) { left[i].it.wob = .5; G.fx.mark({ team: 1, src: 'field', x: H.x + (i ? rand(-5, 5) : 0), y: 0, z: H.z + (i ? rand(-5, 5) : 0), yaw: 0, arc: 3.2, r: 2.7, l: 1.05 + i * .2, dmg: 22 * G.diff.dmg, col: 0xb070ff, unblock: true }); } } } else { this.spillT = 5.5; this.rain(3.4, 55); }
  }
  // A strike on a cluster of the Blot near the hero, from whichever ward sends it
  rain(r, dmg) { const H = G.hero, K = G.crowd, i = H.alive ? K.nearest(1, H.x, H.z, 17, i => hyp(K.x[i] - H.x, K.z[i] - H.z) > 4) : -1; if (i >= 0) this.fire(K.x[i], K.z[i], r, dmg); }
  // Shadow Theatre: a screen that makes soldiers until it burns
  burn() { const s = this.screen, b = G.bases[3]; if (s.down) return; s.down = true; this.untarget(s.tg); this.unob(s.ob); this.p.screen.drop(s.it); for (let i = 0; i < 5; i++) this.after(i * .12, () => { G.fx.pillar(s.x + rand(-2.5, 2.5), s.z + rand(-1, 1), 1.6, 12, FIRE, .7); G.fx.burst(s.x + rand(-2, 2), rand(1, 4), s.z, FIRE, 14, 9, .8, .8); }); this.blast(s.x, s.z, 8, 120); this.pool(s.x, s.z, 11, 10); if (b.owner && !b.cap) b.def = Math.max(0, b.def - 36); G.hud.banner('The screen burns', 'No more shades. Finish the garrison'); }
  theatre(b, dt) {
    const s = this.screen, H = G.hero, K = G.crowd, d = away(H, b.x, b.z); s.it.wob = Math.max(0, s.it.wob - dt); s.it.rx = Math.sin(G.time * 46) * s.it.wob * .12; b.floor = b.owner && !s.down ? 42 : 0; if ((this.shadeT -= dt) > 0) return;
    if (b.owner) { this.shadeT = 2.6; if (!s.down && d < b.r + 8 && K.count[1] < 430 && K.countNear(1, b.x, b.z, b.r) < 50) for (let i = 0; i < 2; i++) { const j = K.spawn(1, s.x + rand(-2, 2), s.z + rand(-1.5, 1.5), i ? 0 : 4, 3); if (j >= 0) G.fx.burst(s.x, 1.4, s.z, 0x111111, 8, 5, .6, .7); } }
    else { this.shadeT = 17; if (G.near > 7 && K.count[0] < 140) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, x = H.x + Math.sin(a) * 3, z = H.z + Math.cos(a) * 3; K.spawn(0, x, z, i ? 0 : 1, -1, this.closest(H).id || 1); G.fx.burst(x, 1, z, 0x222222, 8, 4, .7, .7); } G.hud.note('Shadows step off the wall', 'The theatre fights for you'); } }
  }
  closest(o) { return [...G.bases].sort((a, b) => away(o, a.x, a.z) - away(o, b.x, b.z))[0]; }
  // Lantern Square: stand in the middle and haul the Great Lantern up
  square(b, dt) {
    const H = G.hero, K = G.crowd, d = away(H, b.x, b.z), here = d < 9.5 && H.alive; this.holding = false;
    if (b.owner && this.raised < 1 && !b.cap) { if (here) { this.holding = true; const q = this.raised * 4 | 0; this.raised += dt / 15; if ((this.raised * 4 | 0) > q) G.audio.chime(); } else if (d > b.r + 6) this.raised = Math.max(0, this.raised - dt / 40); if (this.raised >= 1) this.hoist(b); } if (!b.owner && this.raised < 1) { this.raised = 1; this.lift(); }
    if (b.owner && this.raised >= 1 && this.lost4) { this.raised = 0; this.lost4 = false; this.lift(); } b.floor = b.owner && this.raised < 1 ? 55 : 0; const g = this.big; if (g) { g.y = damp(g.y, 3.4 + Math.min(1, this.raised) * 4.2, 3, dt); g.ry += dt * .15; }
    if ((this.wakes -= dt) <= 0) { this.wakes = b.owner ? 27 : 22; const T = b.owner, n = G.game.nextGoal(4, T); if (n >= 0 && K.count[T] < (T ? 390 : 150)) { const a = Math.atan2(BASES[n].x - b.x, BASES[n].z - b.z); for (let i = 0; i < (T ? 9 : 12); i++) K.spawn(T, b.x + Math.sin(a) * (b.r - 3 + i * .5) + rand(-2, 2), b.z + Math.cos(a) * (b.r - 3 + i * .5), i === 4 ? 1 : 0, -1, n); } }
  }
  lift() { const on = this.raised >= 1, o = this.big; if (!o) return; this.p.greatOff.drop(o); this.p.great.drop(o); this.big = this.p[on ? 'great' : 'greatOff'].add({ ...o }); }
  hoist(b) { this.raised = 1; this.lift(); this.greatR = 6; const K = G.crowd; G.hud.banner('The Great Lantern burns', 'The square is yours to finish'); G.audio.fanfare(true); G.shake = .7; G.fx.ring(b.x, .2, b.z, 26, OURS, 1.3); G.fx.pillar(b.x, b.z, 6, 34, OURS, 1.2); K.near(b.x, b.z, 22, i => { if (K.team[i] && !K.dead[i]) { K.st[i] = CRACK; K.t[i] = rand(5, 8); K.tok[i] = 0; } }); b.def = Math.max(0, b.def - 60); G.morale = clamp(G.morale + 5, 5, 95); }
  // Kite Yard: cut the lines and what they hold comes down
  cut(o) { if (o.down) return; o.down = true; this.untarget(o.tg); o.fall = .9; const K = G.crowd, b = G.bases[5]; G.audio.parry(); let bx0 = o.x, bz0 = o.z, bn = -1; for (let k = 0; k < 9; k++) { const a = k * .7, r = k ? 4.5 : 0, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r, n = K.countNear(1, x, z, 4.5); if (n > bn) { bn = n; bx0 = x; bz0 = z; } } o.tx = bx0; o.tz = bz0; this.fire(bx0, bz0, 5.6, 130, .9); this.after(.95, () => { this.pool(bx0, bz0, 9, 9); G.fx.zone({ team: 0, src: 'hero', x: bx0, y: 0, z: bz0, yaw: 0, arc: 3.2, r: 4.5, l: 5, dmg: 9 * G.hero.dmg, col: FIRE }); if (b.owner && !b.cap) b.def = Math.max(0, b.def - 18); }); const left = this.kites.filter(q => !q.down).length; if (b.owner) G.hud.note(left ? `${left === 1 ? 'One line' : 'Two lines'} to cut` : 'The sky is clear', left ? 'The lantern falls on them' : 'Finish the garrison'); }
  yard(b, dt) {
    const H = G.hero, left = this.kites.filter(q => !q.down).length; this.left5 = left; b.floor = b.owner ? left * 22 : 0; for (const o of this.kites) { o.it.wob = Math.max(0, o.it.wob - dt); if (o.fall > 0) { o.fall -= dt; const u = 1 - Math.max(0, o.fall / .9); o.it.y = -13 * u * u; o.it.x = o.x + (o.tx - o.x) * u; o.it.z = o.z + (o.tz - o.z) * u; } o.it.rz = o.down ? 0 : Math.sin(G.time * .9 + o.x) * .025; }
    if ((this.kiteT -= dt) > 0) return; if (b.owner) { this.kiteT = G.diff.dmg < 1 ? 6 : 4.4; if (left && away(H, b.x, b.z) < b.r + 10 && H.alive) { G.audio.tell(true); const v = H.yaw; for (let i = 0; i < left + 1; i++) G.fx.mark({ team: 1, src: 'field', x: H.x + Math.sin(v) * i * 4.2, y: 0, z: H.z + Math.cos(v) * i * 4.2, yaw: 0, arc: 3.2, r: 2.5, l: .95 + i * .22, dmg: 22 * G.diff.dmg, col: 0xb070ff, unblock: true }); } } else { this.kiteT = 5; this.rain(3.8, 65); }
  }
  hoistKites() { for (const o of this.kites) if (o.down) { o.down = false; o.fall = 0; o.it.y = 0; o.it.x = o.x; o.it.z = o.z; o.tg.hp = o.tg.max; o.tg.on = true; if (!this.tg.includes(o.tg)) this.tg.push(o.tg); } }
  passed(b, T) {
    if (!T) { if (b.id === 2) for (const o of this.vats) o.it.wob = 0; return; } if (b.id === 2) this.righted(); if (b.id === 4) this.lost4 = true; if (b.id === 5) this.hoistKites();
    if (b.id === 3 && this.screen.down) { const s = this.screen; s.down = false; s.it = this.p.screen.add({ ...s.it, wob: 0 }) || s.it; s.ob = this.ob(s.x, s.z, 1.7, 4); s.tg.hp = s.tg.max; s.tg.on = true; this.tg.push(s.tg); }
  }

  // ---------------------------------------------------------------- snuffers: tall hats and long poles, sent to put the lights out
  roadTo(from, l) { // along the streets from a ward to a lantern
    const r = this.streets[l.road], ids = [r.a, r.b].map(e => this.routeIds(from, e) || (from === e ? [from] : null)).filter(Boolean).sort((a, b) => a.length - b.length)[0]; if (!ids) return null; const last = ids[ids.length - 1], first = ids[1] ?? (last === r.a ? r.b : r.a), u = (l.x - r.x) * r.ux + (l.z - r.z) * r.uz, at = { x: r.x + r.ux * u, z: r.z + r.uz * u }; return [...this.path([...ids, last === r.a ? r.b : r.a], this.edge(from, first, 2), at), { x: l.x, z: l.z }];
  }
  snuff(dt) {
    const K = G.crowd, H = G.hero; if ((this.snuffT -= dt) <= 0) { this.snuffT = G.diff.dmg < 1 ? 17 : 12; const lit = this.lamps.filter(l => l.lit && !l.arena && this.t - l.since > 14 && !this.snuffers.some(s => s.l === l)), from = G.bases.filter(b => b.owner && b.id !== 6); if (lit.length && from.length && this.snuffers.length < 4 && G.game.locked && K.count[1] < 440) { const l = pick(lit), b = from.sort((a, c) => away(l, a.x, a.z) - away(l, c.x, c.z))[0], P = this.roadTo(b.id, l); if (P) { for (let k = 0; k < 2; k++) { const i = K.spawn(1, P[0].x + k * 1.2, P[0].z + k, SNUFF, -1, -1); if (i >= 0) this.snuffers.push({ i, l, P, n: 1, k }); } if (!this.told) { this.told = true; G.hud.banner('Snuffers in the streets', 'They put your lanterns out. Cut them down on the way'); G.audio.tell(true); } } } }
    for (const l of this.lamps) l.busy = false; for (let q = this.snuffers.length - 1; q >= 0; q--) { const s = this.snuffers[q], i = s.i; if (!K.on[i] || K.dead[i] || K.kind[i] !== SNUFF || !K.team[i]) { this.snuffers.splice(q, 1); continue; } if (!s.l.lit) { this.snuffers.splice(q, 1); K.dest[i] = Math.max(0, G.game.nextGoal(this.closest({ x: K.x[i], z: K.z[i] }).id, 1)); continue; }
      if (K.st[i] !== ACT) continue; const h = hyp(H.x - K.x[i], H.z - K.z[i]); if (h < 6 && H.alive) continue; // the hero is upon them: they turn and fight
      const near = hyp(s.l.x - K.x[i], s.l.z - K.z[i]); K.tgt[i] = -1; K.think[i] = 1; K.dest[i] = -1; if (near < 2.6) { s.l.busy = true; s.l.out += dt * (this.snuffers.filter(o => o.l === s.l).length > 1 ? .7 : 1); K.yaw[i] = Math.atan2(s.l.x - K.x[i], s.l.z - K.z[i]); K.mv[i] = 0; if (rand() < dt * 8) G.fx.burst(s.l.x, 3, s.l.z, 0x222222, 2, 2, .8, .7); if (s.l.out >= 2.5) this.douse(s.l); continue; }
      const g = s.P[s.n] || s.l, dx = g.x - K.x[i], dz = g.z - K.z[i], d = hyp(dx, dz) || 1, v = h > 45 ? 6.2 : 4.4; K.x[i] += dx / d * v * dt; K.z[i] += dz / d * v * dt; K.yaw[i] = dampAng(K.yaw[i], Math.atan2(dx, dz), 9, dt); K.mv[i] = 1; if (d < 1.8 && s.n < s.P.length) s.n++; }
    for (const l of this.lamps) if (!l.busy && l.out) l.out = Math.max(0, l.out - dt);
  }
  // Soldiers who have been pushed into the blocks are set back on the street, out of the hero's sight
  sweep() {
    const K = G.crowd, H = G.hero, R = this.streets, cam = G.camera.position; for (let i = 0; i < K.on.length; i++) { if (!K.on[i] || K.dead[i] || K.home[i] >= 0 || K.st[i] !== ACT) continue; const x = K.x[i], z = K.z[i]; if (hyp(H.x - x, H.z - z) < 24 || hyp(cam.x - x, cam.z - z) < 24) continue; const p = this.onto(x, z); if (p.d < 8.5 || BASES.some(b => away(b, x, z) < b.r + 5)) continue; K.x[i] = p.x + rand(-1.5, 1.5); K.z[i] = p.z + rand(-1.5, 1.5); }
    for (const a of G.officers) { if (!a.alive || a.d.boss) continue; const b = G.bases.find(b => away(b, a.x, a.z) < b.r + 8); if (b && a.home < 0 && a.dest >= 0 && a.dest !== b.id && !b.link.includes(a.dest)) { const h = this.hop(b.id, a.dest); if (h >= 0) a.dest = h; } if (b || hyp(H.x - a.x, H.z - a.z) < 24) continue; const p = this.onto(a.x, a.z); if (p.d > 8.5) { a.x = p.x; a.z = p.z; } }
    // The companies light what they pass, if nobody stops them
    for (const l of this.lamps) if (!l.lit && !l.arena && rand() < .05 && away(H, l.x, l.z) > 18 && K.countNear(0, l.x, l.z, 8) > 5 && K.countNear(1, l.x, l.z, 9) < 3) this.light(l, false);
  }
  onto(x, z) { let b = { d: 1e9 }; for (const r of this.streets) { const u = clamp((x - r.x) * r.ux + (z - r.z) * r.uz, 0, r.n), X = r.x + r.ux * u, Z = r.z + r.uz * u, d = hyp(x - X, z - Z); if (d < b.d) b = { d, x: X, z: Z, r, u }; } return b; }

  // ---------------------------------------------------------------- carts keep to the streets and go round each ward outside its wall
  path(ids, from, to) { const P = [from]; for (let i = 1; i < ids.length - 1; i++) { const b = BASES[ids[i]], R = b.r + 4.6, p = BASES[ids[i - 1]], q = BASES[ids[i + 1]]; let a = Math.atan2(p.x - b.x, p.z - b.z); const e = Math.atan2(q.x - b.x, q.z - b.z), s = Math.atan2(Math.sin(e - a), Math.cos(e - a)), n = Math.max(1, Math.ceil(Math.abs(s) / .5)); for (let k = 0; k <= n; k++) { const v = a + s * k / n; P.push({ x: b.x + Math.sin(v) * R, z: b.z + Math.cos(v) * R }); } } P.push(to); return P; }
  cycleRoad() { super.cycleRoad(); this.sweep(); }

  // ---------------------------------------------------------------- one step
  wards(B, dt) {
    this.market(B[1], dt); this.dyers(B[2], dt); this.theatre(B[3], dt); this.square(B[4], dt); this.yard(B[5], dt); this.snuff(dt); if (this.tick1) this.sweep();
    if (G.game.bossUp && !this.open6) { this.open6 = true; for (const l of this.lamps) if (l.arena) l.tg.on = true; this.after(1.2, () => { for (const l of this.lamps) if (l.arena && l.lit) this.douse(l, false); }); } if (!G.game.bossUp) this.open6 = false;
  }
  // The Lamplighter's own trick: put out the arena lantern nearest to him, or all of them
  dark(o, all) { const L = this.lamps.filter(l => l.arena && l.lit).sort((a, b) => away(o, a.x, a.z) - away(o, b.x, b.z)); for (const l of all ? L : L.slice(0, 2)) this.douse(l, false); return L.length; }
  uses(t) { for (const l of this.lamps) if (!l.lit && l.tg.on) t(l.x, l.z, 'Light the lantern', () => this.light(l)); if (G.bases[1].owner && !G.bases[1].cap) for (const s of this.stalls) if (s.lit <= 0) t(s.x, s.z, 'Light the stall', () => this.kindle(s)); }
  kept(b) { return [ROLES[b.id][1], b.id === 4 ? 'Use the signal post to turn the march' : '']; }
  task(b) {
    if (b.id === 1) return this.done1 ? ['The market is alight', 'Break the garrison'] : [`Light all three stalls: ${this.stalls.filter(s => s.lit > 0).length} of 3`, 'Each burns for twenty seconds']; if (b.id === 2) return this.left2 ? [`Knock over the vats: ${this.left2} left`, 'The fire runs the way you strike'] : ['The vats are empty', 'Break the garrison'];
    if (b.id === 3) return this.screen.down ? ['The screen is ash', 'Break the garrison'] : ['Burn the paper screen', 'It makes shades as long as it stands']; if (b.id === 4) return this.raised >= 1 ? ['The Great Lantern burns', 'Break the garrison'] : [`Raise the Great Lantern: ${Math.floor(this.raised * 100)}%`, this.holding ? 'Hold the middle' : 'Stand in the middle of the square'];
    return this.left5 ? [`Cut the kite lines: ${this.left5} left`, 'Keep moving. The ink falls ahead of you'] : ['The sky is clear', 'Break the garrison'];
  }

  // ---------------------------------------------------------------- autoplay keeps to the streets
  advice(goal, d, first, H) {
    if (goal.cap) return null; if (goal.id === 1 && !this.done1 && d < goal.r + 2) return first(this.stalls.filter(s => s.lit <= 0), 3.4); if (goal.id === 2 && this.left2 && d < goal.r + 2) return first(this.vats.filter(v => !v.down), 3.2); if (goal.id === 3 && !this.screen.down && d < goal.r + 2) return { x: this.screen.x, z: this.screen.z, hit: 4 };
    if (goal.id === 4 && this.raised < 1 && d < goal.r + 2) return d > 8 ? { x: goal.x + 2, z: goal.z + 2 } : null; if (goal.id === 5 && this.left5 && d < goal.r + 2) return first(this.kites.filter(k => !k.down), 3); return null;
  }
  guide(H, goal, foe) {
    if (!this.live || !H.alive || (foe && foe[1] < 7)) return null; const g = super.guide(H, goal, foe), home = this.back && G.bases[0]; let T = g || (home ? null : goal);
    const lamp = this.lamps.filter(l => !l.lit && l.tg.on).map(l => [l, away(H, l.x, l.z)]).sort((a, b) => a[1] - b[1])[0]; if (lamp && lamp[1] < (lamp[0].arena ? 9 : 11)) return { x: lamp[0].x, z: lamp[0].z, hit: 3.2 }; if (!T || (foe && foe[1] < 16)) return g; if (away(H, T.x, T.z) < 14) return g; const w = this.steer(H, T); return w ? { ...w, hit: 0 } : g;
  }
  steer(H, T) {
    const a = this.onto(H.x, H.z), t = this.onto(T.x, T.z), bT = BASES.findIndex(b => away(b, T.x, T.z) < b.r + 5), bH = BASES.findIndex(b => away(b, H.x, H.z) < b.r + 3), D = this.D2, end = (r, k) => k ? r.b : r.a, cost = id => bT >= 0 ? D[id][bT] : Math.min(D[id][t.r.a] + t.u, D[id][t.r.b] + t.r.n - t.u);
    if (bH >= 0) { if (bH === bT) return null; let best = null, bc = 1e9; for (const r of this.streets) { if (r.a !== bH && r.b !== bH) continue; const o = r.a === bH ? r.b : r.a, same = bT < 0 && t.r === r, c = same ? 0 : r.n + cost(o); if (c < bc) { bc = c; best = r; } } const u = best.a === bH ? BASES[bH].r + 6 : best.n - BASES[bH].r - 6; return { x: best.x + best.ux * u, z: best.z + best.uz * u }; }
    if (a.d > 7) return { x: a.x, z: a.z }; if (bT < 0 && t.r === a.r) return { x: T.x, z: T.z }; const ca = a.u + cost(a.r.a), cb = a.r.n - a.u + cost(a.r.b), s = ca < cb ? -1 : 1, u = clamp(a.u + s * 10, 0, a.r.n); return { x: a.r.x + a.r.ux * u, z: a.r.z + a.r.uz * u };
  }

  // ---------------------------------------------------------------- drawing
  draw() { const n = G.time - (this.drawT ?? G.time); this.drawT = G.time; this.shine(clamp(n, 0, .1)); super.draw(); }
  show(t, H) { const b = BASES[4]; if (G.bases[4]?.owner && away(H, b.x, b.z) < 34 && !G.bases[4].cap && this.raised < 1) { const s = this.spots[1]; s.visible = true; s.position.x = b.x; s.position.z = b.z; s.scale.setScalar(9.5); s.material.color.copy(ink(this.holding ? OURS : CHOIR)); s.material.opacity = this.holding ? .7 + Math.sin(t * 6) * .2 : .5; } for (const l of this.lamps) if (l.lit && !l.arena) { l.it.rz = Math.sin(t * 1.3 + l.x) * .05; if (away(H, l.x, l.z) < 30 && rand() < .02) G.fx.burst(l.x, 3.4, l.z, FIRE, 1, 2, 1.1, .4); } }
  points(mark, near) {
    const B = G.bases, on = id => B[id].owner && !B[id].cap; if (on(1) && !this.done1) for (const s of this.stalls) if (near(s, 26)) mark(s.x, 3.9, s.z, s.lit > 0 ? OURS : ROSE, '', s.lit > 0 ? s.lit / 20 : undefined); if (on(2)) for (const v of this.vats) if (!v.down && near(v, 24)) mark(v.x, 3, v.z, OURS, '', v.tg.hp / v.tg.max); if (on(3) && !this.screen.down && near(this.screen, 26)) mark(this.screen.x, 5.2, this.screen.z, OURS, '', this.screen.tg.hp / this.screen.tg.max);
    if (on(4) && this.raised < 1 && near(BASES[4], 26)) mark(BASES[4].x, 11, BASES[4].z, OURS, '', this.raised); if (on(5)) for (const k of this.kites) if (!k.down && near(k, 24)) mark(k.x, 3.4, k.z, OURS, '', k.tg.hp / k.tg.max); for (const l of this.lamps) if (!l.lit && l.tg.on && near(l, 20)) mark(l.x, 5.4, l.z, OURS, '');
  }
  signs(icon) { const seen = new Set(); for (const s of this.snuffers) if (!seen.has(s.l)) { seen.add(s.l); icon(s.l.x, s.l.z, 'event', ROSE); } }
}
