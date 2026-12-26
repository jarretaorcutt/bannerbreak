// Ink scenery: wind-bent pines, scholar's rocks, pavilions, lanterns, bamboo, grass, and a ring of karst peaks standing in mist.
// Shapes come from art.js. Everything here is placement and paint, and it lands the same way every time.
import * as THREE from 'three';
import { G, TAU } from './state.js';
import { art } from './art.js';
// ---------------------------------------------------------------- paint
// Dry-brush streaks, taller than wide: r broad strokes, g fine bristle marks, b mottling, a blots for melting away. Wraps on both sides.
function streaks(n = 128) {
  let s = 91; const R = () => (s = s * 16807 % 2147483647) / 2147483647, d = new Uint8Array(n * n * 4), lay = (a, b) => { const v = Float32Array.from({ length: a * b }, R); return (x, y) => { const p = x / n * a, q = y / n * b, i = p | 0, j = q | 0, f = (p - i) ** 2 * (3 - 2 * (p - i)), g = (q - j) ** 2 * (3 - 2 * (q - j)), at = (k, l) => v[(l % b) * a + k % a]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; }; };
  const A = lay(16, 4), B = lay(32, 7), C = lay(64, 10), D = lay(128, 20), E = lay(16, 16), F = lay(48, 48), cut = (v, a, b) => 255 * Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = cut(A(x, y) * .45 + B(x, y) * .55, .42, .74); d[o + 1] = cut(C(x, y) * .55 + D(x, y) * .45, .40, .72); d[o + 2] = 255 * (E(x, y) * .5 + F(x, y) * .5); d[o + 3] = 255 * E(x, y); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const U = { tInk: { value: null }, uT: { value: 0 } };
// grain: [strokes a metre across, strokes a metre up, strength]. thin: [height, gone, whole] things melt away in blots when the camera comes closer than whole.
// sway: how far the top moves. mist: peaks fade into the air from the foot up instead of taking the field's fog.
export function paint({ grain, thin, sway, mist, red, side = THREE.FrontSide, far }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side }), f = v => v.toFixed(4);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    let V = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; uniform float uT;'), F = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; uniform sampler2D tInk;');
    V = V.replace('#include <begin_vertex>', `#include <begin_vertex>
vS=(instanceMatrix*vec4(position,1.)).xyz; ${sway || far ? `{ vec3 o=instanceMatrix[3].xyz; float s2=dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
${far ? `transformed*=1.-smoothstep(${f(far * .7)},${f(far)},distance(o.xz,cameraPosition.xz));` : ''}
${sway ? `float b=position.y*position.y*${f(sway)}; vec3 w=vec3(.92,0.,.38)*b*(.55+sin(uT*1.7+o.x*.23+o.z*.31)+.35*sin(uT*4.3+o.x*1.9+position.y)); transformed+=(vec4(w,0.)*instanceMatrix).xyz/s2;` : ''} }` : ''}`);
    if (grain) F = F.replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 gn=abs(normalize(cross(dFdx(vS),dFdy(vS)))); vec2 k=vec2(${f(grain[0])},${f(grain[1])}); vec3 q=${mist ? 'texture2D(tInk,vec2(vS.x+vS.z,vS.y)*k).rgb' : 'mix(texture2D(tInk,vS.xy*k).rgb,texture2D(tInk,vS.zy*k+.37).rgb,smoothstep(.35,.65,gn.x/(gn.x+gn.z+1e-4)))'};
float side=1.-smoothstep(.55,.9,gn.y); diffuseColor.rgb*=1.-${f(grain[2])}*(q.r*.75+q.g*.5)*side; }`);
    if (thin) F = F.replace('#include <color_fragment>', `#include <color_fragment>
