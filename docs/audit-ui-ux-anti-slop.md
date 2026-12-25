# Audit UI/UX & Anti-Slop: Nizamy

Tanggal audit: 25 Desember 2026
Arah desain: [DESIGN.md](../DESIGN.md) (`ENERGY 1 / RHYTHM 2 / MOTION 1`; palet teal Nizamy + kertas hangat + tinta slate + satu aksen amber; register "Anda"; satu `<h1>` per layar; target sentuh minimal 44px).
Filter evaluasi: Skill `antislop`, `antislop-ui`, `antislop-human`, `antislop-layoutmobile`, dan `antislop-copywriting`.
Cakupan: Seluruh layar dan fitur pada repo Nizamy (`nizamy.com`) untuk desktop dan mobile, tanpa perubahan kode aplikasi.

---

## 1. Ringkasan Eksekutif & Matriks Keparahan

| Tingkat Keparahan | Jumlah Temuan | Sorotan Utama |
| :--- | ---: | :--- |
| **KRITIS** | 5 | Pinch-to-zoom diblokir global; 6+ titik tabrakan `z-index`/fixed/sticky; klaim palsu ("terenkripsi", "Cek Barcode MUI", "Notifikasi adzan"); kontras angka ayat Mushaf dark mode ~1.1:1 & teks mikro 7px-9px; HTML invalid (nested `<a>` dan nested `<main>`). |
| **TINGGI** | 7 | Pelanggaran palet indigo/violet di luar `/hafalan`; 20+ icon-only button tanpa `aria-label` & `<div onClick>`; target sentuh < 44px; konten/FAQ/Reset hilang di mobile + duplikasi tombol di tablet; duplikasi Audio Player/ikon gir/komponen; ketidakkonsistenan "Anda" vs "Kamu" & 5 nama berbeda untuk `/hede`; animasi loop/glow/glass/emoji slop. |
| **SEDANG** | 3 | `<h1>` hilang atau berpotensi ganda; scroll internal menjebak, `text-justify`, & `truncate` pada nominal/bahan; tooltip hover-only & ketiadaan disclaimer AI di kartu hasil scanner. |
| **RENDAH** | 4 | Prop `key` ilegal & CSS var tak terdefinisi di `BlogCard`; kondisi duplikat di `PrayerScheduleList`; `sticky` mati di dalam `overflow-hidden` pada `Dashboard.tsx`; `focus:outline-none` tanpa `focus-visible:ring-*`. |

**Catatan konteks jujur:** Modul **`/hafalan`** (hasil batch C) sudah paling konsisten dengan `DESIGN.md` (palet teal, target sentuh `min-h-11`, register "Anda", aksesibilitas dasar kuat). Sebaliknya, modul-modul lain masih membawa gaya visual lama (indigo/purple/blue, glassmorphism, glow orbs, animasi terus-menerus, emoji dekoratif) serta celah aksesibilitas dan `z-index` yang serius.

---

## 2. Pemetaan Aksi per Layar (Desktop & Mobile)

