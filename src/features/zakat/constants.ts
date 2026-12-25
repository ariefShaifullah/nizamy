export const ZAKAT_FAQ = [
  {
    question: "Apa perbedaan Zakat Fitrah dan Zakat Maal?",
    answer:
      "Zakat Fitrah adalah zakat badan yang wajib dikeluarkan setiap Muslim di bulan Ramadhan (sebelum shalat Idul Fitri) untuk mensucikan diri, biasanya berupa makanan pokok (beras). \n\nZakat Maal adalah zakat harta yang wajib dikeluarkan apabila harta tersebut telah mencapai nisab (batas minimal) dan haul (kepemilikan 1 tahun). Ini mencakup tabungan, emas, perniagaan, dan investasi.",
  },
  {
    question: "Apa itu Nisab dan Haul dalam Zakat?",
    answer:
      "Nisab adalah batas minimal jumlah harta yang menyebabkan harta tersebut wajib dizakati. Contoh: Nisab emas adalah 85 gram. \n\nHaul adalah batas waktu kepemilikan harta yang harus sudah berlalu selama satu tahun hijriyah (kecuali zakat pertanian yang dibayar saat panen).",
  },
  {
    question: "Apa itu Zakat Rikaz dan mengapa tarifnya 20%?",
    answer:
      "Rikaz adalah harta temuan (harta karun terpendam) atau hadiah tak terduga (undian/windfall). \n\nKarena didapatkan tanpa susah payah (biaya/keringat) dan tanpa menunggu satu tahun (haul), syariat menetapkan tarifnya lebih besar yaitu 20% (seperlima) berdasarkan sabda Nabi SAW: 'Dan pada rikaz, (zakatnya) adalah seperlima.' (HR. Bukhari & Muslim).",
  },
  {
    question: "Bagaimana perhitungan Zakat Ternak di aplikasi ini?",
    answer:
      "Aplikasi ini menyediakan dua mode: mode Niaga (qiyas nilai jual dikali 2,5%) dan mode Klasik (per ekor hewan ternak seperti kambing mulai 40 ekor dan sapi mulai 30 ekor). Untuk kasus kombinasi ternak yang kompleks, silakan berkonsultasi dengan ustadz atau lembaga amil zakat.",
  },
  {
    question: "Bagaimana acuan Zakat Penghasilan/Profesi?",
    answer:
      "Sesuai acuan BAZNAS dan MUI, zakat penghasilan menggunakan nisab setara 85 gram emas per tahun (atau 85/12 per bulan) dengan tarif 2,5%. Perlu diketahui ada perbedaan pendapat ulama: sebagian ulama klasik menggabungkan penghasilan ke Zakat Maal setelah melewati haul satu tahun, dan sebagian menggunakan qiyas hasil pertanian (524 kg beras).",
  },
  {
    question: "Apakah hutang mengurangi kewajiban Zakat?",
    answer:
      "Ya, menurut mayoritas ulama, hutang yang jatuh tempo (harus segera dibayar) mengurangi total harta wajib zakat. Kalkulator ini menyediakan kolom 'Hutang' yang akan otomatis mengurangi total aset Anda sebelum dibandingkan dengan nisab.",
  },
  {
    question: "Apakah boleh membayar Zakat Fitrah dengan Uang?",
    answer:
      "Mazhab Syafi'i (yang umum di Indonesia) mewajibkan makanan pokok (beras). Namun, Mazhab Hanafi membolehkan membayar dengan nilai uang (qimah) yang setara. \n\nKalkulator ini menyediakan kedua opsi agar Anda bisa menghitung estimasi biaya jika ingin membayar melalui lembaga zakat yang menerima uang.",
  },
  {
    question: "Mengapa Nisab Emas 85 gram dan Perak 595 gram?",
    answer:
      'Hal ini bersumber dari hadits riwayat Abu Daud No. 1573 dari Ali bin Abi Thalib r.a., di mana Rasulullah SAW bersabda: "...Jika engkau memiliki 200 dirham dan telah berlalu satu tahun, maka zakatnya 5 dirham. Dan tidak ada kewajiban zakat pada emas hingga mencapai 20 dinar..." \n\nUlama kontemporer mengonversi 20 Dinar setara ±85 gram emas dan 200 Dirham setara ±595 gram perak.\n\nJika harta Anda (tunai, tabungan, saham) nilainya setara atau lebih dari harga 85 gram emas saat ini, maka wajib zakat 2.5%.',
  },
];

export const ZAKAT_TABS = [
  { id: 'fitrah', label: 'Fitrah', icon: '/images/icon_zakat_fitrah.png' },
  { id: 'income', label: 'Penghasilan', icon: '/images/icon_zakat_maal.png' },
  { id: 'maal', label: 'Maal', icon: '/images/icon_zakat_maal.png' },
  { id: 'gold', label: 'Emas', icon: '/images/icon_zakat_emas.png' },
  { id: 'business', label: 'Niaga', icon: '/images/icon_zakat_niaga.png' },
  { id: 'agri', label: 'Tani', icon: '/images/icon_zakat_tani.png' },
  { id: 'livestock', label: 'Ternak', icon: '/images/icon_zakat_ternak.png' },
  { id: 'summary', label: 'Hasil', icon: 'Hasil' },
];
