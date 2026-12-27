// GlimmerTide: the game itself. Sections: save, scene, world, player, creatures, story, camera, input, loop.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, noise, PLACE, ground, slope, roadDist, makeTerrain, makeSea, makeSky, sky, SIZE } from './terrain.js';
import * as K from './models.js';
import { startAudio, setSound, hush, sound, sfx } from './audio.js';
import * as UI from './ui.js';

const { $ } = UI, { PI } = Math, reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, b, t) => a + (((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * t;

/* ================= save ================= */
const SAVE = 'tidelight-save-1';
const blank = () => ({
  v: 1, stage: 0, shards: { wood: false, ruins: false, peak: false }, hp: 5, maxhp: 5, coins: 0, blade: 1, bought: 0,
  shells: [], chests: [], gloops: 0, solved: false, order: ['Sun', 'Wave', 'Leaf', 'Star'].sort(() => Math.random() - 0.5), fire: 0, time: 0, falls: 0, beaten: 0,
});
let S = blank(), hasSave = false;
const store = () => { hasSave = true; try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* private browsing */ } };
function recall(hot) {
  let d = hot;
  if (!d) try { d = JSON.parse(localStorage.getItem(SAVE)); } catch { /* none */ }
  if (d?.v === 1) { S = { ...blank(), ...d }; hasSave = true; }
}

/* ================= scene ================= */
// Ask for the best 3D context first, then plainer ones: some machines refuse the first request.
const context = (() => {
  for (const o of [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false, powerPreference: 'low-power' }]) {
    const c = $('view').getContext('webgl2', { alpha: false, depth: true, stencil: false, ...o }); if (c) return c;
  }
  throw new Error('NO_WEBGL');
})();
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), context });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
let ratio = Math.min(devicePixelRatio || 1, UI.touch ? 1.5 : 2);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
scene.fog = new THREE.Fog('#fff', 70, 330);
const hemi = new THREE.HemisphereLight('#fff', '#fff', 1.6), sunLight = new THREE.DirectionalLight('#fff', 2.6);
sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.05;
Object.assign(sunLight.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 190 });
const seaMesh = makeSea(), skyMesh = makeSky();
scene.add(hemi, sunLight, sunLight.target, makeTerrain(), seaMesh, skyMesh);

const MOODS = {
  dusk: { top: '#1c6d80', low: '#f5ab80', glow: '#ffc27a', sun: '#ffc68f', hemi: '#b5dfe0', earth: '#8a6a5c', si: 2.7, hi: 1.55 },
  murk: { top: '#1b1238', low: '#7d4a86', glow: '#d58aff', sun: '#d3a6ff', hemi: '#9d90d8', earth: '#4d3a5e', si: 1.8, hi: 1.5 },
  dawn: { top: '#2f9fd8', low: '#ffe6b4', glow: '#fff0b0', sun: '#fff0cf', hemi: '#cdeeff', earth: '#9a8a6a', si: 3.1, hi: 1.75 },
};
const mood = { from: 'dusk', to: 'dusk', t: 1, dur: 1 };
function setMood(name, dur = 3) { if (mood.to === name) return; Object.assign(mood, { from: mood.to, to: name, t: 0, dur }); if (!dur) mood.t = 1; }
const ca = new THREE.Color(), cb = new THREE.Color();
function applyMood(dt) {
  mood.t = Math.min(1, mood.t + (mood.dur ? dt / mood.dur : 1));
  const a = MOODS[mood.from], b = MOODS[mood.to], t = mood.t, mix = k => ca.set(a[k]).lerp(cb.set(b[k]), t);
  sky.top.value.copy(mix('top')); sky.low.value.copy(mix('low')); sky.glow.value.copy(mix('glow'));
  scene.fog.color.copy(sky.low.value); sunLight.color.copy(mix('sun')); hemi.color.copy(mix('hemi')); hemi.groundColor.copy(mix('earth'));
  sunLight.intensity = lerp(a.si, b.si, t); hemi.intensity = lerp(a.hi, b.hi, t);
}

/* ================= world ================= */
const solids = [], spots = [], fires = [], bouncers = [], npcs = [], rand = rng(20);
// Everything solid is an upright cylinder (r) or box (w,d half sizes) with a flat top you can stand on.
const solid = o => { solids.push({ base: -99, ...o }); return solids.at(-1); };
function put(obj, x, z, yaw = 0, y = ground(x, z)) { obj.position.set(x, y, z); obj.rotation.y = yaw; scene.add(obj); return obj; }
const inside = (s, x, z, pad) => s.r ? Math.hypot(x - s.x, z - s.z) < s.r + pad : Math.abs(x - s.x) < s.w + pad && Math.abs(z - s.z) < s.d + pad;

const V = PLACE.village, L = PLACE.light, W = PLACE.wood, R = PLACE.ruins, F = PLACE.peak;
let dockZ = V.z; while (ground(0, dockZ) > 0.7) dockZ += 0.5;
const lighthouse = put(K.lighthouse(), 0, -13); solid({ x: 0, z: -13, r: 5.2, top: 40, cam: true });
put(K.altar(), 0, -3); solid({ x: 0, z: -3, r: 1.5, top: ground(0, -3) + 1.4 });
put(K.dock(24), 0, dockZ - 3, 0, 1.25); solid({ x: 0, z: dockZ + 8.6, w: 1.85, d: 12, top: 1.34, base: 0.9 });
const boats = [put(K.boat('#ff7d5c'), 4.5, dockZ + 12, 0.3, 0), put(K.boat('#3f8fa8'), -5, dockZ + 6, -0.5, 0)];
[[-15, 96, 1.2, '#fff0da', '#e8603f'], [15, 95, -1.2, '#f7dfc0', '#2f7f95'], [-13, 111, 1.9, '#ffe9c9', '#4d9a63'], [15, 110, -1.9, '#fff0da', '#d9962f']].forEach(([x, z, a, w, r]) => {
  put(K.house(w, r), x, z, a); solid({ x, z, r: 3.5, top: ground(x, z) + 7, cam: true });
});
[[4, 117], [5.1, 117.6], [-5, 92], [18, 102], [-9, 118]].forEach(([x, z], i) => { put(K.crate(), x, z, i); solid({ x, z, r: 0.72, top: ground(x, z) + 1.1 }); });

// Ruins
const ruin = (x, z, h, broken) => { x += R.x; z += R.z; put(K.column(h, broken), x, z); solid({ x, z, r: 0.95, top: ground(x, z) + h + 0.85 }); };
[[-14, -12, 5], [-14, 0, 2.4, 1], [-14, 12, 5.4], [14, -12, 5.4], [14, 0, 5], [14, 12, 1.8, 1], [-5, -17, 5], [5, -17, 3, 1], [-5, 17, 1.6, 1], [5, 17, 5]].forEach(a => ruin(...a));
[[0, -21, 5, 2.6, 0.6], [-20, 8, 0.6, 2, 4], [21, -7, 0.6, 3.2, 5], [9, 22, 4, 1.7, 0.6]].forEach(([x, z, w, h, d]) => { put(K.wall(w * 2, h, d * 2), R.x + x, R.z + z); solid({ x: R.x + x, z: R.z + z, w, d, top: ground(R.x + x, R.z + z) + h + 0.15 }); });
const GLYPH = { Sun: '#ffd166', Wave: '#6fe0e8', Leaf: '#9be36a', Star: '#ff9fc4' };
const braziers = Object.entries(GLYPH).map(([kind, colour], i) => {
  const a = i * PI / 2 + PI / 4, x = R.x + Math.cos(a) * 8, z = R.z + Math.sin(a) * 8, m = put(K.brazier(kind, colour), x, z);
  solid({ x, z, r: 1.05, top: ground(x, z) + 2 }); return { kind, x, z, m };
});
let lit = [];
// Tablets: each remembers one place in the order.
const TABLET = [[-22, -14], [18, 17], [-9, 25], [23, -17]].map(([x, z]) => ({ x: R.x + x, z: R.z + z }));
TABLET.forEach(t => { put(K.tablet(), t.x, t.z, angTo(t, R)); solid({ ...t, r: 0.7, top: ground(t.x, t.z) + 2 }); });

// Wood
bouncers.push({ x: W.x + 20, z: W.z + 14 }, { x: W.x - 17, z: W.z - 15 }, { x: W.x + 6, z: W.z - 24 }, { x: 24, z: 74 });
bouncers.forEach(b => { b.y = ground(b.x, b.z); b.m = put(K.bouncer(), b.x, b.z); });
const cage = put(K.cage(), W.x, W.z);
const cageSolid = solid({ x: W.x, z: W.z, r: 2.1, top: 60 });

// Frostpeak: a spiral of floating ledges round the crag
const ledges = [];
{
  let a = PI / 2, n = 21;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), rad = lerp(25, 12.2, t), y = 6.2 + i * 1.42, r = i === n - 1 ? 2.4 : 2.05;
    const m = K.ledge(r), x = F.x + Math.cos(a) * rad, z = F.z + Math.sin(a) * rad;
    put(m, x, z, 0, y);
    const s = solid({ x, z, r, top: y, base: y - 0.7, m, x0: x, z0: z, y0: y, move: [6, 11, 16].includes(i) ? 1.5 : 0, ph: i });
    ledges.push(s); a += 4.9 / rad;
  }
}

// Campfires are checkpoints
[[7, 101, 'village'], [W.x + 30, W.z + 6, 'wood'], [R.x - 29, R.z - 5, 'ruins'], [5, -66, 'peak'], [7, 33, 'light']].forEach(([x, z, id], i) => {
  const m = put(K.campfire(), x, z); solid({ x, z, r: 0.8, top: ground(x, z) + 0.4 });
  fires.push({ x, z, id, m, i });
});

// Chests
const chests = [[-23, 103, 'shells'], [W.x - 25, W.z + 14, 'heart'], [R.x + 27, R.z + 4, 'shells'], [F.x + 27, F.z - 14, 'heart'], [40, 88, 'shells'], [-44, -62, 'shells']].map(([x, z, gift], i) => {
  const m = put(K.chest(), x, z, angTo({ x, z }, L)); solid({ x, z, r: 0.85, top: ground(x, z) + 1 }); return { x, z, gift, i, m };
});

