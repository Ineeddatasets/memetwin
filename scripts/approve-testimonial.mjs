// Adds an approved comment to data/testimonials.json (shown on the landing page once there are 3 or more).
// Every "OK to show publicly" feedback email ends with the exact command to run:
//   npm run approve -- <code>
// To remove a comment, delete it from data/testimonials.json. Then redeploy.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../data/testimonials.json', import.meta.url);
const code = process.argv[2];
if (!code) {
  console.error('Usage: npm run approve -- <code from the feedback email>');
  process.exit(1);
}

let item;
try {
  item = JSON.parse(Buffer.from(code, 'base64url').toString('utf8'));
} catch {
  console.error('That code could not be read. Copy the whole line from the email.');
  process.exit(1);
}

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const entry = {
  name: clean(item.name, 30) || 'Anonymous',
  place: clean(item.place, 40),
  rating: Math.min(4, Math.max(1, Number(item.rating) || 4)),
  text: clean(item.text, 400),
  date: new Date().toISOString().slice(0, 10),
};
if (!entry.text) {
  console.error('This feedback has no comment to show.');
  process.exit(1);
}

const data = JSON.parse(readFileSync(FILE, 'utf8'));
if (data.items.some((t) => t.text === entry.text)) {
  console.log('Already added. Nothing changed.');
  process.exit(0);
}
data.items.unshift(entry);
writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
console.log(`Added "${entry.text.slice(0, 60)}${entry.text.length > 60 ? '…' : ''}" by ${entry.name}.`);
console.log(`${data.items.length} approved comment(s). The section shows once there are at least 3. Redeploy to publish.`);
