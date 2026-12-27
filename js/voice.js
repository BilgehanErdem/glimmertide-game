// Recorded voices for everyone you talk to. Each person has one recording in audio/, and lines.js says where every line is in it.
import { sound, player } from './audio.js';
import { LINES } from './lines.js';
import ash from '../audio/ash.mp3';
import bram from '../audio/bram.mp3';
import cogsworth from '../audio/cogsworth.mp3';
import cole from '../audio/cole.mp3';
import finn from '../audio/finn.mp3';
import guide from '../audio/guide.mp3';
import goat from '../audio/goat.mp3';
import maren from '../audio/maren.mp3';
import marina from '../audio/marina.mp3';
import moth from '../audio/moth.mp3';
import nadia from '../audio/nadia.mp3';
import nils from '../audio/nils.mp3';
import pell from '../audio/pell.mp3';
import penny from '../audio/penny.mp3';
import stella from '../audio/stella.mp3';
import teller from '../audio/teller.mp3';
import tilly from '../audio/tilly.mp3';
import toffee from '../audio/toffee.mp3';

const FILES = { ash, bram, cogsworth, cole, finn, goat, guide, maren, marina, moth, nadia, nils, pell, penny, stella, teller, tilly, toffee }, KEY = 'glimmertide-voices', ready = {};
const GUIDE = /^(Welcome to GlimmerTide|You reached level 10!)$/; // these speak with the tutorial's voice
const COUNTED = { '@down': /^\d+ down/, '@beaten': /^\d+ of \d+ dungeons/ }; // lines that begin with a number

let on = true, turn = 0, playing = [], ear = null, wave = null; try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* on */ }
export const voices = () => on;
export const speaking = () => playing.length > 0;
export function loudness() { // how loud the voice is right now, 0 to 1, for the mouths
  if (!playing.length || !ear) return 0; ear.getFloatTimeDomainData(wave); let sum = 0; for (const v of wave) sum += v * v; return Math.min(1, Math.sqrt(sum / wave.length) * 4.5);
}
export function quiet() { turn++; for (const s of playing) { s.onended = null; try { s.stop(); } catch { /* already over */ } } playing = []; }
export function setVoices(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* fine without */ } if (!v) quiet(); }

export function clips(who, text) { // the pieces of recording that say these words, or none
  const [file, rows] = LINES[GUIDE.test(who) ? 'Tutorial' : who] || LINES.teller, flame = /^The \w+ flame to wake is the (\w+)\./.exec(text);
  const found = [rows.find(([k]) => (COUNTED[k] ? COUNTED[k].test(text) : text.startsWith(k))), flame && rows.find(([k]) => k === `=${flame[1]}`)].filter(Boolean);
  return { file, rows: found };
}
export async function speak(who, text) {
  quiet(); const { ac, out } = player(); if (!on || !sound.on || !ac) return;
  const { file, rows } = clips(who, text), mine = turn; if (!rows.length) return;
  try {
    const buffer = await (ready[file] ||= ac.decodeAudioData(FILES[file].slice().buffer)); if (mine !== turn) return; // they walked on while it was loading
    if (!ear) { ear = ac.createAnalyser(); ear.fftSize = 1024; wave = new Float32Array(1024); const g = ac.createGain(); g.gain.value = 1.5; ear.connect(g).connect(out); }
    let at = ac.currentTime + 0.02;
    for (const [, from, len] of rows) { const s = ac.createBufferSource(); s.buffer = buffer; s.connect(ear); s.start(at, from, len); at += len + 0.05; playing.push(s); s.onended = () => { playing = playing.filter(p => p !== s); }; }
  } catch { delete ready[file]; /* the words on screen are enough */ }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
addEventListener('pagehide', quiet);
