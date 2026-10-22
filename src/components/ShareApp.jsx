// "Share MemeTwin": a QR code for the app's address, so friends can scan it from across the table,
// plus Share / Copy link and a print-ready QR poster PNG. Also a small QR card for the event-mode screen.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, DownloadSimple, LinkSimple, QrCode, ShareNetwork, X } from '@phosphor-icons/react';
import qrcode from 'qrcode-generator';
import { useStore } from '../state/store.jsx';
import { Button, IconButton, Notice } from './ui.jsx';
import { SITE } from '../site.js';
import { spring } from '../motion/tokens.js';

const INK = '#1b2130', ACCENT = '#d9381e';

export const appUrl = () => `${window.location.origin}/`;
const isLocal = () => /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(window.location.hostname);

/** QR modules for a URL. Level H survives the logo in the middle. */
function qrModules(text) {
  const qr = qrcode(0, 'H');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const rows = [];
  for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(qr.isDark(r, c)); rows.push(row); }
  return rows;
}
// The middle of the code is left clear for the logo (about 18% of the width). Hole size and dot rounding
// were checked with an independent decoder (jsQR) across URL lengths and print sizes; bigger holes or
// rounder dots started failing scans.
const logoHole = (n) => { const s = Math.ceil(n * 0.18) | 1; const a = (n - s) / 2; return { a, b: a + s }; };
const inHole = (r, c, h) => r >= h.a && r < h.b && c >= h.a && c < h.b;
const isFinder = (r, c, n) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

/** The QR as an SVG: softly rounded dots, rounded finder eyes in the brand ink, logo in the middle. */
export function QrSvg({ url, size = 220, label }) {
  const rows = useMemo(() => qrModules(url), [url]);
  const n = rows.length, q = 2, total = n + q * 2, hole = logoHole(n);
  const dots = [];
  rows.forEach((row, r) => row.forEach((on, c) => {
    if (on && !isFinder(r, c, n) && !inHole(r, c, hole)) dots.push(<rect key={`${r}-${c}`} x={c + q + 0.04} y={r + q + 0.04} width="0.92" height="0.92" rx="0.2" />);
  }));
  const eye = (r, c) => (
    <g key={`e${r}${c}`} transform={`translate(${c + q} ${r + q})`}>
      <rect x="0.5" y="0.5" width="6" height="6" rx="1.8" fill="none" stroke={INK} strokeWidth="1" />
      <rect x="2" y="2" width="3" height="3" rx="0.9" fill={ACCENT} />
    </g>
  );
  const hs = hole.b - hole.a;
  return (
    <svg className="qr-svg" viewBox={`0 0 ${total} ${total}`} width={size} height={size} role="img" aria-label={label || `QR code for ${url}`}>
      <rect width={total} height={total} rx="2" fill="#fff" />
      <g fill={INK}>{dots}</g>
      {eye(0, 0)}{eye(0, n - 7)}{eye(n - 7, 0)}
      <rect x={hole.a + q + 0.4} y={hole.a + q + 0.4} width={hs - 0.8} height={hs - 0.8} rx={hs * 0.24} fill={ACCENT} />
      <image href="/favicon.svg" x={hole.a + q + 0.4} y={hole.a + q + 0.4} width={hs - 0.8} height={hs - 0.8} />
    </svg>
  );
}

/** A print-ready poster: the QR, "Scan for MemeTwin" and the address. Returns a PNG blob. */
async function qrPoster(url) {
  const svg = document.querySelector('.share-sheet .qr-svg');
  const data = new XMLSerializer().serializeToString(svg);
  const logo = await fetch('/favicon.svg').then((r) => r.text());
  // Inline the logo so the image can be drawn into a canvas.
  const inlined = data.replace('href="/favicon.svg"', `href="data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(logo)))}"`);
  const img = new Image();
  img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(inlined)))}`;
  await img.decode();
  const W = 1200, H = 1500, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  x.fillStyle = ACCENT; x.fillRect(0, 0, W, 18);
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif';
  await document.fonts.load(`800 90px ${font}`).catch(() => {});
  x.textAlign = 'center'; x.fillStyle = INK;
  x.font = `800 92px ${font}`; x.fillText('Scan for', W / 2, 190);
  x.fillStyle = ACCENT; x.fillText('your meme twin', W / 2, 300);
  x.drawImage(img, 200, 370, 800, 800);
  x.fillStyle = INK; x.font = `700 46px ${font}`; x.fillText(url.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, 1270);
  x.fillStyle = '#5b6478'; x.font = `500 36px ${font}`; x.fillText(`${SITE.name}: a free photobooth with famous memes`, W / 2, 1340);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/** The dialog. Opened from anywhere with actions.set({ shareOpen: true }). */
export function ShareDialog() {
  const { state, actions } = useStore();
  const open = !!state.shareOpen;
  const close = () => actions.set({ shareOpen: false });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const url = open ? appUrl() : '';
  useEffect(() => {
    if (!open) return undefined;
    setCopied(false); setError('');
    const k = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = async () => {
    try { await navigator.share({ title: SITE.name, text: 'Make a photo strip with your meme twins:', url }); } catch { /* cancelled */ }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setError('Couldn’t copy. Press and hold the address to copy it.'); }
  };
  const download = async () => {
    try {
      const blob = await qrPoster(url);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'memetwin-qr.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch { setError('Couldn’t make the QR image. Try a screenshot instead.'); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div className="sheet card share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-title"
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={spring.soft} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head fb-head">
              <span className="remote-icon"><QrCode size={22} weight="fill" /></span>
              <div>
                <h3 id="share-title">Share MemeTwin</h3>
                <p className="field-hint">Friends point their phone camera at the code to open MemeTwin.</p>
              </div>
              <IconButton label="Close" className="icon-btn-sm" onClick={close}><X /></IconButton>
            </div>
            <div className="share-qr"><QrSvg url={url} size={240} /></div>
            <p className="share-url">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
            {isLocal() && <Notice>This is a test address on your computer, so phones can’t open it yet. After you deploy, this code shows your real address.</Notice>}
            <div className="share-actions">
              {typeof navigator.share === 'function' && <Button onClick={share} icon={<ShareNetwork />}>Share link</Button>}
              <Button variant="secondary" onClick={copy} icon={copied ? <Check /> : <LinkSimple />}>{copied ? 'Copied' : 'Copy link'}</Button>
              <Button variant="ghost" onClick={download} icon={<DownloadSimple />}>Download QR</Button>
            </div>
            {error && <Notice>{error}</Notice>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Small QR card for the event-mode screen: guests can also scan to use MemeTwin on their own phone. */
export function KioskQr() {
  return (
    <div className="kiosk-qr">
      <QrSvg url={appUrl()} size={112} label="QR code to open MemeTwin on your phone" />
      <span>Scan to use it<br />on your phone</span>
    </div>
  );
}
