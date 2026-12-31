// GlimmerTide: the game itself. Sections: save, scene, world, player, creatures, story, camera, input, loop.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, noise, PLACE, ISLES, UNDER, isleAt, ground, slope, roadDist, makeTerrain, makeSea, makeSky, sky, SIZE } from './terrain.js';
import { BOATS, RIDES, rideOf as rideInfo, MAXLV, need, power, hearts, RIDE_LV, CHAPTERS, DUNGEONS, LEVEL_OUTFITS, SHOP_OUTFITS } from './data.js';
import * as B from './bosses.js';
import { makeDungeons } from './dungeon.js';
import { makeFun, busySites, doorOf } from './fun.js';
import { opens } from './secret.js';
import { makeOwner } from './owner.js';
import * as K from './models.js';
import { startAudio, setSound, hush, sound, sfx } from './audio.js';
import { SITE, onSite, pack, unpack, combine } from './move.js';
import { STARS } from './star.js';
import { makeTutorial } from './tutorial.js';
import { voices, setVoices, quiet, speaking, loudness, clips } from './voice.js';
import { chat, setChat, chatNow, myMouth, mouthOf, linked, hush as muteMic } from './chat.js';
import * as UI from './ui.js';
import { makePad } from './pad.js';
import { net, join, leave, restyle, send, newCode, cleanCode, cleanName } from './net.js';

const { $ } = UI, { PI } = Math, reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const turn = (a, b, t) => a + (((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) * t;

/* ================= save ================= */
const SAVE = 'tidelight-save-1';
const blank = () => ({
  v: 1, own: 1, id: `c${Math.random().toString(36).slice(2, 9)}`, name: '', stage: 0, shards: { wood: false, ruins: false, peak: false }, hp: 5, maxhp: 5, coins: 0, blade: 1, bought: 0,
  shells: [], chests: [], gloops: 0, solved: false, order: ['Sun', 'Wave', 'Leaf', 'Star'].sort(() => Math.random() - 0.5), fire: 0, time: 0, falls: 0, beaten: 0,
  bag: { apple: 0, water: 0 }, // food and drink won from enemies
  look: { who: 'girl', skin: 0, hair: 0, style: 'short', scarf: 0, outfit: 'traveller', blade: 'steel', glider: 'leaf' }, outfits: ['traveller'],
  lv: 1, xp: 0, beat: [], dchests: [], dun: null, // level, experience, dungeons beaten, chests opened there, and the dungeon you are in
  mount: null, rides: 0, boats: [], boat: -1, ride: null, mate: '', goals: 0, fish: 0, race: 0,
  powers: {}, won: [], did: 0, found: { shells: 0, chests: 0, hearts: 0 }, // what this character has done, in any world
  world: { id: `w${Math.random().toString(36).slice(2, 9)}`, name: '', spots: {} },
});
let S = blank(), hasSave = false;
const NICK = 'glimmertide-name'; // the name friends see
const ALIVE = 'glimmertide-playing'; // set while a game is running in this window, so a reload can carry straight on
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* private browsing */ } };
const store = () => { keepPlace(); hasSave = true; save(); };
// Characters and worlds are kept apart, so any character can visit any world and keep their level, gear and creatures.
// S is the character being played together with the world they are in. SAVE holds it, CAST and WORLDS hold everybody and everywhere.
const CAST = 'glimmertide-cast-1', WORLDS = 'glimmertide-worlds-1', copy = o => JSON.parse(JSON.stringify(o)); let cast = [], worlds = [];
const STORY_OF = ['stage', 'shards', 'shells', 'chests', 'gloops', 'solved', 'order', 'time', 'beat', 'dchests']; // what a character has done in one world
const OF_SPOT = [...STORY_OF, 'at', 'seen', 'dun', 'ride', 'boss', 'fire']; // all that, and where they were. Every character has their own of these in every world
const part = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, copy(o[k])]));
const charOf = s => part(s, Object.keys(s).filter(k => k !== 'world' && !OF_SPOT.includes(k)));
const worldOf = s => ({ id: s.world.id, name: s.world.name, spots: { ...copy(s.world.spots), [s.id]: part(s, OF_SPOT) } });
const joined = (c, w) => ({ ...blank(), ...copy(c), ...copy(w.spots[c.id] || {}), world: { id: w.id, name: w.name, spots: copy(w.spots) } });
function shareOut(w, everyone) { // worlds used to hold one story for all characters: give each of them only what they did themselves
  if (w.stage === undefined) return w; const spots = {};
  for (const [id, spot] of Object.entries(w.spots)) {
    const c = everyone.find(o => o.id === id); if (!c) continue; const { won = [], did = 0, powers = {}, found = {} } = c, any = did > 0 || won.length > 0;
    spots[id] = { stage: Math.min(w.stage, did), shards: Object.fromEntries(Object.entries(w.shards).map(([k, v]) => [k, !!(v && powers[k])])), shells: found.shells ? w.shells : [], chests: found.chests ? w.chests : [], gloops: did ? w.gloops : 0, solved: !!(w.solved && powers.ruins) || (did > 0 && w.solved), order: w.order, time: any ? w.time : 0, beat: w.beat.filter(d => won.includes(d)), dchests: w.dchests.filter(d => won.includes(d)), ...spot };
  }
  return { id: w.id, name: w.name, spots };
}
const merged = (list, now) => (!now ? list : list.some(o => o.id === now.id) ? list.map(o => (o.id === now.id ? now : o)) : [...list, now]);
const roster = () => merged(cast, hasSave && charOf(S)).toSorted((a, b) => isStar(a) - isStar(b)), // your own characters first
  atlas = () => merged(worlds, hasSave && worldOf(S));
