// Weapons and upgrades kept between battles: what a battle pays, what each piece does in play, and the Armoury screen.
// Everything in play hangs off general events on the hero (a move begins, a blow lands, a foe falls), so no trait knows any string by name.
import { G, DIFFS, clamp, rand } from './state.js';
import { save } from './save.js';
import { strike } from './combat.js';
import { rearm } from './rig.js';
import { CHARS } from './hero.js';
const pc = x => Math.round(x * 100) + '%', dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// ---------------------------------------------------------------- what can be owned
// Hooks, all optional: start(g) as a battle opens, power(g) and reach(g) multipliers, shape(g, v, key) before a move begins, swing(g, v) its last strike goes out, launch(g) a launcher landed,
// finish(g, v) a string's closing blow landed, hit(g, n) any blow landed, kill(g, x, z) a foe struck out, guard(g) perfect guard, dodge(g) clean dodge, sunder(g), tick(g, dt). g.k is 1, or 1.35 once the weapon is forged twice.
export const WEAPONS = {
  tide: { who: 'sael', name: 'Tidecutters', kind: 'crescent', trait: 'Plain steel', text: () => 'No trick to them. They hit hardest on their own and have room for two seals.' },
  slack: { who: 'sael', name: 'Slack Water', kind: 'moon', hot: 0xbfe6ff, from: 'quill', trait: 'Hanging', text: k => `Foes you launch hang in the air, and blows you strike off the ground land ${pc(.25 * k)} harder.`, power: g => g.h.y > .3 ? 1 + .25 * g.k : 1, tick: g => { g.hang = Math.max(g.hang, .5); } },
  ebb: { who: 'sael', name: 'The Long Ebb', kind: 'long', hot: 0x6fa8ff, from: 'ilthe', trait: 'Gathering', text: k => `The longer your hit chain, the harder you strike: up to ${pc(.22 * k)} more at 160 hits. Being struck empties it.`, power: g => 1 + .22 * g.k * Math.min(1, g.h.hits / 160) },
  gulls: { who: 'sael', name: 'Paper Gulls', kind: 'gull', hot: 0xfff0c0, from: 'osric', trait: 'Passing', text: k => `Your dash cuts everything it passes through${k > 1 ? ', and cuts deeper' : ''}.`, tick(g, dt) { const h = g.h; if (h.st !== 'dash') { g.cut = 0; return; } if ((g.cut = (g.cut || 0) - dt) <= 0) { g.cut = .07; g.blow(h.x, h.z, 2.3, 11 * g.k, { kb: 2 }); } } },
  anchor: { who: 'brannoch', name: 'Anchor-glaive', kind: 'glaive', trait: 'Plain steel', text: () => 'No trick to it. It hits hardest on its own and has room for two seals.' },
  bell: { who: 'brannoch', name: 'The Drowned Bell', kind: 'bell', hot: 0x7dffc0, from: 'vesk', trait: 'Tolling', text: k => `A string's closing blow, and any heavy from the third press on, tolls again a moment later${k > 1 ? ', louder' : ''}.`, finish(g, v) { const h = g.h, r = 5, f = clamp(v.r * .5, 0, 3.5), x = h.x + Math.sin(h.yaw) * f, z = h.z + Math.cos(h.yaw) * f; g.after(.32, () => { g.blow(x, z, r, 17 * g.k, { heavy: true, kb: 7, up: 4 }); G.fx.ring(x, .2, z, r + .6, 0x7dffc0, .5); G.audio.boom(.6, x, z); }); } },
  rudder: { who: 'brannoch', name: 'Storm Rudder', kind: 'rudder', hot: 0xffc070, from: 'ilthe', trait: 'Bracing', text: k => `Strings begun with guard held reach ${pc(.4)} wider, hit ${pc(.3 * k)} harder and shrug off light blows. Blocking costs no health.`, brace: true, power: g => g.key[0] === 'G' ? 1 + .3 * g.k : 1, reach: g => g.key[0] === 'G' ? 1.4 : 1, shape(g, v, key) { if (key[0] === 'G') v.armor = true; } },
  salt: { who: 'brannoch', name: 'Wavebreaker', kind: 'harpoon', hot: 0xff9fd0, from: 'osric', trait: 'Splitting', text: k => `Sundering a cracked foe splits everyone around it: the weak are struck out and most others crack${k > 1 ? '. It splits deeper' : ''}.`, sunder(g) { const h = g.h; g.blow(h.x, h.z, 6.5, 17 * g.k, { heavy: true, kb: 3 }); G.fx.ring(h.x, .6, h.z, 7, 0xff9fd0, .45); } },
  wick: { who: 'ione', name: 'Lantern flail', kind: 'flail', trait: 'Plain steel', text: () => 'No trick to it. It hits hardest on its own and has room for two seals.' },
  match: { who: 'ione', name: 'The Slow Match', kind: 'brazier', hot: 0xff5a22, from: 'vesk', trait: 'Smouldering', text: k => `Every ${k > 1 ? 'fourth' : 'fifth'} foe you strike out leaves burning ground where it stood.`, kill(g, x, z) { g.n = (g.n || 0) + 1; if (g.n >= (g.k > 1 ? 4 : 5) && G.fx.zones.length < 12) { g.n = 0; G.fx.zone({ ...g.h.pose, x, z, y: 0, r: 2.6, l: 3, dmg: 7 * g.h.dmg, col: 0xff5a22 }); } } },
  star: { who: 'ione', name: 'Fallen Star', kind: 'star', hot: 0x9fd0ff, from: 'quill', trait: 'Calling', text: k => `Every 20 hits, light falls on the ${k > 1 ? 'three' : 'two'} nearest foes, officers first.`, hit(g, n) { g.n = (g.n || 0) + n; if (g.n < 20) return; g.n %= 20; for (const [x, z] of g.nearest(g.k > 1 ? 3 : 2, 10)) { g.blow(x, z, 1.9, 11, { heavy: true, kb: 3 }); G.fx.pillar(x, z, .9, 9, 0x9fd0ff, .4); } } },
  shears: { who: 'sael', name: 'Night Shears', kind: 'shears', hot: 0xfff0d0, from: 'moth', trait: 'Snipping', text: k => `Every ${k > 1 ? 9 : 12}th hit shuts them: a long cut crosses the line in front.`, hit(g, n) { g.n = (g.n || 0) + n; const m = g.k > 1 ? 9 : 12; if (g.n < m) return; g.n %= m; const h = g.h; for (const [s, t] of [[-.5, 0], [.5, .09]]) g.after(t, () => { for (let d = 1.6; d < 6; d += 1.5) g.blow(h.x + Math.sin(h.yaw + s * (1 - d / 6)) * d, h.z + Math.cos(h.yaw + s * (1 - d / 6)) * d, 1.3, 9 * g.k, { heavy: true, kb: 3, up: 3 }); G.fx.ring(h.x + Math.sin(h.yaw) * 3, 1.1, h.z + Math.cos(h.yaw) * 3, 3, 0xfff0d0, .25, true); }); G.audio.parry(); } },
  lamppost: { who: 'brannoch', name: 'The Lamp Post', kind: 'lamppost', hot: 0xffc46a, from: 'tallow', trait: 'Shining', text: k => `A string's closing blow leaves a pool of lamplight that burns the Blot for ${k > 1 ? 6 : 4} seconds.`, finish(g, v) { const h = g.h, f = clamp((v.r || 4) * .6, 0, 4), x = h.x + Math.sin(h.yaw) * f, z = h.z + Math.cos(h.yaw) * f, l = g.k > 1 ? 6 : 4; G.fx.zone({ ...h.pose, team: 0, src: 'hero', x, y: 0, z, yaw: 0, arc: 3.2, r: 3.4, l, dmg: 5 * g.k * h.dmg, col: 0xffc46a }); G.fx.ring(x, .12, z, 3.6, 0xffc46a, .6); G.field.pool?.(x, z, 6.5, l); } },
  papermoon: { who: 'ione', name: 'Paper Moon', kind: 'papermoon', hot: 0xfff6dc, from: 'hask', trait: 'Rising', text: k => `Throwing a foe into the air sends up a paper moon. It comes down a moment later and bursts${k > 1 ? ' wide' : ''}.`, launch(g) { if ((g.moon || 0) > G.time) return; g.moon = G.time + .5; const h = g.h, x = h.x + Math.sin(h.yaw) * 2.6, z = h.z + Math.cos(h.yaw) * 2.6; G.fx.pillar(x, z, .8, 12, 0xfff6dc, .5); g.after(.95, () => { const [p] = g.nearest(1, 9), X = p ? p[0] : x, Z = p ? p[1] : z, r = g.k > 1 ? 4.6 : 3.6; g.blow(X, Z, r, 22 * g.k, { heavy: true, kb: 6, up: 5 }); G.fx.ring(X, .2, Z, r + .6, 0xfff6dc, .5); G.fx.burst(X, 1.4, Z, 0xfff6dc, 18, 10, .6, .6); G.audio.boom(.6, X, Z); }); } },
  sisters: { who: 'ione', name: 'Three Sisters', kind: 'sisters', hot: 0x8affa8, from: 'osric', trait: 'Kindling', text: k => `A perfect guard or clean dodge lights them for ${Math.round(6 * k)} seconds. While lit, every swing throws a wave of fire.`, guard(g) { g.lit = Math.round(6 * g.k); G.fx.ring(g.h.x, 1, g.h.z, 3.4, 0x8affa8, .5); }, dodge(g) { this.guard(g); }, tick(g, dt) { g.lit = Math.max(0, (g.lit || 0) - dt); }, swing(g) { if (!g.lit) return; const h = g.h; G.fx.wave({ ...h.pose, x: h.x + Math.sin(h.yaw) * 1.5, z: h.z + Math.cos(h.yaw) * 1.5, y: 0, dmg: 13 * h.dmg, r: 1.9, sp: 20, l: .42, kb: 3, col: 0x8affa8 }); } },
};
const START = { sael: 'tide', brannoch: 'anchor', ione: 'wick' }, plain = id => START[WEAPONS[id].who] === id;
export const SPLINTERS = {
  keen: { name: 'Keen', text: 'Heavy blows land 8% harder', power: g => g.heavy ? 1.08 : 1 },
  quick: { name: 'Quick', text: 'Swings are 5% faster', shape: (g, v) => { v.dur *= .95; } },
  long: { name: 'Long', text: 'Swings reach 10% further', reach: () => 1.1 },
  thirst: { name: 'Thirsting', text: 'Each foe struck out heals a little', kill: g => { const h = g.h; if (h.alive) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * .004); } },
  ram: { name: 'Ramming', text: "Officers' guards break faster", shape: (g, v) => { v.brk = (v.brk || 0) + (v.heavy ? 4 : 1.2); } },
  storm: { name: 'Storm', text: 'Perfect guards and clean dodges give 12 more Tempest', guard: g => g.h.gain(12), dodge: g => g.h.gain(12) },
};
const health = (g, k) => { const h = g.h, d = h.maxHp * k; h.maxHp += d; h.hp += d; };
export const NODES = {
  hide: { col: 0, cost: 40, name: 'Oiled leather', text: '6% more health', start: g => health(g, .06) },
  grip: { col: 0, cost: 100, name: 'Steady grip', text: 'Perfect guards are a third easier to time' },
  blood: { col: 0, cost: 160, name: 'Thick blood', text: 'Another 6% health', start: g => health(g, .06) },
  wind: { col: 0, cost: 300, name: 'Second wind', text: 'Once a battle, a fatal blow leaves you standing with a third of your health' },
  step: { col: 1, cost: 50, name: 'Second step', text: 'Dash again during a dash to turn it a new way' },
  rise: { col: 1, cost: 140, name: 'Rising hand', text: 'After a launcher, foes hang longer and your blows in the air land 30% harder', power: g => g.rise > 0 && g.h.y > .3 ? 1.3 : 1, tick: (g, dt) => { g.rise = Math.max(0, (g.rise || 0) - dt); if (g.rise) g.hang = Math.max(g.hang, .35); }, launch: g => { g.rise = 2.4; } },
  air: { col: 1, cost: 240, name: 'Air step', text: 'Jump once more in mid-air' },
  kindle: { col: 2, cost: 50, name: 'Kindled', text: 'Begin each battle with 40% of the Tempest gauge', start: g => { g.h.gauge = 40; } },
  choice: { col: 2, cost: 160, name: 'Open hand', text: 'The first stronghold you take offers a second choice' },
  season: { col: 2, cost: 200, name: 'Old campaigner', text: 'Begin each battle at level 2', start: g => { const h = g.h; h.lvl++; h.maxHp += 22; h.hp += 22; } },
};
const COLS = ['Endure', 'Move', 'Command'], FORGE = [70, 190, 330], SPLINT = 90, BUY = 260, LV = .03, OTHER = .97; // OTHER: a weapon with a trait is a little lighter than plain steel
const before = id => { const L = Object.keys(NODES).filter(n => NODES[n].col === NODES[id].col), i = L.indexOf(id); return i ? L[i - 1] : null; }, room = (id, lv) => plain(id) ? Math.min(2, lv) : lv > 0 ? 1 : 0;
const force = (id, lv) => (plain(id) ? 1 : OTHER) * (1 + LV * lv);
// ---------------------------------------------------------------- saved state, never trusted
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, int = (v, hi = 1e6) => clamp(Math.floor(Number.isFinite(v) ? v : 0), 0, hi), known = (v, T) => [...new Set(Array.isArray(v) ? v : [])].filter(k => typeof k === 'string' && Object.hasOwn(T, k));
function tidy(d) {
  const a = obj(d.armory), had = obj(a.own), w = obj(a.worn), own = {}, worn = {}, splinters = known(a.splinters, SPLINTERS);
  for (const id in WEAPONS) if (plain(id) || (Object.hasOwn(had, id) && had[id])) { const o = obj(Object.hasOwn(had, id) ? had[id] : 0), lv = int(o.lv, 3); own[id] = { lv, set: known(o.set, SPLINTERS).filter(s => splinters.includes(s)).slice(0, room(id, lv)) }; }
  for (const c in START) worn[c] = typeof w[c] === 'string' && Object.hasOwn(own, w[c]) && WEAPONS[w[c]].who === c ? w[c] : START[c];
  d.armory = { own, worn, splinters, nodes: known(a.nodes, NODES), luck: int(a.luck, 9), battles: int(a.battles) }; d.salt = int(d.salt); d.earned = int(d.earned, 1e9); return d.armory;
}
const mine = () => save.data.armory?.own ? save.data.armory : tidy(save.data);
const write = fn => save.write(d => fn(tidy(d), d));
const spend = (cost, fn) => { mine(); if (save.data.salt < cost) { say(`You need ${cost - save.data.salt} more cinnabar`); return false; } write((a, d) => { d.salt -= cost; fn(a); }); G.audio.chime(); return true; };
// ---------------------------------------------------------------- in play
let run = null, trial = null, env = null;
// A closing blow: the last move of a string, or any heavy from the third press on.
const closes = (h, v, g) => { const k = (v.key || '').replace('full', 'F').replace(/^G/, ''), S = h.y > .3 ? h.c.moves.air : h.c.moves.ground; return k.length > 2 && (g.heavy || !(S[v.key + 'L'] || S[v.key + 'H'])); };
// Called once for each new hero. Puts the chosen weapon in hand and listens to that hero's own methods.
function equip(h) {
  const a = mine(), yard = !!G.game?.yard; if (!yard) trial = null; const id = trial && WEAPONS[trial].who === h.id ? trial : a.worn[h.id], W = WEAPONS[id], own = a.own[id] || { lv: 0, set: [] };
  run = { bases: 0, named: 0, boss: 0, cantors: 0, found: [], paid: yard }; look(h, id);
  const g = h.gear = { h, id, lv: own.lv, k: own.lv > 1 ? 1.35 : 1, hang: 0, key: '', heavy: false, steps: 1, stepT: 0, jumps: 1, wait: [], blow(x, z, r, dmg, o) { const n = strike({ ...h.pose, x, z, y: h.y > .3 ? h.y : 0, r, arc: 3.2, dmg: dmg * h.dmg, kb: 4, ...o }); P.landed.call(h, n, false); return n; }, after(t, fn) { g.wait.push({ t, fn }); }, nearest(n, r) { const L = G.officers.filter(o => o.team && o.alive && dist(o, h) < r).map(o => [o.x, o.z, 0]), C = G.crowd; C.near(h.x, h.z, r, (i, d) => { if (C.team[i] && !C.dead[i]) L.push([C.x[i], C.z[i], 1 + d]); }); return L.sort((p, q) => p[2] - q[2]).slice(0, n); } };
  const P = Object.getPrototypeOf(h), node = new Set(a.nodes), T = [W, ...own.set.map(s => SPLINTERS[s]), ...a.nodes.map(n => NODES[n])], on = {}; for (const k of ['start', 'power', 'reach', 'shape', 'swing', 'launch', 'finish', 'hit', 'kill', 'guard', 'dodge', 'sunder', 'tick']) on[k] = T.filter(t => t[k]); const all = (k, ...x) => { for (const t of on[k]) t[k](g, ...x); }; g.all = all;
  const base = force(id, own.lv), was = Object.getOwnPropertyDescriptor(P, 'dmg').get; Object.defineProperty(h, 'dmg', { configurable: true, get() { let k = base; for (const t of on.power) k *= t.power(g); return was.call(h) * k; } });
  let reach = h.b.reach; Object.defineProperty(h.b, 'reach', { configurable: true, enumerable: true, get() { let k = reach; for (const t of on.reach) k *= t.reach(g); return k; }, set(v) { reach = v; } }); // sits beneath the battle's own upgrades
  h.begin = (mv, key = '') => { const v = { ...mv }; g.key = key; g.heavy = !!v.heavy; all('shape', v, key); P.begin.call(h, v, key); };
  h.landed = (n, stop, heavy) => { P.landed.call(h, n, stop, heavy); if (n) all('hit', n); };
  h.raise = () => { P.raise.call(h); if (node.has('grip')) h.t = -.08; }; // the window closes at .24
  h.hit = o => {
    const hp = h.hp, fatal = node.has('wind') && !g.spent && h.alive && o.dmg >= hp; const r = P.hit.call(h, fatal ? { ...o, dmg: hp - .5 } : o); if (W.brace && h.st === 'guard') h.hp = Math.max(h.hp, hp);
    if (fatal && h.hp < .9) { g.spent = true; h.hp = h.maxHp / 3; h.inv = 2; G.slow = Math.max(G.slow, .7); g.after(.01, () => { g.blow(h.x, h.z, 7, 12, { heavy: true, kb: 13, up: 3 }); G.fx.ring(h.x, .3, h.z, 8, h.c.col, .6); }); G.hud.flash('Second wind'); G.audio.tempest(); } return r;
  };
  h.update = (dt, I, yaw) => {
    if (node.has('step') && h.st === 'dash' && h.t > .1 && g.steps && h.alive && I.buf.dash > 0) { I.take('dash'); g.steps = 0; const m = I.move; if (Math.hypot(m.x, m.y) > .2) h.yaw = yaw + Math.atan2(-m.x, m.y); h.t = 0; h.impulse(24); h.rig.play('dash'); G.audio.dash(); G.fx.ring(h.x, .9, h.z, 1.8, h.c.col, .3); }
    const n0 = h.hits; P.update.call(h, dt, I, yaw); if (h.st !== 'atk' && g.key) { g.key = ''; g.heavy = false; }
    // A move may strike from its own hooks rather than its listed hits, so what matters is that the chain grew after it began.
    if (h.st === 'atk' && h.mv !== g.mv) { g.mv = h.mv; g.n0 = n0; g.out = g.told = false; } if (h.st === 'atk' && h.hi >= h.mv.hits.length) { const v = h.mv; if (!g.out) { g.out = true; all('swing', v); } if (!g.told && h.hits > g.n0) { g.told = true; if (v.launch) all('launch'); if (closes(h, v, g)) all('finish', v); } }
    if (h.y <= 0) g.jumps = 1; else if (node.has('air') && g.jumps && h.y > .5 && (h.st === 'free' || h.st === 'atk') && I.buf.jump > 0) { I.take('jump'); g.jumps = 0; h.vy = 10; G.audio.dash(); G.fx.ring(h.x, h.y, h.z, 1.8, h.c.col, .3); }
    // Perfect guards, clean dodges and sunders are read from the hero's own tallies.
    const s = h.stats; if (s.parry > (g.p || 0)) all('guard'); if (s.dodge > (g.d || 0)) all('dodge'); g.p = s.parry; g.d = s.dodge; const cut = h.st === 'sunder' && h.done; if (cut && !g.cutting) all('sunder'); g.cutting = cut;
    if (h.st === 'dash') g.stepT = 1; else if (!g.steps && (g.stepT -= dt) <= 0) g.steps = 1;
    g.hang = 0; all('tick', dt); if (g.hang) { const C = G.crowd, k = 21 * g.hang * dt; C.near(h.x, h.z, 8, i => { if (C.team[i] && !C.dead[i] && C.y[i] > .8) C.vy[i] += k; }); }
    for (const w of g.wait) if ((w.t -= dt) <= 0) w.fn(); if (g.wait.length) g.wait = g.wait.filter(w => w.t > 0);
    // Open hand: once the first choice is made, the stronghold offers another.
    if (node.has('choice') && !g.again && h.boons.length && !yard) { g.again = true; G.game.boonIn = Math.max(G.game.boonIn, .7); }
  };
  h.draw = dt => { if (armory.open) { spin += dt * .55 + (env.input.look.x || 0) * 1.5; h.yaw = spin; } P.draw.call(h, dt); };
  all('start');
}
function look(h, id) { const W = WEAPONS[id], hot = W.hot || h.c.rig.glow; rearm(h.rig, W.kind, hot); for (const t of h.trails) t.m?.material?.uniforms?.c?.value?.set?.(W.hot || h.c.col); }
// ---------------------------------------------------------------- what a battle pays
const PAY = { squire: .75, veteran: 1, hollow: 1.3 }, RANK = { S: 40, A: 30, B: 20, C: 12, D: 6 };
// A weapon this warrior lacks, best from the officer known to carry it, then one for the others.
function find(from, sure) {
  if (!run || run.paid || run.found.length) return; const a = mine(), who = G.hero.id, L = Object.keys(WEAPONS).filter(w => !a.own[w]); if (!L.length) return;
  const first = Object.keys(a.own).length === 3, odds = first || sure ? 1 : (from ? .3 : .1) + a.luck * .1; if (rand() > odds) { write(a => { a.luck++; }); return; }
  const rate = w => (WEAPONS[w].who === who ? 2 : 0) + (WEAPONS[w].from === from ? 1 : 0), id = L.map(w => [w, rate(w) + rand(.5)]).sort((x, y) => y[1] - x[1])[0][0], W = WEAPONS[id];
  run.found.push(id); write((a, d) => { a.own[id] = { lv: 0, set: [] }; a.luck = 0; d.earned += 50; }); G.hud.note('Found: ' + W.name, `A weapon for ${CHARS[W.who].name}`); G.audio.chime();
}
const some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function pay(win, rank) {
  if (!run || run.paid) return null; run.paid = true; const r = run, a = mine(), D = env.sel.diff, L = [[some(r.bases, 'stronghold'), Math.min(6, r.bases) * 12], [some(r.named, 'named officer'), Math.min(6, r.named) * 12], [some(r.cantors, 'warden'), r.cantors * 5], [`${G.ko} struck out`, Math.min(50, G.ko / 16)], [`Rank ${rank}`, RANK[rank] || 6]]; if (win) L.push([G.level.say.won, 50]);
  const raw = L.reduce((s, l) => s + l[1], 0) * (PAY[D] || 1), first = !a.battles; let n = Math.round(raw); if (first && n < 60) { L.push(['First battle', 60 - n]); n = 60; } if ((PAY[D] || 1) !== 1) L.push([`${DIFFS[D].name} difficulty`, 0, `x ${PAY[D]}`]);
  write((s, d) => { d.salt += n; d.earned += n; s.battles++; }); return { n, lines: L.filter(l => l[2] || Math.round(l[1])), found: r.found };
}
function results(p) {
  const R = $('#result'); if (!R) return; $('#spoils')?.remove(); if (!p) return; const e = el('div', { id: 'spoils' }), total = el('p', { className: 'sum' }); total.append(el('i', { className: 'gem' }), el('b', { textContent: '+' + p.n }), ' cinnabar ', el('em', { textContent: `(you hold ${save.data.salt})` })); e.append(total, el('p', { className: 'why', textContent: p.lines.map(l => l[2] ? `${l[0]} ${l[2]}` : `${l[0]} +${Math.round(l[1])}`).join('   ') }));
  for (const id of p.found) { const f = el('p', { className: 'found' }); f.append(el('b', { textContent: 'New weapon: ' + WEAPONS[id].name }), el('span', { textContent: WEAPONS[id].text(1) })); e.append(f); } const row = [...R.querySelectorAll('.row')].pop(); if (row) row.before(e); else R.append(e);
}
// ---------------------------------------------------------------- the Armoury screen
const $ = q => document.querySelector(q), el = (t, o = {}) => Object.assign(document.createElement(t), o), ROMAN = ['', 'I', 'II', 'III'];
let S = null, page = 'weapons', view = null, back = null, spin = 0, stickX = 0, sayT = 0;
const btn = (k, cls, ...kids) => { const b = el('button', { type: 'button', className: cls }); b.dataset.k = k; b.append(...kids); return b; }, off = (b, x) => { if (x) b.setAttribute('aria-disabled', 'true'); return b; }, price = n => { const s = el('span', { className: 'cost' + (save.data.salt < n ? ' poor' : '') }); s.append(el('i', { className: 'gem' }), String(n)); return s; }, pips = lv => { const s = el('span', { className: 'pips' }); s.setAttribute('aria-label', `Forged ${lv} of 3`); for (let i = 0; i < 3; i++) s.append(el('i', { className: i < lv ? 'on' : '' })); return s; };
function say(t) { const m = S?.querySelector('.say'); if (m) { m.textContent = t; sayT = 3.5; } }
const CSS = `.gem{display:inline-block;width:.86em;height:.86em;margin-right:.4em;vertical-align:-.08em;background:var(--red);clip-path:polygon(6% 0,97% 8%,100% 92%,52% 97%,4% 100%,0 40%);rotate:-5deg}
#spoils{max-width:640px;display:grid;gap:4px}#spoils .sum{font-size:20px}#spoils .sum b{font:700 30px/1.1 var(--head);color:var(--red)}#spoils em{font-style:normal;color:var(--dim)}#spoils .why{color:var(--dim);white-space:pre-wrap}#spoils .found{margin-top:6px;padding:10px 18px;background:var(--wash);clip-path:var(--torn)}#spoils .found b{font:700 19px/1.25 var(--head);color:var(--red)}#spoils .found b,#spoils .found span{display:block}#spoils .found span{color:var(--dim)}
#armoury{font-size:clamp(13px,min(1.22vw,2.17vh),23px);line-height:1.28;padding:1.3em 1.9em 1.1em;background:linear-gradient(90deg,#f7f0e1fa 0,#f7f0e1f2 63%,#f7f0e100 76%);display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:.75em;overflow:hidden}#armoury>*{width:62vw;min-width:0}
#armoury h2{font-size:2.5em}#armoury header{display:flex;align-items:center;justify-content:space-between;gap:1em}#armoury .purse{font-size:1.25em}#armoury .purse b{font:700 1.4em/1 var(--head);font-variant-numeric:lining-nums tabular-nums}
#armoury button{position:relative;isolation:isolate;--b:var(--wash);--acc:var(--red);font-size:1em;text-align:left;padding:.55em .8em;min-width:0}#armoury button:not(.cta)::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--b);clip-path:var(--torn)}#armoury button:hover{--b:var(--wash2)}#armoury button[aria-disabled=true]:not(.at)>*{opacity:.85}
#armoury nav{display:flex;gap:.5em;flex-wrap:wrap}#armoury nav button{padding:.5em 1.1em}#armoury nav .gap{flex:1}#armoury :is(nav button[aria-pressed=true],.set,.own){--b:var(--ink);--dim:#d8cbb5;--acc:#ffb59c;color:var(--paper)}#armoury .go{--b:var(--ink);--acc:#ffb59c;color:var(--paper);font-weight:700}
#armoury .two{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,8fr);gap:1.2em;min-height:0}#armoury .list{display:grid;gap:.6em;align-content:start;overflow:auto;padding:.45em}#armoury .wpn{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.1em .6em;padding:.75em .9em}#armoury .wpn b{font:700 1.18em/1.25 var(--head)}#armoury .wpn span{color:var(--dim)}#armoury .wpn em{font-style:normal;font-weight:700;color:var(--acc);text-align:right}#armoury .wpn.none :is(b,em){color:var(--dim)}#armoury .wpn.view{--b:var(--wash2)}#armoury .wpn.held{padding-left:2.9em}#armoury .wpn.held::after{content:"";position:absolute;left:.65em;top:50%;width:1.75em;height:1.75em;margin-top:-.87em;background:var(--seal) center/contain no-repeat;rotate:-5deg}
#armoury .pips{display:inline-flex;gap:.22em;align-items:center}#armoury .pips i{width:.68em;height:.62em;clip-path:polygon(22% 6%,100% 0,80% 92%,0 100%);background:currentColor;opacity:.25}#armoury .pips i.on{background:var(--acc);opacity:1}
#armoury .card{display:grid;gap:.6em;align-content:start;overflow:auto;padding:.45em}#armoury h3{font-size:1.7em;line-height:1.05}#armoury .card p.t b{color:var(--red)}#armoury .card p.t{font-size:1.08em;min-height:3.8em}#armoury .stat{display:grid;grid-template-columns:auto 1fr auto;gap:.8em;align-items:center}#armoury .stat .bar{height:.85em;position:relative}#armoury .stat .bar i{transition:none}#armoury .up{font-weight:700}#armoury .down{color:var(--red)}#armoury .acts{display:flex;gap:.6em;flex-wrap:wrap}#armoury .acts button{padding:.65em 1.1em}#armoury :is(.list,.card,.spl,.three>div){grid-auto-rows:max-content}#armoury :is(.list,.card,.three){scrollbar-width:thin;scrollbar-color:#1a161366 transparent}#armoury .wpn>:is(.cost,.pips,em){justify-self:end}#armoury .stat>span{min-width:6.2em;text-align:right}
#armoury .forge{width:100%;display:grid;grid-template-columns:auto 1fr auto;gap:.8em;align-items:center}#armoury .forge b{font-size:1.1em}#armoury .forge span{color:var(--dim)}#armoury .cost{color:inherit!important;font-weight:700;white-space:nowrap}#armoury .cost .gem{background:var(--acc)}#armoury .cost.poor{opacity:.62}#armoury h4{font-size:1em;color:var(--dim);font-weight:500}
#armoury .spl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.55em}#armoury .spl button{display:grid;grid-template-columns:1fr auto;align-content:start;min-height:4.5em;line-height:1.2}#armoury .spl button>span:last-child{grid-column:1/-1;color:var(--dim);font-size:.95em}#armoury :is(.spl,.node) em{font-style:normal;font-weight:700;color:var(--acc)}
#armoury .three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8em;overflow:auto;align-content:start;padding:.45em}#armoury .three>div{display:grid;gap:.6em;align-content:start}#armoury .three h3{font-size:1.25em}#armoury .node{display:grid;grid-template-columns:1fr auto;gap:.15em .5em;min-height:5.5em;align-content:start;line-height:1.22}#armoury .node b{font-size:1.1em}#armoury .node>span:last-child{grid-column:1/-1;color:var(--dim)}
#armoury footer{display:flex;gap:.9em;align-items:center;flex-wrap:wrap}#armoury footer .cta{padding:.65em 1.8em .7em 1.3em;font-size:1.25em;--b:var(--ink)}#armoury footer .alt{padding:.8em 1.2em}#armoury .hint{color:var(--dim)}#armoury .say{color:var(--red);font-weight:700}#armoury .say:not(:empty)+.hint{display:none}
#armoury button.at.at,#armoury footer .cta.at{--b:var(--red);--dim:#fff1e6;--acc:#fff8ec;color:#fff8ec;outline:3px solid var(--ink);outline-offset:1px}#armoury footer .cta.at{outline-offset:6px}#armoury .at .cost.poor{opacity:.85}#armoury .wpn.held.at::after{outline:2px solid #fff8ec}
@media(max-height:480px){#armoury{gap:.45em;padding:.7em 1em .5em max(1em,env(safe-area-inset-left))}#armoury h2{font-size:1.7em}#armoury .hint{display:none}#armoury .wpn{padding:.45em .7em}#armoury .card{gap:.4em}#armoury .card p.t{min-height:0}#armoury button{min-height:2.7em}#armoury footer .cta{font-size:1.1em}}@media(max-height:640px){#result{place-content:safe center}}@media(max-height:480px){#result{gap:8px;padding:12px 24px}#result h2{font-size:26px}#rank{font-size:60px;width:84px;height:84px}#result dl{grid-template-columns:repeat(4,auto);gap:2px 18px}#spoils .sum b{font-size:22px}}@media(max-width:640px){#armoury{background:#f7f0e1e8}#armoury>*{width:auto}#armoury .two,#armoury .three{grid-template-columns:1fr}#armoury .two{overflow:auto}}`;
function paint(keep) {
  const a = mine(), who = env.sel.char, key = keep || document.activeElement?.dataset?.k; if (!view || WEAPONS[view].who !== who) view = a.worn[who];
  S.querySelector('.purse').replaceChildren(el('i', { className: 'gem' }), el('b', { textContent: save.data.salt }), ' cinnabar');
  const nav = S.querySelector('nav'), press = (b, on) => { b.setAttribute('aria-pressed', on); return b; }; nav.replaceChildren(press(btn('p:weapons', '', 'Weapons'), page === 'weapons'), press(btn('p:upgrades', '', 'Training'), page === 'upgrades'), el('span', { className: 'gap' }), ...Object.keys(CHARS).map(c => press(btn('c:' + c, 'who', CHARS[c].name.split(' ')[0]), c === who)));
  const main = S.querySelector('.main'), top = S.querySelector('.card')?.scrollTop || 0;
  if (page === 'weapons') {
    main.className = 'main two'; const list = el('div', { className: 'list' }); for (const id in WEAPONS) if (WEAPONS[id].who === who) { const W = WEAPONS[id], o = a.own[id], b = btn('w:' + id, 'wpn' + (o ? '' : ' none') + (a.worn[who] === id ? ' held' : '')); b.append(el('b', { textContent: W.name }), o ? pips(o.lv) : price(BUY), el('span', { textContent: W.trait }), el('em', { textContent: a.worn[who] === id ? 'In hand' : o ? '' : 'Not found' })); list.append(b); }
    main.replaceChildren(list, el('div', { className: 'card' })); card(); S.querySelector('.card').scrollTop = top;
  } else {
    main.className = 'main three'; main.replaceChildren(...COLS.map((c, i) => { const d = el('div'); d.append(el('h3', { textContent: c })); for (const id in NODES) if (NODES[id].col === i) { const N = NODES[id], own = a.nodes.includes(id), pre = before(id), shut = !own && pre && !a.nodes.includes(pre), b = btn('n:' + id, 'node' + (own ? ' own' : '')); b.append(el('b', { textContent: N.name }), own ? el('em', { textContent: 'Learned' }) : price(N.cost), el('span', { textContent: shut ? `${N.text}. Needs ${NODES[pre].name}` : N.text })); d.append(off(b, shut)); } return d; }));
  }
  if (key) to(S.querySelector(`[data-k="${key}"]`) || S.querySelector('.main button'));
}
// The chosen weapon in full, measured against the one in hand.
function card() {
  const a = mine(), id = view, W = WEAPONS[id], o = a.own[id], lv = o?.lv || 0, held = a.worn[W.who], c = CHARS[W.who], val = (w, l) => Math.round(100 * c.dmg * force(w, l)), v = val(id, lv), h = val(held, a.own[held].lv), k = lv > 1 ? 1.35 : 1, C = S.querySelector('.card'); if (!C) return;
  for (const b of S.querySelectorAll('.wpn')) b.classList.toggle('view', b.dataset.k === 'w:' + id);
  const t = el('p', { className: 't' }); t.append(el('b', { textContent: W.trait + '. ' }), W.text(k)); const st = el('div', { className: 'stat' }), bar = el('div', { className: 'bar' }), fill = el('i'), dv = el('span', { className: v > h ? 'up' : v < h ? 'down' : '', textContent: `${v}${id === held ? '' : v === h ? ', the same' : ` (${v > h ? '+' : ''}${v - h})`}` }); fill.style.transform = `scaleX(${clamp(v / (150 * c.dmg), 0, 1)})`; bar.append(fill); st.append('Force', bar, dv);
  const acts = el('div', { className: 'acts' }); if (!o) { const b = btn('buy', 'go', 'Have it made: '); b.append(price(BUY)); acts.append(b); } else if (id !== held) acts.append(btn('take', 'go', 'Take in hand')); acts.append(btn('try', '', 'Try in the yard')); C.replaceChildren(el('h3', { textContent: W.name }), t, st, acts);
  if (!o) { C.append(el('h4', { textContent: `Often carried by ${ { vesk: 'Vesk, the Black Bell', ilthe: 'Ilthe, Marrow-Regent', osric: 'Osric Splithand', quill: 'Quill, the Unfinished', moth: 'Moth, the Unlit', tallow: 'Mother Tallow', hask: 'Hask the Kitecutter' }[W.from] }. Strongholds hide one now and then.` })); return; }
  const f = btn('forge', 'forge'), next = lv < 3 ? `${pc(LV)} more force${lv === 0 ? ', and room for a seal' : lv === 1 ? (plain(id) ? ', and room for a second seal' : ', and a stronger trait') : ''}` : 'Forged as far as it will go'; f.append(pips(lv)); const ft = el('div'); ft.append(el('b', { textContent: lv < 3 ? `Forge to ${ROMAN[lv + 1]}` : 'Finished' }), el('br'), el('span', { textContent: next })); f.append(ft); if (lv < 3) f.append(price(FORGE[lv])); C.append(off(f, lv > 2));
  const cap = room(id, lv), s = el('div', { className: 'spl' }); C.append(el('h4', { textContent: cap ? `Seals: ${o.set.length} of ${cap} set. Buy one once, use it in any weapon.` : 'Seals: forge this weapon once to make room.' }), s);
  for (const x in SPLINTERS) { const has = a.splinters.includes(x), on = o.set.includes(x), b = btn('s:' + x, on ? 'set' : ''); b.append(el('b', { textContent: SPLINTERS[x].name }), has ? el('em', { textContent: on ? 'Set' : 'Yours' }) : price(SPLINT), el('span', { textContent: SPLINTERS[x].text })); s.append(off(b, !cap)); }
}
// Focus a button and mark it. Marked by class as well, because a page that is not in front does not style or report focus.
function mark(b) { for (const o of S.querySelectorAll('.at')) if (o !== b) o.classList.remove('at'); b.classList.add('at'); const k = b.dataset.k; if (k?.startsWith('w:')) show(k.slice(2)); }
function to(b) { if (!b) return; b.focus({ preventScroll: true }); mark(b); }
function act(k) {
  const [t, id] = k.split(':'), a = mine(), who = env.sel.char, o = a.own[view];
  if (t === 'p') { page = id; paint(k); } else if (t === 'c') { if (id !== who) { env.sel.char = id; view = null; scene(); } paint(k); } else if (t === 'back') close(); else if (t === 'fight') { shut(); env.game.start(); }
  else if (t === 'w') { show(id); if (a.own[id] && a.worn[who] !== id) act('take'); else if (!a.own[id]) say('Not yours yet. Win it, or have it made'); }
  else if (t === 'take') { write(s => { s.worn[who] = view; }); G.audio.parry?.(); say(WEAPONS[view].name + ' in hand'); paint('w:' + view); } else if (t === 'buy') { if (spend(BUY, s => { s.own[view] = { lv: 0, set: [] }; s.worn[who] = view; })) say(WEAPONS[view].name + ' is yours'); paint('w:' + view); }
  else if (t === 'try') { trial = view; shut(); env.game.start(true); }
  else if (t === 'forge') { if (o.lv < 3 && spend(FORGE[o.lv], s => { s.own[view].lv++; })) say(`${WEAPONS[view].name} forged to ${ROMAN[o.lv + 1]}`); paint(k); }
  else if (t === 's') {
    const cap = room(view, o.lv); if (!cap) { say('Forge this weapon once to make room'); return; } if (!a.splinters.includes(id) && !spend(SPLINT, s => { s.splinters.push(id); })) return;
    write(s => { const w = s.own[view]; if (w.set.includes(id)) w.set = w.set.filter(x => x !== id); else { while (w.set.length >= cap) w.set.shift(); w.set.push(id); } }); say(SPLINTERS[id].name + (mine().own[view].set.includes(id) ? ' set' : ' taken out')); paint(k);
  } else if (t === 'n') { const pre = before(id); if (a.nodes.includes(id)) say('Already learned'); else if (pre && !a.nodes.includes(pre)) say(`Learn ${NODES[pre].name} first`); else if (spend(NODES[id].cost, s => { s.nodes.push(id); })) say(NODES[id].name + ' learned'); paint(k); }
}
const show = id => { if (view !== id) { view = id; card(); look(G.hero, id); } };
// The title scene, with the hero alone on the flats, is the backdrop wherever the Armoury was opened from.
function scene() { env.title(); for (const s of document.querySelectorAll('.scr')) if (s !== S) s.hidden = true; }
function open() { if (armory.open) return; back = document.querySelector('.scr:not([hidden])'); view = null; page = 'weapons'; spin = Math.PI - .55; say(''); scene(); S.hidden = false; armory.open = true; paint('w:' + mine().worn[env.sel.char]); }
function shut() { armory.open = false; S.hidden = true; }
function close() { const b = back; shut(); if (b?.id === 'result') { G.hud.show('result'); $('#spoils em')?.replaceChildren(`(you hold ${save.data.salt})`); $('#toarms2')?.focus(); } else { env.title(); $('#toarms')?.focus(); } }
// Move focus to the nearest button in a direction, staying in the same row or column where there is one.
function move(d) {
  const L = [...S.querySelectorAll('button')], at = document.activeElement; if (!L.includes(at)) { to(S.querySelector('.main button') || L[0]); return; } const a = at.getBoundingClientRect(), v = d === 12 || d === 13, s = d === 13 || d === 15 ? 1 : -1; let best = null, bs = 1e9;
  for (const b of L) { if (b === at) continue; const r = b.getBoundingClientRect(), gap = v ? (s > 0 ? r.top - a.bottom : a.top - r.bottom) : (s > 0 ? r.left - a.right : a.left - r.right); if (gap < -4) continue; const side = v ? Math.max(0, r.left - a.right, a.left - r.right) : Math.max(0, r.top - a.bottom, a.top - r.bottom), mid = v ? Math.abs(r.left - a.left) : Math.abs((r.top + r.bottom - a.top - a.bottom) / 2), q = gap + (side && 2000 + side * 4) + mid * .3; if (q < bs) { bs = q; best = b; } }
  if (best) { to(best); best.scrollIntoView({ block: 'nearest' }); }
}
const turn = d => { const L = Object.keys(CHARS); act('c:' + L[(L.indexOf(env.sel.char) + d + L.length) % L.length]); };
function pad(i) { if (i === 1) close(); else if (i === 0) document.activeElement?.click?.(); else if (i === 9) act('fight'); else if (i === 4 || i === 5) act(page === 'weapons' ? 'p:upgrades' : 'p:weapons'); else if (i === 6 || i === 7) turn(i === 6 ? -1 : 1); else if (i > 11) move(i); return true; }
export const armory = {
  open: false, equip,
  init(e) {
    env = e; const g = e.game; tidy(save.data); document.head.append(el('style', { textContent: CSS }));
    S = el('section', { id: 'armoury', className: 'scr', hidden: true }); S.innerHTML = '<header><h2>Armoury</h2><p class="purse"></p></header><nav></nav><div class="main"></div><footer><button type="button" class="cta" data-k="fight">Take the field</button><button type="button" class="alt" data-k="back">Back</button><span class="say" role="status"></span><span class="hint"><span class="kb">Arrows move, Enter chooses, Q and E turn the page, Esc goes back</span><span class="ps">Cross chooses, Circle goes back, R1 turns the page, L2 and R2 change warrior</span></span></footer>'; document.body.append(S);
    S.onclick = ev => { const b = ev.target.closest('[data-k]'); if (b) act(b.dataset.k); }; S.addEventListener('focusin', ev => { if (ev.target.dataset?.k) mark(ev.target); });
    addEventListener('keydown', ev => { if (!armory.open) return; const d = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 }[ev.code]; if (d) { ev.preventDefault(); move(d); } else if (ev.repeat) return; else if (ev.code === 'Escape') close(); else if (ev.code === 'KeyQ' || ev.code === 'KeyE') pad(5); });
    // Doors in: beside the title's own button and on the results screen.
    const door = id => el('button', { type: 'button', className: 'alt', id, textContent: 'Armoury', onclick: open }), go = $('#go'); let row = go?.closest('.row'); if (go && !row) { row = el('div', { className: 'row' }); go.replaceWith(row); row.append(go); } row?.append(door('toarms')); ([...document.querySelectorAll('#result .row')].pop() || $('#result'))?.append(door('toarms2'));
    // Listen to the battle without touching its code. Each keeps the original's behaviour and adds to it.
    const wrap = (o, k, fn) => { const f = o[k]; o[k] = function (...a) { const r = f.apply(this, a); fn(...a); return r; }; };
    wrap(g, 'onKill', (T, x, z, hero) => { if (T && hero) G.hero.gear?.all('kill', x, z); });
    wrap(g, 'capture', (b, T) => { if (!T && !g.yard && dist(b, G.hero) < b.r + 15) { run.bases++; find(null); } });
    wrap(g, 'onOfficer', (a, hero) => { if (a.team !== 1 || !hero || g.yard) return; if (a.id === 'captain') run.cantors++; else run.named++; if (a.d.boss) find('boss', true); else if (a.id !== 'captain') find(a.id); });
    wrap(G.hud, 'result', (win, why, rows, rank) => results(pay(win, rank)));
    const was = e.input.onPad; e.input.onPad = i => armory.open ? pad(i) : was(i); if (window.BB) Object.assign(window.BB, { armory, save, WEAPONS, SPLINTERS, NODES });
  },
  show: open, close, act, run: () => run, set trial(id) { trial = id; },
  // Frames the hero in the space right of the panels, whatever the screen's shape.
  view(cam, h, dt) {
    if (G.mode !== 'title') { shut(); return; } if (sayT > 0 && (sayT -= dt) <= 0) say(''), sayT = 0;
    const x = env.input.device === 'pad' ? env.input.move.x : 0, s = x > .6 ? 1 : x < -.6 ? -1 : 0; if (s !== stickX) { stickX = s; if (s) move(s > 0 ? 15 : 14); }
    const d = 4.7, w = innerWidth > 640 ? .62 : 0, o = w * d * Math.tan(29.6 * Math.PI / 180) * innerWidth / innerHeight; cam.p.set(h.x + o, 1.5, h.z - d); cam.l.set(h.x + o, 1.05, h.z); G.camera.fov = 59.2;
  },
};
