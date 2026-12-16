/**
 * Remembers window size, position and maximized state between launches,
 * and ignores saved bounds that would place the window off every connected screen.
 */
const fs = require('fs');
const path = require('path');
const { screen } = require('electron');

const DEFAULTS = { width: 1200, height: 800 };

function loadWindowState(dir) {
  const file = path.join(dir, 'window-state.json');
  let state = { ...DEFAULTS };
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Number.isFinite(saved.width) && Number.isFinite(saved.height)) {
      state = {
        width: saved.width,
        height: saved.height,
        isMaximized: Boolean(saved.isMaximized),
      };
      if (Number.isFinite(saved.x) && Number.isFinite(saved.y) && isVisible(saved)) {
        state.x = saved.x;
        state.y = saved.y;
      }
    }
  } catch {
    // first launch or unreadable file: use defaults
  }

  const track = (win) => {
    const save = () => {
      if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
      const bounds = win.isMaximized() ? win.getNormalBounds() : win.getBounds();
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file, JSON.stringify({ ...bounds, isMaximized: win.isMaximized() }));
      } catch {
        // non-critical
      }
    };
    let timer = null;
    const debounced = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 400);
    };
    win.on('resize', debounced);
    win.on('move', debounced);
    win.on('close', () => {
      clearTimeout(timer);
      save();
    });
  };

  return { state, track };
}

function isVisible(bounds) {
  return screen.getAllDisplays().some(({ workArea: a }) => {
    const overlapX = Math.min(bounds.x + bounds.width, a.x + a.width) - Math.max(bounds.x, a.x);
    const overlapY = Math.min(bounds.y + bounds.height, a.y + a.height) - Math.max(bounds.y, a.y);
    return overlapX >= 120 && overlapY >= 80;
  });
}

module.exports = { loadWindowState };
