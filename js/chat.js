// Voice chat. Friends' computers talk to each other directly; the group connection only helps them find each other.
// Off until you press the button. The microphone also moves your character's mouth.
import { net, signal } from './net.js';

const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
export const chat = { on: false, busy: false, muted: false, why: '', change: () => {} };
const links = new Map(); // friend's id -> { pc, audio, ear }
let mic = null, ac = null, own = null, turn = 0;

/* ---------- listening to a voice, for the mouth ---------- */
function makeEar(stream) {
  const from = ac.createMediaStreamSource(stream), node = ac.createAnalyser(); node.fftSize = 1024; node.smoothingTimeConstant = 0.35; from.connect(node);
  return { from, node, bins: new Uint8Array(node.frequencyBinCount), wave: new Uint8Array(node.fftSize), open: 0, wide: 0 };
}
function hear(ear, dt) { // open: how loud, wide: from "oo" (0) to "ee" (1)
  ear.node.getByteTimeDomainData(ear.wave); ear.node.getByteFrequencyData(ear.bins);
  let sum = 0; for (const v of ear.wave) sum += (v - 128) ** 2; const loud = Math.sqrt(sum / ear.wave.length) / 128, hz = ac.sampleRate / ear.node.fftSize;
  const band = (a, b) => { let s = 0, n = 0; for (let i = Math.floor(a / hz); i < b / hz && i < ear.bins.length; i++) { s += ear.bins[i]; n++; } return n ? s / n : 0; };
  const low = band(200, 750), mid = band(750, 1600), high = band(1700, 3600), all = low + mid + high || 1, k = 1 - Math.exp(-dt * 26);
  const open = loud < 0.012 ? 0 : Math.min(1, (loud - 0.012) * 9) * (0.7 + 0.9 * mid / all);
  ear.open += (Math.min(1, open) - ear.open) * k; ear.wide += (Math.min(1, high / all * 2.6) - ear.wide) * k; return ear;
}
export const myMouth = dt => (own && !chat.muted ? hear(own, dt) : null);
export const mouthOf = (id, dt) => { const l = links.get(id); return l?.ear ? hear(l.ear, dt) : null; };
export const linked = id => links.get(id)?.pc.connectionState || '';

/* ---------- connections ---------- */
function drop(id) { const l = links.get(id); if (!l) return; links.delete(id); l.pc.onconnectionstatechange = l.pc.ontrack = null; l.pc.close(); l.ear?.from.disconnect(); if (l.audio) { l.audio.pause(); l.audio.srcObject = null; } chat.change(); }
function connect(id) {
  drop(id); const pc = new RTCPeerConnection({ iceServers: ICE }), l = { pc, audio: null, ear: null }; links.set(id, l);
  pc.ontrack = e => { const s = e.streams[0] || new MediaStream([e.track]); l.audio = new Audio(); l.audio.srcObject = s; l.audio.autoplay = true; l.audio.play().catch(() => {}); l.ear = makeEar(s); chat.change(); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') l.failed = true; chat.change(); };
  for (const t of mic.getTracks()) pc.addTrack(t, mic);
  return l;
}
async function describe(pc, make) { // one message with everything in it, so nothing can arrive out of order
  const opus = RTCRtpReceiver.getCapabilities?.('audio')?.codecs.filter(c => /opus/i.test(c.mimeType)); if (opus?.length) for (const t of pc.getTransceivers()) t.setCodecPreferences?.(opus);
  await pc.setLocalDescription(await pc[make]());
  if (pc.iceGatheringState !== 'complete') await new Promise(done => { const t = setTimeout(done, 1800); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); });
  return pc.localDescription.sdp;
}
async function offer(id) { const { pc } = connect(id); try { const sdp = await describe(pc, 'createOffer'); if (links.get(id)?.pc === pc) signal(id, { k: 'offer', sdp }); } catch { drop(id); } }
net.heard = async (id, m) => {
  if (!chat.on || !net.peers.has(id) || !m || typeof m !== 'object') return; const l = links.get(id), sdp = typeof m.sdp === 'string' ? m.sdp : '';
  try {
    if (m.k === 'here') { if (!l || l.pc.connectionState !== 'connected') offer(id); } // someone turned their voice on: call them
    else if (m.k === 'gone') drop(id);
    else if (m.k === 'offer' && sdp) {
      if (l && l.pc.signalingState !== 'stable' && net.id < id) return; // both called at once: one of the two gives way
      const { pc } = connect(id); await pc.setRemoteDescription({ type: 'offer', sdp }); const back = await describe(pc, 'createAnswer'); if (links.get(id)?.pc === pc) signal(id, { k: 'answer', sdp: back });
    } else if (m.k === 'answer' && sdp && l?.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription({ type: 'answer', sdp });
  } catch { drop(id); }
};
let was = false;
export function chatNow() { // called whenever the group changes
  for (const id of links.keys()) if (!net.on || !net.peers.has(id)) drop(id);
  if (net.on && !was && chat.on) signal('*', { k: 'here' }); was = net.on;
}

/* ---------- the button ---------- */
const WHY = { NotAllowedError: 'The microphone is not allowed here. Allow it for this game, or use the Windows game.', NotFoundError: 'No microphone was found. Plug one in and try again.' };
export async function setChat(on) {
  const mine = ++turn;
  if (!on) {
    if (chat.on && net.on) signal('*', { k: 'gone' }); chat.on = chat.busy = false; for (const id of [...links.keys()]) drop(id);
    own?.from.disconnect(); own = null; mic?.getTracks().forEach(t => t.stop()); mic = null; return chat.change();
  }
  if (chat.on || chat.busy) return; chat.busy = true; chat.why = ''; chat.change();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (mine !== turn) return s.getTracks().forEach(t => t.stop());
    mic = s; own = makeEar(s); chat.on = true; chat.busy = false; hush(false); s.getTracks()[0].onended = () => setChat(false); if (net.on) signal('*', { k: 'here' });
  } catch (e) { if (mine !== turn) return; chat.busy = false; chat.why = WHY[e.name] || 'The microphone could not start. Close other apps that use it and try again.'; }
  chat.change();
}
export function hush(v) { chat.muted = v; mic?.getAudioTracks().forEach(t => { t.enabled = !v; }); chat.change(); }
