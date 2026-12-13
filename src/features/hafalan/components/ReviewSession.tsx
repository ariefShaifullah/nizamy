import React, { useCallback, useEffect, useRef, useState } from "react";
import type { HafalanItem, HafalanProfile } from "../../../types.ts";
import { audioService } from "../../../services/audio.service.ts";
import { fetchQuranVerses } from "../logic/hafalan.service.ts";
import { QuranPlayer } from "./QuranPlayer.tsx";
import { useWakeLock } from "../../../hooks/useWakeLock.ts";
import { FaHandPaper, FaTimes } from "react-icons/fa";

type HideTextMode = "full" | "blur" | "first-letter" | "hidden";
type AyahResult = "success" | "fail";

interface Verse {
  text: string;
  number: number;
  translation?: string;
  transliteration?: string;
}

interface ReviewSessionProps {
  item: HafalanItem;
  isPractice: boolean;
  onExit: () => void;
  onCompletePractice: () => void;
  onSubmitReview: (
    result: "success" | "fail",
    detail?: {
      ayahResults?: Record<number, "success" | "fail">;
      revealedAyahs?: number[];
    },
  ) => void;
  profile?: HafalanProfile | null;
  remainingQuota?: number;
  onUpdateProfileFields?: (fields: Partial<HafalanProfile>) => void;
  initialAyah?: number;
  onAyahChange?: (ayah: number) => void;
}

const HIDE_MODE_OPTIONS: { value: HideTextMode; label: string }[] = [
  { value: "full", label: "Teks penuh" },
  { value: "blur", label: "Blur" },
  { value: "first-letter", label: "Huruf pertama" },
  { value: "hidden", label: "Sembunyi total" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-teal-300 dark:focus-visible:ring-offset-slate-900";

const isHideTextMode = (value: unknown): value is HideTextMode =>
  value === "full" || value === "blur" || value === "first-letter" || value === "hidden";

// Keep the first letter of each Arabic word, including its harakat marks.
const firstLettersOnly = (text: string): string =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const match = word.match(/^\p{L}\p{M}*/u);
      return match ? `${match[0]}…` : "…";
    })
    .join(" ");

