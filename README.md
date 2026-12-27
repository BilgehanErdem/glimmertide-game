# GlimmerTide

A 3D adventure game set on a low-poly island at sunset. The island lamp has gone out: find the three light shards, face the Murk and bring back the morning. Beyond the main story there are 40 dungeons with their own bosses, nine more islands, levels, nine flying creatures to ride, boats to buy, and outfits, swords and gliders to collect. Built with [three.js](https://threejs.org).

## Play

Open `index.html` in a browser with WebGL2, such as Chrome or Edge. It is one self-contained file, though its fonts load from Google Fonts when online.

Controls: WASD to move, mouse to look, Space to jump, click for the sword, right click to block, E to talk, C to customize, L for dungeons, B for your boat, R for your ride, M for the map. Touch controls appear on phones and tablets.

Up to 8 friends can play together with a code. `server/worker.js` is the Cloudflare Worker that passes their positions along.

## Build

`index.html` is generated. Edit `page.html`, `css/` and `js/`, then run:

```
npm install --no-save esbuild
node build.mjs
```

## Windows version

Download the `win32-x64` zip from the [Electron releases](https://github.com/electron/electron/releases) (45.8.2 was used so far), then run:

```
python3 desktop/package.py electron-v45.8.2-win32-x64.zip dist/GlimmerTide
```

Start `GlimmerTide.exe` in the output folder. The build is unsigned, so Windows may show a warning. Built zips are not kept in this repository because they exceed GitHub's 100 MB file limit.

## Third-party files

The character voices in `audio/` were made with ElevenLabs. `js/lines.js` lists where each line is in the recordings.

three.js is under the MIT license (`lib/three-LICENSE.txt`). The Atkinson Hyperlegible and Caprasimo fonts have their own licenses in `desktop/fonts/`.
