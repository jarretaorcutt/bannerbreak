// Every sound in the game, worked out from numbers once and kept: silk strings, bamboo flute, skins, a bowl, and ink on paper.
// Nothing here touches the browser. BOOK maps a name to a function that returns the samples; audio.js asks for them by name.
export const RATE = 24000; // enough for a soft palette: nothing in it lives above 8 kHz
const TAU = Math.PI * 2, N = s => Math.round(s * RATE), sin = Math.sin, exp = Math.exp, abs = Math.abs, NAMES = { C: 0, D: 2, e: 3, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = n => 440 * 2 ** ((NAMES[n[0]] + 12 * (+n[1] + 1) - 69) / 12);
const dice = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seedOf = s => { let h = 7; for (const c of s) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h; };
const noise = (n, r) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = r() * 2 - 1; return y; };

// ---------------------------------------------------------------- tools
// A filter whose centre moves: fc(u) in Hz for u from 0 to 1. kind 'low' or 'band'
function filter(x, fc, q, kind = 'band') {
  const n = x.length, y = new Float32Array(n), k = 1 / q, low = kind === 'low'; let a = 0, b = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i++) {
    if (i % 24 === 0) { const g = Math.tan(Math.PI * Math.min(.45, Math.max(20, typeof fc === 'number' ? fc : fc(i / n)) / RATE)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    const v3 = x[i] - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b; y[i] = low ? v2 : v1 * k;
  } return y;
}
// Sets the loudest 50 ms to a fixed level, so gains elsewhere mean what they say, and rounds both ends off
function level(y, r = .2, a = .002, b = .02) {
  const w = N(.05), n = y.length, na = N(a), nb = Math.min(n, N(b)); let s = 0, m = 0; for (let i = 0; i < n; i++) { s += y[i] * y[i]; if (i >= w) s -= y[i - w] * y[i - w]; if (s > m) m = s; }
  const g = r / Math.sqrt(m / w + 1e-12); for (let i = 0; i < n; i++) y[i] *= g * (i < na ? .5 - .5 * Math.cos(Math.PI * i / na) : 1) * (i >= n - nb ? .5 + .5 * Math.cos(Math.PI * (i - n + nb + 1) / nb) : 1); return y;
}
const mix = (y, x, g = 1, at = 0) => { const k = N(at), e = Math.min(y.length, k + x.length); for (let i = k; i < e; i++) y[i] += x[i - k] * g; return y; };
// The same, with each part brought to one level first, so a recipe reads as proportions
const add = (y, x, g, at) => mix(y, level(x, 1, .0004, .006), g, at);
// Dying partials: [frequency, strength, seconds to fade by 60 dB]
const modes = (sec, L, at = .001) => { const y = new Float32Array(N(sec)); for (const [f, a, d] of L) for (let i = 0; i < y.length; i++) { const t = i / RATE; y[i] += a * sin(TAU * f * t) * exp(-6.91 * t / d) * (1 - exp(-t / at)); } return y; };
// A bubble closing under water: it climbs as it nears the surface
const bubble = (f, rise, d) => { const y = new Float32Array(N(d * 1.5)); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / RATE; p += TAU * f * (1 + rise * (1 - exp(-t / (d * .5)))) / RATE; y[i] = sin(p) * exp(-6.91 * t / d) * (1 - exp(-t / .002)); } return y; };
// A falling thump: a loose skin or a wet pad of paper
const thump = (sec, f0, f1, tau, drop = .025) => { const y = new Float32Array(N(sec)); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / RATE; p += TAU * (f1 + (f0 - f1) * exp(-t / drop)) / RATE; const v = sin(p); y[i] = (v + .25 * v * abs(v) + .16 * sin(2 * p)) * exp(-t / tau) * (1 - exp(-t / .003)); } return y; };
const shaped = (y, e) => { const n = y.length; for (let i = 0; i < n; i++) y[i] *= e(i / RATE, i / n); return y; };
// Small dry snaps scattered in time, each one ringing the paper for a moment
function crackle(sec, rate, lo, hi, env, r) { const y = new Float32Array(N(sec)); let t = r() / rate; while (t < sec) { const g = env(t / sec) * (.25 + .75 * r() ** 2), f = lo * (hi / lo) ** r(), k = N(t), d = N(.0022 + .002 * r()); for (let i = 0; i < d * 4 && k + i < y.length; i++) y[k + i] += g * sin(TAU * f * i / RATE) * exp(-i / d) * Math.min(1, i / 6); t += -Math.log(1 - r() * .98) / rate; } return y; }