const keepCast = () => { cast = roster(); worlds = atlas(); try { localStorage.setItem(CAST, JSON.stringify(cast)); localStorage.setItem(WORLDS, JSON.stringify(worlds)); } catch { /* private browsing */ } };
const heroName = c => c.name || 'Explorer';
const freeName = () => { let n = 1; while (atlas().some(w => w.name === `World ${n}`)) n++; return `World ${n}`; };
const newWorld = name => ({ ...blank().world, name: name || freeName() });
function recall(hot) {
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }, list = l => (Array.isArray(l) ? l.filter(o => o?.id) : []);
  cast = list(hot?.cast || read(CAST)); worlds = list(hot?.worlds || read(WORLDS)).filter(w => w.spots);
  const d = hot || read(SAVE) || (cast.some(c => !isStar(c)) && joined(cast.find(c => !isStar(c)), worlds[0] || newWorld()));
  if (d?.v !== 1) return guests();
  const shared = !d.own; S = { ...blank(), ...d }; for (const k of ['cast', 'worlds', 'resting']) delete S[k]; hasSave = true;
  if (!d.lv && S.stage > 2) { S.lv = 5; S.maxhp++; } // ??? was already beaten before levels existed
  if (!d.id) { try { S.name = localStorage.getItem(NICK) || ''; } catch { /* no name yet */ } }
  if (!d.world) { // from before there were worlds: this save becomes a character and their first world
    S.world.name = S.name ? `${S.name}'s world` : freeName(); S.powers = { ...S.shards }; S.won = [...S.beat]; S.did = S.stage;
    S.found = { shells: S.shells.length, chests: S.chests.length, hearts: S.chests.filter(i => chests[i]?.gift === 'heart').length };
  }
  if (shared) { // from when a world had one story for everybody
    const everyone = merged(cast, charOf(S)), here = shareOut({ ...worldOf(S), ...part(S, STORY_OF), spots: { ...copy(S.world.spots), [S.id]: part(S, OF_SPOT.slice(STORY_OF.length)) } }, everyone);
    worlds = worlds.map(w => shareOut(w, everyone)); S = joined({ ...charOf(S), own: 1 }, here);
  }
  guests(); save(); keepCast();
}
// The ready-made heroes are in everybody's list and cannot be deleted. Each player levels up their own copy. Whoever one was copied from has the real one instead.
const owner = makeOwner(() => S);
const isStar = c => c.id.startsWith('star-'), starUsed = id => S.id === id || worlds.some(w => w.spots[id]);
function guests() {
  cast = cast.filter(c => !isStar(c) || starUsed(c.id)); for (const c of [...cast, S]) if (c.coins > 1e9) c.coins = STARS[0].coins; // one version kept endless shells as a huge number
  for (const h of STARS) for (const c of hasSave ? [...cast, S] : cast) { // names given to the original or their world later on stay
    if (!h.from || c.id !== h.from || c.titled === 2) continue; const old = +(c.titled || 0); c.titled = 2; if (old < 1) c.name = h.name;
    if (old < 2) for (const w of [...worlds, S.world]) if (w.id === h.home) w.name = h.homeName; if (c === S) { $('nick').value = c.name; keep(NICK, c.name); }
  }
  for (const { from, home, homeName, ...c } of copy(STARS)) if (!roster().some(o => o.id === c.id || o.id === from)) cast.push({ ...charOf(blank()), ...c });
}
const reach = n => { S.stage = n; S.did = Math.max(S.did, n); };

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
  ember: { top: '#3a1c3c', low: '#ff9a5c', glow: '#ffb36a', sun: '#ffb27a', hemi: '#e8b0a0', earth: '#6a3a30', si: 2.5, hi: 1.5 },
  gloom: { top: '#1a1440', low: '#6f5aa8', glow: '#c9a2ff', sun: '#c8b4ff', hemi: '#a99ae0', earth: '#40345e', si: 2, hi: 1.6 },
  frost: { top: '#2a5f9c', low: '#cfe9fa', glow: '#ffffff', sun: '#eaf6ff', hemi: '#cfe6ff', earth: '#7f9ab8', si: 2.6, hi: 1.6 },
  star: { top: '#0d0a35', low: '#7a3f9c', glow: '#ff9fe4', sun: '#ffc9f0', hemi: '#a08cf0', earth: '#3a2a6a', si: 2.1, hi: 1.7 },
  coral: { top: '#1f8fc0', low: '#ffd9b8', glow: '#fff0c4', sun: '#fff0d0', hemi: '#c4f0f4', earth: '#c49a8a', si: 2.7, hi: 1.7 },
  candy: { top: '#8f6fe0', low: '#ffd1ec', glow: '#ffffff', sun: '#fff4fa', hemi: '#ffe0f4', earth: '#b08a9a', si: 2.5, hi: 1.7 },
  sand: { top: '#3f8fd0', low: '#ffe0a0', glow: '#fff6d0', sun: '#fff0c0', hemi: '#ffe9c0', earth: '#b08a50', si: 3, hi: 1.6 },
  gear: { top: '#4a5a6e', low: '#e0b48a', glow: '#ffc27a', sun: '#ffd9a8', hemi: '#c9cfd8', earth: '#6a5a48', si: 2.4, hi: 1.6 },
  spire: { top: '#150c2c', low: '#5f3f7a', glow: '#ff8fe0', sun: '#d9b8ff', hemi: '#9a8cc8', earth: '#3a3050', si: 2, hi: 1.7 },
  d_sea: { top: '#062436', low: '#145a74', glow: '#7ff0e0', sun: '#d6fbff', hemi: '#a0dce8', earth: '#2f5a6a', si: 1.7, hi: 1.7 },
  d_candy: { top: '#5a2f6a', low: '#e08fc0', glow: '#ffffff', sun: '#fff4fa', hemi: '#ffd9ee', earth: '#a0707a', si: 1.6, hi: 1.4 },
  d_sand: { top: '#1c1208', low: '#6a4520', glow: '#ffd166', sun: '#ffe6b0', hemi: '#f0d0a0', earth: '#6a4a28', si: 1.8, hi: 1.6 },
  d_gear: { top: '#10141a', low: '#4a4038', glow: '#ffb34a', sun: '#ffe0b8', hemi: '#c0c8d0', earth: '#4a4238', si: 1.8, hi: 1.6 },
  d_spire: { top: '#08040f', low: '#3a1f56', glow: '#d9a2ff', sun: '#e4d0ff', hemi: '#a898d8', earth: '#30264a', si: 1.8, hi: 1.8 },
  d_under: { top: '#0c1a2c', low: '#1d3a4c', glow: '#7dffd6', sun: '#d6f0ff', hemi: '#a9c8e0', earth: '#4a4560', si: 1.7, hi: 1.7 },
  d_fire: { top: '#1c0a10', low: '#5a1f1a', glow: '#ff8a3c', sun: '#ffc79a', hemi: '#e8a890', earth: '#5a3030', si: 1.8, hi: 1.7 },
  d_gloom: { top: '#0c0820', low: '#33235c', glow: '#c79bff', sun: '#d9c8ff', hemi: '#ab9ce0', earth: '#3a2e58', si: 1.7, hi: 1.7 },
  d_ice: { top: '#1b4470', low: '#7fb4d8', glow: '#ffffff', sun: '#f0faff', hemi: '#cfe6ff', earth: '#6a8ab0', si: 1.7, hi: 1.4 },
  d_star: { top: '#050318', low: '#2a1a5c', glow: '#ff9fe4', sun: '#ffd9f4', hemi: '#a898f0', earth: '#33265e', si: 1.8, hi: 1.8 },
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
[[7, 101, 'village'], [W.x + 30, W.z + 6, 'wood'], [R.x - 29, R.z - 5, 'ruins'], [5, -66, 'peak'], [7, 33, 'light'], ...ISLES.map(q => [q.camp.x, q.camp.z, q.id])].forEach(([x, z, id], i) => {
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
  const busy = [...solids, ...bouncers, ...chests, ...busySites];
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
  const m = kind === 'heart' ? K.heart() : kind === 'apple' || kind === 'water' ? K.food(kind) : new THREE.Mesh(lootShell, K.soft); m.position.set(x, y + 0.5, z); scene.add(m);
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
const P = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: PI, grounded: true, coyote: 0, buffer: 0, jumps: 0, swing: 0, combo: 0, dodge: 0, dodgeCd: 0, rest: 0, parry: 0, parryCd: 0, aim: 0, again: 0, swung: -9, push: 0, way: 0, struck: new Set(), safe: 0, blink: 0, blockCd: 0, block: false, guard: 9, pressed: -9, perfect: false, boost: 0, bolt: 0, slow: 0, launch: 0, ride: null, glide: false, walk: 0, dead: 0, on: null, squash: 0, swim: false };
const LOOK = {
  skin: ['#f2bf94', '#ffdcc2', '#e0a377', '#c98f68', '#9c6644', '#6b4230'],
  hair: ['#5a3022', '#231a1c', '#a8562f', '#e2b45a', '#e9e4dc', '#d8597a', '#3f8fc4', '#6fae45'],
  scarf: ['#ff6f52', '#ffd166', '#4fb06a', '#3f8fc4', '#9a6bd0', '#fff4e2'],
};
let hero;
function person3D(k) { const boy = k.who === 'boy', has = K.closet(boy ? 'boy' : 'girl'); return K.person({ boy, ...has.outfits[k.outfit], skin: LOOK.skin[k.skin], hair: LOOK.hair[k.hair], scarf: LOOK.scarf[k.scarf], style: has.hair[k.style] ? k.style : Object.keys(has.hair)[0], sword: true, blade: k.blade, glider: k.glider }); }
function dressHero() {
  const k = S.look, old = hero;
  k.who = k.who === 'boy' ? 'boy' : 'girl'; const has = K.closet(k.who); if (!has.hair[k.style]) k.style = Object.keys(has.hair)[0];
  hero = person3D(k);
  if (old) { scene.remove(old); old.traverse(o => o.geometry?.dispose()); hero.position.copy(old.position); hero.rotation.copy(old.rotation); }
  P.angel = k.outfit === 'angel'; scene.add(hero); restyle({ ...k });
}
dressHero();
const arc = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.7, 20, 1, 0, 2.3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
scene.add(arc);
const pads = { x: 0, z: 0 }, keys = new Set();
const has = k => S.shards[k] || S.powers[k]; // a power stays with the character in every world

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

const REST = 1, PERFECT = 0.3, DOWN = 5; // seconds: how early a block may start to be perfect, and how long enemies stay down
function guardPress() { P.perfect = clock - P.pressed > 0.45; P.pressed = clock; P.guard = 0; } // mashing the button does not count
function parry() { // its own button: a short moment in which any hit from the front is turned back
  if (mode !== 'play' || UI.talking() || P.parryCd > 0 || P.dead || P.ride || P.swim || P.dodge > 0 || P.swing > 0.12) return;
  P.swing = P.again = 0; P.parry = 0.35; P.parryCd = 1; sfx('swing');
}
function guarded(x, z) { // '', 'block' or 'parry' for a hit coming from x, z
  if (!P.block || P.dead || Math.cos(angTo(P, { x, z }) - P.yaw) < -0.1) return '';
  return P.parry > 0 || (P.perfect && P.guard < PERFECT) ? 'parry' : 'block';
}
function guardFx(kind) {
  P.blockCd = 0.4; const x = P.x + Math.sin(P.yaw) * 0.9, z = P.z + Math.cos(P.yaw) * 0.9;
  if (kind === 'parry') { sfx('parry'); P.parryCd = 0.2; freeze = 0.1; shake = 0.35; P.perfect = false; burst(x, P.y + 1.1, z, 26, '#fff0b0', 9, 6, 1.2); ping.t = 0.3; ping.m.position.set(x, P.y + 1.1, z); }
  else { sfx('block'); shake = Math.max(shake, 0.15); burst(x, P.y + 1.1, z, 7, '#ffd9a0', 4, 3, 0.8); P.vx -= Math.sin(P.yaw) * 5; P.vz -= Math.cos(P.yaw) * 5; }
}
function fell(e) { // knocks an enemy down
  if (e.dead) return;
  if (e.kind === 'murk') { Object.assign(e, { state: 'dizzy', t: DOWN, jumps: 0, vx: 0, vz: 0, vy: 0, y: ground(e.x, e.z) }); UI.toast('Perfect block! He is down. Hit him now!', 2600); return; }
  if (e.kind === 'boss') { dungeons.stun(e, DOWN); UI.toast('Perfect block! Hit now, as hard as you can!', 2600); return; }
  const a = angTo(P, e); Object.assign(e, { state: 'down', t: DOWN, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, vy: 4, woke: true });
}
const ping = { t: 0, m: K.glow('#fff3c0', 5, 0) }; scene.add(ping.m);

function hurt(n, fromX, fromZ, e) {
  if (e && mode === 'play' && P.dodge <= 0) {
    if (P.blockCd > 0) return;
    const g = guarded(fromX, fromZ);
    if (g) {
      guardFx(g);
      const big = e.kind === 'murk' || e.kind === 'boss';
      if (e.kind === 'disc') return;
      if (g === 'parry' && (!big || e.melee || e.state === 'leap' || e.state === 'slam')) fell(e);
      else if (!big) { const a = angTo(P, e); e.vx = Math.sin(a) * 9; e.vz = Math.cos(a) * 9; e.vy = 3; if (e.state === 'charge') e.state = 'idle'; e.t = 1; }
      return;
    }
  }
  if (P.safe > 0 || P.dodge > 0 || P.dead || mode !== 'play') return;
  if (!owner.hearts()) S.hp -= n; P.safe = P.blink = 1.3; sfx('hurt'); pad.buzz(0.7, 180); shake = 0.5; $('flash').style.opacity = 0.7;
  const a = Math.atan2(P.x - fromX, P.z - fromZ); P.vx = Math.sin(a) * 11; P.vz = Math.cos(a) * 11; P.vy = 5; P.grounded = false; if (P.ride) { P.vx *= 0.4; P.vz *= 0.4; P.vy = 0; }
  faint();
}
function fallHurt(v) { // landing hard on solid ground; gliding, a second jump, water and bouncy mushrooms all break the fall
  const n = v > 31 ? 3 : v > 27 ? 2 : v > 22 ? 1 : 0; if (!n || P.soft || P.angel || P.dead || mode !== 'play') return;
  if (!owner.hearts()) S.hp -= n; P.blink = 1; P.squash = 0.3; sfx('hurt'); shake = 0.6; $('flash').style.opacity = 0.7; burst(P.x, P.y + 0.2, P.z, 16, '#f0e2c0', 6, 3, 1);
  if (S.hp > 0 && !fallHurt.told) { fallHurt.told = true; UI.toast(has('wood') ? 'Ouch! Hold jump in the air to glide down safely.' : 'Ouch! Big falls hurt. Look for a lower way down.', 4500); } faint();
}
function faint() {
  if (S.hp <= 0) { if (P.ride) fun.setRide(null); P.launch = 0; S.hp = 0; P.dead = 1.8; S.falls++; burst(P.x, P.y + 1, P.z, 24, '#ff7d5c'); }
}
function toFire(i = S.fire) {
  const f = fires[i], a = angTo(f, L);
  Object.assign(P, { x: f.x + Math.sin(a) * 2.4, z: f.z + Math.cos(a) * 2.4, vx: 0, vy: 0, vz: 0, yaw: a, dead: 0, safe: 1, boost: 0, swing: 0, dodge: 0, launch: 0, on: null });
  P.y = ground(P.x, P.z); view.yaw = a + PI; view.pitch = 0.32; snapCam = true;
}

function movePlayer(dt) {
  for (const k of ['coyote', 'buffer', 'dodgeCd', 'rest', 'parry', 'parryCd', 'blockCd', 'boost', 'safe', 'blink', 'bolt', 'swing', 'squash', 'slow', 'launch']) P[k] = Math.max(0, P[k] - dt);
  if (P.dead) {
    P.dead -= dt; P.vy -= 28 * dt; P.y = Math.max(floorAt(P.x, P.z, P.y)[0], P.y + P.vy * dt);
    if (P.dead <= 0) { P.dead = 0; S.hp = S.maxhp; if (dungeons.on) { dungeons.respawn(); UI.toast('Up you get! Your hearts are full again.'); } else { if (bossFight) { endBossFight(); S.fire = 4; } toFire(); UI.toast('You wake by the campfire, hearts full.'); } store(); }
    return;
  }
  let ix = pads.x, iz = pads.z;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix--; if (keys.has('KeyD') || keys.has('ArrowRight')) ix++;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz--; if (keys.has('KeyS') || keys.has('ArrowDown')) iz++;
  if (mode !== 'play' || UI.talking()) ix = iz = 0;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw), wx = ix * c + iz * s, wz = -ix * s + iz * c, push = Math.min(1, m);

  if (P.ride) return fun.runRide(dt, wx, wz);
  P.push = push; if (push > 0.1) P.way = Math.atan2(wx, wz);
  if (P.again > 0 && (P.again -= dt) > 0 && P.swing <= 0.1 && P.dodge <= 0 && mode === 'play') strike();
  P.swim = P.y < -0.62 && !P.on && !P.angel;
  P.guard += dt;
  P.block = (keys.has('Mouse2') || keys.has('KeyF') || P.parry > 0) && mode === 'play' && !UI.talking() && P.swing <= 0 && P.dodge <= 0 && !P.swim;
  if (P.dodge > 0) { P.dodge -= dt; P.vx = Math.sin(P.yaw) * 19; P.vz = Math.cos(P.yaw) * 19; }
  else if (P.launch > 0) { /* fired out of a cannon: nothing to do but enjoy it */ }
  else {
    const top = (P.slow > 0 ? 0.45 : 1) * (P.block ? 3.4 : P.swim ? 5 : P.swing > 0.12 ? 5.5 : 8.6) * (P.boost > 0 ? 1.4 : 1), k = 1 - Math.exp(-dt * (P.angel ? 5 : P.grounded ? 14 : 6)); // an angel drifts to a stop
    P.vx = lerp(P.vx, wx * top, k); P.vz = lerp(P.vz, wz * top, k);
    if (P.swing > 0.15) P.yaw = turn(P.yaw, P.aim, 1 - Math.exp(-dt * 38)); // turn into the swing instead of snapping
    else if (P.block) { // face the closest danger, or where you look
      let near = 9, a = steered() && Math.cos(P.yaw - view.yaw - PI) > 0.3 ? view.yaw + PI : P.yaw; for (const e of foes) { const d = dist(e, P) - e.r; if (d < near && !e.dead && e.state !== 'down') { near = d; a = angTo(P, e); } }
      for (const q of shots) if (!q.mine) { const d = Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z); if (d < Math.min(near, 5)) { near = d; a = Math.atan2(q.m.position.x - P.x, q.m.position.z - P.z); } }
      P.yaw = turn(P.yaw, a, 1 - Math.exp(-dt * 30));
    } else if (push > 0.1 && P.swing < 0.15) P.yaw = turn(P.yaw, Math.atan2(wx, wz), 1 - Math.exp(-dt * 14));
  }
  // steep ground slides you down
  const sl = !P.on && P.grounded && slope(P.x, P.z);
  const steep = sl && sl.s > 1.5; if (steep) { P.vx -= sl.gx / sl.s * 70 * dt; P.vz -= sl.gz / sl.s * 70 * dt; }

  if (P.grounded) { P.coyote = 0.12; P.jumps = 0; }
  if (P.buffer > 0 && !steep) {
    if (P.coyote > 0) { P.vy = P.swim ? 9 : 11.6; P.buffer = P.coyote = 0; P.grounded = false; P.on = null; P.squash = 0.2; sfx('jump'); }
    else if (has('peak') && P.jumps < 1) { P.jumps++; P.vy = 11; P.buffer = 0; sfx('flap'); burst(P.x, P.y, P.z, 10, '#d9f6ff', 4, 1); }
  }
  P.glide = (has('wood') || P.angel) && !P.grounded && P.vy < -1 && keys.has('Space') && !P.swim;
  P.vy = P.glide ? Math.max(P.vy - 28 * dt, -2.4) : Math.max(P.vy - 28 * dt, -32);
  if (P.vy > 2 && !keys.has('Space') && P.short) { P.vy *= 0.6; P.short = false; }

  if (P.on?.dx) { P.x += P.on.dx; P.z += P.on.dz; }
  walkTo(P, P.vx * dt, P.vz * dt); pushOut(P, 0.42);
  if (bossFight?.kind === 'murk') { const d = Math.hypot(P.x, P.z - 4), lim = 26; if (d > lim) { P.x *= lim / d; P.z = 4 + (P.z - 4) * lim / d; } }
  if (P.x < UNDER) { // how far you may swim from the nearest island
    const q = isleAt(P.x, P.z) || { x: 0, z: 0, r: 148 }, far = dist(P, q), lim = q.r + 30; if (far > lim) { P.x = q.x + (P.x - q.x) * lim / far; P.z = q.z + (P.z - q.z) * lim / far; UI.toast(S.boat < 0 ? 'The current is too strong. A boat could go further. Pell sells them on the dock.' : 'The current is too strong. Take your boat!', 2500); }
  }

  P.y += P.vy * dt;
  const [g, on] = floorAt(P.x, P.z, P.y - Math.min(0, P.vy * dt), 0.15), sea = P.angel ? -0.12 : -0.85 + Math.sin(clock * 2) * 0.06, floor = Math.max(g, sea);
  const stick = P.grounded && P.vy <= 0 && P.y - floor < 0.42;
  if (P.y <= floor || stick) {
    if (!P.grounded && P.vy < -9) { sfx('land'); P.squash = 0.16; burst(P.x, floor + 0.1, P.z, 6, g < sea ? '#d8fff8' : '#f0e2c0', 3, 1.5, 0.7); }
    const hard = !P.grounded && floor === g && !P.launch && !bouncers.some(b => Math.hypot(P.x - b.x, P.z - b.z) < 1.8) ? -P.vy : 0;
    P.y = floor; P.vy = 0; P.grounded = true; P.launch = 0; P.on = floor === g ? on : null; if (hard) fallHurt(hard); P.soft = false;
  } else { P.grounded = false; P.on = null; }
  for (const b of bouncers) if (P.vy <= 0 && Math.hypot(P.x - b.x, P.z - b.z) < 1.8 && P.y < b.y + 1.9 && P.y > b.y + 0.6 || (P.grounded && Math.hypot(P.x - b.x, P.z - b.z) < 1.5)) {
    P.y = Math.max(P.y, b.y + 1.9); P.vy = 19; P.soft = true; P.grounded = false; P.jumps = 0; b.t = 0.4; sfx('bounce'); burst(b.x, b.y + 2, b.z, 10, '#ffd9c4');
  }
  const run = Math.hypot(P.vx, P.vz);
  if (P.grounded) { const w = P.walk; P.walk += run * dt * 1.35; if (P.boost > 0 && run > 4 && Math.random() < dt * 26) burst(P.x, P.y + 0.5, P.z, 1, '#ffd166', 1.2, 2, 0.9); if (P.angel) { if (Math.random() < dt * (3 + run * 1.6)) burst(P.x - Math.sin(P.yaw) * 0.6, P.y + 0.7 + Math.random() * 0.8, P.z - Math.cos(P.yaw) * 0.6, 1, Math.random() < 0.5 ? '#ffffff' : '#ffe9a8', 0.8, 1, 0.8); }
    else if (run > 5 && Math.floor(w / PI) !== Math.floor(P.walk / PI)) burst(P.x, P.y + 0.1, P.z, 2, P.swim ? '#d8fff8' : '#f0e2c0', 1.5, 1.2, 0.6); }
}
function strike() {
  if (P.ride) return fun.fire();
  if (P.dead || UI.talking()) return;
  if (P.rest > 0 || P.parry > 0) return; // catching your breath after three swings
  if (P.swing > 0.1 || P.dodge > 0) { P.again = 0.3; return; } // clicked a little early: swing as soon as this one ends
  P.swing = 0.34; P.combo = clock - P.swung > 1 ? 1 : (P.combo + 1) % 3; P.swung = clock; if (P.combo === 0) P.rest = REST; P.landed = false; P.struck = new Set(); P.again = 0; view.idle = Math.min(view.idle, -1); sfx('swing');
  // Swing where you are running, or where you look when standing still. Looking at your own face or side, you keep facing that way. Only enemies on that side or in view can pull the aim.
  const eye = view.yaw + PI, face = P.push > 0.1 ? P.way : !UI.touch && steered() && Math.cos(P.yaw - eye) > 0.3 ? eye : P.yaw; let best = 1e9, aim = null;
  for (const e of foes) { const d = dist(e, P) - e.r; if (d > 4.6 || e.dead || e.hidden || Math.abs(e.y - P.y) > 3.2) continue; const a = angTo(P, e), side = Math.max(Math.cos(a - face), Math.cos(a - eye) - 0.15); if (side < 0.35) continue; const s = d + (1 - side) * 4; if (s < best) { best = s; aim = e; } }
  P.aim = aim ? angTo(P, aim) : face;
  if (aim && P.grounded && !P.swim) { const gap = dist(aim, P) - aim.r; if (gap > 1.1) { const v = Math.min(11, gap * 4.5); P.vx = Math.sin(P.aim) * v; P.vz = Math.cos(P.aim) * v; } } // step into the hit
}
function swingHits() {
  if (P.swing <= 0 || P.swing > 0.27 || P.swing < 0.12) return; // the blade is out for a moment, so a moving enemy still gets hit
  if (!P.landed) { P.landed = true; dungeons.hitAt(P.x, P.z); fun.kick(); }
  for (const e of foes) {
    if (e.dead || P.struck.has(e) || dist(e, P) - e.r > 2.8 || Math.abs(e.y - P.y) > 3.2) continue;
    if (Math.cos(angTo(P, e) - P.aim) < 0.05 && dist(e, P) > e.r + 0.6) continue;
    P.struck.add(e);
    harm(e, S.blade + (P.combo === 0 ? 1 : 0), P.aim);
  }
  for (const q of shots) if (!q.mine && Math.hypot(q.m.position.x - P.x, q.m.position.z - P.z) < 3.2 && Math.abs(q.m.position.y - P.y - 1) < 2) { q.mine = true; q.v.multiplyScalar(-1.6); q.t = 0; q.dmg = 2; sfx('hit'); }
}
const BOOST = 10; // seconds of extra speed
function snack(kind) {
  if (mode !== 'play' || P.dead || UI.talking()) return;
  if (!S.bag[kind]) return UI.toast(kind === 'apple' ? 'No apples left. Enemies drop them half the time.' : 'No water left. Enemies drop it half the time.', 1800);
  S.bag[kind]--; S.hp = Math.min(S.maxhp, S.hp + 1); P.boost = BOOST; sfx('heal'); burst(P.x, P.y + 1.5, P.z, 18, kind === 'apple' ? '#ff6f5e' : '#6fd3f7', 3, 5); store();
  UI.toast(kind === 'apple' ? 'Crunch! You feel motivated.' : 'Gulp! You feel motivated.', 1800);
}
function dodge() { if (P.dodgeCd > 0 || P.dead || P.ride) return; P.dodge = 0.24; P.dodgeCd = 0.75; sfx('dodge'); burst(P.x, P.y + 0.4, P.z, 6, '#fff4e2', 3, 1); let ix = 0; if (keys.size || pads.x || pads.z) ix = Math.hypot(P.vx, P.vz); if (ix > 2) P.yaw = Math.atan2(P.vx, P.vz); }
function bolt() {
  if (P.ride) return fun.fire();
  if (!has('ruins') || P.bolt > 0 || P.dead) return;
  P.bolt = 0.9; sfx('bolt');
  let best = 24, aim = null; for (const e of foes) { const d = dist(e, P), a = Math.cos(angTo(P, e) - (view.yaw + PI)); if (d < best && a > 0.6 && !e.dead) { best = d; aim = e; } }
  const from = new THREE.Vector3(P.x, P.y + 1.1, P.z), a = aim ? angTo(P, aim) : view.yaw + PI; P.yaw = a;
  shoot(from, new THREE.Vector3(Math.sin(a) * (aim ? best : 1), aim ? aim.y + aim.r * 0.8 - P.y - 1.1 : 0, Math.cos(a) * (aim ? best : 1)), true, '#ffb13d', 24, 2);
}
function angelPose(u, to, r, up, vy, dt) { // floats along with big slow wing beats instead of walking
  const far = Math.sin(clock * 2.1);
  to(u.legL, 'x', 0.18 + r * 0.75 + far * 0.07); to(u.legR, 'x', 0.34 + r * 0.7 - far * 0.07); to(u.armL, 'x', 0.15 + r * 0.75); to(u.armR, 'x', 0.15 + r * 0.75); to(u.armL, 'z', -0.75 + far * 0.08); to(u.armR, 'z', 0.75 - far * 0.08);
  to(u.body, 'z', Math.sin(clock * 1.5) * 0.04); to(u.body, 'y', 0); to(u.rig, 'x', r * 0.62); to(u.head, 'x', -r * 0.5);
  const k = 1 - Math.exp(-dt * 7); u.rig.position.y = lerp(u.rig.position.y, 0.5 + (up ? 0.1 : 0) + far * 0.11, k); u.rig.position.z = lerp(u.rig.position.z, -r * 0.55, k);
  u.beat = (u.beat || 0) + dt * (vy > 2 ? 15 : up ? 3.5 : 5 + r * 5); const f = Math.sin(u.beat), wide = up && vy < 0 ? 0.35 : 0;
  u.angel.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.y = s * (0.35 - f * 0.5 - wide); w.rotation.z = s * (f * 0.2 + wide * 0.4); w.rotation.x = -r * 0.2; });
  u.halo.position.y = 2.32 + Math.sin(clock * 2.6) * 0.04; u.halo.rotation.z = Math.sin(clock * 1.4) * 0.08;
}
function poseHero(dt) {
  const u = hero.userData, run = Math.hypot(P.vx, P.vz) / 8.6, w = Math.sin(P.walk * 1), k = 1 - Math.exp(-dt * 18), to = (o, ax, v) => { o.rotation[ax] = lerp(o.rotation[ax], v, k); };
  hero.position.set(P.x, P.y, P.z); hero.rotation.y = P.yaw;
  hero.visible = !(P.blink > 0 && P.blink < 1.25 && !P.dead && mode === 'play' && Math.floor(P.blink * 14) % 2);
  if (P.ride && !P.dead) return fun.poseRide(dt, hero);
  if (P.dead) { to(u.rig, 'x', -1.45); u.rig.position.y = lerp(u.rig.position.y, 0, k); return; }
  const air = !P.grounded, r = Math.min(1, run);
  if (P.angel) angelPose(u, to, r, air, P.vy, dt); else {
  to(u.legL, 'x', air ? 0.5 : w * r * 1.05); to(u.legR, 'x', air ? -0.4 : -w * r * 1.05);
  to(u.armL, 'x', P.glide ? -2.9 : air ? -1.2 : -w * r * 0.9 + Math.sin(clock * 2) * 0.05);
  to(u.body, 'z', w * r * 0.06); to(u.rig, 'x', P.dodge > 0 ? 0.9 : r * 0.16); to(u.head, 'x', P.swim ? -0.2 : -r * 0.08); }
  if (P.swing > 0) {
    const t = 1 - P.swing / 0.34, side = P.combo % 2 ? 1 : -1, e = smooth(0, 0.7, t);
    u.armR.rotation.x = P.combo === 0 ? lerp(-3, -0.4, e) : -1.45; u.armR.rotation.z = P.combo === 0 ? 0 : side * lerp(1.5, -1.5, e); u.body.rotation.y = P.combo === 0 ? 0 : side * lerp(-0.5, 0.5, e);
    arc.position.set(P.x, P.y + (P.combo === 0 ? 0.7 : 1), P.z); arc.rotation.set(0, P.yaw - PI / 2 - 1.15 + side * lerp(0.5, -0.4, e) , 0); arc.material.opacity = 0.6 * (1 - t) * (t > 0.12);
  } else { if (!P.angel) { to(u.armR, 'x', P.glide ? -2.9 : air ? -1 : w * r * 0.9); to(u.armR, 'z', 0.25); to(u.body, 'y', 0); } arc.material.opacity = 0; }
  if (P.block) { u.armL.rotation.x = -1.5; u.armL.rotation.z = 0.35; } else if (!P.angel) to(u.armL, 'z', -0.25);
  u.shield.visible = P.block; u.shield.scale.setScalar(ping.t > 0 ? 1.3 : 1);
  u.glider.visible = P.glide && !P.angel;
  u.tail.rotation.x = lerp(u.tail.rotation.x, (air ? clamp(P.vy * 0.06, -0.9, 0.9) : -0.95 + r * 0.95) + Math.sin(clock * 9) * 0.12 * (0.2 + r), k);
  const q = P.squash > 0 ? Math.sin(P.squash / 0.2 * PI) * 0.16 : 0; u.rig.scale.set(1 + q, 1 - q, 1 + q); if (!P.angel) u.rig.position.y = P.grounded ? Math.abs(w) * r * 0.08 : 0;
}

