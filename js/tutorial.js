// Lessons for new players. Each one waits until you have really done the thing it teaches.
import * as UI from './ui.js';
import { speak, quiet } from './voice.js';
const $ = id => document.getElementById(id);
export const TITLE = 'Welcome to GlimmerTide';

// [what to do, the keys (as on a keyboard; UI.key turns them into controller buttons), the same on a touch screen, how to tell that it was done: gets the running totals of this lesson]
const LESSONS = [
  ['First, look around', [['Mouse']], 'Slide your finger over the screen', q => q.turned > 1.6],
  ['Go for a little walk', [['W'], ['A'], ['S'], ['D']], 'Push the left circle', q => q.walked > 7],
  ['Now jump', [['Space']], 'Tap Jump', q => q.jumps > 0],
  ['Swing your sword three times', [['Click']], 'Tap Sword', q => q.swings > 2],
  ['Hold up your shield to block. Lift it at the last moment and enemies fall over', [['Right click', 'hold']], 'Hold Block', q => q.blocked > 0.6],
  ['Parry. Do it just before an enemy hits you', [['C']], 'Tap Parry', q => q.parries > 0],
  ['Dodge out of the way', [['Shift']], 'Tap Dodge', q => q.dodges > 0],
  ['Open your map and close it again', [['M']], 'Tap the round map', q => q.map > 1],
  ['Follow the golden marker and talk to Keeper Maren', [['E', 'when you are close']], 'Tap the button that appears when you are close', q => q.met],
];

export function makeTutorial(W) { // W.S().lesson: not there = never asked, a number = that lesson is running, -1 = finished or not wanted
  const { P, view } = W; let q = null, was = null, shown = -2, said = -2, cheer = 0; UI.onPad(() => { shown = -3; });
  const at = () => W.S().lesson ?? -1, fresh = () => ({ turned: 0, walked: 0, jumps: 0, swings: 0, blocked: 0, parries: 0, dodges: 0, map: 0, met: false, wait: 0.5 });
  const now = () => ({ yaw: view.yaw, pitch: view.pitch, x: P.x, z: P.z, up: !P.grounded && P.vy > 2, swing: P.swing, parry: P.parry > 0, dodge: P.dodge > 0 });
  function go(n) { W.S().lesson = n; q = fresh(); was = null; W.store(); }
  function stop() { if (at() < 0) return; go(-1); quiet(); paint(); UI.toast(UI.touch ? 'Tutorial skipped. You can start it again in the pause menu.' : `Tutorial skipped. Press ${UI.key('Esc')} to find it again in the menu.`, 4500); }
  function paint() {
    const n = at(), on = n >= 0 && W.mode() === 'play' && !W.busy() && !UI.talking(); $('lesson').hidden = !on; document.body.classList.toggle('lesson', on); if (!on || shown === n) return on; shown = n;
    const [text, keys, touch] = LESSONS[n]; $('lessonCount').textContent = `Tutorial, ${n + 1} of ${LESSONS.length}`; $('lessonText').textContent = text;
    const list = !UI.pad ? keys : n === 1 ? [['Walk']] : n === 7 ? [['M', 'opens it, '], ['Shift', 'closes it']] : keys;
    $('lessonKeys').replaceChildren(...(UI.touch ? [touch] : list.flatMap(([k, more]) => { const b = document.createElement('kbd'); b.textContent = UI.key(k); return more ? [b, ` ${more}`] : [b]; })));
    if (said !== n) speak('Tutorial', text); said = n; return on;
  }
  return {
    get on() { return at() >= 0; }, stop,
    asks() { said = -2; const s = W.S(); return s.lesson === undefined && !s.did && !s.stage && s.lv === 1 && !s.won.length; }, // only somebody who has not done anything yet
    ask(then) {
      UI.ask(TITLE, 'Do you want to see the tutorial?', [
        ['Yes, show me the tutorial', () => { shown = -2; go(0); then(true); }],
        ["No, I don't want a tutorial", () => { go(-1); then(false); }],
      ]);
    },
    start() { shown = said = -2; go(0); },
    map() { if (q && at() === 7) q.map++; }, // called when the map opens and closes
    run(dt) {
      if (cheer > 0 && !UI.talking() && (cheer -= dt) <= 0) { UI.toast(UI.touch ? 'You finished the tutorial! Have a great adventure!' : `You finished the tutorial! Press ${UI.key('Esc')} to see all the controls.`, 6000); speak('Tutorial', 'You finished the tutorial'); W.sfx('shard'); }
      const n = at(); if (n < 0) { if (shown !== -2) { paint(); shown = -2; } return; }
      q ||= fresh(); if (n === 8 && UI.talking() && UI.talker() === 'Keeper Maren') q.met = true;
      if (!paint() && !q.met) { was = null; return; }
      const s = now(); if (was) {
        q.turned += Math.abs(s.yaw - was.yaw) + Math.abs(s.pitch - was.pitch); q.walked += Math.min(1, Math.hypot(s.x - was.x, s.z - was.z)); if (s.up && !was.up) q.jumps++;
        if (s.swing > was.swing) q.swings++; if (P.block && !s.parry) q.blocked += dt; if (s.parry && !was.parry) q.parries++; if (s.dodge && !was.dodge) q.dodges++;
      } was = s;
      // somebody who has already met Keeper Maren does not have to walk back to her
      if (!LESSONS[n][3](q) || (q.wait -= dt) > 0) return;
      if (n + 1 < LESSONS.length - (W.S().stage > 0 ? 1 : 0)) { W.sfx('chest'); go(n + 1); } else { go(-1); cheer = 0.6; }
    },
  };
}
