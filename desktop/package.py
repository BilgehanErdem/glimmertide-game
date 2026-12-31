# Usage: python3 package.py <electron zip> <output folder>. Copies the game into an Electron build.
import os, re, shutil, sys, zipfile
here = os.path.dirname(os.path.abspath(__file__)); src, out = sys.argv[1:3]
zipfile.ZipFile(src).extractall(out)
app = os.path.join(out, 'resources', 'app'); os.makedirs(app)
for f in ('package.json', 'main.js'): shutil.copy(os.path.join(here, f), app)
shutil.copytree(os.path.join(here, 'fonts'), os.path.join(app, 'fonts'))
html = open(os.path.join(here, '..', 'index.html'), encoding='utf8').read()
face = lambda n, w, f: "@font-face{font-family:'%s';font-weight:%d;src:url(fonts/%s)}" % (n, w, f)
css = face('Caprasimo', 400, 'caprasimo-latin-400-normal.woff2') + ''.join(face('Atkinson Hyperlegible', w, f'atkinson-hyperlegible-latin-{w}-normal.woff2') for w in (400, 700))
html, n = re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>', lambda m: f'<style>{css}</style>', html); assert n == 1
open(os.path.join(app, 'index.html'), 'w', encoding='utf8').write(html)
d = os.path.join(out, 'resources', 'default_app.asar')
if os.path.exists(d): os.remove(d)
exe = os.path.join(out, 'electron.exe')
if os.path.exists(exe): os.rename(exe, os.path.join(out, 'GlimmerTide.exe'))
exe = os.path.join(out, 'electron')
if os.path.exists(exe): # Linux: a zip does not bring the "may be started" marks along
    os.rename(exe, os.path.join(out, 'glimmertide-bin')); shutil.copy(os.path.join(here, 'launch.sh'), os.path.join(out, 'GlimmerTide'))
    for f in ('GlimmerTide', 'glimmertide-bin', 'chrome_crashpad_handler'): os.chmod(os.path.join(out, f), 0o755)
