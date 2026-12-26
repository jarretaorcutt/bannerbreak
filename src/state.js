// Shared game state plus small maths helpers.
export const G = { time: 0, mode: 'title', hitstop: 0, slow: 0, shake: 0, ko: 0, morale: 50, officers: [], bases: [], diff: null, bot: false };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const DIFFS = {
  squire: { name: 'Lantern', note: 'Fewer attackers, lighter blows', tokens: 3, dmg: .4, hp: .75 },
  veteran: { name: 'Banner', note: 'The intended fight', tokens: 5, dmg: 1, hp: 1 },
  hollow: { name: 'Flood', note: 'Relentless. Guard and dodge, or go under', tokens: 10, dmg: 2.4, hp: 1.45 },
};
// Smooth normals worked out straight on the arrays: the same answer as three's computeVertexNormals, in a fraction of the time. For cloth that changes every frame.
export function smoothNormals(g) {
  const P = g.attributes.position.array, q = g.attributes.normal, N = q.array, I = g.index?.array, m = I ? I.length : P.length / 3; N.fill(0);
  for (let i = 0; i < m; i += 3) {
    const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3, bx = P[b], by = P[b + 1], bz = P[b + 2], ux = P[c] - bx, uy = P[c + 1] - by, uz = P[c + 2] - bz, vx = P[a] - bx, vy = P[a + 1] - by, vz = P[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const k = 1 / (Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1); N[i] *= k; N[i + 1] *= k; N[i + 2] *= k; }
  q.needsUpdate = true;
}
