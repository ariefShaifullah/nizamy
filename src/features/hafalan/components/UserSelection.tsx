
import React, { useState } from 'react';
import type { UserSummary } from '../../../types.ts';
import { audioService } from '../../../services/audio.service.ts';
import { useConfirm } from '../../../components/ui/ConfirmContext.tsx';
import { FaTrash } from 'react-icons/fa';

interface UserSelectionProps {
    users: UserSummary[];
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
    onCreateClick: () => void;
    // Opsional: bila pemanggil meneruskan prop ini, UI menawarkan undo
    // sesaat setelah profil dihapus. Tanpa prop ini tidak ada undo,
    // sehingga konfirmasi hapus menyebut penghapusan tidak bisa dibatalkan.
    onRestoreDeletedUser?: () => void;
}

export const UserSelection: React.FC<UserSelectionProps> = ({
    users,
    onSelect,
    onDelete,
    onCreateClick,
    onRestoreDeletedUser,
}) => {
    const { confirm } = useConfirm();
    const [deletedProfileName, setDeletedProfileName] = useState<string | null>(null);

    const handleDelete = async (e: React.MouseEvent, user: UserSummary) => {
      e.stopPropagation();
      audioService.playClick();

      const isConfirmed = await confirm({
        title: `Hapus profil ${user.name}?`,
        message: onRestoreDeletedUser
          ? `Profil ${user.name} beserta seluruh data hafalannya akan dihapus dari browser ini. Anda masih bisa mengurungkannya sesaat setelah profil terhapus.`
          : `Profil ${user.name} beserta seluruh data hafalannya akan dihapus permanen dari browser ini. Tindakan ini tidak dapat dibatalkan.`,
        confirmText: 'Hapus Profil',
        cancelText: 'Batal',
        variant: 'danger'
      });

      if (isConfirmed) {
        onDelete(user.id);
        if (onRestoreDeletedUser) {
          setDeletedProfileName(user.name);
        }
      }
    };

    return (
      <div className="max-w-4xl mx-auto px-4 animate-fade-in py-8 md:py-10">
        <div className="text-center mb-8 md:mb-12">
          <h1 className="text-2xl md:text-4xl font-bold text-slate-900 dark:text-white mb-2 md:mb-3">
            Siapa yang akan menghafal?
          </h1>
          <p className="text-sm md:text-base text-slate-700 dark:text-slate-200">
            Pilih profil Anda untuk melanjutkan murajaah. Profil tersimpan lokal di browser ini, tanpa akun.
          </p>
        </div>

        {deletedProfileName && onRestoreDeletedUser && (
          <div
            role="status"
            className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/30 px-4 py-3"
          >
            <p className="min-w-0 break-words text-sm font-medium text-amber-900 dark:text-amber-100">
              Profil {deletedProfileName} beserta data hafalannya sudah dihapus.
            </p>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  audioService.playClick();
                  onRestoreDeletedUser();
                  setDeletedProfileName(null);
                }}
                className="min-h-11 rounded-lg bg-amber-700 px-4 py-2 text-sm font-bold text-white hover:bg-amber-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                Urungkan
              </button>
              <button
                type="button"
                onClick={() => setDeletedProfileName(null)}
                className="min-h-11 rounded-lg border border-amber-700 dark:border-amber-500 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-bold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:flex md:flex-wrap justify-center gap-3 md:gap-6">
          {users.map((user) => (
            <div key={user.id} className="relative w-full md:w-auto">
              <button
                type="button"
                aria-label={`Lanjutkan hafalan profil ${user.name}`}
                onClick={() => {
                  audioService.playClick();
                  onSelect(user.id);
                }}
                className="flex flex-row md:flex-col items-center w-full md:w-48 min-h-11 p-4 md:p-8 pr-16 md:pr-8 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-teal-700 hover:shadow-md transition-shadow motion-reduce:transition-none text-left md:text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                <div
                  aria-hidden="true"
                  className={`w-12 h-12 md:w-24 md:h-24 rounded-full shrink-0 flex items-center justify-center text-lg md:text-4xl text-white font-bold shadow-sm ring-2 md:ring-4 ring-white dark:ring-slate-700 mr-4 md:mr-0 md:mb-4 ${user.avatarColor}`}
                >
                  {user.name.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 md:w-full px-1 min-w-0">
                  <h2 title={user.name} className="font-bold text-slate-900 dark:text-white text-base md:text-lg truncate">
                    {user.name}
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-200">Tingkat {user.level}</p>
                </div>
              </button>

              <button
                type="button"
                aria-label={`Hapus profil ${user.name}`}
                title={`Hapus profil ${user.name}`}
                onClick={(e) => handleDelete(e, user)}
                className="absolute top-2 right-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/70 hover:text-red-800 dark:hover:text-red-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                <span aria-hidden="true" className="icon-wrapper w-4 h-4"><FaTrash /></span>
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              audioService.playClick();
              onCreateClick();
            }}
            className="flex flex-row md:flex-col items-center justify-center md:justify-start w-full md:w-48 min-h-11 p-4 md:p-8 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-teal-600 dark:hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-colors motion-reduce:transition-none group md:space-y-4 space-x-4 md:space-x-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <div aria-hidden="true" className="w-12 h-12 md:w-24 md:h-24 rounded-full shrink-0 flex items-center justify-center text-2xl md:text-4xl text-slate-500 dark:text-slate-300 border-2 border-dashed border-slate-300 dark:border-slate-500 bg-white dark:bg-slate-800 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors motion-reduce:transition-none">
              +
            </div>
            <div className="text-left md:text-center flex-1 md:flex-none">
              <span className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-teal-800 dark:group-hover:text-teal-200">
                Tambah Profil
              </span>
            </div>
          </button>
        </div>
      </div>
    );
};
