// Reusable visual pieces for the ad.
import { AbsoluteFill, Img, Loop, OffthreadVideo, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, USE_REAL_PHOTOS, meme, photo } from './theme.js';

export const ease = (f, start, dur, from = 0, to = 1) =>
  interpolate(f, [start, start + dur], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });

export function useSpring(delay = 0, config = { damping: 14, mass: 0.7 }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config });
}

// Subtle static film grain over everything (premium texture, no flicker).
export function Grain({ opacity = 0.07 }) {
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity, mixBlendMode: 'multiply' }}>
      <svg width="100%" height="100%">
        <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
}

// Stylized posing friends (used when no real photos are provided).
const POSES = {
  shock: { la: [-30, -150], ra: [30, -150], mouth: 'o' },   // hands to cheeks
  side: { la: [-70, -20], ra: [60, 10], mouth: '-', eyes: 'side' },
  think: { la: [-60, 20], ra: [8, -128], mouth: '-' },       // hand on chin
  cheer: { la: [-60, 20], ra: [70, -210], mouth: 'd' },      // arm up
};

function Person({ x, color, pose = 'shock', scale = 1, delay = 0 }) {
  const f = useCurrentFrame();
  const bob = Math.sin((f + delay * 9) / 7) * 4;
  const p = POSES[pose];
  const arm = (dx, dy) => (
    <path d={`M ${dx < 0 ? -34 : 34} -60 Q ${dx * 0.6} ${dy * 0.3} ${dx} ${dy}`} stroke={color} strokeWidth="26" strokeLinecap="round" fill="none" />
  );
  return (
    <g transform={`translate(${x} ${232 + bob}) scale(${scale})`}>
      <rect x="-48" y="-80" width="96" height="190" rx="46" fill={color} />
      {arm(...p.la)}
      {arm(...p.ra)}
      <circle cx="0" cy="-130" r="46" fill={color} />
      <g fill={C.ink}>
        <circle cx={p.eyes === 'side' ? -2 : -14} cy="-136" r="5" />
        <circle cx={p.eyes === 'side' ? 22 : 14} cy="-136" r="5" />
      </g>
      {p.mouth === 'o' && <ellipse cx="0" cy="-110" rx="9" ry="12" fill={C.ink} />}
      {p.mouth === '-' && <rect x="-10" y="-112" width="20" height="5" rx="2.5" fill={C.ink} />}
      {p.mouth === 'd' && <path d="M -14 -116 Q 0 -96 14 -116 Z" fill={C.ink} />}
    </g>
  );
}

export function GroupShot({ pose, hue = 200, i = 0 }) {
  if (USE_REAL_PHOTOS) return <Img src={photo(i)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  const colors = ['#e9785f', '#5f8fc4', '#f2c14e'];
  return (
    <svg viewBox="0 0 400 300" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`bg${i}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 70% 86%)`} />
          <stop offset="1" stopColor={`hsl(${hue + 30} 65% 74%)`} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#bg${i})`} />
      {[96, 200, 304].map((x, k) => <Person key={k} x={x} color={colors[(k + i) % 3]} pose={pose} scale={0.84} delay={k} />)}
    </svg>
  );
}

// Meme image, or a looping MP4 (loopFrames = clip length at 30fps; the Pikachu clip is 3s).
// Some source images carry a white caption band on top: zoom in from the bottom to hide it.
const FOCUS = { pikachu: '50% 100%', monkey: '50% 100%', 'pikachu-gif': '50% 70%' };
const ZOOM = { pikachu: 1.3, monkey: 1.25 };

export function MemeTile({ name, ext, style, loopFrames = 90 }) {
  const src = meme(name, ext);
  style = { objectPosition: FOCUS[name] || '50% 50%', ...(ZOOM[name] && { transform: `scale(${ZOOM[name]})`, transformOrigin: '50% 100%' }), ...style };
  return ext === 'mp4'
    ? (
      <Loop durationInFrames={loopFrames} layout="none">
        <OffthreadVideo src={src} muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...style }} />
      </Loop>
    )
    : <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', ...style }} />;
}