/* ================= creatures ================= */
const foes = [];
const bin = m => { scene.remove(m); m.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); }); }; // takes a thing out of the world and frees its graphics memory
const KIND = { gloop: { hp: 3, r: 0.8, gold: 1 }, crab: { hp: 4, r: 1, gold: 2 }, wisp: { hp: 3, r: 0.7, gold: 2 }, murk: { hp: 130, r: 2.6, gold: 0 }, boss: { hp: 100, r: 2.2, gold: 0 },
  bat: { hp: 3, r: 0.6, gold: 1 }, bones: { hp: 5, r: 0.6, gold: 2 }, imp: { hp: 4, r: 0.7, gold: 2 }, shroom: { hp: 6, r: 0.9, gold: 2 }, shark: { hp: 6, r: 1.1, gold: 4 } };
const XP = { gloop: 6, crab: 8, wisp: 8 }, BLOOD = { crab: '#ff8a66', wisp: '#9be3f7', murk: '#7dffd6', bat: '#7a68a0', bones: '#f3ead2', imp: '#ff7a4a', shroom: '#ffd9ec', shark: '#8fb4d0' };
function spawn(kind, x, z, extra = {}) {
  const skin = kind; kind = B.SKIN[kind] || kind; // some creatures are a familiar kind with a new look
  const m = kind === 'boss' ? B.boss(extra.id) : skin !== kind || ['bat', 'bones', 'imp', 'shroom', 'shark'].includes(kind) ? B.foe(skin) : K.creature(kind); scene.add(m);
  const e = { kind, x, z, y: ground(x, z), vx: 0, vz: 0, vy: 0, home: { x, z }, yaw: Math.random() * 6, t: Math.random() * 2, state: 'idle', flash: 0, m, max: KIND[kind].hp, ...KIND[kind], ...extra };
  if (extra.boost) e.hp = e.max = KIND[kind].hp * extra.boost;
  m.position.set(x, e.y, z); foes.push(e); return e;
}
function harm(e, n, yaw) {
  if (e.dead || e.state === 'enter' || e.gone || e.hidden) return;
  const big = e.kind === 'murk' || e.kind === 'boss'; n *= power(S.lv) * (big && e.state === 'dizzy' ? 2 : 1);
  e.hp -= n; e.flash = 0.14; freeze = 0.045; shake = Math.max(shake, 0.18); sfx('hit'); e.woke = true;
  burst(e.x, e.y + e.r, e.z, 9, e.def?.colour || BLOOD[e.kind] || '#c77bd0');
  if (e.state === 'down') { e.vx = Math.sin(yaw) * 3; e.vz = Math.cos(yaw) * 3; }
  else if (!big) { e.vx = Math.sin(yaw) * 11; e.vz = Math.cos(yaw) * 11; e.vy = 4; if (e.state === 'charge') e.state = 'idle'; e.t = 0.7; }
  if (e.hp <= 0) slay(e);
}
function slay(e) {
  e.dead = 0.25; sfx('pop'); S.beaten++;
  burst(e.x, e.y + e.r, e.z, 22, e.def?.colour || BLOOD[e.kind] || '#a04fb0', 8, 6);
  if (e.kind === 'murk') return bossDown(e);
  if (e.kind === 'boss') return dungeons.bossDown(e);
  gain(e.xp ?? XP[e.kind] ?? 6); if (e.back) returns.push({ kind: e.kind, ...e.home, t: clock + 60 });
  for (let i = 0; i < e.gold; i++) drop(e.x, e.y, e.z, 'shell');
  if (Math.random() < 0.5) drop(e.x, e.y, e.z, Math.random() < 0.5 ? 'apple' : 'water');
  else if (Math.random() < (S.hp < 3 ? 0.6 : 0.25)) drop(e.x, e.y, e.z, 'heart');
  if (e.guard && S.gloops < 6) {
    S.gloops++;
    if (S.gloops >= 6) { store(); film({ x: W.x + 9, y: W.y0 + 6, z: W.z + 9 }, SHARD.wood, 3, t => { cage.scale.set(1 + t * 0.4, Math.max(0.01, 1 - t * 0.6), 1 + t * 0.4); }, () => { openCage(); burst(W.x, W.y0 + 2, W.z, 40, '#c65b8a', 9, 7); sfx('chest'); UI.toast('The thorns wither. The Green Shard is free!'); }); }
  }
}
const returns = []; // wandering creatures come back a minute later, once you have moved on
function runReturns() { for (let i = returns.length - 1; i >= 0; i--) { const q = returns[i]; if (clock > q.t && dist(q, P) > 45 && dist(q, P) < 400) { spawn(q.kind, q.x, q.z, { back: true }); returns.splice(i, 1); } } }

/* ---------- levels ---------- */
let askRide = false;
function levelTo(lv) {
  const old = S.lv; S.lv = Math.min(MAXLV, lv); if (S.lv >= MAXLV) S.xp = 0; S.maxhp += hearts(S.lv) - hearts(old); S.hp = S.maxhp; sfx('level'); UI.place(S.lv === MAXLV ? 'Level 60! The very top!' : `Level ${S.lv}!`);
  for (const c of ['#ffd166', '#ffffff', '#7dffd6']) burst(P.x, P.y + 1, P.z, 20, c, 6, 10, 1.3);
  if (old < RIDE_LV && S.lv >= RIDE_LV) askRide = true;
}
function gain(n) {
  if (S.lv >= MAXLV) return; S.xp += Math.round(n); let lv = S.lv; while (lv < MAXLV && S.xp >= need(lv)) S.xp -= need(lv++); if (lv > S.lv) levelTo(lv);
}
function award(lv, extra) { if (lv > S.lv) { S.xp = 0; levelTo(lv); } else gain(extra); } // the first win against a boss jumps you to its level
const byLevel = [...DUNGEONS].sort((a, b) => a.need - b.need), nextDungeon = () => byLevel.find(d => !S.beat.includes(d.id));
const advice = () => { const d = byLevel.find(q => !S.beat.includes(q.id) && q.need <= S.lv); return d ? `Beat ${d.boss} in the ${d.name.replace(/^The /, '')} to get stronger.` : 'Beat more creatures to level up.'; };

W.y0 = ground(W.x, W.z);
const openCage = () => { cage.visible = false; cageSolid.off = true; };
const openSeal = () => { seal.visible = false; sealSolid.off = true; };

function moveFoe(e, dt, drag = 5) {
  const ox = e.x, oz = e.z;
  walkTo(e, e.vx * dt, e.vz * dt); pushOut(e, e.r * 0.6); if (e.dun && ground(e.x, e.z) < 19) { e.x = ox; e.z = oz; e.vx *= -0.5; e.vz *= -0.5; } // never into a pit
  e.vy -= 26 * dt; e.y += e.vy * dt; const g = Math.max(ground(e.x, e.z), -0.6);
  e.air = e.y > g + 0.05; if (e.y <= g) { e.y = g; e.vy = 0; const k = Math.exp(-dt * drag); e.vx *= k; e.vz *= k; }
}
function runFoes(dt) {
  for (let i = foes.length - 1; i >= 0; i--) {
    const e = foes[i], b = e.m.userData.body, d = dist(e, P);
    e.flash = Math.max(0, e.flash - dt); e.m.userData.mat.emissive.setScalar(e.flash > 0 ? 0.75 : 0); if (e.kind === 'murk' && !e.flash) e.m.userData.mat.emissive.set('#0c2430');
    if (e.dead) { e.dead -= dt; e.m.scale.setScalar(clamp(e.dead * 4, 0.01, 1)); if (e.kind === 'murk' || e.kind === 'boss') { b.rotation.x -= dt * 0.7; e.m.position.y -= dt * 1.5; } if (e.dead <= 0) { bin(e.m); foes.splice(i, 1); } continue; }
    if (d > 75) continue;
    e.t -= dt;
    const leash = dist(e, e.home) > 26, chase = d < (e.woke ? 24 : 14) && !leash && !P.dead && P.y - e.y < 6, aim = chase ? P : e.home;
    if (e.state === 'down') { // lying on its side, seeing stars
      moveFoe(e, dt, 6); const k = 1 - Math.exp(-dt * 14), late = e.t < 0.8 ? Math.sin(clock * 40) * 0.12 : 0;
      b.rotation.z = lerp(b.rotation.z, e.kind === 'crab' ? PI : PI / 2, k) + late; b.rotation.x = 0; b.position.x = 0; b.position.y = lerp(b.position.y, e.kind === 'crab' ? 1.05 : 0.65, k); b.scale.setScalar(1);
      if (Math.random() < dt * 7) burst(e.x, e.y + 1.7, e.z, 1, '#ffe28a', 2, 1.5, 1.2);
      if (e.t <= 0) { e.state = 'idle'; e.t = 1; e.vy = 5; b.rotation.set(0, 0, 0); b.position.set(0, 0, 0); burst(e.x, e.y + 0.3, e.z, 8, '#f0e2c0', 3, 2); }
    } else if (e.kind === 'gloop') {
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
    } else if (e.kind === 'boss') dungeons.runBoss(e, dt, d);
    else if (e.kind === 'shark') fun.runShark(e, dt, d, i);
    else if (e.kind === 'bat') {
      const dive = e.state === 'charge', a = chase ? angTo(e, P) : angTo(e, { x: e.home.x + Math.sin(clock * 0.6 + i) * 5, z: e.home.z + Math.cos(clock * 0.6 + i) * 5 }), k = 1 - Math.exp(-dt * 3);
      if (!dive) { e.yaw = turn(e.yaw, a, dt * 5); const v = chase && d > 5 ? 5 : 1.5, side = Math.sin(clock * 1.3 + i * 2) * 3; e.vx = lerp(e.vx, Math.sin(e.yaw) * v + Math.cos(e.yaw) * side, k); e.vz = lerp(e.vz, Math.cos(e.yaw) * v - Math.sin(e.yaw) * side, k); if (chase && d < 9 && e.t <= 0) { e.state = 'charge'; e.t = 0.8; e.yaw = angTo(e, P); sfx('flap'); } }
      else { e.vx = Math.sin(e.yaw) * 11.5; e.vz = Math.cos(e.yaw) * 11.5; if (e.t <= 0) { e.state = 'idle'; e.t = 1.5 + Math.random(); } }
      e.x += e.vx * dt; e.z += e.vz * dt; pushOut(e, 0.5); e.y = lerp(e.y, Math.max(ground(e.x, e.z), e.dun ? 20 : 0) + (dive ? 0.8 : 2.3 + Math.sin(clock * 3 + i) * 0.3), 1 - Math.exp(-dt * (dive ? 9 : 3))); b.rotation.x = dive ? 0.4 : 0; e.m.userData.wings.forEach((w, n) => { w.rotation.z = (n ? 1 : -1) * Math.sin(clock * (dive ? 26 : 15) + i) * 0.7; });
    } else if (e.kind === 'bones') {
      const arm = e.m.userData.arm; e.yaw = turn(e.yaw, angTo(e, aim), dt * 6);
      if (e.state === 'idle') { if ((chase && d > 1.8) || (!chase && dist(e, e.home) > 2)) { e.vx = Math.sin(e.yaw) * 3.8; e.vz = Math.cos(e.yaw) * 3.8; } if (chase && d < 3.4 && e.t <= 0) { e.state = 'wind'; e.t = 0.55; } arm.rotation.x = lerp(arm.rotation.x, Math.sin(clock * 7 + i) * 0.2, 0.2); }
      else if (e.state === 'wind') { e.vx = e.vz = 0; arm.rotation.x = lerp(arm.rotation.x, -2.3, 0.2); if (e.t <= 0) { e.state = 'charge'; e.t = 0.28; sfx('swing'); } }
      else { e.vx = Math.sin(e.yaw) * 11; e.vz = Math.cos(e.yaw) * 11; arm.rotation.x = lerp(arm.rotation.x, 0.7, 0.5); if (e.t <= 0) { e.state = 'idle'; e.t = 1.3; } }
      moveFoe(e, dt, 9); const v = Math.hypot(e.vx, e.vz); b.rotation.z = Math.sin(clock * 10 + i) * Math.min(0.1, v * 0.03); b.position.y = Math.abs(Math.sin(clock * 10 + i)) * Math.min(0.1, v * 0.03);
    } else if (e.kind === 'imp') {
      e.yaw = turn(e.yaw, angTo(e, aim), dt * 7);
      if (e.t <= 0 && !e.air) { if (chase && (e.throws = !e.throws) && d < 15) { shoot(new THREE.Vector3(e.x, e.y + 1, e.z), new THREE.Vector3(P.x - e.x, P.y - e.y, P.z - e.z), false, '#ff8a3c', 11, e.dmg || 1); sfx('bolt'); e.t = 0.8; } else { const a = e.yaw + (chase ? (d < 5 ? PI : 1.1 * (Math.random() < 0.5 ? 1 : -1)) : Math.random() - 0.5); e.vx = Math.sin(a) * 6; e.vz = Math.cos(a) * 6; e.vy = 7; e.t = chase ? 0.9 : 2 + Math.random(); } }
      moveFoe(e, dt, 7); const st = e.air ? 1.1 : e.t < 0.25 ? 0.8 : 1; b.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
    } else if (e.kind === 'shroom') {
      e.yaw = turn(e.yaw, angTo(e, aim), dt * 3); const near = chase && d < 13; if (e.t <= 0) { if (near) { for (let n = 0; n < 6; n++) { const a = e.yaw + n * PI / 3; shoot(new THREE.Vector3(e.x + Math.sin(a), e.y + 0.9, e.z + Math.cos(a)), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), false, '#d9a2ff', 7.5, e.dmg || 1); } sfx('pop'); } e.t = 2.6; }
      moveFoe(e, dt, 9); const st = near && e.t < 0.6 ? 0.72 + Math.sin(clock * 40) * 0.03 : 1 + Math.sin(clock * 3 + i) * 0.03; b.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
    } else runMurk(e, dt, d, b);
    e.m.position.set(e.x, e.y, e.z); e.m.rotation.y = e.yaw;
    if (e.kind === 'shark' || e.gone || e.hidden) { /* sharks bite in their own way, and hidden bosses touch nobody */ }
    else if ((e.kind === 'murk' && e.state !== 'leap') || (e.kind === 'boss' && !e.melee)) { if (d < e.r + 0.45 && e.state !== 'enter' && P.y < e.y + 4) { const a = angTo(e, P), k = (e.r + 0.45 - d) * Math.min(1, dt * 14); P.x += Math.sin(a) * k; P.z += Math.cos(a) * k; } } // walking into the boss only pushes you back
    else if (e.kind !== 'wisp' && e.state !== 'enter' && e.state !== 'down' && d < e.r + 0.45 && Math.abs(P.y - e.y) < e.r * 1.5) hurt(e.dmg || 1, e.x, e.z, e);
  }
}

