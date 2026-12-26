import { scroll, mark } from './scroll.js';
import { PATH } from './stroke.js';
import { SEE } from './rig.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { PAPER, paperTexture, LIT } from './ink.js';
import { G, DIFFS, TAU, clamp, damp, rand, pick, angDiff, dampAng } from './state.js';
import { Input } from './input.js';
import { buildWorld, BASES } from './world.js';
import { Crowd } from './crowd.js';
import { Fx } from './fx.js';
import { Audio } from './audio.js';
import { Hero } from './hero.js';
import { Officer } from './officer.js';
import { Coach } from './coach.js';
import { prefs, keepPrefs, marks } from './strings.js';
import { Hud } from './hud.js';
import { BOONS } from './boons.js';
import { armory, WEAPONS } from './armory.js';
import { Field } from './field.js';
import { City } from './city.js';
import { LEVELS, useMap } from './levels.js';
import { phone, PHONE, LOOKS } from './phone.js';
const $ = q => document.querySelector(q), canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
const scene = G.scene = new THREE.Scene(), camera = G.camera = new THREE.PerspectiveCamera(58, 1, .1, 900), sheet = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) }), composer = new EffectComposer(renderer, sheet), paper = new ShaderPass(PAPER); composer.addPass(new RenderPass(scene, camera)); composer.addPass(paper);
if (paper.uniforms) { const go = paper.render, U = paper.uniforms; U.tPaper.value = paperTexture(); paper.render = function (r, w, b, ...o) { U.tDepth.value = b.depthTexture; U.px.value.set(1 / b.width, 1 / b.height).multiplyScalar(b.height / 720); U.asp.value = b.width / b.height; U.t.value = G.time % 600; U.nf.value.set(camera.near, camera.far); if (U.night.value = LIT.on ? 1 : 0) { U.tLit.value = LIT.tex; U.ivp.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); } go.call(this, r, w, b, ...o); }; }
const input = G.input = new Input(canvas), sel = { char: 'sael', diff: 'veteran', level: 'valley' }; let ratio = PHONE ? Math.min(devicePixelRatio, LOOKS[1].ratio) : Math.min(devicePixelRatio, 1.5);
G.diff = DIFFS.veteran; G.audio = new Audio(); G.level = LEVELS.valley; G.world = buildWorld(scene, G.level); scene.fog = G.world.fog; G.fx = new Fx(scene); G.crowd = new Crowd(scene); G.hud = new Hud();
G.field = new Field(scene);
// Levels are built the first time they are chosen and then kept, so going back and forth is instant.
const built = { valley: [G.world, G.field] };
function enter(id) {
  const L = LEVELS[id]; if (!L || G.level === L) return; G.field.clear(); G.field.draw(); G.field.root.hidden = G.field.touchUse.hidden = true; G.world.root.visible = false;
  useMap(L); G.level = L; sel.level = id; G.dim = null; const [world] = built[id] ||= [buildWorld(scene, L)]; G.world = world; world.root.visible = true; scene.fog = world.fog; G.crowd.obsN = -1; G.field = built[id][1] ||= new City(scene);
  LIT.start(!!L.night); document.documentElement.classList.toggle('night', !!L.night); still.length = 0; if (PHONE) setLevel(level); G.audio.level?.(id);
}
const cam = { yaw: 0, pitch: .32, dist: 7.6, near: 7.6, fov: 58, p: new THREE.Vector3(0, 6, -100), l: new THREE.Vector3() };
function resize() { const w = innerWidth || 1280, h = innerHeight || 720; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
const game = G.game = {
  t: 0, focus: null, locked: true, wave: 0, taken: 0,
  reset() {
    G.field.clear();
    for (const o of G.officers) if (!o.gone) o.dispose(); G.officers.length = 0; G.crowd.clear(); G.fx.clear(); if (G.hero) G.hero.dispose(); G.diff = DIFFS[sel.diff]; G.hero = new Hero(sel.char, scene); G.hero.wish = { l: 0, a: 0 }; G.bases = BASES.map((b, id) => ({ ...b, id, def: 100, cap: null, gt: 0 })); G.bases.forEach(b => G.world.setOwner(b.id, b.owner)); G.ko = 0; G.morale = 50; Object.assign(this, { t: 0, focus: null, locked: true, wave: 1, taken: 0, over: false, quill: false, bossUp: false, msg: 0, boonIn: 0 }); cam.yaw = 0; cam.pitch = .3; G.slow = G.hitstop = G.shake = 0; $('#notes').replaceChildren(); if (this.yard) { this.drill(); return; }
    for (const b of G.bases) if (b.id && b.id < 6) for (let i = 0; i < 48; i++) this.guard(b); for (let i = 0; i < 46; i++) G.crowd.spawn(0, rand(-13, 13), rand(-104, -92), i % 15 === 0 ? 1 : 0, -1, 1 + i % 2); for (let k = 0; k < 10; k++) { const [x, z] = G.level.streets ? G.world.land.onRoad(k, .3 + rand(.4)) : [rand(-60, 60), rand(-74, -20)]; for (let i = 0; i < 8; i++) G.crowd.spawn(1, x + rand(-4, 4), z + rand(-4, 4), 0, -1, 1 + k % 2); }
    new Officer('perrin', 0, -6, -95, { dest: 1 }); new Officer('tobiah', 0, 6, -95, { dest: 2 });
    G.field.begin();
  },
  // Practice yard: no battle, just a ring of soldiers who never strike and stand up again.
  drill() { const H = G.hero; G.diff = { ...DIFFS.squire, tokens: 0 }; H.x = 0; H.z = -72; for (let i = 0; i < 26; i++) this.dummy(i); },
  dummy(i) { const a = i * 2.4, r = 3.2 + (i % 13) * .75; return G.crowd.spawn(1, G.hero.x + Math.cos(a) * r, G.hero.z + Math.sin(a) * r, i % 12 === 5 ? 1 : 0, -1, -1); },
  guard(b) { const a = rand(TAU), r = rand(3, b.r - 2), k = rand(); return G.crowd.spawn(1, b.x + Math.cos(a) * r, b.z + Math.sin(a) * r, k < .07 ? 1 : k < .2 ? 2 : k < .28 ? 3 : k < .37 ? 4 : 0, b.id); },
  start(yard = false) { this.yard = yard === true; G.audio.start(); this.reset(); G.mode = 'play'; G.hud.show(null); input.clear(); input.lockPointer(); if (this.yard) G.hud.banner('Practice yard', 'Nothing here strikes back'); else G.hud.banner(...G.level.say.open); },
  nextGoal(id, T) {
    const way = G.field.way(id, T); if (way >= 0) return way;
    const seen = new Set([id]); let q = G.bases[id].link.map(l => [l, l]).sort(() => rand() - .5); while (q.length) { const [n, first] = q.shift(); if (seen.has(n)) continue; seen.add(n); if (n === 6 && T === 0 && this.locked) continue; if (G.bases[n].owner !== T) return first; for (const l of G.bases[n].link) q.push([l, first]); } return -1; },
  onKill(T, x, z, hero, big) {
    G.field.killed(T, x, z, hero, big);
    G.morale = clamp(G.morale + (T ? .02 : -.05), 5, 95); if (hero) { G.ko++; G.hero.gain(big ? 2.5 : .65); G.hero.gainXp(big ? 5 : 1); if (G.ko % 100 === 0) { G.hud.banner(G.ko + ' struck out', pick(['The line wavers', 'They break before you', 'Clean paper behind you'])); G.morale = clamp(G.morale + 4, 5, 95); G.hero.hp = Math.min(G.hero.maxHp, G.hero.hp + G.hero.maxHp * .15); G.audio.chime(); } }
    if (T) for (const b of G.bases) if (b.owner && b.id !== 6 && Math.hypot(b.x - x, b.z - z) < b.r + 5) b.def = Math.max(0, b.def - (hero ? (b.id > 2 ? .9 : 1.15) : .16) * (big ? 2 : 1));
  },
  onOfficer(a, hero) {
    G.field.officer(a, hero);
    if (a.team === 0) { G.morale = clamp(G.morale - 12, 5, 95); G.hud.banner(a.name + ' has withdrawn', 'Morale falls'); return; } if (hero) G.hero.gainXp(40); G.morale = clamp(G.morale + 10, 5, 95); G.hud.banner(a.name.split(',')[0] + ' is struck out', hero ? 'By your hand' : 'The companies cheer'); if (this.focus === a) this.focus = null;
    if (a.d.boss) { this.end(true, G.level.say.won); return; } const b = G.bases.find(b => b.cap === a); if (b) { b.cap = null; this.capture(b, 0); }
  },
  capture(b, T) {
    b.owner = T; b.def = T ? 60 : 100; G.world.setOwner(b.id, T); G.fx.pillar(b.x, b.z, 5, 26, T ? 0x9a4dff : 0xffa030, 1.2); G.fx.ring(b.x, .1, b.z, b.r, T ? 0x9a4dff : 0xffa030, 1); G.audio.boom(1); G.morale = clamp(G.morale + (T ? -9 : 9), 5, 95); G.hud.note(T ? b.name + ' has fallen' : b.name + ' is yours', T ? 'The Blot holds it now' : 'Reinforcements will march from here');
    if (!T) { for (let i = 0; i < G.crowd.on.length; i++) if (G.crowd.on[i] && G.crowd.team[i] && G.crowd.home[i] === b.id) { G.crowd.home[i] = -1; G.crowd.dest[i] = G.level.streets ? G.field.hop(b.id, 6) : 6; } for (let i = 0; i < 12; i++) G.crowd.spawn(0, b.x + rand(-6, 6), b.z + rand(-6, 6), 0, -1, b.id); this.taken++; const H = G.hero; if (Math.hypot(H.x - b.x, H.z - b.z) < b.r + 15) { H.hp = Math.min(H.maxHp, H.hp + H.maxHp * .35); this.boonIn = 1.1; } if (this.taken >= 2 && !this.quill) { this.quill = true; const a = rand(TAU); const q = new Officer(G.level.rival, 1, clamp(H.x + Math.cos(a) * 16, -110, 110), clamp(H.z + Math.sin(a) * 16, -110, 110), { dest: b.id }); this.focus = q; G.hud.banner(q.name, q.d.say); } }
    const held = G.bases.filter(b => b.id && b.id < 6 && !b.owner).length; if (held >= 4 && this.locked) { this.locked = false; G.hud.banner(...G.level.say.ward); G.audio.tempest(); G.shake = .6; for (let i = 0; i < 70; i++) this.guard(G.bases[6]); } if (T && b.id === 0) this.end(false, G.level.say.lost);
    G.field.captured(b, T);
  },
  // Taking a stronghold in person earns a choice of three upgrades.
  offer() {
    const H = G.hero, left = BOONS.filter(b => !H.boons.includes(b.id)).sort(() => rand() - .5).slice(0, 3); if (!left.length) return;
    const take = b => { H.boons.push(b.id); b.on(H); G.audio.chime(); G.fx.ring(H.x, .1, H.z, 6, H.c.col, .6); G.hud.note(b.name, b.text); if (!G.bot) resume(); };
    if (G.bot) { take(left[0]); return; } G.mode = 'boon'; this.boonAt = performance.now(); document.exitPointerLock?.(); input.clear(); G.hud.boons(left, take);
  },
  objective() {
    const fo = G.field.goal(); if (fo) return fo;
    if (this.yard) return 'Practice yard'; if (this.bossUp) return G.level.say.foe; if (!this.locked) return G.level.say.enter; const n = G.bases.filter(b => b.id && b.id < 6 && !b.owner).length; return `Take strongholds: ${n} of 4`; },
  update(dt) {
    G.field.update(dt);
    this.t += dt; this.wave -= dt; const C = G.crowd, H = G.hero; if (this.yard) { H.gauge = Math.min(100, H.gauge + dt * 12); if (this.wave <= 0) { this.wave = .5; if (C.count[1] < 24) for (let i = 0; i < 4; i++) this.dummy(rand(40) | 0); } return; } if (this.boonIn > 0 && (this.boonIn -= dt) <= 0) this.offer();
    if (this.wave <= 0) { this.wave = 2.4; for (const T of [0, 1]) { const cap = T ? 400 : 120, own = G.bases.filter(b => b.owner === T && (T || b.id !== 6)); const src = own.filter(b => b.link.some(l => G.bases[l].owner !== T)); const n = Math.round((T ? 8 : 6) * (T ? 1.4 - G.morale / 125 : .6 + G.morale / 125)); if (src.length && C.count[T] < cap) { const b = pick(src), g = this.nextGoal(b.id, T); if (g >= 0) for (let i = 0; i < n; i++) C.spawn(T, b.x + rand(-5, 5), b.z + rand(-5, 5), rand() < .06 ? 1 : rand() < .1 ? 2 : rand() < .09 ? 3 : rand() < .1 ? 4 : 0, -1, g); } } }
    for (const b of G.bases) {
      b.gt -= dt; if (b.gt > 0) continue; b.gt = .5; const e = C.countNear(1, b.x, b.z, b.r), a = C.countNear(0, b.x, b.z, b.r), here = Math.hypot(H.x - b.x, H.z - b.z) < b.r + 3;
      if (b.owner === 1) { if (b.id === 6) { if (!this.locked && here && !this.bossUp) { this.bossUp = true; const o = new Officer(G.level.boss, 1, b.x, b.z + 6, { home: 6 }); this.focus = o; G.hud.banner(o.name, o.d.say); G.audio.tempest(); } continue; } if (b.def > 0 && e < 46 && C.count[1] < 440) { this.guard(b); this.guard(b); }; if (b.def <= 0 && !b.cap) { const id = G.level.cast[b.id] || 'captain', o = b.cap = new Officer(id, 1, b.x, b.z + 4, { home: b.id }); if (id === 'captain') o.name = 'Warden of ' + b.name; if (here) { this.focus = o; G.hud.banner(o.name, o.d.say || 'The commander steps forward'); } } }
      else { const n = e - a - (here ? 14 : 0); if (n > 3) { const home = b.id === 0; b.def -= Math.min(4, 1 + n * .12) * (home ? .22 * G.diff.dmg + .08 : 1);
        // Home gives plenty of notice and raises defenders before it can fall.
        if (home && b.def < 75 && C.count[0] < 170) for (let i = 0; i < 2; i++) C.spawn(0, b.x + rand(-6, 6), b.z + rand(-6, 6), rand() < .12 ? 1 : 0, 0);
        if (home && b.def < (b.cry ?? 60)) { b.cry = b.def - 25; G.hud.banner(G.level.say.falling, 'Return home or the battle is lost'); G.audio.tell(true); }
        if (b.def < 60 && !b.warn) { b.warn = true; G.hud.note(b.name + ' is under attack', 'Send them back'); } if (b.def <= 0) { b.warn = false; this.capture(b, 1); } } else { b.def = Math.min(100, b.def + 1.5); if (b.def > 90) b.cry = 60; if (b.def > 90) b.warn = false; } }
    }
  },
  end(win, why) {
    // Nobody loses in the yard: back up with full health.
    if (this.yard) { const H = G.hero; H.alive = true; H.hp = H.maxHp; H.st = 'down'; H.t = 0; H.inv = 2; G.hud.yardSay('Back on your feet.', 'miss'); return; }
    if (this.over) return; this.over = true; G.slow = 1.8; G.audio.fanfare(win); this.endT = 2.6; this.win = win; this.why = why; if (win) { G.hero.inv = 99; G.hero.rig.play('victory', 1.2); G.hero.st = 'victory'; for (let i = 0; i < G.crowd.on.length; i++) if (G.crowd.on[i] && G.crowd.team[i] && !G.crowd.dead[i]) G.crowd.hurt(i, 9999, { kx: 0, kz: 0, kb: 1, up: 4, src: 'unit' }); } },
  finish() { G.mode = 'result'; document.exitPointerLock?.(); const h = G.hero, m = this.t / 60, s = (this.win ? 40 : 0) + clamp(G.ko / 12, 0, 30) + clamp(20 - h.taken / 90, 0, 20) + clamp(h.stats.parry + h.stats.dodge, 0, 10) + (m < 14 ? 5 : 0), rank = s > 88 ? 'S' : s > 70 ? 'A' : s > 52 ? 'B' : s > 30 ? 'C' : 'D'; if (this.win && !G.bot && !this.testing) mark(G.level.id, rank, sel.diff, Object.keys(DIFFS)); G.hud.result(this.win, this.why, [['Struck out', G.ko], ['Time', `${m | 0}:${String(this.t % 60 | 0).padStart(2, '0')}`], ['Best hit chain', h.stats.best], ['Perfect guards', h.stats.parry], ['Clean dodges', h.stats.dodge], ['Sunders', h.stats.sunder], ['Damage taken', Math.round(h.taken)]], rank); },
};
// The coach watches the strings: it starts with every battle, and runs the practice yard.
G.coach = new Coach(); const plainStart = game.start; game.start = function (yard) { this.testing = false; plainStart.call(this, yard); G.coach.begin(this.yard); };
// Autoplay, used for playtesting: ?bot in the address bar
function bot(dt) {
  const H = G.hero, C = G.crowd; input.move.x = input.move.y = 0; bot.t = (bot.t || 0) - dt; let tx, tz; const foe = G.officers.filter(a => a.team && a.alive).map(a => [a, Math.hypot(a.x - H.x, a.z - H.z)]).sort((a, b) => a[1] - b[1])[0], threat = foe && foe[1] < 7 && foe[0].st === 'atk' && foe[0].glint && foe[0].hi === 0;
  if (threat && foe[0].mv.unblock) input.press('dash', 'b'); const gd = (threat && !foe[0].mv.unblock && foe[0].t / foe[0].mv.dur > foe[0].mv.hits[0] - .13 / foe[0].mv.dur && rand() < .35); if (gd) { input.press('guard', 'b'); bot.g = .3; } else if ((bot.g = (bot.g || 0) - dt) < 0) input.release('guard', 'b');
  const goal = !game.locked ? G.bases[6] : G.bases.filter(b => b.id && b.id < 6 && b.owner).sort((a, b) => Math.hypot(a.x - H.x, a.z - H.z) - Math.hypot(b.x - H.x, b.z - H.z))[0] || G.bases[0]; const near = C.nearest(1, H.x, H.z, 6); if (foe && foe[1] < 16) { tx = foe[0].x; tz = foe[0].z; } else if (Math.hypot(goal.x - H.x, goal.z - H.z) > goal.r || near < 0) { const i = Math.hypot(goal.x - H.x, goal.z - H.z) < goal.r ? C.nearest(1, H.x, H.z, 25) : -1; tx = i < 0 ? goal.x : C.x[i]; tz = i < 0 ? goal.z : C.z[i]; } else { tx = C.x[near]; tz = C.z[near]; }
  const fg = G.field.guide(H, goal, foe); if (fg) { tx = fg.x; tz = fg.z; if (fg.hit && Math.hypot(tx - H.x, tz - H.z) < fg.hit && bot.t <= 0 && !input.q.length) { bot.t = .2; input.press('light', 'b'); } }
  const d = Math.hypot(tx - H.x, tz - H.z), a = angDiff(cam.yaw, Math.atan2(tx - H.x, tz - H.z)); if (d > 2) { input.move.x = -Math.sin(a); input.move.y = Math.cos(a); } if (bot.stuck > 1.2) { input.move.x = Math.cos(a); input.move.y = Math.sin(a); if (bot.stuck > 2) bot.stuck = 0; } bot.stuck = Math.hypot(H.x - (bot.x || 0), H.z - (bot.z || 0)) < 1.5 * dt && d > 3 ? (bot.stuck || 0) + dt : bot.stuck > 1.2 ? bot.stuck + dt : 0; bot.x = H.x; bot.z = H.z;
  H.steed?.bot(input, d, near, foe);
  if (bot.t <= 0 && (near >= 0 || (foe && foe[1] < 5))) { bot.t = .13; if (H.gauge >= 100) input.press('tempest', 'b'); input.release('heavy', 'b');
    // Work through whole strings, feeding the next button once the last one has been used.
    if (!input.q.length) { if (!bot.plan) { const K = Object.keys(H.c.moves.ground).filter(k => /^[LHD]+$/.test(k)); bot.plan = pick(K); if (rand() < .12) bot.plan = 'J' + pick(Object.keys(H.c.moves.air)); } const k = bot.plan[0]; bot.plan = bot.plan.slice(1); input.press({ L: 'light', H: 'heavy', D: 'dash', J: 'jump' }[k], 'b'); } }
}
function step(real) {
  let dt = Math.min(real, .05); if (G.mode === 'pause' || G.mode === 'boon') return; if (G.hitstop > 0) { G.hitstop -= dt; dt *= .04; } if (G.slow > 0) { G.slow -= real; dt *= .32; } G.time += dt; const play = G.mode === 'play', H = G.hero;
  if (play) { if (G.bot) bot(dt); if (G.coach.demo) G.coach.play(H, dt); H.update(dt, game.over ? { move: { x: 0, y: 0 }, held: {}, buf: {}, q: [], take: () => false } : input, cam.yaw); if (!game.over) { G.coach.tick(H, dt); game.update(dt); } } else H.draw(dt);
  if (play || G.mode === 'result') { G.crowd.update(dt); for (const o of G.officers) if (!o.gone) o.update(dt); G.officers.filter(o => o.gone); } G.fx.update(dt); G.world.update(dt); if (play && G.time * 4 % 1 < dt * 4) G.near = G.crowd.countNear(1, H.x, H.z, 14); if (game.over && play) { game.endT -= real; if (game.endT <= 0) game.finish(); }
}
// How far the camera can pull back before scenery gets in the way. Low rubble it can see over is ignored.
function clearView(t, dx, dy, dz, d) {
  const h = Math.hypot(dx, dz) || 1; let best = d;
  for (const o of G.world.obstacles) { const ox = o.x - t.x, oz = o.z - t.z, R = o.r + .25; if (ox * ox + oz * oz > (d + R) * (d + R)) continue; const p = (ox * dx + oz * dz) / h, q = ox * ox + oz * oz - p * p; if (p <= 0 || q >= R * R) continue; let s = (p - Math.sqrt(R * R - q)) / h; if (o.fades) { if (o.r < .9) continue; s = Math.max(s, 5); } if (s < .3 || s >= best || t.y + dy * s > (o.h ?? 3.2) + .3) continue; best = s; }
  return Math.max(2.8, best - .2);
}
function view(dt) {
  const H = G.hero, L = input.look, v = new THREE.Vector3(), t = new THREE.Vector3();
  if (G.mode === 'title') { const a = G.time * .12 + .5; H.x = 0; H.z = -84; H.yaw = Math.PI - .55; const wide = innerWidth > 900; v.set(H.x + Math.sin(.35 + Math.sin(a) * .25) * 4.6, 1.5, H.z - Math.cos(.35 + Math.sin(a) * .25) * 4.6); const s = wide ? 1.35 : 0; t.set(H.x + s, wide ? 1.15 : .6, H.z); const s2 = cam.snap ? 1 : .08; cam.snap = false; cam.p.lerp(v, s2); cam.l.lerp(t, s2); camera.fov = 48; }
  else {
    cam.yaw -= L.x; cam.pitch = clamp(cam.pitch + L.y, -.12, 1.15); const f = H.lock; if (f) { cam.yaw = dampAng(cam.yaw, Math.atan2(f.x - H.x, f.z - H.z), 5, dt); } else if (!L.x && input.lookT <= 0 && (G.bot || input.device === 'pad' || input.device === 'touch') && H.wish.l > .3 && (H.st === 'free' || (input.device === 'touch' && H.st === 'atk'))) { const d = angDiff(cam.yaw, H.yaw); if (Math.abs(d) < 2) cam.yaw += d * dt * (H.st === 'atk' ? .4 : input.device === 'touch' ? 1.1 : .7); }
    H.steed?.camera(cam, dt);
    const tall = clamp((1 - camera.aspect) * 2, 0, 1); // an upright phone sees a narrow slice, so stand back and look a little lower
    const boss = game.focus && Math.hypot(game.focus.x - H.x, game.focus.z - H.z) < 16 ? 1.6 : 0, want = H.st === 'tempest' ? 13 : H.st === 'sunder' && H.tg.a ? 5 : 6.7 + boss + tall * 1.6; cam.dist = damp(cam.dist, want, 4, dt); const c = Math.cos(cam.pitch); t.set(H.x, H.y * .7 + 1.55 - tall * .75, H.z); const free = clearView(t, -Math.sin(cam.yaw) * c, Math.sin(cam.pitch), -Math.cos(cam.yaw) * c, cam.dist); cam.near = free < cam.near ? damp(cam.near, free, 22, dt) : damp(cam.near, free, 3, dt); v.set(t.x - Math.sin(cam.yaw) * c * cam.near, Math.max(.4, t.y + Math.sin(cam.pitch) * cam.near), t.z - Math.cos(cam.yaw) * c * cam.near); const k = 1 - Math.exp(-16 * dt); cam.p.lerp(v, k); cam.l.lerp(t, k); cam.fov = damp(cam.fov, H.st === 'dash' ? 68 : 58, 8, dt); camera.fov = cam.fov + tall * 9;
  }
  if (armory.open) armory.view(cam, H, dt);
  camera.near = G.shot || (G.mode !== 'title' && !armory.open) ? .1 : armory.open ? 1.9 : 2.6; /* menus: nothing may stand right in front of the portrait */ SEE.size.value = 0; L.x = L.y = 0; camera.position.copy(cam.p); camera.lookAt(cam.l);
  if (G.shot) return G.shot(camera, dt); // a film camera takes over when one is set
  // A blow may lean and squeeze the picture for a moment: G.cut = { roll, fov, push }, radians, degrees and metres, all easing back to nothing
  if (G.cut) { const q = G.cut, k = reduced ? 0 : 1; camera.rotation.z += (q.roll || 0) * k; camera.fov += (q.fov || 0) * k; if (q.push) camera.translateZ(-q.push * k); const e = Math.exp(-6.5 * dt); q.roll = (q.roll || 0) * e; q.fov = (q.fov || 0) * e; q.push = (q.push || 0) * e; if (Math.abs(q.roll) + Math.abs(q.fov) * .1 + Math.abs(q.push) < .002) G.cut = null; }
   if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 1.9); const s = G.shake * G.shake * .7 * (reduced ? .15 : 1); camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camera.rotation.z += rand(-s, s) * .05; } camera.updateProjectionMatrix();
  if (G.mode !== 'title' && !armory.open && renderer.domElement) { camera.updateMatrixWorld(); const w = renderer.domElement.width, h = renderer.domElement.height; t.set(H.x, H.y + 1.1, H.z); SEE.at.value.z = -v.copy(t).applyMatrix4(camera.matrixWorldInverse).z; v.copy(t).project(camera); SEE.at.value.x = (v.x + 1) / 2 * w; SEE.at.value.y = (v.y + 1) / 2 * h; SEE.at.value.w = H.y + .5; SEE.size.value = Math.min(h, w * 1.2) * .4; }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let nth = 0; function draw() { G.crowd.render(); if (PHONE) renderer.shadowMap.needsUpdate = nth++ % LOOKS[level].every === 0; composer.render(); }
