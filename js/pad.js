// Playing with a controller: a Steam Deck, or any pad the browser knows. Buttons are turned into the same key names the keyboard uses,
// menus are walked with the stick or the D-pad, and names and codes are typed on a keyboard drawn by the game.
import * as UI from './ui.js';
import { sfx } from './audio.js';
const { $ } = UI;

const PLAY = ['Space', 'ShiftLeft', 'KeyJ', 'KeyE', 'KeyC', 'KeyR', 'KeyF', 'KeyQ', 'KeyL', 'Escape', 'KeyV', '', 'KeyM', 'KeyB', 'Digit1', 'Digit2']; // in the standard order: A B X Y, shoulders, triggers, View, Menu, sticks, D-pad
const LAYERS = ['secret', 'friends', 'move', 'cast', 'worlds', 'book', 'bigMap', 'pause', 'ending', 'dress', 'titleScreen']; // the one on top comes first
const seen = e => !!e && !e.hidden && e.getClientRects().length > 0, typed = e => e?.matches?.('textarea,input:not([type=range])');
const kindOf = id => (/054c|playstation|dualsense|dualshock/i.test(id) ? 'ps' : /28de|valve|steam/i.test(id) ? 'steam' : 'xbox');

export function makePad(W) { // W: P, view, pads, keys, press, mode, spin, skips (a tutorial is running)
  let was = [], held = [], moved = false, wait = 0, dir = '', there = false;

  /* ---------- keyboard on the screen ---------- */
  const ROWS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm-.!'].map(r => [...r]).concat([['Shift', 'Space', 'Delete', 'Paste', 'Done']]);
  let into = null, row = 1, col = 0, big = false, fresh = false;
  function open(el) {
    into = el; row = 1; col = 0; el.focus(); fresh = !!el.value && el.selectionStart === 0 && el.selectionEnd === el.value.length;
    big = !el.value && ['heroName', 'nick'].includes(el.id); $('osk').hidden = false; draw(); $('osk').scrollIntoView?.({ block: 'end' });
  }
  function close() {
    const el = into; into = null; $('osk').hidden = true; if (!el?.isConnected) return;
    const list = items(top()), next = list[list.indexOf(el) + 1]; el.blur(); (next?.isConnected ? next : items(top())[0])?.focus(); // leaving the box keeps what was typed
  }
  function put(value) { const el = into, max = el.maxLength > 0 ? el.maxLength : 1e6; el.value = value.slice(0, max); fresh = false; el.dispatchEvent(new Event('input', { bubbles: true })); draw(); }
  async function hit(k) {
    if (!into) return; sfx('talk'); const old = fresh ? '' : into.value;
    if (k === 'Shift') { big = !big; return draw(); } if (k === 'Done') return close(); if (k === 'Delete') return put(fresh ? '' : old.slice(0, -1)); if (k === 'Space') return put(`${old} `);
    if (k === 'Paste') { try { const text = await navigator.clipboard.readText(); if (into) put(old + text.trim()); } catch { $('oskText').textContent = 'Pasting is not allowed here'; } return; }
    const c = big ? k.toUpperCase() : k; if (big) big = false; put(old + c);
  }
  function draw() {
    const v = into.type === 'password' ? '•'.repeat(into.value.length) : into.id === 'codeIn' ? into.value.toUpperCase() : into.value; $('oskText').textContent = v.length > 40 ? `…${v.slice(-40)}` : v || ' ';
    $('oskKeys').replaceChildren(...ROWS.map((r, y) => { const line = document.createElement('div'); line.append(...r.map((k, x) => { const b = document.createElement('button'); b.tabIndex = -1; b.textContent = k.length === 1 && big ? k.toUpperCase() : k; b.classList.toggle('at', y === row && x === col); b.onmousedown = e => e.preventDefault(); b.onclick = () => hit(k); return b; })); return line; }));
  }
  function type(d, on) {
    if (d) {
      const from = ROWS[row].length; if (d === 'up' || d === 'down') { row = (row + (d === 'up' ? ROWS.length - 1 : 1)) % ROWS.length; const to = ROWS[row].length; if (to !== from) col = Math.min(to - 1, Math.floor((col + 0.5) * to / from)); }
      else col = (col + (d === 'left' ? from - 1 : 1)) % from; draw();
    }
    if (on(0)) hit(ROWS[row][col]); else if (on(1) || on(9)) close(); else if (on(2)) hit('Delete'); else if (on(3)) hit('Space'); else if (on(4) || on(5)) hit('Shift');
  }

  /* ---------- menus ---------- */
  const top = () => LAYERS.map($).find(seen);
  const items = layer => (layer ? [...layer.querySelectorAll('button,a[href],input,textarea')].filter(e => seen(e) && !e.disabled) : []);
  const scroller = layer => [$('bookList'), layer, layer.firstElementChild].find(e => e && layer.contains(e) && seen(e) && e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY !== 'visible');
  function go(layer, d) {
    const list = items(layer), at = document.activeElement; if (!list.includes(at)) { (list.find(e => e.classList.contains('big')) || list[0])?.focus(); return; }
    if (at.type === 'range' && (d === 'left' || d === 'right')) { d === 'left' ? at.stepDown() : at.stepUp(); at.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = at.getBoundingClientRect(), side = d === 'left' || d === 'right', way = d === 'left' || d === 'up' ? -1 : 1; let best = null, least = 1e9;
    for (const e of list) {
      if (e === at) continue; const b = e.getBoundingClientRect();
      const ahead = side ? (b.left + b.right - a.left - a.right) / 2 * way : (b.top + b.bottom - a.top - a.bottom) / 2 * way; if (ahead < 6) continue;
      const gap = side ? Math.max(0, a.top - b.bottom + 4, b.top - a.bottom + 4) : Math.max(0, a.left - b.right, b.left - a.right), off = side ? Math.abs(b.top + b.bottom - a.top - a.bottom) / 2 : Math.abs(b.left + b.right - a.left - a.right) / 2;
      if (side && gap > 0) continue; const score = ahead + gap * 1.5 + off * 0.35; if (score < least) { least = score; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); sfx('talk'); } else if (!side) scroller(layer)?.scrollBy(0, way * 140);
  }
  function menu(layer, d, on, look, dt) {
    if (UI.pad && !items(layer).includes(document.activeElement)) go(layer, 'down'); else if (d) go(layer, d); // something is always chosen
    if (look.y) scroller(layer)?.scrollBy(0, look.y * 900 * dt); if (look.x && layer.id === 'dress') W.spin(look.x * 3 * dt);
    const at = document.activeElement;
    if (on(0)) { if (typed(at)) open(at); else at.click(); }
    else if (on(1)) { if (layer.id === 'ending') $('onward').click(); else W.press('Escape'); }
    else if (on(3) && layer.id === 'bigMap' && seen($('mapWide'))) $('mapWide').click();
    else if (on(9)) { if (layer.id === 'pause') W.press('Escape'); else if (layer.id === 'dress') $('dressDone').click(); else if (layer.id === 'titleScreen') $('start').click(); }
    else if (on(8) && layer.id === 'book' || on(12) && layer.id === 'bigMap') W.press('Escape');
  }

  /* ---------- every frame ---------- */
  function release() { for (const k of held) if (k) W.keys.delete(k); held = []; if (moved) { W.pads.x = W.pads.z = 0; moved = false; } }
  const strong = (list, i) => list.reduce((v, p) => (Math.abs(p.axes[i] || 0) > Math.abs(v) ? p.axes[i] : v), 0);
  function stick(x, y, dead = 0.17) { const m = Math.hypot(x, y); if (m < dead) return { x: 0, y: 0, m: 0 }; const k = Math.min(1, (m - dead) / (0.95 - dead)); return { x: x / m * k, y: y / m * k, m: k }; }
  function run(dt) {
    let all = []; try { all = [...navigator.getGamepads()].filter(p => p?.connected && p.axes.length > 3 && p.buttons.length > 9); } catch { /* not allowed in this window */ }
    if (!all.length || (!UI.deck && !document.hasFocus())) { release(); was = []; if (there && !all.length) { there = false; if (W.mode() === 'play') W.press('Escape'); } return; } // unplugged in the middle of a game: pause
    there = true;
    const now = PLAY.map((_, i) => all.some(p => { const b = p.buttons[i]; return b && (b.pressed || b.value > 0.5); })), on = i => now[i] && !was[i];
    const left = stick(strong(all, 0), strong(all, 1)), right = stick(strong(all, 2), strong(all, 3));
    if (now.some((v, i) => v && !was[i]) || left.m > 0.3 || right.m > 0.3) { UI.setPad(kindOf(all.find(p => p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.3))?.id || all[0].id)); document.body.classList.add('nomouse'); }
    // the D-pad or the left stick as four directions, repeating while held
    const d0 = now[12] || left.y < -0.6 ? 'up' : now[13] || left.y > 0.6 ? 'down' : now[14] || left.x < -0.6 ? 'left' : now[15] || left.x > 0.6 ? 'right' : '';
    let d = ''; if (d0 !== dir) { dir = d = d0; wait = 0.38; } else if (dir && (wait -= dt) < 0) { d = dir; wait = 0.11; }
    const layer = top();
    if (into && !seen(into)) { into = null; $('osk').hidden = true; }
    if (into) { release(); type(d, on); } else if (layer) { release(); menu(layer, d, on, right, dt); }
    else if (W.mode() === 'film') { release(); if ([0, 1, 2, 3, 9].some(on)) W.press('Space'); }
    else if (UI.talking()) { release(); if (d === 'up' || d === 'down') W.press(d === 'up' ? 'ArrowUp' : 'ArrowDown'); if (on(0) || on(3)) W.press('Enter'); else if (on(1) || on(2)) W.press('Space'); }
    else {
      if (left.m || moved) { W.pads.x = left.x; W.pads.z = left.y; moved = left.m > 0; }
      if (right.m) { const s = +$('sens').value * dt; W.view.yaw -= right.x * Math.abs(right.x) * 3.4 * s; W.view.pitch = Math.min(1.25, Math.max(-0.35, W.view.pitch + right.y * Math.abs(right.y) * 2.1 * s)); W.view.idle = 0; }
      PLAY.forEach((k, i) => {
        if (i === 8 && W.skips()) k = 'KeyX';
        if (!now[i] && held[i]) { W.keys.delete(held[i]); held[i] = ''; }
        if (!on(i)) return; if (i === 11) { W.view.yaw = W.P.yaw + Math.PI; W.view.pitch = 0.3; return; } // press the right stick: look where the hero looks
        held[i] = k; W.keys.add(k); W.press(k);
      });
    }
    was = now;
  }
  return { run, buzz(power, ms) { if (!UI.pad) return; try { for (const p of navigator.getGamepads()) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power * 0.6 })?.catch?.(() => {}); } catch { /* no motors */ } } };
}