/* ---------- ??? the final boss (called 'murk' in the code) ---------- */
let bossFight = null;
function resumeBoss(b) { // the window was reloaded during the fight: carry on with the same damage done
  const e = bossFight = spawn('murk', b.x, b.z, { state: 'think', t: 2.5, jumps: 0, phase: 1, hp: b.hp, max: b.max || 130 }), u = e.m.userData, f = b.hp / e.max;
  e.phase = f > 0.66 ? 1 : f > 0.33 ? 2 : 3; u.top.visible = e.phase < 2; u.shell.visible = e.phase < 3; u.tail.visible = e.phase > 2; setMood('murk', 0.5); sound.mood = 'boss'; S.stage = 2; // so that a second interruption still finds the fight
}
function startBoss() {
  const hp = Math.round(130 * (1 + (power(S.lv) - 1) * 0.7)); // he keeps up with your level
  bossFight = spawn('murk', 0, 14, { state: 'enter', t: 3.2, jumps: 0, phase: 1, hp, max: hp }); bossFight.y = ground(0, 14) - 11;
  setMood('murk', 2.5); sound.mood = 'boss'; sfx('roar'); Object.assign(P, { x: 0, z: 1.5, yaw: 0, vx: 0, vz: 0 }); P.y = ground(0, 1.5); S.hp = Math.max(S.hp, 3);
  film({ x: 7, y: ground(0, 0) + 3.5, z: 1 }, { x: 0, y: ground(0, 0) + 4, z: 14 }, 3.6, () => { shake = Math.max(shake, 0.25); }, () => { view.yaw = PI; view.pitch = 0.4; UI.toast('His lamp turns red before he attacks. Block just in time to knock him down!', 6000); });
}
function endBossFight() { S.boss = null; dropGrabs(); for (let i = foes.length - 1; i >= 0; i--) if (foes[i].kind === 'murk' || foes[i].minion) { bin(foes[i].m); foes.splice(i, 1); } bossFight = null; UI.bossBar(null); setMood('dusk', 2); sound.mood = 'calm'; }
const LAMP = { calm: '#7dffd6', angry: '#ff5a4d', open: '#ffd34d' }; // the stolen lamp shows what the boss is about to do
const CLAW = 5; // how far in front of the boss his claw lands
function tell(e, key, text) { if (!e.told[key]) { e.told[key] = true; UI.toast(text, 3600); } }
function murkPick(e, d, phase) { // chooses the next attack, and never goes more than two without a leap
  const r = Math.random(), leap = () => { e.since = 0; e.state = 'crouch'; e.t = 0.55; e.jumps = 1 + (phase > 1) + (phase > 2); };
  const next = e.next; e.next = null; if (!next && ++e.since > 2) return leap();
  if (!next && d < 7.5 && r < 0.55) { e.state = 'claw'; e.t = 0.95; return; }
  if (next ? next === 'call' : phase > 1 && r > 0.72) { e.state = 'call'; e.t = 0.9; sfx('roar'); tell(e, 'call', 'Tentacles! Keep moving, they come up right under you.'); return; }
  if (next ? next === 'aim' : phase > 2 && r > 0.4) { e.state = 'aim'; e.t = 1; e.way = Math.random() < 0.5 ? 1 : -1; tell(e, 'beam', 'Jump over the beam, or block it!'); return; }
  if (r > 0.3) { e.state = 'spit'; e.t = 0.7; return; }
  leap();
}
function runMurk(e, dt, d, b) {
  const g = ground(e.x, e.z), frac = e.hp / e.max, phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3, u = e.m.userData;
  e.told ||= {}; e.since ||= 0; UI.bossBar(clamp(frac), '???', 'The Final Boss');
  if (phase > e.phase) { // its lighthouse breaks a piece at a time
    e.phase = phase; e.next = phase > 2 ? 'aim' : 'call'; sfx('roar'); sfx('slam'); shake = 0.8; drop(e.x, e.y + 2, e.z, 'heart'); drop(e.x, e.y + 2, e.z, 'heart');
    for (let i = 0; i < 4; i++) burst(e.x, e.y + 5 + i * 0.6, e.z, 12, ['#c4473a', '#efe2c8', '#34434c', '#7d7a76'][i], 10, 7, 2.2);
    if (phase > 1) u.top.visible = false; if (phase > 2) { u.shell.visible = false; u.tail.visible = true; UI.toast('His shell is gone! He is furious.', 3200); } else UI.toast('His lighthouse is breaking!', 2600);
    for (let i = 0; i < phase; i++) { const a = Math.random() * 7; spawn('gloop', Math.sin(a) * 15, 6 + Math.cos(a) * 12, { minion: true, woke: true }); }
  }
  let sq = 1 + Math.sin(clock * 3) * 0.02;
  if (e.state === 'enter') { e.y = lerp(e.y, g, 1 - Math.exp(-dt * 2)); e.yaw = angTo(e, P); if (e.t <= 0) { e.state = 'think'; e.t = 0.8; e.y = g; } }
  else if (e.state === 'think') { // it scuttles after you between attacks
    e.yaw = turn(e.yaw, angTo(e, P), dt * 4); if (d > 5.5) { e.x += Math.sin(e.yaw) * dt * 3.4; e.z += Math.cos(e.yaw) * dt * 3.4; murkStay(e); e.y = ground(e.x, e.z); }
    if (e.t <= 0) murkPick(e, d, phase);
  }
  else if (e.state === 'claw') { if (e.t > 0.25) e.yaw = turn(e.yaw, angTo(e, P), dt * 7); if (e.t <= 0) { e.state = 'slam'; e.t = 0.75; e.hit = false; sfx('swing'); } }
  else if (e.state === 'slam') {
    if (!e.hit && e.t < 0.63) {
      e.hit = true; const x = e.x + Math.sin(e.yaw) * CLAW, z = e.z + Math.cos(e.yaw) * CLAW, y = ground(x, z); sfx('slam'); shake = 0.5; burst(x, y + 0.3, z, 18, '#e9d2a4', 8, 5, 1.2);
      if (Math.hypot(P.x - x, P.z - z) < 2.5 && P.y < y + 1.4) hurt(1, e.x, e.z, e);
    }
    if (e.t <= 0 && e.state === 'slam') { e.state = 'think'; e.t = 0.9 - phase * 0.15; }
  }
  else if (e.state === 'call') { e.yaw = turn(e.yaw, angTo(e, P), dt * 3); if (e.t <= 0) { for (let i = 0; i < 1 + phase * 2; i++) grabs.push({ wait: i * 0.42, t: 0, hit: false, m: null }); e.state = 'think'; e.t = 2; } }
  else if (e.state === 'aim') { e.yaw = turn(e.yaw, angTo(e, P) - e.way * 1.1, dt * 6); if (e.t <= 0) { e.state = 'beam'; e.t = 1.7; sfx('bolt'); } }
  else if (e.state === 'beam') {
    e.yaw += e.way * dt * 1.35; shake = Math.max(shake, 0.08); const a = angTo(e, P) - e.yaw;
    if (Math.cos(a) > 0 && Math.abs(Math.sin(a)) * d < 0.65 && d < 25 && P.y < e.y + 1) hurt(1, e.x, e.z, e);
    if (e.t <= 0) { e.state = 'think'; e.t = 0.9; }
  }
  else if (e.state === 'crouch') { sq = 0.78; e.yaw = turn(e.yaw, angTo(e, P), dt * 8); if (e.t <= 0) { e.state = 'leap'; const far = Math.min(d, 13), air = 1; e.vx = Math.sin(e.yaw) * far / air; e.vz = Math.cos(e.yaw) * far / air; e.vy = 14; } }
  else if (e.state === 'leap') {
    e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= 28 * dt; e.y += e.vy * dt; sq = 1.08; murkStay(e);
    if (e.y <= ground(e.x, e.z) && e.vy < 0) { e.y = ground(e.x, e.z); sfx('slam'); shake = 0.7; shockwave(e.x, e.y, e.z); burst(e.x, e.y + 0.3, e.z, 26, '#e9d2a4', 11, 4, 1.4); e.jumps--; if (e.jumps > 0) { e.state = 'crouch'; e.t = 0.6; } else { e.state = 'dizzy'; e.t = 2.6 - phase * 0.3; } }
  } else if (e.state === 'dizzy') { sq = 0.92 + Math.sin(clock * 12) * 0.02; if (Math.random() < dt * 9) burst(e.x, e.y + 5, e.z, 1, '#ffe28a', 3, 2, 1.5); if (e.t <= 0) { e.state = 'think'; e.t = 0.7 - phase * 0.1; } }
  else if (e.state === 'spit') { e.yaw = turn(e.yaw, angTo(e, P), dt * 8); if (e.t <= 0) { const n = 1 + phase * 2; for (let i = 0; i < n; i++) { const a = e.yaw + (i - (n - 1) / 2) * 0.24; shoot(new THREE.Vector3(e.x + Math.sin(a) * 2.6, e.y + 1.7, e.z + Math.cos(a) * 2.6), new THREE.Vector3(Math.sin(a), -0.06, Math.cos(a)), false, '#7dffd6', 12); } sfx('bolt'); e.state = 'think'; e.t = 1.3 - phase * 0.15; } }
  b.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); poseMurk(e, dt, b, u);
}
function murkStay(e) { // keeps it on the clearing and off the lighthouse
  const m = Math.hypot(e.x, e.z - 4); if (m > 23) { e.x *= 23 / m; e.z = 4 + (e.z - 4) * 23 / m; }
  const dl = Math.hypot(e.x, e.z + 13); if (dl < 8.5) { e.x *= 8.5 / dl; e.z = -13 + (e.z + 13) * 8.5 / dl; }
}
function poseMurk(e, dt, b, u) {
  const s = e.state, k = 1 - Math.exp(-dt * 9), fast = 1 - Math.exp(-dt * 26), dizzy = s === 'dizzy', walk = s === 'think' || s === 'enter', air = s === 'leap', wide = s === 'spit' || s === 'beam' || s === 'aim' || s === 'call' || s === 'enter';
  const to = (o, key, v, q = k) => { o[key] = lerp(o[key], v, q); };
  to(b.rotation, 'x', dizzy ? -0.3 : s === 'claw' ? -0.16 : s === 'slam' ? 0.14 : air ? -0.2 : 0); to(b.rotation, 'z', dizzy ? 0.2 + Math.sin(clock * 7) * 0.1 : 0);
  to(u.jaw.rotation, 'x', wide ? 0.5 + Math.sin(clock * 30) * 0.03 : dizzy ? 0.35 : air ? 0.3 : 0.08 + Math.sin(clock * 2) * 0.05);
  const [l, r] = u.arms;
  to(r.rotation, 'x', s === 'claw' ? -1.75 : s === 'slam' ? 0.3 : dizzy ? 0.25 : air ? -1.1 : wide ? -0.7 : -0.15 + Math.sin(clock * 2.2) * 0.1, s === 'slam' ? fast : k); to(r.rotation, 'y', s === 'slam' ? -0.5 : wide || air ? 0.5 : 0);
  to(l.rotation, 'x', dizzy ? 0.3 : air ? -1.1 : wide ? -0.7 : -0.15 + Math.sin(clock * 2.2 + 2) * 0.1); to(l.rotation, 'y', wide || air ? -0.5 : 0);
  for (const a of u.arms) to(a.userData.finger.rotation, 'x', s === 'claw' || wide || air ? -0.55 : dizzy ? 0.1 : Math.sin(clock * 5) > 0.75 ? -0.4 : 0);
  for (const g of u.legs) { const { s: q, i, y } = g.userData, step = clock * 11 + i * 2 + (q > 0 ? PI : 0); to(g.rotation, 'z', dizzy ? q * (0.55 + Math.sin(clock * 13 + i) * 0.25) : air ? -q * 0.5 : walk ? q * Math.max(0, Math.sin(step)) * 0.28 : 0); g.rotation.y = y + (walk ? Math.cos(step) * 0.2 : 0); }
  u.beard.forEach((f, i) => f.forEach((j, n) => { if (n) { j.rotation.x = -0.28 + Math.sin(clock * 3 + i + n) * 0.16; j.rotation.z = Math.sin(clock * 2.2 + i * 2 + n) * 0.2; } }));
  to(u.lure.rotation, 'x', dizzy ? 0.35 : air ? -0.3 : Math.sin(clock * 1.7) * 0.07); u.lure.rotation.z = Math.sin(clock * 1.3) * 0.08; u.lamp.rotation.x = Math.sin(clock * 2.4) * 0.25 - u.lure.rotation.x; u.lamp.rotation.z = Math.sin(clock * 1.9) * 0.2;
  const c = dizzy ? LAMP.open : s === 'think' || s === 'enter' || s === 'slam' ? LAMP.calm : LAMP.angry; u.flame.material.color.set(c); u.halo.material.color.set(c); u.halo.scale.setScalar(c === LAMP.calm ? 4.5 : 6 + Math.sin(clock * 22));
  u.beam.visible = s === 'beam' || s === 'aim'; const thin = s === 'aim' ? 0.12 : 1 + Math.sin(clock * 40) * 0.12; u.beam.scale.set(thin, thin, 1);
}
const grabs = []; // tentacles that burst out of the ground
function runGrabs(dt) {
  for (let i = grabs.length - 1; i >= 0; i--) {
    const q = grabs[i]; if ((q.wait -= dt) > 0) continue;
    if (!q.m) { q.x = P.x + P.vx * 0.25; q.z = P.z + P.vz * 0.25; q.y = ground(q.x, q.z); q.m = K.tentacle(); q.m.position.set(q.x, q.y + 0.08, q.z); q.m.rotation.y = Math.random() * 6; scene.add(q.m); }
    q.t += dt; const { joints, warn, pool } = q.m.userData, up = clamp((q.t - 0.8) / 0.14) * clamp((2 - q.t) / 0.35);
    warn.visible = q.t < 0.85; warn.scale.setScalar(1.6 - Math.min(1, q.t / 0.8) * 0.6); warn.material.opacity = 0.5 + Math.sin(q.t * 30) * 0.3; pool.scale.setScalar(Math.max(0.01, clamp(q.t / 0.6) * clamp((2.1 - q.t) / 0.3)));
    joints[0].visible = up > 0; joints[0].position.y = -5.2 * (1 - up); joints.forEach((j, n) => { j.rotation.x = Math.sin(clock * 6 + n * 0.7) * 0.16 + n * 0.035; j.rotation.z = Math.cos(clock * 4 + n * 0.6) * 0.12; });
    if (!q.boom && q.t > 0.8) { q.boom = true; sfx('slam'); shake = Math.max(shake, 0.3); burst(q.x, q.y + 0.3, q.z, 16, '#2f7f8c', 7, 7, 1.3); }
    if (!q.hit && q.t > 0.82 && q.t < 1.7 && Math.hypot(P.x - q.x, P.z - q.z) < 1.35 && P.y < q.y + 4) { q.hit = true; hurt(1, q.x, q.z); }
    if (q.t > 2.1) { bin(q.m); grabs.splice(i, 1); }
  }
}
function dropGrabs() { for (const q of grabs) if (q.m) bin(q.m); grabs.length = 0; }
function bossDown(e) {
  reach(3); S.fire = 4; S.boss = null; bossFight = null; UI.bossBar(null); sound.mood = 'calm'; sfx('roar'); shake = 1; e.dead = 1.3; dropGrabs(); e.m.userData.beam.visible = false;
  for (const f of foes) if (f.minion) f.dead = 0.25; for (const q of shots) q.t = 99;
  for (let i = 0; i < 6; i++) setTimeout(() => burst(e.x + (Math.random() - 0.5) * 4, e.y + Math.random() * 4, e.z + (Math.random() - 0.5) * 4, 24, i % 2 ? '#7dffd6' : '#ffe28a', 10, 9, 1.6), i * 130);
  award(5, 200); setMood('dusk', 3); store(); UI.toast('??? is beaten! Light the lamp at the lighthouse door.', 6000);
}

/* ================= flying things ================= */
function runBits(dt) {
  runGrabs(dt);
  for (let i = shots.length - 1; i >= 0; i--) {
    const q = shots[i], p = q.m.position; q.t += dt; p.addScaledVector(q.v, dt); let gone = q.t > 3 || p.y < ground(p.x, p.z) - 0.2;
    if (q.mine) { for (const e of foes) if (!e.dead && Math.hypot(p.x - e.x, p.z - e.z) < e.r + 0.5 && p.y > e.y - 0.8 && p.y < e.y + e.r * 2 + 0.6) { harm(e, q.dmg, Math.atan2(q.v.x, q.v.z)); if (q.stun && e.kind !== 'murk' && e.kind !== 'boss') fell(e); gone = true; break; } if (!gone && dungeons.on && dungeons.hitAt(p.x, p.z, 1.3)) gone = true; }
    else if (Math.hypot(p.x - P.x, p.z - P.z) < 0.7 && p.y > P.y - 0.2 && p.y < P.y + 1.9 && P.dodge <= 0) {
      const g = guarded(p.x - q.v.x, p.z - q.v.z); if (g) guardFx(g); else hurt(q.dmg, p.x - q.v.x, p.z - q.v.z);
      if (g === 'parry') { q.mine = q.stun = true; q.t = 0; q.v.multiplyScalar(-2); q.dmg = 1; } else gone = true; // a perfect block sends the shot back
    }
    if (!gone) for (const s of solids) if (!s.off && s.top > p.y && s.base < p.y && Math.abs(s.x - p.x) < 8 && inside(s, p.x, p.z, 0)) { gone = true; break; }
    if (gone) { burst(p.x, p.y, p.z, 6, q.colour, 4, 2); bin(q.m); shots.splice(i, 1); }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const q = rings[i]; q.r += dt * 13; q.m.scale.set(q.r, 6, q.r); const d = Math.hypot(P.x - q.m.position.x, P.z - q.m.position.z);
    if (!q.hit && Math.abs(d - q.r) < 0.6 && P.y < q.m.position.y + 0.45) { q.hit = true; hurt(1, q.m.position.x, q.m.position.z); }
    if (q.r > 26) { bin(q.m); rings.splice(i, 1); }
  }
  for (let i = loot.length - 1; i >= 0; i--) {
    const q = loot[i], p = q.m.position; q.t += dt; q.vy -= 22 * dt; const d = Math.hypot(P.x - p.x, P.y + 0.8 - p.y, P.z - p.z);
    if (q.t > 0.5 && d < 4) { const k = dt * 12 / d; p.x += (P.x - p.x) * k; p.y += (P.y + 0.8 - p.y) * k; p.z += (P.z - p.z) * k; } else { p.x += q.vx * dt; p.z += q.vz * dt; p.y += q.vy * dt; }
    const g = Math.max(-0.2, floorAt(p.x, p.z, p.y + 0.3)[0]) + 0.5; if (p.y < g) { p.y = g; q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; } q.m.rotation.y += dt * 3;
    if (q.t > 0.4 && d < 1.1) { if (q.kind === 'heart') { S.hp = Math.min(S.maxhp, S.hp + 1); sfx('heal'); } else if (q.kind !== 'shell') { if (!S.bag.apple && !S.bag.water) UI.toast(`${q.kind === 'apple' ? 'An apple' : 'A water bottle'} for your bag! ${UI.touch ? 'Tap it' : `Press ${UI.key(q.kind === 'apple' ? 1 : 2)}`} for a heart and 10 seconds of speed.`, 5000); S.bag[q.kind]++; sfx('chest'); } else { S.coins++; sfx('shell'); } }
    if ((q.t > 0.4 && d < 1.1) || q.t > 40) { bin(q.m); loot.splice(i, 1); }
  }
  ping.t = Math.max(0, ping.t - dt); ping.m.material.opacity = ping.t * 3; ping.m.scale.setScalar(2 + (0.3 - ping.t) * 14);
  for (let i = 0; i < BITS; i++) {
    const b = bits[i]; if (b.life > 0) { b.life -= dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; O.position.set(b.x, b.y, b.z); O.rotation.set(b.life * 9, b.life * 7, 0); O.scale.setScalar(Math.max(0, b.life * 1.6 * b.s)); } else O.scale.setScalar(0);
    O.updateMatrix(); bitMesh.setMatrixAt(i, O.matrix);
  }
  bitMesh.instanceMatrix.needsUpdate = true;
  shellAt.forEach((q, i) => {
    const got = S.shells.includes(i); O.position.set(q.x, q.y + Math.sin(clock * 2 + i) * 0.12, q.z); O.rotation.set(0, clock * 2 + i, 0); O.scale.setScalar(got ? 0 : 1.25); O.updateMatrix(); shellMesh.setMatrixAt(i, O.matrix);
    if (!got && mode === 'play' && Math.hypot(P.x - q.x, P.z - q.z) < 1.3 && Math.abs(P.y + 0.9 - q.y) < 1.5) { S.shells.push(i); S.found.shells++; S.coins++; sfx('shell'); burst(q.x, q.y, q.z, 8, '#ffd166', 3, 3, 0.8); if (S.shells.length === 1) UI.toast('A golden shell! Pell on the dock trades for these.'); if (S.shells.length === shellAt.length) UI.toast('Every golden shell on the island is yours!', 5000); }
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
    'It was a monster from the deep who wears a drowned lighthouse as his shell. Nobody knows his name. He broke the lamp into three light shards and scattered them across the island.',
    'You will earn new outfits on your journey. Go to the title screen and pick Customize to put them on.',
    'One shard lies in Whispering Wood to the west, one in the Sun Ruins to the east, and one on top of Frostpeak in the north.',
    'Each shard will lend you a little of its power. Start with the Wood. Bring all three to the altar by the lighthouse, and please be careful.',
  ], () => { reach(1); sfx('chest'); UI.toast('New quest: find the three light shards'); store(); });
  const n = left().length;
  if (S.stage === 1 && n) return UI.say(who, [n === 3 ? 'The Wood is the best place to begin. Follow the road up to the lighthouse, then turn west.' : `${n === 2 ? 'One shard found! Two to go.' : 'Only one shard left!'} The coloured beams in the sky show where they are.`, 'Rest at any campfire to heal. If you fall, you will wake at the last one you visited.']);
  if (S.stage < 3) return UI.say(who, ['All three shards! Take them to the altar in front of the lighthouse. Something is waiting there, so rest first.']);
  if (S.stage === 3) return UI.say(who, ['The monster is gone? Then what are you doing down here? Go and light that lamp!']);
  UI.say(who, ['Look at that sky. You gave us our mornings back. There will always be soup for you at my table.']);
});
person('pell', 'Pell', { coat: '#e3b341', trim: '#2f6f7f', hair: '#3b2a26', hat: 'straw', beard: '#5a4038', skin: '#e0a377' }, -1.1, dockZ + 9, shop);
person('tilly', 'Tilly', { coat: '#7b5fb0', trim: '#ffb3a0', hair: '#c9683a', bun: true, scale: 0.75, skin: '#f7cfa8' }, 5.5, 88, who => UI.say(who, [
  ['Did you know the big red mushrooms are bouncy? There is one just east of the road. Boing!', 'I counted six chests on the island. I am not allowed to open them. You are, though.'],
  ['Slimes always squish down before they jump. Put your shield up just before they reach you and they fall right over! Then you can bonk them.'],
][Math.floor(clock) % 2]));
person('bram', 'Old Bram', { coat: '#8a6a4a', trim: '#e9bd78', hair: '#b9b2b4', beard: '#d8d4d0', hat: 'cap', skin: '#d79c74' }, R.x - 24, R.z + 3, who => UI.say(who, S.solved
  ? ['Forty years I have studied this seal, and you open it in an afternoon. Marvellous. Slightly annoying, but marvellous.']
  : ['The shard sits under that seal. Four fires open it, but only if they are lit in the right order.', 'Four stone tablets stand around the ruins. Each one names a single flame and its turn. Read them all, then light the fires.', 'Get it wrong and the crabs wake up. Ask me how I know.']));
