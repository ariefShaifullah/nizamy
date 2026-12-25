# Audit SEO Teknis & Konten: Nizamy (`nizamy.com`)

Tanggal audit: 25 Desember 2026
Standar: `.agent/skills/seo/SKILL.md` (technical blockers terlebih dahulu, mobile-first indexing, kanonikal & keterindeksan, akurasi structured data, on-page, internal linking, dan kualitas konten).
Cakupan: Berkas sumber repo, output build `dist/`, serta **verifikasi langsung situs live `https://nizamy.com`**. Tanpa perubahan kode aplikasi.

---

## 1. Ringkasan Eksekutif & Verifikasi Live `nizamy.com`

Ditemukan **8 temuan KRITIS**, **12 temuan TINGGI**, **10 temuan SEDANG**, dan **5 temuan RENDAH**.

### Bukti Verifikasi Live `https://nizamy.com` (25 Desember 2026)
| Pemeriksaan Live | Hasil Aktual | Implikasi SEO |
| :--- | :--- | :--- |
| `GET /sitemap.xml` vs `GET /api/sitemap.php` | `/sitemap.xml` = **30 URL** (10 statis + **20 artikel**); `/api/sitemap.php` = **56 URL** (10 statis + **46 artikel**). `posts.php` mengonfirmasi `total: 46`. | **26 dari 46 artikel terbit (56,5%) hilang dari `sitemap.xml` live.** |
| `GET /blog/cara-menghitung-zakat-maal-simpanan-emas-investasi-20261120` | HTTP 200, `<title>Aplikasi Islam Terlengkap...</title>`, `<link rel="canonical" href="https://nizamy.com/" />`, `<h1>NIZAMY: Aplikasi Islam</h1>` (8.067 byte HTML homepage). | Crawler sosial/search tanpa JS menerima HTML homepage, bukan artikel. |
| `GET /halaman-tidak-ada-404` | HTTP 200, HTML homepage (7.270 byte), canonical `https://nizamy.com/`. | **Soft-404 live terkonfirmasi.** |
| `GET /faraidh`, `/zakat`, `/hafalan`, `/mushaf`, `/hede`, `/amal`, `/sholat`, `/scanner`, `/blog` (tanpa trailing slash) | Semuanya membalas **HTTP 308** redirect ke `/.../`. | Bertabrakan dengan canonical tanpa trailing slash yang ditulis JS (`usePageMetadata.tsx:100`, `BlogPage.tsx:52`). |
| `GET /scanner/` dan `GET /zakat/` | `/scanner/` title `"Halal Scanner (Cek Barcode) - Sertifikasi MUI"`, `/zakat/` H1 menyebut `"& Penghasilan"`. | Judul/H1 live menjanjikan fitur yang belum/tidak ada di aplikasi. |
| `GET /robots.txt` | `Disallow: /admin/`, `Disallow: /api/`, `Sitemap: https://nizamy.com/sitemap.xml`. | `/admin.html` (live 308 -> `/admin`) tidak tercakup; `/api/sitemap.php` ikut terblokir. |

---

## 2. Temuan KRITIS (8 Temuan)

### [SEO-KRITIS-1] Navigasi Utama Tidak Dapat Dirayapi Googlebot
- **Bukti:** `src/features/home/Home.tsx:130-133,184-187,220-223,318,411` (`<button onClick>` dan `<div onClick>`), `src/components/layout/BottomNav.tsx:53-56` (`<button onClick>`), dan `src/components/layout/Layout.tsx:107,232-246` (Footer tanpa tautan fitur/blog). Satu-satunya `<Link>` di `Home.tsx` adalah 3 `BlogCard` baris `:420` yang disembunyikan di mobile (`hidden md:block`, baris `:404`).
- **Dampak:** Dari Beranda `/`, tidak ada satu pun `<a href>` menuju `/faraidh`, `/zakat`, `/hafalan`, `/mushaf`, `/hede`, `/amal`, `/sholat`, `/scanner`, atau `/blog`. Seluruh halaman fitur efektif menjadi *orphan pages* bagi crawl graph mobile-first.
- **Rekomendasi:** Ganti seluruh navigasi rute di `Home.tsx` dan `BottomNav.tsx` dengan `<Link to="...">`, tampilkan tautan artikel di mobile, dan tambahkan daftar tautan fitur utama di Footer.

