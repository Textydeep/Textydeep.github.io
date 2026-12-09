// The rows every list is made of: a category row and a post row.
//
// They are laid out the way the app lays them out, so the phone and the site
// read as one thing: words on the left, and the row's own first picture, held
// square, on the right. A row with no picture of its own shows none.

import * as data from './data.js';
import { plain } from './markdown.js';

// How many lines of a post's own words a row shows.
const PEEK_LINES = 4;

// How many names fit on a row's third line before it stops being readable.
const WITHIN_NAMES = 4;

export function readableDate(iso) {
  if (!iso) return '';
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-GB',
    { day: 'numeric', month: 'short', year: 'numeric' });
}

function line(className, text) {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * The square picture at a row's right. The tiny blurred copy sits behind it
 * as a background, so the space is never blank while the real one loads.
 */
function picture(src, lqip) {
  if (!src) return null;
  const frame = document.createElement('span');
  frame.className = 'row__shot';
  if (lqip) frame.style.backgroundImage = `url("${lqip}")`;
  const image = document.createElement('img');
  image.src = src;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  frame.append(image);
  return frame;
}

/**
 * What sits immediately beneath a category, named.
 *
 * Its sub-categories if it has any, otherwise its posts — because the rows that
 * hold the actual work are exactly the ones with no sub-categories, and they
 * would otherwise show a blank line.
 */
function within(id) {
  const children = data.linkedCategories(id);
  const names = children.length
    ? children.map((child) => child.title)
    : data.categoryPosts(id).map((stub) => stub.title);
  if (!names.length) return '';
  const shown = names.slice(0, WITHIN_NAMES).join('  ·  ');
  return names.length > WITHIN_NAMES ? `${shown}  ·  …` : shown;
}

/** A category: its name, its line, what is beneath it, and its picture. */
export function entryRow(record, onOpen, footnote = '') {
  const item = document.createElement('li');
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'entry';
  row.dataset.id = record.id;

  const words = document.createElement('span');
  words.className = 'row__words';
  words.append(line('entry__name', record.title));
  if (record.blurb) words.append(line('entry__blurb', record.blurb));
  const inside = within(record.id);
  if (inside) words.append(line('entry__within', inside));
  if (footnote) words.append(line('row__note', footnote));
  row.append(words);

  const cover = (record.images || [])[0];
  const shot = cover && picture(cover.thumb || cover.src, cover.lqip);
  if (shot) row.append(shot);

  row.addEventListener('click', () => onOpen(record.id));
  item.append(row);
  return item;
}

/** A post: its date, title and subtitle, a quiet last line, and its picture. */
export function postRow(stub, onOpen, footnote = '') {
  const item = document.createElement('li');
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'post-row';
  row.dataset.postId = stub.id;

  const words = document.createElement('span');
  words.className = 'row__words';
  const when = readableDate(stub.date);
  if (when) words.append(line('post-row__when', when));
  words.append(line('post-row__title', stub.title));
  if (stub.subtitle) words.append(line('post-row__sub', stub.subtitle));
  if (footnote) words.append(line('row__note', footnote));
  row.append(words);

  const shot = picture(stub.thumb, stub.lqip);
  if (shot) row.append(shot);

  row.addEventListener('click', () => onOpen(stub.id));
  item.append(row);
  return item;
}

/** Where a post is filed, as Latest says it: the place, then its categories. */
export function filedUnder(stub) {
  const names = (stub.categories || [])
    .filter((id) => data.isVisible(id))
    .map((id) => (data.category(id) || {}).title)
    .filter(Boolean);
  return [stub.place].filter(Boolean).concat(names).join('  ·  ');
}

// --- previews ---------------------------------------------------------------

/** How many lines a run of text takes, counted where it actually wraps. */
function lineCount(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const tops = new Set();
  for (const box of range.getClientRects()) tops.add(Math.round(box.top));
  return tops.size;
}

/**
 * Cut a preview to PEEK_LINES lines, at a word. The text runs round a floated
 * picture, so the lines are not all one length and the usual line clamp (which
 * needs a box of its own, and so would stop the wrapping) cannot be used.
 */
function fit(node, full) {
  // The held height stays on while the cut is being found. Each trial is
  // measured, and a page that is briefly shorter would lose its scroll place.
  node.classList.add('is-pending');
  node.textContent = full;
  if (lineCount(node) <= PEEK_LINES) { node.classList.remove('is-pending'); return; }
  // Each word with the space or line break after it, so breaks survive.
  const words = full.match(/\S+\s*/g) || [];
  let low = 1;
  let high = words.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    node.textContent = `${words.slice(0, mid).join('').trimEnd()}…`;
    if (lineCount(node) <= PEEK_LINES) low = mid;
    else high = mid - 1;
  }
  node.textContent = `${words.slice(0, low).join('').replace(/[\s,;:.…]+$/, '')}…`;
  node.classList.remove('is-pending');
}

/** The opening of a post, as plain text. */
export const postPeek = (stub) => async () => plain((await data.post(stub.id)).body);

/**
 * A category has no text of its own beyond its one line, so its preview is
 * the opening of the newest post anywhere beneath it, named.
 */
export const categoryPeek = (record) => async () => {
  const newest = data.postsBeneath(record.id)[0];
  if (!newest) return '';
  const opening = plain((await data.post(newest.id)).body);
  // Verse starts on its own line, so the poem's first line is not run on.
  const joint = opening.includes('\n') ? '\n' : ' ';
  return opening ? `Newest, “${newest.title}”:${joint}${opening}` : '';
};

/**
 * Gives rows a few lines of preview. One per page drawn.
 *
 * The bodies are not in the index, so each is fetched as its row comes near
 * the window. The row's place is held from the start, so the page does not
 * grow under the reader as the words arrive.
 */
export function previewer() {
  const peeks = new Map();     // the preview node -> its full text
  const sources = new Map();   // the list item -> how to get its text
  let page = null;

  const fill = async (item) => {
    const peek = item.querySelector('.row__peek');
    let full = '';
    try { full = await sources.get(item)(); } catch (error) { /* no preview */ }
    if (!full) { peek.remove(); return; }
    if (!item.isConnected) return;
    peeks.set(peek, full);
    fit(peek, full);
  };
  const near = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      near.unobserve(entry.target);
      fill(entry.target);
    }
  }, { rootMargin: '800px 0px' });
  const refit = () => {
    for (const [node, full] of peeks) {
      if (node.isConnected) fit(node, full);
      else peeks.delete(node);
    }
  };

  return {
    /** Mark a row (the <li> from entryRow or postRow) to carry a preview. */
    add(item, source) {
      const row = item.querySelector('.entry, .post-row');
      item.classList.add('peek-card');
      row.classList.add('row--peek');
      // The picture goes first so the words can run round it.
      const shot = row.querySelector('.row__shot');
      if (shot) row.prepend(shot);
      const peek = document.createElement('span');
      peek.className = 'row__peek is-pending';
      const words = row.querySelector('.row__words');
      words.insertBefore(peek, words.querySelector('.row__note'));
      sources.set(item, source);
      near.observe(item);
      return item;
    },
    /**
     * The cut depends on the width and on the font, so it is made again when
     * either changes, for as long as this page is the one on show.
     */
    watch(root) {
      page = root;
      let width = page.clientWidth;
      const resize = new ResizeObserver(() => {
        if (!page.isConnected) { resize.disconnect(); near.disconnect(); return; }
        if (page.clientWidth === width) return;
        width = page.clientWidth;
        refit();
      });
      resize.observe(page);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => { if (page.isConnected) refit(); });
      }
    },
  };
}
