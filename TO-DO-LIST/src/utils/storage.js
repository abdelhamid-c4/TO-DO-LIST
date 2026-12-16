import { getToday, isValidDateKey, isValidTime } from './dates';
import { isRepeat } from './recurrence';

// Re-exported so existing imports keep working.
export {
  toDateKey,
  getToday,
  getTomorrow,
  getGreeting,
  formatDateMeta,
} from './dates';

export const THEMES = [
  {
    id: 'obsidian',
    name: 'Midnight Obsidian',
    subtitle: 'Deep charcoal & violet-gold aurora',
    swatch: 'linear-gradient(135deg, #161620 0%, #8b7cf6 60%, #e2a866 100%)',
    symbolColor: '#d4d4d8',
  },
  {
    id: 'nordic',
    name: 'Nordic Paper',
    subtitle: 'Warm alabaster light mode',
    swatch: 'linear-gradient(135deg, #f5f3ee 0%, #5b4fe9 65%, #d97742 100%)',
    symbolColor: '#171614',
  },
  {
    id: 'emerald',
    name: 'Emerald Noir',
    subtitle: 'Deep forest slate & mint jade',
    swatch: 'linear-gradient(135deg, #06100d 0%, #10b981 60%, #6ee7b7 100%)',
    symbolColor: '#d1fae5',
  },
  {
    id: 'sunset',
    name: 'Sunset Copper',
    subtitle: 'Warm espresso & amber rose-gold',
    swatch: 'linear-gradient(135deg, #100a09 0%, #f59e0b 55%, #fb7185 100%)',
    symbolColor: '#fde68a',
  },
];

export const FONT_STYLES = [
  { id: 'editorial', name: 'Editorial Studio', subtitle: 'Fraunces Serif + Plus Jakarta Sans', previewFont: "'Fraunces', Georgia, serif" },
  { id: 'geometric', name: 'Geometric Modern', subtitle: 'Outfit Display + Plus Jakarta Sans', previewFont: "'Outfit', sans-serif" },
  { id: 'studio', name: 'Cyber Precision', subtitle: 'Space Grotesk + Plus Jakarta Sans', previewFont: "'Space Grotesk', sans-serif" },
  { id: 'mono', name: 'Swiss Monospace', subtitle: 'JetBrains Mono Systemwide', previewFont: "'JetBrains Mono', monospace" },
];

export const DEFAULT_CATEGORIES = [
  { name: 'Personal', color: '#8b7cf6' },
  { name: 'Work', color: '#38bdf8' },
  { name: 'Study', color: '#f59e0b' },
  { name: 'Health', color: '#34d399' },
  { name: 'Creative', color: '#f472b6' },
];

/** @deprecated use settings.categories; kept for older imports */
export const CATEGORIES = DEFAULT_CATEGORIES.map((c) => c.name);

export const CATEGORY_NAME_MAX = 24;

export const PRIORITIES = [
  { id: 'low', label: 'Low', rank: 1 },
  { id: 'medium', label: 'Medium', rank: 2 },
  { id: 'high', label: 'High', rank: 3 },
  { id: 'urgent', label: 'Urgent', rank: 4 },
];

export const REMINDER_LEADS = [0, 5, 10, 15, 30, 60];

export function getInitial(name) {
  return (name || 'U').trim().charAt(0).toUpperCase() || 'U';
}

