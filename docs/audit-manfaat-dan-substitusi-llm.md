# Audit Manfaat Pengguna & Uji Substitusi LLM: Nizamy

Tanggal audit: 25 Desember 2026
Cakupan: Seluruh fitur pada repo Nizamy (`nizamy.com`) tanpa perubahan kode aplikasi.
Rujukan keputusan produk: [CONTEXT.md](../CONTEXT.md), [ADR 0002](adr/0002-hybrid-role-product-model.md), [ADR 0003](adr/0003-llm-translator-only-boundary.md), [ADR 0004](adr/0004-local-first-default-with-optional-sync.md), dan [ADR 0005](adr/0005-indonesian-mainstream-fiqh-default.md).

---

## 1. Ringkasan Eksekutif & Kriteria Audit

Audit ini menilai Nizamy bukan dari kerapian kode, UI/UX, atau SEO semata, melainkan dari satu pertanyaan inti: **mengapa pengguna harus membuka Nizamy bila bisa langsung bertanya ke Gemini atau ChatGPT?**

### Lima Kriteria Uji (Hasil Penyelarasan)
1. **Model Hibrida Sadar Peran**: Setiap fitur wajib memenuhi peran **Fitur Harian** (dinilai dari retensi dan progres) atau **Fitur Episodik** (dinilai dari ketepatan, kepercayaan, dan kemampuan membangun **Jembatan Alami** ke Fitur Harian).
2. **Tolok Ukur Dua Lapis**: Daya tahan fitur diuji dengan standar **Tolok Ukur Melek AI** (Muslim urban yang akrab memakai LLM), sedangkan desain pengalamannya dinilai dengan kesederhanaan bagi **Pengguna Inti** (Muslim Indonesia umum dan keluarga, dengan penghafal Quran sebagai inti retensi terkuat).
3. **Batas LLM**: LLM hanya boleh berperan sebagai **Penerjemah Input/Output**, tidak pernah pengambil keputusan hukum atau hitungan.
4. **Local-First Realistis**: Tanpa login di gerbang masuk, **Profil** lokal sebagai bawaan, data sensitif finansial/keluarga tetap lokal, dan penguatan ekspor-impor lokal didahulukan sebelum **Akun Opsional** dengan sinkronisasi terenkripsi.
5. **Arus Utama Indonesia + Transparansi Khilafiyah**: Rujukan bawaan disebut terang, langkah dan dalil bisa diaudit, serta **Batas Wewenang** (*alat hitung atau refleksi mandiri, bukan fatwa final*) wajib tampil jelas.

### Temuan Struktural Terbesar
1. **Dua permata paling tahan LLM ada di repo, tetapi kurang diekspos**: **Hafalan Quran (SRS)** dan **Kalkulator Waris (Faraidh)** memiliki keunggulan struktural nyata yang tidak bisa digantikan prompt LLM. Sayangnya, Hafalan justru tidak punya tempat di navigasi bawah mobile (`BottomNav.tsx`), sedangkan Faraidh belum menampilkan audit trail 4 tahap dan **Batas Wewenang** secara mencolok di hasil.
2. **Sembilan fitur bekerja seperti pulau terpisah**: Hampir tidak ada **Jembatan Alami** antar-fitur. Dari halaman artikel blog tidak ada tautan kontekstual ke kalkulator/fitur harian; dari Faraidh dan Zakat tidak ada jembatan ke Mushaf/Hafalan; dari Mushaf dan Hafalan tidak ada pencatatan otomatis ke Amal Yaumi.
3. **Ada risiko kepercayaan dan pelanggaran batas LLM yang mendesak ditutup**: **Cek Halal Scanner** saat ini hanya membungkus `gemini-2.5-flash-lite` tanpa basis data resmi namun mengeluarkan label vonis *"Insya Allah Halal"* / *"Terindikasi Haram"*. Sementara FAQ **Cek Finansial (HEDE)** mengklaim data *"disimpan secara terenkripsi"*, padahal penyimpanan lokal masih berupa teks biasa di IndexedDB.

---

## 2. Peta Fitur Lawan Kebutuhan User Nyata & Uji Substitusi LLM

