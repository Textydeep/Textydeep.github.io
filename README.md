# All of Me

A personal site. The front page is a long scroll that introduces each area of
what I do; behind it, an index down the left holds the whole structure, and the
pane beside it holds whatever you are reading.

Categories branch into sub-categories, those branch again, and posts attach to
whichever ones they belong to. A post can belong to several at once, and a
category can be reached from more than one parent, so the structure underneath
is a graph rather than a tree. The site never says so — a post simply appears
under each of its categories.

Plain HTML, CSS and JavaScript. No build step, no bundler, no dependencies.
Pushing the files is the deploy.

## Getting it running

```sh
python3 tools/devtools/serve.py
```

It prints both addresses on start, finds your machine's address on the network
itself, and sends `Cache-Control: no-store` — which matters, because an editor's
built-in browser will otherwise go on serving a page that asks for files you
have deleted.

## How it is laid out

```
index.html            the shell; everything is drawn by JavaScript
assets/css            base (tokens, chrome), site (shell), home, read
assets/js             data, router, main, shell, home, page, rows, post, markdown
assets/fonts          Outfit, self-hosted, with its licence
content/              the actual content, one file per item
media/                photos, at full size and as thumbnails
tools/                scripts to rebuild and check the content
```

Every list is built from the two rows in `assets/js/rows.js`, a category row
and a post row. They follow the app's rows: words on the left, and the row's
own first picture, held square, on the right. A post row has its date above
the title and a quiet last line saying where it is filed, or that it is
pinned. A row with no picture of its own shows none.

## The shape of it

**The area panels** on the landing page sit two to a row on a wide screen and
one to a row on a narrow one. Every other panel is inverted; two to a row, the
inverted ones fall as a chequerboard, which `home.js` works out from the
window's width.

**The profile** in `content/profile.json` follows the app’s About page.
The name sits above the tagline, which is the main headline. The job and
affiliation each have their own line. The app combines Opening paragraph and Reading column in `intro` with a blank line. An empty lead keeps the body in normal type.
For bios with three or more paragraphs, the second is also shown if the pair
fits in 80 words. “More about me” reveals any remaining paragraphs.
Blank fields are omitted.

**Two headings** split the landing page: "Basis vectors" above the areas and
"Linear and nonlinear combinations" above the newest posts.

**Under the newest posts**, of which eight show to begin with, are three
controls. "Show more" adds four posts in place and "Show less" takes four away,
never below eight. "All posts" opens Latest, which lists everything. The list
is back to eight whenever the page is opened again.

**"All posts" in the top bar** opens Latest from any page in one step.

**Latest** lists every post, newest first, under its year. On a wide screen
the posts sit two to a row, as on the landing page.

**The thanks line** under the area panels credits Shwee, who drew them, and
links to her Instagram. It is written in `assets/js/home.js`.

**Spacing.** The landing page's main parts (the bio, the areas, the posts and
the links at the foot) each have an extra 0.25 inch above them.

**Poems** keep their line breaks in previews. A body counts as verse when it
has at least four lines and nearly all are short (`isVerse` in
`assets/js/markdown.js`). All other previews run as one paragraph.

**A post with pictures** opens as a category page does: the pictures on the
left, and the date, title and one-line description on the right. On a narrow
screen the words come first and the pictures follow, so the title never needs
scrolling to reach.

**The trail in the top bar** shows the whole way to the page when it fits.
When it does not, it is shortened in steps until it does (`drawCrumbs` in
`assets/js/main.js`): first "Home" goes, then the middle steps become dots,
leaving the area, the first sub-category and the page itself. On the
narrowest screens only the dots and the page are left.

**Previews.** Every post row and sub-category row, on every page, shows up to
four lines of preview. A post shows its own opening. A sub-category has no
text of its own, so it shows the opening of the newest post beneath it, named.
The picture keeps its size and floats at the right, so the lines run beside it
and then beneath it. Post bodies are not in `content/index.json`, so each is
fetched as its row nears the window, and the cut to four lines is measured in
the browser (`previewer` and `fit` in `assets/js/rows.js`).

