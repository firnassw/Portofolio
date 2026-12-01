
# Wahid Firnas — Portfolio & CMS

Personal portfolio website and content management system for **Wahid Firnas** ([wahid-firnas.netlify.app](https://wahid-firnas.netlify.app)), built with **Laravel 13**, vanilla JavaScript, WebGL/Canvas shaders, and SQLite.

## Features

- **Interactive WebGL & Canvas**: Ink/fluid pointer displacement in the Hero section, ambient particle portrait in `/about`, raymarched ASCII SDF hands and fluid shader typography in the footer.
- **Scroll-Driven Storytelling**: Live Figma-style typographic inspection manifesto (`.decide`), animated SVG process journey (`.process`), horizontal stacked cards, and seamless looping ribbons.
- **Light & Dark Theme**: Mindly-inspired Soft Indigo (`#1F72A5`), Moss Green (`#515D1C`), and Ultra Pink (`#EB6EFF`) palette with View Transitions API theme switching.
- **Admin CMS (`/admin`)**: Authenticated CRUD management for portfolio projects, mockups, gallery screenshots, and certificates backed by SQLite.
- **Brand Identity & PWA Kit**: Custom `WF` SVG mark (`docs/brand/`), full favicon set, `apple-touch-icon`, and `site.webmanifest`.

## Project Structure

```text
├── app/                # Laravel controllers, models, and providers
├── bootstrap/          # Application bootstrap files
├── config/             # Framework and service configuration
├── database/           # SQLite database, migrations, and seeders
├── docs/
│   └── brand/          # Logo source files, favicons, and brand guide
├── public/
│   ├── assets/         # Production CSS, JS, fonts, and brand SVGs
│   └── storage -> ...  # Symlink to storage/app/public
├── resources/views/    # Blade layouts, public pages, and admin views
├── routes/             # Web routes (public portfolio & admin CMS)
├── storage/            # Uploaded project/certificate media & logs
└── tests/              # Automated test suite
```

See [docs/brand/panduan-logo.md](docs/brand/panduan-logo.md) for logo usage and color guidelines.

## Local Setup

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```

Then visit `http://127.0.0.1:8000` in your browser.

## Publishing Updates to Netlify

Content is managed locally via `/admin` (never exposed publicly), exported cleanly into `dist/`, and auto-deployed by Netlify from GitHub:

1. Edit projects or certificates locally at `http://127.0.0.1:8000/admin`.
2. Export the static bundle: `php artisan portfolio:export`.
3. Commit and push to GitHub: `git add -A && git commit -m "Update portfolio" && git push origin master`.

## Before Deploying to a PHP Server (Optional)

1. Set `APP_ENV=production`, `APP_DEBUG=false`, and your live `APP_URL` in `.env`.
2. Ensure PHP's `gd` extension (with WebP support) is enabled so newly uploaded images in `/admin` are automatically converted and resized to WebP.
3. Run `php artisan storage:link` and `php artisan config:cache`.
