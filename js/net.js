// Multiplayer connection. On claude.ai the page's own live room carries it; anywhere else, the GlimmerTide server does.
// Everything received comes from other people's machines, so it is checked here before the game uses it.
const SERVER = 'wss://glimmertide-mp.bilgehane.workers.dev';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), v => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = s => String(s).toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5);
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Explorer';
const place = p => Array.isArray(p) && p.length === 7 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5) ? p : null;

export const net = { code: '', id: '', on: false, state: 'off', peers: new Map(), change: () => {}, heard: () => {} }; // peers: id -> {name, look, p}
let link = null, me = null, lastP = '', lastSent = 0, turn = 0;
const put = (id, n, look, p) => { const o = net.peers.get(id); net.peers.set(id, { name: cleanName(n), look: look && typeof look === 'object' ? look : {}, p: place(p) ?? o?.p ?? null, at: performance.now() }); };
const status = (s, why) => { net.state = s; net.on = s === 'on'; net.change(why); };

function viaServer(code, mine) {
  const base = window.__mpServer || SERVER; let ws, stop = false, tries = 0, timer = 0;
  const open = () => {
    ws = new WebSocket(`${base}/room/${code}`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', ...me }));
    ws.onmessage = e => {
      if (mine !== turn) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'full') { stop = true; leave('full'); }
      else if (m.t === 'all') { tries = 0; net.id = String(m.i); net.peers.clear(); for (const a of Array.isArray(m.all) ? m.all : []) put(String(a.i), a.n, a.l, a.p); status('on'); }
      else if (m.t === 'hi') { put(String(m.i), m.n, m.l, m.p); net.change(); }
      else if (m.t === 'at') { const o = net.peers.get(String(m.i)), p = place(m.p); if (o && p) { o.p = p; o.at = performance.now(); } }
      else if (m.t === 'rtc') net.heard(String(m.i), m.d);
      else if (m.t === 'bye') { net.peers.delete(String(m.i)); net.change(); }
    };
    ws.onclose = () => { if (stop || mine !== turn) return; if (++tries > 6) return leave('lost'); net.peers.clear(); status('joining'); timer = setTimeout(open, Math.min(8000, 500 * 2 ** tries)); };
  };
  open();
  return { hi: () => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'hi', ...me })), at: p => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'at', p })), rtc: (to, d) => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'rtc', to, d })), close() { stop = true; clearTimeout(timer); ws.close(); }, idle: 5000 };
}
async function viaRoom(code, mine) {
  const lobby = await window.claude.use('room'); if (mine !== turn) return null;
  if (!lobby) throw new Error('none');
  const room = await lobby.join('tide-' + code.toLowerCase()); if (mine !== turn) { room.leave(); return null; }
  const hi = () => room.presence({ n: me.n, l: me.l, p: me.p }).catch(() => {});
  room.onPeers(c => {
    if (mine !== turn) return; const n = net.peers.size;
    for (const q of c.left) net.peers.delete(q.peer);
    for (const q of [...c.joined, ...c.updated]) if (!q.sameTab && q.kind === 'viewer' && q.presence.n && (net.peers.has(q.peer) || net.peers.size < 12)) { const o = net.peers.get(q.peer); put(q.peer, q.presence.n, q.presence.l, q.presence.p); if (!o || JSON.stringify(o.look) !== JSON.stringify(q.presence.l) || o.name !== cleanName(q.presence.n)) net.change(); }
    if (net.peers.size !== n) net.change();
  }, () => { if (mine === turn) leave('lost'); });
  room.on('voice', q => { if (mine === turn && !q.sameTab && q.kind === 'viewer' && (q.data?.to === '*' || q.data?.to === net.id)) net.heard(q.peer, q.data.d); }, () => {});
  const self = () => { net.id = room.peers().find(q => q.sameTab)?.peer || net.id; }; self(); room.onPeers(self);
  hi(); status('on');
  return { hi, at: p => room.presence({ p }).catch(() => {}), rtc: (to, d) => room.emit('voice', { to, d }).catch(() => {}), close: () => room.leave().catch(() => {}), idle: 1e9 };
}
export async function join(code, name, look, p) {
  leave(); const mine = ++turn; net.code = code; me = { n: cleanName(name), l: look, p }; net.name = me.n; status('joining');
  net.quiet = !!window.claude?.use && !window.__mpServer; // the live room only speaks up when something changes
  try {
    const l = window.claude?.use && !window.__mpServer ? await viaRoom(code, mine) : viaServer(code, mine);
    if (mine === turn) link = l;
  } catch { if (mine === turn) leave('none'); }
}
export function leave(why = '') { turn++; const l = link; link = null; l?.close(); net.peers.clear(); net.code = ''; lastP = ''; if (net.state !== 'off') status('off', why); }
export function restyle(look) { if (!me) return; me = { ...me, l: look }; if (net.on) link?.hi(); }
export const signal = (to, d) => { if (net.on) link?.rtc(to, d); }; // helps two friends start talking
export function send(p) { // about ten times a second while something changes
  const now = performance.now(); if (!net.on || !link || now - lastSent < 95) return;
  const s = JSON.stringify(p); if (s === lastP && now - lastSent < link.idle) return;
  lastP = s; lastSent = now; me.p = p; link.at(p);
}
