# Nizamy

Aplikasi pendamping ibadah harian dan utilitas syariah lokal untuk Muslim Indonesia yang mengutamakan manfaat dakwah nyata, ketepatan yang dapat diaudit, serta privasi perangkat pengguna.

## Language

### Pengguna & Identitas

**Pengguna Inti**:
Muslim Indonesia umum dan keluarga yang ingin ibadah hariannya lebih teratur, dengan penghafal Al-Quran sebagai inti retensi terkuat dan keluarga multi-profil sebagai skenario nyata.
_Avoid_: User umum, audiens, trafik

**Tolok Ukur Melek AI**:
Standar pengujian daya tahan fitur dari kacamata Muslim urban yang akrab memakai LLM sehari-hari; fitur dianggap rapuh bila nilainya bisa digantikan dengan prompt singkat ke LLM publik.
_Avoid_: Power user, pengguna teknis

**Segmen Sekunder**:
Santri, pengajar, atau ustadz yang dilayani hanya bila tidak mengorbankan kesederhanaan pengalaman bagi **Pengguna Inti**.
_Avoid_: Pasar utama, pengguna ahli

**Profil**:
Identitas lokal di perangkat pengguna untuk memisahkan data ibadah (misalnya antar-anggota keluarga) tanpa pendaftaran atau login.
_Avoid_: Akun, User

**Akun Opsional**:
Identitas sinkronisasi lintas perangkat yang tidak pernah menjadi gerbang masuk dan hanya relevan untuk progres ibadah jangka panjang.
_Avoid_: Login wajib, pendaftaran awal

### Model Produk & Peran Fitur

**Fitur Harian**:
Fitur ibadah yang dipakai rutin setiap hari dan dinilai dari retensi serta progres ibadah nyata **Pengguna Inti**.
_Avoid_: Fitur utama saja

**Fitur Episodik**:
Fitur kebutuhan berkala atau sekali seumur hidup yang dinilai dari ketepatan, kepercayaan, dan kemampuannya membangun **Jembatan Alami** ke **Fitur Harian**.
_Avoid_: Fitur sampingan, pelengkap

**Jembatan Alami**:
Tautan kontekstual yang mengantar pengguna dari **Fitur Episodik** atau artikel ke **Fitur Harian** sesuai kebutuhan saat itu tanpa memaksa atau mengganggu kekhusyukan.
_Avoid_: Pop-up promosi, upsell paksa

### Batas AI & Otoritas Syariah

**Mesin Deterministik**:
Aturan baku atau basis data terverifikasi yang menghasilkan perhitungan atau status yang konsisten dan dapat diaudit langkah demi langkah.
_Avoid_: Kalkulator AI, mesin prediksi

**Penerjemah Input/Output**:
Peran tunggal yang diizinkan bagi LLM di Nizamy, yaitu mengubah bahasa alami atau gambar kemasan menjadi masukan terstruktur atau penjelasan mudah dibaca tanpa mengambil keputusan hukum atau hitungan.
_Avoid_: Asisten fatwa AI, juri halal AI

**Arus Utama Indonesia**:
Rujukan fikih dan standar resmi yang umum dipakai di Indonesia (Jumhur/Mazhab Syafi'i, Kemenag RI, MUI/DSN-MUI, BAZNAS, BPJPH) sebagai bawaan seluruh fitur.
_Avoid_: Multi-mazhab sejak awal, pandangan eksklusif

**Transparansi Khilafiyah**:
Penyampaian terbuka atas posisi rujukan yang dipakai serta catatan ringkas bila terdapat perbedaan pendapat ulama yang berdampak pada hasil.
_Avoid_: Vonis tunggal tanpa rujukan

**Batas Wewenang**:
Pernyataan eksplisit pada hasil fitur fikih dan keuangan bahwa keluaran Nizamy adalah alat hitung atau refleksi mandiri, bukan fatwa final atau ketetapan hukum resmi.
_Avoid_: Syarat dan ketentuan tersembunyi

### Konsep Ibadah & Muamalah Inti

**Murajaah**:
Pengulangan terjadwal atas ayat yang sudah dihafal untuk menjaga kekuatan hafalan dalam **Profil**.
_Avoid_: Review, latihan ulang

**Tathhirul Mal**:
Pembersihan harta dari unsur non-halal (seperti bunga bank) dengan menyalurkannya untuk maslahat umum atau fakir miskin tanpa niat sedekah.
_Avoid_: Sedekah pembersih

## Flagged Ambiguities

- **Istilah "User"**: Di berbagai dokumen dan diskusi lama, kata ini sering dipakai bergantian untuk audiens, penguji fitur, dan pemilik data lokal. Pisahkan secara tegas menjadi **Pengguna Inti**, **Tolok Ukur Melek AI**, dan **Profil**.
- **Istilah "AI di Nizamy"**: Jangan menyebut seluruh bantuan cerdas sebagai "AI". Bedakan secara tegas antara **Penerjemah Input/Output** (diizinkan) dan pengambil keputusan hukum atau hitungan syariah (dilarang).
- **Istilah "Local-First"**: Tidak berarti menutup pintu sinkronisasi selamanya. Data sensitif finansial dan keluarga tetap lokal di perangkat, sedangkan progres ibadah jangka panjang memakai **Profil** lokal sebagai bawaan dengan peluang **Akun Opsional** di tahap lanjut.

## Example Dialogue

**Pengembang**: "Untuk fitur Cek Halal, apakah kita tetap boleh mengirim foto kemasan ke model AI supaya langsung keluar label Halal atau Haram?"

**Pemilik Produk**: "Tidak. Di Nizamy, model AI hanya boleh menjadi **Penerjemah Input/Output**, misalnya membaca teks komposisi dari foto. Keputusan status wajib datang dari **Mesin Deterministik** atau basis data resmi sesuai **Arus Utama Indonesia**, disertai **Batas Wewenang** bahwa hasil bukan sertifikasi halal resmi."

**Pengembang**: "Kalau untuk **Pengguna Inti** yang sedang menghitung waris, form panjang kadang membingungkan. Bolehkah mereka menceritakan kasusnya dengan bahasa sehari-hari?"

**Pemilik Produk**: "Boleh, selama AI hanya menerjemahkan cerita menjadi masukan terstruktur untuk **Mesin Deterministik** waris. Angka pembagian dan dalil harus tetap bisa diaudit langkahnya, dengan **Transparansi Khilafiyah** yang jelas."

**Pengembang**: "Dan supaya tetap tahan terhadap **Tolok Ukur Melek AI**, setelah mereka selesai melihat hasil waris?"

**Pemilik Produk**: "Beri **Jembatan Alami** ke **Fitur Harian**, misalnya langsung membuka ayat rujukan di mushaf atau menyimpan progres bacaan di **Profil** lokal mereka tanpa memaksa membuat **Akun Opsional**."
