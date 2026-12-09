// The sidebar: every category the site is showing, nested, and all of it open.
//
// A category reachable from two parents appears under both. That is the truth
// of the structure, and the site says nothing more about it.

import * as data from './data.js';

function branch(record, path, currentPath, onPick) {
  const here = path.concat(record.id);
  const depth = here.length - 1;
  const item = document.createElement('li');

  const link = document.createElement('button');
  link.type = 'button';
  link.className = 'sidebar__link' + (depth === 0 ? ' sidebar__link--area' : '');
  link.style.setProperty('--depth', depth);
  link.dataset.id = record.id;
  link.textContent = record.title;
  // Marked only when this is the very row you arrived by. A category reachable
  // from two branches appears twice, and only the one you took is current.
  const route = here.join('/');
  if (currentPath === route || currentPath.startsWith(route + '/')) {
    link.classList.add('is-on-route');
  }
  if (route === currentPath) {
    link.classList.add('is-current');
    link.setAttribute('aria-current', 'page');
  }
  // Its own path from the area down, never appended to wherever you were.
  link.addEventListener('click', () => onPick(here));
  item.append(link);

  const children = data.linkedCategories(record.id);
  if (children.length) {
    const list = document.createElement('ul');
    // Every branch is drawn open: the whole site is in view at all times.
    list.className = 'sidebar__children';
    list.style.setProperty('--depth', depth);
    for (const child of children) {
      list.append(branch(child, here, currentPath, onPick));
    }
    item.append(list);
  }
  return item;
}

/**
 * Draw the index.
 *
 * `trail` is where the visitor is, so the branch containing it can be opened.
 */
export function renderSidebar(host, { trail = [], view, onPick, onLatest }) {
  const currentPath = trail.join('/');

  // Redrawing must not jump the list back to its top.
  const scrolled = host.scrollTop;
  host.replaceChildren();

  const top = document.createElement('div');
  top.className = 'sidebar__group';
  const latest = document.createElement('button');
  latest.type = 'button';
  latest.className = 'sidebar__link sidebar__link--area';
  latest.style.setProperty('--depth', 0);
  latest.textContent = 'Latest';
  if (view === 'latest') {
    latest.classList.add('is-current');
    latest.setAttribute('aria-current', 'page');
  }
  latest.addEventListener('click', onLatest);
  top.append(latest);
  host.append(top);

  const group = document.createElement('div');
  group.className = 'sidebar__group';
  const label = document.createElement('p');
  label.className = 'sidebar__label';
  label.textContent = 'Everything';
  group.append(label);

  const list = document.createElement('ul');
  for (const area of data.roots()) {
    list.append(branch(area, [], currentPath, onPick));
  }
  group.append(list);
  host.append(group);

  // With everything open the list can outgrow the window, so the row you are
  // on is brought into view — by moving the list only, never the page.
  host.scrollTop = scrolled;
  const here = host.querySelector('.is-current');
  if (here) {
    const box = host.getBoundingClientRect();
    const row = here.getBoundingClientRect();
    if (row.top < box.top + 8) host.scrollTop -= box.top + 8 - row.top;
    else if (row.bottom > box.bottom - 8) host.scrollTop += row.bottom - box.bottom + 8;
  }
}
