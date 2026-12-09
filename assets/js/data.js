// Loading and querying the content.
//
// content/index.json is fetched once and kept in memory. It carries the profile,
// every category in full, and a light stub of every post. Full post bodies live
// in their own files and are fetched only when a post is opened, so the first
// load stays small no matter how many posts exist.

const INDEX_URL = '/content/index.json';
const POST_URL = (id) => `/content/posts/${encodeURIComponent(id)}.json`;

let index = null;
let visible = null;      // the categories the site is currently showing
const postCache = new Map();

/**
 * Work out what is on the site.
 *
 * `showAreas` in the profile names the areas to draw. Everything reachable from
 * them is shown; everything else stays in the repository and in the phone app,
 * simply not drawn. Leave the field out and the whole graph is shown.
 *
 * Doing it once, here, is what keeps the landing page, the sidebar and Latest
 * from disagreeing about what exists.
 */
function workOutVisible() {
  const shown = index.profile.showAreas;
  if (!Array.isArray(shown) || !shown.length) {
    visible = null;
    return;
  }
  const found = new Set();
  const walk = (id) => {
    if (found.has(id) || !index.categories[id]) return;
    found.add(id);
    for (const child of index.categories[id].links) walk(child);
  };
  for (const id of shown) walk(id);
  visible = found;
}

/** Whether a category is drawn at all. */
export function isVisible(id) {
  return !visible || visible.has(id);
}

export async function load() {
  if (index) return index;
  const response = await fetch(INDEX_URL, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Could not load the content index (${response.status})`);
  }
  index = await response.json();
  workOutVisible();
  return index;
}

export function profile() {
  return index.profile;
}

export function roots() {
  const shown = index.profile.showAreas;
  const ids = Array.isArray(shown) && shown.length ? shown : index.roots;
  return ids.map((id) => index.categories[id]).filter(Boolean);
}

export function category(id) {
  return index.categories[id] || null;
}

export function postStub(id) {
  return index.posts[id] || null;
}

export function linkedCategories(id) {
  const record = category(id);
  if (!record) return [];
  return record.links
    .map((key) => index.categories[key])
    .filter((child) => child && isVisible(child.id));
}

export function categoryPosts(id) {
  const record = category(id);
  if (!record) return [];
  return record.posts.map((key) => index.posts[key]).filter(Boolean);
}

// Everything reachable from a category, counted once. Used to size the markers,
// so a branch with more under it reads as heavier.
export function weightOf(id, seen = new Set()) {
  if (seen.has(id)) return 0;
  seen.add(id);
  const record = category(id);
  if (!record) return 0;
  let total = record.posts.length;
  for (const child of record.links) total += weightOf(child, seen);
  return total;
}

/**
 * Every post anywhere beneath a category, newest first.
 *
 * A post reachable down two different branches is counted once. Passing no id
 * gives every post on the site, which is what the top level shows.
 */
export function postsBeneath(id) {
  const found = new Set();
  const walk = (key, seen) => {
    if (seen.has(key) || !isVisible(key)) return;
    seen.add(key);
    const record = category(key);
    if (!record) return;
    for (const post of record.posts) found.add(post);
    for (const child of record.links) walk(child, seen);
  };

  if (id) walk(id, new Set());
  else for (const root of roots()) walk(root.id, new Set());

  return [...found]
    .map((key) => index.posts[key])
    .filter(Boolean)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '')
      || (b.id || '').localeCompare(a.id || ''));
}

/**
 * The newest post date anywhere below a category, as a plain ISO date string,
 * or "" when nothing is there. Used to decide how far out an orb sits: the more
 * recently you added to a branch, the closer in it is drawn.
 *
 * ISO dates sort correctly as plain text, so no parsing is needed.
 */
export function latestPostDate(id, seen = new Set()) {
  if (seen.has(id)) return '';
  seen.add(id);
  const record = category(id);
  if (!record) return '';
  let newest = '';
  for (const key of record.posts) {
    const date = (index.posts[key] || {}).date || '';
    if (date > newest) newest = date;
  }
  for (const child of record.links) {
    const date = latestPostDate(child, seen);
    if (date > newest) newest = date;
  }
  return newest;
}

export async function post(id) {
  if (postCache.has(id)) return postCache.get(id);
  const promise = fetch(POST_URL(id), { cache: 'no-cache' }).then((response) => {
    if (!response.ok) throw new Error(`Could not load that post (${response.status})`);
    return response.json();
  });
  postCache.set(id, promise);
  try {
    return await promise;
  } catch (error) {
    postCache.delete(id);
    throw error;
  }
}

// Keep only the ids that exist. A shared address stays usable even if the graph
// has been rearranged since, which matters more here than strict correctness.
export function cleanTrail(trail) {
  return trail.filter((id) => Boolean(index.categories[id]) && isVisible(id));
}

// The first route that reaches a category from a root. Used when a post chip is
// clicked and there is no trail to inherit.
export function pathTo(target) {
  if (!index.categories[target] || !isVisible(target)) return [];
  const start = roots().map((record) => record.id);
  const queue = start.map((id) => [id]);
  const seen = new Set(start);
  while (queue.length) {
    const trail = queue.shift();
    const last = trail[trail.length - 1];
    if (last === target) return trail;
    for (const next of (index.categories[last] || {}).links || []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(trail.concat(next));
    }
  }
  return [target];
}
