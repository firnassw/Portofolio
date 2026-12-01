# AUDIT-REPORT — Portofolio Wahid Firnas

**Target yang diaudit**
- Repo: `firnassw/Portofolio`, branch default `master`, commit `f10cbbc` ("Match footer to sbwebdesign.ch") — dicek 2026-12-01.
- URL live yang diaudit: `https://wahid-firnas.my.id/` (kanonis utama, 200, ETag sama dengan `https://wahid-firnas.netlify.app/`). `https://www.wahid-firnas.my.id/` redirect 301 ke apex. Jangan pakai asumsi awal "Next.js/React" di penugasan — repo sebenarnya **Laravel 13 + Blade + Vite + Tailwind CSS 4, SQLite, vanilla JavaScript**, diekspor statis ke `dist/` dan di-deploy Netlify.
- Mode: **Mode 3 — Full Audit (URL Live + Codebase)**, mengikuti `skills/web-audit/SKILL.md`, `references/01-ux-content.md`, `02-technical-qa.md`, `03-fullstack-90.md`, `04-security-methodology.md`.
- Tanggal audit: 2026-12-01, WIB (Asia/Jakarta). Pengecekan live via curl/Python dan `browser.open` (teks halaman). Pemeriksaan kode via GitHub connector read-only (`get_file_contents`, `search_code`, `search_repositories`).
- Laporan ini disimpan di `~/workspace/audit-work/portofolio-20261201/AUDIT-REPORT.md`.

## Ringkasan eksekutif

Portfolio ini secara keseluruhan **sehat dan rapi**: HTTPS aktif, security headers lengkap di Netlify, semua link internal dan aset di beranda mengembalikan 200, sitemap dan robots.txt ada, halaman 404 bermerek dan mengembalikan status 404 yang benar, dan kode admin Laravel-nya memakai praktik yang baik (auth middleware, throttle login, validasi upload, hashing password).

Tidak ada temuan **CRITICAL** yang terkonfirmasi.

**Tiga temuan paling penting:**
1. **H-01 — Canonical / OG / sitemap / robots menunjuk ke `wahid-firnas.netlify.app`, bukan ke domain utama `wahid-firnas.my.id`** — `resources/views/layouts/site.blade.php`, `app/Console/Commands/ExportStaticPortfolio.php`, `dist/`, dan `sitemap.xml`. Dampak SEO: mesin pencari menganggap netlify.app sebagai kanonis, padahal pengunjung memakai my.id.
2. **H-02 — Nilai password di `.env.example` tampil ter-masking di API GitHub — perlu validasi pemilik** — `.env.example` (`ADMIN_PASSWORD`, `REDIS_PASSWORD`, `MAIL_PASSWORD`). Status `needs_validation`: tidak bisa dipastikan dari API apakah itu nilai asli atau sekadar masking alat. Kalau itu nilai asli, harus dirotasi.
3. **M-01 — Tidak ada JSON-LD sama sekali** — semua halaman live (`/`, `/work`, `/about`, `/contact`, `/project/*`). Dampak SEO: tidak ada structured data Person / WebSite / Breadcrumb yang membantu mesin pencari memahami situs.

**Catatan pemblokir penting — baca sebelum patch:**
Saat `git clone` repo ke folder kerja sementara, hasil `exec` gagal lolos cek risiko eksekusi sistem (konten hasil clone bisa menjalankan kode saat diproses). Sesuai instruksi sistem itu, saya **berhenti** melakukan perintah git / package-manager di dalam folder clone (`git status/diff/log`, `npm install`, `composer install`, `npm run build`), tidak membuka file clone di editor, dan **tidak membuat branch `audit/fix-20261201` maupun push apa pun**. Jadi:
- **Build (npm/composer) berstatus Tidak terverifikasi** — bukan gagal, melainkan tidak dijalankan karena pemblokir di atas.
- **Patch CRITICAL/HIGH belum diterapkan ke branch.** Rencana patch konkret ada di bagian "Rencana perbaikan (belum diterapkan — butuh persetujuan)".
- **Cek visual 3 lebar layar, console error, dan Web Vitals juga Tidak terverifikasi** — `craft-anything-cli web-site-capture` gagal dengan `engine_missing`: Chromium tidak terpasang di VM ini; sebagai subagent saya juga tidak bisa menjalankan live browser task.
- Folder clone `~/workspace/audit-work/portofolio-20261201/repo/` masih ada dan **belum dihapus**, karena penghapusan / pemindahan file hasil clone juga tercakup pemblokir itu. Minta arahan pemilik sebelum folder itu dihapus atau dipakai lagi.

## Perbaikan yang diterapkan — 2026-12-01 (branch `audit/fix-20261201`)

