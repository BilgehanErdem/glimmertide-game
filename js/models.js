// Every model in the game is built here from simple shapes: no image or model files.
import * as THREE from 'three';
import { sky } from './terrain.js';
import { makeGear } from './gear.js';

const { PI } = Math;
export const flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const soft = new THREE.MeshLambertMaterial({ vertexColors: true });
export const windy = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
windy.onBeforeCompile = s => {
  s.uniforms.wt = sky.time;
  s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;
      transformed.x+=sin(wt*1.7+ph)*position.y*position.y*.006;
      transformed.z+=cos(wt*1.3+ph)*position.y*position.y*.005;
    #endif`);
  // leaves between the camera and the hero dissolve instead of blocking the view
  s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    float near=length(vViewPosition); if(near<7.){ float d=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); if(d>smoothstep(3.,7.,near)*.95+.04) discard; }`);
};

const G = {
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  ball: (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h),
  rock: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cyl: (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n),
  cone: (r, h, n = 7) => new THREE.ConeGeometry(r, h, n),
  ring: (r, t, n = 16, arc = PI * 2) => new THREE.TorusGeometry(r, t, 6, n, arc),
  pill: (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10),
};
export { G };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3();
// parts: [geometry, colour, position, rotation, scale] merged into one coloured geometry.
export function kit(parts) {
  const pos = [], nor = [], col = [], c = new THREE.Color();
  for (const [geo, colour, p = [0, 0, 0], r = [0, 0, 0], s = 1] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    W.set(...(Array.isArray(s) ? s : [s, s, s]));
    g.applyMatrix4(M.compose(V.set(...p), Q.setFromEuler(E.set(...r)), W));
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    c.set(colour);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
export function mesh(parts, mat = flat, shadow = true) {
  const m = new THREE.Mesh(kit(parts), mat);
  m.castShadow = m.receiveShadow = shadow;
  return m;
}
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };

/* ---------- plants and rocks (geometry only, drawn as instances) ---------- */
export const PLANT = {
  oak: () => kit([
    [G.cyl(0.28, 0.45, 2.6, 6), '#7a5238', [0, 1.3, 0]],
    [G.rock(1.7, 1), '#6fae45', [0, 3.6, 0], [0.3, 0, 0], [1.1, 0.9, 1.1]],
    [G.rock(1.15, 1), '#86c24e', [0.9, 4.4, 0.3]], [G.rock(1.1, 1), '#5c9b43', [-0.9, 4.1, -0.4]],
  ]),
  pine: () => kit([
    [G.cyl(0.2, 0.34, 1.6, 6), '#5f4436', [0, 0.8, 0]],
    [G.cone(1.7, 2.2), '#2f7a63', [0, 2.3, 0]], [G.cone(1.35, 1.9), '#3b8c6d', [0, 3.6, 0], [0, 0.5, 0]],
    [G.cone(0.95, 1.7), '#e9f3f5', [0, 4.8, 0], [0, 1, 0]],
  ]),
  giant: () => kit([
    [G.cyl(0.6, 1.25, 7, 7), '#5b4553', [0, 3.5, 0]],
    [G.cone(0.5, 2.2, 5), '#5b4553', [1.1, 0.5, 0.3], [0, 0, 0.9]], [G.cone(0.5, 2.2, 5), '#5b4553', [-1, 0.5, 0.5], [0, 0, -0.9]],
    [G.rock(3.2, 1), '#2f8f6d', [0, 8.4, 0], [0, 0, 0], [1.1, 0.75, 1.1]],
    [G.rock(2.1, 1), '#3ca57a', [1.7, 9.7, 0.5]], [G.rock(2.2, 1), '#267a62', [-1.8, 9.3, -0.7]],
  ]),
  palm: () => kit([
    [G.cyl(0.2, 0.3, 2.4, 6), '#a9774a', [0.1, 1.2, 0], [0, 0, -0.1]], [G.cyl(0.15, 0.21, 2.4, 6), '#b98654', [0.5, 3.4, 0], [0, 0, -0.24]],
    ...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 7 * PI * 2; return [G.cone(0.42, 2.9, 4), i % 2 ? '#4fa85a' : '#67bd5f', [0.8 + Math.cos(a) * 1.25, 4.45, Math.sin(a) * 1.25], [0, -a, -PI / 2 - 0.35], [1, 1, 0.8]]; }),
    [G.ball(0.2, 6, 5), '#6b452d', [0.95, 4.2, 0.25]], [G.ball(0.2, 6, 5), '#6b452d', [0.65, 4.2, -0.2]],
  ]),
  rock: () => kit([[G.rock(1), '#8d8995', [0, 0.35, 0], [0.4, 0.2, 0.1], [1.2, 0.8, 1]], [G.rock(0.55), '#767284', [0.9, 0.15, 0.4], [1, 0, 0]]]),
  bush: () => kit([[G.rock(0.7, 1), '#5fa24a', [0, 0.4, 0]], [G.rock(0.5, 1), '#7dbb52', [0.55, 0.35, 0.2]], [G.ball(0.1, 5, 4), '#ff7d5c', [0.2, 0.95, 0.3]], [G.ball(0.1, 5, 4), '#ff7d5c', [-0.4, 0.75, 0.35]], [G.ball(0.1, 5, 4), '#ff7d5c', [0.7, 0.7, 0.45]]]),
  grass: () => kit([-0.5, 0, 0.5].map((r, i) => [G.cone(0.07, 0.62, 3), i % 2 ? '#a5d35f' : '#79b34b', [r * 0.3, 0.28, (i - 1) * 0.06], [0, r, -r * 0.6]])),
  flower: () => kit([[G.cyl(0.02, 0.02, 0.45, 3), '#5c9b43', [0, 0.22, 0]], [G.rock(0.13), '#ffffff', [0, 0.5, 0], [0, 0, 0], [1, 0.6, 1]], [G.rock(0.06), '#ffc93c', [0, 0.57, 0]]]),
};

/* ---------- buildings and props ---------- */
export function house(wall, roof) {
  return mesh([
    [G.box(6, 3.4, 5), wall, [0, 1.7, 0]], [G.box(6.2, 0.4, 5.2), '#8a7f7c', [0, 0.2, 0]],
    [G.cyl(3.85, 3.85, 6.8, 3), roof, [0, 4.78, 0], [-PI / 2, 0, PI / 2], [1, 1, 0.72]],
    [G.box(1.3, 2.2, 0.2), '#7a4b34', [0, 1.3, 2.55]], [G.ball(0.09, 6, 5), '#ffd166', [0.42, 1.3, 2.7]],
    [G.box(1.1, 1, 0.16), '#ffe9a8', [-1.9, 2, 2.53]], [G.box(1.1, 1, 0.16), '#ffe9a8', [1.9, 2, 2.53]],
    [G.box(1.3, 0.16, 0.3), '#fff6e4', [-1.9, 1.42, 2.6]], [G.box(1.3, 0.16, 0.3), '#fff6e4', [1.9, 1.42, 2.6]],
    [G.box(0.8, 2, 0.8), '#9b6a5b', [1.8, 6.1, -0.9]],
  ]);
}
export function lighthouse() {
  const parts = [[G.cyl(5, 5.4, 1, 14), '#8f8a94', [0, 0.3, 0]]];
  for (let i = 0; i < 6; i++) parts.push([G.cyl(3.5 - (i + 1) * 0.24, 3.5 - i * 0.24, 3, 14), i % 2 ? '#ff6f52' : '#fff4e2', [0, 2.2 + i * 3, 0]]);
  parts.push([G.cyl(3.2, 2.6, 0.6, 14), '#3c4a5a', [0, 19, 0]], [G.ring(3, 0.09, 20), '#3c4a5a', [0, 20.2, 0], [PI / 2, 0, 0]]);
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; parts.push([G.cyl(0.05, 0.05, 1, 4), '#3c4a5a', [Math.cos(a) * 3, 19.7, Math.sin(a) * 3]]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; parts.push([G.cyl(0.09, 0.09, 2.8, 4), '#3c4a5a', [Math.cos(a) * 1.7, 20.6, Math.sin(a) * 1.7]]); }
  parts.push([G.cone(2.5, 2.2, 14), '#ff6f52', [0, 23, 0]], [G.ball(0.3, 8, 6), '#ffd166', [0, 24.3, 0]]);
  parts.push([G.box(1.8, 2.8, 0.5), '#6b452d', [0, 2.1, 3.35]], [G.ring(0.95, 0.17, 10, PI), '#8f8a94', [0, 3.4, 3.5]]);
  [6, 11, 15].forEach((y, i) => parts.push([G.box(0.8, 1.2, 0.4), '#2f4858', [0, y, 3.05 - i * 0.42]]));
  const tower = mesh(parts);
  const lamp = new THREE.Mesh(G.rock(1, 1), new THREE.MeshBasicMaterial({ color: '#35424c' }));
  lamp.position.y = 20.6;
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe9a0', vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const cone = () => { // bright at the lamp, fading to nothing at the far end
    const g = new THREE.CylinderGeometry(0.6, 8, 90, 20, 1, true).translate(0, -45, 0), y = g.attributes.position, c = [];
    for (let i = 0; i < y.count; i++) c.push(...Array(3).fill(y.getY(i) > -1 ? 1 : 0));
    return g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  };
  const b1 = new THREE.Mesh(cone().rotateZ(PI / 2), beamMat), b2 = new THREE.Mesh(cone().rotateZ(-PI / 2), beamMat);
  const beams = group(b1, b2); beams.position.y = 20.6;
  const g = group(tower, lamp, beams);
  Object.assign(g.userData, { lamp, beams, beamMat });
  return g;
}
export const altar = () => mesh([
  [G.cyl(1.9, 2.2, 0.4, 10), '#8f8a94', [0, 0.2, 0]], [G.cyl(0.8, 1.1, 0.9, 8), '#b9b2b4', [0, 0.8, 0]], [G.cyl(1.2, 0.9, 0.25, 8), '#ffd166', [0, 1.35, 0]],
]);
export function dock(len) {
  const parts = [];
  for (let i = 0; i < len; i++) parts.push([G.box(3.6, 0.18, 0.86), i % 3 ? '#b98654' : '#a9774a', [0, 0, i]]);
  for (let i = 1; i < len; i += 4) for (const s of [-1.7, 1.7]) parts.push([G.cyl(0.16, 0.16, 4.2, 6), '#7a5238', [s, -1.2, i]]);
  return mesh(parts);
}
export const boat = colour => mesh([
  [G.ball(1, 10, 6), colour, [0, 0, 0], [0, 0, 0], [1.1, 0.7, 2.5]], [G.box(1.7, 0.1, 3.6), '#8a5f3f', [0, 0.32, 0]],
  [G.cyl(0.07, 0.07, 4, 5), '#7a5238', [0, 2.2, 0.2]], [G.cone(1.5, 3, 3), '#fff4e2', [0, 2.6, -0.3], [0, 0.5, 0], [0.12, 1, 0.9]],
]);
export const crate = () => mesh([[G.box(1.1, 1.1, 1.1), '#b98654', [0, 0.55, 0]], [G.box(1.18, 0.16, 1.18), '#8a5f3f', [0, 0.12, 0]], [G.box(1.18, 0.16, 1.18), '#8a5f3f', [0, 0.98, 0]]]);
export const column = (h, broken) => mesh([
  [G.box(2, 0.5, 2), '#cf9f63', [0, 0.25, 0]], [G.cyl(0.62, 0.72, h, 9), '#f0d09a', [0, h / 2 + 0.4, 0]],
  ...(broken ? [[G.rock(0.6), '#e0b87c', [0.1, h + 0.45, 0]]] : [[G.box(1.9, 0.5, 1.9), '#cf9f63', [0, h + 0.6, 0]]]),
]);
export const wall = (w, h, d) => mesh([[G.box(w, h, d), '#e3bb80', [0, h / 2, 0]], [G.box(w + 0.2, 0.35, d + 0.2), '#c8965a', [0, h, 0]], [G.box(w * 0.3, 0.6, d), '#e3bb80', [w * 0.25, h + 0.4, 0]]]);
export const bouncer = () => mesh([
  [G.cyl(0.4, 0.55, 1.1, 8), '#fbe9d0', [0, 0.5, 0]], [new THREE.SphereGeometry(1.7, 14, 7, 0, PI * 2, 0, PI / 2), '#ff6f7d', [0, 0.9, 0], [0, 0, 0], [1, 0.55, 1]],
  [G.cyl(1.65, 1.2, 0.2, 14), '#ffd9c4', [0, 0.85, 0]],
  ...[0, 1, 2, 3, 4].map(i => [G.ball(0.26, 7, 5), '#fff4e2', [Math.cos(i * 1.26) * 1, 1.62, Math.sin(i * 1.26) * 1], [0, 0, 0], [1, 0.4, 1]]),
], soft);
export const ledge = r => mesh([[G.cyl(r, r * 0.9, 0.5, 8), '#f4f8fb', [0, -0.25, 0]], [G.cone(r * 0.88, 1.7, 8), '#7f8fa6', [0, -1.3, 0], [PI, 0, 0]]]);
export function chest() {
  const base = mesh([[G.box(1.5, 0.8, 1), '#9a5f38', [0, 0.4, 0]], [G.box(0.16, 0.84, 1.06), '#ffd166', [-0.5, 0.4, 0]], [G.box(0.16, 0.84, 1.06), '#ffd166', [0.5, 0.4, 0]]]);
  const lid = mesh([[G.cyl(0.52, 0.52, 1.5, 10), '#b06f41', [0, 0, 0.5], [0, 0, PI / 2], [0.8, 1, 1]], [G.box(0.3, 0.36, 0.12), '#ffd166', [0, -0.05, 1.03]]]);
  lid.position.set(0, 0.8, -0.5);
  const g = group(base, lid); g.userData.lid = lid; return g;
}
export function campfire() {
  const base = mesh([
    ...[0, 1, 2, 3, 4, 5, 6].map(i => [G.rock(0.26), '#8d8995', [Math.cos(i * 0.9) * 0.85, 0.1, Math.sin(i * 0.9) * 0.85], [i, 0, 0]]),
    [G.cyl(0.11, 0.11, 1.3, 5), '#7a5238', [0, 0.25, 0], [0, 0, 1.2]], [G.cyl(0.11, 0.11, 1.3, 5), '#6b452d', [0, 0.25, 0], [1.2, 0, 0]],
  ]);
  const fl = flame(); fl.position.y = 0.3;
  const g = group(base, fl); g.userData.flame = fl; return g;
}
const fire1 = new THREE.MeshBasicMaterial({ color: '#ff8a3c' }), fire2 = new THREE.MeshBasicMaterial({ color: '#ffe28a' });
export const flame = () => group(new THREE.Mesh(G.cone(0.42, 1.2, 6).translate(0, 0.6, 0), fire1), new THREE.Mesh(G.cone(0.22, 0.75, 5).translate(0, 0.4, 0.12), fire2));

export function glyph(kind, colour) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'); g.translate(64, 64); g.fillStyle = '#4a3040'; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill();
  g.strokeStyle = g.fillStyle = colour; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (kind === 'Sun') { g.arc(0, 0, 17, 0, 7); g.fill(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a) * 43, Math.sin(a) * 43); } g.stroke(); }
  if (kind === 'Wave') { for (const y of [-20, 2, 24]) { g.moveTo(-40, y); g.bezierCurveTo(-20, y - 26, -14, y + 22, 2, y); g.bezierCurveTo(16, y - 24, 24, y + 20, 40, y - 4); } g.stroke(); }
  if (kind === 'Leaf') { g.moveTo(-30, 34); g.bezierCurveTo(-44, -22, 4, -46, 36, -36); g.bezierCurveTo(44, 4, 18, 40, -30, 34); g.fill(); g.strokeStyle = '#4a3040'; g.lineWidth = 6; g.beginPath(); g.moveTo(-34, 38); g.lineTo(20, -20); g.stroke(); }
  if (kind === 'Star') { for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = i % 2 ? 19 : 44; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function brazier(kind, colour) {
  const base = mesh([[G.cyl(0.5, 0.8, 1.5, 8), '#a57a55', [0, 0.75, 0]], [G.cyl(1, 0.55, 0.6, 8), '#5a4a58', [0, 1.75, 0]], [G.cyl(1.1, 1.2, 0.25, 8), '#cf9f63', [0, 0.12, 0]]]);
  const fl = flame(); fl.position.y = 1.9; fl.scale.setScalar(1.5); fl.visible = false;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(kind, colour) })); sign.position.y = 4.4; sign.scale.setScalar(1.3);
  const g = group(base, fl, sign); g.userData.flame = fl; return g;
}
export const tablet = () => mesh([[G.box(1.5, 2, 0.35), '#c8965a', [0, 1, 0], [-0.12, 0, 0]], [G.box(1.1, 0.12, 0.1), '#7a5238', [0, 1.5, 0.16], [-0.12, 0, 0]], [G.box(1.1, 0.12, 0.1), '#7a5238', [0, 1.15, 0.2], [-0.12, 0, 0]], [G.box(0.7, 0.12, 0.1), '#7a5238', [-0.2, 0.8, 0.24], [-0.12, 0, 0]]]);
export function cage() {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * PI * 2;
    parts.push([G.cone(0.24, 4.4, 5), i % 2 ? '#6b3f63' : '#54304f', [Math.cos(a) * 1.6, 1.8, Math.sin(a) * 1.6], [Math.sin(a) * -0.42, 0, Math.cos(a) * 0.42]]);
    parts.push([G.cone(0.1, 0.6, 4), '#c65b8a', [Math.cos(a) * 1.8, 1.4, Math.sin(a) * 1.8], [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4]]);
  }
  return mesh(parts);
}

const glowTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
})();
export function glow(colour, size, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); return s;
}
export function shard(colour) {
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62).scale(0.75, 1.5, 0.75), new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.65, flatShading: true }));
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 80, 10, 1, true).translate(0, 40, 0), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  const g = group(gem, glow(colour, 4), beacon); Object.assign(g.userData, { gem, beacon }); return g;
}
export const shellGeo = () => kit([
  ...[-2, -1, 0, 1, 2].map(i => [G.cone(0.13, 0.62, 5), i % 2 ? '#ffb347' : '#ffd166', [i * 0.12, 0.02 - Math.abs(i) * 0.035, 0], [0, 0, PI - i * 0.3], [1, 1, 0.55]]),
  [G.box(0.24, 0.13, 0.12), '#ff9142', [0, -0.3, 0]],
]);
export const heart = () => new THREE.Mesh(kit([[G.ball(0.24), '#ff5d5d', [-0.16, 0.1, 0]], [G.ball(0.24), '#ff5d5d', [0.16, 0.1, 0]], [G.cone(0.36, 0.5, 10), '#ff5d5d', [0, -0.2, 0], [PI, 0, 0], [1, 1, 0.65]]]), soft);

const FOOD = {
  apple: () => kit([[G.ball(0.3, 14, 10), '#e8392f', [0, 0, 0], [0, 0, 0], [1.05, 0.95, 1.05]], [G.ball(0.1, 8, 6), '#ff8a7a', [-0.13, 0.12, 0.2]], [G.cyl(0.025, 0.03, 0.2, 5), '#6b452d', [0, 0.34, 0], [0, 0, -0.2]], [G.ball(0.12, 8, 6), '#6fae45', [0.13, 0.38, 0], [0, 0, 0.5], [1.2, 0.35, 0.7]]]),
  water: () => kit([[G.cyl(0.2, 0.2, 0.46, 14), '#4fc3f0', [0, -0.05, 0]], [G.cyl(0.205, 0.205, 0.16, 14), '#ffffff', [0, -0.05, 0]], [G.cyl(0.09, 0.2, 0.14, 14), '#8fdcf7', [0, 0.25, 0]], [G.cyl(0.095, 0.095, 0.12, 10), '#2b6cb0', [0, 0.37, 0]]]),
}, foodGeo = {};
export const food = kind => new THREE.Mesh(foodGeo[kind] ||= FOOD[kind](), soft);

/* ---------- people ---------- */
// Hair styles for the hero. `top` is false when a hat covers the crown.
export const HAIR = {
  short: (c, top) => top ? [[G.ball(0.13, 8, 6), c, [0, 0.68, 0.12], [0.5, 0, 0], [0.7, 1.4, 0.9]]] : [],
  bun: (c, top) => [[G.ball(0.21, 10, 8), c, top ? [0, 0.74, -0.16] : [0, 0.3, -0.5]]],
  tails: c => [-1, 1].flatMap(s => [[G.ball(0.17, 10, 8), c, [s * 0.47, 0.3, -0.1]], [G.cone(0.15, 0.5, 9), c, [s * 0.54, 0.02, -0.1], [PI, 0, s * 0.2]], [G.ball(0.07, 7, 5), '#ffd166', [s * 0.41, 0.37, -0.09]]]),
  long: c => [[G.pill(0.33, 0.42), c, [0, 0.06, -0.2], [0, 0, 0], [1.15, 1, 0.62]], [G.ball(0.13, 8, 6), c, [-0.37, 0.12, 0.06], [0, 0, 0], [0.7, 2, 0.9]], [G.ball(0.13, 8, 6), c, [0.37, 0.12, 0.06], [0, 0, 0], [0.7, 2, 0.9]]],
  curly: (c, top) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i / 9 * PI * 1.36 + PI * 0.82; return [G.ball(0.17, 8, 6), c, [Math.cos(a) * 0.38, 0.32 + (i % 2) * 0.1, Math.sin(a) * 0.38 - 0.02]]; }).concat(top ? [[-0.2, 0.05], [0.2, 0.05], [0, -0.15], [0, 0.18]].map(([x, z]) => [G.ball(0.19, 8, 6), c, [x, 0.66, z]]) : []),
};
const GOLD = '#ffd166', spin = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * PI * 2, i));
// What each outfit adds to the hero. When each one is earned is decided in main.js.
export const OUTFIT = {
  traveller: { coat: '#2a7f98', trim: GOLD },
  sailor: { coat: '#f7f2e6', trim: '#2b4c7e', legs: '#2b4c7e', hairTop: false,
    headGear: [[G.cyl(0.38, 0.42, 0.12, 16), '#2b4c7e', [0, 0.6, -0.03]], [G.cyl(0.47, 0.4, 0.16, 16), '#ffffff', [0, 0.73, -0.03]], [G.ball(0.1, 8, 6), '#ff6f52', [0, 0.85, -0.03]]],
    bodyGear: [[G.box(0.34, 0.3, 0.05), '#2b4c7e', [0, 0.98, -0.27], [0.15, 0, 0]], [G.cone(0.1, 0.2, 4), '#ff6f52', [0, 0.93, 0.33], [PI, 0, 0]], ...[0.62, 0.84].map(y => [G.cyl(0.44 - (y - 0.55) * 0.25, 0.45 - (y - 0.55) * 0.25, 0.05, 14), '#2b4c7e', [0, y, 0]])] },
  ranger: { coat: '#4f8f3f', trim: '#b9e06f', legs: '#5b4636', cape: '#356b38', hairTop: false,
    headGear: [[new THREE.SphereGeometry(0.5, 18, 12, 0, PI * 2, 0, PI * 0.56), '#3f7d3a', [0, 0.31, -0.07], [-0.42, 0, 0]], [G.cone(0.24, 0.5, 9), '#3f7d3a', [0, 0.68, -0.38], [-1, 0, 0]], [G.ball(0.15, 8, 6), '#b9e06f', [0.36, 0.64, 0.12], [0.3, 0, -0.7], [0.45, 1.5, 0.25]], [G.ball(0.13, 8, 6), '#8fcf5a', [0.44, 0.54, 0.1], [0.3, 0, -1.2], [0.45, 1.5, 0.25]]] },
  explorer: { coat: '#d9a35f', trim: '#8a4b2a', legs: '#7a5238', hairTop: false,
    headGear: [[G.cyl(0.66, 0.7, 0.06, 18), '#9a5f38', [0, 0.54, 0]], [G.cyl(0.3, 0.41, 0.3, 14), '#a86a40', [0, 0.7, 0]], [G.cyl(0.415, 0.42, 0.08, 14), '#5a3426', [0, 0.6, 0]], ...[-0.15, 0.15].flatMap(x => [[G.cyl(0.13, 0.13, 0.08, 12), GOLD, [x, 0.66, 0.42], [PI / 2 - 0.2, 0, 0]], [G.cyl(0.095, 0.095, 0.1, 12), '#7fe0ee', [x, 0.66, 0.43], [PI / 2 - 0.2, 0, 0]]])],
    bodyGear: [[G.box(0.12, 0.86, 0.06), '#8a4b2a', [0, 0.84, 0.32], [-0.2, 0, 0.6]]] },
  frost: { coat: '#8fcdec', trim: '#ffffff', legs: '#4d6b8f',
    headGear: [[G.ring(0.45, 0.05, 16, PI), '#ffffff', [0, 0.3, 0]], [G.ball(0.17, 10, 8), '#5aa7d6', [-0.44, 0.27, 0], [0, 0, 0], [0.7, 1, 1]], [G.ball(0.17, 10, 8), '#5aa7d6', [0.44, 0.27, 0], [0, 0, 0], [0.7, 1, 1]]],
    bodyGear: [...spin(10, a => [G.ball(0.12, 7, 5), '#ffffff', [Math.cos(a) * 0.3, 1.08, Math.sin(a) * 0.3]]), ...spin(12, a => [G.ball(0.1, 7, 5), '#ffffff', [Math.cos(a) * 0.42, 0.5, Math.sin(a) * 0.42]]), [G.rock(0.09), '#ffffff', [0, 0.8, 0.37], [0, 0, 0], [1, 1, 0.4]]] },
  captain: { coat: '#a02f3f', trim: GOLD, legs: '#2b2230', hairTop: false,
    headGear: [[G.cyl(0.72, 0.5, 0.24, 3), '#2b2230', [0, 0.62, 0.02], [0, 0, 0]], [G.cyl(0.74, 0.72, 0.05, 3), GOLD, [0, 0.75, 0.02]], [G.ball(0.34, 12, 8), '#3a2f42', [0, 0.72, 0], [0, 0, 0], [1, 0.75, 1]], [G.cone(0.1, 0.62, 6), '#ff6f52', [-0.4, 0.95, -0.12], [-0.3, 0, 0.6]]],
    bodyGear: [...[0.62, 0.78, 0.94].map(y => [G.ball(0.045, 6, 5), GOLD, [0, y, 0.44 - (y - 0.5) * 0.28]]), ...[-1, 1].map(s => [G.ball(0.13, 8, 6), GOLD, [s * 0.31, 1.13, 0], [0, 0, 0], [1.1, 0.6, 1]])] },
  royal: { coat: '#ff8fa3', trim: GOLD, legs: '#fff4e2', cape: '#fff4e2', hairTop: false,
    headGear: [[G.cyl(0.37, 0.35, 0.14, 16), GOLD, [0, 0.64, 0]], ...spin(6, (a, i) => [G.cone(0.1, 0.28, 5), GOLD, [Math.sin(a) * 0.32, 0.82, Math.cos(a) * 0.32]]), ...spin(6, a => [G.ball(0.055, 7, 5), '#ff6f7d', [Math.sin(a) * 0.32, 0.98, Math.cos(a) * 0.32]]), [G.ball(0.07, 7, 5), '#7fe0ee', [0, 0.64, 0.36]]] },
  murkbane: { coat: '#43306b', trim: '#b98aff', legs: '#241733', cape: '#5a3d80',
    headGear: [...[-1, 1].flatMap(s => [[G.cone(0.12, 0.5, 7), '#f1e6cc', [s * 0.33, 0.78, 0.02], [0, 0, -s * 0.5]], [G.cyl(0.15, 0.15, 0.09, 9), '#b98aff', [s * 0.27, 0.6, 0.02], [0, 0, -s * 0.5]]]), [G.ring(0.42, 0.045, 16), '#b98aff', [0, 0.5, -0.03], [PI / 2 - 0.2, 0, 0]]],
    bodyGear: [...[-1, 1].flatMap(s => [[G.ball(0.17, 9, 7), '#5a3d80', [s * 0.32, 1.1, 0]], [G.cone(0.08, 0.28, 5), '#b98aff', [s * 0.4, 1.27, 0], [0, 0, -s * 0.5]]]), [G.rock(0.1), '#ffdf6b', [0, 0.88, 0.32], [0, 0, 0], [1, 1.3, 0.5]]] },
  dawn: { coat: '#fffaf0', trim: '#ffb93d', legs: '#e9a53a', cape: '#ffc94d',
    headGear: [[G.ring(0.52, 0.05, 24), GOLD, [0, 0.42, -0.36]], ...spin(12, (a, i) => [G.cone(0.055, i % 2 ? 0.2 : 0.34, 5), i % 2 ? '#ffb93d' : GOLD, [Math.sin(a) * 0.68, 0.42 + Math.cos(a) * 0.68, -0.36], [0, 0, -a]])],
    bodyGear: [[G.ball(0.12, 10, 8), '#ffb93d', [0, 0.86, 0.32], [0, 0, 0], [1, 1, 0.4]], ...[-1, 1].map(s => [G.ball(0.13, 8, 6), GOLD, [s * 0.31, 1.13, 0], [0, 0, 0], [1.1, 0.6, 1]])] },
};
// The boy's hair and outfits. Same ids as above, so both sets are earned in the same way.
const fringe = c => [-0.2, -0.05, 0.12].map((x, i) => [G.cone(0.1, 0.28, 6), c, [x, 0.5, 0.35], [2.5, 0, 0.35 - i * 0.15]]);
export const BOY_HAIR = {
  crop: (c, top) => [...(top ? [[G.ball(0.3, 12, 8), c, [0, 0.62, 0.02], [0, 0, 0], [1.12, 0.55, 1.1]], [G.ball(0.17, 9, 7), c, [0.04, 0.66, 0.27], [-0.5, 0, 0.1], [1.7, 0.75, 0.8]]] : []), ...[-1, 1].map(s => [G.box(0.06, 0.2, 0.12), c, [s * 0.375, 0.27, 0.09]])],
  spiky: (c, top) => top ? [...spin(7, a => [G.cone(0.13, 0.42, 6), c, [Math.sin(a) * 0.3, 0.63, Math.cos(a) * 0.3 - 0.03], [Math.cos(a) * 0.75, 0, -Math.sin(a) * 0.75]]), ...[[0, 0.1], [-0.13, -0.1], [0.13, -0.1]].map(([x, z]) => [G.cone(0.14, 0.46, 6), c, [x, 0.8, z], [z * 1.6, 0, -x * 1.6]]), ...fringe(c)] : fringe(c),
  swept: (c, top) => [...(top ? [[G.ball(0.33, 12, 9), c, [0.03, 0.6, 0], [0, 0, -0.15], [1.18, 0.6, 1.12]]] : []), [G.ball(0.2, 10, 7), c, [-0.14, 0.53, 0.3], [0.35, 0, 0.5], [1.5, 0.62, 0.7]], [G.cone(0.13, 0.4, 7), c, [-0.35, 0.4, 0.22], [0.2, 0, 2.7]], [G.ball(0.12, 8, 6), c, [0.27, 0.53, 0.26], [0, 0, -0.4], [1, 0.8, 0.7]]],
  curls: (c, top) => [...(top ? [...spin(8, (a, i) => [G.ball(0.16, 8, 6), c, [Math.sin(a) * 0.29, 0.62 + (i % 2) * 0.05, Math.cos(a) * 0.29]]), [G.ball(0.2, 8, 6), c, [0, 0.77, 0]], [G.ball(0.15, 8, 6), c, [0.14, 0.77, 0.14]], [G.ball(0.15, 8, 6), c, [-0.15, 0.76, -0.1]]] : []), ...[-0.2, 0, 0.2].map(x => [G.ball(0.1, 8, 6), c, [x, 0.52, 0.36]])],
  mohawk: (c, top) => top ? [0, 1, 2, 3, 4, 5].map(i => { const a = 0.95 - i * 0.42; return [G.cone(0.13, 0.44, 5), c, [0, 0.3 + Math.cos(a) * 0.55, Math.sin(a) * 0.55 - 0.04], [a, 0, 0], [0.6, 1, 1.25]]; }) : fringe(c),
};
const pads = (c, trim) => [-1, 1].flatMap(s => [[G.ball(0.17, 10, 7), c, [s * 0.31, 1.1, 0], [0, 0, 0], [1.1, 0.75, 1.1]], [G.ring(0.15, 0.03, 12), trim, [s * 0.33, 1.07, 0], [PI / 2, s * 0.35, 0]]]);
const buttons = c => [0.78, 0.9, 1.02].map(y => [G.ball(0.035, 6, 5), c, [0.07, y, 0.31 - (y - 0.78) * 0.16]]);
const front = (c, w = 0.17) => [[G.box(w, 0.44, 0.06), c, [0, 0.91, 0.262], [-0.11, 0, 0]]];
export const BOY = {
  traveller: { coat: '#2a7f98', trim: '#6b452d', legs: '#5b4a3c', bodyGear: [...front('#fff4e2'), [G.box(0.09, 0.62, 0.05), '#8a4b2a', [0, 0.9, 0.31], [-0.1, 0, 0.75]], [G.box(0.15, 0.17, 0.12), '#9a5f38', [0.3, 0.62, 0.12]]] },
  sailor: { coat: '#ffffff', trim: '#2b4c7e', legs: '#2b4c7e', hairTop: false,
    headGear: [[new THREE.SphereGeometry(0.47, 18, 10, 0, PI * 2, 0, PI * 0.42), '#d8412f', [0, 0.32, -0.03], [-0.2, 0, 0]], [G.cone(0.1, 0.3, 5), '#d8412f', [0.16, 0.44, -0.46], [-2.1, 0, -0.4]], [G.cone(0.1, 0.3, 5), '#d8412f', [-0.02, 0.38, -0.5], [-2.4, 0, 0.3]], ...spin(7, a => [G.ball(0.04, 6, 5), '#ffffff', [Math.sin(a) * 0.35, 0.6, Math.cos(a) * 0.35 - 0.04]])],
    bodyGear: [0.75, 0.87, 0.99, 1.1].map(y => [G.cyl(0.318 - (y - 0.65) * 0.12, 0.324 - (y - 0.65) * 0.12, 0.055, 14), '#2b4c7e', [0, y, 0]]) },
  ranger: { coat: '#7a5a34', trim: '#3a2c1c', legs: '#3f6b35',
    headGear: [[G.ring(0.415, 0.04, 20), '#b9e06f', [0, 0.45, 0], [PI / 2 - 0.12, 0, 0]], [G.cone(0.08, 0.5, 5), '#fff4e2', [0.36, 0.72, -0.16], [-0.4, 0, -0.3], [1, 1, 0.35]], [G.cone(0.07, 0.38, 5), '#4f8f3f', [0.42, 0.64, -0.06], [-0.2, 0, -0.55], [1, 1, 0.35]]],
    bodyGear: [...front('#8fcf5a', 0.2), ...pads('#4f8f3f', '#b9e06f'), [G.cyl(0.13, 0.1, 0.62, 9), '#5a3426', [0.08, 0.95, -0.36], [0, 0, -0.35]], ...[-0.05, 0.02, 0.08].map(x => [G.cone(0.05, 0.16, 4), '#ff6f52', [0.18 + x, 1.32, -0.36], [0, 0, -0.35]])] },
  explorer: { coat: '#c98a45', trim: '#5a3426', legs: '#e0c69a', hairTop: false,
    headGear: [[new THREE.SphereGeometry(0.47, 18, 10, 0, PI * 2, 0, PI * 0.44), '#c4523a', [0, 0.3, -0.02], [-0.14, 0, 0]], [G.cyl(0.33, 0.36, 0.05, 16), '#8f3324', [0, 0.45, 0.4], [0.18, 0, 0], [1, 1, 0.85]], [G.ball(0.05, 6, 5), '#8f3324', [0, 0.78, -0.08]], ...[-0.15, 0.15].flatMap(x => [[G.cyl(0.13, 0.13, 0.08, 12), GOLD, [x, 0.62, 0.36], [1.15, 0, 0]], [G.cyl(0.095, 0.095, 0.1, 12), '#7fe0ee', [x, 0.625, 0.365], [1.15, 0, 0]]])],
    bodyGear: [...front('#fff4e2', 0.2), ...[-1, 1].map(s => [G.box(0.13, 0.12, 0.05), '#8a5a2c', [s * 0.17, 0.82, 0.27], [0, s * 0.45, 0]]), [G.cyl(0.1, 0.1, 0.1, 10), GOLD, [-0.3, 0.62, 0.1], [0, 0, PI / 2]]] },
  frost: { coat: '#2f6fc0', trim: '#17365f', legs: '#26364d', hairTop: false,
    headGear: [[new THREE.SphereGeometry(0.48, 18, 10, 0, PI * 2, 0, PI * 0.46), '#ffffff', [0, 0.3, -0.03], [-0.2, 0, 0]], [G.ring(0.45, 0.065, 20), '#ff8a3c', [0, 0.39, -0.01], [PI / 2 - 0.2, 0, 0]], [G.ball(0.15, 9, 7), '#ff8a3c', [0, 0.83, -0.12]], [G.box(0.5, 0.17, 0.1), '#1c2430', [0, 0.52, 0.4], [-0.35, 0, 0]], [G.box(0.42, 0.11, 0.12), '#ffb93d', [0, 0.52, 0.405], [-0.35, 0, 0]]],
    bodyGear: [0.72, 0.86, 1.0].map((y, i) => [G.ring(0.27 - i * 0.012, 0.075, 16), i === 1 ? '#ff8a3c' : '#3f86dc', [0, y, 0], [PI / 2, 0, 0]]) },
  royal: { coat: '#3457b8', trim: GOLD, legs: '#fff4e2', cape: '#a02f3f', hairTop: false,
    headGear: [[G.cyl(0.4, 0.37, 0.16, 16), GOLD, [0, 0.62, 0]], ...spin(5, a => [G.cone(0.13, 0.26, 4), GOLD, [Math.sin(a) * 0.36, 0.8, Math.cos(a) * 0.36]]), ...spin(5, a => [G.ball(0.06, 7, 5), '#7fe0ee', [Math.sin(a + 0.63) * 0.395, 0.63, Math.cos(a + 0.63) * 0.395]]), [G.ball(0.3, 10, 7), '#a02f3f', [0, 0.68, 0], [0, 0, 0], [1, 0.6, 1]]],
    bodyGear: [...pads(GOLD, '#fff4e2'), ...front('#fff4e2', 0.12), ...buttons(GOLD), [G.box(0.1, 0.62, 0.05), '#ff6f7d', [0, 0.9, 0.31], [-0.1, 0, -0.7]]] },
  captain: { coat: '#2b2230', trim: '#c4a03a', legs: '#7a2430', hairTop: false,
    headGear: [[G.cyl(0.72, 0.5, 0.24, 3), '#a02f3f', [0, 0.62, 0.02]], [G.cyl(0.74, 0.72, 0.05, 3), GOLD, [0, 0.75, 0.02]], [G.ball(0.34, 12, 8), '#7a2430', [0, 0.72, 0], [0, 0, 0], [1, 0.75, 1]], [G.ball(0.1, 8, 6), '#fff4e2', [0, 0.65, 0.4], [0, 0, 0], [1, 1, 0.4]], [G.ball(0.1, 8, 6), '#17121c', [-0.15, 0.28, 0.35], [0, 0, 0], [1, 1.1, 0.5]], [G.ring(0.41, 0.018, 18), '#17121c', [0, 0.36, 0], [PI / 2 - 0.15, -0.25, 0]]],
    bodyGear: [...front('#fff4e2', 0.2), [G.cyl(0.31, 0.45, 0.36, 12, 1), '#2b2230', [0, 0.52, -0.09], [0.15, 0, 0], [1, 1, 0.75]], ...[-1, 1].map(s => [G.box(0.05, 0.46, 0.05), GOLD, [s * 0.12, 0.91, 0.275], [-0.11, 0, 0]]), [G.box(0.15, 0.13, 0.05), GOLD, [0, 0.655, 0.32]]] },
  murkbane: { coat: '#1f5668', trim: '#7dffd6', legs: '#143844', cape: '#143844', hairTop: false,
    headGear: [[new THREE.SphereGeometry(0.49, 18, 10, 0, PI * 2, 0, PI * 0.47), '#c8433f', [0, 0.3, -0.03], [-0.2, 0, 0]], ...[0, 1, 2, 3].map(i => [G.cone(0.09, 0.32 - i * 0.03, 5), '#f3ead2', [0, 0.84 - i * i * 0.05, 0.16 - i * 0.2], [0.25 - i * 0.4, 0, 0]]), ...[-1, 1].flatMap(s => [[G.cone(0.13, 0.46, 6), '#f3ead2', [s * 0.5, 0.62, 0.05], [0, 0, -s * 0.75]], [G.ball(0.1, 8, 6), '#ffd34d', [s * 0.2, 0.62, 0.36]], [G.ball(0.045, 6, 5), '#1a0d18', [s * 0.2, 0.63, 0.45]]])],
    bodyGear: [...pads('#c8433f', '#f3ead2'), [G.ball(0.29, 12, 8), '#c8433f', [0, 0.92, 0.06], [0, 0, 0], [0.98, 0.85, 0.92]], [G.ball(0.08, 8, 6), '#7dffd6', [0, 0.95, 0.32]]] },
  dawn: { coat: '#fffaf0', trim: '#ffb93d', legs: '#c98a2e', cape: '#ff8a3c',
    headGear: [[G.ring(0.42, 0.045, 20), GOLD, [0, 0.46, 0], [PI / 2 - 0.12, 0, 0]], ...[-2, -1, 0, 1, 2].map(i => [G.cone(0.055, i ? 0.24 : 0.36, 4), GOLD, [Math.sin(i * 0.32) * 0.43, 0.62 + (i ? 0 : 0.05), Math.cos(i * 0.32) * 0.43], [0, 0, -i * 0.22]])],
    bodyGear: [...pads('#ffb93d', '#fff4e2'), [G.ball(0.29, 12, 8), '#ffd166', [0, 0.92, 0.05], [0, 0, 0], [0.98, 0.85, 0.92]], [G.ball(0.09, 9, 7), '#ff8a3c', [0, 0.95, 0.31], [0, 0, 0], [1, 1, 0.5]], ...spin(8, a => [G.cone(0.03, 0.1, 4), '#ff8a3c', [Math.sin(a) * 0.15, 0.95 + Math.cos(a) * 0.15, 0.31], [0, 0, -a]])] },
};
const gear = makeGear(G, (r, k) => new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI * k)); // see gear.js
Object.assign(OUTFIT, gear.girl); Object.assign(BOY, gear.boy);
export const GEAR_NAMES = gear.names;
// The secret angel, for girls and boys: person() adds the wings and halo.
const sash = [[G.box(0.09, 0.62, 0.05), GOLD, [0, 0.9, 0.29], [-0.16, 0, 0.62]], [G.ball(0.07, 8, 6), '#fff4e2', [0, 0.92, 0.33]]];
OUTFIT.angel = { coat: '#ffffff', trim: GOLD, legs: '#fbeee4', shoes: '#ffe28a', angel: true, bodyGear: [...sash, ...spin(16, a => [G.ball(0.1, 7, 5), '#fff3d0', [Math.cos(a) * 0.42, 0.47, Math.sin(a) * 0.42], [0, 0, 0], [1, 0.8, 1]])] };
BOY.angel = { coat: '#ffffff', trim: GOLD, legs: '#e8eefc', shoes: '#ffe28a', angel: true, bodyGear: [...sash, ...spin(12, a => [G.ball(0.09, 7, 5), GOLD, [Math.cos(a) * 0.24, 1.09, Math.sin(a) * 0.24], [0, 0, 0], [1, 0.6, 1]])] };
const feather = (s, a, len, wide, colour, z) => [G.ball(0.5, 9, 7), colour, [s * (0.1 + Math.sin(a) * len * 0.5), Math.cos(a) * len * 0.5, z], [0, 0, -s * a], [wide, len, 0.07]];
function angelWing(s) {
  const w = mesh([...Array.from({ length: 8 }, (_, i) => feather(s, 0.42 + i * 0.29, 1.75 - i * 0.13, 0.26, i % 2 ? '#ffffff' : '#f4f0ff', -0.03 - i * 0.006)), ...Array.from({ length: 6 }, (_, i) => feather(s, 0.55 + i * 0.33, 1.05 - i * 0.08, 0.24, i % 2 ? '#fff6dc' : '#ffffff', 0.04)), ...Array.from({ length: 4 }, (_, i) => feather(s, 0.7 + i * 0.4, 0.55, 0.22, '#ffe9a8', 0.09))], soft);
  w.position.set(s * 0.1, 1.02, -0.3); return w;
}
export const closet = who => who === 'boy' ? { outfits: BOY, hair: BOY_HAIR } : { outfits: OUTFIT, hair: HAIR };
export function signBoard(text) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 176; const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const draw = () => { g.fillStyle = '#fff4e2'; g.fillRect(0, 0, 768, 176); g.strokeStyle = '#c4523a'; g.lineWidth = 14; g.strokeRect(14, 14, 740, 148); g.fillStyle = '#b83f24'; g.font = '400 112px Caprasimo, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 384, 92); t.needsUpdate = true; };
  draw(); document.fonts?.load?.('112px Caprasimo').then(draw, () => {});
  const face = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.96), new THREE.MeshBasicMaterial({ map: t })); face.position.z = 0.09;
  return group(mesh([[G.box(4.36, 1.12, 0.14), '#7a4b34']]), face);
}
export function nameTag(text, colour) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const g = cv.getContext('2d'); g.font = '700 54px "Atkinson Hyperlegible", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(490, g.measureText(text).width + 56); g.fillStyle = '#0c3440d9'; g.beginPath(); g.roundRect(256 - w / 2, 10, w, 88, 44); g.fill(); g.lineWidth = 7; g.strokeStyle = colour; g.stroke(); g.fillStyle = '#fff4e2'; g.fillText(text, 256, 57, 460);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
}
export function dressingRoom() {
  const planks = Array.from({ length: 12 }, (_, i) => [G.box(0.98, 0.2, 9), i % 2 ? '#c58f5e' : '#b98254', [i - 5.5, -0.1, 0]]);
  const rack = ['#4f8f3f', '#d9a35f', '#8fcdec', '#a02f3f', '#ff8fa3', '#43306b', '#fffaf0'].flatMap((c, i) => [[G.cyl(0.1, 0.3, 1, 8), c, [-4.6 + i * 0.42, 1.55, -3.3], [0, 0, 0], [0.55, 1, 1]], [G.ring(0.07, 0.015, 8), '#6b452d', [-4.6 + i * 0.42, 2.14, -3.3]]]);
  const g = group(mesh([
    ...planks, [G.box(12, 5, 0.3), '#f2c9a0', [0, 2.5, -4.3]], [G.box(12, 1.1, 0.12), '#c4523a', [0, 0.55, -4.1]], [G.box(12, 0.12, 0.2), '#fff4e2', [0, 1.14, -4.08]],
    [G.cyl(1.5, 1.65, 0.3, 24), '#fff4e2', [0, 0.15, 0]], [G.cyl(1.52, 1.52, 0.08, 24), '#ff7d5c', [0, 0.28, 0]], [G.cyl(1.36, 1.36, 0.05, 24), '#fff4e2', [0, 0.31, 0]],
    [G.cyl(2.7, 2.7, 0.03, 28), '#2f7f95', [0, 0.02, 0]], [G.cyl(2.4, 2.4, 0.04, 28), '#e9bd78', [0, 0.025, 0]],
    ...rack, [G.cyl(0.05, 0.05, 3.4, 6), '#6b452d', [-3.35, 2.2, -3.3], [0, 0, PI / 2]], [G.cyl(0.06, 0.06, 2.2, 6), '#6b452d', [-5, 1.1, -3.3]], [G.cyl(0.06, 0.06, 2.2, 6), '#6b452d', [-1.7, 1.1, -3.3]],
    [G.box(1.8, 3.4, 0.16), '#7a4b34', [1.6, 1.9, -4]], [G.box(1.5, 3.1, 0.18), '#bfe6ea', [1.6, 1.9, -3.98]], [G.box(0.2, 2.6, 0.2), '#e6f7f8', [1.3, 1.95, -3.97], [0, 0, 0.35], [1, 0.7, 1]],
    [G.box(1.6, 1.1, 0.9), '#9a5f38', [4, 0.55, -3.4]], [G.box(1.4, 0.4, 0.06), '#b98254', [4, 0.75, -2.93]], [G.ball(0.06, 6, 5), GOLD, [4, 0.75, -2.88]],
    [G.cyl(0.32, 0.32, 0.3, 14), '#ff6f52', [3.6, 1.25, -3.4]], [G.cyl(0.6, 0.64, 0.05, 16), '#f0cd7c', [4.35, 1.13, -3.4]], [G.cyl(0.26, 0.34, 0.26, 14), '#e3bb62', [4.35, 1.26, -3.4]],
  ], flat, false));
  g.children[0].receiveShadow = true; return g;
}

// Swords point along +z from the hand. Gliders open out above the head.
const hilt = (guard, grip = '#6b452d', gem) => [[G.box(0.36, 0.09, 0.09), guard, [0, 0, 0.22]], [G.cyl(0.045, 0.045, 0.26, 6), grip, [0, 0, 0.06], [PI / 2, 0, 0]], ...(gem ? [[G.ball(0.07, 8, 6), gem, [0, 0, -0.1]]] : [])];
const point = (c, z, r = 0.07, l = 0.2) => [G.cone(r, l, 4), c, [0, 0, z], [PI / 2, 0, 0], [1, 1, 0.5]];
export const SWORDS = {
  steel: () => [[G.box(0.1, 0.05, 1.05), '#e8f3f7', [0, 0, 0.75]], point('#e8f3f7', 1.37), ...hilt(GOLD)],
  flame: () => [[G.box(0.13, 0.05, 1), '#ff7a2c', [0, 0, 0.75]], [G.box(0.06, 0.07, 1.05), '#ffe06a', [0, 0, 0.77]], point('#ffb13d', 1.42, 0.1, 0.4), ...[0.45, 0.7, 0.95, 1.2].map((z, i) => [G.cone(0.08, 0.3, 4), '#ff4a2a', [i % 2 ? 0.1 : -0.1, 0, z + 0.05], [PI / 2, 0, i % 2 ? -0.5 : 0.5], [1, 1, 0.5]]), ...hilt('#8f2a20', '#3a1a14', '#ffe06a')],
  ice: () => [[G.cone(0.14, 1.3, 5), '#aee9ff', [0, 0, 0.92], [PI / 2, 0, 0], [1, 1, 0.6]], ...[-1, 1].map(s => [G.cone(0.07, 0.55, 5), '#e4f9ff', [s * 0.12, 0, 0.5], [PI / 2, 0, -s * 0.35]]), ...hilt('#5fa8d8', '#2f5f8f', '#ffffff')],
  candy: () => [...Array.from({ length: 7 }, (_, i) => [G.cyl(0.075, 0.075, 0.16, 10), i % 2 ? '#ffffff' : '#ff4f7f', [0, 0, 0.35 + i * 0.16], [PI / 2, 0, 0]]), [G.ball(0.13, 10, 8), '#ff4f7f', [0, 0, 1.45]], ...hilt('#7fe0ee', '#ffffff', '#ff4f7f')],
  star: () => [[G.box(0.08, 0.06, 0.85), '#c79bff', [0, 0, 0.65]], ...spin(5, a => [G.cone(0.1, 0.32, 4), GOLD, [Math.sin(a) * 0.15, 0, 1.25 + Math.cos(a) * 0.15], [PI / 2, a, 0], [1, 1, 0.6]]), [G.ball(0.12, 8, 6), '#fff0a8', [0, 0, 1.25]], ...hilt(GOLD, '#5a3f8f', '#ff8fe0')],
  pirate: () => [...Array.from({ length: 7 }, (_, i) => [G.box(0.17 - Math.abs(i - 4) * 0.012, 0.05, 0.2), '#dfe6ee', [0.004 * i * i, 0, 0.35 + i * 0.16], [0, i * 0.055, 0]]), point('#dfe6ee', 1.47, 0.09, 0.28), [G.ring(0.17, 0.03, 12, PI), GOLD, [0.02, 0, 0.08], [PI / 2, 0, -PI / 2]], ...hilt(GOLD, '#2b2230')],
  crystal: () => [[G.cone(0.13, 0.95, 6), '#7dffd6', [0, 0, 0.98], [PI / 2, 0, 0], [1, 1, 0.6]], [G.cone(0.13, 0.3, 6), '#3fd0b0', [0, 0, 0.37], [-PI / 2, 0, 0], [1, 1, 0.6]], ...[-1, 1].map(s => [G.cone(0.07, 0.36, 5), '#b8ffe9', [s * 0.17, 0, 0.36], [PI / 2, 0, -s * 0.6]]), ...hilt('#2f7f8c', '#1d3a4c', '#7dffd6')],
  light: () => [[G.cyl(0.06, 0.06, 1.15, 10), '#fffbe0', [0, 0, 0.85], [PI / 2, 0, 0]], [G.ball(0.06, 8, 6), '#fffbe0', [0, 0, 1.42]], ...[0.3, 0.38].map(z => [G.ring(0.09, 0.025, 14), '#5fa8ff', [0, 0, z]]), [G.cyl(0.07, 0.07, 0.34, 10), '#8896a8', [0, 0, 0.1], [PI / 2, 0, 0]]],
};
const strut = [G.cyl(0.03, 0.03, 0.9, 4), '#6b452d', [0, -0.35, 0]], both = fn => [-1, 1].flatMap(fn);
export const GLIDERS = {
  leaf: () => [[G.cone(1.5, 0.5, 6), '#7ed06a', [0, 0, 0], [0, 0, 0], [1.2, 1, 0.75]], [G.cone(1.2, 0.35, 6), '#a7e27c', [0, 0.12, 0], [0, 0, 0], [1.2, 1, 0.75]], strut],
  cloud: () => [...[[-1.1, 0, 0.5], [-0.5, 0.15, 0.7], [0.2, 0.22, 0.75], [0.8, 0.1, 0.62], [1.3, -0.02, 0.42]].map(([x, y, s]) => [G.ball(s, 12, 9), '#ffffff', [x, y, 0], [0, 0, 0], [1, 0.62, 1.1]]), [G.ball(0.9, 12, 8), '#d8ecff', [0, -0.1, 0], [0, 0, 0], [1.6, 0.25, 0.8]], strut],
  butterfly: () => [...both(s => [[G.ball(0.8, 12, 8), '#ff8fd0', [s * 0.95, 0.15, 0.35], [0, s * 0.5, s * 0.25], [1.2, 0.07, 0.85]], [G.ball(0.55, 12, 8), '#ffb13d', [s * 0.75, 0.05, -0.6], [0, -s * 0.5, s * 0.15], [1.15, 0.08, 0.8]], [G.ball(0.3, 10, 7), '#fff4e2', [s * 1.15, 0.26, 0.35], [0, 0, s * 0.25], [1, 0.12, 1]], [G.cyl(0.02, 0.02, 0.5, 4), '#3a2a4a', [s * 0.15, 0.2, 0.75], [1.1, 0, -s * 0.4]]]), [G.pill(0.12, 1), '#3a2a4a', [0, 0.05, 0], [PI / 2, 0, 0]], strut],
  kite: () => [...both(s => [[G.cone(1, 1.7, 4), s > 0 ? '#ff6f52' : '#ffd166', [s * 0.75, 0.1, 0], [0, 0, -s * 1.45], [0.8, 1, 0.06 / 0.6 + 0.75]]]), [G.box(0.08, 0.08, 1.9), '#8a5f3f', [0, 0.15, 0]], ...[0, 1, 2].map(i => [G.box(0.3, 0.05, 0.16), ['#4fa3e0', '#ffd166', '#ff6f52'][i], [0, 0, -1.2 - i * 0.35], [0, 0.4 * (i % 2 ? 1 : -1), 0]]), strut],
  brolly: () => [...spin(8, (a, i) => [G.cone(0.62, 1.35, 3), i % 2 ? '#ffffff' : '#e0393c', [Math.sin(a) * 0.7, 0.1, Math.cos(a) * 0.7], [-1.25 * Math.cos(a), 0, 1.25 * Math.sin(a)], [1, 1, 1]]).map(p => [G.ball(0.62, 8, 6), p[1], p[2], [0, 0, 0], [1, 0.28, 1]]), [G.ball(0.75, 12, 8), '#e0393c', [0, 0.25, 0], [0, 0, 0], [1, 0.3, 1]], [G.cone(0.07, 0.35, 6), GOLD, [0, 0.6, 0]], strut],
  dragon: () => [...both(s => [[G.cyl(0.05, 0.08, 1.9, 6), '#5a2a6a', [s * 0.95, 0.25, 0.35], [0, 0, s * (PI / 2 + 0.2)]], ...[0, 1, 2].map(i => [G.cone(0.5 - i * 0.05, 1.3 - i * 0.25, 3), i % 2 ? '#7a3f9c' : '#9a5fc4', [s * (0.45 + i * 0.6), 0.12 + i * 0.12, -0.2], [-PI / 2, 0, 0], [0.8, 1, 0.12]]), [G.cone(0.07, 0.3, 5), GOLD, [s * 1.92, 0.5, 0.35], [0, 0, -s * 0.5]]]), strut],
  rainbow: () => [...['#ff5f5f', '#ff9a3c', '#ffe45c', '#6fd06a', '#4fa3e0', '#9a6bd0'].map((c, i) => [G.ring(1.5 - i * 0.16, 0.09, 24, PI), c, [0, -0.45, 0], [0, 0, 0], [1, 0.62, 3.4]]), ...both(s => [[G.ball(0.4, 10, 8), '#ffffff', [s * 1.15, -0.4, 0], [0, 0, 0], [1.1, 0.7, 1.2]]]), strut],
  shell: () => [...Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.42; return [G.ball(0.5, 9, 7), i % 2 ? '#ffd9c4' : '#ff9f8a', [Math.sin(a) * 0.85, 0.1 - Math.abs(i - 3) * 0.05, Math.cos(a) * 0.85 - 0.5], [0, a, 0], [0.55, 0.3, 1.7]]; }), [G.ball(0.3, 10, 8), GOLD, [0, 0.05, -0.65]], strut],
};
export function person({ coat = '#2f6f9f', trim = '#ffd166', skin = '#f2bf94', hair = '#5a3426', legs = '#3c4a5a', scarf, beard, hat, sword, bun, style = 'short', headGear = [], bodyGear = [], cape, hairTop = true, boy, angel, shoes = '#6b452d', blade = 'steel', glider = 'leaf', scale = 1 }) {
  const body = mesh([
    ...(boy ? [[G.cyl(0.25, 0.31, 0.5, 14), coat, [0, 0.92, 0]], [G.cyl(0.322, 0.322, 0.08, 14), trim, [0, 0.655, 0]], [G.cyl(0.305, 0.29, 0.2, 14), legs, [0, 0.53, 0]]] // jacket, belt and trousers
      : [[G.cyl(0.24, 0.42, 0.72, 12), coat, [0, 0.82, 0]], [G.cyl(0.43, 0.44, 0.1, 12), trim, [0, 0.5, 0]], [G.cyl(0.352, 0.37, 0.07, 14), '#6b452d', [0, 0.72, 0]]]),
    ...bodyGear,
    ...(cape ? [[G.cyl(0.24, 0.56, 0.86, 12), cape, [0, 0.74, -0.24], [0.12, 0, 0], [1, 1, 0.42]]] : []),
    ...(sword && !cape && !angel ? [[G.box(0.34, 0.34, 0.2), '#9a5f38', [0, 0.86, -0.34]], [G.box(0.36, 0.14, 0.22), '#7a4b34', [0, 1.0, -0.34]]] : []),
  ], soft);
  const head = mesh([
    [G.ball(0.4, 18, 14), skin, [0, 0.28, 0], [0, 0, 0], [1, 0.95, 0.95]],
    [new THREE.SphereGeometry(0.44, 18, 12, 0, PI * 2, 0, PI * (boy ? 0.5 : 0.56)), hair, [0, 0.32, -0.05], [-0.38, 0, 0]],
    [G.ball(0.055, 8, 6), '#2b2230', [-0.15, 0.27, 0.36], [0, 0, 0], [1, 1.35, 0.6]], [G.ball(0.055, 8, 6), '#2b2230', [0.15, 0.27, 0.36], [0, 0, 0], [1, 1.35, 0.6]],
    [G.ball(0.06, 8, 6), '#ee9a7c', [-0.25, 0.15, 0.3], [0, 0, 0], [1, 0.6, 0.5]], [G.ball(0.06, 8, 6), '#ee9a7c', [0.25, 0.15, 0.3], [0, 0, 0], [1, 0.6, 0.5]],
    [G.ball(0.045, 6, 5), skin, [0, 0.19, 0.39]],
    ...(beard ? [[G.ball(0.27, 12, 8), beard, [0, 0.02, 0.2], [0, 0, 0], [1, 1.05, 0.7]]] : []),
    ...(bun ? [[G.ball(0.2, 10, 8), hair, [0, 0.72, -0.18]]] : []),
    ...(hat === 'cap' ? [[G.cyl(0.36, 0.44, 0.2, 14), '#26465e', [0, 0.62, 0]], [G.box(0.5, 0.05, 0.3), '#1c3345', [0, 0.54, 0.4]], [G.ball(0.07, 6, 5), '#ffd166', [0, 0.62, 0.41]]] : []),
    ...(hat === 'straw' ? [[G.cyl(0.72, 0.78, 0.06, 16), '#f0cd7c', [0, 0.52, 0]], [G.cyl(0.32, 0.42, 0.28, 14), '#e3bb62', [0, 0.67, 0]], [G.cyl(0.425, 0.43, 0.08, 14), '#ff6f52', [0, 0.58, 0]]] : []),
    ...(scarf ? (boy ? BOY_HAIR : HAIR)[style](hair, hairTop) : []), ...headGear,
  ], soft);
  head.position.y = 1.18;
  const mouth = mesh([[G.ball(0.1, 12, 8), '#7a2c38'], [G.ball(0.06, 8, 6), '#ff8f8a', [0, -0.045, 0.045], [0, 0, 0], [1, 0.6, 1]]], soft, false); mouth.position.set(0, beard ? 0.1 : 0.085, beard ? 0.385 : 0.345); mouth.scale.set(0.62, 0.12, 0.35); head.add(mouth);
  const limb = (parts, x, y) => { const m = mesh(parts, soft); m.position.set(x, y, 0); return m; };
  const arm = [[G.pill(0.1, 0.32), coat, [0, -0.2, 0]], [G.ball(0.12, 8, 6), skin, [0, -0.46, 0]]];
  const leg = [[G.pill(0.12, 0.2), legs, [0, -0.14, 0]], [G.ball(0.16, 8, 6), shoes, [0, -0.36, 0.06], [0, 0, 0], [0.9, 0.7, 1.3]]];
  const armL = limb(arm, -0.36, 1.1), armR = limb(arm, 0.36, 1.1), legL = limb(leg, -0.17, 0.46), legR = limb(leg, 0.17, 0.46);
  armL.rotation.z = -0.25; armR.rotation.z = 0.25;
  const rig = group(body, head, armL, armR, legL, legR), root = group(rig);
  const u = { rig, body, head, mouth, armL, armR, legL, legR };
  if (angel) {
    u.angel = [-1, 1].map(angelWing); u.halo = new THREE.Mesh(G.ring(0.32, 0.04, 28).clone().rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe28a' })); u.halo.position.set(0, 2.32, -0.05); rig.add(...u.angel, u.halo);
  }
  if (scarf) {
    const band = mesh([[G.ring(0.25, 0.1, 14), scarf, [0, 1.17, 0], [PI / 2, 0, 0]]], soft);
    u.tail = mesh([[G.box(0.2, 0.05, 0.75), scarf, [0, 0, -0.38]], [G.box(0.22, 0.055, 0.12), '#fff4e2', [0, 0, -0.68]]], soft);
    u.tail.position.set(0.1, 1.16, -0.25); rig.add(band, u.tail);
  }
  if (sword) {
    u.sword = mesh((SWORDS[blade] || SWORDS.steel)(), soft);
    u.sword.position.set(0, -0.47, 0.04); armR.add(u.sword);
    u.shield = mesh([[G.cyl(0.46, 0.46, 0.09, 18), '#b06f41', [0, 0, 0], [PI / 2, 0, 0]], [G.ring(0.45, 0.06, 20), GOLD], [G.ball(0.14, 10, 8), GOLD, [0, 0, 0.05], [0, 0, 0], [1, 1, 0.6]], ...spin(4, a => [G.box(0.07, 0.26, 0.03), '#ff6f52', [Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0.05], [0, 0, -a]])], soft);
    u.shield.position.set(-0.12, 1.02, 0.62); u.shield.visible = false; rig.add(u.shield);
    u.glider = mesh((GLIDERS[glider] || GLIDERS.leaf)(), flat);
    u.glider.position.y = 2.65; u.glider.visible = false; rig.add(u.glider);
  }
  root.userData = u; root.scale.setScalar(scale);
  return root;
}
export function goat() {
  const g = group(mesh([
    [G.ball(0.55, 10, 8), '#f4efe6', [0, 0.95, 0], [0, 0, 0], [0.8, 0.85, 1.25]],
    ...[[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]].map(([x, z]) => [G.cyl(0.08, 0.07, 0.7, 6), '#6b5a55', [x, 0.35, z]]),
    [G.ball(0.3, 10, 8), '#f4efe6', [0, 1.6, 0.7], [0.3, 0, 0], [0.8, 0.9, 1.3]], [G.cyl(0.18, 0.25, 0.5, 8), '#f4efe6', [0, 1.3, 0.5], [0.4, 0, 0]],
    [G.cone(0.08, 0.6, 5), '#8d7a68', [-0.14, 1.98, 0.5], [-0.5, 0, 0.2]], [G.cone(0.08, 0.6, 5), '#8d7a68', [0.14, 1.98, 0.5], [-0.5, 0, -0.2]],
    [G.cone(0.1, 0.35, 5), '#d9cfc0', [0, 1.28, 0.98], [PI, 0, 0]], [G.ball(0.05, 6, 5), '#2b2230', [-0.2, 1.68, 0.86]], [G.ball(0.05, 6, 5), '#2b2230', [0.2, 1.68, 0.86]],
    [G.box(0.3, 0.07, 0.1), '#e8e0d2', [-0.3, 1.72, 0.55], [0, 0, 0.4]], [G.box(0.3, 0.07, 0.1), '#e8e0d2', [0.3, 1.72, 0.55], [0, 0, -0.4]],
  ], soft));
  g.userData = {}; return g;
}

/* ---------- creatures ---------- */
const eye = (x, y, z, s = 1) => [[G.ball(0.16 * s, 10, 8), '#ffffff', [x, y, z]], [G.ball(0.085 * s, 8, 6), '#1d1826', [x * 1.02, y, z + 0.11 * s]]];
export function creature(kind) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  let g;
  if (kind === 'gloop') g = group(mesh([
    [G.ball(0.8, 16, 12), '#a04fb0', [0, 0.55, 0], [0, 0, 0], [1, 0.8, 1]], [G.ball(0.3, 8, 6), '#c77bd0', [-0.3, 0.95, 0.15], [0, 0, 0], [1, 0.5, 1]],
    ...eye(-0.25, 0.68, 0.62), ...eye(0.25, 0.68, 0.62), [G.cone(0.12, 0.45, 5), '#ff9fc4', [0, 1.3, 0]], [G.box(0.24, 0.05, 0.05), '#3a1d42', [0, 0.42, 0.78]],
  ], mat));
  if (kind === 'crab') g = group(mesh([
    [G.ball(0.75, 14, 10), '#e85d3f', [0, 0.55, 0], [0, 0, 0], [1.25, 0.6, 0.9]], [G.ball(0.5, 10, 8), '#ff8a66', [0, 0.75, 0], [0, 0, 0], [1.2, 0.6, 0.9]],
    ...[-1, 1].flatMap(s => [
      [G.ball(0.36, 10, 8), '#ff7350', [s * 1.05, 0.65, 0.7], [0, 0, 0], [0.8, 0.8, 1.1]], [G.cone(0.14, 0.45, 5), '#ffd9c4', [s * 0.95, 0.72, 1.18], [PI / 2, 0, 0]],
      ...[-0.4, 0, 0.35].map(z => [G.cone(0.1, 0.75, 5), '#c94a30', [s * 1.05, 0.25, z - 0.15], [0, 0, PI + s * 0.7]]),
      [G.cyl(0.05, 0.05, 0.4, 5), '#e85d3f', [s * 0.25, 1.05, 0.45]], ...eye(s * 0.25, 1.28, 0.45),
    ]),
  ], mat));
  if (kind === 'wisp') {
    g = group(mesh([
      [G.rock(0.6, 1), '#5fc6ea', [0, 0, 0]], [G.cone(0.42, 1.3, 7), '#9be3f7', [0, -0.75, -0.15], [PI + 0.2, 0, 0]],
      ...eye(-0.21, 0.08, 0.48), ...eye(0.21, 0.08, 0.48), [G.cone(0.15, 0.6, 4), '#e4fbff', [-0.4, 0.5, 0], [0, 0, 0.6]], [G.cone(0.15, 0.6, 4), '#e4fbff', [0.4, 0.5, 0], [0, 0, -0.6]],
    ], mat), glow('#8fe6ff', 3, 0.4));
  }
  if (kind === 'murk') return murk(mat);
  g.userData = { mat, body: g.children[0] };
  return g;
}

/* ---------- the final boss: a deep-sea monster who wears a drowned lighthouse as its shell ---------- */
const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
const DEEP = '#2a7285', DEEP2 = '#3fa0a8', PALE = '#8fd0c4', GLOW = '#7dffd6', BONE = '#f3ead2', CORAL = '#ff7f8f';
const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r1, r2, colour, n = 8) { // a tapered tube from a to b
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  return [G.cyl(r2, r1, d.length(), n), colour, p.addScaledVector(d, 0.5).toArray(), [e.x, e.y, e.z]];
}
const at = (x, y, z, ...kids) => { const g = group(...kids); g.position.set(x, y, z); return g; };
// a chain of joints growing along +y, each one bending the rest
function feeler(n, r, len, mat, colour = DEEP2) {
  const joints = []; let up = null;
  for (let i = 0; i < n; i++) {
    const a = r * (1 - i / n * 0.85), b = r * (1 - (i + 1) / n * 0.85);
    const j = group(mesh([[G.cyl(b, a, len, 9), colour, [0, len / 2, 0]], [G.ball(a, 9, 7), colour], ...[0.3, 0.75].map(k => [G.ball(a * 0.42, 7, 5), PALE, [0, len * k, a * 0.72], [0, 0, 0], [1, 1, 0.6]])], mat));
    if (up) { j.position.y = len; up.add(j); } joints.push(j); up = j;
  }
  return joints;
}
export function tentacle() {
  const joints = feeler(7, 0.62, 0.72, soft), warn = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.5, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5f6f', transparent: true, depthWrite: false }));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.3, 28).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#12303c', transparent: true, opacity: 0.75, depthWrite: false }));
  const g = group(joints[0], warn, pool); g.userData = { joints, warn, pool }; return g;
}
function murk(mat) {
  const teeth = (n, w, y, z, up) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1) * 2 - 1, big = i % 2 ? 0.62 : 0.95; return [G.cone(0.13, big, 5), BONE, [k * w, y + (up ? big / 2 : -big / 2), z - k * k * 0.95], [up ? 0.12 : PI - 0.12, 0, 0]]; });
  const head = mesh([
    [G.ball(2.1, 22, 16), DEEP, [0, 2.15, 0.2], [0, 0, 0], [1.2, 0.82, 1.1]], [G.ball(1.7, 18, 12), DEEP2, [0, 2.75, 0.15], [0, 0, 0], [1.15, 0.72, 1.05]],
    ...teeth(9, 1.45, 1.75, 2.2, false),
    ...[-1, 1].flatMap(s => [
      [G.ball(0.62, 14, 10), DEEP, [s * 0.95, 3.05, 1.62]], limb([s * 0.35, 3.35, 2.25], [s * 1.6, 3.95, 1.75], 0.2, 0.1, '#143844', 6),
      ...[0, 1, 2].map(i => [G.cone(0.2, 0.9 - i * 0.15, 5), CORAL, [s * (1.5 + i * 0.35), 3.7 - i * 0.55, 0.3 - i * 0.2], [-0.2, 0, -s * (0.6 + i * 0.35)]]),
    ]),
  ], mat);
  const shine = mesh([
    ...[-1, 1].flatMap(s => [[G.ball(0.46, 14, 10), '#ffd34d', [s * 0.97, 3.07, 1.9]], [G.ball(0.17, 8, 6), '#ffd34d', [s * 1.72, 2.75, 1.45]], [G.ball(0.12, 8, 6), '#ffd34d', [s * 1.98, 2.35, 1.3]]]),
    ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => [G.ball(0.11 + (i % 2) * 0.05, 7, 5), GLOW, [s * (2.18 + (i % 2) * 0.14), 1.6 + i * 0.3, 1.05 - i * 0.42]])),
    [G.ball(1.35, 14, 10), '#0d5a55', [0, 1.45, 0.75], [0, 0, 0], [1.05, 0.6, 0.98]], [G.ball(0.7, 12, 8), GLOW, [0, 1.42, 1.5], [0, 0, 0], [1.1, 0.45, 0.8]],
  ], lit, false);
  const pupils = mesh([-1, 1].map(s => [G.ball(0.2, 8, 6), '#1a0d18', [s * 0.94, 3.07, 2.25], [0, 0, 0], [0.45, 1.7, 0.6]]), mat, false);
  const jaw = at(0, 1.35, 0.1, mesh([[new THREE.SphereGeometry(1.95, 20, 8, 0, PI * 2, PI * 0.55, PI * 0.45), DEEP2, [0, 0.45, 0.35], [0, 0, 0], [1.12, 0.72, 1.12]], [G.cyl(1.95, 1.9, 0.16, 20), DEEP, [0, 0.26, 0.35], [0, 0, 0], [1.1, 1, 1.12]], ...teeth(8, 1.3, 0.3, 2.3, true)], mat));
  const beard = [-1.3, -0.65, 0, 0.65, 1.3].map((x, i) => { const f = feeler(4, 0.2, 0.42, mat, DEEP); f[0].position.set(x, 0.05, 2 - Math.abs(x) * 0.45); f[0].rotation.x = 2.3; jaw.add(f[0]); return f; });
  const arm = s => {
    const finger = at(0, 0.12, 2.75, mesh([limb([0, 0, 0], [-s * 0.1, 0.62, 0.95], 0.42, 0.28, '#e0574d'), limb([-s * 0.1, 0.62, 0.95], [-s * 0.05, 0.2, 1.95], 0.28, 0.03, BONE), [G.ball(0.4, 9, 7), '#e0574d']], mat));
    const g = at(s * 1.95, 1.75, 0.9, mesh([[G.ball(0.55, 10, 8), DEEP2], limb([0, 0, 0], [s * 1.15, 0.3, 0.7], 0.42, 0.34, DEEP2), [G.ball(0.46, 10, 8), DEEP, [s * 1.15, 0.3, 0.7]], limb([s * 1.15, 0.3, 0.7], [s * 0.35, 0, 1.9], 0.34, 0.42, DEEP2),
      ...[0, 1, 2].map(i => [G.cone(0.13, 0.45, 5), CORAL, [s * (1.3 - i * 0.12), 0.75, 0.6 + i * 0.35], [0, 0, -s * 0.35]])], mat));
    const hand = at(s * 0.35, 0, 0.2, mesh([[G.ball(0.95, 14, 10), '#c8433f', [0, 0, 2.3], [0, 0, 0], [0.8, 0.78, 1.15]], [G.ball(0.6, 10, 8), '#ef7a63', [0, 0.35, 2.3], [0, 0, 0], [0.8, 0.8, 1.2]], limb([0, -0.25, 2.9], [0, -0.3, 3.9], 0.5, 0.3, '#c8433f'), limb([0, -0.3, 3.9], [0, 0.05, 4.75], 0.3, 0.03, BONE),
      ...[0, 1, 2].map(i => [G.cone(0.1, 0.3, 5), BONE, [0, 0.08 - i * 0.04, 3.1 + i * 0.35]])], mat), finger);
    g.add(hand); g.scale.setScalar(s > 0 ? 1.18 : 0.85); g.userData = { finger }; return g;
  };
  const arms = [arm(-1), arm(1)];
  const legs = [-1, 1].flatMap(s => [0.5, -0.5, -1.5].map((z, i) => { const l = at(s * 1.8, 1.2, z, mesh([limb([0, 0, 0], [s * 1.5, 0.95, 0], 0.36, 0.26, DEEP2), [G.ball(0.3, 8, 6), CORAL, [s * 1.5, 0.95, 0]], limb([s * 1.5, 0.95, 0], [s * 2.5, -1.2, 0], 0.27, 0.05, DEEP)], mat)); l.rotation.y = s * (i - 0.8) * 0.45; l.userData = { s, i, y: l.rotation.y }; return l; }));
  // the lure holds the lamp it stole
  const flame = new THREE.Mesh(G.ball(0.34, 12, 9), new THREE.MeshBasicMaterial({ color: GLOW })), halo = glow(GLOW, 4.5, 0.75);
  const lamp = at(0, 1.45, 2.95, mesh([[G.cyl(0.02, 0.02, 0.4, 5), GOLD, [0, -0.2, 0]], [G.cone(0.46, 0.35, 8), GOLD, [0, -0.5, 0]], [G.cyl(0.42, 0.46, 0.12, 8), GOLD, [0, -1.32, 0]], ...spin(5, a => [G.cyl(0.035, 0.035, 0.7, 5), GOLD, [Math.sin(a) * 0.38, -0.98, Math.cos(a) * 0.38]])], mat), flame, halo);
  flame.position.y = halo.position.y = -0.98;
  const lure = at(0, 3.75, 1.1, mesh([limb([0, -0.3, 0], [0, 1.1, 0.45], 0.24, 0.17, DEEP2), limb([0, 1.1, 0.45], [0, 1.95, 1.4], 0.17, 0.12, DEEP2), limb([0, 1.95, 1.4], [0, 2.05, 2.3], 0.12, 0.08, DEEP2), limb([0, 2.05, 2.3], [0, 1.45, 2.95], 0.08, 0.05, DEEP2), [G.ball(0.17, 7, 5), DEEP2, [0, 1.1, 0.45]], [G.ball(0.12, 7, 5), DEEP2, [0, 1.95, 1.4]]], mat), lamp);
  // the drowned lighthouse, in two pieces that break off as the fight goes on
  const band = (y0, y1, c) => { const r = y => 1.95 - y * 0.17; return [G.cyl(r(y1), r(y0), y1 - y0, 14), c, [0, (y0 + y1) / 2, 0]]; };
  const barnacle = (x, y, z, k = 1) => [[G.cyl(0.1 * k, 0.22 * k, 0.22 * k, 7), '#cfc5ad', [x, y, z], [z * 0.6, 0, -x * 0.6]]];
  const low = group(mesh([
    band(-0.5, 0.9, '#c4473a'), band(0.9, 2, '#efe2c8'), band(2, 3.1, '#c4473a'), ...spin(9, (a, i) => [G.rock(0.3 + (i % 3) * 0.1), '#7d7a76', [Math.sin(a) * 1.95, -0.4, Math.cos(a) * 1.95]]),
    [G.box(0.75, 1.1, 0.3), '#5b3b2a', [0, 1.35, -1.68]], ...barnacle(1.45, 1.2, 0.9, 1.6), ...barnacle(1.62, 0.8, 0.5), ...barnacle(-1.5, 1.7, 0.6, 1.4), ...barnacle(-1.3, 2.4, -0.7, 1.8), ...barnacle(1.2, 2.5, -0.8, 1.3),
    ...[[1.55, 1.7, -0.6], [-1.75, 0.6, -0.4], [-0.7, 0.8, -1.7]].flatMap(([x, y, z]) => [limb([x, y, z], [x * 1.45, y + 0.7, z * 1.3], 0.13, 0.08, CORAL, 6), limb([x * 1.2, y + 0.35, z * 1.15], [x * 1.65, y + 0.35, z * 1.6], 0.09, 0.05, CORAL, 6), limb([x * 1.35, y + 0.55, z * 1.2], [x * 1.3, y + 1.3, z * 1.5], 0.08, 0.05, CORAL, 6)]),
    ...spin(5, (a, i) => [G.box(0.22, 1.5 + (i % 2) * 0.7, 0.05), '#3f7a4c', [Math.sin(a + 0.5) * 1.6, 2.1, Math.cos(a + 0.5) * 1.6], [0, a + 0.5, 0]]),
  ], mat), mesh([[G.box(0.5, 0.75, 0.2), '#ffd98a', [1.05, 2.5, 1.02], [0, 0.8, 0]], [G.box(0.5, 0.75, 0.2), '#ffd98a', [-1.05, 1.45, 1.3], [0, -0.7, 0]]], lit, false));
  const top = at(0, 3.1, 0, mesh([
    band(0, 0.9, '#efe2c8'), [G.cyl(1.85, 1.6, 0.22, 14), '#34434c', [0, 1, 0]], ...spin(10, a => [G.cyl(0.05, 0.05, 0.65, 5), '#34434c', [Math.sin(a) * 1.72, 1.4, Math.cos(a) * 1.72]]), [G.ring(1.72, 0.05, 20, PI * 1.6), '#34434c', [0, 1.72, 0], [PI / 2, 0, 0]],
    ...spin(6, a => [G.box(0.12, 1.3, 0.12), '#34434c', [Math.sin(a) * 1.02, 1.75, Math.cos(a) * 1.02], [0, a, 0]]), [G.cone(1.5, 1.15, 10), '#a5372f', [0.12, 2.95, 0], [0, 0, -0.14]], [G.ball(0.17, 8, 6), GOLD, [0.22, 3.6, 0]],
  ], mat), mesh([[G.cyl(0.62, 0.7, 1.1, 10), '#2ba58e', [0, 1.7, 0]]], lit, false));
  low.add(top); const shell = at(0, 2.35, -1.35, low); shell.rotation.set(-0.34, 0, 0.16);
  const tail = at(0, 2.1, -1.5, mesh([[G.ball(1.7, 16, 12), '#d5697f', [0, 0.1, 0]], [G.ball(1.35, 14, 10), '#e4808f', [0.1, 1.2, -0.7]], [G.ball(1, 12, 9), '#ef98a0', [0.4, 2.15, -0.8]], [G.ball(0.68, 10, 8), '#f7b2b2', [0.85, 2.75, -0.4]], [G.ball(0.4, 9, 7), '#ffcfc6', [1.15, 3, 0.1]]], mat),
    mesh(spin(10, (a, i) => [G.ball(0.2, 7, 5), GLOW, [Math.sin(a) * (1.55 - (i % 3) * 0.12), 0.2 + (i % 3) * 0.65, Math.cos(a) * 1.55 - (i % 3) * 0.35]]), lit, false));
  tail.visible = false;
  const body = group(head, shine, pupils, jaw, ...arms, ...legs, lure, shell, tail);
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 24, 10, 1, true).rotateX(PI / 2).translate(0, 0, 12), new THREE.MeshBasicMaterial({ color: '#d6fff2', transparent: true, opacity: 0.9, depthWrite: false }));
  const rayHalo = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.7, 24, 12, 1, true).rotateX(PI / 2).translate(0, 0, 12), new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const beam = at(0, 0.85, 2, ray, rayHalo); beam.visible = false;
  const g = group(body, beam); g.userData = { mat, body, jaw, beard, arms, legs, lure, lamp, flame, halo, shell, top, tail, beam }; return g;
}