export function makeId() {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

/* ---------- Boot hydration from the desktop data file ---------- */

// Snapshot read from <userData>/atelier-data.json before the first render (desktop only).
let hydrated = null;
export const bootInfo = { dataFile: null, recoveredFrom: null, desktop: false };

export async function hydrateFromDisk() {
  const api = window.electronAPI;
  if (!api?.loadStore) return null;
  bootInfo.desktop = true;
  try {
    const res = await api.loadStore();
    if (res?.error) throw new Error(res.error);
    bootInfo.dataFile = res.path;
    bootInfo.recoveredFrom = res.recoveredFrom;
    hydrated = res.data; // null on first run: localStorage data is migrated by the first save
  } catch (err) {
    console.error('Could not load data file, falling back to localStorage', err);
  }
  return hydrated;
}

function readLocal(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/* ---------- Tasks ---------- */

function normalizeSubtasks(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((s) => s && typeof s.title === 'string' && s.title.trim())
    .slice(0, 50)
    .map((s, i) => ({
      id: s.id ?? makeId() + i,
      title: s.title.trim().slice(0, 200),
      done: Boolean(s.done),
    }));
}

export function normalizeTask(raw) {
  const createdAt = Number(raw.createdAt) || Date.now();
  const category = typeof raw.category === 'string' ? raw.category.trim().slice(0, CATEGORY_NAME_MAX) : '';
  return {
    id: raw.id ?? makeId(),
    title: String(raw.title || 'Untitled Task').slice(0, 300),
    description: String(raw.description || ''),
    date: isValidDateKey(raw.date) ? raw.date : getToday(),
    time: isValidTime(raw.time) ? raw.time : '',
    completed: Boolean(raw.completed),
    completedAt: raw.completed ? raw.completedAt || null : null,
    priority: PRIORITIES.some((p) => p.id === raw.priority) ? raw.priority : 'medium',
    category: category || 'Personal',
    createdAt,
    subtasks: normalizeSubtasks(raw.subtasks),
    repeat: isRepeat(raw.repeat) ? raw.repeat : 'none',
    order: Number.isFinite(raw.order) ? raw.order : -createdAt,
    focusMinutes: Math.max(0, Number(raw.focusMinutes) || 0),
    remindedFor: typeof raw.remindedFor === 'string' ? raw.remindedFor : null,
    spawnedId: raw.spawnedId ?? null,
  };
}

export function loadInitialTasks() {
  const source = hydrated?.tasks ?? readLocal('tasks');
  return Array.isArray(source) ? source.map(normalizeTask) : [];
}

/* ---------- Focus sessions ---------- */

export const SESSIONS_MAX = 2000;

export function normalizeSession(raw) {
  return {
    taskId: raw.taskId ?? null,
    title: String(raw.title || ''),
    minutes: Math.max(0, Math.round(Number(raw.minutes) || 0)),
    endedAt: Number(raw.endedAt) || Date.now(),
  };
}

export function loadInitialSessions() {
  const source = hydrated?.sessions ?? readLocal('atelier_sessions');
  return Array.isArray(source) ? source.map(normalizeSession).slice(-SESSIONS_MAX) : [];
}

/* ---------- Profile ---------- */

export const BIO_MAX = 160;

export function normalizeProfile(raw = {}) {
  const goal = Number(raw.dailyGoal);
  return {
    name: String(raw.name || 'User'),
    email: String(raw.email || ''),
    role: String(raw.role || 'Personal Studio'),
    bio: String(raw.bio || '').slice(0, BIO_MAX),
    avatar: typeof raw.avatar === 'string' && raw.avatar.startsWith('data:image/') ? raw.avatar : '',
    dailyGoal: Number.isFinite(goal) ? Math.min(20, Math.max(1, Math.round(goal))) : 3,
    joinedAt: raw.joinedAt || Date.now(),
  };
}

export function loadInitialProfile() {
  return normalizeProfile(hydrated?.profile ?? readLocal('profile') ?? {});
}

/* ---------- Settings ---------- */

const HEX = /^#[0-9a-f]{6}$/i;

export function normalizeCategories(list) {
  if (!Array.isArray(list)) return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  const seen = new Set();
  const clean = [];
  list.forEach((c, i) => {
    const name = typeof c?.name === 'string' ? c.name.trim().slice(0, CATEGORY_NAME_MAX) : '';
    if (!name || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    clean.push({ name, color: HEX.test(c.color) ? c.color : DEFAULT_CATEGORIES[i % DEFAULT_CATEGORIES.length].color });
  });
  return clean.length ? clean : DEFAULT_CATEGORIES.map((c) => ({ ...c }));
}

const bool = (v, fallback) => (typeof v === 'boolean' ? v : fallback);
const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function normalizeSettings(raw = {}) {
  return {
    theme: THEMES.some((t) => t.id === raw.theme) ? raw.theme : 'obsidian',
    font: FONT_STYLES.some((f) => f.id === raw.font) ? raw.font : 'editorial',
    notifications: bool(raw.notifications, true),
    confetti: bool(raw.confetti, true),
    categories: normalizeCategories(raw.categories),
    reminderLead: REMINDER_LEADS.includes(Number(raw.reminderLead)) ? Number(raw.reminderLead) : 10,
    focusLength: clampInt(raw.focusLength, 5, 90, 25),
    breakLength: clampInt(raw.breakLength, 1, 30, 5),
    closeToTray: bool(raw.closeToTray, true),
    openAtLogin: bool(raw.openAtLogin, false),
    globalShortcut: bool(raw.globalShortcut, true),
  };
}

export function loadInitialSettings() {
  const raw = { ...(hydrated?.settings ?? readLocal('atelier_settings') ?? {}) };
  if (typeof raw.notifications !== 'boolean' && localStorage.getItem('notifications') === 'false') {
    raw.notifications = false; // migrate the pre-2.0 standalone flag
  }
  return normalizeSettings(raw);
}

/* ---------- Avatar ---------- */

/** Downscale an image file to a square JPEG data URL so it fits comfortably in storage. */
export function fileToAvatarDataUrl(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas
        .getContext('2d')
        .drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That image could not be read'));
    };
    img.src = url;
  });
}
