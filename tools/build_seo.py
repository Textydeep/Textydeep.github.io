#!/usr/bin/env python3
"""Write the parts of the site a search engine actually reads.

Everything on the landing page — the name, the line, the introduction — is
normally built by JavaScript once the page has loaded. Google does run
JavaScript, but on a second pass, later, and not always. A page whose whole
substance depends on that indexes slowly and unreliably.

So the same opening is written into index.html as ordinary markup, from the
same profile.json the phone app writes. The script still replaces it on load,
so nothing about how the site behaves changes; the difference is that a crawler,
or anyone with JavaScript off, sees the real thing straight away.

Also writes the head, robots.txt and sitemap.xml.

    python3 tools/build_seo.py            # write everything
    python3 tools/build_seo.py --check    # verify only, never write
"""

import html
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
PROFILE = ROOT / "content" / "profile.json"
CATEGORIES = ROOT / "content" / "categories"

HEAD_START, HEAD_END = "<!-- generated:head -->", "<!-- /generated:head -->"
HERO_START, HERO_END = "<!-- generated:hero -->", "<!-- /generated:hero -->"

SOCIAL_CARD = "/assets/img/social-card.png"


def esc(text):
    return html.escape(str(text), quote=True)


def load():
    profile = json.loads(PROFILE.read_text(encoding="utf-8"))
    site = profile.get("siteUrl", "").rstrip("/")
    return profile, site


# --- the head --------------------------------------------------------------

def build_head(profile, site):
    name = profile["name"]
    description = (profile.get("tagline") or "").strip() or profile.get("seoDescription") or name
    photo = site + profile.get("photo", "")
    card = site + SOCIAL_CARD

    # Told in so many words who this page is about, and that these other
    # profiles are the same person. This is what turns a bare link into a
    # result with a name and a role beside it.
    person = {
        "@context": "https://schema.org",
        "@type": "Person",
        "name": name,
        "url": site + "/",
        "image": photo,
        "description": description,
    }
    if profile.get("jobTitle"):
        person["jobTitle"] = profile["jobTitle"]
    if profile.get("affiliation"):
        person["affiliation"] = {
            "@type": "Organization",
            "name": profile["affiliation"],
        }
    same_as = [
        link["url"] for link in profile.get("links", [])
        if link.get("url", "").startswith("http")
    ]
    if same_as:
        person["sameAs"] = same_as
    email = next((link["url"][7:] for link in profile.get("links", [])
                  if link.get("url", "").startswith("mailto:")), None)
    if email:
        person["email"] = email

    lines = [
        HEAD_START,
        "<!-- Written by tools/build_seo.py from content/profile.json. -->",
        f"<title>{esc(name)}</title>",
        f'<meta name="description" content="{esc(description)}">',
        f'<link rel="canonical" href="{esc(site)}/">',
        '<meta name="robots" content="index, follow">',
        '<meta property="og:type" content="profile">',
        f'<meta property="og:site_name" content="{esc(name)}">',
        f'<meta property="og:title" content="{esc(name)}">',
        f'<meta property="og:description" content="{esc(description)}">',
        f'<meta property="og:url" content="{esc(site)}/">',
        f'<meta property="og:image" content="{esc(card)}">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{esc(name)}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{esc(name)}">',
        f'<meta name="twitter:description" content="{esc(description)}">',
        f'<meta name="twitter:image" content="{esc(card)}">',
        '<script type="application/ld+json">',
        json.dumps(person, indent=2, ensure_ascii=False),
        "</script>",
        HEAD_END,
    ]
    return "\n".join(lines)


# --- the opening of the page ----------------------------------------------

def visible_areas(profile):
    """The areas the site is showing, in order."""
    shown = profile.get("showAreas")
    if shown:
        ids = shown
    else:
        # Everything nothing points at, which is what the index calls a root.
        by_id = {p.stem: json.loads(p.read_text(encoding="utf-8"))
                 for p in sorted(CATEGORIES.glob("*.json"))}
        pointed = {link for item in by_id.values() for link in item.get("links", [])}
        ids = [key for key in by_id if key not in pointed]
    out = []
    for key in ids:
        path = CATEGORIES / f"{key}.json"
        if path.exists():
            out.append(json.loads(path.read_text(encoding="utf-8")))
    return out


def children_of(record):
    out = []
    for key in record.get("links", []):
        path = CATEGORIES / f"{key}.json"
        if path.exists():
            out.append(json.loads(path.read_text(encoding="utf-8")))
    return out


def inline(text):
    """Bold and italic, the marks the introduction uses, on escaped text."""
    out = esc(text)
    out = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", out)
    return re.sub(r"(^|[^*])\*([^*]+)\*", r"\1<em>\2</em>", out)


# Past this many characters the headline is a sentence, and is set smaller.
LONG_HEADLINE = 60


