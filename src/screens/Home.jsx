import { useEffect, useMemo } from 'react';
import { motion, useAnimate, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowRight, ArrowsClockwise, CaretRight, Fire } from '@phosphor-icons/react';
import { isMemeLed, useStore } from '../state/store.jsx';
import Kiosk from './Kiosk.jsx';
import { readStreak } from '../lib/daily.js';
import { Button, IconButton, Item, MemeImg, Screen } from '../components/ui.jsx';
import StripView, { samplePhoto } from '../components/StripView.jsx';
import ModeSwitch from '../components/ModeSwitch.jsx';
import { WeeklyChallenges } from '../components/Challenges.jsx';
import { Testimonials } from '../components/Feedback.jsx';
import { About, Events, Faq, Features, FinalCta, HowItWorks, Preview } from '../components/landing/Sections.jsx';
import { SITE, scrollToSection } from '../site.js';
import { layoutFor } from '../lib/strip.js';
import { stickerPreviewUrl } from '../lib/stickers.js';
import { duration, easing, spring, stagger, timing } from '../motion/tokens.js';

const HEADLINE = ['Strike', 'a', 'pose.', 'Meet', 'your'];

export default function Home() {
  const { state } = useStore();
  return state.kiosk.enabled ? <Kiosk /> : <Landing />;
}

