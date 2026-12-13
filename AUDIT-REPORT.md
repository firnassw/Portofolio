# AUDIT-REPORT — Portofolio Wahid Firnas (2026-12-13)

## Ringkasan eksekutif
- Target: repo `firnassw/Portofolio` (master `f5a8b94`) + situs live https://wahid-firnas.my.id
- Mode: web-audit Mode 2 (white-box, 90 checkpoint + 6 fase keamanan), dilengkapi cek live.
- Stack: Astro 5.18.2 + TypeScript + Tailwind 4.3.5, Sveltia CMS, Netlify Functions OAuth.
- Tiga temuan terpenting: (1) script CMS admin dari CDN tanpa pin/SRI, (2) scope OAuth `repo,user` terlalu lebar, (3) canonical tanpa trailing slash menunjuk URL redirect.
- CRITICAL 0, HIGH 2 (keduanya diperbaiki di branch ini), MEDIUM 4, LOW 3.

## Skor
Lolos / checkpoint terverifikasi dari 90 checkpoint; yang tidak berlaku untuk situs statis tanpa database/form publik dikeluarkan.
- Teknis (1-50): mayoritas lolos; gagal #35 izin integrasi minimal; #46 tidak terverifikasi (npm audit diblokir policy registry VM).
- UX (51-90): lolos; catatan konten basi #70.
- Build sukses 15 halaman; astro check 0 error 2 hints; console 0 error di 1440/820/390 px, tanpa scroll horizontal.

## Temuan
### HIGH
1. Script CMS tidak di-pin tanpa SRI — `public/admin/index.html` memuat unpkg @sveltia/cms selalu terbaru; halaman admin memegang token GitHub. confirmed. Diperbaiki: pin 5.7.5 + SRI sha384 + crossorigin.
2. Scope OAuth `repo,user` di `netlify/functions/auth.mjs` memberi akses semua repo privat; repo Portofolio publik. confirmed. Diperbaiki: `public_repo`. Login CMS berikutnya minta otorisasi ulang.
### MEDIUM
3. Canonical/OG/sitemap tanpa trailing slash vs redirect ke slash. Samakan satu bentuk.
4. Konten proyek belum ada Pixel Drift dan Coping Corner.
5. Gambar PNG besar (KostCare 253-326 KB, portrait 257 KB, public 6,4 MB). WebP/AVIF.
6. `local_backend: true` config CMS produksi. Diperbaiki: dihapus.
### LOW
7. JS 106,9 KB + CSS 78,7 KB bisa dipangkas.
8. decap-server + README Decap basi.
9. HSTS tanpa includeSubDomains/preload; CSP style-src unsafe-inline.

## Yang sudah lolos
Palet terpilih teraplikasi penuh, style terkunci utuh, SEO/OG/JSON-LD/sitemap/robots/llms.txt, link proyek 200, aksesibilitas dasar, security headers, admin noindex, CSRF OAuth benar.

## Tidak terverifikasi
npm audit (403 policy registry VM); Web Vitals lapangan; login CMS end-to-end setelah scope baru (perlu Wahid).

## Lampiran coverage ledger
Entry point: 15 halaman Astro, netlify functions auth/callback, public/admin CMS, config Astro/Netlify, konten proyek — semua terperiksa. Temuan ditolak: tidak ada.