// ---------------------------------------------------------------- the instruments
// A plucked silk string: a loop of string fed by a finger already coloured by the hollow board under it
const BOARD = [[104, .5, .13], [159, .7, .12], [236, 1, .1], [318, .75, .1], [415, .7, .08], [555, .6, .07], [742, .5, .055]];
function silk(f, sec, { soft = .5, pos = .13, t60 = 5, hi = .5, nail = .3, seed = 1 } = {}) {
  const n = N(sec), y = new Float32Array(n), r = dice(seed), D = RATE / f, m = N(.3), x = new Float32Array(m), w = Math.max(4, Math.round(RATE * (.00012 + .0006 * soft))), d = Math.max(1, Math.round(pos * D)), scratch = filter(noise(N(.012), r), 2200, .7);
  for (let i = 0; i < w; i++) { const p = (1 - Math.cos(TAU * (i + 1) / (w + 1))) * 4 / w; x[i] += p; x[i + d] -= p; } for (let i = 0; i < scratch.length; i++) x[i] += scratch[i] * exp(-i / RATE / .002) * nail * .5;
  const e = Float32Array.from(x); for (const [bf, ba, bd] of BOARD) { const q = exp(-6.91 / (bd * RATE)), c1 = 2 * q * Math.cos(TAU * bf / RATE), c2 = -q * q, g = 3.4 * ba * (1 - q) * sin(TAU * bf / RATE); let u = 0, v = 0; for (let i = 0; i < m; i++) { const z = x[i] * g + c1 * u + c2 * v; v = u; u = z; e[i] += z; } }
  // Two planes of vibration a hair apart give the slow shimmer and the quick-then-slow fade of a real string
  for (const [cents, life, gain] of [[-.5, .5, .7], [.9, 1.4, .42]]) {
    const F = f * 2 ** (cents / 1200), T = t60 * life, w4 = TAU * 4000 / RATE, w0 = TAU * F / RATE, ratio = 10 ** (-3 / (F * Math.min(hi, T * .9)) + 3 / (F * T)), z = Math.min(.5, (1 - ratio * ratio) / (1 - Math.cos(w4))), s = .5 - Math.sqrt(Math.max(0, .25 - z / 2)), H = Math.sqrt(1 - 2 * s * (1 - s) * (1 - Math.cos(w0))), g = Math.min(.99995, 10 ** (-3 / (F * T)) / H);
    const left = RATE / F - Math.atan2(s * sin(w0), 1 - s + s * Math.cos(w0)) / w0, M = Math.floor(left - .5), fr = left - M, c = (1 - fr) / (1 + fr), B = new Float32Array(1024); let x1 = 0, lz = 0, az = 0;
    for (let i = 0; i < n; i++) { const x0 = B[i - M & 1023], l = g * ((1 - s) * x0 + s * x1); x1 = x0; const a = c * l + lz - c * az; lz = l; az = a; const o = (i < m ? e[i] : 0) + a; B[i & 1023] = o; y[i] += o * gain; }
  }
  const hp = exp(-TAU * Math.max(35, f * .4) / RATE); let a = 0, b = 0, sum = 0; for (let i = 0; i < n; i++) { const v = y[i]; b = hp * (b + v - a); a = v; y[i] = b; } const k = N(.3); for (let i = 0; i < k; i++) sum += y[i] * y[i]; const G = .16 / Math.sqrt(sum / k), t = N(.5); for (let i = 0; i < n; i++) y[i] *= G * Math.min(1, i / 8) * (i > n - t ? ((n - i) / t) ** 2 : 1); return y;
}
// A bamboo flute playing one whole phrase, so notes slide into each other and share a breath. Q is [beat, note, beats, strength]
export function flute(Q, beat, seed) {
  const at = Q[0][0], end = Q[Q.length - 1], n = N((end[0] + end[2] - at) * beat + .5), y = new Float32Array(n), r = dice(seed), pow = Math.pow; let k = -1, lf = Math.log2(hz(Q[0][1])) - .12, a = 0, ph = 0, vp = 0, w1 = 0, w2 = 0, w3 = 0, slow = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, air = 0, chiff = 0, tf = 0, len = 1, beg = 0, v = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, nx = Q[k + 1]; if (nx && t >= (nx[0] - at) * beat) { k++; const q = Q[k]; tf = Math.log2(hz(q[1])); len = q[2] * beat; beg = t; v = q[3]; chiff = k && Q[k - 1][0] + Q[k - 1][2] >= q[0] - .01 ? .3 : 1; }
    const u = (t - beg) / len, want = u < 1 ? v * (.62 + .38 * sin(Math.PI * Math.min(1, u * 1.25 + .1))) : 0; a += (want - a) * (want > a ? .0007 : .00055); chiff *= .99985; lf += (tf - lf) * .0012;
    const z = r() * 2 - 1; slow += (z - slow) * .0004; w1 += (z - w1) * .006; w2 += (r() * 2 - 1 - w2) * .006;
    vp += TAU * (4.6 + slow * 30) / RATE; const deep = Math.min(1, Math.max(0, (t - beg - .45) * 1.6)) * Math.min(1, a * 1.6), vib = sin(vp) * deep, f = 2 ** (lf + (12 * vib + slow * 160 - 14 * Math.max(0, 1 - a * 2.4)) / 1200); ph += TAU * f / RATE; if (ph > TAU) ph -= TAU; const A = a * (1 + .12 * sin(vp + .8) * deep + w1 * .5);
    // Tone, then breath held in the same pipe (noise swept round the note), then open air at the mouth
    const s1 = sin(ph), s2 = sin(2 * ph); air += (z - air) * .5; w3 += (air - w3) * .12; const open = air - w3; b1 += (open - b1) * .35;
    y[i] = A * s1 + .26 * pow(A, 1.35) * s2 + .16 * pow(A, 1.7) * sin(3 * ph) + .035 * A * A * sin(4 * ph) + a * (w1 * 2.6 * s1 + w2 * 2.2 * Math.cos(ph) + w2 * 1.6 * s2) + b1 * (.05 * pow(a, .8) + .16 * chiff * Math.min(1, a * 3));
  }
  return level(y, .16, .01, .06);
}
// A round skin struck by a padded stick: the pitch starts high and settles, the overtones go first
const SKIN = [[1, 1, 1], [1.55, .5, .5], [2.06, .3, .36], [2.22, .34, .34], [2.55, .16, .28], [2.8, .12, .24]];
function skin(f, sec, t60, seed, { bend = .2, pad = .3 } = {}) { const r = dice(seed), y = new Float32Array(N(sec)); for (const [m, a, d] of SKIN) { let p = r(), q = f * m * (.994 + .012 * r()), g = a * (.85 + .3 * r()); for (let i = 0; i < y.length; i++) { const t = i / RATE; p += TAU * q * (1 + bend * exp(-t / .035)) / RATE; y[i] += g * sin(p) * exp(-6.91 * t / (t60 * d)) * (1 - exp(-t / .003)); } } mix(y, shaped(filter(noise(N(.09), r), 420, .6, 'low'), t => exp(-t / .016) * (1 - exp(-t / .002))), pad * 5); return level(y, .2, .001, .1); }
// A brush stroked across a drum head
const swish = seed => { const r = dice(seed), y = filter(noise(N(.3), r), u => 1500 - 700 * u, .6); return level(shaped(y, (t, u) => Math.min(1, u / .22) ** 2 * (1 - u) ** 1.6), .2, .005, .05); };
// A standing bowl. Its three voices sit on the tonic, the fourth above and the octaves, so it always belongs to the score
function bowl(f, sec, life, tap = .2) { const y = modes(sec, [[f, .5, 1], [f + .7, .4, .9], [f * 2.67, .3, .55], [f * 2.672 + .9, .2, .5], [f * 5.34, .1, .22]].map(([a, b, d]) => [a, b, d * life]), .004); mix(y, modes(.1, [[f * 1.4, tap, .05], [f * 3.1, tap * .6, .03]])); return level(y, .16, .001, sec * .3); }
// A low bowed string, dark and smooth: used only as a slow swell
function bow(f, sec, seed) {
  const r = dice(seed), n = N(sec), y = new Float32Array(n), top = Math.min(14, Math.floor(1500 / f)), W = new Float32Array(2049); for (let i = 0; i < 2049; i++) for (let k = 1; k <= top; k++) W[i] += exp(-f * (k - 1) / 330) / k * sin(k * TAU * i / 2048); // one turn of the string, then read round and round
  for (let p = 0; p < 3; p++) { let ph = r(), v = r() * 6, dr = 0; const c = 2 ** ((p - 1) * 5 / 1200); for (let i = 0; i < n; i++) { v += TAU * (4.4 + p * .35) / RATE; dr += (r() - .5 - dr) * .0006; ph += f * c * (1 + .0028 * sin(v) + dr * .06) / RATE; if (ph >= 1) ph -= 1; const x = ph * 2048, k = x | 0; y[i] += W[k] + (W[k + 1] - W[k]) * (x - k); } }
  return level(shaped(y, (t, u) => sin(Math.PI * Math.min(1, u * 1.02)) ** 1.3), .16, .05, .2);
}
// The bed: tonic and fifth, breathing. Every part turns a whole number of times in the loop, so it has no seam
function bed() { const sec = 10, n = N(sec), y = new Float32Array(n), snap = f => Math.round(f * sec) / sec; for (const [f, a, s, w] of [[73.42, 1, 1, 0], [73.62, .7, 2, 2], [110, .6, 1, 3], [146.83, .4, 3, 1], [220, .16, 2, 5], [293.66, .07, 1, 4]]) { const g = snap(f); let q = 0; for (let i = 0; i < n; i++) { const t = i / RATE; if (i % 48 === 0) q = a * (.65 + .35 * sin(TAU * s * t / sec + w)); y[i] += q * sin(TAU * g * t + w); } } let m = 0; for (const v of y) m += v * v; const g = .16 / Math.sqrt(m / n); for (let i = 0; i < n; i++) y[i] *= g; return y; }

