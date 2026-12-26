// Progress kept between battles, in the browser's own storage.
const KEY = 'bannerbreak-progress'; let data = {};
try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { data = {}; }
if (typeof data !== 'object' || Array.isArray(data)) data = {}; // damaged storage
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private window */ } };
export const save = {
  get data() { return data; },
  // Change the save and store it: save.write(d => { d.salt += 5; }). Anything earned must also be added to d.earned.
  write(fn) { fn(data); data.rev = (data.rev || 0) + 1; local(); },
  reset() { data = {}; local(); },
};
