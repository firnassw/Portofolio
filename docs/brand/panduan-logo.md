# Logo Wahid: Panduan Singkat

## 1. Logo
- **Ide**: huruf W dan F (Wahid Firnas) dibuat besar sampai meluap melewati tepi ikon. Latar Pink (`#FF9EC4`), W Deep Ink (`#1D2B25`), dan F Emerald (`#00684A`) sebagai aksen.
- **Versi**: warna utama · hitam satu warna · putih satu warna (latar gelap) · persegi penuh (`apple-touch-icon`).
- **Berkas**: `logo-wahid.svg` (utama), `logo-wahid-black.svg`, `logo-wahid-white.svg`, `logo-wahid-square.svg`, `favicon.*`, `icon-192/512.png`, `apple-touch-icon.png`.

## 2. Ruang kosong
Sisakan jarak minimal **setengah lebar ikon (≈ lebar huruf W)** di semua sisi.

## 3. Ukuran minimum
| Penggunaan | Minimum |
|---|---|
| Layar (header/avatar) | 32 px (sangat disarankan) |
| Favicon | 16 px (W masih terbaca, F pink agak redup) |
| Cetak | belum diuji |

## 4. Warna (dari palet web portofolio)
| Nama | HEX | RGB | Dipakai untuk |
|---|---|---|---|
| Hot Pink | #FF9EC4 | 255, 158, 196 | Latar ikon |
| Deep Ink | #1D2B25 | 29, 43, 37 | Huruf W |
| Emerald Brand | #00684A | 0, 104, 74 | Huruf F |

Kontras: W (`#1D2B25`) di atas Pink (`#FF9EC4`) **7,68 : 1** (baik). F (`#00684A`) di atas Pink (`#FF9EC4`) **3,55 : 1** (baik untuk elemen besar dan grafis UI).

**Pasangan yang disarankan**: versi warna di latar putih atau terang · versi putih di latar gelap · versi hitam di latar putih.

## 5. Jangan
Jangan diregangkan, diputar, diberi bayangan atau garis tepi, atau diwarnai di luar palet. Jangan menaruhnya di atas foto ramai tanpa wadah.

## 6. Catatan teknis
- Bentuk huruf sudah solid, tapi dibuat dari kode sehingga banyak titik (±290). Cocok untuk web; untuk cetak sebaiknya digambar ulang di editor vektor.
- Kemiripan dengan logo lain belum dicek. Latar web portofolio belum diuji dengan logo ini.
- Pasang di web: salin isi `head-snippet.html` ke `<head>`.
