// Music and effects are synthesised here. Only the voices are recordings, see voice.js.
let ac, out, musicBus, next = 0, step = 0, timer;
export const sound = { on: true, mood: 'calm' };

export function startAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = sound.on ? 0.5 : 0; out.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.32;
    const echo = ac.createDelay(1), fb = ac.createGain(); echo.delayTime.value = 0.36; fb.gain.value = 0.32;
    musicBus.connect(out); musicBus.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(out);
    next = ac.currentTime + 0.2; timer = setInterval(schedule, 90);
  } catch { ac = null; }
}
export const player = () => ({ ac, out }); // for the recorded voices
export function setSound(on) { sound.on = on; if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.05); }
export function hush(quiet) { if (ac) quiet ? ac.suspend() : ac.resume(); }

function tone(f, at, len, vol, type = 'triangle', bus = out, slide) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.02);
}
let noiseBuf;
function hiss(at, len, vol, freq, bus = out) {
  if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(bus); s.start(at); s.stop(at + len);
}

const hz = n => 440 * 2 ** ((n - 69) / 12);
const SONG = {
  calm: { bpm: 84, chords: [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 67], [45, 57, 61, 64, 69]], arp: [0, 2, 3, 4, 3, 2, 4, 3], tune: [78, 0, 0, 76, 74, 0, 71, 0, 74, 0, 0, 0, 69, 0, 71, 0, 74, 0, 76, 0, 78, 0, 0, 81, 76, 0, 0, 0, 0, 0, 0, 0] },
  boss: { bpm: 138, chords: [[38, 50, 53, 57, 62], [38, 50, 53, 57, 62], [34, 46, 53, 58, 62], [36, 48, 55, 58, 61]], arp: [0, 1, 0, 2, 0, 3, 1, 4], tune: [74, 0, 73, 74, 0, 0, 69, 0, 70, 0, 69, 65, 0, 0, 0, 0, 74, 0, 77, 0, 76, 0, 74, 0, 73, 0, 0, 69, 0, 0, 0, 0] },
  dungeon: { bpm: 100, chords: [[40, 52, 55, 59, 64], [38, 50, 53, 57, 62], [36, 48, 52, 55, 60], [35, 47, 51, 54, 59]], arp: [0, 3, 2, 4, 0, 3, 1, 4], tune: [76, 0, 0, 0, 75, 0, 76, 0, 0, 0, 71, 0, 0, 0, 0, 0, 72, 0, 0, 0, 71, 0, 67, 0, 0, 0, 66, 0, 0, 0, 0, 0] },
  isle: { bpm: 92, chords: [[45, 57, 60, 64, 69], [41, 53, 57, 60, 65], [43, 55, 59, 62, 67], [40, 52, 55, 59, 64]], arp: [0, 2, 4, 3, 1, 3, 4, 2], tune: [76, 0, 74, 0, 72, 0, 0, 0, 69, 0, 72, 0, 0, 0, 0, 0, 74, 0, 71, 0, 67, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0] },
  sea: { bpm: 116, chords: [[48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [45, 57, 60, 64, 69], [41, 53, 57, 60, 65]], arp: [0, 2, 3, 4, 2, 3, 4, 3], tune: [79, 0, 0, 76, 0, 0, 72, 0, 74, 0, 76, 0, 74, 0, 0, 0, 76, 0, 0, 72, 0, 0, 69, 0, 72, 0, 74, 0, 72, 0, 0, 0] },
  dawn: { bpm: 96, chords: [[50, 57, 62, 66, 69], [55, 59, 62, 67, 71], [57, 61, 64, 69, 73], [50, 62, 66, 69, 74]], arp: [0, 2, 3, 4, 3, 4, 2, 3], tune: [74, 0, 78, 0, 81, 0, 0, 78, 79, 0, 83, 0, 81, 0, 0, 0, 85, 0, 83, 0, 81, 0, 76, 0, 78, 0, 74, 0, 0, 0, 0, 0] },
};
function schedule() {
  if (!sound.on || ac.state !== 'running') { next = Math.max(next, ac.currentTime + 0.1); return; }
  if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.3) {
    const s = SONG[sound.mood], beat = 30 / s.bpm, ch = s.chords[Math.floor(step / 8) % 4], i = step % 8, boss = sound.mood === 'boss';
    tone(hz(ch[s.arp[i]] + 12), next, beat * 1.8, 0.16, 'triangle', musicBus);
    if (i === 0) { tone(hz(ch[0]), next, beat * 7, 0.3, 'sine', musicBus); for (const n of ch.slice(1, 4)) tone(hz(n), next, beat * 7.5, 0.05, 'sawtooth', musicBus); }
    const play = boss || Math.floor(step / 32) % 2; // the tune rests every other round
    const n = s.tune[step % 32]; if (n && play) tone(hz(n), next, beat * 2.4, 0.15, boss ? 'square' : 'sine', musicBus);
    if (boss) { if (i % 4 === 0) tone(120, next, 0.16, 0.8, 'sine', musicBus, 42); if (i % 4 === 2) hiss(next, 0.1, 0.35, 2400, musicBus); }
    step++; next += beat;
  }
}

