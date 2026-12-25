import { dbGet, dbKeys, dbSet, dbClear } from '../../../services/db.service.ts';

/**
 * Data Backup & Restore service supporting both localStorage and IndexedDB.
 * Uses an explicit allowlist so imported files cannot overwrite unrelated keys
 * such as admin tokens.
 */

const IDB_KEYS = new Set([
  'faraidhHistory',
  'zakatHistory',
  'hede_history',
  'hede_last_result',
  'nizamy_hafalan_users',
  'nizamy_scan_history',
]);

const LS_KEYS = new Set([
  'zakatState',
  'zakatSettings',
  'vite-ui-theme',
  'preferredQori',
  'mushaf_lastRead',
  'mushaf_bookmarks',
  'mushaf_fontSize',
  'mushaf_showTranslation',
  'mushaf_wordMode',
  'nizamy_mushaf_tutorial_seen',
  'nizamy_notifications_enabled',
  'nizamy_hafalan_tutorial_seen',
  'nizamy_hafalan_last_user',
  'nizamy_hafalan_active_session',
  'hede_roadmap_progress',
]);

const isAllowedIdbDynamicKey = (key: string): boolean =>
  key.startsWith('nizamy_hafalan_data_') || key.startsWith('nizamy_amal_log_');

export const exportData = async (): Promise<void> => {
  const data: Record<string, unknown> = {};

  for (const key of LS_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      data[key] = raw;
    }
  }

  const allDbKeys = await dbKeys();
  for (const key of allDbKeys) {
    if (typeof key === 'string' && (IDB_KEYS.has(key) || isAllowedIdbDynamicKey(key))) {
      const value = await dbGet(key);
      if (value !== undefined && value !== null) {
        data[key] = value;
      }
    }
  }

  const now = new Date();
  const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `NIZAMY_Backup_${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const importData = async (file: File): Promise<{ success: boolean; message: string }> => {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onerror = () => {
      resolve({ success: false, message: 'Gagal membaca file backup dari perangkat.' });
    };

    reader.onload = async (e) => {
      try {
        const json = e.target?.result as string;
        const data = JSON.parse(json);

        if (typeof data !== 'object' || data === null || Array.isArray(data)) {
          resolve({ success: false, message: 'Format file backup tidak valid.' });
          return;
        }

        let restoredCount = 0;

        for (const key of Object.keys(data)) {
          const value = data[key];

          // Check LS_KEYS first so keys like nizamy_hafalan_tutorial_seen stay in localStorage.
          if (LS_KEYS.has(key)) {
            if (typeof value === 'string') {
              localStorage.setItem(key, value);
            } else {
              localStorage.setItem(key, JSON.stringify(value));
            }
            restoredCount += 1;
          } else if (IDB_KEYS.has(key) || isAllowedIdbDynamicKey(key)) {
            await dbSet(key, value);
            restoredCount += 1;
          }
        }

        if (restoredCount === 0) {
          resolve({ success: false, message: 'Tidak ada data Nizamy yang dikenali di dalam file backup.' });
          return;
        }

        resolve({
          success: true,
          message: `${restoredCount} bagian data berhasil dipulihkan. Halaman akan dimuat ulang.`,
        });
      } catch (err) {
        console.error(err);
        resolve({ success: false, message: 'Gagal memproses file backup. Pastikan file berformat JSON valid.' });
      }
    };

    reader.readAsText(file);
  });
};

export const clearAllData = async () => {
  localStorage.clear();
  await dbClear();
};
