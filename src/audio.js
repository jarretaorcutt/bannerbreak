// Sound for a world of ink and paper. One slow piece of music (score.js) and, around it, quiet unpitched brush and paper noises (timbre.js).
// Rules: nothing outside the score plays a tune; a fight adds layers to the same piece and never a second one; warnings pass over everything.
// Mixing: blows share one gentle bus that thins itself out when crowded, warnings go round it and push the rest down, a limiter guards the end.
import { G, clamp, rand } from './state.js';
import { BOOK, RATE, flute, hz } from './timbre.js';
import { BEAT, SCORES, TURN, UNDER, SKINS, LAYERS } from './score.js';
const TRIM = { music: 1.9, ink: .34 }; // the balance of the whole game: the music carries, the ink sits around it
const HALF = BEAT / 2, SECTION = 64, LOOK = .3, VOICES = 16;
const PAN = { string: .1, wind: -.2, under: -.12, skin: 0, bow: .15, bed: 0, bowl: -.05 }, WET = { string: .5, wind: .6, under: .35, skin: .22, bow: .4, bed: .1, bowl: .5 };
for (const id in SCORES) SCORES[id].form.forEach((s, i) => { for (const w of ['flute', 'again']) s[w].forEach((q, j) => { q.name = `wind ${id} ${i} ${w} ${j}`; BOOK[q.name] = () => flute(q, BEAT, i * 20 + j + (w === 'again' ? 10 : 1)); }); }); TURN.good.flute.name = 'wind good'; BOOK['wind good'] = () => flute(TURN.good.flute, BEAT, 99);
// Sounds are worked out once, a few milliseconds at a time while the title is up. Anything wanted sooner is made on the spot.
const bufs = {}, sound = k => { if (!bufs[k]) { const y = BOOK[k](), b = bufs[k] = new AudioBuffer({ length: y.length, sampleRate: RATE, numberOfChannels: 1 }); b.copyToChannel(y, 0); } return bufs[k]; };
const noiseBuffer = () => { const y = new Float32Array(RATE).map(() => Math.random() * 2 - 1), b = new AudioBuffer({ length: RATE, sampleRate: RATE, numberOfChannels: 1 }); b.copyToChannel(y, 0); return b; };
export function prepare(done) { const L = Object.keys(BOOK); const go = () => { const t = performance.now(); while (L.length && performance.now() - t < 6) sound(L.shift()); if (L.length) setTimeout(go, 24); else done?.(); }; setTimeout(go, 300); }
export class Audio {
  constructor() {
    this.heat = 0; this.last = {}; this.vol = { sfx: .8, music: .55 }; this.ends = []; this.pick = {}; this.busy = this.busyT = 0; this.state = 0; this.step = 0; this.root = 'D'; this.sc = SCORES.valley;
    if (typeof AudioBuffer === 'undefined') return; prepare(); const wake = () => { if (G.bot !== 'fast') this.start(); }; for (const e of ['pointerdown', 'keydown', 'click']) addEventListener(e, wake, { once: true }); // browsers allow sound only after a press
  }
  level(id) { const s = SCORES[id] || SCORES.valley; if (s === this.sc) return; this.sc = s; this.step = 0; this.turn = this.pend = null; this.root = 'D'; } // each level has its own piece; what is already ringing dies away
  start() { if (this.ctx) { this.ctx.resume(); return; } const AC = window.AudioContext; if (!AC) return; this.build(new AC()); setInterval(() => this.tick(), 60); document.addEventListener('visibilitychange', () => document.hidden ? this.ctx.suspend() : this.ctx.resume()); }
  build(c) {
    this.ctx = c; const gain = (v, ...to) => { const g = c.createGain(); g.gain.value = v; for (const t of to) g.connect(t); return g; }, comp = (th, ratio, at, rel, to) => { const k = c.createDynamicsCompressor(); k.threshold.value = th; k.ratio.value = ratio; k.knee.value = 10; k.attack.value = at; k.release.value = rel; k.connect(to); return k; }, soft = (f, to) => { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.Q.value = -3; l.connect(to); return l; };
    // Straight up to .7, then bending towards .97: never clips
    const clip = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024 * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .7 ? a : .7 + .27 * Math.tanh((a - .7) / .27)); } clip.curve = cv; clip.connect(c.destination); const pre = gain(.5, clip), end = comp(-9, 6, .004, .2, pre);
    this.sfx = gain(this.vol.sfx, end); this.mus = gain(this.vol.music, end); this.warn = gain(this.vol.sfx, pre); this.sfxD = gain(1, this.sfx); this.musD = gain(1, gain(TRIM.music, this.mus)); this.hits = soft(5200, comp(-22, 2.5, .006, .18, gain(TRIM.ink, this.sfxD)));
    // One small room for everything: soft walls, the top going first
    const n = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = i / n, k = .5 * (1 - u) ** 3 + .04; a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; q[i] = b / Math.sqrt(k) * Math.exp(-6 * u) * (1 - u) * Math.min(1, i / (c.sampleRate * .012)); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const lo = c.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 140; this.rev.connect(lo); lo.connect(gain(.9, end)); this.wetS = gain(this.vol.sfx, this.rev); this.wetM = gain(this.vol.music, this.rev); this.hits.connect(gain(.03, this.wetS));
    this.layer = {}; for (const k in LAYERS) { const p = c.createStereoPanner(); p.pan.value = PAN[k]; p.connect(this.musD); p.connect(gain(WET[k] * TRIM.music, this.wetM)); this.layer[k] = gain(LAYERS[k][0], p); }
    this.breath = gain(.0001, this.layer.bed); const s = c.createBufferSource(); s.buffer = sound('bed'); s.loop = true; s.connect(this.breath); s.start(); this.step = 0; this.next = c.currentTime + .15; this.clock = c.currentTime;
  }
  setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; if (k === 'sfx') this.sfx.gain.value = this.warn.gain.value = this.wetS.gain.value = v; else this.mus.gain.value = this.wetM.gain.value = v; }

  // ---------------------------------------------------------------- playing one sound
  gate(k, t) { const n = this.ctx ? this.ctx.currentTime : 0; if (!this.ctx || G.bot === 'fast' || n - (this.last[k] ?? -1) < t) return false; this.last[k] = n; return true; }
  far(x, z) { return x === undefined || !G.hero ? 1 : clamp(1.15 - Math.hypot(x - G.hero.x, z - G.hero.z) / 32, 0, 1); }
  // Where something at x, z sits between left and right
  side(x, z) { const c = G.camera; if (x === undefined || !c || !G.hero) return 0; const e = c.matrixWorld.elements; return clamp(((x - G.hero.x) * e[0] + (z - G.hero.z) * e[2]) / 13, -.6, .6); }
  voice(name, g, out, { t = this.ctx.currentTime, rate = 1, pan = 0, curve, soft = 0 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = sound(name); s.playbackRate.value = rate; if (curve) s.playbackRate.setValueCurveAtTime(curve, t, 3); if (soft) { a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + soft); } else a.gain.value = g;
    s.connect(a); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; a.connect(p); p.connect(out); } else a.connect(out); s.start(t); return a;
  }
  // One of n versions of a sound, never the same twice running
  vary(k, n) { let i = Math.random() * n | 0; if (i === this.pick[k]) i = (i + 1) % n; this.pick[k] = i; return `${k} ${i}`; }
  // The more has sounded in the last moment, the quieter the next one is. Returns 0 when there is no room left.
  room(w = 1, keep = false) { const n = this.ctx.currentTime, E = this.ends; let k = 0; for (const e of E) if (e > n) E[k++] = e; E.length = k; this.busy *= Math.exp((this.busyT - n) / .55); this.busyT = n; if (!keep && (k >= VOICES || Math.random() < (this.busy - 4.5) * .16)) return 0; this.busy += w; E.push(n + .35); return 1 / Math.sqrt(1 + this.busy * .3); }
  // Ink, brush and paper: always a little different in pitch and level
  ink(name, g, o = {}) { if (g > .004) this.voice(name, g * rand(.82, 1.12), this.hits, { ...o, rate: (o.rate || 1) * rand(.93, 1.07) }); }
  duck(p, v, hold, back) { const t = this.ctx.currentTime; p.gain.cancelScheduledValues(t); p.gain.setTargetAtTime(v, t, .012); p.gain.setTargetAtTime(1, t + hold, back); }
  depth() { const H = G.hero; if (!H) return 1; const r = H.st === 'atk' && H.mv?.key || H.route || ''; return clamp((r[0] === 'C' ? 2 : 0) + r.replace('full', 'HH').length, 1, 7); }

  // ---------------------------------------------------------------- the hero's brush
  // What kind of stroke this looks like, when the caller does not say
  style(heavy) { const H = G.hero, v = H?.mv; if (H?.st === 'plunge') return 'slam'; if (!v || H.st !== 'atk') return heavy ? 'sweep' : 'flick'; return v.launch ? 'rise' : v.quake ? 'slam' : v.arc > 2.6 ? 'spin' : v.arc < .8 ? 'thrust' : heavy ? 'sweep' : 'flick'; }
  // o may say { size: 0..1, style: 'flick' | 'sweep' | 'spin' | 'thrust' | 'slam' | 'rise' }: bigger is slower, lower and nearer
  whoosh(h, id, o = {}) {
    const H = G.hero; if (!id && H?.st === 'sunder' && H.t === 0) id = H.id; if (id && !BOOK[`stroke ${id} sweep 0`]) id = 'sael'; if (!this.gate(id ? 'w' : 'wo', id ? .06 : .16)) return; const m = this.room(.7, !!id); if (!m) return; if (!id) { this.ink(this.vary('stroke foe sweep', 3), (h ? .2 : .13) * m); return; }
    const size = clamp(o.size ?? (h ? .65 : .25), 0, 1), k = BOOK[`stroke ${id} ${o.style} 0`] ? o.style : this.style(h), g = { sael: .3, brannoch: .56, ione: .46 }[id]; this.ink(this.vary(`stroke ${id} ${k}`, 3), g * (.7 + .6 * size) * Math.sqrt(m), { rate: 1.14 - .32 * size });
  }
  // n is how many were struck at once: more bodies make one deeper, longer blow rather than more of them. o as for whoosh.
  hit(h, x, z, n = 1, id = G.hero?.id, o = {}) {
    const g = this.far(x, z); if (!g || !this.gate(!id ? 'ha' : h ? 'hh' : 'h', !id ? .14 : .07)) return; const m = this.room(id ? 1 : .6, !!id); if (!m) return; const pan = this.side(x, z); if (!id) { this.ink(this.vary('pat foe', 4), .17 * g * g * m, { pan }); return; }
    const size = clamp(o.size ?? Math.log2(Math.max(1, n)) / 4.5, 0, 1), k = BOOK[`pat ${id} 0`] ? id : 'sael'; if (!h) { this.ink(this.vary('pat ' + k, 4), .84 * (.85 + .4 * size) * g * m, { pan, rate: 1.08 - .2 * size }); return; }
    this.ink(this.vary('press ' + k, 4), 1.1 * (.8 + .45 * size) * g * Math.sqrt(m), { pan, rate: 1.06 - .22 * size }); if (this.depth() > 2) this.accent();
  }
  // A long string may close on one soft note of the chord that is already sounding, on the next eighth, and seldom
  accent() { if (this.turn || this.pend || !this.gate('f', 6)) return; const C = this.sc.chord[this.root], n = this.ctx.currentTime + .03; let t = this.next; while (t - HALF > n) t -= HALF; while (t < n) t += HALF; this.voice('silk ' + C[Math.random() < .5 ? 2 : 4], .34, this.layer.under, { t }); }
  // A soldier bursting back into ink. A handful at once is one bigger splash.
  shatter(x, z, n = 1) { const g = this.far(x, z); if (!g || !this.gate('s', .1)) return; const m = this.room(1); if (!m) return; const many = n > 3, k = clamp(Math.log2(n) / 5, 0, 1); this.ink(many ? this.vary('gush', 4) : this.vary('burst', 7), (many ? .5 : .32) * (1 + .3 * k) * g * m, { pan: this.side(x, z), rate: rand(.9, 1.12) * (1 - .15 * k) }); }
  // A soldier splitting but not yet broken: a dry crease, so it can be told from a burst
  crack(x, z) { const g = this.far(x, z); if (g && this.gate('k', .12)) this.ink(this.vary('crease', 4), .42 * g, { pan: this.side(x, z) }); }
  sunder(big) { if (!this.gate('x', .1)) return; this.room(3, true); this.ink('tear', big ? .6 : .42, { rate: big ? .8 : 1 }); this.ink(this.vary('wash', 3), big ? .75 : .5); this.duck(this.musD, .75, .2, .4); }

  // ---------------------------------------------------------------- guard, warnings, harm
  block() { if (this.gate('b', .1)) this.ink(this.vary('guard', 3), .5); }
  // A clean guard: the bowl, once
  parry() { if (this.gate('p', .15)) { this.voice('ring', .55, this.warn); this.voice('ring', .2, this.wetS); this.ink('guard 0', .4); this.duck(this.sfxD, .6, .15, .2); this.duck(this.musD, .7, .3, .4); } }
  // White, can be guarded: one soft tap on hollow wood, and in a crowd the first is the loudest. Red, must be dodged: two low knocks, close together. Each has its own gate so neither can hide the other.
  tell(red) { if (!this.gate(red ? 'tr' : 'tw', red ? .3 : .12)) return; this.duck(this.sfxD, red ? .35 : .5, red ? .32 : .16, .12); this.duck(this.musD, red ? .5 : .65, red ? .36 : .2, .25); const n = this.ctx.currentTime, k = red ? 1 : clamp((n - (this.told ?? -9)) / 1.2, .45, 1); if (!red) this.told = n; this.voice(red ? 'knocks' : 'clack', red ? 1.05 : .78 * k, this.warn, { rate: red ? rand(.985, 1.015) : rand(.95, 1.05) }); this.voice(red ? 'knocks' : 'clack', .1 * k, this.wetS); }
  hurt() { if (this.gate('u', .15)) { this.ink('hurt', .95); this.duck(this.musD, .7, .15, .3); } }
  dash() { if (this.gate('d', .1)) this.ink(this.vary('silk step ' + (BOOK[`silk step ${G.hero?.id} 0`] ? G.hero.id : 'sael'), 3), .32); }

  // ---------------------------------------------------------------- the larger moments
  boom(s = 1, x, z) { const g = this.far(x, z) * Math.min(1.2, s); if (!g || !this.gate('m', .14)) return; const m = this.room(1.4, true); this.ink(this.vary('wash', 3), .85 * g * m, { pan: this.side(x, z) * .6, rate: 1.2 - .28 * Math.min(1.3, s) }); }
  slow() { if (this.gate('l', .4)) { this.ink('inhale', .34); this.voice('bowl', .4, this.wetS, { rate: 2, soft: .25 }); } }
  // Good news and a full charge: a drop falling into the ink jar, on the notes of the score
  chime() { const n = this.ctx?.currentTime - (this.last.c ?? -9); if (this.gate('c', .25)) this.voice(n > 4 ? 'drop' : 'drip', n > 4 ? .4 : .28, this.sfxD); }
  tempest() { if (this.gate('e', .5)) { this.room(3, true); this.ink('gale', .62); this.voice('low skin 0', .3, this.sfxD); } }
  // The day turns, for better or worse: the score itself answers, from its next beat, then goes on
  fanfare(win) { if (this.ctx && G.bot !== 'fast') this.pend = win ? 'good' : 'bad'; }

  // The keld underneath, and calling it
  hoof(g = 1) { if (this.gate('mh', .06)) this.ink(this.vary('hoof', 4), .3 * g); }
  cry() { if (this.gate('mc', 1.2)) this.ink('cry', .26); }
  whistle() { if (this.gate('mw', .3)) this.voice('whistle', .2, this.hits); }
  // Plain noise and plain tone, for anything that still shapes its own sound: softened, and on the same bus as the rest
  n(f, q, d, g, type = 'bandpass', f2 = f, t = this.ctx.currentTime, out = this.hits, att = .004) { const c = this.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.hiss ||= noiseBuffer(); s.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + d); this.fade(a, g, t, att, d); s.connect(l).connect(a).connect(out); s.start(t, rand(.8)); s.stop(t + d + .05); }
  o(f, d, g, type = 'sine', f2 = f, t = this.ctx.currentTime, out = this.hits, wet, att = .006) { const c = this.ctx, s = c.createOscillator(), a = c.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); this.fade(a, g * .6, t, att, d); s.connect(a).connect(out); s.start(t); s.stop(t + d + .05); }
  fade(a, g, t, att, d) { a.gain.setValueAtTime(.0004, t); a.gain.exponentialRampToValueAtTime(Math.max(.0005, g), t + att); a.gain.exponentialRampToValueAtTime(.0004, t + d); }

  // ---------------------------------------------------------------- the score
  // How much is going on: 0 quiet (menus), 1 walking, 2 fighting, 3 danger or a general
  want() { const H = G.hero, n = G.near || 0; if (G.mode !== 'play' || !H || G.game?.over) return 0; const foe = G.officers.some(o => o.team && o.alive && Math.hypot(o.x - H.x, o.z - H.z) < 16); return foe || n > 24 || H.hp < H.maxHp * .25 ? 3 : n > 3 ? 2 : 1; }
  tick() {
    const c = this.ctx, now = c.currentTime; if (c.state !== 'running') return; if (this.next < now - .3) this.next = now + .08; const w = this.want() / 3, dt = Math.min(1, now - this.clock); this.clock = now; this.heat += (w - this.heat) * (1 - Math.exp(-dt / (w > this.heat ? 2.2 : 6)));
    while (this.next < now + LOOK) { this.eighth(this.step++, this.next); this.next += HALF; }
  }
  // Layers come and go only at bar lines, one step at a time, over a second or two
  bar(b, t) {
    const x = this.heat * 3, was = this.state; if (x > was + .55) this.state++; else if (x < was - .55) this.state--; if (this.state !== was || !b) for (const k in this.layer) this.layer[k].gain.setTargetAtTime(LAYERS[k][this.state], t, this.state > was ? .7 : 1.6);
    if (b % 4 === 0) this.breath.gain.setTargetAtTime(.3, t, 2.2); if (b % 4 === 2) this.breath.gain.setTargetAtTime(.05, t, 2.2); if (b === 0 || (b === 4 && this.state < 2)) this.voice('bowl', .3, this.layer.bowl, { t }); if (this.state === 3) this.voice('bow', .4, this.layer.bow, { t, rate: hz(this.sc.chord[this.root][0]) / 110 });
  }
  eighth(s, t) {
    const sec = (s / SECTION | 0) % this.sc.form.length, again = (s / SECTION / this.sc.form.length | 0) % 2, S = this.sc.form[sec], i = s % SECTION, b = i >> 3, at = i % 8 / 2, B = i / 2, L = this.layer; this.root = this.turn ? this.turn.root : S.roots[b]; if (!(i % 8)) this.bar(b, t);
    if (this.pend && !(s % 2)) { this.turn = { ...this.sc.turn[this.pend], at: s }; this.pend = null; this.root = this.turn.root; this.wind?.gain.cancelScheduledValues(t); this.wind?.gain.setTargetAtTime(0, t, .15); }
    if (this.turn && s - this.turn.at >= 16) this.turn = null; const T = this.turn, q = T ? (s - T.at) / 2 : B; for (const e of (T || S).string) if (e.b >= q && e.b < q + .5) this.silk(e, t + (e.b - q) * BEAT);
    for (const p of T ? T.flute ? [T.flute] : [] : again ? [...S.flute, ...S.again] : S.flute) if (p[0][0] >= q && p[0][0] < q + .5) { this.wind = this.voice(p.name, .4, L.wind, { t: t + (p[0][0] - q) * BEAT }); this.wind.gain.setValueAtTime(.4, t); }
    if (T) for (const [e, v] of T.skin) if (e === q) this.voice(this.vary('low skin', 3), v / 9 * .8, L.skin, { t });
    const U = UNDER[this.state], K = SKINS[this.state]; for (const [e, n, v] of U[b % U.length]) if (e === at) this.voice('silk ' + this.sc.chord[this.root][n], v / 9 * rand(.42, .5), L.under, { t: t + rand(.012) });
    for (const [e, k, v] of K[b % K.length]) if (e >= at && e < at + .5) this.voice(this.vary(k === 'swish' ? k : k + ' skin', 3), v / 9 * (k === 'swish' ? .28 : .85) * rand(.9, 1.05), L.skin, { t: t + (e - at) * BEAT + rand(.006) });
  }
  // One plucked note of the tune. / slides up into it from the note below, ~ lets it sway while it rings
  silk({ n, v, up, shake, air }, t) {
    const r = 2 ** (rand(-2, 2) / 1200); let curve; if (up || shake) { curve = new Float32Array(300); for (let i = 0; i < 300; i++) { const x = i / 100, a = up ? -this.sc.reach[n[0]] * (x < .1 ? 1 : x > .19 ? 0 : .5 + .5 * Math.cos(Math.PI * (x - .1) / .09)) : 0, w = shake ? .09 * Math.sin(29 * (x - .5)) * clamp((x - .5) * 1.5, 0, 1) * (1 - x / 3) : 0; curve[i] = r * 2 ** ((a + w) / 12); } }
    this.voice((air ? 'air ' : 'silk ') + n, v * (air ? .5 : .62), this.layer.string, { t: t + (up ? 0 : rand(.012)), rate: r, curve });
  }
}
