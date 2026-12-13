import React, { useState, useEffect } from "react";
import { Modal } from "../../../components/ui/Modal.tsx";
import type {
  HafalanItem,
  HafalanProfile,
  HafalanSkillLevel,
} from "../../../types.ts";
import { BADGES } from "../constants.ts";
import { audioService } from "../../../services/audio.service.ts";
import { notificationService } from "../../../services/notification.service.ts";
import { FaTimes, FaCalendarAlt, FaBookOpen, FaTrashAlt, FaCheck } from "react-icons/fa";

// Bentuk pembaruan profil yang dikirim pengaturan ke dashboard. Field
// pengingat opsional agar pemanggil lama tetap cocok.
export interface ProfileSettingsUpdate {
  name: string;
  skillLevel: HafalanSkillLevel;
  targetJuz: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
}

// Field profil tambahan yang dibaca pengaturan. Semuanya opsional.
interface ProfileExtras {
  tutorialSeen?: boolean;
  reminderDismissedAt?: string | number;
  reminderEnabled?: boolean;
  reminderTime?: string;
}

type SettingsProfile = HafalanProfile & ProfileExtras;

// --- HELPER ---
const formatSafeDate = (dateStr: string) => {
  if (!dateStr) return "-";
  // Pisahkan YYYY-MM-DD dan buat tanggal pukul 12.00 siang agar tidak
  // bergeser ke hari sebelumnya karena zona waktu.
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0);

  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

