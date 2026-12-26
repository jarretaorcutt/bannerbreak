// The painted look. Three rules cover the whole game: what pigment a colour becomes, how an effect turns into brushwork,
// and how the finished frame is laid on paper.
import * as THREE from 'three';
// Where the hero stands on the page (pixels, depth, height) and how much room is kept clear round them. Size 0 turns it off.
export const SEE = { at: { value: new THREE.Vector4() }, size: { value: 0 } };
export const RED = 0xc8321e;
const T = new THREE.Color(), H = { h: 0, s: 0, l: 0 };
// Every colour in the code is mixed from four pigments: ink, bare paper, tea wash and cinnabar.
// Light sources become unpainted paper. Violet, the enemy's colour, becomes the blackest ink.
export function pigment(c, glows = 0) {
  c.getHSL(H, THREE.SRGBColorSpace); const { h, s, l } = H, y = Math.min(1, c.r * .3 + c.g * .59 + c.b * .11), set = (r, g, b) => c.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
  if (s > .5 && (h < .028 || h > .93)) return set(.56, .045, .02);
  const foe = h > .66 && h < .9 && s > .12, warm = h >= .028 && h < .17 && s > .3;
  if (glows > .3) return warm ? set(.86, .56, .24) : set(.88, .84, .76);
  if (foe) return set(.012 + y * .10, .011 + y * .098, .014 + y * .11);
  const v = Math.pow(y, .82) * 1.05 + .012; if (warm) { const k = Math.min(1, (s - .3) * 1.5) * .8; return set(v * (1 + .42 * k), v * (1 - .06 * k), v * (1 - .5 * k)); }
  return set(v * 1.02, v, v * .94);
}
export const ink = (c, glows) => pigment(T.set(c), glows).clone();
// Effects were written as light. This turns the same shapes into strokes: strength becomes how much ink is down, hue picks the pigment.
export const STROKE = `
vec4 stroke(vec4 o,float dry){ float a=clamp(max(o.a,max(o.r,max(o.g,o.b)))*1.25,0.,1.); if(a<.004) return vec4(0.);
vec3 q=o.rgb/max(1e-4,max(o.r,max(o.g,o.b))); float red=smoothstep(.17,.09,q.g)*smoothstep(.5,.3,q.b)*step(.9,q.r), tea=(1.-red)*step(.9,q.r)*smoothstep(.62,.3,q.b);
vec3 p=mix(vec3(.012,.011,.014),vec3(.62,.035,.015),red); p=mix(p,vec3(.17,.075,.022),tea*.75); a=smoothstep(.06+.34*dry,.62+.2*dry,a); return vec4(p*a,a); }
`;
// Fragment shaders call their own main, then dip the result in ink
// An effect that mixes its own ink sets raw to 1.
export const dip = f => 'float raw=0.;\n' + f.replace('void main()', 'void draft()') + `\n${STROKE}void main(){ draft(); if(raw<.5) gl_FragColor=stroke(gl_FragColor,0.); }`;
// ---------------------------------------------------------------- light and dark
// Where lanterns are burning, kept as one small picture of the ground: the frame reads it to know which side of the page it is on.
export const LIT = {
  span: 260, n: 160, on: false, lamps: [], a: null, tex: null,
  start(on) { this.on = on; this.lamps.length = 0; if (!this.tex) { this.a = new Uint8Array(this.n * this.n); this.tex = new THREE.DataTexture(this.a, this.n, this.n, THREE.RedFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; } this.draw(); },
  // A lamp is { x, z, r }, r being how far its light reaches now
  draw() { const { n, span, a } = this, k = n / span; a.fill(0); for (const l of this.lamps) { if (l.r < .5) continue; const cx = (l.x / span + .5) * n - .5, cz = (l.z / span + .5) * n - .5, R = l.r * k, z1 = Math.min(n - 1, Math.floor(cz + R)), x1 = Math.min(n - 1, Math.floor(cx + R)); for (let j = Math.max(0, Math.ceil(cz - R)); j <= z1; j++) for (let i = Math.max(0, Math.ceil(cx - R)); i <= x1; i++) { const v = 255 * (1 - Math.hypot(i - cx, j - cz) / R); if (v > a[j * n + i]) a[j * n + i] = v; } } this.tex.needsUpdate = true; },
  at(x, z) { for (const l of this.lamps) if ((l.x - x) ** 2 + (l.z - z) ** 2 < l.r * l.r * .92) return true; return false; },
};
// ---------------------------------------------------------------- the finished frame
export const PAPER = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, tPaper: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.1, 900) }, t: { value: 0 }, asp: { value: 1 }, night: { value: 0 }, tLit: { value: null }, ivp: { value: new THREE.Matrix4() } },
  vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse,tDepth,tPaper; uniform vec2 px,nf; uniform float t,asp,night; uniform sampler2D tLit; uniform mat4 ivp;