// Plants, drawn as instances
function scatter(geo, mat, list, shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, i) => {
    o.position.set(p.x, p.y ?? ground(p.x, p.z) - 0.08, p.z); o.rotation.set(0, p.a ?? rand() * 7, 0); o.scale.setScalar(p.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, p.c ? c.set(p.c) : c.setScalar(0.86 + rand() * 0.24));
  });
  im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); return im;
}
{
  const kinds = { oak: [], pine: [], giant: [], palm: [], rock: [], bush: [] }, taken = [];
  const busy = [...solids, ...bouncers, ...chests];
  const free = (x, z, gap) => !busy.some(s => inside(s.r || s.w ? s : { ...s, r: 1.8 }, x, z, gap)) && !taken.some(t => Math.hypot(t.x - x, t.z - z) < gap + t.g);
  for (let i = 0; i < 5200; i++) {
    const x = (rand() - 0.5) * 300, z = (rand() - 0.5) * 300, h = ground(x, z), p = { x, z }, road = roadDist(x, z);
    if (h < 1 || slope(x, z).s > 0.75 || road < 3.6) continue;
    const dw = dist(p, W), dr = dist(p, R), df = dist(p, F), dl = dist(p, L), dv = dist(p, V);
    if (dl < 37 || dv < 27 || dr < 27 || df < 31 || dw < 15) continue;
    let kind, gap, s = 0.8 + rand() * 0.5, r;
    if (rand() < 0.12) { kind = 'rock'; gap = 1; r = 1.1 * s; } else if (h < 1.9) { kind = 'palm'; gap = 5; r = 0.35; if (rand() < 0.5) continue; }
    else if (dw < 48) { kind = rand() < 0.75 ? 'giant' : 'bush'; gap = kind === 'giant' ? 3.4 : 1.5; r = kind === 'giant' ? 1.05 * s : 0; }
    else if (df < 52) { kind = 'pine'; gap = 2.6; r = 0.4; } else if (dr < 44) { if (rand() < 0.8) continue; kind = 'palm'; gap = 5; r = 0.35; }
    else { kind = rand() < 0.65 ? 'oak' : 'bush'; if (noise(x * 0.04, z * 0.04) < 0.42) continue; gap = kind === 'oak' ? 3 : 1.6; r = kind === 'oak' ? 0.5 : 0; }
    if (!free(x, z, gap)) continue;
    taken.push({ x, z, g: gap * 0.5 }); kinds[kind].push({ x, z, s });
    if (r) solid({ x, z, r, top: h + (kind === 'rock' ? 1.05 * s : 9) });
  }
  for (const [k, list] of Object.entries(kinds)) scatter(K.PLANT[k](), k === 'rock' ? K.flat : K.windy, list);
  const tufts = [], blooms = [];
  for (let i = 0; i < 26000 && tufts.length < (UI.touch ? 2600 : 5200); i++) {
    const x = (rand() - 0.5) * 290, z = (rand() - 0.5) * 290, h = ground(x, z), p = { x, z };
    if (h < 2 || roadDist(x, z) < 2.6 || dist(p, R) < 42 || dist(p, F) < 48 || slope(x, z).s > 0.8 || noise(x * 0.09, z * 0.09) < 0.38) continue;
    if (rand() < 0.1) blooms.push({ x, z, s: 0.8 + rand() * 0.7, c: ['#ffffff', '#ffb3a0', '#ffe27a', '#ff8fa8'][Math.floor(rand() * 4)] }); else tufts.push({ x, z, s: 0.9 + rand() * 1.1 });
  }
  scatter(K.PLANT.grass(), K.windy, tufts, false); scatter(K.PLANT.flower(), K.windy, blooms, false);
}

// Golden shells
const shellAt = [];
{
  const add = (x, z, y) => shellAt.push({ x, z, y: y ?? ground(x, z) + 0.9 });
  for (let z = 84; z > 34; z -= 8) add(Math.sin(z) * 1.5, z);
  for (let i = 0; i < 6; i++) { add(-38 - i * 7, Math.sin(i * 2) * 2); add(38 + i * 6, Math.sin(i * 2) * 2); }
  for (let i = 0; i < 4; i++) add(Math.sin(i * 2) * 1.4, -38 - i * 7);
  for (const b of bouncers) for (let i = 0; i < 3; i++) add(b.x, b.z, b.y + 4 + i * 1.5);
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; add(W.x + Math.cos(a) * 12, W.z + Math.sin(a) * 12); }
  for (let i = 1; i < ledges.length - 1; i += 3) add(ledges[i].x0, ledges[i].z0, ledges[i].y0 + 1);
  for (let i = 0; i < 4; i++) add(0, dockZ + 4 + i * 4, 2.3);
  for (let i = 0; i < 5; i++) add(R.x - 6 + i * 3, R.z - 25);
}
const shellMesh = new THREE.InstancedMesh(K.shellGeo(), K.soft, shellAt.length); shellMesh.frustumCulled = false; scene.add(shellMesh);

// Shards
const SHARD = {
  wood: { colour: '#7dff8a', name: 'Green Shard', x: W.x, z: W.z, y: ground(W.x, W.z) + 1.7 },
  ruins: { colour: '#ffb13d', name: 'Amber Shard', x: R.x, z: R.z, y: ground(R.x, R.z) + 1.7 },
  peak: { colour: '#7fdcff', name: 'Frost Shard', x: F.x, z: F.z, y: ground(F.x, F.z) + 1.7 },
};
for (const q of Object.values(SHARD)) { q.m = K.shard(q.colour); put(q.m, q.x, q.z, 0, q.y); q.lamp = K.shard(q.colour); q.lamp.userData.beacon.visible = false; q.lamp.scale.setScalar(0.6); q.lamp.visible = false; scene.add(q.lamp); }
const seal = put(K.mesh([[K.G.cyl(2.6, 2.9, 0.5, 10), '#cf9f63', [0, 0.25, 0]], [K.G.cyl(1.5, 1.7, 2.6, 6), '#8a6a5c', [0, 1.7, 0]], [K.G.ring(1.6, 0.14, 12), '#ffd166', [0, 2.3, 0], [PI / 2, 0, 0]]]), R.x, R.z);
const sealSolid = solid({ x: R.x, z: R.z, r: 2.1, top: ground(R.x, R.z) + 3 });

/* ================= particles, floating bits ================= */
const BITS = 320, bits = [], bitMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.16), new THREE.MeshBasicMaterial(), BITS), O = new THREE.Object3D(), C = new THREE.Color();
bitMesh.frustumCulled = false; scene.add(bitMesh); let bitAt = 0;
for (let i = 0; i < BITS; i++) { bits.push({ life: 0 }); bitMesh.setColorAt(i, C.set('#fff')); }
function burst(x, y, z, n, colour, speed = 5, up = 4, size = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = speed * (0.3 + Math.random() * 0.7), b = bits[bitAt];
    Object.assign(b, { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (0.3 + Math.random()), life: 0.5 + Math.random() * 0.5, s: size * (0.6 + Math.random() * 0.8) });
    bitMesh.setColorAt(bitAt, C.set(colour)); bitAt = (bitAt + 1) % BITS;
  }
  bitMesh.instanceColor.needsUpdate = true;
}
const loot = [], shots = [], rings = [];
const lootShell = K.shellGeo();
function drop(x, y, z, kind) {
  const m = kind === 'heart' ? K.heart() : new THREE.Mesh(lootShell, K.soft); m.position.set(x, y + 0.5, z); scene.add(m);
  loot.push({ m, kind, vx: (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6, vy: 7, t: 0 });
}
function shoot(from, dir, mine, colour, speed = 13, dmg = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(mine ? 0.32 : 0.36, 1), new THREE.MeshBasicMaterial({ color: colour })); m.add(K.glow(colour, 2.4, 0.7)); m.position.copy(from); scene.add(m);
  shots.push({ m, v: dir.clone().normalize().multiplyScalar(speed), mine, t: 0, dmg, colour });
}
function shockwave(x, y, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#d9a2ff' })); m.position.set(x, y + 0.35, z); scene.add(m); rings.push({ m, r: 2, hit: false });
}

/* ================= player ================= */
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: PI, grounded: true, coyote: 0, buffer: 0, jumps: 0, swing: 0, combo: 0, dodge: 0, dodgeCd: 0, safe: 0, blink: 0, bolt: 0, glide: false, walk: 0, dead: 0, on: null, squash: 0, swim: false };
const hero = K.person({ coat: '#2a7f98', trim: '#ffd166', hair: '#5a3022', scarf: '#ff6f52', sword: true });
scene.add(hero);
const arc = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.7, 20, 1, 0, 2.3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
scene.add(arc);
const pads = { x: 0, z: 0 }, keys = new Set();
const has = k => S.shards[k];

function floorAt(x, z, y, pad = 0) {
  let g = ground(x, z), on = null;
  for (const s of solids) if (!s.off && s.top > g && s.top <= y + 0.5 && inside(s, x, z, pad)) { g = s.top; on = s; }
  return [g, on];
}
function pushOut(b, rad) {
  for (const s of solids) {
    if (s.off || s.top <= b.y + 0.5 || s.base > b.y + 1.5 || Math.abs(b.x - s.x) > 12 || !inside(s, b.x, b.z, rad)) continue;
    if (s.r) { const dx = b.x - s.x, dz = b.z - s.z, d = Math.hypot(dx, dz) || 0.01; b.x = s.x + dx / d * (s.r + rad); b.z = s.z + dz / d * (s.r + rad); }
    else { const dx = b.x - s.x, dz = b.z - s.z, ox = s.w + rad - Math.abs(dx), oz = s.d + rad - Math.abs(dz); if (ox < oz) b.x += Math.sign(dx) * ox; else b.z += Math.sign(dz) * oz; }
  }
}
function walkTo(b, dx, dz) { // refuses steep ground, tries each axis so you slide along it
  const ok = (x, z) => { const g = ground(x, z), run = Math.hypot(x - b.x, z - b.z); return g <= b.y + 0.02 || (g - ground(b.x, b.z)) / (run || 1) < 1.35; };
  if (ok(b.x + dx, b.z + dz)) { b.x += dx; b.z += dz; } else if (ok(b.x + dx, b.z)) b.x += dx; else if (ok(b.x, b.z + dz)) b.z += dz;
}

