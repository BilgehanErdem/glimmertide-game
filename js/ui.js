// Everything drawn over the 3D view: health, quests, map, talking.
import { PLACE, SIZE, drawMap } from './terrain.js';
import { sfx } from './audio.js';

export const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const HEART = '<svg viewBox="0 0 32 30"><path d="M16 27C5 19 2 14 2 9a7 7 0 0 1 14-2 7 7 0 0 1 14 2c0 5-3 10-14 18z"/></svg>';
export const touch = matchMedia('(pointer:coarse)').matches;
if (touch) document.body.classList.add('touch');

let seen = {};
const once = (k, v, fn) => { const s = JSON.stringify(v); if (seen[k] !== s) { seen[k] = s; fn(); } };

export function showStats(s) {
  once('hp', [s.hp, s.maxhp], () => { $('hearts').innerHTML = HEART.repeat(s.maxhp); [...$('hearts').children].forEach((h, i) => h.classList.toggle('on', i < s.hp)); });
  once('coins', s.coins, () => { $('shells').textContent = s.coins; });
}
export function showQuest(name, rows) {
  once('quest', [name, rows], () => {
    $('questName').textContent = name;
    $('questList').replaceChildren(...rows.map(([text, done]) => el('li', text, done ? 'done' : '')));
  });
}
export function showPowers(list) {
  once('powers', list, () => $('powers').replaceChildren(...list.map(([name, key]) => { const d = el('div', name + ' '); d.append(el('kbd', key)); return d; })));
}
let toastT, placeT;
export function toast(text, ms = 3600) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
export function place(text) { $('place').textContent = text; $('place').classList.add('on'); clearTimeout(placeT); placeT = setTimeout(() => $('place').classList.remove('on'), 2600); }
export function prompt(text) {
  once('prompt', text, () => { const p = $('prompt'); p.classList.toggle('on', !!text); p.replaceChildren(el('kbd', 'E'), document.createTextNode(text || '')); });
}
export function bossBar(frac) { $('boss').classList.toggle('on', frac != null); if (frac != null) $('boss').querySelector('i').style.width = `${frac * 100}%`; }

/* ---------- talking ---------- */
let talk = null;
export const talking = () => !!talk;
export function say(who, lines, then) { talk = { who, lines: [...lines], then, choices: null }; line(); }
export function ask(who, text, choices) { talk = { who, lines: [text], choices, at: 0 }; line(); }
function line() {
  talk.text = talk.lines.shift(); talk.n = 0;
  $('who').textContent = talk.who; $('words').textContent = ''; $('choices').replaceChildren();
  $('more').hidden = true; $('talk').classList.add('on');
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
function close() { talk = null; $('talk').classList.remove('on'); }
export function typeOn(dt) {
  if (!talk || talk.n >= talk.text.length) return;
  const before = Math.floor(talk.n); talk.n += dt * 55;
  if (talk.n >= talk.text.length) return finishLine();
  if (Math.floor(talk.n / 4) !== Math.floor(before / 4)) sfx('talk');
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

/* ---------- maps ---------- */
let base;
const at = (v, s) => (v + SIZE / 2) / SIZE * s;
function pin(g, x, y, r, colour) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = colour; g.fill(); g.lineWidth = r * 0.45; g.strokeStyle = '#1c2430'; g.stroke(); }
function arrow(g, x, y, r, yaw) {
  g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI); g.beginPath(); g.moveTo(0, -r * 1.3); g.lineTo(r, r); g.lineTo(0, r * 0.45); g.lineTo(-r, r); g.closePath();
  g.fillStyle = '#ff5a3c'; g.fill(); g.lineWidth = r * 0.3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}
export function miniMap(p, yaw, goal, foes) {
  base ||= drawMap();
  const g = $('mini').getContext('2d'), S = 320, zoom = 2.7, bx = at(p.x, base.width), by = at(p.z, base.width), px = base.width / SIZE * zoom;
  g.fillStyle = '#2f8f97'; g.fillRect(0, 0, S, S);
  g.imageSmoothingEnabled = true; g.drawImage(base, S / 2 - bx * zoom, S / 2 - by * zoom, base.width * zoom, base.width * zoom);
  for (const f of foes) pin(g, S / 2 + (f.x - p.x) * px, S / 2 + (f.z - p.z) * px, 6, '#c24bd6');
  if (goal) { let dx = (goal.x - p.x) * px, dy = (goal.z - p.z) * px; const d = Math.hypot(dx, dy), m = Math.min(1, 134 / (d || 1)); pin(g, S / 2 + dx * m, S / 2 + dy * m, 11, '#ffd166'); }
  arrow(g, S / 2, S / 2, 14, yaw);
}
export function bigMap(p, yaw, goal, fires, npcs) {
  base ||= drawMap();
  const g = $('mapView').getContext('2d'), S = 840, span = 316, at = v => (v + span / 2) / span * S, cut = base.width * span / SIZE, off = (base.width - cut) / 2;
  g.drawImage(base, off, off, cut, cut, 0, 0, S, S);
  for (const f of fires) pin(g, at(f.x), at(f.z), 8, '#ff8a3c');
  for (const n of npcs) pin(g, at(n.x), at(n.z), 6, '#fff4e2');
  g.textAlign = 'center'; g.lineJoin = 'round'; g.font = '400 30px Caprasimo, Georgia, serif';
  for (const q of Object.values(PLACE)) { const x = at(q.x), y = at(q.z) + (q === PLACE.light ? 58 : -44); g.lineWidth = 8; g.strokeStyle = '#0c3440'; g.strokeText(q.name, x, y); g.fillStyle = '#fff4e2'; g.fillText(q.name, x, y); }
  if (goal) pin(g, at(goal.x), at(goal.z), 14, '#ffd166');
  arrow(g, at(p.x), at(p.z), 16, yaw);
}
