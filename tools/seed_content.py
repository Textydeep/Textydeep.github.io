#!/usr/bin/env python3
"""Create the starting content: a profile, the category graph, and real posts.

Text and photographs are drawn from the existing site at
github.com/Textydeep/Deepayan-Banik. Everything written here is meant to be
edited later from the phone app; this exists so the site has a true shape from
day one rather than lorem ipsum.

Usage:
    python3 tools/seed_content.py            # write anything that is missing
    python3 tools/seed_content.py --force    # replace the sample content
"""

import base64
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import media_pipeline

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
MEDIA = ROOT / "media"
SOURCE = pathlib.Path.home() / "Documents" / "Miscellaneous" / "Deepayan-Banik"

NOW = "2026-08-24T09:00:00Z"

PROFILE = {
    "name": "Deepayan Banik",
    "tagline": "Computational physicist. Also several other things.",
    # What a search result shows. Written rather than derived: Google trims at
    # about 155 characters, and the intro opens on the physics, not the person.
    "seoDescription": (
        "Deepayan Banik, computational physicist at the University of Toronto. "
        "Stellar and exoplanetary fluid dynamics, asteroids, and everything else."
    ),
    "jobTitle": "Computational physicist",
    "affiliation": "University of Toronto",
    "siteUrl": "https://textydeep.github.io",
    # Which areas the site shows. Everything else stays in the repository and
    # in the phone app; it is simply not drawn yet. Remove this to show all.
    "showAreas": ["academia", "music", "physical", "travel", "mindfulness", "blogging"],
    "intro": (
        "I study how fluids move at scales nobody can visit: inside stars, across "
        "exoplanet atmospheres, and over the surfaces of rubble-pile asteroids. "
        "Away from that I play four instruments, ride and run long distances, and "
        "write about all of it afterwards.\n\n"
        "This is a map rather than a timeline. Everything below connects to "
        "something else. Start anywhere."
    ),
    "photo": "/media/profile/me.jpg",
    "links": [
        {"label": "Email", "url": "mailto:deepayan.banik@mail.utoronto.ca"},
        {"label": "GitHub", "url": "https://github.com/Textydeep"},
        {"label": "LinkedIn", "url": "https://www.linkedin.com/in/textydeep"},
        {"label": "Blog", "url": "https://textydeep.github.io/Blog_DB/"},
        {"label": "CV", "url": "/CV_DB.pdf"},
        {"label": "Résumé", "url": "/Resume_DB.pdf"},
    ],
}

