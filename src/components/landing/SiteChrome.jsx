// Landing navigation (desktop links + mobile menu) and the full site footer.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Aperture, ArrowRight, EnvelopeSimple, FacebookLogo, List, X } from '@phosphor-icons/react';
import { useStore } from '../../state/store.jsx';
import { Button, IconButton } from '../ui.jsx';
import { SECTIONS, SITE, scrollToSection } from '../../site.js';
import { duration, easing, spring } from '../../motion/tokens.js';

// Go to a landing section, switching back to Home first when on a legal page.
export function useGoToSection() {
  const { state, actions } = useStore();
  return (id) => {
    if (state.screen === 'home' && scrollToSection(id)) return;
    // Home scrolls to this section once it has mounted (see Home.jsx).
    actions.set({ pendingSection: id });
    actions.go('home', -1);
  };
}

export function Logo() {
  const { actions } = useStore();
  return (
    <button type="button" className="logo" onClick={() => { actions.go('home', -1); window.scrollTo({ top: 0 }); }} aria-label={`${SITE.name} home`}>
      <span className="logo-mark"><Aperture size={18} weight="bold" /></span>
      <span className="logo-word">meme<span>twin</span></span>
    </button>
  );
}

// Scroll-spy: which landing section is on screen right now.
// A thin band ~35-40% down the viewport decides the active section; the footer (Contact)
// takes over once half of it is visible. Uses IntersectionObserver, never scroll listeners.
// Sections without their own nav link highlight the closest related link.
const ALIAS = { preview: 'how', events: 'features' };

function useActiveSection(enabled) {
  const [active, setActive] = useState(enabled ? 'top' : null);
  const lockUntil = useRef(0);    // after a click, keep the clicked item while the page scrolls
  const lastBand = useRef('top');

  useEffect(() => {
    if (!enabled) { setActive(null); return; }
    let band, foot, retry;
    const set = (id) => { if (Date.now() > lockUntil.current) setActive(id); };
    const attach = () => {
      const els = SECTIONS.map((s) => document.getElementById(s.id));
      // Home's sections mount after the screen transition; wait for them.
      if (els.some((e) => !e)) { retry = setTimeout(attach, 150); return; }
      band = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const id = ALIAS[e.target.id] || e.target.id;
            lastBand.current = id;
            set(id);
          }
        }
      }, { rootMargin: '-35% 0px -60% 0px' });
      els.filter((e) => e.id !== 'contact').forEach((e) => band.observe(e));
      Object.keys(ALIAS).forEach((id) => { const el = document.getElementById(id); if (el) band.observe(el); });
      foot = new IntersectionObserver(([e]) => set(e.isIntersecting ? 'contact' : lastBand.current), { threshold: 0.5 });
      foot.observe(document.getElementById('contact'));
    };
    attach();
    return () => { clearTimeout(retry); band?.disconnect(); foot?.disconnect(); };
  }, [enabled]);

  const claim = (id) => { setActive(id); lockUntil.current = Date.now() + 900; };
  return [active, claim];
}

export function SiteNav() {
  const { state, actions } = useStore();
  const goTo = useGoToSection();
  const [active, claim] = useActiveSection(state.screen === 'home');
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const ready = state.library.status === 'ready' && state.poses.length > 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    menuRef.current?.querySelector('button')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const pick = (id) => { setOpen(false); claim(id); goTo(id); };

  return (
    <>
      <nav className="site-links" aria-label="Main">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`site-link ${active === s.id ? 'is-active' : ''}`}
            aria-current={active === s.id ? 'location' : undefined}
            onClick={() => pick(s.id)}
          >
            {active === s.id && <motion.span layoutId="nav-pill" className="nav-pill" transition={spring.soft} />}
            <span className="site-link-label">{s.label}</span>
          </button>
        ))}
      </nav>
      <div className="site-actions">
        <Button className="nav-cta" onClick={actions.startBooth} disabled={!ready}>Start photobooth</Button>
        <IconButton label={open ? 'Close menu' : 'Open menu'} className="menu-btn" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={open ? 'x' : 'list'} style={{ display: 'grid' }} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: duration.micro }}>
              {open ? <X /> : <List />}
            </motion.span>
          </AnimatePresence>
        </IconButton>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            ref={menuRef}
            className="mobile-menu"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, transition: { duration: duration.micro } }}
            transition={{ duration: duration.short, ease: easing.out }}
          >
            <nav aria-label="Mobile">
              {SECTIONS.map((s, i) => (
                <motion.button
                  key={s.id}
                  type="button"
                  className={`mobile-link ${active === s.id ? 'is-active' : ''}`}
                  aria-current={active === s.id ? 'location' : undefined}
                  onClick={() => pick(s.id)}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...spring.soft, delay: i * 0.04 }}
                >
                  {s.label}
                </motion.button>
              ))}
              <motion.button
                type="button"
                className={`mobile-link ${state.screen === 'maker' ? 'is-active' : ''}`}
                onClick={() => { setOpen(false); actions.go('maker', 1); window.scrollTo({ top: 0 }); }}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ ...spring.soft, delay: SECTIONS.length * 0.04 }}
              >
                Meme Maker
              </motion.button>
            </nav>
            <Button size="lg" onClick={() => { setOpen(false); actions.startBooth(); }} disabled={!ready}>Start photobooth <ArrowRight /></Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function SiteFooter() {
  const { actions } = useStore();
  const goTo = useGoToSection();
  const year = new Date().getFullYear();
  const legal = (screen) => { actions.go(screen, 1); window.scrollTo({ top: 0 }); };

  return (
    <footer id="contact" className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>{SITE.description}</p>
        </div>

        <div className="footer-col">
          <h2>Product</h2>
          <button type="button" onClick={() => goTo('features')}>Features</button>
          <button type="button" onClick={() => goTo('how')}>How it works</button>
          <button type="button" onClick={actions.startBooth}>Start photobooth</button>
          <button type="button" onClick={() => { actions.go('maker', 1); window.scrollTo({ top: 0 }); }}>Meme Maker</button>
          <button type="button" onClick={() => actions.set({ shareOpen: true })}>Share MemeTwin (QR code)</button>
        </div>

        <div className="footer-col">
          <h2>Help</h2>
          <button type="button" onClick={() => goTo('about')}>About</button>
          <button type="button" onClick={() => goTo('faq')}>FAQ</button>
          <button type="button" onClick={() => legal('privacy')}>Privacy Policy</button>
          <button type="button" onClick={() => legal('terms')}>Terms of Service</button>
          <button type="button" onClick={() => actions.set({ feedbackOpen: 'footer' })}>Send feedback</button>
        </div>

        <div className="footer-col">
          <h2>Contact</h2>
          <a href={`mailto:${SITE.email}`}><EnvelopeSimple size={18} /> {SITE.email}</a>
          <a href={SITE.facebook.url} target="_blank" rel="noopener noreferrer"><FacebookLogo size={18} /> {SITE.facebook.label}</a>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {year} {SITE.name}. Made by {SITE.owner}</span>
        <span>Memes belong to their original creators.</span>
      </div>
    </footer>
  );
}