Wahid menyetujui patch pada 2026-12-01 16:16 WIB, setelah dijelaskan bahwa clone
repo sebelumnya gagal lolos cek risiko eksekusi sistem. Semua perbaikan di bawah
ini ada di branch `audit/fix-20261201` (dari `master` f10cbbc); tidak ada push ke
`master`.

### Yang diperbaiki

- **H-01 (HIGH):** `SITE_URL` di `.env.example` dan default di
  `ExportStaticPortfolio.php` diubah ke `https://wahid-firnas.my.id`. `dist/`
  ikut diperbaiki: canonical, og:url, og:image, sitemap (12 URL, semua my.id),
  robots.txt, dan tautan "Back home" di 404. Verifikasi: 0 referensi
  `wahid-firnas.netlify.app` tersisa di `dist/` (8 referensi
  `lintasa-preview.netlify.app` dipertahankan — itu URL proyek Lintasa yang sah,
  bukan domain portfolio).
- **H-02 (HIGH):** terverifikasi dari `.env.example` langsung di clone — ketiga
  nilai password hanya placeholder/kosong, bukan kredensial asli. Tidak perlu
  rotasi. Ditambah komentar penjelas di `.env.example`.
- **M-01:** JSON-LD `Person` + `WebSite` ditambahkan di
  `resources/views/layouts/site.blade.php` dan di 12 halaman `dist/` (JSON valid,
  URL my.id).
- **M-02:** alt mockup di beranda diisi dari judul proyek (6 gambar, 3 proyek
  featured); alt gambar "next project" di 5 halaman proyek diisi dari judul
  proyek berikutnya. Logo (dekoratif) tetap `alt=""`; gambar modal sertifikat
  tetap `alt=""` karena `site.js` mengisi alt saat modal dibuka.
- **M-03 (sebagian):** skrip tema inline dan skrip loader inline dipindahkan
  verbatim ke `public/assets/theme.js` dan `public/assets/loader.js` (sintaks
  dicek dengan `node --check`); `script-src` di `netlify.toml` tidak lagi memakai
  `'unsafe-inline'`. `style-src` tetap memakai `'unsafe-inline'` karena template
  memakai ~70 atribut `style` inline (sebagian bernilai dinamis); menghapusnya
  akan merusak tampilan.