# (id, title, blurb, color, links, order)
CATEGORIES = [
    # --- the six roots -----------------------------------------------------
    ("academia", "Academia",
     "Fluid dynamics at stellar, planetary, and asteroid scales", "#5B6CFF",
     ["education", "research", "collaborators", "publications", "conferences",
      "teaching"], 0),
    ("music", "Music",
     "One Western instrument, three Indian ones, and a lot of listening", "#B44BD6",
     ["violin", "indian-instruments", "listening"], 1),
    ("physical", "Physical Activities",
     "Biking, running, and reasons to stay outside", "#2FB57C",
     ["running", "cycling"], 2),
    ("travel", "Travel",
     "Conferences, mountains, and cities walked until they make sense", "#E0872E",
     ["conferences", "mountains", "cities", "trail-running"], 3),
    ("mindfulness", "Mindfulness",
     "Sitting still, growing things, and reading slowly", "#22A9BE",
     ["meditation", "gardening", "reading", "mind-reading"], 4),
    ("blogging", "Blogging",
     "Writing things down to find out what I think", "#E05570",
     ["essays", "notes", "ai-and-computing"], 5),

    # --- under academia ----------------------------------------------------
    ("education", "Education",
     "Aerospace engineering to computational physics, 2014 onward", "#8390FF",
     ["phd-toronto", "mtech-iitk", "btech-iiest"], 0),
    ("research", "Research",
     "The questions themselves, grouped by what they orbit", "#8390FF",
     ["stars", "planets", "asteroids", "ai-and-computing"], 1),
    ("collaborators", "Collaborators",
     "Advisors and co-authors who made the work better", "#8390FF", [], 2),
    ("publications", "Publications",
     "Ten papers out, two more in preparation", "#8390FF", [], 3),
    ("conferences", "Conferences",
     "Eight invited talks, two summer schools, many corridors", "#8390FF", [], 4),
    ("teaching", "Teaching",
     "Four courses, and what teaching them taught me", "#8390FF", [], 5),

    ("phd-toronto", "PhD, Toronto",
     "Physics at the University of Toronto, 2021 to 2026", "#A6AFFF", [], 0),
    ("mtech-iitk", "M.Tech, IIT Kanpur",
     "Aerospace engineering and computational continuum mechanics", "#A6AFFF", [], 1),
    ("btech-iiest", "B.Tech, IIEST Shibpur",
     "Where the aerospace engineering started", "#A6AFFF", [], 2),

    ("stars", "Stars",
     "Differential rotation and meridional circulation inside stars", "#A6AFFF", [], 0),
    ("planets", "Planets",
     "How atmospheres respond when the starlight keeps changing", "#A6AFFF", [], 1),
    ("asteroids", "Asteroids",
     "Granular flow and spin evolution on rubble piles", "#A6AFFF", [], 2),
    ("ai-and-computing", "AI and Computing",
     "Symbolic regression, physics benchmarks, and agentic coding", "#A6AFFF", [], 3),

    # --- under music -------------------------------------------------------
    ("violin", "Violin", "The one with a bow", "#C97AE0", [], 0),
    ("indian-instruments", "Indian Instruments",
     "Sitar, tabla, and bamboo flute", "#C97AE0",
     ["sitar", "tabla", "bamboo-flute"], 1),
    ("listening", "Listening", "What has been on repeat", "#C97AE0", [], 2),
    ("sitar", "Sitar", "Long strings, longer practice", "#D89CE8", [], 0),
    ("tabla", "Tabla", "Counting in cycles", "#D89CE8", [], 1),
    ("bamboo-flute", "Bamboo Flute", "The bansuri, and the breath it asks for",
     "#D89CE8", [], 2),

    # --- under physical activities -----------------------------------------
    ("running", "Running", "Roads, tracks, and the trails below them", "#63C9A0",
     ["trail-running"], 0),
    ("cycling", "Cycling", "Long flat days and short steep ones", "#63C9A0", [], 1),
    ("trail-running", "Trail Running",
     "Where running and travel turn into the same activity", "#8FD9BC", [], 0),

    # --- under travel ------------------------------------------------------
    ("mountains", "Mountains", "High places, and getting to them", "#EDA968", [], 1),
    ("cities", "Cities",
     "Arriving somewhere dense and walking until it makes sense", "#EDA968", [], 2),

    # --- under mindfulness -------------------------------------------------
    ("meditation", "Meditation", "Twenty minutes, most mornings", "#5CBFD1", [], 0),
    ("gardening", "Gardening", "Slow work with a visible result", "#5CBFD1", [], 1),
    ("reading", "Reading", "Slowly, and usually more than one at a time",
     "#5CBFD1", [], 2),
    ("mind-reading", "Mind Reading",
     "Amateur mentalism. A skill, not a claim", "#5CBFD1", [], 3),

    # --- under blogging ----------------------------------------------------
    ("essays", "Essays", "Longer pieces that took a while", "#E8808F", [], 0),
    ("notes", "Notes", "Short things, published quickly", "#E8808F", [], 1),
]

