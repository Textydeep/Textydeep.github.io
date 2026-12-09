// The landing page: a long scroll of stacked sections.
//
// This is also the top level. There is no separate map any more — the front
// page introduces the areas, one section each, and Explore scrolls rather than
// navigating anywhere.

import * as data from './data.js';
import { render as renderMarkdown } from './markdown.js';
import { renderPie, slotOf } from './pie.js';
import { readableDate, postRow, filedUnder, previewer, postPeek } from './rows.js';

// How many posts the "lately" list shows to begin with, and never fewer. An
// even number, because they sit two to a row on a wide screen.
const LATELY = 8;
// How many "Show more" adds and "Show less" takes away.
const STEP = 4;

/**
 * The opening clause of the introduction, which is already an arresting line.
 *
 * Cut at the colon where there is one: the half before it stands on its own,
 * and the whole sentence is too long to set at display size.
 */
function openingOf(intro) {
  const first = String(intro || '').split(/\n\n/)[0] || '';
  const colon = first.indexOf(':');
  if (colon > 20) return first.slice(0, colon);
  const stop = first.indexOf('. ');
  return stop === -1 ? first : first.slice(0, stop + 1);
}

/** The same as plain words: the introduction is Markdown, a headline is not. */
function headlineFrom(intro) {
  return openingOf(intro).replace(/\*\*|\*|`/g, '');
}

// Past this many characters the headline is a sentence, not a clause, and is
// set smaller.
const LONG_HEADLINE = 60;

/** The strip that names a part of the landing page. */
function strip(text) {
  const heading = document.createElement('h2');
  heading.className = 'strip';
  heading.textContent = text;
  return heading;
}

/** The chart colour for the area at this place in the list. */
function colourOf(index) {
  return `var(--series-${slotOf(index)})`;
}

function areaSection(record, onOpen, index, onPoint) {
  const section = document.createElement('section');
  // Alternating grounds, so the stack reads as distinct blocks rather than one
  // long column of text.
  section.className = 'area' + (index % 2 ? ' area--dark' : '');

  const inner = document.createElement('div');
  inner.className = 'area__inner';

  const words = document.createElement('div');
  words.className = 'area__words';

  const name = document.createElement('h2');
  name.className = 'area__name';
  // A real address, so it can be opened in a new tab and reached by keyboard.
  const nameLink = document.createElement('a');
  nameLink.href = `#/c/${record.id}`;
  nameLink.textContent = record.title;
  nameLink.addEventListener('click', (event) => {
    event.preventDefault();
    onOpen(record.id);
  });
  name.append(nameLink);

  const blurb = document.createElement('p');
  blurb.className = 'area__blurb';
  blurb.textContent = record.blurb;
  // Decoration only: a screen reader has no use for hearing the count.
  const number = document.createElement('span');
  number.className = 'area__no';
  number.setAttribute('aria-hidden', 'true');
  number.textContent = String(index + 1).padStart(2, '0');
  words.append(number, name, blurb);

  const children = data.linkedCategories(record.id);
  if (children.length) {
    const within = document.createElement('p');
    within.className = 'area__within';
    within.textContent = children.map((child) => child.title).join('  ·  ');
    words.append(within);
  }

  inner.append(words);

  // The area's own picture, not one borrowed from a post beneath it. Until at
  // least one is attached, the block runs text-only rather than showing an
  // empty frame. The landing page holds still: it shows the first picture
  // only. Switching between the rest is left to the area's own page, where
  // the carousel lives.
  const cover = (record.images || [])[0];
  if (cover) {
    const figure = document.createElement('figure');
    figure.className = 'area__shot';
    const image = document.createElement('img');
    image.src = cover.src;
    image.alt = cover.alt || '';
    image.loading = 'lazy';
    image.decoding = 'async';
    figure.append(image);
    inner.append(figure);
    inner.classList.add('area__inner--media');
  }

  // Anywhere in the block works, but a click that was really a text selection
  // does not count.
  section.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    if (String(getSelection())) return;
    onOpen(record.id);
  });

  // Under the pointer the panel takes its slice's colour, and the slice
  // answers, so the areas themselves are the chart's key.
  section.style.setProperty('--hl', colourOf(index));
  section.addEventListener('pointerenter', () => onPoint(record.id));
  section.addEventListener('pointerleave', () => onPoint(null));

  section.append(inner);
  return section;
}

