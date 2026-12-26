// Building blocks for movesets. Every move lives under the buttons that reach it: L light, H heavy.
import { P, mirror } from '../rig.js';
export const m = (clip, dur, r, arc, dmg, o = {}) => ({ clip, dur, r, arc, dmg, hits: [.45], kb: 3, up: 0, lunge: 5, ...o });
// clip([0, pose], [.5, pose], [1, {}]) builds a pose clip; anything a pose leaves out rests in the fighting stance.
export const clip = (...k) => k.map(([t, o]) => ({ t, p: P(o) }));
export { mirror };
// Moves every warrior falls back to. A moveset may replace any of them.
export const BASE = {
  ground: {
    H: m('thrust', .55, 1.5, .6, 34, { name: 'Lunge', heavy: true, lunge: 17, kb: 8 }),
    full: m('slam', .85, 2.3, 3.2, 75, { name: 'Groundbreaker', heavy: true, kb: 9, up: 9, hits: [.5], quake: 1 }),
    LH: m('upper', .55, 1.1, 1.3, 20, { name: 'Rising cut', heavy: true, up: 11, kb: 1.5, launch: true }),
    LLH: m('spin', .72, 1.35, 3.2, 25, { name: 'Whirl', heavy: true, kb: 13, hits: [.4, .7], ring: 1 }),
    LLLH: m('overhead', .62, 1, 1.2, 30, { name: 'Splitting wave', heavy: true, kb: 9, wave: 1 }),
    LLLLH: m('cross', .95, 1.2, 1.6, 13, { name: 'Flurry', hits: [.2, .32, .44, .56, .7], kb: 2, lunge: 9, clipX: ['slashR', 'back', 'slashR', 'back', 'cross'] }),
    DL: m('spin', .45, 1.2, 1.4, 22, { name: 'Passing cut', heavy: true, lunge: 14, kb: 7 }),
    DH: m('thrust', .5, 1.6, .7, 34, { name: 'Driving thrust', heavy: true, lunge: 22, kb: 9 }),
    GL: m('back', .42, 1.1, 2.2, 16, { name: 'Shove', heavy: true, lunge: 6, kb: 10 }),
    GH: m('slam', .7, 1.5, 3.2, 34, { name: 'Clear the ground', heavy: true, lunge: 0, kb: 11, up: 5, quake: 1 }),
    C: m('cross', .55, 1.45, 1.5, 60, { name: 'Counter', heavy: true, lunge: 20, kb: 12, brk: 35 }),
  },
  air: {
    L: m('slashR', .36, 1.05, 1.8, 14, { up: 5.5, h: 3.5, kb: 1, lunge: 4 }), LL: m('back', .36, 1.05, 1.8, 14, { up: 5.5, h: 3.5, kb: 1, lunge: 4 }), LLL: m('spin', .5, 1.2, 3.2, 20, { up: 6, h: 3.5, hits: [.3, .55], kb: 3 }),
    H: m('slam', .42, 1.45, 3.2, 32, { name: 'Falling star', heavy: true, kb: 9, up: 9, quake: 1, plunge: true }),
  },
};
