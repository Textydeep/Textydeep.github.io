// Drives the real site and asserts on what actually happens.
//
//   python3 tools/devtools/serve.py &
//   sh tools/devtools/check.sh
//
// Every line of the output should start with "ok".

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
const check = (label, actual, expected) => {
  const pass = String(actual) === String(expected);
  out.push((pass ? 'ok   ' : 'FAIL ') + label + '  got=' + actual +
    (pass ? '' : ' want=' + expected));
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const stage = document.getElementById('stage');
const wide = window.innerWidth >= 961;

async function go(hash) { location.hash = hash; await wait(800); }

/** The window is the only scroll container anywhere on the site now. */
async function canScroll() {
  const box = document.scrollingElement;
  if (box.scrollHeight <= box.clientHeight + 4) return 'not tall enough';
  // Nothing else may quietly take the scroll instead.
  for (const el of [document.documentElement, document.body, $('.shell'), stage]) {
    if (!el) continue;
    const oy = getComputedStyle(el).overflowY;
    if (oy === 'hidden') return `${el.className || el.tagName} is overflow:hidden`;
  }
  if (stage && stage.scrollHeight > stage.clientHeight + 4) {
    return 'the reading pane has its own scrollbar, which nests them again';
  }
  box.scrollTop = 400;
  await wait(160);
  const moved = box.scrollTop;
  box.scrollTop = 0;
  // And the far end has to be reachable, not just the first step.
  box.scrollTop = box.scrollHeight;
  await wait(160);
  const bottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 4;
  box.scrollTop = 0;
  return moved > 0 && bottom;
}

// --- scrolling, first, because it fails silently ---------------------------
// The page draws correctly and simply cannot be reached, which is why this
// survived a suite that was otherwise passing.

await go('#/');
check('the landing page scrolls', await canScroll(), true);
await go('#/c/academia');
check('a category page scrolls', await canScroll(), true);
await go('#/latest');
check('Latest scrolls', await canScroll(), true);
await go('#/c/academia/publications/p/2025-09-12-planetary-rhythms');
check('a post scrolls', await canScroll(), true);

// --- every area shows -------------------------------------------------------

await go('#/');
const areaNames = $$('.area__name').map((n) => n.textContent.trim());
check('the landing page shows all six areas', areaNames.join(','),
  'Academia,Music,Physical Activities,Travel,Mindfulness,Blogging');
check('and nothing more', $$('.area').length, 6);

await go('#/latest');
const titles = $$('.post-row__title').map((n) => n.textContent).join(' | ');
// These two live under Blogging and Mindfulness — nothing is hidden any
// more, so both belong in Latest along with everything else.
check('Latest holds a post from Blogging',
  titles.includes('What Was in My Doctoral Journey?'), true);
check('and one from Mindfulness',
  titles.includes('Sanskriti YR'), true);
// The rows are the app's rows: a post with a picture shows it at the right,
// and each says where it is filed.
check('Latest rows show their pictures', $$('.post-row .row__shot img').length > 0, true);
check('and say where each is filed', $$('.post-row .row__note').length > 0, true);
check('and everything else too', titles.includes('Planetary Rhythms'), true);

// Latest: two to a row where there is room, a few lines of each post, and
// the picture floated so the words run round it.
check('the top bar links to every post',
  document.querySelector('.topbar__link').getAttribute('href'), '#/latest');
check('and says it is where you are',
  document.querySelector('.topbar__link').getAttribute('aria-current'), 'page');
check('Latest no longer counts its posts', $$('.read__blurb').length, 0);
const peekRows = $$('.read--latest .posts > li');
check('two to a row on a wide screen, one on a narrow one',
  peekRows[0].getBoundingClientRect().top === peekRows[1].getBoundingClientRect().top,
  innerWidth >= 1136);
const peekNodes = $$('.row__peek');
check('rows near the top show a preview', peekNodes.length >= 4, true);
const linesOf = (node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size;
};
check('no preview runs past four lines',
  peekNodes.every((node) => linesOf(node) <= 4), true);
check('a long post is cut to exactly four',
  peekNodes.some((node) => linesOf(node) === 4 && node.textContent.endsWith('…')), true);
const peekShot = document.querySelector('.read--latest .row--peek .row__shot');
check('the picture floats, so the words run round it',
  getComputedStyle(peekShot).float, 'right');
check('and keeps its size', Math.round(peekShot.getBoundingClientRect().width),
  innerWidth <= 544 ? 112 : 152);

// --- the landing page ------------------------------------------------------

await go('#/');
check('it is taller than the window',
  document.scrollingElement.scrollHeight > window.innerHeight, true);
check('every area has a description', $$('.area__blurb').length, 6);
// Every area has a picture of its own, so each claims the media layout. One
// with none would run text-only: a landing block shows no empty frame.
check('the areas with a picture claim the media layout', $$('.area__inner--media').length, 6);
// Academia and Physical have several pictures each. The landing page shows
// only the first, and holds it; switching between them is for the area's own
// page.
check('each area draws one picture', $$('.area__shot').every((f) => f.querySelectorAll('img').length === 1), true);
// The text swaps sides on every other area; the picture must not grow when it
// lands on the other side.
check('every area picture is the same size',
  new Set($$('.area__shot').map((f) => Math.round(f.getBoundingClientRect().width))).size, 1);
const firstSrc = $('.area__shot img').getAttribute('src');
check('and Academia\'s is the first of its three', firstSrc, '/media/categories/academia/01.webp');
const physicalShot = () => $$('.area__shot img').find((i) => i.getAttribute('src').includes('/physical/'));
check('Physical shows its cartoon, not a photo', physicalShot().getAttribute('src'), '/media/categories/physical/00.webp');
await wait(3400);
check('they are still the same pictures after a wait',
  [$('.area__shot img').getAttribute('src'), physicalShot().getAttribute('src')].join(),
  '/media/categories/academia/01.webp,/media/categories/physical/00.webp');
check('the Explore button is gone', $('.opening__go'), null);
check('the Read on buttons are gone', $$('.area__go').length, 0);
// Alternating grounds, all six areas. One to a row, every other block is the
// inverted one. Two to a row, that would paint a whole column dark, so they
// fall as a chequerboard instead.
check('the blocks alternate black and white',
  $$('.area').map((a) => a.classList.contains('area--dark')).join(),
  wide ? 'false,true,true,false,false,true' : 'false,true,false,true,false,true');
if (wide) {
  const tops = $$('.area').map((a) => Math.round(a.getBoundingClientRect().top));
  check('the areas sit two to a row', tops[0] === tops[1] && tops[2] === tops[3], true);
}
check('there is no sidebar here', $('.sidebar').offsetParent, null);

// The pie: only the drawing, a slice for each area, between the second strip
// and the posts beneath it.
check('the pie draws a slice for each area', $$('.pie__slice').length, 6);
check('it carries no numbers and no key', $$('.pie text, .pie__row, .pie__side').length, 0);
check('it sits below the strip for the latest posts',
  !!($$('.strip')[1].compareDocumentPosition($('.pie')) & Node.DOCUMENT_POSITION_FOLLOWING), true);
check('and above those posts',
  !!($('.pie').compareDocumentPosition($('.lately')) & Node.DOCUMENT_POSITION_FOLLOWING), true);
// An area and its slice share a colour, which is how the pie is read.
const sliceFill = (n) => getComputedStyle($$('.pie__slice')[n]).fill;
const fillOf = (el) => {
  const probe = document.createElement('span');
  probe.style.color = el.style.getPropertyValue('--hl');
  $('.home').append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
};
check('each area answers in its slice\'s colour',
  $$('.area').map(fillOf).join(), [0, 1, 2, 3, 4, 5].map(sliceFill).join());
// A post in several areas takes a different one each time it is pointed at.
const shared = $$('.lately .post-row').find((row) => (row.dataset.areas || '').includes(' '));
if (shared) {
  const enter = () => { shared.dispatchEvent(new PointerEvent('pointerenter')); return fillOf(shared); };
  const first = enter();
  const second = enter();
  const third = shared.dataset.areas.split(' ').length === 2 ? enter() : first;
  check('a post in several areas changes colour between visits', first !== second, true);
  check('and comes round again', third, first);
  shared.dispatchEvent(new PointerEvent('pointerleave'));
}
// Under the posts: more of them in place, or the whole of Latest.
{
  const rows = () => $$('.lately .post-row').length;
  const [grow, shrink] = $$('.lately__more button');
  check('eight posts show to begin with', rows(), 8);
  check('with no way to show fewer', shrink.hidden, true);
  grow.click();
  check('show more adds four', rows(), 12);
  grow.click();
  shrink.click();
  check('show less takes four away', rows(), 12);
  shrink.click();
  shrink.click();
  check('but never below eight', rows(), 8);
  check('and a way to Latest', $('.lately__more a').getAttribute('href'), '#/latest');
  check('named plainly', $('.lately__more a').textContent, 'All posts');
}
// The band behind the headline stands apart from the page.
check('the introduction is set on its own ground',
  getComputedStyle($('.opening__sky')).backgroundColor !== getComputedStyle(document.body).backgroundColor, true);
// ...and on the same one in either theme.
{
  const root = document.documentElement;
  const was = root.dataset.theme;
  const look = () => [getComputedStyle($('.opening__sky')).backgroundColor,
    getComputedStyle($('.opening__headline')).color].join();
  root.dataset.theme = 'light';
  const inLight = look();
  root.dataset.theme = 'dark';
  const inDark = look();
  if (was) root.dataset.theme = was; else delete root.dataset.theme;
  check('the introduction looks the same in both themes', inDark, inLight);
}

$('.area').click();
await wait(900);
check('a block opens its area', location.hash, '#/c/academia');

// --- the sidebar -----------------------------------------------------------

if (wide) {
  check('the index is in view', $('.sidebar').getBoundingClientRect().width > 0, true);
}
// Nothing is folded away: every branch of the index is drawn open.
const branches = $$('.sidebar__children');
check('every branch is open', branches.length > 0
  && branches.every((n) => getComputedStyle(n).display !== 'none'), true);
check('only one item is marked', $$('.sidebar__link.is-current').length, 1);
check('and it is where you are', $('.sidebar__link.is-current').textContent, 'Academia');

await go('#/c/academia/research/stars');
check('a deeper branch is listed too',
  $$('.sidebar__link').some((n) => n.textContent === 'Stars'), true);
check('and marks the right one', $('.sidebar__link.is-current').textContent, 'Stars');
if (wide) {
  // With everything open the list can outgrow the window; the row you are on
  // must still be on screen.
  const row = $('.sidebar__link.is-current').getBoundingClientRect();
  const box = $('.sidebar').getBoundingClientRect();
  check('the marked row is in view', row.top >= box.top - 1 && row.bottom <= box.bottom + 1, true);
}

// Every category is reachable from the index — nothing is curated out.
const listed = new Set($$('.sidebar__link').map((n) => n.textContent));
check('every category is in the index', listed.size >= 20, true);
check('including one that used to be hidden', listed.has('Travel'), true);

if (!wide) {
  await go('#/c/academia');
  check('the index starts out of the way',
    $('.sidebar').getBoundingClientRect().right <= 2, true);
  $('#index-toggle').click();
  await wait(700);
  check('the button brings it in',
    Math.round($('.sidebar').getBoundingClientRect().left), 0);
  check('and it sits below the top bar',
    $('.sidebar').getBoundingClientRect().top
      >= $('.topbar').getBoundingClientRect().bottom - 1, true);
  $('#index-toggle').click();
  await wait(700);
}

// --- the pages -------------------------------------------------------------

await go('#/c/academia');
check('a category names itself', $('.read__title').textContent, 'Academia');
check('it lists what is inside', $$('.entry').length, 6);
// The rows that hold the actual work are exactly the ones with no
// sub-categories, and they would otherwise show a blank line.
const rows = $$('.entry');
const publications = rows.find((r) => r.querySelector('.entry__name').textContent === 'Publications');
check('a row with no sub-categories names its posts instead',
  publications.querySelector('.entry__within').textContent.includes('Planetary Rhythms'), true);
check('and that line holds no links',
  publications.querySelectorAll('.entry__within a').length, 0);

await go('#/c/academia/publications');
check('a leaf lists its posts', $$('.post-row').length, 7);
check('and has nothing inside', $$('.entry').length, 0);

// --- a category with pictures of its own ------------------------------------
// None of the real content has images yet, so one is injected here to prove
// the layout itself: side by side on a wide screen, stacked on a phone.

await go('#/');
const dataMod = await import('./assets/js/data.js');
const rigged = dataMod.category('academia');
rigged.images = [
  { src: '/favicon.svg', thumb: '/favicon.svg', w: 100, h: 100, alt: '', caption: 'A test picture' },
  { src: '/favicon.svg', thumb: '/favicon.svg', w: 100, h: 100, alt: '', caption: '' },
];
await go('#/c/academia');
check('a category with images shows the media head', $('.read__head--media') !== null, true);
check('the carousel comes before the words in the head',
  (() => {
    const head = $('.read__head--media');
    const media = head.querySelector('.carousel');
    const words = head.querySelector('.read__head__words');
    return !!(media && words && media.compareDocumentPosition(words) & Node.DOCUMENT_POSITION_FOLLOWING);
  })(), true);
if (wide) {
  check('side by side on a wide screen',
    getComputedStyle($('.read__head--media')).gridTemplateColumns.split(' ').length > 1, true);
} else {
  check('stacked on a phone',
    getComputedStyle($('.read__head--media')).gridTemplateColumns.split(' ').length, 1);
}
rigged.images = [];

// The landing page holds one picture per area; the area's own page is where
// the rest can be stepped through.
await go('#/c/physical');
check('Physical\'s own page offers all four pictures', $$('.carousel__slide img').length, 4);
check('with a dot for each', $$('.carousel__dot').length, 4);
await go('#/c/academia/publications');

$('.post-row').click();
await wait(900);
check('a post opens at its own address', location.hash.includes('/p/'), true);
check('in the reading pane', !!$('.article__title'), true);
check('with no overlay anywhere', $$('.post-layer, #post-layer').length, 0);
check('and the index still beside it', !!$('.sidebar__link.is-current'), true);
check('its photographs are shown', $$('.carousel__slide img').length > 0, true);
// The title sits beside the pictures on a wide screen and above them on a
// narrow one. Either way it is in view without scrolling.
{
  const panel = $('.article__head .carousel').getBoundingClientRect();
  const title = $('.article__head .article__title').getBoundingClientRect();
  check('a post\'s title sits beside its pictures, or above them when narrow',
    innerWidth > 768 ? title.left >= panel.right : title.bottom <= panel.top, true);
  check('and is in view without scrolling', title.bottom <= innerHeight, true);
}
// The trail is shortened rather than left to run off the bar.
{
  const bar = $('#crumbs');
  const lastStep = bar.lastElementChild.getBoundingClientRect();
  check('the trail fits the bar', lastStep.right <= bar.getBoundingClientRect().right + 1, true);
  check('and still ends where you are',
    bar.lastElementChild.getAttribute('aria-current'), 'page');
  const full = $$('#crumbs .crumbs__step').length;
  check('whole when there is room, with dots when not',
    full === 4 ? $$('#crumbs .crumbs__gap').length === 0 : $$('#crumbs .crumbs__gap').length === 1,
    true);
}

// --- the decoration really is gone -----------------------------------------

await go('#/c/academia');
// A neutral, not necessarily a pure grey: the ink is #17181B, very slightly
// cool, because pure black reads as harsh. What this is looking for is an
// actual hue — a branch colour that has crept back in.
const NEUTRAL_SPREAD = 12;
function isGrey(value) {
  const parts = (value.match(/\d+/g) || []).slice(0, 3).map(Number);
  if (parts.length < 3) return true;
  return Math.max(...parts) - Math.min(...parts) <= NEUTRAL_SPREAD;
}
// One accent is allowed, a violet, in its light and dark shades.
const ACCENTS = ['109, 63, 209', '184, 161, 255'];
const plain = (value) => isGrey(value) || ACCENTS.some((a) => value.includes(a));
const tinted = $$('.read *, .sidebar *, .topbar *').filter((el) => {
  const style = getComputedStyle(el);
  return !plain(style.color) || !plain(style.backgroundColor)
    || !plain(style.borderTopColor);
});
check('only the accent carries a hue', tinted.length, 0);
check('and the accent marks where you are',
  ACCENTS.some((a) => getComputedStyle($('.sidebar__link.is-current')).color.includes(a)), true);
const shot = $('.entry .row__shot');
check('list pictures are large', !shot || shot.getBoundingClientRect().width >= 110, true);
check('no drawings in the furniture', $$('.sidebar svg, .entry svg').length, 0);

// --- rounded corners, one font, inset panels, alternating cards ------------

function hasRadius(el) { return parseFloat(getComputedStyle(el).borderTopLeftRadius) > 0; }

await go('#/');
check('the portrait stays a circle', getComputedStyle($('.opening__photo')).borderRadius, '50%');

// The black panel, and its light counterparts, are insets with a gap round
// them — never a band that runs to the edge of the window.
const darkPanel = $('.area--dark .area__inner');
const darkBox = darkPanel.getBoundingClientRect();
// A visible gutter on both sides, at any window width — not a fixed pixel
// count, which a narrow phone would fail on its own gutter.
check('the dark panel is inset from the window',
  darkBox.left > 0 && (window.innerWidth - darkBox.right) > 0, true);
check('and it has rounded corners', hasRadius(darkPanel), true);
check('so does a light panel', hasRadius($('.area:not(.area--dark) .area__inner')), true);
// The opening runs the full width of the window, unlike the area panels —
// no radius, and no gutter on either side.
const openingBox = $('.opening').getBoundingClientRect();
check('the opening is not rounded', hasRadius($('.opening')), false);
check('and it runs edge to edge', openingBox.left === 0 && openingBox.right === window.innerWidth, true);

// A light panel is transparent — the page colour should show through, not a
// painted shade of its own — while the inverted one still paints its own.
const lightInner = $('.area:not(.area--dark) .area__inner');
check('a light panel has no fill of its own',
  getComputedStyle(lightInner).backgroundColor, 'rgba(0, 0, 0, 0)');
check('the inverted panel still paints one',
  getComputedStyle(darkPanel).backgroundColor !== 'rgba(0, 0, 0, 0)', true);

await go('#/c/academia/publications/p/2025-09-12-planetary-rhythms');
// The image itself has no radius of its own — it's clipped to the shape of
// the track it swipes inside, so that's the element to ask.
const postTrack = $('.carousel__track');
check('the swipeable panel is rounded', !!postTrack && hasRadius(postTrack), true);
check('one image per swipe', getComputedStyle($('.carousel__slide')).aspectRatio, '1 / 1');

// One font throughout, including the things that used to be set apart —
// dates, labels, years. Only a code sample is allowed to stay fixed-width,
// since aligning characters is the reason it exists.
const monoIsh = $$('.read *').filter((el) => {
  if (el.closest('.prose code, .prose pre')) return false;
  if (el.children.length || !el.textContent.trim()) return false;
  return /mono|menlo|courier/i.test(getComputedStyle(el).fontFamily);
});
check('one font throughout, code excepted', monoIsh.length, 0);

await go('#/c/academia');
const cardRows = $$('.entries > li').slice(0, 4);
const cardColors = cardRows.map((r) => getComputedStyle(r).backgroundColor);
check('list cards alternate in shade',
  cardColors[0] === cardColors[2] && cardColors[1] === cardColors[3] && cardColors[0] !== cardColors[1],
  true);
check('and the cards themselves are rounded', cardRows.every(hasRadius), true);
// A sub-category has no text of its own, so its preview names its newest post.
const entryPeeks = $$('.entries .row__peek').filter((n) => n.textContent);
check('sub-category rows carry a preview', entryPeeks.length > 0, true);
check('which names the newest post beneath',
  entryPeeks.every((n) => n.textContent.startsWith('Newest, “')), true);

// --- reading comfort -------------------------------------------------------

await go('#/c/academia/publications/p/2025-09-12-planetary-rhythms');
const prose = $('.prose');
const size = parseFloat(getComputedStyle(prose).fontSize);
check('the measure stays readable',
  prose.getBoundingClientRect().width / (size * 0.5) < 80, true);
check('while the title is set large',
  parseFloat(getComputedStyle($('.article__title')).fontSize) >= 35, true);

// --- what a search engine reads --------------------------------------------

await go('#/');
check('the tab says your name', document.title, 'Deepayan Banik');
let person = null;
try { person = JSON.parse($('script[type="application/ld+json"]').textContent); }
catch (error) { person = null; }
check('the structured data parses', !!person, true);
check('it describes a person', person && person['@type'], 'Person');

// --- the theme switch ------------------------------------------------------

await go('#/c/academia');
const lightRowColor = getComputedStyle($('.entries > li')).backgroundColor;

const started = document.documentElement.dataset.theme || 'light';
$('#theme-toggle').click();
await wait(300);
const flipped = document.documentElement.dataset.theme || 'light';
check('the switch changes the theme', flipped !== started, true);
check('the choice is written down', localStorage.getItem('allofme:theme'), flipped);

// The card shades are theme tokens, not fixed literals — a switch to dark has
// to actually repaint them, not leave the light-mode greys behind.
const darkRowColor = getComputedStyle($('.entries > li')).backgroundColor;
check('list cards repaint for dark mode', darkRowColor !== lightRowColor, true);

$('#theme-toggle').click();
await wait(300);
check('and switches back', document.documentElement.dataset.theme || 'light', started);

return out.join('\n');
