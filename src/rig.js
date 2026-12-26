import { smoothNormals } from './state.js';
// Articulated figure: joints, pose clips and procedural bodies. Forward is +Z, the right hand is at -X.
import * as THREE from 'three';
import { pigment, ink, SEE } from './ink.js';
export const JN = ['hips', 'spine', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
// Joints only a hero's body has (see body.js). In a pose they add to what the body works out for itself. st stretches the figure, or squashes it below 0.
export const EX = ['chest', 'neck', 'clavL', 'clavR', 'footL', 'footR'];
export const N = JN.length * 3, HY = N, SP = N + 1, XT = N + 2, ST = XT + EX.length * 3, LEN = ST + 1;
const STANCE = { hips: [0, 0, 0], spine: [.12, -.15, 0], head: [-.05, .15, 0], armL: [-.5, .35, .2], foreL: [-1, 0, 0], handL: [-.2, 0, 0], armR: [-.35, -.3, -.2], foreR: [-.9, 0, 0], handR: [-.3, 0, 0], legL: [-.32, .1, .08], shinL: [.38, 0, 0], legR: [.18, -.15, -.08], shinR: [.35, 0, 0], y: -.06, spin: 0 };
export const P = (o = {}) => { const s = { ...STANCE, ...o }, a = new Float32Array(LEN); JN.forEach((n, i) => a.set(s[n], i * 3)); a[HY] = s.y; a[SP] = s.spin; EX.forEach((n, i) => { if (s[n]) a.set(s[n], XT + i * 3); }); a[ST] = s.st || 0; return a; };
const C = (...k) => k.map(([t, o]) => ({ t, p: P(o) }));
export const mirror = clip => clip.map(({ t, p }) => {
  const q = new Float32Array(p);
  JN.forEach((n, i) => { const m = n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n, j = JN.indexOf(m); q[i * 3] = p[j * 3]; q[i * 3 + 1] = -p[j * 3 + 1]; q[i * 3 + 2] = -p[j * 3 + 2]; });
  EX.forEach((n, i) => { const m = n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n, j = XT + EX.indexOf(m) * 3; q[XT + i * 3] = p[j]; q[XT + i * 3 + 1] = -p[j + 1]; q[XT + i * 3 + 2] = -p[j + 2]; });
  q[SP] = -p[SP]; return { t, p: q };
});
const lungeL = { legL: [-.95, 0, .05], shinL: [.75, 0, 0], legR: [.65, 0, -.08], shinR: [.25, 0, 0], y: -.2 };
const lungeR = { legR: [-.95, 0, -.05], shinR: [.75, 0, 0], legL: [.65, 0, .08], shinL: [.25, 0, 0], y: -.2 };
const wR = { spine: [.05, -.9, 0], armR: [-1.6, -1.3, 0], foreR: [-.7, 0, 0], handR: [-.1, 0, 0] };
const sR = { spine: [.25, .85, 0], armR: [-1.4, .95, 0], foreR: [-.1, 0, 0], handR: [-.05, 0, 0] };
export const CL = {
  slashR: C([0, wR], [.3, wR], [.52, { ...sR, ...lungeL }], [.75, { ...sR, ...lungeL }], [1, {}]),
  back: C([0, { ...sR }], [.3, { ...sR, armR: [-1.6, 1.2, 0], foreR: [-1.1, 0, 0] }], [.52, { ...wR, foreR: [-.05, 0, 0], ...lungeR }], [.75, { ...wR, ...lungeR }], [1, {}]),
  cross: C([0, {}], [.3, { spine: [-.15, 0, 0], armR: [-1.9, -1.2, 0], armL: [-1.9, 1.2, 0], foreR: [-.6, 0, 0], foreL: [-.6, 0, 0] }], [.52, { spine: [.5, 0, 0], armR: [-1, .9, 0], armL: [-1, -.9, 0], foreR: [-.1, 0, 0], foreL: [-.1, 0, 0], ...lungeL }], [.75, { spine: [.5, 0, 0], armR: [-.9, .9, 0], armL: [-.9, -.9, 0], ...lungeL }], [1, {}]),
  overhead: C([0, {}], [.36, { spine: [-.4, -.1, 0], armR: [-3, -.1, 0], armL: [-2.8, .2, 0], foreR: [-.6, 0, 0], foreL: [-.8, 0, 0], y: .05 }], [.54, { spine: [.75, 0, 0], armR: [-.8, .1, 0], armL: [-.8, -.1, 0], foreR: [-.1, 0, 0], foreL: [-.3, 0, 0], ...lungeR }], [.8, { spine: [.7, 0, 0], armR: [-.75, .1, 0], armL: [-.75, -.1, 0], ...lungeR }], [1, {}]),
  upper: C([0, {}], [.28, { spine: [.6, -.4, 0], armR: [.5, -.4, 0], armL: [.2, .3, 0], foreR: [-.2, 0, 0], y: -.32, legL: [-1, 0, .1], shinL: [1.2, 0, 0], legR: [-.5, 0, -.1], shinR: [1.2, 0, 0] }], [.5, { spine: [-.35, .3, 0], armR: [-2.9, .1, 0], armL: [-2.2, .1, 0], foreR: [-.05, 0, 0], y: .12 }], [.75, { spine: [-.3, .3, 0], armR: [-2.9, .1, 0], armL: [-2, .1, 0], y: .05 }], [1, {}]),
  thrust: C([0, {}], [.3, { spine: [.1, -.7, 0], armR: [-1.1, -.5, 0], foreR: [-2, 0, 0], handR: [1.4, 0, 0] }], [.45, { spine: [.45, .5, 0], armR: [-1.55, .1, 0], foreR: [0, 0, 0], handR: [0, 0, 0], armL: [.6, .3, 0], ...lungeR }], [.75, { spine: [.45, .5, 0], armR: [-1.55, .1, 0], foreR: [0, 0, 0], handR: [0, 0, 0], armL: [.6, .3, 0], ...lungeR }], [1, {}]),
  spin: C([0, { armR: [-1.4, -1, 0], armL: [-1.4, 1, 0], y: -.15 }], [.2, { armR: [-1.5, -1.45, 0], armL: [-1.5, 1.45, 0], foreR: [0, 0, 0], foreL: [0, 0, 0], handR: [0, 0, 0], handL: [0, 0, 0], y: -.2, spin: -.4 }], [.75, { armR: [-1.5, -1.45, 0], armL: [-1.5, 1.45, 0], foreR: [0, 0, 0], foreL: [0, 0, 0], handR: [0, 0, 0], handL: [0, 0, 0], y: -.2, spin: Math.PI * 2 }], [1, { spin: Math.PI * 2 }]),
  slam: C([0, {}], [.3, { spine: [-.5, 0, 0], armR: [-3.1, 0, 0], armL: [-3.1, 0, 0], foreR: [-.4, 0, 0], foreL: [-.4, 0, 0], legL: [-1.2, 0, 0], shinL: [1.6, 0, 0], legR: [-.6, 0, 0], shinR: [1.5, 0, 0], y: .1 }], [.5, { spine: [.9, 0, 0], armR: [-.6, 0, 0], armL: [-.6, 0, 0], foreR: [0, 0, 0], foreL: [0, 0, 0], legL: [-1.5, 0, .2], shinL: [1.9, 0, 0], legR: [.1, 0, -.2], shinR: [1.5, 0, 0], y: -.42 }], [.8, { spine: [.8, 0, 0], armR: [-.6, 0, 0], armL: [-.6, 0, 0], legL: [-1.5, 0, .2], shinL: [1.9, 0, 0], legR: [.1, 0, -.2], shinR: [1.5, 0, 0], y: -.4 }], [1, {}]),
  cast: C([0, {}], [.4, { spine: [-.3, 0, 0], head: [-.4, 0, 0], armR: [-2.7, -.6, 0], armL: [-2.7, .6, 0], foreR: [-.2, 0, 0], foreL: [-.2, 0, 0] }], [.6, { spine: [.4, 0, 0], armR: [-1.4, -.4, 0], armL: [-1.4, .4, 0], foreR: [0, 0, 0], foreL: [0, 0, 0], ...lungeL }], [1, {}]),
  guard: C([0, { spine: [.15, 0, 0], armR: [-1.35, .5, 0], foreR: [-1.1, 0, 0], handR: [-1, 0, 0], armL: [-1.35, -.5, 0], foreL: [-1.1, 0, 0], handL: [-1, 0, 0], y: -.14, legL: [-.5, 0, .1], shinL: [.6, 0, 0] }]),
  charge: C([0, { spine: [.2, -.9, 0], armR: [-.4, -1.2, 0], foreR: [-.6, 0, 0], armL: [-1, -.2, 0], y: -.25, legL: [-.9, 0, .1], shinL: [1, 0, 0], legR: [.3, 0, -.1], shinR: [.7, 0, 0] }]),
  dash: C([0, { spine: [.75, 0, 0], head: [-.6, 0, 0], armR: [.9, -.3, 0], armL: [.9, .3, 0], foreR: [-.3, 0, 0], foreL: [-.3, 0, 0], legL: [-1.1, 0, 0], shinL: [1.1, 0, 0], legR: [.8, 0, 0], shinR: [.5, 0, 0], y: -.25 }]),
  air: C([0, { spine: [.1, 0, 0], armR: [-.6, -.9, 0], armL: [-.6, .9, 0], legL: [-.9, 0, 0], shinL: [1.3, 0, 0], legR: [.1, 0, 0], shinR: [.9, 0, 0], y: 0 }]),
  hurt: C([0, { spine: [-.5, .3, 0], head: [-.3, 0, 0], armR: [-.4, -.9, 0], armL: [-.4, .9, 0], legR: [.5, 0, 0], y: -.1 }], [1, {}]),
  stun: C([0, { spine: [.65, .1, 0], head: [.4, 0, .2], armR: [-.3, 0, 0], armL: [-.3, 0, 0], foreR: [-.1, 0, 0], foreL: [-.1, 0, 0], legL: [-1.3, 0, .2], shinL: [2, 0, 0], legR: [.1, 0, -.1], shinR: [1.6, 0, 0], y: -.42 }]),
  down: C([0, { hips: [-1.45, 0, 0], spine: [-.1, 0, 0], armR: [-.6, -1.1, 0], armL: [-.6, 1.1, 0], legL: [-.1, 0, .2], legR: [-.3, 0, -.2], y: -.75 }]),
  victory: C([0, {}], [.5, { spine: [-.15, -.2, 0], head: [-.2, 0, 0], armR: [-2.9, -.2, 0], foreR: [-.1, 0, 0], handR: [0, 0, 0], legL: [-.1, 0, .12], shinL: [.1, 0, 0], legR: [.05, 0, -.12], shinR: [.05, 0, 0], y: 0 }]),
};
CL.slashL = mirror(CL.slashR);
CL.slamAir = CL.slam;
const tmp = new Float32Array(LEN);
function sample(clip, t) {
  if (clip.length === 1 || t <= clip[0].t) return clip[0].p;
  for (let i = 1; i < clip.length; i++) if (t <= clip[i].t) {
    const a = clip[i - 1], b = clip[i]; let u = (t - a.t) / (b.t - a.t); u = u * u * (3 - 2 * u);
    for (let j = 0; j < LEN; j++) tmp[j] = a.p[j] + (b.p[j] - a.p[j]) * u; return tmp;
  }
  return clip[clip.length - 1].p;
}
// ---------------------------------------------------------------- brushed parts
// Every prop is baked into few merged meshes. Each vertex carries its colour plus aM = emissive, metal, roughness, glass,
// and aU = distance around the stroke, how far along it (0 to 1), how early its end runs dry, and streaks: above 0 bare paper shows through, below 0 ink does.
const TMP = new THREE.Object3D(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), COL = new THREE.Color();
let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; }
  // look: { c: colour, e: emissive, m: metal, r: roughness, g: glass, v: facet variation, dry, st: see aU }. A geometry may bring uv and k, a shade of its own at each point.
  add(geo, look, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, parent) {
    const g = geo.index ? geo.toNonIndexed() : geo; TMP.position.set(x, y, z); TMP.rotation.set(rx, ry, rz); TMP.scale.set(sx, sy, sz); TMP.updateMatrix(); const M = TMP.matrix; if (parent) M.premultiply(parent);
    const a = g.attributes.position, b = g.attributes.normal, w = g.attributes.uv, q = g.attributes.k, N = new THREE.Matrix3().getNormalMatrix(M), v = look.v ?? .09, dry = look.dry || 0, st = look.st || 0; pigment(COL.set(look.c), look.e || 0); if (look.dim) COL.multiplyScalar(look.dim);
    const flat = i => b && b.getX(i) === b.getX(i + 1) && b.getY(i) === b.getY(i + 1) && b.getZ(i) === b.getZ(i + 1), twin = i => i && flat(i) && flat(i - 1) && b.getX(i) === b.getX(i - 1) && b.getY(i) === b.getY(i - 1) && b.getZ(i) === b.getZ(i - 1); let k = 1;
    for (let i = 0; i < a.count; i += 3) {
      if (v && !twin(i)) k = 1 + (rnd() - .5) * 2 * v; // both halves of a flat face match
      for (let j = i; j < i + 3; j++) {
        V.fromBufferAttribute(a, j).applyMatrix4(M); this.p.push(V.x, V.y, V.z); if (b) V.fromBufferAttribute(b, j).applyMatrix3(N).normalize(); else V.set(0, 1, 0); this.n.push(V.x, V.y, V.z);
        const s = q ? k * q.getX(j) : k; this.c.push(COL.r * s, COL.g * s, COL.b * s); this.m.push(look.e || 0, look.m || 0, look.r ?? .75, look.g || 0); this.u.push(w ? w.getX(j) : 0, w ? w.getY(j) : 0, dry, st > 0 && q ? st * Math.max(0, q.getX(j) * 2 - 1) : st);
      }
    }
    return this;
  }
  get empty() { return !this.p.length; }
  geometry() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aM', this.m, 4); f('aU', this.u, 4); g.computeBoundingSphere(); return g; }
}
// One shader program for everything made with Kit. rim: edge light colour, hot: colour of glows inside glass.
// brush: for figures, weapons and mounts. Surfaces take streaks along the stroke, ends break into dry bristles, and the inside of cloth falls into shade.
// Walls between the camera and the hero dissolve in an oval round the hero. at: screen x, y (pixels), distance, lowest height that may go. size: oval in pixels, 0 turns it off.
export { SEE };
// smear: { uWas: [Matrix4...], uPull } drags whatever moves fast back along its path in bristles. Skinned bodies only (see body.js).
export function facet(hot = 0xffffff, rim = 0x000000, o = {}, scale = 4, brush = false, smear = null) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, ...o }), U = { uHot: { value: new THREE.Color(hot) }, uRim: { value: new THREE.Color(rim) }, uVein: { value: scale }, uSee: SEE.at, uSeeR: SEE.size }; m.userData.u = U; if (brush) m.defines.BRUSH = 1; if (smear) { Object.assign(U, smear); m.defines.SMEAR = smear.uWas.value.length; } m.customProgramCacheKey = () => (brush ? 'brush' : 'facet') + (smear ? 'smear' : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec3 vO;\n#ifdef BRUSH\nattribute vec4 aU; varying vec4 vU;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vO=position;\n#ifdef BRUSH\nvU=aU;\n#endif'); if (smear) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uWas[SMEAR]; uniform float uPull; varying float vS; float sh(float n){ return fract(sin(n*91.7)*43758.5); }').replace('#include <project_vertex>', `#include <project_vertex>
vS=0.;
#if defined(USE_SKINNING)&&defined(BRUSH)
if(uPull>0.){ vec4 p0=vec4(position,1.); vec3 was=(uWas[int(skinIndex.x)]*p0).xyz*skinWeight.x+(uWas[int(skinIndex.y)]*p0).xyz*skinWeight.y+(uWas[int(skinIndex.z)]*p0).xyz*skinWeight.z+(uWas[int(skinIndex.w)]*p0).xyz*skinWeight.w, now=(modelMatrix*vec4(transformed,1.)).xyz, d=was-now; float l=length(d);
vec3 wn=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz); float back=smoothstep(-.15,.85,dot(wn,d/max(l,1e-4))), hair=.35+.9*sh(floor(aU.x*38.)+floor(aU.y*7.)*3.); vS=back*smoothstep(.2,.6,l); float k=min(.46,max(0.,l-.16)*uPull)*back*hair; mvPosition.xyz+=(viewMatrix*vec4(d/max(l,1e-4)*k,0.)).xyz; gl_Position=projectionMatrix*mvPosition; }
#endif`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;'); }
    if (brush) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.5; // a figure, for the night page (see PAPER in ink.js)');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vM; varying vec3 vO; uniform vec3 uHot,uRim; uniform float uVein,uSeeR; uniform vec4 uSee;
