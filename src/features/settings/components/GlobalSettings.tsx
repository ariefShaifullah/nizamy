
import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../../../components/ui/Modal.tsx';
import { exportData, importData, clearAllData } from '../logic/data.service.ts';
import { getStorageUsageBytes } from '../../hafalan/logic/hafalan.service.ts';
import { useToast } from '../../../components/ui/Toast.tsx';
import { useConfirm } from '../../../components/ui/ConfirmContext.tsx';
import { LegalModal, type LegalType } from './LegalModal.tsx';
import { FaDownload, FaUpload, FaTrash, FaFileContract, FaShieldAlt, FaBell, FaSpinner } from 'react-icons/fa';

interface GlobalSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Ukuran penyimpanan dalam satuan yang mudah dibaca, format angka Indonesia. */
const formatStorageSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return 'tidak dapat dihitung';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted = value.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${units[unitIndex]}`;
};

export const GlobalSettings: React.FC<GlobalSettingsProps> = ({ isOpen, onClose }) => {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [legalType, setLegalType] = useState<LegalType>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [storageUsage, setStorageUsage] = useState<string>('menghitung...');

  useEffect(() => {
    let cancelled = false;
    getStorageUsageBytes()
      .then((bytes) => {
        if (!cancelled) setStorageUsage(formatStorageSize(bytes));
      })
      .catch(() => {
        if (!cancelled) setStorageUsage('tidak dapat dihitung');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleBackup = async () => {
    setIsProcessing(true);
    try {
      await exportData();
      showToast('Cadangan data berhasil diunduh.', 'success');
    } catch (e) {
      console.error(e);
      showToast('Gagal membuat cadangan data. Coba lagi.', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isConfirmed = await confirm({
      title: 'Pulihkan Data?',
      message: 'Data Anda saat ini akan ditimpa dengan data dari berkas cadangan. Lanjutkan?',
      confirmText: 'Ya, Pulihkan',
      variant: 'info',
    });

    if (isConfirmed) {
      setIsProcessing(true);
      try {
        const result = await importData(file);
        if (result.success) {
          showToast(result.message, 'success');
          setTimeout(() => window.location.reload(), 1500);
        } else {
          showToast(result.message, 'error');
          setIsProcessing(false);
        }
      } catch (e) {
        showToast('Terjadi kesalahan saat memulihkan data. Periksa berkas cadangan Anda.', 'error');
        setIsProcessing(false);
      }
    } else {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleResetApp = async () => {
    const isConfirmed = await confirm({
      title: 'Reset Total Aplikasi?',
      message:
        'Peringatan: semua data di perangkat ini akan dihapus permanen, termasuk Profil dan hafalan Anda, riwayat waris, zakat, dan pengaturan. Aplikasi akan kembali seperti baru dipasang.',
      confirmText: 'Hapus Semuanya',
      variant: 'danger',
    });

    if (isConfirmed) {
      setIsProcessing(true);
      // Matikan Asisten Suara yang sedang berjalan sebelum data dibersihkan,
      // supaya tidak ada state aktif yang tertinggal setelah reset.
      window.dispatchEvent(new CustomEvent('nizamy:reset-total'));
      // clearAllData membersihkan localStorage dan IndexedDB, jadi sesi
      // hafalan tersimpan dan kunci pengingat ikut terhapus dalam cakupan
      // reset yang sudah ada. Kunci di bawah disebut eksplisit sebagai
      // penegas, bukan cakupan baru.
      localStorage.removeItem('nizamy_hafalan_active_session');
      localStorage.removeItem('nizamy_last_notif_date');
      localStorage.removeItem('nizamy_notifications_enabled');
      await clearAllData();
      showToast('Semua data dihapus. Halaman dimuat ulang.', 'info');
      setTimeout(() => window.location.reload(), 1000);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Pengaturan dan Data"
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-6">
          <div className="space-y-4">
            {/* Bagian: Cadangkan dan Pulihkan Data */}
            <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-xl border border-teal-100 dark:border-teal-800">
              <h4 className="font-bold text-teal-900 dark:text-teal-100 mb-1">
                Cadangkan dan Pulihkan Data
              </h4>
              <p className="text-[13px] leading-relaxed text-teal-800 dark:text-teal-200 mb-4">
                Simpan data aplikasi Anda (Waris, Zakat, Hafalan, dan Cek
                Finansial) ke berkas agar tidak hilang saat data peramban
                dibersihkan atau Anda berganti perangkat.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleBackup}
                  disabled={isProcessing}
                  className="flex-1 min-h-11 flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200 px-3 py-2.5 rounded-lg text-sm font-bold hover:bg-teal-100 dark:hover:bg-teal-900/30 transition-colors disabled:opacity-50"
                >
                  {isProcessing ? (
                    <span className="animate-spin" aria-hidden="true">
                      <FaSpinner />
                    </span>
                  ) : (
                    <span className="icon-wrapper w-4 h-4" aria-hidden="true">
                      <FaDownload />
                    </span>
                  )}
                  Cadangkan Data
                </button>
                <button
                  type="button"
                  onClick={handleRestoreClick}
                  disabled={isProcessing}
                  className="flex-1 min-h-11 flex items-center justify-center gap-2 bg-teal-700 text-white px-3 py-2.5 rounded-lg text-sm font-bold hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors shadow-sm disabled:opacity-50"
                >
                  {isProcessing ? (
                    <span className="animate-spin" aria-hidden="true">
                      <FaSpinner />
                    </span>
                  ) : (
                    <span className="icon-wrapper w-4 h-4" aria-hidden="true">
                      <FaUpload />
                    </span>
                  )}
                  Pulihkan Data
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".json"
                  aria-label="Pilih berkas cadangan data"
                  className="hidden"
                />
              </div>
            </div>

            {/* Bagian: Pengingat Hafalan */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-2 text-sm flex items-center gap-2">
                <span className="icon-wrapper w-4 h-4 text-teal-700 dark:text-teal-300" aria-hidden="true">
                  <FaBell />
                </span>
                Pengingat Hafalan
              </h4>
              <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                Pengingat murajaah diatur pada Profil hafalan Anda dan tampil
                saat aplikasi dibuka, setelah jam pengingat yang Anda pilih
                dan izin notifikasi diberikan. Peramban tidak selalu dapat
                mengirim pengingat saat aplikasi tertutup, jadi pengingat
                latar belakang tidak dapat dijamin.
              </p>
            </div>

            {/* Bagian: Legal dan Info */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-3 text-sm">
                Tentang Aplikasi
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setLegalType('terms')}
                  className="min-h-11 text-[13px] font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors text-left flex items-center gap-2"
                >
                  <span className="icon-wrapper w-4 h-4" aria-hidden="true">
                    <FaFileContract />
                  </span>
                  Syarat dan Ketentuan
                </button>
                <button
                  type="button"
                  onClick={() => setLegalType('privacy')}
                  className="min-h-11 text-[13px] font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 p-3 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors text-left flex items-center gap-2"
                >
                  <span className="icon-wrapper w-4 h-4" aria-hidden="true">
                    <FaShieldAlt />
                  </span>
                  Kebijakan Privasi
                </button>
              </div>
            </div>

            {/* Bagian: Zona Berbahaya */}
            <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
              <button
                type="button"
                onClick={handleResetApp}
                disabled={isProcessing}
                className="w-full min-h-11 flex items-center justify-center gap-2 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 py-3 rounded-xl transition-colors text-sm font-bold disabled:opacity-50"
              >
                <span className="icon-wrapper w-4 h-4" aria-hidden="true">
                  <FaTrash />
                </span>
                Reset Total Aplikasi
              </button>
            </div>
          </div>

          <div className="text-center text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            <p>NIZAMY versi 2.1.5</p>
            <p>Pemakaian Penyimpanan: {storageUsage}</p>
          </div>
        </div>
      </Modal>

      <LegalModal type={legalType} onClose={() => setLegalType(null)} />
    </>
  );
};