### [SEO-KRITIS-2] Soft-404 Massal pada URL Tak Dikenal & Slug Blog Tidak Ditemukan
- **Bukti:** `src/App.tsx:107` (`<Route path="*" element={<Home />} />`), `public/_redirects:3` (`/* /index.html 200`), `src/hooks/usePageMetadata.tsx:100` (`canonicalUrl = ${SITE_URL}${location.pathname}`), dan `src/pages/BlogPostPage.tsx:58-74` (UI "Artikel Tidak Ditemukan" tanpa `noindex`). Terverifikasi live HTTP 200 di `https://nizamy.com/halaman-tidak-ada-404`.
- **Dampak:** URL rusak/acak mengembalikan HTTP 200 dengan self-referencing canonical ke URL rusak itu sendiri, mencemari indeks dan membuang crawl budget.
- **Rekomendasi:** Buat `<NotFoundPage />` dengan `<meta name="robots" content="noindex, follow" />` untuk `*`, tambahkan `noindex, follow` saat `BlogPostPage` gagal memuat artikel, dan layani HTTP 404 asli di edge bila memungkinkan.

### [SEO-KRITIS-3] Konflik Canonical Trailing Slash & Duplikasi Tag `<head>`
- **Bukti:**
  - Live Cloudflare Pages melakukan **308** dari `/faraidh` -> `/faraidh/`, selaras dengan `scripts/prerender.mjs:260-266` dan sitemap (`/faraidh/`).
  - Namun `src/hooks/usePageMetadata.tsx:100` mengikuti `location.pathname` apa adanya (sering tanpa trailing slash), dan `src/pages/BlogPage.tsx:52` menulis `<link rel="canonical" href="https://nizamy.com/blog" />` tanpa trailing slash.
  - Tag statis di `index.html:21,31,46-60` tidak memakai `data-rh="true"`, sehingga `react-helmet-async` menambahkan tag duplikat (2 `<link rel="canonical">`, 2 `<meta name="description">`, 2 `og:*`).
  - `src/App.tsx:71` merender `<PageHead />` global sementara `BlogPage.tsx:46` dan `BlogPostPage.tsx:95` juga merender `<Helmet>` sendiri (konflik metadata ganda).
- **Rekomendasi:** Tetapkan satu konvensi trailing slash konsisten (selaras dengan redirect 308 hosting: dengan trailing slash untuk rute direktori), beri `data-rh="true"` pada tag statis `index.html`, dan pastikan hanya satu `<Helmet>` aktif per rute.

### [SEO-KRITIS-4] Bug Regex `scripts/prerender.mjs` Menghapus 3 Tag `<link rel="preconnect">`
- **Bukti:** `scripts/prerender.mjs:263-266` memakai `/<link rel="canonical" href=".*?">/s`. Karena canonical di `index.html:21` ditutup dengan `" />` (bukan `">`), regex menelan semua karakter hingga `">` pada tag preconnect berikutnya. Hasil aktual di `dist/faraidh/index.html:22-24`, `dist/blog/index.html:22-24`, dan `dist/amal/index.html:22-24` hanya menyisakan **2 dari 5** preconnect.
- **Rekomendasi:** Ubah regex menjadi `/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i` dan terapkan pola `[^"]*` untuk seluruh regex meta di `prerender.mjs`.

### [SEO-KRITIS-5] Sitemap Statis Terpotong 20 Artikel (26 Artikel Terbit Hilang di Live!)
- **Bukti:** `scripts/generate-sitemap.mjs:46` meminta `?per_page=100`, tetapi `api/posts.php:82` dan `cloudflare/worker/api-worker.js:275` membatasi `per_page <= 20`. `cloudflare/worker/wrangler.api.toml:20-26` hanya merutekan `/api/sitemap.php` (bukan `/sitemap.xml`), dan `public/robots.txt:4` justru memblokir `/api/`. Terverifikasi live: `/sitemap.xml` = **30 URL**, `/api/sitemap.php` = **56 URL** (`total: 46` artikel).
- **Rekomendasi:** Arahkan route Worker `nizamy.com/sitemap.xml` ke `handleSitemap(env)` langsung dari D1, **atau** ubah `generate-sitemap.mjs` agar mengiterasi seluruh halaman pagination (`page=1..total_pages`). Tambahkan `<lastmod>` valid untuk halaman statis.

