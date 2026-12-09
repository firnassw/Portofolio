<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/assets/logo/logo-wahid-white.svg">
    <img alt="Wahid Firnas WF monogram" src="public/assets/logo/logo-wahid.svg" width="72">
  </picture>

  <h1>Wahid Firnas Portfolio</h1>

  <p>Personal portfolio of Wahid Firnas, an Information Systems student in Yogyakarta focused on UI/UX, web development, and business analysis.</p>

  <p>
    <a href="https://wahid-firnas.my.id"><img src="https://img.shields.io/badge/Live_Site-wahid--firnas.my.id-00684a?style=flat-square" alt="Live Site"></a>
    <img src="https://img.shields.io/badge/Astro-5-ff9ec4?style=flat-square&logo=astro&logoColor=1d2b25" alt="Astro 5">
    <img src="https://img.shields.io/badge/TypeScript-5-1d2b25?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5">
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-00684a?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
    <img src="https://img.shields.io/badge/CMS-Decap_CMS-8f7a55?style=flat-square" alt="Decap CMS">
    <img src="https://img.shields.io/badge/Hosting-Netlify-00684a?style=flat-square&logo=netlify&logoColor=white" alt="Netlify">
  </p>

  <p>
    <a href="https://wahid-firnas.my.id">Live Site</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#local-setup">Setup</a> ·
    <a href="#online-cms-admin">Online CMS</a> ·
    <a href="#design-tokens">Design Tokens</a>
  </p>
</div>

## Architecture

Projects and certificates are stored as typed Markdown collections (`src/content/projects` and `src/content/certificates`) validated by Zod schemas in `src/content.config.ts`. Astro builds every route into pure static HTML, CSS, and minified TypeScript/WebGL2 bundles inside `dist/` automatically whenever changes are pushed to `master` — or published directly from the hosted `/admin` Decap CMS UI.

```mermaid
flowchart LR
  A["Decap CMS (/admin) or VS Code"] --> B["src/content/ (Markdown + YAML)"]
  B --> C["GitHub (master)"]
  C --> D["Netlify Auto-Build (npm run build)"]
  D --> E["Live Static Site"]
```

## Highlights

| Area | Details |
|---|---|
| WebGL & Canvas | Ink/fluid pointer displacement in Hero (`HeroLiquid`), ambient particle portrait on `/about`, raymarched ASCII SDF hands (`FooterCodeHands`), and fluid shader typography (`FooterFluidField`). |
| Motion & Theme | Damped inertial wheel scrolling, scroll-driven Figma-style typographic manifesto, animated SVG process path, draggable values deck, physics toolbox, and View Transitions API light/dark switching. |
| Modular TypeScript | All interactive systems cleanly split into typed modules under `src/scripts/` and automatically minified by Vite/Astro. |
| Online Git CMS | Hosted Decap CMS at `/admin` powered by Netlify Identity & Git Gateway — add/edit projects or upload media from any browser without running a local server. |
| Static SEO & Security | Auto-generated `sitemap.xml` and `llms.txt`, JSON-LD (`Person` and `WebSite`), strict CSP headers, and 1-year immutable asset caching in `netlify.toml`. |

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Astro 5 (Static Output, Content Collections) |
| Language | TypeScript 5 (Strict) |
| Styling | Tailwind CSS v4 + CSS Custom Properties |
| Graphics | WebGL2 Custom Shaders & Canvas 2D |
| CMS | Decap CMS (`/admin`, Git Gateway + Local Backend) |
| Typography | Bricolage Grotesque, JetBrains Mono |
| Deployment | Netlify CI/CD (`npm run build` -> `dist/`) |

## Design Tokens

Core palette tokens are registered in Tailwind `@theme` (`src/styles/global.css`) and CSS custom properties (`src/styles/portfolio.css`):

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#faf5ec` | `#131d19` | Page surface |
| `--ink` | `#1d2b25` | `#faf5ec` | Primary text (and dark surface `--surface-dark`) |
| `--brand` / `--brand-text` | `#00684a` | `#34c797` | Primary brand accent and active text |
| `--hot` | `#ff9ec4` | `#ff9ec4` | Highlight accent (`#9e2e61` light-mode accessible text) |
| `--moss` | `#8f7a55` | `#8f7a55` | Secondary warm bronze accent (`#6e5c3e` / `#d1be9c` text) |

For brand monogram rules and SVG/favicon variants, see [docs/brand/panduan-logo.md](docs/brand/panduan-logo.md).

## Routes & Structure

```text
├── src/
│   ├── components/   # Astro components (Header, NavDrawer, Footer, Outro, LegalPage)
│   ├── content/      # Markdown collections for projects/ and certificates/
│   ├── layouts/      # BaseLayout with SEO meta, JSON-LD, loader, and theme bootstrap
│   ├── lib/          # Content collection query & sorting helpers
│   ├── pages/        # Static routes + dynamic sitemap.xml.ts & llms.txt.ts
│   ├── scripts/      # Modular TypeScript (WebGL shaders, scroll choreography, smooth scroll)
│   └── styles/       # Tailwind v4 entry (global.css) + design system (portfolio.css)
├── public/
│   ├── admin/        # Hosted Decap CMS (index.html + config.yml)
│   ├── assets/       # Fonts, logos, portrait, synchronous theme.js & loader.js
│   └── storage/      # Uploaded project and certificate media
├── docs/brand/       # WF monogram sources and brand guide
├── astro.config.mjs  # Astro configuration (static output, Tailwind v4 Vite plugin)
└── netlify.toml      # Build command, CSP headers, /admin override, redirects & caching
```

## Local Setup

Requires Node.js 20+ (tested on Node 26).

```powershell
npm install
npm run dev
```

Available scripts:

- `npm run dev` — Start Astro dev server at `http://localhost:4321`
- `npm run cms` — Start local Decap CMS proxy server so `http://localhost:4321/admin/` saves directly to `src/content/` without GitHub login
- `npm run check` — Run `astro check` + TypeScript validation
- `npm run build` — Build production static bundle to `dist/`
- `npm run preview` — Preview built `dist/` bundle locally

## Online CMS (`/admin`)

The `/admin` Decap CMS panel works online once connected on Netlify:

1. In your Netlify site dashboard, open **Site configuration -> Identity** and click **Enable Identity**.
2. Set **Registration preferences** to **Invite only**, then under **Services -> Git Gateway**, click **Enable Git Gateway**.
3. Go to the **Identity** tab, invite your own email (`firnaswahid@gmail.com`), accept the invitation link, and log in at `https://wahid-firnas.my.id/admin/`.

> **Note:** The previous Laravel + SQLite CMS version is preserved on the `backup/laravel-cms` Git branch.
