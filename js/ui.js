// Everything drawn over the 3D view: health, quests, map, talking.
import { PLACE, SIZE, ISLES, drawMap, isleMaps } from './terrain.js';
import { sfx } from './audio.js';
import { speak, speaking, quiet } from './voice.js';

export const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const HEART = '<svg viewBox="0 0 32 30"><path d="M16 27C5 19 2 14 2 9a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z"/></svg>';
export const deck = new URLSearchParams(location.search).has('deck'); // started on a Steam Deck: desktop/main.js says so
const finger = !deck && matchMedia('(pointer:coarse)').matches;
export let touch = finger, pad = ''; // pad: '' for keyboard and mouse, otherwise which kind of controller is in use
// The names of the buttons, for every key the game talks about.
const DPAD = { M: 'D-\u2060pad up', B: 'D-\u2060pad down', 1: 'D-\u2060pad left', 2: 'D-\u2060pad right', Mouse: 'Right stick', Walk: 'Left stick' };
const SET = {
  steam: { E: 'Y', Space: 'A', 'Hold Space': 'Hold A', Click: 'X', 'Right click': 'L2', C: 'L1', Shift: 'B', Q: 'R2', R: 'R1', L: 'View', Esc: 'Menu', X: 'View', V: 'L3', Centre: 'R3', ...DPAD },
  xbox: { E: 'Y', Space: 'A', 'Hold Space': 'Hold A', Click: 'X', 'Right click': 'LT', C: 'LB', Shift: 'B', Q: 'RT', R: 'RB', L: 'View', Esc: 'Menu', X: 'View', V: 'Left stick press', Centre: 'Right stick press', ...DPAD },
  ps: { E: 'Triangle', Space: 'Cross', 'Hold Space': 'Hold Cross', Click: 'Square', 'Right click': 'L2', C: 'L1', Shift: 'Circle', Q: 'R2', R: 'R1', L: 'Create', Esc: 'Options', X: 'Create', V: 'L3', Centre: 'R3', ...DPAD },
};
export const key = k => (pad ? SET[pad][k] ?? k : k);
const ARROW = { M: '▲', B: '▼', 1: '◀', 2: '▶' };
export const small = k => (pad && ARROW[k]) || key(k); // for the little labels on round buttons
const watchers = []; export const onPad = fn => { watchers.push(fn); fn(); }; // runs now, and again when the player changes between controller and keyboard
export function setPad(kind) {
  if (pad === kind) return; pad = kind; touch = !kind && finger; seen = {};
  document.body.classList.toggle('touch', touch); document.body.classList.toggle('pad', !!kind); for (const fn of watchers) fn();
}
let seen = {};
if (touch) document.body.classList.add('touch'); if (deck) { document.body.classList.add('deck'); setPad('steam'); }

const once = (k, v, fn) => { const s = JSON.stringify(v); if (seen[k] !== s) { seen[k] = s; fn(); } };