| Layar & Berkas Utama | Aksi Utama | Aksi Sekunder | Kelebihan / Kebingungan Aksi |
| :--- | :--- | :--- | :--- |
| **1. Beranda** (`src/features/home/Home.tsx`) | Buka Mushaf (`HeroCard`) | Widget Sholat (klik seluruh kartu), 2 `FeatureCard` (Hafalan, Amal), 4 `ToolCard` (Zakat, Waris, Cek Finansial, Cek Halal), Artikel Terbaru (desktop), Install Banner, Header (Voice, Theme, Settings), BottomNav (4 tab) | Tidak ada `<h1>`; 9+ pintu masuk fitur bersaing dengan kartu hadis & artikel; Widget Sholat tidak tampak bisa diklik secara visual (tanpa panah/label "Lihat Jadwal") dan memakai `<div onClick>`. |
| **2. Mushaf** (`MushafApp.tsx`, `SurahSelection.tsx`, `MushafReader.tsx`) | Pilih Surat/Juz atau lanjut terakhir dibaca; baca ayat | Pencarian, 5 Quick Links, tab Surat/Juz/Penanda; di Reader: ketuk ayat (audio) vs tekan-lama (Kamus/Tafsir/Penanda), tombol Putar per ayat, tombol `...` per ayat, menu titik tiga (Loncat Ayat, Pengaturan, Bantuan), Sticky Player | Tekan-lama sulit ditemukan (terpaksa memakai `OnboardingTooltip`); `MushafHelpModal` memberi instruksi usang (`#` & "Kajian"); tombol Putar dan ketuk badan ayat melakukan hal sama, sementara di Mode Per Kata tombol Putar hilang; menu titik tiga & Sticky Player tanpa `aria-label`. |
| **3. Hafalan** (`HafalanTracker.tsx`, `Dashboard.tsx`, `ReviewSession.tsx`, `AddItem.tsx`) | Dashboard: Mulai Murajaah / Tambah Hafalan. Sesi: Nilai `Lupa` / `Lancar` | Dashboard: Ganti Profil, Tutorial, Pengaturan Profil, tab Jadwal/Daftar/Panduan/Pencapaian, Unduh PDF, detail/edit/hapus item. Sesi: 4 mode tampilan teks, Bantu Saya (`QuranPlayer` + Pengaturan Sesi) | Struktur aksi paling jernih (batch C). Celah minor: 2 ikon gir sekaligus di sesi (Global Settings + `QuranPlayer` Settings), `z-index` modal `QuranPlayer` (`z-50`) & `AddItem` (`z-60`) bentrok `Header`. |
| **4. Amal Yaumi** (`AmalYaumiApp.tsx`) | Centang/batal 16 ibadah harian | Navigasi tanggal (prev/next), "Tandai Semua Fardhu", Heatmap konsistensi, FAQ | Tombol panah tanggal tanpa `aria-label`; Heatmap hover-only sehingga tidak bisa disentuh untuk melihat detail hari; selebrasi layar penuh 100% berisik dan bertentangan dengan suasana khusyuk. |
| **5. Kalkulator Waris** (`FaraidhCalculator.tsx`, `HeirsForm.tsx`, `ResultsDisplay.tsx`) | Input gender pewaris, harta/utang/wasiat, jumlah ahli waris -> `Hitung Pembagian` | Reset (desktop saja), Unduh PDF, Info Fiqh tooltip, Riwayat (muat/hapus), FAQ (desktop saja), Bottom Nav 3 tab mobile | Di mobile tombol Reset dan FAQ hilang; tombol `Hitung Pembagian` mengambang di atas bottom nav mobile; panel hasil memakai scroll internal `max-h-[600px]` yang menjebak. |
| **6. Kalkulator Zakat** (`ZakatCalculator.tsx`, `ZakatTabs.tsx`) | Pilih jenis zakat, isi nominal -> `Lihat Hasil` | Atur Harga (toggle panel), Reset, Simpan Riwayat, Unduh PDF, Salin Nominal, Muat/Hapus Riwayat, FAQ (desktop saja) | Pada lebar tablet (`md`), tampil **2 tombol "Lihat Hasil"** bersamaan; FAQ hilang di mobile/tablet; `Atur Harga` memakai ikon `FaCog` sama seperti Global Settings. |
| **7. Cek Finansial / HEDE** (`HedeApp.tsx`, `HedeWizard.tsx`, `HedeReport.tsx`) | `Mulai Diagnosa` -> jawab kuesioner -> baca Laporan & centang Roadmap | Tab `Tathhir`, `Jurnal Hijrah`, `Kamus`, `Panduan & FAQ`, `Toolkit Hijrah` (8 unduh akad), `Bagikan`, `Simpan PDF`, `Ulangi Diagnosa` | Nama fitur tidak konsisten (5 nama berbeda); kembali ke tab `Diagnosa` menimpa Laporan dan memaksa kembali ke Landing; kartu Roadmap punya klik centang sekaligus tombol CTA di dalamnya (nested interactive). |
| **8. Jadwal Sholat & Kiblat** (`PrayerApp.tsx`, `QiblaCompass.tsx`) | Lihat jadwal bulan ini / Cek arah kiblat | Ganti bulan, Kembali ke Hari Ini, Unduh PDF Jadwal, Izinkan Sensor Kompas | Auto-scroll `scrollIntoView` saat masuk menggeser layar tanpa aksi pengguna; tab sticky `top-4rem` selip di bawah header; kompas memakai `N/E/S/W` dengan logo menggantikan `N`. |
| **9. Cek Halal Scanner** (`HalalScanner.tsx`, `ScanResultCard.tsx`) | Foto produk (1-4 foto) -> `ANALISA` -> baca status halal | Upload Galeri, Flip Kamera, Senter, Riwayat Pindaian, Pindai Ulang, Kembali | Saat hasil terbuka, Result Sheet (`z-modal`) menutupi tombol Kembali di Top Bar (`z-header`); 10 tombol ikon tanpa `aria-label`; tidak ada disclaimer AI di kartu hasil. |
| **10. Blog / Artikel** (`BlogPage.tsx`, `BlogPostPage.tsx`) | Cari/filter artikel -> baca artikel | Reset filter, Tampilkan Lebih Banyak, Artikel Terkait, kredit Unsplash | `UnsplashCredit` (`<a>`) bersarang di dalam `<Link>` kartu; Header tidak punya subjudul untuk `/blog`; `ReadingProgress` bentrok `z-[60]` dengan `Header`; bahasa visual (navy/Lexend/Source Sans) terpisah dari sistem desain Nizamy. |
| **11. Global Chrome, Settings, Voice** (`Layout.tsx`, `GlobalSettings.tsx`, `VoiceAssistant.tsx`, `OfflineBanner.tsx`) | Header: Kembali/Logo, Asisten Suara, Mode Gelap, Pengaturan. Settings: Cadangkan/Pulihkan, Reset Total | Syarat & Ketentuan, Kebijakan Privasi, BottomNav (4 rute utama) | `OfflineBanner` tertutup total oleh `Header`; PWA Update Banner salah positioning (`relative top-20`); `LegalModal` memuat klaim palsu "terenkripsi". |

---

## 3. Temuan Detail per Tingkat Keparahan

### KRITIS (5 Temuan)

#### [UI-KRITIS-1] Pinch-to-Zoom Diblokir Global (Gagal WCAG 1.4.4 / `antislop-human` R-39)
- **Bukti:** `index.html:7` (juga terverifikasi langsung di respons HTML live `https://nizamy.com/`): `maximum-scale=1.0, user-scalable=no`.
- **Dampak:** Pengguna *low-vision* atau pengguna mobile yang ingin memperbesar teks Arab/harakat dan tabel rincian tidak dapat melakukan zoom.
- **Rekomendasi:** Hapus `maximum-scale=1.0, user-scalable=no` sehingga menjadi `width=device-width, initial-scale=1.0, viewport-fit=cover`.