function hurt(n, fromX, fromZ) {
  if (P.safe > 0 || P.dodge > 0 || P.dead || mode !== 'play') return;
  S.hp -= n; P.safe = P.blink = 1.3; sfx('hurt'); shake = 0.5; $('flash').style.opacity = 0.7;
  const a = Math.atan2(P.x - fromX, P.z - fromZ); P.vx = Math.sin(a) * 11; P.vz = Math.cos(a) * 11; P.vy = 5; P.grounded = false;
  if (S.hp <= 0) { S.hp = 0; P.dead = 1.8; S.falls++; burst(P.x, P.y + 1, P.z, 24, '#ff7d5c'); }
}
function toFire(i = S.fire) {
  const f = fires[i], a = angTo(f, L);
  Object.assign(P, { x: f.x + Math.sin(a) * 2.4, z: f.z + Math.cos(a) * 2.4, vx: 0, vy: 0, vz: 0, yaw: a, dead: 0, safe: 1, swing: 0, dodge: 0, on: null });
  P.y = ground(P.x, P.z); view.yaw = a + PI; view.pitch = 0.32; snapCam = true;
}

function movePlayer(dt) {
  for (const k of ['coyote', 'buffer', 'dodgeCd', 'safe', 'blink', 'bolt', 'swing', 'squash']) P[k] = Math.max(0, P[k] - dt);
  if (P.dead) {
    P.dead -= dt; P.vy -= 28 * dt; P.y = Math.max(floorAt(P.x, P.z, P.y)[0], P.y + P.vy * dt);
    if (P.dead <= 0) { P.dead = 0; S.hp = S.maxhp; if (bossFight) { endBossFight(); S.fire = 4; } toFire(); UI.toast('You wake by the campfire, hearts full.'); store(); }
    return;
  }
  let ix = pads.x, iz = pads.z;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix--; if (keys.has('KeyD') || keys.has('ArrowRight')) ix++;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz--; if (keys.has('KeyS') || keys.has('ArrowDown')) iz++;
  if (mode !== 'play' || UI.talking()) ix = iz = 0;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = ix * c + iz * s, wz = -ix * s + iz * c, push = Math.min(1, m);

  P.swim = P.y < -0.62 && !P.on;
  if (P.dodge > 0) { P.dodge -= dt; P.vx = Math.sin(P.yaw) * 19; P.vz = Math.cos(P.yaw) * 19; }
  else {
    const top = P.swim ? 5 : P.swing > 0.12 ? 5.5 : 8.6, k = 1 - Math.exp(-dt * (P.grounded ? 14 : 6));
    P.vx = lerp(P.vx, wx * top, k); P.vz = lerp(P.vz, wz * top, k);
    if (push > 0.1 && P.swing < 0.15) P.yaw = turn(P.yaw, Math.atan2(wx, wz), 1 - Math.exp(-dt * 14));
  }
  // steep ground slides you down
  const sl = !P.on && P.grounded && slope(P.x, P.z);
  const steep = sl && sl.s > 1.5; if (steep) { P.vx -= sl.gx / sl.s * 70 * dt; P.vz -= sl.gz / sl.s * 70 * dt; }

  if (P.grounded) { P.coyote = 0.12; P.jumps = 0; }
  if (P.buffer > 0 && !steep) {
    if (P.coyote > 0) { P.vy = P.swim ? 9 : 11.6; P.buffer = P.coyote = 0; P.grounded = false; P.on = null; P.squash = 0.2; sfx('jump'); }
    else if (has('peak') && P.jumps < 1) { P.jumps++; P.vy = 11; P.buffer = 0; sfx('flap'); burst(P.x, P.y, P.z, 10, '#d9f6ff', 4, 1); }
  }
  P.glide = has('wood') && !P.grounded && P.vy < -1 && keys.has('Space') && !P.swim;
  P.vy = P.glide ? Math.max(P.vy - 28 * dt, -2.4) : Math.max(P.vy - 28 * dt, -32);
  if (P.vy > 2 && !keys.has('Space') && P.short) { P.vy *= 0.6; P.short = false; }

  if (P.on?.dx) { P.x += P.on.dx; P.z += P.on.dz; }
  walkTo(P, P.vx * dt, P.vz * dt); pushOut(P, 0.42);
  if (bossFight) { const d = Math.hypot(P.x, P.z - 4), lim = 26; if (d > lim) { P.x *= lim / d; P.z = 4 + (P.z - 4) * lim / d; } }
  const far = Math.hypot(P.x, P.z); if (far > 178) { P.x *= 178 / far; P.z *= 178 / far; UI.toast('The current is too strong. Better swim back.', 1500); }

  P.y += P.vy * dt;
  const [g, on] = floorAt(P.x, P.z, P.y - Math.min(0, P.vy * dt), 0.15), sea = -0.85 + Math.sin(clock * 2) * 0.06, floor = Math.max(g, sea);
  const stick = P.grounded && P.vy <= 0 && P.y - floor < 0.42;
  if (P.y <= floor || stick) {
    if (!P.grounded && P.vy < -9) { sfx('land'); P.squash = 0.16; burst(P.x, floor + 0.1, P.z, 6, g < sea ? '#d8fff8' : '#f0e2c0', 3, 1.5, 0.7); }
    P.y = floor; P.vy = 0; P.grounded = true; P.on = floor === g ? on : null;
  } else { P.grounded = false; P.on = null; }
  for (const b of bouncers) if (P.vy <= 0 && Math.hypot(P.x - b.x, P.z - b.z) < 1.8 && P.y < b.y + 1.9 && P.y > b.y + 0.6 || (P.grounded && Math.hypot(P.x - b.x, P.z - b.z) < 1.5)) {
    P.y = Math.max(P.y, b.y + 1.9); P.vy = 19; P.grounded = false; P.jumps = 0; b.t = 0.4; sfx('bounce'); burst(b.x, b.y + 2, b.z, 10, '#ffd9c4');
  }
  const run = Math.hypot(P.vx, P.vz);
  if (P.grounded) { const w = P.walk; P.walk += run * dt * 1.35; if (run > 5 && Math.floor(w / PI) !== Math.floor(P.walk / PI)) burst(P.x, P.y + 0.1, P.z, 2, P.swim ? '#d8fff8' : '#f0e2c0', 1.5, 1.2, 0.6); }
}
function strike() {
  if (P.swing > 0.1 || P.dead || P.dodge > 0) return;
  P.swing = 0.34; P.combo = (P.combo + 1) % 3; P.landed = false; sfx('swing');
  let best = 5.5, aim = null; for (const e of foes) { const d = dist(e, P) - e.r; if (d < best && !e.dead) { best = d; aim = e; } }
  if (aim) P.yaw = angTo(P, aim);
  else if (!UI.touch && locked()) P.yaw = view.yaw + PI;
}
function swingHits() {
  if (P.swing <= 0 || P.swing > 0.26 || P.landed) return;
  P.landed = true;
  for (const e of foes) {
    if (e.dead || dist(e, P) - e.r > 2.5 || Math.abs(e.y - P.y) > 3.2) continue;
    if (Math.cos(angTo(P, e) - P.yaw) < 0.1 && dist(e, P) > e.r + 0.6) continue;
    harm(e, S.blade + (P.combo === 0 ? 1 : 0), P.yaw);
  }
  for (const q of shots) if (!q.mine && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 3.2 && Math.abs(q.m.position.y - P.y - 1) < 2) { q.mine = true; q.v.multiplyScalar(-1.6); q.t = 0; q.dmg = 2; sfx('hit'); }
}
function dodge() { if (P.dodgeCd > 0 || P.dead) return; P.dodge = 0.24; P.dodgeCd = 0.75; sfx('dodge'); burst(P.x, P.y + 0.4, P.z, 6, '#fff4e2', 3, 1); let ix = 0; if (keys.size || pads.x || pads.z) ix = Math.hypot(P.vx, P.vz); if (ix > 2) P.yaw = Math.atan2(P.vx, P.vz); }
function bolt() {
  if (!has('ruins') || P.bolt > 0 || P.dead) return;
  P.bolt = 0.9; sfx('bolt');
  let best = 24, aim = null; for (const e of foes) { const d = dist(e, P), a = Math.cos(angTo(P, e) - (view.yaw + PI)); if (d < best && a > 0.6 && !e.dead) { best = d; aim = e; } }
  const from = new THREE.Vector3(P.x, P.y + 1.1, P.z), a = aim ? angTo(P, aim) : view.yaw + PI; P.yaw = a;
  shoot(from, new THREE.Vector3(Math.sin(a) * (aim ? best : 1), aim ? aim.y + aim.r * 0.8 - P.y - 1.1 : 0, Math.cos(a) * (aim ? best : 1)), true, '#ffb13d', 24, 2);
}
function poseHero(dt) {
  const u = hero.userData, run = Math.hypot(P.vx, P.vz) / 8.6, w = Math.sin(P.walk * 1), k = 1 - Math.exp(-dt * 18), to = (o, ax, v) => { o.rotation[ax] = lerp(o.rotation[ax], v, k); };
  hero.position.set(P.x, P.y, P.z); hero.rotation.y = P.yaw;
  hero.visible = !(P.blink > 0 && P.blink < 1.25 && !P.dead && mode === 'play' && Math.floor(P.blink * 14) % 2);
  if (P.dead) { to(u.rig, 'x', -1.45); return; }
  const air = !P.grounded, r = Math.min(1, run);
  to(u.legL, 'x', air ? 0.5 : w * r * 1.05); to(u.legR, 'x', air ? -0.4 : -w * r * 1.05);
  to(u.armL, 'x', P.glide ? -2.9 : air ? -1.2 : -w * r * 0.9 + Math.sin(clock * 2) * 0.05);
  to(u.body, 'z', w * r * 0.06); to(u.rig, 'x', P.dodge > 0 ? 0.9 : r * 0.16); to(u.head, 'x', P.swim ? -0.2 : -r * 0.08);
  if (P.swing > 0) {
    const t = 1 - P.swing / 0.34, side = P.combo % 2 ? 1 : -1, e = smooth(0, 0.7, t);
    u.armR.rotation.x = P.combo === 0 ? lerp(-3, -0.4, e) : -1.45; u.armR.rotation.z = P.combo === 0 ? 0 : side * lerp(1.5, -1.5, e); u.body.rotation.y = P.combo === 0 ? 0 : side * lerp(-0.5, 0.5, e);
    arc.position.set(P.x, P.y + (P.combo === 0 ? 0.7 : 1), P.z); arc.rotation.set(0, P.yaw - PI / 2 - 1.15 + side * lerp(0.5, -0.4, e) , 0); arc.material.opacity = 0.6 * (1 - t) * (t > 0.12);
  } else { to(u.armR, 'x', P.glide ? -2.9 : air ? -1 : w * r * 0.9); to(u.armR, 'z', 0.25); to(u.body, 'y', 0); arc.material.opacity = 0; }
  u.glider.visible = P.glide;
  u.tail.rotation.x = lerp(u.tail.rotation.x, (air ? clamp(P.vy * 0.06, -0.9, 0.9) : -0.95 + r * 0.95) + Math.sin(clock * 9) * 0.12 * (0.2 + r), k);
  const q = P.squash > 0 ? Math.sin(P.squash / 0.2 * PI) * 0.16 : 0; u.rig.scale.set(1 + q, 1 - q, 1 + q); u.rig.position.y = P.grounded ? Math.abs(w) * r * 0.08 : 0;
}