### [SEO-KRITIS-6] Artikel Blog (`/blog/:slug`) Tidak Di-Prerender / SSR
- **Bukti:** `scripts/prerender.mjs:18-206` hanya memproses 9 rute statis. Verifikasi live pada `https://nizamy.com/blog/cara-menghitung-zakat-maal-simpanan-emas-investasi-20261120` mengembalikan HTML homepage (`canonical: https://nizamy.com/`).
- **Dampak:** Share tautan ke WhatsApp/Facebook/X/Telegram/LinkedIn selalu menampilkan preview homepage, dan bot yang gagal/lambat merender JS mengindeks URL artikel dengan metadata homepage.
- **Rekomendasi:** Gunakan Cloudflare Worker / Pages Function middleware untuk `/blog/*` yang menyuntikkan `<title>`, meta, OG/Twitter, JSON-LD `Article`, dan konten HTML artikel langsung dari D1 (edge SSR).

### [SEO-KRITIS-7] Homepage Hanya Berisi Placeholder & Tanpa `<h1>`/`<h2>` Setelah Hydrate
- **Bukti:** `index.html:145-153` & live `https://nizamy.com/` hanya memuat `<h1>NIZAMY: Aplikasi Islam</h1><p>Memuat aplikasi... Mohon tunggu sebentar.</p>`. Setelah React mount, `src/features/home/Home.tsx` tidak memiliki `<h1>` maupun `<h2>` (langsung `<h3>` di `:161,204,236` dan `<h4>` di `:368,407`) serta merender nested `<main>` di `:303`.
- **Rekomendasi:** Tambahkan satu `<h1>` deskriptif dan `<h2>` hierarkis di `Home.tsx`, hapus nested `<main>`, dan isi ringkasan statis + tautan fitur di `index.html` (atau prerender `/`).

### [SEO-KRITIS-8] Pelanggaran Pedoman `FAQPage` & Duplikasi JSON-LD
- **Bukti:** `src/features/faraidh/FaraidhCalculator.tsx:71` dan `src/features/zakat/ZakatCalculator.tsx:336` menyembunyikan `<FAQ>` di mobile (`hidden lg:block`), tetapi `usePageMetadata.tsx:162-171` selalu menyuntikkan schema `FAQPage`. Selain itu `scripts/prerender.mjs:39-57,81-99` menyuntikkan `FAQPage` (2 pertanyaan berbeda) tanpa menampilkan teks FAQ di HTML statis, dan `index.html:103-138` menempelkan `SoftwareApplication` di `<head>` semua halaman (sehingga duplikat di `/` dan muncul di halaman artikel).
- **Rekomendasi:** Tampilkan komponen `FAQ` di mobile maupun desktop; pindahkan schema `SoftwareApplication` khusus ke `/` saja; gunakan satu sumber data `FAQPage` yang cocok persis dengan teks yang tampil di layar.

---

## 3. Temuan TINGGI (12 Temuan)