float iz(vec2 p){ float d=texture2D(tDepth,p).x; return (nf.y-d*(nf.y-nf.x))/(nf.x*nf.y); } // one over distance: flat surfaces stay straight lines, so only real outlines bend
void main(){
  vec2 q=vec2(u.x*asp,u.y); vec4 n=mix(texture2D(tPaper,q*.61+.13),texture2D(tPaper,mat2(.8,.6,-.6,.8)*q*1.43),.5), g=texture2D(tPaper,q*5.3+.37);
  float boil=floor(t*6.)*.137; vec2 w=(texture2D(tPaper,q*2.6+boil).rg-.5)*px*2.2, p=u+w; // the hand is never perfectly steady
  vec3 c=texture2D(tDiffuse,p).rgb; float k=iz(p), d=1./k;
  float th=mix(1.9,.75,smoothstep(6.,70.,d))*(.55+.9*n.g); vec2 e=px*th;
  float a=iz(p+vec2(e.x,0.))+iz(p-vec2(e.x,0.))-2.*k, b=iz(p+vec2(0.,e.y))+iz(p-vec2(0.,e.y))-2.*k;
  float line=smoothstep(.012,.07,(abs(a)+abs(b))/k)*(1.-smoothstep(55.,190.,d))*smoothstep(.12,.42,n.b+.25);
  float m=max(c.r,max(c.g,c.b)), pr=step(m,c.r)*smoothstep(.86,.30,c.g/max(m,1e-3))*smoothstep(.45,.75,c.b/max(c.g,1e-3)), y=mix(dot(c,vec3(.3,.59,.11)),m*.92,pr), v=pow(clamp(y,0.,1.),.4545);
  // Washes: tones settle into a few steps, each a little darker where it dried
  float s=v*5.+(n.r-.5)*.55, f=fract(s), st=(floor(s)+smoothstep(.32,.68,f))/5.; float pool=smoothstep(.5,.3,f)*smoothstep(.12,.3,f)*(1.-v)*.10;
  v=mix(v,st,.55)-pool; v+=(g.r-.5)*.07*(1.-abs(v*2.-1.)*.4)+(g.b-.5)*.05;
  vec3 hue=c/max(m,1e-3); float sat=m>.004?(m-min(c.r,min(c.g,c.b)))/m:0., red=max(smoothstep(.34,.12,hue.g)*step(.9,hue.r)*smoothstep(.02,.12,m),pr);
  v=clamp((v-.125)*1.21,0.,1.); vec3 INK=vec3(.045,.042,.05), PAP=vec3(.968,.942,.882); vec3 o=mix(INK,PAP,clamp(v,0.,1.));
  o*=mix(vec3(1.),vec3(1.05,.93,.74),smoothstep(.25,.75,sat)*step(.9,hue.r)*(1.-red)); // tea wash
  vec3 cin=mix(vec3(.50,.07,.045),vec3(.86,.20,.12),clamp(v*1.35,0.,1.)); cin=mix(cin,PAP,smoothstep(.62,1.,n.r*.5+g.g*.5)*.35); o=mix(o,cin,red);
  if(night>0.){ // black paper and pale strokes, except where a lantern burns: there the page is itself again. Figures (alpha .5) stay as they are and gain a pale outline.
    vec4 wp=ivp*vec4(p*2.-1.,texture2D(tDepth,p).x*2.-1.,1.); vec2 xz=wp.xz/wp.w; float fig=smoothstep(.95,.6,texture2D(tDiffuse,p).a)*smoothstep(130.,100.,d);
    float glow=d>200.?0.:texture2D(tLit,xz/${LIT.span}.+.5).r; vec4 e1=texture2D(tPaper,xz*.021), e2=texture2D(tPaper,xz*.13); float lit=smoothstep(.03,.14,glow+((e1.r-.5)*.30+(e2.g-.5)*.16)*step(.004,glow));
    float w2=pow(clamp((.90-v)*1.12,0.,1.),1.25), edge=line*(1.-red*.35); vec3 PALE=vec3(.88,.87,.84), dark=mix(vec3(.105,.104,.122),PALE,w2); dark=mix(dark,cin,red); dark=mix(dark,w2>.42?vec3(.06,.058,.07):PALE,edge*.85);
    vec3 who=mix(o*vec3(.93,.95,1.),v<.36?PALE:INK,edge*.92); dark=mix(dark,who,fig);
    vec3 day=mix(o,mix(INK,o,.12),edge); day=mix(day,PAP,fig*edge*step(v,.22)*.5); day*=mix(vec3(1.),vec3(1.02,.97,.87),smoothstep(.45,.95,glow)); // lamplight is warmest near the flame
    o=mix(dark,day,lit);
  } else o=mix(o,mix(INK,o,.12),line*(1.-red*.35));
  o*=1.-(g.g-.5)*.055; vec2 z=u-.5; o*=1.-smoothstep(.42,.78,length(z*vec2(1.,.86)))*vec3(.14,.17,.22);
  gl_FragColor=vec4(o,1.);
}` };
// Tiling noise for grain, wash edges and brush wobble: r broad, g middling, b fine, all wrapping cleanly.
// Each grid corner holds a slope, not a brightness: brightnesses leave square patches in the sky.
export function paperTexture(n = 256) {
  const d = new Uint8Array(n * n * 4), lay = [4, 8, 16, 32, 64, 128].map(f => ({ f, v: Float32Array.from({ length: f * f }, () => Math.random()) })), at = (L, x, y) => { const f = L.f, a = x / n * f + f * .37, b = y / n * f + f * .61, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, s = u * u * u * (u * (u * 6 - 15) + 10), r = v * v * v * (v * (v * 6 - 15) + 10), g = (p, q) => { const t = L.v[((j + q) % f) * f + (i + p) % f] * 6.2832; return Math.cos(t) * (u - p) + Math.sin(t) * (v - q); }; return .5 + ((g(0, 0) * (1 - s) + g(1, 0) * s) * (1 - r) + (g(0, 1) * (1 - s) + g(1, 1) * s) * r); };
  const mix = [[.45, .3, .15, .07, .03, 0], [0, .1, .35, .3, .15, .1], [0, 0, .05, .2, .35, .4]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const l = lay.map(L => at(L, x, y)); for (let c = 0; c < 3; c++) d[(y * n + x) * 4 + c] = 255 * Math.min(1, Math.max(0, .5 + (mix[c].reduce((a, k, i) => a + k * l[i], 0) - .5) * [1.5, 2.3, 2.1][c])); d[(y * n + x) * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Four ink splashes in one sheet: a heavy middle, runs thrown outwards, loose drops
export function splashTexture(n = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), h = n / 2, R = (a, b) => a + Math.random() * (b - a); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff';
  const blob = (X, Y, r) => { x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, q = r * R(.86, 1.12); i ? x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q) : x.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } x.fill(); };
  for (let k = 0; k < 4; k++) {
    x.save(); x.beginPath(); x.rect(k % 2 * h, (k >> 1) * h, h, h); x.clip(); const cx = (k % 2 + .5) * h, cy = ((k >> 1) + .5) * h; for (let i = 0; i < 9; i++) { const a = R(0, 6.28), d = R(0, h * .09); blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, h * R(.07, .13)); }
    // Ink lands with a direction: long thin runs on one side, short fat ones on the other, and a scatter of loose drops beyond
    const lean = R(0, 6.28); for (let i = 0, m = 26 + k * 4; i < m; i++) { const a = (i + R(-.7, .7)) / m * 6.283, far = .5 + .5 * Math.cos(a - lean), r = Math.random(), L = h * (.12 + .30 * r * r * (.35 + .65 * far) + .05 * far), w = h * R(.006, .024) * (1.5 - r), px = -Math.sin(a), py = Math.cos(a), sx = cx + Math.cos(a) * h * .07, sy = cy + Math.sin(a) * h * .07, bend = R(-.05, .05) * h, mx = cx + Math.cos(a) * L * .6 + px * bend * .4, my = cy + Math.sin(a) * L * .6 + py * bend * .4, ex = cx + Math.cos(a) * L + px * bend, ey = cy + Math.sin(a) * L + py * bend;
      x.beginPath(); x.moveTo(sx + px * w * 3, sy + py * w * 3); x.quadraticCurveTo(mx + px * w * .5, my + py * w * .5, ex + px * w * .3, ey + py * w * .3); x.lineTo(ex - px * w * .3, ey - py * w * .3); x.quadraticCurveTo(mx - px * w * .5, my - py * w * .5, sx - px * w * 3, sy - py * w * 3); x.fill(); if (r > .35) blob(ex, ey, w * R(.45, .85)); }
    for (let i = 0; i < 34; i++) { const a = lean + (Math.random() + Math.random() - 1) * 2.6, d = h * R(.16, .455); blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, h * .003 + h * .013 * Math.pow(Math.random(), 3)); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
// Ink that lands and stays. Each fallen soldier leaves a splash that soaks in over half a minute; the oldest gives way.
// The graphics card ages them all from one clock, so a mark costs one small write when it lands and nothing after.
export class Splats {
  constructor(scene, tex, noise, n = 260, life = 18) {
    this.n = n; this.i = 0; this.life = life; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-1e3), 4); g.setAttribute('sA', this.a); g.setAttribute('sB', this.b); g.instanceCount = n; this.t = { value: 0 };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -20, uniforms: { t: this.t, L: { value: life }, uK: tex, uN: noise, uSee: SEE.at, uSeeR: SEE.size },
      vertexShader: `attribute vec4 sA,sB; uniform float t,L; varying vec2 u; varying vec3 v; void main(){ float age=(t-sB.x)/L; if(age<0.||age>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float w=sA.z*(.55+.45*min(1.,age*L*7.)),c=cos(sA.w),s=sin(sA.w); vec2 q=position.xz*vec2(1.,sB.z)*w; vec4 m=viewMatrix*vec4(sA.x+q.x*c+q.y*s,.035,sA.y+q.y*c-q.x*s,1.); u=(position.xz*.5+.5+vec2(mod(sB.y,2.),floor(sB.y*.5)))*.5; v=vec3(age,sB.w,-m.z); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D uK,uN; uniform vec4 uSee; uniform float uSeeR; varying vec2 u; varying vec3 v; void main(){ float k=texture2D(uK,u).r,n=texture2D(uN,u*3.+v.y).r,dry=smoothstep(.35,1.,v.x); float a=smoothstep(.3+.45*dry,.55+.45*dry,k*(.8+.35*n)); if(a<.01)discard; float edge=1.-smoothstep(.6,.95,k); vec3 c=mix(vec3(.016,.015,.018),vec3(.20,.19,.175),dry*.8*(1.-edge*.5)+n*.05); float ha=uSeeR>0.?1.-smoothstep(.25,1.,length((gl_FragCoord.xy-uSee.xy+vec2(0.,uSeeR*.18))/(uSeeR*.95))):0.; gl_FragColor=vec4(c,a*(1.-dry*.75)*(1.-smoothstep(45.,80.,v.z))*(1.-.62*ha)); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  add(x, z, r, dir = Math.random() * 6.283, long = 1) { const i = this.i = (this.i + 1) % this.n; this.a.setXYZW(i, x, z, r, dir); this.b.setXYZW(i, this.t.value, Math.random() * 4 | 0, long, Math.random()); for (const q of [this.a, this.b]) { q.addUpdateRange(i * 4, 4); q.needsUpdate = true; } }
  tick(dt) { this.t.value += dt; }
  clear() { this.b.array.fill(-1e3); this.b.clearUpdateRanges(); this.b.needsUpdate = true; }
}