person('goat', 'Mountain Goat', {}, 6, -72, who => UI.say(who, has('peak')
  ? ['Meh. You reached the top. The goat nods, once, with great respect.']
  : ['Meh-eh-eh.', has('wood') ? 'The goat looks at your leaf, then at the ledges. Hold jump in the air to glide, it seems to say.' : 'The goat looks at the floating ledges, then at your short legs. A gliding leaf from the Wood would help, it seems to say.']), K.goat());

function shop(who) {
  const deal = (cost, fn) => () => { if (!owner.pay(cost)) return UI.say(who, [`That is ${cost} shells, friend. You have ${S.coins}. They glitter all over the island!`]); fn(); store(); sfx('chest'); };
  const list = [];
  if (S.bought < 3) list.push([`Extra heart, ${12 + S.bought * 6} shells`, deal(12 + S.bought * 6, () => { S.bought++; S.maxhp++; S.hp = S.maxhp; UI.toast('You feel tougher. One more heart!'); })]);
  list.push(['Show me your boats', () => fun.boatShop(who, () => shop(who))]);
  const cost = [20, 90, 220][S.blade - 1]; if (cost) list.push([`Sharpen my sword, ${cost} shells`, deal(cost, () => { S.blade++; UI.toast('Your sword hums. It hits much harder!'); })]);
  if (S.hp < S.maxhp) list.push(['Hot fish soup, 3 shells', deal(3, () => { S.hp = S.maxhp; UI.toast('Delicious. All hearts restored.'); })]);
  list.push(['Just looking', null]);
  UI.ask(who, list.length > 2 ? `Fresh catch and fine goods! You have ${owner.purse()} golden shells. What will it be?` : 'You bought everything except the boats. I might retire!', list);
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
  S.chests.push(c.i); S.found.chests++; sfx('chest'); burst(c.x, ground(c.x, c.z) + 1, c.z, 20, '#ffd166', 4, 7);
  if (c.gift === 'heart' && S.found.hearts < 2) { S.found.hearts++; S.maxhp++; S.hp = S.maxhp; UI.toast('A heart of coral! You have one more heart.'); } else { S.coins += 8; UI.toast('Eight golden shells!'); }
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
  S.shards[k] = S.powers[k] = true; S.hp = S.maxhp; store(); sfx('shard'); burst(P.x, P.y + 1.5, P.z, 50, SHARD[k].colour, 8, 9, 1.3);
  UI.say(SHARD[k].name, [...GIFT[k], ...(left().length ? [] : ['That is all three. Carry them to the altar by the lighthouse!'])]);
}
function goal() {
  if (dungeons.on) return dungeons.goal();
  if (fun.race) return fun.race;
  if (S.stage === 0) return { x: -3.4, z: 95, y: 5.2, name: 'Keeper Maren' };
  if (S.stage < 3) {
    const l = left(); if (!l.length) return { x: 0, z: -3, y: ground(0, -3) + 3, name: 'Altar' };
    const near = l.find(k => dist(P, SHARD[k]) < 52) || l[0], q = SHARD[near];
    return near === 'peak' && P.y < 8 && dist(P, q) < 60 ? { x: ledges[0].x, z: ledges[0].z, y: 8.5, name: 'Way up' } : { x: q.x, z: q.z, y: q.y + 1.6, name: PLACE[near].name };
  }
  return S.stage === 3 ? { x: 0, z: -8, y: ground(0, -8) + 5, name: 'Lighthouse door' } : null;
}
function quest() {
  if (dungeons.on) return dungeons.quest();
  const [name, rows] = story(), d = S.stage > 0 && nextDungeon(); return d ? [name, [...rows, [`Next dungeon: ${d.name}${S.lv < d.need ? `, at level ${d.need}` : ''}`, false]]] : [name, rows];
}
function story() {
  if (S.stage === 0) return ['A dark lamp', [['Speak with Keeper Maren in the village', false]]];
  if (S.stage < 3) return ['Three light shards', [
    [S.shards.wood ? 'Whispering Wood' : S.gloops < 6 ? `Whispering Wood: clear slimes ${S.gloops}/6` : 'Whispering Wood: take the shard', S.shards.wood],
    [S.shards.ruins ? 'Sun Ruins' : S.solved ? 'Sun Ruins: take the shard' : 'Sun Ruins: light four fires in order', S.shards.ruins],
    [S.shards.peak ? 'Frostpeak' : 'Frostpeak: climb to the top', S.shards.peak],
    ...(left().length ? [] : [[bossFight ? 'Defeat ???' : 'Bring them to the altar', false]]),
  ]];
  return S.stage === 3 ? ['Bring back the morning', [['Light the lamp at the lighthouse', false]]] : ['Hero of the harbour', [[`Golden shells ${S.shells.length}/${shellAt.length}`, S.shells.length === shellAt.length], [`Chests ${S.chests.length}/${chests.length}`, S.chests.length === chests.length], [`Dungeons ${S.beat.length}/${DUNGEONS.length}`, S.beat.length === DUNGEONS.length]]];
}
function finale() {
  sfx('shard'); setMood('dawn', 6); sound.mood = 'dawn';
  film(null, null, reduced ? 4 : 11, (t, s) => {
    lampOn = smooth(0.05, 0.3, t); const a = 0.6 + t * 2.4, r = 46 - t * 6; s.from = { x: Math.sin(a) * r, y: 30 + t * 12, z: Math.cos(a) * r }; s.look = { x: 0, y: ground(0, 0) + 13, z: -10 };
  }, () => {
    reach(4); store(); mode = 'end'; unlock();
    const min = Math.max(1, Math.round(S.time / 60)), rows = [['Time', `${min} minute${min > 1 ? 's' : ''}`], ['Golden shells', `${S.shells.length} of ${shellAt.length}`], ['Chests', `${S.chests.length} of ${chests.length}`], ['Level', S.lv], ['Creatures beaten', S.beaten], ['Falls', S.falls]];
    $('score').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
    $('ending').hidden = false; $('onward').focus();
  });
}
let lampOn = 0;

function populate() {
  if (dungeons.on) dungeons.clear(); fun.reset(); returns.length = 0; askRide = S.lv >= RIDE_LV && !S.mount;
  for (const e of foes) bin(e.m); foes.length = 0; bossFight = null; UI.bossBar(null);
  for (const l of [loot, shots, rings]) { l.forEach(q => bin(q.m)); l.length = 0; }
  for (let i = S.gloops; i < 6; i++) { const a = i / 6 * PI * 2 + 0.4; spawn('gloop', W.x + Math.cos(a) * 9.5, W.z + Math.sin(a) * 9.5, { guard: true }); }
  [[-46, 14], [-52, -12], [20, 58], [-24, 56]].forEach(([x, z]) => spawn('gloop', x, z, { back: true }));
  [[52, 16], [R.x - 12, R.z - 24], [R.x + 18, R.z + 24], [40, 84], [-42, 92]].forEach(([x, z]) => spawn('crab', x, z, { back: true }));
  [[-12, -58], [14, -60], [F.x + 28, F.z - 6], [-46, -56]].forEach(([x, z]) => spawn('wisp', x, z, { back: true }));
  lit = []; braziers.forEach(b => { b.m.userData.flame.visible = S.solved; });
  cage.visible = S.gloops < 6; cageSolid.off = !cage.visible; cage.scale.setScalar(1); seal.visible = !S.solved; sealSolid.off = S.solved; seal.position.y = ground(R.x, R.z);
  lampOn = S.stage === 4 ? 1 : 0; mood.to = mood.from = S.stage === 4 ? 'dawn' : 'dusk'; mood.t = 1; sound.mood = S.stage === 4 ? 'dawn' : 'calm'; region = '';
  if (S.stage === 2) S.stage = 1;
}

/* ================= the Customize house ================= */
const HUT = { x: -15, z: 96, a: 1.2 }, ROOM = { x: 0, y: 300, z: 0 };
{
  const s = K.signBoard('Customize'); put(s, HUT.x + Math.sin(HUT.a) * 2.85, HUT.z + Math.cos(HUT.a) * 2.85, HUT.a, ground(HUT.x, HUT.z) + 3.05);
  const room = K.dressingRoom(); put(room, ROOM.x, ROOM.z, 0, ROOM.y); ROOM.m = room;
  spots.push({ x: HUT.x + Math.sin(HUT.a) * 4.6, z: HUT.z + Math.cos(HUT.a) * 4.6, r: 2.2, label: () => 'Go to the title screen to customize', act: () => { toTitle(); dressing(true); } });
}
const OUTFITS = [ // [id, name, how it is earned, test]
  ['traveller', 'Traveller', 'Yours from the start', () => true],
  ['sailor', 'Harbour Sailor', 'Talk to Keeper Maren', () => S.did >= 1],
  ['ranger', 'Leaf Ranger', 'Find the Green Shard', () => S.powers.wood],
  ['explorer', 'Sun Explorer', 'Find the Amber Shard', () => S.powers.ruins],
  ['frost', 'Frost Climber', 'Find the Frost Shard', () => S.powers.peak],
  ['royal', 'Shell Royal', 'Collect 30 golden shells', () => S.found.shells >= 30],
  ['captain', 'Treasure Captain', 'Open all 6 chests', () => S.found.chests >= chests.length],
  ['murkbane', '??? Slayer', 'Defeat ???', () => S.did >= 3],
  ['dawn', 'Dawnkeeper', 'Light the great lamp', () => S.did >= 4],
  ['angel', 'Flying Angel', 'Password', () => false],
  ...DUNGEONS.map(d => [d.id, '', `Beat ${d.boss}`, () => S.won.includes(d.id)]),
  ...Object.entries(LEVEL_OUTFITS).map(([id, lv]) => [id, '', `Reach level ${lv}`, () => S.lv >= lv]),
  ...Object.entries(SHOP_OUTFITS).map(([id, cost]) => [id, '', `Buy from Penny, ${cost} shells`, () => false]),
];
function checkRides() { // tells you once when a new creature lets you ride it
  const open = RIDES.filter(r => r.lv <= S.lv), fresh = open.slice(Math.max(2, S.rides)); if (open.length <= S.rides || dungeons.on || P.dead) return; S.rides = open.length; if (!fresh.length) return; store(); sfx('shard');
  UI.toast(`${fresh.length > 1 ? `${fresh.length} new creatures want` : `The ${fresh[0].name} wants`} to carry you! Open the pause menu and choose Creature to ride.`, 7000);
}
let newT = 0, dressYaw = 0, roomUp = 0, gliderT = 0; // gliderT: the chosen glider is held up for a moment
function checkOutfits(dt) { // announces new outfits a few seconds after they are earned, so other messages can be read first
  const fresh = OUTFITS.filter(o => !S.outfits.includes(o[0]) && o[3]()); if (!fresh.length) { newT = 0; return; }
  if ((newT += dt) < 5) return; newT = 0; S.outfits.push(...fresh.map(o => o[0])); store(); sfx('chest');
  UI.toast(fresh.length > 1 ? `${fresh.length} new outfits! Try them on in Customize on the title screen.` : `New outfit: ${outfitName(fresh[0])}! Try it on in Customize on the title screen.`, 6000);
}
function dressing(on) { // only from the title screen
  if (on ? mode !== 'title' : mode !== 'dress') return;
  mode = on ? 'dress' : 'title'; keys.clear(); drag = null; sfx('land'); document.body.classList.toggle('title', !on); document.body.classList.toggle('cine', on);
  $('dress').hidden = !on; fade(); $('secret').hidden = true; $('heroName').value = S.name;
  if (on) { unlock(); P.ride = null; P.vx = P.vz = 0; P.dead = 0; dressYaw = 0.35; for (const o of OUTFITS) if (!S.outfits.includes(o[0]) && o[3]()) S.outfits.push(o[0]); wardrobe(); $('dress').scrollTop = 0; (S.name ? $('dressDone') : $('heroName')).focus(); }
  else { S.name = S.name.trim(); store(); keepCast(); hero.visible = false; titleButtons(); if (toWorlds) worldMenu(true); else $('start').focus(); toWorlds = false; }
}
$('heroName').addEventListener('input', () => { S.name = $('heroName').value.trim() ? cleanName($('heroName').value) : ''; store(); });
$('heroName').addEventListener('keydown', e => { if (e.key === 'Enter') $('dressDone').click(); });
const BOY_NAMES = { traveller: 'Adventurer', sailor: 'Deckhand', ranger: 'Forest Scout', explorer: 'Desert Racer', frost: 'Snowboarder', royal: 'Shell King', captain: 'Pirate Captain', murkbane: '??? Hunter', dawn: 'Sun Knight', angel: 'Flying Angel' };
const outfitName = ([id, name]) => K.GEAR_NAMES[id]?.[S.look.who === 'boy' ? 1 : 0] ?? (S.look.who === 'boy' ? BOY_NAMES[id] : name);
const lastHair = {}; // the hair style to go back to after switching
function wardrobe() {
  const own = K.closet(S.look.who);
  const open = o => S.outfits.includes(o[0]);
  UI.wardrobe({ ...S.look, mount: S.mount, rides: RIDES.map(r => ({ ...r, open: r.lv <= S.lv })) }, LOOK, Object.keys(own.hair), [...OUTFITS].sort((a, b) => open(b) - open(a)).map(o => ({ id: o[0], name: outfitName(o), how: o[2], open: open(o), secret: o[0] === 'angel', coat: own.outfits[o[0]].coat, trim: own.outfits[o[0]].trim })), (key, value) => {
    if (key === 'outfit' && !S.outfits.includes(value)) return secret(true);
    if (key === 'mount') { if (rideInfo(value).lv > S.lv) { sfx('wrong'); return; } S.mount = value; store(); sfx('flap'); return wardrobe(); }
    if (key === 'glider') gliderT = 4; if (key === 'blade') { dressYaw = -0.5; gliderT = 0; }
    if (key === 'who') { lastHair[S.look.who] = S.look.style; S.look.style = lastHair[value] || ''; } S.look[key] = value; dressHero(); store(); sfx(key === 'outfit' || key === 'who' ? 'heal' : 'talk'); wardrobe();
  });
}
// The angel outfit and the owner's powers open with a password. Only a scrambled form of the password is kept in the game, in secret.js.
function secret(on) {
  $('secret').hidden = !on; $('secretNote').textContent = ''; $('password').value = ''; if (!on) { (mode === 'pause' ? $('owner') : $('w-outfit-angel'))?.focus(); return; }
  $('secretAbout').textContent = mode === 'pause' ? 'Paste or type the code for infinite hearts and golden shells.' : 'This outfit is a secret. Type the password to wear it.'; $('password').focus();
}
function trySecret() {
  const right = mode === 'pause' ? owner.unlock($('password').value) : opens($('password').value);
  if (!right) { sfx('wrong'); $('secretNote').textContent = 'That is not the password. Try again!'; $('password').select(); return; }
  if (mode === 'pause') { sfx('shard'); ownerLabel(); secret(false); return; }
  if (!S.outfits.includes('angel')) S.outfits.push('angel'); S.look.outfit = 'angel'; dressHero(); store(); sfx('shard'); wardrobe(); secret(false);
}
const ownerLabel = () => { $('owner').textContent = owner.on() ? `Infinite hearts: ${owner.hearts() ? 'on' : 'off'}` : 'Secret code'; };
$('owner').onclick = () => { if (!owner.on()) return secret(true); owner.setHearts(!owner.hearts()); ownerLabel(); };
$('secretGo').onclick = trySecret; $('secretNo').onclick = () => secret(false);
$('password').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); trySecret(); } }); // without this the same key press would also push the button that gets the focus next
$('titleDress').onclick = () => dressing(true);
$('dressDone').onclick = () => dressing(false);
$('dressMix').onclick = () => {
  const any = a => a[Math.floor(Math.random() * a.length)], i = a => Math.floor(Math.random() * a.length);
  S.look = { who: S.look.who, blade: any(Object.keys(K.SWORDS)), glider: any(Object.keys(K.GLIDERS)), skin: i(LOOK.skin), hair: i(LOOK.hair), scarf: i(LOOK.scarf), style: any(Object.keys(K.closet(S.look.who).hair)), outfit: any(S.outfits) }; dressHero(); store(); sfx('heal'); wardrobe();
};

