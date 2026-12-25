# Audit Kode, Keamanan, Storage, & Build: Nizamy

Tanggal audit: 25 Desember 2026
Cakupan: `api/`, `cloudflare/`, `scripts/`, `src/`, konfigurasi server/header (`Caddyfile`, `nginx.conf`, `public/.htaccess`, `public/_redirects`), `package.json`, `tsconfig.json`, `dist/`, dan verifikasi header live `https://nizamy.com`.
Catatan keamanan dokumen: **Tidak ada nilai rahasia mentah** yang dituliskan dalam laporan ini (seluruh kredensial disensor `[REDACTED]`).

---

## 1. Ringkasan Eksekutif & Matriks Keparahan

| Tingkat Keparahan | Jumlah Temuan | Sorotan Utama |
| :--- | ---: | :--- |
| **KRITIS** | 4 | Auth bypass `GET /api/posts.php?status=draft\|archived` (PHP & Cloudflare Worker produksi); `scripts/auto-blog-nizamy.php` tanpa autentikasi & CLI guard dikomentari; kelemahan fatal autentikasi PHP legacy; kredensial live di `.env.local` (`VITE_API_KEY`) & `api/.env` dengan risiko kebocoran ulang. |
| **TINGGI** | 10 | Stored/DOM XSS di `PostEditor.tsx` & `SurahSelection.tsx`; sanitizer kustom lemah `sanitizeTafsirHtml`; **header keamanan produksi lemah (nihil CSP, `X-Frame-Options`, `Permissions-Policy`, `public/_headers` hilang)**; kebocoran error internal di produksi; `CURLOPT_SSL_VERIFYPEER => false`; bug `Home.tsx` membaca `localStorage` bukan IDB; `importData` tanpa allowlist & salah routing; 6 bug `public/sw.js`; konflik `idb-keyval` di `useIndexedDB.ts`; `/admin.html` terbuka di origin utama. |
| **SEDANG** | 10 | Phantom dependency `dompurify`; bug UTC & `localStorage` di `prayer.service.ts`; `JSON.parse` tanpa `try-catch` di `ZakatCalculator.tsx`; rate limiting fail-open/race + timing username enumeration; `useLocalStorage` stale closure & `ErrorBoundary` produksi; `generate-sitemap.mjs` terpotong 20 post + tanpa XML escaping; `GEMINI_MODEL` autoblog perlu verifikasi; duplikasi arsitektur lintas repo; edge-case `api/posts.php` & `api-worker.js`; **`npx tsc --noEmit` gagal (exit code 2)**. |
| **RENDAH** | 4 | 10 file dead code + `home/constants.ts` + `debug-test.mjs`; dependensi tak terpakai/redundan; `dist/` stale + `.DS_Store` + `tsconfig.json` tanpa `strict: true`; catatan `wrangler.*.toml` & cron docs mismatch. |

---

## 2. Keamanan & Rahasia

### [CODE-KRITIS-1] Authentication Bypass Daftar Artikel Draft & Archived (PHP & Cloudflare Worker Produksi)
- **Bukti:** `cloudflare/worker/api-worker.js:289-301` (aktif di produksi) dan `api/posts.php:95-102` (legacy PHP).
- **Detail:** Pemeriksaan `requireAuth()` hanya dijalankan ketika `status === 'all'`. Untuk nilai selain `'published'` dan `'all'` (misalnya `GET /api/posts.php?status=draft` atau `?status=archived`), cabang `else` langsung memfilter `status = ?` **tanpa autentikasi**.
- **Dampak:** Siapa pun dapat membaca daftar metadata dan ringkasan artikel draf maupun arsip tanpa login.
- **Rekomendasi:** Wajib panggil `requireAuth()` untuk semua nilai `status !== 'published'`, dan validasi `status` terhadap whitelist `['published', 'draft', 'archived', 'all']`.