#### [UI-KRITIS-2] Tabrakan `z-index` dan Elemen Fixed/Sticky di 8 Titik
- **Bukti:**
  1. **`OfflineBanner` tertutup total oleh `Header`:** `src/components/ui/OfflineBanner.tsx:24` memakai `fixed top-[env(safe-area-inset-top)] z-header` (60), sama dengan `Header` (`src/components/layout/Layout.tsx:107`, `z-header` = 60). Karena dirender *sebelum* `Header` di `src/App.tsx:73-74`, `Header` selalu menimpa `OfflineBanner`.
  2. **PWA Update Banner menimpa konten `<main>`:** `src/App.tsx:78` memakai `relative ... top-20` (bukan `fixed`/`sticky`), sehingga banner turun 80px menimpa konten atas `<main>` dan menyisakan celah kosong.
  3. **`HalalScanner` Result Sheet menimpa tombol Kembali:** Top Bar (`src/features/scanner/HalalScanner.tsx:141-143`, `z-header` = 60) berisi tombol Kembali dengan logika `result ? setResult(null) : navigate('/')`, tetapi Result Sheet (`HalalScanner.tsx:310`) memakai `z-modal` (200) sehingga menutupi penuh Top Bar saat hasil tampil.
  4. **`QuranPlayer` Settings Modal berada di bawah `Header`:** `src/features/hafalan/components/QuranPlayer.tsx:354` memakai `fixed inset-0 z-50` (< `z-header` 60).
  5. **`AddItem` Surah Selector bentrok dengan `Header`:** `src/features/hafalan/components/AddItem.tsx:619` memakai `z-60` (sejajar dengan `Header`).
  6. **`HedeReport` sticky tab melampaui `Header`:** `src/features/hede/components/HedeReport.tsx:181` memakai `z-navigation` (70) > `Header` (60).
  7. **`PrayerApp` sticky tab selip di bawah `Header`:** `src/features/prayer/PrayerApp.tsx:93` memakai `top-[calc(4rem+env(safe-area-inset-top))]`, selisih 4px di bawah `--app-header-height: 4.25rem`.
  8. **`ReadingProgress` bentrok dengan `Header`:** `src/components/blog/ReadingProgress.tsx:20` memakai `fixed top-0 z-[60]`.
- **Rekomendasi:** Patuhi skala token `z-index` di `src/index.css:149-196`. Render `OfflineBanner` dan PWA Update Banner sebagai bar di bawah header (`top-[var(--app-header-height)] z-sticky`) atau dalam flow atas `<main>`; naikkan modal `QuranPlayer` dan `AddItem` ke `z-modal` (200); gunakan `top-[var(--app-header-height)] z-sticky` untuk sticky tab `HedeReport`, `PrayerApp`, dan `ReadingProgress`; beri tombol Kembali tersendiri di dalam header Result Sheet `HalalScanner`.

#### [UI-KRITIS-3] Klaim Palsu/Menyesatkan & Copy Tidak Sinkron Perilaku (`DESIGN.md` Copy / C-5)
- **Bukti:**
  - **Klaim "terenkripsi" palsu:** `src/features/settings/components/LegalModal.tsx:166` ("disimpan secara terenkripsi di dalam memori browser (Local Storage / IndexedDB)") dan `src/features/hede/constants.ts:140` ("disimpan secara terenkripsi di dalam HP Anda sendiri"). Faktanya seluruh data disimpan sebagai JSON biasa di `localStorage`/`IndexedDB`.
  - **Klaim fitur yang tidak ada di metadata (terverifikasi juga di live `nizamy.com`):** `src/hooks/usePageMetadata.tsx:63-64` mengklaim `/scanner` sebagai "Halal Scanner (Cek Barcode) - Sertifikasi MUI", padahal fitur tersebut hanya memotret komposisi untuk analisis AI dan `LegalModal.tsx:107-113` menyatakan *bukan* sertifikasi MUI/BPJPH. `usePageMetadata.tsx:58` mengklaim "Notifikasi adzan" (tidak ada), dan `usePageMetadata.tsx:28` mengklaim zakat "penghasilan" (belum ada tab zakat penghasilan).
  - **Tutorial & FAQ tidak sinkron:** `src/features/mushaf/components/MushafHelpModal.tsx:17` masih menyebut "Gunakan tombol **#** di atas" (sudah dipindah ke menu titik tiga di `MushafApp.tsx:525-541`) dan kategori "Kajian" (padahal di `KamusSheet.tsx:57` labelnya "Tadabbur"). `src/features/zakat/constants.ts:20` menyatakan zakat ternak hanya memakai qiyas komersial 2,5%, padahal `ZakatTabs.tsx:204-233` sudah menyediakan mode `Klasik (Ekor)`.
- **Rekomendasi:** Hapus kata "terenkripsi" (ganti dengan "disimpan lokal di peramban perangkat Anda"). Selaraskan seluruh metadata, tutorial, dan FAQ dengan perilaku nyata aplikasi dalam perubahan yang sama.