const FX = {
  jump: t => tone(280, t, 0.16, 0.16, 'square', out, 560),
  flap: t => tone(420, t, 0.2, 0.16, 'triangle', out, 880),
  land: t => hiss(t, 0.08, 0.16, 300),
  swing: t => hiss(t, 0.14, 0.3, 1500),
  hit: t => { hiss(t, 0.1, 0.5, 700); tone(200, t, 0.12, 0.35, 'square', out, 70); },
  pop: t => { tone(300, t, 0.2, 0.3, 'triangle', out, 900); hiss(t, 0.15, 0.3, 1200); },
  hurt: t => { tone(320, t, 0.28, 0.3, 'sawtooth', out, 90); },
  shell: t => { tone(988, t, 0.09, 0.2, 'square'); tone(1319, t + 0.07, 0.22, 0.2, 'square'); },
  block: t => { hiss(t, 0.08, 0.5, 900); tone(240, t, 0.14, 0.35, 'triangle', out, 150); },
  parry: t => { [1568, 2093, 3136].forEach(f => tone(f, t, 0.5, 0.18, 'triangle')); hiss(t, 0.12, 0.5, 3500); tone(140, t, 0.25, 0.5, 'sine', out, 50); },
  heal: t => [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.08, 0.25, 0.22)),
  talk: t => tone(360 + Math.random() * 120, t, 0.05, 0.08, 'triangle'),
  bounce: t => tone(170, t, 0.35, 0.4, 'sine', out, 720),
  dodge: t => hiss(t, 0.22, 0.25, 900),
  bolt: t => { tone(900, t, 0.25, 0.25, 'sawtooth', out, 220); },
  fire: t => { hiss(t, 0.4, 0.4, 500); tone(330, t, 0.3, 0.2, 'triangle', out, 660); },
  wrong: t => { tone(196, t, 0.25, 0.3, 'square'); tone(147, t + 0.2, 0.4, 0.3, 'square'); },
  chest: t => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 0.22, 'square')),
  shard: t => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + i * 0.13, 0.9, 0.24)),
  slam: t => { tone(110, t, 0.5, 0.9, 'sine', out, 30); hiss(t, 0.4, 0.7, 200); },
  roar: t => { tone(95, t, 1.2, 0.5, 'sawtooth', out, 45); hiss(t, 1.1, 0.5, 260); },
};
[523, 659, 784, 988].forEach((f, i) => { FX['bell' + i] = t => { tone(f, t, 1.1, 0.34, 'sine'); tone(f * 2.76, t, 0.5, 0.1, 'sine'); }; });
[60, 62, 64, 65, 67, 69, 71, 72].forEach((n, i) => { FX['note' + i] = t => { tone(hz(n), t, 0.8, 0.35, 'triangle'); tone(hz(n + 12), t, 0.4, 0.1, 'sine'); }; });
FX.level = t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.4, 0.26, 'square'));
export function sfx(name) { if (ac && sound.on && ac.state === 'running') FX[name](ac.currentTime); }
