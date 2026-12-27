// Spoken voices for everyone you talk to. The computer's own voices do the reading, so nothing has to be downloaded.
import { sound } from './audio.js';

const synth = window.speechSynthesis, KEY = 'glimmertide-voices';
// [woman's or man's voice, pitch, speed]
const CAST = {
  'Keeper Maren': ['f', 0.85, 0.95], Pell: ['m', 1.05, 1.08], Tilly: ['f', 1.7, 1.12], 'Old Bram': ['m', 0.7, 0.9], 'Mountain Goat': ['m', 1.6, 0.85],
  'Finn the Mapmaker': ['m', 1.3, 1.1], Penny: ['f', 1.3, 1.1], 'Cole the Smith': ['m', 0.6, 1], 'Granny Moth': ['f', 0.7, 0.85], Nils: ['m', 0.9, 0.95], Stella: ['f', 1.45, 1],
  Marina: ['f', 1.1, 1], 'Uncle Toffee': ['m', 1.2, 1], 'Nadia the Digger': ['f', 0.95, 1.12], 'Tilly Sprocket': ['f', 1.5, 1.2], 'Ash the Watcher': ['m', 0.5, 0.85],
}, TELLER = ['m', 0.75, 0.9]; // stone tablets, shards and other magic
const WOMAN = /female|zira|hazel|susan|heera|catherine|linda|jenny|aria|michelle|sonia|libby|natasha|clara|ava|emma|samantha|karen|moira|tessa|fiona|victoria|allison|google us english/i;
const MAN = /\bmale|david|mark\b|george|james|richard|ravi|sean|guy|ryan|liam|william|andrew|brian|christopher|eric|roger|steffan|daniel|alex\b|fred|oliver|thomas|rishi/i;

let on = true, now = null, started = false; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* on */ }
export const voices = () => on;
export const speaking = () => started; // true once a voice is really heard
export function quiet() { now = null; started = false; try { synth?.cancel(); } catch { /* no voices here */ } }
export function setVoices(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* fine without */ } if (!v) quiet(); }

function voiceFor(who, kind) { // the same person always gets the same voice
  const all = synth.getVoices().filter(v => /^en\b/i.test(v.lang)), fit = all.filter(v => (kind === 'f' ? WOMAN.test(v.name) : !WOMAN.test(v.name) && MAN.test(v.name))), list = fit.length ? fit : all;
  let n = 0; for (const c of who) n = (n * 31 + c.charCodeAt(0)) >>> 0; return list[n % list.length];
}
export function speak(who, text) {
  quiet(); if (!on || !sound.on || !synth) return;
  try {
    const [kind, pitch, rate] = CAST[who] || TELLER, u = new SpeechSynthesisUtterance(text.replace(/\?\?\?/g, 'the nameless monster')), v = voiceFor(who, kind);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.pitch = pitch; u.rate = rate; now = u; // kept, or some browsers drop it halfway
    u.onstart = () => { if (now === u) started = true; }; u.onend = u.onerror = () => { if (now === u) quiet(); }; synth.speak(u);
  } catch { /* the words on screen are enough */ }
}
try { synth?.getVoices(); } catch { /* some browsers load the list on the first ask */ }
document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
addEventListener('pagehide', quiet);
