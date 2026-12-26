// The level picker: a handscroll on the title page with one painted panel for each level. Every panel is drawn here from the level's own map,
// home at the left and the last stronghold at the right. Choosing a panel rolls it open.
import { LEVELS } from './levels.js';
import { save } from './save.js';
const W = 640, H = 220, INK = '#1a1613', PAPER = '#f7f0e1', RED = '#c8321e';
const dice = s => () => (s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6d2b79f5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296);
const at = b => [58 + (b.z + 102) / 190 * (W - 150), H * .6 + b.x / 74 * 58];
// A brush stroke: several dry hairs laid side by side along a bent line
function stroke(c, r, [ax, ay], [bx, by], w, col) {
  const mx = (ax + bx) / 2 + (r() - .5) * 26, my = (ay + by) / 2 + (r() - .5) * 20, l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l; c.strokeStyle = col;
  for (let i = 0; i < 6; i++) { const o = (i - 2.5) * w / 6; c.lineWidth = w / 5 * (.6 + r() * .8); c.globalAlpha = .35 + r() * .5; c.beginPath(); c.moveTo(ax + nx * o, ay + ny * o); c.quadraticCurveTo(mx + nx * o, my + ny * o, bx + nx * o * .5, by + ny * o * .5); c.stroke(); } c.globalAlpha = 1;
}
function hills(c, r, y, h, col, a) { c.fillStyle = col; c.globalAlpha = a; c.beginPath(); c.moveTo(0, H); let v = r(); for (let x = 0; x <= W; x += 16) { v = Math.min(1, Math.max(0, v + (r() - .5) * .6)); c.lineTo(x, y - v * v * h); } c.lineTo(W, H); c.fill(); c.globalAlpha = 1; }
// A roof with turned-up eaves on a small body; storeys stack them
function house(c, x, y, s, n, line, fill) { c.lineWidth = 2; c.strokeStyle = line; c.fillStyle = fill; for (let i = 0; i < n; i++) { const w = s * (1 - i * .13), Y = y - i * s * .62; c.beginPath(); c.rect(x - w * .34, Y - s * .3, w * .68, s * .3); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - w * .62, Y - s * .34); c.quadraticCurveTo(x - w * .28, Y - s * .36, x - w * .16, Y - s * .62); c.lineTo(x + w * .16, Y - s * .62); c.quadraticCurveTo(x + w * .28, Y - s * .36, x + w * .62, Y - s * .34); c.closePath(); c.fill(); c.stroke(); } }
function paint(cv, L) {
  const c = cv.getContext('2d'); if (!c) return; const r = dice(L.id.length * 977 + L.num.length * 31), B = L.bases, night = L.night, line = night ? '#d9d5cc' : INK, disc = [W - 74, 62, 40]; c.fillStyle = night ? '#1b1a20' : PAPER; c.fillRect(0, 0, W, H);
  c.fillStyle = night ? '#d9d5cc' : RED; c.beginPath(); c.arc(...disc, 0, 7); c.fill();
  if (night) { for (let k = 0; k < 3; k++) for (let x = -10; x < W; x += 30 + r() * 26) { c.globalAlpha = .22 + k * .13; house(c, x, 62 + k * 17 + r() * 6, 20 + k * 4, 1 + (r() < .25), line, '#1b1a20'); } c.globalAlpha = 1; } else { hills(c, r, 96, 84, '#1a1613', .1); hills(c, r, 108, 66, '#1a1613', .14); hills(c, r, 122, 46, '#1a1613', .1); }
  B.forEach((b, i) => b.link.forEach(j => { if (j < i) return; const p = at(b), q = at(B[j]); stroke(c, r, p, q, night ? 5 : 7, night ? '#8d8980' : '#5a4f43'); if (!night) return; const lit = i === 0 ? 4 : i < 3 ? 2 : 0; for (let k = 0; k < lit; k++) { const u = (k + .7) / 4.6, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, g = c.createRadialGradient(x, y, 0, x, y, 17); g.addColorStop(0, '#ffe2a8'); g.addColorStop(.25, '#f0c98090'); g.addColorStop(1, '#f0c98000'); c.fillStyle = g; c.fillRect(x - 17, y - 17, 34, 34); } }));
  B.forEach((b, i) => { const [x, y] = at(b); if (!i) { const g = c.createRadialGradient(x, y, 0, x, y, 44); g.addColorStop(0, night ? '#ffe2a8' : '#c8321e55'); g.addColorStop(1, night ? '#f0c98000' : '#c8321e00'); c.fillStyle = g; c.fillRect(x - 44, y - 44, 88, 88); } house(c, x, y + 11, i === 6 ? 46 : 30, i === 6 ? night ? 4 : 2 : 1, i ? line : RED, i ? night ? '#1b1a20' : i === 6 ? INK : PAPER : PAPER); });
  for (let i = 0; i < 900; i++) { c.fillStyle = r() < .5 ? '#00000012' : '#ffffff12'; c.fillRect(r() * W, r() * H, 1 + r() * 7, 1); } // the grain of the paper
}
// put(box, choose) lays the scroll out once; the function it returns brings names, marks and the open panel up to date.
export function scroll(box, choose, names) {
  const panel = L => { const b = document.createElement('button'), cv = document.createElement('canvas'), t = document.createElement('b'), n = document.createElement('span'), e = document.createElement('em'); cv.width = W; cv.height = H; b.type = 'button'; b.className = 'map'; b.dataset.id = L.id; t.textContent = `${L.num}. ${L.name}`; b.append(cv, t, e, n); b.onclick = () => choose(L.id); try { paint(cv, L); } catch { /* no canvas */ } return b; };
  const list = Object.values(LEVELS).map(panel); box.querySelector('.sheet').replaceChildren(...list);
  return sel => { for (const b of list) { const L = LEVELS[b.dataset.id], on = L.id === sel.level, best = save.data.best?.[L.id]; b.setAttribute('aria-pressed', on); b.children[2].textContent = best ? `Best ${best.rank}, ${names[best.diff]?.name || ''}` : 'Not yet won'; b.children[3].textContent = on ? L.tale : L.line; } };
}
// Keep the better rank; on equal ranks the harder setting counts
export function mark(level, rank, diff, order) { const old = save.data.best?.[level], R = 'SABCD', worth = b => -R.indexOf(b.rank) * 10 + order.indexOf(b.diff); if (!old || worth({ rank, diff }) > worth(old)) save.write(d => { (d.best ||= {})[level] = { rank, diff }; }); }
