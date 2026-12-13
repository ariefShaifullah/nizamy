/**
 * Service untuk mengecek dan mengirim pengingat hafalan.
 *
 * Sumber kebenaran pengingat adalah Profil hafalan itu sendiri:
 * - reminderEnabled: pengingat hanya dijadwalkan bila bernilai true.
 * - reminderTime: jam pengingat harian, format "HH:MM" waktu setempat.
 * - reminderDismissedAt: waktu pengguna menolak banner. Selama masa
 *   tenang 7 hari setelahnya, Profil itu tidak diingatkan.
 *
 * Profil lama yang belum punya field reminderEnabled mengikuti preferensi
 * notifikasi yang sudah ada sebelumnya, supaya pengingat yang dulu aktif
 * tidak mati diam-diam. Begitu field itu terisi, field Profil yang menang.
 *
 * Pengingat tampil saat aplikasi dibuka. Pengiriman latar belakang lewat
 * web tidak dapat dijamin, dan copy di UI harus mengatakan itu.
 */

import { notificationService } from './notification.service.ts';

export interface HafalanReminderData {
  dueCount: number;
  remainingQuota: number;
  /** Jumlah Profil yang pengingatnya aktif dan sudah melewati jamnya. */
  eligibleProfiles: number;
}

interface ReminderProfileFields {
  reminderEnabled?: unknown;
  reminderTime?: unknown;
  reminderDismissedAt?: unknown;
}

const DISMISS_QUIET_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_REMINDER_TIME = '06:00';

/** Menit sejak tengah malam untuk "HH:MM", atau null bila tidak valid. */
const parseReminderTime = (value: unknown): number | null => {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
};

/** Timestamp milidetik dari string ISO atau angka, atau null. */
const parseDismissedAt = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
};

const isProfileEligible = (profile: ReminderProfileFields, now: Date): boolean => {
  if (!notificationService.isSupported()) return false;
  // Masa tenang setelah penolakan banner: 7 hari penuh tanpa pengingat.
  const dismissedAt = parseDismissedAt(profile.reminderDismissedAt);
  if (dismissedAt !== null && now.getTime() - dismissedAt < DISMISS_QUIET_MS) {
    return false;
  }

  if (profile.reminderEnabled === true) {
    // Profil mengaktifkan pengingat, tetapi izin peramban tetap syarat.
    if (notificationService.getPermissionState() !== 'granted') return false;
  } else if (profile.reminderEnabled === false) {
    return false;
  } else {
    // Profil lama tanpa field: ikuti preferensi notifikasi yang lama.
    if (!notificationService.isEnabled()) return false;
  }

  // Pengingat baru dijadwalkan setelah jam pilihan pengguna hari ini.
  const reminderMinutes =
    parseReminderTime(profile.reminderTime) ?? parseReminderTime(DEFAULT_REMINDER_TIME)!;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= reminderMinutes;
};

/**
 * Mengambil data pengingat dari Profil yang pengingatnya aktif.
 * Tanpa cache: perubahan toggle, jam, dan penolakan harus langsung
 * dihormati pada pengecekan berikutnya.
 */
export const getHafalanReminderData = async (): Promise<HafalanReminderData | null> => {
  try {
    // Import dinamis untuk menghindari ketergantungan melingkar.
    const { getLocalYYYYMMDD, getAllUsers, loadUserData, getMaxAyatByLevel, getDailyLoad } =
      await import('../features/hafalan/logic/hafalan.service.ts');

    const today = getLocalYYYYMMDD();
    const now = new Date();
    const users = await getAllUsers();
    if (users.length === 0) return null;

    let totalDue = 0;
    let maxRemainingQuota = 0;
    let eligibleProfiles = 0;
    let hasData = false;

    for (const user of users) {
      const userData = await loadUserData(user.id);
      if (!userData?.profile) continue;
      if (!isProfileEligible(userData.profile as ReminderProfileFields, now)) continue;

      eligibleProfiles += 1;
      if (!userData.items || userData.items.length === 0) continue;

      hasData = true;
      totalDue += userData.items.filter((item: any) => item.nextReviewDate <= today).length;

      const limit = getMaxAyatByLevel(userData.profile.skillLevel);
      const used = getDailyLoad(userData.items);
      maxRemainingQuota = Math.max(maxRemainingQuota, Math.max(0, limit - used));
    }

    if (eligibleProfiles === 0 || !hasData) return null;

    return {
      dueCount: totalDue,
      remainingQuota: maxRemainingQuota,
      eligibleProfiles,
    };
  } catch (error) {
    console.error('Gagal mengambil data pengingat hafalan:', error);
    return null;
  }
};

/**
 * True bila ada Profil yang pengingatnya aktif dan izin sudah diberikan,
 * tanpa memandang jam. Dipakai untuk memutuskan pendaftaran sinkronisasi
 * latar belakang, supaya tidak mendaftar untuk pengguna yang mematikan
 * pengingatnya.
 */
export const hasEnabledReminderProfile = async (): Promise<boolean> => {
  try {
    if (!notificationService.isSupported()) return false;
    if (notificationService.getPermissionState() !== 'granted') return false;

    const { getAllUsers, loadUserData } =
      await import('../features/hafalan/logic/hafalan.service.ts');
    const users = await getAllUsers();

    for (const user of users) {
      const userData = await loadUserData(user.id);
      const profile = userData?.profile as ReminderProfileFields | undefined;
      if (!profile) continue;
      if (profile.reminderEnabled === true) return true;
      if (profile.reminderEnabled === undefined && notificationService.isEnabled()) return true;
    }
    return false;
  } catch (error) {
    console.debug('Gagal memeriksa Profil pengingat:', error);
    return false;
  }
};

/**
 * Cek dan kirim pengingat hafalan bila sudah waktunya.
 * Tidak pernah meminta izin di sini. Izin hanya diminta dari tindakan
 * pengguna di UI, supaya tidak ada prompt berulang.
 */
export const checkAndSendHafalanReminder = async (): Promise<boolean> => {
  try {
    if (!notificationService.isSupported()) return false;
    if (notificationService.getPermissionState() !== 'granted') return false;

    const reminderData = await getHafalanReminderData();
    if (!reminderData) return false;

    await notificationService.updateAppBadge(reminderData.dueCount);

    if (reminderData.dueCount > 0) {
      // sendReminder menjaga pengingat tampil paling banyak sekali sehari.
      await notificationService.sendReminder(
        reminderData.dueCount,
        reminderData.remainingQuota,
      );
      return true;
    }

    return false;
  } catch (error) {
    console.error('Gagal memeriksa pengingat hafalan:', error);
    return false;
  }
};

/**
 * Dipertahankan untuk pemanggil lama. Cache sudah dihapus, jadi tidak
 * ada yang perlu dibersihkan.
 */
export const clearReminderCache = () => {};