export const ReviewSession: React.FC<ReviewSessionProps> = ({
  item,
  isPractice,
  onExit,
  onCompletePractice,
  onSubmitReview,
  profile,
  remainingQuota,
  onUpdateProfileFields,
  initialAyah,
  onAyahChange,
}) => {
  const [quranText, setQuranText] = useState<Verse[]>([]);
  const [isLoadingText, setIsLoadingText] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeAudioAyah, setActiveAudioAyah] = useState<number>(0);
  const [currentAyah, setCurrentAyah] = useState<number>(() =>
    initialAyah && initialAyah >= item.startAyah && initialAyah <= item.endAyah
      ? initialAyah
      : item.startAyah,
  );

  // Keep the saved session position current so a reload returns to the
  // same ayah, not just the same chunk.
  useEffect(() => {
    onAyahChange?.(currentAyah);
  }, [currentAyah, onAyahChange]);
  const [showPlayer, setShowPlayer] = useState(isPractice);
  const [manualJumpAyah, setManualJumpAyah] = useState<number | null>(null);

  const [hideTextMode, setHideTextMode] = useState<HideTextMode>(() =>
    isPractice
      ? "full"
      : isHideTextMode(profile?.hideTextMode)
        ? profile.hideTextMode
        : "blur",
  );
  const [showTranslation, setShowTranslation] = useState<boolean>(
    () => profile?.showTranslation ?? false,
  );
  const [showTransliteration, setShowTransliteration] = useState<boolean>(
    () => profile?.showTransliteration ?? false,
  );
  const [revealedDisplay, setRevealedDisplay] = useState<Set<number>>(new Set());
  const [revealedRecord, setRevealedRecord] = useState<Set<number>>(new Set());
  const [ayahResults, setAyahResults] = useState<Record<number, AyahResult>>({});

  const prefsHydratedRef = useRef(Boolean(profile));
  const pendingFullRevealRef = useRef(false);
  const { requestLock, releaseLock } = useWakeLock();

  const totalAyahs = item.endAyah - item.startAyah + 1;
  const displayAyah =
    activeAudioAyah >= item.startAyah && activeAudioAyah <= item.endAyah
      ? activeAudioAyah
      : currentAyah;
  const position = Math.min(
    Math.max(displayAyah - item.startAyah + 1, 1),
    totalAyahs,
  );

  // If the Profil arrives after mount, adopt its saved preferences once.
  useEffect(() => {
    if (!profile || prefsHydratedRef.current) return;
    prefsHydratedRef.current = true;
    if (!isPractice && isHideTextMode(profile.hideTextMode)) {
      setHideTextMode(profile.hideTextMode);
    }
    setShowTranslation(profile.showTranslation ?? false);
    setShowTransliteration(profile.showTransliteration ?? false);
  }, [profile, isPractice]);

  // A new potongan starts clean. Preferences stay as the Profil saved them.
  const prevItemIdRef = useRef(item.id);
  useEffect(() => {
    if (prevItemIdRef.current === item.id) return;
    prevItemIdRef.current = item.id;
    setRevealedDisplay(new Set());
    setRevealedRecord(new Set());
    setAyahResults({});
    setCurrentAyah(item.startAyah);
    setActiveAudioAyah(0);
    setShowPlayer(isPractice);
    if (isPractice) setHideTextMode("full");
    window.scrollTo({ top: 0 });
  }, [item.id, item.startAyah, isPractice]);

  const loadVerses = useCallback(() => {
    setIsLoadingText(true);
    setError(null);
    fetchQuranVerses(item.surahNo, item.startAyah, item.endAyah)
      .then((data) => {
        if (data.length === 0) {
          setError("Ayat belum berhasil dimuat. Periksa koneksi internet Anda, lalu coba lagi.");
        } else {
          setQuranText(data);
        }
        setIsLoadingText(false);
      })
      .catch(() => {
        setError("Terjadi kesalahan saat menghubungi server. Periksa koneksi internet Anda, lalu coba lagi.");
        setIsLoadingText(false);
      });
  }, [item.surahNo, item.startAyah, item.endAyah]);

  useEffect(() => {
    loadVerses();
  }, [loadVerses]);

  useEffect(() => {
    if (!pendingFullRevealRef.current || quranText.length === 0) return;
    pendingFullRevealRef.current = false;
    setRevealedRecord((prev) => {
      const next = new Set(prev);
      quranText.forEach((verse) => next.add(verse.number));
      return next;
    });
  }, [quranText]);

  // Entering a session always starts at the top of the page, so the session
  // bar can never begin hidden under the fixed main header. The page itself
  // scrolls; body overflow is not locked, so nothing can trap the user.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    requestLock();
    return () => {
      releaseLock();
    };
  }, [requestLock, releaseLock]);

  // Escape is a backup exit that works from anywhere in the session.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target as HTMLElement | null;
      if (target && ["SELECT", "INPUT", "TEXTAREA"].includes(target.tagName)) return;
      onExit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onExit]);

  useEffect(() => {
    if (activeAudioAyah > 0) {
      setCurrentAyah(activeAudioAyah);
      const element = document.getElementById(`ayah-${activeAudioAyah}`);
      if (element) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        element.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "center",
        });
      }
    }
  }, [activeAudioAyah]);

  const triggerJump = (ayahNumber: number) => {
    setCurrentAyah(ayahNumber);
    setManualJumpAyah(ayahNumber);
    setTimeout(() => setManualJumpAyah(null), 500);
  };

  const handlePlayAyah = (ayahNumber: number) => {
    if (!showPlayer) setShowPlayer(true);
    triggerJump(ayahNumber);
  };

  const revealAyah = (ayahNumber: number) => {
    setCurrentAyah(ayahNumber);
    setRevealedDisplay((prev) => new Set(prev).add(ayahNumber));
    if (!isPractice) {
      setRevealedRecord((prev) => new Set(prev).add(ayahNumber));
    }
  };

  const hideAyahAgain = (ayahNumber: number) => {
    setRevealedDisplay((prev) => {
      const next = new Set(prev);
      next.delete(ayahNumber);
      return next;
    });
  };

  const handleHideModeChange = (mode: HideTextMode) => {
    // Switching to full text in Mode Hafalan opens every ayat at once, so
    // the record says so honestly instead of pretending nothing was seen.
    if (mode === "full" && hideTextMode !== "full" && !isPractice) {
      if (quranText.length === 0) pendingFullRevealRef.current = true;
      setRevealedRecord((prev) => {
        const next = new Set(prev);
        quranText.forEach((verse) => next.add(verse.number));
        return next;
      });
    }
    setHideTextMode(mode);
    setRevealedDisplay(new Set());
    onUpdateProfileFields?.({ hideTextMode: mode });
  };

  const handleToggleTranslation = () => {
    const next = !showTranslation;
    setShowTranslation(next);
    onUpdateProfileFields?.({ showTranslation: next });
  };

  const handleToggleTransliteration = () => {
    const next = !showTransliteration;
    setShowTransliteration(next);
    onUpdateProfileFields?.({ showTransliteration: next });
  };

  const handleRateAyah = (ayahNumber: number, result: AyahResult) => {
    setCurrentAyah(ayahNumber);
    setAyahResults((prev) =>
      prev[ayahNumber] === result
        ? (() => {
            const next = { ...prev };
            delete next[ayahNumber];
            return next;
          })()
        : { ...prev, [ayahNumber]: result },
    );
  };

  const ratedValues = Object.values(ayahResults);
  const successCount = ratedValues.filter((value) => value === "success").length;
  const failCount = ratedValues.filter((value) => value === "fail").length;
  const majorityResult: AyahResult | null =
    successCount === failCount ? null : successCount > failCount ? "success" : "fail";

  const submitReview = (result: AyahResult) => {
    const detail: {
      ayahResults?: Record<number, AyahResult>;
      revealedAyahs?: number[];
    } = {};
    if (ratedValues.length > 0) detail.ayahResults = { ...ayahResults };
    if (revealedRecord.size > 0) {
      detail.revealedAyahs = [...revealedRecord].sort((a, b) => a - b);
    }
    onSubmitReview(result, Object.keys(detail).length > 0 ? detail : undefined);
  };

  const hasTranslation = quranText.some((verse) => Boolean(verse.translation));
  const hasTransliteration = quranText.some((verse) => Boolean(verse.transliteration));
  const dataReady = !isLoadingText && !error && quranText.length > 0;

  const exitButton = (label: string, ariaLabel = "Keluar dari sesi hafalan") => (
    <button
      type="button"
      onClick={() => {
        audioService.playClick();
        onExit();
      }}
      aria-label={ariaLabel}
      className={`min-h-11 px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 text-sm font-semibold ${focusRing}`}
    >
      {label}
      <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
        <FaTimes />
      </span>
    </button>
  );

  return (
    <section
      aria-label={isPractice ? "Sesi latihan hafalan" : "Sesi hafalan"}
      className="animate-fade-in mx-auto w-full max-w-[800px]"
    >
      {/*
        Session bar. The main header is fixed and about 57px tall on mobile,
        65px on desktop, plus the safe area. This bar sticks just below it,
        so Keluar, the mode label, and Bantu Saya stay visible and clickable
        at every scroll position and screen width, and focus outlines inside
        the bar are never covered by the header.
      */}
      <div className="sticky top-[calc(57px+env(safe-area-inset-top)+0.5rem)] md:top-[calc(65px+env(safe-area-inset-top)+0.5rem)] z-30 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 md:px-5">
          <span
            className={`inline-flex min-h-11 items-center px-3 rounded-lg text-sm font-bold ${
              isPractice
                ? "bg-teal-100 dark:bg-teal-900/40 text-teal-900 dark:text-teal-200"
                : "bg-teal-700 text-white"
            }`}
          >
            {isPractice ? "Mode Latihan" : "Mode Hafalan"}
          </span>

          <button
            type="button"
            aria-pressed={showPlayer}
            onClick={() => {
              audioService.playClick();
              setShowPlayer((prev) => !prev);
            }}
            className={`min-h-11 px-3 rounded-lg border flex items-center gap-1.5 text-sm font-semibold ${
              showPlayer
                ? "bg-amber-200 dark:bg-amber-900/50 border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-100"
                : "bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-900/50"
            } ${focusRing}`}
          >
            <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
              <FaHandPaper />
            </span>
            {showPlayer ? "Tutup Bantuan" : "Bantu Saya"}
          </button>

          <div className="ml-auto">{exitButton("Keluar")}</div>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 pb-3 md:px-5">
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white">
            {item.surahName}
          </h1>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Ayat {item.startAyah} sampai {item.endAyah}
          </p>
          <p className="text-sm font-semibold text-teal-800 dark:text-teal-300" role="status">
            Ayat {position} dari {totalAyahs}
          </p>
          {remainingQuota !== undefined && (
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {remainingQuota > 0
                ? `Sisa target hari ini: ${remainingQuota} ayat`
                : "Target ayat hari ini sudah tercapai."}
            </p>
          )}
        </div>

        {showPlayer && dataReady && (
          <div className="border-t border-slate-200 dark:border-slate-700 rounded-b-xl overflow-hidden">
            <QuranPlayer
              surahNo={item.surahNo}
              startAyah={item.startAyah}
              endAyah={item.endAyah}
              onHighlight={setActiveAudioAyah}
              autoPlay={isPractice}
              jumpToAyah={manualJumpAyah}
              audioSpeed={profile?.audioSpeed}
              onSpeedChange={(speed) => onUpdateProfileFields?.({ audioSpeed: speed })}
              onClose={() => setShowPlayer(false)}
            />
          </div>
        )}
      </div>

      {/* Display controls */}
      <div className="mt-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-4">
        <span id="hide-text-mode-label" className="block text-sm font-bold text-slate-800 dark:text-slate-100">
          Tampilan teks ayat
        </span>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-labelledby="hide-text-mode-label">
          {HIDE_MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={hideTextMode === option.value}
              onClick={() => handleHideModeChange(option.value)}
              className={`min-h-11 px-3 rounded-lg border text-sm font-semibold ${
                hideTextMode === option.value
                  ? "bg-teal-700 border-teal-700 text-white"
                  : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              } ${focusRing}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          {hideTextMode === "blur" &&
            "Ketuk satu ayat untuk membuka teksnya. Ayat yang Anda buka ditandai Dibuka, tanpa mengurangi nilai Anda."}
          {hideTextMode === "first-letter" &&
            "Hanya huruf pertama tiap kata yang tampil. Ketuk Buka ayat bila Anda perlu melihat teks penuhnya."}
          {hideTextMode === "hidden" &&
            "Teks ayat disembunyikan sepenuhnya. Ketuk Buka ayat bila Anda perlu melihatnya."}
          {hideTextMode === "full" &&
            "Teks ayat tampil penuh. Pilihan tampilan ini tersimpan untuk Profil Anda."}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={showTranslation}
            onClick={handleToggleTranslation}
            className={`min-h-11 px-3 rounded-lg border text-sm font-semibold ${
              showTranslation
                ? "bg-teal-700 border-teal-700 text-white"
                : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            } ${focusRing}`}
          >
            Terjemahan Indonesia: {showTranslation ? "Tampil" : "Sembunyi"}
          </button>
          <button
            type="button"
            aria-pressed={showTransliteration}
            onClick={handleToggleTransliteration}
            className={`min-h-11 px-3 rounded-lg border text-sm font-semibold ${
              showTransliteration
                ? "bg-teal-700 border-teal-700 text-white"
                : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            } ${focusRing}`}
          >
            Transliterasi: {showTransliteration ? "Tampil" : "Sembunyi"}
          </button>
        </div>

        {dataReady && showTranslation && !hasTranslation && (
          <p className="mt-3 text-sm font-medium text-amber-900 dark:text-amber-200" role="status">
            Terjemahan Indonesia belum tersedia dari sumber data untuk potongan ini.
          </p>
        )}
        {dataReady && showTransliteration && !hasTransliteration && (
          <p className="mt-3 text-sm font-medium text-amber-900 dark:text-amber-200" role="status">
            Transliterasi belum tersedia dari sumber data untuk potongan ini.
          </p>
        )}
      </div>

      {/* Ayah list. The page scrolls, there is no inner scroll trap. */}
      <div className="mt-4">
        {isLoadingText ? (
          <div className="flex flex-col items-center py-16" role="status">
            <div className="animate-spin motion-reduce:animate-none rounded-full h-10 w-10 border-4 border-teal-100 dark:border-teal-900 border-b-teal-700 dark:border-b-teal-300 mb-4" />
            <p className="text-slate-700 dark:text-slate-200 text-sm font-medium">
              Memuat ayat untuk Anda...
            </p>
          </div>
        ) : error ? (
          <div className="text-center p-6 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-800 max-w-md mx-auto my-10">
            <h2 className="font-bold text-red-800 dark:text-red-200 text-lg mb-2">
              Gagal Memuat Ayat
            </h2>
            <p className="text-sm text-red-700 dark:text-red-300 mb-6">{error}</p>
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                loadVerses();
              }}
              className={`min-h-11 px-6 bg-red-700 text-white rounded-lg font-bold hover:bg-red-800 ${focusRing}`}
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {item.startAyah === 1 && item.surahNo !== 1 && item.surahNo !== 9 && (
              <div className="text-center py-4" dir="rtl" lang="ar">
                <span className="font-arabic text-3xl md:text-4xl leading-relaxed text-slate-700 dark:text-slate-200 block">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </span>
              </div>
            )}

            {quranText.map((verse) => {
              const isActive = activeAudioAyah === verse.number;
              const isRevealed = revealedDisplay.has(verse.number);
              const wasOpened = revealedRecord.has(verse.number);
              const textHidden = hideTextMode !== "full" && !isRevealed;
              const rating = ayahResults[verse.number];
              const canPlay = isPractice || showPlayer;

              return (
                <article
                  key={verse.number}
                  id={`ayah-${verse.number}`}
                  aria-label={`Ayat ${verse.number}`}
                  className={`scroll-mt-72 rounded-xl border bg-white dark:bg-slate-900 px-4 py-5 md:px-8 ${
                    isActive
                      ? "border-teal-600 dark:border-teal-400 ring-1 ring-teal-600 dark:ring-teal-400"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex min-h-8 items-center px-2.5 rounded-full border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Ayat {verse.number}
                    </span>
                    {isActive && (
                      <span className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                        Sedang diputar
                      </span>
                    )}
                    {wasOpened && !isPractice && (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
                        <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                        Dibuka
                      </span>
                    )}
                    {rating && !isPractice && (
                      <span
                        className={`text-sm font-semibold ${
                          rating === "success"
                            ? "text-teal-800 dark:text-teal-300"
                            : "text-red-700 dark:text-red-300"
                        }`}
                      >
                        Penilaian Anda: {rating === "success" ? "Lancar" : "Lupa"}
                      </span>
                    )}
                  </div>

                  {hideTextMode === "hidden" && textHidden ? (
                    <button
                      type="button"
                      onClick={() => revealAyah(verse.number)}
                      aria-label={`Buka teks ayat ${verse.number}`}
                      className={`w-full min-h-24 rounded-lg border border-dashed border-slate-400 dark:border-slate-500 bg-slate-50 dark:bg-slate-800 px-4 py-6 text-center ${focusRing}`}
                    >
                      <span className="block text-base font-semibold text-slate-700 dark:text-slate-200">
                        Ayat {verse.number} disembunyikan
                      </span>
                      <span className="block mt-1 text-sm text-slate-600 dark:text-slate-300">
                        Ketuk untuk membuka teks ayat ini.
                      </span>
                    </button>
                  ) : (
                    <div className="relative">
                      <p
                        dir="rtl"
                        lang="ar"
                        aria-hidden={textHidden || undefined}
                        onClick={() => {
                          if (textHidden) revealAyah(verse.number);
                          else if (canPlay) handlePlayAyah(verse.number);
                        }}
                        className={`font-arabic text-4xl md:text-5xl leading-[2.1] md:leading-[2.2] text-center text-slate-900 dark:text-amber-50 ${
                          textHidden && hideTextMode === "blur"
                            ? "blur-md select-none cursor-pointer"
                            : ""
                        } ${!textHidden && canPlay ? "cursor-pointer" : ""}`}
                      >
                        {textHidden && hideTextMode === "first-letter"
                          ? firstLettersOnly(verse.text)
                          : verse.text}
                      </p>
                      {textHidden && hideTextMode === "blur" && (
                        <button
                          type="button"
                          onClick={() => revealAyah(verse.number)}
                          aria-label={`Buka teks ayat ${verse.number}`}
                          className={`absolute inset-0 w-full rounded-lg ${focusRing}`}
                        >
                          <span className="sr-only">Buka teks ayat {verse.number}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {hideTextMode !== "hidden" || isRevealed ? (
                    <>
                      {showTransliteration && verse.transliteration && (
                        <p className="mt-4 text-center text-base italic text-slate-700 dark:text-slate-200">
                          {verse.transliteration}
                        </p>
                      )}
                      {showTranslation && verse.translation && (
                        <p className="mt-3 text-center text-base leading-relaxed text-slate-700 dark:text-slate-200">
                          {verse.translation}
                        </p>
                      )}
                    </>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                    {textHidden && hideTextMode === "first-letter" && (
                      <button
                        type="button"
                        onClick={() => revealAyah(verse.number)}
                        className={`min-h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
                      >
                        Buka ayat {verse.number}
                      </button>
                    )}
                    {isRevealed && hideTextMode !== "full" && (
                      <button
                        type="button"
                        onClick={() => hideAyahAgain(verse.number)}
                        className={`min-h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
                      >
                        Sembunyikan lagi
                      </button>
                    )}
                    {canPlay && !textHidden && (
                      <button
                        type="button"
                        onClick={() => handlePlayAyah(verse.number)}
                        aria-label={`Putar audio ayat ${verse.number}`}
                        className={`min-h-11 px-3 rounded-lg border border-teal-700 dark:border-teal-500 text-sm font-semibold text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-900/30 ${focusRing}`}
                      >
                        Putar ayat {verse.number}
                      </button>
                    )}
                  </div>

                  {!isPractice && (
                    <div className="mt-4 border-t border-slate-200 dark:border-slate-700 pt-4">
                      <span
                        id={`rate-ayah-${verse.number}-label`}
                        className="block text-center text-sm font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Penilaian ayat {verse.number} (boleh Anda lewati)
                      </span>
                      <div
                        className="mt-2 flex justify-center gap-2"
                        role="group"
                        aria-labelledby={`rate-ayah-${verse.number}-label`}
                      >
                        <button
                          type="button"
                          aria-pressed={rating === "fail"}
                          aria-label={`Tandai ayat ${verse.number} sebagai Lupa`}
                          onClick={() => handleRateAyah(verse.number, "fail")}
                          className={`min-h-11 px-5 rounded-lg border-2 text-sm font-bold ${
                            rating === "fail"
                              ? "bg-red-700 border-red-700 text-white"
                              : "bg-white dark:bg-slate-800 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
                          } ${focusRing}`}
                        >
                          {rating === "fail" ? "✓ " : ""}Lupa
                        </button>
                        <button
                          type="button"
                          aria-pressed={rating === "success"}
                          aria-label={`Tandai ayat ${verse.number} sebagai Lancar`}
                          onClick={() => handleRateAyah(verse.number, "success")}
                          className={`min-h-11 px-5 rounded-lg border-2 text-sm font-bold ${
                            rating === "success"
                              ? "bg-teal-700 border-teal-700 text-white"
                              : "bg-white dark:bg-slate-800 border-teal-600 dark:border-teal-500 text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-900/30"
                          } ${focusRing}`}
                        >
                          {rating === "success" ? "✓ " : ""}Lancar
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/*
        Assessment bar sticks to the bottom of the column width, so the
        rating buttons and the backup Keluar stay reachable on mobile
        without trapping the page scroll.
      */}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-30 mt-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-lg px-4 py-4">
        {isLoadingText || error ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200" role="status">
              {error ? "Ayat belum termuat. Anda bisa keluar lalu mencoba lagi." : "Memuat ayat untuk Anda..."}
            </p>
            {exitButton("Keluar", "Keluar dari sesi hafalan, tombol cadangan")}
          </div>
        ) : isPractice ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                audioService.playClick();
                onCompletePractice();
              }}
              className={`min-h-14 flex-1 px-6 bg-teal-700 text-white font-bold rounded-lg hover:bg-teal-800 active:scale-[0.99] transition motion-reduce:transition-none text-base ${focusRing}`}
            >
              Selesai Membaca
            </button>
            {exitButton("Keluar", "Keluar dari sesi hafalan, tombol cadangan")}
          </div>
        ) : (
          <>
            {ratedValues.length > 0 && (
              <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-200" role="status">
                Penilaian per ayat Anda: {successCount} Lancar, {failCount} Lupa, dari{" "}
                {totalAyahs} ayat.{" "}
                {majorityResult
                  ? `Mayoritasnya ${majorityResult === "success" ? "Lancar" : "Lupa"}.`
                  : "Hasilnya seri, silakan pilih penilaian potongan di bawah."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => submitReview("fail")}
                aria-label="Nilai potongan ini Lupa, ulangi besok"
                className={`min-h-16 px-4 rounded-lg border-2 border-red-300 dark:border-red-800 bg-white dark:bg-slate-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 active:scale-[0.99] transition motion-reduce:transition-none ${focusRing}`}
              >
                <span className="block font-bold text-lg">Lupa / Salah</span>
                <span className="block text-sm font-medium mt-0.5">Ulangi besok</span>
              </button>
              <button
                type="button"
                onClick={() => submitReview("success")}
                aria-label="Nilai potongan ini Lancar"
                className={`min-h-16 px-4 rounded-lg bg-teal-700 text-white hover:bg-teal-800 active:scale-[0.99] transition motion-reduce:transition-none ${focusRing}`}
              >
                <span className="block font-bold text-lg">Lancar</span>
                <span className="block text-sm font-medium mt-0.5">Lanjut ke jadwal berikutnya</span>
              </button>
            </div>
            {majorityResult && (
              <button
                type="button"
                onClick={() => submitReview(majorityResult)}
                className={`mt-3 min-h-11 w-full px-4 rounded-lg border border-teal-700 dark:border-teal-500 text-sm font-bold text-teal-800 dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-900/30 ${focusRing}`}
              >
                Kirim sesuai mayoritas per ayat:{" "}
                {majorityResult === "success" ? "Lancar" : "Lupa"}
              </button>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Anda juga bisa menekan tombol Escape untuk keluar.
              </p>
              {exitButton("Keluar", "Keluar dari sesi hafalan, tombol cadangan")}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
