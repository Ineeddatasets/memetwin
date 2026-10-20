// Brand + contact details used by the landing page, footer and legal pages.
export const SITE = {
  name: 'MemeTwin',
  description: 'A free browser photobooth for 1 to 7 friends that puts a famous meme beside every shot.',
  owner: 'Lemuel Duavis Jr.',
  email: 'duavislemuel48@gmail.com',
  // TODO: replace with the exact profile link (e.g. https://www.facebook.com/your.username).
  facebook: {
    label: 'Lemuel Duavis Jr.',
    url: 'https://www.facebook.com/search/top?q=Lemuel%20Duavis%20Jr.',
  },
  legalUpdated: 'October 13, 2026',
};

// Landing-page anchors used by the nav, footer and hero.
export const SECTIONS = [
  { id: 'top', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'how', label: 'How it works' },
  { id: 'about', label: 'About' },
  { id: 'faq', label: 'FAQ' },
  { id: 'contact', label: 'Contact' },
];

// Smooth-scroll to a landing section (instant when the user prefers reduced motion).
export function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return false;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  return true;
}
