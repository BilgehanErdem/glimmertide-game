// Everything to do outside the main story: far islands, flying, sailing, ball, cannons, music stones, fishing and the sky race.
import * as THREE from 'three';
import { clamp, lerp, rng, noise, ground, slope, ISLES, PLACE } from './terrain.js';
import * as K from './models.js';
import * as B from './bosses.js';
import { CHAPTERS, DUNGEONS, BOATS, RIDE_LV, RIDES, rideOf, power, SHOP_OUTFITS } from './data.js';

const { PI } = Math, SEA = -0.25;
// Where things stand on Pebble Island. The world keeps trees away from these.
export const SITES = { doors: [{ x: 25, z: 90 }, { x: 73, z: 77 }, { x: -67, z: -33 }], cannons: [{ x: -10, z: 84, to: { x: 0, z: 24 } }, { x: -21, z: 21, to: { x: 0, z: 104 } }, { x: 27, z: 16, to: { x: 66, z: 6 } }], goal: { x: 25, z: 4 }, ball: { x: 14, z: 5 }, race: { x: 11, z: 27 } };
export const busySites = [...SITES.doors.map(d => ({ ...d, r: 4 })), ...SITES.cannons.map(d => ({ ...d, r: 2.5 })), { ...SITES.goal, r: 4 }];
export const doorOf = d => (d.ch ? ISLES[d.ch - 1].doors[d.k] : SITES.doors[d.k]);
const near = (a, x, z) => Math.hypot(a.x - x, a.z - z);

