"""Generates every SVG in docs/github-profile/assets in the portfolio's visual language.

Run from the repo root:
    python docs/github-profile/build/build.py

Needs Python with fontTools and Node.js (used to read the site's .woff2 fonts).
Fonts are cut down to the characters actually used and embedded as WOFF, so the
SVGs render with Bricolage Grotesque and JetBrains Mono inside GitHub's <img> tags.
"""
import base64
import io
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape, unescape

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))  # local brotli.py shim

from fontTools import subset  # noqa: E402
from fontTools.ttLib import TTFont  # noqa: E402
from fontTools.varLib import instancer  # noqa: E402

PROFILE = HERE.parent
ROOT = PROFILE.parent.parent
OUT = PROFILE / "assets"
SITE = "https://wahid-firnas.my.id"

# ---------------------------------------------------------------- palette (site tokens, dark theme)
BG = "#08121e"
PANEL = "#0d1b2a"
PANEL2 = "#13263b"
PAPER = "#f6f9fc"
MUTE = "#9fb5cc"
GREY = "#738ba3"
INDIGO = "#1f72a5"
SKY = "#6ec4f7"
PINK = "#eb6eff"
PINK_TEXT = "#f094ff"
MOSS = "#515d1c"
MOSS_TEXT = "#b2c95e"
LINE = "#1c3047"

SANS = '"Bricolage Grotesque", "Helvetica Neue", Arial, sans-serif'
MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace'

# ---------------------------------------------------------------- fonts
CHARS = "".join(chr(c) for c in range(32, 127)) + "’‘“”—–·→↗×…●"
FONT_SPECS = {
    # key: (family, css weight, file, axis pins)
    "b800": ("Bricolage Grotesque", 800, "bricolage.woff2", {"wght": 800, "opsz": 96, "wdth": 100}),
    "b700": ("Bricolage Grotesque", 700, "bricolage.woff2", {"wght": 700, "opsz": 24, "wdth": 100}),
    "b500": ("Bricolage Grotesque", 500, "bricolage.woff2", {"wght": 500, "opsz": 36, "wdth": 100}),
    "b400": ("Bricolage Grotesque", 400, "bricolage.woff2", {"wght": 400, "opsz": 20, "wdth": 100}),
    "m400": ("JetBrains Mono", 400, "jbmono.woff2", {"wght": 400}),
}
_static = {}


def _load(key):
    if key in _static:
        return
    family, weight, file, pins = FONT_SPECS[key]
    font = TTFont(ROOT / "public" / "assets" / file)
    if "fvar" in font:
        for axis in font["fvar"].axes:
            pins.setdefault(axis.axisTag, axis.defaultValue)
        font = instancer.instantiateVariableFont(font, pins)
    font.flavor = None  # keep it as plain TTF in memory; only the embedded copies become WOFF
    _static[key] = font


def _save(font):
    buf = io.BytesIO()
    font.save(buf)
    return buf.getvalue()


def _face(key, chars):
    """@font-face for one weight, cut down to `chars`."""
    _load(key)
    family, weight = FONT_SPECS[key][:2]
    cut = TTFont(io.BytesIO(_save(_static[key])))
    opts = subset.Options()
    opts.layout_features = ["kern", "liga", "calt"]
    opts.hinting = False
    opts.name_IDs = []
    sub = subset.Subsetter(opts)
    sub.populate(text=chars)
    sub.subset(cut)
    cut.flavor = "woff"
    b64 = base64.b64encode(_save(cut)).decode()
    return f'@font-face{{font-family:"{family}";font-weight:{weight};src:url(data:font/woff;base64,{b64}) format("woff")}}'


def fonts_css(keys, svg_text):
    """Embed only the glyphs this SVG's text uses (plus upper/lower case of them, for safety)."""
    plain = unescape(re.sub(r"<[^>]+>", " ", svg_text))
    chars = "".join(sorted(set(plain + plain.upper() + plain.lower() + " ")))
    chars = "".join(c for c in chars if c in CHARS or ord(c) >= 32)
    return "".join(_face(k, chars) for k in keys)


