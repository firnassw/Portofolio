# Audit Report — Portofolio (full audit ulang, 2026-12-13)

Mode: web-audit Mode 2 (90 checkpoint + 6 fase keamanan), repo firnassw/Portofolio master 2ab9d28 + situs wahid-firnas.my.id. Fokus: admin Studio baru.

## Ringkasan
CRITICAL 0, HIGH 2 (diperbaiki di branch ini), MEDIUM 4, LOW 3. Build 18 halaman sukses, astro check 0 error, console bersih 1440/820/390 tanpa overflow (error resource lokal dari gambar eksternal raw GitHub).

## HIGH (diperbaiki)
1. CSP admin `script-src 'unsafe-inline'` (netlify.toml) melemahkan perlindungan XSS padahal token GitHub di sessionStorage. Penyebab: seed demo inline script. Perbaikan: seed jadi blok JSON `application/json`, CSP admin `script-src 'self'`.
2. Upload gambar tanpa batas tipe/ukuran (src/scripts/admin/app.ts): SVG ber-script bisa ter-commit ke public/storage same-origin, file raksasa bisa membengkakkan repo. Perbaikan: whitelist PNG/JPG/WebP/GIF/AVIF, maks 5 MB, ekstensi dipaksa dari MIME.

## MEDIUM (3 & 6 diperbaiki 2026-12-14; 4 & 5 tertunda jalur push biner)
3. Canonical tanpa trailing slash menunjuk URL yang 301 ke slash (astro.config trailingSlash never + format directory).
4. Gambar PNG besar: KostCare 248–319 KB x4 (thumb duplikat view-1), portrait 252 KB; public 5,8 MB.
5. Gambar Pixel Drift/Coping Corner dari raw.githubusercontent.com: ketergantungan eksternal, tanpa optimasi/cache immutable.
6. Token sessionStorage: risiko melekat bila XSS; mitigasi CSP ketat + scope public_repo. Pertimbangkan token hanya di memori.

## LOW (diperbaiki 2026-12-14)
7. style-src 'unsafe-inline' masih ada. 8. HSTS tanpa includeSubDomains/preload. 9. Typo konten sertifikat (Cousera, Engneering, MIcrosoft) dan tool "typecript" Sigap.

## Lolos
Preview Markdown escape-first (renderMarkdown esc sebelum inline), esc() konsisten di innerHTML admin, OAuth state cookie HttpOnly/Secure + origin check postMessage callback, scope public_repo, admin noindex, security headers, palet/style terkunci utuh, Pixel Drift + Coping Corner live di Work.

## Tidak terverifikasi
npm audit (registry diblokir VM), commit asli CMS (butuh login Wahid), Web Vitals lapangan.

## Coverage ledger
Entry point: halaman publik Astro, /admin Studio, /api/auth, /api/callback, GitHub Contents API, upload gambar. Semua diperiksa. Kandidat ditolak: XSS preview Markdown (escape-first terbukti), CSRF OAuth (state+cookie terbukti).

## Perbaikan lanjutan 2026-12-14
3. Canonical/sitemap/link internal konsisten trailing slash (trailingSlash always).
4. TERTUNDA (jalur push): PNG besar KostCare/Vault/portrait -> WebP sudah dibuat dan terverifikasi lokal (public 5,8 -> 4,6 MB), tapi file biner WebP dan penghapusan PNG tidak bisa di-push lewat connector GitHub (snapshot UTF-8 saja, tanpa biner/penghapusan) dan tidak ada kredensial git langsung di VM. Referensi gambar dikembalikan ke kondisi master agar tidak ada gambar rusak; optimasi ini menunggu jalur push biner.
5. TERTUNDA (jalur push): gambar Pixel Drift/Coping Corner lokal WebP teroptimasi juga tertahan alasan yang sama; sementara tetap dari raw.githubusercontent.com seperti master.
6. Token: expiry absolut 2 jam + idle logout 30 menit (ditunda saat ada perubahan belum disimpan). Sisa risiko jujur: token sessionStorage tetap terbaca skrip same-origin bila XSS lolos CSP; mitigasi CSP script-src 'self' + scope public_repo.
7. style-src 'self' + style-src-attr 'unsafe-inline' (atribut style inline masih dipakai desain; elemen <style> injeksi kini terblokir).
8. HSTS max-age=31536000; includeSubDomains; preload.
9. Typo Coursera/Engineering/Microsoft/TypeScript diperbaiki.
Verifikasi: build 18 halaman, astro check 0 error, console bersih + tanpa overflow 1440/820/390 di /, /work/, /about/, 2 proyek baru, /admin/?demo=1.