export function showStats(s, xp, rich, safe) { // rich: endless shells, safe: endless hearts
  once('lv', s.lv, () => { $('levelText').textContent = `Level ${s.lv}`; }); once('xp', Math.round(xp * 100), () => { $('level').querySelector('i').style.width = `${xp * 100}%`; });
  once('hp', [s.hp, s.maxhp, safe], () => { $('hearts').classList.toggle('many', !safe && s.maxhp > 7); if (safe) { $('hearts').innerHTML = `${HEART}<b aria-label="Infinite hearts">∞</b>`; $('hearts').firstElementChild.classList.add('on'); return; } $('hearts').innerHTML = HEART.repeat(s.maxhp); [...$('hearts').children].forEach((h, i) => h.classList.toggle('on', i < s.hp)); });
  once('coins', rich || s.coins, () => { $('shells').textContent = rich ? '∞' : s.coins; });
}
export function showBag(bag, boost, low) {
  once('bag', [bag, low], () => { for (const k of ['apple', 'water']) { const b = $(k); b.classList.toggle('none', !bag[k]); b.classList.toggle('low', low && bag[k] > 0); b.querySelector('b').textContent = bag[k]; b.setAttribute('aria-label', `${k === 'apple' ? 'Eat an apple' : 'Drink water'}, ${bag[k]} left`); } });
  $('boost').classList.toggle('on', boost > 0); if (boost > 0) $('boost').querySelector('i').style.width = `${boost * 100}%`;
}
export function showQuest(name, rows) {
  once('quest', [name, rows], () => {
    $('questName').textContent = name;
    $('questList').replaceChildren(...rows.map(([text, done]) => el('li', text, done ? 'done' : '')));
  });
}
export function showPowers(list) {
  list = list.map(([name, k]) => [name, key(k)]); once('powers', list, () => $('powers').replaceChildren(...list.map(([name, name2]) => { const d = el('div', name + ' '); d.append(el('kbd', name2)); return d; })));
}
let toastT, placeT;
export function toast(text, ms = 3600) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
export function place(text) { $('place').textContent = text; $('place').classList.add('on'); clearTimeout(placeT); placeT = setTimeout(() => $('place').classList.remove('on'), 2600); }
export function prompt(text) {
  once('prompt', text, () => { const p = $('prompt'); p.classList.toggle('on', !!text); p.replaceChildren(el('kbd', key('E')), document.createTextNode(text || '')); });
}
export function bossBar(frac, name, title) { $('boss').classList.toggle('on', frac != null); if (frac != null) once('boss', name, () => { $('boss').querySelector('b').textContent = name; $('boss').querySelector('span').textContent = title; }); if (frac != null) $('boss').querySelector('i').style.width = `${frac * 100}%`; }

onPad(() => {
  for (const [id, k] of [['bookBtn', 'L'], ['rideBtn', 'R'], ['boatBtn', 'B'], ['apple', '1'], ['water', '2']]) $(id).querySelector('kbd').textContent = small(k);
  $('lessonSkip').querySelector('kbd').textContent = key('X'); $('more').textContent = `Press ${key('E')} to continue`;
  $('titleKeys').replaceChildren(...(pad ? [['Walk', 'move'], ['Mouse', 'look'], ['Space', 'jump, choose'], ['Click', 'sword'], ['E', 'talk']] : [['W A S D', 'move'], ['Mouse', 'look'], ['Space', 'jump'], ['Click', 'sword'], ['E', 'talk']]).flatMap(([k, what]) => [el('kbd', key(k)), ` ${what} `]));
  $('padBar').replaceChildren(...[['Space', 'choose'], ['Shift', 'back'], ['Mouse', 'scroll']].flatMap(([k, what]) => [el('kbd', key(k)), ` ${what} `]));
  $('oskKeysHelp').replaceChildren(...[['Space', 'type'], ['Click', 'delete'], ['E', 'space'], ['C', 'capital'], ['Shift', 'done']].flatMap(([k, what]) => [el('kbd', key(k)), ` ${what} `]));
});