// A photo-strip like the app exports. `frame`: polaroid | neon | scrapbook | film.
export function Strip({ width = 300, bg, ink = C.ink, header = 'MEMETWIN', frame = 'polaroid', rows, neon = '#ff4fa3' }) {
  const pad = width * 0.06, gap = width * 0.035, cellW = (width - pad * 2 - gap) / 2, cellH = cellW * 0.75;
  const cell = (child, k) => {
    const base = { width: cellW, height: cellH, position: 'relative', borderRadius: 4, overflow: frame === 'neon' ? 'visible' : 'hidden', flexShrink: 0 };
    if (frame === 'polaroid' || frame === 'scrapbook') {
      return (
        <div key={k} style={{ ...base, background: '#fffdf8', padding: cellW * 0.05, boxShadow: '0 3px 10px rgba(0,0,0,0.18)', transform: frame === 'scrapbook' ? `rotate(${[-2.4, 1.8, 2.2, -1.6, -1.2, 2.6, 1.4, -2.2][k % 8]}deg)` : undefined }}>
          <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>{child}</div>
          {frame === 'scrapbook' && <div style={{ position: 'absolute', top: -6, left: -12, width: 40, height: 12, background: 'rgba(255,236,190,0.85)', transform: 'rotate(-38deg)' }} />}
        </div>
      );
    }
    if (frame === 'neon') {
      return (
        <div key={k} style={{ ...base, borderRadius: 10, boxShadow: `0 0 0 3px #fff, 0 0 14px 4px ${neon}, 0 0 30px ${neon}` }}>
          <div style={{ width: '100%', height: '100%', overflow: 'hidden', borderRadius: 10 }}>{child}</div>
        </div>
      );
    }
    return <div key={k} style={{ ...base, borderRadius: 6 }}>{child}</div>;
  };
  return (
    <div style={{ width, background: bg, borderRadius: 6, padding: `${pad}px ${pad}px ${pad * 1.4}px`, boxShadow: '0 30px 60px -20px rgba(27,33,48,0.45)', position: 'relative' }}>
      {frame === 'film' && ['left', 'right'].map((side) => (
        <div key={side} style={{ position: 'absolute', top: 6, bottom: 6, [side]: 4, width: 8, backgroundImage: `radial-gradient(${ink} 2.4px, transparent 2.8px)`, backgroundSize: '8px 14px', opacity: 0.85 }} />
      ))}
      <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: width * 0.1, color: ink, textAlign: 'center', letterSpacing: '-0.02em', lineHeight: 1, marginBottom: pad * 0.8 }}>{header}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap }}>
        {rows.map((r, k) => (
          <div key={k} style={{ display: 'flex', gap }}>
            {cell(r.left, k * 2)}
            {cell(r.right, k * 2 + 1)}
          </div>
        ))}
      </div>
    </div>
  );
}

// Phone frame with a screen area for children.
export function Phone({ width = 560, ratio = 2.05, children, style }) {
  const h = width * ratio;
  return (
    <div style={{ width, height: h, borderRadius: width * 0.13, background: '#0e1118', padding: width * 0.035, boxShadow: '0 60px 120px -30px rgba(10,12,20,0.55), inset 0 0 0 2px #2b3040', ...style }}>
      <div style={{ width: '100%', height: '100%', borderRadius: width * 0.1, overflow: 'hidden', background: C.bg, position: 'relative' }}>
        <div style={{ position: 'absolute', top: width * 0.03, left: '50%', transform: 'translateX(-50%)', width: width * 0.28, height: width * 0.07, borderRadius: 99, background: '#0e1118', zIndex: 5 }} />
        {children}
      </div>
    </div>
  );
}

export function Pill({ children, bg = C.accent, color = '#fffdfc', size = 120, rotate = -2, style }) {
  return (
    <span style={{ display: 'inline-block', background: bg, color, padding: `${size * 0.02}px ${size * 0.3}px ${size * 0.09}px`, borderRadius: size * 0.36, transform: `rotate(${rotate}deg)`, boxShadow: '0 20px 40px -16px rgba(217,56,30,0.6)', ...style }}>
      {children}
    </span>
  );
}
