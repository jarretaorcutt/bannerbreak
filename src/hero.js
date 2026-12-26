import * as THREE from 'three';
import { PATH } from './stroke.js';
import { G, TAU, clamp, rand, angDiff, dampAng } from './state.js';
import { Body } from './body.js';
import saelBody from './heroes/sael.js';
import brannochBody from './heroes/brannoch.js';
import ioneBody from './heroes/ione.js';
import { Trail, Sash } from './fx.js';
import { strike } from './combat.js';
import { collide } from './world.js';
import { CRACK } from './crowd.js';
import { Steed } from './mount.js';
import sael from './moves/sael.js';
import brannoch from './moves/brannoch.js';
import ione from './moves/ione.js';
import { armory } from './armory.js';
export const CHARS = {
  sael: { name: 'Sael Varrow', title: 'The Tidecutter', weapon: 'Twin crescent blades', note: 'Fast chains, long air game, and the best dodge.', hp: 380, dmg: 1.08, spd: 8.6, r: 3.3, tempo: .82, col: 0x5ff0e0, sash: 0xc8321e,
    rig: { coat: 0xf0eadc, trim: 0x3a3a3c, skin: 0xe6dfd8, hair: 0x1c1a1c, glow: 0x5ff0e0, head: 'braid', weapons: [['R', 'crescent'], ['L', 'crescent']] },
    body: saelBody, moves: sael },
  brannoch: { name: 'Brannoch Tull', title: 'The Breakwater', weapon: 'Anchor-glaive', note: 'Huge arcs. Heavy attacks shrug off light blows.', hp: 560, dmg: 1.55, spd: 7.2, r: 4.5, tempo: 1.12, armor: true, col: 0xff7a3a, sash: 0xc8321e,
    rig: { coat: 0x8a3f2c, trim: 0xb9bfc4, skin: 0xd39a66, hair: 0x3a2a24, glow: 0xff7a3a, head: 'beard', bulk: 1.3, scale: 1.13, weapons: [['R', 'glaive']] },
    body: brannochBody, moves: brannoch },
  ione: { name: 'Ione Marrs', title: 'The Last Wick', weapon: 'Lantern flail', note: 'Burning ground and wide reach. Controls space.', hp: 430, dmg: 1.2, spd: 7.9, r: 3.9, tempo: .96, fire: true, col: 0xffc23a, sash: 0xc8321e,
    rig: { coat: 0xd8cfba, trim: 0x7b2f45, skin: 0xb97c4c, hair: 0x201a22, glow: 0xffc23a, head: 'hood', weapons: [['R', 'flail']] },
    body: ioneBody, moves: ione },
};
export class Hero {
  constructor(id, scene) {
    this.id = id; this.c = CHARS[id]; const c = this.c; this.rig = new Body({ ...c.rig, id }, c.body); this.rig.onStep = (f, R) => { const e = R.j['foot' + f].matrixWorld.elements; if (this.y <= 0 && !this.riding) G.fx.step(e[12], e[14], this.yaw); }; this.scene = scene; scene.add(this.rig.root); this.trails = this.rig.blades.map(() => new Trail(scene, c.col)); const [sw, sl] = id === 'brannoch' ? [.62, .115] : [.9, .155]; this.sashes = [new Sash(scene, c.sash, .085 * sw, 15, sl), new Sash(scene, c.sash, .06 * sw, 11, sl)]; // shorter on the big man, whose back is the picture
    this.b = { dmg: 1, reach: 1, gain: 1 }; this.boons = [];
    this.x = 0; this.z = -92; this.y = 0; this.vy = 0; this.ix = this.iz = 0; this.yaw = 0; this.maxHp = this.hp = c.hp; this.gauge = 0; this.alive = true; this.st = 'free'; this.t = 0; this.route = ''; this.routeT = 0; this.lvl = 1; this.xp = 0; this.inv = 0; this.hits = 0; this.hitT = 0; this.taken = 0; this.counter = 0; this.dodgeCd = 0; this.dashCd = 0; this.lock = null; this.power = 1; this.stats = { parry: 0, dodge: 0, sunder: 0, best: 0 };
    this.riding = false; this.carry = false; this.steed = new Steed(this, scene); // the mount: steed takes over whole frames while riding (see mount.js)
    armory.equip(this); // the weapon and upgrades kept between battles
  }
  dispose() { this.steed.dispose(); this.scene.remove(this.rig.root); this.trails.forEach(t => t.dispose()); this.sashes.forEach(s => s.dispose()); }
  get pose() { return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, team: 0, src: 'hero' }; }
  get dmg() { return this.b.dmg * this.c.dmg * (1 + (this.lvl - 1) * .11); }
  gain(n) { if (this.st !== 'tempest') this.gauge = clamp(this.gauge + n * this.b.gain, 0, 100); }
  gainXp(n) { this.xp += n; const need = 60 + this.lvl * 45; if (this.xp >= need) { this.xp -= need; this.lvl++; this.maxHp += 22; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * .25); G.fx.ring(this.x, .1, this.z, 6, this.c.col, .7); G.fx.pillar(this.x, this.z, 1.4, 8, this.c.col, .7); G.audio.chime(); G.hud.note('Level ' + this.lvl, 'Blows land harder'); } }
  landed(n, stop = true, heavy) { if (!n) return; this.hits += n; this.hitT = 2.6; this.stats.best = Math.max(this.stats.best, this.hits); this.gain(Math.min(1.6, n * .16)); if (stop) { G.hitstop = Math.max(G.hitstop, heavy ? .075 : .035); G.shake = Math.max(G.shake, heavy ? .32 : .12); } }
  aim(range) {
    const mv = this.wish; let best = null, bs = 1e9; const base = mv.l > .2 ? mv.a : this.yaw;
    const test = (x, z, b = 0) => { const d = Math.hypot(x - this.x, z - this.z); if (d > range) return; const a = Math.abs(angDiff(base, Math.atan2(x - this.x, z - this.z))), s = d + a * 3.5 + b; if (a < (mv.l > .2 ? 1 : 2.4) && s < bs) { bs = s; best = [x, z]; } };
    if (this.lock && this.lock.alive && Math.hypot(this.lock.x - this.x, this.lock.z - this.z) < 14) { this.yaw = Math.atan2(this.lock.x - this.x, this.lock.z - this.z); return; }
    for (const a of G.officers) if (a.team && a.alive) test(a.x, a.z, -3); G.crowd.near(this.x, this.z, range, i => { if (G.crowd.team[i] && !G.crowd.dead[i]) test(G.crowd.x[i], G.crowd.z[i]); });
    this.yaw = best ? Math.atan2(best[0] - this.x, best[1] - this.z) : base;
  }
  // Start a move. v is this hero's own copy, so a move's hooks may change it or keep notes on it.
  begin(mv, key = '') {
    const v = this.mv = { ...mv, key, dur: mv.dur * this.c.tempo, r: mv.r * this.c.r * this.b.reach }, X = v.clipX; this.st = 'atk'; this.t = 0; this.hi = 0; this.aim(v.r + 4); this.rig.play(X ? X[0] : v.clip, X ? v.dur * (v.clipT || .3) : v.dur);
    G.audio.whoosh(v.heavy, this.id, v.stroke); this.impulse(v.lunge); if (v.vy) { this.vy = v.vy; this.y = Math.max(this.y, .01); } if (v.inv) this.inv = Math.max(this.inv, v.inv); v.start?.(this, v); G.hud.move?.(this, v);
  }
  impulse(v, a = this.yaw) { this.ix = Math.sin(a) * v; this.iz = Math.cos(a) * v; }
  // One attack press. The string so far plus this button picks the move; if nothing continues it, a new string starts.
  // Openers: G guard held, D out of a dash. A dash in the middle of a string keeps the string.
  press(k, from = '') {
    const air = this.y > .3, S = air ? this.c.moves.air : this.c.moves.ground; if (k === 'H' && this.sunder(this.route && S[this.route + 'H'])) { this.route = ''; return true; }
    let key = this.route + k; if (!this.route || !S[key]) { key = !air && from + k in S ? from + k : k; if (air && this.route) { if (k === 'L') return false; key = 'H'; } }
    const v = S[key]; if (!v) return false; if (!air && key === 'H') { this.st = 'charge'; this.t = 0; this.rig.play('charge'); this.aim(9); return true; }
    this.route = key; this.routeT = .9;
    if (v.plunge) { this.st = 'plunge'; this.t = 0; this.vy = -26; this.pv = v; this.rig.play(v.clip, .5); this.rig.ct = .1; G.audio.whoosh(true, this.id); G.hud.move?.(this, { ...v, key }); return true; }
    this.begin(v, key); if (air) this.vy = v.vy ?? 3.5; return true;
  }
  leap(v) { this.vy = v; this.y = .01; this.route = ''; G.audio.dash(); }
  // Lunging finisher on a cracked soldier or a broken officer.
  // In the middle of a string that has a heavy next, only a broken officer is worth leaving it for.
  sunder(mid) {
    const W = this.wish, base = W.l > .2 ? W.a : this.yaw, C = G.crowd; let t = null, bs = 1e9;
    for (const a of G.officers) if (a.team && a.alive && a.st === 'stun' && Math.hypot(a.x - this.x, a.z - this.z) < 7) t = { a };
    if (!t && !mid) C.near(this.x, this.z, 8, (i, d, dx, dz) => { if (C.st[i] === CRACK && !C.dead[i]) { const s = d + Math.abs(angDiff(base, Math.atan2(dx, dz))) * 3; if (s < bs) { bs = s; t = { i }; } } });
    if (!t) return false; const tx = t.a ? t.a.x : C.x[t.i], tz = t.a ? t.a.z : C.z[t.i]; this.yaw = Math.atan2(tx - this.x, tz - this.z); this.sx = this.x; this.sz = this.z; const s = t.a ? t.a.rad + 1 : .7; this.ex = tx - Math.sin(this.yaw) * s; this.ez = tz - Math.cos(this.yaw) * s; this.tg = t; this.st = 'sunder'; this.t = 0; this.done = false; this.inv = .7; this.y = 0; this.vy = 0; this.rig.play(t.a ? 'slam' : 'thrust', t.a ? .7 : .38); G.audio.whoosh(true); this.stats.sunder++; if (t.a) G.slow = .5; return true;
  }
  hit(o) {
    if (!this.alive || G.mode !== 'play') return false;
    if (this.st === 'dash' && this.t < .24) { if (this.dodgeCd <= 0 && !o.bolt) { this.dodgeCd = 2.2; this.stats.dodge++; G.slow = .85; this.gain(10); if (this.b.echo) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * .12); G.fx.burst(this.x, 1.2, this.z, 0x8affc8, 20, 6, .5, .7); } this.counter = 1.4; G.audio.slow(); G.fx.ring(this.x, 1, this.z, 3, 0x9ff8ff, .5, true); G.hud.flash('Clean dodge'); } return false; }
    if (this.inv > 0 || this.st === 'tempest' || this.st === 'sunder') return false;
    const from = Math.atan2(o.x - this.x, o.z - this.z);
    // Soldiers are guarded from every side; officers must be roughly in front.
    if (this.st === 'guard' && !o.unblock && (!o.actor || Math.abs(angDiff(this.yaw, from)) < 2.2)) {
      if (!o.bolt && !this.riding) this.yaw = from;
      if (this.t < .24) {
        this.stats.parry++; this.counter = 1.5; this.gain(12); this.inv = .3; G.hitstop = .11; G.shake = .3; G.fx.glint(this.x + Math.sin(from) * .8, 1.3, this.z + Math.cos(from) * .8); G.fx.burst(this.x + Math.sin(from), 1.3, this.z + Math.cos(from), 0xfff2c0, 22, 14, .5); G.audio.parry(); G.hud.flash('Perfect guard'); this.t = 0;
        if (o.actor) o.actor.parried(); strike({ ...this.pose, yaw: from, r: 3.6, arc: 1.5, dmg: 10 * this.dmg, kb: 8, heavy: true, src: 'hero', noActor: true }); if (this.b.ward) { this.landed(strike({ ...this.pose, r: 8, arc: 3.2, dmg: 32 * this.dmg, kb: 12, up: 5, heavy: true, noActor: true }), false); G.fx.ring(this.x, .3, this.z, 8.5, this.c.col, .45); G.audio.boom(.7); }
      } else { this.impulse(-(o.heavy ? 4.5 : 1.5), from); G.audio.block(); G.input.rumble(o.heavy ? .5 : .2, 90); G.fx.burst(this.x + Math.sin(from) * .7, 1.2, this.z + Math.cos(from) * .7, 0xffd080, 6, 7, .3); this.hp = Math.max(1, this.hp - o.dmg * .04); }
      return true;
    }
    if (this.riding) return this.steed.struck(o, from);
    const armor = this.c.armor && this.st === 'atk' && this.mv.heavy && !o.heavy; this.hp -= o.dmg; this.taken += o.dmg; this.rig.flash = 1; G.shake = Math.max(G.shake, o.heavy ? .6 : .25); G.audio.hurt(); G.hud.hurt(); this.gain(o.dmg * .18); this.hits = 0;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.st = 'dead'; this.rig.play('down'); G.game.end(false, 'You fell in battle'); return true; }
    // Heavy armour, and any warrior three moves into a string, fights through a soldier's jab. A light hit never loses the string.
    if (this.st === 'vault' && !o.heavy) return true; // a jab does not stop a warrior swinging into the saddle
    if (armor || (this.st === 'atk' && !o.heavy && !o.actor && (this.route.length > 2 || this.mv.armor))) return true; if (o.heavy) this.route = ''; else this.routeT = 1.1; this.impulse(-(o.kb || 3) * (o.heavy ? 1.3 : 1), from); if (o.heavy) { this.st = 'down'; this.t = 0; this.inv = 1.25; this.vy = 5; this.rig.play('down'); } else { this.st = 'hurt'; this.t = 0; this.inv = .5; this.rig.play('hurt', .35); } return true;
  }
  raise() { this.st = 'guard'; this.t = 0; if (this.route[0] !== 'G') this.route = ''; this.full = false; this.ix *= .3; this.iz *= .3; G.input.buf.guard = 0; this.rig.play('guard'); this.faceThreat(1); }
  // Turn the guard towards whoever is about to strike: officers first, then attacking soldiers.
  faceThreat(dt) {
    let a = null, bs = 1e9; const C = G.crowd, t = (x, z, b) => { const d = Math.hypot(x - this.x, z - this.z) + b; if (d < bs) { bs = d; a = Math.atan2(x - this.x, z - this.z); } };
    for (const o of G.officers) if (o.team && o.alive && Math.hypot(o.x - this.x, o.z - this.z) < 10) t(o.x, o.z, o.st === 'atk' ? -12 : 0);
    C.near(this.x, this.z, 6, i => { if (C.team[i] && !C.dead[i] && C.tok[i]) t(C.x[i], C.z[i], C.kind[i] === 1 ? -8 : -3); });
    if (a !== null) this.yaw = dampAng(this.yaw, a, 22, dt);
  }
  update(dt, I, camYaw) {
    const mvx = I.move.x, mvy = I.move.y, l = Math.hypot(mvx, mvy); this.wish = { l, a: camYaw + Math.atan2(-mvx, mvy) }; const W = this.wish, R = this.rig;
    const st0 = this.st; this.t += dt; for (const k of ['inv', 'counter', 'dodgeCd', 'dashCd', 'hitT']) this[k] = Math.max(0, this[k] - dt); if (!this.hitT) this.hits = 0; if (st0 !== 'atk' && st0 !== 'charge' && this.route && (this.routeT -= dt) <= 0) this.route = '';
    if (I.take('lock')) { if (this.lock) this.lock = null; else { let b = null, bd = 28; for (const a of G.officers) if (a.team && a.alive) { const d = Math.hypot(a.x - this.x, a.z - this.z); if (d < bd) { bd = d; b = a; } } this.lock = b; } } if (this.lock && (!this.lock.alive || Math.hypot(this.lock.x - this.x, this.lock.z - this.z) > 38)) this.lock = null;
    if (this.steed.update(dt, I, W, l)) { this.draw(dt); return; }
    let sp = 0; const st = this.st, can = st === 'free' || st === 'guard' || (st === 'atk' && this.hi >= this.mv.hits.length && this.t > this.mv.dur * (this.mv.cancel ?? this.mv.hits[this.mv.hits.length - 1] + .13)) || (st === 'sunder' && this.done && this.t > .24), early = st === 'atk' && (this.hi > 0 || this.t < this.mv.dur * .3), canDash = can || early || st === 'charge' || (st === 'hurt' && this.t > .12) || (st === 'down' && this.t > .32);
    // A fresh guard press interrupts almost anything. Holding guard only raises it once free, so attacks still work while it is held.
    const canGuard = this.y <= .01 && (canDash || (st === 'dash' && this.t > .16));
    I.busy = st === 'atk' || st === 'sunder';
    if (this.alive) {
      if (canDash && this.dashCd <= 0 && I.take('dash')) { if (l > .2) this.yaw = W.a; this.st = 'dash'; this.t = 0; this.dashCd = .42; this.impulse(24); R.play('dash'); G.audio.dash(); this.routeT = Math.max(this.routeT, .8); }
      else if (canGuard && st !== 'guard' && I.take('guard')) this.raise();
      else if (can && this.gauge >= 100 && I.take('tempest')) { this.st = 'tempest'; this.t = 0; this.tick = 0; this.gauge = 0; this.y = 0; this.vy = 0; R.play('cast', .6); G.audio.tempest(); G.hud.flash(this.c.moves.tempest?.name || (this.id === 'sael' ? 'Riptide' : this.id === 'brannoch' ? 'Seabreaker' : 'Wildfire')); G.fx.ring(this.x, .1, this.z, 14, this.c.col, .7); }
      else if (can && this.counter > 0 && I.q.length && this.y < .3) { if (!(I.next() === 'H' && this.sunder())) { this.counter = 0; this.route = 'C'; this.routeT = .9; this.begin(this.c.moves.ground.C, 'C'); G.fx.burst(this.x, 1.2, this.z, this.c.col, 18, 12, .6); this.inv = .4; } }
      else if (can && I.q.length) this.press(I.next(), I.held.guard ? 'G' : '');
      else if (st === 'free' && this.y <= 0 && I.take('jump')) this.leap(10.5);
      else if (st === 'atk' && this.mv.launch && can && this.y < .3 && (I.held.heavy || I.take('jump'))) { this.leap(12.5); this.st = 'free'; this.t = 0; R.stop(); }
      else if ((st === 'free' || (st === 'atk' && can)) && I.held.guard && this.y <= 0) this.raise();
    }
    switch (this.st) {
      case 'free': if (l > .1) { sp = this.c.spd * l; this.yaw = dampAng(this.yaw, W.a, 14, dt); } if (this.y > .3 && !R.clip) R.play('air'); else if (this.y <= 0 && R.name === 'air') R.stop(); break;
      case 'atk': { const v = this.mv, p = this.t / v.dur; v.tick?.(this, v, p, dt); this.write(v, p, dt); if (this.hi < v.hits.length && p >= v.hits[this.hi]) { this.land(v, this.hi === v.hits.length - 1); this.hi++; if (v.clipX && v.clipX[this.hi]) { R.play(v.clipX[this.hi], v.dur * (v.clipT || .3)); this.impulse(v.lunge); G.audio.whoosh(false, this.id); } } if (p >= 1) { this.st = 'free'; this.t = 0; R.stop(); } break; }
      case 'charge': { const full = this.t > .75; G.fx.spark(this.x + rand(-2, 2), rand(.2, 2.5), this.z + rand(-2, 2), 0, 1, 0, new THREE.Color(this.c.col), .5, .4); if (full && !this.full) { this.full = true; G.fx.ring(this.x, .1, this.z, 3, this.c.col, .3); G.audio.chime(); } if (l > .2) this.yaw = dampAng(this.yaw, W.a, 6, dt); if (!I.held.heavy || this.t > 1.6) { this.route = full ? 'full' : 'H'; this.routeT = .9; this.begin(this.c.moves.ground[this.route], this.route); this.full = false; } break; }
      case 'dash': if (this.t > .1 && I.q.length && this.press(I.next(), 'D')) break; if (this.t > .26) { this.st = 'free'; this.t = 0; R.stop(); } break;
      case 'guard': this.faceThreat(dt); if (!I.held.guard && this.t > .24) { this.st = 'free'; this.t = 0; R.stop(); } else if (l > .2) { sp = 1.8; this.moveA = W.a; } break;
      case 'plunge': if (this.y <= 0) { this.t = 0; this.st = 'atk'; const v = this.mv = { ...this.pv, key: 'H', dur: .42, hits: [0], r: this.pv.r * this.c.r * this.b.reach }; this.hi = 1; this.route = v.then || ''; this.routeT = .9; this.land(v, true); } break;
      case 'sunder': { const T = this.tg.a ? .2 : .1, u = clamp(this.t / T, 0, 1); this.x = this.sx + (this.ex - this.sx) * u; this.z = this.sz + (this.ez - this.sz) * u; if (u >= 1 && !this.done) { this.done = true; const c = this.tg; if (c.a) c.a.sundered(150 * this.dmg); else if (G.crowd.on[c.i] && !G.crowd.dead[c.i]) G.crowd.hurt(c.i, 9999, { kx: 0, kz: 0, kb: 0, up: 0, heavy: true, finish: true, src: 'hero' }); const n = strike({ ...this.pose, yaw: this.yaw, r: c.a ? 7 : 3.8, arc: c.a ? 3.2 : 1.7, dmg: 26 * this.dmg, kb: 6, heavy: true, noActor: true }); this.landed(n + 1, true, true); if (this.b.chain) { const C = G.crowd; let left = 3; C.near(this.x, this.z, 6.5, i => { if (left && C.team[i] && !C.dead[i] && C.st[i] !== CRACK && C.y[i] < .1) { left--; C.st[i] = CRACK; C.t[i] = 5; C.tok[i] = 0; } }); } G.hitstop = c.a ? .16 : .07; G.shake = .5; G.fx.ring(this.x, .8, this.z, c.a ? 8 : 4.5, this.c.col, .4); this.gain(3); this.hp = Math.min(this.maxHp, this.hp + (c.a ? 40 : 4)); } if (this.t > (this.tg.a ? .7 : .38)) { this.st = 'free'; this.t = 0; R.stop(); } break; }
      case 'hurt': if (this.t > .36) { this.st = 'free'; R.stop(); } break;
      case 'down': if (this.t > .8) { this.st = 'free'; R.stop(); } break;
      case 'tempest': this.tempest(dt); break;
    }
    if (this.y > 0 || this.vy > 0) { const hang = this.st === 'atk' && this.y > .3 ? .35 : 1; this.vy -= 27 * hang * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.carry = false; if (this.st !== 'plunge') this.route = ''; } }
    const a = this.st === 'guard' ? this.moveA || 0 : this.yaw, f = Math.exp(-(this.st === 'dash' ? 4 : this.carry && this.y > 0 ? .6 : 9) * dt); this.x += (Math.sin(a) * sp + this.ix) * dt; this.z += (Math.cos(a) * sp + this.iz) * dt; this.ix *= f; this.iz *= f;
    if (this.st === 'dash' && (this.gh = (this.gh || 0) - dt) <= 0) { this.gh = .075; G.fx.ghost(R, { life: .34, ink: .7 }); }
    if (this.st === 'dash') G.fx.spark(this.x, this.y + rand(.3, 1.6), this.z, 0, 0, 0, new THREE.Color(this.c.col), .6, .25);
    collide(this, .45); if (G.game.locked) { const b = G.bases[6], dx = this.x - b.x, dz = this.z - b.z, d = Math.hypot(dx, dz), q = b.r + 5; if (d < q) { this.x = b.x + dx / d * q; this.z = b.z + dz / d * q; if (G.time - (this.bn || -9) > 6) { this.bn = G.time; G.hud.note('The Pavilion is sealed', 'Take any four strongholds to break the ward'); } } }
    this.hp = Math.min(this.maxHp, this.hp + dt * .6 * (this.alive ? 1 : 0)); R.run += ((sp > 3 ? Math.min(1, sp / 7) : sp > 0 ? .3 : 0) - R.run) * Math.min(1, dt * 12); this.draw(dt);
  }
  draw(dt) {
    this.steed.draw(dt); const R = this.rig; R.root.position.set(this.x, this.y, this.z); R.root.rotation.y = this.yaw; R.seated = this.riding; R.air = this.y > .05 && this.st !== 'tempest'; this.watch(R, dt); this.steed.seat(R, dt); R.update(dt, this.st === 'atk' || this.st === 'sunder' ? 38 : 20); R.root.updateMatrixWorld(true); this.steed.lines(R);
    const on = (this.st === 'atk' && this.t / this.mv.dur < .8) || this.st === 'sunder' || this.st === 'tempest' || this.st === 'plunge'; this.trails.forEach((t, i) => t.update(on, R.blades[i], dt)); const v = new THREE.Vector3(); R.j.spine.localToWorld(v.set(.1, .46, -.16)); this.sashes[0].update(v, this.yaw, dt); R.j.spine.localToWorld(v.set(-.12, .46, -.16)); this.sashes[1].update(v, this.yaw + .25, dt);
  }
  // stroke: { style, size } is how the move's first swing sounds; cuts: [[share of the move, style, size], ...] are further swings inside it.
  // A move's own brushwork: ink: [[share of the move, (hero, G.fx, PATH) => ...], ...] in order of time. ghost: seconds between wet outlines left behind.
  write(v, p, dt) { if (v.cuts) { v.ck ??= 0; while (v.ck < v.cuts.length && p >= v.cuts[v.ck][0]) { const [, style, size] = v.cuts[v.ck++]; G.audio.whoosh(v.heavy, this.id, { style, size }); } } if (v.ink) { v.ik ??= 0; while (v.ik < v.ink.length && p >= v.ink[v.ik][0]) v.ink[v.ik++][1](this, G.fx, PATH, v); } if (v.ghost && (v.gt = (v.gt ?? 0) - dt) <= 0 && p < .8) { v.gt = v.ghost; G.fx.ghost(this.rig, { life: .4, ink: .75 }); } }
  // Whoever the hero's eyes are on: the locked foe, else the nearest threat ahead, looked up a few times a second
  watch(R, dt) {
    if (this.lock?.alive) { R.look = this.lock; return; } if ((this.eye = (this.eye || 0) - dt) > 0) return; this.eye = .2; let b = null, bd = 11; if (G.mode === 'play') { for (const a of G.officers) if (a.team && a.alive) { const d = Math.hypot(a.x - this.x, a.z - this.z); if (d < 16 && d - 6 < bd) { bd = d - 6; b = a; } } const C = G.crowd; C.near(this.x, this.z, 9, (i, d, dx, dz) => { if (C.team[i] && !C.dead[i] && d + Math.abs(angDiff(this.yaw, Math.atan2(dx, dz))) * 2 < bd) { bd = d; b = { x: C.x[i], z: C.z[i], y: 1.3 }; } }); } R.look = b;
  }
  land(v, last) {
    const p = this.pose, col = this.c.col, n = v.r <= 0 ? 0 : strike({ ...p, pull: v.pull, stun: v.stun, pop: v.pop, r: v.r, arc: v.arc, dmg: v.dmg * this.dmg, kb: last ? v.kb : v.kb * .4, up: v.up || 0, h: v.h, heavy: v.heavy, brk: v.brk }); this.landed(n, true, v.heavy); const fx = this.x + Math.sin(this.yaw) * v.r * .5, fz = this.z + Math.cos(this.yaw) * v.r * .5;
    v.hit?.(this, v, this.hi, n);
    if (v.ink) { if (v.wave) G.fx.wave({ ...p, x: fx, z: fz, dmg: 24 * this.dmg, heavy: true, up: 4, col }); if (v.wave || v.quake) { G.shake = v.quake ? .6 : .4; G.audio.boom(v.quake ? 1 : .6); } if (this.c.fire && last && v.heavy) G.fx.zone({ ...p, x: fx, z: fz, r: 3, l: 3, dmg: 7 * this.dmg, col: 0xff8a20 }); return; } // a move with its own ink draws nothing borrowed
    if (v.ring) G.fx.ring(this.x, .5, this.z, v.r, col, .35);
    if (v.wave) { G.fx.wave({ ...p, x: fx, z: fz, dmg: 24 * this.dmg, heavy: true, up: 4, col }); G.shake = .4; G.audio.boom(.6); }
    if (v.quake) { G.fx.ring(this.x, .1, this.z, v.r, col, .5); G.fx.ring(this.x, .1, this.z, v.r * .6, 0xffffff, .35); G.fx.burst(this.x, .3, this.z, col, 40, 15, .6, .6); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + this.yaw, r = v.r * .6; G.fx.pillar(this.x + Math.sin(a) * r, this.z + Math.cos(a) * r, .9, 5, col, .45); } G.shake = .7; G.audio.boom(1); }
    if (this.c.fire && last && v.heavy) G.fx.zone({ ...p, x: fx, z: fz, r: 3, l: 3, dmg: 7 * this.dmg, col: 0xff8a20 });
  }
  tempest(dt) {
    const T = this.t, col = this.c.col; if (this.c.moves.tempest) { this.inv = .5; if (this.c.moves.tempest.update(this, dt, T)) { this.st = 'free'; this.t = 0; this.rig.stop(); } return; } this.inv = .5; if (T > .5) this.rig.play('spin', .3), this.rig.ct = (T * 3.6 % 1) * .165 + .06; this.tick -= dt;
    if (T > .45 && T < 2.7 && this.tick <= 0) { this.tick = .16; const n = strike({ ...this.pose, r: 10, arc: 3.2, dmg: 17 * this.dmg, kb: this.id === 'brannoch' ? 2 : 6, pull: this.id !== 'brannoch', up: rand() < .3 ? 6 : 0, h: 9 }); this.landed(n, false); G.shake = .3; const a = rand(TAU), r = rand(3, 9); G.fx.pillar(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r, rand(.6, 1.6), rand(5, 11), col, .4); G.fx.ring(this.x, rand(.2, 2), this.z, 10, col, .35); if (this.id === 'ione') G.fx.zone({ ...this.pose, x: this.x + Math.cos(a) * r, z: this.z + Math.sin(a) * r, r: 2.5, l: 3.5, dmg: 7 * this.dmg, col: 0xff8a20 }); if (this.id === 'sael') G.fx.wave({ ...this.pose, yaw: a, dmg: 12 * this.dmg, up: 4, col }); }
    if (T > 2.95) { const n = strike({ ...this.pose, r: 15, arc: 3.2, dmg: 95 * this.dmg, kb: 17, up: 10, heavy: true, h: 9, brk: 40 }); this.landed(n, true, true); G.fx.ring(this.x, .1, this.z, 16, col, .7); G.fx.ring(this.x, .1, this.z, 10, 0xffffff, .5); G.fx.pillar(this.x, this.z, 4, 22, col, .7); G.fx.burst(this.x, 1, this.z, col, 90, 24, .8, .8); G.audio.boom(1.4); G.shake = 1.1; G.hitstop = .12; this.st = 'atk'; this.mv = { dur: .5, hits: [0] }; this.hi = 1; this.t = 0; this.rig.play('slam', .6); this.rig.ct = .25; }
  }
}