| Fitur & Rute | Peran Hibrida | Kebutuhan User Nyata (Job-to-be-Done) | Uji Substitusi LLM | Keunggulan Struktural yang LLM Tidak Andal Berikan | Vonis |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hafalan Quran** (`/hafalan`) | Harian (Inti Retensi) | Menjaga hafalan tetap mutqin dengan jadwal murajaah otomatis untuk diri sendiri atau keluarga | **Tahan Kuat** | Algoritma SRS tersimpan, 4 mode sembunyi teks, multi-profil lokal, bobot ayat berat, audio per ayat tercache, XP transparan | **Pertahankan** |
| **Mushaf Digital** (`/mushaf`) | Harian | Membaca Al-Quran dengan nyaman, tajwid jelas, arti per kata, audio, dan lanjut baca instan | **Tahan Kuat** | Nol halusinasi teks/harakat Al-Quran, virtual scroll ribuan ayat, tajwid warna deterministik, bedah kata dan Tafsir Kemenag | **Pertahankan** |
| **Jadwal Sholat & Kiblat** (`/sholat` + widget) | Harian | Mengecek waktu sholat terdekat dan arah kiblat seketika tanpa mengetik | **Tahan** | Kecepatan 0-prompt di Beranda, kompas giroskop real-time, jadwal bulanan Kemenag RI + PDF cetak | **Pertahankan** |
| **Amal Yaumi** (`/amal`) | Harian | Memuhasabah konsistensi ibadah harian secara privat dengan cepat | **Moderat** | Checklist 1 ketukan privat + peta panas konsistensi 150 hari tanpa friksi prompt | **Ubah** |
| **Kalkulator Waris / Faraidh** (`/faraidh`) | Episodik (Flagship) | Membagi harta waris keluarga secara akurat, bebas salah hitung, dan bisa dipertanggungjawabkan ke ahli waris | **Tahan Kuat (Menang Telak)** | **Mesin Deterministik** murni teruji unit & fuzz test untuk Hajb, 'Aul, Radd, Umariyyatain, Akdariyyah, Musytarakah, Kakek-Saudara, dan Dzawil Arham | **Pertahankan** |
| **Kalkulator Zakat** (`/zakat`) | Episodik | Menghitung kewajiban zakat multi-aset secara privat dengan bukti hitung rapi | **Moderat** | Privasi angka harta lokal, visualisasi nisab real-time, riwayat lokal, dan rekap PDF | **Ubah** |
| **Cek Finansial / HEDE** (`/hede`) | Episodik | Merefleksikan titik rawan syariah dalam keuangan pribadi secara privat plus alat bantu langkah perbaikan | **Terbelah** (Kuesioner rentan; Toolkit & Tathhir tahan) | Privasi lokal untuk topik sensitif, Kalkulator **Tathhirul Mal**, 8 template akad PDF, Jurnal Hijrah, tautan ke Waris/Zakat | **Ubah** (jangka panjang pertimbangkan **Gabung** payung Muamalah bersama Zakat & Waris) |
| **Cek Halal Scanner** (`/scanner`) | Episodik | Memastikan kehalalan produk kemasan saat belanja | **Kalah Telak** | Tidak ada keunggulan struktural saat ini karena hanya membungkus Gemini tanpa basis data BPJPH/MUI atau aturan bahan deterministik | **Hentikan** (dalam bentuk saat ini) |
| **Blog / Artikel** (`/blog`, `/blog/:slug`) | Episodik (Akuisisi Organik) | Memahami panduan fikih, waris, zakat, dan ibadah sebelum memakai alat hitung | **Rentan** (artikel umum tergerus AI Overviews & LLM) | Baru bernilai bila menjadi studi kasus manusiawi dan **Jembatan Alami** ke alat deterministik Nizamy | **Ubah** |
| **Asisten Suara** (`VoiceAssistant.tsx`) | Penopang lintas-fitur | Membuka surat atau kalkulator lewat suara | **Kalah / Rapuh** | Parser regex Web Speech API kalah dari dikte/asisten bawaan OS & LLM; dukungan browser tidak merata | **Hentikan** (nonaktifkan dari header global) |

---

## 3. Bedah Mendalam & Vonis Per Fitur

### 1. Hafalan Quran (`/hafalan`)
**Vonis: Pertahankan (Jadikan Jangkar Retensi & Navigasi Utama)**

