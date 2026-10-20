// Feedback: sent to /api/feedback, which forwards it to the owner (server/feedback.js).
// If the server has no destination configured or can't deliver, we fall back to a pre-filled email.
import { SITE } from '../site.js';
import { isStandalone } from './install.js';

const KEY = 'memetwin:feedback';
export const FACES = [
  { value: 4, emoji: '😍', label: 'Loved it' },
  { value: 3, emoji: '🙂', label: 'Good' },
  { value: 2, emoji: '😐', label: 'Okay' },
  { value: 1, emoji: '😕', label: 'Not great' },
];

/** Basic, non-personal details that help fix bugs. Shown to the user before sending. */
export function feedbackDetails(state) {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const os = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1) ? 'iOS/iPadOS'
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const device = Math.min(screen.width, screen.height) < 600 ? 'phone' : navigator.maxTouchPoints > 1 ? 'tablet' : 'computer';
  return {
    app: `${SITE.name} ${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}`.trim(),
    mode: state.mode,
    screen: state.screen,
    device: `${device}, ${os}`,
    browser,
    installed: isStandalone() ? 'yes' : 'no',
    language: navigator.language,
  };
}

function mailto(f) {
  const lines = [
    f.rating ? `Rating: ${FACES.find((x) => x.value === f.rating)?.emoji} ${f.rating}/4` : '',
    '',
    f.message || '',
    '',
    f.public ? `OK to show on the website as: ${f.name || 'Anonymous'}${f.place ? `, ${f.place}` : ''}` : '',
    f.details ? `\nDetails:\n${Object.entries(f.details).map(([k, v]) => `${k}: ${v}`).join('\n')}` : '',
  ].filter((l, i, a) => l || a[i - 1]);
  return `mailto:${SITE.email}?subject=${encodeURIComponent(`${SITE.name} feedback`)}&body=${encodeURIComponent(lines.join('\n').trim())}`;
}

/** @returns {Promise<{ ok: true } | { fallback: string } | { error: string }>} */
export async function sendFeedback(f) {
  try {
    const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { markSent(); return { ok: true }; }
    if (res.status === 400 || res.status === 429) return { error: data.error || 'Please check the form and try again.' };
    return { fallback: mailto(f) }; // not configured, or couldn't be delivered
  } catch {
    return { fallback: mailto(f) }; // offline or server down
  }
}

// ── When to ask after printing ────────────────────────────
function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage unavailable */ }
}
function markSent() { write({ ...read(), sentAt: Date.now() }); }

/** Count a printed strip; returns true when it's a good moment to ask for a rating. */
export function countStripAndShouldAsk() {
  const s = read();
  const strips = (s.strips || 0) + 1;
  write({ ...s, strips });
  const recentlySent = s.sentAt && Date.now() - s.sentAt < 30 * 24 * 3600 * 1000;
  const askedOften = (s.dismissed || 0) >= 3;
  // 2nd strip, then every 5th: never on the very first one, never nagging.
  return !recentlySent && !askedOften && (strips === 2 || (strips > 2 && (strips - 2) % 5 === 0));
}
export function dismissAsk() {
  const s = read();
  write({ ...s, dismissed: (s.dismissed || 0) + 1 });
}
