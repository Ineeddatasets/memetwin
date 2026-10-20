// App install + update UI: an Install button, an iPhone "Add to Home Screen" guide, a post-print
// install card, and toasts for "new version ready" / "works offline" / "you're offline".
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowClockwise, CloudSlash, DeviceMobile, DownloadSimple, Export, PlusSquare, X } from '@phosphor-icons/react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useStore } from '../state/store.jsx';
import { useInstall } from '../lib/install.js';
import { Button, IconButton } from './ui.jsx';
import { spring } from '../motion/tokens.js';

/** Steps for iPhone/iPad, where Safari has no install prompt. */
export function IosInstallSheet({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="sheet card" role="dialog" aria-modal="true" aria-label="Add MemeTwin to your Home Screen"
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={spring.soft} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <img src="/icons/icon-192.png" alt="" width="48" height="48" className="sheet-icon" />
              <div>
                <h3>Add MemeTwin to your Home Screen</h3>
                <p className="field-hint">It opens full screen, like a real app.</p>
              </div>
              <IconButton label="Close" className="icon-btn-sm" onClick={onClose}><X /></IconButton>
            </div>
            <ol className="ios-steps">
              <li><span className="step-num">1</span> Tap <strong>Share</strong> <Export size={18} weight="bold" aria-label="the Share icon" /> in Safari's toolbar.</li>
              <li><span className="step-num">2</span> Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare size={18} weight="bold" aria-hidden="true" />.</li>
              <li><span className="step-num">3</span> Tap <strong>Add</strong>. MemeTwin appears with your other apps.</li>
            </ol>
            <p className="field-hint">Using Chrome on iPhone? The Share button is at the top right of the address bar.</p>
            <Button onClick={onClose}>Got it</Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Top bar button, only shown when installing is possible. */
export function InstallButton() {
  const inst = useInstall();
  const [ios, setIos] = useState(false);
  if (!inst.available) return null;
  const go = async () => { if (inst.canPrompt) await inst.install(); else setIos(true); };
  return (
    <>
      <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop}>
        <Button variant="secondary" size="sm" className="install-btn" onClick={go} icon={<DownloadSimple weight="bold" />} aria-label="Install MemeTwin as an app"><span className="install-label">Install app</span></Button>
      </motion.span>
      <IosInstallSheet open={ios} onClose={() => setIos(false)} />
    </>
  );
}

/** After printing: a gentle invite to keep MemeTwin on the home screen (can be dismissed for good). */
export function InstallCard() {
  const inst = useInstall();
  const [ios, setIos] = useState(false);
  if (!inst.available || inst.dismissed) return null;
  const go = async () => {
    if (inst.canPrompt) { const r = await inst.install(); if (r === 'accepted') inst.dismiss(); } else setIos(true);
  };
  return (
    <div className="install-card">
      <img src="/icons/icon-192.png" alt="" width="52" height="52" className="sheet-icon" />
      <div className="install-copy">
        <h3>Keep MemeTwin on your home screen</h3>
        <p className="field-hint">Opens full screen, works offline at parties with bad Wi-Fi, and is one tap away next time.</p>
      </div>
      <div className="install-actions">
        <Button onClick={go} icon={<DeviceMobile weight="bold" />}>{inst.canPrompt ? 'Install app' : 'Show me how'}</Button>
        <Button variant="ghost" size="sm" onClick={inst.dismiss}>Not now</Button>
      </div>
      <IosInstallSheet open={ios} onClose={() => setIos(false)} />
    </div>
  );
}

/** After the tab was closed mid-strip: "Welcome back" with a Start over button. */
export function RestoredToast() {
  const { state, actions } = useStore();
  const [hidden, setHidden] = useState(false);
  const show = !!state.restoredAt && !hidden;
  useEffect(() => {
    if (!state.restoredAt) return undefined;
    setHidden(false);
    const t = setTimeout(() => setHidden(true), 9000);
    return () => clearTimeout(t);
  }, [state.restoredAt]);
  const n = state.shots.filter(Boolean).length;
  return (
    <div className="toast-zone toast-zone-top" aria-live="polite">
      <AnimatePresence>
        {show && (
          <motion.div key="restored" className="toast" role="status" initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -24, opacity: 0 }} transition={spring.soft}>
            <ArrowClockwise size={18} weight="bold" />
            <span>Welcome back! We kept your strip{n ? ` (${n} ${n === 1 ? 'photo' : 'photos'})` : ''}.</span>
            <Button size="sm" variant="secondary" onClick={() => { setHidden(true); actions.newSession(); actions.go('home', -1); }}>Start over</Button>
            <IconButton label="Dismiss" className="icon-btn-sm" onClick={() => setHidden(true)}><X /></IconButton>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Service worker registration + toasts. Render once at the app root. */
export function AppUpdates() {
  const { needRefresh: [needRefresh, setNeedRefresh], offlineReady: [offlineReady, setOfflineReady], updateServiceWorker } = useRegisterSW({
    onRegisterError: (err) => console.warn('Service worker registration failed:', err),
  });
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineSeen, setOfflineSeen] = useState(false);
  useEffect(() => {
    const on = () => { setOnline(true); setOfflineSeen(false); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => {
    if (!offlineReady) return undefined;
    const t = setTimeout(() => setOfflineReady(false), 5000);
    return () => clearTimeout(t);
  }, [offlineReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const toast = needRefresh ? 'update' : !online && !offlineSeen ? 'offline' : offlineReady ? 'ready' : null;
  return (
    <div className="toast-zone" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast} className="toast" role="status" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={spring.soft}>
            {toast === 'update' && (
              <>
                <ArrowClockwise size={18} weight="bold" />
                <span>A new version of MemeTwin is ready.</span>
                <Button size="sm" onClick={() => updateServiceWorker(true)}>Reload</Button>
                <IconButton label="Later" className="icon-btn-sm" onClick={() => setNeedRefresh(false)}><X /></IconButton>
              </>
            )}
            {toast === 'offline' && (
              <>
                <CloudSlash size={18} weight="bold" />
                <span>You're offline. The booth still works; remote mode and GIF search need internet.</span>
                <IconButton label="Dismiss" className="icon-btn-sm" onClick={() => setOfflineSeen(true)}><X /></IconButton>
              </>
            )}
            {toast === 'ready' && (
              <>
                <DeviceMobile size={18} weight="bold" />
                <span>MemeTwin is ready to work offline.</span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