- **Kebutuhan nyata**: Menjaga konsistensi **Murajaah** tanpa repot menghitung manual kapan harus mengulang surat/ayat, termasuk skenario orang tua memantau hafalan beberapa anak dalam satu perangkat.
- **Uji substitusi LLM**: **Tahan kuat**. LLM tidak bisa diandalkan untuk menyimpan jadwal SRS ratusan potongan ayat selama berbulan-bulan, menutup sebagian teks dengan empat mode disiplin (`full`, `blur`, `first-letter`, `hidden` di `src/features/hafalan/components/ReviewSession.tsx`), memutar audio per ayat yang stabil, atau memisahkan **Profil** keluarga di satu perangkat.
- **Bukti realitas di repo**:
  - Keunggulan nyata sudah matang: bobot ayat berat (`HEAVY_VERSES`), jadwal lokal WIB (`getLocalYYYYMMDD`), cache ayat berversi di IndexedDB (`nizamy_quran_verse_v2_`), dan transparansi sumber XP pada toast hasil sesi (`src/features/hafalan/HafalanTracker.tsx`).
  - **Celah manfaat**:
    1. Absen dari `src/components/layout/BottomNav.tsx` (empat slot mobile saat ini hanya Beranda, Al-Quran, Sholat, Artikel).
    2. Kartu Hafalan di `src/features/home/Home.tsx` (`useHomeData`) masih membaca `localStorage` (`nizamy_hafalan_users` dan `nizamy_hafalan_data_*`), bukan IndexedDB tempat data baru disimpan, sehingga progres nyata tidak tampil di Beranda bagi pengguna yang datanya sudah di IndexedDB.
    3. Pengingat harian (`src/services/hafalan-reminder.service.ts`) hanya dapat dijamin tampil saat aplikasi dibuka karena keterbatasan web push tanpa server.
    4. Jaring pengaman kehilangan data belum menonjol di alur Hafalan; pengguna baru menemukan ekspor-impor JSON jika membuka Pengaturan global.
- **Arah eksekusi**: Beri slot utama di `BottomNav.tsx` (menggantikan Artikel), perbaiki pembacaan progres Hafalan di Beranda dari IndexedDB, dan hadirkan pengingat backup lokal berkala sebelum mempertimbangkan **Akun Opsional** (ADR 0004).

### 2. Mushaf Al-Quran Digital (`/mushaf`)
**Vonis: Pertahankan (Perkuat Offline Sejati & Sambungkan ke Hafalan)**

- **Kebutuhan nyata**: Membaca Al-Quran setiap hari dengan tenang, memahami kata/tafsir, dan melanjutkan bacaan tepat di ayat terakhir tanpa distraksi.
- **Uji substitusi LLM**: **Tahan kuat**. Untuk teks suci, nol halusinasi huruf dan harakat adalah syarat mutlak. Pengalaman virtual scroll 6000+ ayat, pewarnaan tajwid deterministik (`src/features/mushaf/logic/tajwid.helper.ts`), bedah per kata, audio kata, dan Wake Lock tidak dapat digantikan chat LLM.
- **Bukti realitas di repo**:
  - Sumber data utama (`src/features/mushaf/logic/mushaf.service.ts`) memakai `api.quran.com/api/v4`, `audio.qurancdn.com`, dan `equran.id/api/v2`.
  - **Celah manfaat**:
    1. `public/sw.js` hanya mencache `api.alquran.cloud` dan `everyayah.com`, **bukan** `api.quran.com`, `audio.qurancdn.com`, maupun `equran.id`. Artinya, klaim PWA offline-first belum berlaku untuk pengalaman Mushaf utama.
    2. Tidak ada tombol kontekstual untuk memasukkan ayat yang sedang dibaca ke daftar **Hafalan** atau menandai **Tilawah** selesai di **Amal Yaumi**.
- **Arah eksekusi**: Selaraskan strategi cache offline dengan endpoint Mushaf yang sebenarnya dan tambahkan aksi lintas-fitur ke Hafalan serta Amal Yaumi.

### 3. Jadwal Sholat & Kiblat (`/sholat` + `PrayerWidget`)
**Vonis: Pertahankan (Tambahkan Hitungan Offline Lokal)**

- **Kebutuhan nyata**: Mengetahui waktu sholat berikutnya dan arah kiblat secara instan saat bepergian atau sebelum beribadah.
- **Uji substitusi LLM**: **Tahan**. Keunggulan utamanya bukan kecerdasan, melainkan **kecepatan 0-prompt** di Beranda dan akses sensor kompas perangkat (`src/features/prayer/components/QiblaCompass.tsx`).
- **Bukti realitas di repo**:
  - Menggunakan standar Kemenag RI (`method=20`) dari `api.aladhan.com` dan reverse geocoding `api.bigdatacloud.net` (`src/features/prayer/logic/prayer.service.ts`).
  - **Celah manfaat**:
    1. Tidak ada fallback hitungan astronomi lokal ketika perangkat offline dan cache bulanan belum tersedia.
    2. Validasi tanggal cache harian memakai `new Date().toISOString().split('T')[0]` (UTC), yang berisiko memicu cache tidak cocok pada dini hari WIB (pukul 00.00 sampai 06.59 WIB).
    3. Belum terhubung dengan pencatatan sholat fardhu di Amal Yaumi.
- **Arah eksekusi**: Perbaiki kunci tanggal lokal, siapkan perhitungan offline berbasis koordinat terakhir, dan sambungkan pintasan konfirmasi sholat ke Amal Yaumi bila pengguna mengaktifkannya.

