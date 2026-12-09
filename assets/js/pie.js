// The pie on the landing page: how the posts are shared out among the areas.
//
// Nothing here is stored. The counts are worked out from the index each time
// the page is drawn, so a new post shows up in the pie as soon as the index
// has it.
//
// How a post is counted:
//   - once for every area it sits under, so a post filed in two areas adds
//     one to each;
//   - under an area even when it is only filed in a sub-category of it, at
//     any depth;
//   - never twice in the same area, however many routes lead to it there.
// That is exactly what data.postsBeneath() returns for an area, so the pie
// and the area's own pages cannot disagree.

import * as data from './data.js';

const SVG = 'http://www.w3.org/2000/svg';
const SIZE = 200;          // the drawing's own units; it scales to its box
const RADIUS = 98;

/**
 * Which of the six colours an area takes. It belongs to the area's place in
 * the list, not to its rank, so an area keeps its colour when the numbers
 * change. The landing page uses the same colour when the pointer is on the
 * area or on one of its posts, which is what tells the slices apart.
 */
export function slotOf(index) {
  return (index % 6) + 1;
}

/** The count for each area, in the order the areas are shown. */
export function areaCounts(areas) {
  return areas.map((area, i) => ({
    id: area.id,
    title: area.title,
    count: data.postsBeneath(area.id).length,
    slot: slotOf(i),
  }));
}

function point(angle, radius) {
  // Angles run clockwise from twelve o'clock.
  return [
    SIZE / 2 + radius * Math.sin(angle),
    SIZE / 2 - radius * Math.cos(angle),
  ];
}

function slicePath(from, to) {
  if (to - from >= Math.PI * 2 - 1e-6) {
    // One area holds everything: a full circle, which an arc cannot close.
    return `M ${SIZE / 2} ${SIZE / 2 - RADIUS} `
      + `A ${RADIUS} ${RADIUS} 0 1 1 ${SIZE / 2 - 0.01} ${SIZE / 2 - RADIUS} Z`;
  }
  const [x1, y1] = point(from, RADIUS);
  const [x2, y2] = point(to, RADIUS);
  const large = to - from > Math.PI ? 1 : 0;
  return `M ${SIZE / 2} ${SIZE / 2} L ${x1} ${y1} `
    + `A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2} ${y2} Z`;
}

function share(count, total) {
  return total ? `${Math.round((count / total) * 100)}%` : '0%';
}

export function renderPie(areas, onOpen) {
  const counts = areaCounts(areas);
  const total = counts.reduce((sum, each) => sum + each.count, 0);
  if (!total) return null;

  const figure = document.createElement('figure');
  figure.className = 'pie';

  const plot = document.createElement('div');
  plot.className = 'pie__plot';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
  svg.setAttribute('role', 'img');
  // The drawing carries no words, so this is where the figures are said.
  svg.setAttribute('aria-label',
    'Posts in each area: ' + counts.map((c) => `${c.title} ${c.count}`).join(', '));

  const tip = document.createElement('div');
  tip.className = 'pie__tip';
  tip.hidden = true;

  const slices = new Map();   // area id -> its slice
  // Brings one area's slice forward and sets the rest back; null undoes it.
  // The landing page calls this too, when the pointer is on an area or a post.
  const focus = (id) => {
    const known = id !== null && slices.has(id);
    figure.classList.toggle('is-focused', known);
    for (const [key, slice] of slices) slice.classList.toggle('is-on', known && key === id);
  };
  figure.focusArea = focus;

  let angle = 0;
  for (const each of counts) {
    if (!each.count) continue;
    const sweep = (each.count / total) * Math.PI * 2;
    const slice = document.createElementNS(SVG, 'path');
    slice.setAttribute('d', slicePath(angle, angle + sweep));
    slice.setAttribute('class', `pie__slice pie__slice--${each.slot}`);
    slice.dataset.area = each.id;
    slice.addEventListener('pointerenter', () => focus(each.id));
    slice.addEventListener('pointermove', (event) => {
      const box = plot.getBoundingClientRect();
      tip.textContent = `${each.title}: ${each.count} `
        + `${each.count === 1 ? 'post' : 'posts'}, ${share(each.count, total)}`;
      tip.hidden = false;
      tip.style.left = `${event.clientX - box.left}px`;
      tip.style.top = `${event.clientY - box.top}px`;
    });
    slice.addEventListener('pointerleave', () => { focus(null); tip.hidden = true; });
    slice.addEventListener('click', () => onOpen(each.id));
    svg.append(slice);
    slices.set(each.id, slice);
    angle += sweep;
  }

  plot.append(svg, tip);
  figure.append(plot);
  return figure;
}
