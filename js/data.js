// The big lists: levels, chapters, dungeons, boats and which outfits are earned where.
export const MAXLV = 60;
export const need = lv => 30 + lv * 12; // experience to go from this level to the next
export const power = lv => 1 + (lv - 1) * 0.1; // how much harder you hit
export const hearts = lv => Math.floor(lv / 5); // extra hearts from levels
export const RIDE_LV = 10;

// Attack names are explained in dungeon.js. The third and fourth join in when the boss gets weaker.
export const CHAPTERS = [
  { name: 'Under Pebble Island', place: 'Pebble Island', theme: 'under' },
  { name: 'The Fire Below', place: 'Ember Isle', theme: 'fire' },
  { name: 'Things That Go Bump', place: 'Gloomcap Isle', theme: 'gloom' },
  { name: 'The Long Winter', place: 'Frostbell Isle', theme: 'ice' },
  { name: 'The Falling Stars', place: 'Starfall Isle', theme: 'star' },
];
// rooms: f fight, c crystals, t tiles, b bells, g gap, s spikes. path: which way each next room lies (last one leads to the boss).
export const DUNGEONS = [
  { id: 'slime', name: 'Slime Cellar', boss: 'King Gloop', title: 'Ruler of the Slime Cellar', need: 1, gives: 5, rooms: 'fcf', path: 'NEN', foes: ['gloop', 'gloop', 'bat'], moves: ['leap', 'summon', 'goo', 'fan'], hp: 60, r: 2.4, colour: '#b45cc6' },
  { id: 'crab', name: 'Pincer Cove', boss: 'Captain Pinch', title: 'Terror of the Tide Pools', need: 5, gives: 7, rooms: 'fgtf', path: 'NWNN', foes: ['crab', 'crab', 'bones'], moves: ['swipe', 'fan', 'charge', 'rain'], hp: 72, r: 2.5, colour: '#ff7350' },
  { id: 'root', name: 'Rootmaze', boss: 'Old Thornroot', title: 'The Tree That Walks', need: 7, gives: 10, rooms: 'fsbf', path: 'NENN', foes: ['shroom', 'gloop', 'bat'], moves: ['march', 'swipe', 'rain', 'summon'], hp: 84, r: 2.2, colour: '#8fcf5a' },
  { id: 'mine', name: 'Cinder Mine', boss: 'Magmaw', title: 'The Mountain With Teeth', need: 10, gives: 13, rooms: 'fgcf', path: 'NWNN', foes: ['bones', 'imp', 'bat'], moves: ['goo', 'leap', 'march', 'boomerang'], hp: 96, r: 2.6, colour: '#ff7a2c' },
  { id: 'kitchen', name: "Dragon's Kitchen", boss: 'Chef Scorch', title: 'You Are on the Menu', need: 13, gives: 16, rooms: 'ftsf', path: 'NENE', foes: ['imp', 'imp', 'gloop'], moves: ['fan', 'boomerang', 'rain', 'nova'], hp: 106, r: 1.9, colour: '#ffb13d' },
  { id: 'heart', name: 'Volcano Heart', boss: 'Blazewing', title: 'The Bird of Embers', need: 16, gives: 19, rooms: 'fgbsf', path: 'NWNNE', foes: ['imp', 'bat', 'bones'], moves: ['charge', 'spiral', 'nova', 'rain'], hp: 116, r: 2.1, colour: '#ff5a3c' },
  { id: 'web', name: 'Cobweb Attic', boss: 'Lady Silk', title: 'Queen of a Thousand Threads', need: 19, gives: 22, rooms: 'fcsf', path: 'NENN', foes: ['bat', 'shroom', 'bat'], moves: ['leap', 'goo', 'summon', 'fan'], hp: 126, r: 2.4, colour: '#d9a2ff' },
  { id: 'manor', name: 'Boo Manor', boss: 'Baron Boo', title: 'The Host With No Feet', need: 22, gives: 25, rooms: 'fbtf', path: 'NWWN', foes: ['wisp', 'bones', 'bat'], moves: ['blink', 'spiral', 'summon', 'nova'], hp: 136, r: 1.9, colour: '#9be8ff' },
  { id: 'clock', name: 'Clockwork Tower', boss: 'Tick Tock', title: 'The Knight Out of Time', need: 25, gives: 28, rooms: 'fsgcf', path: 'NENEN', foes: ['bones', 'bones', 'wisp'], moves: ['beam', 'boomerang', 'charge', 'nova'], hp: 146, r: 2.1, colour: '#ffd166' },
  { id: 'palace', name: 'Frozen Palace', boss: 'Queen Icicle', title: 'Her Majesty of the Cold', need: 28, gives: 32, rooms: 'ftgf', path: 'NWNN', foes: ['wisp', 'bones', 'wisp'], moves: ['fan', 'quake', 'blink', 'spiral'], hp: 156, r: 1.8, colour: '#8fe6ff' },
  { id: 'den', name: 'Yeti Den', boss: 'Big Flurry', title: 'He Just Wants a Snowball Fight', need: 32, gives: 36, rooms: 'fscgf', path: 'NENNW', foes: ['crab', 'bat', 'shroom'], moves: ['boomerang', 'leap', 'swipe', 'rain'], hp: 166, r: 2.5, colour: '#bfe6ff' },
  { id: 'crystal', name: 'Crystal Deep', boss: 'Prisma', title: 'The Serpent of Glass', need: 36, gives: 40, rooms: 'fcbgf', path: 'NWNWN', foes: ['wisp', 'shroom', 'crab'], moves: ['burrow', 'beam', 'nova', 'march'], hp: 176, r: 2.2, colour: '#7dffd6' },
  { id: 'storm', name: 'Storm Temple', boss: 'Stormhorn', title: 'Thunder on Four Hooves', need: 40, gives: 45, rooms: 'fgsbf', path: 'NENNE', foes: ['imp', 'wisp', 'bones'], moves: ['charge', 'rain', 'quake', 'nova'], hp: 188, r: 2.5, colour: '#8fb8ff' },
  { id: 'moon', name: 'Moonlit Burrow', boss: 'Sir Hopsalot', title: 'Hammer of the Moon', need: 45, gives: 50, rooms: 'ftcsf', path: 'NWNNN', foes: ['bat', 'gloop', 'shroom'], moves: ['leap', 'swipe', 'spiral', 'burrow'], hp: 200, r: 2, colour: '#fff0b0' },
  { id: 'throne', name: 'Star Throne', boss: 'The Star Eater', title: 'He Is Still Hungry', need: 50, gives: 55, rooms: 'fgbstf', path: 'NENWNN', foes: ['imp', 'bones', 'wisp', 'bat'], moves: ['pull', 'beam', 'rain', 'quake', 'spiral'], hp: 220, r: 2.6, colour: '#ff8fe0' },
].map((d, n) => ({ ...d, n, ch: Math.floor(n / 3) }));

export const BOATS = [
  { id: 'row', name: 'Rowboat', cost: 10, speed: 9, size: 1, guns: 0, text: 'Small, slow and yours.' },
  { id: 'sail', name: 'Sailboat', cost: 50, speed: 15, size: 1.35, guns: 0, text: 'Twice as fast, with a real sail.' },
  { id: 'cutter', name: 'Pirate Cutter', cost: 140, speed: 20, size: 1.8, guns: 1, text: 'Two masts and a cannon. Click to fire.' },
  { id: 'galleon', name: 'Royal Galleon', cost: 320, speed: 26, size: 2.5, guns: 3, text: 'The biggest ship on the sea. Three cannons at once.' },
];
// How the newer outfits are earned: by boss, by level, or bought from Penny.
export const LEVEL_OUTFITS = { ace: 10, ninja: 20, wizard: 30, dino: 40, robot: 50, legend: 60 };
export const SHOP_OUTFITS = { cat: 15, bunny: 25, flower: 30, candy: 40, astro: 70, disco: 100 };
