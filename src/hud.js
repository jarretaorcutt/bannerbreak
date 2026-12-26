import { G, DIFFS, clamp } from './state.js';
import { CHARS } from './hero.js';
import { BASES } from './world.js';
import { book, branches, goesOn, marks, presses, press, row, prefs } from './strings.js';
import { RANKS } from './coach.js';
const $ = q => document.querySelector(q), PAPER = '#f7f0e1', INK = '#1a1613', RED = '#c8321e', TEA = '#a5641c';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Short one-off motion that needs no forced layout. Skipped for players who ask for less movement.
const kick = (e, frames, duration) => { if (!calm) e.animate(frames, { duration, easing: 'cubic-bezier(.2,.9,.3,1)' }); };
const SLAM = [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(.94)', offset: .55 }, { transform: 'none' }], PRESS = [{ transform: 'scale(1.55)' }, { transform: 'none' }], NUDGE = [{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }];
// Hit chain steps: how many hits, and what the field makes of it.
const PRAISE = [[10, 'Ink flies'], [30, 'They give ground'], [60, 'The line bends'], [120, 'Brush and thunder'], [250, 'The paper shakes'], [500, 'None left standing']];
export class Hud {
  constructor() { this.map = $('#map').getContext('2d'); this.fr = 0; this.cache = {}; this.notes = []; this.str = { key: '', air: false, end: 0, on: false }; this.hn = 0; this.tier = 0; this.praiseEnd = 0; }
  set(q, v) { if (this.cache[q] !== v) { this.cache[q] = v; $(q).textContent = v; } }
  bar(q, v) { v = Math.round(clamp(v, 0, 1) * 1000) / 1000; if (this.cache[q] !== v) { this.cache[q] = v; $(q).style.transform = `translateX(${(v * 100 - 100).toFixed(1)}%)`; } }
  cls(q, c, on) { const k = q + c; if (this.cache[k] !== on) { this.cache[k] = on; $(q).classList.toggle(c, on); } }
  show(id) { for (const s of ['title', 'pause', 'result', 'boon', 'moves']) $('#' + s).hidden = s !== id; if (!id) document.activeElement?.blur?.(); $('#hud').hidden = !!id && id !== 'pause' && id !== 'boon'; document.body.classList.toggle('yard', !!G.game?.yard); }
  flash(t) { const e = $('#flash'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  // Called as each of the hero's moves starts. v.key is the string that reached it, such as LLH.
  move(h, v) {
    const air = h.y > .3 || !!v.plunge, s = this.str, same = s.on && s.air === air && s.key && v.key !== s.key && v.key.startsWith(s.key); G.coach?.move(h, v, air); s.key = v.key; s.air = air; s.mv = null; s.wait = false; s.end = 1e9; s.live = true; if (prefs.combo === 'off') return; this.cls('#str', 'names', prefs.combo === 'names');
    if (prefs.combo === 'full') {
      const R = $('#strk'), T = v.key === 'C' ? ['C'] : v.key[0] === 'C' ? ['C', ...v.key.slice(1)] : presses(v.key); if (air) T.unshift('A'); if (!same) R.replaceChildren(); for (let i = R.children.length; i < T.length; i++) R.append(press(T[i])); kick(R.lastChild, PRESS, 170);
      $('#strx').replaceChildren(...(v.mounted ? (!v.then ? [] : h.c.moves.ground[v.then] ? branches(h.c.moves, v.then, false) : [{ toks: ['L'], name: v.then }]) : branches(h.c.moves, v.key, air)).map(b => { const e = document.createElement('span'), n = document.createElement('b'); n.textContent = b.name; e.append(row(b.toks), n); return e; }), ...(v.launch && !air ? [this.follow()] : []));
    }
    this.nameIt(v.name); this.strip(prefs.combo === 'full' || !!v.name);
  }
  follow() { const e = document.createElement('span'), n = document.createElement('b'); n.textContent = 'Follow them up'; e.append(row(['F']), n); return e; }
  nameIt(t) { const N = $('#strn'); N.textContent = t || ''; N.classList.toggle('new', false); if (t) kick(N, SLAM, 230); }
  strip(on) { if (this.str.on !== on) { this.str.on = on; $('#str').classList.toggle('on', on); } }
  // The string stays up while it can still be continued, then fades.
  string(H) {
    const s = this.str, st = H.st; if (prefs.combo === 'off') { this.strip(false); return; }
    if (st === 'charge' && !s.wait) { s.wait = true; s.key = ''; if (prefs.combo === 'full') { $('#strk').replaceChildren(press('H', 'wait')); $('#strx').replaceChildren(); this.nameIt(''); this.strip(true); } }
    if (st === 'sunder' && this.st !== 'sunder') { s.key = ''; $('#strk').replaceChildren(); $('#strx').replaceChildren(); this.nameIt('Sunder'); this.strip(true); s.end = G.time + .9; s.live = false; } this.st = st;
    if (!s.on || st === 'charge') return; const live = s.key && (st === 'plunge' || (st === 'atk' && H.mv?.key === s.key) || (H.route === s.key && goesOn(H.c.moves, s.key, s.air)));
    if (s.key && live !== s.live) { s.live = live; s.end = live ? 1e9 : G.time + .55; if (!live) $('#strx').replaceChildren(); } else if (!s.key && s.end === 1e9) s.end = G.time + .4; if (G.time > s.end) this.strip(false);
  }
  first() { $('#strn').classList.add('new'); }
  chain(H) {
    const n = H.hits; if (n !== this.hn) { const up = n > this.hn; this.hn = n; if (up && n > 4) { this.set('#combo b', String(n)); if (performance.now() - (this.bumpAt || 0) > 90) { this.bumpAt = performance.now(); kick($('#combo b'), [{ transform: `scale(${1.16 + this.tier * .05})` }, { transform: 'none' }], 150); }
      let t = 0; while (t < PRAISE.length && n >= PRAISE[t][0]) t++; if (t > this.tier) { this.set('#praise', PRAISE[t - 1][1]); this.cls('#praise', 'on', true); kick($('#praise'), SLAM, 260); this.praiseEnd = G.time + 2; } this.step(t); } }
    this.cls('#combo', 'on', n > 4); if (n <= 4 && this.tier) this.step(0); if (this.praiseEnd && G.time > this.praiseEnd) { this.praiseEnd = 0; this.cls('#praise', 'on', false); }
  }
  step(t) { if (t !== this.tier) { this.tier = t; $('#combo').dataset.t = t; } }
  rank(r, up) { this.set('#style span', RANKS[r] || RANKS[1]); $('#style').dataset.r = r; if (up) kick($('#style'), PRESS, 200); }
  tip(head, rows, text) { const e = $('#tip'); if (!head) { e.classList.remove('on'); return; } $('#tip b').textContent = head; $('#tip div').replaceChildren(...rows.map(T => row(T))); $('#tip p').textContent = text; e.classList.add('on'); }
  // Practice yard: the string to land, how far into it the player is, and what to press for everything else.
  target(e, Y, how) { const M = marks(Y.id); $('#yard').dataset.s = ''; $('#yg').textContent = e.group; $('#yc').textContent = `${Y.list.filter(e => M.includes(e.id)).length} of ${Y.list.length} landed`; $('#yn').textContent = e.name; $('#yn').classList.toggle('had', M.includes(e.id)); row(e.toks, $('#yk')); this.how = how; this.yardSay(how); this.spar(Y.spar); }
  progress(n) { [...$('#yk').children].forEach((e, i) => { const on = i < n; if (on !== e.classList.contains('in')) { e.classList.toggle('in', on); if (on) kick(e, PRESS, 160); } }); if (n && $('#yard').dataset.s === 'miss') this.yardSay(this.how); }
  yardSay(t, s = '') { this.sayEnd = s === 'miss' ? G.time + 2.6 : 0; $('#yt').textContent = t; $('#yard').dataset.s = s; if (s === 'miss') kick($('#yk'), NUDGE, 220); }
  landed(all, Y) { const M = marks(Y.id); this.progress(99); $('#yc').textContent = `${Y.list.filter(e => M.includes(e.id)).length} of ${Y.list.length} landed`; $('#yn').classList.add('had'); this.yardSay(all ? 'Landed. That is every one of them.' : 'Landed', 'win'); kick($('#yt'), SLAM, 260); }
  spar(on) { this.set('#ysp', on ? 'Soldiers: fighting back' : 'Soldiers: standing still'); this.cls('#ysp', 'on', on); }
  // The move list. In the yard each row picks a string to practise; elsewhere rows only take focus, so a controller can scroll.
  movelist(H, yard, pick) {
    const B = book(H.id, H.c.moves), M = marks(H.id); $('#mvn').textContent = H.c.name; $('#mvc').textContent = `${B.list.filter(e => M.includes(e.id)).length} of ${B.list.length} landed. ` + (yard ? 'Choose one to practise.' : 'Practise them in the practice yard.'); $('#mvreset').textContent = 'Clear marks';
    const box = $('#mvl'), out = []; let g = '', grid; for (const e of B.list) {
      if (e.group !== g) { g = e.group; const s = document.createElement('section'), h = document.createElement('h3'), p = document.createElement('p'); h.textContent = g; p.textContent = e.note; grid = document.createElement('div'); s.append(h, p, grid); out.push(s); }
      const b = document.createElement(yard ? 'button' : 'div'), n = document.createElement('b'), t = document.createElement('small'), had = M.includes(e.id); b.className = 'mv' + (had ? ' had' : ''); b.dataset.id = e.id; if (yard) { b.type = 'button'; b.onclick = () => pick(e.id); } else b.tabIndex = 0; n.textContent = e.name; t.textContent = e.tag; const w = document.createElement('span'); w.append(n, t); b.append(w, row(e.toks)); if (had) b.title = 'Landed'; grid.append(b);
    }
    box.replaceChildren(...out); $('#moves').scrollTop = 0; this.show('moves');
  }
  hurt() { const e = $('#hurt'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  banner(a, b = '') { const e = $('#banner'); $('#banner b').textContent = a; $('#banner span').textContent = b; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  note(a, b = '') { const e = document.createElement('li'), s = document.createElement('b'), p = document.createElement('span'); s.textContent = a; p.textContent = b; e.append(s, p); const L = $('#notes'); L.append(e); while (L.children.length > 3) L.firstChild.remove(); setTimeout(() => e.remove(), 5200); }
  update() {
    const H = G.hero, g = G.game; if (!H || G.mode === 'title') return; this.bar('#hp i', H.hp / H.maxHp); this.bar('#gauge i', H.gauge / 100); this.cls('#gauge', 'full', H.gauge >= 100); this.cls('#hp', 'low', H.hp < H.maxHp * .28); this.set('#who', H.c.name); this.set('#lvl', 'Level ' + H.lvl); this.set('#ko b', String(G.ko)); this.chain(H); this.string(H); this.bar('#morale i', G.morale / 100); this.set('#obj', g.objective()); const t = Math.floor(g.t); this.set('#clock', `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`);
    let f = H.lock || g.focus; if (f && (!f.alive || Math.hypot(f.x - H.x, f.z - H.z) > 40)) { f = null; g.focus = null; } this.cls('#foe', 'on', !!f); if (f) { this.set('#foe b', f.name); this.bar('#foehp i', f.hp / f.maxHp); this.bar('#foebrk i', f.brk / 100); }
    if (g.yard) { if (this.sayEnd && G.time > this.sayEnd) this.yardSay(this.how); return; } const b = G.bases.find(b => Math.hypot(b.x - H.x, b.z - H.z) < b.r + 6); this.cls('#base', 'on', !!b); if (b) { this.set('#base b', b.name); this.set('#base span', b.owner ? (b.cap ? 'Defeat the commander' : b.id === 6 ? 'Defeat the First Stain' : 'Held by the Blot') : 'Held by the free companies'); this.bar('#basebar i', b.def / 100); this.cls('#base', 'foe', b.owner === 1); }
    if (this.fr++ % 5 === 0) this.minimap(H);
  }
  // A small ink map: our side in tea, theirs in ink, and cinnabar for what we hold, what is in danger and the hero.
  minimap(H) {
    const c = this.map, S = 220, k = S / 250, X = x => S / 2 - x * k, Z = z => S / 2 - z * k; c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(247,240,225,.88)'; c.fillRect(0, 0, S, S); c.strokeStyle = 'rgba(26,22,19,.3)'; c.lineWidth = 2; for (const b of BASES) for (const l of b.link) { c.beginPath(); c.moveTo(X(b.x), Z(b.z)); c.lineTo(X(BASES[l].x), Z(BASES[l].z)); c.stroke(); }
    const C = G.crowd; for (const T of [0, 1]) { c.fillStyle = T ? 'rgba(26,22,19,.75)' : TEA; for (let i = 0; i < C.on.length; i++) if (C.on[i] && C.team[i] === T) c.fillRect(X(C.x[i]) - 1, Z(C.z[i]) - 1, 2, 2); }
    for (const b of G.bases) { c.fillStyle = b.owner ? INK : RED; c.strokeStyle = PAPER; c.lineWidth = 2.5; const x = X(b.x), y = Z(b.z), r = b.id === 6 ? 10 : 7.5; c.beginPath(); if (b.owner) { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); } else c.rect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); c.stroke(); c.fill(); }
    for (const a of G.officers) if (a.alive) { c.fillStyle = a.team ? INK : TEA; c.strokeStyle = a.team ? RED : PAPER; c.lineWidth = 2; c.beginPath(); c.arc(X(a.x), Z(a.z), 4, 0, 7); c.fill(); c.stroke(); }
    for (const q of G.field?.icons || []) { const x = X(q.x), z = Z(q.z), r = 7 + Math.sin(G.time * 6) * 1.5; c.strokeStyle = c.fillStyle = q.colour; c.lineWidth = 2.5; c.beginPath(); if (q.kind === 'road') { c.arc(x, z, 13, 0, 7); c.stroke(); } else if (q.kind === 'event') { c.moveTo(x, z - r); c.lineTo(x + r, z + r); c.lineTo(x - r, z + r); c.fill(); } else c.fillRect(x - 2.5, z - 2.5, 5, 5); }
    c.save(); c.translate(X(H.x), Z(H.z)); c.rotate(-H.yaw); c.fillStyle = RED; c.strokeStyle = PAPER; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 7); c.lineTo(0, 3.5); c.lineTo(-7, 7); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  menu(sel, onChar, onDiff) {
    const cb = $('#chars'); cb.replaceChildren(...Object.entries(CHARS).map(([id, c]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'char'; b.setAttribute('aria-pressed', id === sel.char); b.innerHTML = '<b></b><em></em><span></span>'; b.children[0].textContent = c.name; b.children[1].textContent = c.weapon; b.children[2].textContent = c.note; b.onclick = () => onChar(id); return b; }));
    $('#diffs').replaceChildren(...Object.entries(DIFFS).map(([id, d]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', id === sel.diff); b.textContent = d.name; b.onclick = () => onDiff(id); return b; })); $('#dnote').textContent = DIFFS[sel.diff].note;
  }
  boons(list, take) { let done = false; $('#boons').replaceChildren(...list.map(b => { const e = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); e.type = 'button'; e.className = 'char'; n.textContent = b.name; t.textContent = b.text; e.append(n, t); e.onclick = () => { if (done) return; done = true; take(b); }; return e; })); this.show('boon'); $('#boons button').focus(); }
  result(win, why, rows, rank) { $('#result h2').textContent = win ? 'The flood is turned' : 'The page goes black'; $('#why').textContent = why; $('#rank').textContent = rank; $('#rows').replaceChildren(...rows.flatMap(([a, b]) => { const d = document.createElement('dt'), e = document.createElement('dd'); d.textContent = a; e.textContent = b; return [d, e]; })); this.show('result'); }
}
