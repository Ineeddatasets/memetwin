// Landing-page sections shown below the hero on Home.
// Each section uses a different layout family: bento, step track, phone gallery, split list, accordion, CTA band.
import { useId, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight, Browser, Camera, CaretDown, CheckCircle, DeviceMobile, FilmStrip, Gif, Gift, ImageSquare, Monitor, Palette, Printer, ShieldCheck, Shuffle, Sparkle, Timer, UserCircleMinus, UsersThree,
} from '@phosphor-icons/react';
import { useStore } from '../../state/store.jsx';
import { Button, MemeImg, PersonIcon } from '../ui.jsx';
import StripView, { samplePhoto } from '../StripView.jsx';
import ModeSwitch, { MODE_COPY } from '../ModeSwitch.jsx';
import { SITE } from '../../site.js';
import { FRAMES } from '../../config.js';
import { PACKS } from '../../lib/packs.js';
import { duration, easing, spring, stagger } from '../../motion/tokens.js';

// Section wrapper: fades up once as it enters the viewport.
function Reveal({ id, className = '', children, labelledBy }) {
  return (
    <motion.section
      id={id}
      aria-labelledby={labelledBy}
      className={`lp-section ${className}`}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: duration.reveal, ease: easing.out }}
    >
      {children}
    </motion.section>
  );
}

// First curated meme from each named category, for visuals.
function useShowcaseMemes(categories) {
  const { state } = useStore();
  return useMemo(
    () => categories.map((c) => state.library.memes.find((m) => m.category === c && m.source === 'library')).filter(Boolean),
    [state.library.memes, categories]
  );
}

// Three themed mini strips fanned out in the "themes" tile.
const FAN = [
  { pack: 'summer', rot: -8 },
  { pack: 'newyear', rot: 1 },
  { pack: 'birthday', rot: 9 },
];
const MODE_LINES = {
  classic: 'pose first, then meet your meme twins.',
  memeFirst: 'see a meme, recreate it.',
  daily: 'the same 4 memes for everyone, every day.',
  battle: 'two teams, same memes, everyone votes.',
  photobooth: 'a classic photo strip, no memes.',
};

const FEATURE_CATS = ['shocked', 'side-eye', 'thinking', 'celebrate'];
const STRIP_CATS = ['tongue', 'hug', 'cool', 'laughing'];
const PREVIEW_CATS = ['thinking', 'karate', 'shocked', 'praying'];
const CTA_CATS = ['pointing', 'celebrate'];
const EVENT_CATS = ['celebrate', 'hug', 'laughing'];

