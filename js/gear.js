// The newer outfits: one for every dungeon boss, six for levels and six from Penny's shop.
const { PI } = Math, GOLD = '#ffd166';
const spin = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * PI * 2, i)), two = fn => [-1, 1].flatMap(fn);
export function makeGear(G, dome) {
  const Z = [0, 0, 0];
  const H = { // things for the head
    crown: (c, gem) => [[G.cyl(0.38, 0.36, 0.14, 16), c, [0, 0.63, 0]], ...spin(6, a => [G.cone(0.1, 0.27, 5), c, [Math.sin(a) * 0.33, 0.81, Math.cos(a) * 0.33]]), ...spin(6, a => [G.ball(0.05, 7, 5), gem, [Math.sin(a) * 0.33, 0.96, Math.cos(a) * 0.33]])],
    iceCrown: c => [[G.cyl(0.38, 0.36, 0.1, 16), '#ffffff', [0, 0.61, 0]], ...spin(9, (a, i) => [G.cone(0.07, i % 3 ? 0.35 : 0.62, 4), c, [Math.sin(a) * 0.33, i % 3 ? 0.8 : 0.94, Math.cos(a) * 0.33], [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]])],
    witch: (c, band) => [[G.cyl(0.7, 0.74, 0.05, 18), c, [0, 0.54, 0]], [G.cone(0.38, 0.62, 12), c, [0, 0.86, 0]], [G.cone(0.17, 0.5, 9), c, [0.09, 1.2, -0.08], [-0.45, 0, -0.5]], [G.cyl(0.36, 0.395, 0.1, 14), band, [0, 0.62, 0]]],
    chef: c => [[G.cyl(0.37, 0.37, 0.3, 16), c, [0, 0.72, 0]], ...spin(6, a => [G.ball(0.21, 9, 7), c, [Math.sin(a) * 0.24, 0.95, Math.cos(a) * 0.24]]), [G.ball(0.26, 9, 7), c, [0, 1.02, 0]]],
    top: (c, band) => [[G.cyl(0.6, 0.6, 0.05, 20), c, [0, 0.55, 0]], [G.cyl(0.38, 0.34, 0.58, 16), c, [0, 0.85, 0]], [G.cyl(0.355, 0.36, 0.1, 16), band, [0, 0.64, 0]]],
    helm: (c, trim) => [[dome(0.49, 0.5), c, [0, 0.3, -0.03], [-0.2, 0, 0]], [G.ring(0.47, 0.04, 20), trim, [0, 0.42, -0.02], [PI / 2 - 0.2, 0, 0]], [G.ball(0.07, 7, 5), trim, [0, 0.8, -0.1]]],
    crest: c => [0, 1, 2, 3, 4].map(i => { const a = 0.6 - i * 0.45; return [G.cone(0.13, 0.36, 5), c, [0, 0.3 + Math.cos(a) * 0.6, Math.sin(a) * 0.6 - 0.05], [a, 0, 0], [0.5, 1, 1.3]]; }),
    horns: (c, s2 = 1) => two(s => [[G.cone(0.12, 0.42 * s2, 7), c, [s * 0.38, 0.66, 0], [0, 0, -s * 0.8]], [G.cone(0.085, 0.36 * s2, 6), c, [s * (0.5 + 0.06 * s2), 0.84 + 0.07 * s2, 0], [0, 0, -s * 0.1]]]),
    cat: (c, inner) => two(s => [[G.cone(0.16, 0.34, 4), c, [s * 0.25, 0.75, 0.02], [0, PI / 4, -s * 0.25], [1, 1, 0.6]], [G.cone(0.09, 0.22, 4), inner, [s * 0.25, 0.73, 0.08], [0, PI / 4, -s * 0.25], [1, 1, 0.5]]]),
    bunny: (c, inner) => two(s => [[G.pill(0.1, 0.44), c, [s * 0.17, 0.98, -0.04], [-0.1, 0, -s * 0.16], [1, 1, 0.6]], [G.pill(0.055, 0.36), inner, [s * 0.17, 0.98, 0.025], [-0.1, 0, -s * 0.16], [1, 1, 0.5]]]),
    hood: c => [[dome(0.5, 0.56), c, [0, 0.31, -0.07], [-0.42, 0, 0]]],
    eyes: c => two(s => [[G.ball(0.13, 9, 7), '#ffffff', [s * 0.19, 0.75, 0.2]], [G.ball(0.07, 7, 5), c, [s * 0.19, 0.76, 0.3]]]),
    many: c => [[-0.22, 0.56], [0.22, 0.56], [-0.08, 0.68], [0.08, 0.68], [-0.3, 0.7], [0.3, 0.7]].map(([x, y], i) => [G.ball(i < 4 ? 0.06 : 0.045, 7, 5), c, [x, y, 0.38 - Math.abs(y - 0.5) * 0.7]]),
    antenna: c => two(s => [[G.cyl(0.02, 0.02, 0.4, 5), '#6b7480', [s * 0.17, 0.84, 0], [0, 0, -s * 0.3]], [G.ball(0.08, 8, 6), c, [s * 0.24, 1.05, 0]]]),
    goggles: (c, lens) => [[G.ring(0.415, 0.035, 20), c, [0, 0.47, 0], [PI / 2 - 0.12, 0, 0]], ...two(s => [[G.cyl(0.13, 0.13, 0.09, 12), c, [s * 0.15, 0.54, 0.36], [PI / 2 - 0.35, 0, 0]], [G.cyl(0.095, 0.095, 0.11, 12), lens, [s * 0.15, 0.543, 0.365], [PI / 2 - 0.35, 0, 0]]])],
    cap: (c, trim) => [[dome(0.475, 0.44), c, [0, 0.3, -0.03], [-0.16, 0, 0]], [G.cyl(0.33, 0.36, 0.05, 16), trim, [0, 0.45, 0.4], [0.18, 0, 0], [1, 1, 0.8]], [G.ball(0.05, 6, 5), trim, [0, 0.78, -0.08]]],
    band: (c, knot) => [[G.ring(0.415, 0.05, 20), c, [0, 0.46, 0], [PI / 2 - 0.12, 0, 0]], ...(knot ? two(s => [[G.cone(0.08, 0.42, 4), c, [s * 0.09, 0.3, -0.48], [PI + 0.3, 0, s * 0.35], [1, 1, 0.4]]]) : [])],
    mask: c => [[G.ball(0.385, 14, 9), c, [0, 0.14, 0.035], Z, [1.03, 0.55, 1.03]]],
    flowers: cs => spin(9, (a, i) => [G.ball(0.1, 8, 6), cs[i % cs.length], [Math.sin(a) * 0.39, 0.55 - Math.cos(a) * 0.03, Math.cos(a) * 0.39]]).concat(spin(9, a => [G.ball(0.04, 6, 5), GOLD, [Math.sin(a) * 0.47, 0.57, Math.cos(a) * 0.47]])),
    bow: c => [...two(s => [[G.cone(0.17, 0.32, 5), c, [s * 0.17, 0.78, 0], [0, 0, s * PI / 2], [1, 1, 0.55]]]), [G.ball(0.08, 7, 5), '#fff4e2', [0, 0.78, 0.02]]],
    cap2: (c, dot) => [[dome(0.62, 0.5), c, [0, 0.42, -0.02], Z, [1, 0.8, 1]], ...spin(6, a => [G.ball(0.1, 7, 5), dot, [Math.sin(a) * 0.46, 0.67, Math.cos(a) * 0.46 - 0.02], Z, [1, 0.6, 1]]), [G.ball(0.13, 8, 6), dot, [0, 0.91, -0.02], Z, [1, 0.4, 1]]],
    halo: c => [[G.ring(0.34, 0.045, 24), c, [0, 0.98, -0.05], [PI / 2 - 0.15, 0, 0]]],
    stars: c => spin(7, a => [G.rock(0.075), c, [Math.sin(a) * 0.5, 0.72 + Math.sin(a * 3) * 0.08, Math.cos(a) * 0.5]]),
    flame: () => [...spin(8, (a, i) => [G.cone(0.13, i % 2 ? 0.42 : 0.6, 6), i % 2 ? '#ff8a3c' : '#ff5a2a', [Math.sin(a) * 0.27, 0.74 + (i % 2 ? 0 : 0.07), Math.cos(a) * 0.27 - 0.03], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35]]), [G.cone(0.2, 0.62, 7), GOLD, [0, 0.88, -0.03]]],
    leaves: c => spin(7, (a, i) => [G.ball(0.15, 7, 5), i % 2 ? c : '#b9e06f', [Math.sin(a) * 0.38, 0.58, Math.cos(a) * 0.38], [0, a, 0.6], [0.45, 1.2, 0.8]]),
    twigs: c => two(s => [[G.cyl(0.03, 0.045, 0.5, 5), c, [s * 0.26, 0.82, -0.05], [0, 0, -s * 0.45]], [G.cyl(0.02, 0.03, 0.26, 5), c, [s * 0.43, 0.94, -0.05], [0, 0, -s * 1.2]], [G.cyl(0.02, 0.03, 0.24, 5), c, [s * 0.27, 1.02, -0.05], [0, 0, s * 0.25]]]),
    gear: c => [[G.cyl(0.4, 0.4, 0.12, 16), c, [0, 0.66, 0]], ...spin(8, a => [G.box(0.13, 0.13, 0.14), c, [Math.sin(a) * 0.43, 0.66, Math.cos(a) * 0.43], [0, a, 0]]), [G.cyl(0.22, 0.24, 0.18, 12), '#8a5a2c', [0, 0.78, 0]]],
    bubble: c => [[G.ring(0.52, 0.055, 24), c, [0, 0.02, 0], [PI / 2, 0, 0]], [G.ring(0.55, 0.035, 26), '#ffffff', [0, 0.32, 0]], ...two(s => [[G.cyl(0.11, 0.11, 0.1, 10), c, [s * 0.52, 0.3, 0], [0, 0, PI / 2]]])],
    phones: c => [[G.ring(0.46, 0.045, 18, PI), c, [0, 0.32, 0]], ...two(s => [[G.cyl(0.15, 0.15, 0.12, 12), c, [s * 0.44, 0.28, 0], [0, 0, PI / 2]]])],
    visor: c => [[G.box(0.66, 0.15, 0.14), c, [0, 0.3, 0.34]], ...two(s => [[G.box(0.05, 0.12, 0.34), c, [s * 0.36, 0.3, 0.2]]])],
  };
  const B = { // things for the body
    pads: (c, t = GOLD) => two(s => [[G.ball(0.17, 10, 7), c, [s * 0.31, 1.1, 0], Z, [1.1, 0.75, 1.1]], [G.ring(0.15, 0.03, 12), t, [s * 0.33, 1.07, 0], [PI / 2, s * 0.35, 0]]]),
    spikes: c => two(s => [[G.cone(0.09, 0.3, 5), c, [s * 0.38, 1.24, 0], [0, 0, -s * 0.5]]]),
    buttons: c => [0.78, 0.9, 1.02].map(y => [G.ball(0.04, 6, 5), c, [0, y, 0.33 - (y - 0.78) * 0.2]]),
    frill: c => spin(14, a => [G.ball(0.1, 7, 5), c, [Math.cos(a) * 0.42, 0.49, Math.sin(a) * 0.42], Z, [1, 0.8, 1]]),
    fur: c => spin(10, a => [G.ball(0.12, 7, 5), c, [Math.cos(a) * 0.28, 1.07, Math.sin(a) * 0.28]]),
    gem: c => [[G.rock(0.1), c, [0, 0.9, 0.32], Z, [1, 1.2, 0.6]]],
    star: c => [...spin(5, a => [G.cone(0.05, 0.16, 4), c, [Math.sin(a) * 0.08, 0.92 + Math.cos(a) * 0.08, 0.31], [0, 0, -a], [1, 1, 0.5]]), [G.ball(0.06, 7, 5), c, [0, 0.92, 0.31]]],
    wings: (c, c2) => two(s => [[G.cone(0.3, 0.85, 4), c, [s * 0.46, 1.12, -0.36], [0.1, 0, -s * 1.05], [1, 1, 0.16]], [G.cone(0.2, 0.6, 4), c2, [s * 0.38, 0.78, -0.34], [0.1, 0, -s * 1.7], [1, 1, 0.16]]]),
    tail: (c, tip) => [[G.cone(0.13, 0.7, 7), c, [0, 0.52, -0.5], [-2.1, 0, 0]], [G.ball(0.1, 8, 6), tip, [0, 0.72, -0.8]]],
    stripes: (c, boy) => [0.72, 0.88, 1.03].map(y => [G.cyl((boy ? 0.31 : 0.4) - (y - 0.62) * (boy ? 0.13 : 0.24), (boy ? 0.318 : 0.412) - (y - 0.62) * (boy ? 0.13 : 0.24), 0.05, 14), c, [0, y, 0]]),
    front: (c, w = 0.18) => [[G.box(w, 0.44, 0.06), c, [0, 0.91, 0.262], [-0.11, 0, 0]]],
    pack: (c, t) => [[G.box(0.4, 0.46, 0.24), c, [0, 0.9, -0.36]], ...two(s => [[G.cyl(0.08, 0.1, 0.4, 9), t, [s * 0.13, 0.82, -0.5]]])],
    dots: c => [[-0.14, 0.72], [0.15, 0.78], [0, 0.94], [-0.16, 0.98], [0.17, 0.62]].map(([x, y]) => [G.ball(0.05, 6, 5), c, [x, y, 0.36 - (y - 0.6) * 0.22], Z, [1, 1, 0.6]]),
    belly: c => [[G.ball(0.25, 12, 9), c, [0, 0.84, 0.16], Z, [1, 1.15, 0.8]]],
    apron: c => [[G.box(0.4, 0.5, 0.05), c, [0, 0.76, 0.36], [-0.22, 0, 0]], [G.box(0.26, 0.2, 0.05), c, [0, 1.02, 0.27], [-0.2, 0, 0]]],
    sash: c => [[G.box(0.12, 0.72, 0.06), c, [0, 0.86, 0.315], [-0.16, 0, 0.62]]],
  };
  // id: girl's name, girl's clothes, boy's name, boy's clothes. Clothes: coat, trim, trousers, cape (or none), head, body.
  const T = {
    slime: ['Slime Princess', '#b45cc6', '#ff9fd8', '#6d3580', 0, [...H.hood('#a04fb0'), ...H.eyes('#1d1826'), ...H.bow('#ffd166')], B.frill('#ff9fd8'), 'Slime Boss', '#7a3f96', '#c77bd0', '#3d2350', 0, [...H.hood('#a04fb0'), ...H.eyes('#1d1826'), ...H.antenna('#ff9fd8')], [...B.belly('#d79be6')]],
    crab: ['Coral Captain', '#ff7350', '#fff4e2', '#c94a30', 0, [...H.horns('#ff8a66'), ...H.bow('#fff4e2')], [...B.frill('#fff4e2'), ...B.pads('#ff8a66')], 'Crab Knight', '#e85d3f', '#3a2230', '#8f2f22', 0, [...H.helm('#e85d3f', '#ffd9c4'), ...H.horns('#ff8a66', 0.8)], [...B.belly('#ffd9c4'), ...B.pads('#ff7350', '#ffd9c4')]],
    root: ['Forest Fairy', '#8fcf5a', '#ffd1e6', '#5b7f3a', 0, [...H.flowers(['#ff8fa3', '#ffe27a', '#ffffff'])], [...B.wings('#d9f7c0', '#b9e06f'), ...B.frill('#b9e06f')], 'Tree Guardian', '#6b4a2c', '#8fcf5a', '#4a3320', 0, [...H.leaves('#4f8f3f'), ...H.twigs('#8a5f3f')], [...B.pads('#4f8f3f', '#b9e06f'), ...B.gem('#8fcf5a')]],
    mine: ['Lava Dancer', '#4a2c34', '#ff7a2c', '#2b1a22', '#ff5a2a', H.flame(), [...B.gem('#ffb13d'), ...B.frill('#ff7a2c')], 'Magma Miner', '#5b3a34', '#ff7a2c', '#2f2228', 0, [...H.helm('#ffb13d', '#5b3a34'), [G.cyl(0.11, 0.13, 0.12, 10), '#fff6c8', [0, 0.62, 0.42], [PI / 2, 0, 0]]], [...B.stripes('#ff7a2c', 1), ...B.pack('#8a5a2c', '#ff5a2a')]],
    kitchen: ['Pastry Chef', '#ffffff', '#ff8fa3', '#ff8fa3', 0, H.chef('#fff7ee'), [...B.apron('#ffd1dc'), ...B.buttons('#ff6f7d')], 'Master Chef', '#ffffff', '#c4312a', '#2b2b36', 0, H.chef('#ffffff'), [...B.apron('#e8f0f4'), ...B.sash('#c4312a')]],
    heart: ['Phoenix Queen', '#d8412f', '#ffd166', '#8f2420', 0, [...H.crown('#ffd166', '#ff5a2a')], [...B.wings('#ff8a3c', '#ffd166'), ...B.frill('#ffb13d')], 'Phoenix Rider', '#c4312a', '#ffd166', '#4a2028', 0, H.flame(), [...B.wings('#ff5a2a', '#ffb13d'), ...B.pads('#ffb13d', '#c4312a')]],
    web: ['Spider Lady', '#3d2a56', '#d9a2ff', '#251a38', '#54397a', [...H.top('#2b1f3f', '#d9a2ff'), ...H.many('#ff5f8f')], [...B.frill('#d9a2ff')], 'Web Slinger', '#2f2a4a', '#ff5f6f', '#1c1930', 0, [...H.hood('#d8412f'), ...H.many('#ffffff')], [...B.stripes('#ff5f6f', 1), ...B.gem('#ffffff')]],
    manor: ['Ghost Bride', '#f4f8ff', '#9be8ff', '#cfe0f2', '#ffffff', [...H.halo('#9be8ff'), ...H.flowers(['#ffffff', '#bfe6ff'])], [...B.frill('#ffffff'), ...B.gem('#7fe0ee')], 'Ghost Baron', '#2b3346', '#9be8ff', '#1a2030', '#46577a', H.top('#1a2030', '#9be8ff'), [...B.front('#ffffff'), ...B.buttons('#9be8ff')]],
    clock: ['Clockmaker', '#8a5a2c', '#ffd166', '#5a3a22', 0, [...H.gear('#ffd166'), ...H.goggles('#8a5a2c', '#7fe0ee')], [...B.front('#fff4e2'), ...B.buttons('#ffd166')], 'Gear Knight', '#b08a4a', '#5a3a22', '#4a3a30', 0, [...H.helm('#c9a052', '#5a3a22'), ...H.crest('#c4523a')], [...B.pads('#ffd166', '#5a3a22'), ...B.gem('#7fe0ee')]],
    palace: ['Ice Princess', '#9fdcff', '#ffffff', '#6fb6e0', '#e4f6ff', H.iceCrown('#8fe6ff'), [...B.frill('#ffffff'), ...B.gem('#ffffff')], 'Ice Prince', '#3f7fc4', '#e4f6ff', '#234a78', '#dff3ff', H.iceCrown('#bff0ff'), [...B.fur('#ffffff'), ...B.sash('#8fe6ff')]],
    den: ['Snow Bear', '#ffffff', '#8fcdec', '#c2d9ea', 0, [...H.hood('#ffffff'), ...two(s => [[G.ball(0.15, 9, 7), '#ffffff', [s * 0.33, 0.72, 0]], [G.ball(0.08, 7, 5), '#ffb3c4', [s * 0.33, 0.73, 0.1]]])], [...B.fur('#ffffff'), ...B.belly('#e4f1fa')], 'Yeti Hunter', '#6f8fb0', '#ffffff', '#3a4a60', 0, [...H.helm('#8a6a4a', '#ffffff'), ...H.horns('#f3ead2')], [...B.fur('#ffffff'), ...B.sash('#8a4b2a')]],
    crystal: ['Crystal Mage', '#1f8f8a', '#7dffd6', '#0f5a5c', '#36c4b4', [...H.witch('#146a6c', '#7dffd6'), ...H.stars('#bffff0')], B.gem('#ffffff'), 'Crystal Warrior', '#177a80', '#bffff0', '#0f4a50', 0, [...H.helm('#36c4b4', '#ffffff'), ...H.crest('#bffff0')], [...B.pads('#7dffd6', '#ffffff'), ...B.spikes('#bffff0'), ...B.gem('#ff8fe0')]],
    storm: ['Storm Singer', '#3a4f9e', '#ffe45c', '#25305f', '#6f8fe0', [...H.band('#ffe45c'), ...H.stars('#ffe45c')], [...B.star('#ffe45c'), ...B.frill('#8fb8ff')], 'Thunder Lord', '#2c3a78', '#ffe45c', '#1c2450', '#ffe45c', [...H.helm('#5f7fd8', '#ffe45c'), ...H.horns('#fff4e2')], [...B.pads('#ffe45c', '#2c3a78'), ...B.star('#ffe45c')]],
    moon: ['Moon Bunny', '#e9e4ff', '#ffe28a', '#b7a8ea', 0, H.bunny('#ffffff', '#ffb3d1'), [...B.fur('#ffffff'), ...B.star('#ffe28a')], 'Moon Rider', '#3d3a6e', '#ffe28a', '#262447', '#6f68b8', [...H.bunny('#dcd6ff', '#8f86d8'), ...H.goggles('#ffe28a', '#7fe0ee')], [...B.star('#ffe28a'), ...B.pads('#8f86d8', '#ffe28a')]],
    throne: ['Galaxy Empress', '#2a1650', '#ff8fe0', '#170b30', '#5a2f9e', [...H.crown('#ffd166', '#ff8fe0'), ...H.halo('#ff8fe0')], [...B.wings('#9a7fe0', '#ff8fe0'), ...B.star('#ffd166')], 'Galaxy Emperor', '#1a1440', '#7fe0ee', '#0e0a26', '#4a2f9e', [...H.crown('#ffd166', '#7fe0ee'), ...H.stars('#fff0b0')], [...B.pads('#ffd166', '#7fe0ee'), ...B.spikes('#ffd166'), ...B.star('#7fe0ee')]],
    ace: ['Sky Pilot', '#8a5a3a', '#fff4e2', '#5a4632', 0, [...H.helm('#7a4b2c', '#fff4e2'), ...H.goggles('#3a2a20', '#7fe0ee')], [...B.fur('#fff4e2')], 'Flying Ace', '#4f6a3a', '#d9b36a', '#3a4a2c', 0, [...H.helm('#5a3a24', '#d9b36a'), ...H.goggles('#2b2230', '#ffb13d')], [...B.fur('#e9d2a4'), ...B.star('#ffd166')]],
    ninja: ['Shadow Blossom', '#2a2434', '#ff7fa8', '#1b1724', 0, [...H.mask('#2a2434'), ...H.band('#ff7fa8', 1)], [...B.sash('#ff7fa8')], 'Ninja', '#22283a', '#e0393c', '#161a26', 0, [...H.hood('#22283a'), ...H.mask('#22283a'), ...H.band('#e0393c', 1)], [...B.sash('#e0393c')]],
    wizard: ['Star Witch', '#4a2f8a', '#ffd166', '#2c1c58', '#6a48b8', H.witch('#4a2f8a', '#ffd166'), B.star('#ffd166'), 'Grand Wizard', '#2f4fa8', '#ffd166', '#1f3370', '#4a70d0', H.witch('#2f4fa8', '#ffd166'), [...B.star('#ffd166'), ...B.pads('#4a70d0')]],
    dino: ['Dino Girl', '#ff9fb8', '#fff0a8', '#e07a98', 0, [...H.hood('#ff9fb8'), ...H.crest('#fff0a8'), ...H.eyes('#1d1826')], [...B.belly('#fff4e2'), ...B.tail('#ff9fb8', '#fff0a8')], 'Dino Boy', '#5fb84a', '#ffb13d', '#3f8a34', 0, [...H.hood('#5fb84a'), ...H.crest('#ffb13d'), ...H.eyes('#1d1826')], [...B.belly('#e4f7c0'), ...B.tail('#5fb84a', '#ffb13d')]],
    robot: ['Robo Star', '#dfe6ee', '#ff7fd0', '#9aa8b8', 0, [...H.antenna('#ff7fd0'), ...H.phones('#ff7fd0')], [...B.gem('#ff7fd0'), ...B.pads('#c2ccd8', '#ff7fd0')], 'Mega Robot', '#8896a8', '#3fd0ff', '#4a5666', 0, [...H.helm('#a8b6c6', '#3fd0ff'), ...H.visor('#3fd0ff')], [...B.pads('#c2ccd8', '#3fd0ff'), ...B.gem('#3fd0ff'), ...B.pack('#5a6676', '#ff8a3c')]],
    legend: ['Living Legend', '#fff6d8', '#ffb93d', '#e0a53a', '#ff5a7a', [...H.crown('#ffd166', '#ff5a7a'), ...H.stars('#ffd166')], [...B.wings('#ffffff', '#ffe28a'), ...B.gem('#ff5a7a')], 'The Legend', '#1f2430', '#ffd166', '#141821', '#c4312a', [...H.helm('#ffd166', '#c4312a'), ...H.horns('#fff4e2', 1.2), ...H.crest('#c4312a')], [...B.pads('#ffd166', '#c4312a'), ...B.spikes('#ffd166'), ...B.gem('#7fe0ee')]],
    cat: ['Kitty', '#3a3040', '#ff9fc4', '#2a2230', 0, H.cat('#3a3040', '#ff9fc4'), [...B.tail('#3a3040', '#ff9fc4'), ...B.gem('#ffd166')], 'Tiger', '#ff9a3c', '#2b2230', '#e07a24', 0, H.cat('#ff9a3c', '#fff4e2'), [...B.stripes('#2b2230', 1), ...B.tail('#ff9a3c', '#2b2230')]],
    bunny: ['Bunny Hop', '#ffd1e0', '#ffffff', '#ff9fb8', 0, H.bunny('#ffffff', '#ff9fc4'), [...B.fur('#ffffff'), ...B.belly('#fff4f8')], 'Rabbit Racer', '#3f8fc4', '#ffffff', '#2c4c6e', 0, [...H.bunny('#d9cfc4', '#ffb3a0'), ...H.goggles('#2b2230', '#ffd166')], [...B.front('#ffffff', 0.24), ...B.stripes('#ffffff', 1)]],
    flower: ['Flower Fairy', '#ffc2dc', '#8fcf5a', '#8fcf5a', 0, H.flowers(['#ff6f9f', '#ffffff', '#c79bff']), [...B.wings('#ffe4f2', '#e0c8ff'), ...B.dots('#ffffff')], 'Mushroom Boy', '#f4e6d0', '#d8412f', '#8a5f3f', 0, H.cap2('#d8412f', '#ffffff'), [...B.dots('#d8412f')]],
    candy: ['Candy Girl', '#ff7fbf', '#ffffff', '#7fe0ee', 0, [...H.bow('#7fe0ee'), ...H.band('#ffffff')], [...B.stripes('#ffffff'), ...B.frill('#7fe0ee')], 'Footballer', '#e0393c', '#ffffff', '#ffffff', 0, H.band('#ffffff'), [...B.stripes('#ffffff', 1)]],
    astro: ['Astronaut', '#f4f6fa', '#ff8a3c', '#dfe4ec', 0, H.bubble('#ff8a3c'), [...B.pack('#c2ccd8', '#ff8a3c'), ...B.star('#3f8fc4')], 'Space Captain', '#f4f6fa', '#3f6fd8', '#c2ccd8', 0, H.bubble('#3f6fd8'), [...B.pack('#8896a8', '#3f6fd8'), ...B.star('#ff5a4d')]],
    disco: ['Pop Star', '#ff5fd0', '#ffe45c', '#7a3fe0', 0, [...H.phones('#ffe45c'), ...H.stars('#7fe0ee')], [...B.dots('#ffe45c'), ...B.frill('#7fe0ee')], 'Rock Star', '#1c1a26', '#ff5fd0', '#3a2f6e', 0, [...H.phones('#ff5fd0'), ...H.visor('#ffe45c')], [...B.star('#ffe45c'), ...B.spikes('#c2ccd8')]],
  };
  const girl = {}, boy = {}, names = {};
  const bare = new Set(['crab', 'root', 'heart', 'manor', 'clock', 'palace', 'storm', 'moon', 'throne', 'ninja', 'legend', 'cat', 'bunny', 'flower', 'candy', 'astro', 'disco', 'robot']), bareBoy = new Set(['root', 'palace', 'moon', 'throne', 'cat', 'bunny', 'candy', 'astro', 'disco']); // hair shows on top
  for (const [id, a] of Object.entries(T)) {
    const suit = (o, i, top) => ({ coat: o[i], trim: o[i + 1], legs: o[i + 2], ...(o[i + 3] ? { cape: o[i + 3] } : {}), headGear: o[i + 4], bodyGear: o[i + 5], hairTop: top });
    girl[id] = suit(a, 1, bare.has(id)); boy[id] = suit(a, 8, bareBoy.has(id)); names[id] = [a[0], a[7]];
  }
  return { girl, boy, names };
}