// ---------------------------------------------------------------- the brush: swings
// lo and hi are the drag of the bristles at rest and at full speed; body is the wet belly of the brush; grain is how dry it runs
const BRUSH = { sael: { lo: 900, hi: 2500, dur: .25, body: .2, grain: .45, q: 1.1 }, brannoch: { lo: 170, hi: 620, dur: .5, body: 1.2, grain: .6, q: .7 }, ione: { lo: 330, hi: 1150, dur: .44, body: .5, grain: .15, q: .7 }, foe: { lo: 260, hi: 800, dur: .34, body: .5, grain: .3, q: .8 } };
const arc = (u, p, a = 2, b = 1.6) => u < p ? sin(Math.PI / 2 * u / p) ** a : Math.cos(Math.PI / 2 * Math.min(1, (u - p) / (1 - p))) ** b;
// For each way of moving: length, pressure on the paper, and how fast the bristles run
const STROKE = {
  flick: [.8, u => arc(u, .28), u => arc(u, .25)], sweep: [1.15, u => arc(u, .48), u => arc(u, .5)], thrust: [.85, u => arc(u, .62, 2.4, .9), u => u * 1.05],
  spin: [1.55, u => sin(Math.PI * u) ** .8 * (.45 + .55 * sin(Math.PI * 2.5 * u) ** 2), u => .35 + .65 * sin(Math.PI * 2.5 * u) ** 2], slam: [1.2, u => arc(u, .68, 2.2, 1.1), u => u < .6 ? .8 * u / .6 : Math.max(.05, .8 - 2.6 * (u - .6))], rise: [1.15, u => arc(u, .55, 1.6, 1.8), u => .1 + 1.1 * u],
};
function stroke(who, style, seed) {
  const B = BRUSH[who], [k, press, run] = STROKE[style], r = dice(seed), dur = B.dur * k * (.93 + .14 * r()), n = N(dur), x = noise(n, r), tilt = .92 + .16 * r(), f = u => B.lo * tilt * (B.hi / B.lo) ** run(u);
  const y = filter(x, f, B.q); mix(y, filter(noise(n, r), u => f(u) * .42, .8), B.body); mix(y, filter(noise(n, r), u => Math.min(3600, f(u) * 1.9), .9), who === 'brannoch' ? .1 : .22);
  // Bristles catch and let go: uneven, and drier towards the end of the stroke
  let a = 0, b = 0, m = 0; const g = new Float32Array(n); for (let i = 0; i < n; i++) { a += (r() * 2 - 1 - a) * .025; b += (a - b) * .06; g[i] = abs(b); m += g[i]; } m /= n; const flame = who === 'ione' ? 15 + 5 * r() : 0;
  for (let i = 0; i < n; i++) { const u = i / n, d = B.grain * (.35 + .65 * u); y[i] *= press(u) * (1 - d + d * Math.min(2.5, g[i] / m)) * (flame ? .72 + .28 * sin(TAU * flame * i / RATE + 3 * sin(9 * u)) : 1); }
  if (who === 'sael') mix(y, y.slice(0, n - N(.045)), .55, .045); // two blades, two hairs
  if (who === 'brannoch') mix(y, modes(.12, [[205, .5, .07], [390, .3, .05]]), .3, dur * .2); // the shaft shifting in the hands
  if (who === 'ione') for (let i = 0; i < 3; i++) mix(y, modes(.05, [[1900 + 500 * r(), .1, .03], [2900 + 400 * r(), .05, .02]]), .8, dur * (.1 + .17 * i + .05 * r())); // links of the chain
  return level(filter(y, 4200, .6, 'low'), .2, .012, .05);
}

