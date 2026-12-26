// Everything that only a phone or tablet needs: the thumb buttons, a layout for small screens, and lighter pictures for slower chips.
import { G } from './state.js';
import { branches } from './strings.js';
const $ = q => document.querySelector(q);
// A finger is the main pointer and there is no mouse. ?phone in the address forces it on, for testing at a desk.
export const PHONE = new URLSearchParams(location.search).has('phone') || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
// Picture steps, finest first: sharpness, edge smoothing, shadow size (0 leaves only the fighters casting one), and how many frames share one shadow drawing.
export const LOOKS = [{ ratio: 1.75, smooth: 4, shade: 2048, every: 1 }, { ratio: 1.35, smooth: 4, shade: 1024, every: 2 }, { ratio: 1.1, smooth: 2, shade: 1024, every: 2, bare: true }, { ratio: .85, smooth: 0, shade: 512, every: 3, bare: true }];
const ART = {
  light: '<path d="M4 27C11 22 20 13 27 4c-3 11-11 19-23 23z"/>',
  heavy: '<path d="M3 24C10 24 18 15 20 3c6 5 8 11 7 17-5 8-15 10-24 4z"/><path d="M22 27l5-1-2 3zM5 29l5 0-3 2z"/>',
  dash: '<path d="M4 6l10 10L4 26l2-10zM15 6l12 10-12 10 3-10z"/>',
  guard: '<path d="M16 3c4 3 7 3 11 3 0 11-3 18-11 23C8 24 5 17 5 6c4 0 7 0 11-3zm0 5c-2 2-4 2-7 2 .4 7 2.600 11 7 14z" fill-rule="evenodd"/>',
  jump: '<path d="M16 3l11 13-8-3 1 15-7 1 1-16-9 4z"/>',
  tempest: '<path d="M27 9C22 1 8 2 5 12c-3 10 7 18 16 14 7-3 7-14-1-15-6-1-9 6-4 9-2-5 4-6 5-2 1 5-6 6-9 1C9 12 17 5 27 9z"/>',
};
const CSS = `.touch,.touch *{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}.touch{overscroll-behavior:none;user-select:none;-webkit-user-select:none;touch-action:manipulation;--l:max(12px,env(safe-area-inset-left));--r:max(14px,env(safe-area-inset-right));--t:max(8px,env(safe-area-inset-top));--b:max(12px,env(safe-area-inset-bottom))}
.th{display:none}.touch:not(.pad) .th{display:inline}.touch:not(.pad) #pause .nt{display:none}
.touch #pad button{display:grid;place-content:center;justify-items:center;gap:0;width:58px;height:58px;padding:0;margin:0;left:auto;top:auto;border-width:1.5px;background:#f7f0e1b8;font:700 11px/1 var(--head);box-shadow:none;transition:transform .08s}.touch #pad button[hidden]{display:none!important}
.touch #pad svg{width:24px;height:24px;fill:var(--ink);display:block}.touch #pad button.in{background:var(--red);color:var(--paper);transform:scale(.93)}.touch #pad button.in svg{fill:var(--paper)}
.touch #pad [data-a=light]{right:var(--r);bottom:var(--b);width:78px;height:78px;font-size:13px}.touch #pad [data-a=light] svg{width:34px;height:34px}
.touch #pad [data-a=heavy]{right:calc(var(--r) + 85px);bottom:var(--b);width:68px;height:68px;font-size:12px}.touch #pad [data-a=heavy] svg{width:29px;height:29px}
.touch #pad [data-a=dash]{right:calc(var(--r) + 160px);bottom:calc(var(--b) + 2px)}.touch #pad [data-a=jump]{right:calc(var(--r) + 4px);bottom:calc(var(--b) + 86px)}.touch #pad [data-a=guard]{right:calc(var(--r) + 72px);bottom:calc(var(--b) + 77px);width:62px;height:62px}
.touch #pad [data-a=tempest]{right:calc(var(--r) + 142px);bottom:calc(var(--b) + 70px);background:var(--red);color:var(--paper);border-color:var(--paper);opacity:0;visibility:hidden;scale:.6;transition:opacity .15s,scale .15s,visibility .15s}.touch #pad [data-a=tempest] svg{fill:var(--paper)}.touch.full #pad [data-a=tempest]{opacity:1;visibility:visible;scale:1;animation:p .6s infinite alternate}
.touch.fin #pad [data-a=heavy]:not(.in){background:var(--ink);color:var(--paper);border-color:var(--red);box-shadow:0 0 0 2.5px var(--red)}.touch.fin #pad [data-a=heavy] svg{fill:var(--paper)}
.touch #pad :is([data-a=pause],[data-a=use],.fdb){width:auto;height:34px;border-radius:4px;padding:0 13px;font:700 14px/1 Candara,"Segoe UI",sans-serif}
.touch #pad [data-a=pause]{left:50%;top:var(--t);bottom:auto;translate:calc(-100% - 3px) 0}.touch #pad [data-a=use]{left:50%;right:auto;top:var(--t);bottom:auto;translate:3px 0}.touch #pad .fdb{left:44%;right:auto;translate:-50% 0;bottom:calc(var(--b) + 84px);height:44px;padding:0 20px;background:var(--ink);color:var(--paper);border-color:var(--paper);white-space:nowrap}.touch #fduse{display:none}
.touch #stick{width:116px;height:116px;margin:-58px 0 0 -58px}
.touch #me{top:var(--t);left:var(--l);width:27vw}.touch #me p,.touch #hud #ready{display:none!important}.touch #hp{height:14px}.touch #gauge{height:8px}
.touch #base{top:calc(var(--t) + 40px);left:var(--l);width:26vw}.touch #base b{font-size:15px}.touch #base span{display:none}.touch #ko{top:calc(var(--t) + 80px);left:var(--l)}.touch:not(.yard) #ko{display:flex;align-items:baseline;gap:6px}.touch #ko b{font-size:22px}.touch #ko span{font-size:13px}.touch.yard #pad [data-a=use]{display:none}.touch #steed{top:calc(var(--t) + 112px);left:var(--l)}
.touch #tr{top:var(--t);right:var(--r);scale:1;transform:none;width:104px}.touch #map{width:104px;height:104px;opacity:.9}.touch #tr p{display:none}.touch #morale{height:7px}
.touch #combo{top:var(--t);right:calc(var(--r) + 128px);bottom:auto}.touch #combo b{font-size:24px!important}.touch #combo span{font-size:13px}.touch #praise{font-size:14px}.touch #style i{width:9px;height:7px}
.touch #banner{top:calc(var(--t) + 46px);max-width:44vw;padding:0 16px 2px}.touch #banner b{font-size:20px}.touch #banner span{font-size:13px}.touch #foe{top:calc(var(--t) + 44px);width:34vw}.touch #foe b{font-size:15px}
.touch #str{left:44%;bottom:var(--b);max-width:34vw;gap:3px}.touch #strn{font-size:17px;padding:5px 24px 6px 16px}.touch #strx{gap:3px;flex-direction:column;align-items:center}.touch #flash{bottom:calc(var(--b) + 92px);right:14%}.touch #fdev{top:calc(var(--t) + 40px);width:32vw}.touch #tip{top:calc(var(--t) + 108px);left:var(--l)}
.touch #pause{padding:14px max(20px,env(safe-area-inset-right)) 14px max(20px,env(safe-area-inset-left))}.touch #pause>.row{order:-1;position:sticky;top:0;flex-wrap:wrap}.touch #pause>h2{display:none}.touch #pcols{gap:12px 34px}.touch #pset label{min-height:30px}
#olook{display:flex;gap:4px;align-items:center}#olook span{margin-right:auto;padding-right:18px}#olook button{padding:7px 12px;position:relative;isolation:isolate}#olook button::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--wash);clip-path:var(--torn)}#olook button[aria-pressed=true]{color:var(--paper)}#olook button[aria-pressed=true]::before{background:var(--ink)}body:not(.touch) #olook{display:none}
@media(orientation:landscape) and (max-height:480px){.touch #title{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-content:safe center;justify-content:start;gap:10px 22px;padding:12px max(18px,env(safe-area-inset-right)) 12px max(18px,env(safe-area-inset-left));background:linear-gradient(90deg,#f7f0e1f7 0,#f7f0e1ea 60%,#f7f0e126 100%)}.touch #title>*{max-width:none}.touch #title>h1{grid-column:1/-1;font-size:40px;justify-self:start}.touch #title :is(.alt,#diffs button:not([aria-pressed=true])){--b:#e6dcc9e8}.touch #pcols{grid-template-columns:auto auto;font-size:14px;line-height:1.25}.touch #pset{gap:5px}.touch #pause{gap:10px;padding-top:10px}.touch #pause .cta{padding:9px 38px 10px 22px;font-size:18px}.touch #pause .alt{padding:9px 16px}.touch #pset :is(#ocombo,#olook) button{padding:6px 10px}.touch #pset input[type=range]{width:130px}.touch.yard #yard{left:var(--l);top:calc(var(--t) + 34px);translate:0 0;min-width:0;width:31vw;max-width:270px;padding:5px 14px 7px;text-align:left}.touch.yard #yard #yk{justify-content:flex-start;flex-wrap:wrap}.touch #title>p{display:none}.touch #chars{grid-row:2/4;gap:6px}.touch .char{padding:7px 14px 8px}.touch .char b{font-size:17px}.touch .char span{font-size:13px;line-height:1.2}.touch .char em{font-size:13px}.touch #title>.row{flex-wrap:wrap;gap:8px;align-self:start;max-width:330px}.touch #title .cta{padding:11px 38px 12px 22px;font-size:19px}.touch #title .alt{padding:11px 15px}.touch #title>div:has(#diffs){max-width:330px}}
@media(orientation:portrait){.touch #me{width:44vw}.touch #base{width:42vw}.touch #tr,.touch #map{width:96px}.touch #map{height:96px}.touch #pad [data-a=pause]{left:auto;right:calc(var(--r) + 108px);translate:0 0;height:32px;padding:0 9px}.touch #pad [data-a=use]{left:auto;right:calc(var(--r) + 108px);top:calc(var(--t) + 38px);translate:0 0;height:32px;padding:0 9px}
.touch #combo{top:calc(var(--t) + 118px);right:var(--r)}.touch #banner{top:calc(var(--t) + 152px);max-width:80vw}.touch #foe{top:calc(var(--t) + 122px);width:46vw;left:36%}.touch #fdev{top:calc(var(--t) + 150px);width:62vw}.touch #str{left:50%;bottom:calc(var(--b) + 164px);max-width:88vw}.touch #strx{flex-direction:row}.touch #pad .fdb{left:50%;bottom:calc(var(--b) + 246px)}.touch #flash{right:0;bottom:calc(var(--b) + 250px)}.touch #pcols{grid-template-columns:minmax(0,1fr)}.touch #pause{place-content:start stretch}.touch #title h1{font-size:46px}.touch.yard #pad [data-a=pause]{right:var(--r)}.touch.yard #ykeys{left:var(--l);right:var(--r);top:calc(var(--t) + 42px);width:auto;grid-template-columns:repeat(4,auto)}.touch.yard #ykeys button{padding:8px 6px;font-size:12px}.touch.yard #yard{top:calc(var(--t) + 122px);width:88vw;max-width:88vw}.touch.yard #combo{top:calc(var(--t) + 240px)}.touch #tip{top:calc(var(--t) + 118px)}}`;
let input, on = {}, key = '', fin = false;
const flag = (c, v) => { if (on[c] !== v) { on[c] = v; document.body.classList.toggle(c, v); } };
export const phone = {
  init(I, look, setLook) {
    input = I; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    for (const a in ART) { const b = $(`#pad [data-a=${a}]`); b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ART[a]}</svg><span>${b.textContent}</span>`; }
    const box = document.createElement('div'); box.id = 'olook'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Picture'); box.innerHTML = '<span>Picture</span>' + [['auto', 'Automatic'], ['fine', 'Sharp'], ['light', 'Fast']].map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join(''); $('#pset').append(box);
    const show = v => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === v); }; box.onclick = e => { const v = e.target.dataset?.v; if (v) { show(v); setLook(v); } }; show(look);
    if (!PHONE) return; I.device = 'touch'; I.touching = true; document.body.classList.add('touch'); I.touch_ = true;
    // Leaving for a call or another app stops the battle, even where the page is told nothing but that it was hidden.
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !G.bot) I.onPause(); });
    document.addEventListener('gesturestart', e => e.preventDefault());
    // A phone may put the sound to sleep after a call, so any touch wakes it again.
    addEventListener('touchend', () => { const c = G.audio?.ctx; if (c && c.state !== 'running' && !document.hidden) c.resume()?.catch?.(() => {}); }, { passive: true });
  },
  // The whole screen for the battle, where the phone allows it. An iPhone's browser does not, and the game fits around that.
  fill() { if (!PHONE || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); } catch { /* not allowed here */ } },
  update() {
    if (!input?.touching) return; const H = G.hero; if (!H) return; flag('full', H.gauge >= 100 && H.alive);
    // Heavy turns black while pressing it would finish the string with a named blow.
    const s = G.hud.str, k = s.live && H.st !== 'ride' ? s.key + (s.air ? '^' : '') : ''; if (k !== key) { key = k; fin = !!k && branches(H.c.moves, s.key, s.air).some(b => b.toks.length === 1 && b.toks[0] === 'H'); } flag('fin', fin && !!k);
  },
};
