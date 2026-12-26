// Everything that flashes, flies or burns. All effects are pooled: each kind is one instanced draw call however many are live.
import { Strokes, Ghosts } from './stroke.js';
import { SEE } from './rig.js';
import * as THREE from 'three';
import { G, TAU, clamp, rand, smoothNormals } from './state.js';
import { strike } from './combat.js';
import { dip, splashTexture, STROKE, Splats, pigment } from './ink.js';
const NCHIP = 700, NPT = 1600, NLINE = 420, TEAM = [new THREE.Color(1, .62, .2), new THREE.Color(.62, .3, 1)], c = new THREE.Color(), c2 = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), S = new THREE.Vector3();
const PALE = new THREE.Color(.9, .95, 1), SALT = new THREE.Color(.36, .34, .31), CRACKED = 6;
// Red belongs to the enemy: anything drawn in these reds is a warning, gets its own hard-edged look, and is never dropped or dimmed.
const isRed = h => typeof h === 'number' && (h >> 16) > 230 && (h >> 8 & 255) < 80 && (h & 255) < 90, RED = new THREE.Color(0xff2436);
// Weapon characters: life of a trail in seconds, share of the blade that leaves one, reach past the tip, crescent width
const STYLE = { sael: { k: 0, life: .08, from: .88, past: .01, wide: .1 }, brannoch: { k: 1, life: .27, from: .1, past: .1, wide: .36 }, ione: { k: 2, life: .3, from: .3, past: .06, wide: .3 }, other: { k: 3, life: .18, from: .15, past: 0, wide: .2 } };
// Which way the hero's blade is travelling, kept from its fastest recent moment. Hits read this to throw sparks along the blow.
const swing = { x: 0, y: 0, z: 1, s: 0 };
// ---------------------------------------------------------------- generated textures
const uT = { value: 0 }, uNoise = { value: null }, uCrack = { value: null };
function noiseTexture(n = 128) {
  const d = new Uint8Array(n * n * 4), lay = [4, 8, 16, 32].map(f => ({ f, v: Float32Array.from({ length: f * f * 2 }, () => Math.random()) }));
  const at = (L, x, y, ch) => { const f = L.f, u = x / n * f, v = y / n * f, a = u | 0, b = v | 0, s = (u - a) ** 2 * (3 - 2 * (u - a)), t = (v - b) ** 2 * (3 - 2 * (v - b)), g = (i, j) => L.v[((j % f) * f + i % f) * 2 + ch]; return (g(a, b) * (1 - s) + g(a + 1, b) * s) * (1 - t) + (g(a, b + 1) * (1 - s) + g(a + 1, b + 1) * s) * t; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let ch = 0; ch < 2; ch++) { let v = 0, a = .5; for (const L of lay) { v += at(L, x, y, ch) * a; a *= .55; } d[(y * n + x) * 4 + ch] = clamp((v / .98 - .5) * 1.7 + .5, 0, 1) * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// ---------------------------------------------------------------- instanced batches
const premul = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
// Brighter without going white, so every light keeps its owner's colour
const HOT = 'vec3 hot(vec3 c,float k){return mix(c,pow(c,vec3(.6))*1.15,k);}\n';
const HEAD = 'attribute vec4 iA,iB,iC,iD; varying vec4 vC,vD; varying vec2 vU; uniform float uT; vec3 turn(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}\n', FRAG = 'varying vec4 vC,vD; varying vec2 vU; uniform float uT; uniform sampler2D uN,uK;\n' + HOT;
// Output is premultiplied: colour is light added, alpha is how much of the scene behind it hides. A little cover keeps shapes crisp over pale ground.
class Batch {
  constructor(scene, geo, n, vert, frag, o = {}) {
    const g = this.g = new THREE.InstancedBufferGeometry().copy(geo); this.n = n; this.at = ['iA', 'iB', 'iC', 'iD'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); [this.A, this.B, this.C, this.D] = this.at.map(a => a.array); g.instanceCount = 0;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...premul, depthTest: !o.top, polygonOffset: !!o.flat, polygonOffsetFactor: -3, polygonOffsetUnits: -30, uniforms: { uT, uN: uNoise, uK: uCrack, uSee: SEE.at, uSeeR: SEE.size }, vertexShader: HEAD + vert, fragmentShader: dip(FRAG + frag) })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = o.order || 5; scene.add(this.m); this.k = 0;
  }
  put(a, b, cc, d, e, f, g, h, i, j, k, l, m, n, o, p) { if (this.k >= this.n) return; const q = this.k++ * 4, { A, B, C, D } = this; A[q] = a; A[q + 1] = b; A[q + 2] = cc; A[q + 3] = d; B[q] = e; B[q + 1] = f; B[q + 2] = g; B[q + 3] = h; C[q] = i; C[q + 1] = j; C[q + 2] = k; C[q + 3] = l; D[q] = m; D[q + 1] = n; D[q + 2] = o; D[q + 3] = p; }
  done() { const k = this.k; this.m.visible = k > 0; this.g.instanceCount = k; if (k) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, k * 4); a.needsUpdate = true; } this.k = 0; }
}
// Grid of nx by ny cells; x runs x0..1 and y runs 0..1
function strip(nx, ny, x0 = -1) { const g = new THREE.BufferGeometry(), p = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(x0 + (1 - x0) * i / nx, j / ny, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; ix.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
const END = 'gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}';
// Crescent. iA centre, radius. iB yaw, tilt, half arc, width share. iC colour, strength. iD age, style, sweep direction, seed.
// An age below zero holds the crescent whole, for cuts that travel. The band leans towards the camera, so a level swing is never seen edge-on.
const ARC_V = `vec3 tilt(vec3 p){return turn(vec3(p.x*cos(iB.y)-p.y*sin(iB.y),p.x*sin(iB.y)+p.y*cos(iB.y),p.z),iB.x);} void main(){ float t=position.x,v=position.y,u=max(0.,iD.x),tp=pow(max(0.,1.-t*t),.55),R=iA.w*(.86+.14*sqrt(u)),w=R*iB.w*tp*(1.-.5*u),a=t*iB.z; vec3 rd=tilt(vec3(sin(a),0.,cos(a))),tg=tilt(vec3(cos(a),0.,-sin(a))),p=iA.xyz+rd*R,sd=normalize(cross(tg,cameraPosition-p)+1e-5); if(dot(sd,rd)>0.)sd=-sd; p+=normalize(sd*1.4-rd)*w*(1.-v); vU=vec2(t*iD.z,v); vC=iC; vD=iD; ${END}`;
// One loaded brush, dragged round: wet and solid behind the head, breaking into bristle marks as it runs dry
const ARC_F = `void main(){ float u=max(0.,vD.x),f=mix(-1.,1.9,1.-pow(1.-min(1.,u*2.6),2.)),b=vD.x<0.?.4:f-vU.x; if(b<0.)discard; float v=vU.y,st=vD.y,br=texture2D(uN,vec2(vU.x*.16+vD.w,v*2.2+vD.w*3.)).r,wob=texture2D(uN,vec2(vU.x*.9+vD.w,.3)).r;
float dry=clamp(b*.30+u*.85-.10+(1.-v)*.42,0.,1.2), k=smoothstep(dry-.10,dry+.14,br*.78+.24)*smoothstep(.04+.22*wob,.16+.24*wob,v)*(1.-smoothstep(.965-.05*br,1.-.03*br,v))*min(1.,b*12.)*(1.-pow(abs(vU.x),6.))*smoothstep(0.,.3,vC.a);
gl_FragColor=vec4((st>1.5&&st<2.5?vec3(1.,.4,.1):vec3(1.))*k,k); }`;
// Needle: iA centre, length. iB axis, width. iC colour, strength.
const LINE_V = `void main(){ vec3 ax=normalize(iB.xyz+1e-5),e=normalize(cameraPosition-iA.xyz),sd=normalize(cross(ax,e)+1e-5),p=iA.xyz+ax*position.x*iA.w*.5+sd*(position.y-.5)*iB.w; vU=vec2(position.x,position.y*2.-1.); vC=iC; vD=iD; ${END}`;
const LINE_F = 'void main(){ float w=1.-vU.x*vU.x,y=abs(vU.y)/max(.05,w),k=max(0.,1.-y); k=k*k*w*vC.a; float h=smoothstep(.55,0.,y)*w; gl_FragColor=vec4(hot(vC.rgb,h*.7)*k*1.05,k*.35); }';
// Ring. iA centre, radius. iB facing camera, thickness, age. iC colour, strength.
const RING_V = `varying float vC2; void main(){ float a=position.x*3.14159265,R=iA.w*(1.-iB.y*(1.-position.y)); vec3 p=iB.x>.5?iA.xyz+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*cos(a)+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*sin(a))*R:iA.xyz+vec3(cos(a),0.,sin(a))*R; vU=vec2(position.x,position.y); vC=iC; vD=vec4(iB.xyz,iD.x); vC2=iD.y; ${END}`;
const RING_F = 'varying float vC2; void main(){ float v=vU.y,n=texture2D(uN,vec2(vU.x*3.,v*.25-vD.z*.5+vD.w)).r,e=smoothstep(.78,.93,v)*(1.-smoothstep(.96,1.,v)),b=vD.x>.5?v*v*.25:v*v*v*smoothstep(.35,.75,n)*.8,k=(e*(.7+.5*n)+b)*vC.a; gl_FragColor=vec4(hot(vC.rgb,e*.6*(1.-vC2))*k,k*.4); }';
// Flat on the ground. iA centre, radius. iB turn, kind (0 fracture, 1 burning), age. iC colour, strength.
const FLAT_V = `void main(){ vec2 q=vec2(position.x,position.y*2.-1.); vec3 p=iA.xyz+turn(vec3(q.x,0.,q.y),iB.x)*iA.w; vU=q; vC=iC; vD=vec4(iB.yzw,iD.x); ${END}`;
const FLAT_F = `void main(){ float r=length(vU); if(r>1.)discard; float u=vD.y,s=vD.w,cl=floor(s+.5);
if(vD.x<.5){ vec2 cell=vec2(mod(cl,2.),floor(cl*.5+.01))*.5; float m=texture2D(uK,cell+(vU*.49+.5)*.5).r*smoothstep(0.,.12,min(1.,u*14.)*1.15-r),fade=1.-smoothstep(.45,1.,u),hot=exp(-u*7.),d=(1.-r)*texture2D(uN,vU*.4+s).r; gl_FragColor=vec4(vC.rgb*(m*hot*1.7*(1.25-r)+d*d*hot*.35)*vC.a+vec3(.3,.28,.25)*d*.16*fade,m*fade*.72*vC.a+d*.16*fade); return; }
float n=texture2D(uN,vU*.42+vec2(s,uT*.07)).r,n2=texture2D(uN,vU*.75+vec2(uT*.05,s-uT*.19)).g,d=r+(n-.5)*.6,k=smoothstep(1.,.80,d)*min(1.,vC.a*1.6),h=(1.-smoothstep(.012,.05,abs(n2-.5+(n-.5)*.35)))*smoothstep(.92,.66,d),e=smoothstep(.10,.0,abs(n2-.5+(n-.5)*.35))*smoothstep(.9,.5,d); raw=1.; vec3 f=mix(vec3(.022,.020,.024)+vec3(.20,.13,.05)*e*e,vec3(1.,.74,.36),h*(.5+.5*vC.a)); gl_FragColor=vec4(f*k,k)*.95; }`;
// Warning on the ground: hard rim, and a fill that reaches the rim as the blow lands. iB.x age.
const WARN_F = 'void main(){ float r=length(vU); if(r>1.)discard; float w=fwidth(r)*1.5,u=vD.x,rim=smoothstep(.93-w,.93,r),in2=smoothstep(.87-w,.87,r)*(1.-smoothstep(.885,.885+w,r)),fill=1.-smoothstep(u,u+.03,r),line=smoothstep(u-.05,u,r)*fill,k=max(max(rim,in2*.8),max(line*.9,fill*.38+.1)); float blink=u>.7?.5+.5*sin(u*70.):0.; gl_FragColor=vec4((vC.rgb*1.1+vec3(1.,.8,.8)*rim*blink*.6)*k,k*.75)*vC.a; }';
const WARN_V = `void main(){ vec2 q=vec2(position.x,position.y*2.-1.); vec3 p=iA.xyz+vec3(q.x,0.,q.y)*iA.w; vU=q; vC=iC; vD=iB; ${END}`;
// Four-pointed flash that faces the camera and shows through bodies. iA centre, size. iB turn, stretch.
const STAR_V = 'void main(){ vec2 q=vec2(position.x,position.y*2.-1.); float a=iB.x; vec4 m=viewMatrix*vec4(iA.xyz,1.); m.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q*iA.w*clamp(-m.z/8.,.3,1.3); m.z+=.6; vU=q; vC=iC; vD=iB; gl_Position=projectionMatrix*m; }';
// A splash of ink in the air, facing the camera
const BLOT_F = 'void main(){ float k=texture2D(uK,(vU*.5+.5+vec2(mod(vD.z,2.),floor(vD.z*.5)))*.5).r; k=smoothstep(.15+.75*vD.y,.5+.5*vD.y,k); if(k<.01)discard; gl_FragColor=vec4(vec3(k),k)*vC.a; }';
const STAR_F = 'void main(){ vec2 q=abs(vU); float n=texture2D(uN,vU*.6+vC.r).r,e=sqrt(q.x)+sqrt(q.y)+(n-.5)*.16,k=(1.-smoothstep(.66,.74,e))*smoothstep(0.,.25,vC.a); gl_FragColor=vec4(vC.rgb/max(1e-3,max(vC.r,max(vC.g,vC.b)))*k,k); }';
// Column of light. iA base, radius. iB height, age, seed. iC colour, strength.
const PIL_V = `void main(){ float y=position.y,x=position.x; vec3 e=cameraPosition-iA.xyz; vec2 r=normalize(vec2(e.z,-e.x)); vec3 p=iA.xyz+vec3(r.x,0.,r.y)*x*iA.w*(1.15-.35*y)+vec3(0.,y*iB.x,0.); vU=vec2(x,y); vC=iC; vD=iB; ${END}`;
const PIL_F = 'void main(){ float y=vU.y,x=vU.x,s=max(0.,1.-x*x),n=texture2D(uN,vec2(x*.45+vD.z,y*.2-uT*.9+vD.z)).r,k=s*((1.-y)*(1.-y)*(.3+1.3*smoothstep(.4,.75,n))+.5*s*s*exp(-y*5.))*smoothstep(0.,.05+.05*(1.-s),y)*vC.a; gl_FragColor=vec4(vC.rgb*k*1.25,k*.28); }';
// Travelling cut: a curved wall whose lip leans forward. iA front, half width. iB yaw, height, seed. iC colour, strength.
const WAVE_V = `void main(){ float s=position.x,y=position.y,h=pow(max(0.,1.-s*s),.4)*(.88+.12*sin(s*7.+iB.z*20.+uT*24.)); vec3 p=vec3(s*iA.w,y*iB.y*h,-s*s*iA.w*.55-(1.-y)*(1.-y)*iB.y*.8*h); p=turn(p,iB.x)+iA.xyz; vU=vec2(s,y); vC=iC; vD=iB; ${END}`;
const WAVE_F = 'void main(){ float s=vU.x,y=vU.y,n=texture2D(uN,vec2(s*1.1+vD.z,y*.22+uT*1.5+vD.z)).r,sd=smoothstep(1.,.5,abs(s)),lip=smoothstep(.76,.93,y+(n-.5)*.3)*(.3+.7*sd),b=smoothstep(.42,.72,n)*y*y*sd+.12*y,k=(lip*1.1+b*.8+smoothstep(.1,0.,y)*.3*sd)*vC.a; gl_FragColor=vec4(hot(vC.rgb,lip*.7)*k,min(1.,k*.75)); }';
// Tongue of flame, upright, turned to the camera. iA foot, height. iB width, seed. iC colour, strength.
const FIRE_V = `void main(){ vec3 e=cameraPosition-iA.xyz; vec2 r=normalize(vec2(e.z,-e.x)); float y=position.y; vec3 p=iA.xyz+vec3(r.x,0.,r.y)*position.x*iB.x+vec3(0.,y*iA.w,0.); vU=vec2(position.x,y); vC=iC; vD=iB; ${END}`;
const FIRE_F = `uniform vec4 uSee; uniform float uSeeR; vec2 lick(vec2 p,float c,float h,float w,float a){ if(p.y>h) return vec2(-1.); float t=p.y/h,s=min(1.,t/.68),x=abs(p.x-c-.34*t*t*sin(a+uT*4.6-t*3.2)-.10*t*sin(a*2.3+uT*7.1)); return vec2(1.-x/(w*sqrt(t+.03)*(1.-t)*(1.9-.5*t)+1e-3),1.-x/(w*.52*sqrt(s+.03)*(1.-s)*(1.9-.5*s)+1e-3)); }
void main(){ float q=vD.y*6.283,g=min(1.,vC.a*2.2),n=texture2D(uN,vec2(vU.x*.9+vD.y*7.,vU.y*.5-uT*.6)).r-.5,m=texture2D(uN,vec2(vU.x*2.6+vD.y*3.,vU.y*.35-uT*.9)).g; vec2 p=vec2(vU.x+n*.10*vU.y,vU.y/(.25+.75*g));
vec2 d=max(lick(p,.12*sin(q*3.)-.02,.94,.50,q),max(lick(p,-.40+.1*sin(q*5.),.52+.12*sin(q+uT*3.1),.30,q+2.1),lick(p,.38+.1*sin(q*7.),.62+.12*sin(q*2.+uT*3.7),.30,q+4.2)))+n*.28;
float k=smoothstep(0.,.08,d.x)*smoothstep(0.,.04,p.y); if(k<.01)discard; raw=1.; vec3 f=mix(vec3(.022,.020,.024),vec3(.93,.47,.14)*(.82+.36*m),smoothstep(.15,.25,d.x)); f=mix(f,vec3(1.,.86,.60),smoothstep(.05,.2,d.y)*smoothstep(.25,.4,d.x)*(1.-.55*smoothstep(.60,.68,m))); if(uSeeR>0.){ float o=length((gl_FragCoord.xy-uSee.xy)*vec2(1.3,1.)/uSeeR); k*=mix(.12,1.,max(smoothstep(.22,.55,o),smoothstep(-.2,.6,1./gl_FragCoord.w-uSee.z))); } gl_FragColor=vec4(f*k,k)*.97; }`;
// ---------------------------------------------------------------- weapon trail
// Raw samples are one per frame, so a fast cut has only a few: the ribbon is curved between them, and only shows where the blade is really moving.
const NR = 26, SUB = 4, NC = (NR - 1) * SUB + 1, R7 = 9;
export class Trail {
  constructor(scene, color) {
    this.r = new Float32Array(NR * R7); this.n = 0; this.was = false; this.st = null; this.age = 0; this.d = 0; this.g = new THREE.BufferGeometry(); this.p = new Float32Array(NC * 6); this.a = new Float32Array(NC * 8); for (const [k, v, s] of [['position', this.p, 3], ['a', this.a, 4]]) this.g.setAttribute(k, new THREE.BufferAttribute(v, s).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < NC - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.g.setIndex(ix); this.c = new THREE.Color(color); this.drip = 0;
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ ...premul, uniforms: { c: { value: this.c }, st: { value: 3 }, pw: { value: 0 }, uT, uN: uNoise }, vertexShader: 'attribute vec4 a; varying vec4 v; void main(){v=a; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      // a: across the blade (1 at the tip), life left, weight, distance travelled
      fragmentShader: dip(HOT + `uniform vec3 c; uniform float st,pw,uT; uniform sampler2D uN; varying vec4 v; void main(){ float x=v.x,l=v.y,w=v.z; vec3 col=c; float edge,body,n;
if(st<.5){ n=texture2D(uN,vec2(v.w*.05-uT*.3,x*1.1)).r; edge=smoothstep(.86,.95,x)*(1.-smoothstep(.97,1.,x)); body=smoothstep(.52,.62,n)*.5*x+x*x*.1; edge+=smoothstep(.62,.66,x+(n-.5)*.16)*(1.-smoothstep(.66,.72,x+(n-.5)*.16))*.4; }
else if(st<1.5){ n=texture2D(uN,vec2(v.w*.018,x*.7)).r; edge=smoothstep(.7,.88,x)*(1.-smoothstep(.96,1.,x)); body=(.1+.45*x)*(.45+.8*n); }
else if(st<2.5){ n=texture2D(uN,vec2(v.w*.07,x*.5+uT*.25)).r; float burn=smoothstep(1.02-l*1.35,1.3-l*1.35,n+x*.12); edge=smoothstep(.76,.93,x)*(1.-smoothstep(.96,1.,x))*burn; body=x*(.25+.6*n)*burn; col=mix(vec3(.9,.1,.02),c*vec3(1.,.8,1.),smoothstep(.25,.95,l)*(.4+.6*x)); }
else { edge=smoothstep(.8,.94,x)*(1.-smoothstep(.97,1.,x)); body=x*x*.4; }
float br=texture2D(uN,vec2(v.w*.03,x*2.3)).r,dr=(1.-l)*1.1+(1.-x)*.35; float k=smoothstep(dr-.06,dr+.16,br*.8+.2)*smoothstep(.3,.45,x)*(1.-smoothstep(.96,1.,x))*min(1.,w*1.4); gl_FragColor=vec4((st>1.5&&st<2.5?vec3(1.,.4,.1):vec3(1.))*k,k); }`) })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 6; scene.add(this.m); this.scene = scene;
  }
  update(on, w, dt) {
    const r = this.r, H = G.hero, mine = H && H.rig.blades.includes(w); if (!this.st) this.st = STYLE[mine ? H.id : 'other'] || STYLE.other; const T = this.st, pw = mine && H.mv && H.st !== 'free' ? (H.mv.heavy ? .65 : 0) + Math.min(.35, (H.route || '').length * .06) : 0, u = this.m.material.uniforms; u.st.value = T.k; if (on) u.pw.value = pw;
    const fade = dt / (T.life * (1 + u.pw.value * .5)); let dead = 0; for (let i = 0; i < this.n; i++) { r[i * R7 + 6] -= fade; if (r[i * R7 + 6] <= 0) dead = i + 1; } if (dead) { r.copyWithin(0, dead * R7, this.n * R7); this.n -= dead; }
    if (on && dt > 0) {
      const b = w.userData.base.getWorldPosition(V), t = w.userData.tip.getWorldPosition(V2); let sp = 0;
      if (this.was) { const dx = t.x - this.tx, dy = t.y - this.ty, dz = t.z - this.tz, d = Math.hypot(dx, dy, dz); sp = d / dt; if (mine && d > .01 && sp > swing.s) { swing.x = dx / d; swing.y = dy / d; swing.z = dz / d; swing.s = Math.min(sp, 90); } }
      this.tx = t.x; this.ty = t.y; this.tz = t.z; this.age += dt;
      // Very high frame rates reuse the newest sample, so the ribbon always covers the same time
      if (this.age < .009 && this.n > 1 && this.was) this.n--; else this.age = 0; if (this.n === NR) { r.copyWithin(0, R7); this.n--; }
      const q = this.n++ * R7, k = clamp((sp - 7) / 16, 0, 1); r[q] = b.x; r[q + 1] = b.y; r[q + 2] = b.z; r[q + 3] = t.x; r[q + 4] = t.y; r[q + 5] = t.z; r[q + 6] = 1; r[q + 7] = this.was ? k : 0; r[q + 8] = this.d = this.was ? this.d + sp * dt : 0;
      if (mine && k > .4 && G.fx) { this.drip += dt * [50, 26, 80][T.k]; while (this.drip > 1) { this.drip--; G.fx.shed(T.k, t.x, t.y, t.z, this.c); } if (t.y < .3 && sp > 12) G.fx.scrape(t.x, t.z); }
    }
    this.was = on; const n = this.n; this.m.visible = n > 1; if (n < 2) return;
    // Curve through the samples, narrowing towards the tip as they age
    const P = this.p, A = this.a; let k = 0; for (let i = 0; i < n - 1; i++) for (let s = 0; s < (i === n - 2 ? SUB + 1 : SUB); s++) {
      const t = s / SUB, i0 = Math.max(0, i - 1) * R7, i1 = i * R7, i2 = (i + 1) * R7, i3 = Math.min(n - 1, i + 2) * R7, t2 = t * t, t3 = t2 * t, w0 = -.5 * t3 + t2 - .5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + .5 * t, w3 = .5 * t3 - .5 * t2, f = j => r[i0 + j] * w0 + r[i1 + j] * w1 + r[i2 + j] * w2 + r[i3 + j] * w3;
      const bx = f(0), by = f(1), bz = f(2); let dx = f(3) - bx, dy = f(4) - by, dz = f(5) - bz; const L1 = Math.hypot(r[i1 + 3] - r[i1], r[i1 + 4] - r[i1 + 1], r[i1 + 5] - r[i1 + 2]), fix = L1 / (Math.hypot(dx, dy, dz) || 1); dx *= fix; dy *= fix; dz *= fix;
      const l = r[i1 + 6] * (1 - t) + r[i2 + 6] * t, w = r[i1 + 7] * (1 - t) + r[i2 + 7] * t, lo = T.from + (1 - T.from) * (1 - l) * (1 - l) * .8, hi = 1 + T.past, q = k * 6, z = k * 8; P[q] = bx + dx * lo; P[q + 1] = by + dy * lo; P[q + 2] = bz + dz * lo; P[q + 3] = bx + dx * hi; P[q + 4] = by + dy * hi; P[q + 5] = bz + dz * hi;
      A[z] = 0; A[z + 4] = 1; A[z + 1] = A[z + 5] = l; A[z + 2] = A[z + 6] = w; A[z + 3] = A[z + 7] = r[i1 + 8] * (1 - t) + r[i2 + 8] * t; k++;
    }
    this.g.setDrawRange(0, (k - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
// Trailing sash: a short chain of links drawn as a ribbon. q: where they are, o: how fast they go.
const W = { x: new Float64Array(32), y: new Float64Array(32), z: new Float64Array(32) };
export class Sash {
  constructor(scene, color, w = .16, n = 9, link = .19) {
    this.n = n; this.w = w; this.link = link; this.k = 5; this.m2 = (n - 1) * this.k + 1; const M2 = this.m2; this.q = Array.from({ length: n }, () => new THREE.Vector3()); this.o = this.q.map(v => v.clone()); this.first = true; this.scene = scene; this.g = new THREE.BufferGeometry(); this.p = new Float32Array(M2 * 6); this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(M2 * 6), 3)); const ix = []; for (let i = 0; i < M2 - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.g.setIndex(ix);
    this.m = new THREE.Mesh(this.g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 1, emissive: color, emissiveIntensity: .3 })); this.m.frustumCulled = false; this.m.castShadow = true; scene.add(this.m);
  }
  // Cloth in still air: drag lays it out behind whoever runs, gravity keeps it below the shoulders, and it never crosses the back it hangs from.
  update(a, yaw, dt) {
    const Q = this.q, v = this.o, N = this.n, s = Math.sin(yaw), c = Math.cos(yaw), t = G.time;
    if (this.first || a.distanceTo(Q[0]) > 6) { this.first = false; this.ph = this.w * 90; this.go = this.fall = 0; for (let i = 0; i < N; i++) { Q[i].copy(a); Q[i].x -= s * i * .03; Q[i].z -= c * i * .03; Q[i].y -= i * .1; v[i].set(0, 0, 0); } }
    const h = Math.min(dt, .034), m = Math.max(1, Math.ceil(h * 150)), e = h / m, ax = Q[0].x, ay = Q[0].y, az = Q[0].z;
    if (h < 1e-4) { for (let i = N; i--;) { Q[i].x += a.x - ax; Q[i].y += a.y - ay; Q[i].z += a.z - az; } }
    else { this.go += (Math.min(16, Math.hypot(a.x - ax, a.z - az) / h) - this.go) * Math.min(1, h * 8); this.ph += h * (2.4 + this.go * .55); this.fall += (Math.min(.6, Math.max(0, (ay - a.y) / h - 3) * .1) - this.fall) * Math.min(1, h * 10); }
    const drag = 1 - Math.exp(-2.3 * e), rip = 3 + this.go * 2.2, L = this.link;
    for (let k = 1; k <= m && h >= 1e-4; k++) {
      const f = k / m; for (let i = 1; i < N; i++) { const p = Q[i], w = v[i], u = i / N, r = Math.sin(this.ph - i * .62) * rip * u; w.x += (-s * 1.3 - w.x) * drag + c * r * e; w.z += (-c * 1.3 - w.z) * drag - s * r * e; w.y += -w.y * drag + (-14 + Math.sin(this.ph * .8 - i * .5) * rip * .3 * u) * e; W.x[i] = p.x; W.y[i] = p.y; W.z[i] = p.z; p.addScaledVector(w, e); }
      const O = Q[0].set(ax + (a.x - ax) * f, ay + (a.y - ay) * f, az + (a.z - az) * f);
      // Both ends of a link share the pull and it resists folding, so the chain is never whipped.
      for (let z = 0; z < 5; z++) for (let i = 1; i < N; i++) {
        const p = Q[i], b = Q[i - 1]; V.copy(p).sub(b); const d = V.length() || 1e-4, g = (d - L) / d, own = i === 1 ? 1 : .5; p.addScaledVector(V, -g * own); if (own < 1) b.addScaledVector(V, g * .5);
        if (i > 1) { const q = Q[i - 2]; V.copy(p).sub(q); const d = V.length() || 1e-4; if (d < L * 1.8) p.addScaledVector(V, (L * 1.8 - d) / d * .4); }
      }
      for (let i = 1; i < N; i++) { const p = Q[i]; v[i].set((p.x - W.x[i]) / e, (p.y - W.y[i]) / e, (p.z - W.z[i]) / e).clampLength(0, 24); }
      // Then exact lengths, the back, the shoulders and the ground. These only place the cloth; they never give it speed, or it would jump.
      for (let i = 1; i < N; i++) {
        const p = Q[i], b = Q[i - 1], w = v[i]; V.copy(p).sub(b); p.copy(b).addScaledVector(V, L / (V.length() || 1e-4));
        const o = (p.x - O.x) * s + (p.z - O.z) * c + .02; if (o > 0) { p.x -= s * o; p.z -= c * o; const g = w.x * s + w.z * c; if (g > 0) { w.x -= s * g; w.z -= c * g; } }
        const top = O.y + this.fall * i / N - .012 * i; if (p.y > top) { p.y = top; if (w.y > 0) w.y = 0; } if (p.y < .06) { p.y = .06; if (w.y < 0) w.y = 0; }
      }
    }
    const q = this.q, K = this.k, P = this.p; for (let j = 0; j < this.m2; j++) {
      const i = Math.min(this.n - 2, j / K | 0), f = j / K - i, A = q[Math.max(0, i - 1)], B = q[i], C = q[i + 1], D = q[Math.min(this.n - 1, i + 2)], f2 = f * f, f3 = f2 * f, x = .5 * (2 * B.x + (C.x - A.x) * f + (2 * A.x - 5 * B.x + 4 * C.x - D.x) * f2 + (3 * B.x - A.x - 3 * C.x + D.x) * f3), y = .5 * (2 * B.y + (C.y - A.y) * f + (2 * A.y - 5 * B.y + 4 * C.y - D.y) * f2 + (3 * B.y - A.y - 3 * C.y + D.y) * f3), z = .5 * (2 * B.z + (C.z - A.z) * f + (2 * A.z - 5 * B.z + 4 * C.z - D.z) * f2 + (3 * B.z - A.z - 3 * C.z + D.z) * f3);
      const u = j / (this.m2 - 1), w = this.w * (.42 + 1.1 * Math.sin(Math.min(1, u * 1.15) * 2.2)) * (u > .86 ? .35 + .65 * Math.sqrt((1 - u) / .14) : 1), r = Math.sin(t * 2.7 - u * 6) * .7 * u, e = Math.sin(r) * w, g = Math.cos(r) * w, X = c * .5 - (C.z - B.z) / this.link, Z = -s * .5 + (C.x - B.x) / this.link, H = Math.hypot(X, Z) || 1, gx = X / H * g, gz = Z / H * g; P[j * 6] = x - gx; P[j * 6 + 1] = Math.max(.04, y - e); P[j * 6 + 2] = z - gz; P[j * 6 + 3] = x + gx; P[j * 6 + 4] = Math.max(.04, y + e); P[j * 6 + 5] = z + gz;
    }
    this.g.attributes.position.needsUpdate = true; smoothNormals(this.g);
  }
  dispose() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
// ---------------------------------------------------------------- effects
// Point fields: position 0-2, velocity 3-5, colour 6-8, size 9, life 10, full life 11, kind 12 (0 spark, 1 flies home, 2 dust)
// Line fields: position 0-2, axis or velocity 3-5, colour 6-8, length 9, width 10, life 11, full life 12, strength 13, flying 14
// Chip fields: position 0-2, velocity 3-5, turn 6-7, spin 8, size 9, life 10, colour 11-13, stretch 14
const PF = 13, LF = 15, CF = 15, HF = 8, MAXHIT = 24;
export class Fx {
  constructor(scene) {
    this.scene = scene; uNoise.value = noiseTexture(); uCrack.value = splashTexture();
    this.sh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.1, 1), new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false }), NCHIP); this.sh.frustumCulled = false; this.sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NCHIP; i++) this.sh.setColorAt(i, c.set(1, 1, 1)); this.sh.instanceColor.setUsage(THREE.DynamicDrawUsage); this.sh.count = 0; scene.add(this.sh);
    this.sd = new Float32Array(NCHIP * CF); this.si = 0; this.pd = new Float32Array(NPT * PF); this.pi = 0; this.ld = new Float32Array(NLINE * LF); this.li = 0;
    const g = this.pg = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['col', 4], ['cover', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(NPT * s), s).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ ...premul, vertexShader: 'attribute vec4 col; attribute float cover; varying vec4 v; void main(){v=vec4(col.rgb,cover); vec4 m=viewMatrix*vec4(position,1.); gl_PointSize=min(cover>0.?150.:90.,col.a*420./-m.z); gl_Position=projectionMatrix*m;}', fragmentShader: STROKE + 'varying vec4 v; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; float k=(1.-d)*(1.-d); gl_FragColor=v.a>0.?vec4(vec3(.16,.15,.14)*v.a*k,v.a*k):stroke(vec4(v.rgb*k*1.6,k*.25),0.);}' })); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    const flat = strip(1, 1), B = (geo, n, v, f, o) => new Batch(scene, geo, n, v, f, o);
    this.bFlat = B(flat, 44, FLAT_V, FLAT_F, { order: 2, flat: true }); this.bWarn = B(flat, 40, WARN_V, WARN_F, { order: 3, flat: true }); this.bRing = B(strip(56, 1), 40, RING_V, RING_F); this.bArc = B(strip(26, 1), 52, ARC_V, ARC_F, { order: 6 }); this.bPil = B(flat, 24, PIL_V, PIL_F); this.bWave = B(strip(28, 4), 20, WAVE_V, WAVE_F); this.bFire = B(flat, 96, FIRE_V, FIRE_F); this.bLine = B(flat, NLINE + 60, LINE_V, LINE_F, { order: 6 }); this.bStar = B(flat, 40, STAR_V, STAR_F, { order: 8, top: true }); this.bBlot = B(flat, 40, STAR_V, BLOT_F, { order: 5 }); this.splats = new Splats(scene, uCrack, uNoise); this.steps = new Splats(scene, uCrack, uNoise, 36, 4); this.marks = new Splats(scene, uCrack, uNoise, 70, 9); this.strokes = new Strokes(scene, uNoise); this.ghosts = new Ghosts(scene, uNoise);
    const pool = n => Array.from({ length: n }, () => ({ l: 0, t: 1 })); this.rings = pool(24); this.pillars = pool(16); this.arcs = pool(24); this.cracks = pool(14); this.warns = pool(36); this.stars = pool(24); this.blots = pool(30);
    this.bolts = []; this.waves = []; this.zones = []; this.hb = new Float32Array(MAXHIT * HF); this.hn = 0; this.hk = 0; this.sn = 0; this.load = 0; this.cr = new Uint8Array(1024); this.dusty = 0; this.scr = 0;
  }
  // The oldest entry gives way when a pool is full
  slot(P) { let b = P[0]; for (const o of P) { if (o.l <= 0) return o; if (o.l < b.l) b = o; } return b; }
  // ---- building blocks
  spark(x, y, z, vx, vy, vz, col, size, life, home) { this.dot(x, y, z, vx, vy, vz, col.r, col.g, col.b, size, life, home ? 1 : 0); }
  dot(x, y, z, vx, vy, vz, r, g, b, size, life, kind = 0) { const d = this.pd, q = (this.pi = (this.pi + 1) % NPT) * PF; d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = vx; d[q + 4] = vy; d[q + 5] = vz; d[q + 6] = r; d[q + 7] = g; d[q + 8] = b; d[q + 9] = size; d[q + 10] = d[q + 11] = life; d[q + 12] = kind; }
  // A needle of light. Flying ones follow their velocity (dx, dy, dz); still ones lie along it.
  line(x, y, z, dx, dy, dz, col, len, wid, life, a = 1, fly = false) { const d = this.ld, q = (this.li = (this.li + 1) % NLINE) * LF; d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = dx; d[q + 4] = dy; d[q + 5] = dz; d[q + 6] = col.r; d[q + 7] = col.g; d[q + 8] = col.b; d[q + 9] = len; d[q + 10] = wid; d[q + 11] = d[q + 12] = life; d[q + 13] = a; d[q + 14] = fly ? 1 : 0; }
  chip(x, y, z, vx, vy, vz, r, g, b, size, life) { pigment(c2.setRGB(r, g, b)); r = c2.r; g = c2.g; b = c2.b; const d = this.sd, q = (this.si = (this.si + 1) % NCHIP) * CF; d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = vx; d[q + 4] = vy; d[q + 5] = vz; d[q + 6] = rand(TAU); d[q + 7] = rand(TAU); d[q + 8] = rand(-14, 14); d[q + 9] = size; d[q + 10] = life; d[q + 11] = r; d[q + 12] = g; d[q + 13] = b; d[q + 14] = rand(.8, 1.9); }
  // How bright new sparks may be: falls as the screen fills, so a big hit stays one clear shape
  get room() { return 1 / (1 + this.load * .045); }
  burst(x, y, z, col, n, sp, size = .35, life = .45) {
    // hero.js and officer.js mark a guard with these two bursts; give metal on metal its own look
    if (n === 6 && (col === 0xffd080 || col === 0xffe0a0)) return this.guard(x, y, z, col === 0xffd080); if (col === 0xfff2c0 && n === 22) return this.guard(x, y, z, true, true);
    col = c.set(col); const k = this.room, m = Math.ceil(n * (.35 + .65 * k)), s = size * (.6 + .4 * k); this.load += n * .12; for (let i = 0; i < m; i++) { const a = rand(TAU), u = rand(-.4, 1), v = sp * rand(.3, 1); if (sp >= 9 && i % 3 === 0) this.line(x, y, z, Math.cos(a) * v * 1.3, u * v * 1.2, Math.sin(a) * v * 1.3, col, 0, size * .16, life * rand(.4, .8), .9, true); else this.dot(x, y, z, Math.cos(a) * v, u * v, Math.sin(a) * v, col.r, col.g, col.b, s * rand(.5, 1), life * rand(.5, 1)); }
  }
  // A cone of hard sparks along (dx, dy, dz)
  spray(x, y, z, dx, dy, dz, col, n, sp = 14, spread = .5, size = .07, life = .28, a = 1) { col = c.set(col); for (let i = 0; i < n; i++) { const v = sp * rand(.45, 1.15); this.line(x, y, z, (dx + rand(-spread, spread)) * v, (dy + rand(-spread, spread) + .12) * v, (dz + rand(-spread, spread)) * v, col, 0, size * rand(.6, 1.2), life * rand(.5, 1), a, true); } }
  // Crescent in the air. tilt lifts the end on the hero's left; o: arc (half angle), life, dir (1 sweeps right to left, -1 back), wide, a, id
  slash(x, y, z, yaw, tilt, r, col, o = {}) { const T = STYLE[o.id || G.hero?.id] || STYLE.other, s = this.slot(this.arcs); s.l = s.t = o.life || .2 + T.life * .35; s.x = x; s.y = y; s.z = z; s.yaw = yaw; s.tilt = tilt; s.r = r; s.arc = o.arc || 1.3; s.dir = o.dir || 1; s.wide = o.wide || T.wide; s.a = o.a ?? 1; s.k = T.k; s.c = (s.c || new THREE.Color()).set(col); s.sd = rand(); }
  // Straight cut through the air from (x, y, z): thrusts, dashes, sunders
  lance(x, y, z, yaw, len, col, life = .2, pitch = 0) { const h = Math.cos(pitch), dx = Math.sin(yaw) * h, dy = Math.sin(pitch), dz = Math.cos(yaw) * h, X = x + dx * len / 2, Y = y + dy * len / 2, Z = z + dz * len / 2; c.set(col); this.line(X, Y, Z, dx, dy, dz, c, len, .42, life, .6); this.line(X, Y, Z, dx, dy, dz, PALE, len * .9, .1, life * .8, .75); }
  // Broken ground that glows, then stays dark for a while
  crackle(x, z, r, col, life = 2.2, dust = true) { const s = this.slot(this.cracks); s.l = s.t = life; s.x = x; s.z = z; s.r = r; s.c = (s.c || new THREE.Color()).set(col); s.sd = rand(4) | 0; s.a = rand(TAU); if (dust) this.dust(x, z, r * .5, Math.min(14, 5 + r * 1.5)); }
  // Salt kicked up from a circle, moving outwards
  dust(x, z, r, n = 8, sp = 4) { n = Math.min(n, 26 - this.dusty); this.dusty += Math.max(0, n); for (let i = 0; i < n; i++) { const a = rand(TAU), q = r * rand(.7, 1.05), v = sp * rand(.5, 1.2); this.dot(x + Math.cos(a) * q, .25, z + Math.sin(a) * q, Math.cos(a) * v, rand(.6, 2), Math.sin(a) * v, SALT.r, SALT.g, SALT.b, rand(.9, 1.7), rand(.5, .95), 2); } }
  flash(x, y, z, size, col, life = .16, turn = 0, a = 1) { const s = this.slot(this.stars); s.l = s.t = life; s.x = x; s.y = y; s.z = z; s.r = size; s.turn = turn; s.a = a; s.white = isRed(col) ? 0 : 1; s.c = (s.c || new THREE.Color()).set(col); }
  // Metal on metal. A held guard throws a flat fan of orange sparks; a perfect one bursts into a white star.
  guard(x, y, z, hero, perfect) {
    const H = G.hero; let dx = 0, dz = 1; if (H) { dx = x - H.x; dz = z - H.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (!hero) { dx = -dx; dz = -dz; } }
    if (perfect) { this.flash(x, y + .1, z, 2.5, 0xffc860, .26, .785, .8); this.flash(x, y + .1, z, 1.9, 0xfff4d8, .2, 0, .8); this.ring(x, y, z, 3.4, 0xffe6a8, .3, false, true); const c0 = c2.set(0xffe2a0); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, v = rand(11, 19); this.line(x, y, z, (dz * Math.cos(a) + dx * .5) * v, Math.sin(a) * v, (-dx * Math.cos(a) + dz * .5) * v, c0, 0, .09, rand(.2, .38), 1, true); } return; }
    this.flash(x, y, z, 1.2, 0xffb050, .13, .785); for (let i = 0; i < 9; i++) { const s = rand(-1.2, 1.2), v = rand(8, 15); this.line(x, y, z, (dz * s - dx * .3) * v, rand(-.1, .8) * v, (-dx * s - dz * .3) * v, c.set(0xffb040), 0, .09, rand(.18, .36), 1, true); }
  }
  // Droplets, iron sparks or embers falling from a moving blade
  shed(k, x, y, z, col) { if (k === 0) this.line(x, y, z, swing.x * 5, swing.y * 4 + 1, swing.z * 5, col, 0, .05, .3, .8, true); else if (k === 1) this.dot(x, y, z, swing.x * 4, swing.y * 3, swing.z * 4, 1, .5, .2, .22, .3); else this.dot(x + rand(-.2, .2), y + rand(-.2, .2), z + rand(-.2, .2), swing.x * 3 + rand(-1, 1), rand(1.5, 4), swing.z * 3 + rand(-1, 1), 1, rand(.3, .6), .08, rand(.14, .34), rand(.3, .8)); }
  scrape(x, z) { if (G.time - this.scr < .03) return; this.scr = G.time; this.dust(x, z, .2, 1, 2); this.line(x, .08, z, swing.x * 9 + rand(-3, 3), rand(2, 6), swing.z * 9 + rand(-3, 3), c.set(0xffc080), 0, .06, .3, 1, true); }
  // ---- hits. Blows only note themselves here; flush() draws and sounds everything struck in a frame as one event.
  // o is optional: the blow, with kx and kz its direction and src whose it was.
  hit(x, y, z, team, heavy, o) {
    const n = this.hn++, H = G.hero, d = Math.hypot(x - H.x, z - H.z), own = o?.src ? o.src === 'hero' : this.own ?? (team === 1 && d < (H.mv?.r || 4) + 2.5 && H.st !== 'free' && H.st !== 'guard' && H.st !== 'hurt'); if (own) this.hk++; if (n >= MAXHIT) return;
    let dx = o?.kx ?? (x - H.x) / (d || 1), dz = o?.kz ?? (z - H.z) / (d || 1); const b = this.hb, q = n * HF; if (own && swing.s > 8 && this.own === undefined) { dx = dx * .55 + swing.x * .7; dz = dz * .55 + swing.z * .7; } const l = Math.hypot(dx, dz) || 1; b[q] = x; b[q + 1] = y; b[q + 2] = z; b[q + 3] = dx / l; b[q + 4] = dz / l; b[q + 5] = heavy ? 1 : 0; b[q + 6] = own ? 1 : 0; b[q + 7] = team;
  }
  flush() {
    const H = G.hero, n = Math.min(this.hn, MAXHIT), b = this.hb, mv = H.mv, lands = H.st === 'atk' && mv && H.hi > 0 && (mv !== this.mv0 || H.hi !== this.hi0); this.mv0 = mv; this.hi0 = H.hi; let sx = 0, sy = 0, sz = 0, m = 0, hv = 0;
    if (n) {
      const share = 1 / Math.sqrt(Math.max(1, this.hn)), col = H.c.col, k = this.room, sw = swing.s > 8, thrust = mv && mv.arc < .75; let drawn = 0;
      for (let i = 0; i < n; i++) {
        const q = i * HF, x = b[q], y = b[q + 1], z = b[q + 2], dx = b[q + 3], dz = b[q + 4], heavy = b[q + 5], own = b[q + 6], glass = b[q + 7]; if (!own) { if (i < 6) { this.spray(x, y, z, dx, 0, dz, glass ? 0xffd9a0 : 0xd8b0ff, 2, 7, .7, .05, .2, .7); if (this.away === undefined || G.time - this.away > .05) { this.away = G.time; G.audio.hit(!!heavy, x, z, 1, ''); } } continue; }
        m++; sx += x; sy += y; sz += z; hv = Math.max(hv, heavy); if (drawn++ > 9) continue;
        // One bright cut across each body, thinner and fainter the more there are
        const a = clamp(share * 1.7, .4, 1) * (.5 + .5 * k), len = (heavy ? 2.3 : 1.35) * (.75 + .25 * share), ax = sw ? swing.x : dz, ay = sw ? swing.y : .25, az = sw ? swing.z : -dx; c.set(col).lerp(PALE, .55); this.line(x, y + rand(-.15, .2), z, ax, ay + rand(-.15, .15), az, c, len, heavy ? .3 : .17, heavy ? .17 : .12, a);
        if (heavy && drawn < 4) { this.line(x, y, z, -az * .4, 1, ax * .4, c, len * .55, .16, .12, a * .8); this.flash(x, y, z, 1.1 * a, col, .11, .4, a); }
        const s = heavy ? Math.ceil(5 * share + 1) : Math.ceil(3 * share); this.spray(x, y, z, dx, .1, dz, heavy ? col : 0xffffff, s, heavy ? 17 : 11, heavy ? .45 : .35, heavy ? .085 : .055, heavy ? .3 : .2, a);
        if (glass && drawn < 7) for (let j = heavy ? 2 : 1; j--;) this.chip(x, y, z, dx * rand(5, 12), rand(1, 5), dz * rand(5, 12), rand(.4, .7), rand(.25, .45), rand(.8, 1), rand(.35, .7), rand(.5, .9));
      }
      this.load += m * .7;
      if (m) { sx /= m; sy /= m; sz /= m; G.audio.hit(hv > 0, sx, sz, this.hk, H.id); }
      // The blow itself: a crescent out where it struck, or a lance for a thrust. It grows with the number caught.
      if (m && !mv?.ink && (lands || (m >= 6 && H.st !== 'sunder' && this.own === undefined))) {
        const big = clamp(.45 + m * .05 + (hv ? .25 : 0), .5, 1), r = clamp(mv?.r || 4, 2, 7), y = clamp(sy * .7 + (H.y + 1.1) * .3, .5, 9); if (thrust) this.lance(H.x, y, H.z, H.yaw, r + 1.2, col, hv ? .22 : .16); else { const lat = swing.x * Math.cos(H.yaw) - swing.z * Math.sin(H.yaw), dir = lat < 0 ? -1 : 1, tilt = sw ? dir * clamp(Math.atan2(swing.y, Math.abs(lat)), -1.45, 1.45) : 0, round = mv && mv.arc > 2.6; this.slash(H.x, round ? H.y + 1 : y, H.z, H.yaw, round ? tilt * .2 : tilt, r * .92, col, { arc: clamp(mv?.arc || 1.4, .9, 3), dir, a: big * (.7 + .3 * k), life: hv ? .3 : .2, wide: hv ? undefined : STYLE[H.id]?.wide * .6 }); }
      }
    }
    const struck = this.hn; this.hn = this.hk = 0;
    if (lands && mv.ink) ; else if (lands && mv.quake) this.crackle(H.x, H.z, mv.r * .85, H.c.col, 2.6); else if (lands && mv.wave) this.crackle(H.x + Math.sin(H.yaw) * 1.6, H.z + Math.cos(H.yaw) * 1.6, 2, H.c.col, 1.4);
    if (this.sn) { G.audio.shatter(this.sx, this.sz, this.sn); this.sn = 0; }
    // Newly cracked soldiers split with an orange light; a sunder drives a line right through its target
    // Every struck soldier flashes white by itself, which blots out the hero when a crowd is hit: share the flash out between them.
    const C = G.crowd, glow = clamp(1.05 / Math.sqrt(Math.max(1, struck)), .14, .6); let left = 5; if (C) for (let i = 0, e = C.on.length; i < e; i++) { const k = C.on[i] && C.st[i] === CRACKED && !C.dead[i] ? 1 : 0; if (k && !this.cr[i] && left > 0) { left--; this.crackOpen(C.x[i], C.y[i] + 1.1, C.z[i]); } this.cr[i] = k; if (C.fl[i] > glow && struck) C.fl[i] = glow; }
    const done = H.st === 'sunder' && H.done; if (done && !this.sun) { const s = H.tg?.a ? 1.6 : 1, col = H.c.col, x = H.x + Math.sin(H.yaw) * .7, z = H.z + Math.cos(H.yaw) * .7, dx = Math.sin(H.yaw), dz = Math.cos(H.yaw); this.lance(H.sx ?? H.x, 1.15, H.sz ?? H.z, H.yaw, Math.hypot(H.x - H.sx, H.z - H.sz) + 5 * s, col, .28); this.flash(x, 1.2, z, 2.2 * s, 0xff9a50, .2, .785, .8); this.line(x, 1.2, z, dz * .7, .75, -dx * .7, c.set(0xffd8b0), 4 * s, .3, .2); this.line(x, 1.2, z, -dz * .7, .75, dx * .7, c.set(0xffd8b0), 4 * s, .3, .2); this.spray(x, 1.2, z, dx, .15, dz, 0xff9040, 14, 20, .4, .1, .4); this.crackle(x + dx, z + dz, 2.4 * s, 0xff8a40, 1.6); for (let i = 0; i < 9 * s; i++) { const v = rand(7, 17); this.chip(x, rand(.6, 1.8), z, dx * v + rand(-3, 3), rand(1, 6), dz * v + rand(-3, 3), rand(.5, .8), rand(.3, .45), rand(.7, 1), rand(.6, 1.4), rand(.7, 1.3)); } G.audio.sunder?.(!!H.tg?.a); } this.sun = done;
  }
  crackOpen(x, y, z) { c.set(0xff8a3a); this.flash(x, y, z, .9, 0xff7a2a, .2, .2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rand(.8); V.set(G.camera.matrixWorld.elements[0] * Math.cos(a), Math.sin(a), G.camera.matrixWorld.elements[2] * Math.cos(a)); this.line(x + V.x * .4, y + V.y * .5, z + V.z * .4, V.x, V.y, V.z, c, rand(.5, 1), .09, .32, 1); } for (let i = 0; i < 3; i++) this.chip(x, y, z, rand(-3, 3), rand(2, 5), rand(-3, 3), .9, .5, .3, .4, .7); G.audio.crack?.(x, z); }
  // Chips leave along the blow that broke the soldier. Many at once share one budget.
  shatter(x, y, z, team, vx = 0, vz = 0, sc = 1) {
    const k = ++this.sn; this.sx = x; this.sz = z; const few = 1 / (1 + (k - 1) * .22), n = Math.ceil((sc > 1.3 ? 20 : 10) * few), v = Math.hypot(vx, vz), far = 1.1 + Math.min(v, 14) * .06, side = 2.2 + v * .12;
    for (let i = 0; i < n; i++) { const f = rand(.45, 1.35) * far; this.chip(x + rand(-.3, .3) * sc, y + rand(-.7, .7) * sc, z + rand(-.3, .3) * sc, vx * f + rand(-side, side), rand(1, 6.5), vz * f + rand(-side, side), team ? .014 : .5, team ? .013 : .42, team ? .016 : .32, rand(.2, .7) * sc, rand(.8, 1.5)); }
    const T = TEAM[team], p = this.room * few; for (let i = Math.ceil(4 * p); i--;) this.dot(x, y, z, vx * .3 + rand(-3, 3), rand(0, 4), vz * .3 + rand(-3, 3), T.r, T.g, T.b, rand(.3, .55), rand(.2, .38)); if (team) { if (k < 9) { const o = this.slot(this.blots); o.l = o.t = rand(.2, .32); o.x = x; o.y = y; o.z = z; o.r = rand(1, 1.6) * sc; o.turn = rand(TAU); o.k = rand(4) | 0; } if (k < 14) { const q = v > 3 ? rand(.3, 1.1) : 0; this.splats.add(x + vx * .12 * q, z + vz * .12 * q, rand(1, 1.9) * sc, v > 3 ? Math.atan2(vx, vz) - Math.PI / 2 : rand(TAU), v > 3 ? rand(.5, .75) : 1); } }
    if (team) for (let i = 0; i < 2; i++) this.dot(x, y, z, rand(-5, 5), rand(3, 7), rand(-5, 5), .21, .79, 1, .3, 2.2, 1); this.load += .5;
  }
  // ---- shapes other files ask for
  ring(x, y, z, r, col, life = .4, vert, keep) {
    if (!vert && !keep && isRed(col)) return this.warn(x, z, r, life); const o = this.slot(this.rings); o.l = o.t = life; o.x = x; o.y = y; o.z = z; o.r = r; o.vert = vert ? 1 : keep ? 2 : 0; o.c = (o.c || new THREE.Color()).set(col); o.sd = rand(); o.red = isRed(col); if (!vert && !keep && y < .2 && r > 2.5) this.dust(x, z, r * .35, Math.min(12, r * 1.4), r * .9);
  }
  warn(x, z, r, life) { const o = this.slot(this.warns); o.l = o.t = life; o.x = x; o.z = z; o.r = r; }
  pillar(x, z, r, h, col, life = .5) { const o = this.slot(this.pillars); o.l = o.t = life; o.x = x; o.z = z; o.r = r; o.h = h; o.c = (o.c || new THREE.Color()).set(col); o.sd = rand(); }
  // White: guard it. Red: get away. Both show through the crowd.
  glint(x, y, z, red) { const H = G.hero; if (!red && H.st === 'guard' && Math.hypot(x - H.x, z - H.z) < 1.2) return this.ring(x, y, z, 1.4, 0xeaffff, .35, true); const col = red ? 0xff2a3c : 0xeaffff; this.ring(x, y, z, red ? 2.4 : 1.4, col, .35, true); this.flash(x, y, z, red ? 2.5 : 1.7, col, .34, 0, 1.3); if (red) this.flash(x, y, z, 1.6, col, .34, .785, 1.1); this.burst(x, y, z, red ? 0xff3040 : 0xd8ffff, 8, 3, .5, .35); }
  bolt(team, x, y, z, tx, tz, dmg, sp = 12) { const a = Math.atan2(tx - x, tz - z); this.bolts.push({ team, x, y, z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, l: 1.8, dmg }); }
  wave(o) { this.waves.push({ l: .6, sp: 26, r: 2.2, seen: 0, age: 0, sd: rand(), ...o }); }
  zone(o) { this.zones.push({ r: 3, l: 3, tick: 0, age: 0, sd: rand(), ...o }); }
  // Telegraphed strike from above: the ring shows where and when.
  mark(o) { this.zones.push({ r: 3, l: 1, delay: true, tick: 0, ...o }); this.warn(o.x, o.z, o.r || 3, o.l || 1); }
  // A brushstroke written in the air. path: points from PATH in stroke.js, in metres [left, up, forward] of h. See Strokes.add for the options.
  brush(h, path, o = {}) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw), y = o.ground ? 0 : h.y || 0, to = ([l, u, f]) => [h.x + c * l + s * f, y + u, h.z - s * l + c * f]; if (o.face) { const [l, u, f] = o.face; o = { ...o, face: [c * l + s * f, u, -s * l + c * f] }; } return this.strokes.add(path.map(to), o); }
  step(x, z, yaw) { this.steps.add(x, z, .3, yaw, 1.7); }
  ghost(rig, o) { this.ghosts.add(rig, o); }
  clear() { this.bolts.length = this.waves.length = this.zones.length = 0; this.hn = this.hk = this.sn = 0; for (const P of [this.rings, this.pillars, this.arcs, this.cracks, this.warns, this.stars, this.blots]) for (const o of P) o.l = 0; this.splats.clear(); this.steps.clear(); this.marks.clear(); this.strokes.clear(); this.ghosts.drop(); }
  // ---- frame
  update(dt) {
    const H = G.hero; uT.value = G.time % 600; this.load *= Math.exp(-7 * dt); this.dusty = Math.max(0, this.dusty - dt * 60); swing.s *= Math.exp(-14 * dt); let dead = false;
    for (const b of this.bolts) { b.l -= dt; b.x += b.vx * dt; b.z += b.vz * dt; const T = TEAM[b.team]; if (dt > .004) this.dot(b.x, b.y, b.z, 0, 0, 0, T.r, T.g, T.b, .5, .12); this.bLine.put(b.x, b.y, b.z, 1.3, b.vx, 0, b.vz, .3, T.r, T.g, T.b, 1.3, 0, 0, 0, 0); if (strike({ team: b.team, src: 'unit', x: b.x, y: b.y - 1, z: b.z, r: .55, h: 1.6, dmg: b.dmg, kb: 2, bolt: true })) b.l = 0; dead ||= b.l <= 0; } if (dead) this.bolts = this.bolts.filter(b => b.l > 0);
    dead = false; for (const w of this.waves) {
      w.l -= dt; w.age += dt; const s = Math.sin(w.yaw), k = Math.cos(w.yaw); w.x += s * w.sp * dt; w.z += k * w.sp * dt; w.seen -= dt; const col = w.col || 0xffb050, a = Math.min(1, w.l * 7, .4 + w.age * 8);
      if (w.seen <= 0) { w.seen = .07; this.own = w.src === 'hero'; const n = strike({ ...w, kb: w.kb || 7 }); this.own = undefined; if (w.src === 'hero') H.landed(n, false); c.set(col); for (let i = 0; i < 4; i++) { const e = rand(-1, 1); this.line(w.x + k * e * w.r, .2, w.z - s * e * w.r, k * e * 5 - s * 4, rand(3, 8), -s * e * 5 - k * 4, c, 0, .08, .3, .8, true); } this.dust(w.x, w.z, w.r * .6, 2, 1.5); if (!w.thin && (w.cut = !w.cut)) this.crackle(w.x, w.z, w.r * .75, col, 1.3, false); }
      c.set(col); const h = (.55 + w.r * .2) * (w.thin ? .5 : 1), st = w.src === 'hero' ? STYLE[H.id].k : 3, R = w.r * 1.2; this.bArc.put(w.x - s * R * .75, .75 + w.r * .1, w.z - k * R * .75, R, w.yaw, Math.sin(w.age * 9 + w.sd * 6) * .1, 1.25, w.thin ? .14 : .42, c.r, c.g, c.b, a, -1, st, w.sd < .5 ? 1 : -1, w.sd); if (!w.thin) this.bArc.put(w.x - s * R * 1.25, .6 + w.r * .1, w.z - k * R * 1.25, R * .85, w.yaw, 0, 1.1, .3, c.r, c.g, c.b, a * .4, -1, st, 1, w.sd + .5); this.bWave.put(w.x, 0, w.z, w.r * 1.15, w.yaw, h * a, w.sd, 0, c.r, c.g, c.b, a, 0, 0, 0, 0); dead ||= w.l <= 0;
    } if (dead) this.waves = this.waves.filter(w => w.l > 0);
    dead = false; let z = this.zones.length; const dim = 1 / (1 + Math.max(0, z - 2) * .07), thin = z > 9 ? 3 : z > 5 ? 5 : 9; for (const q of this.zones) {
      z--; q.l -= dt; dead ||= q.l <= 0; if (q.delay) { if (q.l <= 0) { const n = strike({ ...q, kb: 8, heavy: true }); if (q.src === 'hero') G.hero.landed(n, false); this.pillar(q.x, q.z, q.r, 9, q.col || 0xb060ff, .4); this.burst(q.x, .4, q.z, q.col || 0xb060ff, 16, 10, .6); this.crackle(q.x, q.z, q.r * .9, q.col || 0xb060ff, 1.6); G.audio.boom(.6, q.x, q.z); } continue; }
      q.tick -= dt; q.age += dt; const a = Math.min(1, q.age * 5, q.l * 1.6) * dim; c.set(q.col ?? 0xff8a20); if (z < 20) { this.bFlat.put(q.x, .05, q.z, q.r * 1.12, q.sd * TAU, 1, q.age, 0, c.r, c.g, c.b, a, q.sd * 7, 0, 0, 0); if (q.team === 1) this.bRing.put(q.x, .07, q.z, q.r, 0, .1, .3, 0, RED.r, RED.g, RED.b, .8 * a, 0, 0, 0, 0); }
      if (z < 16) for (let i = 0; i < thin; i++) { const f = i * 2.4 + q.sd * TAU, e = q.r * (i ? .28 + (i * .37 + q.sd) % .58 : .08), p = .75 + .25 * Math.sin(q.age * 7 + i * 2); this.bFire.put(q.x + Math.cos(f) * e, 0, q.z + Math.sin(f) * e, (1.05 + q.r * .24) * p * (.4 + .6 * a) * (.7 + (i * .618 + q.sd) % 1 * .7), .55 + q.r * .07, q.sd + i * .31, 0, 0, c.r, c.g, c.b, a * .85, 0, 0, 0, 0); }
      if (rand() < dt * 14 && z < 14) { const f = rand(TAU), r = rand(q.r); this.dot(q.x + Math.cos(f) * r, .2, q.z + Math.sin(f) * r, rand(-.5, .5), rand(3, 6), rand(-.5, .5), c.r, c.g, c.b, rand(.14, .3), rand(.5, .9)); }
      if (q.tick <= 0) { q.tick = .4; this.own = q.src === 'hero'; const n = strike({ ...q, kb: 1 }); this.own = undefined; if (q.src === 'hero') H.landed(n, false); }
    } if (dead) this.zones = this.zones.filter(q => q.l > 0);
    this.strokes.update(dt); this.ghosts.update(dt); this.splats.tick(dt); this.steps.tick(dt); this.marks.tick(dt); this.flush(); this.fly(dt); this.shapes(dt);
  }
  // Move and pack the small things: only live ones are written and sent to the graphics card
  fly(dt) {
    const H = G.hero, eye = G.camera.position, D = this.sd, IM = this.sh.instanceMatrix.array, IC = this.sh.instanceColor.array; let k = 0; const slow = Math.exp(-.6 * dt);
    for (let q = 0; q < NCHIP * CF; q += CF) { if (D[q + 10] <= 0) continue; D[q + 10] -= dt; D[q + 3] *= slow; D[q + 5] *= slow; D[q + 4] -= 18 * dt; D[q] += D[q + 3] * dt; D[q + 1] += D[q + 4] * dt; D[q + 2] += D[q + 5] * dt; if (D[q + 1] < .06) { D[q + 1] = .06; D[q + 4] *= -.35; D[q + 3] *= .6; D[q + 5] *= .6; D[q + 8] *= .6; } D[q + 6] += D[q + 8] * dt; Q.setFromEuler(E.set(D[q + 6], D[q + 7], D[q + 6] * .7)); const s = D[q + 9] * clamp(D[q + 10] * 3, 0, 1) * clamp((Math.hypot(D[q] - eye.x, D[q + 1] - eye.y, D[q + 2] - eye.z) - 1.5) / 4, 0, 1); M.compose(V.set(D[q], D[q + 1], D[q + 2]), Q, S.set(s * .8, s * D[q + 14], s * .8)).toArray(IM, k * 16); IC[k * 3] = D[q + 11]; IC[k * 3 + 1] = D[q + 12]; IC[k * 3 + 2] = D[q + 13]; k++; }
    this.sh.count = k; this.sh.visible = k > 0; if (k) { for (const [a, s] of [[this.sh.instanceMatrix, 16], [this.sh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * s); a.needsUpdate = true; } }
    const A = this.pg.attributes, P = A.position.array, C = A.col.array, O = A.cover.array, d = this.pd, drag = Math.exp(-3 * dt), drag2 = Math.exp(-4.5 * dt); k = 0;
    for (let q = 0; q < NPT * PF; q += PF) {
      if (d[q + 10] <= 0) continue; const l = d[q + 10] -= dt, kind = d[q + 12];
      if (kind === 1 && l < 1.75) { const dx = H.x - d[q], dy = H.y + 1 - d[q + 1], dz = H.z - d[q + 2], e = Math.hypot(dx, dy, dz); if (e < .8) { d[q + 10] = 0; continue; } const s = 24 / e, t = Math.min(1, dt * 7); d[q + 3] += (dx * s - d[q + 3]) * t; d[q + 4] += (dy * s - d[q + 4]) * t; d[q + 5] += (dz * s - d[q + 5]) * t; } else if (kind === 2) { d[q + 3] *= drag2; d[q + 4] *= drag2; d[q + 5] *= drag2; } else { d[q + 3] *= drag; d[q + 5] *= drag; d[q + 4] = d[q + 4] * drag - 4 * dt; }
      const x = d[q] += d[q + 3] * dt, y = d[q + 1] += d[q + 4] * dt, z = d[q + 2] += d[q + 5] * dt, a = Math.max(0, l / d[q + 11]), i = k * 3, j = k * 4; P[i] = x; P[i + 1] = y; P[i + 2] = z; if (kind === 2) { C[j] = d[q + 6]; C[j + 1] = d[q + 7]; C[j + 2] = d[q + 8]; C[j + 3] = d[q + 9] * (1.9 - a); O[k] = a * a * .42 + .001; } else { C[j] = d[q + 6] * a; C[j + 1] = d[q + 7] * a; C[j + 2] = d[q + 8] * a; C[j + 3] = d[q + 9]; O[k] = 0; } k++;
    }
    this.pg.setDrawRange(0, k); this.pts.visible = k > 0; if (k) for (const [a, s] of [[A.position, 3], [A.col, 4], [A.cover, 1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * s); a.needsUpdate = true; }
    const L = this.ld, B = this.bLine, ld = Math.exp(-3.5 * dt); for (let q = 0; q < NLINE * LF; q += LF) {
      if (L[q + 11] <= 0) continue; const u = (L[q + 11] -= dt) / L[q + 12]; if (u <= 0) continue; let len = L[q + 9], w = L[q + 10];
      if (L[q + 14]) { L[q + 3] *= ld; L[q + 5] *= ld; L[q + 4] = L[q + 4] * ld - 14 * dt; L[q] += L[q + 3] * dt; L[q + 1] += L[q + 4] * dt; L[q + 2] += L[q + 5] * dt; if (L[q + 1] < .04) { L[q + 1] = .04; L[q + 4] *= -.4; } len = .12 + Math.min(1.5, Math.hypot(L[q + 3], L[q + 4], L[q + 5]) * .055); w *= .4 + .6 * u; } else { len *= 1.25 - .35 * u; w *= u; }
      B.put(L[q], L[q + 1], L[q + 2], len, L[q + 3], L[q + 4], L[q + 5], w, L[q + 6], L[q + 7], L[q + 8], L[q + 13] * Math.min(1, u * 1.8), 0, 0, 0, 0);
    }
    B.done();
  }
  shapes(dt) {
    const age = o => { o.l -= dt; return 1 - Math.max(0, o.l) / o.t; };
    for (const o of this.rings) if (o.l > 0) { const u = age(o), s = o.vert === 1 ? 1 - u * .8 : .25 + .75 * Math.sqrt(u); this.bRing.put(o.x, o.y, o.z, Math.max(.01, o.r * s), o.vert ? 1 : 0, o.vert === 1 ? .1 : .34 - .16 * u, u, 0, o.c.r, o.c.g, o.c.b, (1 - u) * (o.vert ? 1 : .8), o.sd, o.red ? 1 : 0, 0, 0); }
    for (const o of this.pillars) if (o.l > 0) { const u = age(o); this.bPil.put(o.x, 0, o.z, o.r * (1 - u * .5), o.h * (.4 + u * .6), u, o.sd, 0, o.c.r, o.c.g, o.c.b, (1 - u) * .62 * Math.min(1, Math.sqrt(2.2 / o.r)), 0, 0, 0, 0); }
    for (const o of this.arcs) if (o.l > 0) { const u = age(o); this.bArc.put(o.x, o.y, o.z, o.r, o.yaw, o.tilt, o.arc, o.wide, o.c.r, o.c.g, o.c.b, o.a, u, o.k, o.dir, o.sd); }
    for (const o of this.cracks) if (o.l > 0) this.bFlat.put(o.x, .045, o.z, o.r, o.a, 0, age(o), 0, o.c.r, o.c.g, o.c.b, 1, o.sd, 0, 0, 0);
    for (const o of this.warns) if (o.l > 0) this.bWarn.put(o.x, .09, o.z, o.r, age(o), 0, 0, 0, RED.r, RED.g, RED.b, Math.min(1, o.l * 14), 0, 0, 0, 0);
    for (const o of this.blots) if (o.l > 0) { const u = age(o); this.bBlot.put(o.x, o.y, o.z, o.r * (.45 + .55 * Math.sqrt(u)), o.turn, u, o.k, 0, .02, .02, .02, 1, 0, 0, 0, 0); }
    for (const o of this.stars) if (o.l > 0) { const u = age(o); this.bStar.put(o.x, o.y, o.z, o.r * (.7 + .5 * Math.sqrt(u)) * (1 - u * u * .5), o.turn + u * .15, o.white, 0, 0, o.c.r, o.c.g, o.c.b, (1 - u) * o.a, 0, 0, 0, 0); }
    for (const B of [this.bRing, this.bPil, this.bArc, this.bFlat, this.bWarn, this.bStar, this.bWave, this.bFire, this.bBlot]) B.done();
  }
}
