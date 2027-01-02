// Wiring. Holds where the visitor is, listens to the address bar, and decides
// what to draw. Everything else lives in the modules it calls.

import { lockThoughts, perturbations } from './perturbations.js';
import * as data from './data.js';
import * as router from './router.js';
import { renderSidebar } from './shell.js';
import { renderHome } from './home.js';
import { renderCategory, renderLatest } from './page.js';
import { renderPost, titleOf } from './post.js';

const stage = document.getElementById('stage');
const sidebar = document.getElementById('sidebar');
const crumbs = document.getElementById('crumbs');
const allPosts = document.getElementById('all-posts');
const indexToggle = document.getElementById('index-toggle');
const themeToggle = document.getElementById('theme-toggle');
const themeColor = document.getElementById('theme-color');
const liveRegion = document.getElementById('live-region');

const THEME_KEY = 'allofme:theme';
let current = { view: 'home', trail: [], postId: null };

const announce = (message) => { liveRegion.textContent = message; };

// --- the breadcrumb --------------------------------------------------------

function crumbSteps(state) {
  const steps = [{ label: 'Home', view: 'home', trail: [] }];

  if (state.view === 'latest') {
    steps.push({ label: 'Latest', view: 'latest', trail: [] });
  }
  state.trail.forEach((id, i) => {
    const record = data.category(id);
    if (record) {
      steps.push({ label: record.title, view: 'category', trail: state.trail.slice(0, i + 1) });
    }
  });
  if (state.postId) {
    steps.push({ label: titleOf(state.postId), view: state.view, trail: state.trail,
      postId: state.postId });
  }
  return steps;
}

function putCrumbs(steps) {
  crumbs.replaceChildren();
  steps.forEach((step, i) => {
    if (i > 0) {
      const sep = document.createElement('span');
      sep.className = 'crumbs__sep';
      sep.setAttribute('aria-hidden', 'true');
      sep.textContent = '/';
      crumbs.append(sep);
    }
    if (step.gap) {
      const dots = document.createElement('span');
      dots.className = 'crumbs__gap';
      dots.textContent = '…';
      dots.title = step.gap;
      crumbs.append(dots);
      return;
    }
    const last = i === steps.length - 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'crumbs__step';
    const label = document.createElement('span');
    label.className = 'crumbs__label';
    label.textContent = step.label;
    button.append(label);
    if (last) {
      button.setAttribute('aria-current', 'page');
      button.classList.add('is-current');
    } else {
      button.addEventListener('click', () => router.go(step));
    }
    crumbs.append(button);
  });
}

/**
 * The whole way here when it fits. When it does not, Home is dropped (the
 * name at the left already goes there) and the trail keeps its two ends: the
 * area and the first step inside it, then dots, then where you are.
 */
function drawCrumbs(state) {
  const steps = crumbSteps(state);
  crumbs.classList.remove('is-short');
  putCrumbs(steps);
  if (crumbs.scrollWidth <= crumbs.clientWidth + 1) return;

  const rest = steps.slice(1);
  if (!rest.length) return;
  const last = rest[rest.length - 1];
  const gap = (skipped) => ({ gap: skipped.map((step) => step.label).join(' / ') });
  // Tried in turn, each shorter than the one before, until one fits.
  const shorter = [rest];
  if (rest.length > 3) shorter.push([rest[0], rest[1], gap(rest.slice(2, -1)), last]);
  if (rest.length > 2) shorter.push([rest[0], gap(rest.slice(1, -1)), last]);
  if (rest.length > 1) shorter.push([gap(rest.slice(0, -1)), last]);
  for (const attempt of shorter) {
    putCrumbs(attempt);
    if (crumbs.scrollWidth <= crumbs.clientWidth + 1) return;
  }
  // Nothing fits whole: the shortest stays, and its last step is cut.
  crumbs.classList.add('is-short');
}

let crumbsQueued = false;
addEventListener('resize', () => {
  if (crumbsQueued) return;
  crumbsQueued = true;
  requestAnimationFrame(() => { crumbsQueued = false; drawCrumbs(current); });
});

// --- the panel on narrow screens -------------------------------------------

function setIndexOpen(open) {
  document.body.classList.toggle('is-index-open', open);
  indexToggle.setAttribute('aria-pressed', String(open));
  indexToggle.title = open ? 'Hide the index' : 'Show the index';
}

indexToggle.addEventListener('click', () => {
  setIndexOpen(!document.body.classList.contains('is-index-open'));
});

