import React, { useState, useEffect, useMemo } from "react";
import type { HafalanState, HafalanItem } from "../../../types.ts";
import { useSurahData, type SurahInfo } from "../../../hooks/useSurahData.ts";
import { audioService } from "../../../services/audio.service.ts";
import {
  validateNewItem,
  getItemWeight,
  getMaxAyatByLevel,
  getDailyLoad,
  createNewItem,
  getLastMemorizedAyah,
} from "../logic/hafalan.service.ts";
import { useToast } from "../../../components/ui/Toast.tsx";
import { useDebounce } from "../../../hooks/useDebounce.ts";
import {
  FaArrowLeft,
  FaChevronRight,
  FaSearch,
  FaCheck,
  FaExclamationTriangle,
} from "react-icons/fa";

// Local helper to filter surahs by target Juz (uses reactive data)
const filterSurahsByJuz = (surahs: SurahInfo[], targetJuz: number): SurahInfo[] => {
  if (targetJuz === 30) {
    return surahs.filter((s) => s.number >= 78 && s.number <= 114);
  }
  if (targetJuz === 29) {
    return surahs.filter((s) => s.number >= 67 && s.number <= 77);
  }
  return surahs;
};

interface AddItemProps {
  state: HafalanState;
  onBack: () => void;
  onAddItem: (item: HafalanItem) => string[]; // Returns badges
  onBadgeEarned: (badges: string[]) => void;
}

