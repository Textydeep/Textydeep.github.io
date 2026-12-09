// A swipeable image panel, shared by a category's page and a post's page.
//
// Swiping is native scrolling (scroll-snap) rather than a gesture library —
// it works with touch, trackpad, and mouse-wheel-shift for free. A single
// image just renders as one static slide with no dots.

/** Returns a DOM node, or null when there is nothing to show. */
export function renderCarousel(images) {
  const items = images || [];
  if (!items.length) return null;

  const wrap = document.createElement('div');
  wrap.className = 'carousel';

  const track = document.createElement('div');
  track.className = 'carousel__track';
  wrap.append(track);

  const slides = items.map((item) => {
    const slide = document.createElement('div');
    slide.className = 'carousel__slide';
    const image = document.createElement('img');
    image.src = item.src;
    image.alt = item.alt || '';
    image.loading = 'lazy';
    image.decoding = 'async';
    slide.append(image);
    track.append(slide);
    return slide;
  });

  const hasCaptions = items.some((item) => item.caption);
  const caption = hasCaptions ? document.createElement('p') : null;
  if (caption) {
    caption.className = 'carousel__caption';
    wrap.append(caption);
  }

  const dots = items.length > 1 ? document.createElement('div') : null;
  if (dots) {
    dots.className = 'carousel__dots';
    items.forEach((_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel__dot';
      dot.setAttribute('aria-label', `Image ${index + 1} of ${items.length}`);
      dot.addEventListener('click', () => {
        slides[index].scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
      });
      dots.append(dot);
    });
    wrap.append(dots);
  }

  const setActive = (index) => {
    if (dots) {
      [...dots.children].forEach((dot, i) => dot.classList.toggle('is-active', i === index));
    }
    if (caption) caption.textContent = items[index].caption || '';
  };
  setActive(0);

  if (items.length > 1) {
    const seen = new IntersectionObserver((entries) => {
      const visible = entries.find((entry) => entry.isIntersecting);
      if (visible) setActive(slides.indexOf(visible.target));
    }, { root: track, threshold: 0.6 });
    for (const slide of slides) seen.observe(slide);
  }

  return wrap;
}
