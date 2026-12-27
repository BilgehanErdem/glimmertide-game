// The big lists: levels, chapters, dungeons, boats and which outfits are earned where.
export const MAXLV = 60;
export const need = lv => 30 + lv * 12; // experience to go from this level to the next
export const power = lv => 1 + (lv - 1) * 0.1; // how much harder you hit
export const hearts = lv => Math.floor(lv / 5); // extra hearts from levels
export const RIDE_LV = 10;
// Creatures you can ride, the level they come at, how fast they fly, and what they shoot. Keep the order: friends' games count on it.
export const RIDES = [
  { id: 'dragon', name: 'Dragon', lv: 10, speed: 27, shot: '#ff8a3c', text: 'who breathes fire' },
  { id: 'owl', name: 'Owl', lv: 10, speed: 27, shot: '#bfe6ff', text: 'who throws moonlight' },
  { id: 'bee', name: 'Giant Bee', lv: 15, speed: 28, shot: '#ffd166', text: 'who shoots honey' },
  { id: 'pegasus', name: 'Pegasus', lv: 20, speed: 31, shot: '#ff9fe4', text: 'who gallops on air' },
  { id: 'ray', name: 'Sky Ray', lv: 26, speed: 32, shot: '#7fe0ff', text: 'who flies and also swims' },
  { id: 'griffin', name: 'Griffin', lv: 32, speed: 34, shot: '#ffe45c', text: 'half eagle, half lion' },
  { id: 'phoenix', name: 'Phoenix', lv: 38, speed: 36, shot: '#ff5a2c', shots: 2, text: 'who throws two fireballs' },
  { id: 'whale', name: 'Cloud Whale', lv: 45, speed: 33, shot: '#e4f6ff', shots: 3, text: 'who blows three bubbles at once' },
  { id: 'serpent', name: 'Sky Serpent', lv: 52, speed: 42, shot: '#7dffa8', shots: 3, text: 'the fastest of them all' },
];
export const rideOf = id => RIDES.find(r => r.id === id);

