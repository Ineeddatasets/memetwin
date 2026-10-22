# MemeTwin

A cute retro photobooth for 1–7 friends. Strike 4 silly poses, and get a photo strip with a famous "meme twin" beside every shot.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173 (camera works on localhost)
npm run dev:https    # HTTPS on your Wi-Fi so a phone can use its camera (accept the self-signed cert)
```

Production:

```bash
npm run build
npm start            # serves dist/ + the meme API on http://localhost:3000
```

## Where to edit things

| What | File |
| --- | --- |
| **Animation feel** (durations, easings, springs, staggers, delays) | `src/motion/tokens.js` |
| **Meme library** (name, image URL, category, `people` count) + category keywords | `data/memes.json` |
| **Pose prompts** (text, emoji, category) | `data/poses.json` |
| Strip colours, frame styles, filters, timer options, group tips | `src/config.js` |
| Strip layout + PNG renderer | `src/lib/strip.js` |
| Sound effects (synthesized, muted by default) | `src/lib/sound.js` |
| Colours, dark mode, radii, shadows | `src/styles.css` (tokens at the top: `--accent`, `--r-card`, …) |
| Fonts (self-hosted: Bricolage Grotesque + Geist) | `src/main.jsx` imports, `--font-display` / `--font-body` in `styles.css` |
| Icons | Phosphor (`@phosphor-icons/react`); default size/weight set in `src/main.jsx` |

### Design system in one breath
White canvas, one tomato-red accent (`--accent`), pill-shaped controls, 24px cards, 14px media corners, and a transparency checkerboard as the "your photo goes here" motif. Light and dark mode follow the device setting.

After editing `data/memes.json`, run `npm run check-memes` to confirm every image URL still loads and every category has 5+ memes.

## Landing page and legal pages

- Home is the hero (Start button) followed by Features, How it works, a preview of the real screens, About, FAQ, a closing call to action, and the footer. The sections live in `src/components/landing/Sections.jsx`, and the nav, mobile menu and footer in `src/components/landing/SiteChrome.jsx`.
- Brand name, email, Facebook link and the legal "last updated" date are in `src/site.js`. **Replace the Facebook search link with your real profile URL there.**
- The Privacy Policy and Terms of Service are in `src/screens/Legal.jsx`. They are plain-language drafts that describe what the app actually does. Have them reviewed before relying on them legally, and update them if you add analytics, accounts or uploads.

## Party features

| Feature | Where | Notes |
| --- | --- | --- |
| **Modes**: Classic, Meme first, Daily, Battle | `components/ModeSwitch.jsx`, `state/store.jsx` | Daily is seeded by the date (`lib/daily.js`), same 4 curated memes for everyone, with a streak stored in this browser. Battle = 2 memes x 2 teams, then `screens/Vote.jsx`. |
| **Theme packs** (12: Halloween, Holidays, Birthday, Graduation, Valentine's, Summer, New Year's Eve, Y2K, Groovy 70s, Night Out, Sleepover, Game Day) | `data/packs.json` | Each sets a color (solid or gradient), a frame, header/footer, stickers and themed poses. Add a pack by adding an entry. |
| **Strip designs** (9: Negative 400, Contact sheet, Memories, Old booth, Black booth, Instant, Torn paper, Study notes, Marquee) | Setup + Customize (`DesignPicker`) | `src/lib/designs.js`: each design sets a look (color, frame, sometimes a filter) and draws decorations in a back layer (under photos) and a front layer (over photos), all original canvas art with a seeded random so it looks the same every time. `drawStrip` draws the layers for exports; StripView shows the same drawing as images, so preview = PNG. Picking a color, frame or theme pack by hand clears the design. Add one by adding an entry. |
| **Frames** (10: Film, Polaroid, Soft, Comic, Scrapbook, Postage, Arch, Oval, Neon, Doodle) | `FRAMES` in `config.js`, drawing in `lib/frames.js`, preview in `styles.css` (`.frame-*`) | Add a frame by adding it to all three. |
| **Strip colors** (12 solids, 12 gradients, Custom) | `PALETTE` in `config.js`, `lib/colors.js`, `components/StylePickers.jsx` | Custom = color picker, hex, R/G/B sliders, 2-stop gradient with angle, auto/dark/light text. |
| **Surprise me** | Setup toggle | Pose/meme hidden until "Get ready". |
| **Role cards** | Setup toggle + optional names | Uses `roles` on multi-character memes in `data/memes.json`, else `GENERIC_ROLES` in `config.js`. |
| **Sticker studio** | Customize + Meme Maker (`components/StickerPanel.jsx`) | Faces (36 glossy 3D emoticons drawn in code by `lib/faces.js`: shiny ball + eyes, brows, mouth and extras like glove hands, tears, hearts, shades; each face measures its own bounds once), Fun (20 meme-gear stickers drawn in code), Words & bubbles (editable speech/thought bubbles, burst, label, word art), Emoji (160+ in 7 groups plus the theme pack's, `EMOJI_SETS` in `lib/stickers.js`), Upload (your own PNG/photo/GIF, transparency kept, max 900 px), GIFs (with a GIPHY/Tenor key). All drawn stickers come from `lib/stickers.js` `drawStickerAt()`, used by the strip export, the Meme Maker and the previews. |
| **Meme Maker** | Home link, after printing, footer (`screens/Maker.jsx`) | Make a meme or GIF from your photos, boomerang bursts, video remake clips, meme templates (stills or GIFs) or an upload. Classic / Caption / Subtitle text, stickers, 12 filters, Original / Square / 4:5. Preview and export share `drawMeme()` in `lib/memeMaker.js`; stills save as 1080 px PNG, moving sources as a 480 px looping GIF. Nothing is uploaded. |
| **Photobooth mode (no memes)** | Mode picker | A classic photo strip: one column of photos, the title in an oval and the date in the footer band (`makeLayout({ memes: false })` in `lib/strip.js`). Pose ideas still show on the camera; no meme screen. Pairs well with the Plain frame and the Photobooth / Film / Noir filters. |
| **12 photo filters** | Setup + Customize | Recipes in `config.js` FILTERS (CSS filter steps + tint, vignette, grain). Previews use CSS + `components/FilterLayers.jsx`; the PNG applies the same recipe per pixel (`lib/filters.js`). |
| **Keeps your work** | Automatic | `src/lib/persist.js`: settings in localStorage; the strip in progress (photos, takes, memes, captions, stickers, clips) in IndexedDB, saved as you go and flushed when the tab is hidden. Restored for 24 h with a "Welcome back" toast and Start over. Never saved in event mode. |
| **Feedback + "What people are saying"** | Post-print rating (2nd strip, then every 5th), footer and flow-page "Send feedback" | `server/feedback.js` forwards to your email (`WEB3FORMS_KEY`) or a Discord/Slack webhook (`FEEDBACK_WEBHOOK_URL`); without either, the app opens a pre-filled email. Rate limited + honeypot; nothing stored. Comments marked OK to show come with an `npm run approve -- <code>` line that adds them to `data/testimonials.json`; the landing section shows once there are 3. |
| **Installable app (PWA)** | Install app button, post-print card, iPhone guide | `vite-plugin-pwa` in `vite.config.js`: manifest (name, icons, home screen shortcuts) + service worker. Precaches the app shell; caches the meme list, meme images and face tracking models as they are used, so the booth works offline. Remote booths always use the network. Service worker only in production builds (`npm run build && npm start`); needs HTTPS when deployed. Icons: `npm run icons` (scripts/make-icons.mjs). |
| **AI match** | Memes screen (Classic) | Ranks curated memes by face + pose similarity to each photo (`lib/matcher.js`). Meme features ship pre-computed in `data/meme-features.json` (null = cartoon); memes added later are analyzed once on the device and cached in localStorage. |
| **Weekly challenges + badges** | Home, Print screen, Gallery | 3 challenges per ISO week, seeded so everyone gets the same ones; every printed strip counts once. 10 permanent badges. Rules and storage in `lib/challenges.js` (localStorage only). |
| **Remote friends mode** | Setup (Friends far away?) | Two phones join with a 5-letter code or an invite link (`?join=CODE`). The host picks poses and starts each countdown; both phones shoot, swap photos and build a split-screen. Relay in `server/rooms.js` (in memory only, 30 min idle timeout, single server instance). |
| **Live match meter + auto-snap** | Camera (Meme first, Daily, Battle) | `components/MatchMeter.jsx` scores the camera against the meme a few times a second with the on-device face/pose models (`lib/match.js`). Auto-snap fires when the score holds above the goal (Easy 60 / Normal 72 / Hard 84, `MATCH_GOALS`), with a Snap now button and a 20 s fallback countdown. Cartoons fall back to the countdown. |
| **Video remakes** | Setup toggle (with GIFs to mimic) | Records 3 s clips (`CLIP` in config) for animated memes. The Print screen gets a Video tab: a 9:16 stacked or 16:9 side-by-side MP4 of each remake next to the original (`lib/remake.js`, WebCodecs + mp4-muxer, MediaRecorder fallback). |
| **Photos from your phone** | Camera screen ("Use photos from your phone") | Pick several photos at once; they fill the empty spots in order. Each keeps a resized original (max 1800 px, `fileToOriginal` in `lib/camera.js`) so tapping it opens `components/PhotoAdjust.jsx` (drag, zoom 1-4x, replace, retake) and a photo-shape change re-frames it instead of re-cropping. Mix freely with camera shots. Hidden in remote mode. |
| **Share MemeTwin (QR code)** | Home ("Share with a QR code"), footer, event-mode screen | `components/ShareApp.jsx`: a QR for the site address (`qrcode-generator`, level H, logo in the middle), Share / Copy link, and Download QR (a 1200x1500 print poster). The logo hole (18%) and dot rounding were checked with jsQR across URL lengths and sizes. Event mode shows a small QR so guests can also use their own phone. |
| **Photos per strip** | Setup | 1 to 5 photo + meme pairs (Classic, Meme first). Battle and Meme of the Day always use 4. |
| **Tries per pose** | Setup or the camera | 1 to 5 quick takes per pose (3 s apart), then a picker to keep the best one. Tap a tray photo to change it later. |
| **Photo shape + size** | Setup or Customize | Shapes: 4:3, 1:1, 3:4, 16:9. Sizes: classic strip, 4x6 and 6x4 prints (300 dpi), square post, Story, or custom (400 to 4000 px). `layoutFor()` in `src/lib/strip.js` fits the pairs as large as possible (more columns, or meme under photo, when that is bigger). Lists live in `src/config.js`. |
| **Group fit** | Automatic, from the group size | Each meme has `people` (default 1) and optional `"crowd": true` (any group that size or bigger). Poses and memes that fit the group come first; changing the group size swaps unshot memes. The meme picker shows a people badge and a "Fits N" filter. Live Imgflip memes have no count and rank last. |
| **Meme captions + stickers** | `screens/Customize.jsx` | Drawn into every export. Stickers are draggable (or arrow keys). |
| **Stories export (9:16)** | Result format switch | `LAYOUTS.story` in `lib/strip.js`. |
| **Boomerang GIF** | Result format switch | Camera grabs a short burst around each shot (`BURST` in `config.js`); `lib/gif.js` encodes it in the browser. Not available for uploaded photos. |
| **Meme match score** | Result, meme-led modes | On-device MediaPipe face + pose comparison (`lib/match.js`). Models are self-hosted in `public/mediapipe/` by `scripts/setup-vision.js`, which runs on `npm install`. |
| **GIFs & stickers to mimic** | `server/gifs.js`, `components/GifBrowser.jsx`, `lib/anim.js`, `data/gifs.json` | Meme screen has Memes / GIFs / Stickers tabs; Meme first and Battle can set "What to mimic" to GIFs (they loop on the camera screen); Customize adds GIF stickers. GIFs animate in the boomerang and use their middle frame in PNG/Story. Without a key, a curated Imgflip set is used (no stickers). Add `GIPHY_API_KEY` or `TENOR_API_KEY` to `.env` (see `.env.example`) for full search, trending and stickers. |
| **Private gallery** | Gallery icon in the nav | IndexedDB in this browser only (`lib/gallery.js`). |
| **Event mode** | Setup → "Hosting a party or wedding?" | Self-serve tablet booth: event name/hashtag on strips, auto-saves to the gallery, resets for each group. Hosts exit with a 1.5s press-and-hold. |

If the match score says the model could not load, run `node scripts/setup-vision.js` to (re)download the models.

## Modes

- **Classic:** strike the 4 poses, then the app matches a meme twin to each one (Shuffle / Search / Add your own on the Memes screen).
- **Meme first:** the 4 memes are picked up front. The camera shows the one to recreate (a card with a hint, plus a corner overlay in the viewfinder you can see from across the room). The Memes screen is skipped, and the strip subtitle reads "YOUR REMAKE / THE ORIGINAL". The swap button on the prompt card draws a different meme.

The mode lives in `state.mode` (`src/state/store.jsx`). The toggle is `src/components/ModeSwitch.jsx` and appears on Home and Setup.

## How the memes work

- `GET /api/memes` merges the curated library in `data/memes.json` with Imgflip's live top-100 list (cached 6 h). Live memes get auto-sorted into categories using each category's `keywords`. If Imgflip is down, you get the library alone. If the whole API is down, the app falls back to the JSON bundled into the frontend.
- The first automatic match for each pose always comes from the curated library. Shuffle and search also include the live memes.
- `GET /api/img?url=…` proxies and disk-caches meme images (`server/.cache/`) with CORS headers, so the canvas can export the strip as a PNG. It only fetches public http(s) images up to 10 MB.

## Privacy

Photos are captured and composited entirely in the browser (canvas). They're never uploaded. The only network traffic is fetching meme images through the proxy.

## Structure

```
data/            memes.json, poses.json (editable content)
server/          api.js (meme API + image proxy), index.js (prod server), check-memes.js
src/
  motion/tokens.js   all motion values
  config.js          app settings
  state/store.jsx    app state (React context + reducer)
  lib/               camera, memes, images, filters, strip renderer, sound
  components/        ui.jsx (Screen, Button, Chip, Notice…), StripView.jsx (live strip preview)
  screens/           Home, Setup, Camera, Memes, Customize, Result
```