// ---------------------------------------------------------------- ink and paper: blows
const PAT = { sael: { f: 1250, th: 175, wet: .7 }, brannoch: { f: 460, th: 108, wet: .6 }, ione: { f: 760, th: 145, wet: .8 }, foe: { f: 620, th: 130, wet: .4 } };
const drops = (y, n, r, lo, hi, spread, g, from = 0) => { for (let i = 0; i < n; i++) mix(y, bubble(lo * (hi / lo) ** r(), .2 + .7 * r(), .03 + .06 * r()), g * (.3 + .7 * r()), from + spread * r()); };
function pat(who, seed) { // a loaded brush touched to wet paper
  const P = PAT[who], r = dice(seed), v = .9 + .2 * r(), y = new Float32Array(N(.24)); add(y, shaped(filter(noise(N(.16), r), u => P.f * v * (1 + 1.6 * exp(-u * 14)), .7, 'low'), t => exp(-t / .026) * (1 - exp(-t / .002))), 1); add(y, thump(.14, P.th * v * 1.5, P.th * v * .8, .03), .5); drops(y, 3, r, 260, 1100, .07, .9 * P.wet, .012);
  if (who === 'sael') add(y, shaped(filter(noise(N(.03), r), 2500, 1), t => exp(-t / .006) * (1 - exp(-t / .001))), .3); if (who === 'brannoch') add(y, modes(.1, [[270 * v, .5, .06], [610 * v, .3, .04]]), .55); if (who === 'ione') add(y, shaped(filter(noise(N(.2), r), u => 520 - 200 * u, .7), (t, u) => sin(Math.PI * u) ** 1.5), .45, .02);
  return level(filter(y, 4000, .6, 'low'), .2, .001, .05);
}
function press(who, seed) { // the whole brush brought down: a soft thump under a snap of paper
  const P = { sael: [118, 72, .06, 1.2], brannoch: [84, 50, .11, .75], ione: [98, 62, .08, .9] }[who], r = dice(seed), v = .94 + .12 * r(), y = new Float32Array(N(.55)); add(y, thump(.5, P[0] * v * 1.7, P[1] * v, P[2], .035), .85); add(y, shaped(filter(noise(N(.3), r), u => (260 + 1300 * exp(-u * 11)) * P[3], .6, 'low'), t => exp(-t / .045) * (1 - exp(-t / .003))), 1); // wet slap
  add(y, shaped(filter(noise(N(.05), r), 1600 * P[3] * v, .9), t => exp(-t / .008) * (1 - exp(-t / .0015))), .34); add(y, crackle(.16, 110, 1000, 2600, u => (1 - u) ** 2, r), .16, .01); drops(y, 5, r, 170, 800, .16, .8, .03); if (who === 'brannoch') add(y, modes(.16, [[185 * v, .5, .1], [410 * v, .3, .06]]), .5); if (who === 'ione') add(y, shaped(filter(noise(N(.4), r), u => 640 - 330 * u, .7), (t, u) => sin(Math.PI * u) ** 1.4), .3, .03);
  return level(filter(y, 3800, .6, 'low'), .2, .001, .1);
}
function burst(big, seed) { // a soldier going back to ink: a splash, a little torn paper, a few drops landing
  const r = dice(seed), v = .85 + .3 * r(), S = big ? .7 : .42, y = new Float32Array(N(S)), z = big ? .72 : 1; add(y, shaped(filter(noise(N(.3), r), u => (300 + 1900 * exp(-u * 13)) * v * z, .75), t => exp(-t / (big ? .075 : .045)) * (1 - exp(-t / .004))), 1); add(y, shaped(filter(noise(N(.26), r), 560 * v * z, .8), (t, u) => sin(Math.PI * u) ** 2), .42, .05);
  add(y, crackle(big ? .34 : .16, big ? 240 : 170, 900, 2500, u => sin(Math.PI * Math.min(1, u * 1.1)) ** .8 * (1 - u), r), big ? .3 : .22, .015); drops(y, big ? 9 : 4, r, 210 * z, 1150 * z, S * .55, 1, .03); if (big) add(y, thump(.4, 130, 64, .07), .55);
  return level(filter(y, 3600, .6, 'low'), .2, .002, .08);
}
const crease = seed => { const r = dice(seed), y = crackle(.17, 95, 900, 2300, u => 1 - u * .8, r); mix(y, shaped(filter(noise(N(.1), r), 1100, .9), t => exp(-t / .02) * (1 - exp(-t / .002))), .35); return level(y, .2, .001, .04); };
function wash(seed) { // a heavy fall of ink, for ground-shaking blows
  const r = dice(seed), y = new Float32Array(N(1.1)); add(y, thump(1, 96, 50, .2, .05), .8); add(y, shaped(filter(noise(N(1), r), u => 140 + 800 * exp(-u * 9), .6, 'low'), t => exp(-t / .14) * (1 - exp(-t / .006))), 1); add(y, shaped(filter(noise(N(.8), r), u => 520 - 220 * u, .7), (t, u) => sin(Math.PI * u ** .6) ** 1.5), .4, .06); drops(y, 9, r, 150, 620, .6, .7, .12); return level(filter(y, 3000, .6, 'low'), .2, .002, .3);
}
const cloth = (lo, hi, sec, flaps, seed) => { const r = dice(seed), y = filter(noise(N(sec), r), u => lo * (hi / lo) ** arc(u, .4), .7); return level(filter(shaped(y, (t, u) => arc(u, .3) * (.6 + .4 * sin(TAU * flaps * u + 4 * r() * .02))), 3600, .6, 'low'), .2, .012, .05); };
const knock = (f, r) => { const y = modes(.2, [[f, 1, .11], [f * 1.62, .7, .08], [f * 2.4, .45, .05], [f * 3.7, .16, .03]], .0006); level(y, 1, .0004, .01); add(y, thump(.16, 210, 125, .035), .55); add(y, shaped(filter(noise(N(.02), r), 1500, .8), t => exp(-t / .003)), .2); return y; };