#### [UI-KRITIS-4] Kontras Angka Ayat Mushaf Rusak di Mode Gelap & Teks Mikro 7px-9px
- **Bukti:**
  - **Angka ayat Mushaf nyaris hilang di mode gelap:** `src/features/mushaf/components/AyahRenderer.tsx:184` memakai `text-slate-500 dark:text-slate-900` di dalam ornamen ayat di atas `dark:bg-slate-950` (`#0f172a` di atas `#020617`, rasio kontras ~1.1:1).
  - **Teks mikro ilegal di mobile:** `src/features/prayer/components/PrayerWidget.tsx:203-204` (`text-[7px]` + `opacity-40`), `HalalScanner.tsx:346` (`text-[8px]`), `Home.tsx:430` (`opacity-30` + `text-[9px]`), `PrayerWidget.tsx:186` (`text-[9px]`), `PrayerScheduleList.tsx:111,121,130,139,148` (`text-[9px]`), `HedeHistory.tsx:251` (`text-[9px]`), `HalalScanner.tsx:339,441` (`text-[9px]`), `ScanResultCard.tsx:219` (`text-[9px]`), `UnsplashCredit.tsx:10` (`text-[9px] text-white/50`), serta puluhan `text-[10px]` di fitur non-Hafalan.
- **Rekomendasi:** Ubah angka ayat `AyahRenderer.tsx:184` menjadi `text-slate-700 dark:text-slate-200`. Tetapkan ukuran minimum `12px` (`text-xs`) untuk label informasi (maksimal `11px` hanya untuk label sekunder berkontras WCAG AA >= 4.5:1) dan hapus `opacity-30`/`opacity-40` pada teks bermakna.

#### [UI-KRITIS-5] HTML Invalid: Nested `<a>`, Nested `<main>`, dan Duplikat Manifest
- **Bukti:**
  - **Nested `<a>` di dalam `<Link>`:** `src/components/blog/BlogCard.tsx:13-37` merender `UnsplashCredit` (berisi `<a href>` di `UnsplashCredit.tsx:12,21`) di dalam `<Link to="/blog/...">`.
  - **Nested `<main>`:** `src/App.tsx:91` sudah membungkus `<Routes>` dengan `<main>`, tetapi `src/features/home/Home.tsx:313` dan `src/features/hede/components/HedeWizard.tsx:161` merender `<main>` kedua di dalamnya.
  - **Duplikat `<link rel="manifest">`:** `index.html:12` (`/manifest.json`) dan `index.html:44` (`/manifest`, tidak ada file fisiknya).
- **Rekomendasi:** Ubah `<main>` di `Home.tsx` & `HedeWizard.tsx` menjadi `<div>`/`<section>`. Pisahkan `UnsplashCredit` keluar dari `<Link>` memakai pola *stretched-link* (`relative` card + `after:inset-0` pada `<Link>` judul + `relative z-10` pada tautan kredit). Hapus baris `index.html:44`.

---

### TINGGI (7 Temuan)

#### [UI-TINGGI-1] Pelanggaran Palet `DESIGN.md` (Indigo/Violet/Biru-Ungu Dominan di Luar `/hafalan`)
- **Bukti:** `DESIGN.md` melarang indigo dan violet sebagai warna identitas Nizamy. Kenyataannya masih dominan di:
  - `index.html:9` (`theme-color` `#4f46e5`) & `src/hooks/usePageMetadata.tsx:36,48,60,66,72,81` (`#4338ca`, `#4f46e5`, `#7e22ce`).
  - `src/components/ui/PageLoader.tsx:22` (`border-indigo-500`) & `src/features/settings/components/LegalModal.tsx:25` (`bg-indigo-600`).
  - `src/features/home/Home.tsx:346-347` (`from-indigo-500 to-purple-600`) & `:387` (`from-purple-500`).
  - `src/features/amal/AmalYaumiApp.tsx:86,98-99,322,354,369,383`.
  - `src/features/faraidh/FaraidhCalculator.tsx:37,85`, `HeirsForm.tsx:34-56,183,202-297,365,390`, `ResultsDisplay.tsx:197` (`from-blue-600 to-indigo-600`).
  - `src/features/hede/*` (`HedeApp.tsx:249,267`, `HedeLandingScreen.tsx:16,22`, `PreWizardScreen.tsx:41`, `HedeWizard.tsx:154,215`, `HedeReport.tsx:189,221,242,304,308`, `HedeRoadmap.tsx:181,203`, `HedeHistory.tsx:41,115,180`, `TathhirCalculator.tsx:55,200`).
  - `src/features/prayer/*` (`PrayerApp.tsx:99,109,134,181`, `PrayerWidget.tsx:95-127`, `PrayerCalendar.tsx:93,161`, `PrayerScheduleList.tsx:81,90`, `QiblaCompass.tsx:169,182,194,236`).
  - `src/features/scanner/components/ScanResultCard.tsx:208` (`dark:bg-indigo-600`).
  - `src/components/blog/*` (`BlogCard.tsx:16,45`, `BlogHero.tsx:10,15`, `BlogCategoryFilter.tsx:40,70,83`, `ReadingProgress.tsx:22`, `UnsplashCredit.tsx:41`) memakai navy `#1E3A8A` + font terpisah `Lexend`/`Source Sans 3`.