/* ================= creatures ================= */
const foes = [];
const KIND = { gloop: { hp: 3, r: 0.8, gold: 1 }, crab: { hp: 4, r: 1, gold: 2 }, wisp: { hp: 3, r: 0.7, gold: 2 }, murk: { hp: 90, r: 2.6, gold: 0 } };
function spawn(kind, x, z, extra = {}) {
  const m = K.creature(kind); scene.add(m);
  const e = { kind, x, z, y: ground(x, z), vx: 0, vz: 0, vy: 0, home: { x, z }, yaw: Math.random() * 6, t: Math.random() * 2, state: 'idle', flash: 0, m, max: KIND[kind].hp, ...KIND[kind], ...extra };
  m.position.set(x, e.y, z); foes.push(e); return e;
}
function harm(e, n, yaw) {
  if (e.dead || e.state === 'enter') return;
  if (e.kind === 'murk') n = e.state === 'dizzy' ? n * 2 : n;
  e.hp -= n; e.flash = 0.14; freeze = 0.045; shake = Math.max(shake, 0.18); sfx('hit'); e.woke = true;
  burst(e.x, e.y + e.r, e.z, 9, e.kind === 'crab' ? '#ff8a66' : e.kind === 'wisp' ? '#9be3f7' : '#c77bd0');
  if (e.kind !== 'murk') { e.vx = Math.sin(yaw) * 11; e.vz = Math.cos(yaw) * 11; e.vy = 4; if (e.state === 'charge') e.state = 'idle'; e.t = 0.7; }
  if (e.hp <= 0) slay(e);
}
function slay(e) {
  e.dead = 0.25; sfx('pop'); S.beaten++;
  burst(e.x, e.y + e.r, e.z, 22, e.kind === 'crab' ? '#ff8a66' : e.kind === 'wisp' ? '#9be3f7' : '#a04fb0', 8, 6);
  if (e.kind === 'murk') return bossDown(e);
  for (let i = 0; i < e.gold; i++) drop(e.x, e.y, e.z, 'shell');
  if (Math.random() < (S.hp < 3 ? 0.6 : 0.25)) drop(e.x, e.y, e.z, 'heart');
  if (e.guard && S.gloops < 6) {
    S.gloops++;
    if (S.gloops >= 6) { store(); film({ x: W.x + 9, y: W.y0 + 6, z: W.z + 9 }, SHARD.wood, 3, t => { cage.scale.set(1 + t * 0.4, Math.max(0.01, 1 - t * 0.6), 1 + t * 0.4); }, () => { openCage(); burst(W.x, W.y0 + 2, W.z, 40, '#c65b8a', 9, 7); sfx('chest'); UI.toast('The thorns wither. The Green Shard is free!'); }); }
  }
}
W.y0 = ground(W.x, W.z);
const openCage = () => { cage.visible = false; cageSolid.off = true; };
const openSeal = () => { seal.visible = false; sealSolid.off = true; };

function moveFoe(e, dt, drag = 5) {
  walkTo(e, e.vx * dt, e.vz * dt); pushOut(e, e.r * 0.6);
  e.vy -= 26 * dt; e.y += e.vy * dt; const g = Math.max(ground(e.x, e.z), -0.6);
  e.air = e.y > g + 0.05; if (e.y <= g) { e.y = g; e.vy = 0; const k = Math.exp(-dt * drag); e.vx *= k; e.vz *= k; }
}
function runFoes(dt) {
  for (let i = foes.length - 1; i >= 0; i--) {
    const e = foes[i], b = e.m.userData.body, d = dist(e, P);
    e.flash = Math.max(0, e.flash - dt); e.m.userData.mat.emissive.setScalar(e.flash > 0 ? 0.75 : 0); if (e.kind === 'murk' && !e.flash) e.m.userData.mat.emissive.set('#2c1c4a');
    if (e.dead) { e.dead -= dt; e.m.scale.setScalar(Math.max(0.01, e.dead * 4)); if (e.dead <= 0) { scene.remove(e.m); foes.splice(i, 1); } continue; }
    if (d > 75) continue;
    e.t -= dt;
    const leash = dist(e, e.home) > 26, chase = d < (e.woke ? 24 : 14) && !leash && !P.dead && P.y - e.y < 6, aim = chase ? P : e.home;
    if (e.kind === 'gloop') {
      if (e.t <= 0 && !e.air) { const a = angTo(e, chase || leash ? aim : { x: e.home.x + (Math.random() - 0.5) * 12, z: e.home.z + (Math.random() - 0.5) * 12 }), v = chase ? 7 : 3.5; e.yaw = a; e.vx = Math.sin(a) * v; e.vz = Math.cos(a) * v; e.vy = chase ? 8 : 5; e.t = chase ? 1 + Math.random() * 0.4 : 1.6 + Math.random() * 2; }
      moveFoe(e, dt, 8); const st = e.air ? 1 + clamp(e.vy * 0.03, -0.2, 0.25) : 1 + Math.sin(clock * 5 + i) * 0.06 - (e.t < 0.25 ? 0.25 : 0); b.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
    } else if (e.kind === 'crab') {
      if (e.state === 'idle') {
        e.yaw = turn(e.yaw, angTo(e, aim), dt * 5);
        if (chase || leash) { const side = Math.sin(clock * 1.4 + i * 2) * 3, a = e.yaw; e.vx = Math.sin(a) * 2.4 + Math.cos(a) * side; e.vz = Math.cos(a) * 2.4 - Math.sin(a) * side; }
        if (chase && d < 9 && e.t <= 0) { e.state = 'wind'; e.t = 0.6; }
      } else if (e.state === 'wind') { e.vx *= 0.8; e.vz *= 0.8; e.yaw = turn(e.yaw, angTo(e, P), dt * 8); if (e.t <= 0) { e.state = 'charge'; e.t = 0.65; sfx('dodge'); } }
      else if (e.state === 'charge') { e.vx = Math.sin(e.yaw) * 14; e.vz = Math.cos(e.yaw) * 14; if (e.t <= 0) { e.state = 'idle'; e.t = 1.6; } }
      moveFoe(e, dt, 6); b.position.x = e.state === 'wind' ? Math.sin(clock * 60) * 0.08 : 0; b.position.y = Math.abs(Math.sin(clock * 12 + i)) * 0.08; b.rotation.x = e.state === 'wind' ? -0.3 : 0;
    } else if (e.kind === 'wisp') {
      e.yaw = turn(e.yaw, angTo(e, P), dt * 4);
      const want = d < 6 ? -4 : d > 10 ? 4 : 0, sx = Math.cos(e.yaw) * Math.sin(clock + i) * 2.4, sz = -Math.sin(e.yaw) * Math.sin(clock + i) * 2.4;
      const tx = chase ? Math.sin(e.yaw) * want + sx : (e.home.x - e.x) * 0.5, tz = chase ? Math.cos(e.yaw) * want + sz : (e.home.z - e.z) * 0.5, k = 1 - Math.exp(-dt * 3);
      e.vx = lerp(e.vx, tx, k); e.vz = lerp(e.vz, tz, k); e.x += e.vx * dt; e.z += e.vz * dt; pushOut(e, 0.6);
      e.y = lerp(e.y, Math.max(0, ground(e.x, e.z)) + 1.5 + Math.sin(clock * 2 + i) * 0.3, k);
      if (chase && d < 15 && e.t <= 0) { e.t = 2.4 + Math.random(); shoot(new THREE.Vector3(e.x, e.y, e.z), new THREE.Vector3(P.x - e.x, P.y + 0.9 - e.y, P.z - e.z), false, '#8fe6ff', 10); sfx('bolt'); }
      b.scale.setScalar(e.t < 0.35 && chase ? 1.25 : 1);
    } else runMurk(e, dt, d, b);
    e.m.position.set(e.x, e.y, e.z); e.m.rotation.y = e.yaw;
    if (e.kind !== 'wisp' && e.state !== 'enter' && d < e.r + 0.45 && Math.abs(P.y - e.y) < e.r * 1.5) hurt(1, e.x, e.z);
  }
}

