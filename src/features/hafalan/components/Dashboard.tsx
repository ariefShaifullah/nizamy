import React, { useState, useEffect, useMemo, useRef } from "react";
import type { HafalanState, HafalanItem } from "../../../types.ts";
import { audioService } from "../../../services/audio.service.ts";
import { notificationService } from "../../../services/notification.service.ts";
import {
  getMotivationalQuote,
  getDailyLoad,
  getMaxAyatByLevel,
  getLocalYYYYMMDD,
} from "../logic/hafalan.service.ts";
import { exportHafalanToPdf } from "../logic/pdf-export.ts";
import { BADGES } from "../constants.ts";
import { formatDate } from "../../../utils.ts";
import { useToast } from "../../../components/ui/Toast.tsx";
import {
  HafalanTutorialModal,
  HafalanDetailModal,
  HafalanSettingsModal,
  CelebrationModal,
  type ProfileSettingsUpdate,
} from "./HafalanModals.tsx";
import { FaCog, FaCalendarAlt, FaList, FaBookOpen, FaUser, FaPlus, FaBell, FaCheck, FaLock, FaExclamationTriangle, FaArrowRight, FaChevronRight, FaMedal } from "react-icons/fa";

// Field profil tambahan untuk tutorial dan pengingat. Semuanya opsional
// agar profil lama yang belum memilikinya tetap terbaca dengan aman.
interface ProfileExtras {
  tutorialSeen?: boolean;
  reminderDismissedAt?: string | number;
  reminderEnabled?: boolean;
  reminderTime?: string;
}

type DashboardProfile = NonNullable<HafalanState["profile"]> & ProfileExtras;

const REMINDER_QUIET_MS = 7 * 24 * 60 * 60 * 1000;

const isReminderDismissedRecently = (dismissedAt?: string | number): boolean => {
  if (dismissedAt === undefined || dismissedAt === null || dismissedAt === "") return false;
  const dismissedTime = typeof dismissedAt === "number" ? dismissedAt : Date.parse(dismissedAt);
  if (Number.isNaN(dismissedTime)) return false;
  const elapsed = Date.now() - dismissedTime;
  // Cap waktu di masa depan juga dianggap masih dalam masa tenang.
  return elapsed < REMINDER_QUIET_MS;
};

const getNotificationPermission = (): NotificationPermission | "unsupported" => {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
};

// --- SUB-COMPONENTS ---

