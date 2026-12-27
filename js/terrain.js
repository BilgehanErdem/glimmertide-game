// The island: its shape, ground colours, sea and sky.
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const fbm = (x, y) => noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.13;

// North is -z, so the harbour is on the south coast.
export const PLACE = {
  village: { x: 0, z: 100, name: 'Pebble Harbour' },
  light: { x: 0, z: 0, name: 'The Lighthouse' },
  wood: { x: -92, z: 4, name: 'Whispering Wood' },
  ruins: { x: 92, z: 4, name: 'Sun Ruins' },
  peak: { x: 0, z: -98, name: 'Frostpeak' },
};
// Far islands, one for each later chapter. They are out of swimming range, so you need a ride.
const ring = (x, z, at = [-90, 30, 150]) => at.map(a => ({ x: x + Math.cos(a * Math.PI / 180) * 58, z: z + Math.sin(a * Math.PI / 180) * 58 })); // where the three dungeon doors stand
export const ISLES = [
  { id: 'ember', name: 'Ember Isle', x: 400, z: 260, r: 92, s: 1, bump: 5, a: '#6b4a44', b: '#52393a', sand: '#7a6a66', rock: '#3d3036', top: '#ff7a3c', line: 38 },
  { id: 'gloom', name: 'Gloomcap Isle', x: -400, z: 250, r: 90, s: 2.2, bump: 9, a: '#4d7a5e', b: '#5b5a86', sand: '#8c86a8', rock: '#4a4564', top: '#7d6fb0', line: 60 },
  { id: 'frost', name: 'Frostbell Isle', x: -390, z: -300, r: 90, s: 3.7, bump: 10, a: '#eef6fb', b: '#cfe4f2', sand: '#b9d3e4', rock: '#7f9bb8', top: '#ffffff', line: 14 },
  { id: 'star', name: 'Starfall Isle', x: 390, z: -310, r: 92, s: 5.1, bump: 7, a: '#7a6bd0', b: '#9a7fe0', sand: '#ffd9ec', rock: '#4b3f8f', top: '#ffc6e6', line: 13 },
  { id: 'coral', name: 'Coral Isle', x: 0, z: 480, r: 92, s: 0.6, bump: 5, a: '#f4c9a0', b: '#ff9f9a', sand: '#ffeccc', rock: '#c46f8a', top: '#ffd9ec', line: 60 },
  { id: 'candy', name: 'Candy Isle', x: 760, z: -20, r: 92, s: 2.9, bump: 7, a: '#ffc2e0', b: '#c2f0dc', sand: '#fff2d9', rock: '#9a5a3a', top: '#ffffff', line: 60 },
  { id: 'sand', name: 'Sunscorch Isle', x: -760, z: -20, r: 94, s: 4.3, bump: 9, a: '#ecc07a', b: '#dca45c', sand: '#f9e2b0', rock: '#b5763f', top: '#f9e2b0', line: 60 },
  { id: 'gear', name: 'Gearworks Isle', x: 0, z: -520, r: 92, s: 1.7, bump: 5, a: '#8f9f8a', b: '#a98d5f', sand: '#c4bda8', rock: '#6b5a48', top: '#c9a052', line: 60 },
  { id: 'spire', name: 'Dragonspire Isle', x: 0, z: -860, r: 94, s: 3.3, bump: 9, a: '#565a70', b: '#68527c', sand: '#8a869a', rock: '#2b2836', top: '#8f5fc4', line: 26 },
].map((q, i) => ({ ...q, doors: i < 4 ? ring(q.x, q.z) : ring(q.x, q.z, [-90, -18, 54, 126, 198]), camp: { x: q.x, z: q.z + 62 } }));
const ISPAN = 230, IN = 104, ICELL = ISPAN / IN;
const away = (p, x, z) => Math.hypot(x - p.x, z - p.z);

const ROADS = [
  [PLACE.village, PLACE.light], [PLACE.light, PLACE.wood], [PLACE.light, PLACE.ruins], [PLACE.light, { x: 0, z: -72 }],
];
export function roadDist(x, z) {
  let best = 1e9;
  const wx = x + Math.sin(z * 0.09) * 4 * smooth(6, 30, Math.abs(z)) , wz = z + Math.sin(x * 0.08) * 4 * smooth(6, 30, Math.abs(x));
  for (const [a, b] of ROADS) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const px = Math.abs(dx) < 1 ? wx : x, pz = Math.abs(dx) < 1 ? z : wz;
    const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(px - a.x - dx * t, pz - a.z - dz * t));
  }
  return best;
}