/* ---------- the Murk ---------- */
let bossFight = null;
function startBoss() {
  bossFight = spawn('murk', 0, 14, { state: 'enter', t: 3.2, jumps: 0, phase: 1 }); bossFight.y = ground(0, 14) - 7;
  setMood('murk', 2.5); sound.mood = 'boss'; sfx('roar'); Object.assign(P, { x: 0, z: 1.5, yaw: 0, vx: 0, vz: 0 }); P.y = ground(0, 1.5); S.hp = Math.max(S.hp, 3);
  film({ x: 9, y: ground(0, 0) + 4, z: 1 }, { x: 0, y: ground(0, 0) + 3, z: 14 }, 3.6, () => { shake = Math.max(shake, 0.25); }, () => { view.yaw = PI; view.pitch = 0.4; UI.toast('Jump the shockwaves. Strike hardest when it is dizzy!', 5000); });
}
function endBossFight() { for (let i = foes.length - 1; i >= 0; i--) if (foes[i].kind === 'murk' || foes[i].minion) { scene.remove(foes[i].m); foes.splice(i, 1); } bossFight = null; UI.bossBar(null); setMood('dusk', 2); sound.mood = 'calm'; }
function runMurk(e, dt, d, b) {
  const g = ground(e.x, e.z), frac = e.hp / e.max, phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  UI.bossBar(clamp(frac));
  if (phase > e.phase) { e.phase = phase; sfx('roar'); for (let i = 0; i < phase; i++) { const a = Math.random() * 7; spawn('gloop', Math.sin(a) * 15, 6 + Math.cos(a) * 12, { minion: true, woke: true }); } }
  let sq = 1 + Math.sin(clock * 3) * 0.03;
  if (e.state === 'enter') { e.y = lerp(e.y, g, 1 - Math.exp(-dt * 2)); e.yaw = angTo(e, P); if (e.t <= 0) { e.state = 'think'; e.t = 0.8; e.y = g; } }
  else if (e.state === 'think') { e.yaw = turn(e.yaw, angTo(e, P), dt * 4); if (e.t <= 0) { const spit = d > 11 ? 0.65 : 0.3; e.state = Math.random() < spit ? 'spit' : 'crouch'; e.t = e.state === 'spit' ? 0.7 : 0.55; e.jumps = 1 + (phase > 1) + (phase > 2); } }
  else if (e.state === 'crouch') { sq = 0.72; e.yaw = turn(e.yaw, angTo(e, P), dt * 8); if (e.t <= 0) { e.state = 'leap'; const far = Math.min(d, 13), air = 1; e.vx = Math.sin(e.yaw) * far / air; e.vz = Math.cos(e.yaw) * far / air; e.vy = 14; } }
  else if (e.state === 'leap') {
    e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= 28 * dt; e.y += e.vy * dt; sq = 1.15; const m = Math.hypot(e.x, e.z - 4); if (m > 23) { e.x *= 23 / m; e.z = 4 + (e.z - 4) * 23 / m; }
    const dl = Math.hypot(e.x, e.z + 13); if (dl < 8.5) { e.x *= 8.5 / dl; e.z = -13 + (e.z + 13) * 8.5 / dl; }
    if (e.y <= ground(e.x, e.z) && e.vy < 0) { e.y = ground(e.x, e.z); sfx('slam'); shake = 0.7; shockwave(e.x, e.y, e.z); burst(e.x, e.y + 0.3, e.z, 26, '#8a6bb0', 11, 4, 1.4); e.jumps--; if (e.jumps > 0) { e.state = 'crouch'; e.t = 0.6; } else { e.state = 'dizzy'; e.t = 2.6 - phase * 0.3; } }
  } else if (e.state === 'dizzy') { sq = 0.85 + Math.sin(clock * 12) * 0.03; b.rotation.z = Math.sin(clock * 7) * 0.13; if (Math.random() < dt * 9) burst(e.x, e.y + 5, e.z, 1, '#ffe28a', 3, 2, 1.5); if (e.t <= 0) { b.rotation.z = 0; e.state = 'think'; e.t = 0.7 - phase * 0.1; } }
  else if (e.state === 'spit') { sq = 1.12; e.yaw = turn(e.yaw, angTo(e, P), dt * 8); if (e.t <= 0) { const n = 1 + phase * 2; for (let i = 0; i < n; i++) { const a = e.yaw + (i - (n - 1) / 2) * 0.24; shoot(new THREE.Vector3(e.x + Math.sin(a) * 2.6, e.y + 1.7, e.z + Math.cos(a) * 2.6), new THREE.Vector3(Math.sin(a), -0.06, Math.cos(a)), false, '#c58bff', 12); } sfx('bolt'); e.state = 'think'; e.t = 1.3 - phase * 0.15; } }
  b.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
}
function bossDown(e) {
  S.stage = 3; S.fire = 4; bossFight = null; UI.bossBar(null); sound.mood = 'calm'; sfx('roar'); shake = 1; e.dead = 0.5;
  for (const f of foes) if (f.minion) f.dead = 0.25; for (const q of shots) q.t = 99;
  for (let i = 0; i < 6; i++) setTimeout(() => burst(e.x + (Math.random() - 0.5) * 4, e.y + Math.random() * 4, e.z + (Math.random() - 0.5) * 4, 24, i % 2 ? '#a86bff' : '#ffe28a', 10, 9, 1.6), i * 130);
  setMood('dusk', 3); store(); UI.toast('The Murk is beaten! Light the lamp at the lighthouse door.', 6000);
}

/* ================= flying things ================= */
function runBits(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const q = shots[i], p = q.m.position; q.t += dt; p.addScaledVector(q.v, dt); let gone = q.t > 3 || p.y < ground(p.x, p.z) - 0.2;
    if (q.mine) { for (const e of foes) if (!e.dead && Math.hypot(p.x - e.x, p.z - e.z) < e.r + 0.5 && p.y > e.y - 0.8 && p.y < e.y + e.r * 2 + 0.6) { harm(e, q.dmg, Math.atan2(q.v.x, q.v.z)); gone = true; break; } }
    else if (Math.hypot(p.x - P.x, p.z - P.z) < 0.7 && p.y > P.y - 0.2 && p.y < P.y + 1.9 && P.dodge <= 0) { hurt(1, p.x - q.v.x, p.z - q.v.z); gone = true; }
    if (!gone) for (const s of solids) if (!s.off && s.top > p.y && s.base < p.y && Math.abs(s.x - p.x) < 8 && inside(s, p.x, p.z, 0)) { gone = true; break; }
    if (gone) { burst(p.x, p.y, p.z, 6, q.colour, 4, 2); scene.remove(q.m); shots.splice(i, 1); }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const q = rings[i]; q.r += dt * 13; q.m.scale.set(q.r, 6, q.r); const d = Math.hypot(P.x - q.m.position.x, P.z - q.m.position.z);
    if (!q.hit && Math.abs(d - q.r) < 0.6 && P.y < q.m.position.y + 0.45) { q.hit = true; hurt(1, q.m.position.x, q.m.position.z); }
    if (q.r > 26) { scene.remove(q.m); rings.splice(i, 1); }
  }
  for (let i = loot.length - 1; i >= 0; i--) {
    const q = loot[i], p = q.m.position; q.t += dt; q.vy -= 22 * dt; const d = Math.hypot(P.x - p.x, P.y + 0.8 - p.y, P.z - p.z);
    if (q.t > 0.5 && d < 4) { const k = dt * 12 / d; p.x += (P.x - p.x) * k; p.y += (P.y + 0.8 - p.y) * k; p.z += (P.z - p.z) * k; } else { p.x += q.vx * dt; p.z += q.vz * dt; p.y += q.vy * dt; }
    const g = Math.max(-0.2, floorAt(p.x, p.z, p.y + 0.3)[0]) + 0.5; if (p.y < g) { p.y = g; q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; } q.m.rotation.y += dt * 3;
    if (q.t > 0.4 && d < 1.1) { if (q.kind === 'heart') { S.hp = Math.min(S.maxhp, S.hp + 1); sfx('heal'); } else { S.coins++; sfx('shell'); } }
    if ((q.t > 0.4 && d < 1.1) || q.t > 40) { scene.remove(q.m); loot.splice(i, 1); }
  }
  for (let i = 0; i < BITS; i++) {
    const b = bits[i]; if (b.life > 0) { b.life -= dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; O.position.set(b.x, b.y, b.z); O.rotation.set(b.life * 9, b.life * 7, 0); O.scale.setScalar(Math.max(0, b.life * 1.6 * b.s)); } else O.scale.setScalar(0);
    O.updateMatrix(); bitMesh.setMatrixAt(i, O.matrix);
  }
  bitMesh.instanceMatrix.needsUpdate = true;
  shellAt.forEach((q, i) => {
    const got = S.shells.includes(i); O.position.set(q.x, q.y + Math.sin(clock * 2 + i) * 0.12, q.z); O.rotation.set(0, clock * 2 + i, 0); O.scale.setScalar(got ? 0 : 1.25); O.updateMatrix(); shellMesh.setMatrixAt(i, O.matrix);
    if (!got && mode === 'play' && Math.hypot(P.x - q.x, P.z - q.z) < 1.3 && Math.abs(P.y + 0.9 - q.y) < 1.5) { S.shells.push(i); S.coins++; sfx('shell'); burst(q.x, q.y, q.z, 8, '#ffd166', 3, 3, 0.8); if (S.shells.length === 1) UI.toast('A golden shell! Pell on the dock trades for these.'); if (S.shells.length === shellAt.length) UI.toast('Every golden shell on the island is yours!', 5000); }
  });
  shellMesh.instanceMatrix.needsUpdate = true;
}

