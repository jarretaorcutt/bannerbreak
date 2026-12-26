import * as THREE from 'three';
import { G, TAU } from './state.js';
import { Kit, facet, shade } from './rig.js';
import { ink, dip } from './ink.js';
import { scenery } from './scenery.js';
export const BASES = [
  { name: 'Lanternrest', x: 0, z: -102, r: 14, owner: 0, link: [1, 2] },
  { name: 'Inkstone Gate', x: -48, z: -56, r: 13, owner: 1, link: [0, 3, 4] },
  { name: 'Cairnwatch', x: 48, z: -52, r: 13, owner: 1, link: [0, 4, 5] },
  { name: 'Mirror Quarry', x: -74, z: 12, r: 14, owner: 1, link: [1, 6] },
  { name: 'The Broken Span', x: 0, z: -2, r: 14, owner: 1, link: [1, 2, 6] },
  { name: 'Reedwater Mill', x: 74, z: 14, r: 14, owner: 1, link: [2, 6] },
  { name: 'The Black Pavilion', x: 0, z: 88, r: 20, owner: 1, link: [3, 4, 5] },
];
export const TCOL = [0xc8321e, 0x17151a];
let seed = 77; const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const u = seed / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
// The air is bare paper, a little warmer towards the red sun over the Black Pavilion. Sky, fog and mist share it.
const AIR = `vec3 air(vec3 n){float k=max(0.,dot(normalize(n.xz+1e-5),vec2(-.33,.944))); return mix(vec3(.775,.735,.645),vec3(.86,.70,.55),pow(k,5.)*.45);}
// what far things fade into: paper, or cinnabar where the sun stands behind them
vec3 veil(vec3 n){ return mix(air(n),vec3(.65,.095,.045),smoothstep(.1015,.0975,acos(clamp(dot(n,normalize(vec3(-105.,62.,300.))),-1.,1.)))); }`;
// Fog for every built-in material: takes the air's colour and pools low over the salt
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif',
  fog_vertex: '#ifdef USE_FOG\nvFogP=mvPosition.xyz*mat3(viewMatrix);\n#endif',
  fog_pars_fragment: `#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogP;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#else\nuniform float fogNear; uniform float fogFar;\n#endif\n${AIR}\n#endif`,
  fog_fragment: `#ifdef USE_FOG
float fd=length(vFogP), fy=vFogP.y+cameraPosition.y;
#ifdef FOG_EXP2
float ff=1.-exp(-fogDensity*fogDensity*fd*fd);
#else
float ff=smoothstep(fogNear,fogFar,fd);
#endif
vec2 fw=(vFogP.xz+cameraPosition.xz)*.045; float fp=.6+.25*sin(fw.x+1.7*sin(fw.y*.8))+.15*sin(fw.y*2.3+fw.x); ff=max(ff,min(.5,(1.-smoothstep(0.,3.,fy))*smoothstep(18.,80.,fd)*fp*.55));
vec3 fq=mix(sqrt(max(gl_FragColor.rgb,0.)),sqrt(veil(vFogP/fd)),ff); gl_FragColor.rgb=fq*fq; // mixed the way the eye sees it, so near ink stays black
#endif`,
});
const C = (c, r = .9, v = .1) => ({ c, r, v }), E = (c, e = 1.6) => ({ c, e, v: .04 }), GL = (c, g = .8) => ({ c, r: .15, m: .1, g, v: .2 });
const STONE = C(0x7f7a72, .92, .12), STONE2 = C(0x5f5c5c, .95, .12), SALT = C(0xb8bab2, .95, .05), WOOD = C(0x4d3626, .9, .16), IRON = C(0x33303c, .6), DARK = C(0x2b2838, .75, .16), CLOTH = C(0xe0912c, .9, .08), CLOTH2 = C(0xd9c9a4, .9, .06), RED = C(0x9a3f20, .9, .1), LAMP = E(0xffb84a, 2), VIO = GL(0x4a2794, .6), VIO2 = GL(0x2e1a62, .35), VHOT = GL(0x3a1f78, .5), TEAL = GL(0x2f8f98, .5);
const bx = (a, b, c) => new THREE.BoxGeometry(a, b, c), cy = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s), co = (r, h, s = 5) => new THREE.ConeGeometry(r, h, s), oc = r => new THREE.OctahedronGeometry(r), dd = r => new THREE.DodecahedronGeometry(r);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// A briar of ink: thick strokes that rise out of a pool, curl over and end in a flick
const YAX = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0);
function stem(h, w, bend, curl, n = 9, m = 5) {
  const p = [], ix = [], o = new THREE.Vector3(), u = new THREE.Vector3(), nx = []; let a = 0, y = 0, z = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, r = w * Math.pow(1 - t, .8) * (1 + .35 * Math.sin(t * 9)) + .004; for (let j = 0; j < m; j++) { const q = j / m * TAU; o.set(Math.cos(q) * r, Math.sin(q) * r * -Math.sin(a), Math.sin(q) * r * Math.cos(a)); p.push(o.x, y + o.y, z + o.z); u.copy(o).normalize(); nx.push(u.x, u.y, u.z); } a = bend * t + curl * t * t * t; y += Math.cos(a) * h / n; z += Math.sin(a) * h / n; }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * m + j, B = i * m + (j + 1) % m; ix.push(A, A + m, B, B, A + m, B + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nx, 3)); g.setIndex(ix); return g;
}
function crystals(k, x, z, r, h, n = 7, a = VIO, b = VIO2) {
  k.add(cy(r * 1.05, r * 1.25, .06, 11), b, x, .03, z); for (let i = 0; i < n + 3; i++) {
    const q = i / (n + 3) * TAU + R(.7), d = i ? r * R(.1, .5) : 0, H = h * (i ? R(.4, .95) : 1.1), w = r * (i ? R(.10, .17) : .22), M = new THREE.Matrix4().makeRotationAxis(YAX, q).setPosition(x + Math.sin(q) * d, -.1, z + Math.cos(q) * d);
    k.add(stem(H, w, i ? R(.3, .9) : R(-.2, .2), R(.8, 2.6)), i % 3 === 1 ? b : a, 0, 0, 0, 0, 0, 0, 1, 1, 1, M); if (i % 2) k.add(stem(H * .3, w * .4, .9, 1.6, 5, 4), a, 0, H * R(.3, .55), H * .08, 0, R(3), 0, 1, 1, 1, M);
  }
}
function lantern(k, x, y, z, s = 1) { k.add(cy(.11 * s, .09 * s, .24 * s, 6), LAMP, x, y, z); k.add(co(.2 * s, .16 * s, 6), IRON, x, y + .2 * s, z); k.add(cy(.14 * s, .12 * s, .05 * s, 6), IRON, x, y - .14 * s, z); for (let i = 0; i < 3; i++) k.add(cy(.014 * s, .014 * s, .3 * s, 3), IRON, x + Math.sin(i * 2.1) * .13 * s, y, z + Math.cos(i * 2.1) * .13 * s); }
function lampPost(k, x, z, a, h = 2.7) { k.add(cy(.06, .09, h, 5), WOOD, x, h / 2, z, 0, R(3), R(-.05, .05)); const dx = Math.cos(a) * .5, dz = Math.sin(a) * .5; k.add(bx(.7, .07, .07), WOOD, x + dx * .55, h - .1, z + dz * .55, 0, -a); lantern(k, x + dx, h - .5, z + dz); }
// Ridge tent: two cloth slopes, open front, guy pegs
function tent(k, x, z, a, s = 1, l = CLOTH) {
  const t = new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z), p = (g, m, ...r) => k.add(g, m, ...r, ...[0, 0, 0, 0, 0, 0, 1, 1, 1].slice(r.length), t);
  for (const q of [1, -1]) { p(bx(.05, 1.75 * s, 2.2 * s), l, q * .62 * s, .74 * s, 0, 0, 0, q * .72); p(bx(.055, .3 * s, 2.22 * s), CLOTH2, q * .98 * s, .32 * s, 0, 0, 0, q * .72); p(cy(.035, .035, 1.7 * s, 4), WOOD, 0, .8 * s, q * 1.05 * s); } p(cy(.04, .04, 2.6 * s, 4), WOOD, 0, 1.42 * s, 0, Math.PI / 2); p(bx(.06, 1.05 * s, .75 * s), RED, -.32 * s, .62 * s, 1.04 * s, 0, Math.PI / 2 - .35); p(bx(1.3 * s, .8 * s, .05), C(0x3a2418), 0, .4 * s, -.85 * s);
}
function crates(k, x, z) { for (let i = 0; i < 4; i++) { const s = R(.45, .7), y = i === 3 ? .85 : s / 2, q = i * 2.1; const X = x + (i === 3 ? 0 : Math.sin(q) * .5), Z = z + (i === 3 ? 0 : Math.cos(q) * .5), r = R(2); k.add(bx(s, s, s), WOOD, X, y, Z, 0, r); k.add(bx(s * 1.04, s * .16, s * 1.04), C(0x2f231c), X, y, Z, 0, r); } k.add(cy(.26, .22, .7, 8), WOOD, x + .75, .35, z - .5); k.add(cy(.27, .27, .06, 8), IRON, x + .75, .5, z - .5); }
function wreckedBanner(k, x, z, foe) { const a = R(TAU), t = R(.12, .3), h = R(2.8, 4); const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(t, a, 0, 'YXZ')).setPosition(x, 0, z), p = (g, m, ...r) => k.add(g, m, ...r, ...[0, 0, 0, 0, 0, 0, 1, 1, 1].slice(r.length), M); p(cy(.05, .07, h, 5), WOOD, 0, h / 2, 0); p(bx(1.3, .07, .07), WOOD, .15, h - .35, 0, 0, 0, .18); const m = foe ? C(0x4a2c74, .9) : C(0xa8641e, .9); for (let i = 0; i < 4; i++) { const L = R(.7, 1.7); p(bx(.27, L, .03), i % 2 ? m : { ...m, c: shade(m.c, .72) }, -.3 + i * .29, h - .42 - L / 2 + i * .05, .03, R(-.1, .1), 0, R(-.06, .06)); } }
// Cairnwatch's eye sits on its tallest cairn: black ink for the Blot, a great lantern for the companies
function watchEye(dress, x, z) { lantern(dress[0], x, 7.6, z, 3.4); dress[1].add(oc(.95), VHOT, x, 7.6, z, 0, 0, 0, 1, 1.35, 1); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; dress[1].add(co(.2, 2.2, 4), VIO, x + Math.cos(q) * .8, 6.7, z + Math.sin(q) * .8, Math.sin(q) * .5, 0, -Math.cos(q) * .5); } }
export function buildWorld(scene) {
  const W = { obstacles: [], bases: [], watch: { x: 0, y: 7.6, z: 0 }, millStop: false };
  scene.fog = new THREE.FogExp2(0xe8dfcc, .0105);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b0a0, 1.55)); const sun = W.sun = new THREE.DirectionalLight(0xfff4e4, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -22; sc.right = sc.top = 22; sc.far = 90; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
  // Two extra lights, neither with shadows: cold moonlight from behind the enemy, and one lamp that sits in the nearest stronghold
  const moonL = new THREE.DirectionalLight(0xffffff, .5); moonL.position.set(-35, 40, 100); scene.add(moonL); const lamp = W.lamp = new THREE.PointLight(0xffe2b8, 0, 30, 1.4); lamp.position.set(0, 5, -102); scene.add(lamp);
  const sky = W.sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d; uniform float t; ${AIR}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.1+7.)*.27+ns(p*4.3+3.)*.15+ns(p*8.7)*.08;}
