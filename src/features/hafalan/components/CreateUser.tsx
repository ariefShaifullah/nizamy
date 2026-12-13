
import React, { useRef, useState } from 'react';
import type { HafalanSkillLevel } from '../../../types.ts';
import { audioService } from '../../../services/audio.service.ts';
import { FaArrowLeft, FaCheck, FaChevronDown, FaEye, FaEyeSlash } from 'react-icons/fa';

interface CreateUserProps {
    hasUsers: boolean;
    onBack: () => void;
    onCreate: (name: string, level: HafalanSkillLevel, target: number) => void;
}

const LOAD_OPTIONS: {
    value: HafalanSkillLevel;
    label: string;
    ayat: number;
    estimate: string;
}[] = [
    { value: 'beginner', label: 'Santai', ayat: 5, estimate: 'Perkiraan 5 sampai 10 menit' },
    { value: 'intermediate', label: 'Sedang', ayat: 10, estimate: 'Perkiraan 10 sampai 20 menit' },
    { value: 'advanced', label: 'Fokus', ayat: 20, estimate: 'Perkiraan 20 sampai 40 menit' },
];

export const CreateUser: React.FC<CreateUserProps> = ({ hasUsers, onBack, onCreate }) => {
    const [name, setName] = useState("");
    const [level, setLevel] = useState<HafalanSkillLevel>("beginner");
    const [target, setTarget] = useState(30);
    const [nameError, setNameError] = useState<string | null>(null);
    const [isPreviewRevealed, setIsPreviewRevealed] = useState(false);
    const nameInputRef = useRef<HTMLInputElement>(null);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) {
            setNameError("Nama panggilan wajib diisi. Nama ini hanya label profil lokal Anda.");
            nameInputRef.current?.focus();
            return;
        }
        setNameError(null);
        audioService.playSuccess();
        onCreate(name.trim(), level, target);
        setName("");
    };

    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-6 md:py-10 animate-fade-in-up">
        <div className="flex items-center mb-6 md:mb-8">
          {hasUsers && (
            <button
              type="button"
              aria-label="Kembali ke pilihan profil"
              onClick={() => {
                audioService.playClick();
                onBack();
              }}
              className="mr-4 shrink-0 text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-full icon-wrapper w-11 h-11 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              <FaArrowLeft aria-hidden="true" />
            </button>
          )}
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
              Buat Profil Baru
            </h1>
            <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 mt-1">
              Atur beban harian Anda, lalu mulai menghafal ayat demi ayat.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-start">
          <section
            aria-labelledby="preview-heading"
            className="bg-teal-50/70 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 rounded-2xl p-5 md:p-8"
          >
            <h2 id="preview-heading" className="text-lg md:text-xl font-bold text-slate-900 dark:text-white">
              Begini cara menghafalnya
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Ayat ditampilkan terblur lebih dulu supaya Anda menguji ingatan, bukan membaca.
              Ketuk tombol di bawah ayat untuk membuka teksnya.
            </p>

            <div className="mt-5 bg-white dark:bg-slate-900 border border-teal-100 dark:border-slate-700 rounded-xl px-5 py-6 shadow-sm">
              <p className="text-xs font-semibold text-teal-800 dark:text-teal-300 mb-3">
                Contoh: Surat Al-Ikhlas ayat 1 sampai 2, mode blur
              </p>
              <p
                dir="rtl"
                lang="ar"
                aria-hidden={!isPreviewRevealed}
                className={`font-arabic text-3xl md:text-4xl leading-[2.2] text-center text-slate-900 dark:text-amber-50 transition-[filter] duration-300 motion-reduce:transition-none ${
                  isPreviewRevealed ? "" : "blur-md select-none"
                }`}
              >
                قُلْ هُوَ ٱللَّهُ أَحَدٌ ۝١ ٱللَّهُ ٱلصَّمَدُ ۝٢
              </p>
              {!isPreviewRevealed && (
                <p className="sr-only">Teks ayat contoh sedang disembunyikan dengan blur.</p>
              )}
              <button
                type="button"
                aria-pressed={isPreviewRevealed}
                onClick={() => {
                  audioService.playClick();
                  setIsPreviewRevealed((prev) => !prev);
                }}
                className="mt-4 mx-auto flex min-h-11 items-center gap-2 rounded-xl border border-teal-700 dark:border-teal-500 px-4 py-2 text-sm font-bold text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-900/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                {isPreviewRevealed ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                {isPreviewRevealed ? "Sembunyikan lagi" : "Buka teks ayat"}
              </button>
            </div>

            <ol className="hidden sm:block mt-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              <li className="flex gap-3">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">1</span>
                <span><strong className="text-slate-900 dark:text-white">Hafalkan ayat baru</strong> sesuai target harian yang Anda pilih.</span>
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">2</span>
                <span><strong className="text-slate-900 dark:text-white">Nilai dengan jujur:</strong> Lancar atau Lupa, setelah mencoba mengingat dari teks terblur.</span>
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">3</span>
                <span><strong className="text-slate-900 dark:text-white">Murajaah terjadwal otomatis.</strong> Ayat yang lancar diulang besok, lalu jaraknya makin renggang: 1, 3, 7, 14, lalu 30 hari.</span>
              </li>
            </ol>

            <p className="mt-6 rounded-xl border border-teal-100 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60 px-4 py-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              Profil dan data hafalan Anda tersimpan lokal di browser ini. Tidak ada akun dan
              tidak ada kata sandi. Bila data browser ini dihapus, profil ikut hilang.
            </p>
          </section>

          <form
            onSubmit={handleCreate}
            noValidate
            className="bg-white dark:bg-slate-800 p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700"
          >
            <div className="space-y-6">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                  Nama Panggilan
                </label>
                <input
                  ref={nameInputRef}
                  id="profile-name"
                  type="text"
                  autoComplete="nickname"
                  aria-invalid={nameError ? true : undefined}
                  aria-describedby={nameError ? "profile-name-help profile-name-error" : "profile-name-help"}
                  className={`w-full min-h-11 border rounded-xl p-4 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white ${
                    nameError ? "border-red-500 dark:border-red-400" : "border-slate-300 dark:border-slate-600"
                  }`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError && e.target.value.trim()) setNameError(null);
                  }}
                  placeholder="Contoh: Abdullah"
                />
                <p id="profile-name-help" className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  Nama ini hanya label profil lokal di browser ini, supaya beberapa orang bisa
                  memakai perangkat yang sama tanpa data hafalannya tercampur. Ini bukan nama akun.
                </p>
                {nameError && (
                  <p id="profile-name-error" role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300 mt-2">
                    {nameError}
                  </p>
                )}
              </div>

              <fieldset>
                <legend className="block text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                  Beban Harian
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {LOAD_OPTIONS.map((option) => {
                    const isSelected = level === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          audioService.playClick();
                          setLevel(option.value);
                        }}
                        className={`min-h-11 p-4 rounded-xl border-2 flex flex-col items-center justify-center text-center transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800 ${
                          isSelected
                            ? "bg-teal-700 text-white border-teal-700"
                            : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:bg-teal-50 dark:hover:bg-slate-600"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 font-bold text-sm md:text-base">
                          {isSelected && <FaCheck aria-hidden="true" className="text-xs" />}
                          {option.label}
                          {isSelected && <span className="sr-only">(dipilih)</span>}
                        </span>
                        <span className="text-sm font-semibold mt-1">
                          {option.ayat} ayat per hari
                        </span>
                        <span className={`text-xs mt-1 leading-snug ${isSelected ? "text-teal-50" : "text-slate-600 dark:text-slate-300"}`}>
                          {option.estimate}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  Perkiraan waktu di atas untuk ayat pendek. Ayat yang panjang butuh waktu lebih
                  lama dan dihitung lebih berat dari satu ayat, jadi target harian Anda bisa
                  terpenuhi dengan ayat yang lebih sedikit.
                </p>
              </fieldset>

              <div>
                <label htmlFor="hafalan-focus" className="block text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                  Fokus Hafalan
                </label>
                <div className="relative">
                  <select
                    id="hafalan-focus"
                    aria-describedby="hafalan-focus-help"
                    className="w-full min-h-11 border border-slate-300 dark:border-slate-600 rounded-xl p-4 pr-10 focus:ring-2 focus:ring-teal-600 focus:border-teal-600 outline-none bg-white dark:bg-slate-900 text-slate-900 dark:text-white appearance-none font-medium"
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value))}
                  >
                    <option value={30}>Juz 30 (Juz Amma)</option>
                    <option value={29}>Juz 29 (Juz Tabarak)</option>
                    <option value={1}>Urut dari Awal (Khatam)</option>
                    <option value={114}>Bebas Pilih (Fleksibel)</option>
                  </select>
                  <div aria-hidden="true" className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none text-slate-600 dark:text-slate-300">
                    <span className="icon-wrapper w-5 h-5"><FaChevronDown /></span>
                  </div>
                </div>
                <p id="hafalan-focus-help" className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {target === 30 && "Surat-surat pendek (An-Naba sampai An-Nas). Cocok untuk pemula."}
                  {target === 29 && "Lanjutan setelah Juz Amma (Al-Mulk sampai Al-Mursalat)."}
                  {target === 1 && "Menghafal urut dari Al-Fatihah, Al-Baqarah, dan seterusnya."}
                  {target === 114 && "Pilih surat apa pun, misalnya Al-Kahfi atau Yasin, tanpa batasan urutan."}
                </p>
              </div>

              <div>
                <button
                  type="submit"
                  aria-describedby={!name.trim() ? "create-profile-hint" : undefined}
                  className="w-full min-h-11 bg-teal-700 text-white font-bold py-4 rounded-xl hover:bg-teal-800 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
                >
                  Mulai Menghafal
                </button>
                {!name.trim() && (
                  <p id="create-profile-hint" className="text-sm text-slate-600 dark:text-slate-300 mt-2 text-center">
                    Isi nama panggilan dulu untuk mulai.
                  </p>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>
    );
};
