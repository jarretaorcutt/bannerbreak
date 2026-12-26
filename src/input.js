import { clamp } from './state.js';
const KEYS = { KeyJ: 'light', KeyK: 'heavy', Space: 'jump', ShiftLeft: 'dash', KeyL: 'dash', KeyF: 'guard', KeyQ: 'guard', KeyR: 'tempest', Tab: 'lock', KeyE: 'lock', Escape: 'pause', KeyP: 'pause' };
const PAD = { 0: 'jump', 1: 'dash', 2: 'light', 3: 'heavy', 4: 'guard', 5: 'lock', 6: 'guard', 7: 'tempest', 9: 'pause', 11: 'lock' };
KEYS.KeyG = 'use'; PAD[12] = 'use'; // call the mount, mount, dismount, or work whatever stands beside the hero
const BUFFER = .28; // seconds a press is remembered, so early inputs still chain
// Round deadzone, rescaled so movement starts smoothly from zero.
const stick = (x, y, z) => { const l = Math.hypot(x, y); if (l < z) return [0, 0]; const k = Math.min(1, (l - z) / (.94 - z)) / l; return [x * k, y * k]; };
const CHORD = .075; // an attack pressed this long before guard still counts as pressed with it
const FIRST = [4, 6, 1]; // guard and dash are read before attacks, so pressing both in one frame works
const NAV = { ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 };
export class Input {
  constructor(el) {
    this.keys = new Set(); this.buf = {}; this.held = {}; this.src = {}; this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.q = []; this.pad = {}; this.device = 'keys'; this.el = el; this.opt = { cam: 1, inv: false }; this.lookT = 0; this.gi = -1; this.onPause = () => {};
    // live says whether presses belong to the hero or to a menu. count goes up with every press a person makes.
    this.live = () => true; this.onKey = this.onPad = this.onScroll = null; this.count = 0; this.clock = 0; this.last = null; this.guardAt = -9;
    addEventListener('keydown', e => {
      const live = this.live(), a = KEYS[e.code]; if (!live && (e.ctrlKey || e.altKey || e.metaKey)) return;
      this.touching = false; this.device = 'keys';
      if (!live) { if (NAV[e.code] && this.onPad && !(e.target.type === 'range' && NAV[e.code] > 13)) { e.preventDefault(); this.onPad(NAV[e.code]); } else if (a === 'pause' && !e.repeat) this.onPause(); else if (!e.repeat) this.onKey?.(e.code); return; }
      if (e.code === 'Tab' || e.code === 'Space' || NAV[e.code]) e.preventDefault();
      // A key still down when a menu closes keeps repeating: pick up movement and guard again, but never attack from it.
      if (e.repeat) { if (!this.keys.has(e.code)) { this.keys.add(e.code); if (a === 'guard') this.hold(a, e.code); } return; }
      this.keys.add(e.code); if (this.onKey?.(e.code)) return; if (a === 'light' || a === 'heavy') this.mouse = false;
      if (a) this.press(a, e.code);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.release(a, e.code); });
    // Buttons pressed while another window has the controller must not reach the game, so only Options works until focus returns.
    addEventListener('blur', () => { this.clear(); this.away = true; }); addEventListener('focus', () => { this.away = false; this.sync = true; });
    this.mouse = true; el.addEventListener('mousedown', e => {
      if (this.touching) return; this.device = 'keys'; this.mouse = true;
      if (document.pointerLockElement !== el) this.lockPointer();
      this.press(['light', 'lock', 'heavy'][e.button] || 'dash', 'm' + e.button);
    });
    addEventListener('mouseup', e => this.release(['light', 'lock', 'heavy'][e.button] || 'dash', 'm' + e.button));
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerlockerror', () => { this.free = true; }, true);
    document.addEventListener('mouseleave', () => { this.edge = 0; });
    addEventListener('mousemove', e => {
      if (this.touching) return;
      // Where the browser refuses mouse capture, plain movement steers and the screen edges keep turning.
      const u = e.clientX / innerWidth; this.edge = u < .05 ? -1 : u > .95 ? 1 : 0;
      if (document.pointerLockElement === el || this.free) { this.look.x += e.movementX * .0026; this.look.y += e.movementY * .0022; } });
    this.initTouch();
  }
  lockPointer() { if (this.device !== 'keys') return; try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => { this.free = true; }); } catch { this.free = true; } }
  // Returns { axes: [lx, ly, rx, ry], btn: [bool] } in the standard order, or null. Never throws: an embedded page may be refused access.
  readPad() {
    let g; try { const all = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected && g.buttons.length >= 10), busy = g => g.buttons.some((b, i) => (i !== 6 && i !== 7 ? b.pressed : (b.value || +b.pressed) > .3)) || g.axes.slice(0, 4).some(v => Math.abs(v) > .5 && Math.abs(v) <= 1);
      // Windows can list phantom controllers, so follow the one actually being used.
      const cur = all.find(g => g.index === this.gi); g = cur && busy(cur) ? cur : all.find(busy) || cur || all[0]; if (g) this.gi = g.index; this.padBlocked = false; } catch { this.padBlocked = true; return null; }
    this.gp = g; if (!g) return null; const A = g.axes, was = this.pad;
    // Triggers need a real pull to go on and a clear release to go off, so a resting finger does not flicker.
    const b = g.buttons.map((b, i) => i === 6 || i === 7 ? (b.value || +b.pressed) > (was[i] ? .15 : .3) : b.pressed || b.value > .5);
    if (g.mapping !== 'standard' && /054c|playstation|dualsense|dualshock|wireless controller/i.test(g.id)) { const [sq, cr, ci, tr] = b; b[0] = cr; b[1] = ci; b[2] = sq; b[3] = tr; return { axes: [A[0] || 0, A[1] || 0, A[2] || 0, A[5] || 0], btn: b }; }
    return { axes: [0, 1, 2, 3].map(i => A[i] || 0), btn: b };
  }
  rumble(s, ms = 120) { if (this.device === 'touch' && s > .3 && this.clock - (this.buzz ?? -9) > .12) { this.buzz = this.clock; try { navigator.vibrate?.(Math.min(38, 8 + s * 26)); } catch { /* not allowed here */ } } if (this.device !== 'pad' || !this.gp) return; try { this.gp.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(s * .7, 0, 1) })?.catch?.(() => {}); } catch { /* no rumble */ } }
  // Left half of the screen is a thumbstick, the right half turns the camera. A quick tap on the right locks on.
  initTouch() {
    const el = this.el, pad = document.querySelector('#pad'), stick = document.querySelector('#stick'), R = 50; let mv = null, lk = null; this.tm = { x: 0, y: 0 };
    addEventListener('touchstart', () => { this.device = 'touch'; this.touching = true; }, { passive: true, capture: true });
    const put = () => { stick.style.left = mv.x + 'px'; stick.style.top = mv.y + 'px'; };
    el.addEventListener('touchstart', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.clientX < innerWidth * .45 && !mv) { mv = { id: t.identifier, x: t.clientX, y: t.clientY }; put(); stick.hidden = false; } else if (!lk) lk = { id: t.identifier, x: t.clientX, y: t.clientY, at: performance.now(), far: 0 }; }, { passive: false });
    el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) {
      if (mv && t.identifier === mv.id) {
        // The stick comes along when the thumb runs past its rim, so turning back always answers at once.
        let x = t.clientX - mv.x, y = t.clientY - mv.y; const l = Math.hypot(x, y); if (l > R * 1.25) { const k = 1 - R * 1.25 / l; mv.x += x * k; mv.y += y * k; put(); x = t.clientX - mv.x; y = t.clientY - mv.y; }
        const n = Math.max(1, Math.hypot(x, y) / R), a = x / R / n, b = y / R / n, dead = Math.hypot(a, b) < .16; this.tm = dead ? { x: 0, y: 0 } : { x: a, y: -b }; stick.firstElementChild.style.transform = `translate(${a * 34}px,${b * 34}px)`;
      } else if (lk && t.identifier === lk.id) { const x = t.clientX - lk.x, y = t.clientY - lk.y, o = this.opt; lk.far += Math.abs(x) + Math.abs(y); this.look.x += x * .0075 * o.cam; this.look.y += y * .005 * o.cam * (o.inv ? -1 : 1); this.lookT = 1.2; lk.x = t.clientX; lk.y = t.clientY; }
    } }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { if (mv && t.identifier === mv.id) { mv = null; this.tm = { x: 0, y: 0 }; stick.hidden = true; stick.firstElementChild.style.transform = ''; } if (lk && t.identifier === lk.id) { if (e.type === 'touchend' && lk.far < 9 && performance.now() - lk.at < 240 && this.live()) this.press('lock', 'tap'), this.release('lock', 'tap'); lk = null; } } };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    // One thumb can slide from button to button. Each one it reaches is pressed, and guard stays up underneath, so Guard then Light is one stroke.
    const T = new Map(), at = (x, y) => document.elementFromPoint(x, y)?.closest?.('#pad button[data-a]');
    const down = (id, b) => { const a = b.dataset.a, L = T.get(id) || []; if (L.length && L[L.length - 1] === b) return; for (let i = L.length; i--;) if (L[i].dataset.a !== 'guard' || a === 'guard') up1(id, L.splice(i, 1)[0]); L.push(b); T.set(id, L); b.classList.add('in'); this.press(a, 't' + id); };
    const up1 = (id, b) => { b.classList.remove('in'); this.release(b.dataset.a, 't' + id); }, lift = id => { for (const b of T.get(id) || []) up1(id, b); T.delete(id); };
    pad.addEventListener('touchstart', e => { for (const t of e.changedTouches) { const b = t.target.closest?.('button[data-a]'); if (b) { e.preventDefault(); down(t.identifier, b); } } }, { passive: false });
    pad.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (T.has(t.identifier)) { const b = at(t.clientX, t.clientY); if (b && !/pause|use/.test(b.dataset.a)) down(t.identifier, b); } }, { passive: false });
    for (const n of ['touchend', 'touchcancel']) pad.addEventListener(n, e => { for (const t of e.changedTouches) lift(t.identifier); });
    pad.addEventListener('pointerdown', e => { const b = e.pointerType !== 'touch' && e.target.closest?.('button[data-a]'); if (b) { e.preventDefault(); down('m', b); } }); addEventListener('pointerup', e => { if (e.pointerType !== 'touch') lift('m'); });
    pad.addEventListener('contextmenu', e => e.preventDefault()); this.dropTouch = () => { for (const id of [...T.keys()]) lift(id); mv = lk = null; this.tm = { x: 0, y: 0 }; stick.hidden = true; };
  }
  clear() { this.dropTouch?.(); this.keys.clear(); this.held = {}; this.src = {}; this.buf = {}; this.q = []; this.last = null; this.chord = false; }
  hold(a, s) { (this.src[a] ||= new Set()).add(s); this.held[a] = true; }
  press(a, s = 'x') {
    if (s !== 'demo') this.count++; if (a === 'pause') { this.onPause(); return; }
    if (a === 'light' || a === 'heavy') this.queue(a);
    else {
      this.buf[a] = BUFFER;
      // Guard and dash drop waiting attacks, except one pressed a moment before guard from a standing start: that pair is a guard opener.
      if (a === 'dash' || a === 'guard') { const L = this.last; this.q.length = 0; if (a === 'guard') { this.guardAt = this.clock; if (L && L.fresh && this.clock - L.at <= CHORD) { this.q.push({ a: L.a, t: .7, g: true }); this.chord = true; } } this.last = null; }
    }
    this.hold(a, s);
  }
  release(a, s = 'x') { const S = this.src[a]; if (!S) return; S.delete(s); if (!S.size && !(a === 'guard' && this.chord)) this.held[a] = false; }
  // Attack presses wait in order until the current swing can lead into the next one. The newest press always keeps a place.
  queue(a) {
    if (this.q.length > 1) this.q.length = 1; const g = !!this.held.guard && this.clock - this.guardAt <= .15; this.q.push({ a, t: .7, g }); if (g) this.chord = true;
    this.last = { a, at: this.clock, fresh: this.clock - (this.lastAt ?? -9) > .35 }; this.lastAt = this.clock;
  }
  // An attack that arrives with guard has used that guard press, so the press must not go on to cancel it.
  next() { const e = this.q.shift(); if (this.q[0]) this.q[0].t = .7; if (this.held.guard) this.buf.guard = 0; return e?.a === 'heavy' ? 'H' : 'L'; }
  // busy is set by the hero mid-swing, when waiting presses must not run out.
  age(dt) {
    // A quick tap of both buttons counts as guard held until the attack has gone out.
    this.clock += dt; const g = this.q.some(e => e.g); if (this.chord && !g) { this.chord = false; if (!this.src.guard?.size) this.held.guard = false; }
    for (const a in this.buf) if (!(g && a === 'guard')) this.buf[a] -= dt; if (!this.busy) for (const e of this.q) e.t -= dt; while (this.q.length && this.q[0].t <= 0) this.q.shift();
  }
  take(a) { if (this.buf[a] > 0) { this.buf[a] = 0; return true; } return false; }
  update(dt) {
    this.age(dt); this.lookT -= dt;
    const k = c => this.keys.has(c) ? 1 : 0;
    let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), y = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    const p = this.readPad();
    if (p) {
      const L0 = stick(p.axes[0], p.axes[1], .14), R0 = stick(p.axes[2], p.axes[3], .1), ax = [...L0, ...R0], curve = v => v * (.4 + .6 * Math.abs(v)), use = () => { this.device = 'pad'; };
      const live = this.live(); this.had = true;
      if (this.sync) { this.sync = false; p.btn.forEach((on, i) => { this.pad[i] = on; }); }
      if ((ax[0] || ax[1]) && !this.away) { x = ax[0]; y = -ax[1]; use(); }
      // Gentle near the centre, quick at the edge. In menus the right stick scrolls instead.
      if ((ax[2] || ax[3]) && !this.away) { use(); if (live) { this.look.x += curve(ax[2]) * 3.7 * this.opt.cam * dt; this.look.y += curve(ax[3]) * 2.3 * this.opt.cam * (this.opt.inv ? -1 : 1) * dt; this.lookT = 1.4; } else this.onScroll?.(curve(ax[3]) * dt); }
      const btn = i => {
        const on = p.btn[i]; if (on === !!this.pad[i]) return; this.pad[i] = on; if (on && this.away) { if (i !== 9) return; this.away = false; } if (on) use();
        if (on && this.onPad && this.onPad(i)) { if (i > 11 && i < 16 && !live) this.rep = { i, t: .38 }; return; } const a = PAD[i]; if (!a) return; if (on) this.press(a, 'p' + i); else this.release(a, 'p' + i);
      };
      FIRST.forEach(btn); p.btn.forEach((_, i) => { if (!FIRST.includes(i)) btn(i); });
      // If a menu closed or focus came back with guard still down, pick it up again.
      if (live && this.live() && !this.away) for (const i of [4, 6]) if (p.btn[i] && this.pad[i] && !this.src.guard?.has('p' + i)) this.hold('guard', 'p' + i);
      // The left stick steps through menus as the D-pad does. Holding either one repeats.
      const d = ax[1] < -.6 ? 12 : ax[1] > .6 ? 13 : ax[0] < -.6 ? 14 : ax[0] > .6 ? 15 : 0; if (d !== this.dir) { this.dir = d; if (d && !this.live() && !this.away) { this.onPad?.(d); this.rep = { i: d, t: .38 }; } }
      const R = this.rep; if (R) { if (this.live() || (!p.btn[R.i] && this.dir !== R.i)) this.rep = null; else if ((R.t -= dt) <= 0) { R.t = .085; this.onPad?.(R.i); } }
    } else if (this.had && !this.padBlocked) {
      // Unplugged mid-fight: let go of everything it was holding and stop the battle.
      this.had = false; for (const i in this.pad) if (this.pad[i] && PAD[i]) this.release(PAD[i], 'p' + i); this.pad = {}; if (this.device === 'pad' && this.live()) this.onPause();
    }
    const B = document.body.classList, flag = (c, on) => { if (this[c + '_'] !== on) { this[c + '_'] = on; B.toggle(c, on); } }; flag('pad', this.device === 'pad'); flag('nopad', !!this.padBlocked); flag('touch', !!this.touching); flag('jk', !this.mouse);
    if (this.tm.x || this.tm.y) { x = this.tm.x; y = this.tm.y; }
    if (this.free && !this.touching && this.edge) this.look.x += this.edge * 1.9 * dt;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.move.x = clamp(x, -1, 1); this.move.y = clamp(y, -1, 1);
  }
}