// Remembers where the hero stands, so nothing is lost if the window reloads.
function keepPlace() {
  if (!['play', 'pause', 'map', 'book'].includes(mode) || P.dead || !(P.grounded || P.ride)) return; dungeons.save(); S.ride = P.ride;
  S.boss = bossFight?.kind === 'murk' && !bossFight.dead ? { x: +bossFight.x.toFixed(1), z: +bossFight.z.toFixed(1), hp: bossFight.hp, max: bossFight.max } : null;
  S.at = [P.x, P.y, P.z, P.yaw, clock].map(v => +v.toFixed(2)); S.seen = Date.now();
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
  if (mode === 'dress') {
    const wide = innerWidth > 760; const up = roomUp = lerp(roomUp, gliderT > 0 ? 1 : 0, 1 - Math.exp(-dt * 6)); cam.position.set(ROOM.x, ROOM.y + 2.3, ROOM.z + (wide ? 5.6 : 6.4) + up * 1.6); cam.lookAt(ROOM.x, ROOM.y + 1.35 + up * 0.45, ROOM.z);
    cam.setViewOffset(innerWidth, innerHeight, wide ? Math.min(innerWidth * 0.2, 230) : 0, wide ? 0 : innerHeight * 0.27, innerWidth, innerHeight); return;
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
    const want = bossFight ? 14 : fun.hull >= 0 ? 10 + fun.hull * 4 : P.ride ? 13 : 8.5, cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), dx = Math.sin(view.yaw) * cp, dz = Math.cos(view.yaw) * cp; let far = want;
    for (let r = 1; r <= want; r += 0.5) { const x = view.x + dx * r, z = view.z + dz * r, y = view.y + 1.6 + sp * r; if (y < ground(x, z) + 0.3 || (bossFight && y < bossFight.y + 4.6 && Math.hypot(x - bossFight.x, z - bossFight.z) < 3.3) || solids.some(s => s.cam && s.top > y && inside(s, x, z, 0.3))) { far = Math.max(1.6, r - 0.5); break; } }
    view.dist = far < view.dist ? lerp(view.dist, far, 1 - Math.exp(-dt * 20)) : lerp(view.dist, far, 1 - Math.exp(-dt * 4));
    eye.set(view.x + dx * view.dist, view.y + 1.6 + sp * view.dist, view.z + dz * view.dist); eye.y = Math.max(eye.y, ground(eye.x, eye.z) + 0.4, 0.4);
    cam.position.copy(eye); cam.lookAt(view.x, view.y + 1.55, view.z);
  }
  if (shake > 0) { shake = Math.max(0, shake - dt * 1.6); if (!reduced) { cam.position.x += (Math.random() - 0.5) * shake * 0.5; cam.position.y += (Math.random() - 0.5) * shake * 0.5; } }
}

/* ================= dungeons, islands and toys ================= */
const fade = () => { $('fade').classList.remove('go'); void $('fade').offsetWidth; $('fade').classList.add('go'); };
const movers = []; // floating stones inside a dungeon
const world = {
  get friends() { return [...friends.values()]; }, get online() { return net.state !== 'off'; }, toFire,
  P, owner, scene, foes, solids, spots, movers, shots, keys, view, bin, burst, sfx, UI, sound, spawn, shoot, shockwave, drop, hurt, film, store, turn, angTo, dist, put, solid, scatter, person, pushOut, floorAt, fade, gain, dressHero, LOOK, dockZ,
  get S() { return S; }, get clock() { return clock; }, get mode() { return mode; }, get boss() { return bossFight; }, set boss(e) { bossFight = e; },
  snap() { snapCam = true; }, quake(v) { shake = Math.max(shake, v); }, calm, next: advice, outfitName: id => outfitName([id, '']),
  home(x, z) { const q = isleAt(x, z); return q ? Math.hypot(x - q.x, z - q.z) < q.r + 20 : Math.hypot(x, z) < 165; }, // close enough to land to swim back
  outside(def) { const p = doorOf(def); Object.assign(P, { x: p.front.x, z: p.front.z, vx: 0, vy: 0, vz: 0, yaw: p.a, grounded: true, on: null, safe: 1, dead: 0 }); P.y = ground(P.x, P.z); view.yaw = p.a + PI; view.pitch = 0.32; snapCam = true; fade(); },
  won(def, first) {
    if (first) { award(def.gives, 80 + def.need * 8); const left = DUNGEONS.length - S.beat.length; setTimeout(() => UI.toast(left ? `${def.boss} is beaten! ${left} dungeon${left > 1 ? 's' : ''} to go. The golden door leads out.` : 'All 40 dungeons of this world beaten! The sea has never had a hero like you.', 6000), 1500); }
    else { gain(60 + def.need * 8); UI.toast(`${def.boss} is beaten again! The golden door leads out.`, 4000); } store();
  },
};
const dungeons = makeDungeons(world); world.dungeons = dungeons;
const fun = makeFun(world);
const tutorial = makeTutorial({ S: () => S, P, view, store: () => store(), sfx, mode: () => mode, busy: () => dungeons.on || P.ride || P.dead || bossFight });
function calm() { // light and music for wherever you are
  const q = !dungeons.on && isleAt(P.x, P.z), on = q && dist(q, P) < q.r + 40; setMood(dungeons.on ? 'd_' + CHAPTERS[dungeons.now.def.ch].theme : on ? q.id : S.stage === 4 ? 'dawn' : 'dusk', dungeons.on ? 0.4 : 2.5);
  sound.mood = dungeons.on ? 'dungeon' : on ? 'isle' : P.ride ? 'sea' : S.stage === 4 ? 'dawn' : 'calm';
}

/* ================= input ================= */
const canvas = $('view'), locked = () => document.pointerLockElement === canvas;
const steered = () => locked() || !!UI.pad; // the player turns the camera on purpose
let letGo = false;
const lock = () => { if (UI.touch || UI.pad || locked()) return; letGo = false; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } };
const unlock = () => { letGo = true; if (locked()) document.exitPointerLock(); };
document.addEventListener('pointerlockchange', () => { if (!locked() && !letGo && mode === 'play') pause(true); });
function pause(on) {
  if (on && mode !== 'play') return; mode = on ? 'pause' : 'play'; $('pause').hidden = !on; keys.clear(); pads.x = pads.z = 0;
  if (on) { unlock(); store(); $('pauseTitle').textContent = 'Paused'; $('resume').textContent = 'Keep playing'; ownerLabel(); $('resume').focus(); } else lock();
}
function map(on) {
  if (on && mode !== 'play') return; mode = on ? 'map' : 'play'; $('bigMap').hidden = !on; keys.clear();
  if (on) { unlock(); wide = false; drawBig(); $('mapClose').focus(); } else lock(); tutorial.map();
}
let wide = false; // the big map shows either this island or the whole sea
function drawBig() {
  const q = isleAt(P.x, P.z); $('mapTitle').textContent = dungeons.on ? dungeons.now.def.name : wide ? 'The whole sea' : q ? q.name : 'Pebble Island'; $('mapWide').hidden = dungeons.on; $('mapWide').textContent = wide ? 'This island' : 'Whole sea';
  UI.bigMap(P, P.yaw, goal(), fires, npcs, pals(), { wide, q, dun: dungeons.now, doors: DUNGEONS.map(d => ({ ...doorOf(d), done: S.beat.includes(d.id), open: S.lv >= d.need, name: d.name })) });
}
$('mapWide').onclick = () => { wide = !wide; drawBig(); };
function book(on) {
  if (on && mode !== 'play' && mode !== 'pause') return; $('pause').hidden = true; mode = on ? 'book' : 'play'; $('book').hidden = !on; keys.clear(); pads.x = pads.z = 0;
  if (on) { unlock(); UI.book(S, CHAPTERS, DUNGEONS, need(S.lv), MAXLV); $('bookClose').focus(); } else lock();
}
let near = null;
function press(code) {
  if (!$('friends').hidden) { if (code === 'Escape') closeFriends(); return; }
  if (mode === 'pause') { if (!$('secret').hidden) { if (code === 'Escape') secret(false); return; } if (code === 'Escape' || code === 'KeyP') pause(false); return; }
  if (mode === 'title') { if (code === 'Escape') { if (!$('move').hidden) moveMenu(false); else if (!$('worlds').hidden) $('worldBack').click(); else if (!$('cast').hidden) $('castBack').click(); } return; }
  if (mode === 'dress') { if (code === 'Escape') { if ($('secret').hidden) dressing(false); else secret(false); } return; }
  if (mode === 'book') { if (['Escape', 'KeyL'].includes(code)) book(false); return; }
  if (mode === 'map') { if (['Escape', 'KeyM'].includes(code)) map(false); return; }
  if (mode === 'film') { if (shot?.t > 0.8 && ['Space', 'Enter', 'KeyE'].includes(code)) shot.t = shot.dur; return; }
  if (mode !== 'play') return;
  if (UI.talking()) return UI.talkKey(code);
  if (code === 'Space') { P.buffer = 0.13; P.short = true; }
  if (code === 'KeyJ') strike();
  if (code === 'KeyF' || code === 'Mouse2') guardPress();
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') dodge();
  if (code === 'KeyC') parry();
  if (code === 'KeyQ') bolt();
  if (code === 'Digit1') snack('apple');
  if (code === 'Digit2') snack('water');
  if (code === 'KeyE' || code === 'Enter') near?.act();
  if (code === 'KeyV' && chat.on) { muteMic(!chat.muted); UI.toast(chat.muted ? 'You are muted' : 'Friends can hear you', 1800); }
  if (code === 'KeyX' && tutorial.on) tutorial.stop();
  if (code === 'KeyR') fun.fly();
  if (code === 'KeyB') fun.sail();
  if (code === 'KeyL') book(true);
  if (code === 'KeyM') map(true);
  if (code === 'Tab' && locked()) { unlock(); UI.toast('Mouse is free. Click a button, or click the island to look around again.', 3500); }
  if (code === 'Escape' || code === 'KeyP') pause(true);
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (mode !== 'title' && mode !== 'end' && (e.code === 'Space' || e.code.startsWith('Arrow') || (e.code === 'Tab' && mode === 'play')) && !e.target.closest?.('.sheet,#dress')) e.preventDefault();
  if (e.repeat) return; if (!UI.deck) UI.setPad(''); if (e.target.matches?.('input,textarea') && e.code !== 'Escape') return; keys.add(e.code); press(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (mode === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden && mode === 'play') pause(true); });
let clicked = -999; document.addEventListener('pointerlockchange', () => { clicked = performance.now(); });
const look = (dx, dy, k) => { if (locked() && performance.now() - clicked < 150 && Math.hypot(dx, dy) > 260) return; // some mice and browsers report one huge jump on a click
  const s = +$('sens').value * k; view.yaw -= dx * s; view.pitch = clamp(view.pitch + dy * s, -0.35, 1.25); view.idle = 0; };