void main(){ vec3 n=normalize(d); float y=n.y; vec2 a=normalize(n.xz); vec3 c=air(n); c*=1.+.07*smoothstep(0.,.5,y);
// the sun: one flat disc of cinnabar, a little uneven, drier at the rim
vec3 S=normalize(vec3(-105.,62.,300.)); float ang=acos(clamp(dot(n,S),-1.,1.)), w=fb(n.xy*9.)*.006, disc=smoothstep(.1035,.0985,ang+w); vec3 red=mix(vec3(.60,.055,.022),vec3(.70,.14,.07),smoothstep(.3,.7,fb(n.xy*24.))); red*=1.-.18*smoothstep(.085,.099,ang); c=mix(c,red,disc);
// drawn-out cloud strokes
float cl=0.; for(int i=0;i<3;i++){ float f=float(i),b=.20+f*.10,th=.010+.012*ns(a*3.+f*9.); float q=fb(vec2((a.x*7.+a.y*5.)*(1.+f*.3)+t*.004,y*46.+f*8.)); cl=max(cl,smoothstep(th,0.,abs(y-b-.03*ns(a*2.4+f*3.)))*smoothstep(.45,.75,q)); } c=mix(c,vec3(.38,.36,.33),cl*.30);
// five ranges, palest first; each is darkest along its ridge and sinks into mist
for(int i=0;i<5;i++){ float f=float(i), fr=2.2+f*1.5, r=pow(fb(a*fr+f*13.7),1.7), pk=pow(max(0.,ns(a*fr*3.1+f*5.)-.35)*1.5,2.); float hgt=mix(.235,.055,f/4.)*(.30+1.75*r+.75*pk)+.012; float e=hgt-y+(ns(vec2(dot(a,vec2(31.,17.))*4.,y*90.))-.5)*.006; if(e>0.){ float brush=.55+.75*fb(vec2(dot(a,vec2(23.,41.)),y*30.-dot(a,vec2(9.,5.))*3.)); float k=exp(-e*mix(16.,34.,f/4.))*brush*(.22+.16*f)*smoothstep(0.,.004,e); c=mix(c,mix(vec3(.055,.055,.062),vec3(.17,.012,.006),disc),clamp(k,0.,.86)); c=mix(c,air(n),(1.-exp(-e*mix(9.,20.,f/4.)))*.42*(1.-disc)); } }
gl_FragColor=vec4(c,1.); }` })); sky.renderOrder = 2; /* after the solids, so hidden sky costs nothing */ sky.frustumCulled = false; scene.add(sky);
  seed = 513884631;
  // Roads between strongholds, worn into the salt; baked once into a small mask
  const RN = 256, RS = 260, road = new Uint8Array(RN * RN * 4), segs = []; BASES.forEach((b, i) => b.link.forEach(l => { if (l > i) segs.push([b.x, b.z, BASES[l].x, BASES[l].z]); }));
  for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) { const x = (i / RN - .5) * RS, z = (j / RN - .5) * RS; let d = 99; for (const [ax, az, bX, bz] of segs) { const ex = bX - ax, ez = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), w = Math.sin(u * 9 + ax) * 1.6 * Math.sin(u * Math.PI); d = Math.min(d, Math.hypot(x - ax - ex * u - w * ez / 60, z - az - ez * u + w * ex / 60)); } let y = 99; for (const b of BASES) y = Math.min(y, Math.hypot(x - b.x, z - b.z) - b.r); const o = (j * RN + i) * 4; road[o] = 255 * Math.max(0, Math.min(1, 1 - (d - 1.6) / 3)); road[o + 1] = 255 * Math.max(0, Math.min(1, 1 - y / 7)); road[o + 3] = 255; }
  const tex = new THREE.DataTexture(road, RN, RN); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; const own = BASES.map(b => new THREE.Vector4(b.x, b.z, b.r, b.owner)), gU = { tRoad: { value: tex }, uOwn: { value: own }, uT: { value: 0 }, uNight: { value: 0 } };
  // Ground: cracked salt plates with raised rims, brine in the hollows that mirrors the sky, stain around enemy ground
  const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }); gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, gU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vW; uniform sampler2D tRoad; uniform vec4 uOwn[7]; uniform float uT,uNight; float gWet,gRim,gRise; vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+1.).x,f.x),f.y);}
vec3 vor(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.,b=8.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h2(n+g),r=g+o-f;float d=dot(r,r);if(d<a){b=a;a=d;id=o.x;}else if(d<b)b=d;}return vec3(sqrt(b)-sqrt(a),id,sqrt(a));}`)
      .replace('#include <color_fragment>', `float far=length(vViewPosition), near=1.-smoothstep(25.,70.,far); float n1=ns(vW*.05),n2=ns(vW*.9),n3=ns(vW*.21+9.); vec3 v=vor(vW*.16+(n2-.5)*.16); vec4 rd=texture2D(tRoad,vW/${RS}.+.5); float worn=max(rd.r*.85,rd.g*.8)*(.75+.5*n2);
gWet=smoothstep(.56,.80,n1*.62+n3*.38+.1*(n2-.5))*(1.-smoothstep(.12,.5,worn)); float ln=(1.-smoothstep(0.,.018+.03*n2,v.x))*(1.-worn)*smoothstep(.35,.6,n3+.15*n2); gRim=0.; gRise=0.;
float dry=smoothstep(.52,.80,ns(vec2(vW.x*.16+vW.y*.05,vW.y*2.6-vW.x*.5))*.75+n3*.35)*near; vec3 salt=vec3(.80,.765,.685)*(.90+.12*n1); salt=mix(salt,salt*.66,smoothstep(.45,.95,n1*.6+n3*.5)*.55); salt*=1.-dry*.17; salt=mix(salt,vec3(.10,.10,.105),ln*.62*mix(.25,1.,near)); salt=mix(salt,vec3(.44,.365,.265)*(.85+.3*n2),min(1.,worn)*.50); salt=mix(salt,vec3(.36,.365,.36),gWet*.7);
float st=0.,al=0.; for(int i=0;i<7;i++){float d=length(vW-uOwn[i].xy)-uOwn[i].z; float k=1.-smoothstep(-9.,9.,d+(n3-.5)*13.+(n2-.5)*5.); if(uOwn[i].w>.5) st=max(st,k); else al=max(al,k);} float soak=(1.-uNight)*smoothstep(.30,.42,st+(ns(vW*.45)-.5)*.35); float ring=soak*(1.-smoothstep(.42,.62,st+(ns(vW*.45)-.5)*.35)); salt=mix(salt,vec3(.115,.112,.12)*(.7+.75*n3+.3*n2),soak*.86); salt=mix(salt,vec3(.03,.03,.034),ring*.55); salt=mix(salt,salt*vec3(1.06,1.02,.94),al*.6); diffuseColor.rgb*=salt;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.5,gWet);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hh=(smoothstep(0.,.10,v.x)-.7*smoothstep(.10,.3,v.x)+n2*.10)*(1.-gWet)*(1.-worn*.8)*(1.-smoothstep(10.,42.,far))*.03; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec3 r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2)); }`)
      .replace('#include <emissivemap_fragment>', `if(gWet>.01){ float up=normalize(vViewPosition).z; totalEmissiveRadiance+=vec3(.20,.19,.17)*gWet*(1.-up*.6); }`);
  };
  W.gU = gU; const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; ground.renderOrder = 1; scene.add(ground);
  const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: .95 }); rock.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=(instanceMatrix*vec4(position,1.)).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <color_fragment>', 'float bk=.5+.5*sin(vH*2.3+sin(vH*.9)*2.); diffuseColor.rgb=mix(vec3(.10,.098,.10),vec3(.30,.29,.27),bk); diffuseColor.rgb=mix(vec3(.55,.52,.46),diffuseColor.rgb,smoothstep(.0,.8,vH));').replace('#include <normal_fragment_maps>', 'if(vH>.6){float up=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.57,.50),smoothstep(.45,.95,up)*.8);}'); };
  const prop = facet(0xa463ff, 0x141a26, { roughness: .9, side: THREE.FrontSide }, 1.1), solid = (kit, p = scene, shadow = true) => { if (kit.empty) return null; const q = new THREE.Mesh(kit.geometry(), prop); q.castShadow = shadow; q.receiveShadow = true; p.add(q); return q; };
  const clear = (x, z, r) => BASES.every(b => Math.hypot(b.x - x, b.z - z) > b.r + r + 5) && Math.abs(x) + Math.abs(z + 102) > 20;
  // Instanced scenery keeps draw calls low
  const place = (geo, mat, list, shadow = true) => { const I = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((l, i) => { o.position.set(l.x, l.y, l.z); o.rotation.set(l.rx || 0, l.ry || 0, l.rz || 0); o.scale.set(l.sx, l.sy, l.sz); o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.castShadow = shadow; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); };
  const rocks = [], wreck = new Kit(); W.land = scenery(scene, W, BASES);
  for (let i = 0; i < 130; i++) { const x = R(-120, 120), z = R(-120, 120), s = R(.1, .34); rocks.push({ x, y: 0, z, ry: R(6), sx: s, sy: s * .7, sz: s }); }
  place(new THREE.DodecahedronGeometry(1), rock, rocks);
  // Old battle: torn banners, broken shafts and dropped shields between the roads
  for (let i = 0, n = 0; i < 200 && n < 26; i++) { const x = R(-95, 95), z = R(-90, 66); if (!clear(x, z, 1) || W.obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 4)) continue; n++; if (n % 2) { wreckedBanner(wreck, x, z, n % 4 === 1); W.obstacles.push({ x, z, r: .3 }); } for (let k = 0; k < 4; k++) { const a = R(TAU), d = R(.8, 2.6), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (k % 2) wreck.add(cy(.025, .03, R(1, 1.7), 4), WOOD, X, .05, Z, 1.52, 0, R(6)); else wreck.add(cy(.34, .36, .06, 6), k ? C(0xa8641e) : C(0x3d2a62, .4), X, .05, Z, R(-.12, .12), R(6), R(-.12, .12)); } }
  solid(wreck);
  // A stronghold is neutral stone plus two dressings, one per army; only the owner's is shown
  const camp = (k, b, nave, sites, walls, gates) => {
    for (const s of sites) { const [x, z, a, i] = s; if (i % 2) { crates(k, x, z); lampPost(k, x - .55, z + .55, a + Math.PI); } else tent(k, x, z, Math.PI / 2 - a + Math.PI, 1.02, i % 4 ? RED : CLOTH); }
    walls.forEach(([x, z, a, h, w], i) => { const cx = Math.cos(a), cz = Math.sin(a), ry = Math.PI / 2 - a; if (i % 2 === 0) { k.add(bx(w * .42, Math.min(2, h * .72), .06), i % 4 ? CLOTH : RED, x - cx * .74, h * .6, z - cz * .74, 0, ry); k.add(bx(w * .42, .16, .08), CLOTH2, x - cx * .76, h * .6 - Math.min(2, h * .72) * .42, z - cz * .76, 0, ry); } else lantern(k, x - cx * .2, h + .42, z - cz * .2, 1.25); });
    for (const g of gates) { lantern(k, g[0], 4.3, g[1], 2); k.add(bx(.08, 1.9, .75), CLOTH, g[0] - Math.cos(g[2]) * .32, 2.6, g[1] - Math.sin(g[2]) * .32, 0, -g[2]); }
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .6; k.add(cy(.05, .05, .5, 4), WOOD, Math.cos(q) * 1.5, .62, Math.sin(q) * 1.5); lantern(k, Math.cos(q) * 1.5, .98, Math.sin(q) * 1.5, 1.1); }
  };
  const growth = (k, b, nave, sites, walls, gates) => {
    for (const [x, z] of sites) crystals(k, x, z, 1.35, R(2.6, 4.4), 8);
    walls.forEach(([x, z, a, h, w], i) => { if (nave) { if (i % 2) crystals(k, x, z, 1.3, h * .5, 5); return; } const u = R(-1, 1) * w * .28, X = x - Math.sin(a) * u, Z = z + Math.cos(a) * u; if (i % 3 !== 1) crystals(k, X, Z, .95, h * R(1.15, 1.7), 6); });
    for (const g of gates) { k.add(stem(3.2, .3, .5, 3.4, 12, 6), VHOT, g[0], 4.4, g[1], 0, g[0]); for (let i = 0; i < 4; i++) { const q = i * 1.57; k.add(co(.13, 1.5, 4), VIO, g[0] + Math.sin(q) * .32, 4.6, g[1] + Math.cos(q) * .32, Math.cos(q) * .35, 0, -Math.sin(q) * .35); } }
    for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; k.add(co(.24, R(.9, 1.7), 4), i % 2 ? VIO : VIO2, Math.cos(q) * .85, .9, Math.sin(q) * .85, Math.sin(q) * .5, 0, -Math.cos(q) * .5); }
  };
  BASES.forEach((b, id) => {
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); scene.add(g); const mat = new THREE.MeshStandardMaterial({ color: TCOL[b.owner], emissive: TCOL[b.owner], emissiveIntensity: .25, side: THREE.DoubleSide, roughness: 1 }), nave = id === 6, K = new Kit(), walls = [], posts = [], sites = [];
    const gates = b.link.map(l => Math.atan2(BASES[l].z - b.z, BASES[l].x - b.x)), n = nave ? 26 : 18, off = a => Math.min(...gates.map(q => Math.abs(wrap(a - q)))); for (let i = 0; i < n; i++) {
      const a = i / n * TAU; if (off(a) < (nave ? .3 : .42)) continue; const x = Math.cos(a) * b.r, z = Math.sin(a) * b.r, breach = id === 0 && Math.abs(a - Math.PI / 2) < .2, h = nave ? R(6, 11) : R(1.7, 3.1) * (breach ? .2 : 1), w = b.r * .3, cx = Math.cos(a), cz = Math.sin(a), ry = Math.PI / 2 - a; if (!breach) walls.push([x, z, a, h, w]); W.obstacles.push({ x: b.x + x, z: b.z + z, r: nave ? 1.6 : 1.9 });
      if (nave) { // ribbed piers, each a bundle of dead pipes bowed inward
        K.add(cy(1.35, 1.6, 1.1, 6), DARK, x, .5, z, 0, a); K.add(cy(.55, 1.05, h, 6), DARK, x, h / 2, z, -cz * .06, a, cx * .06); for (let j = -1; j < 2; j++) { const X = x - Math.sin(a) * j * .75, Z = z + Math.cos(a) * j * .75, H = h * (j ? .72 : 1.12); K.add(cy(.26, .34, H, 6), j ? IRON : C(0x40365c, .5), X - cx * .5, H / 2, Z - cz * .5); K.add(cy(.36, .3, .3, 6), C(0x7d6a3e, .5), X - cx * .5, H, Z - cz * .5); } K.add(co(.55, 2.4, 6), DARK, x + cx * .1, h + 1.1, z + cz * .1, -cz * .18, a, cx * .18);
      } else {
        const tx = -Math.sin(a), tz = Math.cos(a), P = (geo, m, u, y, o, rz = 0) => K.add(geo, m, x + tx * u + cx * o, y, z + tz * u + cz * o, 0, ry, rz); P(bx(w * 1.02, breach ? .4 : .55, 1.6), STONE2, 0, breach ? .12 : .27, 0); P(bx(w * .98, breach ? .4 : h - .4, 1.1), STONE, 0, breach ? .2 : h / 2 + .1, 0, R(-.02, .02)); for (const s of [1, -1]) { P(bx(.55, h * .92, 1.42), STONE2, s * w * .42, h * .46, 0); }
        for (let j = 0; j < 3; j++) if (R() > .28 && !breach) P(bx(w * .22, R(.35, .75), .95), j % 2 ? STONE : STONE2, (j - 1) * w * .31, h + .12, 0, R(-.12, .12)); if (!breach) for (let j = 0; j < 4; j++) P(bx(R(.5, .95), R(.22, .36), .1), C(R() < .5 ? 0x8d867c : 0x66625f), R(-1.5, 1.5), R(.8, h - .3), R() < .5 ? .54 : -.54); P(co(1.5, .7, 5), SALT, R(-.8, .8), .1, 1); P(dd(.42), STONE2, R(-1.6, 1.6), .2, -.95);
      }
    }
    K.add(cy(2.2, 2.6, .5, 8), STONE, 0, .2, 0); K.add(cy(1.25, 1.55, .5, 8), STONE2, 0, .55, 0, 0, .3); K.add(cy(.09, .15, 9, 6), WOOD, 0, 4.6, 0); K.add(cy(.17, .17, .22, 6), IRON, 0, 8.75, 0); K.add(bx(.1, .1, 2.9), WOOD, 1.3, 8.65, 0, 0, Math.PI / 2); K.add(cy(.3, .5, .7, 6), WOOD, 0, 1.05, 0); K.add(cy(.36, .36, .1, 6), IRON, 0, 1.3, 0);
    const fg = new THREE.PlaneGeometry(2.6, 4, 6, 6).translate(1.35, 0, 0), flag = new THREE.Mesh(fg, mat); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -1.9) p.setY(i, p.getY(i) + Math.abs(Math.abs(p.getX(i) - 1.35) - .65) * 1.1 - .5); } flag.position.set(0, 6.6, 0); flag.castShadow = true; const beacon = new THREE.Mesh(oc(.5), mat); beacon.position.set(0, 9.4, 0); beacon.scale.set(.8, 1.3, .8); g.add(flag, beacon); W.obstacles.push({ x: b.x, z: b.z, r: 1.3 });
    for (const q of gates) for (const s of [-1, 1]) { const a = q + s * (nave ? .34 : .46), x = Math.cos(a) * b.r, z = Math.sin(a) * b.r; posts.push([x, z, a]); K.add(cy(.13, .22, 5, 6), nave ? DARK : WOOD, x, 2.5, z); K.add(cy(.34, .44, .6, 6), STONE2, x, .3, z); K.add(cy(.2, .2, .14, 6), IRON, x, 3.4, z); K.add(cy(.28, .17, .2, 6), IRON, x, 3.85, z); W.obstacles.push({ x: b.x + x, z: b.z + z, r: .42 }); }
    // Dressing sites sit inside the wall, well clear of every gate
    for (let i = 0, c = 0; i < 72 && c < (nave ? 5 : 4); i++) { const a = i / 72 * TAU + .1; if (off(a) < (nave ? .5 : .78) || sites.some(s => Math.abs(wrap(s[2] - a)) < .62)) continue; const d = b.r - 3.3, x = Math.cos(a) * d, z = Math.sin(a) * d; sites.push([x, z, a, c++]); W.obstacles.push({ x: b.x + x, z: b.z + z, r: 1.35 }); }
    // Landmarks stand behind the wall on the side furthest from any gate
    let la = 0, lb = -1; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; if (off(a) > lb) { lb = off(a); la = a; } } const at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d], block = (x, z, r) => W.obstacles.push({ x: b.x + x, z: b.z + z, r }), [lx, lz] = at(la, b.r + 3.6), M = new THREE.Matrix4().makeRotationY(Math.PI / 2 - la).setPosition(lx, 0, lz), L = (geo, m, ...r) => K.add(geo, m, ...r, ...[0, 0, 0, 0, 0, 0, 1, 1, 1].slice(r.length), M), cross = (u, r) => block(lx - Math.sin(la) * u, lz + Math.cos(la) * u, r);
    if (id === 0) { for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) L(cy(.13, .2, 8, 5), WOOD, i * 1.15, 4, j * 1.15, j * -.08, 0, i * .08); for (const y of [2.2, 4.6]) for (let i = 0; i < 4; i++) L(bx(2.4, .12, .12), WOOD, Math.sin(i * 1.57) * 1.05, y, Math.cos(i * 1.57) * 1.05, 0, i * 1.57, i % 2 ? .5 : -.5); L(bx(2.9, .22, 2.9), WOOD, 0, 7.6, 0); L(cy(.8, .65, 1.8, 6), LAMP, 0, 8.9, 0); for (let i = 0; i < 6; i++) L(cy(.05, .05, 2, 4), IRON, Math.sin(i * 1.047) * .9, 8.9, Math.cos(i * 1.047) * .9); L(co(1.7, 1.4, 6), RED, 0, 10.5, 0); L(cy(1, .9, .2, 6), IRON, 0, 7.9, 0); block(lx, lz, 1.9); }
    else if (id === 1) { for (const s of [1, -1]) { L(bx(1.9, s > 0 ? 9.5 : 6.6, 1.9), STONE, s * 3.4, s > 0 ? 4.7 : 3.3, 0); L(bx(2.4, 1, 2.4), STONE2, s * 3.4, .5, 0); L(bx(2.3, .5, 2.3), STONE2, s * 3.4, s > 0 ? 8.2 : 5.9, 0); cross(s * 3.4, 1.5); } for (let i = 0; i < 4; i++) { const a = .1 + i * .3; L(bx(1.25, 1.3, 1.7), i % 2 ? STONE : STONE2, Math.cos(a) * 3.3, 8.4 + Math.sin(a) * 2.6, 0, 0, 0, a); } L(bx(1.5, 1.2, 1.5), STONE2, -.6, .5, .6, .2, .5, .4); cross(-.6, 1.1); }
    else if (id === 2) { for (const [u, s] of [[0, 1.25], [3.3, .85], [-3, .7]]) { let y = 0; for (let i = 0; i < 6; i++) { const r = (1.5 - i * .2) * s; L(cy(r * .92, r, r * .72, 7), i % 2 ? STONE : STONE2, R(-.14, .14), 0, 0); const q = K; y += r * .36; L(dd(r), i % 2 ? STONE : STONE2, u + R(-.12, .12), y, R(-.12, .12), R(1), R(3), 0, 1, .5, 1); y += r * .42; } L(cy(.05, .05, 2.4, 4), WOOD, u, y + .9, 0); L(bx(.7, .4, .03), CLOTH2, u + .38, y + 1.8, 0, 0, 0, -.1); cross(u, 1.6 * s); } }
    else if (id === 3) { for (const [u, h, t, r] of [[0, 9, .16, 0], [2.5, 6.4, -.2, .4], [-2.6, 7.4, .1, -.35], [4.4, 3.6, .3, .2]]) { L(bx(1.9, h, .34), GL(0x4a7f98, .28), u, h * .47, 0, t, r, u * .02); L(bx(2.1, .7, .8), STONE2, u, .25, 0, 0, r); L(bx(1.7, h * .9, .03), E(0x9fc8dd, .3), u, h * .47, -.21, t, r, u * .02); cross(u, 1.15); } }
    else if (id === 4) { for (const u of [-5.2, 0, 5.2]) { const h = u ? 7.5 : 9; L(bx(2, h, 2.3), STONE, u, h / 2, 0); L(bx(2.6, 1.3, 2.9), STONE2, u, .6, 0); L(bx(2.5, .5, 2.7), STONE2, u, h, 0); cross(u, 1.6); } for (let i = 0; i < 5; i++) { L(bx(1.3, .9, 2.3), i % 2 ? STONE : STONE2, .9 + i * .82, 9.3 + Math.sin(i / 5 * 3.1) * .7 - i * .22, 0, 0, 0, .3 - i * .14); if (i < 3) L(bx(1.3, .9, 2.3), i % 2 ? STONE : STONE2, -.9 - i * .8, 9.4 - i * .15, 0, 0, 0, -.2 + i * .05); } for (const s of [1, -1]) L(bx(3.8, .6, .22), STONE2, 2.4, 10.4, s * 1.1, 0, 0, -.12); }
    else if (id === 5) { L(cy(1.5, 2.3, 8.4, 8), STONE, 0, 4.2, 0); L(cy(1.62, 1.72, .4, 8), STONE2, 0, 6.6, 0); L(cy(2.35, 2.5, .8, 8), STONE2, 0, .4, 0); L(co(2, 2.2, 8), WOOD, 0, 9.4, 0, .1); L(bx(1, 1.9, .3), C(0x1a1620), 0, 1, -2.1); L(bx(.5, .7, .2), VHOT, 0, 5.4, -1.86, -.1); block(lx, lz, 2.5); const s = new Kit(); s.add(cy(.28, .28, .9, 6), IRON, 0, 0, .2, 1.57); for (let i = 0; i < 4; i++) { const q = i * 1.57, m = new THREE.Matrix4().makeRotationZ(q); s.add(bx(.16, 5, .12), WOOD, 0, 2.6, 0, 0, 0, 0, 1, 1, 1, m); for (let j = 0; j < 7; j++) if (R() > .2) s.add(bx(R(.7, 1.05), .08, .06), WOOD, .45, 1.2 + j * .58, 0, 0, 0, 0, 1, 1, 1, m); if (i !== 2) s.add(bx(.85, R(1.4, 2.8), .03), C(0x8c7d68), .5, 2.7, .03, 0, 0, 0, 1, 1, 1, m); } const sails = W.sails = solid(s, g); const [sx, sz] = at(la, b.r + 1.1); sails.position.set(sx, 7.4, sz); sails.rotation.y = Math.PI / 2 - la + Math.PI; }
    else { for (let i = 0; i < 9; i++) { const u = i - 4, a = Math.PI / 2 + u * .2, [x, z] = at(a, b.r + 5), h = 30 - Math.abs(u) * 3.4 + (i % 2) * 2; K.add(cy(.75, 1.05, h, 8), i % 2 ? DARK : C(0x3a3054, .5), x, h / 2, z); K.add(cy(1.05, .8, 1, 8), C(0x7d6a3e, .5), x, h, z); K.add(cy(1.12, 1.12, .4, 8), C(0x7d6a3e, .5), x, h * .3, z); K.add(bx(.7, 1.6, .2), VHOT, x - Math.cos(a) * .98, 3, z - Math.sin(a) * .98, 0, Math.PI / 2 - a); K.add(co(.5, 2.6, 5), VHOT, x, h + 1.4, z); block(x, z, 1.15); } }
    if (id === 2) { W.watch.x = b.x + lx; W.watch.z = b.z + lz; } solid(K, g); const dress = [new Kit(), new Kit()]; camp(dress[0], b, nave, sites, walls, posts); growth(dress[1], b, nave, sites, walls, posts); const look = (id === 2 && watchEye(dress, lx, lz), dress).map((k, i) => { const q = solid(k, g); q.visible = i === b.owner; return q; });
    const disc = new THREE.Mesh(new THREE.RingGeometry(b.r - .5, b.r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: TCOL[b.owner], transparent: true, opacity: .55, depthWrite: false })); disc.position.y = .06; g.add(disc);
    W.bases.push({ flag, beacon, disc, mat, look });
  });
  const b = BASES[6]; W.barrier = new THREE.Mesh(new THREE.CylinderGeometry(b.r + 4, b.r + 4, 16, 48, 1, true), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float t,k; void main(){float r=abs(sin(u.x*95.+sin(u.y*7.+t*.7)*1.6+sin(u.x*37.)*2.)),l=smoothstep(.80,.97,r+(1.-u.y)*.10); gl_FragColor=vec4(vec3(.012,.011,.014),clamp((l*.85+.16)*pow(1.-u.y,.7)*k,0.,.92));}' })); W.barrier.position.set(b.x, 8, b.z); scene.add(W.barrier);
  // Drifting air: soft haze banks hugging the ground and wind-blown salt, both wrapped around the camera in the vertex shader
  const drift = (n, span) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([R(span), R(), R(span), R()], i * 4); return a; }, dU = { t: { value: 0 } };
  { const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('s', new THREE.InstancedBufferAttribute(drift(30, 110), 4)); g.instanceCount = 30; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: dU, vertexShader: `attribute vec4 s; uniform float t; varying vec2 u; varying float a; varying vec3 w; void main(){u=uv; vec2 p=mod(s.xz+vec2(t*(.8+s.w),t*.3)-cameraPosition.xz,110.)-55.; float d=length(p); vec2 sz=vec2(17.+12.*s.y,1.7+1.5*s.w); vec3 c=vec3(p.x+cameraPosition.x,sz.y*.42,p.y+cameraPosition.z); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); c+=r*position.x*sz.x+vec3(0.,1.,0.)*position.y*sz.y; a=smoothstep(9.,24.,d)*(1.-smoothstep(40.,55.,d)); w=vec3(p.x,0.,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); }`, fragmentShader: `varying vec2 u; varying float a; varying vec3 w; uniform float t; ${AIR} void main(){vec2 q=u*2.-1.; float f=(1.-q.x*q.x)*pow(max(0.,1.-abs(q.y)),1.4); f*=.65+.35*sin(u.x*9.+t*.4+w.x*.1+3.*sin(u.y*2.)); gl_FragColor=vec4(air(normalize(w))*1.06,f*a*.62);}` })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
  { const n = 260, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(drift(n, 36), 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: dU, vertexShader: `attribute vec4 s; uniform float t; varying float a; void main(){vec3 p=vec3(s.x+t*(2.+2.*s.w),s.y*7.+sin(t*.7+s.w*40.)*.5,s.z+t*.8); p.xz=mod(p.xz-cameraPosition.xz,36.)-18.+cameraPosition.xz; vec4 m=viewMatrix*vec4(p,1.); a=smoothstep(1.5,5.,-m.z)*(1.-smoothstep(12.,19.,-m.z))*(.35+.65*s.w); gl_PointSize=clamp(26./-m.z,1.,5.); gl_Position=projectionMatrix*m; }`, fragmentShader: 'varying float a; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.05,.05,.055,a*.55*(1.-smoothstep(.3,.5,d)));}' })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); }
  W.setOwner = (i, o) => { const v = W.bases[i]; v.mat.color.set(TCOL[o]); v.mat.emissive.set(TCOL[o]); v.disc.material.color.set(TCOL[o]); v.look.forEach((q, k) => { q.visible = k === o; }); own[i].w = o; };
  const want = new THREE.Color(); let lit = 0, spin = .16;
  W.update = dt => {
    const t = G.time; sky.material.uniforms.t.value = W.barrier.material.uniforms.t.value = gU.uT.value = dU.t.value = t; sky.position.copy(G.camera.position); const h = G.hero; sun.position.set(h.x + 18, 34, h.z - 24); sun.target.position.set(h.x, 0, h.z);
    for (const v of W.bases) { const p = v.flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.8 - t * 5 + p.getY(i) * .4) * .16 * p.getX(i)); p.needsUpdate = true; v.beacon.rotation.y = t; }
    let n = 0, nd = 1e9; BASES.forEach((q, i) => { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < nd) { nd = d; n = i; } }); if (n !== lit) { lit = n; lamp.intensity = 0; } const lk = 3 / Math.max(3, nd); lamp.position.set(BASES[n].x + (h.x - BASES[n].x) * lk, 5.5, BASES[n].z + (h.z - BASES[n].z) * lk); lamp.intensity += ((own[n].w ? 0 : 7) * (.94 + .06 * Math.sin(t * 9) * Math.sin(t * 5.3)) - lamp.intensity) * Math.min(1, dt * 3);
    spin += ((W.millStop ? 0 : own[5].w ? .16 : .5) - spin) * Math.min(1, dt); if (W.sails) W.sails.rotation.z += spin * dt; const F = G.field; F?.draw(); W.barrier.visible = !!(G.game && (G.game.locked || F?.sealed)); W.barrier.material.uniforms.k.value = F?.sealed ? .35 + .65 * Math.max(0, F.ward / F.wardMax) + .25 * Math.sin(t * 9) : 1;
    sun.intensity = 2 + G.morale * .006; // the light warms as the battle turns your way
  };
  return W;
}
export function collide(a, r) { for (const o of G.world.obstacles) { const dx = a.x - o.x, dz = a.z - o.z, q = o.r + r, d2 = dx * dx + dz * dz; if (d2 < q * q && d2 > 1e-5) { const d = Math.sqrt(d2); a.x = o.x + dx / d * q; a.z = o.z + dz / d * q; } } a.x = Math.max(-118, Math.min(118, a.x)); a.z = Math.max(-122, Math.min(122, a.z)); }