- **Rekomendasi:** Migrasikan warna aksi utama, state aktif, dan `theme-color` (`#0d9488`) ke palet Teal Nizamy + netral slate + aksen amber terbatas. Selaraskan tipografi Blog ke `Inter` (atau dokumentasikan pengecualian secara sadar di `DESIGN.md`).

#### [UI-TINGGI-2] Affordance Lemah: Icon-Only Button Tanpa `aria-label`, `<div onClick>`, dan Navigasi `<button>`
- **Bukti:**
  - **20+ tombol ikon tanpa `aria-label`:** `HalalScanner.tsx:142,154,277,331,350,373,383,391,412,415` (10 tombol), `MushafApp.tsx:525`, `SurahSelection.tsx:224,487`, `AyahRenderer.tsx:126,137`, `MushafStickyPlayer.tsx:58,65,72,81`, `MushafSettingsModal.tsx:67` (tanpa `role="switch"` / `aria-checked`), `Home.tsx:263`, `AmalYaumiApp.tsx:354,361`, `FaraidhUI.tsx:77`, `HeirInput.tsx:71` (`<input>` tanpa label), `HedeOnboarding.tsx:195`, `ZakatTabs.tsx:369`, dan `ZakatInputField.tsx:29-56` / `ZakatCalculator.tsx:269` (`<label>` tanpa `htmlFor`/`id`).
  - **Elemen non-semantik bisa diklik (`<div onClick>`):** `Home.tsx:327` (`PrayerWidget`), `SurahSelection.tsx:169` (kartu Terakhir Dibaca), `HedeHistory.tsx:241` (item riwayat), `HedeRoadmap.tsx:103` (sekaligus memuat `<button>` CTA di `:145`), `KamusSheet.tsx:206`.
  - **Navigasi rute memakai `<button onClick={() => navigate(...)}>`:** `BottomNav.tsx:55`, `Home.tsx:133,190,224,409`.
  - **Modal tidak merespons `Escape`:** `MushafHelpModal.tsx:51` dan `HafalanModals.tsx:90` tidak meneruskan prop `onClose` ke `<Modal>`.
- **Rekomendasi:** Gunakan `<Link to>` untuk navigasi rute dan `<button type="button">` untuk aksi; lengkapi semua tombol ikon dengan `aria-label`; hubungkan `<label htmlFor>` ke `id` input; teruskan `onClose` ke semua `<Modal>`.

#### [UI-TINGGI-3] Target Sentuh < 44px & Jarak Rapat di Mobile (`antislop-layoutmobile` R-03)
- **Bukti:**
  - `HalalScanner.tsx:333` (`w-6 h-6`, 24px), `:412,415` (`w-9 h-9`, 36px).
  - `HeirInput.tsx:56,60,88` (`w-8 h-8`, 32px dengan `gap-1`).
  - `FaraidhUI.tsx:50,79` (`p-0.5` ~20px, `w-8 h-8` 32px).
  - `MushafHelpModal.tsx:60` (`w-8 h-8`), `OnboardingTooltip.tsx:18` (`py-1.5` ~28px), `MushafSettingsModal.tsx:69` (`h-6 w-11`).
  - `MushafStickyPlayer.tsx:58,72,81`, `AyahRenderer.tsx:126,137`, `AmalYaumiApp.tsx:354,361` (`w-10 h-10`, 40px).
  - `Home.tsx:262-263` (`py-1.5`, `p-1.5` ~26px), `HedeOnboarding.tsx:195` (`p-1`), `HedeRisks.tsx:29` (`py-1`).
- **Rekomendasi:** Terapkan `min-h-11 min-w-11` (44x44px) dengan jarak jelas antar-kontrol sentuh (meniru pola wrapper yang sudah ada di `HafalanModals.tsx:579`).

#### [UI-TINGGI-4] Konten/Fitur Hilang di Mobile & Bug Responsif
- **Bukti:**
  - **FAQ hilang total di mobile/tablet:** `FaraidhCalculator.tsx:68` & `ZakatCalculator.tsx:336` (`hidden lg:block`).
  - **Reset Faraidh hilang di mobile:** `HeirsForm.tsx:345` (`hidden lg:flex`).
  - **Duplikasi 2 tombol "Lihat Hasil" Zakat di tablet `md` (768px-1023px):** `ZakatTabs.tsx:19` (`hidden md:flex`) dan `ZakatCalculator.tsx:345` (`lg:hidden`) muncul bersamaan.
  - **Artikel Terbaru Beranda disembunyikan di mobile:** `Home.tsx:403` (`hidden md:block`).
  - **Jadwal Syuruq hilang di mobile:** `PrayerCalendar.tsx:135` menampilkan Syuruq, `PrayerScheduleList.tsx:106-152` tidak.
  - **Bug tab `HedeApp`:** `HedeApp.tsx:154-156` memaksa `setView('landing')` setiap kembali ke tab `Diagnosa`, sehingga laporan terakhir hilang dari layar.
  - **Bug kelas CSS:** interpolasi dinamis Tailwind v4 gagal di `HedeRoadmap.tsx:49-50` (`border-r-${colorName}-500`), dan typo `text--[10px]` di `HedeReport.tsx:292`.
- **Rekomendasi:** Tampilkan FAQ & tombol Reset di mobile; samakan breakpoint `ViewSummaryButton` Zakat (`hidden lg:flex`); tampilkan Syuruq di mobile; pertahankan state laporan saat berpindah tab di `HedeApp`; gunakan mapping kelas statis Tailwind di `HedeRoadmap`.