def measure(text, key, size, ls=0.0):
    _load(key)
    font = _static[key]
    cmap, hmtx, upm = font.getBestCmap(), font["hmtx"], font["head"].unitsPerEm
    width = 0
    for ch in text:
        g = cmap.get(ord(ch))
        width += (hmtx[g][0] if g else upm * 0.6) / upm * size
    return width + ls * size * len(text)


def wrap(text, key, size, max_w, ls=0.0):
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if cur and measure(trial, key, size, ls) > max_w:
            lines.append(cur)
            cur = word
        else:
            cur = trial
    if cur:
        lines.append(cur)
    return lines


# ---------------------------------------------------------------- svg helpers
def t(x, y, s, key, size, fill, ls=0.0, anchor=None, raw=False):
    family = MONO if key.startswith("m") else SANS
    weight = FONT_SPECS[key][1]
    a = f' text-anchor="{anchor}"' if anchor else ""
    body = s if raw else escape(s)
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family=\'{family}\' font-weight="{weight}" '
            f'font-size="{size}" letter-spacing="{ls}em" fill="{fill}"{a}>{body}</text>')


def eyebrow(x, y, label):
    """The site's `// LABEL` eyebrow: pink slashes, muted mono caps."""
    return t(x, y, f'<tspan fill="{PINK}">//</tspan> {escape(label.upper())}', "m400", 14, MUTE, .06, raw=True)


PILL = {  # variant: (fill, stroke, text)
    "plain": ("none", "#3a5068", PAPER),
    "brand": (INDIGO, INDIGO, PAPER),
    "hot": (PINK, PINK, BG),
    "moss": (MOSS, MOSS, PAPER),
    "outline": ("none", PINK, PINK_TEXT),
}
PILL_CYCLE = ["plain", "brand", "plain", "hot", "plain", "outline", "plain", "moss"]


def pill(x, y, label, variant, size=13, h=32):
    fill, stroke, color = PILL[variant]
    w = measure(label, "m400", size, .04) + 30
    svg = (f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h}" rx="{h / 2}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>'
           + t(x + w / 2, y + h / 2 + size * 0.36, label, "m400", size, color, .04, anchor="middle"))
    return svg, w


def pills_flow(x, y, labels, max_w, start=0, gap=10, h=32, max_rows=99):
    out, cx, cy, rows = [], x, y, 1
    for i, label in enumerate(labels):
        variant = PILL_CYCLE[(start + i) % len(PILL_CYCLE)]
        w = measure(label, "m400", 13, .04) + 30
        if cx > x and cx + w > x + max_w:
            rows += 1
            if rows > max_rows:
                break
            cx, cy = x, cy + h + gap
        svg, w = pill(cx, cy, label, variant, h=h)
        out.append(svg)
        cx += w + gap
    return "".join(out), cy + h


def svg_doc(w, h, title, body, font_keys):
    fonts = fonts_css(font_keys, body)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{escape(title)}">'
            f'<title>{escape(title)}</title><style>{fonts}</style>'
            f'<defs><clipPath id="c"><rect width="{w}" height="{h}" rx="28"/></clipPath></defs>'
            f'<g clip-path="url(#c)"><rect width="{w}" height="{h}" fill="{BG}"/>{body}</g></svg>')


def ribbon(d, color=INDIGO, opacity=.55, width=2):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" opacity="{opacity}"/>'


def underline_mark(x, y, w, color=PINK, stroke=6):
    """Hand-drawn underline, the same curve as the site's hero mark, stretched to width w."""
    s = w / 300
    return (f'<path d="M{x + 4 * s:.1f} {y:.1f} C {x + 70 * s:.1f} {y - 6:.1f} {x + 120 * s:.1f} {y + 7:.1f} {x + 180 * s:.1f} {y + 7:.1f} '
            f'S {x + 265 * s:.1f} {y - 4:.1f} {x + 296 * s:.1f} {y:.1f}" fill="none" stroke="{color}" stroke-width="{stroke}" stroke-linecap="round"/>')


def write(name, svg):
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(svg, encoding="utf-8")
    print(f"assets/{name}: {len(svg.encode()) / 1024:.0f} KB")