export const AddItem: React.FC<AddItemProps> = ({
  state,
  onBack,
  onAddItem,
  onBadgeEarned,
}) => {
  const { showToast } = useToast();
  const { surahs: allSurahs, isLoading: isSurahDataLoading } = useSurahData();

  const [selectedSurahNumber, setSelectedSurahNumber] = useState(1);
  const [newAyahStart, setNewAyahStart] = useState(1);
  const [newAyahEnd, setNewAyahEnd] = useState(5);

  const [inputError, setInputError] = useState<string | null>(null);
  const [quotaWarning, setQuotaWarning] = useState<string | null>(null);
  const [bypassQuota, setBypassQuota] = useState(false);
  const [isSuggestionMode, setIsSuggestionMode] = useState(false);

  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  const profile = state.profile!;
  const dailyLimit = getMaxAyatByLevel(profile.skillLevel);
  const dailyUsed = getDailyLoad(state.items);
  const dailyRemaining = Math.max(0, dailyLimit - dailyUsed);
  const pendingNewItems = state.items.filter((i) => i.stage === 0);
  const hasPending = pendingNewItems.length > 0;
  const isQuotaFull = dailyRemaining === 0;
  const isMaxLevel = profile.skillLevel === "advanced";

  const currentSelectionLoad = getItemWeight(
    selectedSurahNumber,
    newAyahStart,
    newAyahEnd
  );
  const selectedAyatCount = Math.max(0, newAyahEnd - newAyahStart + 1);
  const hasHeavyAyat = currentSelectionLoad > selectedAyatCount;
  const isSelectionOverQuota = currentSelectionLoad > dailyRemaining;
  const overQuotaBy = Math.max(0, currentSelectionLoad - dailyRemaining);

  // Use reactive surah data from hook
  const availableSurahs = useMemo(() => filterSurahsByJuz(allSurahs, profile.targetJuz), [allSurahs, profile.targetJuz]);
  const selectedSurahData = useMemo(() => allSurahs.find(s => s.number === selectedSurahNumber), [allSurahs, selectedSurahNumber]);

  const filteredSurahs = useMemo(() => {
    if (!debouncedSearchTerm) return availableSurahs;
    const lower = debouncedSearchTerm.toLowerCase();
    return availableSurahs.filter(s =>
      s.name.toLowerCase().includes(lower) ||
      s.number.toString().includes(lower)
    );
  }, [debouncedSearchTerm, availableSurahs]);

  // Pesan validasi dari service masih memakai register santai dan satuan
  // lama, jadi teks yang ditampilkan ke pengguna dipetakan ulang di sini:
  // register Anda dan satuan ayat.
  const toDisplayError = (message: string): string => {
    if (message.includes("udah masuk")) {
      return "Ayat ini sudah masuk daftar hafalan Anda. Pilih rentang ayat lain.";
    }
    if (selectedSurahData) {
      return `Nomor ayat belum tepat. Surat ${selectedSurahData.name} memiliki ${selectedSurahData.verses} ayat.`;
    }
    return "Nomor ayat belum tepat. Periksa kembali rentang ayat yang Anda pilih.";
  };

  const quotaWarningText = `Pilihan ini bebannya setara ${currentSelectionLoad} ayat, melebihi sisa kuota harian Anda (${dailyRemaining} ayat) sebesar ${overQuotaBy} ayat. Tetap menyimpan berarti melebihi target hari ini, dan murajaah Anda bisa menumpuk pada hari berikutnya.`;

  useEffect(() => {
    // Wait for surah data to load before initializing
    if (allSurahs.length === 0) return;

    setBypassQuota(false);

    const lastAddedItem = [...state.items].sort((a, b) => Number(b.id) - Number(a.id))[0];

    let suggestedSurahNo = 1;
    let suggestedStart = 1;
    let enableSuggestion = false;

    if (lastAddedItem) {
      const surahRef = allSurahs.find(s => s.number === lastAddedItem.surahNo);

      if (surahRef) {
        if (lastAddedItem.endAyah < surahRef.verses) {
          suggestedSurahNo = lastAddedItem.surahNo;
          suggestedStart = lastAddedItem.endAyah + 1;
          enableSuggestion = true;
        } else {
          if (profile.targetJuz === 114) {
            suggestedSurahNo = 1;
            suggestedStart = 1;
            enableSuggestion = false;
          } else {
            const nextSurahNum = lastAddedItem.surahNo === 114 ? 1 : lastAddedItem.surahNo + 1;
            const available = filterSurahsByJuz(allSurahs, profile.targetJuz);
            const isNextAvailable = available.find(s => s.number === nextSurahNum);

            if (isNextAvailable) {
              suggestedSurahNo = nextSurahNum;
              suggestedStart = 1;
              enableSuggestion = true;
            } else if (available.length > 0) {
              suggestedSurahNo = available[0].number;
              suggestedStart = 1;
              enableSuggestion = false;
            }
          }
        }
      } else {
        const available = filterSurahsByJuz(allSurahs, profile.targetJuz);
        if (available.length > 0) {
          suggestedSurahNo = available[0].number;
        }
        suggestedStart = 1;
        enableSuggestion = false;
      }
    } else {
      // NEW USER: No existing items, initialize based on profile target
      const available = filterSurahsByJuz(allSurahs, profile.targetJuz);
      if (available.length > 0) {
        suggestedSurahNo = available[0].number;
      }
      suggestedStart = 1;
      enableSuggestion = false;
    }

    // ALWAYS set state (moved outside if block)
    setSelectedSurahNumber(suggestedSurahNo);
    setNewAyahStart(suggestedStart);
    setIsSuggestionMode(enableSuggestion);

    const surahData = allSurahs.find(s => s.number === suggestedSurahNo);
    if (surahData) {
      const limit = getMaxAyatByLevel(profile.skillLevel);
      const used = getDailyLoad(state.items);
      const remaining = Math.max(0, limit - used);
      const suggestedCount = remaining > 0 ? remaining : 3;
      const suggestedEnd = Math.min(suggestedStart + suggestedCount - 1, surahData.verses);
      setNewAyahEnd(suggestedEnd);
    }
  }, [allSurahs, profile.targetJuz]);

  useEffect(() => {
    setQuotaWarning(null);
    const surah = allSurahs.find((s) => s.number === selectedSurahNumber);
    if (!surah) return;

    const validation = validateNewItem(
      state.items,
      selectedSurahNumber,
      newAyahStart,
      newAyahEnd,
      surah.verses,
      profile.skillLevel
    );

    if (validation.status === "error") {
      setInputError(validation.message);
    } else {
      setInputError(null);
    }
  }, [newAyahStart, newAyahEnd, selectedSurahNumber, state.items, profile]);

  const handleAddItem = (force: boolean = false) => {
    if (inputError) return;
    const surah = allSurahs.find((s) => s.number === selectedSurahNumber);
    if (!surah) return;

    const validation = validateNewItem(
      state.items,
      selectedSurahNumber,
      newAyahStart,
      newAyahEnd,
      surah.verses,
      profile.skillLevel
    );

    if (validation.status === "error") {
      audioService.playFail();
      showToast(toDisplayError(validation.message), 'error');
      return;
    }

    if (validation.status === "warning" && !force) {
      audioService.playFail();
      setQuotaWarning(quotaWarningText);
      return;
    }

    const badges = onAddItem(
      createNewItem(surah.name, surah.number, newAyahStart, newAyahEnd)
    );

    if (badges && badges.length > 0) {
      onBadgeEarned(badges);
    } else {
      audioService.playSuccess();
    }

    showToast("Hafalan baru Anda tersimpan.", "success");
  };

  const handleSelectSurah = (surahNum: number) => {
    setSelectedSurahNumber(surahNum);
    setIsSuggestionMode(false);
    setIsSelectorOpen(false);
    setSearchTerm("");

    const lastAyah = getLastMemorizedAyah(state.items, surahNum);
    const nextStart = lastAyah + 1;
    const surahRef = allSurahs.find(s => s.number === surahNum);

    if (surahRef) {
      if (nextStart <= surahRef.verses) {
        setNewAyahStart(nextStart);
        const limit = getMaxAyatByLevel(profile.skillLevel);
        const remaining = Math.max(0, limit - dailyUsed);
        const count = remaining > 0 ? remaining : 3;
        setNewAyahEnd(Math.min(nextStart + count - 1, surahRef.verses));
      } else {
        setNewAyahStart(1);
        setNewAyahEnd(3);
      }
    }
  };

  const displayInputError = inputError ? toDisplayError(inputError) : null;

  const focusLabel =
    profile.targetJuz === 30
      ? "Juz 30"
      : profile.targetJuz === 29
        ? "Juz 29"
        : profile.targetJuz === 1
          ? "urut dari awal"
          : "bebas pilih";
  const isFocusRestricted = profile.targetJuz === 29 || profile.targetJuz === 30;

  // Escape menutup sheet Pilih Surat, sama seperti tombol kembali.
  useEffect(() => {
    if (!isSelectorOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsSelectorOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSelectorOpen]);

  return (
    <>
      <div className="max-w-lg lg:max-w-3xl mx-auto bg-white dark:bg-slate-800 p-4 sm:p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 animate-fade-in-up mt-4 relative z-10">
        <div className="flex justify-between items-start gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Tambah Hafalan</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Mode:{" "}
              <span className="font-bold text-teal-800 dark:text-teal-300">
                {profile.skillLevel === "beginner"
                  ? "Santai"
                  : profile.skillLevel === "intermediate"
                    ? "Sedang"
                    : "Fokus"}
              </span>
              <span aria-hidden="true" className="mx-1">•</span>
              Target: {dailyLimit} ayat per hari
            </p>
          </div>
          <button
            type="button"
            aria-label="Kembali ke dashboard"
            onClick={() => {
              audioService.playClick();
              onBack();
            }}
            className="shrink-0 bg-slate-100 dark:bg-slate-700 rounded-full text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 icon-wrapper w-11 h-11 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
          >
            <FaArrowLeft aria-hidden="true" />
          </button>
        </div>

        {hasPending ? (
          <div className="py-6 px-4 bg-amber-50 dark:bg-amber-900/30 rounded-xl border border-amber-300 dark:border-amber-700">
            <h2 className="flex items-center gap-2 text-lg font-bold text-amber-900 dark:text-amber-100 mb-2">
              <FaExclamationTriangle aria-hidden="true" className="shrink-0" />
              Murajaah Anda belum selesai
            </h2>
            <p className="text-amber-900 dark:text-amber-100 text-sm mb-6 leading-relaxed">
              Masih ada {pendingNewItems.length} hafalan baru yang belum Anda murajaah.
              Selesaikan dulu supaya hafalan Anda makin kuat sebelum menambah yang baru.
            </p>
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                onBack();
              }}
              className="w-full min-h-11 bg-teal-700 text-white font-bold py-3.5 rounded-xl hover:bg-teal-800 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
            >
              Ke Jadwal Murajaah
            </button>
          </div>
        ) : isQuotaFull && !quotaWarning && !bypassQuota ? (
          <div className="py-6 px-4 bg-amber-50 dark:bg-amber-900/30 rounded-xl border border-amber-300 dark:border-amber-700">
            <h2 className="flex items-center gap-2 text-lg font-bold text-amber-900 dark:text-amber-100 mb-2">
              <FaExclamationTriangle aria-hidden="true" className="shrink-0" />
              Kuota harian Anda sudah penuh
            </h2>
            <p className="text-amber-900 dark:text-amber-100 text-sm mb-6 leading-relaxed">
              {isMaxLevel
                ? `Anda sudah mencapai batas rekomendasi ${dailyLimit} ayat hari ini. Beristirahatlah dulu supaya hafalan hari ini melekat dengan baik.`
                : `Anda sudah mencapai target ${dailyLimit} ayat hari ini. Menambah lagi berarti melebihi target dan bisa membuat murajaah Anda menumpuk.`}
            </p>

            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                onBack();
              }}
              className="w-full min-h-11 bg-teal-700 text-white font-bold py-3.5 rounded-xl hover:bg-teal-800 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
            >
              Kembali ke Dashboard
            </button>

            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                setBypassQuota(true);
              }}
              className="mt-3 w-full min-h-11 rounded-xl border border-amber-700 dark:border-amber-500 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-bold text-amber-900 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
            >
              Tetap Lanjut Melebihi Target
            </button>
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-8 lg:items-start">
          <div className="space-y-5 min-w-0">
            {!hasPending && (
              <p
                role="status"
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-2.5 text-sm font-semibold leading-relaxed ${
                  isSelectionOverQuota
                    ? "bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100"
                    : "bg-teal-50 dark:bg-teal-900/30 border-teal-200 dark:border-teal-700 text-teal-900 dark:text-teal-100"
                }`}
              >
                <span>Sisa kuota hari ini: {dailyRemaining} ayat.</span>
                <span className="inline-flex items-center gap-1.5">
                  {isSelectionOverQuota ? (
                    <FaExclamationTriangle aria-hidden="true" />
                  ) : (
                    <FaCheck aria-hidden="true" />
                  )}
                  Pilihan ini {currentSelectionLoad} ayat,{" "}
                  {isSelectionOverQuota ? "melebihi sisa kuota." : "dalam target."}
                </span>
              </p>
            )}

            {hasHeavyAyat && (
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                Pilihan Anda {selectedAyatCount} ayat, tetapi ayatnya panjang sehingga
                bebannya dihitung setara {currentSelectionLoad} ayat.
              </p>
            )}

            {isSelectionOverQuota && !quotaWarning && !displayInputError && (
              <div
                role="status"
                className="flex items-start gap-2 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 text-sm p-4 rounded-xl leading-relaxed"
              >
                <FaExclamationTriangle aria-hidden="true" className="mt-0.5 shrink-0" />
                <p>
                  Perhatian: pilihan ini melebihi sisa kuota harian Anda sebesar {overQuotaBy} ayat.
                  Anda tetap bisa menyimpannya, tetapi murajaah Anda bisa menumpuk.
                </p>
              </div>
            )}

            {isSuggestionMode && (
              <div className="bg-teal-50 dark:bg-teal-900/30 border border-teal-200 dark:border-teal-700 p-4 rounded-xl text-teal-900 dark:text-teal-100">
                <h2 className="font-bold text-sm">
                  {profile.targetJuz === 1 ? "Lanjut Rutin (Urut)" : "Lanjut Hafalan Terakhir"}
                </h2>
                <p className="text-sm mt-1 leading-relaxed">
                  Otomatis lanjut dari ayat terakhir Anda, supaya hafalan tetap bersambung.
                </p>
              </div>
            )}

            <div>
              <span className="block text-sm font-bold mb-2 text-slate-800 dark:text-slate-100">
                Pilih Surat
              </span>
              <button
                type="button"
                aria-label={selectedSurahData ? `Pilih surat, saat ini ${selectedSurahData.name}` : "Pilih surat"}
                aria-haspopup="dialog"
                onClick={() => {
                  audioService.playClick();
                  setIsSelectorOpen(true);
                }}
                className="w-full min-h-11 flex justify-between items-center border border-slate-300 dark:border-slate-600 rounded-xl p-4 bg-slate-50 dark:bg-slate-900 font-medium text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 hover:border-teal-600 transition-colors motion-reduce:transition-none text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
              >
                <span className="flex items-center min-w-0">
                  <span aria-hidden="true" className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 flex items-center justify-center text-xs font-bold mr-3 group-hover:bg-teal-700 group-hover:text-white transition-colors motion-reduce:transition-none">
                    {selectedSurahData?.number}
                  </span>
                  <span className="text-lg break-words">
                    {selectedSurahData?.name ?? (isSurahDataLoading ? "Memuat daftar surat..." : "Pilih surat")}
                  </span>
                </span>
                <span aria-hidden="true" className="icon-wrapper w-5 h-5 text-slate-600 dark:text-slate-300"><FaChevronRight /></span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="ayah-start" className="block text-sm font-bold mb-2 text-slate-800 dark:text-slate-100">
                  Dari Ayat
                </label>
                <input
                  id="ayah-start"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={selectedSurahData?.verses}
                  aria-invalid={displayInputError ? true : undefined}
                  aria-describedby={displayInputError ? "add-item-error" : undefined}
                  className={`w-full min-h-11 border rounded-xl p-4 font-bold text-center outline-none focus:ring-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-white ${displayInputError
                    ? "border-red-500 dark:border-red-400 focus:ring-red-500"
                    : "border-slate-300 dark:border-slate-600 focus:border-teal-600 focus:ring-teal-600"
                    }`}
                  value={newAyahStart}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (selectedSurahData) {
                      const clampedVal = Math.max(1, Math.min(val, selectedSurahData.verses));
                      setNewAyahStart(clampedVal);
                      if (newAyahEnd < clampedVal) {
                        setNewAyahEnd(clampedVal);
                      }
                    } else {
                      setNewAyahStart(val);
                    }
                    setIsSuggestionMode(false);
                  }}
                />
              </div>
              <div>
                <label htmlFor="ayah-end" className="block text-sm font-bold mb-2 text-slate-800 dark:text-slate-100">
                  Sampai Ayat
                </label>
                <input
                  id="ayah-end"
                  type="number"
                  inputMode="numeric"
                  min={newAyahStart}
                  max={selectedSurahData?.verses}
                  aria-invalid={displayInputError ? true : undefined}
                  aria-describedby={displayInputError ? "add-item-error" : undefined}
                  className={`w-full min-h-11 border rounded-xl p-4 font-bold text-center outline-none focus:ring-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-white ${displayInputError
                    ? "border-red-500 dark:border-red-400 focus:ring-red-500"
                    : "border-slate-300 dark:border-slate-600 focus:border-teal-600 focus:ring-teal-600"
                    }`}
                  value={newAyahEnd}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (selectedSurahData) {
                      const clampedVal = Math.max(newAyahStart, Math.min(val, selectedSurahData.verses));
                      setNewAyahEnd(clampedVal);
                    } else {
                      setNewAyahEnd(val);
                    }
                    setIsSuggestionMode(false);
                  }}
                />
              </div>
            </div>

            {displayInputError && (
              <div id="add-item-error" role="alert" className="flex items-start gap-2 bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-900 dark:text-red-100 text-sm font-semibold p-3 rounded-xl leading-relaxed">
                <FaExclamationTriangle aria-hidden="true" className="mt-0.5 shrink-0" />
                <p>{displayInputError}</p>
              </div>
            )}

            {quotaWarning && (
              <div role="alert" className="bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-100 text-sm p-4 rounded-xl space-y-3">
                <h2 className="flex items-center gap-2 font-bold">
                  <FaExclamationTriangle aria-hidden="true" className="shrink-0" />
                  Melebihi target harian Anda
                </h2>
                <p className="leading-relaxed">{quotaWarning}</p>
                <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setQuotaWarning(null)}
                    className="min-h-11 px-5 py-2 bg-white dark:bg-slate-800 border border-amber-700 dark:border-amber-500 text-amber-900 dark:text-amber-100 rounded-lg text-sm font-bold hover:bg-amber-100 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
                  >
                    Batal, Kurangi Ayat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddItem(true)}
                    className="min-h-11 px-5 py-2 bg-amber-700 text-white rounded-lg text-sm font-bold hover:bg-amber-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
                  >
                    Tetap Simpan
                  </button>
                </div>
              </div>
            )}

            {!quotaWarning && (
              <button
                type="button"
                onClick={() => handleAddItem(false)}
                disabled={
                  !!inputError ||
                  (isQuotaFull && dailyRemaining === 0 && !bypassQuota)
                }
                aria-describedby={displayInputError ? "add-item-error" : undefined}
                className="w-full min-h-11 py-4 bg-teal-700 text-white rounded-xl font-bold hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800 mt-4"
              >
                {isSuggestionMode ? 'Simpan Lanjutan Hafalan' : 'Simpan Hafalan'}
              </button>
            )}
          </div>

          <aside
            aria-label="Ringkasan surat terpilih"
            className="hidden lg:block rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-4"
          >
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Surat terpilih
            </h2>
            {selectedSurahData ? (
              <dl className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                <div>
                  <dt className="sr-only">Nama surat</dt>
                  <dd className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedSurahData.number}. {selectedSurahData.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Jumlah ayat</dt>
                  <dd className="font-semibold">{selectedSurahData.verses} ayat</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Rentang Anda</dt>
                  <dd className="font-semibold">
                    Ayat {newAyahStart} sampai {newAyahEnd}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Beban pilihan</dt>
                  <dd className="font-semibold">{currentSelectionLoad} ayat</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Fokus Profil</dt>
                  <dd className="font-semibold">{focusLabel}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
                {isSurahDataLoading ? "Memuat daftar surat..." : "Belum ada surat terpilih."}
              </p>
            )}
          </aside>
          </div>
        )}
      </div>

      {isSelectorOpen && (
        <div
          className="fixed inset-0 z-modal bg-slate-900/50 flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsSelectorOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="surah-selector-title"
            className={`bg-white dark:bg-slate-800 w-full md:max-w-md ${
              filteredSurahs.length === 0 ? "max-h-[85vh]" : "h-[85vh] md:h-[600px]"
            } rounded-t-2xl md:rounded-2xl flex flex-col shadow-xl overflow-hidden animate-fade-in-up border border-slate-200 dark:border-slate-700`}
          >

            <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 z-sticky flex items-center justify-between">
              <h2 id="surah-selector-title" className="font-bold text-lg text-slate-900 dark:text-white ml-2">Pilih Surat</h2>
              <button
                type="button"
                aria-label="Tutup pilihan surat"
                onClick={() => setIsSelectorOpen(false)}
                className="bg-slate-100 dark:bg-slate-700 rounded-full text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 icon-wrapper w-11 h-11 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
              >
                <FaArrowLeft aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 pb-2 bg-white dark:bg-slate-800">
              <label htmlFor="surah-search" className="sr-only">
                Cari surat berdasarkan nama atau nomor
              </label>
              <div className="relative">
                <span aria-hidden="true" className="absolute left-3 top-3.5 text-slate-600 dark:text-slate-300 icon-wrapper w-5 h-5">
                  <FaSearch />
                </span>
                <input
                  id="surah-search"
                  type="search"
                  placeholder="Cari nama atau nomor surat"
                  className="w-full min-h-11 pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-teal-600 focus:border-teal-600 outline-none text-slate-900 dark:text-white"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoFocus
                />
              </div>
              {isFocusRestricted && (
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  Fokus Profil Anda {focusLabel}. Surat di luar fokus tidak
                  ditampilkan. Fokus dapat diganti di Pengaturan Profil.
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 custom-scrollbar bg-white dark:bg-slate-800">
              {filteredSurahs.length === 0 ? (
                <div className="px-4 py-6 text-center">
                  <p role="status" className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                    {isFocusRestricted
                      ? `"${searchTerm}" tidak ada di fokus ${focusLabel} Anda. Surat di luar fokus tidak ditampilkan di sini.`
                      : `"${searchTerm}" tidak ditemukan. Coba nama atau nomor surat lain.`}
                  </p>
                  {isFocusRestricted && (
                    <p className="mt-1 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      Untuk memilih surat lain, ganti Fokus Hafalan di
                      Pengaturan Profil, atau cari surat di {focusLabel}.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setSearchTerm("")}
                    className="mt-4 min-h-11 px-5 py-2 rounded-xl border border-teal-700 text-teal-800 dark:text-teal-200 text-sm font-bold hover:bg-teal-50 dark:hover:bg-teal-950/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
                  >
                    Hapus pencarian
                  </button>
                </div>
              ) : (
                filteredSurahs.map((s) => {
                  const isSelected = selectedSurahNumber === s.number;
                  return (
                    <button
                      key={s.number}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`Pilih surat ${s.name}, ${s.verses} ayat${isSelected ? ", sedang dipilih" : ""}`}
                      onClick={() => handleSelectSurah(s.number)}
                      className={`w-full min-h-11 flex items-center p-3 rounded-xl mb-1 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800 ${isSelected
                        ? "bg-teal-50 dark:bg-teal-900/30 border border-teal-300 dark:border-teal-700"
                        : "hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent"
                        }`}
                    >
                      <span aria-hidden="true" className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold mr-4 shrink-0 ${isSelected
                        ? "bg-teal-700 text-white"
                        : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200"
                        }`}>
                        {s.number}
                      </span>
                      <span className="flex-1 min-w-0 text-left">
                        <span className={`block font-bold text-base ${isSelected ? "text-teal-900 dark:text-teal-100" : "text-slate-900 dark:text-white"}`}>
                          {s.name}
                        </span>
                        <span className="block text-sm text-slate-700 dark:text-slate-200">
                          {s.verses} ayat
                        </span>
                      </span>
                      {isSelected && (
                        <span className="flex items-center gap-1.5 text-sm font-bold text-teal-800 dark:text-teal-200">
                          <FaCheck aria-hidden="true" className="icon-wrapper w-4 h-4" />
                          Dipilih
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
