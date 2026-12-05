const { app, BrowserWindow, ipcMain, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

const SIZES = {
  collapsed: { width: 300, height: 360 },
  open: { width: 340, height: 620 },
};

let win;
let currentSize = SIZES.collapsed;
let walkTimer = null;

const dataFile = (name) => path.join(app.getPath('userData'), name);

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    ...SIZES.collapsed,
    x: workArea.x + workArea.width - SIZES.collapsed.width - 24,
    y: workArea.y + workArea.height - SIZES.collapsed.height - 8,
    transparent: true,
    frame: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true);
  win.loadFile('index.html');
}

// ---------- Window size and dragging ----------
// Expand or collapse while keeping the bottom-right corner fixed.
ipcMain.on('set-open', (_e, isOpen) => {
  if (!win) return;
  stopWalk();
  const size = isOpen ? SIZES.open : SIZES.collapsed;
  currentSize = size;
  const b = win.getBounds();
  win.setBounds({
    x: b.x + b.width - size.width,
    y: b.y + b.height - size.height,
    width: size.width,
    height: size.height,
  });
});

ipcMain.on('drag-by', (_e, dx, dy) => {
  if (!win) return;
  stopWalk();
  // Always pass the full bounds: setPosition alone can make the window grow
  // on Windows when display scaling is above 100%.
  const b = win.getBounds();
  win.setBounds({
    x: Math.round(b.x + dx),
    y: Math.round(b.y + dy),
    width: currentSize.width,
    height: currentSize.height,
  });
});

// ---------- Walking ----------
function stopWalk() {
  if (!walkTimer) return;
  clearInterval(walkTimer);
  walkTimer = null;
  if (win && !win.isDestroyed()) win.webContents.send('walk-end');
}

ipcMain.on('walk', (_e, dir, distance, mode) => {
  if (!win || walkTimer) return;
  const b = win.getBounds();
  const area = screen.getDisplayMatching(b).workArea;
  const minX = area.x;
  const maxX = area.x + area.width - b.width;
  const room = (d) => (d > 0 ? maxX - b.x : b.x - minX);
  // Not enough room that way (for example, parked in the corner)? Turn around.
  if (room(dir) < 60) dir = -dir;
  if (room(dir) < 60) {
    win.webContents.send('walk-end');
    return;
  }
  const target = dir > 0 ? Math.min(maxX, b.x + distance) : Math.max(minX, b.x - distance);
  const dist = Math.abs(target - b.x);
  const y = b.y;
  let duration;
  let position;

  if (mode === 'hop') {
    // A bunny moves in hops: crouch, leap, land, repeat. It only travels while airborne,
    // from 10% to 72% of each hop, which is what the hop animation in index.html assumes.
    const HOP_MS = 520;
    const HOP_LEN = 44; // pixels per hop
    const hops = Math.max(1, Math.round(dist / HOP_LEN));
    const len = dist / hops;
    duration = hops * HOP_MS;
    win.webContents.send('walk-start', dir, 0, 'hop', HOP_MS / 1000);
    position = (t) => {
      const k = Math.min(hops - 1, Math.floor(t / HOP_MS));
      const u = (t - k * HOP_MS) / HOP_MS;
      const m = u < 0.1 ? 0 : u < 0.72 ? (u - 0.1) / 0.62 : 1;
      return b.x + dir * len * (k + Math.min(1, m));
    };
  } else {
    // Speed varies per walk, and the cat eases in and out instead of sliding at a fixed pace.
    const speed = 85 + Math.random() * 45; // pixels per second
    duration = (dist / speed) * 1000;
    win.webContents.send('walk-start', dir, speed, 'walk', 0);
    const A = 0.15; // fraction of the walk spent speeding up, and again slowing down
    const vmax = 1 / (1 - A);
    const ease = (u) =>
      u < A ? (vmax * u * u) / (2 * A)
      : u < 1 - A ? vmax * (A / 2 + (u - A))
      : 1 - (vmax * (1 - u) * (1 - u)) / (2 * A);
    position = (t) => b.x + (target - b.x) * ease(t / duration);
  }

  const t0 = Date.now();
  walkTimer = setInterval(() => {
    const t = Date.now() - t0;
    const done = t >= duration;
    const x = Math.round(done ? target : position(t));
    win.setBounds({ x, y, width: currentSize.width, height: currentSize.height });
    if (done) stopWalk();
  }, 16);
});
ipcMain.on('walk-stop', stopWalk);

