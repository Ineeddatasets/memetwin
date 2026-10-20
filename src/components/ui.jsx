// Small shared UI building blocks. All motion values come from motion/tokens.js.
import { forwardRef, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { Check, User, UsersThree } from '@phosphor-icons/react';
import {
  duration, itemVariants, popKeyframes, popTransition, screenVariants, shakeKeyframes, shakeTransition,
  spring, tappable, timing,
} from '../motion/tokens.js';
import { fitsGroup, memeSrc, peopleLabel } from '../lib/memes.js';

// Screen wrapper: slides horizontally by direction and staggers <Item> children.
export function Screen({ direction, className = '', children }) {
  return (
    <motion.main
      className={`screen ${className}`}
      custom={direction}
      variants={screenVariants}
      initial="enter"
      animate="center"
      exit="exit"
    >
      {children}
    </motion.main>
  );
}

// Staggered fade-up child of <Screen>.
export const Item = forwardRef(function Item({ as = 'div', className = '', children, ...rest }, ref) {
  const Comp = motion[as];
  return <Comp ref={ref} className={className} variants={itemVariants} {...rest}>{children}</Comp>;
});

// Squishy pill button. variant: primary | secondary | ghost. `success` briefly swaps to a checkmark.
export function Button({ variant = 'primary', size, className = '', children, success = false, icon, ...rest }) {
  return (
    <motion.button
      type="button"
      className={`btn btn-${variant} ${size ? 'btn-' + size : ''} ${className}`}
      {...tappable}
      {...rest}
    >
      <AnimatePresence mode="wait" initial={false}>
        {success ? (
          <motion.span key="ok" className="btn-inner" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={spring.pop}>
            <Check weight="bold" /> Done
          </motion.span>
        ) : (
          <motion.span key="label" className="btn-inner" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: duration.micro }}>
            {icon}{children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// Round icon-only button.
export function IconButton({ label, children, className = '', ...rest }) {
  return (
    <motion.button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...tappable} {...rest}>
      {children}
    </motion.button>
  );
}

// Returns [success, trigger]: success flips true for timing.successCheckMs.
export function useSuccessFlash() {
  const [on, setOn] = useState(false);
  const t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  return [on, () => {
    setOn(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), timing.successCheckMs);
  }];
}

// Segmented control: the active thumb slides between options (shared layoutId).
export function Segmented({ options, value, onChange, label, id, disabled = false, className = '' }) {
  return (
    <div className={`seg ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <motion.button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={o.ariaLabel}
            className={`seg-opt ${active ? 'is-active' : ''}`}
            onClick={() => !disabled && onChange(o.value)}
            whileTap={{ scale: 0.92 }}
            transition={spring.bouncy}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="seg-thumb" transition={spring.bouncy} />}
            <span className="seg-label">{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

// Selectable chip / swatch that pops when it becomes selected.
export function Chip({ selected, onClick, className = '', children, title, style, ariaLabel }) {
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (selected && !reduced && scope.current) animate(scope.current, popKeyframes, popTransition);
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.button
      ref={scope}
      type="button"
      className={`chip ${selected ? 'is-selected' : ''} ${className}`}
      aria-pressed={selected}
      aria-label={ariaLabel}
      title={title}
      style={style}
      onClick={onClick}
      whileTap={tappable.whileTap}
      transition={tappable.transition}
    >
      {children}
    </motion.button>
  );
}

// Hook: returns [ref, shake()] for gentle side-to-side "denied" shakes.
export function useShake() {
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  const shake = () => {
    if (scope.current && !reduced) animate(scope.current, shakeKeyframes, shakeTransition);
  };
  return [scope, shake];
}

// Error/notice message that fades in and shakes.
export function Notice({ tone = 'error', children }) {
  const [ref, shake] = useShake();
  useEffect(() => { if (tone === 'error') shake(); }, [children]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.p ref={ref} role={tone === 'error' ? 'alert' : 'status'} className={`notice notice-${tone}`}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: duration.short }}>
      {children}
    </motion.p>
  );
}

// Meme image that tries the CORS proxy first and falls back to the original URL.
export function MemeImg({ url, alt, className, ...rest }) {
  const [src, setSrc] = useState(memeSrc(url));
  const reduced = useReducedMotion();
  useEffect(() => setSrc(memeSrc(url)), [url]);
  // Animated references served as short MP4 loops (e.g. Imgflip GIF templates).
  if (/\.mp4(\?|#|$)/i.test(url || '')) {
    const { loading, ...videoProps } = rest; // eslint-disable-line no-unused-vars
    return (
      <video
        key={src}
        src={src}
        className={`meme-video ${className || ''}`}
        autoPlay={!reduced}
        loop
        muted
        playsInline
        preload={loading === 'lazy' ? 'metadata' : 'auto'}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        onError={() => { if (src !== url) setSrc(url); }}
        {...videoProps}
      />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      draggable={false}
      onError={() => { if (src !== url) setSrc(url); }}
      {...rest}
    />
  );
}

// Soft shimmer skeleton with film grain (used instead of spinners).
export function Shimmer({ className = '', style }) {
  return <div className={`shimmer ${className}`} style={style} aria-hidden="true" />;
}

// On/off switch with a springy knob.
export function Toggle({ checked, onChange, label, hint }) {
  return (
    <button type="button" className="toggle" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span className={`toggle-track ${checked ? 'is-on' : ''}`}>
        <motion.span className="toggle-knob" layout transition={spring.pop} />
      </span>
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <span className="toggle-hint">{hint}</span>}
      </span>
    </button>
  );
}

export function PersonIcon({ color = 'currentColor', size = 26 }) {
  return <User size={size} weight="fill" color={color} aria-hidden="true" />;
}

// How many people a meme needs, highlighted when it fits the group ("3 people", "Duo", "4+ people").
export function FitBadge({ meme, groupSize, className = '' }) {
  const label = peopleLabel(meme);
  if (!label) return null;
  const fits = fitsGroup(meme, groupSize);
  return (
    <span className={`fit-badge ${fits ? 'is-fit' : ''} ${className}`} title={fits ? `Fits your group of ${groupSize}` : `Made for ${label.toLowerCase()}`}>
      {fits ? <Check size={11} weight="bold" aria-hidden="true" /> : <UsersThree size={12} weight="bold" aria-hidden="true" />} {label}
    </span>
  );
}
