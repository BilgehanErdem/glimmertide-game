// Desktop window for the game. Works offline.
const { app, BrowserWindow, Menu, session, shell } = require('electron');
const path = require('node:path');
app.commandLine.appendSwitch('ignore-gpu-blocklist');          // use the graphics card even with an older driver
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // a controller button does not count as a click, and the sound must start anyway
app.commandLine.appendSwitch('enable-unsafe-swiftshader');     // no usable card: draw in software instead of failing
if (!app.requestSingleInstanceLock()) app.quit();
const deck = process.env.SteamDeck === '1' || process.env.SteamGamepadUI === '1' || process.argv.includes('--deck'); // Steam sets these on a Steam Deck and in Big Picture
let win;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const fine = (what, d) => ['pointerLock', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read'].includes(what) || (what === 'media' && !(d.mediaTypes || [d.mediaType]).includes('video')); // the microphone is for voice chat; never the camera
  session.defaultSession.setPermissionRequestHandler((_, what, done, d) => done(fine(what, d)));
  session.defaultSession.setPermissionCheckHandler((_, what, __, d) => fine(what, d));
  win = new BrowserWindow({ width: 1280, height: deck ? 800 : 760, fullscreen: deck, minWidth: 640, minHeight: 420, backgroundColor: '#e8a07c', title: 'GlimmerTide', webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.webContents.on('render-process-gone', () => win.reload()); // the game carries on from its last save
  win.loadFile(path.join(__dirname, 'index.html'), deck ? { query: { deck: '1' } } : {});
});
app.on('window-all-closed', () => app.quit());
