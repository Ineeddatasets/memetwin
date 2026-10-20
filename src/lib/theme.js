// Light/dark theme. Follows the device setting until the user picks one, then remembers it.
// index.html applies the saved theme before first paint (no flash); this keeps it in sync after that.
const KEY = 'memetwin:theme';
const META_COLOR = { light: '#f7f8fa', dark: '#12151c' };
const media = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null;

/** @returns {'light'|'dark'|'system'} */
export function readThemePref() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export const resolveTheme = (pref) => (pref === 'system' ? (media?.matches ? 'dark' : 'light') : pref);

export function applyTheme(pref, { animate = false } = {}) {
  const theme = resolveTheme(pref);
  const root = document.documentElement;
  if (root.dataset.theme === theme) return theme;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (animate && !reduce) {
    root.classList.add('theme-fade');
    clearTimeout(applyTheme.t);
    applyTheme.t = setTimeout(() => root.classList.remove('theme-fade'), 450);
  }
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
  return theme;
}

export function saveThemePref(pref) {
  try {
    if (pref === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch { /* storage unavailable */ }
}

// Re-apply when the device switches between light and dark (only matters while following the system).
export function onSystemThemeChange(cb) {
  if (!media) return () => {};
  media.addEventListener('change', cb);
  return () => media.removeEventListener('change', cb);
}