**The pie** under the second heading shows how the posts are shared among the
areas. It is drawn by `assets/js/pie.js` from the index each time the page
loads, so it follows the content with nothing to maintain. A post counts once
in every area it is filed under, and a post filed only in a sub-category counts
for the area above it. The drawing has no numbers and no key: pointing at a
slice names it and gives its count.

**The six soft colours** of the pie are the one exception to the single
accent. They sit in the `--series-1` to `--series-6` tokens in
`assets/css/home.css`, one for each area by its place in the list. On the
landing page only, an area's name and numeral take its colour under the
pointer, and so does a post's title, which also lights its slice. The card
itself does not change. On a light ground the colour is deepened so it can be
read. A post in several areas takes each area's colour in turn, a new one each
time the pointer returns.

**The opening** has two parts. First a full-width band showing Jupiter's south
pole, taken by NASA's Juno spacecraft (image PIA21641, free to use with the
credit shown in the band). The picture is cut to a disc and turns slowly about
the pole. The photo, the headline and the name line sit on it in white, the
same in either theme. Then the introduction itself, beneath the band, as plain
text in the page's own colours with no panel around it. Long text is kept off
the picture so both stay easy to look at. Anyone who has asked their device for
less motion gets a still picture. The two sizes of the picture are in
`assets/img/`.

## What comes first

Nothing is ordered by hand.

- Posts in a category are newest first.
- Categories inside a category follow the newest post anywhere inside them,
  at any depth. Whatever was added to most recently comes first. Empty ones
  come last, by name.
- Anything pinned comes before all of that. A category file carries two lists
  for this, each in the order things were pinned:

```json
"pinnedPosts": ["2023-08-22-the-discrete-element-method"],
"pinnedLinks": ["research"]
```

`pinnedPosts` holds posts of that category. `pinnedLinks` holds categories
from its own `links`. A file written before there could be several pins has a
single `"pinnedPost"` instead; that is still read.

`tools/rebuild_index.py` applies the rule and writes `posts` and `links` into
`content/index.json` already in order, so the pages draw them as they find
them. A category's own file keeps `links` as written. The phone app builds
the same index by the same rule.

## Showing only some of it

`content/profile.json` carries a list of the areas to draw:

```json
"showAreas": ["academia", "music"]
```

`data.js` works out once, at load, everything reachable from those, and the
landing page, the index and Latest all read through that set — so they cannot
disagree about what exists. Nothing is deleted: the other areas stay in the
repository and in the phone app, simply not drawn. Remove the field to show
everything.

## Type and colour

Outfit, self-hosted from `assets/fonts/` as a single 32KB variable file. No
third-party request, and it still works with no network.

The design is grey with one accent colour, a violet: `#6D3FD1` on the light
theme and `#B8A1FF` on the dark one. Violet is a hue none of the six pie
colours uses, so the accent is never mistaken for an area. It is held in the `--accent` token
in `assets/css/base.css`. It marks where you are in the index, what answers the
pointer, links in a post and the years on Latest. Everything else stays grey, so the accent keeps its meaning. The body
measure is held near sixty-eight characters; headlines and pictures are let
out past it and set large.

The index beside every page is drawn fully open, every branch at once, and
keeps the row you are on in view.

Categories carry no colour or icon of their own. They used to, but nothing ever
drew either, so both were taken out of the content files, the checks and the
phone app.

## Light and dark

Dark is the default. The theme switch in the top bar remembers a visitor’s
choice. The page restores a saved light theme before the stylesheets paint.

## Being found

Everything on the landing page is normally built by JavaScript once the page has
loaded. Google does run JavaScript, but on a second pass, later, and not always
— a page whose whole substance depends on that indexes slowly and unreliably.

So the opening of the page is also written into `index.html` as ordinary markup,
generated from `content/profile.json`:

```sh
python3 tools/build_seo.py            # write it
python3 tools/build_seo.py --check    # verify it, never write
```

The script still replaces that block on load, so nothing about how the site
behaves changes. What changes is that a crawler, or anyone with JavaScript off,
sees the real thing straight away. Because it comes from the same file the phone
app writes, it cannot drift out of step with what you publish. The phone cannot
run this script, so GitHub does: after every push that changes `content/`, the
workflow `.github/workflows/refresh-seo.yml` runs it and commits `index.html`,
`sitemap.xml` and `robots.txt` if they changed.