### [CODE-KRITIS-2] `scripts/auto-blog-nizamy.php` Terbuka Tanpa Autentikasi Web & CLI Guard Dikomentari
- **Bukti:** `scripts/.htaccess:1` (`# No restrictions — script guards itself via CRON_SECRET`), `scripts/auto-blog-nizamy.php:19-24` (CLI-only guard dikomentari seluruhnya), dan tidak ada satu pun pengecekan `CRON_SECRET` di file tersebut.
- **Dampak:** Jika folder `scripts/` masih terpasang di webroot hosting legacy, permintaan HTTP publik langsung memicu panggilan Gemini API, Unsplash API, dan publikasi artikel baru (`Denial of Wallet` & pencemaran konten).
- **Rekomendasi:** Hapus `scripts/auto-blog-nizamy.php` dari hosting web (karena sudah dimigrasi ke `nizamy-autoblog` Cron Worker), atau aktifkan kembali CLI guard dan blokir akses HTTP via `scripts/.htaccess` (`Require all denied`).

### [CODE-KRITIS-3] Kelemahan Fatal Autentikasi Backend PHP Legacy
- **Bukti:** `api/config.php:44,134-142`, `api/auth.php:101-105`, dan `api/schema.sql:67-69`.
- **Detail:**
  1. Jika `API_SECRET` kosong (`''`), header `Authorization: Bearer ` menghasilkan `$token = ''` sehingga lolos `requireAuth()`.
  2. Perbandingan token memakai `$token !== API_SECRET` (rentan timing attack), bukan `hash_equals()`.
  3. Login mengembalikan `API_SECRET` mentah sebagai token statis tanpa kadaluwarsa/rotasi.
  4. `api/schema.sql:67-69` memuat seed admin default (`admin` + hash bcrypt `$2y$10$tZ26Y...[REDACTED]` + komentar password plaintext).
- **Rekomendasi:** Jika `api/` sudah digantikan Cloudflare Worker, arsipkan/hapus dari server produksi. Bila masih dipakai, tolak `API_SECRET === ''`, gunakan `hash_equals()`, terapkan HMAC token ber-expiry, dan hapus seed password default dari `api/schema.sql`.

