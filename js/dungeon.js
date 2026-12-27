// All the dungeons: building the rooms, their puzzles, and the fights with their bosses.
import * as THREE from 'three';
import { clamp, lerp, pit } from './terrain.js';
import * as K from './models.js';
import * as B from './bosses.js';
import { CHAPTERS, DUNGEONS, power } from './data.js';

const { PI } = Math, G = K.G, Y = 20, DEEP = 14; // floor height, and how deep the pits are
const DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }, BACK = { N: 'S', S: 'N', E: 'W', W: 'E' };
const HALF = 13, ARENA = 20, GAP = 2.5;
const LOOK = {
  under: { a: '#5b5570', b: '#524c66', wall: '#6d6484', trim: '#8f84ad', pit: '#3f7d8f', light: '#7dffd6', spike: '#c2ccd8' },
  fire: { a: '#54403f', b: '#4a3636', wall: '#7a4d43', trim: '#c97a4a', pit: '#ff6a2c', light: '#ffa03c', spike: '#ff8a3c' },
  gloom: { a: '#5a5272', b: '#4d4664', wall: '#5e4f7e', trim: '#9b7fc4', pit: '#4a2f7a', light: '#c79bff', spike: '#d9a2ff' },
  ice: { a: '#a9cde4', b: '#93bcd8', wall: '#6f9cc4', trim: '#e4f6ff', pit: '#2f6fa8', light: '#bff0ff', spike: '#dff6ff' },
  star: { a: '#50469a', b: '#443a88', wall: '#6d5cc4', trim: '#ffd166', pit: '#120a30', light: '#ff9fe4', spike: '#ffe28a' },
  sea: { a: '#3f7f94', b: '#367286', wall: '#2f6a86', trim: '#ff9fa8', pit: '#0f3a5c', light: '#7ff0e0', spike: '#ffb8c4' },
  candy: { a: '#f7c4dc', b: '#c9ecdc', wall: '#a8603a', trim: '#fff4e2', pit: '#ff8fc4', light: '#ffe45c', spike: '#ff5f8f' },
  sand: { a: '#d9b070', b: '#c99f60', wall: '#b07a42', trim: '#ffd166', pit: '#5a3414', light: '#7dffc4', spike: '#f4e4bc' },
  gear: { a: '#7a8490', b: '#6d7682', wall: '#7a5a3e', trim: '#c9a052', pit: '#2a3038', light: '#ffb34a', spike: '#e8eef4' },
  spire: { a: '#494560', b: '#3f3b54', wall: '#38344c', trim: '#a87fe8', pit: '#5a1f6a', light: '#d9a2ff', spike: '#ff8fe0' },
};
const DECOR = {
  under: [() => [[G.cyl(0.6, 0.6, 1.3, 12), '#9a6b42', [0, 0.65, 0]], [G.ring(0.62, 0.06, 14), '#5a5a68', [0, 0.35, 0], [PI / 2, 0, 0]], [G.ring(0.62, 0.06, 14), '#5a5a68', [0, 0.95, 0], [PI / 2, 0, 0]]], () => [[G.cyl(0.14, 0.22, 0.7, 7), '#efe2d4', [0, 0.35, 0]], [G.ball(0.6, 10, 7), '#4fc4b0', [0, 0.8, 0], [0, 0, 0], [1, 0.5, 1]]]],
  fire: [() => [[G.rock(0.9), '#3a2c30', [0, 0.4, 0]], [G.rock(0.42), '#ff7a2c', [0.35, 0.8, 0.3]]], () => [[G.cone(0.7, 2.2, 6), '#4a383c', [0, 1.1, 0]], [G.cone(0.2, 0.6, 5), '#ffb13d', [0, 2.2, 0]]]],
  gloom: [() => [[G.box(1.2, 1.7, 0.35), '#8f86a8', [0, 0.85, 0], [-0.08, 0, 0.06]], [G.cyl(0.6, 0.6, 0.35, 14), '#8f86a8', [-0.05, 1.7, -0.06], [PI / 2 - 0.08, 0, 0]]], () => [[G.cyl(0.1, 0.14, 1.6, 7), '#6b5a3a', [0, 0.8, 0]], [G.ball(0.5, 12, 9), '#ff9a3c', [0, 1.9, 0], [0, 0, 0], [1.1, 0.85, 1]], [G.cone(0.1, 0.2, 3), '#3a1a08', [-0.18, 1.95, 0.45], [PI / 2, 0, 0]], [G.cone(0.1, 0.2, 3), '#3a1a08', [0.18, 1.95, 0.45], [PI / 2, 0, 0]]]],
  ice: [() => [[G.cone(0.6, 2.8, 5), '#c9efff', [0, 1.3, 0]], [G.cone(0.35, 1.5, 5), '#8fd4f7', [0.6, 0.7, 0], [0, 0, -0.35]]], () => [[G.ball(0.8, 12, 9), '#ffffff', [0, 0.6, 0]], [G.ball(0.55, 12, 9), '#ffffff', [0, 1.55, 0]], [G.cone(0.1, 0.5, 6), '#ff8a3c', [0, 1.55, 0.7], [PI / 2, 0, 0]], [G.ball(0.07, 6, 5), '#1d1826', [-0.18, 1.7, 0.48]], [G.ball(0.07, 6, 5), '#1d1826', [0.18, 1.7, 0.48]]]],
  star: [() => [[G.cyl(0.5, 0.7, 0.8, 8), '#8f7fe0', [0, 0.4, 0]], [G.rock(0.55), '#ffd166', [0, 1.5, 0]]], () => [[G.cone(0.45, 2.1, 5), '#ff8fe0', [0, 1, 0], [0, 0, 0.1]], [G.cone(0.3, 1.3, 5), '#7fe0ff', [0.5, 0.6, 0.1], [0, 0, -0.4]]]],
  sea: [() => [[G.cyl(0.2, 0.35, 1.2, 7), '#ff7f8f', [0, 0.6, 0]], ...[-0.5, 0, 0.5].map(x => [G.cyl(0.12, 0.17, 1.4, 6), '#ff9fa8', [x * 0.9, 1.6, 0], [0, 0, -x]])], () => [[G.ball(0.8, 12, 8), '#ffd9c4', [0, 0.3, 0], [0, 0, 0], [1.1, 0.45, 1]], [G.ball(0.34, 10, 8), '#ffffff', [0, 0.75, 0.2]]]],
  candy: [() => [[G.cyl(0.1, 0.1, 2, 6), '#ffffff', [0, 1, 0]], [G.cyl(0.75, 0.75, 0.25, 18), '#7fd8f4', [0, 2.3, 0], [PI / 2, 0, 0]], [G.ring(0.45, 0.08, 16), '#ffffff', [0, 2.3, 0.14]]], () => [[G.ball(0.6, 11, 8), '#5fd08a', [0, 0.45, 0]], [G.ball(0.45, 10, 7), '#ff6fa8', [0.6, 0.35, 0.3]], [G.ball(0.4, 10, 7), '#ffd166', [-0.3, 0.3, 0.6]]]],
  sand: [() => [[G.cyl(0.35, 0.6, 0.9, 10), '#c4683c', [0, 0.5, 0]], [G.cyl(0.42, 0.3, 0.35, 10), '#2f8f8a', [0, 1.1, 0]]], () => [[G.box(1, 1.9, 0.7), '#2f6fc4', [0, 0.95, 0]], [G.box(1.06, 0.2, 0.76), '#ffd166', [0, 1.3, 0]], [G.ball(0.4, 10, 8), '#ffd166', [0, 2, 0]]]],
  gear: [() => [[G.cyl(0.9, 0.9, 0.3, 14), '#c9a052', [0, 0.9, 0], [PI / 2, 0, 0.1]], ...[0, 1, 2, 3, 4, 5, 6].map(i => [G.box(0.3, 0.3, 0.3), '#c9a052', [Math.sin(i * 0.9) * 0.98, 0.9 + Math.cos(i * 0.9) * 0.98, 0], [0, 0, -i * 0.9]])], () => [[G.cyl(0.6, 0.6, 1.4, 12), '#5f8a7a', [0, 0.7, 0]], [G.cyl(0.64, 0.64, 0.15, 12), '#2b2f36', [0, 1.4, 0]], [G.box(0.5, 0.4, 0.1), '#ffd166', [0, 0.8, 0.58]]]],
  spire: [() => [[G.cone(0.5, 2.4, 5), '#2b2836', [0, 1.1, 0], [0.1, 0, 0.12]], [G.cone(0.3, 1.3, 5), '#c79bff', [0.5, 0.6, 0.2], [0, 0, -0.35]]], () => [[G.ball(0.7, 12, 9), '#7a5fc4', [0, 0.6, 0], [0, 0, 0], [1, 1.25, 1]], ...[0, 1, 2, 3].map(i => [G.ball(0.14, 6, 5), '#ffd166', [Math.sin(i * 1.7) * 0.62, 0.5 + i * 0.2, Math.cos(i * 1.7) * 0.62]])]],
};
const TASK = { f: 'Beat every creature', c: 'Hit all 4 crystals with your sword', t: 'Step on all 9 tiles', b: 'Ring the bells in the order they glow', g: 'Jump across the floating stones', s: 'Cross while the spikes are down', o: 'Grab all 8 stars and jump over the beam', r: 'Dodge the rolling boulders' };
const BELL = ['#ff5f5f', '#ffd166', '#5fd08a', '#5fa8ff'];