/* ── Features: bento ─────────────────────────────────────── */
export function Features() {
  const { state } = useStore();
  const memes = useShowcaseMemes(FEATURE_CATS);
  const stripMemes = useShowcaseMemes(STRIP_CATS);
  const sample = useMemo(() => samplePhoto(3), []);

  return (
    <Reveal id="features" labelledBy="features-title">
      <h2 id="features-title" className="lp-title">Built for silly group photos</h2>
      <p className="lp-sub">Everything a real photobooth does, plus famous memes, party games, and a strip you can style any way you like.</p>

      <div className="bento">
        <article className="bento-cell bento-memes">
          <div className="bento-text">
            <h3>A famous meme beside every shot</h3>
            <p>Each pose is matched with a meme people recognize instantly. Shuffle it, search for another, or drop in your own.</p>
          </div>
          <div className="meme-collage" aria-hidden="true">
            {memes.map((m, i) => (
              <motion.div
                key={m.url}
                className="collage-item"
                style={{ '--tilt': `${[-6, 4, -3, 7][i]}deg` }}
                initial={{ opacity: 0, scale: 0.7 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ ...spring.pop, delay: i * stagger.items * 2 }}
              >
                <MemeImg url={m.url} alt="" loading="lazy" />
              </motion.div>
            ))}
          </div>
        </article>

        <article className="bento-cell bento-strip">
          <div className="bento-text">
            <h3>{PACKS.length} themes, {FRAMES.length} frames, any color</h3>
            <p>Pick a party theme or mix your own: solid colors, gradients, stickers, and captions.</p>
          </div>
          <div className="strip-fan" aria-hidden="true">
            {FAN.map((f, i) => {
              const pack = PACKS.find((p) => p.id === f.pack);
              return (
                <motion.div
                  key={f.pack}
                  className={`fan-strip fan-${i}`}
                  initial={{ opacity: 0, y: 30, rotate: 0 }}
                  whileInView={{ opacity: 1, y: 0, rotate: f.rot }}
                  viewport={{ once: true }}
                  transition={{ ...spring.soft, delay: 0.1 + i * 0.12 }}
                >
                  <StripView
                    shots={Array(4).fill({ src: sample })}
                    memes={stripMemes}
                    paletteId={pack?.paletteId}
                    frameId={pack?.frameId}
                    filterId="color"
                    header={pack?.header}
                    footer={pack?.footer}
                    mode={state.mode}
                    dateStamp={false}
                  />
                </motion.div>
              );
            })}
          </div>
        </article>

        <article className="bento-cell bento-modes">
          <h3>Five ways to play</h3>
          <ul className="mode-list">
            {Object.entries(MODE_COPY).map(([id, m]) => {
              const Icon = m.icon;
              return (
                <li key={id}>
                  <span className="mode-list-icon"><Icon size={18} weight="fill" /></span>
                  <span><strong>{id === 'daily' ? 'Meme of the Day' : m.label}</strong> {MODE_LINES[id]}</span>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="bento-cell bento-formats">
          <h3>Post it anywhere</h3>
          <p>Download a print-ready strip, a 9:16 Story, or a looping boomerang GIF.</p>
          <div className="format-pills" aria-hidden="true">
            <span><FilmStrip size={16} /> Strip</span>
            <span><DeviceMobile size={16} /> Story</span>
            <span className="is-on"><Gif size={16} /> Boomerang</span>
          </div>
        </article>

        <article className="bento-cell bento-private">
          <span className="bento-icon"><ShieldCheck size={26} weight="fill" /></span>
          <h3>Your photos stay on your phone</h3>
          <p>Photos are taken and turned into a strip right in your browser. Nothing is uploaded, unless you shoot with a friend far away in remote mode.</p>
        </article>

        <article className="bento-cell bento-group">
          <div className="bento-people" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => (
              <PersonIcon key={i} size={26} color={i === 6 ? 'var(--accent)' : 'currentColor'} />
            ))}
          </div>
          <h3>Hands-free for 1 to 7 friends</h3>
          <p>Prop your phone up, pick a timer, and let role cards tell everyone who to play.</p>
          <div className="bento-timers" aria-hidden="true">
            {[3, 5, 10, 15].map((t) => <span key={t} className={t === 5 ? 'is-on' : ''}><Timer size={14} /> {t}s</span>)}
          </div>
        </article>
      </div>
    </Reveal>
  );
}

/* ── How it works: step track (follows the real mode switch) ── */
const STEPS = {
  classic: [
    { icon: Camera, title: 'Pose', body: 'Follow 4 pose prompts. A countdown snaps each shot so nobody has to hold the phone.' },
    { icon: Shuffle, title: 'Match', body: 'MemeTwin pairs every photo with a famous meme. Shuffle until it feels right.' },
    { icon: Printer, title: 'Print', body: 'Style your strip, then download or share it as a PNG.' },
  ],
  memeFirst: [
    { icon: ImageSquare, title: 'See the meme', body: 'MemeTwin shows a famous meme on screen and keeps it in the corner of the camera.' },
    { icon: UsersThree, title: 'Recreate it', body: 'Your crew copies it while the countdown runs. Four memes, four shots.' },
    { icon: Printer, title: 'Print', body: 'Your remake sits next to the original. Download or share the strip.' },
  ],
  daily: [
    { icon: ImageSquare, title: "Get today's memes", body: 'Everyone gets the same 4 memes today, so you can compare strips with friends.' },
    { icon: UsersThree, title: 'Recreate them', body: 'Copy each one while the countdown runs, then see how close you got.' },
    { icon: Printer, title: 'Keep the streak', body: 'Print your strip to grow your daily streak. Come back tomorrow for new memes.' },
  ],
  battle: [
    { icon: UsersThree, title: 'Split into teams', body: 'Two teams take turns recreating the same 2 memes.' },
    { icon: Camera, title: 'Shoot both sides', body: 'Each team gets its own countdown for every meme.' },
    { icon: Printer, title: 'Vote and print', body: 'Pass the phone around to vote. The winners get a crown on the strip.' },
  ],
  photobooth: [
    { icon: Camera, title: 'Strike a pose', body: 'A classic photobooth: the countdown snaps each shot, with pose ideas if you want them.' },
    { icon: Palette, title: 'Pick a look', body: 'Choose a filter like Photobooth, Film or Noir, then a color and frame for your strip.' },
    { icon: Printer, title: 'Print', body: 'Your photos in one strip with your title at the bottom. Download or share it.' },
  ],
};

export function HowItWorks() {
  const { state } = useStore();
  const steps = STEPS[state.mode] || STEPS.classic;
  return (
    <Reveal id="how" className="lp-how" labelledBy="how-title">
      <h2 id="how-title" className="lp-title">From pose to print in three steps</h2>
      <div className="how-mode"><ModeSwitch id="mode-landing" /></div>

      <ol className="how-track">
        {steps.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={i} className="how-step">
              <span className="how-icon">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={state.mode} initial={{ scale: 0.4, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.4, opacity: 0 }} transition={spring.pop}>
                    <Icon size={26} />
                  </motion.span>
                </AnimatePresence>
              </span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={state.mode + i} className="how-copy" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: duration.short, delay: i * stagger.items }}>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </motion.div>
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
    </Reveal>
  );
}

/* ── Product preview: real UI pieces, scaled into phone frames ── */
export function Preview() {
  const memes = useShowcaseMemes(PREVIEW_CATS);
  const sample = useMemo(() => samplePhoto(3), []);
  const sample2 = useMemo(() => samplePhoto(4), []);

  return (
    <Reveal id="preview" className="lp-preview" labelledBy="preview-title">
      <h2 id="preview-title" className="lp-title">See it before you start</h2>
      <p className="lp-sub">These are the real screens you will use, shrunk down.</p>

      <div className="phones">
        <figure className="phone">
          <div className="phone-screen" aria-hidden="true">
            <div className="phone-content">
              <div className="prompt-card">
                <span className="prompt-step">Pose 2 of 4</span>
                <span className="prompt-text"><span className="prompt-emoji">🤔</span> Deep thinker</span>
              </div>
              <div className="viewfinder pv-viewfinder">
                <img src={sample} alt="" className="video" />
                <div className="guide"><div className="guide-box" style={{ width: '58%' }} /></div>
                <div className="overlay-center">
                  <svg className="ring" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" className="ring-track" />
                    <circle cx="60" cy="60" r="52" className="ring-progress" pathLength="1" strokeDasharray="0.62 1" />
                  </svg>
                  <span className="count is-final">3</span>
                </div>
              </div>
              <div className="tray">
                <div className="tray-slot"><div className="tray-shot"><img src={sample2} alt="" /></div></div>
                <div className="tray-slot is-active"><span className="tray-num">2</span></div>
                <div className="tray-slot"><span className="tray-num">3</span></div>
                <div className="tray-slot"><span className="tray-num">4</span></div>
              </div>
              <div className="control-row">
                <span className="label">Timer</span>
                <div className="seg">
                  {[3, 5, 10, 15].map((t) => (
                    <span key={t} className={`seg-opt ${t === 5 ? 'is-active' : ''}`}>
                      {t === 5 && <span className="seg-thumb" />}
                      <span className="seg-label">{t}s</span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="control-row">
                <span className="label">Pals</span>
                <div className="stepper"><span className="stepper-val">3</span></div>
              </div>
              <span className="btn btn-primary btn-lg pv-btn"><span className="btn-inner"><Timer weight="fill" /> Counting down</span></span>
            </div>
          </div>
          <figcaption>Shoot with a hands-free countdown</figcaption>
        </figure>

        <figure className="phone phone-raised">
          <div className="phone-screen" aria-hidden="true">
            <div className="phone-content">
              <h2 className="screen-title pv-title">Meet your meme twins</h2>
              <div className="twin-list">
                {memes.slice(0, 3).map((m, i) => (
                  <div key={m.url} className={`twin-row ${i === 0 ? 'is-target' : ''}`}>
                    <div className="twin-photo"><img src={i % 2 ? sample2 : sample} alt="" /><span className="twin-pose">{['🤔 Deep thinker', '🥋 Karate chop', '😱 Shocked face!'][i]}</span></div>
                    <div className="twin-meme">
                      <div className="meme-frame"><div className="meme-develop"><MemeImg url={m.url} alt="" loading="lazy" /></div></div>
                      <div className="meme-meta"><span className="meme-name">{m.name}</span><span className="shuffle-btn"><Shuffle size={14} /> Shuffle</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <figcaption>Get matched with a meme twin</figcaption>
        </figure>

        <figure className="phone">
          <div className="phone-screen" aria-hidden="true">
            <div className="phone-content pv-print">
              <div className="printer-body"><span className="printer-light" /><span className="printer-slot" /></div>
              <div className="pv-strip">
                <StripView
                  shots={[{ src: sample }, { src: sample2 }, { src: sample }, { src: sample2 }]}
                  memes={memes}
                  paletteId="peach"
                  frameId="scrapbook"
                  filterId="color"
                  header={SITE.name.toUpperCase()}
                  footer="the whole crew"
                  dateStamp
                />
              </div>
            </div>
          </div>
          <figcaption>Print it, post it, or make a boomerang</figcaption>
        </figure>
      </div>
    </Reveal>
  );
}

/* ── Events: for hosts (party, wedding, office) ─────────── */
const EVENT_POINTS = [
  'Your event name and hashtag on every strip',
  'Guests tap to start, no setup or explaining',
  'Resets itself for the next group',
  "Every strip is saved to the host's gallery on that device",
];

export function Events() {
  const { state, actions } = useStore();
  const memes = useShowcaseMemes(EVENT_CATS);
  const openEvent = () => {
    actions.set({ openEventPanel: true });
    actions.startBooth();
  };
  return (
    <Reveal id="events" className="lp-events" labelledBy="events-title">
      <div className="events-copy">
        <h2 id="events-title" className="lp-title">Bring it to your party</h2>
        <p className="lp-sub">Event mode turns any tablet into a self-serve photobooth for weddings, birthdays, and office parties.</p>
        <ul className="event-points">
          {EVENT_POINTS.map((p, i) => (
            <motion.li key={p} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              transition={{ duration: duration.short, delay: i * stagger.items }}>
              <CheckCircle size={20} weight="fill" /> {p}
            </motion.li>
          ))}
        </ul>
        <Button variant="secondary" onClick={openEvent} icon={<Monitor />} disabled={state.library.status !== 'ready'}>Set up event mode</Button>
      </div>

      <div className="tablet" aria-hidden="true">
        <div className="tablet-screen">
          <div className="tablet-content">
            <div className="tablet-memes">
              {memes.map((m, i) => (
                <span key={m.url} className={`tablet-meme tm-${i}`}><MemeImg url={m.url} alt="" loading="lazy" /></span>
              ))}
            </div>
            <span className="tablet-title">Ana &amp; Leo's wedding</span>
            <span className="tablet-tag">#AnaAndLeo2026</span>
            <span className="btn btn-primary tablet-cta"><span className="btn-inner">Tap to start <ArrowRight /></span></span>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/* ── About / credibility: split, honest facts instead of testimonials ── */
const FACTS = [
  { icon: UserCircleMinus, title: 'No account needed', body: 'Open the page and start. There is nothing to sign up for.' },
  { icon: ShieldCheck, title: 'Photos never leave your device', body: 'The camera feed and your strip are processed inside your browser.' },
  { icon: Sparkle, title: 'Memes people actually know', body: "A hand-picked library plus Imgflip's public list of popular meme templates." },
  { icon: Gift, title: 'Free, with no watermark', body: 'Your strip is yours. No paywall and no logo stamped on it.' },
  { icon: Browser, title: 'Nothing to install', body: 'Works in a recent phone or laptop browser that has a camera.' },
];

export function About() {
  return (
    <Reveal id="about" className="lp-about" labelledBy="about-title">
      <div className="about-copy">
        <h2 id="about-title" className="lp-title">Made for fun, not for your data</h2>
        <p className="lp-sub">
          {SITE.name} is a free, independent project by {SITE.owner}. It is new, so instead of reviews, here is exactly how it works.
        </p>
      </div>
      <ul className="facts">
        {FACTS.map((f, i) => {
          const Icon = f.icon;
          return (
            <motion.li
              key={f.title}
              className="fact"
              initial={{ opacity: 0, x: 16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: duration.short, delay: i * stagger.items }}
            >
              <span className="fact-icon"><Icon size={22} /></span>
              <div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </Reveal>
  );
}

/* ── FAQ: accordion ──────────────────────────────────────── */
const FAQS = [
  { q: 'Is MemeTwin free?', a: 'Yes. It is free to use, with no account, no paywall, and no watermark on your strip.' },
  { q: 'Do I need to create an account?', a: 'No. Open the page, allow the camera, and start shooting.' },
  { q: 'Where do my photos go?', a: 'Nowhere. Photos are captured and turned into a strip inside your browser, and they are not uploaded. If you close the tab mid-strip, your work is kept in this browser for up to 24 hours so you can pick up where you left off; Start over deletes it. The one exception is remote mode: there, each photo is passed through our server to your friend’s phone and is not stored.' },
  { q: 'Which devices work?', a: 'Any recent browser on a phone, tablet, or laptop with a camera, such as Chrome, Safari, Edge, or Firefox. The page needs to load over HTTPS for the camera to work.' },
  { q: 'Why does it ask for my camera, and what if I blocked it?', a: 'The camera is only used to take your 4 photos. If you blocked it, tap the icon next to the address bar to allow it and then tap Try again. You can also use photos from your phone instead.' },
  { q: 'Can I use photos I already took?', a: 'Yes. On the camera screen, tap Use photos from your phone and pick up to as many photos as your strip has. Tap any of them to drag and zoom so it fits the frame, replace it, or retake it with the camera. You can mix phone photos and camera shots on one strip, and nothing is uploaded.' },
  { q: 'How many people fit in a photo?', a: 'One to seven. Pick your group size and MemeTwin adjusts the framing guide. For 6 or 7 people, step back or use the back camera.' },
  { q: 'Can I put my own pictures or stickers on the strip?', a: 'Yes. In Customize (and in Meme Maker), open Stickers: add glossy 3D emoticon faces (crying laughing, thumbs up, side eye, facepalm and more), meme gear like deal-with-it shades, a gold chain, a crown or laser eyes, speech bubbles and word art you can retype, emoji, or upload your own PNG, photo or GIF. Drag to move, then resize or tilt. Transparent PNGs work best, and your images stay on your device.' },
  { q: 'Can I make my own memes or GIFs?', a: 'Yes. Open Meme Maker (on the home page, after printing, or in the footer). Start from one of your photos, a boomerang or video clip from your session, any meme template, or an upload, then add classic meme text, captions or subtitles, stickers and a filter. Stills save as PNG; boomerangs, clips and GIFs save as a looping GIF.' },
  { q: 'Can I make a normal photo strip without memes?', a: 'Yes. Pick Photobooth mode for a classic strip: just your photos in one column with your title and the date at the bottom. Try the Photobooth, Film or Noir filters for that real-booth look.' },
  { q: 'What is meme-first mode?', a: 'Instead of posing first, MemeTwin shows you a famous meme and your group recreates it. The original stays in the corner of the camera so everyone can copy it.' },
  { q: 'What are Meme of the Day and Battle?', a: 'Meme of the Day gives everyone the same 4 memes each day, and printing your strip grows your streak. Battle splits your group into two teams that recreate the same memes, then everyone votes and the winners get a crown on the strip.' },
  { q: 'How does the match score work?', a: 'After a meme-led round, tap Score our remakes. MemeTwin compares the faces and poses in your photos with each original, right on your device. Cartoons and objects cannot be scored because there is no human face or body to compare.' },
  { q: 'Can I make a GIF or a Stories version?', a: 'Yes. On the print screen, switch between Strip, Story (9:16 for Instagram and TikTok), and Boomerang, a looping GIF made from a quick burst taken around each shot.' },
  { q: 'Can I use MemeTwin at a party or wedding?', a: 'Yes. In Setup, open Hosting a party or wedding? and start event mode. A tablet becomes a self-serve booth with your event name on every strip, and it resets itself for the next group.' },
  { q: 'Can I change the colors and frames?', a: 'Yes. Start from one of 9 strip designs (like Negative film, Contact sheet, Memories, Torn paper or Marquee), pick one of 12 theme packs, or mix your own from 11 frames, solid colors, gradients, and a custom color picker with RGB values. Add stickers and meme captions too.' },
  { q: 'Can I use my own meme?', a: 'Yes. On the meme screen you can search the library, upload an image from your device, or paste an image link.' },
  { q: 'How do I save or share my strip?', a: 'Tap Download PNG to save it, or Share to send it straight to an app on supported phones.' },
  { q: 'Can we mimic GIFs and stickers too?', a: 'Yes. In Meme first and Battle, set What to mimic to GIFs and the original loops on the camera screen so everyone can copy the whole move. On the meme screen you can browse GIFs, and in Customize you can drop animated stickers on your strip. Animated pieces play in the boomerang export.' },
  { q: 'Who owns the memes?', a: 'Memes belong to their original creators. MemeTwin only shows them next to your photos for personal, non-commercial fun.' },
];

export function Faq() {
  const [open, setOpen] = useState(0);
  const baseId = useId();
  return (
    <Reveal id="faq" className="lp-faq" labelledBy="faq-title">
      <h2 id="faq-title" className="lp-title">Questions, answered</h2>
      <div className="faq-list">
        {FAQS.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.q} className={`faq-item ${isOpen ? 'is-open' : ''}`}>
              <h3>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={isOpen}
                  aria-controls={`${baseId}-a${i}`}
                  id={`${baseId}-q${i}`}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                >
                  <span>{f.q}</span>
                  <motion.span className="faq-caret" animate={{ rotate: isOpen ? 180 : 0 }} transition={spring.soft}><CaretDown size={18} /></motion.span>
                </button>
              </h3>
              <div className="faq-a" id={`${baseId}-a${i}`} role="region" aria-labelledby={`${baseId}-q${i}`}>
                <div><p>{f.a}</p></div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="faq-more">Still stuck? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
    </Reveal>
  );
}

/* ── Closing CTA band ────────────────────────────────────── */
export function FinalCta() {
  const { state, actions } = useStore();
  const memes = useShowcaseMemes(CTA_CATS);
  const ready = state.library.status === 'ready' && state.poses.length > 0;
  return (
    <Reveal className="lp-cta" labelledBy="cta-title">
      <div className="cta-band">
        {memes.map((m, i) => (
          <motion.div
            key={m.url}
            className={`cta-sticker cta-sticker-${i}`}
            aria-hidden="true"
            initial={{ scale: 0, rotate: i ? 20 : -20 }}
            whileInView={{ scale: 1, rotate: i ? 8 : -9 }}
            viewport={{ once: true }}
            transition={{ ...spring.pop, delay: 0.2 + i * 0.12 }}
          >
            <MemeImg url={m.url} alt="" loading="lazy" />
          </motion.div>
        ))}
        <h2 id="cta-title" className="lp-title">Grab your friends and strike a pose</h2>
        <p className="lp-sub">Four poses and a few minutes. Your phone is all you need.</p>
        <Button size="lg" onClick={actions.startBooth} disabled={!ready}>Start photobooth <ArrowRight /></Button>
      </div>
    </Reveal>
  );
}
