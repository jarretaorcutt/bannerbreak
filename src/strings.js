// Reads a warrior's move tables: how a button string splits into presses, what each entry is called and where it is listed.
// Nothing here knows a particular string, so new moves show up everywhere by themselves.
// Presses: L light, H heavy, F heavy held to full charge, G guard held, D dash, J jump, C perfect guard or clean dodge, T tempest.
const NAMES = { L: 'light', H: 'heavy', F: 'hold heavy', G: 'hold guard', D: 'dash', J: 'jump', C: 'perfect guard or clean dodge', T: 'tempest', A: 'in the air' };
const GROUPS = [
  ['Strings', 'Start light. Each swing leads into the next.', /^L/],
  ['Heavy first', 'Tap heavy to open, then carry on.', /^H/],
  ['Full charge', 'Hold heavy until it chimes, then let go.', /^full/],
  ['Out of a dash', 'Attack while the dash is still going.', /^D/],
  ['With guard held', 'Keep guard held and attack.', /^G/],
  ['Counter', 'After a perfect guard or a clean dodge, press either attack.', /^C/],
];
const AIR = ['In the air', 'Jump first, or follow a launcher up.'], TEMPEST = ['Tempest', 'When the gauge is full.'], ULT = { sael: 'Riptide', brannoch: 'Seabreaker', ione: 'Wildfire' };
export const presses = key => key.startsWith('full') ? ['F', ...key.slice(4)] : key[0] === 'C' ? ['C', 'L', ...key.slice(1)] : [...key];
export const say = T => T.map(t => NAMES[t]).join(', ');
const reach = (S, key) => { const root = key.startsWith('full') ? 4 : /^[GD]/.test(key) ? 2 : 1; for (let n = root; n <= key.length; n++) if (!S[key.slice(0, n)]) return false; return true; };
const keysOf = S => Object.keys(S || {}).filter(k => k && /^(full|[GD](?=[LH])|C)?[LH]*$/.test(k) && reach(S, k));
// Up to two words on what a move does, read from its own numbers.
function traits(v, air) {
  const o = []; if (v.launch) o.push('Launcher'); if (v.plunge) o.push('Dive'); if (v.wave) o.push('Travels'); if (v.pull) o.push('Pulls in'); if (v.brk >= 20) o.push('Breaks guard'); if (v.hits?.length > 3) o.push(v.hits.length + ' hits');
  if (v.arc >= 3) o.push('All round'); if (v.vy && !air) o.push('Leaps'); if (v.r >= 1.8 && !v.plunge) o.push('Long reach'); return o.slice(0, 2).join(', ').replace(/, (\w)/, (_, c) => ', ' + c.toLowerCase());
}
const books = new Map();
// Every named move, plus the unnamed ends of strings, in listing order.
export function book(id, moves) {
  let B = books.get(id); if (B && B.moves === moves) return B; const list = [], fill = (S, group, note, keys, air) => {
    for (const key of keys.sort((a, b) => { const f = k => (k.indexOf('H') + 99) % 99; return f(a) - f(b) || a.length - b.length || (a < b ? -1 : 1); })) { const v = S[key], end = !S[key + 'L'] && !S[key + 'H']; if (!v.name && !end) continue;
      const T = presses(key); list.push({ id: (air ? 'air:' : '') + key, key, air, name: v.name || (/^L+$/.test(key) ? 'Full light string' : say(T).replace(/^./, c => c.toUpperCase())), toks: air ? ['J', ...T] : T, group, note, tag: traits(v, air), launch: !!v.launch }); } };
  const g = keysOf(moves.ground); for (const [n, note, re] of GROUPS) fill(moves.ground, n, note, g.filter(k => re.test(k)), false); fill(moves.air, ...AIR, keysOf(moves.air).filter(k => !/^(full|[GDC])/.test(k)), true);
  list.push({ id: 'tempest', key: '', air: false, name: moves.tempest?.name || ULT[id] || 'Tempest', toks: ['T'], group: TEMPEST[0], note: TEMPEST[1], tag: 'All round' });
  B = { moves, list, by: new Map(list.map(e => [e.id, e])) }; books.set(id, B); return B;
}
// Where the string can go from here: for each button, the nearest named move and the presses that lead to it.
export function branches(moves, key, air) {
  const S = air ? moves.air : moves.ground, o = []; for (const b of ['H', 'L']) { let q = [b]; while (q.length && q[0].length < 5) { const p = q.shift(), v = S[key + p]; if (!v) continue; if (v.name) { o.push({ toks: [...p], name: v.name }); q = []; break; } q.push(p + 'H', p + 'L'); } }
  // In the air a heavy that continues nothing becomes the dive.
  if (air && key && !S[key + 'H'] && S.H?.plunge) o.unshift({ toks: ['H'], name: S.H.name }); return o;
}
export const goesOn = (moves, key, air) => { const S = air ? moves.air : moves.ground; return !!(S[key + 'L'] || S[key + 'H']); };
// One element per press. The picture for each comes from the style sheet, so it follows whichever device is in use.
export function press(t, c = '') { const e = document.createElement('span'); e.className = 'tk' + (c && ' ' + c); if (t === 'A') { e.textContent = 'Air'; e.className += ' air'; return e; } const i = document.createElement('i'); i.className = 'bt ' + (t === 'F' ? 'H' : t); if (t === 'F') { const h = document.createElement('em'); h.textContent = 'Hold'; e.append(h); } e.append(i); return e; }
export function row(T, el = document.createElement('span')) { el.classList.add('keys'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', say(T)); el.replaceChildren(...T.map(t => press(t))); return el; }
// Settings and progress share one stored entry. Unknown fields are carried through untouched.
export const prefs = (() => { let s; try { s = JSON.parse(localStorage.getItem('bannerbreak') || '{}'); } catch { /* unreadable: start afresh */ } if (!s || typeof s !== 'object' || Array.isArray(s)) s = {}; if (!s.landed || typeof s.landed !== 'object') s.landed = {}; if (!Array.isArray(s.tips)) s.tips = []; if (!['full', 'names', 'off'].includes(s.combo)) s.combo = 'full'; return s; })();
export const keepPrefs = () => { try { localStorage.setItem('bannerbreak', JSON.stringify(prefs)); } catch { /* private window */ } };
export const marks = id => Array.isArray(prefs.landed[id]) ? prefs.landed[id] : prefs.landed[id] = [];
