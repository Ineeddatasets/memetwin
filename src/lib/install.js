// "Install as an app" support. Chrome, Edge and Android fire `beforeinstallprompt`, which we keep so
// our own Install button can open the system dialog. iPhone/iPad Safari has no prompt: people add the
// app from the Share menu, so we show those steps instead. Imported early (main.jsx) so the event
// isn't missed if it fires before React renders.
import { useEffect, useState } from 'react';

const DISMISS_KEY = 'memetwin:install-dismissed';
let deferred = null;
let installed = false;
const subs = new Set();
const notify = () => subs.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button instead of the mini-infobar
    deferred = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
}

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// iPhone, iPad (including iPadOS that reports as a Mac) using a browser that can't prompt.
export function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function readDismissed() {
  try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
}

/**
 * @returns {{ canPrompt: boolean, ios: boolean, standalone: boolean, available: boolean, dismissed: boolean,
 *             install: () => Promise<'accepted'|'dismissed'|'unavailable'>, dismiss: () => void }}
 * `available` = there is something useful to show (a real prompt, or iOS steps), and we're not installed.
 */
export function useInstall() {
  const [, force] = useState(0);
  const [dismissed, setDismissed] = useState(readDismissed);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  const standalone = isStandalone() || installed;
  const ios = isIos();
  const canPrompt = !!deferred;
  return {
    canPrompt,
    ios,
    standalone,
    available: !standalone && (canPrompt || ios),
    dismissed,
    install: async () => {
      if (!deferred) return 'unavailable';
      const e = deferred;
      deferred = null; // the prompt can only be used once
      notify();
      await e.prompt();
      const { outcome } = await e.userChoice;
      return outcome;
    },
    dismiss: () => {
      try { localStorage.setItem(DISMISS_KEY, '1'); } catch { /* ignore */ }
      setDismissed(true);
    },
  };
}