#### [UI-TINGGI-5] Duplikasi Fungsi, Navigasi, & Komponen
- **Bukti:**
  - **2 Audio Player Quran terpisah dengan kapabilitas timpang:** `MushafStickyPlayer.tsx` (Qari tetap, tanpa kecepatan/ulang) vs `QuranPlayer.tsx` (lengkap).
  - **5 tombol ikon gir (`FaCog`) berbeda makna:** `Layout.tsx:177` (Global), `Dashboard.tsx:136` (Profil Hafalan), `QuranPlayer.tsx:334` (Sesi Audio), `ZakatCalculator.tsx:246` (Atur Harga), `MushafApp.tsx:543` (Pengaturan Mushaf). Di sesi Hafalan, 2 ikon gir tampil bersamaan.
  - **Komponen & data duplikat/mati:** `InstallBanner` inline (`Home.tsx:249-267`) vs file terpisah tak terpakai; `HADITH_DB` & `getDynamicHadith` (`Home.tsx:62-104`) vs `src/features/home/constants.ts:2-50`; `ViolationBadge.tsx` vs definisi inline di `HedeRisks.tsx:13-36`; `ResultCard` (`FaraidhUI.tsx:106`) vs `HeirResultCard` (`ResultsDisplay.tsx:31`).
- **Rekomendasi:** Konsolidasikan Audio Player & komponen duplikat, bedakan ikon non-pengaturan (mis. `FaSlidersH` atau `FaTags` untuk Atur Harga Zakat, beri label teks "Audio" di sesi Hafalan).

#### [UI-TINGGI-6] Inkonsistensi Label, Register ("Anda" vs "Kamu"), & Campuran Inggris-Indonesia
- **Bukti:**
  - **Register "Kamu" melanggar `DESIGN.md`:** `src/features/amal/constants.ts:41,45,49` (`AMAL_FAQ`), `AmalYaumiApp.tsx:55` ("Istiqomah terus ya!"), `HedeHistory.tsx:128,130` ("Hijrahmu", "kamu", "progresmu", tepat di bawah baris `118` yang memakai "Anda"), `HedeReport.tsx:151` ("Cek punyamu").
  - **5 nama berbeda untuk `/hede`:** `Cek Finansial` (`Home.tsx:385`, `Layout.tsx:67`), `Klinik Finansial` (`HedeLandingScreen.tsx:15`, `HedeApp.tsx:261`), `Cek Kesehatan Finansial` (`HedeLandingScreen.tsx:16`), `Kesehatan Ekonomi` (`PreWizardScreen.tsx:13`), `HEDE Report` (`HedeCharts.tsx:170`), dan `HEDE: Audit Halal & Cek Riba...` (`usePageMetadata.tsx:45`).
  - **Campuran Inggris & buzzword slop:** `ScanResultCard.tsx:112` (`AI Reasoning`), `:146` (`Akurasi AI: High/Medium/Low`), `:220` (`NIZAMY AI LABS`), `:106` (`Analisa Selesai`) vs `HalalScanner.tsx:300` (`Analisis AI Berjalan`) & `:366` (`ANALISA`); `HalalScanner.tsx:151` (`HALAL SCANNER`); `QiblaCompass.tsx:224` (`N, E, S, W` dengan logo menggantikan `N`); `Home.tsx:262` (`Install` vs `Pasang Aplikasi`); `Home.tsx:344` (`Metode Spaced Repetition`); `HedeHistory.tsx:269` (`Ikhtiar Tuntas (Resolved)`); `Layout.tsx:59-70` (`subtitleMap` tanpa entri `/blog`).
- **Rekomendasi:** Seragamkan seluruh copy ke register "Anda", baku KBBI ("Analisis"), satu nama kanonis ("Cek Finansial"), dan terjemahkan label Inggris yang sudah punya padanan Indonesia.

#### [UI-TINGGI-7] Pola Slop Visual, Motion Berlebih, Emoji, & Em Dash
- **Bukti:**
  - **Animasi loop tak henti (melanggar MOTION 1 di `DESIGN.md`):** `src/index.css:53` (`--animate-bounce-slow`), `Home.tsx:152`, `PrayerWidget.tsx:157,169`, `AmalYaumiApp.tsx:50-62` (20 partikel `animate-ping`), `Heatmap.tsx:29`, `FaraidhCalculator.tsx:104`, `ResultsDisplay.tsx:132,179`, `NisabStatus.tsx:73`, `HedeHistory.tsx:41,142`, `HedeRisks.tsx:130`, `HedeRoadmap.tsx:176,208`, `QiblaCompass.tsx:19,22,26,27,307`, `PrayerCalendar.tsx:116`, `HalalScanner.tsx:362`, `ScanResultCard.tsx:143`, `PageLoader.tsx:28,31`.
  - **Glow blur orbs & glassmorphism bertumpuk:** `Home.tsx:152`, `SurahSelection.tsx:182`, `SurahHeader.tsx:13,24`, `AmalYaumiApp.tsx:86,322-323`, `ResultsDisplay.tsx:198`, `ZakatTabs.tsx:329`, `HedeApp.tsx:268`, `HedeReport.tsx:222`, `HedeRoadmap.tsx:176`, `PrayerWidget.tsx:157`, `QiblaCompass.tsx:182,236`, `BlogHero.tsx:10` (`blur-[120px]`); glassmorphism berlebih di `ZakatCalculator.tsx:294,315,346`, `HedeApp.tsx:296` (`bg-white/55` tembus teks), `PrayerCalendar.tsx:134-162` (per sel tabel!), `ScanResultCard.tsx:71,153`, `BlogHero.tsx:15`, `BlogCategoryFilter.tsx:33`.
  - **Emoji dekoratif di UI:** `Home.tsx:344`, `AmalYaumiApp.tsx:51`, `amal/constants.ts:5-24` (16 emoji), `MushafReader.tsx:111`, `SurahSelection.tsx:333`, `OnboardingTooltip.tsx:13`, `HafalanModals.tsx:55-82,650`, `FaraidhUI.tsx:75`, `ZakatTabs.tsx:125,132,204,210,236`, `zakat/constants.ts:45`, `HedeLandingScreen.tsx:34`, `HedeRisks.tsx:142,159`, `QiblaCompass.tsx:26,268`, `HalalScanner.tsx:222,300`, `BlogGrid.tsx:54`, `UnsplashCredit.tsx:11`.
  - **Em dash (`—`) di copy/metadata:** `src/pages/BlogPage.tsx:49,55`, `src/hooks/usePageMetadata.tsx:22,28`, serta seluruh H1 prerender di `scripts/prerender.mjs`.
