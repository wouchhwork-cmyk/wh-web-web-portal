/**
 * The banner scroller.
 *
 * BUILT ON NATIVE SCROLLING, not on transforms. The track is a real
 * horizontally-scrolling element with CSS scroll-snap, so swiping on a phone,
 * dragging a trackpad and shift-wheeling on a desktop all work without a line
 * of code — and the arrows and dots just call `scrollTo`. A transform-based
 * carousel has to reimplement every one of those gestures, and gets at least
 * one of them wrong.
 *
 * IT STOPS WHEN SOMEBODY IS LOOKING AT IT. Auto-advance pauses on hover, on
 * keyboard focus, while the tab is hidden, and while the person is scrolling it
 * themselves. An image that slides away mid-read is worse than one that never
 * moved.
 *
 * It does not auto-advance at all for a visitor who has asked for reduced
 * motion. That request is usually made by somebody for whom movement is
 * genuinely unpleasant, so it is honoured rather than softened.
 */

import { el } from './ui.js';

const DEFAULT_INTERVAL_MS = 6000;

export function bannerScroller({ slides, intervalMs = DEFAULT_INTERVAL_MS, label = 'Highlights' }) {
  const stillness = window.matchMedia('(prefers-reduced-motion: reduce)');

  const track = el('div.scroller-track', { tabindex: '0', role: 'group', 'aria-label': label });
  const figures = slides.map((slide, index) =>
    el('figure.slide', { 'aria-label': `${index + 1} of ${slides.length}` }, [
      el('img', {
        src: slide.src,
        // Never empty: a decorative banner still carries the only words on it.
        alt: slide.alt,
        // The first banner is the page's largest paint; the rest can wait.
        loading: index === 0 ? 'eager' : 'lazy',
        decoding: 'async',
        draggable: 'false',
      }),
      slide.href ? el('a.slide-link', { href: slide.href, 'aria-label': slide.alt }) : null,
    ]),
  );
  track.append(...figures);

  const dots = slides.map((slide, index) =>
    el('button.dot', {
      type: 'button',
      'aria-label': `Show banner ${index + 1}: ${slide.alt}`,
      onclick: () => goTo(index, 'smooth'),
    }),
  );

  const root = el('section.scroller', { 'aria-roledescription': 'carousel', 'aria-label': label }, [
    track,
    el('button.arrow.prev', { type: 'button', 'aria-label': 'Previous banner', onclick: () => step(-1) }, [el('span', '‹')]),
    el('button.arrow.next', { type: 'button', 'aria-label': 'Next banner', onclick: () => step(1) }, [el('span', '›')]),
    el('div.dots', { role: 'tablist', 'aria-label': 'Choose a banner' }, dots),
  ]);

  let current = 0;
  let timer = null;
  let held = false;

  function goTo(index, behavior = 'smooth') {
    current = (index + slides.length) % slides.length;
    track.scrollTo({ left: figures[current].offsetLeft - track.offsetLeft, behavior });
    paint();
  }

  const step = (delta) => goTo(current + delta);

  function paint() {
    dots.forEach((dot, index) => {
      const active = index === current;
      dot.classList.toggle('on', active);
      dot.setAttribute('aria-selected', String(active));
    });
    figures.forEach((figure, index) => figure.setAttribute('aria-hidden', String(index !== current)));
  }

  /*
   * The track is the source of truth for which slide is showing, not `current`:
   * a swipe moves the former and knows nothing about the latter. Reading it
   * back on scroll is what keeps the dots honest after a gesture.
   */
  let settle = null;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const middle = track.scrollLeft + track.clientWidth / 2;
      const nearest = figures.reduce(
        (best, figure, index) => {
          const centre = figure.offsetLeft - track.offsetLeft + figure.clientWidth / 2;
          const distance = Math.abs(centre - middle);
          return distance < best.distance ? { index, distance } : best;
        },
        { index: current, distance: Infinity },
      );
      if (nearest.index !== current) {
        current = nearest.index;
        paint();
      }
    }, 90);
  }, { passive: true });

  function play() {
    stop();
    if (stillness.matches || held || document.hidden || slides.length < 2) return;
    timer = setInterval(() => step(1), intervalMs);
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }
  function hold(value) {
    held = value;
    value ? stop() : play();
  }

  root.addEventListener('pointerenter', () => hold(true));
  root.addEventListener('pointerleave', () => hold(false));
  root.addEventListener('focusin', () => hold(true));
  root.addEventListener('focusout', () => hold(false));
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  stillness.addEventListener('change', play);

  track.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
  });

  // Jump without animating, so the first paint is not a slide from nowhere.
  requestAnimationFrame(() => { goTo(0, 'auto'); play(); });

  return root;
}
