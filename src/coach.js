// Watches what the player does with the strings: which ones land, how varied they are, first-battle tips, and the practice yard's targets.
import { G, clamp } from './state.js';
import { CRACK } from './crowd.js';
import { book, prefs, keepPrefs, marks } from './strings.js';
export const RANKS = ['', 'Spark', 'Flame', 'Lantern', 'Beacon', 'Daybreak'];
const HOW = { F: 'Hold heavy until it chimes, then let go.', G: 'Hold guard first, then attack.', D: 'Attack while the dash is still going.', C: 'One soldier will strike. Guard as the blow lands, then attack.', J: 'Jump, then attack before you land.', T: 'The gauge fills by itself here. Let it go when it is full.' };
export class Coach {
  constructor() { this.style = 0; this.recent = []; this.rank = 0; this.pend = null; this.cur = null; this.tip = null; this.y = null; this.seen = {}; }
  // A new battle or yard. A yard keeps the string that was being practised.
  begin(yard) {
    this.style = this.rank = 0; this.recent.length = 0; this.pend = this.cur = this.tip = null; this.tipAt = 5; this.lights = 0; this.stop(); G.hud.tip(null); G.hud.rank(0); const H = G.hero, old = this.y; if (!yard) { this.y = null; return; }
    H.gauge = 100; const L = book(H.id, H.c.moves).list; this.y = { list: L, id: H.id, i: 0, wait: 0, spar: false }; const keep = old && old.id === H.id ? L.findIndex(e => e.id === old.list[old.i].id) : -1; this.aim(keep >= 0 ? keep : this.fresh(-1));
  }
  // Next string not landed yet, or simply the next one once all have been.
  fresh(from) { const Y = this.y, M = marks(Y.id), n = Y.list.length; for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (!M.includes(Y.list[i].id)) return i; } return (from + 1) % n; }
  get target() { return this.y ? this.y.list[this.y.i] : null; }
  aim(i) { const Y = this.y; if (!Y) return; this.stop(); Y.i = (i + Y.list.length) % Y.list.length; Y.wait = 0; Y.done = -1; const e = Y.list[Y.i]; this.tokens(); G.hud.target(e, Y, HOW[e.toks[0]] || (e.toks[0] === 'H' && e.toks.length === 1 ? 'Tap heavy. Holding it charges instead.' : 'Press in rhythm, swing after swing.')); }
  pick(id) { const i = this.y ? this.y.list.findIndex(e => e.id === id) : -1; if (i >= 0) this.aim(i); }
  turn(d) { if (this.y) this.aim(this.y.i + d); }
  spar() { if (!this.y) return; this.y.spar = !this.y.spar; this.tokens(); G.hud.spar(this.y.spar); }
  // Counters need a blow to answer, so one soldier strikes while a counter is the target.
  tokens() { const Y = this.y; if (Y) G.diff.tokens = Y.spar ? 4 : Y.list[Y.i].toks[0] === 'C' ? 1 : 0; }
  move(H, v, air) {
    if (v.mounted) { this.cur = this.pend = null; return; } // saddle moves share keys with strings on foot, so they never count as those
    const id = (air ? 'air:' : '') + v.key; this.cur = { key: v.key, air }; if (!air && /^L+$/.test(v.key)) this.lights++;
    this.pend = { id, name: v.name, h: H.hits, t: 0, dur: v.plunge ? 2 : v.dur };
    const Y = this.y, e = this.target; if (!Y || Y.wait > 0 || this.demo) return; const on = e.air === air && e.key.startsWith(v.key); if (!on && Y.done > (/[JDGC]/.test(e.toks[0]) ? 1 : 0)) G.hud.yardSay(v.name ? `That became ${v.name}. Start again.` : 'Not quite. Start again.', 'miss');
  }
  // Runs every step of play, straight after the hero moves.
  tick(H, dt) {
    if (H.st === 'tempest' && this.st !== 'tempest') this.pend = { id: 'tempest', name: 'Tempest', h: H.hits, t: 0, dur: 4 }; this.st = H.st;
    const p = this.pend; if (p) { p.h = Math.min(p.h, H.hits); if (H.hits > p.h) { this.pend = null; this.land(H, p); } else if ((p.t += dt) > p.dur + .4) { this.pend = null; if (this.y && !this.demo && p.id === this.target.id) G.hud.yardSay('It has to hit someone. Move closer.', 'miss'); } }
    if (H.taken > (this.taken || 0)) this.style = Math.max(0, this.style - .5); this.taken = H.taken; this.style = Math.max(0, this.style - dt * (H.hits > 4 ? .07 : .3)); const r = Math.floor(this.style + .001); if (r !== this.rank) { G.hud.rank(r, r > this.rank); this.rank = r; }
    if (this.y) this.yard(H, dt); else if (!G.bot) this.tips(H);
  }
  land(H, p) {
    if (p.name) {
      // Fresh finishers raise the rank and repeats lower it. The reward is a small top-up of the Tempest gauge.
      const n = this.recent.filter(k => k === p.id).length; this.recent.push(p.id); if (this.recent.length > 6) this.recent.shift(); this.style = clamp(this.style + (n ? n > 1 ? -.35 * n : .1 : .75), 0, 5.4); if (p.id !== 'tempest') H.gain(this.rank * .25);
    }
    if (G.bot || G.game.testing || this.demo) return; this.seen[p.id] = true; const B = book(H.id, H.c.moves); if (B.by.has(p.id)) { const M = marks(H.id); if (!M.includes(p.id)) { M.push(p.id); keepPrefs(); if (!this.y) G.hud.first(); } }
    const Y = this.y; if (Y && Y.wait <= 0 && p.id === this.target.id) { const M = marks(H.id), all = Y.list.every(e => M.includes(e.id)); Y.wait = 1.7; G.hud.landed(all, Y); G.audio.chime(); G.fx.ring(H.x, .1, H.z, 5, 0xffa42e, .6); G.fx.pillar(H.x, H.z, 1.2, 7, 0xffa42e, .5); G.input.rumble(.5, 140); }
  }
  yard(H, dt) {
    const Y = this.y, C = G.crowd; H.hp = Math.min(H.maxHp, H.hp + dt * 30);
    // A cracked soldier turns any heavy into a sunder, which would cut practice strings short.
    if (!Y.spar) for (let i = 0; i < C.on.length; i++) if (C.on[i] && C.st[i] === CRACK) C.st[i] = 1;
    if (Y.wait > 0) { if ((Y.wait -= dt) <= 0) this.aim(this.fresh(Y.i)); return; } const n = this.progress(H); if (n !== Y.done) { Y.done = n; G.hud.progress(n); } }
  // How many of the target's presses are in so far.
  progress(H) {
    const e = this.target, c = this.cur, t = e.toks[0], I = G.input, off = e.air ? 1 : 0; if (t === 'T') return H.st === 'tempest' ? 1 : 0; if (H.st === 'plunge') return c?.air && e.air && e.key === c.key ? e.toks.length : 0;
    if (c && H.route && H.route === c.key && c.air === e.air && e.key.startsWith(c.key)) return off + (c.key.startsWith('full') ? c.key.length - 3 : c.key[0] === 'C' ? c.key.length + 1 : c.key.length);
    return (t === 'J' ? H.y > .3 : t === 'D' ? H.st === 'dash' : t === 'G' ? I.held.guard : t === 'C' ? H.counter > 0 : false) ? 1 : 0;
  }
  // Plays the target through once, using the same presses a player would make.
  show() { const e = this.target; if (!e || this.y.wait > 0) return; if (this.demo) { this.stop(); return; } G.input.clear(); this.demo = { S: e.toks[0] === 'C' ? ['C', ...e.key.slice(1)] : [...e.toks], t: 0, n: -1, by: G.input.count, go: false }; G.hud.yardSay('Watch, then try it.'); }
  stop() { const d = this.demo; if (!d) return; this.demo = null; G.input.release('guard', 'demo'); G.input.release('heavy', 'demo'); }
  play(H, dt) {
    const d = this.demo, I = G.input; if (!d) return; d.t += dt; if (I.count !== d.by || d.t > 14 || !H.alive) { this.stop(); return; }
    if (!d.go) { if (H.st !== 'free' || H.y > 0 || d.t < .3) return; d.go = true; H.route = ''; d.n = d.t - .1; if (d.S[0] === 'G') { d.S.shift(); I.press('guard', 'demo'); d.n = d.t + .1; } }
    if (I.held.heavy && d.t - d.n > (d.long ? .9 : .05)) { I.release('heavy', 'demo'); d.long = false; }
    const k = d.S[0]; if (k && !d.long && !I.q.length && !(I.buf.jump > 0 || I.buf.dash > 0) && d.t - d.n > .16 && !(d.up && (H.y < .3 || H.vy > 6))) { d.S.shift(); d.n = d.t; d.up = k === 'J'; if (k === 'C') { H.counter = 1; I.press('light', 'demo'); } else if (k === 'T') { H.gauge = 100; I.press('tempest', 'demo'); I.release('tempest', 'demo'); } else { d.long = k === 'F'; I.press({ L: 'light', H: 'heavy', F: 'heavy', D: 'dash', J: 'jump' }[k], 'demo'); if (k !== 'H' && k !== 'F') I.release({ L: 'light', D: 'dash', J: 'jump' }[k], 'demo'); } }
    if (!d.S.length && !I.q.length && !I.held.heavy && d.t - d.n > .3 && H.st !== 'tempest') { I.release('guard', 'demo'); if ((H.st === 'free' || H.st === 'guard') && H.y <= 0) { this.stop(); this.pend = null; H.route = ''; G.hud.yardSay('Your turn.'); } }
  }
  // Four short tips over the first battles. Each is shown once, or never if the player already does it.
  tips(H) {
    const t = G.game.t, L = book(H.id, H.c.moves).list, S = this.seen, has = re => Object.keys(S).some(k => re.test(k)); if (this.tip) { if (t > this.tip.end || (this.tip.did() && t > this.tip.at + 1.6)) { this.tip = null; this.tipAt = t + 15; G.hud.tip(null); } return; }
    if (t < this.tipAt || prefs.tips.length > 3 || (G.near || 0) < 2 || G.game.over) return; const f = L.find(e => /^LL+H$/.test(e.key) && !e.air) || L.find(e => /^L+H$/.test(e.key) && !e.air), u = L.find(e => e.launch && !e.air), one = c => L.filter(e => e.key.length === 2 && e.key[0] === c).map(e => e.toks);
    for (const [id, did, rows, head, text] of [
      ['finish', () => has(/^L+H$/), f && [f.toks], 'End a string with a heavy', 'Each number of light attacks has its own finisher. The pause menu lists them all.'],
      ['launch', () => has(/^air:/), u && [u.toks], 'Follow them up', `${u?.name} throws them high. Keep heavy held, or jump, to go up after them.`],
      ['dash', () => has(/^D/), one('D'), 'Attack out of a dash', 'Press either attack while the dash is still going.'],
      ['guard', () => has(/^G/), one('G'), 'Attack with guard held', 'Hold guard and press either attack to make room.'],
    ]) {
      if (prefs.tips.includes(id)) continue; if (!rows?.length || did()) { prefs.tips.push(id); keepPrefs(); continue; } if (id === 'finish' && this.lights < 3 && t < 14) return;
      prefs.tips.push(id); keepPrefs(); this.tip = { did, at: t, end: t + 9 }; G.hud.tip(head, rows, text); return;
    }
  }
}