/* ================= story ================= */
const left = () => ['wood', 'ruins', 'peak'].filter(k => !S.shards[k]);
function person(id, name, look, x, z, talk, model) {
  const m = put(model || K.person(look), x, z, angTo({ x, z }, { x: 0, z: z - 4 })), n = { id, name, x, z, m, yaw: m.rotation.y };
  if (id === 'pell') { n.y = m.position.y = 1.34; }
  npcs.push(n); solid({ x, z, r: 0.5, top: m.position.y + 1.7, base: m.position.y - 1 });
  spots.push({ x, z, r: 2.8, y: m.position.y, label: () => `Talk to ${name}`, act: () => { n.face = angTo(n, P); P.yaw = angTo(P, n); talk(name); } });
}
person('maren', 'Keeper Maren', { coat: '#c4523a', trim: '#fff4e2', hair: '#dfe3e6', skin: '#c98f68', bun: true, legs: '#4a3a44' }, -3.4, 95, who => {
  if (S.stage === 0) return UI.say(who, [
    'You came! Thank the tides. The great lamp went out three nights ago, and the sun has hung on the horizon ever since.',
    'Something called the Murk broke the lamp into three light shards and scattered them across the island.',
    'One lies in Whispering Wood to the west, one in the Sun Ruins to the east, and one on top of Frostpeak in the north.',
    'Each shard will lend you a little of its power. Start with the Wood. Bring all three to the altar by the lighthouse, and please be careful.',
  ], () => { S.stage = 1; sfx('chest'); UI.toast('New quest: find the three light shards'); store(); });
  const n = left().length;
  if (S.stage === 1 && n) return UI.say(who, [n === 3 ? 'The Wood is the best place to begin. Follow the road up to the lighthouse, then turn west.' : `${n === 2 ? 'One shard found! Two to go.' : 'Only one shard left!'} The coloured beams in the sky show where they are.`, 'Rest at any campfire to heal. If you fall, you will wake at the last one you visited.']);
  if (S.stage < 3) return UI.say(who, ['All three shards! Take them to the altar in front of the lighthouse. The Murk will not like it, so rest first.']);
  if (S.stage === 3) return UI.say(who, ['The Murk is gone? Then what are you doing down here? Go and light that lamp!']);
  UI.say(who, ['Look at that sky. You gave us our mornings back. There will always be soup for you at my table.']);
});
person('pell', 'Pell', { coat: '#e3b341', trim: '#2f6f7f', hair: '#3b2a26', hat: 'straw', beard: '#5a4038', skin: '#e0a377' }, -1.1, dockZ + 9, shop);
person('tilly', 'Tilly', { coat: '#7b5fb0', trim: '#ffb3a0', hair: '#c9683a', bun: true, scale: 0.75, skin: '#f7cfa8' }, 5.5, 88, who => UI.say(who, [
  ['Did you know the big red mushrooms are bouncy? There is one just east of the road. Boing!', 'I counted six chests on the island. I am not allowed to open them. You are, though.'],
  ['Slimes get cross if you hit them, but they always squish down before they jump. That is when you dodge!'],
][Math.floor(clock) % 2]));
person('bram', 'Old Bram', { coat: '#8a6a4a', trim: '#e9bd78', hair: '#b9b2b4', beard: '#d8d4d0', hat: 'cap', skin: '#d79c74' }, R.x - 24, R.z + 3, who => UI.say(who, S.solved
  ? ['Forty years I have studied this seal, and you open it in an afternoon. Marvellous. Slightly annoying, but marvellous.']
  : ['The shard sits under that seal. Four fires open it, but only if they are lit in the right order.', 'Four stone tablets stand around the ruins. Each one names a single flame and its turn. Read them all, then light the fires.', 'Get it wrong and the crabs wake up. Ask me how I know.']));
person('goat', 'Mountain Goat', {}, 6, -72, who => UI.say(who, has('peak')
  ? ['Meh. You reached the top. The goat nods, once, with great respect.']
  : ['Meh-eh-eh.', has('wood') ? 'The goat looks at your leaf, then at the ledges. Hold jump in the air to glide, it seems to say.' : 'The goat looks at the floating ledges, then at your short legs. A gliding leaf from the Wood would help, it seems to say.']), K.goat());

function shop(who) {
  const deal = (cost, fn) => () => { if (S.coins < cost) return UI.say(who, [`That is ${cost} shells, friend. You have ${S.coins}. They glitter all over the island!`]); S.coins -= cost; fn(); store(); sfx('chest'); };
  const list = [];
  if (S.bought < 3) list.push([`Extra heart, ${12 + S.bought * 6} shells`, deal(12 + S.bought * 6, () => { S.bought++; S.maxhp++; S.hp = S.maxhp; UI.toast('You feel tougher. One more heart!'); })]);
  if (S.blade < 2) list.push(['Sharpen my sword, 20 shells', deal(20, () => { S.blade = 2; UI.toast('Your sword hums. It hits twice as hard!'); })]);
  if (S.hp < S.maxhp) list.push(['Hot fish soup, 3 shells', deal(3, () => { S.hp = S.maxhp; UI.toast('Delicious. All hearts restored.'); })]);
  list.push(['Just looking', null]);
  UI.ask(who, list.length > 1 ? `Fresh catch and fine goods! You have ${S.coins} golden shells. What will it be?` : 'You bought everything I had. I might retire!', list);
}
const NTH = ['first', 'second', 'third', 'last'];
TABLET.forEach((t, i) => spots.push({ ...t, r: 2.6, label: () => 'Read the tablet', act: () => UI.say('Stone tablet', [`The ${NTH[i]} flame to wake is the ${S.order[i]}.`]) }));
braziers.forEach(b => spots.push({ ...b, r: 2.7, on: () => !S.solved && !lit.includes(b.kind), label: () => `Light the ${b.kind} flame`, act: () => {
  lit.push(b.kind); b.m.userData.flame.visible = true; sfx('fire'); burst(b.x, ground(b.x, b.z) + 2.4, b.z, 14, '#ff8a3c', 3, 5);
  if (lit.at(-1) !== S.order[lit.length - 1]) {
    lit = []; sfx('wrong'); setTimeout(() => braziers.forEach(q => { q.m.userData.flame.visible = false; }), 350); UI.toast('Wrong order! The flames die and something scuttles out of the sand.');
    if (foes.filter(e => e.trap).length < 3) for (const s of [-1, 1]) spawn('crab', R.x + s * 11, R.z + 6, { trap: true, woke: true });
  } else if (lit.length === 4) {
    S.solved = true; store(); sfx('shard');
    film({ x: R.x - 10, y: ground(R.x, R.z) + 7, z: R.z + 11 }, SHARD.ruins, 3.2, t => { seal.position.y = ground(R.x, R.z) - t * 3.6; shake = Math.max(shake, 0.12); }, () => { openSeal(); UI.toast('The seal sinks away. The Amber Shard is free!'); });
  }
} }));
chests.forEach(c => spots.push({ ...c, r: 2.4, on: () => !S.chests.includes(c.i), label: () => 'Open the chest', act: () => {
  S.chests.push(c.i); sfx('chest'); burst(c.x, ground(c.x, c.z) + 1, c.z, 20, '#ffd166', 4, 7);
  if (c.gift === 'heart') { S.maxhp++; S.hp = S.maxhp; UI.toast('A heart of coral! You have one more heart.'); } else { S.coins += 8; UI.toast('Eight golden shells!'); }
  store();
} }));
fires.forEach(f => spots.push({ ...f, r: 2.6, label: () => 'Rest at the campfire', act: () => { S.hp = S.maxhp; S.fire = f.i; sfx('heal'); UI.toast('Hearts restored. Your journey is saved here.'); burst(f.x, ground(f.x, f.z) + 1, f.z, 16, '#ffb13d', 2, 6); store(); } }));
spots.push({ x: 0, z: -3, r: 3.4, on: () => (S.stage === 1 || S.stage === 2) && !left().length && !bossFight, label: () => 'Place the light shards', act: () => { S.stage = 2; S.fire = 4; store(); sfx('shard'); startBoss(); } });
spots.push({ x: 0, z: -7.4, r: 3.4, on: () => S.stage === 3, label: () => 'Light the great lamp', act: finale });

const GIFT = {
  wood: ['You found the Green Shard!', 'Its power: a leaf glider. Hold jump in the air to float.'],
  ruins: ['You found the Amber Shard!', 'Its power: the sun bolt. Press Q to throw fire at far enemies.'],
  peak: ['You found the Frost Shard!', 'Its power: a second jump. Press jump again in the air.'],
};
function takeShard(k) {
  S.shards[k] = true; S.hp = S.maxhp; store(); sfx('shard'); burst(P.x, P.y + 1.5, P.z, 50, SHARD[k].colour, 8, 9, 1.3);
  UI.say(SHARD[k].name, [...GIFT[k], ...(left().length ? [] : ['That is all three. Carry them to the altar by the lighthouse!'])]);
}
function goal() {
  if (S.stage === 0) return { x: -3.4, z: 95, y: 5.2, name: 'Keeper Maren' };
  if (S.stage < 3) {
    const l = left(); if (!l.length) return { x: 0, z: -3, y: ground(0, -3) + 3, name: 'Altar' };
    const near = l.find(k => dist(P, SHARD[k]) < 52) || l[0], q = SHARD[near];
    return near === 'peak' && P.y < 8 && dist(P, q) < 60 ? { x: ledges[0].x, z: ledges[0].z, y: 8.5, name: 'Way up' } : { x: q.x, z: q.z, y: q.y + 1.6, name: PLACE[near].name };
  }
  return S.stage === 3 ? { x: 0, z: -8, y: ground(0, -8) + 5, name: 'Lighthouse door' } : null;
}
function quest() {
  if (S.stage === 0) return ['A dark lamp', [['Speak with Keeper Maren in the village', false]]];
  if (S.stage < 3) return ['Three light shards', [
    [S.shards.wood ? 'Whispering Wood' : S.gloops < 6 ? `Whispering Wood: clear slimes ${S.gloops}/6` : 'Whispering Wood: take the shard', S.shards.wood],
    [S.shards.ruins ? 'Sun Ruins' : S.solved ? 'Sun Ruins: take the shard' : 'Sun Ruins: light four fires in order', S.shards.ruins],
    [S.shards.peak ? 'Frostpeak' : 'Frostpeak: climb to the top', S.shards.peak],
    ...(left().length ? [] : [[bossFight ? 'Defeat the Murk' : 'Bring them to the altar', false]]),
  ]];
  return S.stage === 3 ? ['Bring back the morning', [['Light the lamp at the lighthouse', false]]] : ['Hero of the harbour', [[`Golden shells ${S.shells.length}/${shellAt.length}`, S.shells.length === shellAt.length], [`Chests ${S.chests.length}/${chests.length}`, S.chests.length === chests.length]]];
}
function finale() {
  sfx('shard'); setMood('dawn', 6); sound.mood = 'dawn';
  film(null, null, reduced ? 4 : 11, (t, s) => {
    lampOn = smooth(0.05, 0.3, t); const a = 0.6 + t * 2.4, r = 46 - t * 6; s.from = { x: Math.sin(a) * r, y: 30 + t * 12, z: Math.cos(a) * r }; s.look = { x: 0, y: ground(0, 0) + 13, z: -10 };
  }, () => {
    S.stage = 4; store(); mode = 'end'; unlock();
    const min = Math.max(1, Math.round(S.time / 60)), rows = [['Time', `${min} minute${min > 1 ? 's' : ''}`], ['Golden shells', `${S.shells.length} of ${shellAt.length}`], ['Chests', `${S.chests.length} of ${chests.length}`], ['Creatures beaten', S.beaten], ['Falls', S.falls]];
    $('score').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
    $('ending').hidden = false; $('onward').focus();
  });
}
let lampOn = 0;

