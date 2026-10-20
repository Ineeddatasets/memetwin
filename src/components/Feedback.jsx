// Feedback UI: a form (rating, comment, optional email, "OK to show publicly"), the post-print
// "How was it?" prompt, the "Send feedback" dialog, and the landing page "What people are saying".
import { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChatCircleText, CheckCircle, EnvelopeSimple, X } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, IconButton, Notice } from './ui.jsx';
import { FACES, dismissAsk, feedbackDetails, sendFeedback } from '../lib/feedback.js';
import testimonials from '../../data/testimonials.json';
import { spring, stagger } from '../motion/tokens.js';

function Faces({ value, onChange, size = 'md' }) {
  return (
    <div className={`faces faces-${size}`} role="radiogroup" aria-label="How was it?">
      {FACES.map((f) => (
        <motion.button key={f.value} type="button" role="radio" aria-checked={value === f.value} aria-label={f.label} title={f.label}
          className={`face ${value === f.value ? 'is-on' : ''}`} onClick={() => onChange(f.value)} whileTap={{ scale: 0.85 }} transition={spring.bouncy}>
          <span aria-hidden="true">{f.emoji}</span>
          <span className="face-label">{f.label}</span>
        </motion.button>
      ))}
    </div>
  );
}

/** The feedback form. `where` tells the owner where it was sent from. */
export function FeedbackForm({ where, initialRating = null, onDone }) {
  const { state } = useStore();
  const id = useId();
  const [rating, setRating] = useState(initialRating);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [pub, setPub] = useState(false);
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [withDetails, setWithDetails] = useState(true);
  const [trap, setTrap] = useState(''); // honeypot: hidden from people, bots fill it in
  const [status, setStatus] = useState({ kind: 'idle' }); // idle | sending | sent | fallback | error
  const details = feedbackDetails(state);

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ kind: 'sending' });
    const r = await sendFeedback({
      rating, message: message.trim(), email: email.trim(), public: pub && !!message.trim(), name: name.trim(), place: place.trim(),
      where, details: withDetails ? details : null, website: trap,
    });
    if (r.ok) { setStatus({ kind: 'sent' }); setTimeout(() => onDone?.(), 1800); }
    else if (r.fallback) setStatus({ kind: 'fallback', href: r.fallback });
    else setStatus({ kind: 'error', text: r.error });
  };

  if (status.kind === 'sent') {
    return (
      <motion.div className="fb-thanks" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.pop}>
        <CheckCircle size={36} weight="fill" />
        <h3>Thank you!</h3>
        <p className="field-hint">Every message gets read. {email ? 'We’ll reply if there’s anything to follow up.' : ''}</p>
      </motion.div>
    );
  }

  return (
    <form className="fb-form" onSubmit={submit}>
      <Faces value={rating} onChange={setRating} />
      <label className="field">
        <span className="label">{rating && rating <= 2 ? 'What went wrong?' : 'What should we fix or add?'} <span className="optional">optional</span></span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3}
          placeholder={rating && rating <= 2 ? 'The camera froze when…' : 'I wish I could…'} />
      </label>
      <label className="field">
        <span className="label">Your email <span className="optional">optional, only if you’d like a reply</span></span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} placeholder="you@example.com" autoComplete="email" />
      </label>

      <label className="fb-check">
        <input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} disabled={!message.trim()} />
        <span>You can show my comment on the MemeTwin website <span className="optional">(first name only, after a quick review)</span></span>
      </label>
      <AnimatePresence initial={false}>
        {pub && message.trim() && (
          <motion.div className="fb-public" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <label className="field"><span className="label">First name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Mia" autoComplete="given-name" /></label>
            <label className="field"><span className="label">City <span className="optional">optional</span></span><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={40} placeholder="Manila" /></label>
          </motion.div>
        )}
      </AnimatePresence>

      <label className="fb-check">
        <input type="checkbox" checked={withDetails} onChange={(e) => setWithDetails(e.target.checked)} />
        <span>Include basic details to help fix bugs</span>
      </label>
      <details className="fb-details" aria-describedby={id}>
        <summary>What’s included</summary>
        <ul id={id}>
          {Object.entries(details).map(([k, v]) => <li key={k}><strong>{k}</strong>: {v}</li>)}
          <li>Never your photos or strips.</li>
        </ul>
      </details>

      <input className="fb-trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} name="website" />

      {status.kind === 'error' && <Notice>{status.text}</Notice>}
      {status.kind === 'fallback' ? (
        <div className="fb-fallback">
          <Notice tone="info">We couldn’t send it from here. Your email app can send it instead; everything you wrote is already filled in.</Notice>
          <a className="btn btn-primary" href={status.href} onClick={() => setTimeout(() => onDone?.(), 400)}>
            <span className="btn-inner"><EnvelopeSimple /> Send by email</span>
          </a>
        </div>
      ) : (
        <Button type="submit" disabled={status.kind === 'sending' || (!rating && !message.trim())}>
          {status.kind === 'sending' ? 'Sending…' : 'Send feedback'}
        </Button>
      )}
    </form>
  );
}