/* ---------- talking ---------- */
let talk = null;
export const talking = () => !!talk;
export const talker = () => talk?.who;
export const sentence = () => talk?.text;
export function hush() { quiet(); talk = null; $('talk').classList.remove('on'); } // drop the conversation without finishing it
export function say(who, lines, then) { talk = { who, lines: [...lines], then, choices: null }; line(); }
export function ask(who, text, choices) { talk = { who, lines: [text], choices, at: 0 }; line(); }
function line() {
  talk.text = talk.lines.shift(); talk.n = 0;
  $('who').textContent = talk.who; $('words').textContent = ''; $('choices').replaceChildren();
  $('more').hidden = true; $('talk').classList.add('on'); speak(talk.who, talk.text);
}
function finishLine() {
  talk.n = talk.text.length; $('words').textContent = talk.text;
  if (talk.choices && !talk.lines.length) {
    $('choices').replaceChildren(...talk.choices.map(([label], i) => { const b = el('button', label); b.onclick = e => { e.stopPropagation(); pick(i); }; return b; }));
    highlight();
  } else $('more').hidden = false;
}
function highlight() { [...$('choices').children].forEach((b, i) => b.classList.toggle('at', i === talk.at)); }
function pick(i) { const fn = talk.choices[i][1]; close(); fn?.(); }
function close() { quiet(); talk = null; $('talk').classList.remove('on'); }
export function typeOn(dt) {
  if (!talk || talk.n >= talk.text.length) return;
  const before = Math.floor(talk.n); talk.n += dt * 55;
  if (talk.n >= talk.text.length) return finishLine();
  if (Math.floor(talk.n / 4) !== Math.floor(before / 4) && !speaking()) sfx('talk');
  $('words').textContent = talk.text.slice(0, talk.n);
}
export function talkKey(code) {
  if (!talk) return;
  const ready = talk.n >= talk.text.length;
  if (talk.choices && ready && !talk.lines.length) {
    const n = talk.choices.length;
    if (/^Digit[1-9]$/.test(code) && +code[5] <= n) return pick(+code[5] - 1);
    if (code === 'ArrowDown' || code === 'KeyS') talk.at = (talk.at + 1) % n;
    if (code === 'ArrowUp' || code === 'KeyW') talk.at = (talk.at + n - 1) % n;
    highlight();
    if (code === 'KeyE' || code === 'Enter') pick(talk.at);
    return;
  }
  if (!['KeyE', 'Enter', 'Space', 'Tap'].includes(code)) return;
  if (!ready) return finishLine();
  if (talk.lines.length) return line();
  const then = talk.then; close(); then?.();
}
$('talk').addEventListener('click', () => talkKey('Tap'));

/* ---------- wardrobe ---------- */
const HAIR_NAME = { short: 'Short', bun: 'Bun', tails: 'Pigtails', long: 'Long', curly: 'Curly', crop: 'Crop', spiky: 'Spiky', swept: 'Swept', curls: 'Curls', mohawk: 'Mohawk' };
const BLADES = { steel: 'Steel', flame: 'Flame', ice: 'Ice', candy: 'Candy', star: 'Star', pirate: 'Pirate', crystal: 'Crystal', light: 'Light' }, GLIDES = { leaf: 'Leaf', cloud: 'Cloud', butterfly: 'Butterfly', kite: 'Kite', brolly: 'Umbrella', dragon: 'Dragon wings', rainbow: 'Rainbow', shell: 'Seashell' };
export function wardrobe(look, colours, styles, outfits, set) {
  const focus = document.activeElement?.id;
  const button = (key, value, on, label, text) => { const b = el('button', text); b.id = `w-${key}-${value}`; b.setAttribute('aria-pressed', on); if (label) b.setAttribute('aria-label', label); b.onclick = () => set(key, value); return b; };
  for (const key of ['skin', 'hair', 'scarf']) $(key + 'Row').replaceChildren(...colours[key].map((c, i) => { const b = button(key, i, look[key] === i, `${key} colour ${i + 1}`); b.style.background = c; return b; }));
  $('whoRow').replaceChildren(...[['girl', 'Girl'], ['boy', 'Boy']].map(([v, text]) => button('who', v, look.who === v, '', text)));
  $('rideRow').replaceChildren(...look.rides.map(r => { const b = button('mount', r.id, look.mount === r.id, '', r.open ? r.name : `${r.name}: level ${r.lv}`); b.disabled = !r.open; return b; }));
  $('bladeRow').replaceChildren(...Object.entries(BLADES).map(([v, text]) => button('blade', v, (look.blade || 'steel') === v, '', text)));
  $('gliderRow').replaceChildren(...Object.entries(GLIDES).map(([v, text]) => button('glider', v, (look.glider || 'leaf') === v, '', text)));
  $('styleRow').replaceChildren(...styles.map(s => button('style', s, look.style === s, '', HAIR_NAME[s])));
  $('outfitRow').replaceChildren(...outfits.map(o => {
    const b = button('outfit', o.id, look.outfit === o.id), dot = el('i'); dot.style.background = o.open || o.secret ? `linear-gradient(${o.coat} 62%, ${o.trim} 62%)` : ''; b.disabled = !o.open && !o.secret;
    b.append(dot, el('b', o.name), el('small', look.outfit === o.id ? 'Wearing' : o.open ? 'Try it on' : o.secret ? '🔒 Password' : o.how)); return b;
  }));
  $('outfitCount').textContent = `${outfits.filter(o => o.open).length} of ${outfits.length}`;
  if (focus?.startsWith('w-')) $(focus)?.focus();
}

