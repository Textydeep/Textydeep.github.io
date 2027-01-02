// Addresses live entirely in the hash, because GitHub Pages cannot rewrite URLs.
//
//   #/                                      the landing page
//   #/latest                                everything written, newest first
//   #/c/academia/research/stars             a category, and how you got there
//   #/c/travel/p/2026-07-26-trail-morning   a post, opened from travel
//
// Keeping the whole trail in the address means breadcrumbs survive a reload and
// a shared link lands somebody exactly where you were.

const listeners = new Set();

export function parse(hash = location.hash) {
  const raw = String(hash || '').replace(/^#/, '');
  const query = raw.indexOf('?');
  const path = (query === -1 ? raw : raw.slice(0, query))
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);

  if (!path.length) return { view: 'home', trail: [], postId: null };
  if (path[0] === 'perturbations') return { view: 'perturbations', trail: [], postId: null };
  if (path[0] === 'latest') {
    const at = path.indexOf('p');
    return {
      view: 'latest',
      trail: [],
      postId: at === -1 ? null : path[at + 1] || null,
    };
  }
  if (path[0] === 'c') {
    const rest = path.slice(1);
    const at = rest.indexOf('p');
    return {
      view: 'category',
      trail: at === -1 ? rest : rest.slice(0, at),
      postId: at === -1 ? null : rest[at + 1] || null,
    };
  }
  return { view: 'home', trail: [], postId: null };
}

export function build({ view, trail = [], postId = null }) {
  const parts = [];
  if (view === 'latest' || view === 'perturbations') parts.push(view);
  else if (view === 'category') parts.push('c', ...trail);
  if (postId) parts.push('p', postId);
  const suffix = parts.map(encodeURIComponent).join('/');
  return suffix ? `#/${suffix}` : '#/';
}

export function go(state, { replace = false } = {}) {
  // A bare fragment resolves against the current address, so any query string
  // is kept without us having to re-attach it.
  const target = build(state);
  if (replace) history.replaceState(null, '', target);
  else history.pushState(null, '', target);
  notify();
}

export function back() {
  history.back();
}

function notify() {
  const state = parse();
  for (const listener of listeners) listener(state);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function start() {
  addEventListener('popstate', notify);
  addEventListener('hashchange', notify);
  notify();
}