// --- TUTORIAL MODAL ---
export const HafalanTutorialModal: React.FC<{ onClose: () => void }> = ({
  onClose,
}) => {
  const [step, setStep] = useState(1);

  const content = [
    {
      title: "Ahlan wa Sahlan!",
      desc: "Anggap aplikasi ini sebagai asisten pribadi hafalan Anda. Anda tidak perlu mencatat manual kapan harus mengulang ayat, sistem akan mengatur jadwal murajaah Anda.",
      icon: "👋",
    },
    {
      title: "Mulai Sedikit demi Sedikit",
      desc: "Kunci hafalan yang kuat adalah sedikit tetapi rutin. Tambahkan 3 sampai 5 ayat per hari terlebih dahulu, kira-kira 5 sampai 15 menit tergantung panjang ayatnya. Ingatan Anda butuh waktu untuk memindahkan hafalan ke ingatan jangka panjang.",
      icon: "🌱",
    },
    {
      title: "Kuota Harian dalam Satuan Ayat",
      desc: "Beban harian Anda dihitung dalam satuan ayat, misalnya 5 ayat untuk beban Santai. Ayat yang sangat panjang dihitung lebih dari satu ayat biasa agar beban Anda tidak berlebihan.\n\nMelebihi kuota tetap bisa. Aplikasi menampilkan peringatan terlebih dahulu, lalu Anda dapat memilih Tetap Simpan bila memang sanggup, atau membatalkannya dan melanjutkannya besok.",
      icon: "🧭",
    },
    {
      title: "Audio Qari dan Bantu Saya",
      desc: "Audio qari tersedia untuk memeriksa tajwid Anda.\n\nDi Mode Hafalan, teks dan audio disembunyikan terlebih dahulu agar Anda berusaha mengingat sendiri. Tekan Bantu Saya bila Anda benar-benar terhenti, barulah bantuan ditampilkan.",
      icon: "🎧",
    },
    {
      title: "Kuncinya Jujur",
      desc: "Saat jadwal murajaah tiba, bacalah ayat tanpa melihat teks.\n\nPilih Lancar bila bacaan Anda mengalir. Pilih Lupa bila Anda sempat berhenti, ragu, atau salah tajwid.\n\nBila Anda memilih Lupa, ayat itu diulang lagi besok. Bila Lancar, jarak murajaah berikutnya menjadi lebih panjang, misalnya 3 hari, seminggu, lalu sebulan.",
      icon: "🔑",
    },
    {
      title: "Penyemangat di Sepanjang Jalan",
      desc: "Anda mengumpulkan XP, menjaga Runtutan Hari, membuka Lencana, dan mengejar target Tantangan Mingguan yang dihitung ulang setiap Senin.\n\nSemua itu hanya penyemangat. Yang utama adalah murajaah Anda hari ini. Tutorial ini dapat Anda buka lagi kapan pun melalui tombol Panduan di dashboard.",
      icon: "🚀",
    },
  ];

  const totalSteps = content.length;
  const current = content[step - 1];

  return (
    <Modal isOpen={true} maxWidth="max-w-md">
      <div className="bg-teal-900 dark:bg-teal-950 p-6 text-center relative">
        <button
          onClick={onClose}
          className="absolute top-2 right-2 min-h-11 min-w-11 inline-flex items-center justify-center text-teal-100 hover:text-white transition-colors rounded-full hover:bg-teal-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Tutup tutorial"
        >
          <FaTimes aria-hidden="true" />
        </button>
        <div className="w-16 h-16 bg-teal-800 rounded-full flex items-center justify-center mx-auto mb-3 border border-teal-700 p-2" aria-hidden="true">
          {current.icon.startsWith('/') ? <img src={current.icon} alt="" className="w-full h-full object-contain" /> : <span className="text-4xl">{current.icon}</span>}
        </div>
        <h2 className="text-xl font-bold text-white">{current.title}</h2>
        <p className="text-sm text-teal-100 mt-1">Langkah {step} dari {totalSteps}</p>
      </div>
      <div className="p-6">
        <p className="text-slate-700 dark:text-slate-200 text-center leading-relaxed mb-8 min-h-[100px] whitespace-pre-line text-sm md:text-base">
          {current.desc}
        </p>

        <div className="flex flex-col gap-6">
          <div className="flex justify-center space-x-1.5" aria-hidden="true">
            {content.map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full transition-all duration-300 ${
                  i + 1 === step ? "w-6 bg-teal-700" : "w-2 bg-slate-300 dark:bg-slate-600"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={onClose}
              className="min-h-11 px-4 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white font-semibold text-sm transition-colors rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Lewati
            </button>

            <div className="flex gap-2">
              {step > 1 && (
                <button
                  onClick={() => { audioService.playClick(); setStep(step - 1); }}
                  className="min-h-11 px-4 py-2.5 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  Kembali
                </button>
              )}
              <button
                onClick={() => {
                  audioService.playClick();
                  if (step < totalSteps) setStep(step + 1);
                  else onClose();
                }}
                className="min-h-11 px-6 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold transition-colors text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                {step < totalSteps ? "Lanjut" : "Bismillah, Mulai"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

// --- DETAIL MODAL ---
interface DetailModalProps {
  item: HafalanItem;
  onClose: () => void;
  onPractice: () => void;
  onDelete?: (id: string) => void;
  onUpdateRange?: (id: string, start: number, end: number) => void;
}

export const HafalanDetailModal: React.FC<DetailModalProps> = ({
  item,
  onClose,
  onPractice,
  onDelete,
  onUpdateRange,
}) => {
  const [startAyah, setStartAyah] = useState(String(item.startAyah));
  const [endAyah, setEndAyah] = useState(String(item.endAyah));
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const handleSaveRange = () => {
    const start = Number(startAyah);
    const end = Number(endAyah);
    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      setRangeError("Ayat awal dan ayat akhir harus berupa angka bulat.");
      return;
    }
    if (start < 1) {
      setRangeError("Ayat awal minimal 1.");
      return;
    }
    if (end < start) {
      setRangeError("Ayat akhir tidak boleh lebih kecil dari ayat awal.");
      return;
    }
    if (start === item.startAyah && end === item.endAyah) {
      setRangeError("Rentang ayat belum berubah. Ubah ayat awal atau ayat akhir terlebih dahulu.");
      return;
    }
    setRangeError(null);
    audioService.playClick();
    onUpdateRange?.(item.id, start, end);
    onClose();
  };

  const handleConfirmDelete = () => {
    audioService.playClick();
    onDelete?.(item.id);
    onClose();
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={`${item.surahName}: Ayat ${item.startAyah} sampai ${item.endAyah}`}
    >
      <div className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-teal-50 dark:bg-teal-950/50 p-3 rounded-lg text-center border border-teal-200 dark:border-teal-800">
            <p className="text-xs text-teal-800 dark:text-teal-200 font-bold">
              Tahap SRS
            </p>
            <p className="text-2xl font-bold text-teal-900 dark:text-teal-100">{item.stage}</p>
            <p className="text-xs text-teal-800 dark:text-teal-200">{item.stage >= 5 ? "Status: Mutqin" : "Status: Dalam proses"}</p>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-lg text-center border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-amber-800 dark:text-amber-200 font-bold">
              Total Lupa
            </p>
            <p className="text-2xl font-bold text-amber-900 dark:text-amber-100">
              {item.errorCount} kali
            </p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-1">
            Jadwal Murajaah Berikutnya:
          </p>
          <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center">
            <span className="text-teal-700 dark:text-teal-300 mr-2"><FaCalendarAlt aria-hidden="true" /></span>
            {formatSafeDate(item.nextReviewDate)}
          </p>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 text-center leading-relaxed">
          Ingin membaca ulang atau menguji diri tanpa mengubah jadwal? Gunakan mode latihan bebas.
        </p>

        <button
          onClick={onPractice}
          className="w-full min-h-11 bg-teal-700 text-white py-3 rounded-lg font-bold hover:bg-teal-800 transition-colors flex justify-center items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <span className="mr-2"><FaBookOpen aria-hidden="true" /></span>
          Latihan Bebas
        </button>

        <section aria-labelledby="edit-rentang-title" className="border-t border-slate-200 dark:border-slate-700 pt-4">
          <h3 id="edit-rentang-title" className="font-bold text-slate-800 dark:text-white text-sm">Ubah Rentang Ayat</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
            Perbaiki rentang ayat hafalan ini bila Anda salah memasukkannya. Jadwal murajaah yang sudah berjalan tidak berubah.
          </p>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div>
              <label htmlFor="detail-ayat-awal" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
                Ayat awal
              </label>
              <input
                id="detail-ayat-awal"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={startAyah}
                onChange={(e) => { setStartAyah(e.target.value); setRangeError(null); }}
                aria-invalid={rangeError !== null}
                aria-describedby={rangeError ? "detail-rentang-error" : undefined}
                className="w-full min-h-11 border border-slate-300 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-teal-600 focus:border-teal-600"
              />
            </div>
            <div>
              <label htmlFor="detail-ayat-akhir" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
                Ayat akhir
              </label>
              <input
                id="detail-ayat-akhir"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={endAyah}
                onChange={(e) => { setEndAyah(e.target.value); setRangeError(null); }}
                aria-invalid={rangeError !== null}
                aria-describedby={rangeError ? "detail-rentang-error" : undefined}
                className="w-full min-h-11 border border-slate-300 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-teal-600 focus:border-teal-600"
              />
            </div>
          </div>
          {rangeError && (
            <p id="detail-rentang-error" role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300 mt-2">
              {rangeError}
            </p>
          )}
          <button
            onClick={handleSaveRange}
            className="mt-3 w-full min-h-11 border-2 border-teal-700 text-teal-800 dark:text-teal-200 py-2.5 rounded-lg font-bold hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            Simpan Rentang Ayat
          </button>
        </section>

        <section aria-labelledby="hapus-hafalan-title" className="border-t border-slate-200 dark:border-slate-700 pt-4">
          <h3 id="hapus-hafalan-title" className="font-bold text-slate-800 dark:text-white text-sm">Hapus Hafalan Ini</h3>
          {!confirmingDelete ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Hapus hanya hafalan ini dari daftar Anda. Hafalan lain dan profil Anda tidak ikut terhapus.
              </p>
              <button
                onClick={() => { audioService.playClick(); setConfirmingDelete(true); }}
                className="mt-3 w-full min-h-11 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 py-2.5 rounded-lg font-bold hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors inline-flex justify-center items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                <FaTrashAlt aria-hidden="true" /> Hapus Hafalan
              </button>
            </>
          ) : (
            <div className="mt-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4" role="alertdialog" aria-labelledby="konfirmasi-hapus-title" aria-describedby="konfirmasi-hapus-desc">
              <h4 id="konfirmasi-hapus-title" className="font-bold text-red-800 dark:text-red-200 text-sm">
                Hapus {item.surahName} ayat {item.startAyah} sampai {item.endAyah}?
              </h4>
              <p id="konfirmasi-hapus-desc" className="text-sm text-red-800/90 dark:text-red-100/90 mt-1 leading-relaxed">
                Hafalan ini beserta jadwal murajaahnya akan dihapus dari profil Anda. Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setConfirmingDelete(false)}
                  className="flex-1 min-h-11 px-4 py-2.5 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg font-bold text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 min-h-11 px-4 py-2.5 bg-red-700 hover:bg-red-800 text-white rounded-lg font-bold text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                >
                  Ya, Hapus Hafalan
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
};

// --- SETTINGS MODAL ---
interface SettingsModalProps {
  currentProfile: SettingsProfile;
  onClose: () => void;
  onSave: (updates: ProfileSettingsUpdate) => void;
  onSaveReminder?: (reminderEnabled: boolean, reminderTime: string) => void;
}

export const HafalanSettingsModal: React.FC<SettingsModalProps> = ({
  currentProfile,
  onClose,
  onSave,
  onSaveReminder,
}) => {
  const [name, setName] = useState(currentProfile.name);
  const [level, setLevel] = useState<HafalanSkillLevel>(
    currentProfile.skillLevel
  );
  const [target, setTarget] = useState(currentProfile.targetJuz);
  const [nameError, setNameError] = useState<string | null>(null);

  const notificationSupported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    notificationSupported ? Notification.permission : "unsupported"
  );
  const [reminderTime, setReminderTime] = useState(currentProfile.reminderTime ?? "06:00");
  const [notifEnabled, setNotifEnabled] = useState<boolean>(
    notificationSupported &&
    Notification.permission === "granted" &&
    (currentProfile.reminderEnabled ?? notificationService.isEnabled())
  );
  const [notifMessage, setNotifMessage] = useState<string | null>(() => {
    if (!notificationSupported) {
      return "Browser ini tidak mendukung notifikasi, sehingga pengingat tidak dapat diaktifkan di perangkat ini.";
    }
    if (Notification.permission === "denied") {
      return "Izin notifikasi sedang ditolak di browser ini. Aktifkan izin notifikasi untuk situs ini melalui pengaturan browser, lalu kembali ke sini.";
    }
    if (currentProfile.reminderEnabled && Notification.permission !== "granted") {
      return "Pengingat tersimpan aktif, tetapi izin notifikasi browser belum diberikan. Nyalakan tombol di samping untuk meminta izin.";
    }
    return null;
  });

  const handleSave = () => {
    if (!name.trim()) {
      setNameError("Nama panggilan tidak boleh kosong.");
      return;
    }
    setNameError(null);
    onSave({
      name: name.trim(),
      skillLevel: level,
      targetJuz: target,
      reminderEnabled: notifEnabled,
      reminderTime,
    });
  };

  const handleToggleNotif = async () => {
    audioService.playClick();

    if (notifEnabled) {
      // Mematikan pengingat adalah pilihan di aplikasi ini. Izin browser
      // tidak dapat dicabut lewat JavaScript, dan itu tidak perlu.
      notificationService.setEnabled(false);
      setNotifEnabled(false);
      setNotifMessage("Pengingat dimatikan untuk profil ini. Anda dapat menyalakannya lagi kapan pun.");
      onSaveReminder?.(false, reminderTime);
      return;
    }

    if (!notificationSupported) {
      setNotifEnabled(false);
      setNotifMessage("Browser ini tidak mendukung notifikasi, sehingga pengingat tidak dapat diaktifkan di perangkat ini.");
      return;
    }

    if (Notification.permission === "denied") {
      setPermission("denied");
      setNotifEnabled(false);
      setNotifMessage("Izin notifikasi ditolak di browser ini, jadi pengingat tetap mati. Buka pengaturan situs di browser Anda, izinkan notifikasi untuk situs ini, lalu nyalakan kembali tombol ini.");
      return;
    }

    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      notificationService.setEnabled(true);
      setNotifEnabled(true);
      setNotifMessage(`Pengingat aktif. Jam pengingat Anda pukul ${reminderTime}.`);
      onSaveReminder?.(true, reminderTime);
      notificationService.sendTestNotification();
    } else {
      setNotifEnabled(false);
      setNotifMessage(
        result === "denied"
          ? "Izin notifikasi ditolak, jadi pengingat tetap mati. Anda dapat mengubah izin ini melalui pengaturan situs di browser."
          : "Izin notifikasi belum diberikan, jadi pengingat tetap mati. Nyalakan kembali tombol ini bila Anda siap memberi izin."
      );
    }
  };

  const handleReminderTimeChange = (value: string) => {
    setReminderTime(value);
    if (value) {
      onSaveReminder?.(notifEnabled, value);
      if (notifEnabled) {
        setNotifMessage(`Pengingat aktif. Jam pengingat Anda pukul ${value}.`);
      }
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Pengaturan Profil"
      maxWidth="max-w-lg"
    >
      <div className="p-6 space-y-6">
        <div>
          <label htmlFor="pengaturan-nama" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Nama Panggilan
          </label>
          <input
            id="pengaturan-nama"
            type="text"
            className="w-full min-h-11 border border-slate-300 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-teal-600 focus:border-teal-600"
            value={name}
            onChange={(e) => { setName(e.target.value); setNameError(null); }}
            aria-invalid={nameError !== null}
            aria-describedby={nameError ? "pengaturan-nama-error" : undefined}
          />
          {nameError && (
            <p id="pengaturan-nama-error" role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300 mt-1">
              {nameError}
            </p>
          )}
        </div>

        <div>
          <span id="pengaturan-beban-label" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
            Beban Harian (Kecepatan)
          </span>
          <div className="grid grid-cols-3 gap-3" role="group" aria-labelledby="pengaturan-beban-label">
            {(["beginner", "intermediate", "advanced"] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={level === lvl}
                onClick={() => {
                  audioService.playClick();
                  setLevel(lvl);
                }}
                className={`min-h-11 p-3 rounded-lg border text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  level === lvl
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                <span className="block font-bold">
                  {lvl === "beginner"
                    ? "Santai"
                    : lvl === "intermediate"
                    ? "Sedang"
                    : "Fokus"}
                </span>
                <span className="text-xs opacity-90">
                  {lvl === "beginner"
                    ? "Ringan, 5 ayat"
                    : lvl === "intermediate"
                    ? "Normal, 10 ayat"
                    : "Intensif, 20 ayat"}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="pengaturan-fokus" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
            Fokus Hafalan
          </label>
          <select
            id="pengaturan-fokus"
            className="w-full min-h-11 border border-slate-300 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-teal-600 focus:border-teal-600"
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
          >
            <option value={30}>Juz 30 (Juz Amma)</option>
            <option value={29}>Juz 29 (Juz Tabarak)</option>
            <option value={1}>Urut dari Awal (Khatam)</option>
            <option value={114}>Bebas Pilih (Fleksibel)</option>
          </select>
        </div>

        <section aria-labelledby="pengaturan-pengingat-title" className="bg-slate-50 dark:bg-slate-700/30 p-4 rounded-xl border border-slate-200 dark:border-slate-600 space-y-4">
            <div className="flex justify-between items-center gap-4">
                <div className="flex-1">
                    <h3 id="pengaturan-pengingat-title" className="font-bold text-slate-800 dark:text-white text-sm">Pengingat Murajaah</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                        Notifikasi harian untuk jadwal murajaah Anda. Status saat ini: {notifEnabled ? "aktif" : "mati"}.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleToggleNotif}
                    disabled={!notificationSupported}
                    className="min-h-11 min-w-[3.5rem] inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    role="switch"
                    aria-checked={notifEnabled}
                    aria-label="Aktifkan pengingat murajaah"
                >
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${notifEnabled ? 'bg-teal-700' : 'bg-slate-400 dark:bg-slate-500'}`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${notifEnabled ? 'translate-x-6' : 'translate-x-1'}`}
                      />
                    </span>
                </button>
            </div>

            <div>
                <label htmlFor="pengaturan-jam-pengingat" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Jam pengingat
                </label>
                <input
                    id="pengaturan-jam-pengingat"
                    type="time"
                    value={reminderTime}
                    onChange={(e) => handleReminderTimeChange(e.target.value)}
                    className="w-full sm:w-48 min-h-11 border border-slate-300 dark:border-slate-600 rounded-lg p-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-teal-600 focus:border-teal-600"
                />
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Pilih jam pengingat harian Anda. Perubahan jam dan status pengingat tersimpan seketika untuk profil ini.
                </p>
            </div>

            {notifMessage && (
                <p role="status" className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                    {notifMessage}
                </p>
            )}
            {permission === "denied" && notificationSupported && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Selama izin browser masih ditolak, tombol pengingat akan tetap mati. Izinkan notifikasi untuk situs ini di pengaturan browser terlebih dahulu.
                </p>
            )}
        </section>

        <button
          onClick={handleSave}
          className="w-full min-h-11 bg-teal-700 text-white font-bold py-3 rounded-lg hover:bg-teal-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          Simpan Perubahan
        </button>
      </div>
    </Modal>
  );
};

// --- CELEBRATION MODAL ---
interface CelebrationModalProps {
  badges: string[];
  onClose: () => void;
}

export const CelebrationModal: React.FC<CelebrationModalProps> = ({
  badges,
  onClose,
}) => {
  useEffect(() => {
    audioService.playBadgeUnlock();
  }, []);

  const earnedBadges = badges
    .map((id) => BADGES.find((b) => b.id === id))
    .filter(Boolean);

  if (earnedBadges.length === 0) return null;

  return (
    <Modal isOpen={true} maxWidth="max-w-sm">
      <div className="text-center p-6">
        <div className="w-20 h-20 mx-auto bg-teal-50 dark:bg-teal-950/60 rounded-full flex items-center justify-center text-4xl mb-4 border-2 border-teal-200 dark:border-teal-800" aria-hidden="true">
          🏆
        </div>

        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white mb-1">
          Masya Allah!
        </h2>
        <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
          Anda baru saja membuka lencana baru.
        </p>

        <ul className="space-y-3 mb-8">
          {earnedBadges.map((badge) => (
            <li
              key={badge?.id}
              className="bg-teal-50 dark:bg-teal-950/50 p-4 rounded-xl border border-teal-200 dark:border-teal-800 flex items-center gap-4 text-left"
            >
              <div className="w-10 h-10 flex items-center justify-center shrink-0" aria-hidden="true">
                {badge?.icon?.startsWith('/') ? <img src={badge.icon} alt="" className="w-full h-full object-contain" /> : <span className="text-3xl">{badge?.icon}</span>}
              </div>
              <div>
                <h3 className="font-bold text-teal-900 dark:text-teal-100">{badge?.name}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Status: terbuka. Syaratnya, {badge?.description?.charAt(0).toLowerCase()}{badge?.description?.slice(1)}.
                </p>
                <p className="text-xs font-bold text-teal-800 dark:text-teal-200 mt-1 inline-flex items-center gap-1">
                  <FaCheck aria-hidden="true" /> Lencana terbuka
                </p>
              </div>
            </li>
          ))}
        </ul>

        <button
          onClick={() => {
            audioService.playClick();
            onClose();
          }}
          className="w-full min-h-11 bg-teal-700 text-white font-bold py-3 rounded-xl hover:bg-teal-800 transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          Alhamdulillah, Lanjut
        </button>
      </div>
    </Modal>
  );
};
