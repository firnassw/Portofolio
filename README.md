<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/assets/logo/logo-wahid-white.svg">
    <img alt="Wahid Firnas WF monogram" src="public/assets/logo/logo-wahid.svg" width="72">
  </picture>

  <h1>Wahid Firnas Portfolio</h1>

  <p>Personal portfolio and local Laravel CMS for Wahid Firnas, an Information Systems student in Yogyakarta focused on UI/UX, web development, and business analysis.</p>

  <p>
    <a href="https://wahid-firnas.my.id"><img src="https://img.shields.io/badge/Live_Site-wahid--firnas.my.id-00684a?style=flat-square" alt="Live Site"></a>
    <img src="https://img.shields.io/badge/Laravel-13-ff9ec4?style=flat-square" alt="Laravel 13">
    <img src="https://img.shields.io/badge/PHP-8.3+-1d2b25?style=flat-square" alt="PHP 8.3+">
    <img src="https://img.shields.io/badge/Database-SQLite-1d2b25?style=flat-square" alt="SQLite">
    <img src="https://img.shields.io/badge/Hosting-Netlify-00684a?style=flat-square" alt="Netlify">
    <img src="https://img.shields.io/badge/License-MIT-8f7a55?style=flat-square" alt="MIT License">
  </p>

  <p>
    <a href="https://wahid-firnas.my.id">Live Site</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#local-setup">Setup</a> ·
    <a href="#publishing-to-netlify">Publishing</a> ·
    <a href="#design-tokens">Design Tokens</a>
  </p>
</div>

## Architecture

Content is authored locally through the authenticated `/admin` panel backed by SQLite, while production is served as static files on Netlify. Running `php artisan portfolio:export` renders every public Blade route, copies uploaded media from `storage/app/public/`, and writes `sitemap.xml`, `robots.txt`, `llms.txt`, and `404.html` into `dist/`. Because Netlify publishes only `dist/`, the admin interface and database never leave the local machine.

```mermaid
flowchart LR
  A["Admin CMS (/admin)"] --> B["SQLite + storage/"]
  B --> C["php artisan portfolio:export"]
  C --> D["dist/ static bundle"]
  D --> E["GitHub -> Netlify"]
```

## Highlights

| Area | Details |
|---|---|
| WebGL & Canvas | Ink/fluid pointer displacement in the Hero section, ambient particle portrait on `/about`, raymarched ASCII SDF hands and fluid shader typography in the footer. |
| Motion & Theme | Damped inertial wheel scrolling, scroll-driven Figma-style typographic manifesto, animated SVG process path, horizontal stacked project cards, and View Transitions API light/dark switching. |
| Admin CMS | Authenticated CRUD for portfolio projects and certificates at `/admin`, with GD-based WebP image conversion and resizing on upload. |
| Static Export & SEO | Single-command export to `dist/` generating all public routes, project case studies, JSON-LD (`Person` and `WebSite`), Open Graph tags, `sitemap.xml`, `robots.txt`, and `llms.txt`. |
| Security & Caching | Strict Content Security Policy (`script-src 'self'` via external `theme.js` and `loader.js`), 1-year immutable cache headers for `/assets/*` and `/storage/*`, and 301 legacy redirects in `netlify.toml`. |

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Laravel 13, PHP 8.3+ |
| Database | SQLite |
| Frontend | Vanilla JavaScript, CSS Custom Properties, WebGL / Canvas 2D |
| Typography | Bricolage Grotesque, JetBrains Mono |
| Deployment | Netlify static publish from `dist/` |

## Design Tokens

Core theme variables are defined in `public/assets/style.css`:

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#faf5ec` | `#131d19` | Page surface |
| `--ink` | `#1d2b25` | `#faf5ec` | Primary text (and dark surface `--surface-dark`) |
| `--brand` / `--brand-text` | `#00684a` | `#34c797` | Primary brand accent and active text |
| `--hot` | `#ff9ec4` | `#ff9ec4` | Highlight accent (`#9e2e61` light-mode accessible text) |
| `--moss` | `#8f7a55` | `#8f7a55` | Secondary warm bronze accent (`#6e5c3e` / `#d1be9c` text) |

For brand monogram rules, clear space, and SVG/favicon variants, see [docs/brand/panduan-logo.md](docs/brand/panduan-logo.md).

## Routes & Structure

| Route | Purpose | Exported |
|---|---|---|
| `/` | Home page, featured work, process, and manifesto | Yes |
| `/work` | All projects with year filters | Yes |
| `/project/{slug}` | Project case study detail pages | Yes |
| `/about` | Background, particle portrait, and certificates | Yes |
| `/contact` | Email, social links, and client-side draft form | Yes |
| `/imprint`, `/privacy`, `/terms` | Legal notices (301 redirects from `/impressum`, `/datenschutz`, `/agb`) | Yes |
| `/sitemap.xml` | Generated XML sitemap | Yes |
| `/admin` | Protected CMS login and CRUD for projects and certificates | Local only |

```text
├── app/              # Controllers, models, ImageOptimizer service, portfolio:export command
├── database/         # Migrations, seeders, and local SQLite file (gitignored)
├── dist/             # Generated static build published by Netlify
├── docs/brand/       # WF monogram sources, favicons, webmanifest, and brand guide
├── public/assets/    # Production CSS, JS, fonts, and brand SVGs
├── resources/views/  # Blade layouts, public pages, and admin views
├── routes/           # Public and protected admin routes
├── storage/          # Uploaded project and certificate media
└── netlify.toml      # Build publish directory, CSP/cache headers, and redirects
```

## Local Setup

Requires PHP 8.3+ (with `pdo_sqlite` and `gd` WebP support) and Composer.

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

Before running `php artisan migrate --seed`, update `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` so the seeder creates your admin user.

Once the server is running, open `http://127.0.0.1:8000` for the public site and `http://127.0.0.1:8000/admin` for the CMS.

## Publishing to Netlify

1. Edit or add projects and certificates locally at `http://127.0.0.1:8000/admin`.
2. Regenerate the static bundle into `dist/` (uses `SITE_URL` from `.env`, defaulting to `https://wahid-firnas.my.id`; pass `--url=...` to override):
   ```powershell
   php artisan portfolio:export
   ```
3. Commit and push to GitHub so Netlify deploys the updated `dist/` directory:
   ```powershell
   git add -A
   git commit -m "Update portfolio"
   git push origin master
   ```

<details>
<summary>Optional: Deploying to a PHP server</summary>

1. Set `APP_ENV=production`, `APP_DEBUG=false`, and your live `APP_URL` in `.env`.
2. Ensure PHP's `gd` extension (with WebP support) is enabled so uploaded images in `/admin` convert and resize automatically.
3. Run `php artisan storage:link` and `php artisan config:cache`.

</details>

## Contact & License

- Website: https://wahid-firnas.my.id
- GitHub: https://github.com/firnassw
- LinkedIn: https://www.linkedin.com/in/wahid-firnas/
- Instagram: https://www.instagram.com/firnassw/
- Email: firnaswahid@gmail.com

Released under the MIT License.
