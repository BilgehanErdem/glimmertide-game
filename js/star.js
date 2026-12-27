// Ready-made heroes that everybody gets, written like a saved character. `from` is the id of the character one was copied from, if it is known: that one takes the name too, once, and so does their world (`home`), and with `endless` they never run out of golden shells, which the copies do.
// Asked for by the people who make the game: each one can be played and customized by anybody, and deleted by nobody.
export const STARS = [
  {
    id: 'star-main-owner', from: 'c1lgvi1m', home: 'wlvfdf3i', homeName: 'Owners world', endless: true, name: 'Main owner', lv: 43, xp: 129, hp: 18, maxhp: 18, coins: 722, blade: 2, bought: 3, did: 4, lesson: -1,
    powers: {wood: true, ruins: true, peak: true}, mount: 'owl', rides: 7, boats: [3], boat: 3, bag: {apple: 49, water: 100}, look: {skin: 1, hair: 0, scarf: 4, style: 'long', outfit: 'angel', who: 'girl', glider: 'dragon', blade: 'ice'}, won: ['crab', 'slime', 'root', 'mine', 'kitchen', 'heart', 'web', 'manor', 'clock', 'palace', 'den', 'jelly', 'octo', 'puffer', 'eel', 'ginger'],
    outfits: ['traveller', 'sailor', 'ranger', 'explorer', 'frost', 'murkbane', 'dawn', 'royal', 'captain', 'angel', 'crab', 'slime', 'ace', 'root', 'mine', 'kitchen', 'ninja', 'heart', 'web', 'manor', 'clock', 'wizard', 'palace', 'den', 'jelly', 'octo', 'puffer', 'dino', 'eel', 'ginger', 'cat', 'bunny', 'flower', 'candy', 'astro', 'disco'],
    found: {shells: 37, chests: 6, hearts: 2},
  },
  {
    id: 'star-co-owner', name: 'Co-owner', lv: 33, hp: 11, maxhp: 11, did: 4, lesson: -1, powers: { wood: true, ruins: true, peak: true }, mount: 'ray', rides: 6,
    look: { who: 'boy', skin: 0, hair: 6, style: 'spiky', scarf: 0, outfit: 'angel', blade: 'light', glider: 'shell' },
    won: ['slime', 'crab', 'root', 'mine', 'kitchen', 'heart', 'web', 'manor', 'clock', 'jelly', 'turtle'],
    outfits: ['traveller', 'sailor', 'ranger', 'explorer', 'frost', 'royal', 'captain', 'murkbane', 'dawn', 'angel', 'slime', 'crab', 'root', 'mine', 'kitchen', 'heart', 'web', 'manor', 'clock', 'jelly', 'turtle', 'ace', 'ninja', 'wizard'],
  },
];