1. **[SEO-TINGGI-1] `document.title` imperatif menimpa Helmet di `/mushaf`:** `src/features/mushaf/MushafApp.tsx:86-97` menimpa title menjadi `"NIZAMY Mushaf - NIZAMY"` saat tanpa `?surah=`. Ditemukan juga dead hook `usePrayerMetadata.ts` dan pemanggilan ganda `usePageMetadata()` (`useAppInitialization.ts:16` + `PageHead`).
2. **[SEO-TINGGI-2] Dimensi `og:image` salah & `property="twitter:*"`:** `public/images/logo_nizamy.png` berukuran asli **578x578 px**, tetapi `index.html:52-54` dan `prerender.mjs:276-283` mengklaim `1200x630`. Twitter tags memakai `property` alih-alih `name="twitter:*"`, dan `BlogPostPage.tsx` tidak menyertakan Twitter tags.
3. **[SEO-TINGGI-3] Viewport memblokir zoom:** `index.html:6-7` (terverifikasi live): `maximum-scale=1.0, user-scalable=no`. Hapus agar lolos Lighthouse Accessibility & WCAG 1.4.4.
4. **[SEO-TINGGI-4] Pagination, kategori, & pencarian Blog tidak punya URL crawlable:** `BlogPage.tsx:11-13`, `BlogPagination.tsx:16-24`, `BlogCategoryFilter.tsx:66-105` memakai `useState` + `<button>`. Googlebot hanya melihat **7 artikel pertama** (`per_page: 7`) dari `/blog/`.
5. **[SEO-TINGGI-5] Kanibalisasi konten & duplikasi topik Auto-Blog (sudah terjadi di live!):** `scripts/auto-blog-nizamy.php:117-166,435-445` hanya punya pool 36 topik dan mereset `topic_history` setelah 60 hari, lalu menambah suffix tanggal `-YYYYMMDD` saat slug bentrok. Bukti di `dist/sitemap.xml`:
   - `menghitung-harta-warisan-4-langkah-sesuai-syariah-islam` vs `menghitung-harta-warisan-panduan-syariah-praktis` (duplikat intent waris).
   - `zakat-emas-dan-perak-nisab-terbaru-dan-perhitungannya` vs `panduan-lengkap-zakat-emas-dan-perak-nisab-terbaru-cara-hitung` (duplikat intent zakat emas).
   - `cara-menghitung-zakat-maal-simpanan-emas-investasi-20261120` (suffix tanggal).
6. **[SEO-TINGGI-6] Edit judul artikel otomatis mengubah `slug` tanpa redirect 301:** `api/posts.php:205-213` dan `cloudflare/worker/api-worker.js:389-399`. Mengubah typo kecil langsung memutus URL lama yang sudah terindeks.
7. **[SEO-TINGGI-7] Internal link auto-blog timpang & rawan menyisipkan `<a>` di heading:** `scripts/auto-blog-nizamy.php:44-70,267,487` tidak menyertakan `/mushaf`, `/sholat`, `/amal`, `/scanner`, inkonsisten trailing slash, memakai `rel="noopener"` di internal link, dan regex rentan cocok di dalam `<h2>`/`<h3>`.
8. **[SEO-TINGGI-8] `robots.txt` tidak menyebut `/admin.html`:** `public/robots.txt:3` hanya `Disallow: /admin/` padahal file ada di `/admin.html` (live 308 -> `/admin`). Selaraskan dengan header `X-Robots-Tag: noindex, nofollow`.
9. **[SEO-TINGGI-9] Typo serius di prerender produksi:** `scripts/prerender.mjs:159` & `dist/hede/index.html` memuat **"roadmap hijacking"** (seharusnya "roadmap hijrah"); `prerender.mjs:115` ("menguhari", "mengauthadinya", "pelacatan level"); `prerender.mjs:193` ("berbelan"); `auto-blog-nizamy.php:123` ("Kelarga"). Sangat merusak E-E-A-T di topik YMYL (keuangan & agama).
10. **[SEO-TINGGI-10] Panjang title & meta description keluar rentang optimal & tidak sinkron:**
    - Title > 60 karakter: `/` (`index.html:20`, **74 char**, beda dari `usePageMetadata.tsx:76` yang 54 char), `/faraidh` (**67 char**).
    - Title < 50 karakter: `/sholat` (**43 char**), `/zakat` (**48 char**).
    - Meta description di luar 120-160 karakter: `/` (**163 char**), `/faraidh` prerender (**114 char** vs Helmet 140 char), `/hafalan` (**111 char**), `/amal` (**109 char**), `/sholat` (**113 char**), `/scanner` (**96 char**).