/* ---------- maps ---------- */
let land, isles; // little pictures of every island, drawn once
const tiles = all => { land ||= { x: 0, z: 0, span: SIZE, cv: drawMap() }; if (all) isles ||= isleMaps().map(({ q, span, cv }) => ({ x: q.x, z: q.z, span, cv })); return [land, ...(isles || [])]; };
function chart(g, S, cx, cz, k, all) { g.fillStyle = '#2f8f97'; g.fillRect(0, 0, S, S); g.imageSmoothingEnabled = true; for (const t of tiles(all)) g.drawImage(t.cv, S / 2 + (t.x - t.span / 2 - cx) * k, S / 2 + (t.z - t.span / 2 - cz) * k, t.span * k, t.span * k); }
function rooms(g, S, cx, cz, k, d) { // the rooms of a dungeon, seen from above
  g.fillStyle = '#17122a'; g.fillRect(0, 0, S, S);
  for (const q of d.rooms) { const w = q.h * 2 * k - 5; g.fillStyle = q.k === 'x' ? '#a02f3f' : q.done ? '#5f8f7a' : q.i === d.room ? '#6d6484' : '#3c3556'; g.fillRect(S / 2 + (q.x - cx) * k - w / 2, S / 2 + (q.z - cz) * k - w / 2, w, w); }
  g.fillStyle = '#ffd166'; for (const q of d.gates) { g.beginPath(); g.arc(S / 2 + (q.x - cx) * k, S / 2 + (q.z - cz) * k, q.open ? 4 : 8, 0, 7); g.fill(); }
}
function pin(g, x, y, r, colour) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = colour; g.fill(); g.lineWidth = r * 0.45; g.strokeStyle = '#1c2430'; g.stroke(); }
function arrow(g, x, y, r, yaw) {
  g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI); g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(r, r); g.lineTo(0, r * 0.45); g.lineTo(-r, r); g.closePath();
  g.fillStyle = '#ff5a3c'; g.fill(); g.lineWidth = r * 0.3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}