function shape(x, z) {
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  const edge = 140 + 9 * Math.sin(a * 3 + 1) + 6 * Math.sin(a * 5 + 2.4) + 5 * Math.sin(a * 9);
  const land = smooth(edge + 16, edge - 20, d);
  let h = -8 + land * 11.2 + land * (fbm(x * 0.022 + 9, z * 0.022 + 4) - 0.45) * 9;
  const flat = (p, y, inner, outer) => { h = lerp(h, y, smooth(outer, inner, away(p, x, z)) * smooth(0.55, 0.9, land)); };
  flat(PLACE.village, 2.6, 22, 42);
  flat(PLACE.wood, 4.2, 20, 44);
  flat(PLACE.ruins, 5.2, 24, 42);
  flat(PLACE.peak, 5, 30, 44);
  flat(PLACE.light, 15, 31, 62);
  h += 30 * smooth(20, 9, away(PLACE.peak, x, z));
  return h;
}

function isleShape(q, x, z) {
  const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  const edge = q.r + 6 * Math.sin(a * 3 + q.s) + 4 * Math.sin(a * 7 + q.s * 2), land = smooth(edge + 12, edge - 14, d);
  let h = -8 + land * 11.6 + land * (fbm(x * 0.03 + q.s, z * 0.03) - 0.45) * q.bump;
  if (q.id === 'ember') h += 36 * smooth(44, 11, d) - 20 * smooth(11, 4, d);
  if (q.id === 'gloom') h += land * 7 * smooth(30, 8, d);
  if (q.id === 'frost') h += land * 26 * smooth(0.5, 0.85, noise(x * 0.05 + 7, z * 0.05)) * smooth(48, 24, d);
  if (q.id === 'star') h += land * (5 * smooth(46, 42, d) + 5 * smooth(30, 26, d) + 6 * smooth(15, 11, d));
  if (q.id === 'spire') h += land * 30 * smooth(0.62, 0.9, noise(x * 0.07 + 3, z * 0.07)) * smooth(26, 32, d) * smooth(54, 46, d);
  if (q.id === 'sand') h += land * 6 * Math.max(0, Math.sin(d * 0.2 + noise(x * 0.04, z * 0.04) * 6)) * smooth(26, 34, d);
  if ('coral candy sand gear spire'.includes(q.id)) h = lerp(h, 5, smooth(24, 14, d));
  for (const p of [...q.doors, q.camp]) h = lerp(h, 4.2, smooth(20, 10, away(p, x, z)));
  return h;
}

export const SIZE = 420, N = 230, CELL = SIZE / N;
const grid = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) grid[j * (N + 1) + i] = shape(i * CELL - SIZE / 2, j * CELL - SIZE / 2);

for (const q of ISLES) {
  q.x0 = q.x - ISPAN / 2; q.z0 = q.z - ISPAN / 2; q.grid = new Float32Array((IN + 1) ** 2);
  for (let j = 0; j <= IN; j++) for (let i = 0; i <= IN; i++) q.grid[j * (IN + 1) + i] = isleShape(q, q.x0 + i * ICELL, q.z0 + j * ICELL);
}
export const isleAt = (x, z) => ISLES.find(q => Math.abs(x - q.x) < ISPAN / 2 && Math.abs(z - q.z) < ISPAN / 2);
function read(grid, n, u, v) {
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, k = j * (n + 1) + i;
  const a = grid[k], d = grid[k + 1], b = grid[k + n + 1], c = grid[k + n + 2];
  return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}
export const UNDER = 1500, pit = { floor: null }; // dungeons are far to the east; the one you are in says how high its floor is

// Height of the drawn mesh (same triangles), so feet always meet the ground.
export function ground(x, z) {
  if (x > UNDER) return pit.floor ? pit.floor(x, z) : -30;
  if (Math.abs(x) > SIZE / 2 || Math.abs(z) > SIZE / 2) { const q = isleAt(x, z); return q ? read(q.grid, IN, clamp((x - q.x0) / ICELL, 0, IN - 0.001), clamp((z - q.z0) / ICELL, 0, IN - 0.001)) : -8; }
  const u = clamp((x + SIZE / 2) / CELL, 0, N - 0.001), v = clamp((z + SIZE / 2) / CELL, 0, N - 0.001);
  return read(grid, N, u, v);
}
export function slope(x, z) {
  if (x > UNDER) return { gx: 0, gz: 0, s: 0 };
  const e = 0.9, gx = (ground(x + e, z) - ground(x - e, z)) / (2 * e), gz = (ground(x, z + e) - ground(x, z - e)) / (2 * e);
  return { gx, gz, s: Math.hypot(gx, gz) };
}