// --- the theme -------------------------------------------------------------

function applyTheme(theme) {
  const dark = theme === 'dark';
  if (dark) document.documentElement.dataset.theme = 'dark';
  else delete document.documentElement.dataset.theme;
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.title = dark ? 'Switch to the light version' : 'Switch to the dark version';
  if (themeColor) themeColor.setAttribute('content', dark ? '#101114' : '#FFFFFF');
}

themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch (error) { /* private mode */ }
});

// --- what to draw ----------------------------------------------------------

/** Going somewhere by its own path, not by appending to wherever you were. */
const openTrail = (trail) => router.go({ view: 'category', trail });

/** From a page: one step further down the route you are already on. */
const openCategory = (id) => openTrail(
  current.trail.includes(id)
    ? current.trail.slice(0, current.trail.indexOf(id) + 1)
    : current.trail.concat(id),
);

const openPost = (id) => router.go({
  view: current.view === 'home' ? 'latest' : current.view,
  trail: current.trail,
  postId: id,
});

async function apply(state) {
  lockThoughts();
  const returning = current.view === 'perturbations';
  const trail = data.cleanTrail(state.trail || []);
  const focus = trail.length ? data.category(trail[trail.length - 1]) : null;
  current = { ...state, trail };

  // The front door takes the full width; everything else gets the index.
  document.body.classList.toggle('is-home', state.view === 'home' || state.view === 'perturbations');
  setIndexOpen(false);
  if (state.view === 'latest' && !state.postId) allPosts.setAttribute('aria-current', 'page');
  else allPosts.removeAttribute('aria-current');

  if (state.postId) {
    drawCrumbs(current);
    renderSidebar(sidebar, {
      trail, view: state.view, onPick: openTrail,
      onLatest: () => router.go({ view: 'latest' }),
    });
    const drawn = await renderPost(stage, state.postId);
    if (drawn) {
      document.title = `${titleOf(state.postId)} — ${data.profile().name}`;
      announce(titleOf(state.postId));
    }
    scrollTo(0, 0);
    return;
  }

  if (state.view === 'perturbations') {
    const title = document.createElement('h1');
    title.className = 'strip';
    title.textContent = 'Perturbations';
    stage.replaceChildren(title, perturbations(true));
    document.title = `Perturbations — ${data.profile().name}`;
    announce('Perturbations');
    scrollTo(0, 0);
    return;
  }

  if (state.view === 'home') {
    renderHome(stage, { onOpenCategory: (id) => openTrail([id]), onOpenPost: openPost });
    document.title = data.profile().name;
    if (returning) {
      const gate = stage.querySelector('.perturbations');
      gate.querySelector('button').focus({preventScroll:true});
      gate.scrollIntoView({block:'end'});
    }
    drawCrumbs(current);
    return;
  }

  renderSidebar(sidebar, {
    trail, view: state.view, onPick: openTrail,
    onLatest: () => router.go({ view: 'latest' }),
  });
  drawCrumbs(current);

  if (state.view === 'latest') {
    renderLatest(stage, { onOpenPost: openPost });
    document.title = `Latest — ${data.profile().name}`;
    announce('Latest');
  } else if (focus) {
    renderCategory(stage, { focus, onOpenCategory: openCategory, onOpenPost: openPost });
    document.title = `${focus.title} — ${data.profile().name}`;
    announce(`${focus.title}. ${focus.blurb}`);
  } else {
    // An address naming something that is not shown falls back to the front.
    router.go({ view: 'home' }, { replace: true });
    return;
  }
  scrollTo(0, 0);
}

// Escape steps back out: first the index panel, then up a level.
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (document.body.classList.contains('is-index-open')) {
    setIndexOpen(false);
    return;
  }
  if (current.postId) {
    router.go({ view: current.view, trail: current.trail });
  } else if (current.view === 'category' && current.trail.length > 1) {
    router.go({ view: 'category', trail: current.trail.slice(0, -1) });
  } else if (current.view !== 'home') {
    router.go({ view: 'home' });
  }
});

// --- start -----------------------------------------------------------------

async function start() {
  try {
    await data.load();
  } catch (error) {
    stage.innerHTML = '';
    const message = document.createElement('p');
    message.className = 'read__empty';
    message.textContent = `The content could not be loaded. ${error.message}`;
    stage.append(message);
    return;
  }

  // The inline script in <head> has already set the attribute; this only brings
  // the button's own state into line with it.
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  router.subscribe(apply);
  router.start();
}

start();