### 4. Amal Yaumi (`/amal`)
**Vonis: Ubah (Fleksibilkan, Sambungkan Otomatis, & Selaraskan Nada Visual)**

- **Kebutuhan nyata**: Sarana muhasabah harian yang privat, cepat, dan memberi gambaran konsistensi tanpa memicu rasa bersalah berlebihan.
- **Uji substitusi LLM**: **Moderat**. Checklist 1 ketukan dan heatmap 150 hari jelas lebih cepat dan privat daripada melapor ibadah setiap malam ke LLM. Namun jika daftar tugas terlalu kaku dan terpisah dari fitur lain, pengguna mudah berhenti memakainya dalam 1 sampai 2 minggu.
- **Bukti realitas di repo**:
  - Daftar 16 tugas (`src/features/amal/constants.ts`) bersifat hardcoded tanpa kustomisasi pengguna maupun dukungan multi-profil.
  - Tidak ada mode **udzur/haid** untuk Muslimah, sehingga hari ketika tidak sholat otomatis merusak skor dan warna heatmap.
  - Masih terputus total dari Mushaf (Tilawah), Hafalan (Murajaah), dan Jadwal Sholat.
  - Nada visual dan copy belum selaras dengan `DESIGN.md`: masih menampilkan perayaan layar penuh confetti `"SEMPURNA!"`, gradien indigo-ungu (`src/features/amal/AmalYaumiApp.tsx`), serta sapaan `"Kamu"` di `AMAL_FAQ` (bukan `"Anda"`).
- **Arah eksekusi**: Jadikan Amal Yaumi fleksibel (target pilihan pengguna + mode udzur), otomatis terisi ketika pengguna menyelesaikan tilawah/murajaah, dan tenangkan visualnya agar seirama dengan `DESIGN.md`.

### 5. Kalkulator Waris / Faraidh (`/faraidh`)
**Vonis: Pertahankan (Flagship Episodik: Perkuat Audit Trail, Batas Wewenang, & Jembatan Alami)**

