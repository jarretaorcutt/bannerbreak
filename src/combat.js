// One damage path for everyone. Teams: 0 free companies, 1 the Blot.
import { G, angDiff } from './state.js';
export function strike(s) {
  const o = { arc: Math.PI, dmg: 10, kb: 4, up: 0, y: 0, ...s }; let n = 0;
  n += G.crowd.strike(o);
  if (G.field) n += G.field.strike(o);
  for (const a of G.officers) if (a.team !== o.team && a.alive && inArc(o, a, a.rad)) { if (a.hit(o)) n++; }
  if (o.team === 1 && G.hero.alive && inArc(o, G.hero, .4)) { if (G.hero.hit(o)) n++; }
  return n;
}
function inArc(o, a, rad) {
  const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d > o.r + rad) return false;
  if (Math.abs((a.y || 0) - o.y) > (o.h || 2.6)) return false;
  return d < .9 || Math.abs(angDiff(o.yaw || 0, Math.atan2(dx, dz))) <= o.arc;
}
