// The levels. Each one is a map of seven strongholds (0 is home, 6 is where the boss waits), its cast and its words.
// The engine reads everything it needs to know about a level from here, from its world (world.js) and from its field (field.js, city.js).
const valley = {
  id: 'valley', name: 'The Salt Valley', line: 'Seven strongholds under a red sun', tale: 'Break gates, turn mirrors and march a ram to the Black Pavilion.', num: 'I',
  bases: [
    { name: 'Lanternrest', x: 0, z: -102, r: 14, owner: 0, link: [1, 2] },
    { name: 'Inkstone Gate', x: -48, z: -56, r: 13, owner: 1, link: [0, 3, 4] },
    { name: 'Cairnwatch', x: 48, z: -52, r: 13, owner: 1, link: [0, 4, 5] },
    { name: 'Mirror Quarry', x: -74, z: 12, r: 14, owner: 1, link: [1, 6] },
    { name: 'The Broken Span', x: 0, z: -2, r: 14, owner: 1, link: [1, 2, 6] },
    { name: 'Reedwater Mill', x: 74, z: 14, r: 14, owner: 1, link: [2, 6] },
    { name: 'The Black Pavilion', x: 0, z: 88, r: 20, owner: 1, link: [3, 4, 5] },
  ],
  cast: { 3: 'vesk', 4: 'ilthe', 5: 'osric' }, rival: 'quill', boss: 'boss',
  say: { open: ['Drive back the Blot', 'Take four strongholds, then the Black Pavilion'], ward: ['The ward is broken', 'The Black Pavilion stands open'], enter: 'Enter the Black Pavilion', foe: 'Defeat the First Stain', won: 'The First Stain is struck out', lost: 'Lanternrest has fallen', falling: 'Lanternrest is falling' },
};
const city = {
  id: 'city', name: 'City of Lanterns', line: 'A city with its lights put out', tale: 'Light the street lanterns. The Blot is strong in the dark and thin in the light.', num: 'II', night: true, streets: true,
  bases: [
    { name: 'Lamp Quay', x: 0, z: -102, r: 14, owner: 0, link: [1, 2, 4] },
    { name: 'Paper Market', x: -62, z: -62, r: 13, owner: 1, link: [0, 3] },
    { name: "Dyers' Court", x: 62, z: -58, r: 13, owner: 1, link: [0, 5] },
    { name: 'Shadow Theatre', x: -70, z: 22, r: 14, owner: 1, link: [1, 4, 6] },
    { name: 'Lantern Square', x: 0, z: -26, r: 14, owner: 1, link: [0, 3, 5, 6] },
    { name: 'Kite Yard', x: 70, z: 26, r: 14, owner: 1, link: [2, 4, 6] },
    { name: 'The Snuffed Tower', x: 0, z: 88, r: 20, owner: 1, link: [3, 4, 5] },
  ],
  cast: { 3: 'pallwick', 4: 'tallow', 5: 'hask' }, rival: 'moth', boss: 'lamplighter',
  say: { open: ['Light the city', 'Strike the street lanterns. Take four wards, then the tower'], ward: ['The tower doors are open', 'The Lamplighter is waiting in the dark'], enter: 'Enter the Snuffed Tower', foe: 'Defeat the Lamplighter', won: 'The Lamplighter is put out', lost: 'Lamp Quay has gone dark', falling: 'Lamp Quay is going dark' },
};
export const LEVELS = { valley, city };
// The map in play. Whoever imports BASES always sees the current one.
export let BASES = valley.bases;
export const useMap = L => { BASES = L.bases; };
