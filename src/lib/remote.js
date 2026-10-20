// Remote friends mode (client): two phones join one booth with a short code and shoot the same poses
// at the same time. Messages go through MemeTwin's relay (server/rooms.js), which forwards them
// straight to the other phone and keeps nothing. Each photo becomes a split-screen: host | guest.
import { photoDims } from '../config.js';
import { loadImage } from './images.js';

let conn = null; // { code, peer: { id, name, role }, es }
const listeners = new Set();

/** Subscribe to remote events: { kind: 'peers', peers } | { kind: 'msg', type, from, data } | { kind: 'status', status } | { kind: 'left' } */
export function onRemote(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const emit = (e) => listeners.forEach((l) => { try { l(e); } catch (err) { console.warn(err); } });

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Connection problem. Try again.');
  return data;
}

function open(code, peer) {
  closeStream();
  const es = new EventSource(`/api/rooms/${code}/stream?peer=${encodeURIComponent(peer.id)}`);
  conn = { code, peer, es };
  es.addEventListener('hello', (e) => { emit({ kind: 'status', status: 'open' }); emit({ kind: 'peers', peers: JSON.parse(e.data).peers }); });
  es.addEventListener('peers', (e) => emit({ kind: 'peers', peers: JSON.parse(e.data) }));
  es.addEventListener('msg', (e) => emit({ kind: 'msg', ...JSON.parse(e.data) }));
  // The browser reconnects by itself after network blips; CLOSED means the booth is gone.
  es.onerror = () => emit({ kind: 'status', status: es.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting' });
}

function closeStream() {
  conn?.es.close();
}

export const normalizeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/** Start a booth. Returns { code, peer }. */
export async function createRoom(name) {
  const d = await post('/api/rooms', { name });
  open(d.code, d.peer);
  return d;
}

/** Join a friend's booth by code. Returns { code, peer }. */
export async function joinRoom(code, name) {
  const d = await post(`/api/rooms/${normalizeCode(code)}/join`, { name });
  open(d.code, d.peer);
  return d;
}

/** Send a message to the other phone. echo: true also delivers it back to this phone (synced starts). */
export function sendRemote(type, data = null, { echo = false } = {}) {
  if (!conn) return Promise.reject(new Error('Not connected'));
  return post(`/api/rooms/${conn.code}/send`, { peer: conn.peer.id, type, data, echo });
}

export function leaveRoom() {
  if (!conn) return;
  const { code, peer } = conn;
  const body = JSON.stringify({ peer: peer.id });
  // sendBeacon survives page unloads.
  if (!navigator.sendBeacon?.(`/api/rooms/${code}/leave`, new Blob([body], { type: 'application/json' }))) {
    fetch(`/api/rooms/${code}/leave`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
  closeStream();
  conn = null;
  emit({ kind: 'left' });
}

export const inviteLink = (code) => `${location.origin}/?join=${code}`;

// ── Photos ────────────────────────────────────────────────
/** Shrink a photo before sending (keeps the relay fast). */
export async function shrinkForSend(src, long = 960) {
  const img = await loadImage(src);
  const s = Math.min(1, long / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

/** Split-screen photo: host on the left, guest on the right, each cropped to its half, with name tags. */
export async function composeSplit({ left, right, leftName, rightName, shapeId }) {
  const { width: W, height: H } = photoDims(shapeId);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, W, H);
  const half = W / 2;
  const [a, b] = await Promise.all([left ? loadImage(left).catch(() => null) : null, right ? loadImage(right).catch(() => null) : null]);
  const draw = (img, x, name) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, half, H);
    ctx.clip();
    if (img) {
      const s = Math.max(half / img.naturalWidth, H / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.drawImage(img, x + (half - w) / 2, (H - h) / 2, w, h);
    } else {
      ctx.fillStyle = '#232836';
      ctx.fillRect(x, 0, half, H);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = `600 ${Math.round(H * 0.05)}px "Geist Variable", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${name || 'Friend'} missed this one`, x + half / 2, H / 2, half * 0.9);
    }
    if (name) {
      const fs = Math.round(H * 0.045);
      ctx.font = `700 ${fs}px "Geist Variable", system-ui, sans-serif`;
      const tw = ctx.measureText(name).width;
      const pad = fs * 0.6;
      ctx.fillStyle = 'rgba(15,19,27,0.7)';
      ctx.beginPath();
      ctx.roundRect(x + pad, H - fs * 2.2, tw + pad * 2, fs * 1.6, fs * 0.8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x + pad * 2, H - fs * 1.4);
    }
    ctx.restore();
  };
  draw(a, 0, leftName);
  draw(b, half, rightName);
  ctx.fillStyle = '#fff';
  ctx.fillRect(half - Math.max(2, W * 0.003), 0, Math.max(4, W * 0.006), H);
  return c.toDataURL('image/jpeg', 0.9);
}
