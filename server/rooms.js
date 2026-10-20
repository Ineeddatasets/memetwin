// Remote friends mode: tiny relay for 2 phones making one strip together.
// A room is a short code. Each phone keeps a Server-Sent Events stream open and posts messages,
// which are forwarded to the other phone right away. Rooms live in memory only: nothing (photos
// included) is written to disk, and a room is dropped when both phones leave or after 30 idle minutes.
// Runs on a single server instance (rooms are not shared between instances).
import express from 'express';
import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const CODE_LEN = 5;
const MAX_PEERS = 2;
const MAX_ROOMS = 500;
const IDLE_MS = 30 * 60 * 1000;
const MAX_MESSAGE = '3mb'; // a 1280 px JPEG is ~300 KB; leaves room for a few at once

/** code -> { code, created, touched, peers: Map(id -> { id, name, role, res|null }) } */
const rooms = new Map();

const newId = () => randomBytes(9).toString('base64url');
function newCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (const b of randomBytes(CODE_LEN)) code += ALPHABET[b % ALPHABET.length];
    if (!rooms.has(code)) return code;
  }
  throw new Error('No free room codes');
}

const cleanName = (n, fallback) => String(n || '').replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 20) || fallback;
const peerList = (room) => [...room.peers.values()].map((p) => ({ id: p.id, name: p.name, role: p.role, online: !!p.res }));

function send(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function broadcast(room, event, data, { except } = {}) {
  for (const p of room.peers.values()) if (p.res && p.id !== except) send(p.res, event, data);
}

// Drop idle rooms.
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const online = [...room.peers.values()].some((p) => p.res);
    if (now - room.touched > IDLE_MS || (!online && now - room.touched > 2 * 60 * 1000)) {
      for (const p of room.peers.values()) p.res?.end();
      rooms.delete(code);
    }
  }
}, 60 * 1000).unref?.();

export function createRooms() {
  const api = express.Router();
  const json = express.json({ limit: MAX_MESSAGE });

  // Create a room: { name } -> { code, peer }
  api.post('/api/rooms', json, (req, res) => {
    if (rooms.size >= MAX_ROOMS) return res.status(503).json({ error: 'Too many rooms right now. Try again in a minute.' });
    const code = newCode();
    const peer = { id: newId(), name: cleanName(req.body?.name, 'Host'), role: 'host', res: null };
    rooms.set(code, { code, created: Date.now(), touched: Date.now(), peers: new Map([[peer.id, peer]]) });
    res.json({ code, peer: { id: peer.id, name: peer.name, role: peer.role } });
  });

  // Join: { name } -> { code, peer }
  api.post('/api/rooms/:code/join', json, (req, res) => {
    const room = rooms.get(String(req.params.code).toUpperCase());
    if (!room) return res.status(404).json({ error: 'No booth with that code. Check the letters and try again.' });
    if (room.peers.size >= MAX_PEERS) return res.status(409).json({ error: 'That booth already has two phones.' });
    const peer = { id: newId(), name: cleanName(req.body?.name, 'Friend'), role: 'guest', res: null };
    room.peers.set(peer.id, peer);
    room.touched = Date.now();
    broadcast(room, 'peers', peerList(room));
    res.json({ code: room.code, peer: { id: peer.id, name: peer.name, role: peer.role } });
  });

  // Event stream for one phone.
  api.get('/api/rooms/:code/stream', (req, res) => {
    const room = rooms.get(String(req.params.code).toUpperCase());
    const peer = room?.peers.get(String(req.query.peer || ''));
    if (!peer) return res.status(404).end();
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders?.();
    peer.res?.end(); // a reconnect replaces the old stream
    peer.res = res;
    room.touched = Date.now();
    send(res, 'hello', { you: peer.id, peers: peerList(room) });
    broadcast(room, 'peers', peerList(room), { except: peer.id });
    const ping = setInterval(() => res.write(': ping\n\n'), 20000);
    req.on('close', () => {
      clearInterval(ping);
      if (peer.res === res) peer.res = null;
      if (rooms.has(room.code)) broadcast(room, 'peers', peerList(room));
    });
  });

  // Send a message to the other phone (or to everyone with echo: true, for synced starts).
  api.post('/api/rooms/:code/send', json, (req, res) => {
    const room = rooms.get(String(req.params.code).toUpperCase());
    const from = room?.peers.get(String(req.body?.peer || ''));
    if (!from) return res.status(404).json({ error: 'This booth has closed.' });
    const type = String(req.body.type || '').slice(0, 32);
    if (!/^[a-z-]+$/.test(type)) return res.status(400).json({ error: 'Bad message' });
    room.touched = Date.now();
    broadcast(room, 'msg', { type, from: from.id, data: req.body.data ?? null, at: Date.now() }, { except: req.body.echo ? undefined : from.id });
    res.json({ ok: true });
  });

  // Leave the room.
  api.post('/api/rooms/:code/leave', json, (req, res) => {
    const room = rooms.get(String(req.params.code).toUpperCase());
    const peer = room?.peers.get(String(req.body?.peer || ''));
    if (peer) {
      peer.res?.end();
      room.peers.delete(peer.id);
      if (room.peers.size === 0) rooms.delete(room.code);
      else broadcast(room, 'peers', peerList(room));
    }
    res.json({ ok: true });
  });

  return api;
}