# (id, title, subtitle, date, place, categories, tags, images, body)
# images: list of (source_file_or_None, alt, caption)
POSTS = [
    (
        "2025-09-12-planetary-rhythms",
        "Planetary Rhythms",
        "Asynchronous planets that circulate as if they were locked",
        "2025-09-12", None,
        ["planets", "publications"], ["exoplanets", "ApJ", "solo author"],
        [("Planets.jpeg", "Artist view of a short-period exoplanet",
          "The class of worlds this work covers"),
         ("VIP.jpeg", "Figure panel showing sources of variable irradiation",
          "Every route to variable starlight: eccentric orbits, spots, "
          "gravity-darkened stars, binaries"),
         ("Coldeyeballplanet.jpg", "Model of a cold eyeball planet",
          "One of the climate states that falls out of the model")],
        "This one went out solo, which I did not plan and would not repeat lightly.\n\n"
        "The starting point is simple. Almost every theoretical treatment of "
        "short-period exoplanet atmospheres assumes the starlight arriving is "
        "**constant**. It very often is not. Orbits are eccentric, stars have spots, "
        "rapidly rotating stars are gravity-darkened, and plenty of these planets "
        "orbit two stars rather than one.\n\n"
        "## The result\n\n"
        "Using shallow water models on Dedalus, I derived analytical expressions for "
        "the day-night temperature contrast as a *time-dependent* response to variable "
        "forcing. Steady-state models cannot see any of this.\n\n"
        "The part I did not expect: asynchronously rotating planets can settle into "
        "**synchronous circulation**, because the instellation period and the diurnal "
        "period lock into resonance. You get permanent hot and cold sides on a planet "
        "that is not tidally locked at all. The boundaries between them I ended up "
        "calling therminators.\n\n"
        "> If the habitable zone is defined by climate rather than by orbit, this "
        "> pushes on where its edges are.\n\n"
        "There are phase-curve signatures, which means it is testable.\n\n"
        "*The Astrophysical Journal, 2025.*"
    ),
    (
        "2025-05-20-meridional-circulation-molecular-weighted",
        "What composition does to circulation",
        "Molecular weight gradients, and the abundances just below the convective zone",
        "2025-05-20", None,
        ["stars", "publications"], ["stars", "ApJ", "solar physics"],
        [("Sun_DR.jpeg", "Diagram of solar differential rotation",
          "Differential rotation: the Sun does not turn as a solid body"),
         ("meridional_circ.png", "Meridional circulation streamlines",
          "The slow overturning flow the paper is about")],
        "Stellar evolution codes like MESA treat a star as a rigidly rotating "
        "one-dimensional object. It is a useful lie. Real stellar interiors rotate "
        "differentially and carry a slow overturning flow called meridional "
        "circulation.\n\n"
        "The first paper in this line found analytical solutions for time-dependent "
        "internal rotation profiles in Sun-like stars, borrowing the idea of "
        "**downward control** from atmospheric physics.\n\n"
        "## What is new here\n\n"
        "This paper adds molecular weight gradients, which appear wherever chemical "
        "composition changes with depth. They turn out to feed back on the structure "
        "of the circulation itself. Two consequences that can actually be measured:\n\n"
        "- elemental abundances just below the solar convective zone shift\n"
        "- the long-term time evolution of the circulation changes shape\n\n"
        "That connects interior fluid dynamics to spectroscopy and to helioseismic "
        "inferences, which is the whole reason to care.\n\n"
        "*With Kristen Menou and Evan Anders. The Astrophysical Journal, 2025.*"
    ),
    (
        "2025-01-23-humanitys-last-exam",
        "Humanity's Last Exam",
        "Writing physics questions that current models cannot answer",
        "2025-01-23", None,
        ["ai-and-computing", "publications"], ["LLM", "benchmark", "Nature"],
        [("Agenticcoding.jpg", "Abstract image about agentic coding",
          "The other half of my computational life")],
        "A benchmark of expert-level academic questions, assembled to measure where "
        "frontier models actually stop. I contributed physics questions.\n\n"
        "Writing a good question for this is harder than it sounds. It has to be "
        "unambiguous, have one defensible answer, be answerable by a human expert, "
        "and **not** be answerable by a very good model. That last constraint is a "
        "moving target and it moved while we wrote.\n\n"
        "What I took from it: the failures are rarely about knowledge. They are about "
        "holding several constraints at once while reasoning several steps forward.\n\n"
        "*Several authors including D Banik. Nature, 2025.*"
    ),
    (
        "2024-07-01-meridional-circulation-streamlined",
        "Pen and paper still work",
        "Analytical rotation profiles as a benchmark for stellar evolution codes",
        "2024-07-01", None,
        ["stars", "publications"], ["stars", "GAFD", "analytics"],
        [("Stars.jpeg", "Stellar interior illustration",
          "Where the flows in question live")],
        "The first of the meridional circulation papers, and the one I am fondest of, "
        "because most of it fits on paper.\n\n"
        "We produced analytical solutions to time-dependent internal rotation profiles "
        "in Sun-like stars, using downward control to recover standard stellar physics "
        "results: radiative diffusion drives differential rotation down into the "
        "stratified interior.\n\n"
        "The point of a closed-form solution is not elegance. It is that you can survey "
        "a parameter space in an afternoon, and you have something exact to check a big "
        "code against. Angular momentum transport prescriptions in MESA now have a "
        "tractable benchmark to fail against.\n\n"
        "Numerical validation ran on Dedalus.\n\n"
        "*With Kristen Menou. Geophysical and Astrophysical Fluid Dynamics, 2024.*"
    ),
    (
        "2025-07-20-owl-lab-santa-cruz",
        "A summer at the Other Worlds Laboratory",
        "Santa Cruz, and a month of talking to people who think about the same things",
        "2025-07-20", "Santa Cruz, California",
        ["conferences", "collaborators", "cities"], ["OWL", "UCSC", "summer program"],
        [("habitability.png", "Habitable zone diagram",
          "The question everything there eventually returns to")],
        "A month at UC Santa Cruz with the OWL programme. The format is deliberately "
        "unstructured: a room, a whiteboard, and people who work on adjacent problems.\n\n"
        "I arrived meaning to finish one calculation and left with a different one. The "
        "useful conversations were never in the sessions. They were the ones that "
        "started with somebody saying *wait, why would that be true?*\n\n"
        "Redwoods on the walk in, which does not hurt."
    ),
    (
        "2025-04-10-igrins-ultra-hot-jupiters",
        "Co-PI on an IGRINS programme",
        "Looking for magnetic fields on ultra-hot Jupiters",
        "2025-04-10", None,
        ["planets", "collaborators"], ["observation", "IGRINS", "spectroscopy"],
        [("panel1_cs_eb.png", "Cross-correlation spectroscopy panel",
          "High-resolution cross-correlation, panel one"),
         ("panel2_cs_eb.png", "Second cross-correlation panel",
          "And the comparison case")],
        "Most of my work is theory and simulation. This is the exception: an approved "
        "IGRINS programme for 2025A, where I am co-PI, probing magnetic fields on "
        "ultra-hot Jupiters with high-resolution cross-correlation spectroscopy.\n\n"
        "Working on the observational side has done something specific to how I model. "
        "You start asking, much earlier, which parts of a prediction anyone could ever "
        "actually see.\n\n"
        "*With Thaddeus Komacek and Marta Bryan.*"
    ),
    (
        "2022-09-15-regolith-flow-top-shaped-asteroids",
        "Why rubble piles are shaped like spinning tops",
        "Non-Newtonian granular rheology, and spin evolution over long timescales",
        "2022-09-15", None,
        ["asteroids", "publications", "mtech-iitk"], ["asteroids", "granular flow"],
        [("BRI.jpeg", "Ryugu, Bennu and Itokawa compared by size",
          "Ryugu, Bennu, Itokawa. Two of the three have the top shape"),
         ("Asteroids.jpeg", "Asteroid surface illustration",
          "The surface material is the whole story")],
        "Bennu and Ryugu are not solid rocks. They are loose piles of rubble held "
        "together by very little gravity, and both have that distinctive spinning-top "
        "profile with an equatorial ridge.\n\n"
        "## The mechanism\n\n"
        "Spin up a body like that and surface material starts to move. Where it ends "
        "up changes the mass distribution, which changes the moment of inertia, which "
        "changes the spin. It is a feedback loop that runs over millions of years.\n\n"
        "I wrote finite-volume codes for non-Newtonian granular rheology to follow "
        "that redistribution properly, rather than assuming where the material goes.\n\n"
        "*With Kumar Gaurav and Ishan Sharma. Proceedings of the Royal Society A, 2022.*"
    ),
    (
        "2021-06-01-granular-flow-elliptical-body",
        "Landslides on a rotating ellipse",
        "The M.Tech thesis, and three years of continuum mechanics",
        "2021-06-01", "Kanpur, India",
        ["asteroids", "mtech-iitk", "publications"], ["thesis", "IIT Kanpur"],
        [("top.gif", "Animation of granular flow on a rotating body",
          "The flow, running")],
        "Three years at the Applied Mechanics Laboratory at IIT Kanpur, ending in a "
        "thesis on the spin evolution of top-shaped asteroids due to landslides.\n\n"
        "The tractable version of the problem is a rotating, self-gravitating ellipse "
        "with granular material on it. Simple enough to reason about, complicated "
        "enough that the answer is not obvious.\n\n"
        "I came in trained as an aerospace engineer and left able to write continuum "
        "solvers. That transition is most of what those three years were for.\n\n"
        "*With Kumar Gaurav and Ishan Sharma. Journal of Fluid Mechanics, 2021.*"
    ),
    (
        "2020-05-01-mechanical-or-gate",
        "A logic gate with no electricity in it",
        "Bistable arches, and computation you can hold",
        "2020-05-01", None,
        ["btech-iiest", "ai-and-computing", "publications"],
        ["mechanisms", "MEMS", "bistable"],
        [("LG.jpeg", "Two photographs of fabricated bistable arch mechanisms",
          "The fabricated arches, in both stable states")],
        "Before the physics, there was this: an OR gate built out of compliant "
        "pinned-pinned bistable arches.\n\n"
        "An arch that snaps between two stable shapes is a bit. Couple a few of them "
        "and you have a gate that computes with geometry alone, no power supply "
        "involved. The intended use is MEMS-scale, where passive logic is genuinely "
        "worth having.\n\n"
        "It remains the only paper I have written where you can pick up the result and "
        "press it with a finger.\n\n"
        "*With S Palathingal, G K Ananthasuresh and A Ghosh. Mechanism and Machine "
        "Science, 2020.*"
    ),
    (
        "2026-06-15-symbolic-regression-dispersion",
        "The machine rediscovered the dispersion relation",
        "PySR, Dedalus, and unlabelled simulation output",
        "2026-06-15", None,
        ["ai-and-computing"], ["symbolic regression", "PySR", "Dedalus"],
        [("dataset_exploration.png", "Plots of the simulation dataset",
          "The unlabelled data it was given"),
         ("mood_board.png", "Panel of results from the symbolic regression run",
          "What came back out")],
        "I ran shallow water simulations in Dedalus, threw away every label, and "
        "handed the raw output to PySR.\n\n"
        "It recovered the exact wave dispersion relation. Not an approximation of it "
        "to within a few percent, but the expression, to near machine precision.\n\n"
        "I want to be careful about what that does and does not show. It did not "
        "discover new physics. It recovered known physics from data with no hints, "
        "which is the necessary first thing to demonstrate before anyone can "
        "reasonably ask for the other."
    ),
    (
        "2021-08-20-arriving-in-toronto",
        "McLennan, in August",
        "Starting the PhD, in a building that is mostly stairwell",
        "2021-08-20", "Toronto, Canada",
        ["phd-toronto", "cities"], ["toronto", "beginnings"],
        [(None, "Placeholder image", "")],
        "Arrived from Kanpur with two suitcases and a thesis topic that lasted about "
        "four months before turning into something else.\n\n"
        "McLennan Physical Laboratories is not a beautiful building. It grows on you, "
        "mostly through the fourteenth floor windows.\n\n"
        "Five years, in the end. Physics rather than aerospace engineering, which "
        "meant a year of relearning things I thought I already knew."
    ),
    (
        "2026-03-08-four-instruments",
        "Four instruments, none of them mastered",
        "Violin, sitar, tabla, bansuri",
        "2026-03-08", None,
        ["violin", "indian-instruments"], ["practice", "sitar", "tabla", "violin"],
        [("squareDB.jpeg", "Performing with a microphone",
          "Occasionally in front of people"),
         ("Miscellaneous.jpeg", "Red and gold textile detail", "")],
        "The violin came first and taught me pitch. The tabla taught me time, which "
        "turned out to be much harder.\n\n"
        "## What each one is for\n\n"
        "- **Violin** — the one where intonation is entirely your problem\n"
        "- **Sitar** — long strings, sympathetic resonance, and a learning curve "
        "measured in years\n"
        "- **Tabla** — counting in cycles of sixteen until it stops being counting\n"
        "- **Bansuri** — a piece of bamboo with holes, and by far the least forgiving\n\n"
        "I am not good at any of them in the way a professional is good. I am good "
        "enough that practising is a pleasure rather than a duty, which is the level "
        "worth reaching."
    ),
    (
        "2026-07-05-long-ride",
        "A hundred kilometres, flat",
        "The kind of ride where nothing happens and that is the point",
        "2026-07-05", "Ontario",
        ["cycling"], ["cycling", "endurance"],
        [(None, "Placeholder image", "")],
        "Out along the lake and back. Nothing to report, which is why it was good.\n\n"
        "There is a specific state that arrives somewhere after the second hour, when "
        "the effort stops being negotiable and becomes simply what is happening. I have "
        "never reached it any other way."
    ),
    (
        "2026-07-26-trail-morning",
        "Up before the trail dried",
        "Running somewhere that requires arriving first",
        "2026-07-26", None,
        ["trail-running", "mountains"], ["trail", "running"],
        [(None, "Placeholder image", "")],
        "Trail running sits in two places on this map on purpose. It is running, and "
        "it is also the reason for a fair number of the journeys.\n\n"
        "Roads are for training. Trails are for the part where you look up."
    ),
    (
        "2026-02-14-garden-in-february",
        "Nothing is growing yet",
        "February gardening, which is mostly waiting",
        "2026-02-14", "Toronto",
        ["gardening"], ["garden", "patience"],
        [(None, "Placeholder image", "")],
        "Seeds started indoors under a light, six weeks before anything can go out.\n\n"
        "Gardening is the only hobby I have where the feedback loop is measured in "
        "months. That is precisely its use. Everything else in my life rewards "
        "impatience. This does not."
    ),
    (
        "2026-01-10-on-starting-badly",
        "On starting things badly",
        "A defence of the rough first version",
        "2026-01-10", None,
        ["essays"], ["writing", "process"],
        [(None, "Placeholder image", "")],
        "Every paper I have finished started as something I would have been embarrassed "
        "to show anyone.\n\n"
        "The instinct to wait until it is good is really the instinct to avoid finding "
        "out whether it is good. Those feel identical from the inside, and only one of "
        "them ever produces anything.\n\n"
        "The version of Planetary Rhythms that got accepted has almost nothing in "
        "common with the first draft. Reviewer two was right, which took me four months "
        "to admit."
    ),
    (
        "2026-04-02-eight-invited-talks",
        "Eight invited talks",
        "What I learned by giving the same talk to different rooms",
        "2026-04-02", None,
        ["conferences", "teaching"], ["speaking", "talks"],
        [(None, "Placeholder image", "")],
        "Give a talk once and you find out whether the slides work. Give it eight times "
        "and you find out which idea is actually load-bearing.\n\n"
        "By the fifth version, two thirds of the original slides were gone. What "
        "survived was the resonance argument and one figure. Everything else was me "
        "reassuring myself that I had done enough work."
    ),
]