11. **[SEO-TINGGI-11] `/mushaf` awal & `/scanner` tanpa `<h1>` + ketidakjujuran metadata:** `SurahSelection.tsx` (0 `<h1>` sebelum pilih surah), `HalalScanner.tsx` (0 `<h1>`), serta klaim `"Cek Barcode - Sertifikasi MUI"` (`/scanner`) dan `"& Penghasilan"` (`/zakat`) bertentangan dengan fitur aktual.
12. **[SEO-TINGGI-12] `BreadcrumbList` hilang di `BlogPostPage.tsx` & `Article` schema kurang lengkap:** `usePageMetadata.tsx:122` mengecualikan `/blog/` tanpa pengganti di `BlogPostPage.tsx:111-121`; `author` di-hardcode `"Organization"` (seharusnya `"Person"` untuk nama individu seperti `"Arief"`), tanpa `publisher.logo`, `mainEntityOfPage` berupa string, dan tanpa fallback `image`.

---

## 4. Temuan SEDANG (10 Temuan)

1. **[SEO-SEDANG-1]** Duplikat `<link rel="manifest" href="/manifest">` (`index.html:42`) menghasilkan request rusak ke SPA fallback.
2. **[SEO-SEDANG-2]** Gambar tanpa `width`/`height` & optimasi LCP/CLS: `BlogArticleHeader.tsx:34-38` (tanpa `aspect-[16/9]` maupun `fetchPriority="high"`), `BlogCard.tsx:20-25` (`featured` card ikut `loading="lazy"`), dan ikon fitur `Home.tsx`.
3. **[SEO-SEDANG-3]** Google Fonts render-blocking (`index.html:64-72`): `Amiri` memakai `display=block` (FOIT), `Lexend` + `Source Sans 3` dimuat global meski hanya untuk `/blog`, plus preconnect mati ke `cdn-icons-png.flaticon.com` (`index.html:27`).
4. **[SEO-SEDANG-4]** `lastmod` tidak akurat: `public/sitemap.xml` hardcoded `2026-08-12`, sedangkan `generate-sitemap.mjs:28,38` menulis tanggal build untuk semua halaman statis.
5. **[SEO-SEDANG-5]** Query `/mushaf?surah=X&ayah=Y` selalu canonical ke `/mushaf` (aman dari index bloat `?q=`, tetapi belum punya clean URL `/mushaf/:slug` bila kelak ingin menargetkan kata kunci nama surat).
6. **[SEO-SEDANG-6]** `DOMPurify` di `BlogPostPage.tsx:78-80` mengizinkan `'h1'` dalam isi artikel (berisiko multiple `<h1>`).
7. **[SEO-SEDANG-7]** `BlogArticleContent.tsx` tidak punya blok CTA/jembatan tautan internal kontekstual berbasis kategori ke fitur Nizamy (tautan hanya bergantung regex auto-blog).
8. **[SEO-SEDANG-8]** `src/hooks/useBlogPosts.ts:43-49` melakukan polling API setiap 30 detik di halaman publik.
9. **[SEO-SEDANG-9]** `scripts/prerender.mjs:167-206` belum menyertakan `WebApplication` schema untuk `/amal`, `/sholat`, `/scanner`, dan `CollectionPage`/`Blog` untuk `/blog`.
10. **[SEO-SEDANG-10]** `scripts/verify-seo-fix.mjs:1-66` memberi false green karena tidak memeriksa preconnect terhapus, dimensi `og:image`, typo `"roadmap hijacking"`, placeholder `dist/index.html`, maupun batas 20 URL sitemap.

---

## 5. Temuan RENDAH (5 Temuan)

1. **[SEO-RENDAH-1]** `<meta name="keywords">` stuffed (`index.html:33-34`) sudah tidak digunakan Google untuk ranking.
2. **[SEO-RENDAH-2]** Belum ada `og:site_name` dan `og:locale` (`id_ID`).
3. **[SEO-RENDAH-3]** `BreadcrumbList` memakai segmen path mentah (`Hede`, `Faraidh`, `Amal`) tanpa label deskriptif dan tanpa trailing slash konsisten.
4. **[SEO-RENDAH-4]** `.DS_Store` ikut tersalin di `public/`, `public/images/`, dan `dist/`.
5. **[SEO-RENDAH-5]** `BlogGrid.tsx:66-74` memakai `<div>` alih-alih `<h2>` sehingga melompat `H1 -> H3` pada `BlogCard.tsx:48`.

