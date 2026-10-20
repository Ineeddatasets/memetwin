import { useMemo } from 'react';
import { motion } from 'motion/react';
import { duration } from '../motion/tokens.js';

const CONFETTI_COLORS = ['var(--accent)', 'var(--ink)', '#f2b8b5', '#9fb6cd', '#f6ecd9'];

// One-shot confetti burst. Render inside <AnimatePresence> with a changing key to replay.
export default function Confetti({ count = 42, className = '' }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI + Math.PI; // upward fan
    const dist = 120 + Math.random() * 220;
    return {
      i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      rot: Math.random() * 720 - 360,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 3 === 0,
    };
  }), [count]);
  return (
    <motion.div className={`confetti ${className}`} aria-hidden="true" exit={{ opacity: 0 }}>
      {pieces.map((p) => (
        <motion.span
          key={p.i}
          className={`confetti-piece ${p.round ? 'round' : ''}`}
          style={{ background: p.color }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.6 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 260], rotate: p.rot, opacity: [1, 1, 0], scale: 1 }}
          transition={{ duration: duration.confetti, ease: 'easeOut', times: [0, 0.45, 1] }}
        />
      ))}
    </motion.div>
  );
}