export function renderHome(stage, { onOpenCategory, onOpenPost }) {
  const peeks = previewer();
  const profile = data.profile();
  const areas = data.roots();

  const page = document.createElement('div');
  page.className = 'home';

  // --- the opening --------------------------------------------------------
  const opening = document.createElement('section');
  opening.className = 'opening';
  // The picture and the headline sit side by side, as one row the width of
  // the panels below; the introduction follows at the same width.
  const top = document.createElement('div');
  top.className = 'opening__top';

  if (profile.photo) {
    const photo = document.createElement('img');
    photo.className = 'opening__photo';
    photo.src = profile.photo;
    photo.alt = profile.name;
    photo.decoding = 'async';
    top.append(photo);
  }

  const heading = document.createElement('h1');
  heading.className = 'opening__headline';
  heading.textContent = headlineFrom(profile.intro) || profile.name;

  const who = document.createElement('p');
  who.className = 'opening__who';
  who.textContent = [profile.name, profile.jobTitle, profile.affiliation]
    .filter(Boolean).join(' — ');

  const intro = document.createElement('div');
  intro.className = 'opening__intro';
  const paragraphs = String(profile.intro || '').split('\n\n');
  if (heading.textContent.length > LONG_HEADLINE) {
    heading.classList.add('opening__headline--long');
  }
  // What the headline took is trimmed rather than repeated, and the sentence it
  // leaves behind gets its capital back. The rest is Markdown, so the words
  // picked out in bold or italic in the profile show that way here.
  const rest = (paragraphs[0] || '').slice(openingOf(profile.intro).length)
    .replace(/^[:\s]+/, '')
    .replace(/^./, (c) => c.toUpperCase());
  const chunks = (rest ? [rest] : []).concat(paragraphs.slice(1))
    .map((chunk) => chunk.trim()).filter(Boolean);
  intro.innerHTML = renderMarkdown(chunks.join('\n\n'));

  const words = document.createElement('div');
  words.className = 'opening__words';
  words.append(heading, who);
  top.append(words);
  // The picture and headline sit on the sky; the long text goes beneath it.
  const sky = document.createElement('div');
  sky.className = 'opening__sky';
  sky.append(top);
  opening.append(sky, intro);
  // The picture behind the words is NASA's, and says so.
  const credit = document.createElement('p');
  credit.className = 'opening__credit';
  credit.textContent = 'Jupiter\u2019s south pole, from the Juno spacecraft. '
    + 'NASA/JPL-Caltech/SwRI/MSSS/Betsy Asher Hall/Gervasio Robles';
  sky.append(credit);
  page.append(opening);

  // --- one section per area -----------------------------------------------
  page.append(strip('Basis vectors'));
  const band = document.createElement('div');
  band.id = 'areas';
  // The chart is drawn further down; until it is, pointing does nothing.
  let pie = null;
  const point = (id) => { if (pie) pie.focusArea(id); };
  areas.forEach((area, i) => band.append(areaSection(area, onOpenCategory, i, point)));
  page.append(band);

  // The drawings on the panels above are someone's work, and say whose.
  const thanks = document.createElement('p');
  thanks.className = 'thanks';
  const said = document.createElement('span');
  said.className = 'thanks__words';
  // The first word is Tamil, and turns to English under the pointer (or when
  // it is tapped or tabbed to, since it can take focus).
  const word = document.createElement('span');
  word.className = 'thanks__word';
  word.tabIndex = 0;
  const tamil = document.createElement('span');
  tamil.className = 'thanks__word-ta';
  tamil.lang = 'ta';
  tamil.textContent = '\u0BA8\u0BA9\u0BCD\u0BB1\u0BBF';
  const english = document.createElement('span');
  english.className = 'thanks__word-en';
  english.textContent = 'Thanks';
  word.append(tamil, english);
  const name = document.createElement('strong');
  name.textContent = '\u2018Shwee\u2019';
  const first = document.createElement('span');
  first.className = 'thanks__line';
  first.append(word, ' to the insanely talented ', name, ',');
  const second = document.createElement('span');
  second.className = 'thanks__line thanks__line--second';
  second.textContent = 'For giving life to the many forms of me ...';
  said.append(first, second);
  const insta = document.createElement('a');
  insta.className = 'thanks__link';
  insta.href = 'https://www.instagram.com/ashyart_/';
  insta.target = '_blank';
  insta.rel = 'noopener noreferrer';
  insta.textContent = '@ashyart_ on Instagram';
  thanks.append(said, insta);
  page.append(thanks);

  // Which panels are the inverted ones depends on how many sit in a row. One
  // to a row, every other panel. Two to a row, that would paint a whole column
  // dark, so they fall as a chequerboard instead: 2 and 3, 6 and 7, and so on.
  const paired = matchMedia('(min-width: 60.01rem)');
  const shade = () => {
    [...band.children].forEach((panel, i) => {
      const dark = paired.matches ? i % 4 === 1 || i % 4 === 2 : i % 2 === 1;
      panel.classList.toggle('area--dark', dark);
    });
  };
  shade();
  paired.addEventListener('change', shade);

  // --- lately -------------------------------------------------------------
  const everyPost = data.postsBeneath(null);
  const recent = everyPost.slice(0, LATELY);
  if (recent.length) {
    const lately = document.createElement('section');
    lately.className = 'lately';
    const inner = document.createElement('div');
    inner.className = 'lately__inner';
    page.append(strip('Linear and nonlinear combinations'));

    // How the posts are shared out among the areas.
    pie = renderPie(areas, onOpenCategory);
    if (pie) page.append(pie);

    // Which areas each post counts under, by the chart's own rule.
    const beneath = areas.map((area) => new Set(data.postsBeneath(area.id).map((p) => p.id)));

    const list = document.createElement('ul');
    list.className = 'posts';
    const addRow = (stub) => {
      const item = peeks.add(postRow(stub, onOpenPost, filedUnder(stub)), postPeek(stub));
      const row = item.querySelector('.post-row');
      const homes = areas.map((area, i) => i).filter((i) => beneath[i].has(stub.id));
      if (homes.length) {
        // A post in several areas takes each one's colour in turn, a new one
        // every time the pointer comes back to it.
        let turn = 0;
        const show = () => {
          const at = homes[turn % homes.length];
          turn += 1;
          row.style.setProperty('--hl', colourOf(at));
          point(areas[at].id);
        };
        row.dataset.areas = homes.map((i) => areas[i].id).join(' ');
        row.style.setProperty('--hl', colourOf(homes[0]));
        row.addEventListener('pointerenter', show);
        row.addEventListener('pointerleave', () => point(null));
        row.addEventListener('focus', show);
        row.addEventListener('blur', () => point(null));
      }
      list.append(item);
    };
    recent.forEach(addRow);
    inner.append(list);

    // Under the list: more posts in place, fewer again, or the whole of
    // Latest. The list never drops below what it started with, and starts
    // from there again each time the page is drawn.
    const more = document.createElement('div');
    more.className = 'lately__more';
    let shown = recent.length;
    const control = (text) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'lately__button';
      button.textContent = text;
      return button;
    };
    const grow = control('Show more');
    const shrink = control('Show less');
    const settle = () => {
      grow.hidden = shown >= everyPost.length;
      shrink.hidden = shown <= recent.length;
    };
    grow.addEventListener('click', () => {
      everyPost.slice(shown, shown + STEP).forEach(addRow);
      shown = Math.min(shown + STEP, everyPost.length);
      settle();
    });
    shrink.addEventListener('click', () => {
      const target = Math.max(shown - STEP, recent.length);
      while (list.children.length > target) list.lastElementChild.remove();
      shown = target;
      settle();
    });
    settle();
    const all = document.createElement('a');
    all.className = 'lately__button lately__button--quiet';
    all.href = '#/latest';
    all.textContent = 'All posts';
    more.append(grow, shrink, all);
    inner.append(more);
    lately.append(inner);
    page.append(lately);
  }

  // --- elsewhere ----------------------------------------------------------
  const elsewhere = document.createElement('nav');
  elsewhere.className = 'elsewhere';
  elsewhere.setAttribute('aria-label', 'Elsewhere');
  for (const link of profile.links || []) {
    const anchor = document.createElement('a');
    anchor.href = link.url;
    anchor.textContent = link.label;
    if (/^https?:/i.test(link.url)) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    elsewhere.append(anchor);
  }
  page.append(elsewhere);

  stage.replaceChildren(page);
  peeks.watch(page);
  return page;
}

export { readableDate };