if(vS.y>${f(thin[0])}&&vViewPosition.z<${f(thin[2])}){ float q=fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))*.98+.01; if(q>smoothstep(${f(thin[1])},${f(thin[1] + (thin[2] - thin[1]) * .5)},vViewPosition.z)) discard; }`);
    // A peak is drawn by its contour: loaded brush at the edge and the crown, nearly dry down the middle
    if (mist) F = F.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float e=1.-abs(dot(normal,normalize(vViewPosition))); vec2 b=texture2D(tInk,vec2(vS.x+vS.z,vS.y*.3)*.021).rb; diffuseColor.rgb*=mix(1.75,.22,smoothstep(.18,.92,e+(b.x-.3)*.42))*(1.12-.5*smoothstep(.45,.62,b.y)); }');
    if (mist) F = F.replace('#include <fog_fragment>', `{ float fd=length(vFogP); vec2 a=vFogP.xz/fd; float w=sin(a.x*17.+a.y*9.+uT*.02)*3.+sin(a.x*41.-a.y*33.)*1.6, foot=1.-smoothstep(2.,30.,vS.y+w); float ff=1.-exp(-fd*fd*.0000135); ff=max(ff,foot*.6); gl_FragColor.rgb=mix(gl_FragColor.rgb,veil(vFogP/fd),ff); gl_FragColor.a=1.-smoothstep(.25,.95,foot); if(gl_FragColor.a<.1) discard; }`).replace('uniform sampler2D tInk;', 'uniform sampler2D tInk; uniform float uT;');
    // Cinnabar carries: red paint resists the haze that swallows everything else
    if (red) F = F.replace('#include <fog_fragment>', 'vec3 kept=gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,kept,smoothstep(.34,.12,vColor.g/max(vColor.r,1e-3))*.85);');
    s.vertexShader = V; s.fragmentShader = F;
  };
  if (mist) m.alphaToCoverage = true; // solid, so the sky behind costs nothing, yet a foot can still thin out sample by sample
  m.customProgramCacheKey = () => JSON.stringify([grain, thin, sway, mist, red, far]); return m;
}
export const inks = () => { U.tInk.value ??= streaks(); };
export const paints = () => { inks(); return { pine: paint({ grain: [.55, .28, .45], thin: [1.9, 3.6, 6.6], side: THREE.DoubleSide }), rock: paint({ grain: [.30, .13, .62], thin: [-1, 3.4, 6.6] }), karst: paint({ grain: [.034, .0125, .62], mist: true, side: THREE.DoubleSide }), pavilion: paint({ thin: [1.9, 3.6, 6.6], red: true, side: THREE.DoubleSide }), lantern: paint({ grain: [.8, .5, .35], side: THREE.DoubleSide }), bamboo: paint({ thin: [.5, 2.2, 5.5], sway: .0022, side: THREE.DoubleSide }), grass: paint({ sway: .10, far: 85, side: THREE.DoubleSide }) }; };
// ---------------------------------------------------------------- placement
export function scenery(scene, W, BASES, helpers = {}) {
  let s = helpers.seed || 4127; const R = (a = 1, b) => { s = s * 16807 % 2147483647; const u = s / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
  const mats = paints(), lists = {}, meshes = {}, solids = [], dummy = new THREE.Object3D();
  const put = (name, x, z, ry, sx, sy = sx, y = 0) => (lists[name] ||= []).push([x, y, z, ry, sx, sy]), solid = (x, z, r, h) => { const o = { x, z, r, h, fades: true }; solids.push(o); W.obstacles.push(o); };
  // How far a point lies from the middle of the nearest road, both as drawn (it wanders a little) and as the crow flies
  const roads = []; BASES.forEach((b, i) => b.link.forEach(l => { if (l > i) roads.push([b.x, b.z, BASES[l].x - b.x, BASES[l].z - b.z]); }));
  const road = (x, z) => { let d = 1e9; for (const [ax, az, ex, ez] of roads) { const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), w = Math.sin(u * 9 + ax) * 1.6 * Math.sin(u * Math.PI), px = x - ax - ex * u, pz = z - az - ez * u; d = Math.min(d, Math.hypot(px, pz), Math.hypot(px - w * ez / 60, pz + w * ex / 60)); } return d; };
  const base = (x, z) => Math.min(...BASES.map(b => Math.hypot(b.x - x, b.z - z) - b.r));
  const free = (x, z, r, gap) => Math.abs(x) < 110 && Math.abs(z) < 113 && base(x, z) > r + 6.5 && Math.abs(x) + Math.abs(z + 102) > 20 + r && road(x, z) > r + 3.2 && solids.every(o => Math.hypot(o.x - x, o.z - z) > Math.max(gap, o.r + r + 3));
  const WIND = -.32, KIND = { pine0: [.62, 6.6], pine1: [.7, 8.9], pine2: [.66, 5.8], rock0: [1.05, 5.3], rock1: [1.95, 3.6], rock2: [1.4, 7] };
  const stand = (n, x, z, k, ry) => { const [r, h] = KIND[n]; put(n, x, z, ry, k); solid(x, z, r * k, h * k); };
  // Three pavilions, each with a pine at its shoulder, in the open ground the player crosses most
  for (const [X, Z, ry] of [[-13.5, -48.5, .35], [-39, 41, 2.4], [36, 38, 1.2]]) for (let i = 0; i < 160; i++) { const x = X + Math.cos(i * 2.4) * i * .12, z = Z + Math.sin(i * 2.4) * i * .12; if (!free(x, z, 4.4, 8)) continue; put('pavilion', x, z, ry, 1); solid(x, z, 3.15, 7); stand('pine1', x + 5.2, z + 2.9, 1.02, WIND + .1); break; }
  // Pines lean with one wind; some grow out from beside a rock
  for (let i = 0, n = 0, p = 0; i < 900 && n < 32; i++) {
    const x = R(-110, 110), z = R(-113, 113); if (!free(x, z, 3, 13.5)) continue;
    if (p++ % 5 < 2) { const k = R(.85, 1.2), kr = R(.75, 1.1), v = 'rock' + (p % 3), a = R(TAU), r = KIND[v][0] * kr; stand('pine' + (p >> 1) % 3, x, z, k, WIND + R(-.5, .5)); stand(v, x + Math.cos(a) * (r + .45), z + Math.sin(a) * (r + .45), kr, R(TAU)); n += 2; }
    else if (p % 5 === 3) { stand('rock' + (p % 2 ? 2 : 0), x, z, R(.8, 1.25), R(TAU)); n++; } else { stand('pine' + p % 3, x, z, R(.85, 1.25), WIND + R(-.5, .5)); n++; }
  }
  for (let i = 0, n = 0; i < 300 && n < 7; i++) { const x = R(-104, 104), z = R(-108, 60); if (!free(x, z, 1.2, 11)) continue; n++; put('bamboo', x, z, WIND + R(-.4, .4), R(.85, 1.1)); solid(x, z, .95, 7); if (n % 2) { const a = R(TAU); put('bamboo', x + Math.cos(a) * .7, z + Math.sin(a) * .7, WIND + R(-.4, .4), R(.6, .8)); } }
  // Stone lanterns keep the roadside
  for (let i = 0, n = 0; i < 600 && n < 10; i++) { const [ax, az, ex, ez] = roads[i % roads.length], l = Math.hypot(ex, ez), u = R(.25, .75), q = (i & 8 ? 1 : -1) * 5.3, x = ax + ex * u + ez / l * q, z = az + ez * u - ex / l * q; if (road(x, z) > 7 || !free(x, z, .45, 6) || lists.lantern?.some(o => Math.hypot(o[0] - x, o[2] - z) < 30)) continue; n++; put('lantern', x, z, R(TAU), 1.12); solid(x, z, .5, 2.6); }
  // Peaks stand clear of the field's edge and part where the red sun hangs
  const sx = -.3303, sz = .9439, hills = [];
  for (let i = 0; i < 900 && hills.length < 38; i++) {
    const near = hills.length < 13, a = R(TAU), d = near ? R(135, 175) : R(170, 230), k = near ? R(.5, .72) : R(.7, 1.05), h = k * R(1, 1.28), w = 21 * k, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 122 + w && Math.abs(z) < 126 + w) continue;
    if (x * sx + z * sz > 0 && Math.abs(x * sz - z * sx) < 62 + w) continue; if (hills.some(o => Math.hypot(o[0] - x, o[1] - z) < (o[2] + w) * .92)) continue; hills.push([x, z, w]); put('karst' + hills.length % 3, x, z, R(TAU), k, h, -1.5);
  }
  // Grass grows in drifts: along the roads, around the feet of rocks, and here and there in the open
  for (let i = 0, n = 0; i < 4000 && n < 1500; i++) {
    let x, z; const o = solids[R(solids.length) | 0], a = R(TAU); if (i % 5 < 2) { const d = o.r + R(.25, 1.6); x = o.x + Math.cos(a) * d; z = o.z + Math.sin(a) * d; } else if (i % 5 < 4) { const [ax, az, ex, ez] = roads[R(roads.length) | 0], l = Math.hypot(ex, ez), u = R(), q = (R() < .5 ? 1 : -1) * R(3, 7.5); x = ax + ex * u + ez / l * q; z = az + ez * u - ex / l * q; } else { x = R(-112, 112); z = R(-115, 115); }
    const m = 2 + R(6) | 0, big = R(.55, 1.05); for (let j = 0; j < m && n < 1500; j++) { const d = j ? R(.25, 1.5) : 0, b = R(TAU), X = x + Math.cos(b) * d, Z = z + Math.sin(b) * d; if (road(X, Z) < 2.3 || base(X, Z) < 1.6 || solids.some(q => Math.hypot(q.x - X, q.z - Z) < q.r * .9)) continue; n++; const k = big * R(.6, 1.1) * (1 - d * .22); put('grass', X, Z, WIND + R(-.9, .9), k, k * R(.8, 1.25)); }
  }
  const M = new THREE.Matrix4(); let tris = 0;
  for (const name in lists) {
    const L = lists[name], kind = name.replace(/\d/, ''), g = art(name), I = meshes[name] = new THREE.InstancedMesh(g, mats[kind], L.length), distant = kind === 'karst', soft = kind === 'grass';
    L.forEach(([x, y, z, ry, k, ky], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(k, ky, k); dummy.updateMatrix(); I.setMatrixAt(i, M.copy(dummy.matrix)); });
    I.castShadow = !distant && !soft; I.receiveShadow = !distant && !soft; I.frustumCulled = false; I.name = name; scene.add(I); tris += g.index.count / 3 * L.length;
  }
  meshes.grass.onBeforeRender = () => { U.uT.value = G.time % 3600; };
  return { meshes, solids, tris };
}
