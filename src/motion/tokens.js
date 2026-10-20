// ─────────────────────────────────────────────────────────────
//  MOTION TOKENS: tune the whole app's feel from this one file.
//  Durations are in seconds (Motion's unit) unless noted "Ms".
// ─────────────────────────────────────────────────────────────

export const duration = {
  micro: 0.18,        // press / select feedback (150–300ms)
  short: 0.25,
  screen: 0.4,        // screen transitions (300–500ms)
  reveal: 0.6,        // meme "developing" reveal per slot
  flash: 0.22,        // camera flash (single flash per photo)
  shutter: 0.16,
  stamp: 0.35,        // rubber date stamp drop + squash
  reel: 0.75,         // shuffle slot-machine spin
  print: 2.2,         // result strip printing slide (1.5–2.5s)
  develop: 0.9,       // each photo developing on the printed strip
  confetti: 1.6,
};

export const easing = {
  out: [0.22, 1, 0.36, 1],          // smooth ease-out for screens
  inOut: [0.65, 0, 0.35, 1],
  overshoot: [0.34, 1.56, 0.64, 1], // playful back-out
  printer: [0.45, 0.05, 0.35, 1],   // slow mechanical printer feed
  linear: 'linear',
};

export const spring = {
  bouncy: { type: 'spring', stiffness: 520, damping: 18, mass: 0.8 }, // buttons, chips
  pop:    { type: 'spring', stiffness: 700, damping: 14 },            // selection pop, snaps
  soft:   { type: 'spring', stiffness: 260, damping: 24 },            // cards, layout moves
  fly:    { type: 'spring', stiffness: 300, damping: 30 },            // photo flying into tray
};

export const stagger = {
  items: 0.05,        // screen element entrance (40–60ms)
  letters: 0.07,      // home title letter drop
  results: 0.04,      // search results fade-up
  memeReveal: 0.35,   // gap between meme twins developing
  developGap: 0.45,   // gap between photos developing on the print
};

export const scale = {
  press: 0.95,        // "squish" on press
  hoverLift: -2,      // px lift on desktop hover (y offset)
  pop: 1.12,          // selection pop peak
  heartbeat: 1.35,    // countdown last-3-seconds pulse peak
};

export const timing = {
  getReadyMs: 1600,      // "Get ready" pause before each countdown
  betweenShotsMs: 900,   // breather after a capture before the next pose
  idleWiggleMs: 4000,    // how often the Start button wiggles
  flyToTrayDelayMs: 280, // how long the captured photo stays big before flying
  successCheckMs: 1600,  // checkmark visible after download/share
};

export const distance = {
  screenSlide: 64,   // px screens slide horizontally
  fadeUp: 14,        // px items rise on entrance
  shake: 8,          // px side-to-side shake amplitude
};

// ── Reusable variants built from the tokens ──────────────────

// Screens: forward = enter from right / exit left; back = reverse. `custom` = direction (1 or -1).
export const screenVariants = {
  enter: (dir) => ({ x: dir * distance.screenSlide, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: { duration: duration.screen, ease: easing.out, delayChildren: 0.08, staggerChildren: stagger.items } },
  exit: (dir) => ({ x: -dir * distance.screenSlide, opacity: 0, transition: { duration: duration.screen * 0.5, ease: easing.out } }),
};

// Staggered fade-up children (use inside a parent with staggerChildren).
export const itemVariants = {
  enter: { opacity: 0, y: distance.fadeUp },
  center: { opacity: 1, y: 0, transition: { duration: duration.short, ease: easing.out } },
  exit: { opacity: 0 },
};

export const listVariants = (gap = stagger.items) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap } },
});

export const fadeUp = {
  hidden: { opacity: 0, y: distance.fadeUp },
  show: { opacity: 1, y: 0, transition: { duration: duration.short, ease: easing.out } },
};

// Press/hover behaviour for every tappable thing.
export const tappable = {
  whileTap: { scale: scale.press },
  whileHover: { y: scale.hoverLift },
  transition: spring.bouncy,
};

export const shakeKeyframes = { x: [0, -distance.shake, distance.shake, -distance.shake * 0.6, distance.shake * 0.6, 0] };
export const shakeTransition = { duration: 0.4, ease: 'easeInOut' };

export const popKeyframes = { scale: [1, scale.pop, 1] };
export const popTransition = { duration: duration.short, ease: easing.overshoot };