// Attack names are explained in dungeon.js. The third and fourth join in when the boss gets weaker.
export const CHAPTERS = [
  { name: 'Under Pebble Island', place: 'Pebble Island', theme: 'under' },
  { name: 'The Fire Below', place: 'Ember Isle', theme: 'fire' },
  { name: 'Things That Go Bump', place: 'Gloomcap Isle', theme: 'gloom' },
  { name: 'The Long Winter', place: 'Frostbell Isle', theme: 'ice' },
  { name: 'The Falling Stars', place: 'Starfall Isle', theme: 'star' },
  { name: 'The Drowned Reef', place: 'Coral Isle', theme: 'sea' },
  { name: 'Sugar Trouble', place: 'Candy Isle', theme: 'candy' },
  { name: 'Secrets in the Sand', place: 'Sunscorch Isle', theme: 'sand' },
  { name: 'The Runaway Machines', place: 'Gearworks Isle', theme: 'gear' },
  { name: 'The Last Dragon', place: 'Dragonspire Isle', theme: 'spire' },
];
// rooms: f fight, c crystals, t tiles, b bells, g gap, s spikes, o stars and a spinning beam, r rolling boulders. path: which way each next room lies (last one leads to the boss). Go north in and out of s and r rooms.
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
  // The five outer islands: five dungeons each.
  { id: 'jelly', name: 'Jellyfish Grotto', boss: 'Madame Wobble', title: 'She Stings When She Laughs', need: 12, gives: 15, rooms: 'foc', path: 'NEN', foes: ['fish', 'urchin', 'fish'], moves: ['spiral', 'hunt', 'nova', 'rain'], hp: 102, r: 2, colour: '#ff8fd0' },
  { id: 'octo', name: 'Sunken Galleon', boss: 'Captain Inky', title: 'Eight Arms, Eight Grudges', need: 14, gives: 17, rooms: 'fgof', path: 'NWNN', foes: ['bones', 'fish', 'crab'], moves: ['swipe', 'goo', 'bowl', 'summon'], hp: 109, r: 2.2, colour: '#8f66d8' },
  { id: 'puffer', name: 'Bubble Caves', boss: 'Professor Puff', title: 'He Knows Everything, Loudly', need: 17, gives: 20, rooms: 'fbrf', path: 'NNNE', foes: ['urchin', 'fish', 'crab'], moves: ['stomp', 'nova', 'boomerang', 'fan'], hp: 118, r: 2.1, colour: '#ffcf5a' },
  { id: 'eel', name: 'Lightning Trench', boss: 'Voltina', title: 'The Living Lightning', need: 20, gives: 23, rooms: 'fstf', path: 'NNEN', foes: ['fish', 'wisp', 'urchin'], moves: ['beam', 'charge', 'burrow', 'hunt'], hp: 128, r: 1.9, colour: '#4fb0ff' },
  { id: 'turtle', name: 'Turtle Temple', boss: 'Grandpa Shellby', title: 'Nine Hundred Years Grumpy', need: 23, gives: 26, rooms: 'fogcf', path: 'NENWN', foes: ['crab', 'urchin', 'fish'], moves: ['quake', 'stomp', 'bowl', 'march'], hp: 138, r: 2.5, colour: '#7fd08a' },
  { id: 'ginger', name: 'Gingerbread House', boss: 'Big Crumbs', title: 'Nobody Eats Him Twice', need: 21, gives: 24, rooms: 'frof', path: 'NNEN', foes: ['cookie', 'gumdrop', 'cookie'], moves: ['leap', 'boomerang', 'summon', 'charge'], hp: 131, r: 2, colour: '#d9964a' },
  { id: 'cupcake', name: 'Runaway Bakery', boss: 'Lady Frosting', title: 'Sweet on the Outside', need: 24, gives: 27, rooms: 'ftbf', path: 'NENN', foes: ['gumdrop', 'cookie', 'gumdrop'], moves: ['rain', 'goo', 'stomp', 'fan'], hp: 141, r: 2.2, colour: '#ff9fcb' },
  { id: 'gummy', name: 'Gummy Swamp', boss: 'Gummo', title: 'The Bear Who Bounces Back', need: 27, gives: 30, rooms: 'fgcf', path: 'NWNN', foes: ['gumdrop', 'gumdrop', 'shroom'], moves: ['stomp', 'leap', 'bowl', 'goo'], hp: 150, r: 2.2, colour: '#7fe05f' },
  { id: 'lolly', name: 'Lollipop Circus', boss: 'Twirly Pop', title: 'The Clown Prince of Sugar', need: 30, gives: 33, rooms: 'fosf', path: 'NNNW', foes: ['cookie', 'bat', 'gumdrop'], moves: ['boomerang', 'blink', 'spiral', 'bowl'], hp: 160, r: 1.9, colour: '#ff5fa8' },
  { id: 'choco', name: 'Chocolate Castle', boss: 'Count Cocoa', title: 'He Only Bites After Midnight', need: 33, gives: 36, rooms: 'fcrgf', path: 'NNNEN', foes: ['bat', 'cookie', 'gumdrop'], moves: ['blink', 'hunt', 'swipe', 'summon'], hp: 170, r: 2, colour: '#b5672f' },
  { id: 'scorp', name: 'Scorpion Pit', boss: 'King Stinger', title: 'Lord of the Long Tail', need: 31, gives: 34, rooms: 'fsof', path: 'NNEN', foes: ['scarab', 'bat', 'scarab'], moves: ['burrow', 'swipe', 'goo', 'charge'], hp: 163, r: 2.3, colour: '#ffa03c' },
  { id: 'mummy', name: "Mummy's Tomb", boss: 'King Wraps', title: 'Asleep for Too Long', need: 34, gives: 37, rooms: 'ftrf', path: 'NNNN', foes: ['wrapped', 'scarab', 'wrapped'], moves: ['summon', 'hunt', 'pull', 'march'], hp: 173, r: 1.8, colour: '#e8dcaa' },
  { id: 'cactus', name: 'Cactus Canyon', boss: 'Sheriff Spike', title: 'This Desert Is Not Big Enough', need: 37, gives: 40, rooms: 'frbf', path: 'NNEN', foes: ['scarab', 'imp', 'wrapped'], moves: ['fan', 'boomerang', 'charge', 'nova'], hp: 182, r: 1.9, colour: '#8fd05a' },
  { id: 'sphinx', name: 'Riddle Pyramid', boss: 'Riddlepaws', title: 'The Cat With All the Questions', need: 39, gives: 42, rooms: 'fbtcf', path: 'NENWN', foes: ['wrapped', 'scarab', 'wisp'], moves: ['quake', 'beam', 'leap', 'rain'], hp: 189, r: 2.4, colour: '#ffd166' },
  { id: 'genie', name: 'Lamp of Wishes', boss: 'Jinx', title: 'Your Wish Is His Lunch', need: 42, gives: 45, rooms: 'fogof', path: 'NWNEN', foes: ['wisp', 'wrapped', 'imp'], moves: ['blink', 'spiral', 'hunt', 'pull'], hp: 198, r: 1.8, colour: '#5fc8ff' },
  { id: 'jack', name: 'The Toy Box', boss: 'Jack Boing', title: 'Guess When He Pops', need: 41, gives: 44, rooms: 'focf', path: 'NENN', foes: ['windup', 'drone', 'windup'], moves: ['stomp', 'blink', 'boomerang', 'bowl'], hp: 195, r: 2, colour: '#ff5f5f' },
  { id: 'tin', name: 'Tin Barracks', boss: 'Colonel Tin', title: 'Forward, March!', need: 43, gives: 46, rooms: 'frtf', path: 'NNEN', foes: ['windup', 'bones', 'windup'], moves: ['march', 'swipe', 'charge', 'summon'], hp: 202, r: 1.8, colour: '#ff6a5c' },
  { id: 'train', name: 'Runaway Railway', boss: 'Big Chuff', title: 'He Has Never Once Stopped', need: 46, gives: 49, rooms: 'fsrgf', path: 'NNNEN', foes: ['drone', 'windup', 'imp'], moves: ['charge', 'bowl', 'rain', 'stomp'], hp: 211, r: 2.4, colour: '#5fd08a' },
  { id: 'scrap', name: 'Robot Scrapyard', boss: 'Scrapjaw', title: 'Built From Everything You Lost', need: 48, gives: 51, rooms: 'fobcf', path: 'NWNEN', foes: ['drone', 'windup', 'drone'], moves: ['swipe', 'fan', 'quake', 'hunt'], hp: 218, r: 2.2, colour: '#ff9a4a' },
  { id: 'zero', name: 'Laser Lab', boss: 'Unit Zero', title: 'It Is Watching You', need: 51, gives: 54, rooms: 'fotgf', path: 'NENWN', foes: ['drone', 'drone', 'windup'], moves: ['beam', 'hunt', 'spiral', 'bowl', 'nova'], hp: 227, r: 2.1, colour: '#ff4f5f' },
  { id: 'griffin', name: 'Griffin Roost', boss: 'Goldbeak', title: 'Shadow Over the Mountain', need: 52, gives: 55, rooms: 'fgof', path: 'NENN', foes: ['drakeling', 'bat', 'armour'], moves: ['charge', 'leap', 'rain', 'fan'], hp: 230, r: 2.2, colour: '#ffd98a' },
  { id: 'hollow', name: 'Haunted Armory', boss: 'Sir Hollow', title: 'There Is Nobody Inside', need: 54, gives: 57, rooms: 'frcsf', path: 'NNNNE', foes: ['armour', 'wisp', 'armour'], moves: ['swipe', 'blink', 'march', 'boomerang'], hp: 237, r: 2, colour: '#b985ff' },
  { id: 'hydra', name: 'Hydra Swamp', boss: 'Triple Trouble', title: 'Three Heads, No Manners', need: 56, gives: 59, rooms: 'fbogf', path: 'NWNEN', foes: ['shroom', 'drakeling', 'urchin'], moves: ['fan', 'goo', 'hunt', 'stomp'], hp: 243, r: 2.6, colour: '#4fe0a0' },
  { id: 'snap', name: 'Midnight Garden', boss: 'Madame Snapdragon', title: 'Do Not Smell the Flowers', need: 58, gives: 60, rooms: 'ftosf', path: 'NENNN', foes: ['shroom', 'drakeling', 'wisp'], moves: ['march', 'pull', 'goo', 'spiral'], hp: 250, r: 2, colour: '#ff5f9f' },
  { id: 'dusk', name: 'The Last Lair', boss: 'Duskfang', title: 'The Last Dragon', need: 60, gives: 60, rooms: 'frobgf', path: 'NNNENN', foes: ['drakeling', 'armour', 'drakeling', 'wisp'], moves: ['stomp', 'beam', 'charge', 'hunt', 'rain', 'quake'], hp: 256, r: 2.7, colour: '#c79bff' },
].map((d, n) => ({ ...d, n, ch: n < 15 ? Math.floor(n / 3) : 2 + Math.floor(n / 5), k: n < 15 ? n % 3 : n % 5 })).map(d => ({ ...d, hard: [0, 1, 2, 3, 4, 1, 2, 3, 3, 4][d.ch] })); // ch chapter, k place in it, hard 0 to 4

export const BOATS = [
  { id: 'row', name: 'Rowboat', cost: 10, speed: 9, size: 1, guns: 0, text: 'Small, slow and yours.' },
  { id: 'sail', name: 'Sailboat', cost: 50, speed: 15, size: 1.35, guns: 0, text: 'Twice as fast, with a real sail.' },
  { id: 'cutter', name: 'Pirate Cutter', cost: 140, speed: 20, size: 1.8, guns: 1, text: 'Two masts and a cannon. Click to fire.' },
  { id: 'galleon', name: 'Royal Galleon', cost: 320, speed: 26, size: 2.5, guns: 3, text: 'The biggest ship on the sea. Three cannons at once.' },
];
// How the newer outfits are earned: by boss, by level, or bought from Penny.
export const LEVEL_OUTFITS = { ace: 10, ninja: 20, wizard: 30, dino: 40, robot: 50, legend: 60 };
export const SHOP_OUTFITS = { cat: 15, bunny: 25, flower: 30, candy: 40, astro: 70, disco: 100 };