let drag = null, mouseOn = false;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  mouseOn = false;
  if (mode === 'film') return press('Space');
  if (mode === 'dress') { drag = { id: e.pointerId, x: e.clientX, y: 0 }; return; }
  if (mode !== 'play') return;
  if (UI.talking()) return UI.talkKey('Tap');
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  if (e.pointerType === 'mouse') { lock(); mouseOn = true; }
});
// Mouse buttons come from mouse events, because a second button held with the first sends no pointerdown.
canvas.addEventListener('mousedown', e => { clicked = performance.now(); if (!mouseOn || mode !== 'play') return; if (e.button === 0) strike(); if (e.button === 2) { keys.add('Mouse2'); press('Mouse2'); } });
addEventListener('mouseup', e => { if (e.button === 2) keys.delete('Mouse2'); });
addEventListener('pointermove', e => {
  if (mode === 'dress' && drag?.id === e.pointerId) { dressYaw += (e.clientX - drag.x) * 0.011; drag.x = e.clientX; return; }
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
$('apple').onclick = () => snack('apple'); $('water').onclick = () => snack('water');
$('tPause').onclick = () => pause(true);
$('prompt').onclick = () => { if (mode === 'play' && !UI.talking()) near?.act(); };
$('mapBtn').onclick = () => map(true); $('mapClose').onclick = () => map(false);
$('toTitle').onclick = () => toTitle(); $('pauseRide').onclick = () => { pause(false); if (S.lv < RIDE_LV) UI.toast(`Creatures will carry you from level ${RIDE_LV}.`, 3000); else if (dungeons.on || bossFight || P.ride) UI.toast(P.ride ? 'Jump off first, then choose.' : 'Not in here! Choose outside.', 3000); else fun.pickRide(); }; $('resume').onclick = () => pause(false); $('stuck').onclick = () => { pause(false); if (dungeons.on) return dungeons.leave(); if (bossFight) endBossFight(); if (P.ride) fun.setRide(null); toFire(); };
$('bookBtn').onclick = $('pauseBook').onclick = () => book(true); $('bookClose').onclick = () => book(false); $('rideBtn').onclick = () => fun.fly(); $('boatBtn').onclick = () => fun.sail();
$('mute').onclick = () => { setSound(!sound.on); $('mute').textContent = `Sound: ${sound.on ? 'on' : 'off'}`; if (!sound.on) quiet(); };
const voiceLabel = () => { $('voices').textContent = `Voices: ${voices() ? 'on' : 'off'}`; }; voiceLabel(); $('voices').onclick = () => { setVoices(!voices()); voiceLabel(); };
$('onward').onclick = () => { $('ending').hidden = true; mode = 'play'; toFire(); lock(); };
$('again').onclick = () => { toTitle(); worldMenu(true, true); };
UI.onPad(() => { $('controls').innerHTML = (UI.pad
  ? [['Walk', 'Move'], ['Mouse', 'Look around, scroll in menus'], ['Space', 'Jump, hold to glide once you have the leaf'], ['Click', 'Swing sword, and knock shots back. After three swings your arm rests for a moment'], ['Right click', 'Hold to block. Block just before a hit to knock the enemy down for 5 seconds'], ['C', 'Parry: press it as a hit comes in to knock the enemy down'], ['Shift', 'Dodge through danger'], ['Q', 'Sun bolt, once you have it'], ['E', 'Talk, open, read, rest'], ['1', 'Eat an apple: a heart and 10 seconds of speed'], ['2', 'Drink water: a heart and 10 seconds of speed'], ['M', 'Island map'], ['B', 'Board your boat, or step ashore'], ['R', `Ride your creature, from level 10. ${UI.key('Space')} goes up, ${UI.key('Shift')} goes down, ${UI.key('Click')} shoots`], ['L', 'Adventure book with all 40 dungeons'], ['Centre', 'Look where your character looks'], ['V', 'Mute or unmute yourself in voice chat'], ['Esc', 'Pause']].map(([k, v]) => [UI.key(k), v])
  : UI.touch
  ? [['Left circle', 'Move'], ['Drag the screen', 'Look around'], ['Jump', 'Tap to jump, hold to glide once you have the leaf'], ['Block', 'Hold to block. Block just before a hit to knock the enemy down for 5 seconds'], ['Parry', 'Tap as a hit comes in to knock the enemy down'], ['Dodge', 'Roll through danger'], ['Apple, water', 'Tap for a heart and 10 seconds of speed'], ['Wing button', 'Ride your creature, from level 10'], ['Boat button', 'Board your boat, or step ashore'], ['Book button', 'See all 40 dungeons'], ['Round map', 'Open the island map']]
  : [['W A S D', 'Move (arrow keys work too)'], ['Mouse', 'Look around'], ['Space', 'Jump, hold to glide once you have the leaf'], ['Click or J', 'Swing sword, and knock shots back. After three swings your arm rests for a moment'], ['Right click or F', 'Hold to block. Block just before a hit to knock the enemy down for 5 seconds'], ['C', 'Parry: press it as a hit comes in to knock the enemy down'], ['Shift or K', 'Dodge through danger'], ['Q', 'Sun bolt, once you have it'], ['1 and 2', 'Eat an apple, drink water: a heart and 10 seconds of speed'], ['E', 'Talk, open, read, rest'], ['V', 'Mute or unmute yourself in voice chat'], ['R', 'Ride your creature, from level 10. Space goes up, Shift goes down, click shoots'], ['B', 'Board your boat, or step ashore'], ['L', 'Adventure book with all 40 dungeons'], ['Tab', 'Free the mouse to click buttons on the screen'], ['M', 'Island map'], ['P or Esc', 'Pause']]
).map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join(''); });

/* ================= friends ================= */
// Other players in the same group: what they look like, where they are and what they are doing. Enemies and quests stay each player's own.
const friends = new Map(), PAL = ['#ffd166', '#7fe0ee', '#ff8fa3', '#9be37a', '#c9a2ff', '#ffa45c', '#8fb8ff', '#f4f1e8'];
const DO = { air: 1, glide: 2, swim: 4, block: 8, dodge: 16, dead: 32, owl: 64, dragon: 128, boat: 256, crew: 2048 }; // and the boat's size times 512, or the place on a friend's deck times 4096
const nameSum = s => [...s].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7); // tells everyone whose boat a passenger is on
const pals = () => [...friends.values()].filter(f => f.seen && f.m.visible && (f.x > UNDER) === (P.x > UNDER));
const pick = (a, i) => a[Number.isInteger(i) && i >= 0 && i < a.length ? i : 0];
let swings = 0, wasSwing = 0; const BLADE = Object.keys(K.SWORDS), GLIDE = Object.keys(K.GLIDERS); // sword and glider travel with the swing count, in thousands
function friendModel(f) { // builds the model again when someone changes their name or clothes
  const k = f.peer.look, boy = k.who === 'boy', set = K.closet(k.who), own = (o, v, d) => (Object.hasOwn(o, v) ? v : d);
  if (f.m) { scene.remove(f.m); f.m.traverse(o => { o.geometry?.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } }); }
  f.m = K.person({ boy, ...set.outfits[own(set.outfits, k.outfit, 'traveller')], skin: pick(LOOK.skin, k.skin), hair: pick(LOOK.hair, k.hair), scarf: pick(LOOK.scarf, k.scarf), style: own(set.hair, k.style, Object.keys(set.hair)[0]), sword: true, blade: BLADE[f.kit >> 3], glider: GLIDE[f.kit & 7] });
  f.tag = K.nameTag(f.name, f.colour); f.tag.position.y = 2.75; f.m.add(f.tag); f.m.visible = false; scene.add(f.m);
}
function runFriends(dt) {
  if (P.swing > wasSwing) swings = (swings + 1) % 1000; wasSwing = P.swing;
  if (net.on && mode !== 'title') { const r = v => Math.round(v * 100) / 100; send([r(P.x), r(P.y), r(P.z), r(P.yaw % (2 * PI)), P.ride === 'crew' ? nameSum(fun.mate.name) : mode === 'play' ? r(Math.hypot(P.vx, P.vz)) : 0, (P.grounded ? 0 : DO.air) | (P.glide ? DO.glide : 0) | (P.swim ? DO.swim : 0) | (P.block ? DO.block : 0) | (P.dodge > 0 ? DO.dodge : 0) | (P.dead ? DO.dead : 0) | (P.ride ? (DO[P.ride] || DO.owl | (RIDES.findIndex(r => r.id === P.ride) - 1) * 4096) | (P.ride === 'boat' ? S.boat * 512 : P.ride === 'crew' ? fun.mate.seat * 4096 : 0) : 0), swings + 1000 * (Math.max(0, BLADE.indexOf(S.look.blade)) * 8 + Math.max(0, GLIDE.indexOf(S.look.glider)))]); }
  for (const [id, f] of friends) if (!net.peers.has(id)) { rideOf(f, 0); if (f.m) { f.peer = { look: {} }; scene.remove(f.m); f.m.traverse(o => { o.geometry?.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } }); } friends.delete(id); if (net.on) UI.toast(`${f.name} left`); crewNow(); }
  for (const [id, q] of net.peers) {
    let f = friends.get(id); const sig = q.name + JSON.stringify(q.look);
    if (!f) { const used = new Set([...friends.values()].map(o => o.colour)); f = { colour: PAL.find(c => !used.has(c)) || PAL[0], walk: 0, swing: 0, combo: 0, x: 0, y: 0, z: 0, yaw: 0, seen: false, id }; friends.set(id, f); UI.toast(`${q.name} joined you!`); sfx('heal'); }
    f.peer = q; const kit = q.p ? Math.floor(Math.abs(q.p[6]) / 1000) & 63 : f.kit || 0; if (f.sig !== sig || f.kit !== kit) { f.kit = kit; f.sig = sig; f.name = q.name; friendModel(f); crewNow(); }
    if (q.p) poseFriend(f, q.p, dt);
  }
  for (const f of friends.values()) { // passengers stand on their captain's deck, wherever this screen draws it
    if (!f.crew) { f.on = null; continue; } const [x, , z, , sum] = f.peer.p, was = f.on;
    if (!(f.on === P ? P.ride === 'boat' : f.on && friends.get(f.on.id) === f.on && f.on.kind === 'boat')) {
      f.on = null; let best = 60; for (const o of [P, ...friends.values()]) if (o !== f && (o === P ? P.ride : o.kind) === 'boat' && nameSum(o === P ? net.name : o.name) === sum && dist(o, { x, z }) < best) { best = dist(o, { x, z }); f.on = o; }
      if (f.on === P && was !== P) { UI.toast(`${f.name} climbed aboard!`, 3000); sfx('heal'); }
    }
    if (!f.on) continue; const mine = f.on === P; f.x = f.on.x; f.y = f.on.y; f.z = f.on.z; f.yaw = f.on.yaw; fun.deck(f.m, mine ? fun.ride : f.on.ride, mine ? S.boat : f.on.hull, f.seat, f.yaw);
  }
  fun.runCrew(dt, hero);
}
function rideOf(f, flags) { // the owl, dragon or boat under a friend
  const kind = flags & DO.owl ? RIDES[1 + (flags >> 12 & 7)]?.id || 'owl' : flags & DO.dragon ? 'dragon' : flags & DO.boat ? 'boat' : '', size = flags >> 9 & 3, sig = kind + size + f.peer?.look?.scarf; if (f.rideSig === sig) return kind; f.rideSig = sig;
  if (f.ride) { bin(f.ride); f.ride = null; } if (!kind) return ''; f.ride = kind === 'boat' ? B.ship(size) : B.mount(kind, pick(LOOK.scarf, f.peer.look.scarf)); f.size = kind === 'boat' ? [1, 1.35, 1.8, 2.5][size] : 1; f.ride.scale.setScalar(f.size); scene.add(f.ride); return kind;
}
function poseFriend(f, [x, y, z, yaw, speed, flags, count], dt) {
  count %= 1000; f.crew = !!(flags & DO.crew); f.seat = flags >> 12 & 7; if (f.crew) speed = 0;
  if (!f.seen || Math.hypot(x - f.x, y - f.y, z - f.z) > 14) { Object.assign(f, { x, y, z, yaw, count: f.seen ? f.count : count, seen: true }); f.m.visible = true; }
  const k = 1 - Math.exp(-dt * 11), q = 1 - Math.exp(-dt * 18), u = f.m.userData, to = (o, ax, v) => { o.rotation[ax] = lerp(o.rotation[ax], v, q); }, on = b => !!(flags & b);
  f.x = lerp(f.x, x, k); f.y = lerp(f.y, y, k); f.z = lerp(f.z, z, k); f.yaw = turn(f.yaw, yaw, k);
  f.m.position.set(f.x, f.y, f.z); f.m.rotation.y = f.yaw;
  f.walk += speed * dt * 1.55; const r = Math.min(1, Math.abs(speed) / 8.6), w = Math.sin(f.walk), air = on(DO.air) && !f.crew, glide = on(DO.glide);
  if (count !== f.count) { f.count = count; f.swing = 0.34; f.combo = (f.combo + 1) % 3; } f.swing = Math.max(0, f.swing - dt);
  to(u.rig, 'x', on(DO.dead) ? -1.45 : on(DO.dodge) ? 0.9 : r * 0.16); to(u.legL, 'x', air ? 0.5 : w * r * 1.05); to(u.legR, 'x', air ? -0.4 : -w * r * 1.05); to(u.body, 'z', w * r * 0.06);
  to(u.armL, 'x', on(DO.block) ? -1.5 : glide ? -2.9 : air ? -1.2 : -w * r * 0.9); to(u.armL, 'z', on(DO.block) ? 0.35 : -0.25);
  if (f.swing > 0) { const t = smooth(0, 0.7, 1 - f.swing / 0.34), s = f.combo % 2 ? 1 : -1; u.armR.rotation.x = f.combo ? -1.45 : lerp(-3, -0.4, t); u.armR.rotation.z = f.combo ? s * lerp(1.5, -1.5, t) : 0; } else { to(u.armR, 'x', glide ? -2.9 : air ? -1 : w * r * 0.9); to(u.armR, 'z', 0.25); }
  const ride = rideOf(f, flags); f.kind = ride; f.hull = flags >> 9 & 3; u.shield.visible = on(DO.block); u.glider.visible = glide && !u.angel; if (!u.angel) u.rig.position.y = air || ride ? 0 : Math.abs(w) * r * 0.08; else if (!ride && !on(DO.dead) && f.swing <= 0) angelPose(u, to, r, air, glide ? -1 : 0, dt);
  if (ride) { const boat = ride === 'boat', q2 = f.ride.userData, back = boat ? q2.back * f.size : -0.1; fun.pose(f.ride, f, dt, ride, clock, 0, speed); f.m.position.set(f.x + Math.sin(f.yaw) * back, f.y + q2.seat * f.size - (boat ? 0 : 0.34 - q2.body.position.y), f.z + Math.cos(f.yaw) * back); if (!boat) { u.legL.rotation.set(-1.1, 0, -0.5); u.legR.rotation.set(-1.1, 0, 0.5); } } else { u.legL.rotation.z = u.legR.rotation.z = 0; }
  f.m.visible = performance.now() - f.peer.at < 30000 || net.quiet; if (f.ride) f.ride.visible = f.m.visible; // nothing heard for a while: their window is asleep
  const far = clamp(cam.position.distanceTo(f.m.position) / 13, 0.8, 5); f.tag.scale.set(2.3 * far, 0.5 * far, 1); f.tag.position.y = 2.35 + 0.35 * far;
}
const GROUP = 'glimmertide-group', keep = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* fine without */ } }, kept = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const WHY = { full: 'That group is full. Eight players can play together.', lost: 'The connection was lost. Check the internet and join again.', none: 'This window cannot connect to other players. Ask the owner to share the game with you, or use the Windows game.' };
function crewNow() { // keeps the panel and the small badge up to date
  const on = net.on, busy = net.state === 'joining'; $('joinForm').hidden = on || busy; $('crewInfo').hidden = !on; $('leaveCrew').hidden = !on && !busy;
  $('codeOut').textContent = net.code; document.body.classList.toggle('crew', on); $('crew').hidden = !on; $('crew').textContent = `${friends.size + 1} playing · ${net.code}`;
  const said = id => (!chat.on ? '' : linked(id) === 'connected' ? ', voice on' : linked(id) === 'failed' ? ', voice could not connect' : '');
  const row = (name, colour, note) => { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.background = colour; s.textContent = note; li.append(i, name, s); return li; };
  $('crewList').replaceChildren(row(cleanName($('nick').value), '#ff5a3c', 'You'), ...[...friends.values()].map(f => row(f.name || 'Explorer', f.colour, f.seen ? `${Math.round(dist(f, P))} m away${said(f.id)}` : 'Joining')));
  $('friendsDone').textContent = mode === 'title' ? (on ? 'Play' : 'Play alone') : 'Back to the island';
}
net.change = why => { chatNow(); $('crewNote').textContent = net.state === 'joining' ? 'Connecting...' : WHY[why] || ''; if (why && $('friends').hidden) UI.toast(WHY[why] || '', 5000); crewNow(); };
let fromPlay = false; // opened while walking around, not from the pause menu
function closeFriends() { // the X: back to wherever it was opened from, without starting anything
  $('friends').hidden = true; if (mode === 'pause') { if (fromPlay) pause(false); else $('resume').focus(); } else if (mode === 'title') $('titleFriends').focus();
}
function friendsMenu(on) {
  if (on) { fromPlay = mode === 'play'; if (fromPlay) pause(true); $('friends').hidden = false; crewNow(); (net.on ? $('friendsDone') : $('nick')).focus(); return; }
  $('friends').hidden = true; if (mode === 'title') { if (!hasSave) become({ ...charOf(blank()), name: cleanName($('nick').value) }, worlds[0] || newWorld()); begin(); } else if (mode === 'pause') pause(false);
}
function goOnline(code) {
  const name = cleanName($('nick').value); $('nick').value = name; keep(NICK, name); $('crewNote').textContent = '';
  if (code.length !== 5) { $('crewNote').textContent = 'A code has 5 letters or numbers. Ask your friend for theirs.'; $('codeIn').focus(); return; }
  join(code, name, { ...S.look }, null); try { sessionStorage.setItem(GROUP, code); } catch { /* fine without */ }
}
$('nick').value = kept(NICK);
$('titleFriends').onclick = $('pauseFriends').onclick = $('crew').onclick = () => friendsMenu(true);
$('friendsDone').onclick = () => friendsMenu(false); $('friendsClose').onclick = closeFriends;
$('makeCode').onclick = () => goOnline(newCode());
$('joinCode').onclick = () => goOnline(cleanCode($('codeIn').value));
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinCode').click(); });
$('leaveCrew').onclick = () => { leave(); try { sessionStorage.removeItem(GROUP); } catch { /* fine without */ } };
$('copyCode').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(net.code); } catch { ok = false; } $('crewNote').textContent = ok ? 'Copied! Send it to your friend.' : 'Copying is blocked here. Tell your friend the code instead.'; };
addEventListener('pagehide', () => { setChat(false); leave(); });
chat.change = () => {
  $('voiceChat').textContent = `Voice chat: ${chat.busy ? 'starting' : chat.on ? 'on' : 'off'}`; $('voiceNote').hidden = !chat.on && !chat.why; $('voiceChat').setAttribute('aria-pressed', chat.on);
  $('voiceNote').textContent = chat.why || (net.on ? 'Friends in your group who turn on voice chat can hear you. Press ' + UI.key('V') + ' to mute yourself.' : 'Your mouth moves when you talk. Join a group with Play with friends to be heard.');
  $('micBtn').hidden = !chat.on; $('micBtn').classList.toggle('off', chat.muted); $('micBtn').setAttribute('aria-label', chat.muted ? 'Microphone muted' : 'Microphone on'); crewNow();
};
$('pauseLearn').onclick = () => { pause(false); if (dungeons.on || P.ride) UI.toast('The tutorial starts when you are back on your feet on the island.', 4000); tutorial.start(); }; $('lessonSkip').onclick = () => tutorial.stop();
$('voiceChat').onclick = () => setChat(!chat.on && !chat.busy); $('micBtn').onclick = () => muteMic(!chat.muted);
function mouth(m, ear, dt) { // opens with the loudness, narrow and round for "oo", wide for "ee"
  const q = m?.userData.mouth; if (!q) return; const o = ear ? ear.open : 0, w = ear ? ear.wide : 0.5, k = 1 - Math.exp(-dt * 30), to = (a, v) => { q.scale[a] = lerp(q.scale[a], v, k); };
  to('x', o < 0.03 ? 0.62 : 0.5 + w * 0.65); to('y', 0.12 + o * (0.45 + 0.9 * w * (1.3 - w))); to('z', 0.35 + o * 0.2);
}
const babble = { open: 0, wide: 0 }; // for the island's own people, who speak with recorded voices
function mouths(dt) {
  mouth(hero, myMouth(dt), dt); for (const f of friends.values()) mouth(f.m, mouthOf(f.id, dt), dt);
  const loud = speaking(); babble.open = loudness(); babble.wide = 0.5 + 0.5 * Math.sin(clock * 11);
  for (const n of npcs) mouth(n.m, loud && UI.talker() === n.name ? babble : null, dt);
}

