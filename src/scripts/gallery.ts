import { stepIndex } from '../lib/gallery';
import { fromTo } from './anim';

/** The tape photos: a slide show with a film strip, drawn phones, and a full-screen view of any photo. */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const shotsOf = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-shot]')];

function currentSlide(gallery: HTMLElement): number {
  const track = gallery.querySelector<HTMLElement>('[data-track]')!;
  return track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0;
}

function markSlide(gallery: HTMLElement, index: number) {
  gallery.querySelectorAll<HTMLElement>('[data-caption]').forEach((c, i) => (c.hidden = i !== index));
  gallery.querySelectorAll<HTMLElement>('[data-go]').forEach((f, i) => (f.dataset.on = String(i === index)));
  shotsOf(gallery).forEach((s, i) => (s.tabIndex = i === index ? 0 : -1));
}

function goTo(gallery: HTMLElement, index: number) {
  const track = gallery.querySelector<HTMLElement>('[data-track]')!;
  track.scrollTo({ left: index * track.clientWidth, behavior: 'instant' });
  markSlide(gallery, index);
  const flash = gallery.querySelector('.slide-static');
  if (flash && !reducedMotion.matches) fromTo(flash, { opacity: 0.55 }, { opacity: 0, duration: 0.3, ease: 'steps(4)' });
}

export function setupGallery() {
  const body = document.getElementById('tv-body')!;
  const zoom = document.getElementById('photo-zoom')!;
  const zoomImg = zoom.querySelector('img')!;
  const zoomClose = zoom.querySelector<HTMLButtonElement>('[data-zoom-close]')!;
  let opened: HTMLElement | null = null;

  const show = (shot: HTMLElement) => {
    opened = shot;
    const img = shot.querySelector('img')!;
    zoomImg.src = shot.dataset.full!;
    zoomImg.alt = img.alt;
    zoomImg.dataset.altTr = img.dataset.altTr;
    zoomImg.dataset.altEn = img.dataset.altEn;
    zoom.classList.toggle('single', shotsOf(shot.closest('[data-gallery]')!).length < 2);
    body.inert = true;
    zoom.hidden = false;
  };
  const hide = () => {
    if (zoom.hidden) return;
    zoom.hidden = true;
    body.inert = false;
    zoomImg.removeAttribute('src');
    opened?.focus({ preventScroll: true });
    opened = null;
  };
  const stepZoom = (by: number) => {
    const gallery = opened?.closest<HTMLElement>('[data-gallery]');
    if (!gallery) return;
    const shots = shotsOf(gallery);
    const next = stepIndex(shots.indexOf(opened!), by, shots.length);
    if (gallery.querySelector('[data-track]')) goTo(gallery, next);
    show(shots[next]);
  };

  document.addEventListener('tv:content', () => {
    hide();
    for (const gallery of body.querySelectorAll<HTMLElement>('.slides')) {
      markSlide(gallery, 0);
      gallery.querySelector('[data-track]')!.addEventListener('scroll', () => markSlide(gallery, currentSlide(gallery)), { passive: true });
    }
  });

  body.addEventListener('click', (ev) => {
    const hit = (ev.target as Element).closest<HTMLElement>('[data-step], [data-go], [data-shot]');
    const gallery = hit?.closest<HTMLElement>('[data-gallery]');
    if (!hit || !gallery) return;
    if (hit.dataset.go) goTo(gallery, Number(hit.dataset.go));
    else if (hit.dataset.step) goTo(gallery, stepIndex(currentSlide(gallery), Number(hit.dataset.step), shotsOf(gallery).length));
    else {
      show(hit);
      zoomClose.focus();
    }
  });

  zoom.addEventListener('click', (ev) => {
    const step = (ev.target as Element).closest<HTMLElement>('[data-zoom-step]');
    if (step) stepZoom(Number(step.dataset.zoomStep));
    else hide();
  });

  // Runs before the page's own Escape handler, so the first Escape closes only the photo.
  document.addEventListener('keydown', (ev) => {
    const by = ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : 0;
    if (!zoom.hidden) {
      if (ev.key === 'Escape') {
        ev.stopImmediatePropagation();
        hide();
      } else if (by && !zoom.classList.contains('single')) stepZoom(by);
      return;
    }
    const gallery = (ev.target as Element | null)?.closest?.<HTMLElement>('.slides');
    const count = gallery ? shotsOf(gallery).length : 0;
    if (!by || !gallery || count < 2) return;
    ev.preventDefault();
    const next = stepIndex(currentSlide(gallery), by, count);
    const onSlide = (ev.target as Element).matches('[data-shot]');
    goTo(gallery, next);
    if (onSlide) shotsOf(gallery)[next].focus({ preventScroll: true });
  }, true);
}