export function makeFun(W) {
  const { P, scene, foes, solids, spots, burst, sfx, UI, put, solid, scatter, person, keys } = W, bits = {};

  /* ---------- islands: plants, doors, campfires, islanders ---------- */
  const PLANTS = { ember: [['cinder', 5, 0.35], ['ember', 4, 1]], gloom: [['cap', 7, 0.55], ['capling', 3, 0]], frost: [['icicle', 5, 0.7], ['pine', 4, 0.4]], star: [['starry', 5, 0.35], ['gem', 5, 0.6]], coral: [['coral', 6, 0.6], ['shellrock', 5, 0.9]], candy: [['lollytree', 6, 0.35], ['cane', 6, 0.4], ['gum', 5, 0.9]], sand: [['spiny', 6, 0.5], ['ruin', 9, 0.8]], gear: [['cog', 7, 0.9], ['pipe', 7, 0.6]], spire: [['claw', 6, 0.9], ['fang', 5, 0.8]] }, LOW = { ember: 1.2, shellrock: 1.1, gum: 0.9, fang: 1.1 };
  const wild = []; // creatures that live outdoors and come back after a while
  for (const [n, q] of ISLES.entries()) {
    const rand = rng(70 + n), lists = {}, taken = [], keep = [...q.doors.map(d => ({ ...d, r: 8 })), { ...q.camp, r: 9 }];
    for (let i = 0; i < 900; i++) {
      const x = q.x + (rand() - 0.5) * 190, z = q.z + (rand() - 0.5) * 190, h = ground(x, z), list = PLANTS[q.id], [kind, gap, r] = list[rand() < 0.6 ? 0 : 1 + Math.floor(rand() * (list.length - 1))];
      if (h < 1.6 || slope(x, z).s > 0.8 || keep.some(k => near(k, x, z) < k.r) || taken.some(t => near(t, x, z) < gap) || near(q, x, z) < (n > 3 ? 20 : q.id === 'ember' ? 34 : 0)) continue;
      const s = 0.8 + rand() * 0.6; taken.push({ x, z }); (lists[kind] ||= []).push({ x, z, s }); if (r) solid({ x, z, r: r * s, top: h + (LOW[kind] ? LOW[kind] * s : 9) });
    }
    for (const [k, list] of Object.entries(lists)) scatter(k === 'pine' ? K.PLANT.pine() : B.PROP[k](), K.flat, list);
    if (n > 3) { const { m, r } = B.landmark(q.id); put(m, q.x, q.z, 0, ground(q.x, q.z)); if (q.id === 'sand') solid({ x: q.x, z: q.z, w: 14, d: 14, top: 60 }); else solid({ x: q.x, z: q.z, r, top: 60 }); q.mark = m; }
    const dn = DUNGEONS.filter(d => d.ch === n + 1), kinds = [...new Set(dn.flatMap(d => d.foes))].slice(0, 4);
    for (let i = 0, t = 0; i < 9 && t < 200; t++) { const x = q.x + (rand() - 0.5) * 150, z = q.z + (rand() - 0.5) * 150; if (ground(x, z) < 2 || slope(x, z).s > 0.5 || keep.some(k => near(k, x, z) < k.r + 6)) continue; wild.push({ kind: kinds[i++ % kinds.length], x, z, lv: dn[0].need }); }
  }
  bits.wild = wild;
  for (const d of DUNGEONS) {
    const p = doorOf(d), home = d.ch ? ISLES[d.ch - 1] : { x: 0, z: 0 }, a = d.ch ? W.angTo(home, p) : W.angTo(p, d.n ? home : PLACE.village), m = put(B.doorway(d.colour), p.x, p.z, a);
    const sign = K.signBoard(d.name); sign.scale.setScalar(0.92); sign.position.set(0, 6.75, 0.2); m.add(sign); p.m = m;
    for (const s of [-1, 1]) solid({ x: p.x + Math.cos(a) * 2.1 * s, z: p.z - Math.sin(a) * 2.1 * s, r: 0.85, top: ground(p.x, p.z) + 4.3 });
    solid({ x: p.x - Math.sin(a) * 1, z: p.z - Math.cos(a) * 1, r: 1.1, top: ground(p.x, p.z) + 5 });
    p.a = a; p.front = { x: p.x + Math.sin(a) * 3.4, z: p.z + Math.cos(a) * 3.4 };
    spots.push({ ...p.front, r: 3, on: () => W.S.stage > 0, label: () => (W.S.lv < d.need ? `${d.name}: level ${d.need} needed` : `Enter ${d.name}${W.S.beat.includes(d.id) ? ' again' : ''}`), act: () => {
      if (W.S.lv < d.need) { sfx('wrong'); return UI.toast(`This door opens at level ${d.need}. You are level ${W.S.lv}. ${W.next()}`, 4000); }
      sfx('shard'); W.fade(); W.dungeons.enter(d.id); W.store();
    } });
  }
  const LOCALS = [['cole', 'Cole the Smith', { coat: '#6b3a30', trim: '#ffb13d', hair: '#2b1f1c', beard: '#3a2a24', skin: '#9c6644' }, 'Welcome to Ember Isle! The mountain woke up angry. Something down there has been stoking it.', 'You put the fires to sleep! I can finally cook without the pan melting.'],
    ['moth', 'Granny Moth', { coat: '#5a4a8a', trim: '#c79bff', hair: '#e9e4ff', bun: true, skin: '#f7cfa8' }, 'Mind the mushrooms, dear. Things bump at night here, and lately they bump in the daytime too.', 'So quiet now. I almost miss the bumping. Almost.'],
    ['nils', 'Nils', { coat: '#3f7fc4', trim: '#ffffff', hair: '#e2b45a', hat: 'cap', skin: '#f2bf94' }, 'Brrr. Winter came to Frostbell Isle and forgot to leave. The Queen in the Frozen Palace likes it that way.', 'I saw a flower this morning! A real one! Thank you.'],
    ['stella', 'Stella', { coat: '#7a4fc4', trim: '#ffd166', hair: '#ff9fd8', bun: true, skin: '#c98f68' }, 'You made it to Starfall Isle! Our stars keep going missing. Something very big and very hungry is eating them.', 'Look up. Every star is back where it belongs, and one of them is named after you.'],
    ['marina', 'Marina', { coat: '#2f9fa8', trim: '#ffd1c4', hair: '#d8597a', bun: true, skin: '#e0a377' }, 'Welcome to Coral Isle! The reef is lovely, but something under it keeps stealing our boats and our sandwiches.', 'The water is calm and nobody stung me today. You are my favourite person.'],
    ['toffee', 'Uncle Toffee', { coat: '#ff8fc4', trim: '#ffffff', hair: '#ffffff', beard: '#ffffff', hat: 'cap', skin: '#f7cfa8' }, 'This is Candy Isle, and the sweets have started biting back! Please do not lick the houses.', 'Peace at last. Have a gumdrop. This one does not have eyes.'],
    ['nadia', 'Nadia the Digger', { coat: '#e0b45c', trim: '#2f6fc4', hair: '#231a1c', hat: 'straw', skin: '#9c6644' }, 'Mind your step on Sunscorch Isle. I dug up one tomb and now five of them are awake.', 'All quiet under the sand. I will put my shovel away. Probably.'],
    ['cogsworth', 'Tilly Sprocket', { coat: '#6b5a48', trim: '#ffb34a', hair: '#a8562f', bun: true, skin: '#ffdcc2' }, 'I only left the machines running for one minute! Now they run Gearworks Isle and I live in this tent.', 'Every switch is off. I promise to read the manual next time.'],
    ['ash', 'Ash the Watcher', { coat: '#46336e', trim: '#d9a2ff', hair: '#e9e4dc', skin: '#6b4230' }, 'So you reached Dragonspire Isle. Nobody comes here for the weather. The last dragon sleeps under that tower, and she is waking up.', 'I have watched this tower for thirty years, and tonight I am going to bed early. Thank you, hero.']];
  ISLES.forEach((q, n) => { const [id, name, look, hi, bye] = LOCALS[n], three = DUNGEONS.filter(d => d.ch === n + 1);
    person(id, name, look, q.camp.x + 5, q.camp.z - 3, who => { const left = three.filter(d => !W.S.beat.includes(d.id)); UI.say(who, left.length ? [left.length === three.length ? hi : `${three.length - left.length} down, ${left.length} to go! You are really doing it.`, `Try ${left[0].name} next. ${left[0].boss} lives there. You need to be level ${left[0].need}.`] : [bye]); });
  });
  person('finn', 'Finn the Mapmaker', { coat: '#3f8f6a', trim: '#ffd166', hair: '#a8562f', hat: 'cap', skin: '#ffdcc2' }, 19.5, 87.5, who => UI.say(who, W.S.beat.length ? [`${W.S.beat.length} of ${DUNGEONS.length} dungeons beaten! ${W.next()}`, 'Nine more islands lie across the sea, and Coral Isle is the closest, just south of here. Sail there, or fly once you are level 10.'] : ['See that glowing door? It goes down to the Slime Cellar. There are forty dungeons like it, spread over ten islands.', 'Beating creatures makes you stronger. Beat your first boss and you will jump straight to level 5!', 'At level 10 a dragon or an owl will let you ride it. Level 60 is as high as anyone has ever gone.', UI.touch ? 'Tap the book button to see every dungeon.' : UI.pad ? `Press ${UI.key('L')} to open the adventure book and see every dungeon.` : 'Press L to open the adventure book and see every dungeon.']));
  person('penny', 'Penny', { coat: '#ff8fc4', trim: '#7fe0ee', hair: '#5a3022', bun: true, skin: '#e0a377' }, -8.5, 101.5, clothes);
  function clothes(who) {
    const list = Object.entries(SHOP_OUTFITS).filter(([id]) => !W.S.outfits.includes(id)).slice(0, 5).map(([id, cost]) => [`${W.outfitName(id)}, ${cost} shells`, () => {
      if (!W.owner.pay(cost)) return UI.say(who, [`That one is ${cost} shells and you have ${W.owner.purse()}. Dungeon chests are full of them!`]);
      W.S.outfits.push(id); W.store(); sfx('chest'); UI.toast(`${W.outfitName(id)} is yours! Put it on in Customize on the title screen.`, 5000); } ]);
    UI.ask(who, list.length ? `Handmade costumes! You have ${W.owner.purse()} golden shells. Which one is you?` : 'You bought my whole shop! I have to start sewing again.', [...list, ['Just looking', null]]);
  }

  /* ---------- rides ---------- */
  let ride = null; // the model under you
  const afloat = () => P.ride === 'boat' || P.ride === 'crew', hull = () => (P.ride === 'crew' ? mate.host?.hull ?? 0 : W.S.boat);
  const boatNow = () => BOATS[hull()]; // the boat under you, or the one you picked, or undefined
  const colour = () => W.LOOK.scarf[W.S.look.scarf];
  function setRide(kind) { if (ride) { scene.remove(ride); W.bin(ride); ride = null; } P.ride = kind; P.vy = 0; P.on = null; mate = kind === 'crew' ? { host: null, name: W.S.mate || '', seat: 0, wait: 12, clash: 0 } : null; if (!kind || kind === 'crew') return; ride = kind === 'boat' ? B.ship(W.S.boat) : B.mount(kind, colour()); if (kind === 'boat') ride.scale.setScalar(boatNow().size); scene.add(ride); P.roll = 0; }
  const busy = () => W.mode !== 'play' || P.dead || W.boss || W.dungeons.on || UI.talking();
  const dryNear = (x, z, far = 13) => { for (let r = 0; r <= far; r += 1.5) for (let a = 0; a < 12; a++) { const px = x + Math.cos(a / 12 * PI * 2) * r, pz = z + Math.sin(a / 12 * PI * 2) * r; if (ground(px, pz) > 0.5 || solids.some(s => s.base === 0.9 && Math.abs(px - s.x) < s.w && Math.abs(pz - s.z) < s.d)) return { x: px, z: pz }; } return null; };
  function wetNear(x, z) { const size = boatNow().size; for (let r = 0; r <= 26; r += 2) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a / 16 * PI * 2) * r, pz = z + Math.sin(a / 16 * PI * 2) * r; if (deep(px, pz, size * 1.8) && !solids.some(s => s.base === 0.9 && Math.abs(px - s.x) < s.w + size * 1.5 && Math.abs(pz - s.z) < s.d + size * 2)) return { x: px, z: pz }; } return null; }
  const deep = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => ground(x + a, z + b) < -0.7);
  function pickRide(after) {
    const go = ({ id: k }) => () => { W.S.mount = k; W.store(); sfx('shard'); UI.toast(`Your ${rideOf(k).name} is ready! ${UI.touch ? 'Tap the wing button' : 'Press R'} to climb on and fly.`, 6000); after?.(); };
    UI.ask(W.S.mount ? 'Creature to ride' : 'You reached level 10!', W.S.mount ? 'Who do you want to fly with?' : 'Two friends heard about you and want to carry you to other islands. Who will you ride?', RIDES.filter(r => r.lv <= Math.max(RIDE_LV, W.S.lv)).map(r => [`${r.name}, ${r.text}`, go(r)]));
  }
  function fly() { // R: climb on or off
    if (rideOf(P.ride)) return off();
    if (busy() || P.ride) return;
    if (W.S.lv < RIDE_LV) return UI.toast(`You can ride a dragon or an owl at level ${RIDE_LV}. ${W.next()}`, 3500);
    if (!W.S.mount) return pickRide(fly);
    setRide(W.S.mount); P.vy = 9; sfx('flap'); burst(P.x, P.y + 1, P.z, 24, '#ffffff', 6, 5); if (!bits.taught) { bits.taught = true; UI.toast(UI.touch ? 'Hold Jump to go up and Dodge to go down. Sword shoots.' : `Hold ${UI.key('Space')} to go up and ${UI.key('Shift')} to go down. ${UI.pad ? `Press ${UI.key('Click')}` : 'Click'} to shoot. Press ${UI.key('R')} to jump off.`, 5500); }
  }
  function off() {
    if (!dryNear(P.x, P.z, 40) && P.y < 60 && !W.home(P.x, P.z)) return UI.toast('Only deep sea below. Fly closer to land first.', 2200);
    if (!W.home(P.x, P.z)) return UI.toast('Fly closer to land first.', 2200);
    setRide(null); P.grounded = false; P.safe = Math.max(P.safe, 1); P.jumps = 0; sfx('jump'); W.store();
  }
  /* A friend's boat: the captain sails, everyone else stands on the deck. */
  let mate = null; // while you are a passenger: the captain, your place on the deck, and how long to wait if their connection drops
  const SEATS = [[[0, 0.3], [0, 1.1]], [[-0.5, -0.1], [0.5, -0.1], [0, 1.35]], [[-0.62, 0.2], [0.62, 0.2], [-0.62, -0.8], [0.62, -0.8], [0, 1.75]], [[-0.75, 0.6], [0.75, 0.6], [-0.75, -0.55], [0.75, -0.55], [0, 1.9], [-0.55, 1.5], [0.55, 1.5]]];
  const taken = (host, seat) => W.friends.some(o => o.on === host && o.seat === seat), freeSeat = host => SEATS[host.hull].findIndex((_, i) => !taken(host, i));
  const sails = f => f.seen && f.kind === 'boat' && f.m.visible;
  const v3 = new THREE.Vector3();
  function deck(m, ship, size, seat, yaw) { const [x, z] = SEATS[size][seat] || SEATS[size][0]; ship.updateMatrixWorld(); m.position.copy(ship.localToWorld(v3.set(x, ship.userData.seat, z))); m.rotation.y = yaw; }
  function mooring() { // a friend's boat close enough to climb onto
    if (busy() || (P.ride && P.ride !== 'boat') || (P.ride && W.friends.some(o => o.on === P))) return null;
    let best = null, near = Infinity; for (const f of W.friends) if (sails(f)) { const d = W.dist(f, P); if (d < 9 + f.size * 4 && d < near) { near = d; best = f; } } return best;
  }
  function board(f) {
    const seat = freeSeat(f); if (seat < 0) return UI.toast(`${f.name}'s ${BOATS[f.hull].name} is full. A bigger boat has more room.`, 3000);
    W.S.mate = f.name; setRide('crew'); mate.host = f; mate.seat = seat; Object.assign(P, { x: f.x, y: f.y, z: f.z, yaw: f.yaw, vx: 0, vz: 0, grounded: false }); W.view.yaw = f.yaw + PI; W.snap(); sfx('land'); W.store();
    UI.toast(`Welcome aboard! ${f.name} is the captain. ${boatNow().guns ? 'You can fire the cannons too. ' : ''}${UI.touch ? 'Tap the boat button' : `Press ${UI.key('B')}`} near land to step ashore.`, 5000);
  }
  function ashore(d) { setRide(null); Object.assign(P, { x: d.x, z: d.z, vx: 0, vz: 0, vy: 0, grounded: true }); P.y = W.floorAt(d.x, d.z, 3)[0]; P.safe = Math.max(P.safe, 1); sfx('land'); W.store(); }
  function overboard() { // the captain left: never leave anyone stuck in deep water
    const name = mate.name || 'Your friend', d = dryNear(P.x, P.z, 34); if (d) { ashore(d); return UI.toast(`${name} is not sailing any more, so you stepped ashore.`, 3500); }
    if (W.S.boat >= 0 && deep(P.x, P.z, BOATS[W.S.boat].size * 1.2)) { P.y = SEA; setRide('boat'); W.store(); return UI.toast(`${name} is not sailing any more. You are in your own ${boatNow().name} now.`, 4000); }
    setRide(null); W.toFire(); W.store(); UI.toast(`${name} is not sailing any more, so you are back at the campfire.`, 4000);
  }
  function runCrew(dt, hero) { // after friends have moved: stay on the captain's deck
    if (P.ride !== 'crew') return; const play = W.mode === 'play'; let f = mate.host;
    if (f && !(W.friends.includes(f) && f.seen && f.m.visible)) f = mate.host = null;
    if (!f) { f = W.friends.find(o => o.name === mate.name && sails(o)) || null; if (f) { mate.host = f; mate.seat = Math.max(0, freeSeat(f)); } }
    if (!f) { if (play && ((mate.wait -= dt) < 0 || (!W.online && mate.wait < 11))) overboard(); return; }
    if (f.kind !== 'boat') { if (play) overboard(); return; }
    mate.wait = 12; Object.assign(P, { x: f.x, y: f.y, z: f.z, yaw: f.yaw, vx: 0, vz: 0, vy: 0 });
    if (taken(f, mate.seat)) { if ((mate.clash += dt) > 0.6) { mate.clash = Math.random() * 0.4; const s = freeSeat(f); if (s >= 0 && Math.random() < 0.5) mate.seat = s; } } else mate.clash = 0;
    deck(hero, f.ride, f.hull, mate.seat, f.yaw);
  }
  function sail() { // B: board your boat or step ashore
    if (afloat()) { const d = dryNear(P.x, P.z, 7 + boatNow().size * 4); return d ? ashore(d) : UI.toast(P.ride === 'crew' ? `Ask ${mate.name} to sail closer to land, then step ashore.` : 'Sail closer to land to step ashore.', 2200); }
    if (busy()) return; if (P.ride) return UI.toast('Land first, then board your boat.', 2000);
    if (W.S.boat < 0 && mooring()) return board(mooring());
    if (W.S.boat < 0) return UI.toast('You need a boat first. Pell sells them on the dock in Pebble Harbour.', 3500);
    const w = wetNear(P.x, P.z); if (!w) return UI.toast('Go to the water first.', 2000);
    P.yaw = Math.atan2(w.x - P.x, w.z - P.z); Object.assign(P, { x: w.x, z: w.z, y: SEA, vx: 0, vz: 0 }); setRide('boat'); W.view.yaw = P.yaw + PI; W.snap(); sfx('land'); burst(P.x, 0.2, P.z, 24, '#d8fff8', 6, 4); UI.toast(`${boatNow().name}! ${boatNow().guns ? `${UI.pad ? `Press ${UI.key('Click')}` : 'Click'} to fire the cannons. ` : ''}${UI.touch ? 'Tap the boat button' : `Press ${UI.key('B')}`} near land to step ashore.`, 4500);
  }
  function boatShop(who, back) {
    const list = BOATS.map((b, i) => (W.S.boats.includes(i) ? (i === W.S.boat ? null : [`Use my ${b.name}`, () => { W.S.boat = i; W.store(); sfx('chest'); UI.toast(`${b.name} is ready. ${UI.touch ? 'Tap the boat button' : `Press ${UI.key('B')}`} by the water.`); }]) : [`${b.name}, ${b.cost} shells. ${b.text}`, () => {
      if (!W.owner.pay(b.cost)) return UI.say(who, [`The ${b.name} is ${b.cost} shells and you have ${W.owner.purse()}. Beat a few dungeons and come back!`]);
      W.S.boats.push(i); W.S.boat = i; W.store(); sfx('shard'); burst(P.x, P.y + 2, P.z, 40, '#ffd166', 7, 8); UI.toast(`The ${b.name} is yours! ${UI.touch ? 'Tap the boat button' : `Press ${UI.key('B')}`} by the water to sail.`, 6000); }])).filter(Boolean);
    UI.ask(who, `Finest boats on the sea! You have ${W.owner.purse()} golden shells.`, [...list, ['Back', back]]);
  }
  function runRide(dt, wx, wz) { // moves you while you are riding
    if (P.ride === 'crew') { P.jumps = 0; P.grounded = false; P.swim = P.block = P.glide = false; return; } // the captain steers
    const boat = P.ride === 'boat', b = boatNow(), top = (boat ? b.speed : rideOf(P.ride).speed * (wet ? 1.3 : 1)) * (P.boost > 0 ? 1.35 : 1), push = Math.hypot(wx, wz), k = 1 - Math.exp(-dt * (boat ? 1.1 : 2.6));
    const old = P.yaw; if (push > 0.1) P.yaw = W.turn(P.yaw, Math.atan2(wx, wz), 1 - Math.exp(-dt * (boat ? 2.1 / b.size + 0.7 : 3.4)));
    P.roll = lerp(P.roll || 0, clamp((((P.yaw - old + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI) / (dt || 1) * -0.3, -0.55, 0.55), 1 - Math.exp(-dt * 5));
    P.vx = lerp(P.vx, Math.sin(P.yaw) * top * push, k); P.vz = lerp(P.vz, Math.cos(P.yaw) * top * push, k); P.jumps = 0; P.grounded = false; P.swim = P.block = P.glide = false;
    if (boat) {
      const r = 1.2 * b.size, nx = P.x + P.vx * dt, nz = P.z + P.vz * dt; if (deep(nx, nz, r)) { P.x = nx; P.z = nz; } else if (deep(nx, P.z, r)) { P.x = nx; P.vz *= 0.5; } else if (deep(P.x, nz, r)) { P.z = nz; P.vx *= 0.5; } else { P.vx *= -0.3; P.vz *= -0.3; }
      W.pushOut(P, r); P.y = SEA + Math.sin(W.clock * 1.6) * 0.1; const v = Math.hypot(P.vx, P.vz); if (Math.random() < dt * v * 1.6) burst(P.x - Math.sin(P.yaw) * r * 1.6, 0.1, P.z - Math.cos(P.yaw) * r * 1.6, 2, '#d8fff8', 2.5, 1.8);
    } else {
      const up = (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK') ? 1 : 0); P.vy = lerp(P.vy, up * 15, 1 - Math.exp(-dt * 4)); if (swims(dt, up)) return edge();
      P.x += P.vx * dt; P.z += P.vz * dt; W.pushOut(P, 1.1); P.y += P.vy * dt; const low = Math.max(ground(P.x, P.z), -0.6) + 0.35; if (P.y < low) { P.y = low; if (up < 0) { bits.touch = (bits.touch || 0) + dt; if (bits.touch > 0.25 && ground(P.x, P.z) > 0) { bits.touch = 0; off(); } } } else bits.touch = 0; P.y = Math.min(P.y, 85);
    }
    edge();
  }
  let wet = false; // the Sky Ray is in the water
  function swims(dt, up) {
    const sea = P.ride === 'ray' && ground(P.x, P.z) < -1.7, was = wet; wet = sea && up <= 0 && (wet || P.y < 0.6);
    if (wet !== was) { sfx('land'); burst(P.x, 0.2, P.z, 40, '#d8fff8', 7, 7); if (!wet && up > 0) P.vy = 13; }
    if (!wet) return false;
    P.x += P.vx * dt; P.z += P.vz * dt; W.pushOut(P, 1.1); P.vy = 0; bits.touch = 0; P.y = lerp(P.y, -1.15 + Math.sin(W.clock * 2) * 0.1, 1 - Math.exp(-dt * 7));
    const v = Math.hypot(P.vx, P.vz); if (Math.random() < dt * v * 1.3) for (const s of [-1, 1]) burst(P.x + Math.cos(P.yaw) * s * 2 - Math.sin(P.yaw), 0.15, P.z - Math.sin(P.yaw) * s * 2 - Math.cos(P.yaw), 2, '#d8fff8', 2.5, 2.2);
    if (!bits.surf) { bits.surf = true; UI.toast(`The Sky Ray can swim, and it is faster in the water! ${UI.touch ? 'Hold Jump' : 'Press Space'} to leap out.`, 4500); }
    return true;
  }
  function edge() {
    const far = Math.hypot(P.x, P.z); if (far > 1040) { P.x *= 1040 / far; P.z *= 1040 / far; UI.toast('Nothing but open sea out there.', 1500); }
  }
  let reload = 0;
  function fire() { // attacks while riding
    if (!P.ride || reload > 0 || P.dead) return; const a = W.view.yaw + PI, boat = afloat(), b = boatNow(); if (boat && !b.guns) return UI.toast('This boat has no cannons. Pell has bigger ones.', 1800);
    let aim = null, best = 48; for (const e of foes) { const d = W.dist(e, P); if (!e.dead && d < best && Math.cos(W.angTo(P, e) - a) > 0.75) { best = d; aim = e; } }
    const n = boat ? b.guns : rideOf(P.ride).shots || 1, y = P.y + (boat ? 1.1 * b.size : 1.8); reload = boat ? 0.9 : 0.42; sfx(boat ? 'slam' : 'bolt'); if (boat) W.quake(0.2);
    for (let i = 0; i < n; i++) { const t = aim ? W.angTo(P, aim) : a, s = t + (i - (n - 1) / 2) * 0.13, d = aim ? best : 30, dy = aim ? aim.y + aim.r * 0.7 - y : -Math.sin(W.view.pitch - 0.1) * 26; W.shoot(new THREE.Vector3(P.x + Math.sin(s) * 2.5, y, P.z + Math.cos(s) * 2.5), new THREE.Vector3(Math.sin(s) * d, dy, Math.cos(s) * d), true, boat ? '#3a3f48' : rideOf(P.ride).shot, 42, 2); }
  }
  function poseRide(dt, hero) {
    reload = Math.max(0, reload - dt); if (P.ride === 'crew') { const u = hero.userData; u.legL.rotation.x = u.legR.rotation.x = u.armL.rotation.x = u.armR.rotation.x = u.rig.rotation.x = 0; u.glider.visible = u.shield.visible = false; hero.visible = true; return; }
    if (!ride) return; const boat = P.ride === 'boat', u = ride.userData, s = boat ? boatNow().size : 1, u2 = hero.userData; pose(ride, P, dt, P.ride, W.clock, P.roll || 0, Math.hypot(P.vx, P.vz), P.vy);
    const back = boat ? u.back * s : -0.1; hero.position.set(P.x + Math.sin(P.yaw) * back, P.y + u.seat * s + (boat ? 0 : u.body.position.y), P.z + Math.cos(P.yaw) * back); hero.rotation.y = P.yaw; hero.visible = true;
    if (!boat) { u2.legL.rotation.set(-1.1, 0, -0.5); u2.legR.rotation.set(-1.1, 0, 0.5); u2.armL.rotation.x = u2.armR.rotation.x = -1; hero.position.y -= 0.34; u2.rig.rotation.x = 0.12; } else { u2.legL.rotation.x = u2.legR.rotation.x = 0; u2.armL.rotation.x = -0.9; u2.armR.rotation.x = -0.9; u2.rig.rotation.x = 0; }
    u2.glider.visible = u2.shield.visible = false;
  }
  function pose(m, at, dt, kind, clock, roll, speed, vy = 0) { // also used for friends' rides
    const u = m.userData; m.position.set(at.x, at.y, at.z); m.rotation.set(0, at.yaw, 0, 'YXZ'); m.rotation.z = kind === 'boat' ? roll * -0.35 + Math.sin(clock * 1.3) * 0.03 : roll; m.rotation.x = kind === 'boat' ? Math.sin(clock * 1.7) * 0.03 - Math.min(0.06, speed * 0.003) : clamp(-vy * 0.025, -0.35, 0.35);
    if (kind === 'boat') return; const swim = kind === 'ray' && at.y < -0.5, fast = swim ? 3 : (vy > 2 ? 11 : speed > 4 ? 6 : 8) * (kind === 'bee' ? 5 : 1), f = Math.sin(clock * fast); u.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (f * (swim ? 0.16 : 0.55) + 0.12); }); u.tails.forEach(t => { if (kind === 'whale') t.rotation.x = Math.sin(clock * 2.6) * 0.3; else t.rotation.y = Math.sin(clock * 2.2) * 0.2; }); u.body.position.y = -(kind === 'bee' || kind === 'serpent' ? Math.sin(clock * 3) : f) * 0.13;
  }

  /* ---------- toys on Pebble Island ---------- */
  const ball = B.ball(), bp = { x: SITES.ball.x, z: SITES.ball.z, y: ground(SITES.ball.x, SITES.ball.z) + 0.55, vx: 0, vy: 0, vz: 0, wait: 0 }; scene.add(ball);
  const net = put(B.goalNet(), SITES.goal.x, SITES.goal.z, -PI / 2);
  function runBall(dt) {
    ball.visible = net.visible = !W.boss || W.dungeons.on; if (!ball.visible || W.dist(P, bp) > 90) return; if (bp.wait > 0 && (bp.wait -= dt) <= 0) Object.assign(bp, { ...SITES.ball, y: ground(SITES.ball.x, SITES.ball.z) + 3, vx: 0, vy: 0, vz: 0 });
    const d = Math.hypot(P.x - bp.x, P.z - bp.z); if (d < 1.15 && Math.abs(P.y + 0.6 - bp.y) < 1.5 && !P.ride) { const a = Math.atan2(bp.x - P.x, bp.z - P.z), v = Math.hypot(P.vx, P.vz) * 1.35 + 2 + (P.dodge > 0 ? 8 : 0); bp.vx = Math.sin(a) * v; bp.vz = Math.cos(a) * v; bp.vy = Math.max(bp.vy, 2 + v * 0.22); sfx('land'); }
    const s = slope(bp.x, bp.z), g = ground(bp.x, bp.z) + 0.55, k = Math.exp(-dt * (bp.y < g + 0.1 ? 0.9 : 0.1)); bp.vx = bp.vx * k - s.gx * 9 * dt; bp.vz = bp.vz * k - s.gz * 9 * dt; bp.vy -= 22 * dt; bp.x += bp.vx * dt; bp.z += bp.vz * dt; bp.y += bp.vy * dt; W.pushOut(bp, 0.5); if (bp.y < g) { bp.y = g; bp.vy = Math.abs(bp.vy) > 2 ? -bp.vy * 0.55 : 0; }
    ball.position.set(bp.x, bp.y, bp.z); ball.rotation.x += bp.vz * dt * 1.8; ball.rotation.z -= bp.vx * dt * 1.8;
    if (!bp.wait && Math.abs(bp.z - SITES.goal.z) < 2.5 && bp.x > SITES.goal.x && bp.x < SITES.goal.x + 1.7 && bp.y < g + 2.3) { bp.wait = 2.2; bp.vx *= 0.1; bp.vz *= 0.1; W.S.goals++; sfx('shard'); burst(bp.x, bp.y + 1, bp.z, 50, '#ffd166', 9, 9, 1.3); UI.place('GOAL!'); if (W.S.goals <= 10) { W.S.coins += 2; UI.toast(`Goal number ${W.S.goals}! 2 golden shells.`); } W.gain(4); W.store(); }
    if (Math.hypot(bp.x, bp.z) > 60 || ground(bp.x, bp.z) < 0) bp.wait ||= 0.5;
  }
  function kick() { if (W.dungeons.on || Math.hypot(P.x - bp.x, P.z - bp.z) > 2.6 || Math.abs(P.y - bp.y) > 2) return; bp.vx = Math.sin(P.yaw) * 19; bp.vz = Math.cos(P.yaw) * 19; bp.vy = 6; sfx('hit'); } // the sword gives it a real whack
  const NOTE = ['#ff5f5f', '#ff9a3c', '#ffd166', '#8fd05a', '#4fc4b0', '#5fa8ff', '#9a7fe0', '#ff8fd0'], pads = NOTE.map((c, i) => { const m = put(B.pad(c), -20.5, -8 + i * 2.7); m.position.y += 0.05; return { x: -20.5, z: -8 + i * 2.7, m, in: false, t: 0 }; });
  function runPads(dt) { for (const [i, q] of pads.entries()) { const on = P.grounded && !P.ride && Math.hypot(P.x - q.x, P.z - q.z) < 1.25; if (on && !q.in) { sfx('note' + i); q.t = 0.5; burst(q.x, ground(q.x, q.z) + 0.5, q.z, 8, NOTE[i], 3, 4); } q.in = on; q.t = Math.max(0, q.t - dt); q.m.material.emissiveIntensity = 0.15 + q.t * 1.7; } }
  for (const c of SITES.cannons) {
    const a = W.angTo(c, c.to), m = put(B.cannon(), c.x, c.z, a); c.m = m; m.userData.barrel.rotation.x = 0.35; solid({ x: c.x, z: c.z, r: 1, top: ground(c.x, c.z) + 1.4 });
    spots.push({ x: c.x, z: c.z, r: 2.9, label: () => 'Climb into the cannon', act: () => { // works out the arc that lands on the target
      const y0 = ground(c.x, c.z) + 3, y1 = ground(c.to.x, c.to.z), vy = 31, T = (vy + Math.sqrt(vy * vy + 56 * (y0 - y1))) / 28, d = Math.hypot(c.to.x - c.x, c.to.z - c.z); Object.assign(P, { x: c.x, z: c.z, y: y0, vx: Math.sin(a) * d / T, vz: Math.cos(a) * d / T, vy, yaw: a, grounded: false, on: null, launch: T, coyote: 0, short: false }); c.t = 0.5; W.view.yaw = a + PI; sfx('slam'); sfx('flap'); W.quake(0.6); burst(c.x, y0, c.z, 40, '#fff4e2', 9, 8, 1.6); } });
  }
  // fishing from the end of the dock
  const FISH = [['a tiny shrimp', 1, 2], ['a silver sardine', 2, 3], ['a stripy mackerel', 3, 5], ['a grumpy pufferfish', 4, 7], ['a big red snapper', 6, 10], ['a GOLDEN whale fish', 20, 40]];
  let line = null; const bob = B.bobber(); bob.visible = false; scene.add(bob);
  const pier = { x: 0.7, z: W.dockZ + 18 };
  spots.push({ ...pier, y: 1.34, r: 2.6, on: () => !line || line.bite > 0, label: () => (line ? 'PULL!' : 'Go fishing'), act: () => {
    if (line) { const r = Math.random(), f = FISH[r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.72 ? 2 : r < 0.87 ? 3 : r < 0.975 ? 4 : 5]; W.S.fish++; W.S.coins += f[1]; W.gain(f[2]); sfx(f[1] > 9 ? 'shard' : 'chest'); burst(bob.position.x, 0.3, bob.position.z, 30, '#d8fff8', 6, 8); UI.toast(`You caught ${f[0]}! Pell gives you ${f[1]} shell${f[1] > 1 ? 's' : ''} for it.`, 3500); reel(); W.store(); return; }
    line = { t: 1.6 + Math.random() * 3.2, bite: 0, x: P.x, z: P.z }; bob.position.set(0.7, 0, W.dockZ + 26); bob.visible = true; P.yaw = 0; sfx('swing'); UI.toast(`Wait for it... ${UI.touch ? 'Tap' : 'Press E'} when it pulls!`, 2500);
  } });
  function reel() { line = null; bob.visible = false; }
  function runFishing(dt) {
    if (!line) return; if (Math.hypot(P.x - line.x, P.z - line.z) > 2.5 || P.ride) return reel(); line.t -= dt; bob.position.y = Math.sin(W.clock * 2.5) * 0.07 - (line.bite > 0 ? 0.35 : 0);
    if (line.bite > 0) { if ((line.bite -= dt) <= 0) { reel(); UI.toast('It got away! Try again.', 1800); } } else if (line.t <= 0) { line.bite = 0.95; sfx('bounce'); burst(bob.position.x, 0.2, bob.position.z, 14, '#d8fff8', 4, 5); }
  }
  // the sky race
  const hoops = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2 + 1.1, r = 104 + 26 * Math.sin(a * 3), x = Math.sin(a) * r, z = Math.cos(a) * r; return { x, z, y: Math.max(ground(x, z) + 15, 27 + 10 * Math.sin(a * 2)) }; }), rings = hoops.map((h, i) => { const m = B.hoop(), n = hoops[(i + 1) % 12], b = hoops[(i + 11) % 12]; m.position.set(h.x, h.y, h.z); m.rotation.y = Math.atan2(n.x - b.x, n.z - b.z); m.visible = false; scene.add(m); return m; });
  let race = null; { const m = B.hoop(); m.scale.setScalar(0.42); put(m, SITES.race.x, SITES.race.z, 0.5); m.position.y += 1.9; }
  spots.push({ ...SITES.race, r: 3, on: () => !race, label: () => (W.S.lv < RIDE_LV ? `Sky race: level ${RIDE_LV} needed` : `Start the sky race${W.S.race ? ` (best ${W.S.race.toFixed(1)} s)` : ''}`), act: () => { if (W.S.lv < RIDE_LV) return UI.toast('You need a dragon or an owl for this one. They come at level 10.', 3000); if (!W.S.mount) return pickRide(); setRide(W.S.mount); P.vy = 12; race = { i: 0, t: 0 }; sfx('shard'); UI.toast('Fly through all 12 golden rings!', 3000); } });
  function runRace(dt) {
    rings.forEach((m, i) => { m.visible = !!race && i >= race.i && i < race.i + 3; if (m.visible) { m.material.color.set(i === race.i ? '#ffd166' : '#7fa8b8'); m.rotation.z += dt; } }); if (!race) return;
    race.t += dt; if (P.ride !== W.S.mount || race.t > 180) { race = null; return UI.toast('Race over. Try again at the golden ring!', 2500); } const h = hoops[race.i]; if (Math.hypot(P.x - h.x, P.y + 1 - h.y, P.z - h.z) < 5) { sfx('shell'); burst(h.x, h.y, h.z, 24, '#ffd166', 8, 5); if (++race.i === 12) { const t = race.t, best = !W.S.race || t < W.S.race, first = !W.S.race; race = null; if (best) W.S.race = t; const n = first ? 25 : best ? 10 : 4; W.S.coins += n; W.gain(40); sfx('shard'); UI.toast(`${t.toFixed(1)} seconds! ${best ? 'That is your best time. ' : ''}${n} golden shells.`, 5000); W.store(); } }
  }

  /* ---------- the open sea ---------- */
  const rand = rng(5), out = () => { for (;;) { const a = rand() * 7, r = 195 + rand() * 640, x = Math.cos(a) * r, z = Math.sin(a) * r; if (ground(x, z) < -5 && !ISLES.some(q => near(q, x, z) < q.r + 14)) return { x, z }; } };
  const barrels = Array.from({ length: 46 }, () => { const p = out(), m = B.crateFloat(); scene.add(m); return { ...p, m, t: 0 }; });
  for (let i = 0; i < 14; i++) wild.push({ kind: 'shark', ...out(), lv: 8 });
  function runSea(dt) {
    for (const [i, q] of barrels.entries()) { if (q.t > 0) { q.t -= dt; q.m.visible = false; continue; } const d = Math.hypot(P.x - q.x, P.z - q.z); q.m.visible = d < 330; if (!q.m.visible) continue; q.m.position.set(q.x, Math.sin(W.clock * 1.4 + i) * 0.14, q.z); q.m.rotation.set(Math.sin(W.clock + i) * 0.2, i, 0); if (d < 2.6 + (afloat() ? boatNow().size * 1.4 : 0) && P.y < 3) { q.t = 90; const n = 2 + (i % 4); W.S.coins += n; W.gain(5); sfx('chest'); burst(q.x, 0.5, q.z, 22, '#ffd166', 5, 7); UI.toast(`Treasure barrel! ${n} golden shells.`, 1800); } }
  }
  function runShark(e, dt, d, i) {
    const u = e.m.userData.body, prey = !P.dead && d < 26 && P.y < 1.5 && ground(P.x, P.z) < -0.7, a = prey ? W.angTo(e, P) : W.angTo(e, { x: e.home.x + Math.sin(W.clock * 0.3 + i) * 12, z: e.home.z + Math.cos(W.clock * 0.3 + i) * 12 }), v = e.t > 0 && prey ? -4 : prey ? 9.5 : 4; e.yaw = W.turn(e.yaw, a, dt * 2.6);
    const k = 1 - Math.exp(-dt * 3); e.vx = lerp(e.vx, Math.sin(e.yaw) * v, k); e.vz = lerp(e.vz, Math.cos(e.yaw) * v, k); const nx = e.x + e.vx * dt, nz = e.z + e.vz * dt; if (ground(nx, nz) < -1.3) { e.x = nx; e.z = nz; } e.y = -0.35 + Math.sin(W.clock * 2 + i) * 0.08; u.rotation.y = Math.sin(W.clock * 9 + i) * 0.16; if (Math.random() < dt * 5) burst(e.x, 0.05, e.z, 1, '#d8fff8', 1.5, 1.5);
    const reach = e.r + (afloat() ? boatNow().size * 1.5 : 0.5); if (prey && d < reach && e.t <= 0) { e.t = 1.8; if (afloat() && hull() > 1) { W.quake(0.3); sfx('hit'); } else W.hurt(1, e.x, e.z); }
  }

  let later = 0; const gone = [];
  function run(dt) {
    if (W.dungeons.on) return; for (const q of ISLES) { const on = near(q, P.x, P.z) < 780; q.land.visible = on; if (q.mark) q.mark.visible = on; } runBall(dt); runPads(dt); runFishing(dt); runRace(dt); runSea(dt); for (const c of SITES.cannons) if (c.t > 0) { c.t -= dt; c.m.userData.barrel.scale.setScalar(1 + Math.sin(c.t * 12) * 0.12); }
    for (const d of DUNGEONS) { const p = doorOf(d); if (Math.abs(p.x - P.x) < 120) p.m.userData.veil.material.opacity = W.S.lv < d.need ? 0.08 : 0.32 + Math.sin(W.clock * 2.4 + d.n) * 0.14; }
    if ((later -= dt) < 0) { later = 2; for (const w of wild) { if (w.e && !foes.includes(w.e)) { w.e = null; w.back = W.clock + 45; } if (!w.e && !(w.back > W.clock) && Math.hypot(w.x - P.x, w.z - P.z) > (w.back ? 34 : 0) && Math.hypot(w.x - P.x, w.z - P.z) < 130) { w.e = W.spawn(w.kind, w.x, w.z, { boost: 1 + (power(w.lv) - 1) * 0.9, xp: 6 + w.lv * 1.3, dmg: w.lv > 27 ? 2 : 1 }); } else if (w.e && Math.hypot(w.e.x - P.x, w.e.z - P.z) > 170) { W.bin(w.e.m); foes.splice(foes.indexOf(w.e), 1); w.e = null; } } }
  }
  function reset() { for (const w of wild) { w.e = null; w.back = 0; } reel(); race = null; if (P.ride) setRide(null); }
  return { deck, mooring, board, runCrew, get mate() { return mate; }, get hull() { return afloat() ? hull() : -1; }, fly, sail, off, setRide, runRide, poseRide, pose, fire, kick, run, runShark, boatShop, pickRide, reset, get race() { return race && { ...hoops[race.i], name: `Ring ${race.i + 1} of 12` }; }, get ride() { return ride; } };
}
