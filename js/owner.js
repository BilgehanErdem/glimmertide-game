// Endless hearts and endless golden shells, for the owner of the game. Inside Claude the owner's own character has them; anywhere else they open with the secret code, once on each computer.
import { opens } from './secret.js';
import { STARS } from './star.js';

const KEY = 'glimmertide-owner', HEARTS = 'glimmertide-owner-hearts';
const read = k => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private browsing */ } };
let open = read(KEY) === '1', hearts = read(HEARTS) !== '0';

export function makeOwner(S) { // S() is the character being played
  const on = () => open || (!!window.claude && STARS.some(h => h.from === S().id));
  return {
    on, hearts: () => on() && hearts,
    setHearts(v) { hearts = v; write(HEARTS, v ? '1' : '0'); },
    unlock(code) { if (!opens(code)) return false; open = true; write(KEY, '1'); return true; },
    pay(cost) { if (on()) return true; if (S().coins < cost) return false; S().coins -= cost; return true; }, // false when there are too few shells
    purse: () => (on() ? 'endless' : S().coins),
  };
}