// ---------------------------------------------------------------- the book of names
export const BOOK = {}; const put = (name, make) => { BOOK[name] = () => make(seedOf(name)); };
for (const o of [2, 3, 4, 5]) for (const n of 'CDeFGA') { const f = hz(n + o); put('silk ' + n + o, s => silk(f, o < 4 ? 4.2 : 3.4, { seed: s, soft: o < 4 ? .7 : .3, nail: o < 4 ? .15 : .4, t60: o < 4 ? 6 : 5.4 - (o - 4) * .8, hi: o < 4 ? .5 : .8, pos: o < 4 ? .17 : .12 })); }
for (const n of ['A4', 'D5', 'A5']) put('air ' + n, s => silk(hz(n), 3, { seed: s, soft: 1, nail: 0, hi: .16, pos: .33, t60: 4 }));
for (let i = 0; i < 3; i++) { put('low skin ' + i, s => skin(73.42, 1.3, 1.1, s)); put('mid skin ' + i, s => skin(110, .8, .6, s, { bend: .16, pad: .35 })); put('swish ' + i, swish); }
put('bed', bed); put('bow', s => bow(110, 4.4, s)); put('bowl', () => bowl(146.83, 6, 6)); put('ring', () => level(filter(bowl(293.66, 1.5, 1.3, .12), 1500, .6, 'low'), .16, .004, .5));
for (const w of ['sael', 'brannoch', 'ione', 'foe']) { for (let i = 0; i < 4; i++) { put(`pat ${w} ${i}`, s => pat(w, s)); if (w !== 'foe') put(`press ${w} ${i}`, s => press(w, s)); } for (const k in STROKE) if (w !== 'foe' || k === 'sweep') for (let i = 0; i < 3; i++) put(`stroke ${w} ${k} ${i}`, s => stroke(w, k, s)); }
for (let i = 0; i < 7; i++) put('burst ' + i, s => burst(false, s)); for (let i = 0; i < 4; i++) { put('gush ' + i, s => burst(true, s)); put('crease ' + i, crease); } for (let i = 0; i < 3; i++) put('wash ' + i, wash);
for (const [w, lo, hi, d] of [['sael', 700, 1700, .24], ['brannoch', 260, 800, .34], ['ione', 420, 1200, .3]]) for (let i = 0; i < 3; i++) put(`silk step ${w} ${i}`, s => cloth(lo, hi, d, 2.5, s));
put('clack', s => { const r = dice(s), y = modes(.2, [[560, 1, .1], [905, .4, .06], [1380, .1, .03]], .0012); level(y, 1, .001, .02); add(y, thump(.12, 230, 150, .025), .35); add(y, shaped(filter(noise(N(.05), r), 1300, .7), t => exp(-t / .009) * (1 - exp(-t / .001))), .3); return level(filter(y, 2400, .6, 'low'), .2, .001, .05); });
put('knocks', s => { const r = dice(s), y = new Float32Array(N(.4)); mix(y, knock(330, r), .85); mix(y, knock(285, r), 1, .135); return level(y, .2, .0004, .06); });
put('guard 0', s => guard(s)); put('guard 1', s => guard(s)); put('guard 2', s => guard(s));
const guard = s => { const r = dice(s), v = .92 + .16 * r(), y = modes(.2, [[310 * v, 1, .07], [505 * v, .6, .05], [860 * v, .2, .03]], .0012); level(y, .8, .001, .01); add(y, shaped(filter(noise(N(.12), r), 950, .7), t => exp(-t / .022) * (1 - exp(-t / .002))), .6); add(y, thump(.14, 170, 95, .03), .6); return level(filter(y, 3000, .6, 'low'), .2, .001, .05); };
put('hurt', s => { const r = dice(s), y = new Float32Array(N(.5)); add(y, thump(.4, 150, 66, .08, .03), .9); add(y, crackle(.2, 130, 600, 1700, u => 1 - u, r), .3); add(y, shaped(filter(noise(N(.42), r), u => 760 - 420 * u, 1.1), (t, u) => arc(u, .16, 1.5, 1.4)), .8, .02); return level(y, .2, .002, .1); });
put('inhale', s => { const y = filter(noise(N(.9), dice(s)), u => 320 * 4 ** u, 1); return level(shaped(y, (t, u) => arc(u, .78, 2.2, 1.2)), .2, .03, .08); });
put('gale', s => { const r = dice(s), n = N(1.7), y = filter(noise(n, r), u => 170 * 6 ** arc(u, .45), .7); mix(y, filter(noise(n, r), u => 110 * 4 ** arc(u, .5), .7), .8); return level(filter(shaped(y, (t, u) => arc(u, .4, 1.7, 1.6) * (.8 + .2 * sin(TAU * 7 * u + 2 * sin(11 * u)))), 3200, .6, 'low'), .2, .03, .3); });
put('tear', s => { const r = dice(s), y = crackle(.5, 420, 700, 2400, u => arc(u, .3, 1, 1.3), r); mix(y, filter(shaped(noise(N(.5), r), (t, u) => arc(u, .3, 1.4, 1.5)), u => 600 * 3.2 ** u, .8), .55); return level(filter(y, 3600, .6, 'low'), .2, .006, .1); });
// An ink drop falling into the water jar: it settles on the tonic, then the fifth. A second one soon after is a single drip.
for (const k of ['drop', 'drip']) put(k, () => { const y = new Float32Array(N(.7)); for (const [f, at, g] of k === 'drop' ? [[587.33, 0, 1], [880, .1, .55]] : [[587.33, 0, 1]]) { const z = new Float32Array(N(.55)); let p = 0; for (let i = 0; i < z.length; i++) { const t = i / RATE; p += TAU * f * (1 - .3 * exp(-t / .022)) / RATE; z[i] = (sin(p) + .12 * sin(2 * p)) * exp(-t / .085) * (1 - exp(-t / .003)); } mix(y, z, g, at); } return level(y, .16, .002, .08); });
// The keld: padded feet on wet paper, a hollow breathy call, and the whistle that brings it. The two voices slide between notes of the score
for (let i = 0; i < 4; i++) put('hoof ' + i, s => { const r = dice(s), v = .9 + .2 * r(), y = new Float32Array(N(.16)); add(y, thump(.14, 150 * v, 72 * v, .028), 1); add(y, shaped(filter(noise(N(.12), r), 420 * v, .7, 'low'), t => exp(-t / .02) * (1 - exp(-t / .003))), .8); return level(y, .2, .002, .04); });
const blown = (sec, f, air, q, s) => { const r = dice(s), n = N(sec), y = filter(noise(n, r), f, q), e = level(y, 1); let p = 0, w = 0; for (let i = 0; i < n; i++) { w += (r() * 2 - 1 - w) * .01; p += TAU * f(i / n) * (1 + .01 * sin(TAU * 6 * i / RATE)) / RATE; y[i] = e[i] * air + (sin(p) + .3 * sin(2 * p) + .1 * sin(3 * p)) * (.8 + 3 * w); } return y; }, bend = (...K) => u => { let k = 1; while (k < K.length - 1 && u > K[k][0]) k++; const [a, x] = K[k - 1], [b, z] = K[k], v = Math.min(1, Math.max(0, (u - a) / (b - a))); return x * (z / x) ** (v * v * (3 - 2 * v)); };
put('cry', s => level(filter(shaped(blown(.62, bend([0, 349], [.3, 523], [.55, 523], [1, 330]), .5, 5, s), (t, u) => arc(u, .3, 1.4, 1.5)), 2600, .6, 'low'), .2, .02, .1));
put('whistle', s => level(shaped(blown(.6, bend([0, 880], [.22, 1175], [.42, 1175], [.6, 880], [1, 880]), .22, 9, s), (t, u) => arc(u, .2, 1.4, 1.2) * (1 - .7 * exp(-(((u - .45) / .05) ** 2)))), .2, .02, .1));