const C = Object.fromEntries(Object.entries({
  sand: '#f3dca2', wet: '#d9b87c', grass: '#8cc152', grass2: '#6faa4b', moss: '#3f8a5c', moss2: '#2f7355',
  dune: '#e9bd78', dune2: '#d9a35f', rock: '#7f7b88', rock2: '#686577', snow: '#f4f8fb', road: '#e8cb92', deep: '#2b7d84',
}).map(([k, v]) => [k, new THREE.Color(v)]));

export function tint(x, z, h, s, out = new THREE.Color(), j = noise(x * 1.7, z * 1.7)) {
  const n = noise(x * 0.12, z * 0.12), q = (Math.abs(x) > SIZE / 2 || Math.abs(z) > SIZE / 2) && isleAt(x, z);
  if (q) return isleTint(q, x, z, h, s, out, j, n);
  out.copy(C.grass).lerp(C.grass2, n);
  out.lerp(j > 0.5 ? C.moss : C.moss2, smooth(58, 34, away(PLACE.wood, x, z) + n * 10));
  out.lerp(n > 0.5 ? C.dune : C.dune2, smooth(48, 32, away(PLACE.ruins, x, z) + n * 8));
  out.lerp(C.snow, smooth(52, 36, away(PLACE.peak, x, z) + n * 10));
  if (s > 0.85) out.lerp(j > 0.5 ? C.rock : C.rock2, smooth(0.85, 1.3, s));
  if (h > 30) out.lerp(C.snow, smooth(30, 33, h));
  const road = roadDist(x, z);
  if (road < 3.4 && h > 1) out.lerp(C.road, smooth(3.2, 1.7, road + n * 0.8) * 0.9);
  out.lerp(C.sand, smooth(2.1, 1.2, h + n * 0.5));
  out.lerp(C.wet, smooth(0.4, -0.3, h));
  out.lerp(C.deep, smooth(-0.5, -4, h));
  return out.multiplyScalar(0.94 + j * 0.1);
}

function isleTint(q, x, z, h, s, out, j, n) {
  const c = q.c ||= Object.fromEntries(['a', 'b', 'sand', 'rock', 'top'].map(k => [k, new THREE.Color(q[k])])), d = away(q, x, z);
  out.copy(c.a).lerp(c.b, smooth(0.35, 0.65, n));
  if (s > 0.8) out.lerp(c.rock, smooth(0.8, 1.2, s));
  if (h > q.line - 2) out.lerp(c.top, smooth(q.line - 2, q.line + 2, h + n * 2));
  if (q.id === 'ember') { if (d < 10) out.set('#ff6a2c'); else { const v = Math.abs(Math.sin(Math.atan2(z - q.z, x - q.x) * 4 + Math.sin(d * 0.22) * 1.3)); if (d < 40 && v < 0.16) out.set(j > 0.5 ? '#ff8a3c' : '#ff5a2a'); } }
  out.lerp(c.sand, smooth(2.4, 1.3, h + n * 0.5)); out.lerp(C.deep, smooth(0, -4, h));
  return out.multiplyScalar(0.94 + j * 0.1);
}