CATEGORY_BY_ID = {}


def shade(hex_color, factor):
    value = hex_color.lstrip("#")
    parts = [int(value[i:i + 2], 16) for i in (0, 2, 4)]
    if factor >= 0:
        parts = [round(p + (255 - p) * factor) for p in parts]
    else:
        parts = [round(p * (1 + factor)) for p in parts]
    return "#%02X%02X%02X" % tuple(parts)


def to_hsl(hex_color):
    r, g, b = [int(hex_color.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    high, low = max(r, g, b), min(r, g, b)
    light = (high + low) / 2
    if high == low:
        return 0.0, 0.0, light
    span = high - low
    sat = span / (2 - high - low) if light > 0.5 else span / (high + low)
    if high == r:
        hue = ((g - b) / span) % 6
    elif high == g:
        hue = (b - r) / span + 2
    else:
        hue = (r - g) / span + 4
    return hue * 60, sat, light


def from_hsl(hue, sat, light):
    hue = hue % 360
    chroma = (1 - abs(2 * light - 1)) * sat
    second = chroma * (1 - abs((hue / 60) % 2 - 1))
    base = light - chroma / 2
    table = [(chroma, second, 0), (second, chroma, 0), (0, chroma, second),
             (0, second, chroma), (second, 0, chroma), (chroma, 0, second)]
    r, g, b = table[int(hue // 60) % 6]
    return "#%02X%02X%02X" % tuple(round((v + base) * 255) for v in (r, g, b))


def child_color(parent_hex, index, count):
    """A colour that clearly belongs to the parent but is not identical to its
    siblings. Hue fans out about 46 degrees in total, so a whole branch still
    reads as one family, and lightness ramps across the siblings. Both spreads
    have to be generous, because the site lightens these into pastels for the
    orbs, and lightening compresses whatever difference it started with."""
    hue, sat, light = to_hsl(parent_hex)
    position = 0.0 if count < 2 else index / (count - 1) - 0.5
    hue += 46.0 * position
    light = min(0.78, light + 0.075 + 0.16 * position)
    sat = max(0.34, min(1.0, sat * 0.94))
    return from_hsl(hue, sat, light)


def assign_colors(categories):
    """Walk out from the roots, giving every category a colour derived from
    whichever category reaches it first."""
    by_id = {row[0]: list(row) for row in categories}
    roots = [row[0] for row in categories
             if not any(row[0] in other[4] for other in categories)]
    seen = set(roots)
    queue = list(roots)
    while queue:
        key = queue.pop(0)
        children = [c for c in by_id[key][4] if c in by_id]
        fresh = [c for c in children if c not in seen]
        for position, child in enumerate(children):
            if child in seen:
                continue
            seen.add(child)
            by_id[child][3] = child_color(by_id[key][3], position, len(children))
            queue.append(child)
    return [tuple(row) for row in by_id.values()]


def placeholder_svg(width, height, color, label, sublabel=""):
    dark, light = shade(color, -0.55), shade(color, 0.25)
    font = max(14, round(width / 24))
    small = max(9, round(font * 0.45))
    text = ""
    if label:
        text += (f'<text x="50%" y="{"47%" if sublabel else "52%"}" '
                 f'text-anchor="middle" font-family="Georgia, serif" '
                 f'font-size="{font}" fill="#fff" fill-opacity="0.9">{label}</text>')
    if sublabel:
        text += (f'<text x="50%" y="58%" text-anchor="middle" '
                 f'font-family="Helvetica, Arial, sans-serif" font-size="{small}" '
                 f'fill="#fff" fill-opacity="0.55" '
                 f'letter-spacing="2">{sublabel}</text>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" '
            f'height="{height}" viewBox="0 0 {width} {height}">'
            f'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
            f'<stop offset="0" stop-color="{light}"/>'
            f'<stop offset="0.55" stop-color="{color}"/>'
            f'<stop offset="1" stop-color="{dark}"/></linearGradient></defs>'
            f'<rect width="{width}" height="{height}" fill="url(#g)"/>'
            f'<circle cx="{round(width * 0.78)}" cy="{round(height * 0.26)}" '
            f'r="{round(height * 0.22)}" fill="#fff" fill-opacity="0.07"/>'
            f'<circle cx="{round(width * 0.18)}" cy="{round(height * 0.82)}" '
            f'r="{round(height * 0.3)}" fill="#000" fill-opacity="0.07"/>'
            f'{text}</svg>')


def placeholder_lqip(color):
    tiny = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3">'
            f'<rect width="4" height="3" fill="{shade(color, 0.2)}"/>'
            f'<rect width="4" height="1.6" fill="{shade(color, -0.35)}" '
            f'fill-opacity="0.55"/></svg>')
    return ("data:image/svg+xml;base64,"
            + base64.b64encode(tiny.encode()).decode("ascii"))


def write(path, text, force):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and not force:
        return False
    path.write_text(text, encoding="utf-8")
    return True


def main():
    global CATEGORIES, CATEGORY_BY_ID
    CATEGORIES = assign_colors(CATEGORIES)
    CATEGORY_BY_ID = {row[0]: row for row in CATEGORIES}
    force = "--force" in sys.argv
    files = 0

    files += write(CONTENT / "profile.json",
                   json.dumps(PROFILE, indent=2, ensure_ascii=False) + "\n", force)

    portrait = MEDIA / "profile" / "me.jpg"
    if force or not portrait.exists():
        media_pipeline.process(SOURCE / "MePhoto1.jpeg", MEDIA / "profile", "me")
        files += 1

    for (key, title, blurb, color, links, order) in CATEGORIES:
        # The colour only tints this script's placeholder pictures; the site
        # has no use for it, so it is not written into the category.
        record = {"id": key, "title": title, "blurb": blurb,
                  "links": links, "posts": [], "order": order,
                  "pinnedPosts": [], "pinnedLinks": [], "images": [], "createdAt": NOW, "updatedAt": NOW}
        files += write(CONTENT / "categories" / f"{key}.json",
                       json.dumps(record, indent=2, ensure_ascii=False) + "\n", force)

    for (key, title, subtitle, date, place, cats, tags, images, body) in POSTS:
        base = CATEGORY_BY_ID[cats[0]][3]
        folder = MEDIA / "posts" / key
        media = []
        for n, (source, alt, caption) in enumerate(images, start=1):
            name = f"{n:02d}"
            if source:
                if force or not (folder / f"{name}.jpg").exists():
                    info = media_pipeline.process(SOURCE / source, folder, name)
                    files += 1
                else:
                    info = media_pipeline.process(SOURCE / source, folder, name)
                media.append({
                    "src": f"/media/posts/{key}/{name}.jpg",
                    "thumb": f"/media/posts/{key}/{name}.thumb.jpg",
                    "w": info["width"], "h": info["height"], "lqip": info["lqip"],
                    "alt": alt, "caption": caption,
                })
            else:
                tone = shade(base, -0.05 + 0.1 * (n - 1))
                files += write(folder / f"{name}.svg",
                               placeholder_svg(1600, 1067, tone, title,
                                               "PLACEHOLDER — ADD A PHOTO"), force)
                files += write(folder / f"{name}.thumb.svg",
                               placeholder_svg(400, 267, tone, "", ""), force)
                media.append({
                    "src": f"/media/posts/{key}/{name}.svg",
                    "thumb": f"/media/posts/{key}/{name}.thumb.svg",
                    "w": 1600, "h": 1067, "lqip": placeholder_lqip(tone),
                    "alt": alt, "caption": caption,
                })

        record = {"id": key, "title": title, "subtitle": subtitle, "date": date,
                  "place": place, "categories": cats, "tags": tags, "body": body,
                  "media": media, "order": 0, "createdAt": NOW, "updatedAt": NOW}
        files += write(CONTENT / "posts" / f"{key}.json",
                       json.dumps(record, indent=2, ensure_ascii=False) + "\n", force)

    print(f"Seed complete: {files} files written."
          f"{'' if force else '  (Existing files kept; use --force to replace.)'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