export function makeDungeons(W) {
  const { P, scene, foes, solids, spots, movers, bin, burst, sfx, UI } = W;
  let D = null; // the dungeon you are in
  const add = (o, x, z, y = Y, yaw = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; D.group.add(o); return o; };
  const solid = o => { const s = { base: -99, ...o }; solids.push(s); D.solids.push(s); return s; };
  const spot = o => { const s = { y: Y, r: 2.8, ...o }; spots.push(s); D.spots.push(s); return s; };
  const roomAt = (x, z, m = 0) => D.rooms.findIndex(r => Math.abs(x - r.x) <= r.h - m && Math.abs(z - r.z) <= r.h - m);
  const fierce = () => (D.def.hard >= 3 ? 2 : 1);

  function floor(x, z) {
    const i = roomAt(x, z); if (i < 0) return Y - DEEP; const r = D.rooms[i]; if (r.k !== 'g') return Y;
    for (const s of [r.from, r.to]) { const [dx, dz] = DIR[s], along = (x - r.x) * dx + (z - r.z) * dz, side = Math.abs((x - r.x) * dz) + Math.abs((z - r.z) * dx); if (along > r.h - 5 && side < 5) return Y; }
    return Y - DEEP;
  }
  function build(def) {
    const c = LOOK[CHAPTERS[def.ch].theme], ox = 3000 + def.n * 400;
    D = { def, c, group: new THREE.Group(), rooms: [], solids: [], spots: [], gates: [], room: 0, haz: [], discs: [], beams: [], balls: [], won: false, lost: 0 };
    let x = ox, z = 0; const kinds = [...def.rooms, 'x'];
    kinds.forEach((k, i) => {
      const from = i ? BACK[def.path[i - 1]] : 'S', to = def.path[i] || null, h = k === 'x' ? ARENA : HALF;
      if (i) { const [dx, dz] = DIR[def.path[i - 1]], step = D.rooms[i - 1].h + h; x += dx * step; z += dz * step; }
      D.rooms.push({ k, i, x, z, h, from, to, done: false, started: false, foes: [] });
    });
    const parts = [], glowAt = [], rnd = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(def.n * 977 + 13);
    for (const r of D.rooms) {
      if (r.k === 'g') {
        for (const s of [r.from, r.to]) { const [dx, dz] = DIR[s]; parts.push([G.box(dx ? 5 : 10, 1.2, dx ? 10 : 5), c.a, [r.x + dx * (r.h - 2.5), Y - 0.6, r.z + dz * (r.h - 2.5)]]); }
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(r.h * 2, r.h * 2).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: c.pit })); add(pool, r.x, r.z, Y - 5);
        const small = def.hard > 1 ? 1.5 : 1.8, along = s => DIR[s].map(v => v * 4.3);
        [along(r.from), [0, 0], along(r.to)].forEach(([dx, dz], i) => {
          const m = K.mesh([[G.cyl(small, small * 0.85, 0.5, 8), c.trim, [0, -0.25, 0]], [G.cone(small * 0.8, 1.3, 8), c.wall, [0, -1.1, 0], [PI, 0, 0]]]), px = r.x + dx, pz = r.z + dz; add(m, px, pz);
          const s = solid({ x: px, z: pz, r: small, top: Y, base: Y - 0.7, m, x0: px, z0: pz, y0: Y, move: i === 1 ? 2.2 + def.hard * 0.25 : def.hard > 1 ? 1.2 : 0, ph: i * 2, ang: Math.abs(dx) > 0.1 || (i === 1 && DIR[r.to][0]) ? PI / 2 : 0 }); movers.push(s);
        });
      } else { const n = r.k === 'x' ? 8 : 6, w = r.h * 2 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) parts.push([G.box(w, 0.5, w), (i + j) % 2 ? c.a : c.b, [r.x - r.h + w * (i + 0.5), Y - 0.25, r.z - r.h + w * (j + 0.5)]]); }
      for (const s of 'NSEW') {
        const [dx, dz] = DIR[s], door = (s === r.from && r.i > 0) || s === r.to, at = r.h - 0.5, seg = door ? [[-(r.h + GAP) / 2, (r.h - GAP) / 2], [(r.h + GAP) / 2, (r.h - GAP) / 2]] : [[0, r.h]];
        for (const [o, half] of seg) {
          const wx = r.x + dx * at + (dz ? o : 0), wz = r.z + dz * at + (dx ? o : 0), hw = dz ? half : 0.5, hd = dz ? 0.5 : half;
          parts.push([G.box(hw * 2, 7 + DEEP, hd * 2), c.wall, [wx, Y + 3.5 - DEEP / 2, wz]], [G.box(hw * 2 + 0.12, 0.35, hd * 2 + 0.12), c.trim, [wx, Y + 7, wz]], [G.box(hw * 2 + 0.1, 0.3, hd * 2 + 0.1), c.trim, [wx, Y + 0.12, wz]]);
          solid({ x: wx, z: wz, w: hw, d: hd, top: Y + 7, cam: true });
          for (const k of half > 6 ? [-0.55, 0.55] : [0]) glowAt.push([wx + (dz ? k * half : 0) - dx * 0.75, wz + (dx ? k * half : 0) - dz * 0.75]);
        }
      }
      if (!'gsr'.includes(r.k)) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // decorations in the corners
        const list = DECOR[CHAPTERS[def.ch].theme], q = list[Math.floor(rnd() * list.length)](), px = r.x + sx * (r.h - 2.4), pz = r.z + sz * (r.h - 2.4); add(K.mesh(q), px, pz, Y, rnd() * 6); solid({ x: px, z: pz, r: 0.75, top: Y + 1.4 });
      }
    }
    for (const [gx, gz] of glowAt) { parts.push([G.cyl(0.12, 0.2, 0.6, 6), c.trim, [gx, Y + 3.4, gz]], [G.ball(0.24, 8, 6), c.light, [gx, Y + 3.9, gz]]); const g = K.glow(c.light, 4.5, 0.45); g.position.set(gx, Y + 3.9, gz); D.group.add(g); }
    const shell = K.mesh(parts); shell.castShadow = false; D.group.add(shell);
    D.rooms.slice(0, -1).forEach(r => { // a gate in every doorway
      const [dx, dz] = DIR[r.to], gx = r.x + dx * r.h, gz = r.z + dz * r.h, boss = D.rooms[r.i + 1].k === 'x';
      const m = K.mesh([...[-2, -1.2, -0.4, 0.4, 1.2, 2].map(o => [G.cyl(0.14, 0.14, 5.4, 7), boss ? '#ffd166' : c.trim, [o, 2.7, 0]]), ...[0.8, 2.6, 4.4].map(y => [G.box(5, 0.26, 0.3), boss ? '#a02f3f' : c.wall, [0, y, 0]]), ...(boss ? [[G.ball(0.75, 12, 9), '#f3ead2', [0, 2.9, -0.0], [0, 0, 0], [1, 1, 0.6]], ...[-0.27, 0.27].flatMap(o => [0.42, -0.42].map(s => [G.ball(0.2, 8, 6), '#241733', [o, 2.95, s]]))] : [])]);
      add(m, gx, gz, Y, dx ? PI / 2 : 0); D.gates.push({ m, x: gx, z: gz, t: 0, open: false, s: solid({ x: gx, z: gz, w: dx ? 0.35 : GAP, d: dx ? GAP : 0.35, top: Y + 7, cam: true }) });
    });
    const first = D.rooms[0], exit = B.doorway(c.light, c.wall); add(exit, first.x, first.z + first.h - 1.6, Y, PI); D.exits = [exit];
    spot({ x: first.x, z: first.z + first.h - 3.2, r: 2.4, label: () => 'Leave the dungeon', act: () => leave() });
    for (const r of D.rooms) furnish(r);
    const prize = D.rooms.filter(r => r.k === 'f').at(-1); if (!W.S.dchests.includes(def.id)) prize.chest = true;
    scene.add(D.group); pit.floor = floor;
  }
  function furnish(r) {
    if (r.k === 'c') r.items = [[-6.5, -5], [6.5, -5], [-6.5, 5], [6.5, 5]].map(([dx, dz]) => { const m = K.mesh([[G.cyl(0.55, 0.8, 1, 8), D.c.wall, [0, 0.5, 0]]]), gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62).scale(0.8, 1.3, 0.8), new THREE.MeshLambertMaterial({ color: '#7a7f99', emissive: D.c.light, emissiveIntensity: 0 })); gem.position.y = 1.9; m.add(gem); add(m, r.x + dx, r.z + dz); solid({ x: r.x + dx, z: r.z + dz, r: 0.7, top: Y + 1.1 }); return { x: r.x + dx, z: r.z + dz, gem, on: false }; });
    if (r.k === 't') r.items = Array.from({ length: 9 }, (_, i) => { const x = r.x + (i % 3 - 1) * 4.6, z = r.z + (Math.floor(i / 3) - 1) * 4.6, m = new THREE.Mesh(G.box(3.2, 0.14, 3.2), new THREE.MeshLambertMaterial({ color: '#6b7088', emissive: D.c.light, emissiveIntensity: 0 })); add(m, x, z, Y + 0.03); return { x, z, m, on: false, under: false }; });
    if (r.k === 'b') { r.items = BELL.map((colour, i) => { const a = (i - 1.5) * 0.62, x = r.x + Math.sin(a) * 7.5, z = r.z - Math.cos(a) * 7.5 + 3, post = K.mesh([[G.box(0.24, 3, 0.24), '#6b4a2c', [-0.9, 1.5, 0]], [G.box(0.24, 3, 0.24), '#6b4a2c', [0.9, 1.5, 0]], [G.box(2.3, 0.26, 0.3), '#6b4a2c', [0, 3, 0]]]), bell = new THREE.Mesh(K.kit([[G.cyl(0.3, 0.72, 0.95, 14), '#ffffff', [0, -0.55, 0]], [G.ball(0.32, 10, 8), '#ffffff', [0, -0.1, 0]], [G.ball(0.16, 8, 6), '#ffffff', [0, -1.1, 0]]]), new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.1 })); bell.position.y = 2.75; post.add(bell); add(post, x, z, Y, -a); return { x, z, bell, glow: 0 }; });
      r.song = Array.from({ length: 3 + Math.min(2, D.def.hard) }, () => Math.floor(Math.random() * 4)); spot({ x: r.x, z: r.z + 4, r: 3, on: () => r.started && !r.done && r.play == null, label: () => 'Listen again', act: () => { r.play = 0; r.wait = 0.4; r.at = 0; } }); }
    if (r.k === 's') r.rows = [6.6, 2.2, -2.2, -6.6].map((dz, i) => { const m = K.mesh(Array.from({ length: 16 }, (_, j) => [G.cone(0.42, 1.7, 5), D.c.spike, [(j - 7.5) * 1.5, 0, (j % 2 - 0.5) * 0.9]])), base = new THREE.Mesh(new THREE.PlaneGeometry(r.h * 2 - 1.2, 2.4).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1a2a' })); add(base, r.x, r.z + dz, Y + 0.03); add(m, r.x, r.z + dz, Y - 1.2); return { z: r.z + dz, m, base, i }; });
    if (r.k === 'o') { // eight stars around a beam that turns slowly
      const n = D.def.hard > 2 ? 2 : 1, arm = K.mesh([[G.cyl(0.9, 1.2, 1.5, 10), D.c.wall, [0, 0.75, 0]], [G.ring(0.95, 0.12, 18), D.c.trim, [0, 1.45, 0], [PI / 2, 0, 0]]]), bars = new THREE.Mesh(K.kit(Array.from({ length: n }, (_, i) => [G.box(n > 1 ? 19 : 10.5, 0.45, 0.45), '#ffffff', [n > 1 ? 0 : 5.25, 0, 0]]).slice(0, 1)), new THREE.MeshBasicMaterial({ color: '#ff4a3d' })); bars.position.y = 0.6; arm.add(bars); add(arm, r.x, r.z); solid({ x: r.x, z: r.z, r: 1.1, top: Y + 1.6 }); r.beam = { bars, n, long: n > 1 ? 9.5 : 10.5 };
      r.items = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * PI * 2 + 0.3, d = i % 2 ? 8.6 : 5, x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshLambertMaterial({ color: '#ffd166', emissive: '#ffb93d', emissiveIntensity: 0.6 })); add(m, x, z, Y + 1.2); return { x, z, m, on: false }; });
    }
    if (r.k === 'r') r.rows = [6.4, 2.1, -2.2, -6.5].map((dz, i) => { const m = K.mesh([[G.rock(1.3, 1), D.c.wall], ...[0, 1, 2, 3, 4, 5].map(j => [G.rock(0.4), D.c.trim, [Math.sin(j) * 1.1 * Math.cos(j * 2), Math.cos(j) * 1.1, Math.sin(j) * 1.1 * Math.sin(j * 2)]])]), lane = new THREE.Mesh(new THREE.PlaneGeometry(r.h * 2 - 1.2, 2.6).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#2a1a2a', transparent: true, opacity: 0.45 })); add(lane, r.x, r.z + dz, Y + 0.03); add(m, r.x, r.z + dz, Y + 1.25); return { z: r.z + dz, m, i, x: 0 }; });
  }
  function gate(i, open, quick) { const g = D.gates[i]; if (!g || g.open === open) return; g.open = open; g.s.off = open; if (quick) { g.t = open ? 1 : 0; g.m.position.y = Y - g.t * 6; } else sfx(open ? 'chest' : 'land'); }
  function crowd(r, n) { // a wave of creatures around the middle of the room
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + Math.random(), kind = D.def.foes[Math.floor(Math.random() * D.def.foes.length)], x = r.x + Math.cos(a) * 6.5, z = r.z + Math.sin(a) * 6.5; r.foes.push(minion(kind, x, z)); burst(x, Y + 1, z, 14, D.c.light, 5, 5); }
    sfx('pop');
  }
  const tier = () => clamp(W.S.lv - 1, D.def.need, D.def.need + 8); // creatures keep up with you a little when you come back later
  function minion(kind, x, z, extra = {}) { const k = 1 + (power(tier()) - 1) * 1.05; return W.spawn(kind, x, z, { boost: k, dun: true, woke: true, dmg: fierce(), xp: 6 + D.def.need * 1.6, ...extra }); }
  function solve(r) { if (r.done) return; r.done = true; gate(r.i, true); W.S.dun.done = Math.max(W.S.dun.done, r.i + 1); if ('ctbfo'.includes(r.k)) { sfx('shard'); UI.toast(D.rooms[r.i + 1].k === 'x' ? 'The golden gate opens. The boss is right behind it!' : 'The gate opens!', 2600); } if (r.chest) prize(r); W.store(); }
  function prize(r) {
    const m = K.chest(); add(m, r.x, r.z, Y, 0); burst(r.x, Y + 1, r.z, 24, '#ffd166', 6, 7); const s = spot({ x: r.x, z: r.z, r: 2.6, label: () => 'Open the chest', act: () => {
      const n = 12 + D.def.hard * 7; s.r = 0; W.S.dchests.push(D.def.id); W.S.coins += n; W.S.bag.apple += 2; W.S.bag.water += 2; m.userData.lid.rotation.x = -1.9; sfx('chest'); burst(r.x, Y + 1.2, r.z, 26, '#ffd166', 5, 8); UI.toast(`${n} golden shells, 2 apples and 2 waters!`); W.store();
    } });
  }
  function start(r) {
    r.started = true; W.S.dun.room = r.i;
    if (r.k === 'f') { r.wave = 1; crowd(r, 3); }
    if (r.k === 'c') crowd(r, 1 + (D.def.hard > 0));
    if (r.k === 'b') { r.play = 0; r.wait = 1.2; r.at = 0; }
    if ('gsr'.includes(r.k)) solve(r);
    if (r.k !== 'x') UI.toast(TASK[r.k], 3200);
  }
  function hitAt(x, z, reach = 2.9) { // the sword or a bolt reached a crystal or a bell
    const r = D?.rooms[D.room]; if (!r?.items || r.done || !r.started) return false;
    const far = q => Math.hypot(q.x - x, q.z - z);
    for (const [i, q] of [...r.items.entries()].sort((a, b) => far(a[1]) - far(b[1]))) { // the closest one counts
      if (far(q) > reach) continue;
      if (r.k === 'c' && !q.on) { q.on = true; q.t = D.def.hard ? 22 - D.def.hard * 2 : 1e9; sfx('shell'); burst(q.x, Y + 2, q.z, 14, D.c.light, 4, 4); if (r.items.every(o => o.on)) solve(r); return true; }
      if (r.k === 'b' && r.play == null && !(q.glow > 0.25)) {
        q.glow = 0.5; sfx('bell' + i);
        if (r.at && r.song[r.at - 1] === i && r.song[r.at] !== i) return true; // a second quick swing at a bell that was right is no mistake
        if (r.song[r.at] === i) { if (++r.at === r.song.length) solve(r); } else { r.at = 0; r.play = 0; r.wait = 1.4; sfx('wrong'); UI.toast('Not quite. Listen again!', 2000); if (r.foes.filter(e => !e.dead).length < 2) r.foes.push(minion(D.def.foes[0], r.x, r.z)); }
        return true;
      }
      if (r.k === 'b') return false;
    }
    return false;
  }
  function run(dt) {
    if (!D) return;
    for (const g of D.gates) { g.t = clamp(g.t + (g.open ? dt : -dt) * 1.6); g.m.position.y = Y - g.t * 6; }
    for (const x of D.exits) x.userData.veil.material.opacity = 0.35 + Math.sin(W.clock * 3) * 0.12;
    const i = roomAt(P.x, P.z, 1.3); if (i >= 0 && i !== D.room) { D.room = i; W.S.dun.room = Math.max(W.S.dun.room, i); }
    const r = D.rooms[D.room];
    if (!r.started && !P.dead && roomAt(P.x, P.z, r.k === 'x' ? 4.5 : 2) === r.i) { if (r.k === 'x') { if (!D.won) startBoss(r); } else start(r); }
    if (P.y < Y - 4.4 && !P.dead) { P.safe = 0; burst(P.x, Y - 4, P.z, 20, D.c.pit, 6, 8); W.hurt(1, P.x, P.z); if (!P.dead) { place(r); P.safe = 1.2; } }
    if (r.started && !r.done) {
      if (r.k === 'f' && r.foes.every(e => e.dead)) { if (r.wave < 2) { r.wave++; r.foes = []; crowd(r, 3 + Math.min(2, D.def.hard >> 1)); } else solve(r); }
      if (r.k === 'o') for (const q of r.items) if (!q.on && Math.hypot(P.x - q.x, P.z - q.z) < 1.4 && P.y < Y + 2.6) { q.on = true; sfx('shell'); burst(q.x, Y + 1.2, q.z, 14, '#ffd166', 5, 5); const left = r.items.filter(o => !o.on).length; if (left) UI.toast(`${left} star${left > 1 ? 's' : ''} to go`, 900); else solve(r); }
      if (r.k === 'c') for (const q of r.items) if (q.on && (q.t -= dt) <= 0) { q.on = false; sfx('wrong'); }
      if (r.k === 't') { for (const q of r.items) { const on = P.grounded && Math.abs(P.x - q.x) < 1.7 && Math.abs(P.z - q.z) < 1.7; if (on && !q.under) { q.on = D.def.hard < 3 ? true : !q.on; sfx('shell'); if (r.items.every(o => o.on)) solve(r); } q.under = on; } }
      if (r.k === 'b' && r.play != null && (r.wait -= dt) <= 0) { if (r.play >= r.song.length) { r.play = null; UI.toast('Your turn! Hit the bells in that order.', 2200); } else { r.items[r.song[r.play]].glow = 0.55; sfx('bell' + r.song[r.play]); r.play++; r.wait = 0.75; } }
    }
    for (const q of D.rooms) {
      if (q.k === 'c') for (const c of q.items) { c.gem.material.emissiveIntensity = lerp(c.gem.material.emissiveIntensity, c.on ? 1 : 0, 0.15); c.gem.rotation.y += dt * (c.on ? 3 : 0.6); }
      if (q.k === 't') for (const c of q.items) c.m.material.emissiveIntensity = lerp(c.m.material.emissiveIntensity, c.on ? 0.95 : 0, 0.2);
      if (q.k === 'b') for (const c of q.items) { c.glow = Math.max(0, c.glow - dt); c.bell.material.emissiveIntensity = 0.1 + c.glow * 1.8; c.bell.rotation.z = Math.sin(W.clock * 22) * c.glow * 0.5; }
      if (q.k === 'o') {
        for (const c of q.items) { c.m.visible = !c.on; c.m.rotation.y += dt * 2.5; c.m.position.y = Y + 1.2 + Math.sin(W.clock * 3 + c.x) * 0.15; }
        const b = q.beam, live = q.started && !q.done; b.bars.visible = live; if (live) { b.bars.rotation.y += dt * (0.75 + D.def.hard * 0.07); const a = -b.bars.rotation.y, dx = P.x - q.x, dz = P.z - q.z, along = dx * Math.cos(a) + dz * Math.sin(a), side = Math.abs(dz * Math.cos(a) - dx * Math.sin(a)); if (side < 0.55 && (b.n > 1 ? Math.abs(along) : along) < b.long && (b.n > 1 || along > 0) && P.y < Y + 0.75) W.hurt(1, q.x, q.z); }
      }
      if (q.k === 'r') for (const s of q.rows) { const span = q.h - 2, v = 0.2 + D.def.hard * 0.015, t = (W.clock * v + s.i * 0.37) % 1, x = q.x + (t < 0.5 ? t * 4 - 1 : 3 - t * 4) * span * (s.i % 2 ? 1 : -1); s.m.rotation.z -= (x - s.x) / 1.25; s.x = x; s.m.position.x = x; if (D.room === q.i && Math.hypot(P.x - x, P.z - s.z) < 1.65 && P.y < Y + 2.1) W.hurt(1, x, s.z); }
      if (q.k === 's') for (const s of q.rows) { const t = (W.clock * (0.42 + D.def.hard * 0.03) + s.i * 0.27) % 1, up = t > 0.56 ? 1 : 0; s.up = lerp(s.up || 0, up, 1 - Math.exp(-dt * 16)); s.m.position.y = Y - 1.2 + s.up * 1.5; s.base.material.color.set(t > 0.36 ? '#ff4a3d' : '#2a1a2a'); if (s.up > 0.6 && D.room === q.i && Math.abs(P.z - s.z) < 1.35 && P.y < Y + 1.1) W.hurt(1, P.x, s.z + (P.z > s.z ? -1 : 1)); }
    }
    hazards(dt);
  }
  function place(r) { const [dx, dz] = DIR[r.from]; Object.assign(P, { x: r.x + dx * (r.h - 3.4), z: r.z + dz * (r.h - (r.i ? 5 : 8.5)), y: Y, vx: 0, vy: 0, vz: 0, grounded: true, on: null, dead: 0, dodge: 0, swing: 0 }); P.yaw = Math.atan2(-dx, -dz); W.view.yaw = P.yaw + PI; W.view.pitch = 0.42; W.snap(); }
  function enter(id, back) {
    const def = DUNGEONS.find(d => d.id === id); if (!def) return false; if (D) clear();
    W.S.dun = back ? { boss: null, ...back } : { id, room: 0, done: 0, boss: null }; build(def); const saved = W.S.dun.boss;
    for (const r of D.rooms) if (r.i < W.S.dun.done) { r.done = r.started = true; gate(r.i, true, true); for (const q of r.items || []) q.on = true; }
    D.room = clamp(Math.min(W.S.dun.room, W.S.dun.done), 0, D.rooms.length - 2); place(D.rooms[D.room]);
    W.fade(); W.calm(); if (saved && W.S.dun.done >= D.rooms.length - 1) { D.room = D.rooms.length - 1; place(D.rooms[D.room]); startBoss(D.rooms[D.room], saved); }
    else if (!back) { UI.place(def.name); UI.toast(`${CHAPTERS[def.ch].name}, dungeon ${def.k + 1} of ${def.n < 15 ? 3 : 5}`, 3000); }
    return true;
  }
  function clear() {
    sweep(); for (const s of D.solids) solids.splice(solids.indexOf(s), 1); for (const s of D.spots) spots.splice(spots.indexOf(s), 1); movers.length = 0;
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dun) { bin(foes[i].m); foes.splice(i, 1); }
    bin(D.group); pit.floor = null; D = null; W.boss = null; UI.bossBar(null);
  }
  function leave() { const def = D.def; clear(); W.S.dun = null; W.outside(def); W.calm(); W.store(); }
  function respawn() { // after falling: back to the start of this room, with everything solved so far kept
    const r = D.rooms[D.room]; sweep(); W.S.dun.boss = null; W.boss = null; UI.bossBar(null);
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i].dun) { bin(foes[i].m); foes.splice(i, 1); }
    if (r.k === 'x' && !D.won) { r.started = false; gate(r.i - 1, true, true); D.room = r.i - 1; const q = D.rooms[r.i - 1], [dx, dz] = DIR[q.to]; place(q); P.x = q.x + dx * (q.h - 4); P.z = q.z + dz * (q.h - 4); P.yaw = Math.atan2(dx, dz); W.view.yaw = P.yaw + PI; }
    else { if (!r.done) { r.started = false; r.foes = []; for (const q of r.items || []) { q.on = false; q.glow = 0; } } place(r); }
    W.calm();
  }

  /* ================= bosses ================= */
  function sweep() { for (const l of [D.haz, D.discs, D.balls]) { for (const h of l) { if (h.m) bin(h.m); if (h.drop) bin(h.drop); } l.length = 0; } for (const b of D.beams) bin(b); D.beams.length = 0; for (const s of W.shots) s.t = 99; }
  function startBoss(r, saved) {
    r.started = true; gate(r.i - 1, false, !!saved); const def = D.def, hp = Math.round(def.hp * 1.6 * power(tier())), [dx, dz] = DIR[r.from];
    const e = W.spawn('boss', r.x, r.z, { id: def.id, def, hp: saved?.hp ?? hp, max: saved?.max ?? hp, r: def.r, dun: true, room: r, state: saved ? 'think' : 'enter', t: saved ? 2.5 : 3, count: 0, phase: 1, dmg: fierce(), yaw: Math.atan2(dx, dz), turnOf: 0 });
    if (saved) { e.x = saved.x; e.z = saved.z; e.phase = phaseOf(e); }
    W.boss = e; W.sound.mood = 'boss'; if (saved) return; sfx('roar'); for (const f of foes) if (f.dun && f !== e) f.dead = 0.25;
    P.vx = P.vz = 0; P.x = r.x + dx * (r.h - 9); P.z = r.z + dz * (r.h - 9); e.y = Y + 9;
    W.film({ x: r.x + dx * 11 + dz * 5, y: Y + 3.4, z: r.z + dz * 11 + dx * 5 }, { x: r.x, y: Y + 3, z: r.z }, 3.2, null, () => { UI.toast(e.def.n ? 'Red means danger is coming. Gold stars mean hit it now!' : 'Red shapes on the floor show where an attack will land. When you see gold stars, hit as hard as you can!', 5500); W.view.yaw = Math.atan2(dx, dz); });
    UI.place(def.boss);
  }
  const phaseOf = e => { const f = e.hp / e.max; return f > 0.66 ? 1 : f > 0.33 ? 2 : 3; };
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const shot = (e, a, speed = 11, y = 1) => W.shoot(v3(e.x + Math.sin(a) * (e.r + 0.4), Y + y, e.z + Math.cos(a) * (e.r + 0.4)), v3(Math.sin(a), 0, Math.cos(a)), false, e.def.colour, speed, e.dmg);
  const stay = e => { const l = e.room.h - 0.9 - e.r, x = clamp(e.x, e.room.x - l, e.room.x + l), z = clamp(e.z, e.room.z - l, e.room.z + l), hit = x !== e.x || z !== e.z; e.x = x; e.z = z; return hit; };
  const inRoom = (e, x, z) => [clamp(x, e.room.x - e.room.h + 1.6, e.room.x + e.room.h - 1.6), clamp(z, e.room.z - e.room.h + 1.6, e.room.z + e.room.h - 1.6)];
  const face = (e, k) => { e.yaw = W.turn(e.yaw, W.angTo(e, P), k); };
  const wave = (e, n, off = 0, speed = 9) => { for (let i = 0; i < n; i++) shot(e, off + i / n * PI * 2, speed); sfx('bolt'); };
  // Things that show red on the floor first, and hurt a moment later.
  function zone(o) {
    const c = o.colour || D.c.spike, flat = o.w ? new THREE.PlaneGeometry(o.w * 2, o.d * 2) : new THREE.CircleGeometry(o.r, 28), m = new THREE.Group();
    const disc = new THREE.Mesh(flat.rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.3, depthWrite: false })); m.add(disc); m.position.set(o.x, Y + 0.07 + D.haz.length * 0.002, o.z);
    const up = o.pool ? null : new THREE.Mesh(o.w ? new THREE.BoxGeometry(o.w * 2 - 0.2, 1.7, o.d * 2 - 0.2) : new THREE.ConeGeometry(o.r * 0.8, 4.4, 7), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, transparent: !!o.w, opacity: o.w ? 0.75 : 1 })); if (up) { up.visible = false; m.add(up); }
    if (o.fall) { o.drop = new THREE.Mesh(new THREE.IcosahedronGeometry(o.r * 0.5, 0), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.3, flatShading: true })); o.drop.visible = false; scene.add(o.drop); }
    scene.add(m); D.haz.push({ t: -(o.wait || 0), warn: 0.9, live: 0.35, dmg: fierce(), ...o, c, m, disc, up });
  }
  function hazards(dt) {
    for (const s of W.shots) if (s.home > 0 && !s.mine) { s.home -= dt; const p = s.m.position, v = s.v, sp = Math.hypot(v.x, v.z), a = W.turn(Math.atan2(v.x, v.z), Math.atan2(P.x - p.x, P.z - p.z), dt * 2.1); v.x = Math.sin(a) * sp; v.z = Math.cos(a) * sp; }
    for (let i = D.balls.length - 1; i >= 0; i--) {
      const b = D.balls[i], r = D.rooms.at(-1), l = r.h - 1.9; b.t -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      if (Math.abs(b.x - r.x) > l) { b.x = r.x + Math.sign(b.x - r.x) * l; b.vx *= -1; sfx('land'); } if (Math.abs(b.z - r.z) > l) { b.z = r.z + Math.sign(b.z - r.z) * l; b.vz *= -1; sfx('land'); }
      b.m.position.set(b.x, Y + 0.95, b.z); b.m.rotation.x += b.vz * dt; b.m.rotation.z -= b.vx * dt; b.m.scale.setScalar(clamp(b.t * 3)); if (b.t > 0.2 && Math.hypot(P.x - b.x, P.z - b.z) < 1.4 && P.y < Y + 1.5) W.hurt(b.e.dmg, b.x, b.z, { kind: 'disc', x: b.x, z: b.z }); if (b.t <= 0) { bin(b.m); D.balls.splice(i, 1); }
    }
    for (let i = D.haz.length - 1; i >= 0; i--) {
      const h = D.haz[i]; h.t += dt; h.m.visible = h.t > 0; if (h.t <= 0) continue; const hot = h.t > h.warn;
      if (!hot) { const k = h.t / h.warn; h.disc.material.opacity = 0.22 + k * 0.4 + Math.sin(h.t * 26) * 0.08; if (h.drop) { h.drop.visible = true; h.drop.position.set(h.x, Y + (1 - k) * 15 + 0.6, h.z); h.drop.rotation.x += dt * 5; } }
      else {
        if (!h.boom) { h.boom = true; if (h.up) h.up.visible = !h.fall; if (h.drop) { bin(h.drop); h.drop = null; } h.disc.material.color.set(h.c); h.disc.material.opacity = h.pool ? 0.75 : 0.5; if (!h.quiet) { sfx(h.pool ? 'land' : 'slam'); W.quake(0.25); } burst(h.x, Y + 0.4, h.z, h.w ? 4 : 12, h.c, 7, 6, 1.2); }
        const k = clamp((h.t - h.warn) / 0.08) * clamp((h.warn + h.live + 0.25 - h.t) / 0.25); if (h.up) h.up.position.y = h.w ? 0.85 * k - 0.85 * (1 - k) : 2.2 * k - 2.4 * (1 - k); if (h.pool) { h.disc.scale.setScalar(clamp((h.t - h.warn) * 4) * clamp((h.warn + h.live - h.t) * 2) || 0.01); }
        const inside = h.w ? Math.abs(P.x - h.x) < h.w && Math.abs(P.z - h.z) < h.d : Math.hypot(P.x - h.x, P.z - h.z) < h.r + 0.1;
        if (inside && h.dmg && h.t < h.warn + h.live) { if (h.pool === 'web') { if (P.grounded) P.slow = 0.25; } else if (h.pool ? P.grounded : P.y < Y + (h.w ? 1.5 : 2.6)) W.hurt(h.dmg, h.x, h.z); }
      }
      if (h.t > h.warn + h.live + 0.25) { bin(h.m); D.haz.splice(i, 1); }
    }
    for (let i = D.discs.length - 1; i >= 0; i--) { // things that fly out and come back
      const q = D.discs[i], k = (q.t += dt) / q.dur, r = Math.sin(k * PI) * q.far, x = q.e.x + Math.sin(q.a + k * q.curve) * r, z = q.e.z + Math.cos(q.a + k * q.curve) * r; q.m.position.set(x, Y + 0.95, z); q.m.rotation.y += dt * 16;
      if (Math.hypot(P.x - x, P.z - z) < 1.35 && P.y < Y + 1.5 && r > q.e.r) W.hurt(q.e.dmg, x, z, { kind: 'disc', x, z }); if (k >= 1) { bin(q.m); D.discs.splice(i, 1); }
    }
  }
  function lasers(e, n, thin) { while (D.beams.length < n) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 26).translate(0, 0, 13 + e.r * 0.6), new THREE.MeshBasicMaterial({ color: e.def.colour, transparent: true, opacity: 0.85 })); scene.add(m); D.beams.push(m); } D.beams.forEach((m, i) => { m.position.set(e.x, Y + 0.75, e.z); m.rotation.y = e.spinA + i / n * PI * 2; m.scale.set(thin, thin, 1); }); }
  const noLasers = () => { for (const m of D.beams) bin(m); D.beams.length = 0; };
  function rest(e, t = 2.2) { e.state = 'dizzy'; e.t = t; e.melee = false; e.vy = 0; }
  // wind: seconds of warning. begin and go run the attack; go returns true when it is finished.
  const MOVES = {
    leap: { wind: 0.6, begin(e, n) { e.jumps = n; hop(e); }, go(e, dt) {
      if (e.air) { e.x += e.vx * dt; e.z += e.vz * dt; stay(e); e.vy -= 30 * dt; e.y += e.vy * dt; if (e.y <= Y) { e.y = Y; e.air = false; e.melee = false; sfx('slam'); W.quake(0.6); W.shockwave(e.x, Y, e.z); burst(e.x, Y + 0.3, e.z, 24, e.def.colour, 10, 4, 1.3); e.jumps--; e.t = 0.5; } } else { face(e, dt * 8); if ((e.t -= dt) <= 0) { if (e.jumps <= 0) return true; hop(e); } } } },
    charge: { wind: 0.75, begin(e, n) { e.jumps = n; e.t = 1.5; e.melee = true; e.run = true; sfx('dodge'); }, go(e, dt) {
      if (e.run) { e.x += Math.sin(e.yaw) * 21 * dt; e.z += Math.cos(e.yaw) * 21 * dt; if (Math.random() < dt * 30) burst(e.x, Y + 0.3, e.z, 2, e.def.colour, 4, 2); if (stay(e) || (e.t -= dt) <= 0) { e.run = e.melee = false; W.quake(0.5); sfx('slam'); e.jumps--; e.t = 0.55; if (e.jumps <= 0) { rest(e, 2.4); return 'rest'; } } } else { face(e, dt * 10); if ((e.t -= dt) <= 0) { e.run = e.melee = true; e.t = 1.5; sfx('dodge'); } } } },
    fan: { wind: 0.55, begin(e, n) { e.jumps = n; e.t = 0; }, go(e, dt) { face(e, dt * 6); if ((e.t -= dt) <= 0) { if (e.jumps-- <= 0) return true; const k = 3 + e.phase; for (let i = 0; i < k; i++) shot(e, e.yaw + (i - (k - 1) / 2) * 0.23, 12.5); sfx('bolt'); e.t = 0.6; } } },
    nova: { wind: 0.7, begin(e, n) { e.jumps = n + 1; e.t = 0; }, go(e, dt) { if ((e.t -= dt) <= 0) { if (e.jumps-- <= 0) return true; wave(e, 12, e.jumps * 0.26); e.t = 0.75; } } },
    spiral: { wind: 0.6, begin(e) { e.t = 2.6; e.tick = 0; e.spinA = e.yaw; }, go(e, dt) { e.spinA += dt * (1.7 + e.phase * 0.25); if ((e.tick -= dt) <= 0) { e.tick = 0.17; for (let i = 0; i < 1 + e.phase; i++) shot(e, e.spinA + i / (1 + e.phase) * PI * 2, 8.5); if (Math.random() < 0.4) sfx('bolt'); } return (e.t -= dt) <= 0; } },
    rain: { wind: 0.5, begin(e, n) { for (let i = 0; i < 4 + n * 2; i++) { const near = i % 2 === 0, a = Math.random() * 7, d = Math.random() * 9; const q = { wait: i * 0.32, fall: true, r: 1.9, warn: 1, near, x: P.x, z: P.z }; if (!near) [q.x, q.z] = inRoom(e, P.x + Math.sin(a) * d, P.z + Math.cos(a) * d); zone({ ...q, colour: e.def.colour }); if (near) D.haz.at(-1).aim = true; } e.t = 1.6 + n * 0.6; }, go(e, dt) { for (const h of D.haz) if (h.aim && h.t > -0.05) { h.aim = false; [h.x, h.z] = inRoom(e, P.x + P.vx * 0.35, P.z + P.vz * 0.35); h.m.position.x = h.x; h.m.position.z = h.z; } return (e.t -= dt) <= 0; } },
    beam: { wind: 0.9, begin(e) { e.t = 3.4; e.spinA = e.yaw + 0.7; e.way = Math.random() < 0.5 ? 1 : -1; e.tick = 0.8; e.k = 1 + e.phase; }, go(e, dt) { const n = e.k; if (e.tick > 0) { e.tick -= dt; lasers(e, n, 0.15); if (e.tick <= 0) sfx('bolt'); return; } e.spinA += e.way * dt * 0.95; lasers(e, n, 1 + Math.sin(W.clock * 40) * 0.12); W.quake(0.06); const d = W.dist(e, P); for (let i = 0; i < n; i++) { const a = W.angTo(e, P) - e.spinA - i / n * PI * 2; if (Math.cos(a) > 0 && Math.abs(Math.sin(a)) * d < 0.62 && P.y < Y + 1) W.hurt(e.dmg, e.x, e.z, { kind: 'disc', x: e.x, z: e.z }); } if ((e.t -= dt) <= 0) { noLasers(); return true; } } },
    quake: { wind: 0.6, begin(e, n) { const h = e.room.h - 0.9, side = Math.random() < 0.5; for (let k = 0; k <= n; k++) for (let i = 0; i < 6; i++) if ((i + k) % 2) { const o = -h + (i + 0.5) * h / 3; zone({ x: e.room.x + (side ? o : 0), z: e.room.z + (side ? 0 : o), w: side ? h / 6 : h, d: side ? h : h / 6, wait: k * 1.5, warn: 1.15, quiet: i > 1, colour: e.def.colour }); } e.t = 1.5 * (n + 1); }, go: (e, dt) => (e.t -= dt) <= 0 },
    burrow: { wind: 0.5, begin(e, n) { e.jumps = n; e.sink = 0; e.t = 1.7; e.hidden = true; sfx('slam'); }, go(e, dt) {
      if (e.hidden) { e.sink = Math.min(1, e.sink + dt * 2.6); if (e.t > 0.65) { const a = W.angTo(e, P), v = Math.min(W.dist(e, P) * 4, 13); e.x += Math.sin(a) * v * dt; e.z += Math.cos(a) * v * dt; stay(e); burst(e.x, Y + 0.2, e.z, 1, D.c.b, 4, 4, 1.4); } else if (!e.mark) { e.mark = true; zone({ x: e.x, z: e.z, r: e.r + 0.7, warn: 0.62, colour: e.def.colour }); } if ((e.t -= dt) <= 0) { e.hidden = e.mark = false; e.t = 0.9; } }
      else { e.sink = Math.max(0, e.sink - dt * 6); if ((e.t -= dt) <= 0) { if (--e.jumps <= 0) return true; e.hidden = true; e.t = 1.7; } } } },
    blink: { wind: 0.4, begin(e, n) { e.jumps = n + 1; vanish(e); }, go(e, dt) { e.t -= dt; if (e.gone && e.t <= 0) { const a = Math.random() * 7; [e.x, e.z] = [P.x + Math.sin(a) * 4.6, P.z + Math.cos(a) * 4.6]; stay(e); e.gone = false; e.m.visible = true; e.yaw = W.angTo(e, P); e.t = 0.7; burst(e.x, Y + 2, e.z, 20, e.def.colour, 6, 5); sfx('flap'); slap(e, 0.62); } else if (!e.gone && e.t <= -0.3) { if (--e.jumps <= 0) return true; vanish(e); } } },
    swipe: { wind: 0.55, begin(e, n) { e.jumps = n; e.t = 0.6; slap(e, 0.55); }, go(e, dt) { if (e.t > 0.2) { e.x += Math.sin(e.yaw) * dt * 5; e.z += Math.cos(e.yaw) * dt * 5; stay(e); } if ((e.t -= dt) <= -0.3) { if (--e.jumps <= 0) return true; e.yaw = W.angTo(e, P); e.t = 0.6; slap(e, 0.55); } } },
    summon: { wind: 0.8, begin(e, n) { const alive = foes.filter(f => f.minion && !f.dead).length; for (let i = 0; i < Math.min(1 + n, 4 - alive); i++) { const a = Math.random() * 7, [x, z] = inRoom(e, e.x + Math.sin(a) * 6, e.z + Math.cos(a) * 6); minion(D.def.foes[i % D.def.foes.length], x, z, { minion: true, xp: 2 }); burst(x, Y + 1, z, 14, e.def.colour, 5, 5); } sfx('roar'); e.t = 0.7; }, go: (e, dt) => (e.t -= dt) <= 0 },
    goo: { wind: 0.6, begin(e, n) { const web = e.def.id === 'web'; for (let i = 0; i < 3 + n; i++) { const a = Math.random() * 7, d = i ? 2.5 + Math.random() * 6 : 0, [x, z] = inRoom(e, P.x + Math.sin(a) * d, P.z + Math.cos(a) * d); zone({ x, z, r: 2.3, warn: 0.95, live: 6, wait: i * 0.14, pool: web ? 'web' : 'hot', colour: web ? '#f4ecff' : e.def.colour }); } e.t = 0.9; }, go: (e, dt) => (e.t -= dt) <= 0 },
    boomerang: { wind: 0.6, begin(e, n) { for (let i = 0; i < n; i++) { const m = K.mesh([[G.cyl(1.05, 1.05, 0.24, 14), e.def.colour], ...[0, 1, 2, 3, 4, 5].map(j => [G.box(0.4, 0.26, 0.4), '#ffffff', [Math.sin(j * PI / 3) * 1.1, 0, Math.cos(j * PI / 3) * 1.1], [0, j * PI / 3, 0]])]); scene.add(m); D.discs.push({ e, m, t: 0, dur: 2.1, far: 15, a: e.yaw + (i - (n - 1) / 2) * 0.6 - 0.35, curve: 0.7 }); } sfx('swing'); e.t = 2.2; }, go(e, dt) { face(e, dt * 3); return (e.t -= dt) <= 0; } },
    march: { wind: 0.7, begin(e, n) { const k = 1 + n; for (let j = 0; j < k; j++) { const a = e.yaw + (j - (k - 1) / 2) * 0.42; for (let i = 0; i < 9; i++) { const d = e.r + 1.6 + i * 2.5, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d; if (Math.abs(x - e.room.x) < e.room.h - 1 && Math.abs(z - e.room.z) < e.room.h - 1) zone({ x, z, r: 1.45, wait: i * 0.1, warn: 0.8, quiet: j > 0 || i % 3 > 0 }); } } e.t = 1.5; }, go: (e, dt) => (e.t -= dt) <= 0 },
    pull: { wind: 0.7, begin(e) { e.t = 2.6; sfx('roar'); }, go(e, dt) { const a = W.angTo(P, e), d = W.dist(P, e); if (d > e.r + 1.4 && !P.dead) { P.x += Math.sin(a) * dt * 5.2; P.z += Math.cos(a) * dt * 5.2; } for (let i = 0; i < 2; i++) { const b = Math.random() * 7; burst(e.x + Math.sin(b) * 6, Y + 1 + Math.random() * 2, e.z + Math.cos(b) * 6, 1, e.def.colour, 1, 2, 1.3); } if ((e.t -= dt) <= 0) { wave(e, 16, 0, 11); return true; } } },
  };
  Object.assign(MOVES, {
    stomp: { wind: 0.6, begin(e, n) { e.jumps = n + 1; e.t = 0; }, go(e, dt) { // jumps on the spot; every landing sends out a ring to jump over
      if (e.air) { e.vy -= 34 * dt; e.y += e.vy * dt; if (e.y <= Y) { e.y = Y; e.air = false; sfx('slam'); W.quake(0.5); W.shockwave(e.x, Y, e.z); burst(e.x, Y + 0.3, e.z, 16, e.def.colour, 9, 3, 1.2); e.jumps--; e.t = 0.62; } } else { face(e, dt * 6); if ((e.t -= dt) <= 0) { if (e.jumps <= 0) return true; e.vy = 10; e.air = true; sfx('jump'); } } } },
    hunt: { wind: 0.65, begin(e, n) { e.jumps = n + 1; e.t = 0; }, go(e, dt) { // slow lights that follow you: hit them back or block them
      face(e, dt * 5); if ((e.t -= dt) <= 0) { if (e.jumps-- <= 0) return true; shot(e, e.yaw + (e.jumps - e.phase / 2) * 0.6, 6.5); W.shots.at(-1).home = 4.5; sfx('bolt'); e.t = 0.45; } } },
    bowl: { wind: 0.65, begin(e, n) { // heavy balls that bounce off the walls
      const k = 1 + n; for (let i = 0; i < k; i++) { const a = e.yaw + (i - (k - 1) / 2) * 0.55, m = K.mesh([[G.rock(0.95, 1), e.def.colour], [G.ring(0.96, 0.12, 18), '#ffffff']]); scene.add(m); D.balls.push({ m, e, x: e.x + Math.sin(a) * (e.r + 0.8), z: e.z + Math.cos(a) * (e.r + 0.8), vx: Math.sin(a) * 10.5, vz: Math.cos(a) * 10.5, t: 5.5 }); } sfx('slam'); e.t = 1.5; }, go: (e, dt) => (e.t -= dt) <= 0 },
  });
  function hop(e) { const d = Math.min(W.dist(e, P), 14), a = W.angTo(e, P); e.yaw = a; e.vx = Math.sin(a) * d; e.vz = Math.cos(a) * d; e.vy = 15; e.air = e.melee = true; sfx('jump'); }
  function vanish(e) { e.gone = true; e.t = 0.55; e.m.visible = false; burst(e.x, Y + 2, e.z, 24, e.def.colour, 6, 5); sfx('flap'); }
  function slap(e, warn) { const x = e.x + Math.sin(e.yaw) * (e.r + 1.9), z = e.z + Math.cos(e.yaw) * (e.r + 1.9); zone({ x, z, r: 2.7, warn, live: 0.05, pool: 'hit', quiet: false, dmg: 0 }); Object.assign(D.haz.at(-1), { swipe: e }); }
  function runSwipes(e) { for (const h of D.haz) if (h.swipe === e && h.t > h.warn) { h.swipe = null; e.swung = 0.3; W.quake(0.4); if (Math.hypot(P.x - h.x, P.z - h.z) < h.r + 0.2 && P.y < Y + 1.8) { e.melee = true; W.hurt(e.dmg, e.x, e.z, e); e.melee = false; } } }
  function choose(e) { // goes round its moves, with new ones joining as it gets weaker
    const known = e.def.moves.slice(0, Math.min(e.def.moves.length, 1 + e.phase + (e.def.moves.length > 4))); let k; do k = known[Math.floor(Math.random() * known.length)]; while (k === e.last && known.length > 1); if (e.next) { k = e.next; e.next = null; }
    e.last = k; e.move = k; e.state = 'wind'; e.t = MOVES[k].wind * (1.15 - e.phase * 0.12) + (e.def.n < 3 ? 0.15 : 0);
  }
  function runBoss(e, dt, d) {
    const u = e.m.userData, b = u.body, phase = phaseOf(e); UI.bossBar(clamp(e.hp / e.max), e.def.boss, e.def.title);
    if (phase > e.phase) { e.phase = phase; e.next = e.def.moves[Math.min(phase, e.def.moves.length - 1)]; sfx('roar'); W.quake(0.7); burst(e.x, Y + 3, e.z, 40, e.def.colour, 11, 9, 1.8); W.drop(e.x, Y + 2, e.z, 'heart'); W.drop(e.x, Y + 2, e.z, 'heart'); UI.toast(phase > 2 ? `${e.def.boss} is furious!` : `${e.def.boss} is getting angry!`, 2200); }
    if (e.state === 'enter') { e.y = Math.max(Y, e.y - dt * 14); if (e.y === Y && !e.landed) { e.landed = true; sfx('slam'); W.quake(0.8); burst(e.x, Y + 0.3, e.z, 30, e.def.colour, 11, 5, 1.5); } if (e.t <= 0) { e.state = 'think'; e.t = 0.9; } }
    else if (e.state === 'think') { face(e, dt * 4); if (d > 5.5 && !P.dead) { const v = 3 + e.phase * 0.5; e.x += Math.sin(e.yaw) * dt * v; e.z += Math.cos(e.yaw) * dt * v; stay(e); } if (e.t <= 0 && !P.dead) { if (++e.count > 3) { e.count = 0; rest(e); } else choose(e); } }
    else if (e.state === 'wind') { if (e.t > 0.2) face(e, dt * 9); if (e.t <= 0) { e.state = 'act'; MOVES[e.move].begin(e, e.phase); } }
    else if (e.state === 'act') { e.t += dt; const over = MOVES[e.move].go(e, dt); if (over && over !== 'rest' && e.state === 'act') { e.melee = false; e.state = 'think'; e.t = 1.25 - e.phase * 0.2; } }
    else if (e.state === 'dizzy') { e.y = Math.max(Y, e.y - dt * 20); if (Math.random() < dt * 10) burst(e.x, Y + 4.6, e.z, 1, '#ffe28a', 3, 2, 1.6); if (e.t <= 0) { e.state = 'think'; e.t = 0.5; e.count = 0; } }
    runSwipes(e); pose(e, dt, u, b);
  }
  function stun(e, t) { noLasers(); e.gone = e.hidden = e.mark = e.run = e.air = false; e.sink = 0; e.m.visible = true; for (const h of D.haz) h.swipe = null; rest(e, t); }
  function pose(e, dt, u, b) {
    const k = 1 - Math.exp(-dt * 10), to = (o, ax, v, q = k) => { o.rotation[ax] = lerp(o.rotation[ax], v, q); }, s = e.state, dizzy = s === 'dizzy', wind = s === 'wind', act = s === 'act', c = W.clock, walk = s === 'think' || e.run, a = e.move; e.swung = Math.max(0, (e.swung || 0) - dt);
    if (!e.flash) { if (wind) u.mat.emissive.set('#ff2a1a').multiplyScalar(0.3 + Math.sin(c * 30) * 0.18); else if (dizzy) u.mat.emissive.set('#ffd34d').multiplyScalar(0.18 + Math.sin(c * 8) * 0.08); }
    b.position.y = (dizzy ? u.float * 0.25 : u.float) + (u.float ? Math.sin(c * 2.6) * 0.22 : walk ? Math.abs(Math.sin(c * 7)) * 0.14 : 0) - (e.sink || 0) * 7.5;
    const sq = 1 + (wind ? -0.1 + Math.sin(c * 34) * 0.02 : e.air ? 0.1 : Math.sin(c * 3) * 0.025); b.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    to(b, 'z', dizzy ? Math.sin(c * 6) * 0.14 : walk && !u.float ? Math.sin(c * 7) * 0.05 : 0); to(b, 'x', dizzy ? 0.12 : e.run ? 0.3 : wind ? -0.14 : 0);
    if (act && a === 'spiral') b.rotation.y += dt * 9; else b.rotation.y = W.turn(b.rotation.y, 0, k);
    u.arms.forEach((g, i) => { const up = wind || (act && ['nova', 'rain', 'summon', 'quake', 'pull', 'march', 'hunt', 'bowl'].includes(a)); to(g, 'x', e.swung > 0 ? 0.7 : dizzy ? 0.7 : up ? -1.2 + Math.sin(c * 14 + i) * 0.1 : e.air ? -0.9 : Math.sin(c * 2.4 + i * 2) * 0.14 + (walk ? Math.sin(c * 7 + i * PI) * 0.25 : 0), e.swung > 0 ? 1 - Math.exp(-dt * 30) : k); });
    u.legs.forEach((g, i) => { const v = walk ? Math.sin(c * (e.run ? 22 : 12) + i * 1.9) : dizzy ? Math.sin(c * 15 + i) * 0.5 : 0; to(g, 'x', v * 0.3, 0.6); to(g, 'z', v * 0.1, 0.6); });
    u.wings.forEach((g, i) => { const w = i ? 1 : -1; if (u.ears) { to(g, 'x', dizzy ? 1 : e.air ? -0.7 : Math.sin(c * 3 + i) * 0.1); to(g, 'z', dizzy ? -w * 0.7 : 0); } else g.rotation.z = w * (dizzy ? -0.7 : Math.sin(c * (e.run ? 16 : 7)) * 0.45); });
    u.tails.forEach((g, i) => { g.rotation.y = Math.sin(c * 3 + i) * 0.25; }); u.spin.forEach((g, i) => { const v = (act ? 5 : 1) * (dizzy ? 0.15 : 1) * dt * (i === 0 ? 1.2 : i === 1 ? 0.35 : 1.6); if (g.userData.axis) g.rotation.y += v; else g.rotation.z -= v; });
    if (u.jaw) { const o = wind || act ? 1.35 + Math.sin(c * 26) * 0.08 : dizzy ? 1.15 : 1 + Math.sin(c * 2) * 0.05; u.jaw.scale.y = lerp(u.jaw.scale.y, o, k); }
  }
  function bossDown(e) {
    const def = D.def, r = D.rooms.at(-1), done = W.S.beat.includes(def.id), first = !done || !W.S.won.includes(def.id); D.won = r.done = true; W.boss = null; W.S.dun.boss = null; W.S.dun.won = true; UI.bossBar(null); sweep(); W.sound.mood = 'dungeon'; e.dead = 1.3; W.quake(1); sfx('roar');
    for (const f of foes) if (f.minion) f.dead = 0.25;
    for (let i = 0; i < 7; i++) setTimeout(() => burst(e.x + (Math.random() - 0.5) * 5, Y + 1 + Math.random() * 4, e.z + (Math.random() - 0.5) * 5, 26, i % 2 ? def.colour : '#ffe28a', 10, 9, 1.7), i * 140);
    const n = first ? 15 + def.hard * 8 : 6 + def.hard * 3; for (let i = 0; i < Math.min(n, 14); i++) W.drop(e.x, Y + 2, e.z, 'shell'); W.S.coins += Math.max(0, n - 14);
    if (!done) W.S.beat.push(def.id); if (!W.S.won.includes(def.id)) W.S.won.push(def.id); const x = B.doorway('#ffd166', D.c.wall), [dx, dz] = DIR[r.from]; add(x, r.x - dx * (r.h - 3), r.z - dz * (r.h - 3), Y, Math.atan2(dx, dz)); D.exits.push(x); burst(x.position.x, Y + 2, x.position.z, 40, '#ffd166', 7, 8, 1.4);
    D.out = { x: r.x - dx * (r.h - 4.4), z: r.z - dz * (r.h - 4.4) }; spot({ ...D.out, r: 3, label: () => 'Leave with your treasure', act: () => leave() });
    W.won(def, first);
  }
  return {
    get on() { return !!D; }, get now() { return D; }, enter, leave, clear: () => D && clear(), run, hitAt, respawn, runBoss, bossDown, stun, MOVES, Y,
    save() { if (!D) return; const e = W.boss; W.S.dun.boss = e && !e.dead ? { x: +e.x.toFixed(1), z: +e.z.toFixed(1), hp: e.hp, max: e.max } : null; },
    goal() { if (D.won) return { ...D.out, y: Y + 4, name: 'Way out' }; const r = D.rooms[D.room]; if (!r.done || !r.to) return null; const [dx, dz] = DIR[r.to]; return { x: r.x + dx * r.h, z: r.z + dz * r.h, y: Y + 4, name: D.rooms[r.i + 1].k === 'x' ? 'Boss' : 'Next room' }; },
    quest() { const list = D.rooms.map(r => [r.k === 'x' ? `Defeat ${D.def.boss}` : TASK[r.k], r.done]); return [D.def.name, list.filter((q, i) => i >= D.room - 1 && i <= D.room + 1 || i === list.length - 1)]; },
  };
}
