// Ink left hanging in the air: brushstrokes written along a path, and the wet outline a fast warrior leaves behind.
import * as THREE from 'three';
import { SEE } from './rig.js';
const TAU = Math.PI * 2, M = 44, V = new THREE.Vector3(), mixInk = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
// ---------------------------------------------------------------- paths
// Points are [left, up, forward] in metres from the warrior. Angles are in turns: 0 ahead, .25 to the left.
export const PATH = {
  // Round the body: from and to in turns (more than 1 for a spiral), r and y may each be a number or [start, end], tilt leans the circle sideways, pitch forwards
  round: ({ r = 3, y = 1.1, from = -.3, to = .3, tilt = 0, pitch = 0, n = 0 }) => { const m = n || Math.max(6, Math.ceil(Math.abs(to - from) * 16)), g = (v, u) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * u : v; return Array.from({ length: m + 1 }, (_, i) => { const u = i / m, a = (from + (to - from) * u) * TAU, R = g(r, u), x = Math.sin(a) * R, z = Math.cos(a) * R; return [x, Math.max(.08, g(y, u) + x * tilt - z * pitch), z]; }); },
  // One cut from a to b, bowed out by bow [left, up, forward]
  cut: (a, b, bow = [0, 0, .8], n = 8) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, k = Math.sin(u * Math.PI); return a.map((v, j) => v + (b[j] - v) * u + bow[j] * k); }),
  // An upright wheel beside or ahead of the body
  wheel: ({ r = 1.6, x = 0, y = 1.6, z = 1.4, from = .25, to = 1.1, flat = 1, turn = 0, n = 0 }) => { const m = n || Math.max(6, Math.ceil(Math.abs(to - from) * 16)); return Array.from({ length: m + 1 }, (_, i) => { const a = (from + (to - from) * i / m) * TAU, p = Math.cos(a) * r * flat; return [x + p * Math.sin(turn * TAU), Math.max(.08, y + Math.sin(a) * r), z + p * Math.cos(turn * TAU)]; }); },
  // Straight ahead with a shake in it, like a dry flick
  dart: (from = .5, to = 6, y = 1.2, x = 0, shake = .06) => Array.from({ length: 8 }, (_, i) => { const u = i / 7; return [x + Math.sin(i * 2.3) * shake * u, y + Math.cos(i * 1.7) * shake * u, from + (to - from) * u]; }),
};
// ---------------------------------------------------------------- strokes
export class Strokes {
  constructor(scene, noise, n = 26) {
    this.i = 0; this.all = Array.from({ length: n }, () => {
      const g = new THREE.BufferGeometry(), p = new Float32Array((M + 1) * 6), t = new Float32Array((M + 1) * 6), a = new Float32Array((M + 1) * 6), ix = []; for (let i = 0; i <= M; i++) for (const s of [0, 1]) a.set([i / M, s * 2 - 1, 0], (i * 2 + s) * 3); for (let i = 0; i < M; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('tn', new THREE.BufferAttribute(t, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 3)); g.setIndex(ix);
      const u = { uN: noise, uSee: SEE.at, uSeeR: SEE.size, w: { value: .3 }, q: { value: new THREE.Vector4() }, k: { value: new THREE.Vector4() }, f: { value: new THREE.Vector4() }, off: { value: new THREE.Vector3() } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mixInk, uniforms: u,
        // q: how far it is written, how dry, seed, red. k: root and tip width, length, spread. f: fixed facing, w 1 to use it
        vertexShader: `attribute vec3 tn,a; uniform float w; uniform vec4 q,k,f; uniform vec3 off; varying vec3 v; varying float z; void main(){ vec3 p=position+off, d=normalize(cameraPosition-p), n=mix(d,f.xyz,f.w), s=cross(normalize(tn),n); float L=length(s); s/=max(L,.12); float x=a.x, body=mix(k.x,1.,smoothstep(0.,.22,x))*mix(1.,k.y,smoothstep(.45,1.,x)); body*=.88+.12*sin(x*k.z*1.9+q.z*30.); p+=s*a.y*w*body*(1.+k.w*q.y*.35); v=vec3(x,a.y,x*k.z); vec4 e=viewMatrix*vec4(p,1.); z=-e.z; gl_Position=projectionMatrix*e; }`,
        fragmentShader: `uniform sampler2D uN; uniform vec4 q,uSee; uniform float uSeeR; varying vec3 v; varying float z; void main(){ float y=v.y*.5+.5; vec2 s=vec2(q.z*7.,q.z*3.);
float b=texture2D(uN,vec2(v.z*.006,y*.42)+s).g, f=texture2D(uN,vec2(v.z*.012,y*.30)+s.yx).b, n=texture2D(uN,vec2(v.z*.05,y*.35)+s).r, e=1.-abs(v.y); float h=b*.55+f*.3+n*.25; // hairs run the length of the stroke
if(v.x>q.x-.06*b*(1.-smoothstep(.95,1.03,q.x))||v.x<.03*v.y*v.y+.03*f) discard; float dr=.14+.46*pow(v.x,1.7)+q.y*1.05+(1.-smoothstep(0.,.5,e))*.34; float k=smoothstep(dr-.06,dr+.08,h+.16*(1.-smoothstep(.0,.5,v.x)))*smoothstep(0.,.06,e+(n-.5)*.16);
if(uSeeR>0.&&z<uSee.z+.4){ float o=length((gl_FragCoord.xy-uSee.xy)*vec2(1.7,1.)/uSeeR); k*=mix(smoothstep(.3,.62,o-(b-.5)*.2),1.,smoothstep(-.5,.4,z-uSee.z)); } // never over the warrior
if(k<.02) discard; vec3 c=mix(vec3(.013,.012,.015),vec3(.60,.035,.016),q.w); gl_FragColor=vec4(c*k,k); }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); return { m, u, g, p, t, l: 0 };
    });
  }
  // pts: world points. w: half width at its widest. grow: seconds to write it, hold: seconds before it dries, dry: seconds to dry away.
  // root, tip: width at either end (0 to 1). red: cinnabar, for danger or a killing blow. face: a fixed direction the stroke's flat side looks, else it turns to the camera. drift: how it floats, metres a second.
  add(pts, { w = .28, grow = .1, hold = .16, dry = .5, root = .35, tip = .1, red = false, face = null, drift = [0, .15, 0], delay = 0 } = {}) {
    const s = this.all[this.i = (this.i + 1) % this.all.length], n = pts.length, P = s.p, T = s.t, q = i => pts[Math.min(n - 1, Math.max(0, i))]; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    for (let i = 0; i <= M; i++) { const x = i / M * (n - 1), j = Math.min(n - 2, x | 0), f = x - j, f2 = f * f, f3 = f2 * f, A = q(j - 1), B = q(j), C = q(j + 1), D = q(j + 2); for (let c = 0; c < 3; c++) { const v = .5 * (2 * B[c] + (C[c] - A[c]) * f + (2 * A[c] - 5 * B[c] + 4 * C[c] - D[c]) * f2 + (3 * B[c] - A[c] - 3 * C[c] + D[c]) * f3), d = .5 * (C[c] - A[c] + 2 * (2 * A[c] - 5 * B[c] + 4 * C[c] - D[c]) * f + 3 * (3 * B[c] - A[c] - 3 * C[c] + D[c]) * f2); P[i * 6 + c] = P[i * 6 + 3 + c] = v; T[i * 6 + c] = T[i * 6 + 3 + c] = d; } }
    s.g.attributes.position.needsUpdate = s.g.attributes.tn.needsUpdate = true; s.age = -delay; s.grow = grow; s.hold = hold; s.dry = dry; s.l = grow + hold + dry; s.drift = drift; s.u.w.value = w; s.u.q.value.set(0, 0, Math.random(), red ? 1 : 0); s.u.k.value.set(root, tip, len, 1); if (face) s.u.f.value.set(...face, 1); else s.u.f.value.set(0, 1, 0, 0); s.u.off.value.set(0, 0, 0); return s;
  }
  update(dt) { for (const s of this.all) { if (s.l <= 0) { s.m.visible = false; continue; } s.age += dt; const a = s.age; s.m.visible = a >= 0; if (a < 0) continue; const d = Math.max(0, a - s.grow - s.hold) / s.dry; s.u.q.value.x = Math.min(1.03, .04 + a / s.grow); s.u.q.value.y = d; s.u.off.value.addScaledVector(V.set(...s.drift), dt); if (d >= 1) { s.l = 0; s.m.visible = false; } } }
  clear() { for (const s of this.all) { s.l = 0; s.m.visible = false; } }
}
// ---------------------------------------------------------------- afterimages
// A frozen copy of the hero drawn only at its edges, as if the outline had been inked and the warrior had already left
export class Ghosts {
  constructor(scene, noise, n = 5) { this.scene = scene; this.noise = noise; this.n = n; this.i = 0; this.all = []; }
  mat(skin) {
    return new THREE.ShaderMaterial({ ...mixInk, side: THREE.FrontSide, uniforms: { uN: this.noise, q: { value: new THREE.Vector4() } }, vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 n,p; varying vec2 s; void main(){\n${skin ? '#include <skinbase_vertex>\n' : ''}vec3 transformed=position, objectNormal=normal; ${skin ? '\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n' : ''} vec4 m=modelViewMatrix*vec4(transformed,1.); n=normalMatrix*objectNormal; p=-m.xyz; s=position.xy*vec2(1.,.6)+position.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D uN; uniform vec4 q; varying vec3 n,p; varying vec2 s; void main(){ float r=1.-abs(dot(normalize(n),normalize(p))), h=texture2D(uN,s*.8+q.z).r*.6+texture2D(uN,s*2.3+q.z).g*.4; float k=smoothstep(.42,.8,r+(h-.5)*.5)*.95+.10; k*=smoothstep(q.x*1.25-.15,q.x*1.25+.1,h); if(k<.02) discard; k*=q.y; gl_FragColor=vec4(mix(vec3(.02,.019,.022),vec3(.6,.035,.016),q.w)*k,k); }` });
  }
  add(rig, { life = .45, red = false, ink = .8 } = {}) {
    if (!rig.skeleton) return; let e = this.all[this.i]; if (e && e.rig !== rig) { this.drop(); e = null; } if (!e) {
      const bones = rig.bones.map(() => new THREE.Bone()), sk = new THREE.Skeleton(bones, rig.skeleton.boneInverses), m = new THREE.SkinnedMesh(rig.mesh.geometry, this.mat(true)); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m); const cloth = rig.drapes.map(d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.d.length), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(d.d.length), 3)); g.setIndex(d.g.index); const c = new THREE.Mesh(g, this.mat(false)); c.material.side = THREE.DoubleSide; c.matrixAutoUpdate = false; c.frustumCulled = false; c.renderOrder = 4; this.scene.add(c); return c; }); e = this.all[this.i] = { rig, m, bones, cloth, l: 0 };
    }
    this.i = (this.i + 1) % this.n; e.bones.forEach((b, i) => b.matrixWorld.copy(rig.bones[i].matrixWorld)); e.cloth.forEach((c, i) => { const d = rig.drapes[i].g.attributes; c.geometry.attributes.position.array.set(d.position.array); c.geometry.attributes.normal.array.set(d.normal.array); c.geometry.attributes.position.needsUpdate = c.geometry.attributes.normal.needsUpdate = true; c.matrix.copy(rig.root.matrixWorld); c.matrixWorldNeedsUpdate = true; });
    e.l = e.t = life; const s = Math.random(); for (const m of [e.m, ...e.cloth]) { m.material.uniforms.q.value.set(0, ink, s, red ? 1 : 0); m.visible = true; }
  }
  update(dt) { for (const e of this.all) { if (e.l <= 0) continue; e.l -= dt; const u = 1 - Math.max(0, e.l) / e.t; for (const m of [e.m, ...e.cloth]) { m.material.uniforms.q.value.x = u; if (e.l <= 0) m.visible = false; } } }
  drop() { for (const e of this.all) { for (const m of [e.m, ...e.cloth]) { this.scene.remove(m); m.material.dispose(); } for (const c of e.cloth) c.geometry.dispose(); e.m.skeleton.dispose(); } this.all = []; this.i = 0; }
}