---

## 7. Status Eksekusi Perbaikan (25 Desember 2026)

| ID / Area | Status | Ringkasan Perubahan |
| :--- | :--- | :--- |
| `SEO-KRITIS-1` Navigasi dapat dirayapi | `[SELESAI]` | Seluruh navigasi rute di `Home.tsx`, `BottomNav.tsx`, dan Footer `Layout.tsx` diubah ke `<Link to="...">`; Artikel Terbaru juga tampil di mobile. |
| `SEO-KRITIS-2` Soft-404 | `[SELESAI]` | `NotFoundPage.tsx` (`noindex, follow`) dipasang pada `*` di `App.tsx`; `BlogPostPage.tsx` memberi `noindex, follow` saat artikel tidak ditemukan. *(HTTP 404 asli untuk URL acak di edge tetap butuh konfigurasi Cloudflare Pages/Worker.)* |
| `SEO-KRITIS-3` Konflik canonical & dual Helmet | `[SELESAI]` | Konvensi trailing slash diselaraskan (direktori pakai `/`, artikel blog tanpa `/`); `data-rh="true"` ditambahkan di `index.html`; `PageHead` skip rute `/blog` dan 404. |
| `SEO-KRITIS-4` Bug regex preconnect di `prerender.mjs` | `[SELESAI]` | Regex diperbaiki menggunakan `[^"]*` sehingga seluruh 5 `<link rel="preconnect">` tetap utuh di `dist/*/index.html`. |
| `SEO-KRITIS-5` Sitemap terpotong 20 artikel | `[SELESAI - PERLU DEPLOY]` | `scripts/generate-sitemap.mjs` memakai pagination loop penuh (`page=1..total_pages`) + XML escaping + hapus `/scanner/`; `api-worker.js` `handleSitemap` juga memakai XML escaping & hapus `/scanner/`. **Catatan:** routing `nizamy.com/sitemap.xml` langsung ke Worker dinamis masih perlu disetel di dashboard Cloudflare agar artikel cron baru langsung muncul tanpa rebuild. |
| `SEO-KRITIS-6` Prerender artikel blog `/blog/:slug` | `[SELESAI]` | `scripts/prerender.mjs` diperluas untuk mem-prerender seluruh `/blog/:slug/index.html` (metadata, OG/Twitter, JSON-LD `Article`, fallback aman bila offline saat build lokal). |
| `SEO-KRITIS-7` Homepage placeholder & tanpa `<h1>`/`<h2>` | `[SELESAI]` | `index.html` diisi ringkasan & tautan `<a href>` fitur utama; `Home.tsx` memiliki satu `<h1>` + `<h2>` hierarkis tanpa nested `<main>`. |
| `SEO-KRITIS-8` `FAQPage` & duplikasi JSON-LD | `[SELESAI]` | `<FAQ>` ditampilkan di mobile & desktop pada `/faraidh` dan `/zakat`; `SoftwareApplication` dihapus dari `index.html` (hanya di `/`). |
| `SEO-TINGGI-1` s/d `SEO-TINGGI-12` | `[SELESAI SEBAGIAN]` | `document.title` imperatif di `/mushaf` diperbaiki; `og:image` diselaraskan ke dimensi asli `578x578`; `name="twitter:*"` diperbaiki; pinch-zoom dibuka; pagination & kategori Blog memakai URL searchParams + `<Link>`; typo `"roadmap hijacking"` dll. dihapus; slug immutable saat edit judul; `robots.txt` mencakup `/admin.html`; `BreadcrumbList` & `Article` schema dilengkapi di `BlogPostPage.tsx`. Konsolidasi artikel duplikat yang sudah terbit & penghentian reset topic pool auto-blog masih tertunda. |
| `SEO-SEDANG-1` s/d `SEO-SEDANG-10` | `[SELESAI SEBAGIAN]` | Duplikat manifest dihapus; `width`/`height` & `aspect-[16/9]` + `fetchPriority="high"` ditambahkan di `BlogArticleHeader` & `BlogCard`; fonts `display=swap` & preconnect mati dihapus; `'h1'` dihapus dari `DOMPurify`; blok CTA kontekstual ditambahkan di `BlogPostPage.tsx`; polling 30 detik di `useBlogPosts.ts` dihapus; `CollectionPage`/`WebApplication` schema dilengkapi di `prerender.mjs`. |
| `SEO-RENDAH-1` s/d `SEO-RENDAH-5` | `[SELESAI]` | `<meta name="keywords">` stuffed dihapus; `og:site_name`/`og:locale` ditambahkan; label breadcrumb deskriptif; `.DS_Store` dihapus; `BlogGrid.tsx` memakai `<h2>`. |

