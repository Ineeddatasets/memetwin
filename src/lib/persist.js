// Keeps your work if the tab closes, refreshes, or the phone unloads it in the background.
// - Settings (group size, mode, colors, frame, photo size...) -> localStorage, kept until changed.
// - The strip in progress (photos, takes, memes, captions, stickers, clips) -> IndexedDB on this
//   device (photos are too big for localStorage), restored on the next visit for 24 hours.
// Nothing here is uploaded. Event (kiosk) mode never saves a session, so the next guest starts clean.
const SETTINGS_KEY = 'memetwin:settings';
const DB = 'memetwin-session';
const STORE = 'session';
const SESSION_TTL_MS = 24 * 3600 * 1000;

// ── Settings ──────────────────────────────────────────────
export const SETTING_KEYS = [
  'groupSize', 'mirrorSelfies', 'paletteId', 'customBg', 'frameId', 'designId', 'filterId', 'timer', 'mode', 'packId', 'surprise', 'refStyle',
  'roleCards', 'names', 'teams', 'shotCount', 'takesPerPose', 'photoShape', 'outputSize', 'customSize',
  'matchMode', 'matchGoal', 'videoRemakes',
];

export function readSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return Object.fromEntries(SETTING_KEYS.filter((k) => k in s).map((k) => [k, s[k]]));
  } catch {
    return {};
  }
}

export function saveSettings(state) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(Object.fromEntries(SETTING_KEYS.map((k) => [k, state[k]])))); } catch { /* storage full or blocked */ }
}

// ── Session (strip in progress) ───────────────────────────
// What a session is made of. `screen` lets us reopen where you were.
export const SESSION_KEYS = [
  'screen', 'mode', 'poses', 'memes', 'shots', 'bursts', 'takes', 'clips', 'captions', 'stickers', 'scores',
  'votes', 'dateStamp', 'header', 'footer', 'counted', 'dailyKey',
];
const FLOW_SCREENS = ['setup', 'camera', 'memes', 'vote', 'customize', 'result'];

// Worth restoring: at least one photo, or the user is mid-flow with styling done.
export function hasProgress(state) {
  return state.shots?.some(Boolean) || state.stickers?.length > 0 || state.captions?.some((c) => c?.trim());
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req?.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally {
    db.close();
  }
}

export async function saveSession(state) {
  if (typeof indexedDB === 'undefined') return;
  if (!hasProgress(state)) { await clearSession(); return; }
  const data = Object.fromEntries(SESSION_KEYS.map((k) => [k, state[k]]));
  if (!FLOW_SCREENS.includes(data.screen)) data.screen = 'customize';
  await tx('readwrite', (s) => s.put({ savedAt: Date.now(), data }, 'current'));
}

/** The saved session, or null if there is none or it's older than 24 hours. */
export async function loadSession() {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const rec = await tx('readonly', (s) => s.get('current'));
    if (!rec?.data) return null;
    if (Date.now() - rec.savedAt > SESSION_TTL_MS) { await clearSession(); return null; }
    return rec.data;
  } catch {
    return null;
  }
}

export async function clearSession() {
  if (typeof indexedDB === 'undefined') return;
  try { await tx('readwrite', (s) => s.delete('current')); } catch { /* nothing saved */ }
}