const ProgressChart: React.FC<{ items: HafalanItem[] }> = React.memo(({ items }) => {
    const stages = useMemo(() => {
        const counts = { baru: 0, dimurajaah: 0, mutqin: 0 };
        items.forEach(i => {
            if (i.stage === 0) counts.baru++;
            else if (i.stage >= 5) counts.mutqin++;
            else counts.dimurajaah++;
        });
        return [
            { name: 'Baru', value: counts.baru, barClass: 'bg-teal-600 dark:bg-teal-400' },
            { name: 'Sedang dimurajaah', value: counts.dimurajaah, barClass: 'bg-amber-600 dark:bg-amber-400' },
            { name: 'Mutqin', value: counts.mutqin, barClass: 'bg-emerald-600 dark:bg-emerald-400' },
        ];
    }, [items]);

    if (items.length === 0) return null;

    const summary = stages.map(d => `${d.name} ${d.value}`).join(", ");

    return (
        <section aria-labelledby="tahapan-title" className="bg-white dark:bg-slate-800 p-5 md:p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="tahapan-title" className="font-bold text-slate-800 dark:text-white">
                    Tahapan Hafalan
                </h2>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{items.length} hafalan</p>
            </div>
            <ul className="mt-4 space-y-3" aria-label={`Ringkasan tahapan: ${summary}.`}>
                {stages.map(d => (
                    <li key={d.name} className="flex items-center gap-3">
                        <span className="w-36 shrink-0 text-sm font-medium text-slate-700 dark:text-slate-200">{d.name}</span>
                        <span
                          className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                          role="progressbar"
                          aria-label={`${d.name}: ${d.value} dari ${items.length} hafalan`}
                          aria-valuemin={0}
                          aria-valuemax={items.length}
                          aria-valuenow={d.value}
                        >
                            <span
                              className={`block h-full rounded-full ${d.barClass}`}
                              style={{ width: `${(d.value / items.length) * 100}%` }}
                            />
                        </span>
                        <span className="w-8 shrink-0 text-right text-sm font-bold text-slate-800 dark:text-white">{d.value}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
});

const StatsHeader: React.FC<{
  profile: DashboardProfile;
  gamification: HafalanState["gamification"];
  onSettings: () => void;
  onOpenTutorial: () => void;
  onSwitchProfile: () => void;
}> = React.memo(({ profile, gamification, onSettings, onOpenTutorial, onSwitchProfile }) => {
    const xpInLevel = gamification.xp % 100;
    return (
    <header className="bg-teal-900 dark:bg-teal-950 text-white rounded-2xl border border-teal-800 dark:border-teal-900 p-5 md:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start">
            <div className="min-w-0 flex-1">
              <h1 title={`Ahlan, ${profile.name}!`} className="truncate text-2xl md:text-3xl font-bold tracking-tight">Ahlan, {profile.name}!</h1>
              <p className="hidden sm:block text-teal-50 text-sm mt-1 font-medium text-balance">"{getMotivationalQuote()}"</p>
            </div>
            <div className="flex flex-nowrap gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={onSwitchProfile}
                aria-label="Ganti profil, buka pilihan profil"
                className="min-h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-teal-800 hover:bg-teal-700 border border-teal-700 rounded-xl text-[13px] sm:text-sm font-bold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <FaUser aria-hidden="true" className="shrink-0" /> Profil
              </button>
              <button
                onClick={onOpenTutorial}
                className="min-h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 sm:gap-2 bg-teal-800 hover:bg-teal-700 border border-teal-700 rounded-xl text-[13px] sm:text-sm font-bold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <FaBookOpen aria-hidden="true" className="shrink-0" /> Tutorial
              </button>
              <button
                onClick={onSettings}
                className="min-h-11 w-11 shrink-0 inline-flex items-center justify-center bg-teal-800 hover:bg-teal-700 border border-teal-700 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Pengaturan profil hafalan"
                title="Pengaturan profil hafalan"
              >
                <FaCog aria-hidden="true" />
              </button>
            </div>
        </div>
        <div className="mt-6">
            <div className="flex flex-wrap justify-between gap-2 text-sm font-bold text-teal-100 mb-2">
              <span>Tingkat {gamification.level}</span>
              <span>{gamification.xp} XP · {100 - xpInLevel} lagi</span>
            </div>
            <div
              className="w-full bg-teal-950 dark:bg-black/50 rounded-full h-3 overflow-hidden border border-teal-800"
              role="progressbar"
              aria-label={`Kemajuan menuju tingkat berikutnya: ${xpInLevel} dari 100 XP`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={xpInLevel}
            >
              <div className="bg-amber-400 h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${xpInLevel}%` }}></div>
            </div>
        </div>
    </header>
    );
});

const EmptyState: React.FC<{ onAdd: () => void }> = ({ onAdd }) => (
    <div className="flex flex-col items-center justify-center text-center space-y-3 p-6 bg-teal-50/60 dark:bg-slate-900/50 rounded-2xl border border-dashed border-teal-200 dark:border-slate-700">
        <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center border border-teal-100 dark:border-slate-700 p-2">
            <img src="/images/icon_first_step.png" alt="" className="w-full h-full object-contain" />
        </div>
        <div>
            <h3 className="font-bold text-teal-900 dark:text-teal-200 text-xl">Belum ada hafalan</h3>
            <p className="text-slate-700 dark:text-slate-200 text-sm max-w-xs mx-auto mt-1 leading-relaxed">Mulai dari 3-5 ayat hari ini.</p>
        </div>
        <button onClick={onAdd} className="min-h-11 bg-teal-700 text-white px-8 py-3 rounded-xl text-sm font-bold hover:bg-teal-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">
            Tambah Hafalan
        </button>
    </div>
);

const MurajaahList: React.FC<{ items: HafalanItem[], onStartReview: (item: HafalanItem) => void }> = ({ items, onStartReview }) => (
    <ul className="space-y-3">
        {items.map((item) => (
            <li key={item.id} className="bg-white dark:bg-slate-700/30 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-teal-400 dark:hover:border-teal-600 transition-colors flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 mb-1.5">
                        <h3 className="font-bold text-slate-800 dark:text-white text-base break-words">{item.surahName}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-md font-bold border ${item.stage === 0 ? "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-200 dark:border-teal-800" : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800"}`}>
                            {item.stage === 0 ? "Hafalan baru" : "Murajaah"}
                        </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">Ayat {item.startAyah}-{item.endAyah}</p>
                </div>
                <button
                  onClick={() => onStartReview(item)}
                  className="min-h-11 w-full sm:w-auto shrink-0 bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-teal-800 transition-colors active:scale-95 inline-flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                  aria-label={`Mulai murajaah ${item.surahName} ayat ${item.startAyah} sampai ${item.endAyah}`}
                >
                    Mulai <FaArrowRight aria-hidden="true" />
                </button>
            </li>
        ))}
    </ul>
);

const NotificationPermissionBanner: React.FC<{ onEnable: () => void; onClose: () => void }> = ({ onEnable, onClose }) => (
    <section aria-labelledby="banner-pengingat-title" className="bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 p-4 rounded-2xl flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between animate-fade-in-down">
        <div className="flex items-start gap-3">
            <div className="p-2.5 bg-teal-100 dark:bg-teal-900 rounded-full text-teal-700 dark:text-teal-200 shrink-0"><FaBell aria-hidden="true" /></div>
            <div>
                <h2 id="banner-pengingat-title" className="font-bold text-teal-900 dark:text-teal-100 text-sm">Pengingat murajaah</h2>
                <p className="text-sm text-teal-900/80 dark:text-teal-100/90 mt-1 leading-relaxed max-w-md">Notifikasi harian. Bisa diubah di Pengaturan.</p>
            </div>
        </div>
        <div className="flex gap-2 w-full sm:w-auto shrink-0">
            <button onClick={onClose} className="flex-1 sm:flex-none min-h-11 px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">Nanti Saja</button>
            <button onClick={onEnable} className="flex-1 sm:flex-none min-h-11 px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">Aktifkan</button>
        </div>
    </section>
);

const SummaryCard: React.FC<{ gamification: HafalanState["gamification"]; itemCount: number }> = ({ gamification, itemCount }) => (
    <section aria-labelledby="ringkasan-title" className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
        <h2 id="ringkasan-title" className="font-bold text-slate-800 dark:text-white mb-3">Ringkasan</h2>
        <dl className="space-y-3.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-700 dark:text-slate-200">Runtutan Hari</dt>
                <dd className="font-bold text-slate-800 dark:text-white">{gamification.currentStreak} hari</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
                <dt className="text-slate-700 dark:text-slate-200">Total hafalan</dt>
                <dd className="font-bold text-slate-800 dark:text-white">{itemCount}</dd>
            </div>
        </dl>
    </section>
);

const WeeklyChallengeCard: React.FC<{ progress: number; target: number; percent: number }> = ({ progress, target, percent }) => (
    <section aria-labelledby="tantangan-title" className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
        <h2 id="tantangan-title" className="font-bold text-slate-800 dark:text-white mb-3">Tantangan Mingguan</h2>
        {target > 0 ? (
          <>
            <div className="flex justify-end text-sm font-bold mb-1.5">
              <span className="text-teal-800 dark:text-teal-200">{progress}/{target} XP</span>
            </div>
            <div
              className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden"
              role="progressbar"
              aria-label={`Kemajuan Tantangan Mingguan: ${progress} dari ${target} XP`}
              aria-valuemin={0}
              aria-valuemax={target}
              aria-valuenow={Math.min(progress, target)}
            >
              <div className="bg-teal-600 h-full rounded-full transition-all duration-500 ease-out" style={{ width: `${percent}%` }}></div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 mt-3 leading-relaxed">
              {progress >= target
                ? "Tercapai · Reset Senin"
                : `Sisa ${target - progress} XP · Reset Senin`}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">Belum ada target minggu ini.</p>
        )}
        <details className="mt-2">
          <summary className="min-h-11 flex items-center text-sm font-semibold text-teal-800 dark:text-teal-200 cursor-pointer list-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg">Tentang tantangan</summary>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">Target XP pribadi untuk menjaga ritme murajaah. Tanpa hadiah, dihitung ulang tiap Senin.</p>
        </details>
    </section>
);

const BadgesCard: React.FC<{ earnedBadgeIds: string[] }> = ({ earnedBadgeIds }) => {
    const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);
    const selectedBadge = BADGES.find(b => b.id === selectedBadgeId) ?? null;
    const selectedUnlocked = selectedBadge ? earnedBadgeIds.includes(selectedBadge.id) : false;

    return (
    <section aria-labelledby="lencana-title" className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
        <h2 id="lencana-title" className="font-bold text-slate-800 dark:text-white mb-1">Lencana</h2>
        <p className="text-sm text-slate-700 dark:text-slate-200 mb-4">
          {earnedBadgeIds.length}/{BADGES.length} terbuka · Ketuk untuk syarat
        </p>
        <div className="grid grid-cols-4 gap-3">
          {BADGES.map((badge) => {
            const isUnlocked = earnedBadgeIds.includes(badge.id);
            const isSelected = selectedBadgeId === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => setSelectedBadgeId(badge.id)}
                onFocus={() => setSelectedBadgeId(badge.id)}
                aria-pressed={isSelected}
                aria-label={`${badge.name}. Status: ${isUnlocked ? "terbuka" : "terkunci"}. Syarat membuka: ${badge.description}.`}
                className={`min-h-11 flex flex-col items-center justify-center gap-1 p-2 rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${isSelected ? "border-teal-600 bg-teal-50 dark:bg-teal-950/60" : "border-transparent hover:border-slate-200 dark:hover:border-slate-600"}`}
              >
                  {badge.icon.startsWith('/') ? (
                      <img
                          src={badge.icon}
                          alt=""
                          className={`w-full max-w-[3.5rem] aspect-square object-contain ${isUnlocked ? "" : "opacity-50 grayscale"}`}
                      />
                  ) : (
                      <span className={`text-4xl ${isUnlocked ? '' : 'opacity-50 grayscale'}`} aria-hidden="true">
                          {badge.icon}
                      </span>
                  )}
                  <span className={`text-xs ${isUnlocked ? "text-teal-800 dark:text-teal-200" : "text-slate-700 dark:text-slate-200"}`} aria-hidden="true">
                    {isUnlocked ? <FaCheck /> : <FaLock />}
                  </span>
              </button>
            );
          })}
        </div>
        {selectedBadge && (
          <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-4" aria-live="polite">
            <h3 className="font-bold text-slate-800 dark:text-white text-sm">{selectedBadge.name}</h3>
            <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
              {selectedUnlocked ? "Sudah terbuka" : "Belum terbuka"} · Syarat: {selectedBadge.description}.
            </p>
          </div>
        )}
    </section>
    );
};

// FAQ ditulis ulang di sini dengan register Anda. Isinya harus sama dengan
// perilaku aplikasi: kuota dapat dilewati dengan konfirmasi Tetap Simpan,
// Tantangan Mingguan tanpa hadiah, tutorial dapat dibuka lagi dari Tutorial.
const DASHBOARD_FAQ: { question: string; answer: string }[] = [
  {
    question: "Bagaimana jadwal murajaah bekerja?",
    answer: "Pengulangan terjadwal: ayat dimurajaah tepat sebelum Anda berpeluang lupa. Lancar, jaraknya memanjang. Lupa, diulang besok.",
  },
  {
    question: "Kapan murajaah muncul?",
    answer: "Hari ke-1, 3, 7, 14, lalu 30. Lancar naik tahap, Lupa diulang besok.",
  },
  {
    question: "Lancar atau Lupa?",
    answer: "Lancar bila tanpa melihat teks. Lupa bila salah atau harus melihat teks.",
  },
  {
    question: "Kenapa audio disembunyikan?",
    answer: "Agar Anda mengingat dulu. Tekan Bantu Saya bila terhenti.",
  },
  {
    question: "Kuota harian?",
    answer: "Sesuai beban Profil, mis. Santai 5 ayat. Ayat panjang dihitung lebih berat. Melebihi kuota bisa lewat Tetap Simpan.",
  },
  {
    question: "XP dan tingkat?",
    answer: "XP dari hafalan baru dan murajaah. Setiap 100 XP naik satu tingkat.",
  },
  {
    question: "Lencana?",
    answer: "Penanda pencapaian. Ketuk lencana di dashboard untuk syaratnya.",
  },
  {
    question: "Tantangan Mingguan?",
    answer: "Target XP pribadi, reset tiap Senin, tanpa hadiah.",
  },
  {
    question: "Runtutan Hari?",
    answer: "Hari berturut-turut bermurajaah. Mulai dari 0, terlewat sehari kembali ke 0.",
  },
  {
    question: "Tutorial lagi?",
    answer: "Tekan Tutorial di atas dashboard.",
  },
  {
    question: "Hapus atau ubah hafalan?",
    answer: "Di Daftar Hafalan, ketuk hafalan lalu ubah rentang atau hapus. Hapus tidak bisa dibatalkan.",
  },
];

const FaqSection: React.FC = () => (
    <section aria-labelledby="faq-title" className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 md:p-6">
        <h2 id="faq-title" className="font-bold text-slate-800 dark:text-white text-lg mb-2">Tanya Jawab</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-10">
          {DASHBOARD_FAQ.map((item) => (
            <details key={item.question} className="group border-b border-slate-200 dark:border-slate-700">
              <summary className="min-h-11 flex items-center justify-between gap-3 py-3 cursor-pointer list-none font-semibold text-sm md:text-base text-slate-800 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg">
                <span>{item.question}</span>
                <span className="shrink-0 text-teal-700 dark:text-teal-300 transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                </span>
              </summary>
              <p className="pb-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">{item.answer}</p>
            </details>
          ))}
        </div>
    </section>
);

// --- MAIN DASHBOARD COMPONENT ---

interface DashboardProps {
  state: HafalanState;
  onAddClick: () => void;
  onStartReview: (item: HafalanItem) => void;
  onStartPractice: (item: HafalanItem) => void;
  onUpdateProfile: (updates: ProfileSettingsUpdate) => void;
  onLogout: () => void;
  earnedBadgesQueue: string[];
  onClearBadges: () => void;
  onDeleteItem?: (id: string) => void;
  onUpdateItemRange?: (id: string, start: number, end: number) => void;
  onMarkTutorialSeen?: () => void;
  onDismissReminder?: () => void;
}

type TabView = "schedule" | "list" | "profile" | "guide";

export const Dashboard: React.FC<DashboardProps> = ({
  state, onAddClick, onStartReview, onStartPractice, onUpdateProfile, onLogout, earnedBadgesQueue, onClearBadges,
  onDeleteItem, onUpdateItemRange, onMarkTutorialSeen, onDismissReminder
}) => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabView>("schedule");
  const [showTutorial, setShowTutorial] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState<HafalanItem | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">(getNotificationPermission);
  const [bannerDismissedLocally, setBannerDismissedLocally] = useState(false);
  const tutorialAutoShownRef = useRef(false);

  const profile = state.profile! as DashboardProfile;

  const dueItems = useMemo(() => {
    const today = getLocalYYYYMMDD();
    return state.items.filter((i) => i.nextReviewDate <= today).sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  }, [state.items]);

  const allItems = useMemo(() => [...state.items].sort((a, b) => a.surahNo - b.surahNo || a.startAyah - b.startAyah), [state.items]);

  const { dailyLimit, dailyUsed, dailyRemaining, isQuotaFull } = useMemo(() => {
      const limit = getMaxAyatByLevel(profile.skillLevel);
      const used = getDailyLoad(state.items);
      const remaining = Math.max(0, limit - used);
      return { dailyLimit: limit, dailyUsed: used, dailyRemaining: remaining, isQuotaFull: remaining === 0 };
  }, [profile.skillLevel, state.items]);

  const challengePercent = useMemo(() => {
    if (state.gamification.weeklyChallengeTarget === 0) return 0;
    return Math.min(100, (state.gamification.weeklyChallengeProgress / state.gamification.weeklyChallengeTarget) * 100);
  }, [state.gamification.weeklyChallengeProgress, state.gamification.weeklyChallengeTarget]);

  useEffect(() => {
    notificationService.updateAppBadge(dueItems.length);
    setNotificationPermission(getNotificationPermission());
    // Pengingat berkala ditangani di tingkat aplikasi agar tetap aktif
    // walaupun Anda sedang tidak membuka fitur hafalan.
  }, [dueItems.length]);

  // Banner hanya tampil bila izin belum diputuskan, ada jadwal hari ini,
  // pengingat belum aktif, dan masa tenang 7 hari sudah lewat. Izin yang
  // sudah diberikan atau ditolak tidak pernah memunculkan banner lagi.
  const showNotifBanner =
    notificationPermission === "default" &&
    dueItems.length > 0 &&
    profile.reminderEnabled !== true &&
    !bannerDismissedLocally &&
    !isReminderDismissedRecently(profile.reminderDismissedAt);

  const handleDismissBanner = () => {
      setBannerDismissedLocally(true);
      onDismissReminder?.();
  };

  const handleEnableNotification = async () => {
      if (!("Notification" in window)) {
          setNotificationPermission("unsupported");
          setBannerDismissedLocally(true);
          showToast("Browser ini tidak mendukung notifikasi. Pengingat tidak dapat diaktifkan di perangkat ini.", "info");
          return;
      }
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
          notificationService.setEnabled(true);
          onUpdateProfile({
            name: profile.name,
            skillLevel: profile.skillLevel,
            targetJuz: profile.targetJuz,
            reminderEnabled: true,
            reminderTime: profile.reminderTime ?? "06:00",
          });
          setBannerDismissedLocally(true);
          showToast("Notifikasi diaktifkan. Pengingat murajaah akan dikirim sesuai jam pengingat Anda.", "success");
          notificationService.sendTestNotification();
      } else {
          // Ditolak atau prompt ditutup: jangan paksa banner muncul terus.
          setBannerDismissedLocally(true);
          onDismissReminder?.();
          showToast(
            permission === "denied"
              ? "Izin notifikasi ditolak. Anda dapat mengaktifkannya nanti melalui Pengaturan Profil atau pengaturan situs di browser."
              : "Izin notifikasi belum diberikan. Anda dapat mengaktifkannya nanti melalui Pengaturan Profil.",
            "info"
          );
      }
  };

  // Tutorial tampil otomatis hanya bila profil ini belum pernah melihatnya.
  // Setiap profil punya penandanya sendiri, jadi profil kedua tetap
  // mendapat tutorial.
  useEffect(() => {
    if (profile.tutorialSeen !== true && !tutorialAutoShownRef.current) {
      tutorialAutoShownRef.current = true;
      setShowTutorial(true);
    }
  }, [profile.tutorialSeen]);

  const handleCloseTutorial = () => {
      setShowTutorial(false);
      onMarkTutorialSeen?.();
      audioService.playClick();
  };

  const handleSettingsClick = () => {
      audioService.playClick();
      setShowSettings(true);
  };

  const handleSaveSettings = (updates: ProfileSettingsUpdate) => {
      onUpdateProfile(updates);
      setShowSettings(false);
      showToast("Profil berhasil diperbarui.", "success");
  };

  // Toggle dan jam pengingat disimpan seketika, tanpa menutup pengaturan
  // dan tanpa menunggu tombol Simpan Perubahan.
  const handleSaveReminder = (reminderEnabled: boolean, reminderTime: string) => {
      onUpdateProfile({
        name: profile.name,
        skillLevel: profile.skillLevel,
        targetJuz: profile.targetJuz,
        reminderEnabled,
        reminderTime,
      });
  };

  const handleDeleteItem = (id: string) => {
      onDeleteItem?.(id);
      setSelectedDetailItem(null);
      showToast("Hafalan berhasil dihapus.", "success");
  };

  const handleUpdateItemRange = (id: string, start: number, end: number) => {
      onUpdateItemRange?.(id, start, end);
      setSelectedDetailItem(null);
      showToast(`Rentang ayat diperbarui menjadi ayat ${start} sampai ${end}.`, "success");
  };

  const desktopContentTab = activeTab === "profile" || activeTab === "guide" ? "schedule" : activeTab;

  return (
    <div className="max-w-[72rem] mx-auto px-4 md:px-6 space-y-6 animate-fade-in pb-28 lg:pb-12">
      {showTutorial && <HafalanTutorialModal onClose={handleCloseTutorial} />}
      {showSettings && (
        <HafalanSettingsModal
          currentProfile={profile}
          onClose={() => setShowSettings(false)}
          onSave={handleSaveSettings}
          onSaveReminder={handleSaveReminder}
        />
      )}
      {selectedDetailItem && (
        <HafalanDetailModal
          item={selectedDetailItem}
          onClose={() => setSelectedDetailItem(null)}
          onPractice={() => { onStartPractice(selectedDetailItem); setSelectedDetailItem(null); }}
          onDelete={handleDeleteItem}
          onUpdateRange={handleUpdateItemRange}
        />
      )}
      {earnedBadgesQueue.length > 0 && <CelebrationModal badges={earnedBadgesQueue} onClose={onClearBadges} />}

      <StatsHeader
        profile={profile}
        gamification={state.gamification}
        onSettings={handleSettingsClick}
        onOpenTutorial={() => { audioService.playClick(); setShowTutorial(true); }}
        onSwitchProfile={() => { audioService.playClick(); onLogout(); }}
      />

      {showNotifBanner && <NotificationPermissionBanner onEnable={handleEnableNotification} onClose={handleDismissBanner} />}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        {/* KOLOM UTAMA: jadwal hari ini dan tahapan hafalan */}
        <div className={`space-y-6 min-w-0 ${activeTab === "profile" || activeTab === "guide" ? "hidden lg:block" : "block"}`}>
          <section aria-labelledby="jadwal-title" className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
            <div className="hidden lg:flex border-b border-slate-200 dark:border-slate-700 p-2 bg-slate-50 dark:bg-slate-800/60 sticky top-0 z-dropdown">
              <button
                onClick={() => { audioService.playClick(); setActiveTab("schedule"); }}
                aria-pressed={desktopContentTab === "schedule"}
                className={`flex-1 min-h-11 py-3 rounded-xl text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${desktopContentTab === "schedule" ? "bg-white dark:bg-slate-700 text-teal-800 dark:text-teal-200 shadow-sm ring-1 ring-slate-200 dark:ring-slate-600" : "text-slate-700 dark:text-slate-200 hover:text-slate-800 dark:hover:text-white"}`}
              >
                Jadwal Murajaah {dueItems.length > 0 && <span className="ml-1 bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100 px-1.5 py-0.5 rounded-full text-xs">{dueItems.length} jadwal</span>}
              </button>
              <button
                onClick={() => { audioService.playClick(); setActiveTab("list"); }}
                aria-pressed={desktopContentTab === "list"}
                className={`flex-1 min-h-11 py-3 rounded-xl text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${desktopContentTab === "list" ? "bg-white dark:bg-slate-700 text-teal-800 dark:text-teal-200 shadow-sm ring-1 ring-slate-200 dark:ring-slate-600" : "text-slate-700 dark:text-slate-200 hover:text-slate-800 dark:hover:text-white"}`}
              >
                Daftar Hafalan
              </button>
            </div>

            <div className="p-4 md:p-6 bg-white dark:bg-slate-800">
              {desktopContentTab === "schedule" ? (
                <div className="space-y-5 flex flex-col">
                  <div className="flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <h2 id="jadwal-title" className="font-bold text-slate-800 dark:text-white text-lg md:text-xl lg:sr-only">Jadwal Hari Ini</h2>
                      <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                        Kuota: {dailyUsed}/{dailyLimit} ayat{isQuotaFull ? "" : ` · Sisa ${dailyRemaining}`}
                      </p>
                      {isQuotaFull && (
                        <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 mt-1 flex items-center gap-1.5">
                          <FaExclamationTriangle aria-hidden="true" />
                          Kuota penuh. Tetap bisa tambah dengan konfirmasi.
                        </p>
                      )}
                    </div>
                    {dueItems.length > 0 && (
                      <button
                        onClick={() => { audioService.playClick(); onAddClick(); }}
                        className="min-h-11 inline-flex items-center gap-1.5 text-sm font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 px-4 py-2 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900 transition-colors border border-teal-200 dark:border-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                      >
                        <FaPlus aria-hidden="true" /> Tambah
                      </button>
                    )}
                  </div>

                  {state.items.length === 0 ? (
                    <EmptyState onAdd={() => { audioService.playClick(); onAddClick(); }} />
                  ) : dueItems.length === 0 ? (
                    <div className={`flex flex-col items-center justify-center text-center space-y-3 p-6 rounded-2xl border border-dashed ${isQuotaFull ? "bg-teal-50/70 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800" : "bg-slate-50 dark:bg-slate-900/50 border-slate-300 dark:border-slate-700"}`}>
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center text-teal-800 dark:text-teal-200 ${isQuotaFull ? "bg-teal-100 dark:bg-teal-900" : "bg-slate-200 dark:bg-slate-700"}`} aria-hidden="true"><FaCheck /></div>
                      <div>
                        <h3 className="font-bold text-lg text-slate-800 dark:text-white">{isQuotaFull ? "Target harian tuntas" : "Tidak ada jadwal hari ini"}</h3>
                        <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 max-w-xs mx-auto leading-relaxed">
                          {isQuotaFull
                            ? `${dailyUsed} ayat hari ini.`
                            : `Sisa kuota ${dailyRemaining} ayat.`}
                        </p>
                      </div>
                      <button onClick={() => { audioService.playClick(); onAddClick(); }} className="min-h-11 bg-teal-700 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-teal-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">
                        Tambah Hafalan
                      </button>
                    </div>
                  ) : (
                    <MurajaahList items={dueItems} onStartReview={onStartReview} />
                  )}
                </div>
              ) : (
                <div className="space-y-4 flex flex-col">
                  <div className="flex flex-wrap justify-between lg:justify-end items-center gap-3">
                    <h2 id="jadwal-title" className="font-bold text-slate-800 dark:text-white text-lg md:text-xl lg:sr-only">Daftar Hafalan</h2>
                    <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => { audioService.playClick(); onAddClick(); }}
                      className="min-h-11 inline-flex items-center gap-1.5 text-sm font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 px-4 py-2 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900 transition-colors border border-teal-200 dark:border-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      <FaPlus aria-hidden="true" /> Tambah
                    </button>
                    <button
                      onClick={() => { audioService.playClick(); exportHafalanToPdf(state); }}
                      className="min-h-11 text-sm font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                      aria-label="Unduh laporan hafalan sebagai PDF"
                    >
                      Unduh PDF
                    </button>
                    </div>
                  </div>
                  <div>
                    {allItems.length === 0 ? (
                      <p className="text-center py-6 text-slate-700 dark:text-slate-200 text-sm">Belum ada hafalan.</p>
                    ) : (
                      <ul className="space-y-2">
                        {allItems.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => { audioService.playClick(); setSelectedDetailItem(item); }}
                              aria-label={`Lihat detail ${item.surahName} ayat ${item.startAyah} sampai ${item.endAyah}, ${item.stage >= 5 ? "mutqin" : item.stage === 0 ? "hafalan baru" : "sedang dimurajaah"}`}
                              className="w-full min-h-11 p-4 rounded-2xl border flex items-center gap-3 text-left hover:shadow-md transition-shadow bg-white dark:bg-slate-700/30 border-slate-200 dark:border-slate-700 hover:border-teal-400 dark:hover:border-teal-600 group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block font-bold text-slate-800 dark:text-slate-100 text-sm group-hover:text-teal-800 dark:group-hover:text-teal-200 break-words">
                                  {item.surahName} <span className="text-slate-700 dark:text-slate-200 font-normal ml-1 text-xs whitespace-nowrap">Ayat {item.startAyah}-{item.endAyah}</span>
                                </span>
                                <span className="block text-sm text-slate-700 dark:text-slate-200 mt-1 font-medium">
                                  Murajaah berikutnya: {formatDate(item.nextReviewDate)}
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2">
                                <span className={`text-xs px-2 py-1 rounded-md font-bold border ${item.stage >= 5 ? "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-900/40 dark:text-teal-200 dark:border-teal-800" : "bg-slate-50 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600"}`}>
                                  {item.stage >= 5 ? "Mutqin" : item.stage === 0 ? "Baru" : "Dimurajaah"}
                                </span>
                                <FaChevronRight aria-hidden="true" className="text-slate-700 dark:text-slate-200" />
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          <ProgressChart items={state.items} />
        </div>

        {/* KOLOM SAMPING: ringkasan gamifikasi */}
        <aside className={`space-y-8 min-w-0 ${activeTab === "profile" ? "block" : "hidden lg:block"}`} aria-label="Ringkasan dan pencapaian">
          <SummaryCard gamification={state.gamification} itemCount={state.items.length} />
          <WeeklyChallengeCard
            progress={state.gamification.weeklyChallengeProgress}
            target={state.gamification.weeklyChallengeTarget}
            percent={challengePercent}
          />
          <BadgesCard earnedBadgeIds={state.gamification.badges} />
        </aside>
      </div>

      <div className={activeTab === "guide" ? "block" : "hidden lg:block"}>
        <FaqSection />
      </div>

      {/* Tombol Tambah ada di kepala kartu Jadwal dan Daftar. Tombol
          melayang di mobile dihapus karena menimpa tepi kartu. */}

      <nav
        aria-label="Navigasi hafalan"
        className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 pb-[calc(env(safe-area-inset-bottom))] pt-2 px-2 z-navigation flex justify-between items-center"
        style={{
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)'
        }}
      >
        {[
            { id: "schedule", icon: <FaCalendarAlt aria-hidden="true" />, label: "Jadwal" },
            { id: "list", icon: <FaList aria-hidden="true" />, label: "Daftar" },
            { id: "guide", icon: <FaBookOpen aria-hidden="true" />, label: "Panduan" },
            { id: "profile", icon: <FaMedal aria-hidden="true" />, label: "Pencapaian" }
        ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { audioService.playClick(); setActiveTab(tab.id as TabView); }}
              aria-current={activeTab === tab.id ? "page" : undefined}
              className={`flex-1 min-h-11 flex flex-col items-center justify-center p-2 rounded-xl transition-colors ${activeTab === tab.id ? "text-teal-800 dark:text-teal-200 font-bold bg-teal-50 dark:bg-teal-950/60" : "text-slate-700 dark:text-slate-200 font-medium"}`}
            >
                <span className="text-lg mb-1">{tab.icon}</span>
                <span className="text-xs">{tab.label}</span>
            </button>
        ))}
      </nav>
    </div>
  );
};