- **Rekomendasi:** Hapus animasi loop tak henti, pangkas glow orbs dan `backdrop-blur` (maks 1-2 elemen sesuai `antislop-ui` R-10), ganti emoji dekoratif dengan ikon vektor selaras, dan ganti em dash dengan tanda baca alami.

---

### SEDANG (3 Temuan)

#### [UI-SEDANG-1] `<h1>` Hilang atau Berpotensi Ganda per Layar
- **Bukti:** Tanpa `<h1>` pada Beranda (`Home.tsx`, langsung loncat ke `<h3>`/`<h4>`), Mushaf Daftar Surat di mobile (`SurahSelection.tsx:155-157`, `<h2>` tersembunyi `hidden md:flex`), tab `Tathhir` (`TathhirCalculator.tsx:34`), tab `Jurnal Hijrah` (`HedeHistory.tsx:114`), dan `HalalScanner.tsx`. Potensi `<h1>` ganda di `BlogPostPage.tsx:77` karena `DOMPurify` mengizinkan `'h1'` di dalam body artikel.
- **Rekomendasi:** Pastikan tepat satu `<h1>` semantik per layar dan hapus `'h1'` dari `ALLOWED_TAGS` di `BlogPostPage.tsx`.

#### [UI-SEDANG-2] Kepadatan Teks, Scroll Internal Menjebak, `text-justify`, & `truncate` Berbahaya
- **Bukti:**
  - **Scroll internal menjebak:** `ResultsDisplay.tsx:296` (`max-h-[600px]`), `AmalYaumiApp.tsx:317`, `PrayerCalendar.tsx:35,124` (`max-h-[75vh]` + auto-scroll `scrollIntoView`), `PrayerScheduleList.tsx:17`, `HedeApp.tsx:274`, `HistoryPanel.tsx:31`, `ZakatTabs.tsx:461`.
  - **`text-justify`:** `BlogArticleContent.tsx:16,19`, `KamusSheet.tsx:290,413`, `AyahRenderer.tsx:148`, `FaraidhUI.tsx:87`, `ScanResultCard.tsx:110`.
  - **`truncate` memotong informasi krusial:** `ScanResultCard.tsx:171,190` (nama bahan kritis/syubhat!), `NisabStatus.tsx:81,87` & `TathhirCalculator.tsx:157,168` (nominal Rupiah besar!), `Home.tsx:206`.
- **Rekomendasi:** Biarkan halaman utama yang scroll (tanpa scroll trap di dalam kartu); ganti `text-justify` dengan `text-left`; hapus `truncate` pada nama bahan kimia dan nominal Rupiah.

#### [UI-SEDANG-3] Tooltip Hover-Only & Ketiadaan Disclaimer AI di Kartu Hasil Scanner
- **Bukti:** `src/features/amal/components/Heatmap.tsx:37` hanya mengandalkan atribut `title` (tidak bisa diakses di layar sentuh/keyboard). `ScanResultCard.tsx` tidak memuat **Batas Wewenang** bahwa analisis AI bukan fatwa atau sertifikasi halal resmi MUI/BPJPH (tersembunyi di `LegalModal`).
- **Rekomendasi:** Tambahkan interaksi tap/focus untuk detail kotak heatmap. Jika fitur scanner kelak dihidupkan kembali (bukan dihentikan sesuai audit manfaat), disclaimer wajib tampil langsung di kartu hasil.

---

### RENDAH (4 Temuan)

1. **`BlogCard.tsx:6,11,14,27`:** Prop ilegal `key?: string | number` diteruskan ke `<Link key={key}>`, dan `var(--color-charcoal)` tidak didefinisikan di `src/index.css`.
2. **`PrayerScheduleList.tsx:27-29`:** Kondisi `if (dayName === 'monday' || dayName === 'thursday')` ditulis dua kali berurutan.
3. **`Dashboard.tsx:569-570`:** `sticky top-0` berada di dalam kontainer `overflow-hidden`, sehingga efek sticky tidak aktif.
4. **`HeirInput.tsx:60` & `FaraidhUI.tsx:50`:** `focus:outline-none` tanpa `focus-visible:ring-*`, menimpa aturan fokus global `src/index.css:225`.