function Landing() {
  const { state, actions } = useStore();
  const reduced = useReducedMotion();
  const [ctaScope, animate] = useAnimate();
  const ready = state.library.status === 'ready' && state.poses.length > 0;

  const memeLed = isMemeLed(state.mode);
  const daily = state.mode === 'daily';
  const streak = useMemo(() => (daily ? readStreak() : null), [daily]);
  // One meme per drawn pose, used for the demo strip and the "today's poses" row.
  // In meme-led modes these are the actual memes the group will recreate.
  const twins = useMemo(
    () => state.poses.map((p, i) => (memeLed && state.memes[i])
      || state.library.memes.find((m) => m.category === p.category && m.source === 'library') || null),
    [state.poses, state.library.memes, state.memes, memeLed]
  );
  // Battle shoots each meme twice (once per team), so show each round once.
  const listIdx = state.mode === 'battle' ? [0, 2] : state.poses.map((_, i) => i);
  const listTitle = { classic: "Today's poses", memeFirst: 'Memes to recreate', daily: "Today's challenge", battle: 'Battle memes', photobooth: 'Pose ideas' }[state.mode];
  const booth = state.mode === 'photobooth';
  const demoLayout = useMemo(() => layoutFor({ count: 4, memes: !booth }), [booth]);
  const sample = useMemo(() => samplePhoto(Math.max(2, state.groupSize)), [state.groupSize]);

  // Arriving from another page via a nav/footer link: scroll to that section after the transition.
  useEffect(() => {
    if (!state.pendingSection) return;
    const id = state.pendingSection;
    const t = setTimeout(() => { scrollToSection(id); actions.set({ pendingSection: null }); }, duration.screen * 1000);
    return () => clearTimeout(t);
  }, [state.pendingSection]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gentle idle nudge on the main CTA every few seconds.
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => {
      if (ctaScope.current) animate(ctaScope.current, { rotate: [0, -2, 2, -1, 0], scale: [1, 1.03, 1] }, { duration: 0.6 });
    }, timing.idleWiggleMs);
    return () => clearInterval(id);
  }, [reduced]); // eslint-disable-line react-hooks/exhaustive-deps


  return (
    <Screen direction={state.direction} className="home">
      <section className="hero" id="top">
        <div className="hero-copy">
          <h1 className="hero-title">
            {HEADLINE.map((w, i) => (
              <motion.span
                key={i}
                className="hero-word"
                initial={{ y: 40, opacity: 0, rotate: i % 2 ? 4 : -4 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                transition={{ ...spring.bouncy, delay: 0.1 + i * stagger.letters }}
              >
                {w}
              </motion.span>
            ))}
            <motion.span
              className="hero-pill"
              initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: -2 }}
              transition={{ ...spring.pop, delay: 0.1 + HEADLINE.length * stagger.letters + 0.08 }}
            >
              meme twin.
            </motion.span>
          </h1>
          <Item as="p" className="hero-sub">
            A photobooth for 1 to 7 friends. Four silly poses, one printable strip, and a famous meme beside every shot.
          </Item>
          <Item className="hero-secondary">
            <Button variant="secondary" onClick={() => scrollToSection('how')} icon={<ArrowDown />}>See how it works</Button>
          </Item>
        </div>

        <Item className="booth-card">
          <div className="booth-visual" aria-hidden="true">
            <motion.div
              className="booth-strip"
              initial={{ y: 60, rotate: 0, opacity: 0 }}
              animate={{ y: 0, rotate: -6, opacity: 1 }}
              transition={{ duration: duration.screen * 1.6, ease: easing.out, delay: 0.25 }}
            >
              <StripView
                layout={demoLayout}
                shots={Array(4).fill({ src: sample })}
                memes={twins}
                paletteId={state.paletteId}
                customBg={state.customBg}
                frameId={state.frameId}
                designId={state.designId}
                filterId={state.filterId}
                header={SITE.name.toUpperCase()}
                mode={state.mode}
                footer={state.footer}
                dateStamp
              />
            </motion.div>
            {twins[0] && !booth && (
              <motion.div
                className="booth-sticker"
                initial={{ scale: 0, rotate: 20 }}
                animate={{ scale: 1, rotate: 8 }}
                transition={{ ...spring.pop, delay: 0.7 }}
              >
                <MemeImg url={twins[0].url} alt="" />
              </motion.div>
            )}
          </div>

          <div className="booth-actions">
            <ModeSwitch id="mode-home" />
            <div ref={ctaScope}>
              <Button size="xl" onClick={actions.startBooth} disabled={!ready} icon={null}>
                Start photobooth <ArrowRight weight="bold" />
              </Button>
            </div>
            <p className="booth-note">Already have photos? Use them instead of the camera. <button type="button" className="link-btn" onClick={() => { actions.set({ openRemotePanel: true }); actions.startBooth(); }}>Join a friend far away</button> · <button type="button" className="link-btn" onClick={() => actions.set({ shareOpen: true })}>Share with a QR code</button></p>
            <MakerCard onOpen={() => actions.go('maker', 1)} />
          </div>

          <div className="today">
            <div className="today-head">
              <span>{listTitle}</span>
              {daily ? (
                streak?.count > 0 && <span className="streak-mini"><Fire size={14} weight="fill" /> {streak.count}-day streak</span>
              ) : (
                <IconButton label={memeLed ? 'Draw new memes' : 'Draw new poses'} className="icon-btn-sm" onClick={actions.newSession} disabled={!ready}>
                  <ArrowsClockwise />
                </IconButton>
              )}
            </div>
            <motion.ul
              key={state.mode + state.poses.map((p) => p.text).join()}
              className="today-list"
              initial="hidden"
              animate="show"
              variants={{ hidden: {}, show: { transition: { staggerChildren: stagger.results } } }}
            >
              {listIdx.map((i) => state.poses[i]).map((p, k) => p && (
                <motion.li
                  key={p.text + k}
                  className="today-item"
                  variants={{ hidden: { opacity: 0, y: 10, scale: 0.9 }, show: { opacity: 1, y: 0, scale: 1, transition: spring.pop } }}
                >
                  <span className={`today-thumb ${booth ? 'is-emoji' : ''}`}>{booth ? <span aria-hidden="true">{p.emoji}</span> : twins[listIdx[k]] && <MemeImg url={twins[listIdx[k]].url} alt="" loading="lazy" />}</span>
                  <span className="today-label">{memeLed ? twins[listIdx[k]]?.name : p.text}</span>
                </motion.li>
              ))}
            </motion.ul>
          </div>

          <WeeklyChallenges className="booth-weekly" onBadges={() => actions.go('gallery', 1)} />
        </Item>
      </section>

      <Features />
      <HowItWorks />
      <Preview />
      <Events />
      <About />
      <Faq />
      <FinalCta />
      <Testimonials />
    </Screen>
  );
}

// The second way in: the Meme Maker, for memes and GIFs without shooting a strip.
const MAKER_FACES = ['f-lol', 'f-cool', 'f-hearteyes'];
function MakerCard({ onOpen }) {
  return (
    <motion.button type="button" className="maker-card" onClick={onOpen} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} transition={spring.soft}>
      <span className="maker-card-faces" aria-hidden="true">
        {MAKER_FACES.map((id) => <img key={id} src={stickerPreviewUrl({ art: id }, 96)} alt="" draggable={false} />)}
      </span>
      <span className="maker-card-text">
        <strong>Meme Maker</strong>
        <span>Make your own meme or GIF with text, stickers and filters.</span>
      </span>
      <CaretRight className="maker-card-go" weight="bold" aria-hidden="true" />
    </motion.button>
  );
}
