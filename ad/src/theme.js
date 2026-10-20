// Brand tokens for the ad (same as the app: tomato accent, cool off-white, ink navy).
import { continueRender, delayRender, staticFile } from 'remotion';

export const C = {
  bg: '#f7f8fa',
  surface: '#fdfdfd',
  surface2: '#eef0f4',
  ink: '#1b2130',
  ink2: '#434958',
  muted: '#646b7c',
  accent: '#d9381e',
  accentSoft: '#fbe6e1',
  dark: '#12151c',
  cream: '#f6ecd9',
};

export const FONT = {
  display: 'Bricolage, system-ui, sans-serif',
  body: 'Geist, system-ui, sans-serif',
  meme: 'Anton, Impact, sans-serif',
};

// Set to true after adding 4 real photos as public/photos/1.jpg ... 4.jpg (landscape 4:3 works best).
export const USE_REAL_PHOTOS = false;
export const photo = (i) => staticFile(`photos/${i + 1}.jpg`);
export const meme = (name, ext = 'jpg') => staticFile(`memes/${name}.${ext}`);

// Load the app's fonts before the first frame renders.
const fontHandle = delayRender('Loading brand fonts');
Promise.all([
  new FontFace('Bricolage', `url(${staticFile('fonts/bricolage.woff2')})`, { weight: '200 800' }),
  new FontFace('Geist', `url(${staticFile('fonts/geist.woff2')})`, { weight: '100 900' }),
  new FontFace('Anton', `url(${staticFile('fonts/anton.woff2')})`),
].map((f) => f.load().then((loaded) => document.fonts.add(loaded))))
  .then(() => continueRender(fontHandle))
  .catch((err) => { console.error(err); continueRender(fontHandle); });
