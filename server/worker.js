// GlimmerTide multiplayer: one small room per friend code. It passes players' positions along and stores nothing.
import { DurableObject } from 'cloudflare:workers';
const MAX = 8, SIZE = 700, CALL = 8000, RATE = 25; // players in a room, bytes in a message, bytes in a voice chat call, messages a second
const CODE = /^[A-Z2-9]{5}$/;
const cleanName = s => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Explorer';
const cleanLook = l => { const o = {}; for (const k of ['skin', 'hair', 'scarf']) o[k] = Number.isInteger(l?.[k]) && l[k] >= 0 && l[k] < 50 ? l[k] : 0; for (const k of ['who', 'style', 'outfit']) o[k] = /^[a-z]{1,16}$/.test(l?.[k]) ? l[k] : ''; return o; };
const cleanPlace = p => Array.isArray(p) && p.length === 7 && p.every(v => Number.isFinite(v) && Math.abs(v) < 1e5) ? p : null;

export class Room extends DurableObject {
  rate = new Map();
  async fetch() {
    const all = this.ctx.getWebSockets(), [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (all.length >= MAX) { server.send('{"t":"full"}'); server.close(4001, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    server.serializeAttachment({ i: crypto.randomUUID().slice(0, 8) });
    return new Response(null, { status: 101, webSocket: client });
  }
  others(ws, text) { for (const o of this.ctx.getWebSockets()) if (o !== ws && o.deserializeAttachment()?.n) try { o.send(text); } catch { /* it is closing */ } }
  webSocketMessage(ws, text) {
    const me = ws.deserializeAttachment(); if (!me) return;
    if (typeof text !== 'string' || text.length > CALL) return ws.close(1009, 'too big');
    const now = Date.now(), r = this.rate.get(me.i) ?? { at: now, n: 0 }; if (now - r.at > 1000) { r.at = now; r.n = 0; } r.n++; this.rate.set(me.i, r);
    if (r.n > RATE) { if (r.n > RATE * 8) ws.close(1008, 'too fast'); return; }
    let m; try { m = JSON.parse(text); } catch { return; }
    if (text.length > SIZE && m?.t !== 'rtc') return ws.close(1009, 'too big');
    if (m?.t === 'hi') {
      const fresh = !me.n; me.n = cleanName(m.n); me.l = cleanLook(m.l); me.p = cleanPlace(m.p) ?? me.p; ws.serializeAttachment(me);
      if (fresh) ws.send(JSON.stringify({ t: 'all', i: me.i, all: this.ctx.getWebSockets().filter(o => o !== ws).map(o => o.deserializeAttachment()).filter(a => a?.n) }));
      this.others(ws, JSON.stringify({ t: 'hi', i: me.i, n: me.n, l: me.l, p: me.p }));
    } else if (m?.t === 'at' && me.n) { const p = cleanPlace(m.p); if (p) this.others(ws, JSON.stringify({ t: 'at', i: me.i, p })); }
    else if (m?.t === 'rtc' && me.n && m.d && typeof m.d === 'object') { // two players setting up voice chat with each other; the voices themselves never come through here
      const out = JSON.stringify({ t: 'rtc', i: me.i, d: { k: String(m.d.k).slice(0, 8), ...(typeof m.d.sdp === 'string' && { sdp: m.d.sdp }) } });
      if (m.to === '*') this.others(ws, out); else for (const o of this.ctx.getWebSockets()) if (o !== ws && o.deserializeAttachment()?.i === m.to) try { o.send(out); } catch { /* it is closing */ }
    }
  }
  gone(ws) { const me = ws.deserializeAttachment(); if (!me?.n) return; this.rate.delete(me.i); ws.serializeAttachment(null); this.others(ws, JSON.stringify({ t: 'bye', i: me.i })); }
  webSocketClose(ws) { this.gone(ws); try { ws.close(); } catch { /* already closed */ } }
  webSocketError(ws) { this.gone(ws); }
}
export default {
  async fetch(req, env) {
    const code = new URL(req.url).pathname.match(/^\/room\/([^/]+)$/)?.[1];
    if (!code) return new Response('GlimmerTide multiplayer is running.');
    if (!CODE.test(code)) return new Response('Bad code', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Open this from the game.', { status: 426 });
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
  },
};
