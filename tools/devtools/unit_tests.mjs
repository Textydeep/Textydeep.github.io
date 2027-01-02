// The pure logic: the Markdown renderer and the address parser.
//
// Neither touches the DOM, so they run in JavaScriptCore rather than a browser:
//
//   sh tools/devtools/units.sh
//
// Every line should start with "ok"; the last line is the tally.

import { render, plain } from '../../assets/js/markdown.js';
import { thoughtStamp } from '../../assets/js/perturbations.js';
import * as router from '../../assets/js/router.js';

let pass = 0;
let fail = 0;
function is(label, actual, expected) {
  if (String(actual) === String(expected)) { pass++; return; }
  fail++;
  print(`FAIL ${label}\n  got:  ${actual}\n  want: ${expected}`);
}

is('archive route', router.parse(router.build({view:'perturbations'})).view, 'perturbations');
for (const day of ['1st','2nd','3rd','11th','12th','13th','21st','22nd','23rd','31st']) {
  const date = String(parseInt(day, 10)).padStart(2, '0');
  is(day, thoughtStamp(`2027-01-${date}T00:03:00+05:30`), `${day} Jan 2027`);
}

// --- markdown --------------------------------------------------------------

is('bold', render('a **b** c'), '<p>a <strong>b</strong> c</p>');
is('italic', render('a *b* c'), '<p>a <em>b</em> c</p>');
is('heading', render('## Title'), '<h3>Title</h3>');
is('bullets', render('- one\n- two'), '<ul>\n<li>one</li>\n<li>two</li>\n</ul>');
is('numbered', render('1. one\n2. two'), '<ol>\n<li>one</li>\n<li>two</li>\n</ol>');
is('quote', render('> hi there'), '<blockquote>hi there</blockquote>');
is('rule', render('---'), '<hr>');
is('code span', render('use `x = 1` here'), '<p>use <code>x = 1</code> here</p>');
is('no emphasis inside code', render('`a *b* c`'), '<p><code>a *b* c</code></p>');
is('escapes html', render('<script>alert(1)</script>'),
  '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
is('escapes attribute quotes', render('say "hi"'), '<p>say &quot;hi&quot;</p>');
is('paragraph join', render('one\ntwo\n\nthree'), '<p>one two</p>\n<p>three</p>');
is('empty', render(''), '');
is('underscore emphasis', render('an _x_ y'), '<p>an <em>x</em> y</p>');
is('snake_case left alone', render('call foo_bar_baz now'), '<p>call foo_bar_baz now</p>');

// Links: anything that is not plainly this site or a normal web address is
// refused outright, because post text is pasted from elsewhere.
is('safe link', render('[a](https://x.com)'),
  '<p><a href="https://x.com" target="_blank" rel="noopener noreferrer">a</a></p>');
is('blocks javascript:', render('[a](javascript:alert(1))').indexOf('href') === -1, true);
is('blocks data:', render('[a](data:text/html,x)'), '<p>a</p>');
// "//evil.com" looks internal but browsers resolve it to another host.
is('blocks protocol-relative', render('[a](//evil.com)'), '<p>a</p>');
is('mailto is fine', render('[m](mailto:a@b.c)'), '<p><a href="mailto:a@b.c">m</a></p>');
is('in-site link is fine', render('[a](/media/x.jpg)'),
  '<p><a href="/media/x.jpg">a</a></p>');
is('hash link is fine', render('[a](#/c/music)'), '<p><a href="#/c/music">a</a></p>');

// The plain-text opening that Latest shows under each title.
is('plain drops markup', plain('# Head\n\n> a **b** [c](https://x.com) `d`\n\n- e'),
  'Head a b c d e');
is('plain cuts at a word', plain('one two three four', 9), 'one two…');
is('plain of nothing', plain(''), '');
is('verse keeps its lines', plain('One short line\n\nAnother one\n\nA third\n\nAnd a fourth'),
  'One short line\nAnother one\nA third\nAnd a fourth');
is('prose does not', plain('A first paragraph that runs on for long enough to be plainly prose and not verse.\n\nShort.\n\nShort.\n\nShort.').includes('\n'), false);

// --- addresses -------------------------------------------------------------

const route = (hash) => JSON.stringify(router.parse(hash));
is('home', route('#/'), '{"view":"home","trail":[],"postId":null}');
is('empty hash', route(''), '{"view":"home","trail":[],"postId":null}');
is('latest', route('#/latest'), '{"view":"latest","trail":[],"postId":null}');
is('category', route('#/c/academia'),
  '{"view":"category","trail":["academia"],"postId":null}');
is('deep trail', route('#/c/academia/research/stars'),
  '{"view":"category","trail":["academia","research","stars"],"postId":null}');
is('post in a trail', route('#/c/travel/p/abc'),
  '{"view":"category","trail":["travel"],"postId":"abc"}');
is('a post opened from Latest', route('#/latest/p/abc'),
  '{"view":"latest","trail":[],"postId":"abc"}');
is('a query is ignored', route('#/c/travel?x=1'),
  '{"view":"category","trail":["travel"],"postId":null}');
is('garbage falls home', route('#/wat/ever'),
  '{"view":"home","trail":[],"postId":null}');

is('build home', router.build({ view: 'home' }), '#/');
is('build latest', router.build({ view: 'latest' }), '#/latest');
is('build a trail', router.build({ view: 'category', trail: ['a', 'b'] }), '#/c/a/b');
is('build a post', router.build({ view: 'category', trail: ['a'], postId: 'p1' }),
  '#/c/a/p/p1');
is('round trip', router.build(router.parse('#/c/academia/research/p/x-1')),
  '#/c/academia/research/p/x-1');

print(`\n${pass} passed, ${fail} failed`);
if (fail) { throw new Error(`${fail} unit tests failed`); }
