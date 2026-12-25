import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { usePWA } from '../../hooks/usePWA.ts';
import { IOSInstallModal } from '../../features/settings/components/IOSInstallModal.tsx';
import { PrayerWidget } from '../../features/prayer/components/PrayerWidget.tsx';
import { useSurahData } from '../../hooks/useSurahData.ts';
import { FaDownload, FaTimes, FaArrowRight } from 'react-icons/fa';
import { useBlogPosts } from '../../hooks/useBlogPosts.ts';
import BlogCard from '../../components/blog/BlogCard.tsx';
import { getAllUsers, loadUserData, getLocalYYYYMMDD } from '../hafalan/logic/hafalan.service.ts';

const getGregorianDate = () => {
  return new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const useHomeData = () => {
  const { surahs: SURAH_DATA } = useSurahData();
  const [lastRead, setLastRead] = useState<{ name: string; ayah: number } | null>(null);
  const [hafalanStats, setHafalanStats] = useState<{
    level: number;
    streak: number;
    dueCount: number;
    profileCount: number;
  } | null>(null);

  useEffect(() => {
    try {
      const savedRead = localStorage.getItem('mushaf_lastRead');
      if (savedRead && SURAH_DATA.length > 0) {
        const parsed = JSON.parse(savedRead);
        const surah = SURAH_DATA.find((s) => s.number === parsed.surahId);
        if (surah) {
          setLastRead({ name: surah.name, ayah: parsed.ayahNumber });
        }
      }
    } catch {
      // Ignore malformed legacy lastRead entry
    }
  }, [SURAH_DATA]);

  useEffect(() => {
    let active = true;
    const loadHafalanSummary = async () => {
      try {
        const users = await getAllUsers();
        if (!active || users.length === 0) return;

        const lastUserId = localStorage.getItem('nizamy_hafalan_last_user');
        const activeUser = users.find((u) => u.id === lastUserId) || users[users.length - 1];
        const userData = await loadUserData(activeUser.id);
        if (!active || !userData) return;

        const today = getLocalYYYYMMDD();
        const dueCount = Array.isArray(userData.items)
          ? userData.items.filter((item) => item.nextReviewDate <= today).length
          : 0;

        setHafalanStats({
          level: userData.gamification?.level ?? 1,
          streak: userData.gamification?.currentStreak ?? 0,
          dueCount,
          profileCount: users.length,
        });
      } catch {
        // Leave summary empty if IndexedDB is unavailable
      }
    };

    loadHafalanSummary();
    return () => {
      active = false;
    };
  }, []);

  return { lastRead, hafalanStats };
};

const HADITH_DB = {
  late_night: [
    {
      text: "Rabb kita turun ke langit dunia pada sepertiga malam yang akhir dan berfirman: 'Siapa yang berdoa kepada-Ku, maka Aku akan mengabulkannya.'",
      narrator: 'HR. Bukhari & Muslim',
    },
    {
      text: 'Sebaik-baik shalat setelah shalat fardhu adalah shalat malam (Tahajjud).',
      narrator: 'HR. Muslim',
    },
    {
      text: 'Dua rakaat fajar (qobliyah subuh) lebih baik daripada dunia dan seisinya.',
      narrator: 'HR. Muslim',
    },
  ],
  morning: [
    {
      text: 'Berpagi-pagilah dalam mencari rezeki, karena sesungguhnya berpagi-pagi itu adalah keberkahan.',
      narrator: 'HR. Ath-Thabrani',
    },
    { text: 'Ya Allah, berkahilah umatku di waktu paginya.', narrator: 'HR. Abu Daud' },
    {
      text: 'Wahai anak Adam, janganlah engkau tinggalkan empat rakaat di awal siang (Dhuha). Maka Aku akan mencukupimu di akhir siang.',
      narrator: 'HR. Tirmidzi',
    },
  ],
  day: [
    {
      text: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.',
      narrator: 'HR. Ahmad',
    },
    {
      text: 'Tangan di atas (memberi) lebih baik daripada tangan di bawah (meminta).',
      narrator: 'HR. Bukhari',
    },
    {
      text: 'Sesungguhnya Allah suka apabila seseorang dari kamu melakukan pekerjaan, ia menekuninya (Itqan).',
      narrator: 'HR. Al-Baihaqi',
    },
  ],
  afternoon: [
    {
      text: 'Barangsiapa yang tidak menyayangi, maka tidak akan disayangi.',
      narrator: 'HR. Al-Bukhari',
    },
    {
      text: 'Senyummu di hadapan saudaramu adalah sedekah bagimu.',
      narrator: 'HR. Tirmidzi',
    },
    {
      text: 'Bertaqwalah kepada Allah di mana saja engkau berada.',
      narrator: 'HR. Tirmidzi',
    },
  ],
  night: [
    {
      text: 'Barangsiapa membaca dua ayat terakhir dari surat Al-Baqarah pada malam hari, maka itu mencukupinya (melindunginya).',
      narrator: 'HR. Bukhari & Muslim',
    },
    {
      text: 'Dirikanlah shalat malam, karena itu adalah kebiasaan orang-orang saleh sebelum kamu dan penghapus dosa.',
      narrator: 'HR. Tirmidzi',
    },
    {
      text: 'Cukuplah Allah sebagai Penolong kami, dan Allah adalah sebaik-baik Pelindung.',
      narrator: 'HR. Bukhari',
    },
  ],
};

const getDynamicHadith = () => {
  const hour = new Date().getHours();
  let category: keyof typeof HADITH_DB = 'night';

  if (hour >= 0 && hour < 4) category = 'late_night';
  else if (hour >= 4 && hour < 10) category = 'morning';
  else if (hour >= 10 && hour < 15) category = 'day';
  else if (hour >= 15 && hour < 18) category = 'afternoon';

  const list = HADITH_DB[category];
  return list[new Date().getDate() % list.length];
};

const HadithSection = () => {
  const hadith = useMemo(() => getDynamicHadith(), []);
  return (
    <div className="mb-5 md:mb-6">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 md:p-5">
        <p className="text-sm md:text-base font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
          &ldquo;{hadith.text}&rdquo;
        </p>
        <div className="flex items-center gap-2 mt-3">
          <div className="h-px w-8 bg-teal-600/50" aria-hidden="true" />
          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {hadith.narrator}
          </span>
        </div>
      </div>
    </div>
  );
};

const HeroCard = ({
  lastRead,
}: {
  lastRead: { name: string; ayah: number } | null;
}) => (
  <Link
    to="/mushaf/"
    className="group relative flex flex-col justify-between w-full h-full min-h-[200px] md:min-h-[240px] rounded-2xl overflow-hidden text-left bg-teal-700 hover:bg-teal-800 dark:bg-teal-800 dark:hover:bg-teal-700 border border-teal-800/40 p-6 md:p-7 text-white transition-colors"
  >
    <img
      src="/images/ornaments.svg"
      alt=""
      aria-hidden="true"
      className="absolute inset-0 w-full h-full object-cover opacity-15 pointer-events-none"
      style={{
        WebkitMaskImage: 'linear-gradient(225deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 60%)',
        maskImage: 'linear-gradient(225deg, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 60%)',
      }}
    />

    <div className="relative z-10">
      <div className="w-14 h-14 md:w-16 md:h-16 flex items-center justify-center mb-4">
        <img
          src="/images/icon_mushaf.png"
          alt=""
          width={64}
          height={64}
          className="w-full h-full object-contain"
        />
      </div>
      <h2 className="text-2xl md:text-3xl font-bold tracking-tight leading-tight mb-1.5">
        {lastRead ? lastRead.name : 'Baca Al-Quran'}
      </h2>
      <p className="text-sm md:text-base text-teal-50">
        {lastRead ? `Lanjutkan ayat ${lastRead.ayah}` : 'Mushaf digital dengan tajwid dan tafsir'}
      </p>
    </div>

    <div className="relative z-10 mt-6 inline-flex items-center gap-2 self-start px-4 min-h-11 rounded-xl bg-white/15 border border-white/25 text-xs font-semibold tracking-wide">
      <span>Buka Mushaf</span>
      <span className="w-3 h-3 flex items-center justify-center" aria-hidden="true">
        <FaArrowRight />
      </span>
    </div>
  </Link>
);

const FeatureCard = ({
  to,
  title,
  subtitle,
  icon,
}: {
  to: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}) => (
  <Link
    to={to}
    className="group flex items-center gap-4 w-full h-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors p-4 md:p-5 text-left"
  >
    <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 flex items-center justify-center">
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <h3 className="text-base md:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors leading-tight">
        {title}
      </h3>
      <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-snug">
        {subtitle}
      </p>
    </div>
  </Link>
);

const ToolCard = ({
  to,
  title,
  subtitle,
  icon,
}: {
  to: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}) => (
  <Link
    to={to}
    className="group flex flex-col items-center text-center md:items-start md:text-left w-full h-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors p-4 md:p-5"
  >
    <div className="w-14 h-14 md:w-16 md:h-16 flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-sm md:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors leading-tight">
      {title}
    </h3>
    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
      {subtitle}
    </p>
  </Link>
);

const INSTALL_DISMISS_KEY = 'nizamy_install_dismissed';

const InstallBanner: React.FC<{ onInstall: () => void; onClose: () => void }> = ({
  onInstall,
  onClose,
}) => (
  <div className="fixed bottom-20 md:bottom-6 left-4 right-4 z-sticky">
    <div className="bg-slate-900 dark:bg-slate-800 text-white p-3.5 rounded-2xl shadow-lg flex items-center justify-between gap-3 border border-slate-700 max-w-lg mx-auto">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 bg-teal-700 rounded-xl flex items-center justify-center text-white shrink-0" aria-hidden="true">
          <FaDownload />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-bold">Pasang Aplikasi</span>
          <span className="text-xs text-slate-300">Akses lebih cepat dari layar utama</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onInstall}
          className="bg-white text-slate-900 px-4 min-h-11 rounded-xl text-xs font-bold hover:bg-slate-100 transition-colors"
        >
          Pasang
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan pemasangan"
          className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <FaTimes />
        </button>
      </div>
    </div>
  </div>
);

