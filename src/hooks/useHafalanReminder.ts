import { useEffect, useRef } from 'react';
import {
  checkAndSendHafalanReminder,
  hasEnabledReminderProfile,
} from '../services/hafalan-reminder.service.ts';

/**
 * Hook pengingat hafalan.
 *
 * Pengingat dijadwalkan oleh Profil hafalan (reminderEnabled dan
 * reminderTime) dan hanya tampil bila izin notifikasi sudah diberikan.
 * Hook ini tidak pernah meminta izin, supaya pengguna tidak diganggu
 * prompt berulang. Izin diminta dari tindakan pengguna di UI.
 *
 * Pengecekan berjalan saat aplikasi dibuka, saat tab kembali terlihat,
 * saat koneksi kembali, dan tiap 15 menit selama aplikasi terbuka.
 * Service yang memutuskan apakah jam pengingat sudah lewat dan apakah
 * masa tenang 7 hari setelah penolakan banner masih berjalan.
 * Pengiriman saat aplikasi tertutup tidak dapat dijamin di web.
 */
export const useHafalanReminder = () => {
  const lastCheckTime = useRef<number>(0);
  const checkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const performCheck = () => {
      const now = Date.now();
      // Batasi pengecekan paling sering sekali per menit dalam satu sesi.
      if (now - lastCheckTime.current < 60 * 1000) return;
      lastCheckTime.current = now;
      checkAndSendHafalanReminder().catch((err) => {
        console.debug('Pengecekan pengingat gagal:', err);
      });
    };

    // Pesan dari Service Worker bila notifikasi dikirim dari latar belakang.
    const handleSWMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'REMINDER_SENT') {
        localStorage.setItem('nizamy_last_notif_date', event.data.date);
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }

    // Pengecekan awal sesaat setelah aplikasi dibuka.
    const initialCheckTimer = setTimeout(performCheck, 3000);

    // Sinkronisasi latar belakang berkala hanya didaftarkan bila ada
    // Profil yang mengaktifkan pengingat dan izin sudah diberikan.
    // Ini upaya tambahan, bukan jaminan pengingat latar belakang.
    const registerPeriodicSync = async () => {
      if (!('serviceWorker' in navigator)) return;
      try {
        if (!(await hasEnabledReminderProfile())) return;
        const registration = await navigator.serviceWorker.ready;
        // @ts-ignore - periodicSync belum standar di tipe TypeScript
        if (!registration.periodicSync) return;
        const status = await navigator.permissions.query({
          // @ts-ignore - nama izin ini belum standar di tipe TypeScript
          name: 'periodic-background-sync',
        });
        if (status.state === 'granted') {
          // @ts-ignore - periodicSync belum standar di tipe TypeScript
          await registration.periodicSync.register('hafalan-reminder-sync', {
            minInterval: 12 * 60 * 60 * 1000,
          });
        }
      } catch (error) {
        console.debug('Sinkronisasi latar belakang tidak tersedia:', error);
      }
    };
    registerPeriodicSync();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') performCheck();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', performCheck);

    // Selama aplikasi terbuka, cek berkala supaya jam pengingat pilihan
    // pengguna tetap dihormati tanpa menunggu tab disembunyikan dulu.
    checkIntervalRef.current = setInterval(performCheck, 15 * 60 * 1000);

    return () => {
      clearTimeout(initialCheckTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', performCheck);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, []);
};