/** "Send feedback" dialog, opened from anywhere with actions.set({ feedbackOpen: 'where' }). */
export function FeedbackDialog() {
  const { state, actions } = useStore();
  const open = !!state.feedbackOpen;
  const close = () => actions.set({ feedbackOpen: null });
  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div className="sheet card fb-sheet" role="dialog" aria-modal="true" aria-labelledby="fb-title"
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={spring.soft} onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head fb-head">
              <span className="remote-icon"><ChatCircleText size={22} weight="fill" /></span>
              <div>
                <h3 id="fb-title">Send feedback</h3>
                <p className="field-hint">Bugs, ideas, or just how it went. It goes straight to the person who makes MemeTwin.</p>
              </div>
              <IconButton label="Close" className="icon-btn-sm" onClick={close}><X /></IconButton>
            </div>
            <FeedbackForm where={state.feedbackOpen} onDone={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** After printing: "How was your MemeTwin?" One tap, then an optional comment. */
export function RatingPrompt({ onClose }) {
  const [rating, setRating] = useState(null);
  return (
    <div className="rating-prompt">
      <div className="fb-head">
        <div>
          <h3>How was your MemeTwin?</h3>
          {!rating && <p className="field-hint">One tap helps a lot.</p>}
        </div>
        <IconButton label="Not now" className="icon-btn-sm" onClick={() => { dismissAsk(); onClose(); }}><X /></IconButton>
      </div>
      {rating ? <FeedbackForm where="after printing" initialRating={rating} onDone={onClose} /> : <Faces value={rating} onChange={setRating} size="lg" />}
    </div>
  );
}

/** Landing page: real, approved comments (data/testimonials.json). Hidden until there are 3. */
export function Testimonials() {
  const { actions } = useStore();
  const items = testimonials.items || [];
  if (items.length < 3) return null;
  return (
    <section className="lp-section testimonials" aria-labelledby="testimonials-title">
      <h2 id="testimonials-title" className="lp-title">What people are saying</h2>
      <p className="lp-sub">Real comments from people who used MemeTwin, shared with their permission.</p>
      <motion.ul className="quote-grid" initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}
        variants={{ hidden: {}, show: { transition: { staggerChildren: stagger.results } } }}>
        {items.slice(0, 6).map((t) => (
          <motion.li key={t.text} className="quote" variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: spring.soft } }}>
            <span className="quote-face" aria-label={FACES.find((f) => f.value === t.rating)?.label}>{FACES.find((f) => f.value === t.rating)?.emoji}</span>
            <blockquote>{t.text}</blockquote>
            <span className="quote-by">{t.name}{t.place ? `, ${t.place}` : ''}</span>
          </motion.li>
        ))}
      </motion.ul>
      <Button variant="secondary" onClick={() => actions.set({ feedbackOpen: 'landing page' })} icon={<ChatCircleText />}>Share yours</Button>
    </section>
  );
}