export const Home: React.FC = () => {
  const { lastRead, hafalanStats } = useHomeData();
  const { isInstallable, isIOS, isStandalone, installApp } = usePWA();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  const { posts: latestPosts } = useBlogPosts({ page: 1, per_page: 3 });

  useEffect(() => {
    const dismissed = localStorage.getItem(INSTALL_DISMISS_KEY);
    if (dismissed) {
      const dismissedAt = parseInt(dismissed, 10);
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      if (Date.now() - dismissedAt < sevenDays) return;
    }

    if ((isInstallable || (isIOS && !isStandalone)) && !isStandalone) {
      const timer = setTimeout(() => setShowInstallBanner(true), 5000);
      return () => clearTimeout(timer);
    }
  }, [isInstallable, isIOS, isStandalone]);

  const handleInstallClick = () => {
    if (isIOS) setShowIOSGuide(true);
    else installApp();
    setShowInstallBanner(false);
  };

  const handleDismissInstall = () => {
    localStorage.setItem(INSTALL_DISMISS_KEY, Date.now().toString());
    setShowInstallBanner(false);
  };

  const dateStr = useMemo(() => getGregorianDate(), []);

  const hafalanSubtitle = hafalanStats
    ? hafalanStats.dueCount > 0
      ? `${hafalanStats.dueCount} hafalan siap murajaah · Runtutan ${hafalanStats.streak} hari`
      : `Level ${hafalanStats.level} · Runtutan ${hafalanStats.streak} hari`
    : 'Pengulangan terjadwal (SRS) untuk keluarga';

  return (
    <div className="min-h-screen pb-24 md:pb-8 relative font-sans">
      {showIOSGuide && <IOSInstallModal onClose={() => setShowIOSGuide(false)} />}

      <div className="container mx-auto px-4 md:px-6 lg:px-8 pt-[calc(5rem+env(safe-area-inset-top))] max-w-6xl relative">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4 px-1">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Ibadah Harian Anda
          </h1>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {dateStr}
          </span>
        </div>

        <HadithSection />

        <Link
          to="/sholat/"
          aria-label="Buka jadwal sholat dan arah kiblat"
          className="block w-full rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 mb-5 md:mb-6"
        >
          <PrayerWidget />
        </Link>

        <section aria-label="Ibadah harian" className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-6 md:mb-8">
          <div className="md:col-span-2 md:row-span-2">
            <HeroCard lastRead={lastRead} />
          </div>

          <FeatureCard
            to="/hafalan/"
            title="Hafalan Quran"
            subtitle={hafalanSubtitle}
            icon={<img src="/images/icon_hafalan.png" alt="" width={64} height={64} className="w-full h-full object-contain" />}
          />

          <FeatureCard
            to="/amal/"
            title="Amal Yaumi"
            subtitle="Catat ibadah harian secara privat"
            icon={<img src="/images/icon_amal.png" alt="" width={64} height={64} className="w-full h-full object-contain" />}
          />
        </section>

        <section aria-labelledby="tools-heading" className="mb-8">
          <div className="flex items-center gap-3 mb-3 px-1">
            <h2 id="tools-heading" className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
              Kalkulator &amp; Panduan Muamalah
            </h2>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <ToolCard
              to="/zakat/"
              title="Kalkulator Zakat"
              subtitle="Fitrah, maal, penghasilan, emas"
              icon={<img src="/images/icon_zakat.png" alt="" width={64} height={64} className="w-full h-full object-contain" />}
            />
            <ToolCard
              to="/faraidh/"
              title="Kalkulator Waris"
              subtitle="Hitung Faraidh dan dalil"
              icon={<img src="/images/icon_waris.png" alt="" width={64} height={64} className="w-full h-full object-contain" />}
            />
            <ToolCard
              to="/hede/"
              title="Cek Finansial"
              subtitle="Refleksi syariah dan tathhir"
              icon={<img src="/images/icon_hede.png" alt="" width={64} height={64} className="w-full h-full object-contain" />}
            />
          </div>
        </section>

        {latestPosts && latestPosts.length > 0 && (
          <section aria-labelledby="latest-articles-heading" className="mb-10">
            <div className="flex items-center justify-between mb-4 px-1">
              <h2 id="latest-articles-heading" className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                Artikel Terbaru
              </h2>
              <Link
                to="/blog/"
                className="min-h-11 inline-flex items-center gap-1.5 px-2 text-xs font-bold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 transition-colors"
              >
                Lihat Semua
                <span className="w-3 h-3 flex items-center justify-center" aria-hidden="true">
                  <FaArrowRight />
                </span>
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {latestPosts.slice(0, 3).map((post) => (
                <BlogCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}

        <div className="text-center pb-4">
          <p
            className="font-arabic text-xl text-slate-600 dark:text-slate-400 mb-1 leading-loose"
            style={{ fontFamily: '"Amiri", serif' }}
            lang="ar"
          >
            فَاسْتَبِقُوا الْخَيْرَاتِ
          </p>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            NIZAMY
          </p>
        </div>
      </div>

      {showInstallBanner && (
        <InstallBanner onInstall={handleInstallClick} onClose={handleDismissInstall} />
      )}
    </div>
  );
};
