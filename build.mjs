// Joins everything into one index.html, so the game never depends on a second file loading.
// Run: npm i esbuild, then node build.mjs
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync as read, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['js/main.js'], bundle: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8', loader: { '.mp3': 'binary' }, legalComments: 'inline', alias: { three: './lib/three.module.min.js' } });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = read('css/style.css', 'utf8'), page = read('page.html', 'utf8');
const version = createHash('sha256').update(js + css + page).digest('hex').slice(0, 12); // also in version.txt, next to the game
// Browsers keep the page for ten minutes. On the website, ask which version is the newest and fetch it, but never once somebody has started playing.
const fresh = `<script>
if (location.hostname.endsWith('.github.io')) (async () => {
  let touched = false; for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, { once: true, capture: true });
  try {
    const now = (await (await fetch('version.txt?' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (!/^[0-9a-f]{12}$/.test(now) || now === '${version}' || sessionStorage.getItem('glimmertide-fetched') === now) return;
    const page = await fetch(location.pathname + location.search, { cache: 'reload' }); await page.text(); if (!page.ok) return;
    if (!touched) { sessionStorage.setItem('glimmertide-fetched', now); location.reload(); }
  } catch { /* offline: play the copy that is here */ }
})();
</script>`;
const guard = `<script>
addEventListener('error', e => {
  const s = document.getElementById('start'), t = document.getElementById('trouble');
  if (!s || !s.disabled || !e.message) return; // only failures before the game has started
  s.textContent = 'The game could not start'; t.hidden = false;
  t.textContent = /NO_WEBGL|WebGL/i.test(e.message)
    ? '3D graphics are switched off in this window. Open the game in Chrome or Edge, or turn on hardware acceleration in the settings and restart.'
    : 'Something went wrong: ' + e.message;
});
</script>`;
const html = page.replace('<!--STYLE-->', () => `<style>\n${css}</style>`).replace('<!--GAME-->', () => `${fresh}\n${guard}\n<script>\n${js}</script>`);
writeFileSync('index.html', html); writeFileSync('version.txt', version);
console.log('index.html', Math.round(html.length / 1024), 'KB');