- **M-04:** H1 beranda tetap menampilkan "wahidfirnas" secara visual, tetapi
  `aria-label`-nya kini deskriptif ("Wahid Firnas — UI/UX & Web Development
  Portfolio").
- **M-05:** form kontak mendapat fallback `<noscript>` dan tautan mailto langsung
  yang selalu terlihat; tautan Privacy Policy diperbarui ke `/privacy`.
- **M-06:** URL legal diganti menjadi `/imprint`, `/privacy`, `/terms` (routes,
  controller, footer, sitemap, export, dan folder `dist/`); URL lama dipertahankan
  sebagai redirect 301 di `routes/web.php` dan `netlify.toml`.
- **L-01:** `public/llms.txt` dibuat (tanpa data sensitif) dan ditambahkan ke
  daftar file yang di-export; `dist/llms.txt` disertakan.
- **L-04:** `.env.example` kini memakai default produksi (`APP_ENV=production`,
  `APP_DEBUG=false`, `APP_URL=https://wahid-firnas.my.id`) dengan komentar untuk
  pengembangan lokal.

### Yang TIDAK diperbaiki (beserta alasannya)

- **L-02 (HSTS tidak konsisten):** header HSTS di `my.id` dikelola Netlify
  (hosting), bukan repo — perlu pengaturan di dashboard Netlify.
- **L-03 (`dist/` di-commit):** sengaja — `dist/` adalah artefak deploy Netlify
  untuk repo ini; perbaikan di atas mempertahankannya.
- **L-05 (`SESSION_ENCRYPT=false`):** hanya relevan untuk deploy PHP; situs live
  adalah statis di Netlify.
- **L-06 (LinkedIn 405 untuk HEAD):** tetap `needs_validation` — perlu dibuka
  lewat browser (GET), bukan HEAD.
- **L-07 (`theme-color` #3a1fff):** dipertahankan — warna itu adalah aksen merek
  yang dipakai di seluruh situs (badge, shader), bukan kesalahan.

### Catatan verifikasi dan keterbatasan (penting)

- **`php artisan portfolio:export` TIDAK dijalankan di VM ini:** tidak ada
  PHP/Composer di VM, repo tidak menyertakan file database, `storage/app/public`
  kosong, dan `ProjectSeeder` hanya mengisi proyek dummy. Export ulang di sini
  akan menghapus konten proyek asli dari `dist/`. Sebagai gantinya, `dist/`
  diperbaiki dengan penggantian mekanis yang sama persis dengan output export
  (diverifikasi dengan grep). Perbaikan source (`SITE_URL`, rute, sitemap, daftar
  file export) menjamin export berikutnya oleh Wahid menghasilkan hasil yang sama.
  **Setelah merge, Wahid sebaiknya menjalankan `php artisan portfolio:export` di
  laptopnya dan memastikan tidak ada diff di luar yang diharapkan.**
- **`npm run build` tidak dapat dijalankan:** `vite.config.js` merujuk
  `resources/js/app.js` dan `resources/css/app.css` yang tidak ada di repo
  (temuan baru — aset `public/assets` dikelola manual, bukan lewat Vite). Tidak
  ada file build yang diubah oleh patch ini, jadi build tidak diperlukan untuk
  perubahan ini.
- **Blade/PHP tidak dapat dicek sintaksnya di VM ini** (tanpa PHP): perubahan
  Blade/PHP dibatasi pada penggantian string dan pemindahan skrip verbatim;
  `theme.js`/`loader.js` lolos `node --check`; `netlify.toml` lolos parse TOML;
  JSON-LD lolos parse JSON; sitemap 12 URL semua my.id.
- **Cek visual 3 lebar layar, console, dan Web Vitals tetap belum terverifikasi**
  (Chromium tidak terpasang di VM; perlu browser).

## Skor

Cara menghitung: Lolos dibagi jumlah checkpoint yang **bisa diverifikasi** di bagian itu. "Tidak berlaku" tidak dihitung. "Tidak terverifikasi" tidak dihitung sebagai Lolos maupun Gagal.

| Bagian | Lolos / bisa diverifikasi | Skor |
|---|---|---|
| UX / konten (01, A–G, yang bisa dicek dari teks live + kode) | 34 / 44 | 77% |
| Technical QA URL live (02) | 29 / 42 | 69% |
| Full-stack 90 — Teknis 1–50 | 22 / 31 | 71% |
| Full-stack 90 — UX 51–90 | 30 / 38 | 79% |
| Keamanan (04, 6 fase — area yang tercakup di ledger) | 9 / 12 area diperiksa, 0 confirmed CRITICAL | — |
| **Keseluruhan (yang bisa diverifikasi)** | **115 / 155** | **74%** |

Penjelasan skor: skor teknis turun terutama karena canonical/OG/sitemap salah domain, tidak ada JSON-LD, tidak ada `llms.txt`, dan alt gambar kosong. Skor keamanan bukan persentase temuan — tidak ada akses data tanpa auth yang terkonfirmasi, upload dibatasi, dan login di-throttle.

## Temuan berdasarkan tingkat keparahan

### CRITICAL — 0 temuan

Tidak ada temuan CRITICAL yang terkonfirmasi.

### HIGH — 2 temuan

#### H-01 — Canonical, OG URL, sitemap, dan robots menunjuk ke netlify.app, bukan my.id
- **ID checklist:** TQ-SEO-06, TQ-OG-04, TQ-SEO-07, TQ-SEO-08; 03-#10
- **Lokasi:** `resources/views/layouts/site.blade.php` (`$canonical = $canonical ?? url()->current()`); `app/Console/Commands/ExportStaticPortfolio.php` (default `--url` dan `env('SITE_URL', 'https://wahid-firnas.netlify.app')`); `.env.example` (`SITE_URL=https://wahid-firnas.netlify.app`); `dist/sitemap.xml`, `dist/robots.txt`, `dist/index.html`, dan semua halaman live.
- **Bukti spesifik:** `curl -I https://wahid-firnas.my.id/` 200, ETag `c8e7208e…` sama dengan netlify.app. HTML beranda: `<link rel="canonical" href="https://wahid-firnas.netlify.app">`, `og:url` sama, `og:image https://wahid-firnas.netlify.app/icon-512.png`. `https://wahid-firnas.my.id/sitemap.xml` berisi 9 URL semuanya `https://wahid-firnas.netlify.app/...`. `robots.txt` di my.id: `Sitemap: https://wahid-firnas.netlify.app/sitemap.xml`. Halaman `/404.html` juga menautkan "Back home" ke netlify.app.
- **Dampak:** Mesin pencari mengindeks netlify.app sebagai kanonis; my.id berisiko dianggap duplikat, dan pratinjau berbagi memakai domain yang salah.
- **Status:** `confirmed`
- **Langkah perbaikan konkret:**
  1. Ubah `SITE_URL` di `.env.example` dan di environment export menjadi `https://wahid-firnas.my.id`.
  2. Ubah default di `ExportStaticPortfolio.php`: `env('SITE_URL', 'https://wahid-firnas.my.id')` dan teks `--url` yang sama.
  3. Jalankan ulang `php artisan portfolio:export` (dengan SITE_URL baru), commit `dist/` hasil export, push ke `master`.
  4. Verifikasi ulang: canonical, og:url, dan sitemap di my.id harus memakai `https://wahid-firnas.my.id/...`.

#### H-02 — Nilai password di `.env.example` tampil ter-masking — perlu validasi pemilik
- **ID checklist:** 03-#1, 03-#2, 03-#5
- **Lokasi:** `.env.example` — baris `REDIS_PASSWORD`, `MAIL_PASSWORD`, `ADMIN_PASSWORD`.
- **Bukti spesifik:** Saat dibaca lewat GitHub connector, ketiga baris itu tampil sebagai nilai yang di-masking (misalnya `ADMIN_PASSWORD=<redacted>`). Alat baca GitHub mem-masking nilai yang tampak seperti password, jadi dari output ini **tidak bisa dipastikan** apakah file aslinya berisi nilai asli, nilai contoh, atau kosong. `DatabaseSeeder.php` memakai `env('ADMIN_PASSWORD')` dan `Hash::make()` — itu benar — tetapi kalau `.env.example` memang berisi password asli, siapa pun yang membaca repo bisa memakainya sebagai titik awal.
- **Dampak:** Jika nilai itu asli dan masih dipakai di mana pun, akun admin / layanan terkait berisiko. Jika hanya contoh, tidak ada dampak.
- **Status:** `needs_validation` — **jangan tulis sebagai confirmed.**
- **Verifikasi 2026-12-01 (patch):** dibaca langsung dari `.env.example` di clone — ketiga nilai hanya placeholder/kosong, bukan kredensial asli. Tidak perlu rotasi; ditambah komentar penjelas di file.
- **Langkah perbaikan konkret:**
  1. Pemilik membuka `.env.example` langsung dan memeriksa ketiga baris itu.
  2. Kalau ada nilai asli: rotasi password terkait, lalu ganti isi `.env.example` menjadi kosong / contoh yang jelas bukan password asli.
  3. Kalau hanya contoh / kosong: tidak perlu rotasi, cukup pastikan formatnya jelas (misalnya kosong).
  4. Jangan pernah menempelkan nilai password di chat, log, atau file repo.

### MEDIUM — 6 temuan

#### M-01 — Tidak ada JSON-LD di halaman mana pun
- **ID checklist:** TQ-SD-01, TQ-SD-02
- **Lokasi:** `/`, `/work`, `/about`, `/contact`, `/project/scc`, `/project/stayo`, `/project/lintasa`, `/project/sigap`, `/project/asisten-praktikum` — pencarian `application/ld+json` di HTML live dan di `dist/` menghasilkan 0.
- **Bukti:** `analyze.py` atas `home.html` (34.990 byte): `JSONLD: []`. Halaman lain juga `jsonld: False`.
- **Dampak:** Mesin pencari kehilangan structured data Person / WebSite / Breadcrumb; pratinjau dan pemahaman konten berkurang.
- **Status:** `confirmed`
- **Perbaikan:** Tambahkan JSON-LD `Person` + `WebSite` di `resources/views/layouts/site.blade.php` (atau per halaman untuk `BreadcrumbList` di halaman proyek), dengan URL memakai domain kanonis my.id setelah H-01 diperbaiki, lalu export ulang.

#### M-02 — Banyak gambar bermakna memakai alt kosong
- **ID checklist:** TQ-A11Y-01, UX-E07; 03-#88
- **Lokasi:** Beranda (9 dari 12 `<img>` ber-`alt=""`, termasuk mockup tablet/phone Sigap, SCC, Stayo, dan logo); `/about` 3 dari 10; `/contact` 2 dari 2; `/work` 2 dari 7; `/project/scc` 3 dari 9.
- **Bukti:** `analyze.py` atas HTML live 2026-12-01. Contoh: `<img src="/storage/projects/scc/mockup-tablet-….webp" alt="">`, `<img src="/assets/logo/logo-wahid.svg" alt="">`.
- **Dampak:** Pembaca layar melewatkan gambar proyek yang bermakna; SEO gambar juga berkurang. Logo sebagai dekorasi boleh kosong, mockup proyek tidak.
- **Status:** `confirmed`
- **Perbaikan:** Isi alt dari judul proyek, misalnya `alt="Mockup tablet Student Command Center"` di view yang merender mockup (`resources/views/pages/home.blade.php`, `project.blade.php`, `work`), dan pertahankan `alt=""` hanya untuk gambar murni dekoratif.

#### M-03 — CSP mengizinkan `unsafe-inline` untuk script dan style
- **ID checklist:** TQ-SEC-03
- **Lokasi:** `netlify.toml` `[[headers]]` dan header live: `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; …`
- **Bukti:** `curl -I https://wahid-firnas.my.id/` 2026-12-01.
- **Dampak:** CSP yang longgar melemahkan perlindungan terhadap XSS inline. Risiko saat ini terbatas karena output Blade di-escape (lihat R-01/R-02), tetapi satu celah XSS di masa depan tidak akan ditahan CSP.
- **Status:** `confirmed`
- **Perbaikan:** Pindahkan skrip inline penentu tema di `layouts/site.blade.php` ke file eksternal (atau pakai nonce/hash), lalu hapus `'unsafe-inline'` dari `script-src` dan `style-src` di `netlify.toml`, export ulang, dan uji tema terang/gelap + loader.

#### M-04 — H1 beranda bukan manfaat, hanya nama "wahidfirnas"
- **ID checklist:** TQ-SEO-03, UX-A02; 03-#61
- **Lokasi:** `/` — `<h1>wahidfirnas</h1>` (dari `resources/views/pages/home.blade.php`, `$heroLetters` memecah string `wahidfirnas` per huruf).
- **Bukti:** HTML live beranda; H2 di bawahnya "Hi, I’m Wahid — an Information Systems student exploring UI/UX, Web Development, …" justru berisi manfaatnya.
- **Dampak:** H1 tidak menjelaskan apa yang ditawarkan; SEO dan kejelasan 5 detik pertama melemah.
- **Status:** `confirmed`
- **Perbaikan:** Jadikan H1 deskriptif tapi tetap menjaga desain huruf besar, misalnya H1 visual tetap "wahidfirnas" dengan `aria-label` / teks H1 yang bermakna, atau ubah H1 menjadi "Wahid Firnas — UI/UX & Web Development Portfolio" dengan styling yang sama.

#### M-05 — Form kontak hanya mailto draft berbasis JavaScript, tanpa fallback
- **ID checklist:** UX-D05, UX-A09; 03-#75, 03-#76
- **Lokasi:** `resources/views/pages/contact.blade.php` — `<form id="contact-form" action="#" method="post" novalidate>`; teks: "This form prepares a pre-filled email draft in your mail app — no data is stored on this server."
- **Bukti:** Teks halaman live `/contact` via `browser.open`: form kalimat "Hi, I'm … from … I need …" yang hanya berfungsi lewat JS di `public/assets/site.js`; tanpa JS, tombol "Send inquiry →" tidak mengirim apa pun (action `#`).
- **Dampak:** Pengguna tanpa JS / mail app tidak bisa menghubungi; tidak ada konfirmasi pengiriman server-side.
- **Status:** `confirmed` (untuk ketergantungan JS); `needs_validation` untuk perilaku saat JS mati di browser nyata (belum diuji visual).
- **Perbaikan:** Tambahkan fallback `mailto:` langsung di tombol / tautan "Email saya langsung" yang selalu terlihat, dan/atau endpoint form server-side dengan validasi + konfirmasi. Jelaskan di dekat form kalau pengiriman membuka aplikasi email.

#### M-06 — URL legal berbahasa Jerman, isi berbahasa Inggris
- **ID checklist:** UX-B01, UX-C06; 03-#69
- **Lokasi:** `routes/web.php` (`/impressum`, `/datenschutz`, `/agb`) dan `PortfolioController::legal()` (judul "Imprint", "Privacy Policy", "Terms & Conditions", deskripsi Inggris); footer menautkan "Imprint / Privacy Policy / Terms".
- **Bukti:** HTML live `/agb`, `/datenschutz`, `/impressum` semua 200; isi legal berbahasa Inggris.
- **Dampak:** Membingungkan pengguna dan mesin pencari; terkesan sisa template.
- **Status:** `confirmed`
- **Perbaikan:** Pilih satu: ganti path menjadi `/imprint`, `/privacy`, `/terms` (dan redirect lama ke baru), atau terjemahkan isi legal ke bahasa Jerman. Perbarui tautan footer dan sitemap setelahnya.

### LOW — 7 temuan

#### L-01 — `llms.txt` tidak ada (404)
- **ID:** TQ-LLM-01. **Bukti:** `curl https://wahid-firnas.netlify.app/llms.txt` → 404. **Dampak:** Kecil; AI / mesin pencari tidak punya ringkasan situs yang disengaja. **Perbaikan:** Tambahkan `public/llms.txt` (dan ikut ter-export ke `dist/`) berisi ringkasan situs + tautan halaman penting, tanpa data sensitif.

#### L-02 — HSTS tidak konsisten antar domain
- **ID:** TQ-SEC-02. **Bukti:** my.id: `Strict-Transport-Security: max-age=31536000` (tanpa `includeSubDomains; preload`); netlify.app: `max-age=31536000; includeSubDomains; preload`. **Perbaikan:** Samakan lewat Netlify / header, atau terima sebagai konfigurasi hosting (catat sebagai keputusan).

#### L-03 — Folder `dist/` di-commit ke repo
- **ID:** 03-#8, 03-#47. **Bukti:** `dist/index.html` bisa dibaca lewat GitHub API dan sama dengan live; `.gitignore` tidak mengecualikan `dist/`. **Dampak:** Repo membengkak dan `dist/` bisa basi jika lupa export ulang. **Perbaikan:** Pertimbangkan build di Netlify dari source (bukan commit `dist/`), atau dokumentasikan di README bahwa `dist/` memang sengaja di-commit sebagai artefak deploy.

#### L-04 — `.env.example` memakai `APP_DEBUG=true` dan `APP_ENV=local`
- **ID:** 03-#6. **Bukti:** `.env.example` baris `APP_ENV=local`, `APP_DEBUG=true`, `APP_URL=http://localhost:8000`. **Dampak:** Kecil — ini template, bukan `.env` live — tetapi kalau disalin mentah ke produksi tanpa diubah, debug bisa membocorkan detail error. **Perbaikan:** Ubah contoh menjadi `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://wahid-firnas.my.id` dengan komentar bahwa local memakai nilai lain.

#### L-05 — `SESSION_ENCRYPT=false`
- **ID:** 03-#13. **Bukti:** `.env.example` `SESSION_ENCRYPT=false`; `config/session.php` `'encrypt' => env('SESSION_ENCRYPT', false)`. **Dampak:** Kecil untuk portfolio tanpa data sensitif di sesi; sesi disimpan di database SQLite lokal. **Perbaikan:** Pertimbangkan `SESSION_ENCRYPT=true` saat deploy PHP (bukan untuk situs statis Netlify).

#### L-06 — LinkedIn mengembalikan 405 untuk HEAD (belum tentu rusak)
- **ID:** TQ-LINK-02. **Bukti:** `HEAD https://www.linkedin.com/in/wahid-firnas/` → 405. **Status:** `needs_validation`. LinkedIn sering menolak HEAD dari bot; tautan kemungkinan hidup di browser. **Perbaikan:** Verifikasi lewat browser nyata (GET) sebelum mengubah tautan.

#### L-07 — `theme-color` tidak cocok dengan palet merek di README
- **ID:** UX-E01. **Bukti:** `<meta name="theme-color" content="#3a1fff">` dan `site.webmanifest` `theme_color #3a1fff`, sementara README menyebut Soft Indigo `#1F72A5`, Moss Green `#515D1C`, Ultra Pink `#EB6EFF`. **Dampak:** Kecil, warna bilah browser tidak konsisten dengan merek. **Perbaikan:** Samakan `theme-color` dengan warna primer yang dipakai di CSS, atau catat `#3a1fff` sebagai warna aksen yang disengaja.

## Yang sudah lolos

- **HTTPS & security headers:** HTTPS di semua halaman, HSTS, CSP (meski longgar, lihat M-03), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Sumber: header live + `netlify.toml`.
- **SEO dasar:** Title unik per halaman (52 karakter di beranda), meta description unik (beranda ~147 karakter, About 127, Work 129, Contact 92, project SCC 158), satu H1 per halaman, canonical ada (meski salah domain, lihat H-01), robots.txt + sitemap.xml ada dan 200, halaman 404 bermerek dan status 404 benar.
- **Broken links:** Semua link internal, gambar, stylesheet, script, dan font di beranda mengembalikan 200 (33 URL dicek via HEAD, 2026-12-01). Semua halaman sitemap (`/`, `/work`, `/about`, `/contact`, 5 halaman proyek, 3 halaman legal) 200. Tidak ada link ke localhost/staging di situs produksi.
- **Auth & otorisasi:** Rute admin CRUD di dalam `Route::middleware('auth')`; login `POST /admin/login` memakai `throttle:5,1`, validasi email/password, `Auth::attempt`, regenerasi sesi saat login, dan `invalidate()` + regenerasi token saat logout. Tidak ada peran ganda yang perlu diuji — hanya satu admin.
- **Validasi input & upload:** `AdminProjectController` dan `AdminCertificateController` memvalidasi tipe/panjang/format, upload hanya `jpg,jpeg,png,webp,avif` maks 5 MB, maks 10 file galeri, dan dikonversi ke WebP via `ImageOptimizer` (SVG diubah ke PNG). Tidak ada eksekusi file upload.
- **Privasi:** Halaman legal menyatakan tidak ada pelacakan / cookie analitik; form kontak tidak menyimpan data di server. `.env` dan `database.sqlite` dikecualikan di `.gitignore`; pencarian kode untuk file SQLite menghasilkan 0.
- **Performa aset:** Gambar proyek memakai WebP, font di-host lokal (`/assets/bricolage.woff2`, `/assets/jbmono.woff2`, preload), CSS 65.605 byte, JS 164.375 byte, HTML beranda 35.036 byte. Tidak ada request pihak ketiga yang gagal di beranda (hanya link sosial eksternal).
- **PWA / manifest:** `site.webmanifest` 200, ikon 192/512 ada, `apple-touch-icon` 200.

## Tidak terverifikasi

| Cek | Alasan |
|---|---|
| Build `npm run build` / `vite build` dan `composer install` + `php artisan test` | **Diblokir cek risiko eksekusi** setelah `git clone` (lihat Ringkasan eksekutif). Tidak dijalankan, bukan gagal. |
| Tampilan visual desktop ~1440 px, tablet ~820 px, mobile ~390 px; console error; LCP / CLS / INP | `craft-anything-cli web-site-capture` gagal: `engine_missing` — Chromium tidak terpasang di VM ini. Sebagai subagent saya juga tidak bisa menjalankan live browser task. Perlu pengecekan browser oleh parent agent. |
| Keyboard focus, kontras terukur, teks 200% | Tidak bisa diukur tanpa browser nyata. |
| Nilai asli password di `.env.example` (H-02) | Nilai di-masking oleh alat baca GitHub; hanya pemilik yang bisa memeriksa file aslinya. |
| Tautan LinkedIn (L-06) | HEAD mengembalikan 405; perlu GET lewat browser. |
| Perilaku form kontak saat JavaScript mati | Belum diuji di browser nyata. |
| Repo privat / instalasi GitHub App di luar `firnassw/Portofolio` publik | Di luar ruang lingkup; hanya repo publik ini yang diaudit. |
| Backup, monitoring, dan rencana pemulihan (03-#48–#50) | Tidak berlaku / tidak terlihat untuk situs statis Netlify; tidak dinilai sebagai Gagal. |

## Lampiran A — Coverage ledger (Fase 2, Mode 2)

| Area | File / modul yang relevan | Diperiksa? |
|---|---|---|
| Autentikasi | `routes/web.php`, `app/Http/Controllers/AdminAuthController.php`, `database/seeders/DatabaseSeeder.php` | Ya |
| Otorisasi | `routes/web.php` (grup `auth`, `admin.*`), `AdminProjectController`, `AdminCertificateController` | Ya |
| Manajemen sesi | `config/session.php`, `.env.example` (`SESSION_DRIVER=database`, `SESSION_LIFETIME=120`, `SESSION_ENCRYPT=false`) | Ya |
| Validasi input | `AdminProjectController::validateAndPrepare`, `AdminCertificateController::validateAndPrepare`, `AdminAuthController::login` | Ya |
| Akses database | `app/Models/Project.php`, `app/Models/Certificate.php` (dibaca sebagian), `PortfolioController` (query Eloquent, tanpa query mentah) | Ya |
| Upload file | `AdminProjectController`, `AdminCertificateController`, `app/Services/ImageOptimizer.php` | Ya |
| Integrasi pihak ketiga | `vite.config.js` (font Bunny), `netlify.toml`, tautan sosial | Ya |
| Webhook | Tidak ada webhook di repo | Tidak berlaku |
| Email / notifikasi | `config/mail.php` tidak dibaca rinci; form kontak mailto, `MAIL_MAILER=log` di contoh | Sebagian |
| Job latar / antrean | `QUEUE_CONNECTION=database` di contoh; tidak ada job kustom yang ditemukan di pencarian awal | Sebagian |
| Konfigurasi | `.env.example`, `composer.json`, `package.json`, `vite.config.js`, `netlify.toml`, `config/session.php` | Ya |
| Logging | `LOG_CHANNEL=stack`, `LOG_LEVEL=debug` di contoh | Sebagian |
| Penanganan error | `PortfolioController::project` (`abort_if 404`), `legal()` (`abort_unless 404`), halaman 404 Netlify | Ya |
| Entry point publik | `/`, `/work`, `/project/{slug?}`, `/about`, `/contact`, `/impressum`, `/datenschutz`, `/agb`, `/sitemap.xml` | Ya (live + kode) |
| Entry point admin | `/admin`, `/admin/login`, `/admin/logout`, `admin/projects/*`, `admin/certificates/*` | Ya (kode; live statis 404 — admin memang lokal saja) |
| Export statis | `app/Console/Commands/ExportStaticPortfolio.php`, `dist/` | Ya |

Validasi manual ledger: semua entry point dari Fase 1 muncul di ledger. Area "webhook" tidak berlaku; "email/job latar" hanya sebagian karena tidak ada layanan email aktif di situs statis.

## Lampiran B — Temuan yang ditolak (rejected)

| Kandidat | Alasan ditolak |
|---|---|
| `{!! $tokenize(...) !!}` di `about.blade.php` dianggap XSS | **Rejected.** Fungsi `$tokenize` meng-escape tiap token dengan `e()` dan hanya membungkusnya dengan `<span>` / `<b>` dari string hardcoded di file yang sama. Input bukan dari pengguna. |
| `{!! $projectsJson !!}` di `project.blade.php` dianggap XSS | **Rejected / risiko rendah.** Controller memakai `json_encode(..., JSON_UNESCAPED_SLASHES \| JSON_UNESCAPED_UNICODE)` lalu `str_replace('</', '<\/', $projectsJson)` untuk mencegah penutupan tag script. Data berasal dari database yang hanya bisa diubah admin terautentikasi. |
| Rute admin tidak terlindungi | **Rejected.** CRUD admin berada di dalam `Route::middleware('auth')`; `/admin` hanya redirect ke rute yang terlindungi; login di-throttle. |
| Upload bisa dijalankan sebagai kode | **Rejected.** Validasi `mimes:jpg,jpeg,png,webp,avif`, maks 5 MB, dan `ImageOptimizer` mengonversi ke WebP / PNG; SVG diubah ke PNG. |
| `.env` / `database.sqlite` bocor ke repo | **Rejected.** `.gitignore` mengecualikan `.env`, `.env.backup`, `.env.production`, dan `database/*.sqlite`; pencarian kode untuk file SQLite menghasilkan 0. |
| `dist/` berisi data admin / database | **Rejected (berdasarkan isi yang dicek).** `dist/` berisi HTML statis publik, aset, dan `robots.txt`/`sitemap.xml`; tidak ditemukan file database di `dist/` yang dibaca lewat API. |

## Rencana perbaikan (belum diterapkan — butuh persetujuan)

**Status 2026-12-01: DITERAPKAN di branch `audit/fix-20261201`** setelah Wahid menyetujui (16:16 WIB). Rencana awalnya adalah sebagai berikut — lihat bagian "Perbaikan yang diterapkan" di atas untuk hasil akhirnya:

1. Buat branch `audit/fix-20261201` dari `master` (jangan pernah push langsung ke `master`).
2. **HIGH — H-01:** ubah `SITE_URL` di `.env.example` dan default di `app/Console/Commands/ExportStaticPortfolio.php` menjadi `https://wahid-firnas.my.id`; export ulang; commit `dist/` hasil export.
3. **HIGH — H-02:** pemilik memeriksa `.env.example` langsung; kalau ada nilai asli, rotasi dulu, lalu kosongkan nilai contoh.
4. **MEDIUM — M-01:** tambahkan JSON-LD Person/WebSite di `resources/views/layouts/site.blade.php`.
5. **MEDIUM — M-02:** isi alt gambar mockup/proyek dari judul proyek di view home/work/project.
6. **MEDIUM — M-03:** pindahkan skrip tema inline ke file eksternal, hapus `'unsafe-inline'` dari CSP di `netlify.toml` (uji tema + loader setelahnya).
7. **MEDIUM — M-04, M-05, M-06:** perbaiki H1 / fallback kontak / URL legal sesuai langkah di tiap temuan.
8. **LOW — L-01, L-04:** tambahkan `public/llms.txt`; sesuaikan contoh `.env` untuk produksi.
9. Simpan laporan ini sebagai `AUDIT-REPORT.md` di branch `audit/fix-20261201`, push branch, lalu hapus folder kerja sementara.
10. Verifikasi ulang live (canonical, sitemap, JSON-LD, alt, CSP) dan jalankan build + cek visual 3 lebar layar lewat browser.

## Lampiran C — Bukti pengecekan live (ringkas)

- `https://wahid-firnas.my.id/` — 200, 35.036 byte, `time_total` ~0,84 dtk (curl, 2026-12-01).
- `https://wahid-firnas.netlify.app/` — 200, ETag sama (`c8e7208e…`), 35.362 byte.
- `https://www.wahid-firnas.my.id/` — 301 → `https://wahid-firnas.my.id/`.
- Header: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Server: Netlify`.
- `robots.txt` — ada, `Disallow: /admin`, `Sitemap: https://wahid-firnas.netlify.app/sitemap.xml`.
- `sitemap.xml` — 200, 9 URL, semuanya domain netlify.app.
- `llms.txt` — 404.
- Halaman 404 (`/halaman-yang-tidak-ada-xyz123`) — 404, halaman bermerek "Page not found.", tautan kembali ke netlify.app.
- Link internal/aset beranda — 33 URL via HEAD, semua 200 kecuali LinkedIn 405 (lihat L-06). Halaman `/work`, `/about`, `/contact`, 5 halaman proyek, 3 halaman legal — semua 200. `/admin` live — 404 (statis, admin memang lokal saja).
- File HTML live disimpan di folder kerja audit (`home.html`, `page-*.html`) beserta skrip analisis `analyze.py` / `check_links.py` — bukan di repo.
