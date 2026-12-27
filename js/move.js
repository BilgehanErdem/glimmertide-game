// Characters and worlds as one piece of text, to carry them from one copy of the game to another.
export const SITE = 'https://bilgehanerdem.github.io/glimmertide-game/', onSite = SITE.startsWith(location.origin);
const TAG = 'GT1.';
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function pack(game) {
  const b = await through(new TextEncoder().encode(JSON.stringify(game)), new CompressionStream('deflate-raw')); let s = ''; for (const c of b) s += String.fromCharCode(c);
  return TAG + btoa(s).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export async function unpack(text) { // null when it is not a whole code
  const code = /GT1\.([\w-]+)/.exec(String(text).replace(/\s+/g, ''))?.[1]; if (!code || code.length > 4e5) return null;
  try {
    const raw = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await through(raw, new DecompressionStream('deflate-raw'))));
  } catch { return null; }
}

const ID = /^[\w-]{2,24}$/, isObj = o => !!o && typeof o === 'object' && !Array.isArray(o), kind = v => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
export const like = (o, model) => Object.fromEntries(Object.entries(o).filter(([k, v]) => Object.hasOwn(model, k) && (kind(v) === kind(model[k]) || model[k] === null))); // only the fields the game knows, each of the right kind
const ahead = (a, b) => a.lv - b.lv || a.xp - b.xp || a.did - b.did;

// Puts what was carried here next to what is already here. Nothing here is removed: a character that is in both places stays as the one who got further.
export function combine(here, there, model, spotKeys) {
  if (!isObj(there) || !Array.isArray(there.cast) || !Array.isArray(there.worlds)) return null;
  const { world: _, ...hero } = { ...model, lesson: 0, titled: 0 }, spotModel = { at: [], seen: 0, dun: null, ride: null, boss: null, ...model }, cast = [...here.cast], worlds = [...here.worlds], came = new Set();
  const people = there.cast.filter(c => isObj(c) && ID.test(c.id)).slice(0, 20).map(c => { const n = { ...hero, lesson: undefined, titled: undefined, ...like(c, hero) }; for (const k of spotKeys) delete n[k]; n.look = { ...hero.look, ...like(n.look, hero.look) }; n.name = n.name.slice(0, 14); return n; });
  for (const c of people) { const i = cast.findIndex(o => o.id === c.id); if (i < 0) { cast.push(c); came.add(c.id); } else if (ahead(c, cast[i]) >= 0) { cast[i] = c; came.add(c.id); } }
  for (const w of there.worlds.filter(w => isObj(w) && ID.test(w.id) && isObj(w.spots)).slice(0, 20)) {
    const spots = Object.fromEntries(Object.entries(w.spots).filter(([id, s]) => ID.test(id) && isObj(s)).map(([id, s]) => [id, Object.fromEntries(Object.entries(like(s, spotModel)).filter(([k]) => spotKeys.includes(k)))]));
    const i = worlds.findIndex(o => o.id === w.id); if (i < 0) { const name = String(w.name ?? '').slice(0, 24) || 'World'; worlds.push({ id: w.id, name: worlds.some(o => o.name === name) ? `${name} (moved)` : name, spots }); continue; }
    const mine = worlds[i].spots; worlds[i] = { ...worlds[i], spots: { ...spots, ...mine, ...Object.fromEntries(Object.entries(spots).filter(([id]) => came.has(id))) } };
  }
  const me = people.find(c => c.id === there.me) || people[0]; if (!me) return null;
  return { cast, worlds, me: cast.find(c => c.id === me.id), world: worlds.find(w => w.id === there.in) || worlds.find(w => w.spots[me.id]), people, places: there.worlds.length };
}