# ---------------------------------------------------------------- content
ABOUT = (
    "An Information Systems student interested in the intersection of technology, design, and business. "
    "I enjoy turning ideas into useful digital solutions: designing interfaces, building web applications, "
    "analyzing systems, and exploring how technology can solve real-world problems."
)
EXPLORING = ["UI/UX Design", "Front-End Development", "System & Business Analysis", "AI & Digital Products", "Product Thinking"]

PROJECTS = [
    ("sigap", "Sigap", 2026, "UI design · Full-stack build",
     "Real-time BMKG earthquake monitoring with a seismic impact simulator and a context-aware AI assistant that degrades gracefully.",
     ["Next.js", "React", "PostgreSQL", "Three.js"]),
    ("stayo", "Stayo", 2026, "UI/UX design · Full-stack · Payments",
     "Direct booking and operations for a 7-room guesthouse in Yogyakarta: live availability, Midtrans payments, and a dashboard for every role.",
     ["Next.js", "TypeScript", "Turso", "Midtrans"]),
    ("scc", "SCC", 2026, "UI design · Full-stack build",
     "A mobile-first academic dashboard that puts schedules, deadlines, course materials, and LMS attendance in one conflict-free place.",
     ["React", "TypeScript", "Supabase"]),
    ("lintasa", "Lintasa", 2026, "UI design · Frontend · Motion",
     "Interactive showcase for a healthcare app built on upfront price transparency: compare clinic costs side by side before you book.",
     ["Vite", "JavaScript", "GSAP", "Lenis"]),
    ("asisten-praktikum", "Asisten Praktikum", 2026, "Full-stack · Algorithm design",
     "Step-by-step IPv4 subnetting, FLSM/VLSM, and Cisco DHCP solver for networking lab students. Pure bitwise math, no AI guesswork.",
     ["React", "FastAPI", "Python"]),
]

TOOLBOX = [
    ("Web development & database", ["HTML5", "CSS3", "JavaScript", "Bootstrap", "PHP", "Laravel", "MySQL", "SQL"]),
    ("Tools, version control & UI/UX", ["Figma", "Git", "GitHub", "VS Code", "Postman"]),
    ("Data, automation & API", ["REST API", "Power BI", "Power Automate", "Power Apps", "Microsoft Excel"]),
]

HEADERS = {
    "projects": ("Selected highlights", "Featured projects.", "05 PROJECTS · 2026"),
    "activity": ("Commits, languages, streaks", "GitHub activity.", "@FIRNASSW"),
    "connect": ("Let’s talk", "Say hello.", "YOGYAKARTA, INDONESIA"),
}


