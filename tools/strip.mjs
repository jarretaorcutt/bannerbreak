// Pictures of moves, to judge animation by eye: one row a move, equal steps in time from left to right.
//   STRIP="sael:L,LL,LLH brannoch:LH" OUT=out/strip.png node tools/shot.mjs . tools/strip.mjs
// Options: N frames a row (8), VIEW side|front|back|three (three), W cell width (240), DIST metres (4.6), FROM and TO in seconds from the last press (whole move),
// RUN=1 adds rows for standing, running, stopping, dashing, jumping and guarding.
import { writeFileSync } from 'node:fs';
const e = process.env, want = (e.STRIP || (e.RUN ? '' : 'sael:L,LL,LLL,LH,LLH')).split(' ').filter(Boolean).flatMap(s => { const [c, k] = s.split(':'); return k.split(',').map(q => [c, q]); }), RUN = (e.RUN && e.RUN !== '1' ? e.RUN : 'sael').split(',');
if (e.RUN) for (const c of RUN) for (const a of ['idle', 'run', 'stop', 'turn', 'dash', 'jump', 'guard', 'hurt']) want.push([c, '@' + a]);
export default async p => {
  await p.size(1280, 720); const out = await p.eval(`await (async()=>{ const N=${+e.N || 8}, CW=${+e.W || 240}, CH=Math.round(CW*1.12), D=${+e.DIST || 4.6}, VIEW=${JSON.stringify(e.VIEW || 'three')}, want=${JSON.stringify(want)}, cv=document.createElement('canvas'); cv.width=CW*N; cv.height=(CH+18)*want.length; const x=cv.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,cv.width,cv.height); x.font='13px sans-serif'; const notes=[];
  const G=BB.G, dt=1/60, side={three:.95,side:1.571,front:.15,back:2.9}[VIEW]; let yaw=0, aim=null;
  G.shot=c=>{ const H=G.hero, a=yaw+side; aim=aim||{x:H.x,z:H.z}; aim.x+=(H.x-aim.x)*.25; aim.z+=(H.z-aim.z)*.25; c.position.set(aim.x+Math.sin(a)*D,1.75,aim.z+Math.cos(a)*D); c.lookAt(aim.x,1.05+H.y*.6,aim.z); c.fov=42; c.updateProjectionMatrix(); };
  const grab=(r,i,t)=>{ BB.composer.render(); const s=BB.renderer.domElement, w=s.height/1.12; x.drawImage(s,(s.width-w)/2,0,w,s.height,i*CW,r*(CH+18)+18,CW,CH); x.fillStyle='#444'; x.fillText(t.toFixed(2),i*CW+4,r*(CH+18)+32); x.fillStyle='#fff'; };
  for(let r=0;r<want.length;r++){ const [c,k]=want[r]; aim=null; let shots=[], name='';
    if(k[0]==='@'){ G.manual=true; BB.sel.char=c; BB.game.start(true); BB.game.testing=true; const H=G.hero, I=BB.input; yaw=H.yaw; const go=(s,f)=>{ for(let i=0;i<s*60;i++){ f&&f(i/60); I.age(dt); BB.step(dt); BB.view?.(dt); G.shot(BB.cam.camera||G.camera,dt); } }, still=()=>{ I.move.x=I.move.y=0; }, fwd=()=>{ I.move.x=0; I.move.y=1; }; const a=k.slice(1); go(.6);
      let span={idle:3,run:.42,stop:.45,turn:.45,dash:.36,jump:.8,guard:.5,hurt:.5}[a]; if(a!=='idle'&&a!=='guard'&&a!=='hurt'){ fwd(); go(1.1); } yaw=H.yaw; if(a==='stop')still(); if(a==='turn'){I.move.x=-1;I.move.y=0;} if(a==='dash')I.press('dash','b'); if(a==='jump')I.press('jump','b'); if(a==='guard')I.held.guard=true; if(a==='guard')I.press('guard','b'); if(a==='hurt')H.hit({x:H.x+Math.sin(H.yaw)*2,z:H.z+Math.cos(H.yaw)*2,dmg:5,kb:4,actor:null});
      for(let i=0;i<N;i++){ grab(r,i,i*span/(N-1)); go(span/(N-1)); } still(); I.held.guard=false; name=a; }
    else { let n=0, st=null, mv=null; const key=k.replace(/^[JF]/,''), f0=${+e.FROM || 0}, f1=${+e.TO || 0}; BB.combo(c,k,(H,t)=>{ if(H.mv&&H.st!=='free'&&H.mv!==mv){ mv=H.mv; if(mv.key===key||H.st==='plunge'){ if(st===null){ st=t; yaw=H.yaw; aim=null; name=mv.name||''; n=0; } } } if(st===null)return; const L=(f1||mv.dur*1.12), at=f0+(L-f0)*n/(N-1); if(n<N&&t-st>=at-1e-4){ G.shot(G.camera,dt); grab(r,n,t-st); n++; } }); if(st===null)notes.push(c+' '+k+': move never came'); }
    x.fillStyle='#000'; x.fillText(c+'  '+k+'  '+name,6,r*(CH+18)+13); x.fillStyle='#fff'; }
  return JSON.stringify({img:cv.toDataURL('image/jpeg',.88),notes}); })()`);
  const r = JSON.parse(out); writeFileSync(e.OUT || 'out/strip.jpg', Buffer.from(r.img.split(',')[1], 'base64')); if (r.notes.length) console.log(r.notes.join('\n')); console.log('saved', e.OUT || 'out/strip.jpg', want.length, 'rows');
};
