// Two pieces of music, one for each level; only one is ever heard. The valley's is "Wet Ink". Five notes (D F G A C), one slow pulse, eight sections of eight bars.
// Each section is a silk string tune, an optional flute line and one root note per bar. The second time round, the flute lines marked `again` join in.
// audio.js plays it and decides how many layers are heard. Nothing else in the game may play a tune.
export const BEAT = 60 / 72, BARS = 8;
// String: 'beat note strength', with / for a slide up into the note, ~ for a slow shake, ' for a soft harmonic
const str = s => s.split(/[,|]/).map(q => q.trim()).filter(Boolean).map(q => { const [b, n, v] = q.split(/\s+/); return { b: +b, n, v: parseFloat(v) / 9, up: v.includes('/'), shake: v.includes('~'), air: v.includes("'") }; });
// Flute: 'beat note beats strength'; | starts a new breath
const wind = s => s.split('|').map(p => p.split(',').map(q => { const [b, n, d, v] = q.trim().split(/\s+/); return [+b, n, +d, v / 9]; }));
const S = (roots, string, flute, again) => ({ roots: roots.split(' '), string: str(string), flute: flute ? wind(flute) : [], again: again ? wind(again) : [] });
const leaf = S('D D C D F C D D', `0 A4 7, 1 D5 9/~, 3.5 C5 5, 4 A4 7, 6 G4 6 | 8 A4 6, 9 C5 7, 10 G4 8~ | 16 F4 6, 17 G4 7, 17.5 F4 5, 18 D4 8~, 22 C4 5 | 24 A3 6, 25 C4 5, 25.5 D4 7~, 28 A4 3'`, '', '12 A4 1.5 5, 13.5 C5 .5 5, 14 D5 1.8 6 | 28 F4 1 4, 29 G4 1 5, 30 A4 1.7 5');
const blank = S('D D G D C F A D', `0 D3 8~, 2 A3 5, 5 D4 5 | 8 G3 8~, 10 F3 6, 11 G3 5, 12 D3 7 | 16 C3 8, 17.5 G3 5, 19 C4 5, 20 F3 7, 21 A3 6, 22 C4 6~ | 24 A2 7, 26 D3 8, 27 A3 4, 28 D5 4', 30 A5 3'`, '', '6 A4 2.6 4 | 13 G4 1 4, 14 F4 .5 4, 14.5 D4 2 5');
const heron = S('F F D D C C G D', `7 F4 4, 7.5 C5 4 | 15 A4 4, 15.5 D5 4 | 23.5 G4 4 | 29 A3 4, 30 D4 5, 31 A4 3'`, '0 C5 2.5 7, 2.5 D5 .5 6, 3 C5 1 6, 4 A4 2.6 7 | 8 G4 1 5, 9 A4 1 6, 10 C5 1 7, 11 D5 3.4 8 | 16 F5 2 8, 18 D5 1 6, 19 C5 1 6, 20 A4 1 6, 21 C5 2.2 7 | 24 A4 1 6, 25 G4 1 6, 26 F4 1 6, 27 D4 3 6');
const branch = S('D F C D D G C D', `0 D5 7, 1 F5 8/~, 3 D5 5, 3.5 C5 5, 4 D5 7, 5 A4 7~ | 8 G4 6, 8.5 A4 5, 9 C5 7, 10 D5 8~, 13 A4 4 | 16 F5 7, 17 D5 6, 18 C5 7, 19 A4 6, 20 G4 8~, 22 A4 5, 23 G4 5 | 24 F4 7, 25 D4 6, 26 C4 5, 27 D4 8~, 30 A4 3'`, '13 D5 .5 5, 13.5 C5 .5 5, 14 A4 1.8 6', '29 A4 1 5, 30 D5 1.8 5');
const deep = S('D C F D G F A D', `0 D3 8, 1 F3 6, 2 G3 7, 3 A3 8~, 6 D5 3' | 8 C4 7, 9 A3 6, 10 G3 8~, 14 A5 3' | 16 F3 8, 17 G3 6, 18 A3 7, 19 C4 7, 20 D4 8~, 22 D5 3', 23 A4 3' | 24 A3 6, 25 G3 6, 26 F3 7, 27 D3 8~`, '', '4 A4 3.2 5 | 12 G4 1 4, 13 A4 2.2 5 | 28 D5 3 5');
const reply = S('G G F G C C D D', `0 G4 7, 1 C5 7, 2 D5 8~ | 8 F4 7, 9 A4 7, 10 G4 8~ | 16 G4 6, 17 A4 6, 18 C5 7, 19 D5 7, 20 G5 7/~, 22 F5 6, 23 D5 6 | 24 C5 7, 25 A4 6, 26 D5 8~`, '5 C5 .5 5, 5.5 A4 .5 5, 6 G4 1.7 6 | 13 A4 .5 5, 13.5 C5 .5 5, 14 D5 1.7 6 | 28 A4 1 5, 29 G4 .5 5, 29.5 A4 2 6');
// The heron's tune again, handed to the string an octave below
const reeds = S('F F D D C C G D', `0 C4 7, 2.5 D4 5, 3 C4 6, 4 A3 8~ | 8 G3 6, 9 A3 6, 10 C4 7, 11 D4 8~, 14 A4 3' | 16 F4 8~, 18 D4 6, 19 C4 6, 20 A3 6, 21 C4 8~ | 24 A3 6, 25 G3 6, 26 F3 6, 27 D3 8~`, '', '6 F4 .5 4, 6.5 G4 1.2 5 | 14 A4 1.8 5 | 30 D4 1.7 4');
// Rain at the end of the page: a few high drops over open strings, mostly silence
const rain = S('D D F C G G A D', `0 A5 4', 1.5 D5 4', 4 D3 6, 5 A3 6~ | 9 A4 4', 12 C5 5, 13 D5 6~ | 16 F4 6, 18.5 G4 5, 20 C4 7~ | 24 D4 6, 25 G4 6, 26.5 A4 6~, 28 D5 4', 30 A4 3'`, '', '8 F4 1 4, 9 G4 1 4, 10 A4 2 5 | 21.5 D5 .5 4, 22 C5 2 5');
export const FORM = [leaf, heron, blank, branch, deep, reply, reeds, rain];
// How the score answers good and bad news: two bars from the next beat, then back to where it was
export const TURN = { good: { string: str(`0 D3 7, 0 A3 5, .5 D4 6, 1 F4 6, 1.5 A4 7, 2 D5 9~, 5 A5 3'`), flute: wind('3 A4 .5 5, 3.5 C5 .5 6, 4 D5 3 7')[0], skin: [[0, 6], [2, 7]], root: 'D' }, bad: { string: str(`0 A4 6, 1 G4 6, 2 F4 7~, 4 D4 6, 5 C4 5, 6 D3 8~`), flute: null, skin: [[0, 5], [6, 6]], root: 'D' } };
// Under each root: low, fifth, octave, colour, top
export const CHORD = { D: ['D2', 'A2', 'D3', 'F3', 'A3'], C: ['C2', 'G2', 'C3', 'D3', 'G3'], F: ['F2', 'C3', 'F3', 'A3', 'C4'], G: ['G2', 'D3', 'G3', 'A3', 'D4'], A: ['A2', 'D3', 'A3', 'C4', 'D4'] };
// The city's piece, "Lamp Black": the same instruments and pulse in a darker scale, D E-flat G A C. A small e is E-flat.
const wick = S('D D C D e C D D', `0 D4 7, 1 e4 8~, 3.5 D4 5, 4 A3 7, 6 C4 6 | 8 D4 6, 9 G4 7, 10 A4 8~ | 16 C5 6, 17 A4 7, 17.5 G4 5, 18 e4 8~, 22 D4 5 | 24 C4 6, 25 D4 5, 25.5 e4 7~, 28 D4 4`, '', '12 A4 1.5 5, 13.5 G4 .5 5, 14 A4 1.8 6 | 28 G4 1 4, 29 e4 1 5, 30 D4 1.7 5');
const alley = S('G G C C e e D D', `7 A4 4, 7.5 D5 4 | 15 G4 4, 15.5 C5 4 | 23.5 e4 4 | 29 A3 4, 30 D4 5, 31 A4 3'`, '0 D5 2.5 7, 2.5 C5 .5 6, 3 A4 1 6, 4 G4 2.6 7 | 8 e4 1 5, 9 G4 1 6, 10 A4 1 7, 11 C5 3.4 8 | 16 e5 2 8, 18 D5 1 6, 19 C5 1 6, 20 A4 1 6, 21 G4 2.2 7 | 24 A4 1 6, 25 G4 1 6, 26 e4 1 6, 27 D4 3 6');
const unlit = S('D D e D C A D D', `0 D3 8~, 2 A3 5, 5 D4 5 | 8 e3 8~, 10 D3 6, 11 e3 5, 12 D3 7 | 16 C3 8, 17.5 G3 5, 19 e4 5, 20 D4 7, 21 C4 6, 22 A3 6~ | 24 D3 7, 26 A3 8, 27 D4 4, 28 D5 4', 30 A5 3'`, '', '6 A4 2.6 4 | 13 G4 1 4, 14 e4 .5 4, 14.5 D4 2 5');
const feast = S('D C e D G C D D', `0 A4 7, 1 D5 8/~, 3 C5 5, 3.5 A4 5, 4 G4 7, 5 C5 7~ | 8 e5 7/, 8.5 D5 5, 9 C5 7, 10 A4 8~, 13 D4 4 | 16 D5 7, 17 C5 6, 18 A4 7, 19 G4 6, 20 e4 8~, 22 G4 5, 23 A4 5 | 24 G4 7, 25 e4 6, 26 C4 5, 27 D4 8~, 30 A4 3'`, '13 D5 .5 5, 13.5 C5 .5 5, 14 A4 1.8 6', '29 A4 1 5, 30 D5 1.8 5');
const canal = S('D C e D G C A D', `0 D3 8, 1 e3 6, 2 G3 7, 3 A3 8~, 6 D5 3' | 8 C4 7, 9 A3 6, 10 G3 8~, 14 A5 3' | 16 G3 8, 17 A3 6, 18 C4 7, 19 D4 7, 20 e4 8~, 22 D5 3', 23 A4 3' | 24 A3 6, 25 G3 6, 26 e3 7, 27 D3 8~`, '', '4 A4 3.2 5 | 12 G4 1 4, 13 A4 2.2 5 | 28 D5 3 5');
const doors = S('G G C C D D D D', `0 G4 7, 1 C5 7, 2 D5 8~ | 8 e4 7, 9 G4 7, 10 A4 8~ | 16 G4 6, 17 A4 6, 18 C5 7, 19 D5 7, 20 e5 7/~, 22 D5 6, 23 C5 6 | 24 A4 7, 25 G4 6, 26 D4 8~`, '5 C5 .5 5, 5.5 A4 .5 5, 6 G4 1.7 6 | 13 G4 .5 5, 13.5 A4 .5 5, 14 C5 1.7 6 | 28 A4 1 5, 29 G4 .5 5, 29.5 A4 2 6');
const alone = S('G G C C e e D D', `0 D4 7, 2.5 C4 5, 3 A3 6, 4 G3 8~ | 8 e3 6, 9 G3 6, 10 A3 7, 11 C4 8~, 14 A4 3' | 16 e4 8~, 18 D4 6, 19 C4 6, 20 A3 6, 21 G3 8~ | 24 A3 6, 25 G3 6, 26 e3 6, 27 D3 8~`, '', '6 D4 .5 4, 6.5 e4 1.2 5 | 14 G4 1.8 5 | 30 D4 1.7 4');
const ember = S('D D C C G e A D', `0 A5 4', 1.5 D5 4', 4 D3 6, 5 A3 6~ | 9 A4 4', 12 C5 5, 13 D5 6~ | 16 G4 6, 18.5 A4 5, 20 e4 7~ | 24 D4 6, 25 C4 6, 26.5 A3 6~, 28 D5 4', 30 A4 3'`, '', '8 e4 1 4, 9 G4 1 4, 10 C5 2 5 | 21.5 C5 .5 4, 22 A4 2 5');
// reach: semitones up to each note from the one below it in the scale
export const SCORES = {
  valley: { form: FORM, turn: TURN, chord: CHORD, reach: { C: 3, D: 2, F: 3, G: 2, A: 2 } },
  city: { form: [wick, alley, unlit, feast, canal, doors, alone, ember], reach: { C: 3, D: 2, e: 1, G: 4, A: 2 },
    turn: { good: { ...TURN.good, string: str(`0 D3 7, 0 A3 5, .5 D4 6, 1 G4 6, 1.5 A4 7, 2 D5 9~, 5 A5 3'`) }, bad: { ...TURN.bad, string: str(`0 A4 6, 1 G4 6, 2 e4 7~, 4 D4 6, 5 C4 5, 6 D3 8~`) } },
    chord: { D: ['D2', 'A2', 'D3', 'G3', 'A3'], C: ['C2', 'G2', 'C3', 'e3', 'G3'], e: ['e2', 'C3', 'e3', 'G3', 'C4'], G: ['G2', 'D3', 'G3', 'A3', 'D4'], A: ['A2', 'D3', 'A3', 'C4', 'D4'] } },
};
// Low string under the tune, [beat, chord place, strength] for each kind of bar, by how much is going on: quiet, walking, fighting, danger
export const UNDER = [
  [[[0, 0, 4], [2, 1, 2]], []], [[[0, 0, 5], [1.5, 1, 3], [2.5, 2, 3]], [[0, 0, 4], [2, 1, 3], [3, 3, 2.5]]],
  [[[0, 0, 6], [1, 2, 3], [1.5, 1, 4], [2.5, 3, 3], [3, 2, 4]], [[0, 0, 5], [1.5, 2, 4], [2, 1, 3], [3, 4, 3], [3.5, 2, 2.5]]],
  [[[0, 0, 7], [.5, 2, 3], [1, 1, 3], [1.5, 0, 5], [2.5, 2, 4], [3, 3, 4], [3.5, 1, 3]], [[0, 0, 7], [1, 2, 3], [1.5, 0, 5], [2, 3, 3], [2.5, 1, 3], [3, 0, 5], [3.5, 2, 3]]],
];
// Drums the same way: [beat, skin, strength]
export const SKINS = [
  [[]], [[[0, 'low', 3]], []],
  [[[0, 'low', 6], [1.5, 'low', 3.5], [2, 'swish', 3], [3, 'mid', 3]], [[0, 'low', 5.5], [2, 'swish', 3], [2.5, 'mid', 3], [3, 'low', 4]]],
  [[[0, 'low', 7.5], [1, 'swish', 3], [1.5, 'low', 5], [2, 'mid', 4], [2.5, 'low', 4], [3, 'swish', 3.5], [3.5, 'mid', 3]], [[0, 'low', 7], [1, 'mid', 3], [1.5, 'low', 5], [2, 'swish', 3.5], [3, 'low', 5], [3.25, 'mid', 2.5], [3.5, 'mid', 3.5]]],
];
// Loudness of each layer for the same four states
export const LAYERS = { string: [1, 1, .95, .9], wind: [.9, .9, .8, .65], under: [.7, .85, .85, .9], skin: [0, .55, .8, 1], bow: [0, 0, 0, .8], bed: [.9, .8, .55, .5], bowl: [.8, .6, .35, .25] };