# ---------------------------------------------------------------- cards
def about_card():
    W, pad, col = 1280, 64, 700
    out = [ribbon("M-40 600 C 300 640 520 470 700 500 C 880 530 900 640 1320 560", INDIGO, .45)]
    y = 104
    out.append(eyebrow(pad, y, "About me"))
    y += 86
    out.append(t(pad, y, "Hi, I’m Wahid.", "b800", 84, PAPER, -.04))
    y += 54
    for line in wrap(ABOUT, "b400", 23, col):
        out.append(t(pad, y, line, "b400", 23, MUTE))
        y += 35
    y += 30
    out.append(t(pad, y, "CURRENTLY EXPLORING", "m400", 13, GREY, .08))
    y += 18
    pills, y = pills_flow(pad, y, EXPLORING, col, start=1)
    out.append(pills)
    y += 62
    quote = "Still learning. Still building. Still figuring things out."
    out.append(t(pad, y, quote, "b700", 28, PAPER, -.01))
    out.append(underline_mark(pad, y + 18, measure(quote, "b700", 28, -.01)))
    H = y + 70

    # Figma-style inspect panel, like the "About me" section on the site
    px, py, pw = 884, 64, 332
    rows = [
        ("group", "Typography"), ("Font", "Bricolage"), ("Size", "84"), ("Weight", "800"), ("Tracking", "-4.0%"),
        ("group", "Color"), ("Accent", "#EB6EFF"),
        ("group", "Details"), ("Underline", "On"), ("Based in", "Yogyakarta"), ("Status", "Still building"),
    ]
    ph = 64 + sum(40 if k == "group" else 34 for k, _ in rows) + 8
    out.append(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="18" fill="{PANEL}" stroke="{LINE}" stroke-width="1.5"/>')
    out.append(f'<rect x="{px + 22}" y="{py + 22}" width="22" height="22" rx="5" fill="{PINK}"/>')
    out.append(t(px + 33, py + 38, "T", "m400", 13, BG, anchor="middle"))
    out.append(t(px + 56, py + 38, "About Me", "m400", 14, PAPER, .02))
    out.append(f'<line x1="{px}" y1="{py + 64}" x2="{px + pw}" y2="{py + 64}" stroke="{LINE}" stroke-width="1.5"/>')
    ry = py + 64
    for k, v in rows:
        if k == "group":
            ry += 40
            out.append(t(px + 22, ry - 12, v.upper(), "m400", 12, GREY, .08))
            continue
        ry += 34
        out.append(t(px + 22, ry - 12, k, "m400", 13, MUTE, .02))
        vx = px + pw - 22
        if k == "Accent":
            out.append(f'<circle cx="{vx - measure(v, "m400", 13, .02) - 14:.1f}" cy="{ry - 17}" r="7" fill="{PINK}"/>')
        if k == "Status":
            out.append(f'<circle cx="{vx - measure(v, "m400", 13, .02) - 14:.1f}" cy="{ry - 17}" r="5" fill="{MOSS_TEXT}"/>')
        out.append(t(vx, ry - 12, v, "m400", 13, PAPER, .02, anchor="end"))
    H = max(H, py + ph + 64)

    alt = f"About me. Hi, I’m Wahid. {ABOUT} Currently exploring: {', '.join(EXPLORING)}. {quote}"
    write("about.svg", svg_doc(W, H, alt, "".join(out), ["b800", "b700", "b400", "m400"]))


PROJECT_RIBBONS = [
    "M-20 360 C 160 400 300 260 420 290 C 540 320 560 420 680 380",
    "M680 120 C 520 90 440 220 520 300 C 600 380 460 440 300 430",
    "M-20 200 C 140 160 220 300 360 320 C 500 340 560 250 680 280",
    "M420 -20 C 380 120 520 160 600 240 C 680 320 560 420 640 470",
    "M-20 300 C 120 260 240 380 380 360 C 520 340 520 240 680 250",
]
ACCENTS = [INDIGO, PINK, MOSS_TEXT, INDIGO, PINK]


def project_card(i, slug, title, year, services, desc, tools):
    W, H, pad = 640, 440, 44
    inner = W - 2 * pad
    out = [ribbon(PROJECT_RIBBONS[i], ACCENTS[i], .4)]
    out.append(t(pad, 62, f"{i + 1:02d} / {len(PROJECTS):02d}", "m400", 13, MUTE, .08))
    out.append(t(W - pad, 62, str(year), "m400", 13, MUTE, .08, anchor="end"))
    size = 64
    while measure(title, "b800", size, -.035) > inner and size > 36:
        size -= 2
    out.append(t(pad, 140, title, "b800", size, PAPER, -.035))
    out.append(t(pad, 180, services.upper(), "m400", 12, PINK_TEXT, .08))
    y = 226
    for line in wrap(desc, "b400", 20, inner)[:4]:
        out.append(t(pad, y, line, "b400", 20, MUTE))
        y += 30
    pills, _ = pills_flow(pad, H - pad - 32, tools, inner - 80, start=i, max_rows=1)
    out.append(pills)
    cx, cy = W - pad - 26, H - pad - 16
    out.append(f'<circle cx="{cx}" cy="{cy}" r="26" fill="{INDIGO}"/>')
    out.append(t(cx, cy + 7, "↗", "b700", 22, PAPER, anchor="middle"))
    alt = f"{title} ({year}). {services}. {desc} Built with {', '.join(tools)}. Opens the case study."
    write(f"project-{slug}.svg", svg_doc(W, H, alt, "".join(out), ["b800", "b700", "b400", "m400"]))


def all_projects_card():
    W, H, pad = 640, 440, 44
    out = [f'<rect width="{W}" height="{H}" fill="{INDIGO}"/>',
           ribbon("M-20 380 C 160 420 300 280 430 300 C 560 320 560 420 680 400", PAPER, .35)]
    out.append(t(pad, 62, "THE FULL CATALOG", "m400", 13, PAPER, .08))
    out.append(t(pad, 200, "All", "b800", 96, PAPER, -.04))
    out.append(t(pad, 290, "projects.", "b800", 96, PAPER, -.04))
    out.append(t(pad, H - pad - 10, "WAHID-FIRNAS.MY.ID/WORK", "m400", 13, PAPER, .08))
    cx, cy = W - pad - 44, H - pad - 34
    out.append(f'<circle cx="{cx}" cy="{cy}" r="44" fill="{PINK}"/>')
    out.append(t(cx, cy + 12, "→", "b700", 36, BG, anchor="middle"))
    write("project-all.svg", svg_doc(W, H, "All projects. View the full catalog on wahid-firnas.my.id/work.",
                                     "".join(out), ["b800", "b700", "m400"]))


def toolbox_card():
    W, pad, gap = 1280, 64, 48
    col = (W - 2 * pad - 2 * gap) / 3
    out = [ribbon("M-40 120 C 240 60 420 200 640 170 C 860 140 1000 40 1320 90", INDIGO, .45)]
    out.append(eyebrow(pad, 104, "Toolbox"))
    out.append(t(pad, 186, "What I build with.", "b800", 72, PAPER, -.04))
    bottom, start = 0, 0
    for j, (label, items) in enumerate(TOOLBOX):
        x = pad + j * (col + gap)
        out.append(f'<line x1="{x:.1f}" y1="236" x2="{x + col:.1f}" y2="236" stroke="{LINE}" stroke-width="1.5"/>')
        out.append(t(x, 270, label.upper(), "m400", 12, GREY, .08))
        pills, y = pills_flow(x, 292, items, col, start=start)
        start += len(items)
        out.append(pills)
        bottom = max(bottom, y)
    H = bottom + 64
    alt = "What I build with. " + " ".join(f"{label}: {', '.join(items)}." for label, items in TOOLBOX)
    write("toolbox.svg", svg_doc(W, H, alt, "".join(out), ["b800", "m400"]))


def header(name, label, heading, note):
    W, H, pad = 1280, 210, 64
    out = [ribbon("M700 240 C 820 150 900 60 1040 80 C 1180 100 1200 180 1320 140", INDIGO, .45)]
    out.append(eyebrow(pad, 86, label))
    out.append(t(pad, 160, heading, "b800", 72, PAPER, -.04))
    out.append(t(W - pad, 86, note, "m400", 13, MUTE, .08, anchor="end"))
    write(f"header-{name}.svg", svg_doc(W, H, f"{label}. {heading}", "".join(out), ["b800", "m400"]))


# ---------------------------------------------------------------- banner + footer (hand-tuned templates)
def from_template(name, keys, extra):
    tpl = (PROFILE / f"{name}.template.svg").read_text(encoding="utf-8")
    for k, v in extra.items():
        tpl = tpl.replace("{{" + k + "}}", v)
    tpl = tpl.replace("{{FONTS}}", fonts_css(keys, tpl.split("</style>", 1)[1]))
    write(f"{name}.svg", tpl)


def main():
    logo_svg = (ROOT / "public" / "assets" / "logo" / "logo-wahid.svg").read_text(encoding="utf-8")
    logo = "".join(re.findall(r"<path[^>]*/>", logo_svg))
    from_template("banner", ["b800", "b500", "b400", "m400"], {"LOGO": logo})
    # Footer marquee: the track slides by one "Let’s talk ✦ " unit (514.18px at 112px Bricolage 800), then loops.
    unit = 'Let’s talk <tspan class="star">✦</tspan> '
    from_template("footer", ["b800", "b700", "b400"], {"MARQUEE": unit * 6, "UNIT": "514.18"})

    about_card()
    for name, (label, heading, note) in HEADERS.items():
        header(name, label, heading, note)
    for i, p in enumerate(PROJECTS):
        project_card(i, *p)
    all_projects_card()
    toolbox_card()


if __name__ == "__main__":
    main()
