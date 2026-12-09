// A post, as a page in the reading pane.
//
// It used to be a full-screen layer over the board. With a sidebar and a
// reading pane there is nowhere for an overlay to belong, and a post that is a
// page has its own address — which also leaves the door open to search engines
// finding them later.

import * as data from './data.js';
import { render as renderMarkdown } from './markdown.js';
import { readableDate } from './rows.js';
import { renderCarousel } from './carousel.js';

/**
 * Draw a post. Returns false when it could not be fetched, so the caller can
 * say so rather than leaving an empty pane.
 */
export async function renderPost(stage, id) {
  const holder = document.createElement('article');
  holder.className = 'read';
  const waiting = document.createElement('p');
  waiting.className = 'read__empty';
  waiting.textContent = 'Loading…';
  holder.append(waiting);
  stage.replaceChildren(holder);

  let record;
  try {
    record = await data.post(id);
  } catch (error) {
    waiting.textContent = `That post could not be loaded. ${error.message}`;
    return false;
  }

  const article = document.createElement('div');
  article.className = 'article';

  const when = document.createElement('p');
  when.className = 'article__when';
  when.textContent = [readableDate(record.date), record.place]
    .filter(Boolean).join('  ·  ');

  const title = document.createElement('h1');
  title.className = 'article__title';
  title.textContent = record.title;

  const opening = [when, title];
  if (record.subtitle) {
    const sub = document.createElement('p');
    sub.className = 'article__sub';
    sub.textContent = record.subtitle;
    opening.push(sub);
  }

  // A post with pictures opens the way a category does: the swipeable panel
  // on one side and the title and its line beside it, so both are in view
  // without scrolling. A post with none simply opens with its words.
  const carousel = renderCarousel(record.media);
  let head = null;
  if (carousel) {
    head = document.createElement('header');
    head.className = 'read__head read__head--media article__head';
    const words = document.createElement('div');
    words.className = 'read__head__words';
    words.append(...opening);
    head.append(carousel, words);
  } else {
    article.append(...opening);
  }

  const prose = document.createElement('div');
  prose.className = 'prose';
  prose.innerHTML = renderMarkdown(record.body);
  article.append(prose);

  if ((record.tags || []).length) {
    const tags = document.createElement('p');
    tags.className = 'article__tags';
    tags.textContent = record.tags.map((tag) => `#${tag}`).join('  ');
    article.append(tags);
  }

  holder.replaceChildren(...(head ? [head, article] : [article]));
  return true;
}

/** The title, for the breadcrumb, without fetching the whole post. */
export function titleOf(id) {
  const stub = data.postStub(id);
  return stub ? stub.title : 'Post';
}