export function miniMap(p, yaw, goal, foes, pals = [], dun, wide = 1) {
  const g = $('mini').getContext('2d'), S = 320, px = (dun ? 4.2 : 3.5) / wide; if (dun) rooms(g, S, p.x, p.z, px, dun); else chart(g, S, p.x, p.z, px, Math.max(Math.abs(p.x), Math.abs(p.z)) > 130);
  for (const f of foes) pin(g, S / 2 + (f.x - p.x) * px, S / 2 + (f.z - p.z) * px, 6, '#c24bd6');
  if (goal) { let dx = (goal.x - p.x) * px, dy = (goal.z - p.z) * px; const m = Math.min(1, 134 / (Math.hypot(dx, dy) || 1)); pin(g, S / 2 + dx * m, S / 2 + dy * m, 11, '#ffd166'); }
  for (const f of pals) { let dx = (f.x - p.x) * px, dy = (f.z - p.z) * px; const m = Math.min(1, 140 / (Math.hypot(dx, dy) || 1)); pin(g, S / 2 + dx * m, S / 2 + dy * m, 10, f.colour); } // friends stay on the edge when far away
  arrow(g, S / 2, S / 2, 14, yaw);
}
export function bigMap(p, yaw, goal, fires, npcs, pals, { wide, q, dun, doors }) {
  const g = $('mapView').getContext('2d'), S = 840; let cx = 0, cz = 0, span = 316;
  if (dun) { const xs = dun.rooms.flatMap(o => [o.x - o.h, o.x + o.h]), zs = dun.rooms.flatMap(o => [o.z - o.h, o.z + o.h]); cx = (Math.min(...xs) + Math.max(...xs)) / 2; cz = (Math.min(...zs) + Math.max(...zs)) / 2; span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) + 14; } else if (wide) { span = 1810; cz = -200; } else if (q) { cx = q.x; cz = q.z; span = 230; }
  const k = S / span, X = v => S / 2 + (v - cx) * k, Z = v => S / 2 + (v - cz) * k, grow = document.body.classList.contains('deck') ? 1.3 : 1, text = (t, x, z, size) => { g.font = `400 ${size * grow}px Caprasimo, Georgia, serif`; g.lineWidth = 8; g.strokeStyle = '#0c3440'; g.strokeText(t, x, z); g.fillStyle = '#fff4e2'; g.fillText(t, x, z); };
  g.textAlign = 'center'; g.lineJoin = 'round';
  if (dun) rooms(g, S, cx, cz, k, dun); else {
    chart(g, S, cx, cz, k, true);
    if (!wide) { for (const f of fires) pin(g, X(f.x), Z(f.z), 8, '#ff8a3c'); for (const n of npcs) pin(g, X(n.x), Z(n.z), 6, '#fff4e2'); }
    for (const d of doors) { const x = X(d.x), z = Z(d.z), r = wide ? 5 : 13; g.save(); g.translate(x, z); g.rotate(Math.PI / 4); g.fillStyle = d.done ? '#7be08f' : d.open ? '#c79bff' : '#6b6478'; g.fillRect(-r, -r, r * 2, r * 2); g.lineWidth = wide ? 2 : 4; g.strokeStyle = '#1c2430'; g.strokeRect(-r, -r, r * 2, r * 2); g.restore(); if (!wide) text(d.name, x, z + 40, 21); }
    if (wide) { text('Pebble Island', X(0), Z(-165), 26); for (const i of ISLES) text(i.name, Math.max(108, Math.min(S - 108, X(i.x))), Z(i.z - i.r - 14), 24); } else if (!q) for (const i of Object.values(PLACE)) text(i.name, X(i.x), Z(i.z) + (i === PLACE.light ? 58 : i === PLACE.wood && grow > 1 ? 4 : -44), 30);
  }
  if (goal) pin(g, X(goal.x), Z(goal.z), 14, '#ffd166');
  for (const f of pals) { pin(g, X(f.x), Z(f.z), 12, f.colour); g.font = `700 ${24 * grow}px sans-serif`; g.lineWidth = 6; g.strokeStyle = '#0c3440'; g.strokeText(f.name, X(f.x), Z(f.z) - 20); g.fillStyle = '#fff'; g.fillText(f.name, X(f.x), Z(f.z) - 20); }
  arrow(g, X(p.x), Z(p.z), 16, yaw);
}
export function book(s, chapters, dungeons, next, top) {
  $('bookNote').textContent = s.lv >= top ? 'Level 60. There is nothing left to teach you!' : `Level ${s.lv}. ${next - s.xp} more experience to level ${s.lv + 1}. ${s.beat.length} of ${dungeons.length} dungeons beaten.`;
  $('bookList').replaceChildren(...chapters.map((c, i) => {
    const box = el('section'), list = el('ul'); box.append(el('h3', `Chapter ${i + 1}: ${c.name}`), el('p', c.place), list);
    for (const d of dungeons.filter(q => q.ch === i)) { const done = s.beat.includes(d.id), li = el('li', null, done ? 'done' : s.lv >= d.need ? 'open' : 'shut'); li.append(el('b', d.name), el('span', done ? `${d.boss} beaten` : s.lv >= d.need ? 'Ready for you' : `Needs level ${d.need}`)); list.append(li); }
    return box;
  }));
}
