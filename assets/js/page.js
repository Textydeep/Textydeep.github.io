// A category page, and Latest.
//
// The same shape at every depth: what this is, what is inside it, and the posts
// it holds. The rows are the app's rows (see rows.js): words on the left, the
// row's own first picture on the right.

import * as data from './data.js';
import { entryRow, postRow, filedUnder, previewer, postPeek, categoryPeek } from './rows.js';
import { renderCarousel } from './carousel.js';

function section(title) {
  const wrap = document.createElement('section');
  wrap.className = 'read__section';
  const label = document.createElement('p');
  label.className = 'label';
  label.textContent = title;
  wrap.append(label);
  return wrap;
}

export function renderCategory(stage, { focus, onOpenCategory, onOpenPost }) {
  const children = data.linkedCategories(focus.id);
  const posts = data.categoryPosts(focus.id);

  const page = document.createElement('article');
  page.className = 'read';
  const peeks = previewer();

  const head = document.createElement('header');
  head.className = 'read__head';

  const words = document.createElement('div');
  words.className = 'read__head__words';
  const title = document.createElement('h1');
  title.className = 'read__title';
  title.textContent = focus.title;
  const blurb = document.createElement('p');
  blurb.className = 'read__blurb';
  blurb.textContent = focus.blurb;
  words.append(title, blurb);

  const carousel = renderCarousel(focus.images);
  if (carousel) {
    head.classList.add('read__head--media');
    head.append(carousel, words);
  } else {
    head.append(words);
  }
  page.append(head);

  if (children.length) {
    const inside = section('Inside');
    const list = document.createElement('ul');
    list.className = 'entries';
    const pinned = focus.pinnedLinks || [];
    for (const record of children) {
      list.append(peeks.add(
        entryRow(record, onOpenCategory, pinned.includes(record.id) ? 'Pinned' : ''),
        categoryPeek(record)));
    }
    inside.append(list);
    page.append(inside);
  }

  if (posts.length) {
    const here = section('Posts');
    const list = document.createElement('ul');
    list.className = 'posts';
    const pinned = focus.pinnedPosts || [];
    for (const stub of posts) {
      list.append(peeks.add(
        postRow(stub, onOpenPost, pinned.includes(stub.id) ? 'Pinned' : ''),
        postPeek(stub)));
    }
    here.append(list);
    page.append(here);
  }

  if (!children.length && !posts.length) {
    const empty = document.createElement('p');
    empty.className = 'read__empty';
    empty.textContent = 'Nothing here yet.';
    page.append(empty);
  }

  stage.replaceChildren(page);
  peeks.watch(page);
  return page;
}

/** Everything written, newest first, grouped by year, two to a row. */
export function renderLatest(stage, { onOpenPost }) {
  const posts = data.postsBeneath(null);
  const peeks = previewer();

  const page = document.createElement('article');
  page.className = 'read read--latest';

  const head = document.createElement('header');
  head.className = 'read__head';
  const title = document.createElement('h1');
  title.className = 'read__title';
  title.textContent = 'Latest';
  head.append(title);
  if (!posts.length) {
    const blurb = document.createElement('p');
    blurb.className = 'read__blurb';
    blurb.textContent = 'Nothing written yet.';
    head.append(blurb);
  }
  page.append(head);

  let year = null;
  let list = null;
  for (const stub of posts) {
    const theirs = (stub.date || '').slice(0, 4) || 'Undated';
    if (theirs !== year) {
      year = theirs;
      const heading = document.createElement('p');
      heading.className = 'year';
      heading.textContent = year;
      page.append(heading);
      list = document.createElement('ul');
      list.className = 'posts';
      page.append(list);
    }
    list.append(peeks.add(postRow(stub, onOpenPost, filedUnder(stub)), postPeek(stub)));
  }

  stage.replaceChildren(page);
  peeks.watch(page);
  return page;
}