/* ================= loop ================= */
const toMaren = () => UI.toast(UI.touch ? 'Use the left circle to walk to Keeper Maren' : UI.pad ? `Walk to Keeper Maren with the left stick, and press ${UI.key('E')} to talk` : 'Walk to Keeper Maren with W A S D, and press E to talk', 6000);
function begin() {
  const fight = S.at && S.stage === 2 && !S.dun && S.boss;
  startAudio();
  const at = S.at, dun = S.dun, ride = S.ride;
  dressHero();  populate(); document.body.classList.remove('title', 'cine'); mode = 'play'; shot = null; hero.visible = true;
  if (S.hp < 1) S.hp = S.maxhp;
  toFire(); if (at) clock = at[4] || clock; const won = dun?.won && DUNGEONS.find(d => d.id === dun.id); if (won) { S.dun = null; world.outside(won); } else if (dun) dungeons.enter(dun.id, dun); // back into the same room
  const arena = dungeons.now?.rooms.at(-1), early = arena && !bossFight && at && Math.abs(at[0] - arena.x) < 20 && Math.abs(at[2] - arena.z) < 20;
  if (at && !won && !early && (dun ? at[0] > UNDER && ground(at[0], at[2]) > 19 : at[0] < UNDER)) { [P.x, P.y, P.z, P.yaw] = at; P.y += 0.1; view.yaw = P.yaw + PI; } P.safe = at ? 3 : 1; if (ride && !dun && at && (ride !== 'boat' || S.boats.includes(S.boat))) fun.setRide(ride); snapCam = true;
  if (!at && !S.stage) { Object.assign(P, { x: 0, z: 107, yaw: PI }); P.y = ground(0, 107); view.yaw = 0; if (!tutorial.on && !tutorial.asks()) toMaren(); }
  if (fight) resumeBoss(fight);
  $('start').blur(); if (tutorial.asks()) { unlock(); tutorial.ask(yes => { lock(); if (!yes) toMaren(); }); } else lock(); store(); try { sessionStorage.setItem(ALIVE, 1); } catch { /* fine without */ }
}
function titleButtons() {
  $('start').textContent = hasSave ? 'Continue' : 'Start adventure'; $('start').onclick = () => (hasSave ? begin() : create());
  $('titleNow').textContent = hasSave ? `${heroName(S)}, level ${S.lv}, in ${S.world.name}` : ''; $('titleNow').hidden = !hasSave;
  for (const id of ['titleNew', 'titleWorlds', 'titleCast', 'titleDress']) $(id).hidden = !hasSave; if (cast.length) $('titleCast').hidden = false;
  if (S.name) { $('nick').value = S.name; keep(NICK, S.name); }
}
function restage() { const saved = copy(S); populate(); S = saved; hero.visible = false; } // an empty island behind the title, without touching the save
function toTitle() { // save everything, then clear the stage behind the title
  if (!['pause', 'play', 'end'].includes(mode)) return; store(); keepCast();
  for (const id of ['pause', 'ending']) $(id).hidden = true; $('leaveCrew').click(); setChat(false); if (UI.talking()) UI.hush(); unlock(); restage(); snapCam = true;
  S.seen = 0; save(); mode = 'title'; document.body.classList.remove('cine'); document.body.classList.add('title'); titleButtons(); try { sessionStorage.removeItem(ALIVE); } catch { /* fine without */ } $('start').focus();
}
/* Characters and worlds: pick who you are, then where you go. */
const MOST = 8, MOST_WORLDS = 12; let toWorlds = false; // toWorlds: Customize was opened from the worlds list, so Done goes back there
function become(c, w) { keepCast(); S = joined(c || charOf(S), w || (hasSave ? worldOf(S) : worlds[0] || newWorld())); hasSave = true; save(); keepCast(); dressHero(); restage(); titleButtons(); }
// A new character starts in a new world, and has their own story in every other world too.
function create(back) { const world = atlas().length < MOST_WORLDS ? newWorld() : hasSave ? null : worlds[0]; toWorlds = !!back; become(charOf(blank()), world); castMenu(false); worldMenu(false); dressing(true); }
function forget(id) {
  if (isStar({ id })) return; const rest = roster().filter(c => c.id !== id).sort((a, b) => isStar(a) - isStar(b)), all = atlas(); for (const w of all) delete w.spots[id]; cast = rest; worlds = all;
  if (id === S.id) { const w = all.find(o => o.id === S.world.id); hasSave = false; if (rest[0] && (!isStar(rest[0]) || starUsed(rest[0].id))) become(rest[0], w); else { S = blank(); try { localStorage.removeItem(SAVE); } catch { /* fine without */ } dressHero(); restage(); } } else delete S.world.spots[id];
  keepCast(); titleButtons(); if (hasSave) castMenu(true); else { castMenu(false); $('start').focus(); }
}
function forgetWorld(id) {
  const me = charOf(S), rest = atlas().filter(w => w.id !== id); worlds = rest; if (id === S.world.id) { hasSave = false; become(me, rest[0] || newWorld()); }
  keepCast(); titleButtons(); worldMenu(true);
}
function portrait(c) { // a small picture of a character, drawn by the game itself
  const w = 126, h = 150, m = person3D(c.look), room = new THREE.Scene(), eye2 = new THREE.PerspectiveCamera(30, w / h, 0.1, 30), rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(w * h * 4), can = document.createElement('canvas');
  room.add(new THREE.HemisphereLight('#ffffff', '#a08a7a', 2.4)); const sun = new THREE.DirectionalLight('#fff0d8', 2.4); sun.position.set(2, 3, 4); room.add(sun, m); m.rotation.y = 0.3; eye2.position.set(0, 1.25, 5); eye2.lookAt(0, 1.02, 0); m.userData.glider.visible = m.userData.shield.visible = false;
  const clear = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(room, eye2); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.setClearAlpha(clear);
  can.width = w; can.height = h; const g = can.getContext('2d'), out = g.createImageData(w, h), light = v => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, b = (y * w + x) * 4; for (let k = 0; k < 3; k++) out.data[b + k] = light(px[a + k] / 255); out.data[b + 3] = px[a + 3]; }
  g.putImageData(out, 0, 0); rt.dispose(); m.traverse(o => o.geometry?.dispose()); return can;
}
function card(title, note, on, buttons, picture) { // one line of the characters or worlds list
  const box = document.createElement('article'), text = document.createElement('div'), name = document.createElement('b'), small = document.createElement('small'), row = document.createElement('div');
  name.textContent = title; small.textContent = note; text.append(name, small); row.className = 'row'; box.classList.toggle('on', on);
  for (const [label, act] of buttons) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => act(b); row.append(b); }
  box.append(...(picture ? [picture] : []), text, row); return box;
}
const sure = (what, act) => b => { if (b.dataset.sure) return act(); b.dataset.sure = 1; b.textContent = `Really delete ${what}?`; }; // one stray click must never wipe anything
function castMenu(on) {
  $('cast').hidden = !on; if (!on) return; const all = roster(), full = all.filter(c => !isStar(c)).length >= MOST; $('castNew').hidden = full;
  $('castNote').textContent = full ? `You have ${MOST} characters, and that is the most. Delete one to make another.` : 'Your characters keep their level, outfits, creatures and boats in every world. Each one has their own story and dungeon count.';
  $('castList').replaceChildren(...all.map(c => { const me = c.id === S.id, use = () => { if (!me) become(c); castMenu(false); };
    return card(heroName(c), `Level ${c.lv}, ${c.won.length} dungeon boss${c.won.length === 1 ? '' : 'es'} beaten`, me, [['Pick a world', () => { use(); worldMenu(true); }], ['Customize', () => { use(); dressing(true); }], ...(isStar(c) ? [] : [['Delete', sure(heroName(c), () => forget(c.id))]])], portrait(c));
  })); $('castBack').focus();
}
const STORY = ['A new adventure', 'Finding the light shards', 'Facing ???', 'Lighting the great lamp', 'Morning is back'];
function worldMenu(on, making) { // making: naming a new world
  $('worlds').hidden = !on; if (!on) return; const all = atlas(), full = all.length >= MOST_WORLDS; if (full) making = false;
  $('worldsTitle').textContent = making ? 'New world' : 'Your worlds'; $('worldList').hidden = !!making; $('worldForm').hidden = !making; $('worldNew').hidden = !!making || full; $('worldGo').hidden = !making;
  $('worldPick').replaceChildren(...roster().map(c => { const b = document.createElement('button'), name = document.createElement('span'); name.textContent = `${heroName(c)}, level ${c.lv}`; b.append(portrait(c), name); b.setAttribute('aria-pressed', c.id === S.id); b.onclick = () => { if (c.id !== S.id) become(c); const typed = $('worldName').value; worldMenu(true, making); if (making) $('worldName').value = typed; }; return b; }));
  if (roster().filter(c => !isStar(c)).length < MOST) { const b = document.createElement('button'); b.textContent = 'New character'; b.onclick = () => create(true); $('worldPick').append(b); }
  if (making) { $('worldName').value = freeName(); $('worldName').select(); return; }
  $('worldList').replaceChildren(...all.map(w => { const mine = { ...blank(), ...w.spots[S.id] }, min = Math.round(mine.time / 60), me = w.id === S.world.id;
    const box = card(w.name, `${STORY[mine.stage]}, ${mine.beat.length} of ${DUNGEONS.length} dungeons, ${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`} played`, me, [
      ['Play', () => { if (!me) become(null, w); worldMenu(false); begin(); }],
      ['Rename', () => { const i = document.createElement('input'), b = box.querySelector('b'); i.maxLength = 24; i.value = w.name; i.setAttribute('aria-label', 'World name'); b.replaceWith(i); i.select();
        let done = false; const end = keepIt => { if (done) return; done = true; const name = i.value.trim(); if (keepIt && name) { w.name = b.textContent = name; if (me) S.world.name = name; worlds = worlds.map(o => (o.id === w.id ? { ...o, name } : o)); save(); keepCast(); titleButtons(); } i.replaceWith(b); };
        i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }; i.onblur = () => end(true); }],
      ['Delete', sure(w.name, () => forgetWorld(w.id))]]); return box; }));
  $('worldBack').focus();
}
/* ---------- moving to another copy of the game ---------- */
let coming = null, code = ''; // what somebody is about to bring here, and the code for taking everyone away
const clearLink = () => { if (location.hash.startsWith('#move=')) history.replaceState(null, '', location.pathname + location.search); };
function moveMenu(on) {
  $('move').hidden = !on; $('moveNote').textContent = $('moveCode').value = ''; $('moveAsk').hidden = true; $('moveMain').hidden = false; coming = null; if (!on) { clearLink(); $('titleMove').focus(); return; }
  $('moveOut').hidden = !hasSave; $('moveSite').hidden = onSite; $('moveClose').focus(); if (!hasSave) return;
  code = ''; $('moveSite').removeAttribute('href'); $('moveCopy').disabled = true;
  pack({ me: S.id, in: S.world.id, cast: roster().filter(c => !isStar(c) || starUsed(c.id)), worlds: atlas() }).then(c => { code = c; $('moveSite').href = `${SITE}#move=${c}`; $('moveCopy').disabled = false; });
}
async function lookInside(text) { // show who is in the code before anything changes
  const all = await unpack(text), got = combine({ cast: roster(), worlds: atlas() }, all, blank(), OF_SPOT); if (!got) { $('moveNote').textContent = text.length > 64 ? 'That code is not complete. Copy it again in the other game and paste all of it.' : 'That code does not work. Check it and try again.'; return; }
  coming = got; $('moveNote').textContent = ''; $('moveMain').hidden = true; $('moveAsk').hidden = false; const n = got.places;
  $('moveWho').textContent = `Bring ${got.people.map(c => `${heroName(c)}, level ${c.lv}`).join(' and ')} with ${n} ${n === 1 ? 'world' : 'worlds'} to this game?`; $('moveYes').focus();
}
$('titleMove').onclick = () => moveMenu(true); $('moveClose').onclick = $('moveNo').onclick = () => moveMenu(false); 
const enterCode = () => { // the box takes a moved game, and the owner's secret code as well
  const text = $('moveCode').value.trim(); if (!text) { $('moveNote').textContent = 'Type or paste a code in the box first.'; $('moveCode').focus(); return; }
  if (text.length > 64 || !owner.unlock(text)) return lookInside(text);
  $('moveCode').value = ''; owner.setHearts(true); sfx('shard'); $('moveNote').textContent = 'Unlocked! You have infinite hearts and golden shells now. Turn the hearts off or on in the pause menu.';
};
$('moveLook').onclick = $('moveEnter').onclick = enterCode; $('moveCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enterCode(); } });
$('moveCopy').onclick = async () => {
  try { await navigator.clipboard.writeText(code); } catch { // some windows do not allow it: copy it the old way
    const box = $('moveCode'), old = box.value; box.value = code; box.select(); const ok = document.execCommand('copy'); if (!ok) { $('moveNote').textContent = 'Your code is in the box below. Press Ctrl and C to copy it.'; return; } box.value = old;
  }
  $('moveNote').textContent = 'Copied! Open the other game, choose Move my game and paste it there.';
};
$('moveYes').onclick = () => { if (!coming) return; const { me, world } = coming; ({ cast, worlds } = coming); hasSave = false; become(me, world || newWorld()); guests(); save(); keepCast(); titleButtons(); moveMenu(false); $('start').focus(); };
function fromLink() { if (!location.hash.startsWith('#move=')) return; if (mode !== 'title') toTitle(); const text = location.hash; moveMenu(true); lookInside(text); }
addEventListener('hashchange', fromLink);

$('titleCast').onclick = () => castMenu(true); $('castNew').onclick = () => create(); $('castBack').onclick = () => { castMenu(false); $('start').focus(); };
$('titleWorlds').onclick = () => worldMenu(true); $('titleNew').onclick = () => worldMenu(true, true); $('worldNew').onclick = () => worldMenu(true, true);
$('worldBack').onclick = () => { if ($('worldList').hidden) worldMenu(true); else { worldMenu(false); $('start').focus(); } };
$('worldGo').onclick = () => { become(null, newWorld($('worldName').value.trim())); worldMenu(false); begin(); };
$('worldName').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('worldGo').click(); };
let saveT = 0;
const AREAS = [['village', 30], ['wood', 40], ['ruins', 34], ['peak', 44], ['light', 34]], tmp = new THREE.Vector3();
const pad = makePad({ P, view, pads, keys, press, mode: () => mode, spin: a => { dressYaw += a; }, skips: () => tutorial.on });
for (const t of ['mousedown', 'touchstart']) addEventListener(t, () => { document.body.classList.remove('nomouse'); if (!UI.deck) UI.setPad(''); }, { capture: true, passive: true });
addEventListener('mousemove', e => { if (Math.hypot(e.movementX, e.movementY) > 2) document.body.classList.remove('nomouse'); });
if (/Electron/.test(navigator.userAgent)) { $('quit').hidden = false; $('quit').onclick = () => window.close();
  const gl = renderer.getContext(), chip = String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)); $('graphics').textContent = /swiftshader|llvmpipe|software/i.test(chip) ? 'Graphics: no graphics chip found, so the game may be slow' : `Graphics: ${/ANGLE \([^,]*, ([^,(]*)/.exec(chip)?.[1].trim() || chip}`; }
let mapT = 0;
function mark(mk, g) { // a floating pointer to where to go
  if (!g || bossFight || UI.talking() || dist(g, P) < 5) { mk.style.display = 'none'; return; }
  mk.style.display = ''; tmp.set(g.x, g.y, g.z).project(cam); const back = tmp.z > 1; let x = back ? -tmp.x : tmp.x, y = back ? -1 : tmp.y; if (back) x = Math.sign(x || 1) * Math.max(0.6, Math.abs(x));
  const narrow = innerWidth < 760; x = clamp(x, -0.86, narrow ? 0.7 : 0.8); y = clamp(y, -0.5, narrow ? 0.45 : 0.72); if (mk.id === 'marker2' && y <= -0.5) y = -0.36;
  if (Math.abs(x) > 0.5) y = Math.min(y, mk.id === 'marker2' ? -0.2 : -0.04); // stay clear of the map and quest panels
  mk.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px) translate(-50%,-50%)`; mk.lastElementChild.textContent = `${g.name} ${Math.round(dist(g, P))} m`;
}
function hud(dt) {
  UI.showStats(S, S.lv >= MAXLV ? 1 : S.xp / need(S.lv), owner.on(), owner.hearts()); UI.showBag(S.bag, P.boost / BOOST, S.hp <= 2); UI.showQuest(...quest());
  UI.showPowers(P.ride ? [[fun.hull >= 0 ? 'Step ashore' : 'Jump off', fun.hull >= 0 ? 'B' : 'R'], ...(fun.hull >= 0 ? [] : [['Up', 'Space'], ['Down', 'Shift']]), ['Shoot', 'Click'], ['Map', 'M']] : [...(has('ruins') ? [['Sun bolt', 'Q']] : []), ...(has('wood') || P.angel ? [['Glide', 'Hold Space']] : []), ...(has('peak') ? [['Double jump', 'Space']] : []), ['Block', 'Right click'], ['Parry', 'C'], ['Dodge', 'Shift'], ...(S.mount ? [['Fly', 'R']] : []), ...(S.boat >= 0 ? [['Boat', 'B']] : []), ['Dungeons', 'L'], ['Map', 'M']]);
  $('swordRest').hidden = P.rest <= 0; $('swordRest').firstElementChild.style.width = `${(1 - P.rest / REST) * 100}%`; $('tHit').classList.toggle('wait', P.rest > 0); $('tParry').classList.toggle('wait', P.parryCd > 0);
  $('tBolt').classList.toggle('on', has('ruins')); $('rideBtn').hidden = S.lv < RIDE_LV || dungeons.on || !!bossFight; $('boatBtn').hidden = (S.boat < 0 && P.ride !== 'crew') || dungeons.on || !!bossFight; $('rideBtn').classList.toggle('in', !!rideInfo(P.ride)); $('boatBtn').classList.toggle('in', fun.hull >= 0);
  $('flash').style.opacity = Math.max(0, $('flash').style.opacity - dt * 2);
  near = null; let best = 9;
  if (mode === 'play' && !UI.talking() && !P.dead && !P.ride) for (const q of spots) { if (q.on && !q.on()) continue; const d = dist(q, P); if (d < q.r && d < best && Math.abs(P.y - (q.y ?? ground(q.x, q.z))) < 2.5) { best = d; near = q; } }
  if (!near && friends.size) { const f = fun.mooring(); if (f) near = { label: () => `Climb aboard ${f.name}'s ${BOATS[f.hull].name}`, act: () => fun.board(f) }; }
  UI.prompt(near && !bossFight ? near.label() : ''); if (bossFight) near = null;
  const area = AREAS.find(([k, r]) => dist(P, PLACE[k]) < r)?.[0]; const isle = !area && isleAt(P.x, P.z), spot = area || (isle && dist(isle, P) < isle.r + 12 ? isle.id : ''); if (dungeons.on) region = ''; else if (spot && spot !== region) { region = spot; UI.place(isle ? isle.name : PLACE[area].name); }
  const g = goal(), d = S.stage > 0 && !dungeons.on && !fun.race && nextDungeon(), p = d && doorOf(d), door = p && { x: p.front.x, z: p.front.z, y: ground(p.x, p.z) + 6.5, name: S.lv < d.need ? `${d.name} (level ${d.need})` : d.name };
  mark($('marker'), g); mark($('marker2'), door);
  if ((mapT -= dt) < 0) { mapT = 0.1; UI.miniMap(P, P.yaw, g || door, foes.filter(e => dist(e, P) < 50 && !e.hidden), pals(), dungeons.now, P.ride ? 1.5 : 1); }
}
function step(dt) {
  clock += dt; sky.time.value = clock;
  if (mode === 'pause' || mode === 'map' || mode === 'book') { runFriends(dt); return mouths(dt); } // friends keep moving while you are paused
  if (freeze > 0) { freeze -= dt; dt *= 0.08; }
  if (mode === 'play') { if (owner.hearts() && !P.dead) S.hp = S.maxhp; S.time += dt; if ((saveT += dt) > 3) { saveT = 0; store(); } if (!UI.talking() && !bossFight) { checkOutfits(dt); if (newT === 0) checkRides(); calm(); runReturns(); if (askRide && !dungeons.on && !P.ride && P.grounded && !P.dead) { askRide = false; if (!S.mount) fun.pickRide(); } } }
  ROOM.m.visible = mode === 'dress';
  for (const s of movers.length ? movers : ledges) if (s.move) { const o = Math.sin(clock * 0.9 + s.ph) * s.move, nx = s.x0 + Math.cos(s.ang ?? s.ph) * o, nz = s.z0 + Math.sin(s.ang ?? s.ph) * o; s.dx = nx - s.x; s.dz = nz - s.z; s.x = nx; s.z = nz; if (mode === 'dress' && P.on === s) { P.x += s.dx; P.z += s.dz; } s.m.position.set(nx, s.y0, nz); }
  if (mode !== 'title') {
    if (mode === 'play') { movePlayer(dt); swingHits(); if (!UI.talking()) { runFoes(dt); if (!P.dead) dungeons.run(dt); fun.run(dt); } } else if (bossFight && mode === 'film') runFoes(dt);
    if (mode === 'film') { P.vx = P.vz = 0; }
    poseHero(dt); if (mode === 'dress') { hero.visible = true; if (gliderT > 0) { gliderT -= dt; const u = hero.userData; u.glider.visible = true; u.glider.position.y = 2.65; if (!P.angel) u.armL.rotation.x = u.armR.rotation.x = -2.9; } hero.position.set(ROOM.x, ROOM.y + 0.34, ROOM.z); hero.rotation.y = dressYaw; }
    runBits(dt); UI.typeOn(dt); if (mode === 'play') tutorial.run(dt);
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
  applyMood(dt); runCamera(dt); runFriends(dt); mouths(dt);
  const f = mode === 'title' || (shot && !bossFight) ? { x: 0, y: 14, z: 0 } : mode === 'dress' ? ROOM : P; // shadows follow the action
  const span = mode === 'title' ? 75 : 42, sc = sunLight.shadow.camera; if (sc.right !== span) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix(); }
  sunLight.target.position.set(Math.round(f.x), f.y, Math.round(f.z)); sunLight.position.copy(sunLight.target.position).addScaledVector(sky.sun.value, 95);
  skyMesh.position.copy(cam.position); seaMesh.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z)); seaMesh.visible = !dungeons.on;
  const [n, r] = dungeons.on ? [60, 220] : P.ride ? [130, 640] : [70, 330], k = Math.min(1, dt * 2); scene.fog.near = lerp(scene.fog.near, n, k); scene.fog.far = lerp(scene.fog.far, r, k);
  if (mode === 'play') hud(dt);
}
const render = () => renderer.render(scene, cam);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 0.8 ? 70 : 58; cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop); const real = (now - last) / 1000; last = now; const dt = Math.min(0.05, real || 0.016);
  pad.run(dt); step(dt); render();
  if (real < 0.5) { slow += real; if (++frames === 90) { if (slow / 90 > 0.024 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); resize(); } frames = slow = 0; } } // slow machine: draw fewer pixels
}

function boot(hot) {
  recall(hot?.v ? hot : null); resize(); if (S.stage === 4) lampOn = 1; if (S.stage === 4) mood.from = mood.to = 'dawn';
  const b = $('start'); b.disabled = false; titleButtons();
  // The window was reloaded in the middle of a game (an update, sleep, or the browser freeing memory): go back in, paused.
  let playing = !!hot?.at && !hot.resting; try { playing ||= !!sessionStorage.getItem(ALIVE); } catch { /* fine without */ }
  if (hasSave && S.at && !hot?.resting && (playing || Date.now() - S.seen < 9e5)) {
    begin(); step(0.001); pause(true); $('pauseTitle').textContent = 'Right where you left off'; $('resume').textContent = 'Carry on';
    let code = ''; try { code = sessionStorage.getItem(GROUP) || ''; } catch { /* fine without */ } if (code) join(code, kept(NICK), { ...S.look }, null); // back to the same friends
  }
  fromLink();
  if (window.__manual) window.game = { owner, pad, UI, B, K, scene, renderer, dungeons, fun, gain, award, dressing, secret, trySecret, book, hurt, harm, hero: () => hero, shots, doorOf, DUNGEONS, S: () => S, P, view, keys, press, step, render, foes, ledges, goal, solids, get mode() { return mode; }, SHARD, begin, toTitle, roster, atlas, chat, setChat, linked, mouths, npcs, speaking, loudness, clips, tutorial, near: () => near, talking: UI.talking, talkText: UI.sentence, boss: () => bossFight, ground, cam, fires, TABLET, braziers, net, friends, memory: renderer.info.memory }; // used by the automated play-through
  else requestAnimationFrame(loop);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => { if (!hasSave) return {}; keepPlace(); keepCast(); return { ...S, cast, worlds, resting: mode === 'title' }; });
addEventListener('pagehide', () => { if (hasSave && mode !== 'title') store(); });
hot?.ready ? hot.ready(boot) : boot(hot?.data);
