// --- HAFALAN CONSTANTS ---
export const SRS_INTERVALS = [0, 1, 3, 7, 14, 30];

// --- TANTANGAN MINGGUAN ---
// Target XP pribadi per minggu. Progresnya adalah jumlah XP yang Anda
// peroleh dalam satu minggu dan kembali ke nol setiap Senin. Mencapai
// target tidak memberi hadiah XP tambahan, jadi tidak ada XP yang
// bertambah tanpa rincian sumbernya.
export const WEEKLY_CHALLENGE_TARGET = 250;
export const WEEKLY_CHALLENGE_INFO = {
  name: "Tantangan Mingguan",
  target: WEEKLY_CHALLENGE_TARGET,
  resetDay: "Senin",
  rewardXp: 0,
  description:
    "Kumpulkan 250 XP dari murajaah dan hafalan baru dalam satu minggu. Progres kembali ke nol setiap Senin. Ini target pribadi untuk menjaga ritme, tanpa hadiah XP tambahan saat tercapai.",
};

// --- WEIGHTED SCORE SYSTEM ---
// Defines verses that are significantly longer than average.
export const HEAVY_VERSES: Record<string, number> = {
  // --- QS. Al-Baqarah (2) ---
  "2:102": 10,
  "2:177": 5,
  "2:196": 10,
  "2:217": 7,
  "2:233": 7,
  "2:246": 9,
  "2:255": 5,
  "2:258": 6,
  "2:259": 9,
  "2:282": 15,
  "2:283": 5,
  "2:284": 3,
  "2:285": 4,
  "2:286": 7,

  // --- QS. Ali 'Imran (3) ---
  "3:154": 9,
  "3:164": 4,

  // --- QS. An-Nisa' (4) ---
  "4:11": 9,
  "4:12": 9,
  "4:23": 6,
  "4:176": 6,

  // --- QS. Al-Ma'idah (5) ---
  "5:3": 7,

  // --- QS. Al-An'am (6) ---
  "6:145": 5,

  // --- QS. At-Taubah (9) ---
  "9:60": 4,

  // --- QS. An-Nur (24) ---
  "24:31": 9,
  "24:35": 6,
  "24:61": 8,

  // --- QS. Al-Ahzab (33) ---
  "33:35": 5,
  "33:50": 8,
  "33:53": 9,

  // --- QS. Al-Fath (48) ---
  "48:29": 10,

  // --- QS. Al-Muzzammil (73) ---
  "73:20": 12,
};

export const BADGES = [
  // --- STARTER ---
  {
    id: "first_step",
    name: "Langkah Pertama",
    description: "Menambah hafalan pertama Anda",
    icon: "/images/icon_first_step.png",
  },
  {
    id: "streak_7",
    name: "Istiqomah Seminggu",
    description: "Murajaah 7 hari berturut-turut",
    icon: "/images/icon_streak_7.png",
  },
  {
    id: "streak_30",
    name: "Penjaga Al-Quran",
    description: "Murajaah 30 hari berturut-turut",
    icon: "/images/icon_streak_30.png",
  },

  // --- MASTERY (MUTQIN) ---
  {
    id: "mutqin_10",
    name: "Bibit Mutqin",
    description: "Memiliki 10 potongan hafalan berstatus Mutqin (tahap 5)",
    icon: "/images/icon_mutqin_10.png",
  },
  {
    id: "mutqin_50",
    name: "Hafiz Tangguh",
    description: "Memiliki 50 potongan hafalan berstatus Mutqin (tahap 5)",
    icon: "/images/icon_mutqin_50.png",
  },

  // --- JUZ MILESTONES ---
  {
    id: "juz_30_master",
    name: "Master Juz Amma",
    description: "Mulai menghafal semua surat di Juz 30, dari An-Naba sampai An-Nas",
    icon: "/images/icon_juz_30_master.png",
  },
  {
    id: "juz_1_pioneer",
    name: "Pembuka Al-Baqarah",
    description: "Mulai menghafal Al-Fatihah dan Al-Baqarah",
    icon: "/images/icon_juz_1_pioneer.png",
  },
  {
    id: "half_quran",
    name: "Separuh Perjalanan",
    description: "Mulai menghafal 57 surat yang berbeda",
    icon: "/images/icon_half_quran.png",
  },
  {
    id: "khatam_hafiz",
    name: "Khatam 30 Juz",
    description: "Mulai menghafal seluruh 114 surat",
    icon: "/images/icon_khatam_hafiz.png",
  },

  // --- POPULAR SURAHS ---
  {
    id: "kahf_friday",
    name: "Cahaya Jumat",
    description: "Murajaah Surat Al-Kahf pada hari Jumat",
    icon: "/images/icon_kahf_friday.png",
  },
  {
    id: "mulk_master",
    name: "Pelindung Tidur",
    description: "Mulai menghafal Surat Al-Mulk",
    icon: "/images/icon_mulk_master.png",
  },
  {
    id: "waqiah_provider",
    name: "Ahli Waqiah",
    description: "Mulai menghafal Surat Al-Waqi'ah",
    icon: "/images/icon_waqiah_provider.png",
  },
  {
    id: "rahman_lover",
    name: "Kekasih Ar-Rahman",
    description: "Mulai menghafal Surat Ar-Rahman",
    icon: "/images/icon_rahman_lover.png",
  },

  // --- HABITS ---
  {
    id: "fajr_warrior",
    name: "Pejuang Subuh",
    description: "Menambah atau murajaah hafalan pada waktu Subuh (04.00 sampai 06.00)",
    icon: "/images/icon_fajr_warrior.png",
  },
  {
    id: "night_owl",
    name: "Ahli Tahajjud",
    description: "Menambah atau murajaah hafalan pada sepertiga malam (00.00 sampai 03.00)",
    icon: "/images/icon_night_owl.png",
  },
  {
    id: "level_10",
    name: "Pelajar Senior",
    description: "Mencapai Level 10 (900 XP)",
    icon: "/images/icon_level_10.png",
  },
];