---

## 5. Status Eksekusi Perbaikan (25 Desember 2026)

| ID / Area | Status | Ringkasan Perubahan |
| :--- | :--- | :--- |
| `UI-KRITIS-1` Pinch-to-zoom | `[SELESAI]` | `maximum-scale=1.0, user-scalable=no` dihapus dari `index.html`. |
| `UI-KRITIS-2` Tabrakan z-index & fixed/sticky | `[SELESAI]` | `OfflineBanner`, `ReadingProgress`, `HedeReport` tab, `PrayerApp` tab diselaraskan ke `--app-header-height` + `z-sticky`; PWA Update Banner jadi fixed bottom; `QuranPlayer` & `AddItem` modal naik ke `z-modal`; Top Bar `HalalScanner` naik di atas Result Sheet. |
| `UI-KRITIS-3` Klaim palsu & inkonsistensi copy | `[SELESAI]` | Klaim "terenkripsi" dihapus (`LegalModal`, `hede/constants`); metadata `/scanner`, `/sholat`, `/zakat` diselaraskan; `MushafHelpModal` & `ZAKAT_FAQ` diperbaiki. |
| `UI-KRITIS-4` Kontras angka ayat Mushaf dark mode & teks mikro | `[SELESAI SEBAGIAN]` | Angka ayat `AyahRenderer.tsx` diperbaiki ke `dark:text-slate-200`, `Home`/`ScanResultCard`/`UnsplashCredit`/`BottomNav`/`Layout` dibersihkan; penyapuan sisa `text-[9px]`/`text-[10px]` pada seluruh subkomponen Prayer/HEDE dapat dilanjutkan pada polish berikutnya. |
| `UI-KRITIS-5` HTML invalid (nested `<a>`, `<main>`, duplikat manifest) | `[SELESAI]` | Nested `<main>` dihapus di `Home.tsx`; nested `<a>` di `BlogCard.tsx` diperbaiki dengan pola stretched-link; duplikat `/manifest` dihapus di `index.html`. |
| `UI-TINGGI-1` s/d `UI-TINGGI-7` | `[SELESAI SEBAGIAN]` | Palet Teal diterapkan pada `index.html`, `Layout`, `BottomNav`, `Home`, `PageLoader`, `Blog*`, `Faraidh*`, `Zakat*`, `HedeReport`, `AmalYaumiApp`, `PrayerApp`, `ScanResultCard`; `aria-label` + 44px pada kontrol utama; FAQ & Reset Faraidh dibuka di mobile; duplikasi tombol Zakat di tablet diperbaiki; register "Anda" diseragamkan di `AMAL_FAQ`, `HedeHistory`, `HedeReport`, `AmalYaumiApp`; selebrasi confetti/ping dihapus. |
| `UI-SEDANG-1` s/d `UI-SEDANG-3` | `[SELESAI SEBAGIAN]` | `<h1>` ditambahkan di `Home.tsx` & `HalalScanner.tsx`; `'h1'` dihapus dari `DOMPurify` blog; `text-justify` dihapus di `BlogArticleContent` & `AyahRenderer`; scroll trap `ResultsDisplay` dibuka; disclaimer BPJPH dipasang di `ScanResultCard`. |
| `UI-RENDAH-1`, `UI-RENDAH-2` | `[SELESAI]` | Prop `key` ilegal & `var(--color-charcoal)` dihapus di `BlogCard.tsx`; kondisi duplikat dihapus di `PrayerScheduleList.tsx`. |

---

## 4. Rekomendasi Perbaikan Berurutan Prioritas

1. **Batch 1 (Kritis Global: A11y, Z-Index, Kejujuran Copy):** Hapus `maximum-scale=1.0, user-scalable=no` dan duplikat manifest di `index.html`; ubah `theme-color` ke `#0d9488`; perbaiki 8 titik tabrakan `z-index`/sticky; hapus klaim palsu "terenkripsi" dan selaraskan metadata/FAQ/tutorial dengan perilaku nyata; perbaiki kontras angka ayat Mushaf dark mode & hapus teks 7px-9px; bereskan nested `<a>` dan nested `<main>`.
2. **Batch 2 (Aksesibilitas & Mobile Target Sentuh):** Lengkapi `aria-label` + `type="button"` pada 20+ icon-only button; naikkan target sentuh ke minimal `44x44px` (`min-h-11 min-w-11`); konversi `<div onClick>` ke `<button>`/`<Link>`; hubungkan seluruh `<label htmlFor>`; teruskan `onClose` ke semua `<Modal>`; kembalikan FAQ/Reset di mobile dan perbaiki duplikasi tombol Zakat di tablet.
3. **Batch 3 (Penyelarasan `DESIGN.md` & Anti-Slop):** Migrasikan warna indigo/violet ke sistem Teal Nizamy + Slate + Amber; hapus animasi loop tak henti, glow blur orbs, dan glassmorphism berlebih; ganti emoji dekoratif dengan ikon vektor; hapus `text-justify`, scroll internal menjebak, dan em dash; seragamkan register "Anda" dan nama fitur "Cek Finansial"; bersihkan komponen duplikat.