export function makeTerrain() { return group(patch(SIZE, N, 0, 0, grid), ...ISLES.map(q => (q.land = patch(ISPAN, IN, q.x, q.z, q.grid)))); }
const group = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; };
function patch(SIZE, N, cx, cz, grid) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, grid[i]);
  const flat = geo.toNonIndexed(), q = flat.attributes.position, col = new Float32Array(q.count * 3), c = new THREE.Color();
  for (let i = 0; i < q.count; i += 3) {
    const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3;
    const h = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3;
    const s = slope(x, z).s, j = noise(x * 1.7, z * 1.7); // colour blends smoothly, with a slight shift per facet
    for (let k = 0; k < 3; k++) tint(q.getX(i + k), q.getZ(i + k), h * 0.3 + q.getY(i + k) * 0.7, s, c, j).toArray(col, (i + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  flat.computeVertexNormals();
  const mesh = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

export const sky = {
  top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() },
  sun: { value: new THREE.Vector3(-0.62, 0.42, 0.5).normalize() }, time: { value: 0 },
};

export function makeSea() {
  const data = new Float32Array(256 * 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) data[j * 256 + i] = ground((i + 0.5) / 256 * SIZE - SIZE / 2, (j + 0.5) / 256 * SIZE - SIZE / 2);
  // 8-bit depth map: linear filtering of float textures is not available on every phone.
  const bytes = new Uint8Array(256 * 256 * 4);
  data.forEach((h, i) => { bytes[i * 4] = clamp((h + 8) / 10) * 255; bytes[i * 4 + 3] = 255; });
  const tex = new THREE.DataTexture(bytes, 256, 256);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { map: { value: tex }, time: sky.time, low: sky.low, glow: sky.glow, sun: sky.sun, size: { value: SIZE }, isles: { value: ISLES.map(q => new THREE.Vector3(q.x, q.z, q.r)) } },
    vertexShader: `varying vec3 w; uniform float time;
      void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `varying vec3 w; uniform sampler2D map; uniform float time,size; uniform vec3 low,glow,sun; uniform vec3 isles[${ISLES.length}];
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){
        vec2 uv=w.xz/size+.5; float inside=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float depth=mix(8.,8.-texture2D(map,uv).r*10.,inside);
        for(int i=0;i<${ISLES.length};i++) depth=min(depth,max(.9,(length(w.xz-isles[i].xy)-isles[i].z)*.28));
        float a=n(w.xz*.35+time*.35), b=n(w.xz*.8-time*.5);
        vec3 c=mix(vec3(.10,.62,.60),vec3(.015,.21,.30),smoothstep(.2,6.5,depth+a));
        vec3 v=normalize(cameraPosition-w); vec3 nn=normalize(vec3(a-.5,3.2,b-.5));
        float fr=pow(1.-max(dot(v,nn),0.),4.); c=mix(c,low,fr*.65);
        c+=glow*pow(max(dot(reflect(-v,nn),sun),0.),90.)*1.4;
        c+=vec3(.5,.6,.55)*smoothstep(.79,.84,a*.55+b*.45)*.55;
        float band=sin(depth*5.+time*1.6+a*3.);
        float foam=smoothstep(.95,.05,depth)*step(.1,band+b*.7-depth*.9)+smoothstep(.22,.05,depth);
        c=mix(c,vec3(1.,.97,.9),clamp(foam,0.,1.)*.85);
        float d=length(cameraPosition-w); c=mix(c,low,smoothstep(140.,520.,d));
        gl_FragColor=vec4(c,mix(.78,.97,smoothstep(0.,2.5,depth)));
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat);
  return sea;
}

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...sky },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 top,low,glow,sun; uniform float time;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(low,top,smoothstep(0.,.55,y));
        float s=max(dot(v,sun),0.); c+=glow*(pow(s,10.)*.28+smoothstep(.9965,.998,s)*.9);
        if(v.y>.02){ vec2 p=v.xz/(v.y+.18)*1.6+time*.008; float k=n(p)*.6+n(p*2.3)*.4;
          c=mix(c,mix(low,vec3(1.),.45),smoothstep(.56,.62,k)*.55*smoothstep(.02,.2,v.y)); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// Small top-down picture of the island for the map.
export function drawMap(size = 420, cx = 0, cz = 0, span = SIZE) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), img = g.createImageData(size, size), c = new THREE.Color();
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = cx + i / size * span - span / 2, z = cz + j / size * span - span / 2, h = ground(x, z), k = (j * size + i) * 4;
    if (h < 0) c.set(h > -1.2 ? '#7fd0c4' : '#2f8f97'); else {
      tint(x, z, h, slope(x, z).s, c);
      c.multiplyScalar(clamp(1 + (ground(x - 2, z - 2) - h) * -0.16, 0.6, 1.3));
    }
    const [r, gg, b] = [c.r, c.g, c.b].map(v => clamp(v < 0.0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
    img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
export const isleMaps = () => ISLES.map(q => ({ q, span: ISPAN, cv: drawMap(170, q.x, q.z, ISPAN) }));
