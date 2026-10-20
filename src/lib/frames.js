// Canvas drawing for each frame style. The live preview mirrors these in styles.css (.frame-*).
// Units are strip units (the strip layout is 1200 wide).

const CARD = '#fffdf8'; // white print/card stock

// Border between the cell edge and the photo, per frame.
const INSET = { polaroid: 14, scrapbook: 10, stamp: 18 };

// Corner radius of the photo itself (oval/arch use their own shapes).
export const FRAME_RADIUS = { plain: 0, film: 8, polaroid: 2, rounded: 26, comic: 6, scrapbook: 2, stamp: 0, arch: 10, oval: 0, neon: 18, doodle: 6 };

export function frameInset(frameId) {
  return INSET[frameId] || 0;
}

// CSS border-radius for the photo area, in strip units (preview uses cqw).
export function photoRadius(frameId, inner) {
  if (frameId === 'oval') return null;
  if (frameId === 'arch') {
    const top = Math.min(inner.w / 2, inner.h * 0.62);
    return [top, top, FRAME_RADIUS.arch, FRAME_RADIUS.arch];
  }
  const r = FRAME_RADIUS[frameId] ?? 8;
  return [r, r, r, r];
}

export function innerRect(rect, frameId) {
  const b = INSET[frameId] || 0;
  return { x: rect.x + b, y: rect.y + b, w: rect.w - b * 2, h: rect.h - b * 2 };
}

// Scrapbook prints are tilted a little, alternating per cell.
export function tiltFor(frameId, index, kind) {
  if (frameId !== 'scrapbook') return 0;
  const k = index * 2 + (kind === 'meme' ? 1 : 0);
  return [-2.4, 1.8, 2.2, -1.6, -1.2, 2.6, 1.4, -2.2][k % 8];
}

// Path for the photo area (used to clip the image and placeholders).
export function photoPath(ctx, r, frameId) {
  ctx.beginPath();
  if (frameId === 'oval') {
    ctx.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, Math.PI * 2);
  } else if (frameId === 'arch') {
    const top = Math.min(r.w / 2, r.h * 0.62);
    ctx.roundRect(r.x, r.y, r.w, r.h, [top, top, FRAME_RADIUS.arch, FRAME_RADIUS.arch]);
  } else {
    ctx.roundRect(r.x, r.y, r.w, r.h, FRAME_RADIUS[frameId] ?? 8);
  }
}

function card(ctx, r, radius = 4, shadow = true) {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
  }
  ctx.fillStyle = CARD;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
  ctx.fill();
  ctx.restore();
}

// Drawn before the photo.
export function drawFrameBack(ctx, rect, frameId, pal, bgFill) {
  switch (frameId) {
    case 'polaroid':
      card(ctx, rect, 4);
      break;
    case 'scrapbook':
      card(ctx, rect, 2);
      break;
    case 'stamp': {
      card(ctx, rect, 0, false);
      // Perforations: punch circles along every edge using the strip background.
      const rad = 7, step = 22;
      ctx.save();
      ctx.fillStyle = bgFill;
      for (let x = rect.x + step / 2; x < rect.x + rect.w; x += step) {
        for (const y of [rect.y, rect.y + rect.h]) { ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); }
      }
      for (let y = rect.y + step / 2; y < rect.y + rect.h; y += step) {
        for (const x of [rect.x, rect.x + rect.w]) { ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
      break;
    }
    case 'comic':
      ctx.save();
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.roundRect(rect.x + 11, rect.y + 11, rect.w, rect.h, FRAME_RADIUS.comic);
      ctx.fill();
      ctx.restore();
      break;
    case 'neon':
      ctx.save();
      ctx.shadowColor = pal.neon;
      ctx.shadowBlur = 34;
      ctx.strokeStyle = pal.neon;
      ctx.lineWidth = 10;
      photoPath(ctx, rect, 'neon');
      ctx.stroke();
      ctx.restore();
      break;
    default:
      break;
  }
}

// Drawn after the photo (outlines, tape, glow cores).
export function drawFrameFront(ctx, rect, inner, frameId, pal, index) {
  switch (frameId) {
    case 'comic':
      ctx.save();
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 7;
      photoPath(ctx, inner, 'comic');
      ctx.stroke();
      ctx.restore();
      break;
    case 'neon':
      ctx.save();
      ctx.shadowColor = pal.neon;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      photoPath(ctx, inner, 'neon');
      ctx.stroke();
      ctx.restore();
      break;
    case 'doodle': {
      // Two slightly-off outlines read as a quick pen sketch.
      ctx.save();
      ctx.strokeStyle = pal.ink;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const wob = [[-9, -7, 6], [8, 9, 3.5]];
      wob.forEach(([dx, dy, lw], k) => {
        ctx.lineWidth = lw;
        ctx.save();
        ctx.translate(inner.x + inner.w / 2, inner.y + inner.h / 2);
        ctx.rotate((((index + k) % 2 ? 1 : -1) * 0.9 * Math.PI) / 180);
        ctx.beginPath();
        ctx.roundRect(-inner.w / 2 + dx, -inner.h / 2 + dy, inner.w, inner.h, 10);
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
      break;
    }
    case 'scrapbook': {
      // Two strips of washi tape over the top corners.
      const tape = (cx, cy, rot) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.fillStyle = 'rgba(255, 236, 190, 0.78)';
        ctx.fillRect(-48, -15, 96, 30);
        ctx.restore();
      };
      tape(rect.x + 18, rect.y + 10, -38);
      tape(rect.x + rect.w - 18, rect.y + 10, 38);
      break;
    }
    case 'oval':
    case 'arch':
      ctx.save();
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 5;
      photoPath(ctx, inner, frameId);
      ctx.stroke();
      ctx.restore();
      break;
    default:
      break;
  }
}