- **Kebutuhan nyata**: Memastikan pembagian harta peninggalan keluarga tepat secara matematis dan fikih, memiliki rujukan dalil yang bisa dibagikan ke seluruh ahli waris dalam bentuk PDF yang rapi, tanpa salah hitung.
- **Uji substitusi LLM**: **Tahan kuat (menang telak)**. Ini contoh paling tajam mengapa Nizamy dibutuhkan. LLM publik sangat sering keliru dalam logika berantai *Hajb* (penghalang), *'Aul*, *Radd*, *Umariyyatain*, *Akdariyyah*, *Musytarakah*, kakek bersama saudara, dan *Dzawil Arham*. Di Nizamy, `src/features/faraidh/logic/faraidh.service.ts` adalah **Mesin Deterministik** murni ([ADR 0001](adr/0001-mutation-free-hajb-and-pure-functions.md)) yang dilindungi unit test dan fuzz test (`faraidh.service.test.ts`, `faraidh.fuzz.test.ts`).
- **Bukti realitas di repo**:
  - Sudah mendukung pengurangan utang dan batas wasiat 1/3 sebelum pembagian, catatan KHI Pasal 185 untuk cucu pengganti, grafik distribusi, rujukan ayat per ahli waris, dan ekspor PDF.
  - **Celah manfaat**:
    1. Belum ada banner **Batas Wewenang** (*alat hitung simulasi, bukan fatwa atau penetapan pengadilan agama*) dan pernyataan posisi rujukan bawaan (Jumhur/Syafi'i vs KHI) yang mencolok di layar hasil dan PDF.
    2. Tahapan perhitungan (Utang/Wasiat -> Hajb -> Furudh -> Ashabah/'Aul/Radd) belum disajikan sebagai ringkasan **audit trail** langkah demi langkah yang mudah dipindai keluarga.
    3. Form lengkap 30+ jenis ahli waris dapat terasa mengintimidasi pemula. Sesuai [ADR 0003](adr/0003-llm-translator-only-boundary.md), ini kandidat terbaik untuk **Penerjemah Input/Output** opsional (mengubah cerita keluarga menjadi isian form untuk diverifikasi pengguna) atau wizard bertahap.
    4. Nol **Jembatan Alami** ke fitur harian, misalnya tombol langsung membuka dalil QS. An-Nisa': 11, 12, atau 176 di Mushaf.
- **Arah eksekusi**: Tonjolkan posisi rujukan + **Batas Wewenang**, tampilkan audit trail 4 tahap di hasil dan PDF, permudah alur input awam, serta tambahkan tautan ayat rujukan ke `/mushaf`.

### 6. Kalkulator Zakat (`/zakat`)
**Vonis: Ubah (Tambahkan Zakat Penghasilan, Kejelasan Acuan Nisab, & Jembatan Alami)**

- **Kebutuhan nyata**: Menghitung kewajiban zakat tahunan atau Ramadhan secara privat dengan angka nisab terkini yang bisa dipercaya dan disimpan sebagai bukti pribadi.
- **Uji substitusi LLM**: **Moderat**. Rumus zakat lebih sederhana dari waris sehingga LLM cukup baik menjelaskannya, namun Nizamy tetap unggul pada privasi angka harta lokal, visualisasi progres nisab real-time, rekap multi-aset dalam satu PDF, dan riwayat lokal.
- **Bukti realitas di repo**:
  - **Celah manfaat terbesar**: **Zakat Penghasilan/Profesi tidak tersedia** di `src/features/zakat/logic/zakat.service.ts` maupun `ZAKAT_TABS`, padahal itu jenis zakat paling sering dihitung pekerja Muslim urban Indonesia.
  - Harga acuan default hardcoded di `src/features/zakat/ZakatCalculator.tsx` (`goldPrice: 3000000`, `silverPrice: 48000`, `ricePrice: 15000`) tanpa label sumber atau tanggal pembaruan.
  - Terdapat kontradiksi antara copy FAQ dan implementasi: `ZAKAT_FAQ` (`src/features/zakat/constants.ts`) menyatakan zakat ternak hanya memakai qiyas dagang 2,5%, padahal `zakat.service.ts` sudah mengimplementasikan mode klasik (*saimah*) untuk kambing dan sapi.
  - Belum ada pengingat haul tahunan maupun **Jembatan Alami** ke fitur harian atau panduan penyaluran.
- **Arah eksekusi**: Tambahkan Zakat Penghasilan (beserta catatan khilafiyah nisabnya sesuai ADR 0005), cantumkan label jelas bahwa harga nisab adalah acuan manual/tanggal tertentu, selaraskan FAQ dengan mesin hitung, dan tambah jembatan ke Mushaf/Amal Yaumi (misalnya pengingat sedekah/haul).

### 7. Cek Finansial / H.E.D.E (`/hede`)
**Vonis: Ubah (Reframing menjadi Refleksi & Toolkit Keuangan Syariah; Pertimbangkan Gabung Payung Muamalah)**

- **Kebutuhan nyata**: Menemukan titik rawan riba/gharar/maysir/zulm secara privat tanpa rasa malu bercerita ke orang lain, lalu mendapat alat praktis untuk mulai memperbaiki (menghitung **Tathhirul Mal**, template akad syariah, dan jurnal langkah hijrah).
- **Uji substitusi LLM**: **Terbelah**.
  - *Bagian rentan*: Kuesioner bercabang statis dengan *Poison Logic* (mengunci skor maksimal 40 saat ada pelanggaran berat) terasa kaku dibanding berdiskusi bernuansa dengan LLM dan berisiko terasa seperti "vonis" tanpa **Transparansi Khilafiyah** (misalnya perbedaan pandangan DSN-MUI vs pendapat ketat terkait bank/asuransi/e-wallet).
  - *Bagian tahan LLM*: Privasi lokal untuk pengakuan sensitif, **Kalkulator Tathhir** (`TathhirCalculator.tsx`), **8 Template Akad Syariah PDF** (`TOOLKIT_ITEMS`), **Jurnal Hijrah**, dan **Jembatan Alami** yang sudah ada ke `/faraidh` dan `/zakat`.
- **Bukti realitas di repo (Celah Kepercayaan Kritis)**:
  1. `HEDE_FAQ` (`src/features/hede/constants.ts`) mengklaim: *"Semua jawaban dan hasil diagnosa disimpan secara terenkripsi di dalam HP Anda sendiri."* Kenyataannya penyimpanan IndexedDB bersifat lokal tetapi **tidak terenkripsi**. Klaim ini wajib segera dikoreksi menjadi jujur (*disimpan lokal di perangkat Anda, tidak dikirim ke server*).
  2. Terdapat jeda animasi palsu `setTimeout` 2,5 detik (`src/features/hede/HedeApp.tsx`) sebelum menampilkan hasil hitung sinkron. Bagi **Tolok Ukur Melek AI**, jeda buatan ini merusak kesan jujur dan responsif.
  3. **Batas Wewenang** (*bukan fatwa final*) hanya ada di dalam FAQ, belum tampil jelas di layar laporan utama dan PDF.
- **Arah eksekusi**: Hapus klaim enkripsi palsu dan jeda buatan; tampilkan **Batas Wewenang** dan **Transparansi Khilafiyah** di laporan; posisikan ulang sebagai *Refleksi & Toolkit Keuangan Syariah* (menonjolkan Tathhir, template akad, dan Jurnal Hijrah). Dalam jangka panjang, pertimbangkan **menggabungkan** Zakat, Waris, dan Refleksi Finansial di bawah satu payung navigasi *Muamalah* agar Beranda lebih tenang.

### 8. Cek Halal Scanner (`/scanner`)
**Vonis: Hentikan (Dalam Bentuk Saat Ini)**

- **Kebutuhan nyata**: Memastikan kehalalan produk kemasan secara cepat dan dapat dipercaya saat berbelanja.
- **Uji substitusi LLM**: **Kalah telak** dan **melanggar langsung [ADR 0003](adr/0003-llm-translator-only-boundary.md)**.
- **Bukti realitas di repo**:
  - `src/features/scanner/logic/scanner.service.ts` dan `api/gemini.php` mengirim gambar kemasan ke `gemini-2.5-flash-lite` dengan batas 10 permintaan/jam per IP dan instruksi sistem berisi 4 aturan umum singkat. Tidak ada basis data BPJPH/MUI maupun tabel bahan/E-number deterministik.
  - `src/features/scanner/components/ScanResultCard.tsx` menampilkan lencana besar seolah sertifikat resmi: **"Insya Allah Halal"**, **"Syubhat (Hati-hati)"**, atau **"Terindikasi Haram"**, disertai label **"Akurasi AI: High"** tanpa peringatan **Batas Wewenang** bahwa hasil bukan sertifikasi halal resmi.
  - Di mata **Tolok Ukur Melek AI**, memotret kemasan langsung di aplikasi Gemini/ChatGPT gratis memberi analisis lebih baik dengan model lebih kuat, sementara tim kecil Nizamy menanggung biaya API, risiko keamanan key, dan risiko syariah/reputasi jika LLM salah menebak logo atau bahan.
- **Arah eksekusi**: Hentikan dan arsipkan fitur dalam bentuk wrapper LLM saat ini. Fitur pemindai baru layak dihidupkan kembali bila memenuhi syarat ketat **ADR 0003**: LLM hanya membaca teks komposisi/OCR, lalu status dicocokkan secara deterministik ke basis data resmi BPJPH atau daftar bahan/E-number terverifikasi dengan judul yang jujur (*Pemeriksa Komposisi Bahan*, bukan vonis halal).

### 9. Blog / Artikel (`/blog` & `/blog/:slug`)
**Vonis: Ubah (Reposisi Menjadi Pintu Masuk Kontekstual ke Alat)**

- **Kebutuhan nyata**: Memahami konteks fikih dan contoh kasus nyata (misalnya pembagian waris dengan kasus *'Aul* atau cara menghitung zakat emas) sebelum menggunakan kalkulator.
- **Uji substitusi LLM**: **Rentan**. Artikel informatif umum (terlebih yang berasal dari draf generator AI, terlihat dari komentar perbaikan `&nbsp;` di `src/pages/BlogPostPage.tsx`) sangat mudah digantikan Google AI Overviews dan chat LLM.
- **Bukti realitas di repo**:
  - Blog saat ini mengambil 1 dari 4 slot utama `src/components/layout/BottomNav.tsx` mobile.
  - Di `src/pages/BlogPostPage.tsx` **belum ada satu pun Jembatan Alami** (blok CTA atau tautan kontekstual) yang mengarahkan pembaca artikel menuju `/faraidh`, `/zakat`, `/hede`, `/hafalan`, atau `/mushaf`.
- **Arah eksekusi**: Lepas slot Blog dari `BottomNav.tsx` (berikan ke Hafalan). Fokuskan konten pada panduan pendamping alat dan studi kasus yang disunting manusia dengan rujukan jelas, dan wajibkan tautan kontekstual ke fitur Nizamy terkait di dalam maupun akhir artikel.

### 10. Penopang Lintas-Fitur: Asisten Suara (`VoiceAssistant.tsx` & `useNizamyVoice.ts`)
**Vonis: Hentikan (Nonaktifkan dari Header Global)**

- **Kebutuhan nyata**: Navigasi cepat ke surat atau kalkulator tanpa mengetik.
- **Uji substitusi LLM**: **Kalah / rapuh**. Bergantung pada Web Speech API dengan dukungan tidak merata lintas peramban mobile dan parser regex terbatas (`src/hooks/useNizamyVoice.ts`). Beban pemeliharaan dan kerumitan UI di header global tidak sebanding dengan manfaat nyata bagi **Pengguna Inti** dibandingkan mempercepat navigasi visual.

---

## 4. Celah Kebutuhan Nyata yang Belum Dilayani

Berdasarkan profil **Pengguna Inti** (Muslim Indonesia umum dan keluarga, dengan penghafal Quran sebagai inti retensi terkuat), ada 7 celah nyata yang belum terlayani:

1. **Zakat Penghasilan/Profesi & Pengingat Haul Tahunan**: Kebutuhan zakat paling rutin bagi pekerja urban Indonesia belum tersedia sama sekali.
2. **Ritme Harian Terpadu Antar-Fitur**: Mushaf, Hafalan, Jadwal Sholat, dan Amal Yaumi masih berjalan sendiri-sendiri; belum ada pengalaman satu alur ibadah harian yang saling mengonfirmasi progres.
3. **Akses Offline Sejati untuk Mushaf & Jadwal Sholat**: Bepergian, di masjid dengan sinyal lemah, atau saat mematikan data untuk khusyuk belum sepenuhnya terlindungi oleh cache service worker dan perhitungan waktu sholat lokal.
4. **Input Ramah Awam untuk Kasus Waris**: Tidak ada **Penerjemah Input/Output** opsional (misalnya menulis cerita singkat keluarga lalu memverifikasi hasilnya di form deterministik) atau wizard bertahap yang memandu pemula.
5. **Teks Dzikir Pagi & Petang yang Langsung Dapat Dibaca**: Amal Yaumi mencantumkan centang *"Dzikir Pagi"* dan *"Dzikir Petang"*, tetapi Nizamy belum menyediakan teks dzikir singkatnya sehingga pengguna tetap harus keluar ke aplikasi lain.
6. **Jaring Pengaman Backup Lokal yang Mudah untuk Keluarga**: Belum ada pengingat ramah dan alur ekspor-impor lokal yang jelas di dalam Hafalan untuk melindungi **Profil** keluarga dari risiko pembersihan cache peramban (Tangga 1 ADR 0004).
7. **Fleksibilitas Mode Udzur/Haid & Target Pribadi**: Penting agar **Amal Yaumi** terasa memeluk dan realistis bagi Muslimah serta pengguna dengan ritme harian berbeda.

---

## 6. Status Eksekusi Perbaikan (25 Desember 2026)

| Prioritas | Tindakan | Status | Catatan |
| :--- | :--- | :--- | :--- |
| **P1** | Hentikan/turunkan klaim Cek Halal Scanner sesuai ADR 0003 | `[SELESAI]` | Kartu Beranda utama dibersihkan dari Cek Halal; `ScanResultCard.tsx` diturunkan menjadi *Pemeriksaan Komposisi (Eksperimental)* dengan banner **Batas Wewenang** dan tautan resmi BPJPH; route `/scanner` diberi `noindex, follow` dan dikeluarkan dari sitemap. |
| **P1** | Koreksi klaim enkripsi palsu & jeda 2,5 detik di HEDE | `[SELESAI]` | Klaim "terenkripsi" dihapus di `LegalModal.tsx` dan `hede/constants.ts`; jeda buatan `setTimeout` 2,5 detik dihapus di `HedeApp.tsx`. |
| **P1** | Banner **Batas Wewenang** di Faraidh & HEDE | `[SELESAI]` | Banner mencolok dipasang di `ResultsDisplay.tsx` dan `HedeReport.tsx`. |
| **P1** | Angkat Hafalan ke `BottomNav` & baca progres dari IndexedDB di Beranda | `[SELESAI]` | Slot *Artikel* di `BottomNav.tsx` diganti *Hafalan*; `Home.tsx` (`useHomeData`) membaca progres dari `getAllUsers` + `loadUserData` (IndexedDB). |
| **P1** | Nonaktifkan Asisten Suara dari header global | `[SELESAI]` | Dicabut dari `Layout.tsx`; berkas `VoiceAssistant.tsx`, `useNizamyVoice.ts`, dan `voice.service.ts` dibersihkan. |
| **P2** | Tambah **Zakat Penghasilan/Profesi** & selaraskan FAQ zakat ternak | `[SELESAI]` | Tab `Penghasilan` (bulanan/tahunan, nisab 85g emas, catatan khilafiyah) ditambahkan; `ZakatCalculator.tsx` merge default agar data lama aman; keterangan acuan harga manual dan FAQ ternak klasik diselaraskan. |
| **P2** | **Jembatan Alami** (Blog -> Alat, Faraidh -> Mushaf) | `[SELESAI]` | Blok CTA kontekstual berbasis kategori ditambahkan di `BlogPostPage.tsx`; tautan langsung `QS. An-Nisa': 11` ditambahkan di `ResultsDisplay.tsx`. |
| **P2** | Audit Trail 4 tahap di Faraidh | `[SELESAI]` | Ringkasan langkah 1-4 (Harta bersih -> Hajb -> Furudh -> Ashabah/Koreksi) tampil di `ResultsDisplay.tsx`. |
| **P3** | Offline cache Mushaf (`api.quran.com`, `equran.id`, `audio.qurancdn.com`) & tanggal lokal Sholat | `[SELESAI]` | Diperbarui di `public/sw.js` dan `src/features/prayer/logic/prayer.service.ts`. |
| **P3** | Rombak Amal Yaumi (mode udzur, kustomisasi tugas, auto-sync ibadah), Dzikir Pagi-Petang, & Penerjemah Input Waris | `[TERTUNDA]` | Fitur produk baru berskala lebih besar; layak dijadikan sprint produk berikutnya setelah rilis P0-P2 tervalidasi. |
| **P3** | Akun Opsional dengan sinkronisasi terenkripsi | `[TERTUNDA]` | Sesuai ADR 0004, menunggu bukti retensi dan evaluasi setelah backup lokal diperkuat. |

---

## 5. Prioritas Perbaikan Manfaat (Roadmap Nilai untuk Tim Kecil)

Urutan ini disusun berdasarkan dampak manfaat, pengurangan risiko kepercayaan, dan efisiensi usaha tim kecil (bukan daftar bug teknis):

### Prioritas 1: Tutup Risiko Kepercayaan & Buka Jalur Retensi Utama
- **Hentikan/arsipkan Cek Halal Scanner** dalam bentuk wrapper LLM saat ini (patuh pada ADR 0003 dan menutup risiko syariah serta biaya API).
- **Perbaiki kejujuran klaim & Batas Wewenang**: hapus klaim enkripsi palsu di `HEDE_FAQ`, hapus jeda buatan 2,5 detik di HEDE, dan tampilkan banner **Batas Wewenang** + posisi rujukan **Arus Utama Indonesia** secara mencolok di layar hasil dan PDF Faraidh serta HEDE.
- **Angkat Hafalan Quran sebagai jangkar harian**: tukar slot *Artikel* di `BottomNav.tsx` dengan *Hafalan*, dan perbaiki pembacaan ringkasan progres Hafalan di Beranda agar membaca IndexedDB.
- **Nonaktifkan Asisten Suara** dari header global untuk menyederhanakan antarmuka dan mengurangi beban pemeliharaan.

### Prioritas 2: Perkuat Nilai Hibrida & Magnet Organik
- **Tambahkan Zakat Penghasilan/Profesi** lengkap dengan keterangan acuan harga nisab dan catatan khilafiyah, serta selaraskan FAQ zakat ternak dengan mesin hitung.
- **Bangun Jembatan Alami lintas-fitur**: wajibkan CTA kontekstual dari `/blog/:slug` ke alat terkait, dan tambahkan tautan ayat rujukan dari hasil Faraidh (`QS. An-Nisa': 11, 12, 176`) langsung ke `/mushaf`.
- **Tampilkan Audit Trail 4 Tahap di Faraidh** (Utang/Wasiat -> Hajb -> Furudh -> Ashabah/'Aul/Radd) di layar hasil dan PDF agar makin tak tertandingi oleh jawaban chat LLM.
- **Perkuat Ekspor-Impor Lokal** sebagai jaring pengaman nyata di dalam dashboard Hafalan (Tangga 1 ADR 0004).

### Prioritas 3: Pendalaman Retensi & Jalur Keberlanjutan Etis
- **Wujudkan Offline Sejati** untuk Mushaf (selaraskan cache `sw.js` dengan `api.quran.com`, `equran.id`, `audio.qurancdn.com`) dan fallback astronomi lokal + perbaikan tanggal lokal pada Jadwal Sholat.
- **Rombak Amal Yaumi** agar terhubung otomatis ke aktivitas Mushaf/Hafalan/Sholat, mendukung mode udzur/haid, kustomisasi tugas, dan diselaraskan dengan ketenangan visual `DESIGN.md` (pertimbangkan penyediaan teks ringkas Dzikir Pagi & Petang).
- **Eksperimen Penerjemah Input/Output untuk Waris** (mengubah cerita kasus menjadi parameter form yang wajib diverifikasi pengguna sebelum masuk **Mesin Deterministik**).
- **Validasi Akun Opsional dengan Sinkronisasi Terenkripsi** sebagai jalur monetisasi keberlanjutan tanpa iklan begitu data retensi penghafal Quran membuktikan kebutuhannya (Tangga 2 ADR 0004).