The same tool writes the `<title>`, the description, the canonical address, the
sharing tags, `robots.txt` and `sitemap.xml`.

**The piece that does the most work is the JSON-LD.** It tells Google in so many
words that this page is about a person named Deepayan Banik, a computational
physicist, and that the GitHub and LinkedIn links are the same person. That is what turns a bare link into a result with a
name and a role beside it.

`assets/img/social-card.png` is what appears when the address is pasted into
WhatsApp, Slack or Twitter. Rendered by `tools/devtools/make_card.py`, which
draws it as an ordinary page and photographs it with the same offscreen browser
the screenshots use, so it stays in the site's own type. Run it again when your
name or line changes.

**Only the landing page is indexed.** Categories and posts live behind hash
addresses, which search engines do not treat as separate pages, so a search for
a paper title will not find this site. That was a deliberate choice; the content
is structured well enough to generate a page each whenever that changes.

## Starting again from scratch

```sh
python3 tools/seed_content.py --force    # rewrites the sample content
python3 tools/rebuild_index.py
```

Sample photographs are resized from an existing folder of images; see the
`SOURCE` constant at the top of `tools/seed_content.py`.

## Checking it works

```sh
python3 tools/rebuild_index.py --check   # the index matches the content files
python3 tools/build_seo.py --check       # the page still says who you are
python3 tools/check_media.py             # every referenced photo exists
sh tools/devtools/units.sh               # the Markdown renderer, the router, and what comes first
python3 tools/devtools/serve.py &
sh tools/devtools/check.sh               # drives the real site, three window sizes
```

`check.sh` asserts the things that fail quietly. Chief among them: **that every
page can actually be scrolled**. That one is worth naming, because it survived a
suite of a hundred and thirty passing assertions — the page drew correctly and
simply could not be reached past the fold.

It also checks that only the shown areas appear, that a category a hidden area
also reaches is still there, that a row with no sub-categories names its posts
instead of showing a blank line, that no element carries a hue, and that the
reading measure stays comfortable. See the README in `tools/devtools/`.

## Publishing

The repository is `Textydeep.github.io`, served from the root of `main` at
<https://textydeep.github.io>. `.nojekyll` is present so GitHub serves the files
as they are instead of running Jekyll over them.

Pushing is the deploy: GitHub Pages serves `main` as it is. Two workflows run
on a push. `verify-content.yml` checks that `content/index.json` matches the
content files and that every picture exists; it never writes. `refresh-seo.yml`
rewrites the front page's search-engine text (see "Being found") and is the
only thing besides you and the phone app that commits.

The phone app publishes straight to this repository. It writes `content/` and
`media/` only. In the app's Publish settings the owner is `Textydeep`, the
repository `Textydeep.github.io`, the branch `main`, and the token is a
fine-grained one limited to this repository with Contents read and write.

The old site (`Textydeep/Deepayan-Banik`) and the old blog
(`Textydeep/Blog_DB`) are no longer published: GitHub Pages is switched off
for both, and the repositories are kept as they were. Their old addresses
under `textydeep.github.io/` now fall through to this site's `404.html`, which
sends the visitor to the front page.

## Perturbations

The final main section above the footer links opens a passphrase prompt. Only submission requests
`content/perturbations.enc`. This separate file is created by the regular Android
Publish action and omitted from the public index and sitemap. Until the first
approved publication there is no collection. Use HTTPS or localhost for Web Crypto.

The v1 file is dot-separated: version, Base64 salt, Base64 nonce and Base64
authenticated ciphertext. See Journal.kt and assets/js/perturbations.js.
No real passphrases or unencrypted thoughts belong in the repository.
Visitors can download ciphertext. A strong unique passphrase is essential.
Lock clears the displayed timeline, as does a 30-minute idle timeout.

Home shows the ten newest thoughts. See more opens the entire collection
at `#/perturbations` in memory. Returning home, reloading, or opening
the address directly requires unlocking again.