function populate() {
  for (const e of foes) scene.remove(e.m); foes.length = 0; bossFight = null; UI.bossBar(null);
  for (const l of [loot, shots, rings]) { l.forEach(q => scene.remove(q.m)); l.length = 0; }
  for (let i = S.gloops; i < 6; i++) { const a = i / 6 * PI * 2 + 0.4; spawn('gloop', W.x + Math.cos(a) * 9.5, W.z + Math.sin(a) * 9.5, { guard: true }); }
  [[-46, 14], [-52, -12], [20, 58], [-24, 56]].forEach(([x, z]) => spawn('gloop', x, z));
  [[52, 16], [R.x - 12, R.z - 24], [R.x + 18, R.z + 24], [40, 84], [-42, 92]].forEach(([x, z]) => spawn('crab', x, z));
  [[-12, -58], [14, -60], [F.x + 28, F.z - 6], [-46, -56]].forEach(([x, z]) => spawn('wisp', x, z));
  lit = []; braziers.forEach(b => { b.m.userData.flame.visible = S.solved; });
  cage.visible = S.gloops < 6; cageSolid.off = !cage.visible; cage.scale.setScalar(1); seal.visible = !S.solved; sealSolid.off = S.solved; seal.position.y = ground(R.x, R.z);
  lampOn = S.stage === 4 ? 1 : 0; mood.to = mood.from = S.stage === 4 ? 'dawn' : 'dusk'; mood.t = 1; sound.mood = S.stage === 4 ? 'dawn' : 'calm'; region = '';
  if (S.stage === 2) S.stage = 1;
}

/* ================= camera ================= */
const view = { yaw: 0, pitch: 0.32, dist: 8.5, x: 0, y: 0, z: 0, idle: 9 };
let snapCam = true, shake = 0, freeze = 0, shot = null, clock = 0, mode = 'title', region = '';
function film(from, look, dur, each, done) { shot = { from, look, dur, t: 0, each, done }; mode = 'film'; document.body.classList.add('cine'); }
const eye = new THREE.Vector3(), aimAt = new THREE.Vector3();
function runCamera(dt) {
  if (mode === 'title') {
    const a = (reduced ? 0 : clock * 0.035) + 0.62; cam.position.set(Math.sin(a) * 64, 31, Math.cos(a) * 64);
    const wide = innerWidth > innerHeight; aimAt.set(0, 20, -10); cam.lookAt(aimAt); cam.setViewOffset(innerWidth, innerHeight, wide ? -innerWidth * 0.17 : 0, wide ? 0 : innerHeight * 0.14, innerWidth, innerHeight); return;
  }
  if (cam.view) cam.clearViewOffset();
  if (shot) {
    shot.t += dt; const t = clamp(shot.t / shot.dur); shot.each?.(t, shot); cam.position.set(shot.from.x, shot.from.y, shot.from.z); cam.lookAt(shot.look.x, shot.look.y, shot.look.z);
    if (t >= 1) { const d = shot.done; shot = null; mode = 'play'; document.body.classList.remove('cine'); snapCam = true; d?.(); }
  } else {
    view.idle += dt;
    if (!locked() && view.idle > 1.2 && P.grounded && Math.hypot(P.vx, P.vz) > 3) view.yaw = turn(view.yaw, P.yaw + PI, dt * 1.1 * Math.abs(Math.sin(P.yaw - view.yaw)));
    const k = snapCam ? 1 : 1 - Math.exp(-dt * 14), ky = snapCam ? 1 : 1 - Math.exp(-dt * 9); snapCam = false;
    view.x = lerp(view.x, P.x, k); view.y = lerp(view.y, P.y, ky); view.z = lerp(view.z, P.z, k);
    const want = bossFight ? 12.5 : 8.5, cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), dx = Math.sin(view.yaw) * cp, dz = Math.cos(view.yaw) * cp; let far = want;
    for (let r = 1; r <= want; r += 0.5) { const x = view.x + dx * r, z = view.z + dz * r, y = view.y + 1.6 + sp * r; if (y < ground(x, z) + 0.3 || solids.some(s => s.cam && s.top > y && inside(s, x, z, 0.3))) { far = Math.max(1.6, r - 0.5); break; } }
    view.dist = far < view.dist ? lerp(view.dist, far, 1 - Math.exp(-dt * 20)) : lerp(view.dist, far, 1 - Math.exp(-dt * 4));
    eye.set(view.x + dx * view.dist, view.y + 1.6 + sp * view.dist, view.z + dz * view.dist); eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 0.4, 0.4);
    cam.position.copy(eye); cam.lookAt(view.x, view.y + 1.55, view.z);
  }
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); if (!reduced) { cam.position.x += (Math.random() - 0.5) * shake * 0.5; cam.position.y += (Math.random() - 0.5) * shake * 0.5; } }
}

/* ================= input ================= */
const canvas = $('view'), locked = () => document.pointerLockElement === canvas;
let letGo = false;
const lock = () => { if (UI.touch || locked()) return; letGo = false; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } };
const unlock = () => { letGo = true; if (locked()) document.exitPointerLock(); };
document.addEventListener('pointerlockchange', () => { if (!locked() && !letGo && mode === 'play') pause(true); });
function pause(on) {
  if (on && mode !== 'play') return; mode = on ? 'pause' : 'play'; $('pause').hidden = !on; keys.clear(); pads.x = pads.z = 0;
  if (on) { unlock(); store(); $('resume').focus(); } else lock();
}
function map(on) {
  if (on && mode !== 'play') return; mode = on ? 'map' : 'play'; $('bigMap').hidden = !on; keys.clear();
  if (on) { unlock(); UI.bigMap(P, P.yaw, goal(), fires, npcs); $('mapClose').focus(); } else lock();
}
let near = null;
function press(code) {
  if (mode === 'pause') { if (code === 'Escape' || code === 'KeyP') pause(false); return; }
  if (mode === 'map') { if (['Escape', 'KeyM'].includes(code)) map(false); return; }
  if (mode === 'film') { if (shot?.t > 0.8 && ['Space', 'Enter', 'KeyE'].includes(code)) shot.t = shot.dur; return; }
  if (mode !== 'play') return;
  if (UI.talking()) return UI.talkKey(code);
  if (code === 'Space') { P.buffer = 0.13; P.short = true; }
  if (code === 'KeyJ') strike();
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') dodge();
  if (code === 'KeyQ') bolt();
  if (code === 'KeyE' || code === 'Enter') near?.act();
  if (code === 'KeyM') map(true);
  if (code === 'Escape' || code === 'KeyP') pause(true);
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode !== 'title' && mode !== 'end' && (e.code === 'Space' || e.code.startsWith('Arrow')) && !e.target.closest?.('.sheet')) e.preventDefault();
  if (e.repeat) return; keys.add(e.code); press(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (mode === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && mode === 'play') pause(true); });
