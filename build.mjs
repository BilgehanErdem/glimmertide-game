// Joins everything into one index.html, so the game never depends on a second file loading.
// Run: npm i esbuild, then node build.mjs
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['js/main.js'], bundle: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8', loader: { '.mp3': 'binary' }, legalComments: 'inline', alias: { three: './lib/three.module.min.js' } });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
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
const html = read('page.html', 'utf8').replace('<!--STYLE-->', () => `<style>\n${read('css/style.css', 'utf8')}</style>`).replace('<!--GAME-->', () => `${guard}\n<script>\n${js}</script>`);
writeFileSync('index.html', html);
console.log('index.html', Math.round(html.length / 1024), 'KB');