---

## 6. Roadmap Perbaikan SEO Berurutan Prioritas

### Fase 1: Technical Blockers
1. Ubah navigasi rute di `Home.tsx`, `BottomNav.tsx`, dan Footer `Layout.tsx` menjadi `<Link to="...">` yang dapat dirayapi (`SEO-KRITIS-1`).
2. Seragamkan trailing slash canonical, perbaiki regex canonical di `scripts/prerender.mjs:263-266`, tambah `data-rh="true"` pada `index.html`, aktifkan satu `<Helmet>` per rute, dan hapus `document.title` di `MushafApp.tsx` (`SEO-KRITIS-3`, `SEO-KRITIS-4`, `SEO-TINGGI-1`).
3. Ganti `<Route path="*">` dengan `<NotFoundPage />` ber-`noindex`, tambah `noindex` untuk blog 404, dan hentikan perubahan `slug` otomatis saat edit judul (`SEO-KRITIS-2`, `SEO-TINGGI-6`).
4. Arahkan `/sitemap.xml` ke Cloudflare Worker `handleSitemap(env)` (atau fix pagination `generate-sitemap.mjs`) agar seluruh 46+ artikel terbit masuk sitemap (`SEO-KRITIS-5`).

### Fase 2: Indexing Blog & Mobile-First Schema
5. Tambahkan edge SSR / prerender untuk `/blog/:slug` agar crawler sosial dan Googlebot menerima metadata, JSON-LD `Article`, `BreadcrumbList`, dan isi artikel utuh (`SEO-KRITIS-6`, `SEO-TINGGI-12`).
6. Tampilkan `<FAQ>` di mobile pada `/faraidh` & `/zakat` dan hapus duplikasi JSON-LD `SoftwareApplication`/`FAQPage` (`SEO-KRITIS-8`).
7. Jadikan pagination dan filter kategori Blog memakai URL & `<Link>` yang dapat dirayapi (`SEO-TINGGI-4`).

### Fase 3: On-Page, Core Web Vitals, & Kualitas Konten
8. Hapus `maximum-scale=1.0, user-scalable=no`, hapus duplikat `<link rel="manifest" href="/manifest">`, buat `og-nizamy.png` **1200x630**, ubah `property="twitter:*"` ke `name="twitter:*"`, tambahkan `<h1>` di `Home.tsx`/`SurahSelection.tsx`/`HalalScanner.tsx`, dan hapus nested `<main>` (`SEO-KRITIS-7`, `SEO-TINGGI-2`, `SEO-TINGGI-3`, `SEO-TINGGI-11`, `SEO-SEDANG-1`).
9. Perbaiki typo `"roadmap hijacking"` dll. di `prerender.mjs` & `auto-blog-nizamy.php`; rapikan panjang title (50-60 char) dan description (120-160 char); selaraskan klaim `/scanner` dan `/zakat` (`SEO-TINGGI-9`, `SEO-TINGGI-10`).
10. Hentikan reset topic pool 36 topik auto-blog, konsolidasikan artikel duplikat dengan 301 redirect, tambahkan CTA kontekstual manual di `BlogArticleContent.tsx`, dan perbaiki dimensi gambar/LCP (`SEO-TINGGI-5`, `SEO-TINGGI-7`, `SEO-SEDANG-2`, `SEO-SEDANG-3`, `SEO-SEDANG-7`).
