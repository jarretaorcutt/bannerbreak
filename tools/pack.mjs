// Gathers what is released, after `npm run build`:   node tools/pack.mjs
//   dist/web          the web page, with the game in play/
//   dist/bannerbreak  the download: open index.html to play
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); for (const d of ['dist/web/play', 'dist/bannerbreak']) mkdirSync(d, { recursive: true });
cpSync('site', 'dist/web', { recursive: true, filter: f => !f.endsWith('how-to-play.txt') }); writeFileSync('dist/web/.nojekyll', '');
for (const d of ['dist/web/play', 'dist/bannerbreak']) for (const f of ['index.html', 'game.js']) cpSync(f, `${d}/${f}`);
cpSync('site/how-to-play.txt', 'dist/bannerbreak/How to play.txt');
for (const d of ['dist/web', 'dist/bannerbreak']) { cpSync('LICENSE', `${d}/LICENSE.txt`); cpSync('THIRD_PARTY_NOTICES.txt', `${d}/THIRD_PARTY_NOTICES.txt`); }
console.log('dist/web and dist/bannerbreak are ready');