def build_hero(profile):
    """The whole landing page, as ordinary markup.

    The script redraws it on load, so this is not what most people see. It is
    what a crawler sees, and what anyone with JavaScript off or a slow
    connection sees — which is why it carries the areas and their descriptions
    rather than just a name.
    """
    name = profile["name"]
    areas = visible_areas(profile)

    out = [
        HERO_START,
        "  <!-- Written by tools/build_seo.py. The script replaces this with the",
        "       same thing once it loads; it is here so the page has real content",
        "       before any of that happens. -->",
        '  <div class="home">',
        '    <section class="opening">',
        # The picture and headline sit on the sky; the long text goes beneath.
        '      <div class="opening__sky">',
        '      <div class="opening__top">',
    ]
    if profile.get("photo"):
        out.append(
            f'      <img class="opening__photo" src="{esc(profile["photo"])}"'
            f' alt="{esc(name)}" width="148" height="148" decoding="async">')
    tagline = (profile.get("tagline") or "").strip()
    lines = []
    for field, value, tag in (
        ("name", name, "p" if tagline else "h1"),
        ("headline", tagline, "h1"),
        ("job", profile.get("jobTitle"), "p"),
        ("affiliation", profile.get("affiliation"), "p"),
    ):
        text = (value or "").strip()
        if not text:
            continue
        classes = "opening__" + field
        if field == "headline" and len(text) > LONG_HEADLINE:
            classes += " opening__headline--long"
        lines.append(f'        <{tag} class="{classes}">{esc(text)}</{tag}>')
    if lines:
        out += ['      <div class="opening__words">', *lines, "      </div>"]
    out += [
        "      </div>",
        # The picture behind the words is NASA's, and says so (as home.js does).
        '      <p class="opening__credit">Jupiter’s south pole, from the Juno'
        ' spacecraft. NASA/JPL-Caltech/SwRI/MSSS/Betsy Asher Hall/Gervasio Robles</p>',
        "      </div>",
    ]
    intro = profile.get("intro") or ""
    if intro.strip():
        body_only = bool(re.match(r"\r?\n[ \t]*\r?\n", intro))
        classes = "opening__intro" + (" opening__intro--body-only" if body_only else "")
        out.append(f'      <div class="{classes}">')
        paragraphs = [p.strip() for p in re.split(r"\r?\n[ \t]*\r?\n", intro) if p.strip()]
        count = 2 if not body_only and len(paragraphs) > 2 and len(" ".join(paragraphs[:2]).split()) <= 80 else 1
        for chunk in paragraphs[:count]:
            out.append(f"        <p>{inline(chunk)}</p>")
        if len(paragraphs) > count:
            out.append('        <details class="opening__more">')
            out.append('          <summary><span>More about me</span><span>Show less</span></summary>')
            for chunk in paragraphs[count:]:
                out.append(f"          <p>{inline(chunk)}</p>")
            out.append("        </details>")
        out.append("      </div>")
    out += [
        "    </section>",
        '    <h2 class="strip">Basis vectors</h2>',
        '    <div id="areas">',
    ]

    for i, record in enumerate(areas):
        inside = "  ·  ".join(child["title"] for child in children_of(record))
        shade = " area--dark" if i % 2 else ""
        out += [
            f'      <section class="area{shade}"><div class="area__inner">',
            '        <div class="area__words">',
            f'          <h2 class="area__name"><a href="#/c/{esc(record["id"])}">'
            f'{esc(record["title"])}</a></h2>',
            f'          <p class="area__blurb">{esc(record.get("blurb", ""))}</p>',
        ]
        if inside:
            out.append(f'          <p class="area__within">{esc(inside)}</p>')
        out += [
            "        </div>",
            "      </div></section>",
        ]

    out.append("    </div>")

    out.append('    <nav class="elsewhere" aria-label="Elsewhere">')
    for link in profile.get("links", []):
        url = link.get("url", "")
        extra = ' target="_blank" rel="noopener noreferrer"' if url.startswith("http") else ""
        out.append(f'      <a href="{esc(url)}"{extra}>{esc(link.get("label", ""))}</a>')
    out.append("    </nav>")
    out.append("  </div>")
    out.append(HERO_END)
    return "\n".join(out)


def splice(text, start, end, block, label):
    pattern = re.compile(
        re.escape(start) + ".*?" + re.escape(end), re.S)
    if not pattern.search(text):
        raise SystemExit(
            f"index.html has no {label} markers. Expected {start} … {end}")
    return pattern.sub(lambda _: block, text, count=1)


# --- the paperwork ---------------------------------------------------------

def build_robots(site):
    return (
        "# Everything here is meant to be found.\n"
        "User-agent: *\n"
        "Allow: /\n"
        "\n"
        f"Sitemap: {site}/sitemap.xml\n"
    )


def build_sitemap(site):
    entries = [(f"{site}/", "1.00", "weekly")]
    for name in ("CV_DB.pdf", "Resume_DB.pdf"):
        if (ROOT / name).exists():
            entries.append((f"{site}/{name}", "0.80", "yearly"))

    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url, priority, frequency in entries:
        lines += ["  <url>", f"    <loc>{url}</loc>",
                  f"    <changefreq>{frequency}</changefreq>",
                  f"    <priority>{priority}</priority>", "  </url>"]
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


# --- putting it together ---------------------------------------------------

def main():
    check_only = "--check" in sys.argv
    profile, site = load()
    if not site:
        raise SystemExit("content/profile.json needs a siteUrl.")

    current = INDEX.read_text(encoding="utf-8")
    wanted = splice(current, HEAD_START, HEAD_END, build_head(profile, site), "head")
    wanted = splice(wanted, HERO_START, HERO_END, build_hero(profile), "hero")

    files = {
        INDEX: wanted,
        ROOT / "robots.txt": build_robots(site),
        ROOT / "sitemap.xml": build_sitemap(site),
    }

    stale = [path for path, body in files.items()
             if not path.exists() or path.read_text(encoding="utf-8") != body]

    if check_only:
        if stale:
            print("error: these are out of step with content/profile.json:",
                  file=sys.stderr)
            for path in stale:
                print(f"  - {path.relative_to(ROOT)}", file=sys.stderr)
            print("       Run: python3 tools/build_seo.py", file=sys.stderr)
            return 1
        print("The head, the opening and the sitemap all match profile.json.")
        return 0

    for path, body in files.items():
        path.write_text(body, encoding="utf-8")
    print(f"Wrote {len(files)} files "
          f"({'no changes' if not stale else f'{len(stale)} changed'}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
