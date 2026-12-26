// Upgrades offered when the hero takes a stronghold. Each applies once per battle.
import { G, clamp } from './state.js';
export const BOONS = [
  { id: 'edge', name: 'Keen edge', text: 'All blows deal 18% more damage.', on: h => { h.b.dmg = 1.18; } },
  { id: 'reach', name: 'Long reach', text: 'Attacks reach 14% further.', on: h => { h.b.reach = 1.14; } },
  { id: 'heart', name: 'Iron in the blood', text: 'Gain 25% more health and heal fully.', on: h => { h.maxHp *= 1.25; h.hp = h.maxHp; } },
  { id: 'ward', name: 'Ringing ward', text: 'A perfect guard sends out a shockwave.', on: h => { h.b.ward = true; } },
  { id: 'echo', name: 'Second breath', text: 'A clean dodge restores 12% health.', on: h => { h.b.echo = true; } },
  { id: 'chain', name: 'Spreading cracks', text: 'Sundering a foe cracks others nearby.', on: h => { h.b.chain = true; } },
  { id: 'storm', name: 'Storm vessel', text: 'The Tempest gauge fills 40% faster.', on: h => { h.b.gain = 1.4; } },
  { id: 'rally', name: 'Raised banner', text: 'Twenty fighters join you now, and morale rises.', on: h => { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, g = G.game.nextGoal(0, 0); G.crowd.spawn(0, h.x + Math.cos(a) * 5, h.z + Math.sin(a) * 5, i % 7 === 0 ? 1 : 0, -1, g < 0 ? 1 : g); } G.morale = clamp(G.morale + 12, 5, 95); } },
];