### [CODE-KRITIS-4] Risiko Tinggi Rahasia Live di `.env.local` (`VITE_API_KEY`) & `api/.env`
- **Bukti:** `.env.local:1` (`VITE_API_KEY=[REDACTED]`, nilai sama dengan `GEMINI_API_KEY` di `api/.env:9`), `api/.env:1-10` (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS=[REDACTED]`, `API_SECRET=[REDACTED]`, `GEMINI_API_KEY=[REDACTED]`, `UNSPLASH_KEY=[REDACTED]`), `src/vite-env.d.ts:4` (`readonly VITE_API_KEY: string`), dan `vite.config.ts:7` (`loadEnv` tak terpakai).
- **Verifikasi kebocoran:** `.env.local` dan `api/.env` berstatus **git-ignored** (`.gitignore:25,32`) dan **tidak masuk ke bundel `dist/` saat ini**. Namun karena riwayat git pernah mengalami kebocoran API key (`commit 203104b fix gemini api leak`), menyimpan kunci live dengan awalan `VITE_` tetap sangat berisiko ikut terbundel ke publik akibat satu referensi tak sengaja.
- **Rekomendasi:** Hapus `VITE_API_KEY` dari `.env.local` dan `src/vite-env.d.ts:4`; hapus `loadEnv` dari `vite.config.ts:7`; rotasi kunci di `api/.env` bila pernah terekspos atau sudah tidak diperlukan.

### [CODE-TINGGI-1] Stored/DOM XSS di Admin Preview & Pencarian Mushaf
- **Bukti:** `src/admin/components/PostEditor.tsx:94` (`dangerouslySetInnerHTML={{ __html: form.content }}` tanpa sanitasi), `src/features/mushaf/components/SurahSelection.tsx:303` (`dangerouslySetInnerHTML={{ __html: res.text }}` dari API eksternal `api.quran.com` tanpa sanitasi), dan `src/admin/lib/api.ts:5` (token admin di `localStorage` `nizamy_admin_token`).
- **Dampak:** HTML berbahaya di artikel auto-blog atau kompromi API eksternal dapat mengeksekusi skrip di origin `nizamy.com` dan mencuri `nizamy_admin_token` dari `localStorage`.
- **Rekomendasi:** Sanitasi keduanya memakai `DOMPurify.sanitize(...)` (di `SurahSelection.tsx` cukup izinkan tag highlight minimal seperti `<em>`).

### [CODE-TINGGI-2] Sanitizer HTML Kustom Lemah (`sanitizeTafsirHtml`) & Tanpa Validasi Skema URL
- **Bukti:** `src/features/mushaf/logic/mushaf.service.ts:56-116` (dipakai `KamusSheet.tsx:303`), `src/components/blog/UnsplashCredit.tsx:13,39`, `api/posts.php:176-180`, `cloudflare/worker/api-worker.js:354-358`, dan `src/services/pdf.service.ts:96-139` (`doc.write` ke iframe same-origin tanpa atribut `sandbox`, meski komentar menyebut "Sandboxed Iframe").
- **Detail:** Di `sanitizeTafsirHtml`, baris `80` memeriksa `attr.name.startsWith('javascript:')` padahal skema `javascript:` berada di `attr.value`; baris `95` memakai `span.innerHTML = el.innerHTML`; blacklist tag baris `99` melewatkan `SVG`, `MATH`, `TEMPLATE`, `NOSCRIPT`. Backend menerima `featured_image_url`, `photographer_url`, dan `unsplash_url` tanpa validasi protokol `https:`/`http:`.
- **Rekomendasi:** Ganti seluruh `sanitizeTafsirHtml` dengan `DOMPurify.sanitize(...)`, validasi skema URL di backend & `UnsplashCredit.tsx`, serta tambahkan atribut `sandbox` bila iframe PDF tetap dipakai.

### [CODE-TINGGI-3] Header Keamanan Produksi Lemah (Terverifikasi Live di `https://nizamy.com`)
- **Bukti file:** `public/_headers` **tidak ada** (Cloudflare Pages mengabaikan `public/.htaccess`, `Caddyfile`, dan `nginx.conf`). `Caddyfile:1-15` dan `nginx.conf:1-26` memiliki **0 header keamanan**. `public/.htaccess:37-42` hanya memuat 3 header dasar tanpa CSP, HSTS, atau `Permissions-Policy`.
- **Bukti live `https://nizamy.com/` (25 Des 2026):**
  - Ada: `strict-transport-security: max-age=15552000; includeSubDomains`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`.
  - **Hilang:** `Content-Security-Policy` (CSP), `X-Frame-Options`, `Permissions-Policy`.
  - **Kurang tepat:** `access-control-allow-origin: *` terkirim pada dokumen HTML utama.
- **Bukti live `https://nizamy.com/api/health.php`:** CORS sudah ketat (`access-control-allow-origin: https://nizamy.com`), `x-content-type-options: nosniff` ada, namun `cloudflare/worker/api-worker.js:48-56` & `gemini-worker.js:64-72` perlu menambahkan `Cache-Control: no-store` untuk endpoint autentikasi dan draf admin.
- **Rekomendasi:** Tambahkan `public/_headers` untuk Cloudflare Pages (CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan `X-Robots-Tag: noindex, nofollow` + `Cache-Control: no-store` untuk `/admin.html`).

### [CODE-TINGGI-4] Kebocoran Informasi Error Internal di Produksi
- **Bukti:** `api/auth.php:9-11,24-29` (`display_errors=1`, mengembalikan `$e->getMessage()`), `api/posts.php:13-25`, `api/gemini.php:20-32` (error handler tidak mengecek `error_reporting()`, sehingga `@mkdir`/`@fopen` di baris `215-217` tetap memicu 500 JSON alih-alih fail-open), `api/config.php:48-61` (object `debug`), `cloudflare/worker/api-worker.js:618-622` (`message: String(err?.message ?? err)` dapat membocorkan detail D1/SQLite), dan `scripts/auto-blog-nizamy.php:6,765` (path cPanel & username sistem).
- **Rekomendasi:** Matikan `display_errors`, hapus `message`/`file`/`line`/`debug` dari respons 500 publik baik di PHP maupun `api-worker.js`, dan simpan detail hanya di log server/Worker.

### [CODE-TINGGI-5] Validasi TLS Dimatikan & API Key di Query String (`auto-blog-nizamy.php`)
- **Bukti:** `scripts/auto-blog-nizamy.php:132,140,179,206,271` (`CURLOPT_SSL_VERIFYPEER => false`, dan `GEMINI_API_KEY` dikirim lewat query string `?key=...`).
- **Rekomendasi:** Hapus file legacy dari webroot bila tidak dipakai, atau aktifkan `CURLOPT_SSL_VERIFYPEER => true` dan kirim kunci melalui header `x-goog-api-key` seperti pada `autoblog-worker.js`.

### [CODE-TINGGI-10] `admin.html` Terbuka Publik di Origin Utama Tanpa Proteksi Tambahan
- **Bukti:** `vite.config.ts:16-19`, `public/_redirects:1-3`, `dist/admin.html`, live `https://nizamy.com/admin.html` (HTTP 308 -> `/admin`), `src/admin/AdminApp.tsx:8`, dan `src/admin/lib/api.ts:24-28`.
- **Detail:** Panel admin berbagi origin dengan situs publik (XSS di mana pun bisa membaca token admin). `AdminApp.tsx:8` hanya mengecek `!!getToken()` tanpa memvalidasi via `GET /api/auth.php`, dan `api.ts:25` hanya menghapus token pada `401` (tidak pada `403` dari `api/config.php:141`).
- **Rekomendasi:** Lindungi `/admin.html` dan `/api/auth.php` dengan Cloudflare Access (Zero Trust) atau pisahkan ke subdomain khusus, validasi token saat mount, dan tangani status `401`/`403`.

---

## 3. Penanganan Error, Storage, & Service Worker

### [CODE-TINGGI-6] Bug Sinkronisasi Storage: `Home.tsx` Membaca Hafalan dari `localStorage`
- **Bukti:** `src/features/home/Home.tsx:40-55` membaca `localStorage.getItem('nizamy_hafalan_users')` dan `nizamy_hafalan_data_${lastUser.id}`, padahal `src/services/db.service.ts:121-156` memigrasi lalu menghapus key berawalan `nizamy_hafalan_` ke IndexedDB.
- **Dampak:** Statistik Level dan Streak Hafalan di kartu Beranda selalu `null` bagi pengguna baru maupun yang sudah melewati migrasi v2.
- **Rekomendasi:** Ubah `useHomeData` di `Home.tsx` agar membaca dari `db.service.ts` atau `hafalan.service.ts`.

### [CODE-TINGGI-7] Risiko Korupsi Data & Salah Routing pada `importData` (`data.service.ts`)
- **Bukti:** `src/features/settings/logic/data.service.ts:20-32,55,76-120`.
- **Detail:** (1) Tanpa allowlist key (dapat menimpa key sensitif seperti `nizamy_admin_token`); (2) `nizamy_hafalan_tutorial_seen` ada di `LS_KEYS`, tetapi baris `97` mengecek `key.startsWith('nizamy_hafalan_')` dan salah memasukkannya ke IndexedDB; (3) primitif JSON ditulis dengan `String(value)` tanpa `JSON.stringify` sehingga gagal di-parse `useLocalStorage`; (4) `FileReader` tanpa `onerror` (bisa hang); (5) `exportData` baris `55` `if (value)` membuang nilai falsy (`false`/`0`).
- **Rekomendasi:** Terapkan allowlist key eksplisit IDB vs `localStorage`, evaluasi `LS_KEYS` sebelum prefix check, samakan serialisasi JSON, dan pasang `reader.onerror`.

### [CODE-TINGGI-8] Enam Bug Kritis pada Service Worker (`public/sw.js`)
- **Bukti:** `public/sw.js:41-103,179-212`.
- **Detail:**
  1. `event.waitUntil(checkHafalanInBackground())` langsung selesai karena callback `indexedDB.open` tidak dibungkus `Promise`.
  2. Tidak menghormati `reminderEnabled`, `reminderTime`, dan `reminderDismissedAt` seperti `hafalan-reminder.service.ts:56-79`.
  3. Memakai tanggal UTC `new Date().toISOString().split('T')[0]` (baris `66`) sehingga jadwal WIB/WITA/WIT dini hari meleset.
  4. Tidak mengirim `postMessage({ type: 'REMINDER_SENT' })` yang ditunggu `useHafalanReminder.ts:36-40`.
  5. Koneksi IDB tidak pernah ditutup (`db.close()`) dan tidak mengecek `objectStoreNames.contains('keyval')`.
  6. Fetch handler SWR (baris `200-212`) tidak memeriksa `request.method === 'GET'` / skema `http(s):`; navigasi offline (baris `190-196`) tidak fallback ke `/index.html` untuk rute SPA; respons API offline dapat mengembalikan `undefined`.
- **Rekomendasi:** Bungkus IDB dalam `Promise` dengan `db.close()` di `finally`, samakan logika pengingat & tanggal lokal, batasi cache SWR ke `GET` + `http(s):`, dan tambahkan fallback `/index.html` untuk `mode === 'navigate'`.

### [CODE-TINGGI-9] Konflik Koneksi IndexedDB: `useIndexedDB.ts` Masih Memakai `idb-keyval`
- **Bukti:** `src/hooks/useIndexedDB.ts:3,19,44` vs `src/services/db.service.ts:6-15`.
- **Detail:** `db.service.ts` dibuat untuk menggantikan `idb-keyval` (menangani `onblocked`/`onversionchange`), tetapi `useIndexedDB.ts` masih membuka koneksi `idb-keyval` terpisah, menulis IDB sebagai side-effect di dalam state updater (dieksekusi 2x di StrictMode), dan rentan race condition saat tulis sebelum `loadFromDB()` selesai.
- **Rekomendasi:** Migrasikan `useIndexedDB.ts` ke `dbGet`/`dbSet` dari `db.service.ts`, pindahkan persistensi keluar dari updater, lalu hapus dependensi `idb-keyval`.

### [CODE-SEDANG-2] Bug Tanggal UTC & Error Handling di `prayer.service.ts`
- **Bukti:** `src/features/prayer/logic/prayer.service.ts:64,70,90,102,119,146,152,201,219`, `PrayerCalendar.tsx:11`, `PrayerScheduleList.tsx:11`, `usePrayerSchedule.ts:202`.
- **Detail:** Campuran tanggal UTC vs lokal pada cache harian; `localStorage.setItem` tanpa `try-catch`; `response.json()` tanpa cek `response.ok`; parsing jam `timeStr.split(':').map(Number)` menghasilkan `NaN` bila ada suffix zona waktu seperti `"04:32 (WIB)"`.
- **Rekomendasi:** Gunakan satu helper tanggal lokal (`getLocalYYYYMMDD`), bungkus storage dengan `try-catch`, cek `response.ok`, dan parse jam dengan regex `^(\d{1,2}):(\d{2})`.

### [CODE-SEDANG-3] `JSON.parse` & `localStorage.setItem` Tanpa `try-catch` di `ZakatCalculator.tsx`
- **Bukti:** `src/features/zakat/ZakatCalculator.tsx:46-52,62`.
- **Dampak:** Data `zakatState` rusak langsung membuat `/zakat` crash saat mount.
- **Rekomendasi:** Bungkus keduanya dalam `try-catch` dengan fallback `initialZakatState`.

### [CODE-SEDANG-4] Rate Limiting Fail-Open, Race Condition, & Username Enumeration
- **Bukti:** `cloudflare/worker/api-worker.js:169-227`, `gemini-worker.js:81-98`, `api/auth.php:47-96`.
- **Detail:** KV bersifat *eventually consistent* (read-modify-write non-atomik, fail-open); `/tmp` di PHP tanpa `flock()` dan memakai `REMOTE_ADDR`; dummy hash verification dilewati saat `!user` (timing username enumeration).
- **Rekomendasi:** Gunakan Cloudflare WAF Rate Limiting untuk `/api/auth.php` dan `/api/gemini.php`, validasi tipe string pada kredensial, dan jalankan dummy hash check saat `!user`.

### [CODE-SEDANG-5] `useLocalStorage` Stale Closure & `ErrorBoundary` Error Mentah di Produksi
- **Bukti:** `src/hooks/useLocalStorage.ts:25-39` (`setValue` membaca `storedValue` langsung, bukan updater fungsional) dan `src/components/ui/ErrorBoundary.tsx:42` (menampilkan `{error?.message}` ke pengguna produksi).
- **Rekomendasi:** Gunakan functional updater di `useLocalStorage` dan batasi detail teknis error di `ErrorBoundary` hanya untuk `import.meta.env.DEV`.

---

## 4. Build, Deploy, Dead Code, & Duplikasi

### [CODE-SEDANG-1] Phantom Dependency `dompurify`
- **Bukti:** `src/pages/BlogPostPage.tsx:4` mengimpor `dompurify`, tetapi tidak terdaftar di `package.json:11-27` (hanya menumpang `optionalDependencies` milik `jspdf` di `package-lock.json:2980`).
- **Rekomendasi:** Tambahkan `dompurify` dan `@types/dompurify` secara eksplisit di `package.json`.

### [CODE-SEDANG-6] `generate-sitemap.mjs` Terpotong 20 Post & Tanpa XML Escaping
- **Bukti:** `scripts/generate-sitemap.mjs:46,58` meminta `?per_page=100`, namun `api/posts.php:85` dan `api-worker.js:275` membatasi maksimal `20`. `api/sitemap.php:55`, `api-worker.js:548`, dan `generate-sitemap.mjs:58` menyisipkan `slug` tanpa XML escaping.
- **Rekomendasi:** Loop pagination atau gunakan endpoint `/api/sitemap.php` + XML escape semua nilai URL.

### [CODE-SEDANG-7] Verifikasi `GEMINI_MODEL` Autoblog & Sanitasi Sebelum Simpan
- **Bukti:** `cloudflare/worker/autoblog-worker.js:18,472-479` dan `scripts/auto-blog-nizamy.php:125,240-251` memakai `GEMINI_MODEL = "gemini-3.6-flash"` (bandingkan `gemini-worker.js:21`: `"gemini-2.5-flash-lite"`). Selain itu, `sanitizeContent()` hanya membersihkan `&nbsp;` & markdown, bukan sanitasi HTML keamanan sebelum disimpan ke D1/MySQL.

### [CODE-SEDANG-8] Duplikasi Arsitektur & Utilitas Lintas Codebase
- **Dual Backend:** `api/*.php` dan `cloudflare/worker/*.js` menyebabkan bug keamanan (`status=draft`) ikut terporting.
- **Triple Quran API & Dual Audio CDN:** `api.alquran.cloud` (`hafalan.service.ts:1080`, `sw.js:110`), `api.quran.com` (`mushaf.service.ts:6`), `equran.id` (`mushaf.service.ts:8`); `everyayah.com` vs `audio.qurancdn.com` (cache `sw.js` timpang).
- **Duplikasi helper tanggal & PDF:** 8+ pemakaian ad-hoc `new Date().toISOString().split('T')[0]` (UTC), serta dua mesin PDF (`src/services/pdf.service.ts` html2canvas vs `src/features/hafalan/logic/pdf-export.ts` vector jsPDF).

### [CODE-SEDANG-9] Bug Edge-Case `api/posts.php` & `api-worker.js`
- **Bukti:** `api/posts.php:244-246` (warning saat `PUT` id tidak ada dengan `status=published`); `cloudflare/worker/api-worker.js:112` (`token.split(".")` tanpa cek panjang `=== 2`); `api-worker.js:194-230` (`handleLogin` tanpa cek `env.AUTH_SECRET` dan tipe string).

### [CODE-SEDANG-10] TypeScript Typecheck Gagal (`npx tsc --noEmit` Exit Code 2)
- **Bukti:** Verifikasi langsung `npx tsc --noEmit` gagal dengan 1 error di `src/features/prayer/components/PrayerScheduleList.tsx:81`:
  `ref={el => itemRefs.current[itemDateStr] = el}` -> callback ref React 19 wajib mengembalikan `void`, bukan `HTMLDivElement`.
- **Dampak:** Error tidak tertangkap saat build karena `package.json:6-10` hanya menjalankan `vite build`, tidak menjalankan `tsc --noEmit` maupun `vitest run`.
- **Rekomendasi:** Perbaiki body callback ref memakai kurung kurawal (`{ itemRefs.current[itemDateStr] = el; }`) dan tambahkan script `typecheck` & `test` di `package.json`.

### [CODE-RENDAH-1] 10 File Dead Code + `home/constants.ts` + `debug-test.mjs`
- **0 imports dari entrypoint:** `FeatureErrorBoundary.tsx` (baris `19-21` bahkan menimpa `setState` dengan `throw`), `Skeleton.tsx`, `home/components/HeaderSection.tsx`, `home/components/InstallBanner.tsx`, `useMushafInteractions.ts`, `useMushafPlayer.ts`, `useMushafSession.ts`, `usePrayerMetadata.ts`, `useVisibleAyah.ts`, dan root `debug-test.mjs`.
- **Hanya dipakai file dead code:** `src/features/home/constants.ts` (hanya dipakai `HeaderSection.tsx`).
- *(Catatan: `src/hooks/useLongPress.ts` masih aktif dipakai oleh `WordItem.tsx` dan `AyahRenderer.tsx`.)*

### [CODE-RENDAH-2] Dependensi Tidak Terpakai & Redundan di `package.json`
- `@tanstack/react-query` (`package.json:13`): 0 penggunaan.
- `idb-keyval` (`package.json:15`): hanya tersisa di `useIndexedDB.ts`.
- `lucide-react` (`package.json:17`) hanya di 3 file blog vs `react-icons` di 56 file lain.

### [CODE-RENDAH-3] `dist/` Stale, Artefak OS/Legacy, & `tsconfig.json`
- `dist/` lokal terakhir dibangun 14 Des 2026 19:21 (lebih lama dari 2 commit terakhir); `dist/.DS_Store`, `dist/images/.DS_Store`, dan `dist/.htaccess` ikut tersalin dari `public/`.
- `tsconfig.json` belum mengaktifkan `"strict": true`.

### [CODE-RENDAH-4] Catatan `wrangler.*.toml` & Dokumentasi Cron
- `cloudflare/worker/wrangler.*.toml` menyimpan `account_id`, `database_id`, dan `kv_namespaces.id` langsung (kontradiksi dengan `cloudflare/README.md:25-27`), serta blok `routes` dikomentari (berisiko route lepas bila deploy manual).
- `cloudflare/README.md:16` menulis cron `14 2 * * 3,6` padahal `wrangler.autoblog.toml:21` memakai `14 2 * * 2,5` (Selasa & Jumat).

---

## 6. Status Eksekusi Perbaikan (25 Desember 2026)

| ID / Area | Status | Ringkasan Perubahan |
| :--- | :--- | :--- |
| `CODE-KRITIS-1` Auth bypass `?status=draft\|archived` | `[SELESAI - PERLU DEPLOY]` | Dipatch di `cloudflare/worker/api-worker.js` dan `api/posts.php` (wajib `requireAuth()` untuk `status !== 'published'` + allowlist). **Perlu deploy ulang `nizamy-api` Worker** agar aktif di produksi live. |
| `CODE-KRITIS-2` `scripts/auto-blog-nizamy.php` terbuka | `[SELESAI]` | `scripts/.htaccess` diset `Require all denied` dan CLI-only guard diaktifkan kembali. |
| `CODE-KRITIS-3` Auth PHP legacy (`API_SECRET`, `hash_equals`, `schema.sql`) | `[SELESAI]` | `api/config.php` menolak secret kosong & memakai `hash_equals()`; `api/auth.php` memakai `flock()`, dummy `password_verify`, dan `display_errors = 0`; seed default admin dihapus dari `api/schema.sql`. |
| `CODE-KRITIS-4` `VITE_API_KEY` di `.env.local` | `[SELESAI - PERLU ROTASI]` | `.env.local`, `src/vite-env.d.ts`, dan `loadEnv` di `vite.config.ts` dibersihkan. **Disarankan rotasi kunci di dashboard Google/Cloudflare** sebagai kehati-hatian. |
| `CODE-TINGGI-1` & `CODE-TINGGI-2` XSS & `sanitizeTafsirHtml` | `[SELESAI]` | `PostEditor.tsx`, `SurahSelection.tsx`, dan `mushaf.service.ts` memakai `DOMPurify.sanitize`; `UnsplashCredit.tsx` & API memvalidasi protokol URL `https:`/`http:`. |
| `CODE-TINGGI-3` Header keamanan (`public/_headers`, Caddy, Nginx, `.htaccess`) | `[SELESAI - PERLU DEPLOY]` | `public/_headers` dibuat (CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `noindex`/`no-store` `/admin.html`). Header dasar ditambahkan di `Caddyfile`, `nginx.conf`, dan `public/.htaccess`. |
| `CODE-TINGGI-4` & `CODE-TINGGI-5` Error leak & `CURLOPT_SSL_VERIFYPEER` | `[SELESAI]` | Error handler PHP & `api-worker.js` berhenti membocorkan stack/message/file/line; `CURLOPT_SSL_VERIFYPEER => true` dan kunci dipindah ke header `x-goog-api-key` di `auto-blog-nizamy.php`. |
| `CODE-TINGGI-6` s/d `CODE-TINGGI-9` Storage & Service Worker | `[SELESAI]` | `Home.tsx` membaca Hafalan dari IndexedDB; `data.service.ts` memakai allowlist & perbaiki routing/serialisasi/`onerror`; `useIndexedDB.ts` dimigrasi ke `db.service.ts`; `public/sw.js` diperbaiki (Promise IDB, `db.close()`, tanggal lokal, `reminderEnabled`, `REMINDER_SENT`, cache Quran/Tafsir/Audio baru, guard `GET`/`http(s):`, fallback `/index.html`). |
| `CODE-TINGGI-10` `/admin.html` | `[SELESAI SEBAGIAN]` | Token divalidasi via `GET /api/auth.php` saat mount dan dihapus pada `401`/`403`; perlindungan Cloudflare Access / subdomain terpisah tetap perlu disetel di dashboard Cloudflare. |
| `CODE-SEDANG-1` s/d `CODE-SEDANG-10` | `[SELESAI SEBAGIAN]` | `dompurify` didaftarkan eksplisit di `package.json`; tanggal lokal & `try-catch` di `prayer.service.ts` & `ZakatCalculator.tsx`; `useLocalStorage` & `ErrorBoundary` diperbaiki; pagination & XML escape sitemap diperbaiki; `tsc --noEmit` diperbaiki (`PrayerScheduleList.tsx:81` & `vite.config.ts`). Verifikasi nama model `gemini-3.6-flash` di `autoblog-worker.js` masih tertunda (butuh akses API produksi). |
| `CODE-RENDAH-1` s/d `CODE-RENDAH-4` | `[SELESAI]` | 13 file dead code + `debug-test.mjs` + `.DS_Store` dihapus; `@tanstack/react-query` & `idb-keyval` dihapus dari `package.json`; script `typecheck` & `test` ditambahkan; dokumentasi cron di `cloudflare/README.md` diselaraskan. |

---

## 5. Prioritas Perbaikan Kode & Keamanan

- **P0 (Segera):** Patch auth bypass `?status=draft|archived` di `api-worker.js` (deploy ulang `nizamy-api`) dan `api/posts.php`; hapus/kunci `scripts/auto-blog-nizamy.php` dari hosting web; hapus `VITE_API_KEY` dari `.env.local` & `src/vite-env.d.ts`, hapus `loadEnv` dari `vite.config.ts`, dan rotasi kunci bila perlu.
- **P1 (Jangka Pendek):** Daftarkan `dompurify` & `@types/dompurify` eksplisit dan sanitasi `PostEditor.tsx`, `SurahSelection.tsx`, serta ganti `sanitizeTafsirHtml`; buat `public/_headers` (CSP, `X-Frame-Options`, `Permissions-Policy`, `noindex` `/admin.html`) dan lindungi `/admin.html` dengan Cloudflare Access; tutup kebocoran error internal di `api-worker.js` & `api/*.php`; perbaiki bug storage `Home.tsx`, `useIndexedDB.ts`, `importData`, dan `public/sw.js`.
- **P2 (Jangka Menengah):** Perbaiki error `tsc --noEmit` di `PrayerScheduleList.tsx:81` dan tambahkan script `typecheck`/`test`; seragamkan tanggal lokal & `try-catch` di `prayer.service.ts` dan `ZakatCalculator.tsx`; perbaiki pagination + XML escaping sitemap; bersihkan 10 file dead code, `@tanstack/react-query`, `idb-keyval`, `.DS_Store`, dan selaraskan docs `cloudflare/README.md`.
