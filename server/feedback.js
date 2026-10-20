// Feedback: the app posts here, and the server forwards it to the owner. Nothing is stored on the server.
// Configure ONE destination in .env (see .env.example):
//   WEB3FORMS_KEY         -> emailed to you by https://web3forms.com (free)
//   FEEDBACK_WEBHOOK_URL  -> posted to a Discord or Slack channel webhook
// With neither set, the endpoint answers 501 and the app opens a pre-filled email instead.
//
// Comments marked "OK to show publicly" include a ready-to-run `npm run approve` command, which adds
// them to data/testimonials.json (the "What people are saying" section on the landing page).
import express from 'express';

const MAX_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map(); // ip -> [timestamps]
const FACES = { 1: '😕', 2: '😐', 3: '🙂', 4: '😍' };

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.delete(hits.keys().next().value);
  return list.length > MAX_PER_WINDOW;
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim().slice(0, max);
const isEmail = (v) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i.test(v);
// The approve command carries the comment as one base64url code, so it pastes safely into any terminal.
const approveCode = (f) => Buffer.from(JSON.stringify({ name: f.name || 'Anonymous', place: f.place || '', rating: f.rating || 4, text: f.message })).toString('base64url');

export function feedbackConfigured() {
  return !!(process.env.WEB3FORMS_KEY || process.env.FEEDBACK_WEBHOOK_URL);
}

function compose(f) {
  const lines = [
    `Rating: ${f.rating ? `${FACES[f.rating]} ${f.rating}/4` : 'none'}`,
    `Where: ${f.where || 'unknown'}`,
    '',
    f.message || '(no comment)',
    '',
    `Reply to: ${f.email || 'not given'}`,
    `OK to show publicly: ${f.public ? `yes, as "${f.name || 'Anonymous'}${f.place ? `, ${f.place}` : ''}"` : 'no'}`,
  ];
  if (f.details) {
    lines.push('', 'Details:', ...Object.entries(f.details).map(([k, v]) => `  ${k}: ${v}`));
  }
  if (f.public && f.message) {
    lines.push('', 'To show it on the landing page, run this in the project folder, then redeploy:',
      `npm run approve -- ${approveCode(f)}`);
  }
  return lines.join('\n');
}

async function forward(f) {
  const subject = `MemeTwin feedback ${f.rating ? FACES[f.rating] : ''} ${f.public ? '(OK to show)' : ''}`.replace(/\s+/g, ' ').trim();
  const body = compose(f);
  if (process.env.WEB3FORMS_KEY) {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: process.env.WEB3FORMS_KEY, subject, from_name: 'MemeTwin', ...(f.email && { email: f.email }), message: body }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Web3Forms responded ${res.status}`);
    return;
  }
  const res = await fetch(process.env.FEEDBACK_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // Discord reads `content`, Slack reads `text`.
    body: JSON.stringify({ content: `**${subject}**\n${body}`.slice(0, 1990), text: `*${subject}*\n${body}` }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Webhook responded ${res.status}`);
}

export function createFeedback() {
  const api = express.Router();

  api.post('/api/feedback', express.json({ limit: '16kb' }), async (req, res) => {
    const b = req.body || {};
    // Honeypot: a hidden field real people never fill in.
    if (b.website) return res.json({ ok: true });
    if (limited(req.ip || 'unknown')) return res.status(429).json({ error: 'Thanks! That is a lot of feedback at once. Try again in a few minutes.' });

    const rating = Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 4 ? b.rating : null;
    const message = text(b.message, 1000);
    const email = text(b.email, 120);
    if (!rating && !message) return res.status(400).json({ error: 'Pick a face or write a few words first.' });
    if (email && !isEmail(email)) return res.status(400).json({ error: 'That email address doesn’t look right.' });
    const details = b.details && typeof b.details === 'object'
      ? Object.fromEntries(Object.entries(b.details).slice(0, 12).map(([k, v]) => [text(k, 24), text(v, 120)]))
      : null;
    const f = {
      rating, message, email, details,
      public: b.public === true,
      name: text(b.name, 30),
      place: text(b.place, 40),
      where: text(b.where, 40),
    };

    if (!feedbackConfigured()) return res.status(501).json({ error: 'not-configured' });
    try {
      await forward(f);
      res.json({ ok: true });
    } catch (err) {
      console.warn('Feedback forward failed:', err.message);
      res.status(502).json({ error: 'not-delivered' });
    }
  });

  return api;
}