#ifdef BRUSH
varying vec4 vU;
#endif
float bh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float bn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(bh(i),bh(i+vec2(1.,0.)),f.x),mix(bh(i+vec2(0.,1.)),bh(i+1.),f.x),f.y); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.6,vM.z);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=0.;')
      .replace('#include <emissivemap_fragment>', `vec3 vw=normalize(vViewPosition); float fr=1.-abs(dot(normal,vw)), lit=min(1.,vM.x);
#ifdef BRUSH
float bx=vU.x*46., seen=1.-smoothstep(.35,1.1,fwidth(bx)), hair=mix(.5,bn(vec2(bx,vU.y*3.))*.62+bn(vec2(bx*2.7+9.,vU.y*5.))*.38,seen); if(vU.z>0.&&hair<smoothstep(1.-vU.z,1.,vU.y)*.78) discard;
#ifdef SMEAR
if(bn(vec2(bx*1.6+3.,vU.y*2.))<smoothstep(.55,1.,vS)*.5) discard;
#endif
float ws=abs(vU.w)*smoothstep(.5,.72,hair+.16*vU.y)*(.35+.65*vU.y); diffuseColor.rgb=mix(diffuseColor.rgb,vU.w>0.?vec3(.62,.59,.53):vec3(.03,.029,.032),ws); if(!gl_FrontFacing){ diffuseColor.rgb*=.22; lit*=.2; }
totalEmissiveRadiance+=diffuseColor.rgb*lit*.55; diffuseColor.rgb*=1.-smoothstep(.45,.95,fr)*.72*(1.-lit);
#else
#ifdef USE_FOG
if(uSeeR>0.&&vViewPosition.z<uSee.z-1.2&&vFogP.y+cameraPosition.y>uSee.w){ vec2 sq=(gl_FragCoord.xy-uSee.xy)/uSeeR; sq.x*=1.25; float so=length(sq)+(bn(gl_FragCoord.xy*.035)-.5)*.35; if(so<1.&&fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))*.9+.05>smoothstep(.62,1.,so)) discard; }
#endif
totalEmissiveRadiance+=diffuseColor.rgb*lit*.55; vec2 rp=vec2((vO.x+vO.z*1.31)*uVein,vO.y*uVein); float run=bn(vec2(rp.x*9.,rp.y*.8))*.6+bn(vec2(rp.x*23.+5.,rp.y*1.7))*.4; diffuseColor.rgb*=(1.-smoothstep(.45,.95,fr)*.72*(1.-lit))*(.72+.5*run);
#endif`);
  };
  return m;
}
const bx = (a, b, c) => new THREE.BoxGeometry(a, b, c), cy = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), ic = r => new THREE.SphereGeometry(r, 7, 4), to = (r, t, a = 5, b = 10, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
const ext = (s, depth, bevel = .01, seg = 6) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); g.deleteAttribute('uv'); return g; };
const outline = pts => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return s; };
const TURN = Math.PI * 2, mesh = (p, uv, k, ix) => { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', p, 3); f('uv', uv, 2); f('k', k, 1); g.setIndex(ix); g.computeVertexNormals(); return g; };
// Cloth, limbs, hoods and heads: a skin through rings of [height, half width, half depth, shift x, shift z]. Angles are in turns; 0 faces forward, .25 is +X.
// Folds deepen from the first ring to the last and carry their own shadow, so a hem reads as cloth from any side. rag makes the last ring uneven.
export function skin(rings, { n = 10, mid = 0, span = 1, fold = 0, amp = .03, ph = 0, dark = .55, wash = 0, rag = 0 } = {}) {
  const R = rings.length, p = [], uv = [], k = [], ix = [], flip = rings[R - 1][0] < rings[0][0], shut = span >= 1, wide = Math.max(...rings.map(r => r[1])), W = n + 1;
  for (let j = 0; j < R; j++) for (let i = 0; i <= n; i++) {
    const [y, rx, rz = rx, ox = 0, oz = 0] = rings[j], a = (mid - span / 2 + span * i / n) * TURN, t = j / (R - 1), h = shut ? Math.round(fold * 1.7) : fold * 1.7, g = fold ? Math.sin(a * fold + ph) * .7 + Math.sin(a * h + ph * 2.3 + 1) * .3 : 0, q = g * amp * Math.pow(t, .8), hem = rag && j === R - 1 ? rag * Math.sin((shut ? i % n : i) * 2.4 + ph * 3) : 0;
    p.push(Math.sin(a) * (rx + q) + ox, y + hem, Math.cos(a) * (rz + q) + oz); uv.push(a / TURN * wide * 6.28, t); k.push((fold ? 1 - dark * Math.min(1, t * 1.6) * Math.max(0, .35 - g) / 1.35 : 1) * (1 - wash * t * t));
  }
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < n; i++) { const a = j * W + i, b = a + 1, c = b + W, d = a + W; flip ? ix.push(a, c, b, a, d, c) : ix.push(a, b, c, a, c, d); }
  const g = mesh(p, uv, k, ix); if (shut) { const N = g.attributes.normal; for (let j = 0; j < R; j++) { const a = j * W, b = a + n; V.fromBufferAttribute(N, a).add(V2.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, V.x, V.y, V.z); N.setXYZ(b, V.x, V.y, V.z); } } return g;
}
// One pull of a loaded brush through some points: it swells early and runs out to a point. side: the broad direction, flat: how thin the other one is.
export function pull(pts, r, { n = 5, m = pts.length * 2, flat = 1, root = .35, tip = 0, side = [1, 0, 0], at = .25 } = {}) {
  const C = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), N = new THREE.Vector3(...side), B = new THREE.Vector3(), p = [], uv = [], k = [], ix = [], W = n + 1;
  for (let j = 0; j <= m; j++) {
    const t = j / m, c = C.getPoint(t), T = C.getTangent(t); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N); const w = r * (t < at ? root + (1 - root) * Math.sin(t / at * Math.PI / 2) : 1 - (1 - tip) * Math.pow((t - at) / (1 - at), 1.5));
    for (let i = 0; i <= n; i++) { const a = i / n * TURN, x = Math.cos(a) * w, y = Math.sin(a) * w * flat; p.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y); uv.push(i / n * r * 5, t); k.push(1); }
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * W + i, b = a + 1, c = b + W, d = a + W; ix.push(a, b, c, a, c, d); } return mesh(p, uv, k, ix);
}
// A ground blade in the YZ plane. at(t) gives the ridge as [y, z]; edge(t) and back(t) how far the steel runs to either side of it. The bevel is brighter than the flat.
function blade(at, edge, back, thick = .012, m = 12) {
  const p = [], uv = [], k = [], ix = [], q = (a, b) => { const s = p.length / 3; for (let j = 0; j <= m; j++) { p.push(...a[j], ...b[j]); uv.push(0, j / m, .1, j / m); } return s; }, E = [], A = [], Z = [], K = [];
  for (let j = 0; j <= m; j++) { const t = j / m, [y, z] = at(t), [y1, z1] = at(Math.min(1, t + .01)), [y0, z0] = at(Math.max(0, t - .01)), l = Math.hypot(y1 - y0, z1 - z0) || 1, ny = (z1 - z0) / l, nz = -(y1 - y0) / l, w = thick * (1 - t * .7); E.push([0, y + ny * edge(t), z + nz * edge(t)]); K.push([0, y - ny * back(t), z - nz * back(t)]); A.push([w, y, z]); Z.push([-w, y, z]); }
  for (const [a, b, s] of [[A, E, 1.12], [E, Z, 1.12], [K, A, .62], [Z, K, .62]]) { const o = q(a, b); for (let j = 0; j <= m; j++) k.push(s, s); const h = m >> 1, turn = V.set(...b[h]).sub(V2.set(...a[h])).cross(V3.set(...a[h + 1]).sub(V2)).x * (a[h][0] + b[h][0]) > 0; for (let j = 0; j < m; j++) { const i = o + j * 2; turn ? ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2) : ix.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); } } return mesh(p, uv, k, ix);
}
export const shade = (c, k) => { const q = new THREE.Color(c).multiplyScalar(k); return '#' + q.getHexString(); };
const mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
// The whole box of paints. Pale things are partly their own light, so they stay the brightest shapes on the field.
export const wash = (c, o = {}) => ({ c, r: .9, v: 0, ...o }), tea = (dim, o = {}) => wash(0xf0b060, { e: .31, dim, ...o }); // tea: the companies' colour, from 0 dark to 1 pale
const PALE = wash(0xf0efec, { e: .55, st: -.35 }), LINEN = wash(0xd8d4cc, { e: .2, st: -.4 }), STEEL = wash(0xdfe3e2, { e: .3 }), IRON = wash(0x5d5a5c), BLACK = wash(0x1b191c, { st: .35 }), BRONZE = tea(.5), DARKB = tea(.24), ROPE = tea(.92), RED = wash(0xc8321e, { e: .25 }), BAMBOO = tea(.8), INK = wash(0x241a36, { st: .5 }), WET = wash(0x241a36, { st: .2 }), MASK = wash(0xf2f1ee, { e: 1 });
// ---------------------------------------------------------------- weapons
// A weapon hangs down -Y from the hand with its edge towards +Z. Each is one clear shape in steel, bronze, bamboo, lacquer, paper, rope or ink.
const WG = new Map(), rod = (k, l, r, a, b, s = 7, x = 0, z = 0) => k.add(cy(r, r, b - a, s), l, x, (a + b) / 2, z), knob = (k, l, r, y, sy = 1, x = 0, z = 0) => k.add(ic(r), l, x, y, z, 0, 0, 0, 1, sy, 1);
const wrapped = (k, l, r, a, b, n = 6) => { for (let i = 0; i < n; i++) { const h = (b - a) / n; k.add(cy(r * .82, r, h, 7), l, 0, b - h * (i + .5), 0); } }; // cord wound round a grip
// A sabre's line: len down, bending forward by bow at the tip, w wide at the widest
const sabre = (len, bow, w, th = .013, m = 14, y0 = -.06) => blade(t => [y0 - len * t, bow * Math.pow(t, 2.1) - .02 - .05 * Math.sin(t * 2.6)], t => w * (.62 + .5 * Math.sin(t * 2.2)) * Math.pow(1 - Math.pow(t, 4), .8), t => w * .34 * (1 - t * t), th, m);
const ribs = (k, l, y, r, h, n = 3) => { for (let i = 0; i < n; i++) { const u = (i + 1) / (n + 1) * 2 - 1; k.add(to(r * Math.sqrt(1 - u * u * .55) + .004, .006, 4, 12), l, 0, y + u * h * .5, 0, 1.57); } };
// A paper lantern: ribbed, brighter in the middle, capped in lacquer
const lantern = (k, x, y, z, r, h) => { k.add(skin([[y + h * .5, r * .62, r * .62, x, z], [y + h * .28, r * .93, r * .93, x, z], [y, r, r, x, z], [y - h * .28, r * .93, r * .93, x, z], [y - h * .5, r * .62, r * .62, x, z]], { n: r > .15 ? 12 : 8 }), wash(0xf6f5f2, { e: 1 })); for (const q of [-.25, 0, .25]) if (!q || r > .15) k.add(to(r * (q ? .955 : 1.01), .007, 3, r > .15 ? 12 : 8), IRON, x, y + h * q, z, 1.57); for (const s of [1, -1]) k.add(cy(r * .66, r * .66, h * .1, r > .15 ? 8 : 6), BLACK, x, y + s * h * .53, z); };
const tassel = (k, l, x, y, z, L, r = .03) => { knob(k, l, r, y, 1, x, z); k.add(pull([[x, y, z], [x, y - L * .5, z], [x + .01, y - L, z]], r * 1.1, { m: 4, tip: .9, root: .5 }), { ...l, dry: .5 }); };
const links = k => { rod(k, BLACK, .032, -.31, .3); wrapped(k, IRON, .042, -.12, .2, 5); knob(k, IRON, .05, .33); k.add(cy(.05, .036, .05, 7), IRON, 0, -.31, 0); for (let i = 0; i < 6; i++) k.add(to(.05, .015, 3, 7), IRON, 0, -.38 - i * .086, 0, 0, i * 1.57); }; // Ione's grip and chain
const butt = k => k.add(to(.12, .026, 5, 10), IRON, 0, .93, 0, 0, 1.57); // Brannoch's chain runs from this ring
// Ione's moveset cuts a flail into grip (above -.34), links (thin, down to -.87) and lamp (the rest, which must end within .16 of -1.55). Brannoch throws his from the ring at the butt.
const FORGE = {
  crescent(k) { wrapped(k, BLACK, .034, -.08, .2); knob(k, IRON, .036, .23, .8); k.add(skin([[-.03, .045, .06], [-.055, .075, .1], [-.075, .03, .05]], { n: 10 }), IRON); k.add(sabre(1.18, .52, .1, .014, 16), STEEL); return 1.25; },
  // Slack Water: a pair of moon rings gripped by a bar across the middle, turned to show their faces
  moon(k) {
    const M = new THREE.Matrix4().makeRotationY(.75).setPosition(0, -.46, 0), add = (q, l, y = 0, z = 0, rx = 0) => k.add(q, l, 0, y, z, rx, 0, 0, 1, 1, 1, M), p = [], uv = [], c = [], ix = [], n = 40; // a crescent bent until its horns meet
    for (let j = 0; j <= n; j++) { const a = j / n * TURN, q = .5 - .5 * Math.cos(a - .9), w = .025 + .17 * q * q, s = Math.sin(a), z = Math.cos(a); for (const [r, x, v] of [[.71, 0, 1.15], [.71 - w * .45, .014, 1.05], [.71 - w, 0, .6], [.71 - w * .45, -.014, 1.05]]) { p.push(x, s * r, z * r); uv.push(0, 0); c.push(v); } }
    for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = j * 4 + i, b = j * 4 + (i + 1) % 4; ix.push(a, b, a + 4, b, b + 4, a + 4); } add(mesh(p, uv, c, ix), STEEL); add(cy(.026, .026, 1.12, 7), BLACK, .46, 0, 1.57); for (let i = 0; i < 4; i++) add(cy(.034, .034, .05, 7), IRON, .46, -.11 + i * .075, 1.57); return 1.2;
  },
  // The Long Ebb: narrow blades longer than any other, with a wave guard
  long(k) { wrapped(k, BLACK, .03, -.09, .34, 9); knob(k, IRON, .034, .37, .8); for (const s of [1, -1]) k.add(pull([[0, -.1, 0], [0, -.09, s * .09], [0, -.16, s * .15], [0, -.11, s * .19], [0, -.05, s * .15]], .022, { root: 1, m: 10 }), IRON); k.add(sabre(1.52, .3, .052, .011, 16, -.09), STEEL); return 1.6; },
  // Paper Gulls: two folded wings of stiff paper on a black spine
  gull(k) {
    wrapped(k, BLACK, .032, -.1, .2); knob(k, IRON, .034, .22, .8); k.add(skin([[-.09, .04, .05], [-.115, .055, .09], [-.14, .02, .04]], { n: 8 }), IRON); const at = t => [-.12 - 1.08 * t, .13 * Math.sin(t * 3.1) + .26 * t * t];
    for (let i = 0; i < 7; i++) { const t = i / 7, [y, z] = at(t), l = .6 - .34 * t, a = 1.0 - t * .75; k.add(pull([[0, y + .05, z], [0, y - l * .3 * Math.cos(a), z - l * .42 * Math.sin(a)], [0, y - l * .72 * Math.cos(a) - .05, z - l * .8 * Math.sin(a)], [0, y - l * Math.cos(a) - .12, z - l * .92 * Math.sin(a)]], .085 - t * .025, { n: 4, m: 4, flat: .13, root: .6, at: .5, side: [0, 1, -1] }), { ...PALE, st: i % 2 ? -.5 : 0 }); }
    k.add(blade(at, t => .035 * (1 - t), t => .02 * (1 - t), .018, 10), BLACK); return 1.2;
  },
  glaive(k) { // an anchor whose shank ends in a cleaver
    rod(k, BLACK, .036, -1.1, .82); wrapped(k, ROPE, .05, -.42, .02, 7); for (const y of [-.95, .3]) k.add(cy(.05, .05, .06, 8), IRON, 0, y, 0); butt(k); k.add(cy(.055, .07, .2, 8), IRON, 0, -1.14, 0); k.add(pull([[0, .72, -.27], [0, .72, 0], [0, .72, .27]], .034, { root: .8, tip: .8, m: 4 }), IRON);
    for (const s of [1, -1]) { k.add(pull([[0, -1.2, 0], [0, -1.31, s * .2], [0, -1.23, s * .41], [0, -.98, s * .5]], .058, { flat: .55, root: .9, tip: .5, m: 9, side: [0, 1, 0] }), IRON); k.add(ext(outline([[-.11, 0], [0, .23], [.09, -.02]].map(([z, y]) => [z * s, y])), .03, .01), STEEL, 0, -1.02, s * .5, s * -.15); }
    k.add(blade(t => [-1.18 - 1.06 * t, .03 + .1 * t * t], t => .19 * Math.pow(Math.sin(Math.min(1, t * .86 + .14) * 3.14), .7), t => .13 * Math.pow(Math.sin(Math.min(1, t * .86 + .14) * 3.14), .8), .03, 12), STEEL); return 2.25;
  },
  // The Drowned Bell: a green bronze bell on a ship's timber
  bell(k) {
    rod(k, DARKB, .05, -1.05, .84); wrapped(k, ROPE, .062, -.3, .05, 5); butt(k); k.add(to(.1, .03, 5, 9), BRONZE, 0, -1.03, 0); k.add(skin([[-1.09, .03], [-1.11, .13], [-1.17, .22], [-1.32, .27], [-1.55, .31], [-1.74, .4], [-1.86, .49], [-1.9, .47]], { n: 15 }), BRONZE); k.add(skin([[-1.9, .47], [-1.4, .25]], { n: 12 }), BLACK);
    for (const [y, r] of [[-1.3, .275], [-1.36, .283], [-1.76, .42]]) k.add(to(r, .014, 3, 15), tea(.95), 0, y, 0, 1.57); rod(k, BLACK, .022, -1.85, -1.3, 5); knob(k, IRON, .1, -1.92); return 2.1;
  },
  // Storm Rudder: a steering blade as broad as a door
  rudder(k) {
    rod(k, DARKB, .045, -1.0, .84); wrapped(k, ROPE, .057, -.3, .05, 5); butt(k); k.add(pull([[0, .7, -.3], [0, .73, 0], [0, .7, .3]], .04, { root: .7, tip: .7, m: 4 }), DARKB); const M = new THREE.Matrix4().makeRotationY(.5), add = (g, l, x, y, z) => k.add(g, l, x, y, z, 0, 0, 0, 1, 1, 1, M), wood = i => tea([.5, .38, .45][i], { st: -.55 });
    for (let i = 0; i < 3; i++) { const a = -.36 + i * .27, b = a + .255, f = z => .1 + .22 * Math.pow((z + .36) / .81, 2); add(ext(outline([[a, -.78 - f(a) * .4], [b, -.78 - f(b) * .4], [b, -2.12 + f(b) * .7], [a, -2.12 + f(a) * .7]]), .07, .012), wood(i), 0, 0, 0); } for (const y of [-1.02, -1.72]) add(bx(.115, .09, .85), IRON, 0, y, .045); return 2.1;
  },
  // Wavebreaker: three steel tines on a whaler's shaft
  harpoon(k) {
    rod(k, BLACK, .034, -1.3, .82); wrapped(k, ROPE, .046, -.4, .02, 7); butt(k); k.add(pull([[0, -1.52, -.36], [0, -1.36, -.3], [0, -1.28, 0], [0, -1.36, .3], [0, -1.52, .36]], .042, { root: .9, tip: .9, m: 10, side: [0, 1, 0] }), IRON); k.add(cy(.06, .045, .16, 8), IRON, 0, -1.3, 0);
    const tine = (z, y, l) => { k.add(cy(.03, .022, l * .5, 6), IRON, 0, y - l * .25, z); k.add(blade(t => [y - l * .42 - l * .58 * t, z], t => .1 * (1 - t) * Math.min(1, t * 9), t => .1 * (1 - t) * Math.min(1, t * 9), .026, 6), STEEL); }; tine(0, -1.32, .93); tine(.36, -1.46, .66); tine(-.36, -1.46, .66); wrapped(k, ROPE, .055, -1.2, -1.02, 3); return 2.25;
  },
  flail(k) { links(k); const y = -1.14; k.add(cy(.02, .16, .09, 8), BLACK, 0, y + .26, 0); lantern(k, 0, y, 0, .235, .38); tassel(k, BLACK, 0, y - .23, 0, .17, .035); return 1.5; },
  // The Slow Match: an iron fire basket, open and burning
  brazier(k) {
    links(k); const y = -1.27; for (let i = 0; i < 8; i++) { const a = i / 8 * TURN, s = Math.sin(a), c = Math.cos(a); k.add(pull([[s * .1, y - .3, c * .1], [s * .23, y - .16, c * .23], [s * .27, y + .06, c * .27], [s * .34, y + .22, c * .34]], .02, { n: 3, m: 4, root: .8, tip: .3 }), BLACK); } k.add(to(.285, .02, 3, 14), BLACK, 0, y + .08, 0, 1.57); k.add(skin([[y - .14, .23], [y - .28, .14], [y - .34, .05], [y - .39, .0]], { n: 10 }), BLACK);
    k.add(new THREE.SphereGeometry(.18, 9, 5), wash(0xc8321e, { e: .3 }), 0, y - .03, 0, 0, 0, 0, 1, .7, 1); for (let i = 0; i < 5; i++) { const a = i * 1.257, s = Math.sin(a), c = Math.cos(a), h = .29 + (i % 2) * .09; k.add(pull([[s * .1, y, c * .1], [s * .17, y + h * .4, c * .17], [s * .09, y + h * .75, c * .09], [s * .12, y + h, c * .12]], .075, { n: 4, m: 5, flat: .6, side: [c, 0, -s] }), i % 2 ? wash(0xc8321e, { e: .5 }) : wash(0xf0b060, { e: .7 })); } return 1.55;
  },
  // Fallen Star: a star folded from one sheet of stiff paper
  star(k) {
    links(k); const y = -1.16, p = [], uv = [], c = [], ix = [], dirs = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]; // six long points, each a four-sided fold
    for (const d of dirs) { const L = d[1] < 0 ? .4 : d[1] > 0 ? .28 : .33, w = .115, o = [0, 1, 2].filter(i => !d[i]), C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => { const v = d.map(q => q * w); v[o[0]] = a * w; v[o[1]] = b * w; return v; }); for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], t = d.map(q => q * L), s = p.length / 3, X = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(V.set(t[0] - a[0], t[1] - a[1], t[2] - a[2])), out = X.x * (a[0] + b[0]) + X.y * (a[1] + b[1]) + X.z * (a[2] + b[2]) > 0; for (const q of out ? [a, b, t] : [b, a, t]) { p.push(q[0], q[1] + y, q[2]); uv.push(0, 0); c.push(i % 2 ? 1 : .8); } ix.push(s, s + 1, s + 2); } }
    k.add(mesh(p, uv, c, ix), wash(0xf4f3f0, { e: .7 })); for (const d of dirs) if (d[1] <= 0) { const q = i => d[i] * (d[1] ? .4 : .33); for (let i = 0; i < 4; i++) { const u = i * TURN / 4 + TURN / 8, a = d[0] ? [0, Math.cos(u), Math.sin(u)] : d[1] ? [Math.cos(u), 0, Math.sin(u)] : [Math.cos(u), Math.sin(u), 0], w = .165; k.add(pull([[a[0] * w + d[0] * .115, y + a[1] * w + d[1] * .115, a[2] * w + d[2] * .115], [q(0), y + q(1), q(2)]], .01, { n: 3, m: 1, root: 1, tip: .8 }), BLACK); } } k.add(cy(.07, .09, .05, 8), BLACK, 0, y + .26, 0); k.add(to(.05, .012, 4, 8), BLACK, 0, y + .31, 0); return 1.6; // black bamboo ribs along every fold
  },
  // Three Sisters: three small lamps hung from a bamboo hoop
  sisters(k) {
    links(k); k.add(to(.27, .022, 4, 14), BAMBOO, 0, -.93, 0, 1.57); k.add(bx(.54, .022, .03), BAMBOO, 0, -.93, 0); k.add(bx(.03, .022, .54), BAMBOO, 0, -.93, 0); [[2.1, 1.13], [4.2, 1.24], [0, 1.36]].forEach(([b, y]) => { const x = Math.sin(b) * .27, z = Math.cos(b) * .27; rod(k, BLACK, .008, -y + .1, -.93, 4, x, z); lantern(k, x, -y, z, .13, .2); tassel(k, BLACK, x, -y - .12, z, .07, .016); }); return 1.5;
  },
  // The enemy fights with ink that has set hard: a wet black body with one bare edge
  glass(k) { rod(k, INK, .032, -.08, .24); k.add(pull([[0, -.1, -.2], [0, -.05, 0], [0, -.12, .22]], .034, { root: .4, tip: .1, m: 6 }), INK); const at = t => [-.06 - 1.34 * t, .1 * Math.sin(t * 4.2) - .1 * t]; k.add(blade(at, t => .1 * (1.15 - .5 * t) * Math.pow(1 - t, .35), t => .13 * Math.pow(1 - t, .5) * (1 + .25 * Math.sin(t * 13)), .03, 10), WET); k.add(blade(t => { const [y, z] = at(t); return [y, z + .1 * (1.15 - .5 * t) * Math.pow(1 - t, .35) - .012]; }, t => .022 * (1 - t), t => .012, .012, 8), MASK); return 1.4; },
  maul(k) { // a temple striker: a lacquered log hung crosswise and bound in rope
    rod(k, INK, .05, -1.3, .66); knob(k, INK, .08, .68); k.add(cy(.12, .1, .22, 8), INK, 0, -.98, 0); const x = new THREE.Matrix4().makeRotationX(1.57).setPosition(0, -1.3, 0), add = (g, l) => k.add(g, l, 0, 0, 0, 0, 0, 0, 1, 1, 1, x); add(skin([[-.46, 0], [-.46, .25], [-.38, .295], [.38, .295], [.46, .25], [.46, 0]], { n: 12 }), WET); for (const s of [1, -1]) { add(skin([[s * .462, .14], [s * .464, .001]], { n: 10 }), MASK); for (const q of [.12, .18]) add(to(.295, .018, 3, 12).rotateX(1.57).translate(0, s * q, 0), MASK); } return 1.65;
  },
  scythe(k) { // a long reaping moon
    rod(k, INK, .034, -1.36, .86); knob(k, INK, .06, .88); wrapped(k, INK, .05, -.3, .1, 4); knob(k, INK, .085, -1.36, 1.2); const at = t => [-1.15 - .6 * Math.cos(t * 2.5 - 1.22), .57 + .61 * Math.sin(t * 2.5 - 1.22)], w = t => .2 * Math.pow(Math.sin((t * .84 + .16) * 3.14), .8) + .004; // an arc, like a new moon
    k.add(blade(at, w, t => .05 * (1 - t), .026, 16), WET); k.add(blade(t => { const [y, z] = at(t), [y1, z1] = at(t + .01), l = Math.hypot(y1 - y, z1 - z), e = w(t) - .012; return [y + (z1 - z) / l * e, z - (y1 - y) / l * e]; }, t => .032 * Math.sin((t * .86 + .14) * 3.14), t => .02 * (1 - t), .013, 16), MASK); return 1.75;
  },
  stain(k) { // the First Stain's own brush, loaded until it hooks like a scythe
    rod(k, INK, .042, -1.0, .9); knob(k, MASK, .055, .92, 1.3); for (const y of [-.92, -.2, .45]) k.add(cy(.052, .052, .03, 8), MASK, 0, y, 0); k.add(cy(.07, .11, .24, 10), MASK, 0, -1.1, 0); k.add(pull([[0, -1.2, 0], [0, -1.46, .03], [0, -1.72, .2], [0, -1.76, .55], [0, -1.55, .92], [0, -1.32, 1.08]], .17, { n: 6, m: 12, root: .62, flat: .6, side: [0, 0, 1] }), { ...WET, st: .8 }); for (const s of [1, -1]) k.add(pull([[s * .05, -1.24, .02], [s * .07, -1.6, .12], [s * .04, -1.86, .34], [0, -1.92, .56]], .05, { m: 8 }), WET); return 1.75;
  },
  // ---- the City of Lanterns
  rods(k) { // a puppeteer's long rod, with a paper hand at the end of it
    rod(k, BAMBOO, .026, -1.6, .7, 7); for (const y of [-1.2, -.7, -.2, .35]) k.add(cy(.034, .034, .03, 8), INK, 0, y, 0); k.add(cy(.05, .035, .14, 8), INK, 0, -1.63, 0); k.add(pull([[0, -1.68, 0], [0, -1.82, .02], [0, -1.92, .05]], .1, { n: 4, m: 6, flat: .3, side: [0, 0, 1], root: .7, tip: .8 }), MASK); for (let i = 0; i < 4; i++) { const z = -.1 + i * .075; k.add(pull([[0, -1.88, z * .7 + .04], [0, -2.08, z * 1.3 + .05], [.01, -2.24 + Math.abs(i - 1.5) * .05, z * 1.5 + .12]], .026, { n: 4, m: 5 }), MASK); } k.add(pull([[0, -1.74, .06], [0, -1.84, .2], [0, -1.94, .24]], .026, { n: 4, m: 5 }), MASK); return 2.2;
  },
  ladle(k) { // a wax ladle the size of a cauldron, still full
    const WAX = wash(0xe6dcc4, { e: .4, st: -.3 }); rod(k, INK, .046, -1.2, .7); knob(k, INK, .075, .72); wrapped(k, IRON, .06, -.3, .1, 4); k.add(skin([[-1.12, .3], [-1.2, .34], [-1.4, .33], [-1.6, .22], [-1.68, .0]], { n: 14 }), INK); k.add(to(.325, .03, 4, 14), IRON, 0, -1.16, 0, 1.57); k.add(cy(.29, .29, .04, 14), wash(0xf0b060, { e: .8 }), 0, -1.15, 0); for (const [a, l] of [[.4, .3], [1.6, .5], [2.9, .24], [4.1, .42], [5.3, .34]]) { const x = Math.sin(a) * .345, z = Math.cos(a) * .345; k.add(pull([[x, -1.13, z], [x * 1.04, -1.13 - l * .6, z * 1.04], [x * 1.02, -1.13 - l, z * 1.02]], .045, { n: 3, m: 5, root: 1.1, tip: .9 }), WAX); } return 1.7;
  },
  reel(k) { // a kite reel on a long handle, with a hooked cutter for the line
    rod(k, INK, .03, -1.5, .7); wrapped(k, LINEN, .044, -.3, .12, 5); for (const y of [-.62, -1.02]) k.add(cy(.2, .2, .03, 14), BAMBOO, 0, y, 0); k.add(cy(.13, .13, .38, 12), LINEN, 0, -.82, 0); for (let i = 0; i < 5; i++) k.add(to(.134, .007, 3, 12), INK, 0, -.68 - i * .07, 0, 1.57); k.add(blade(t => [-1.4 - .62 * Math.sin(t * 1.7), .02 + .42 * t * t], t => .1 * Math.sin((t * .8 + .2) * 3.14), t => .04 * (1 - t), .018, 12), MASK); return 2.05;
  },
  snuffer(k) { // a lamplighter's pole: a hook for the wick, a hood for the flame
    rod(k, INK, .036, -1.9, .95); knob(k, MASK, .055, .97, 1.3); for (const y of [-1.5, -.8, -.2, .5]) k.add(cy(.048, .048, .035, 8), MASK, 0, y, 0); k.add(pull([[0, -1.8, 0], [0, -1.95, .16], [0, -1.9, .36], [0, -1.7, .42]], .03, { n: 6, m: 9, root: 1 }), INK); k.add(skin([[-1.86, .0], [-1.89, .05], [-2.0, .1], [-2.18, .2], [-2.3, .27], [-2.31, .25]], { n: 16 }), WET); k.add(skin([[-2.27, .262], [-2.31, .276]], { n: 16 }), MASK); return 2.3;
  },
  // Night Shears: half of a tailor's great shears lies along the other, open a finger's width
  shears(k) {
    for (const s of [1, -1]) { k.add(to(.095, .02, 5, 12), BLACK, 0, .13, s * .085, 0, 1.57); k.add(pull([[0, .04, s * .07], [0, -.08, s * .035], [0, -.2, 0]], .032, { n: 4, m: 6, root: .9, tip: .9 }), BLACK); k.add(blade(t => [-.2 - 1.12 * t, s * (.012 + .055 * t - .02 * t * t)], t => (s > 0 ? .085 : .03) * Math.pow(1 - Math.pow(t, 3), .7), t => (s > 0 ? .03 : .085) * Math.pow(1 - Math.pow(t, 3), .7), .016, 12), s > 0 ? STEEL : wash(0x3a3740)); } k.add(cy(.042, .042, .06, 10), BRONZE, 0, -.2, 0, 0, 0, 1.57); return 1.34;
  },
  // The Lamp Post: pulled up out of the street, and still lit
  lamppost(k) {
    rod(k, IRON, .042, -1.42, .82); wrapped(k, ROPE, .055, -.42, .02, 7); butt(k); for (const y of [-.7, -1.05, .4]) k.add(cy(.06, .06, .06, 8), BLACK, 0, y, 0); k.add(cy(.11, .06, .16, 8), BLACK, 0, -1.42, 0); for (const s of [1, -1]) k.add(pull([[0, -1.1, s * .04], [0, -1.18, s * .2], [0, -1.32, s * .22]], .022, { n: 5, m: 7 }), BLACK); lantern(k, 0, -1.76, 0, .22, .5); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785; k.add(cy(.014, .014, .56, 5), BLACK, Math.sin(a) * .235, -1.76, Math.cos(a) * .235); } k.add(cy(.26, .18, .07, 8), BLACK, 0, -2.06, 0); k.add(cy(.16, .02, .12, 8), BLACK, 0, -2.14, 0); return 2.2;
  },
  // Paper Moon: a crescent of stretched paper over bamboo ribs, with a small flame hung between its horns
  papermoon(k) {
    links(k); const y = -1.2, R = .27, at = a => [0, y + Math.cos(a) * R, -Math.sin(a) * R], P = []; for (let i = 0; i <= 8; i++) P.push(at(.62 + i / 8 * 5.04)); k.add(pull(P, .15, { n: 8, m: 18, root: .12, tip: .04, at: .5, flat: .8, side: [1, 0, 0] }), wash(0xf6f2e6, { e: 1 }));
    for (let i = 1; i < 8; i++) { const u = i / 8, a = .62 + u * 5.04, [, py, pz] = at(a); k.add(to(.146 * Math.pow(Math.sin(Math.PI * u), .8) + .012, .006, 3, 10), IRON, 0, py, pz, a, 0, 0); } // ribs
    k.add(cy(.05, .06, .07, 8), BLACK, 0, y + .32, 0); k.add(cy(.008, .008, .3, 4), BLACK, 0, y + .16, 0); lantern(k, 0, y - .02, 0, .075, .14); tassel(k, BLACK, 0, y - .38, 0, .1, .022); return 1.55;
  },
  spear(k) { // a reed pen longer than he is, cut to a split nib
    rod(k, LINEN, .026, -1.4, .86, 7); for (const y of [-1, -.55, -.1, .4]) k.add(cy(.034, .034, .025, 8), INK, 0, y, 0); k.add(pull([[0, .8, 0], [0, 1, -.03], [.02, 1.15, -.12]], .05, { m: 5 }), { ...INK, dry: .5 }); k.add(cy(.05, .032, .16, 8), INK, 0, -1.42, 0);
    for (const s of [1, -1]) k.add(blade(t => [-1.44 - .84 * t, s * .012 * (1 - t)], t => (s > 0 ? .085 : .002) * Math.pow(Math.sin((t * .72 + .28) * 3.14), .8), t => (s > 0 ? .002 : .085) * Math.pow(Math.sin((t * .72 + .28) * 3.14), .8), .02, 8), s > 0 ? MASK : WET); return 2.25;
  },
};
export function weapon(kind, hot) {
  if (!FORGE[kind]) kind = 'glass'; const id = kind + hot; if (!WG.has(id)) { const k = new Kit(), len = FORGE[kind](k); WG.set(id, { geo: k.geometry(), len, mat: facet(hot, 0, {}, 4, true) }); }
  const w = WG.get(id), g = new THREE.Group(), q = new THREE.Mesh(w.geo, w.mat), base = new THREE.Object3D(), tip = new THREE.Object3D(); q.castShadow = true; base.position.y = -w.len * .3; tip.position.y = -w.len; g.add(q, base, tip); g.userData = { base, tip }; return g;
}
// Swap what a finished rig holds. The body keeps the shape it was built with.
export function rearm(rig, kind, hot) { rig.blades.forEach((b, i) => { const g = weapon(kind, hot), hand = b.parent; hand.remove(b); hand.add(g); rig.blades[i] = g; }); }
// ---------------------------------------------------------------- bodies
// Loose parts hang from extra pivots: skirt panels follow a thigh, tails swing with speed, and 'hang' parts are small pendulums that always fall towards the ground.
const EYE = wash(0x1b191c);
// Two or three brush marks make a face. calm eyes look slightly down.
function face(head, skinC, o = {}) {
  const { w = 1, brow = .012, mark = EYE } = o; head.add(skin([[.3, .03], [.27, .082, .1], [.2, .112, .125], [.14, .108, .122, 0, .004], [.085, .086, .1, 0, .016], [.045, .05, .066, 0, .034], [.02, .012, .02, 0, .048]], { n: 12 }), skinC, 0, 0, 0, 0, 0, 0, w, 1, 1); head.add(cy(.05, .06, .14, 8), skinC, 0, .01, -.01);
  for (const s of [1, -1]) { head.add(pull([[s * .018 * w, .158, .129], [s * .045 * w, .152, .127], [s * .078 * w, .164, .108]], .009, { n: 4, m: 5, flat: .8, side: [0, 1, 0] }), mark); if (brow) head.add(pull([[s * .014 * w, .188, .127], [s * .05 * w, .2, .12], [s * .09 * w, .192, .092]], brow, { n: 4, m: 5, side: [0, 1, 0] }), mark); }
  head.add(pull([[0, .165, .122], [.002, .13, .138], [.004, .112, .126]], .017, { n: 4, m: 4, root: .4, tip: .6 }), skinC); if (!o.beard) head.add(pull([[-.026, .076, .112], [0, .071, .118], [.03, .078, .11]], .006, { n: 4, m: 4, side: [0, 1, 0] }), mark);
}
// A mask left as bare paper: a smooth shell in front of the head with slits for eyes
function mask(head, { w = .098, top = .33, low = 0, z = .15, slit = .013, tilt = .02, look = MASK, from = -.25, to = .25, eye = WET }) {
  const mid = (from + to) / 2, h = top - low, r = u => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 2.4))), rings = []; for (let i = 0; i <= 7; i++) { const u = i / 7; rings.push([top - h * u, w * r(u) * (1 - u * .22) + .002, .02 + (z - .02) * (.55 + .45 * r(u)), 0, 0]); } head.add(skin(rings, { n: 10, mid, span: to - from }), look);
  for (const s of [1, -1]) if (s > 0 ? to > .1 : from < -.1) head.add(pull([[s * .014, low + h * .53, z + .012], [s * .045, low + h * .53 + tilt * .4, z + .001], [s * .082, low + h * .53 + tilt, z - .055]], slit, { n: 4, m: 5, side: [0, 1, 0], root: .5 }), eye);
}
const shoe = (n, l, w = 1) => n.add(pull([[0, -.36, -.055], [0, -.405, -.01], [0, -.42, .09], [0, -.425, .2]], .06 * w, { n: 6, m: 4, flat: .62, root: .75, tip: .3, at: .45 }), l);
const thigh = (l, look, w = 1) => l.add(skin([[.05, .07], [0, .1, .108], [-.18, .092, .1], [-.46, .062, .066]], { n: 7 }), look, 0, 0, 0, 0, 0, 0, w, 1, w), calf = (n, look, w = 1) => n.add(skin([[.05, .058], [-.02, .07, .074], [-.13, .068, .076, 0, -.01], [-.3, .046, .05], [-.42, .042, .05]], { n: 7 }), look, 0, 0, 0, 0, 0, 0, w, 1, w);
const fist = (h, look, w = 1) => { h.add(ic(.05), look, 0, -.03, 0, 0, 0, 0, .85 * w, 1.15 * w, w); h.add(pull([[0, .0, .03], [0, -.05, .06], [0, -.08, .03]], .02 * w, { n: 4, m: 3, root: .8, tip: .5 }), look); };
// Wrapped skirts: curved panels on the hips, each following the leg beneath it. L long, r at the waist and R at the hem as [half width, half depth].
function skirt(F, hips, look, { L = .6, r = [.165, .125], R = [.29, .25], w = 1, fold = 5, amp = .022, y = .06, parts = 'fsb', rag = 0, wash: dip = 0, dark, under } = {}) {
  const at = { f: ['front', .11, .27], s: ['side', .25, .2], b: ['back', .39, .26] }, U = Math.max(...r), n = { f: 9, s: 7, b: 9 };
  for (const q of parts) for (const s of [1, -1]) { const [type, mid, span] = at[q], o = q === 'f' ? .012 : q === 's' ? 0 : .006, ln = L * (q === 's' ? .97 : 1), k = F(type, hips, 0, y, 0, s, s > 0 ? 'legL' : 'legR'), ring = t => { const e = Math.pow(t, .8); return [-ln * t, (r[0] + (R[0] - r[0]) * e + o) * w, (r[1] + (R[1] - r[1]) * e + o) * w]; }; k.add(skin([ring(0), ring(.3), ring(.65), ring(1)], { n: n[q], mid: s * mid, span, fold, amp, ph: q.charCodeAt(0) + s, rag, wash: dip, dark }), look); if (under && q !== 's') k.add(skin([ring(.3), ring(1)].map(([Y, a, b]) => [Y - .05, a * .93, b * .93]), { n: 6, mid: s * mid, span, fold, amp }), under); }
}
const robeTop = (spine, look, w = 1, o = {}) => spine.add(skin([[.5, .07, .065], [.465, .15, .1], [.42, .232, .122], [.34, .23, .14], [.2, .19, .135], [.05, .165, .125], [-.1, .17, .13]], { n: 14, fold: 4, amp: .008, dark: .35, ...o }), look, 0, 0, 0, 0, 0, 0, w, 1, w);
const lapels = (spine, look, w = 1, r = .032) => { for (const s of [-1, 1]) spine.add(pull([[s * .075 * w, .5, .05 * w], [s * .082 * w, .43, .118 * w], [s * .01 * w, .27, (.155 + s * .004) * w], [s * -.09 * w, .08, .122 * w]], r, { n: 4, m: 7, flat: .35, root: 1, tip: .8, side: [1, .45 * s, 0] }), look); };
const obi = (spine, look, w = 1, a = .14, b = -.1) => spine.add(skin([[a, .178, .138], [(a + b) / 2, .19, .148], [b, .184, .146]], { n: 14, fold: 6, amp: .004 }), look, 0, 0, 0, 0, 0, 0, w, 1, w);
const banner = (spine, F, cloth, mark) => { // company colours on a back pole, so allied officers can be found in a crowd
  spine.add(cy(.015, .02, 1.75, 6), BAMBOO, 0, .95, -.22, -.06); spine.add(cy(.011, .011, .56, 5), BAMBOO, .22, 1.76, -.267, 0, 0, 1.57); knob(spine, DARKB, .035, 1.86, 1.3, 0, -.275); const f = F('sail', spine, 0, 1.76, -.267, 0), p = [], uv = [], k = [], ix = [], n = 6, m = 5;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const g = Math.sin(i * 1.5 + 1); p.push(.02 + i / n * .43, -.82 * j / m, g * .022 * j / m); uv.push(i / n * .5, j / m); k.push(1 - .25 * Math.max(0, -g) * j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * 7 + i; ix.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); } const g = mesh(p, uv, k, ix);
  f.add(g, cloth); f.add(mesh(p, uv, k, ix.slice().reverse()), cloth, 0, 0, -.004); // the back carries the same folds, so the two never cross
  for (const z of [.03, -.03]) { f.add(cy(.12, .12, .004, 14).scale(.8, 1, 1.15), mark, .235, -.36, z, 1.57); for (const y of [-.205, -.515]) f.add(bx(.12, .026, .004), DARKB, .235, y, z); f.add(bx(.018, .14, .004), mark, .235, -.6, z); } // their sign is a lit lantern
};
// Sael, and Perrin in the companies' colours: a wrapped robe, a broad dark sash, sleeves bound at the forearm, hair tied high
function swordsman(o, K, F) {
  const ally = (o.scale || 1) > 1.1, { hips, spine, head } = K, robe = ally ? tea(.78, { st: -.4 }) : PALE, inner = ally ? PALE : LINEN, dark = wash(0x2b282b, { st: .3 }), belt = ally ? tea(.22, { st: -.4 }) : dark, hose = ally ? LINEN : dark, flesh = ally ? tea(.9) : wash(o.skin, { e: .5 }), hair = wash(o.hair, { st: .4 });
  hips.add(skin([[.12, .16, .12], [0, .16, .125], [-.16, .1, .11]], { n: 9 }), robe); robeTop(spine, robe); lapels(spine, ally ? PALE : dark); obi(spine, belt);
  if (ally) { spine.add(skin([[.56, .07], [.52, .1, .095], [.45, .14, .115]], { n: 10 }), PALE); banner(spine, F, { ...PALE, st: 0 }, tea(.45)); }
  else { // the scarf goes twice round the neck and is tied at the nape, where its two long ends begin
    spine.add(skin([[.535, .075], [.585, .092, .1], [.57, .128, .13], [.51, .142, .142, 0, .004], [.455, .125, .12, 0, .01], [.43, .09, .09]], { n: 14, fold: 3, amp: .013, dark: .5 }), RED); spine.add(pull([[-.11, .57, .04], [-.03, .505, .148], [.08, .47, .135], [.135, .5, .02]], .034, { n: 5, m: 8, root: .5, tip: .5, side: [0, 1, 0] }), RED);
    spine.add(ic(.052), RED, 0, .49, -.158, 0, 0, .5, 1.15, .85, .8); for (const s of [1, -1]) spine.add(pull([[s * .01, .5, -.165], [s * .07, .535, -.185], [s * .125, .485, -.175], [s * .06, .468, -.17], [s * .01, .48, -.165]], .03, { n: 4, m: 8, flat: .4, root: .7, tip: .6, side: [0, 1, 0] }), RED);
  }
  face(head, flesh); // hair drawn back over the crown, two long strands left loose
  head.add(skin([[.325, .0, .0, 0, -.02], [.318, .06, .07, 0, -.02], [.275, .112, .128, 0, -.008], [.225, .126, .137, 0, -.008], [.205, .124, .132, 0, -.01]], { n: 14 }), hair); head.add(skin([[.23, .126, .137, 0, -.01], [.14, .124, .13, 0, -.022], [.05, .09, .085, 0, -.045]], { n: 10, mid: .5, span: .58 }), hair);
  for (const [s, l] of ally ? [[1, .1], [-1, .1]] : [[1, .24], [-1, .16]]) head.add(pull([[s * .015, .3, .1], [s * .085, .262, .112], [s * .13, .17, .075], [s * .126, .17 - l * .6, .07], [s * .14, .17 - l, .1]], .024, { n: 4, m: 7, flat: .5, side: [1, 0, .4] }), hair);
  head.add(cy(.034, .046, .07, 8), ally ? belt : RED, 0, .335, -.075, -.55); const t = F('hang', head, 0, .36, -.092, .5);
  if (ally) t.add(pull([[0, -.04, .02], [0, .06, -.05], [0, .04, -.13], [0, -.06, -.17]], .045, { m: 7 }), { ...hair, dry: .4 });
  else for (const [x, l, r] of [[0, .66, .062], [.045, .52, .034], [-.05, .46, .03]]) t.add(pull([[0, -.045, .02], [x * .4, .075, -.055], [x, .02, -.14], [x * 1.5, -l * .5, -.13], [x * 2.2, -l, -.03]], r, { m: 8, flat: .6, n: 5 }), { ...hair, dry: .55 });
  for (const s of ['L', 'R']) {
    const a = K['arm' + s], f = K['fore' + s], n = K['shin' + s]; a.add(skin([[.085, .0], [.075, .036], [.05, .066], [0, .088], [-.09, .102], [-.2, .118], [-.34, .108]], { n: 11, fold: 4, amp: .014, ph: 1 }), robe); f.add(skin([[.07, .08], [.0, .118], [-.075, .122], [-.128, .06], [-.15, .055]], { n: 11, fold: 5, amp: .014, ph: 2 }), robe);
    f.add(skin([[-.13, .056], [-.2, .05], [-.285, .04]], { n: 8 }), ally ? LINEN : dark); for (const y of [-.145, -.215]) f.add(cy(.057, .055, .018, 8), ally ? belt : LINEN, 0, y, 0, .2); fist(K['hand' + s], flesh);
    thigh(K['leg' + s], hose, .98); calf(n, hose); n.add(skin([[-.1, .078, .084, 0, -.008], [-.36, .052, .058]], { n: 8 }), ally ? belt : LINEN); shoe(n, ally ? belt : BLACK);
  }
  skirt(F, hips, robe, { L: ally ? .58 : .7, R: ally ? [.29, .25] : [.31, .27], parts: ally ? 'fsb' : 'fs', dark: .5, wash: ally ? 0 : .1 }); if (!ally) hips.add(skin([[.08, .165, .13], [-.12, .19, .16], [-.3, .22, .19]], { n: 9, mid: .5, span: .42, fold: 4, amp: .02 }), robe);
  return ally ? { look: { ...robe, dry: .15 }, x0: -.17, x1: .17, len: .62, flare: 1.7, y: .4, z: -.13, tatter: .05 } : { look: { ...robe, dry: 0 }, x0: -.17, x1: .17, len: .86, flare: 2.1, y: -.0, z: -.14, tatter: .06, split: true, fat: -.03 }; // Sael's long coat tails
}
// Brannoch, and Tobiah in the companies' colours: a great dark coat open over linen, a mantle of fur, forearms bare
function giant(o, K, F) {
  const w = o.bulk || 1, ally = o.head === 'beard' && w < 1.3, { hips, spine, head } = K, coat = ally ? tea(.6, { st: -.45 }) : wash(0x37332f, { st: .45 }), cuff = ally ? PALE : LINEN, fur = ally ? tea(.3, { st: -.5, dry: .6 }) : wash(0xecebe8, { e: .4, st: -.7, dry: .8 }), flesh = tea(.8), hair = ally ? wash(0xedecea, { e: .5, st: -.5 }) : wash(0x1f1b1a, { st: .45 }), leg = wash(0x2b2827, { st: .3 });
  hips.add(skin([[.12, .17, .13], [0, .17, .14], [-.16, .11, .12]], { n: 9 }), leg, 0, 0, 0, 0, 0, 0, w, 1, w); robeTop(spine, cuff, w, { dark: .5, amp: .012 }); // linen, then the coat around it
  spine.add(skin([[.5, .1, .09], [.45, .2, .125], [.41, .25, .14], [.3, .245, .158], [.12, .2, .15], [-.1, .195, .155]], { n: 14, mid: .5, span: .8, fold: 4, amp: .008 }), coat, 0, 0, 0, 0, 0, 0, w, 1, w); lapels(spine, ally ? tea(.22) : BLACK, w * 1.02, .024);
  spine.add(skin([[.56, .09, .085], [.555, .17, .14], [.5, .28, .2], [.42, .365, .24], [.3, .415, .27], [.22, .41, .275]], { n: 24, mid: .5, span: .84, fold: 9, amp: .034, ph: 2, rag: .045, dark: .7 }), fur, 0, 0, -.01, 0, 0, 0, w, 1, w);
  for (const y of [.02, -.035, -.09]) spine.add(to(.2, .026, 3, 15), ROPE, 0, y, 0, 1.57, 0, 0, w, .8 * w, 1.1); const t = F('hang', hips, .13 * w, .02, .16 * w, 0); t.add(pull([[0, 0, 0], [.02, -.16, .02], [0, -.34, .0]], .028, { root: 1, tip: .8, m: 5 }), ROPE); tassel(t, ROPE, 0, -.33, 0, .12, .034);
  face(head, flesh, { beard: true, w: 1.12, brow: .02, mark: ally ? wash(0x3a2a20) : EYE }); // a beard laid on in five strokes
  for (const [x, l, r] of [[0, .3, .075], [.062, .25, .056], [-.062, .25, .056], [.112, .17, .042], [-.112, .17, .042]]) head.add(pull([[x * .9, .115, .1 - Math.abs(x) * .55], [x * 1.05, .03, .135 - Math.abs(x) * .5], [x * .9, .06 - l * .7, .16 - Math.abs(x) * .3], [x * .5, .06 - l, .13]], r, { n: 5, m: 7, flat: .6 }), { ...hair, dry: .3 }); for (const s of [1, -1]) head.add(pull([[s * .004, .1, .14], [s * .05, .092, .138], [s * .1, .04, .115]], .019, { n: 4, m: 4 }), hair);
  head.add(skin([[.335, .0, .0, 0, -.02], [.325, .07, .075, 0, -.02], [.28, .128, .132, 0, -.01], [.22, .142, .142, 0, -.012]], { n: 13 }), hair); head.add(skin([[.24, .142, .142, 0, -.012], [.12, .14, .13, 0, -.022], [.02, .11, .1, 0, -.04]], { n: 9, mid: .5, span: .6 }), hair);
  if (ally) head.add(skin([[.245, .15, .15, 0, -.01], [.2, .149, .148, 0, -.01]], { n: 13 }), tea(.45)); else head.add(skin([[.24, .15, .15, 0, -.01], [.205, .149, .148, 0, -.01]], { n: 13 }), RED);
  const q = F('hang', head, 0, .28, -.13, .45); for (const [x, l] of [[0, .34], [.04, .26], [-.04, .28]]) q.add(pull([[0, .01, .02], [x, .015, -.045], [x * 1.4, -l * .5, -.05], [x * 1.8, -l, 0]], .045, { n: 5, m: 7, flat: .6 }), { ...hair, dry: .5 });
  for (const s of ['L', 'R']) {
    const a = K['arm' + s], f = K['fore' + s], n = K['shin' + s]; a.add(skin([[.1, .0], [.085, .045], [.05, .082], [-.02, .106], [-.12, .116], [-.24, .118], [-.33, .11]], { n: 10, fold: 4, amp: .012 }), coat, 0, 0, 0, 0, 0, 0, w, 1, w); a.add(skin([[-.25, .121], [-.29, .128], [-.35, .122]], { n: 10 }), cuff, 0, 0, 0, 0, 0, 0, w, 1, w);
    f.add(skin([[.06, .06], [0, .074], [-.09, .08, .078], [-.2, .06], [-.3, .045]], { n: 10 }), flesh, 0, 0, 0, 0, 0, 0, w, 1, w); f.add(skin([[-.19, .066], [-.225, .066], [-.285, .056]], { n: 8 }), ally ? tea(.22) : BLACK, 0, 0, 0, 0, 0, 0, w, 1, w); fist(K['hand' + s], flesh, 1.25);
    thigh(K['leg' + s], leg, w); calf(n, leg, w); n.add(skin([[-.02, .098, .105, 0, -.005], [-.1, .09, .1, 0, -.008], [-.38, .062, .07]], { n: 8 }), ally ? cuff : BLACK, 0, 0, 0, 0, 0, 0, w, 1, w); shoe(n, BLACK, 1.3);
  }
  skirt(F, hips, coat, { L: ally ? .56 : .66, w, R: [.27, .23], r: [.18, .14], fold: 4, amp: .025 }); if (ally) banner(spine, F, { ...PALE, st: 0 }, tea(.45));
  return { look: coat, x0: -.25 * w, x1: .25 * w, len: ally ? .78 : 1.02, flare: 1.45, y: .38, z: -.15 * w, tatter: .06, fat: .03 };
}
// Ione: a tall cone of pale cloth. Hood, two-tier shawl, long robe
function wanderer(o, K, F) {
  const { hips, spine, head } = K, robe = wash(0xe2ded6, { e: .3, st: -.5 }), shawl = { ...PALE, dry: .3 }, under = wash(0x4a4444, { st: .4, dry: .35 }), flesh = tea(.5), dark = wash(0x2b282b, { st: .3 });
  hips.add(skin([[.12, .15, .12], [0, .15, .12], [-.16, .1, .1]], { n: 9 }), robe); robeTop(spine, robe); obi(spine, dark, 1, .1); face(head, flesh, { mark: wash(0x120f10) });
  spine.add(skin([[.4, .23, .15], [.28, .31, .21], [.12, .365, .255], [-.02, .39, .28]], { n: 24, fold: 8, amp: .026, ph: 1, rag: .03 }), under); spine.add(skin([[.575, .085, .09], [.53, .15, .135], [.44, .245, .175], [.3, .325, .225], [.16, .36, .255]], { n: 24, fold: 7, amp: .026, ph: 3, rag: .03 }), shawl);
  spine.add(skin([[.6, .1, .11], [.575, .135, .14], [.52, .155, .15], [.485, .13, .12]], { n: 12, fold: 3, amp: .012 }), RED); // the scarf, high under the hood
  head.add(skin([[.41, .0, .0, 0, -.045], [.395, .06, .07, 0, -.03], [.345, .125, .14, 0, -.012], [.26, .168, .178, 0, -.01]], { n: 14, fold: 3, amp: .006 }), PALE); head.add(skin([[.262, .168, .178, 0, -.01], [.14, .186, .185, 0, -.012], [.02, .175, .165, 0, -.01], [-.08, .19, .165, 0, -.005]], { n: 13, mid: .5, span: .7, fold: 5, amp: .012 }), PALE); // hood
  head.add(pull([[.155, -.06, .085], [.172, .1, .112], [.12, .235, .152], [0, .285, .172], [-.12, .235, .152], [-.172, .1, .112], [-.155, -.06, .085]], .017, { n: 5, m: 20, root: 1, tip: 1, side: [0, 0, 1] }), RED); head.add(skin([[.3, .1, .1], [.15, .13, .11, 0, -.02], [.0, .11, .1, 0, -.02]], { n: 9, mid: .5, span: .66 }), dark); for (const s of [1, -1]) head.add(pull([[s * .02, .27, .115], [s * .09, .235, .11], [s * .118, .1, .085], [s * .1, -.03, .1]], .022, { n: 4, m: 6, flat: .5 }), dark);
  const t = F('hang', head, 0, .37, -.12, .4); t.add(pull([[0, -.07, .06], [0, -.0, -.03], [0, -.07, -.13], [.01, -.24, -.14], [0, -.46, -.05]], .125, { n: 9, m: 10, flat: .85, root: .95, tip: .14, at: .05 }), PALE); tassel(t, dark, 0, -.44, -.055, .13, .024); // its long tail
  for (const s of ['L', 'R']) {
    const a = K['arm' + s], f = K['fore' + s], n = K['shin' + s]; a.add(skin([[.08, .0], [.06, .05], [.02, .076], [-.1, .092], [-.34, .1]], { n: 9 }), robe); f.add(skin([[.06, .085], [-.05, .108], [-.15, .14], [-.23, .17]], { n: 14, fold: 5, amp: .016 }), robe); f.add(skin([[-.03, .055], [-.29, .04]], { n: 7 }), dark); fist(K['hand' + s], flesh);
    thigh(K['leg' + s], dark, .95); calf(n, dark); shoe(n, dark);
  }
  skirt(F, hips, robe, { L: .86, r: [.16, .13], R: [.34, .3], fold: 5, amp: .03, wash: .3, rag: .015 }); const m = F('front', hips, 0, .06, 0, 0, 'mid'); m.add(skin([[0, .175, .142], [-.3, .23, .205], [-.72, .3, .3]], { n: 4, span: .1 }), dark); const l = F('hang', hips, .21, .04, .1, 0); rod(l, dark, .006, -.14, 0, 4); lantern(l, 0, -.2, 0, .055, .1);
  return { look: robe, x0: -.17, x1: .17, len: .98, flare: 2.1, y: .16, z: -.2, tatter: .05 };
}
// The Blot's officers are figures of running ink: black on black, one mask of bare paper to look at
// The Lamplighter and his people, from the City of Lanterns
const CITY = {
  // Pallwick: a flat wide hat, two faces, and a fan of paper puppets standing up behind his shoulders
  puppet({ w, F, hips, spine, head, torn, sleeves, deep }) {
    mask(head, { w: .088, top: .3, low: -.04, z: .15, from: -.02, to: .25 }); mask(head, { w: .088, top: .3, low: -.04, z: .15, from: -.25, to: -.02, look: INK, eye: MASK }); head.add(skin([[.44, .0], [.42, .1], [.34, .34, .32], [.325, .33, .31], [.3, .14, .15]], { n: 18 }), deep, 0, 0, -.01); head.add(skin([[.345, .345, .325], [.33, .35, .33]], { n: 18 }), MASK, 0, 0, -.01);
    for (let i = 0; i < 5; i++) { const u = i - 2, a = u * .42, M = new THREE.Matrix4().makeRotationZ(-a).setPosition(Math.sin(a) * .12, .3, -.2), put = (g, l, x, y, z = 0) => spine.add(g, l, x, y, z, 0, 0, 0, 1, 1, 1, M); put(cy(.009, .011, 1.02, 4), BAMBOO, 0, .5); const h = .3 - Math.abs(u) * .02; put(ext(outline([[-.1, 0], [-.07, h * .6], [-.13, h * .75], [-.03, h], [0, h * 1.35], [.04, h], [.14, h * .8], [.07, h * .55], [.11, 0]]), .014, .003), i % 2 ? MASK : INK, 0, .98); }
    for (const s of [1, -1]) spine.add(pull([[s * .2, .42, 0], [s * .34, .3, .06], [s * .38, .0, .02]], .03, { n: 4, m: 6 }), torn); sleeves(.56, .12); skirt(F, hips, torn, { L: .95, w, R: [.3, .27], fold: 7, amp: .03, rag: .04 }); obi(spine, MASK, w); return { look: { ...INK, dry: .3 }, x0: -.24, x1: .24, len: 1.36, flare: 2.2, y: .44, z: -.15, tatter: .1 };
  },
  // Mother Tallow: robes poured like wax, and a crown of candle ends, two of them still burning
  wax({ w, hips, spine, head, F, drips, K }) {
    const WAX = wash(0xe6dcc4, { e: .25, st: -.3 }); spine.add(skin([[.6, .12], [.55, .24], [.44, .36, .32], [.24, .43, .4], [.0, .46, .43], [-.18, .52, .48], [-.24, .5, .47]], { n: 22, fold: 7, amp: .025, rag: .04 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); hips.add(skin([[.12, .38], [-.12, .44], [-.38, .52], [-.62, .66], [-.72, .68]], { n: 24, fold: 11, amp: .03, rag: .05 }), wash(0x241a36, { st: .45 }), 0, 0, 0, 0, 0, 0, w, 1, w * .95);
    mask(head, { w: .125, top: .3, low: -.06, z: .16, slit: .014, tilt: -.01 }); head.add(skin([[.36, .06], [.33, .15], [.24, .17, .175], [.1, .185, .18], [-.1, .2, .17]], { n: 15, fold: 5, amp: .012, rag: .04 }), WAX, 0, 0, -.02); for (const [x, z, h, lit] of [[0, .02, .3, 1], [.09, -.02, .18, 0], [-.09, -.01, .22, 1], [.05, -.1, .24, 0], [-.05, -.11, .14, 0], [.13, -.08, .12, 1]]) { head.add(cy(.028, .036, h, 8), WAX, x, .32 + h / 2, z); head.add(cy(.004, .004, .04, 3), BLACK, x, .34 + h, z); if (lit) head.add(pull([[x, .34 + h, z], [x + .012, .4 + h, z], [x, .47 + h, z]], .024, { n: 3, m: 5, root: .6, tip: .05 }), wash(0xf0b060, { e: 1 })); }
    drips(spine, .24, [[.36 * w, .2, .5, .03], [-.38 * w, .12, .6, .034], [.18 * w, .38, .42, .028], [-.12 * w, .4, .5, .03]]); for (const [x, z, l] of [[.3, .24, .3], [-.24, .3, .36], [.05, .4, .26], [-.42, 0, .3]]) spine.add(pull([[x * w, .3, z * w], [x * 1.12 * w, .3 - l * .6, z * 1.1 * w], [x * 1.12 * w, .3 - l, z * 1.1 * w]], .035, { n: 3, m: 5, root: 1.2, tip: .9 }), WAX);
    for (const s of ['L', 'R']) K['fore' + s].add(skin([[.06, .1], [-.1, .14], [-.25, .17]], { n: 12, fold: 5, amp: .02, rag: .03 }), WAX, 0, 0, 0, 0, 0, 0, w, 1, w); return null;
  },
  // Hask: a lean climber with a kite strapped to his back and its tail for a scarf
  kite({ w, F, hips, spine, head, torn, K }) {
    mask(head, { w: .1, top: .3, low: .06, z: .15, slit: .03 }); head.add(skin([[.34, .0], [.3, .12], [.2, .155, .16], [.1, .15, .155]], { n: 13 }), INK, 0, 0, -.012); head.add(pull([[0, .3, -.1], [.02, .42, -.26], [.05, .3, -.5]], .05, { n: 5, m: 8, flat: .5 }), { ...INK, dry: .5 });
    const M = new THREE.Matrix4().makeRotationX(-.18).setPosition(0, .42, -.27), put = (g, l, ...r) => spine.add(g, l, ...r, ...[0, 0, 0, 0, 0, 0, 1, 1, 1].slice(r.length), M), P = [[0, .92], [.66, .22], [0, -.62], [-.66, .22]]; put(ext(outline(P), .012, .002), MASK); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); put(cy(.013, .013, l, 5), INK, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .01, 0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])); } put(cy(.014, .014, 1.54, 5), INK, 0, .15, .02); put(cy(.014, .014, 1.32, 5), INK, 0, .22, .02, 0, 0, 1.571); put(ic(.13), wash(0xc8321e, { e: .25 }), 0, .22, -.015, 0, 0, 0, 1, 1, .15);
    robeTop(spine, INK, w); lapels(spine, MASK, w, .015); for (const s of ['L', 'R']) K['fore' + s].add(skin([[.02, .06], [-.1, .068], [-.26, .05]], { n: 8 }), MASK); skirt(F, hips, torn, { L: .55, w, R: [.28, .25], fold: 6, amp: .04, rag: .08 }); obi(spine, MASK, w); return { look: { ...LINEN, dry: .5 }, x0: -.07, x1: .07, len: 1.5, flare: 1.5, y: .5, z: -.12, tatter: .3 };
  },
  // Moth: feathered horns, great round pale eyes, and wings worn as a torn cloak
  moth({ w, F, hips, spine, head, torn, K }) {
    head.add(skin([[.34, .0], [.31, .1], [.2, .15, .16], [.05, .14, .15], [-.05, .09, .1]], { n: 13 }), INK, 0, 0, -.01); for (const s of [1, -1]) { head.add(ic(.078), MASK, s * .078, .17, .115, 0, 0, 0, 1, 1.1, .5); head.add(ic(.026), INK, s * .078, .165, .158, 0, 0, 0, 1, 1, .5); const A = [[s * .05, .3, .05], [s * .16, .5, .1], [s * .34, .66, .04], [s * .52, .7, -.06]]; head.add(pull(A, .022, { n: 7, m: 6 }), INK); for (let i = 0; i < 9; i++) { const t = .2 + i * .09, j = Math.min(2, t * 3 | 0), u = t * 3 - j, p = A[j].map((v, q) => v + (A[j + 1][q] - v) * u); for (const d of [1, -1]) head.add(pull([p, [p[0] + s * .05, p[1] + d * .07, p[2] - .02], [p[0] + s * .11, p[1] + d * .12, p[2] - .05]], .012, { n: 2, m: 3 }), torn); } }
    spine.add(skin([[.62, .1], [.58, .2, .19], [.48, .3, .25], [.36, .28, .22], [.3, .2, .16]], { n: 20, fold: 10, amp: .035, rag: .06 }), { ...LINEN, dry: .5 }, 0, 0, 0, 0, 0, 0, w, 1, w); robeTop(spine, INK, w); for (const s of ['L', 'R']) K['fore' + s].add(skin([[.05, .07], [-.08, .1], [-.2, .13]], { n: 12, fold: 6, amp: .03, rag: .06 }), { ...LINEN, dry: .5 });
    skirt(F, hips, torn, { L: .6, w, R: [.28, .25], fold: 7, amp: .05, rag: .1 }); obi(spine, INK, w); return { look: { ...LINEN, dry: .42 }, x0: -.3, x1: .3, len: 1.3, flare: 3.1, y: .48, z: -.15, tatter: .22 };
  },
  // The Lamplighter: a hat as tall as a chimney, a coat to the ground, and a string of dead lamps at his belt
  hat({ w, F, hips, spine, head, deep, sleeves }) {
    mask(head, { w: .1, top: .27, low: -.14, z: .165, slit: .014, tilt: .014 }); head.add(skin([[.27, .2, .2], [.255, .37, .36], [.235, .375, .365], [.225, .15, .16]], { n: 22 }), INK, 0, 0, -.01); head.add(skin([[1.24, .0], [1.22, .115, .11, .05, -.09], [.9, .14, .135, .02, -.05], [.55, .155, .15, 0, -.02], [.27, .165, .165]], { n: 16, fold: 3, amp: .006 }), deep, 0, 0, -.01); head.add(skin([[.36, .172, .17], [.3, .176, .174]], { n: 16 }), MASK, 0, 0, -.01); head.add(skin([[.258, .378, .368], [.248, .382, .372]], { n: 22 }), MASK, 0, 0, -.01);
    spine.add(skin([[.78, .28, .24, 0, -.04], [.62, .2, .17], [.46, .14, .1]], { n: 16, mid: .5, span: .66 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); lapels(spine, MASK, w * 1.05, .016); sleeves(.4, .06); skirt(F, hips, { ...INK, dry: .25 }, { L: 1, w, R: [.4, .37], fold: 7, amp: .035, rag: .03 }); obi(spine, INK, w);
    for (const [a, y] of [[.5, -.08], [1.5, -.14], [2.4, -.06], [-.6, -.12], [-1.6, -.07]]) { const x = Math.sin(a) * .36 * w, z = Math.cos(a) * .32 * w; hips.add(cy(.006, .006, .16, 4), INK, x, y + .04, z); hips.add(skin([[.1, .04], [.06, .075], [-.02, .085], [-.1, .07], [-.13, .035]], { n: 9 }), wash(0x8a857c), x, y - .14, z); for (const q of [.06, -.04]) hips.add(to(.08, .005, 3, 9), INK, x, y - .14 + q, z, 1.57); }
    return { look: { ...INK, dry: .2 }, x0: -.32, x1: .32, len: 1.62, flare: 2.3, y: .47, z: -.16, tatter: .07 };
  },
};
function blot(o, K, F) {
  const w = o.bulk || 1, city = o.mask, kind = o.weapons[0][1], crown = o.head === 'crown', bell = kind === 'maul', regent = kind === 'scythe' && !crown, quill = kind === 'spear', split = !city && o.weapons.length > 1, veil = !city && !crown && !bell && !regent && !quill && !split, { hips, spine, head } = K, torn = { ...INK, dry: .55 }, deep = wash(0x241a36, { st: .45 });
  head.add(cy(.045, .06, .16, 7), INK, 0, .0, -.01); if (!bell) head.add(skin([[.33, .0], [.3, .08, .09], [.2, .115, .13], [.1, .1, .115], [.02, .05, .06]], { n: 9 }), INK, 0, 0, -.015);
  if (!bell && !crown) robeTop(spine, deep, w); hips.add(skin([[.12, .16, .12], [0, .16, .13], [-.16, .1, .11]], { n: 9 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w);
  for (const s of ['L', 'R']) { const n = K['shin' + s], a = K['arm' + s], f = K['fore' + s]; thigh(K['leg' + s], INK, w); calf(n, INK, w); shoe(n, INK, w); K['hand' + s].add(ic(.056), INK, 0, -.035, .005, 0, 0, 0, w, 1.15, w); const u = quill && s === 'R' ? .7 : bell ? .72 : 1; a.add(skin([[.085, .0], [.07, .042 * u], [.035, .07 * u], [-.05, .086 * u], [-.34, .1 * u * u]], { n: 9 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); f.add(skin([[.05, .055], [-.1, .056], [-.29, .038]], { n: 7 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); }
  const sleeves = (L, R, dry = torn) => { for (const s of ['L', 'R']) K['fore' + s].add(skin([[.07, .09], [-.02, .12], [-.14, .15 + R * .4, .13 + R * .3, 0, -.02], [-L, .12 + R, .09 + R * .6, 0, -.05]], { n: 14, fold: 5, amp: .03, ph: s === 'L' ? 1 : 2, rag: .03 }), dry, 0, 0, 0, 0, 0, 0, w, 1, w); };
  const drips = (k, y, L) => { for (const [x, z, l, r] of L) k.add(pull([[x, y, z], [x * 1.01, y - l * .5, z], [x * 1.02, y - l * .86, z], [x * 1.02, y - l, z]], r, { n: 3, m: 5, root: 1.4, tip: .55, at: .05 }), WET); }; // threads of ink still running
  if (city) return CITY[city]({ o, w, F, hips, spine, head, K, deep, torn, sleeves, drips });
  if (veil) { // the mourner: a comb as tall as the head, and a veil that falls from it to the elbows
    mask(head, { w: .092, top: .33, low: .0, z: .15 }); head.add(skin([[.7, .0, .0, 0, -.07], [.685, .05, .05, 0, -.068], [.6, .088, .085, 0, -.055], [.46, .1, .11, 0, -.035], [.31, .138, .15, 0, -.012], [.2, .172, .165, 0, -.012]], { n: 14, fold: 3, amp: .008 }), deep); head.add(skin([[.24, .163, .162, 0, -.012], [.08, .21, .2, 0, -.02], [-.16, .36, .28, 0, -.03], [-.52, .45, .37, 0, -.05]], { n: 24, mid: .5, span: .8, fold: 7, amp: .035, rag: .05 }), { ...INK, st: 1, dry: .7 });
    sleeves(.34, .06); skirt(F, hips, torn, { L: .84, w, R: [.33, .29], fold: 6, amp: .035, rag: .05 }); obi(spine, INK, w); return null;
  }
  if (bell) { // the Black Bell: helm, mantle and skirt are nested castings of ink, each with one bare ring
    spine.add(skin([[.62, .1], [.58, .2], [.47, .33, .3], [.3, .4, .37], [.08, .43, .41], [-.14, .5, .47], [-.2, .49, .46]], { n: 22, fold: 8, amp: .008 }), deep, 0, 0, 0, 0, 0, 0, w, 1, w); hips.add(skin([[.1, .36], [-.15, .42], [-.4, .5], [-.58, .62], [-.62, .6]], { n: 22, fold: 9, amp: .014 }), deep, 0, 0, 0, 0, 0, 0, w, 1, w * .95);
    for (const [k, y, a, b] of [[spine, .32, .398, .365], [spine, -.12, .5, .47]]) k.add(skin([[y + .018, a, b], [y, a + .012, b + .012], [y - .018, a + .004, b + .004]], { n: 22 }), MASK, 0, 0, 0, 0, 0, 0, w, 1, w); hips.add(skin([[-.5, .572, .572], [-.525, .592, .592], [-.55, .604, .604]], { n: 22 }), MASK, 0, 0, 0, 0, 0, 0, w, 1, w * .95);
    head.add(skin([[.52, .03], [.5, .06], [.46, .05], [.44, .11], [.36, .2], [.2, .25], [.02, .29], [-.05, .31], [-.07, .29]], { n: 18 }), deep); head.add(to(.05, .016, 5, 10), INK, 0, .55, 0); mask(head, { w: .15, top: .34, low: .0, z: .285, slit: .017, tilt: -.012 });
    for (const s of ['L', 'R']) K['fore' + s].add(skin([[.06, .1], [-.1, .13], [-.24, .15]], { n: 12, fold: 5, amp: .02 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); const t = F('hang', hips, 0, -.3, 0, 0); t.add(ic(.13), INK, 0, -.28, 0); return null;
  }
  if (regent) { // tall and ragged, under a court hat with horns like a new moon
    mask(head, { w: .085, top: .32, low: -.05, z: .15 }); head.add(skin([[.6, .0], [.595, .125, .11], [.44, .1, .1], [.31, .132, .142], [.26, .15, .158]], { n: 13 }), deep, 0, 0, -.012); head.add(skin([[.292, .152, .16], [.272, .156, .164]], { n: 13 }), MASK, 0, 0, -.012);
    for (const s of [1, -1]) { head.add(pull([[s * .06, .4, -.02], [s * .26, .42, -.04], [s * .46, .58, -.05], [s * .5, .84, -.03], [s * .37, 1.08, .0]], .062, { n: 5, m: 11, root: .7 }), WET); head.add(pull([[s * .14, .26, 0], [s * .165, .1, .03], [s * .15, -.2, .06], [s * .16, -.42, .05]], .016, { n: 4, m: 6 }), INK); }
    spine.add(skin([[.44, .15, .1], [.6, .22, .17], [.76, .33, .24]], { n: 14, mid: .5, span: .62, fold: 6, amp: .025, rag: .04 }), INK); sleeves(.62, .1); skirt(F, hips, torn, { L: .92, w, R: [.36, .32], fold: 6, amp: .04, rag: .06 }); obi(spine, INK, w);
    return { look: { ...INK, dry: .4 }, x0: -.22, x1: .22, len: 1.28, flare: 2.4, y: .44, z: -.14, tatter: .16 };
  }
  if (split) { // Splithand: a hunched beast with a mane of loose strokes; his mask is torn down the middle
    mask(head, { w: .11, top: .34, low: -.02, z: .15, from: 0, to: .25, slit: .017, tilt: .045 }); mask(head, { w: .11, top: .34, low: -.02, z: .15, from: -.25, to: -.0, slit: .017, tilt: .045, look: INK, eye: MASK }); const mane = (k, L) => { for (const [x, y, z, dx, dy, dz, r] of L) k.add(pull([[x, y, z], [x + dx * .4, y + dy * .55, z + dz * .3], [x + dx * .85, y + dy, z + dz * .75], [x + dx * 1.15, y + dy * .92, z + dz * 1.2]], r * .8, { n: 4, m: 5, flat: .6, side: [0, 1, .3], root: .7, at: .16 }), { ...INK, dry: .45 }); };
    mane(head, [[0, .28, .04, 0, .4, -.5, .085], [.06, .28, .02, .14, .34, -.5, .075], [-.06, .28, .02, -.14, .34, -.5, .075], [.1, .2, -.02, .24, .2, -.46, .065], [-.1, .2, -.02, -.24, .2, -.46, .065], [0, .16, -.08, .02, .12, -.6, .07]]); mane(spine, [[0, .45, -.08, .02, .3, -.62, .1], [.12, .45, -.06, .26, .36, -.46, .09], [-.12, .45, -.06, -.26, .36, -.46, .09], [.19, .42, -.04, .36, .2, -.34, .08], [-.19, .42, -.04, -.36, .2, -.34, .08], [.06, .3, -.12, .16, .08, -.6, .085], [-.06, .3, -.12, -.16, .08, -.6, .085], [0, .16, -.12, 0, -.12, -.5, .08]]);
    for (const [s, q] of [['L', 1], ['R', -1]]) {  const f = K['fore' + s]; for (const [a, l, r] of [[.4, .42, .05], [2.2, .5, .05], [4.2, .46, .05]]) { const x = Math.sin(a), z = Math.cos(a); f.add(pull([[x * .05, -.04, z * .05], [x * .13, -.16, z * .13], [x * .14, -l * .8, z * .14 - .04], [x * .2, -l, z * .2 - .08]], r, { n: 4, m: 5, flat: .35, side: [z, 0, -x] }), torn); } }
    skirt(F, hips, torn, { L: .52, w, R: [.3, .27], fold: 5, amp: .045, rag: .09 }); obi(spine, INK, w); return null;
  }
  if (quill) { // the Unfinished: a lean duellist, half a face painted, and one sleeve far too long
    mask(head, { w: .092, top: .33, low: -.0, z: .15, from: -.02, to: .25 }); head.add(pull([[0, .3, -.02], [0, .42, -.08], [.02, .36, -.24], [.04, .05, -.3], [.02, -.3, -.22]], .05, { n: 6, m: 12, flat: .7 }), { ...INK, dry: .5 }); head.add(pull([[.02, .3, .08], [-.09, .27, .1], [-.13, .12, .08], [-.11, -.08, .12]], .036, { n: 4, m: 7, flat: .5 }), INK);
    const s = F('hang', K.foreL, 0, -.1, 0, .15); s.add(skin([[.1, .08, .075], [-.05, .15, .1], [-.35, .24, .12, 0, -.03], [-.72, .3, .13, 0, -.05], [-.98, .33, .14, 0, -.03]], { n: 18, fold: 6, amp: .035, rag: .05 }), { ...torn, dry: .4 }); s.add(skin([[-.8, .315, .138, 0, -.045], [-.835, .32, .14, 0, -.042]], { n: 18, fold: 6, amp: .035 }), MASK, 0, 0, 0, 0, 0, 0, 1.02, 1, 1.03);
    K.armL.add(skin([[.09, .02], [.06, .07], [-.02, .1], [-.15, .115], [-.36, .125]], { n: 10, fold: 4, amp: .015 }), INK); K.foreR.add(skin([[-.1, .06], [-.28, .046]], { n: 7 }), MASK); lapels(spine, MASK, 1, .017); obi(spine, INK, .97); skirt(F, hips, { ...INK, dry: .3 }, { L: .76, R: [.31, .28], fold: 7, amp: .03, rag: .03 }); return null;
  }
  // The First Stain. Brushes stand from its head like a crown, and its robe never stops pouring
  mask(head, { w: .125, top: .37, low: -.09, z: .17, slit: .016, tilt: .012 }); head.add(pull([[.05, .145, .176], [.052, .04, .176], [.05, -.08, .15], [.05, -.2, .14]], .012, { n: 4, m: 8, root: .8, tip: .7 }), WET); head.add(skin([[.42, .1], [.4, .15, .155], [.3, .16, .165], [.24, .152, .16]], { n: 13 }), INK, 0, 0, -.015); head.add(skin([[.345, .163, .168], [.32, .166, .171]], { n: 13 }), MASK, 0, 0, -.015);
  for (let i = 0; i < 7; i++) { const u = i - 3, a = u * .25, h = .5 - Math.abs(u) * .055, M = new THREE.Matrix4().makeRotationZ(-a).setPosition(Math.sin(a) * .1, .36 - Math.abs(u) * .015, -.03 - Math.abs(u) * .012), add = (g, l) => head.add(g, l, 0, 0, 0, -.1, 0, 0, 1, 1, 1, M); add(new THREE.CylinderGeometry(.018, .021, h, 5, 1, true).translate(0, h / 2, 0), LINEN); add(new THREE.CylinderGeometry(.034, .022, .06, 6, 1, true).translate(0, h + .03, 0), INK); add(pull([[0, h + .05, 0], [0, h + .14, 0], [u * .004, h + .24, 0], [u * .012, h + .34, 0]], .058, { n: 5, m: 5, root: .55, at: .4 }), WET); }
  spine.add(skin([[.46, .15, .1], [.62, .24, .18], [.74, .32, .22]], { n: 14, mid: .5, span: .6, fold: 5, amp: .02 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); spine.add(skin([[.54, .1, .1], [.5, .24, .17], [.4, .37, .23], [.22, .41, .27], [.02, .43, .3]], { n: 22, fold: 7, amp: .03, rag: .03 }), { ...INK, dry: .35 }, 0, 0, 0, 0, 0, 0, w, 1, w); lapels(spine, MASK, w * 1.34, .016);
  for (const [s, q] of [['L', 1], ['R', -1]]) { const k = F('hang', K['fore' + s], 0, -.06, 0, .1); k.add(skin([[.1, .09], [-.04, .15, .12], [-.3, .23, .15, 0, -.03], [-.62, .27, .16, 0, -.05]], { n: 15, fold: 5, amp: .035, rag: .05 }), INK, 0, 0, 0, 0, 0, 0, w, 1, w); drips(k, -.56, [[.2, .02, .3, .013], [-.12, -.12, .38, .015], [.02, .08, .22, .012]]); }
  skirt(F, hips, { ...INK, dry: .22 }, { L: .97, w, R: [.42, .4], fold: 6, amp: .045, rag: .03 }); obi(spine, INK, w); return { look: { ...INK, dry: .25 }, x0: -.3, x1: .3, len: 1.5, flare: 2.6, y: .46, z: -.16, tatter: .1 };
}
// ---------------------------------------------------------------- cloaks
// A small verlet cloth simulated in world space and pushed behind the body.
class Cloak {
  constructor(o, mat) {
    this.o = o; const C = this.C = 6, R = this.R = 8, n = C * R; this.q = new Float32Array(n * 3); this.b = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.t = 0; this.dt = .016; this.first = true; this.L = [];
    for (let c = 0; c < C; c++) { const cut = 1 - (o.tatter || 0) * (c % 2 ? 1 : .15) * (.7 + .3 * Math.sin(c * 3.1)); this.L.push(cut); }
    // The cloth is worked out on this coarse grid and drawn on one twice as fine, with folds that deepen towards the hem
    const F = this.F = C * 2 - 1, G = this.G = R * 2 - 1, N = F * G, col = new Float32Array(N * 3), am = new Float32Array(N * 4), au = new Float32Array(N * 4), ix = [], l = o.look, A = ink(l.c, l.e).multiplyScalar(l.dim || 1); this.d = new Float32Array(N * 3);
    for (let r = 0; r < G; r++) for (let c = 0; c < F; c++) {
      const i = r * F + c, t = r / (G - 1), f = Math.sin(c * 1.9 + .6); COL.copy(A).multiplyScalar(1 - .5 * t * Math.max(0, .2 - f)); col.set([COL.r, COL.g, COL.b], i * 3); am.set([l.e || 0, 0, .9, 0], i * 4); au.set([c * .07, t, l.dry ?? .28, l.st || 0], i * 4);
      if (r < G - 1 && c < F - 1 && !(o.split && c === F >> 1 && r > 7)) ix.push(i, i + 1, i + F, i + 1, i + F + 1, i + F);
    }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.d, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.BufferAttribute(am, 4)); g.setAttribute('aU', new THREE.BufferAttribute(au, 4)); g.setIndex(ix); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  update(rig, dt) {
    const { C, R, q, b, p, o, L } = this, root = rig.root, s = Math.max(.02, root.scale.x), sp = rig.j.spine, A = [], ht = o.len / (R - 2.65); root.updateMatrixWorld(true);
    for (let c = 0; c < C; c++) { const u = c / (C - 1), e = u * 2 - 1; A.push(sp.localToWorld(new THREE.Vector3(o.x0 + (o.x1 - o.x0) * u, o.y - e * e * .03 + (o.lift || 0) * u, o.z + e * e * .07))); }
    const X = V.copy(A[C - 1]).sub(A[0]).setY(0); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); const Bx = X.z, Bz = -X.x; // pointing out of the back
    const cx = root.position.x, cz = root.position.z; sp.getWorldPosition(V2); const mx = V2.x, mz = V2.z, W = (o.x1 - o.x0) * s;
    let far = false; if (!this.first) { const dx = A[0].x - q[0], dy = A[0].y - q[1], dz = A[0].z - q[2]; far = dx * dx + dy * dy + dz * dz > 9; }
    if (this.first || far) { this.first = false; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = (r * C + c) * 3; q[i] = b[i] = A[c].x + Bx * r * .02; q[i + 1] = b[i + 1] = A[c].y - r * ht * s; q[i + 2] = b[i + 2] = A[c].z + Bz * r * .02; } }
    const h = Math.min(dt, .033), k = Math.min(1.6, h / Math.max(this.dt, 1e-4)) * Math.exp(-2.8 * h); this.dt = Math.max(h, 1e-4); this.t += h; const h2 = h * h;
    for (let r = 1; r < R; r++) for (let c = 0; c < C; c++) { const i = (r * C + c) * 3, w = Math.sin(this.t * 2.3 + c * 1.1 + r * .8) * .8 + Math.sin(this.t * 3.7 + c * .6) * .5; for (let a = 0; a < 3; a++) { const v = Math.max(-.5, Math.min(.5, (q[i + a] - b[i + a]) * k)); b[i + a] = q[i + a]; q[i + a] += v; } q[i] += (Bx * (1.2 + w) + w * .5) * h2; q[i + 1] -= 25 * s * h2; q[i + 2] += Bz * (1.2 + w) * h2; }
    for (let c = 0; c < C; c++) { q[c * 3] = A[c].x; q[c * 3 + 1] = A[c].y; q[c * 3 + 2] = A[c].z; }
    for (let it = 0; it < 3; it++) for (let r = 1; r < R; r++) {
      const gap = W * (1 + (o.flare - 1) * r / (R - 1)) / (C - 1);
      for (let c = 0; c < C - 1; c++) { const i = (r * C + c) * 3, j = i + 3, dx = q[j] - q[i], dy = q[j + 1] - q[i + 1], dz = q[j + 2] - q[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, f = (d - gap) / d * .5; q[i] += dx * f; q[i + 1] += dy * f; q[i + 2] += dz * f; q[j] -= dx * f; q[j + 1] -= dy * f; q[j + 2] -= dz * f; }
      for (let c = 0; c < C; c++) {
        const i = (r * C + c) * 3, j = i - C * 3, y = q[i + 1], under = y < A[c].y; const t = Math.min(1, r / 3), ox = mx + (cx - mx) * t, oz = mz + (cz - mz) * t, ex = q[i] - ox, ez = q[i + 2] - oz, side = (ex * X.x + ez * X.z) / s, back = (ex * Bx + ez * Bz) / s, need = .13 + .13 * t + (o.fat || 0) - Math.min(.3, side * side * 1.1); if (under && back < need) { const f = (need - back) * s; q[i] += Bx * f; q[i + 2] += Bz * f; }
        const dx = q[i] - q[j], dy = q[i + 1] - q[j + 1], dz = q[i + 2] - q[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, l = (r === R - 1 ? ht * .3 : r === R - 2 ? ht * .05 : r === R - 3 ? ht * L[c] : ht) * s / d; q[i] = q[j] + dx * l; q[i + 1] = Math.max(.05, q[j + 1] + dy * l); q[i + 2] = q[j + 2] + dz * l;
      }
    }
    const ya = root.rotation.y, cs = Math.cos(ya) / s, sn = Math.sin(ya) / s; for (let i = 0; i < q.length; i += 3) { const x = q[i] - cx, z = q[i + 2] - cz; p[i] = x * cs - z * sn; p[i + 1] = (q[i + 1] - root.position.y) / s; p[i + 2] = x * sn + z * cs; } this.smooth(); this.g.attributes.position.needsUpdate = true; smoothNormals(this.g);
  }
  smooth() {
    const { C, R, F, G, p, d } = this, at = (r, c, a) => p[(Math.min(R - 1, Math.max(0, r)) * C + Math.min(C - 1, Math.max(0, c))) * 3 + a], mid = (a, b, c, e) => (b + c) * .5625 - (a + e) * .0625;
    for (let r = 0; r < G; r += 2) for (let c = 0; c < F; c++) for (let a = 0; a < 3; a++) { const i = r >> 1, j = c >> 1; d[(r * F + c) * 3 + a] = c & 1 ? mid(at(i, j - 1, a), at(i, j, a), at(i, j + 1, a), at(i, j + 2, a)) : at(i, j, a); }
    for (let r = 1; r < G; r += 2) for (let c = 0; c < F * 3; c++) { const w = F * 3, i = r * w + c, u = i - w, v = i + w; d[i] = mid(r > 2 ? d[u - 2 * w] : d[u], d[u], d[v], r < G - 2 ? d[v + 2 * w] : d[v]); }
    for (let r = 1; r < G; r++) for (let c = 0; c < F; c++) { const k = Math.sin(c * 1.9 + .6 + Math.sin(this.t * 1.3 + r * .3) * .25) * .034 * r / G, i = (r * F + c) * 3; d[i + 1] += k * .5; d[i + 2] += k; }
  }
}
// ---------------------------------------------------------------- the rig
const BODY = new Map(); // merged geometry is shared by every rig built from the same options
function build(o) {
  const key = JSON.stringify(o); if (BODY.has(key)) return BODY.get(key); const K = {}, loose = []; for (const n of JN) K[n] = new Kit(); sd = 9;
  const F = (type, on, x, y, z, k = 0, leg) => { const kit = new Kit(); loose.push({ type, on: JN.find(n => K[n] === on), x, y, z, k, leg, kit }); return kit; };
  const cloak = ({ glass: blot, crown: blot, beard: giant, hood: wanderer }[o.head] || swordsman)(o, K, F);
  if (o.head !== 'glass' && o.head !== 'crown') { const small = a => { for (let i = 0; i < a.length; i++) a[i] *= .92; }; small(K.head.p); for (const l of loose) if (JN[l.on] === 'head') { small(l.kit.p); l.y *= .92; l.z *= .92; } } // people have smaller heads than masks do
  const r = { joints: JN.filter(n => !K[n].empty).map(n => [n, K[n].geometry()]), loose: loose.map(l => ({ ...l, geo: l.kit.geometry(), kit: null })), cloak }; BODY.set(key, r); return r;
}
const DOWN = new THREE.Vector3(0, -1, 0), QT = new THREE.Quaternion();
export class Rig {
  constructor(o) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.j = {}; this.cur = P(); this.clip = null; this.ct = 0; this.cd = 1; this.phase = 0; this.run = 0; this.flash = 0; this.mats = []; this.time = 0; this.sway = 0;
    const w = o.bulk || 1, B = build(o), mat = facet(o.glow, 0, {}, 4, true); this.mats.push(mat);
    const J = (n, p, x, y, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = 'YXZ'; p.add(g); this.j[n] = g; return g; };
    const hips = J('hips', this.body, 0, .95), sp = J('spine', hips, 0, .08); J('head', sp, 0, .55);
    for (const [s, k] of [['L', 1], ['R', -1]]) { const a = J('arm' + s, sp, .27 * w * k, .43), f = J('fore' + s, a, 0, -.31); J('hand' + s, f, 0, -.29); const l = J('leg' + s, hips, .11 * w * k, -.05); J('shin' + s, l, 0, -.44); }
    const M = (p, g) => { const q = new THREE.Mesh(g, mat); q.castShadow = true; p.add(q); return q; }; for (const [n, g] of B.joints) M(this.j[n], g);
    this.loose = B.loose.map(l => { const q = M(this.j[l.on], l.geo); q.position.set(l.x, l.y, l.z); return { q, type: l.type, k: l.k, leg: l.leg }; });
    if (B.cloak) { this.cloak = new Cloak(B.cloak, mat); this.root.add(this.cloak.mesh); }
    this.blades = []; for (const [h, kind] of o.weapons) { const g = weapon(o.head === 'crown' && kind === 'scythe' ? 'stain' : kind, o.glow); this.j['hand' + h].add(g); this.blades.push(g); }
    this.root.scale.setScalar(o.scale || 1);
  }
  play(c, d) { this.clip = typeof c === 'string' ? CL[c] : c; this.ct = 0; this.cd = d || 1; this.name = typeof c === 'string' ? c : 'own'; } // a clip name, or a clip made with clip() in moves/common.js
  stop() { this.clip = null; this.name = null; }
  update(dt, k = 24) {
    let p; this.ct += dt;
    if (this.clip) p = sample(this.clip, Math.min(1, this.ct / this.cd));
    else {
      const r = this.run, s = Math.sin(this.phase), c = Math.cos(this.phase), b = Math.sin(this.ct * 2) * .03 * (1 - r); this.phase += dt * (6 + 6 * r) * (r > .05 ? 1 : 0);
      p = tmp; const I = IDLE; for (let i = 0; i < LEN; i++) p[i] = I[i]; const set = (n, x) => { const i = JN.indexOf(n) * 3; p[i] = p[i] * (1 - r) + x * r; };
      set('legL', -s * 1 - .1); set('legR', s * 1 - .1); set('shinL', .35 + Math.max(0, c) * 1.1); set('shinR', .35 + Math.max(0, -c) * 1.1); set('armL', s * .7 + .15); set('armR', -s * .5 + .3); set('spine', .42); p[3] += b; p[HY] = -.06 + Math.abs(c) * .07 * r;
    }
    const e = 1 - Math.exp(-k * dt); for (let i = 0; i < SP; i++) this.cur[i] += (p[i] - this.cur[i]) * e; this.cur[SP] = p[SP];
    for (let i = 0; i < JN.length; i++) this.j[JN[i]].rotation.set(this.cur[i * 3], this.cur[i * 3 + 1], this.cur[i * 3 + 2]);
    this.j.hips.position.y = .95 + this.cur[HY]; this.body.rotation.y = this.cur[SP];
    if (this.flash > 0 || this._f) { this.flash = Math.max(0, this.flash - dt * 6); this._f = this.flash > 0; for (const m of this.mats) m.emissive.setScalar(this.flash * .42); }
    // Secondary motion: tassets ride on the thighs, dangles trail, the cloak is simulated
    this.time += dt; const t = this.time, lL = this.j.legL.rotation.x, lR = this.j.legR.rotation.x, kf = 1 - Math.exp(-14 * dt); this.sway += (this.run - this.sway) * (1 - Math.exp(-6 * dt));
    for (const l of this.loose) {
      if (l.type === 'hang') { this.hang(l, dt); continue; }
      const g = l.leg === 'legL' ? lL : l.leg === 'legR' ? lR : Math.min(lL, lR), r = l.q.rotation; let x = 0;
      if (l.type === 'front') x = Math.min(0, g) * .92; else if (l.type === 'back') x = Math.max(0, g) * .9 + this.sway * .3 + Math.sin(t * 7 + g) * .05 * this.sway; else if (l.type === 'side') { x = g * .45; r.z = l.k * (.04 + Math.abs(g) * .16); } else if (l.type === 'swing') x = l.k * (this.sway * .9 + Math.sin(t * (2 + this.sway * 7)) * (.06 + this.sway * .14)); else if (l.type === 'sail') { r.y = Math.sin(t * 3.1) * .22 + this.sway * .9; r.z = Math.sin(t * 2.3) * .04; }
      r.x += (x - r.x) * kf;
    }
    if (this.cloak) this.cloak.update(this, dt);
  }
  // A small pendulum: whatever the limb does, the part falls towards the ground, trails behind a movement and stirs in the air. k leans it out behind the body.
  hang(l, dt) {
    const q = l.q, s = Math.max(.02, this.root.scale.x), h = Math.min(dt, .033), a = this.root.rotation.y + this.body.rotation.y, T = l.tip ||= new THREE.Vector3(), O = l.was ||= new THREE.Vector3(); V.setFromMatrixPosition(q.matrixWorld);
    if (!l.on || T.distanceToSquared(V) > 4) { l.on = true; T.copy(V); T.y -= .5 * s; O.copy(T); }
    V2.copy(T).sub(O).multiplyScalar(Math.exp(-3 * h)); if (V2.length() > .35) V2.setLength(.35); O.copy(T); T.add(V2); const w = (l.k + Math.sin(this.time * 1.9 + V.x) * .07) * 15 * h * h; T.y -= 15 * s * h * h; T.x -= Math.sin(a) * w * s; T.z -= Math.cos(a) * w * s;
    T.sub(V).setLength(.5 * s); V3.copy(T).normalize(); T.add(V); QT.identity(); for (let p = q.parent; p; p = p.parent) QT.premultiply(p.quaternion); q.quaternion.setFromUnitVectors(DOWN, V3.applyQuaternion(QT.invert()));
  }
}
const IDLE = P();
// What a hero's body is painted with (see src/heroes)
export const PAINT = { PALE, LINEN, STEEL, IRON, BLACK, BRONZE, DARKB, ROPE, RED, BAMBOO, INK, WET, MASK }, PARTS = { face, mask, shoe, thigh, calf, fist, robeTop, lapels, obi, rod, knob, wrapped, tassel, lantern, bx, cy, ic, to };