const look = (dx, dy, k) => { const s = +$('sens').value * k; view.yaw -= dx * s; view.pitch = clamp(view.pitch + dy * s, -0.35, 1.25); view.idle = 0; };
let drag = null;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (mode === 'film') return press('Space'); if (mode !== 'play') return;
  if (UI.talking()) return UI.talkKey('Tap');
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  if (e.pointerType === 'mouse') { lock(); if (e.button === 0) strike(); if (e.button === 2) bolt(); }
});
addEventListener('pointermove', e => {
  if (mode !== 'play') return;
  if (locked()) return look(e.movementX, e.movementY, 0.0024);
  if (drag?.id === e.pointerId) { look(e.clientX - drag.x, e.clientY - drag.y, 0.006); drag.x = e.clientX; drag.y = e.clientY; }
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (drag?.id === e.pointerId) drag = null; });
canvas.addEventListener('wheel', e => { if (mode === 'play') view.pitch = clamp(view.pitch + e.deltaY * 0.0006, -0.35, 1.25); }, { passive: true });
{
  const st = $('stick'), nub = st.firstElementChild; let id = null;
  const go = e => { const r = st.getBoundingClientRect(), R0 = r.width / 2; let x = (e.clientX - r.left - R0) / R0, z = (e.clientY - r.top - R0) / R0; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } pads.x = x; pads.z = z; nub.style.transform = `translate(${x * 42}px,${z * 42}px)`; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); go(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) go(e); });
  for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, () => { id = null; pads.x = pads.z = 0; nub.style.transform = ''; });
  document.querySelectorAll('#touch [data-key]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('down'); keys.add(b.dataset.key); press(b.dataset.key); });
    for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { b.classList.remove('down'); keys.delete(b.dataset.key); });
  });
}
$('tPause').onclick = () => pause(true);
$('prompt').onclick = () => { if (mode === 'play' && !UI.talking()) near?.act(); };
$('mapBtn').onclick = () => map(true); $('mapClose').onclick = () => map(false);
$('resume').onclick = () => pause(false); $('stuck').onclick = () => { pause(false); if (bossFight) endBossFight(); toFire(); };
$('mute').onclick = () => { setSound(!sound.on); $('mute').textContent = `Sound: ${sound.on ? 'on' : 'off'}`; };
$('onward').onclick = () => { $('ending').hidden = true; mode = 'play'; toFire(); lock(); };
$('again').onclick = () => { $('ending').hidden = true; begin(true); };
$('controls').innerHTML = (UI.touch
  ? [['Left circle', 'Move'], ['Drag the screen', 'Look around'], ['Jump', 'Tap to jump, hold to glide once you have the leaf'], ['Dodge', 'Roll through danger'], ['Round map', 'Open the island map']]
  : [['W A S D', 'Move (arrow keys work too)'], ['Mouse', 'Look around'], ['Space', 'Jump, hold to glide once you have the leaf'], ['Click or J', 'Swing sword, and knock shots back'], ['Shift or K', 'Dodge through danger'], ['Q or right click', 'Sun bolt, once you have it'], ['E', 'Talk, open, read, rest'], ['M', 'Island map'], ['P or Esc', 'Pause']]
).map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join('');

/* ================= loop ================= */
function begin(fresh) {
  startAudio(); if (fresh) S = blank();
  populate(); document.body.classList.remove('title', 'cine'); mode = 'play'; shot = null;
  toFire(); if (fresh) { Object.assign(P, { x: 0, z: 107, yaw: PI }); P.y = ground(0, 107); view.yaw = 0; UI.toast(UI.touch ? 'Use the left circle to walk to Keeper Maren' : 'Walk to Keeper Maren with W A S D, and press E to talk', 6000); }
  $('start').blur(); lock(); store();
}
const AREAS = [['village', 30], ['wood', 40], ['ruins', 34], ['peak', 44], ['light', 34]], tmp = new THREE.Vector3();
let mapT = 0;
function hud(dt) {
  UI.showStats(S); UI.showQuest(...quest());
  UI.showPowers([...(has('ruins') ? [['Sun bolt', 'Q']] : []), ...(has('wood') ? [['Glide', 'Hold Space']] : []), ...(has('peak') ? [['Double jump', 'Space']] : []), ['Dodge', 'Shift'], ['Map', 'M']]);
  $('tBolt').classList.toggle('on', has('ruins'));
  $('flash').style.opacity = Math.max(0, $('flash').style.opacity - dt * 2);
  near = null; let best = 9;
  if (mode === 'play' && !UI.talking() && !P.dead) for (const q of spots) { if (q.on && !q.on()) continue; const d = dist(q, P); if (d < q.r && d < best && Math.abs(P.y - (q.y ?? ground(q.x, q.z))) < 2.5) { best = d; near = q; } }
  UI.prompt(near && !bossFight ? near.label() : ''); if (bossFight) near = null;
  const area = AREAS.find(([k, r]) => dist(P, PLACE[k]) < r)?.[0]; if (area && area !== region) { region = area; UI.place(PLACE[area].name); }
  const g = goal(), mk = $('marker');
  if (!g || bossFight || UI.talking() || dist(g, P) < 5) mk.style.display = 'none'; else {
    mk.style.display = ''; tmp.set(g.x, g.y, g.z).project(cam); const back = tmp.z > 1; let x = back ? -tmp.x : tmp.x, y = back ? -1 : tmp.y; if (back) x = Math.sign(x || 1) * Math.max(0.6, Math.abs(x));
    const narrow = innerWidth < 760; x = clamp(x, -0.86, narrow ? 0.7 : 0.8); y = clamp(y, -0.5, narrow ? 0.45 : 0.72);
    if (Math.abs(x) > 0.5) y = Math.min(y, narrow ? 0.3 : 0.34); // stay clear of the map and quest panels
    mk.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px) translate(-50%,-50%)`; mk.lastElementChild.textContent = `${g.name} ${Math.round(dist(g, P))} m`;
  }
  if ((mapT -= dt) < 0) { mapT = 0.1; UI.miniMap(P, P.yaw, g, foes.filter(e => dist(e, P) < 50)); }
}
function step(dt) {
  clock += dt; sky.time.value = clock;
  if (mode === 'pause' || mode === 'map') return;
  if (freeze > 0) { freeze -= dt; dt *= 0.08; }
  if (mode === 'play') S.time += dt;
  for (const s of ledges) if (s.move) { const o = Math.sin(clock * 0.9 + s.ph) * s.move, nx = s.x0 + Math.cos(s.ph) * o, nz = s.z0 + Math.sin(s.ph) * o; s.dx = nx - s.x; s.dz = nz - s.z; s.x = nx; s.z = nz; s.m.position.set(nx, s.y0, nz); }
  if (mode !== 'title') {
    if (mode === 'play') { movePlayer(dt); swingHits(); if (!UI.talking()) runFoes(dt); } else if (bossFight && mode === 'film') runFoes(dt);
    if (mode === 'film') { P.vx = P.vz = 0; }
    poseHero(dt); runBits(dt); UI.typeOn(dt);
    if (mode === 'play' && !UI.talking() && !P.dead) for (const [k, q] of Object.entries(SHARD)) if (!S.shards[k] && (k === 'wood' ? cageSolid : k === 'ruins' ? sealSolid : { off: true }).off && dist(q, P) < 1.7 && Math.abs(P.y + 1.5 - q.y) < 2.2) takeShard(k);
  } else runBits(dt);
  Object.entries(SHARD).forEach(([k, q], i) => {
    q.m.visible = !S.shards[k] && mode !== 'end'; q.m.userData.gem.rotation.y = clock * 1.5; q.m.userData.gem.position.y = Math.sin(clock * 2) * 0.15; q.m.userData.beacon.visible = dist(q, cam.position) > 18;
    q.lamp.visible = S.stage >= 2 && S.stage < 4 && lampOn < 0.2; const a = clock + i * 2.1; q.lamp.position.set(Math.cos(a) * 0.9, ground(0, -3) + 2.5, -3 + Math.sin(a) * 0.9);
  });
  for (const n of npcs) { const t = UI.talking() ? n.face ?? n.yaw : n.yaw; n.m.rotation.y = turn(n.m.rotation.y, t, dt * 6); if (n.m.userData.head) { n.m.userData.head.rotation.z = Math.sin(clock * 1.3 + n.x) * 0.06; n.m.userData.armR.rotation.x = Math.sin(clock * 1.8 + n.x) * 0.12; } }
  for (const f of fires) f.m.userData.flame.scale.set(1, 1 + Math.sin(clock * 11 + f.i) * 0.18, 1);
  for (const b of braziers) b.m.userData.flame.scale.set(1.5, 1.5 + Math.sin(clock * 12 + b.x) * 0.25, 1.5);
  for (const b of bouncers) { b.t = Math.max(0, (b.t || 0) - dt); const q = Math.sin(b.t * 24) * b.t * 0.9; b.m.scale.set(1 + q, 1 - q, 1 + q); }
  for (const c of chests) c.m.userData.lid.rotation.x = lerp(c.m.userData.lid.rotation.x, S.chests.includes(c.i) ? -1.9 : 0, Math.min(1, dt * 7));
  boats.forEach((b, i) => { b.position.y = 0.15 + Math.sin(clock * 1.2 + i * 2) * 0.12; b.rotation.z = Math.sin(clock * 0.9 + i) * 0.05; });
  const l = lighthouse.userData; l.beams.rotation.y = clock * 0.5; l.beamMat.opacity = lampOn * 0.13; l.beams.visible = lampOn > 0; l.lamp.material.color.set('#35424c').lerp(cb.set('#fff6c8'), lampOn); l.lamp.scale.setScalar(1 + lampOn * 0.3);
  applyMood(dt); runCamera(dt);
  const f = mode === 'title' || (shot && !bossFight) ? { x: 0, y: 14, z: 0 } : P; // shadows follow the action
  const span = mode === 'title' ? 75 : 42, sc = sunLight.shadow.camera; if (sc.right !== span) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix(); }
  sunLight.target.position.set(Math.round(f.x), f.y, Math.round(f.z)); sunLight.position.copy(sunLight.target.position).addScaledVector(sky.sun.value, 95);
  skyMesh.position.copy(cam.position);
  if (mode === 'play') hud(dt);
}
const render = () => renderer.render(scene, cam);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 0.8 ? 70 : 58; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop); const real = (now - last) / 1000; last = now; const dt = Math.min(0.05, real || 0.016);
  step(dt); render();
  if (real < 0.5) { slow += real; if (++frames === 90) { if (slow / 90 > 0.024 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); resize(); } frames = slow = 0; } } // slow machine: draw fewer pixels
}

function boot(hot) {
  recall(hot?.v ? hot : null); resize(); if (S.stage === 4) lampOn = 1; if (S.stage === 4) mood.from = mood.to = 'dawn';
  const b = $('start'); b.disabled = false; b.textContent = hasSave ? 'Continue' : 'Start adventure'; b.onclick = () => begin(!hasSave); $('fresh').hidden = !hasSave; $('fresh').onclick = () => begin(true);
  if (window.__manual) window.game = { S: () => S, P, view, keys, press, step, render, foes, ledges, goal, solids, get mode() { return mode; }, SHARD, begin, near: () => near, talking: UI.talking, boss: () => bossFight, ground, cam, fires, TABLET, braziers }; // used by the automated play-through
  else requestAnimationFrame(loop);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => hasSave ? S : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data);