let last = performance.now(), avg = 16, slowT = 0; function loop(n) { requestAnimationFrame(loop); const raw = (n - last) / 1000, dt = clamp(raw, 0, .1); last = n; if (G.manual) return; frame(dt); if (raw < .15) avg += (raw * 1000 - avg) * .05; G.fps = 1000 / avg; if (G.mode === 'play') quality(dt); }
// Below about 55 frames a second the picture gets a little less fine. If that did not help, the graphics card was not the brake, so the sharp picture comes back for good.
// On a phone each step down also saves on shadows and smoothing. A step that does not help is taken back, since some phones hold every page to 30 a second to save the battery.
let level = 1, still = [], picture = ['fine', 'light'].includes(prefs.picture) ? prefs.picture : 'auto'; function setLevel(n) {
  level = n; const L = LOOKS[n], sun = G.world.sun; ratio = Math.min(devicePixelRatio, L.ratio); renderer.shadowMap.autoUpdate = false; if (sun.shadow.mapSize.x !== L.shade) { sun.shadow.mapSize.set(L.shade, L.shade); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (!still.length) scene.traverse(o => { if (o.castShadow && o.isInstancedMesh) still.push(o); }); for (const o of still) o.castShadow = !L.bare; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== L.smooth) { t.samples = L.smooth; t.dispose(); } resize();
}
// Judged over three seconds at a time, so one busy moment does not decide it.
let sum = 0, count = 0, tried = 0, fails = 0, rest = 0; function settle(dt) {
  if (picture !== 'auto' || fails > 2) return; if ((rest -= dt) > 0) return; sum += dt; count++; if (sum < 3) return; const m = sum / count * 1000; sum = count = 0;
  if (tried) { if (m > tried * .95) { setLevel(level - 1); fails++; rest = 12 * fails; } tried = 0; } else if (m > 19 && level < LOOKS.length - 1) { tried = m; setLevel(level + 1); rest = .5; }
}
const setPicture = v => { picture = prefs.picture = v; keepPrefs(); sum = count = tried = fails = 0; rest = 5; if (PHONE) setLevel(v === 'fine' ? 0 : v === 'light' ? 3 : 1); };
let easeT = 0, eased = 0, was = 1, easeEnd = false; function quality(dt) {
  if (PHONE) { settle(dt); return; }
  if (eased) { easeT += dt; if (easeT > 3) { if (avg > eased * .95) { ratio = was; easeEnd = true; resize(); } eased = easeT = 0; } return; }
  slowT = avg > 18.2 ? slowT + dt : 0; if (!easeEnd && slowT > 2 && ratio > .71) { eased = avg; was = ratio; ratio = Math.max(.7, ratio - .2); slowT = 0; resize(); }
}
let felt = 0; function frame(dt) { if (G.shake > felt + .08) input.rumble(G.shake * .9, 90 + G.shake * 200); felt = G.shake; if (!G.bot) input.update(dt); else input.age(dt); step(dt); view(dt); G.hud.update(); phone.update(); draw(); }
const unroll = scroll($('#maps'), id => { if (id === G.level.id) return; sel.level = id; unroll(sel); setTimeout(() => { if (G.mode !== 'title' || sel.level !== id) return; enter(id); title(); $(`#maps [data-id="${id}"]`)?.focus(); }, 40); }, DIFFS); // the panel opens first, then the world behind it changes
const menu = () => { unroll(sel); G.hud.menu(sel, id => { sel.char = id; game.reset(); G.crowd.clear(); menu(); }, id => { sel.diff = id; G.diff = DIFFS[id]; menu(); }); };
const title = () => { cam.snap = true; G.mode = 'title'; game.yard = false; game.reset(); for (const o of G.officers) o.dispose(); G.officers.length = 0; G.hud.show('title'); menu(); $('#go').focus(); };
const pause = () => { if (G.mode === 'play' && !game.over) { G.coach.stop(); G.mode = 'pause'; showPause(); document.exitPointerLock?.(); } else if (G.mode === 'pause') { if ($('#moves').hidden) resume(); else back(); } }, resume = () => { G.mode = 'play'; G.hud.show(null); input.clear(); input.lockPointer(); };
const showPause = (at = '#resume') => { G.hud.show('pause'); $('#yreset').hidden = !game.yard; $('#quit').textContent = game.yard ? 'Leave the yard' : 'Leave battle'; $(at).focus(); };
// The move list opens from the pause menu or straight from play, and closes to wherever it came from.
let from = 'pause'; const openMoves = f => { from = f; if (f === 'play') { G.coach.stop(); G.mode = 'pause'; document.exitPointerLock?.(); } G.hud.movelist(G.hero, game.yard, id => { G.coach.pick(id); resume(); }); const e = game.yard && G.coach.target ? $(`#mvl [data-id="${G.coach.target.id}"]`) : $('#mvl .mv'); e.focus(); if (game.yard) e.scrollIntoView({ block: 'center' }); }, back = () => from === 'play' ? resume() : showPause('#mlist');
$('#mlist').onclick = () => openMoves('pause'); $('#mvback').onclick = back; $('#yreset').onclick = () => game.start(true); $('#practice').onclick = () => game.start(true);
$('#mvreset').onclick = e => { const b = e.currentTarget; if (b.dataset.sure) { delete b.dataset.sure; marks(G.hero.id).length = 0; keepPrefs(); if (game.yard) G.coach.aim(G.coach.y.i); G.hud.movelist(G.hero, game.yard, id => { G.coach.pick(id); resume(); }); b.focus(); } else { b.dataset.sure = 1; b.textContent = 'Press again to clear'; } }; $('#mvreset').onblur = e => { delete e.target.dataset.sure; e.target.textContent = 'Clear marks'; };
// Extra controls that only exist during play: the yard's own, and a shortcut to the move list.
const extra = { list: () => openMoves('play'), next: () => G.coach.turn(1), prev: () => G.coach.turn(-1), spar: () => G.coach.spar(), show: () => G.coach.show() }, XPAD = { 17: 'list', 12: 'list', 13: 'spar', 14: 'prev', 15: 'next', 5: 'show' }, XKEY = { KeyM: 'list', KeyT: 'spar', KeyB: 'prev', KeyN: 'next', KeyV: 'show' };
const doExtra = a => { if (!a || G.mode !== 'play' || game.over || G.bot || (a !== 'list' && !game.yard)) return false; extra[a](); return true; }; input.onKey = c => doExtra(XKEY[c]); input.live = () => G.mode === 'play';
for (const b of document.querySelectorAll('#ykeys button')) { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); b.onclick = () => doExtra(b.dataset.x); }
// Move list steering: nearest row in the direction pressed. L1 and R1 jump between groups.
function steer(L, at, i) {
  if (i === 4 || i === 5) { const S = [...document.querySelectorAll('#mvl section')], n = S.findIndex(s => s.contains(at)), s = S[clamp(n + (i === 5 ? 1 : -1), 0, S.length - 1)]; s.querySelector('.mv').focus({ preventScroll: true }); s.scrollIntoView({ block: 'start' }); return; }
  const r = at.getBoundingClientRect(), v = i < 14, sg = i % 2 ? 1 : -1; let b = null, bs = 1e9; for (const e of L) { if (e === at) continue; const q = e.getBoundingClientRect(), a = (v ? q.top - r.top : q.left - r.left) * sg, c = Math.abs(v ? q.left - r.left : q.top - r.top); if (a < 6 || (!v && c > r.height)) continue; const s = a + c * .3; if (s < bs) { bs = s; b = e; } } if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
}
input.onScroll = v => { const s = document.querySelector('.scr:not([hidden])'); if (s) s.scrollTop += v * 1500; };
// Controller menus: D-pad or left stick moves, Cross selects, Circle backs out.
input.onPad = i => {
  if (G.mode === 'play') return (game.yard || i === 17) && doExtra(XPAD[i]); const scr = document.querySelector('.scr:not([hidden])'); if (!scr) return false; const L = [...scr.querySelectorAll('button,input,.mv')].filter(e => !e.hidden); let n = L.indexOf(document.activeElement);
  if (G.mode === 'boon' && performance.now() - game.boonAt < 450) return true; // ignore mashing from the fight
  if (i === 9) { if (G.mode === 'pause') pause(); else scr.querySelector('.cta')?.click(); return true; }
  if (i === 1) { if (G.mode === 'pause') pause(); return true; }
  if (i === 0) { const e = n < 0 ? scr.querySelector('.cta') || L[0] : L[n], k = n; e.click(); const S = document.querySelector('.scr:not([hidden])'); if (S === scr && k >= 0 && !scr.contains(document.activeElement)) [...S.querySelectorAll('button,input,.mv')].filter(e => !e.hidden)[k]?.focus(); return true; }
  if (scr.id === 'moves') { if (n < 0) L[0].focus(); else if (i === 4 || i === 5 || (i > 11 && i < 16)) steer(L, L[n], i); return true; }
  const at = document.activeElement; if ((i === 14 || i === 15) && at.type === 'range') { if (i === 15) at.stepUp(); else at.stepDown(); at.dispatchEvent(new Event('input')); return true; }
  const d = { 12: -1, 14: -1, 13: 1, 15: 1 }[i]; if (d) { n = n < 0 ? (d > 0 ? 0 : L.length - 1) : (n + d + L.length) % L.length; L[n].focus(); L[n].scrollIntoView({ block: 'nearest' }); } return true;
};
input.onPause = pause; document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !G.bot && input.device === 'keys' && document.hasFocus()) pause(); }); addEventListener('blur', () => { if (G.mode === 'play' && !G.bot) pause(); });
$('#go').onclick = () => { phone.fill(); game.start(); }; $('#resume').onclick = () => { phone.fill(); resume(); }; $('#quit').onclick = title; $('#again').onclick = () => game.start(); $('#menu').onclick = title; for (const k of ['sfx', 'music']) $('#v' + k).oninput = e => G.audio.setVol(k, +e.target.value);
input.opt.cam = clamp(+prefs.cam || 1, .4, 2); input.opt.inv = !!prefs.inv; $('#ocam').value = input.opt.cam; $('#oinv').checked = input.opt.inv;
const keep = () => { input.opt.cam = +$('#ocam').value; input.opt.inv = $('#oinv').checked; Object.assign(prefs, input.opt); keepPrefs(); }; $('#ocam').oninput = $('#oinv').onchange = keep;
const comboBtns = [...document.querySelectorAll('#ocombo button')], comboShow = () => comboBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === prefs.combo)); comboBtns.forEach(b => { b.onclick = () => { prefs.combo = b.dataset.v; keepPrefs(); comboShow(); }; }); comboShow();
// Test helper: BB.combo('sael', 'LLH') plays a string in the practice yard and reports each move it produced.
// Prefixes: G guard held, D dash first, J jump first, C after a perfect guard. An F at the front holds the first heavy to full charge.
function combo(char, seq, each) {
  G.manual = true; sel.char = char; game.start(true); game.testing = true; const H = G.hero, out = [], dt = 1 / 60; let S = [...seq], hold = 0, t = 0, last = null, ko = G.ko; const tick = () => { input.age(dt); step(dt); view(dt); t += dt; if (H.mv && H.mv !== last && H.st === 'atk') { last = H.mv; out.push({ key: last.key, name: last.name, at: +t.toFixed(2), dur: +last.dur.toFixed(2) }); } each?.(H, t); };
  if (S[0] === 'G') { S.shift(); input.held.guard = true; } if (S[0] === 'F') { S.shift(); hold = 1; } if (S[0] === 'C') { S = ['L']; H.counter = 1; } for (let i = 0; i < 20; i++) tick(); let n = 0;
  while ((S.length || input.q.length || H.st !== 'free' || H.y > 0) && t < 14) { if (!S.length && !input.q.length) input.held.guard = false; if (S.length && input.q.length < 2 && !(input.buf.jump > 0 || input.buf.dash > 0) && (n === 0 || t - n > .16)) { const k = S.shift(); if (k === 'L' && H.y > 0 && H.vy > 6) { S.unshift(k); } else { input.press({ L: 'light', H: 'heavy', D: 'dash', J: 'jump' }[k], 'b'); n = t; } } if (input.held.heavy && t - n > (hold ? .9 : .05)) { input.release('heavy', 'b'); hold = 0; } tick(); } input.held.guard = false; draw();
  return { char, seq, moves: out, time: +t.toFixed(2), hits: H.stats.best, ko: G.ko - ko };
}
window.BB = { WEAPONS, PATH, LIT, LEVELS, enter, composer, renderer, combo, BOONS, G, sel, cam, game, input, title, frame, step, view, run(sec, dt = 1 / 30) { for (let t = 0; t < sec && G.mode === 'play'; t += dt) { input.age(dt); step(dt); view(dt); } G.hud.update(); draw(); } };
armory.init({ game, sel, input, title }); phone.init(input, picture, setPicture); if (PHONE) setPicture(picture);
title();
if (new URLSearchParams(location.search).has('bot')) { G.bot = true; game.start(); } requestAnimationFrame(loop);
