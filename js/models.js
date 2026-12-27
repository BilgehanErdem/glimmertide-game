// Every model in the game is built here from simple shapes: no image or model files.
import * as THREE from 'three';
import { sky } from './terrain.js';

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

/* ---------- people ---------- */
export function person({ coat = '#2f6f9f', trim = '#ffd166', skin = '#f2bf94', hair = '#5a3426', legs = '#3c4a5a', scarf, beard, hat, sword, bun, scale = 1 }) {
  const body = mesh([
    [G.cyl(0.24, 0.42, 0.72, 12), coat, [0, 0.82, 0]], [G.cyl(0.43, 0.44, 0.1, 12), trim, [0, 0.5, 0]],
    [G.box(0.5, 0.07, 0.5), '#6b452d', [0, 0.72, 0]],
    ...(sword ? [[G.box(0.34, 0.34, 0.2), '#9a5f38', [0, 0.86, -0.34]], [G.box(0.36, 0.14, 0.22), '#7a4b34', [0, 1.0, -0.34]]] : []),
  ], soft);
  const head = mesh([
    [G.ball(0.4, 18, 14), skin, [0, 0.28, 0], [0, 0, 0], [1, 0.95, 0.95]],
    [new THREE.SphereGeometry(0.44, 18, 12, 0, PI * 2, 0, PI * 0.56), hair, [0, 0.32, -0.05], [-0.38, 0, 0]],
    [G.ball(0.055, 8, 6), '#2b2230', [-0.15, 0.27, 0.36], [0, 0, 0], [1, 1.35, 0.6]], [G.ball(0.055, 8, 6), '#2b2230', [0.15, 0.27, 0.36], [0, 0, 0], [1, 1.35, 0.6]],
    [G.ball(0.06, 8, 6), '#ee9a7c', [-0.25, 0.15, 0.3], [0, 0, 0], [1, 0.6, 0.5]], [G.ball(0.06, 8, 6), '#ee9a7c', [0.25, 0.15, 0.3], [0, 0, 0], [1, 0.6, 0.5]],
    [G.ball(0.045, 6, 5), skin, [0, 0.19, 0.39]],
    ...(beard ? [[G.ball(0.27, 12, 8), beard, [0, 0.02, 0.2], [0, 0, 0], [1, 1.05, 0.7]]] : []),
    ...(bun ? [[G.ball(0.2, 10, 8), hair, [0, 0.72, -0.18]]] : []),
    ...(hat === 'cap' ? [[G.cyl(0.36, 0.44, 0.2, 14), '#26465e', [0, 0.62, 0]], [G.box(0.5, 0.05, 0.3), '#1c3345', [0, 0.54, 0.4]], [G.ball(0.07, 6, 5), '#ffd166', [0, 0.62, 0.41]]] : []),
    ...(hat === 'straw' ? [[G.cyl(0.72, 0.78, 0.06, 16), '#f0cd7c', [0, 0.52, 0]], [G.cyl(0.32, 0.42, 0.28, 14), '#e3bb62', [0, 0.67, 0]], [G.cyl(0.425, 0.43, 0.08, 14), '#ff6f52', [0, 0.58, 0]]] : []),
    ...(scarf ? [[G.ball(0.13, 8, 6), hair, [0, 0.68, 0.12], [0.5, 0, 0], [0.7, 1.4, 0.9]]] : []),
  ], soft);
  head.position.y = 1.18;
  const limb = (parts, x, y) => { const m = mesh(parts, soft); m.position.set(x, y, 0); return m; };
  const arm = [[G.pill(0.1, 0.32), coat, [0, -0.2, 0]], [G.ball(0.12, 8, 6), skin, [0, -0.46, 0]]];
  const leg = [[G.pill(0.12, 0.2), legs, [0, -0.14, 0]], [G.ball(0.16, 8, 6), '#6b452d', [0, -0.36, 0.06], [0, 0, 0], [0.9, 0.7, 1.3]]];
  const armL = limb(arm, -0.36, 1.1), armR = limb(arm, 0.36, 1.1), legL = limb(leg, -0.17, 0.46), legR = limb(leg, 0.17, 0.46);
  armL.rotation.z = -0.25; armR.rotation.z = 0.25;
  const rig = group(body, head, armL, armR, legL, legR), root = group(rig);
  const u = { rig, body, head, armL, armR, legL, legR };
  if (scarf) {
    const band = mesh([[G.ring(0.25, 0.1, 14), scarf, [0, 1.17, 0], [PI / 2, 0, 0]]], soft);
    u.tail = mesh([[G.box(0.2, 0.05, 0.75), scarf, [0, 0, -0.38]], [G.box(0.22, 0.055, 0.12), '#fff4e2', [0, 0, -0.68]]], soft);
    u.tail.position.set(0.1, 1.16, -0.25); rig.add(band, u.tail);
  }
  if (sword) {
    u.sword = mesh([[G.box(0.1, 0.05, 1.05), '#e8f3f7', [0, 0, 0.75]], [G.cone(0.07, 0.2, 4), '#e8f3f7', [0, 0, 1.37], [PI / 2, 0, 0], [1, 1, 0.5]], [G.box(0.36, 0.09, 0.09), '#ffd166', [0, 0, 0.22]], [G.cyl(0.045, 0.045, 0.26, 6), '#6b452d', [0, 0, 0.06], [PI / 2, 0, 0]]], soft);
    u.sword.position.set(0, -0.47, 0.04); armR.add(u.sword);
    u.glider = mesh([[G.cone(1.5, 0.5, 6), '#7ed06a', [0, 0, 0], [0, 0, 0], [1.2, 1, 0.75]], [G.cone(1.2, 0.35, 6), '#a7e27c', [0, 0.12, 0], [0, 0, 0], [1.2, 1, 0.75]], [G.cyl(0.03, 0.03, 0.9, 4), '#6b452d', [0, -0.35, 0]]], flat);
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
  if (kind === 'murk') {
    g = group(mesh([
      [G.ball(2.6, 22, 16), '#5a3d80', [0, 1.9, 0], [0, 0, 0], [1, 0.85, 1]], [G.ball(1.5, 14, 10), '#7a5ab0', [0, 3.4, -0.2], [0, 0, 0], [1.2, 0.5, 1]],
      ...[-1, 1].flatMap(s => [
        [G.cone(0.5, 2.4, 6), '#e9dcc0', [s * 1.6, 4.3, 0], [0, 0, -s * 0.5]], [G.ball(0.55, 12, 9), '#ffdf6b', [s * 0.95, 2.5, 2.05], [0, 0, 0], [1, 0.75, 0.5]],
        [G.ball(0.2, 8, 6), '#2a1220', [s * 0.9, 2.5, 2.32], [0, 0, 0], [0.6, 1.6, 0.6]], [G.box(1.1, 0.2, 0.3), '#241733', [s * 0.95, 3.02, 2.15], [0, 0, s * 0.35]],
        [G.ball(0.9, 10, 8), '#6a4a96', [s * 2.6, 1.1, 0.7]],
      ]),
      ...[-0.8, -0.4, 0, 0.4, 0.8].map(x => [G.cone(0.17, 0.5, 4), '#fff4e2', [x, 1.45 + Math.abs(x) * 0.18, 2.42], [PI, 0, 0]]),
    ], mat), glow('#a06bff', 12, 0.28));
    g.children[1].position.y = 2;
  }
  g.userData = { mat, body: g.children[0] };
  return g;
}