// ---------- Eyes follow the cursor, and the cat gets dizzy if it whips around ----------
const DIZZY_PATH = 2400;      // pixels of cursor travel within the window below...
const DIZZY_REVERSALS = 3;    // ...with at least this many sharp direction changes
const DIZZY_WINDOW_MS = 1500;
const DIZZY_COOLDOWN_MS = 6000;
let trail = [];
let dizzyUntil = 0;

function checkDizzy(p) {
  const now = Date.now();
  trail.push({ t: now, x: p.x, y: p.y });
  while (trail.length && now - trail[0].t > DIZZY_WINDOW_MS) trail.shift();
  if (now < dizzyUntil || trail.length < 4) return;
  let path = 0;
  let reversals = 0;
  let lastX = 0;
  let lastY = 0;
  for (let i = 1; i < trail.length; i++) {
    const dx = trail[i].x - trail[i - 1].x;
    const dy = trail[i].y - trail[i - 1].y;
    path += Math.hypot(dx, dy);
    if (Math.abs(dx) > 30) { const sx = Math.sign(dx); if (lastX && sx !== lastX) reversals++; lastX = sx; }
    if (Math.abs(dy) > 30) { const sy = Math.sign(dy); if (lastY && sy !== lastY) reversals++; lastY = sy; }
  }
  if (path > DIZZY_PATH && reversals >= DIZZY_REVERSALS) {
    dizzyUntil = now + DIZZY_COOLDOWN_MS;
    trail = [];
    win.webContents.send('dizzy');
  }
}

let lastLook = '';
setInterval(() => {
  if (!win || win.isDestroyed()) return;
  const p = screen.getCursorScreenPoint();
  checkDizzy(p);
  const b = win.getBounds();
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height - 150; // roughly where the cat's face is
  const dx = p.x - cx;
  const dy = p.y - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const f = Math.min(dist / 160, 1);
  const lx = Math.round((dx / dist) * f * 50) / 10;
  const ly = Math.round((dy / dist) * f * 40) / 10;
  const key = `${lx},${ly}`;
  if (key !== lastLook) {
    lastLook = key;
    win.webContents.send('look', lx, ly);
  }
}, 90);

// ---------- Saved data (notes, to-dos, stats, settings) ----------
ipcMain.handle('store-load', () => {
  try {
    return JSON.parse(fs.readFileSync(dataFile('store.json'), 'utf8'));
  } catch {}
  // First run after upgrading: bring over the old single notes.txt, if any.
  try {
    const text = fs.readFileSync(dataFile('notes.txt'), 'utf8');
    if (text) return { notes: [{ id: 1, text }], active: 1 };
  } catch {}
  return null;
});

ipcMain.on('store-save', (_e, data) => {
  try {
    fs.writeFileSync(dataFile('store.json'), JSON.stringify(data), 'utf8');
  } catch (err) {
    console.error(err);
  }
});

// Launch at login only works in the installed app, not under `npm start`.
ipcMain.handle('startup-get', () => ({
  supported: app.isPackaged,
  enabled: app.getLoginItemSettings().openAtLogin,
}));
ipcMain.on('startup-set', (_e, on) => {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!on });
});

ipcMain.on('quit', () => app.quit());

// Only one Mochi at a time (matters when it also starts with your computer).
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    win.show();
    win.webContents.send('toggle-panel');
  });
  app.whenReady().then(() => {
    createWindow();
    // Ctrl+Alt+M (Cmd+Alt+M on Mac) opens or closes the panel from any app.
    globalShortcut.register('CommandOrControl+Alt+M', () => {
      if (!win) return;
      win.show();
      win.focus();
      win.webContents.send('toggle-panel');
    });
  });
}
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
