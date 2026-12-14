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
  initialShowPlayer?: boolean;
  onAyahChange?: (ayah: number) => void;
  onPlayerVisibilityChange?: (showPlayer: boolean) => void;
}

const HIDE_MODE_OPTIONS: { value: HideTextMode; label: string }[] = [
  { value: "full", label: "Penuh" },
  { value: "blur", label: "Blur" },
  { value: "first-letter", label: "Huruf awal" },
  { value: "hidden", label: "Sembunyi" },
];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-teal-300 dark:focus-visible:ring-offset-slate-900";

const isHideTextMode = (value: unknown): value is HideTextMode =>
  value === "full" || value === "blur" || value === "first-letter" || value === "hidden";

// Standard imla'i spelling on purpose: no U+0671 (ٱ) and no U+0670
// (dagger alef), the two glyphs that render thin or broken in fallback
// Arabic fonts when Amiri fails to load.
const BISMILLAH =
  "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ";

// First letter of each word only, clean: harakat, waqaf marks, tatweel,
// and standalone punctuation tokens are dropped, never shown as hints.
// U+0671 becomes a plain alef so the hint stays readable in fallback
// fonts that render alef wasla thin or not at all.
const firstLettersOnly = (text: string): string =>
  text
    .split(/\s+/)
    .map((word) =>
      word
        .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
        .match(/\p{L}/u)?.[0]
        .replace("ٱ", "ا"),
    )
    .filter((letter): letter is string => Boolean(letter))
    .map((letter) => `${letter}…`)
    .join(" ");

// Some editions end the text with U+06DD plus Arabic-Indic digits. The
// session draws its own end-of-ayah ornament, so strip the built-in one
// instead of showing the number twice.
const stripAyahEndMarker = (text: string): string =>
  text.replace(/\s*\u06DD[\u0660-\u0669\u06F0-\u06F9]*\s*$/u, "");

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
  initialShowPlayer,
  onAyahChange,
  onPlayerVisibilityChange,
}) => {
  const [quranText, setQuranText] = useState<Verse[]>([]);
  // Starts true so no controller flashes before the first fetch settles.
  const [isLoadingText, setIsLoadingText] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeAudioAyah, setActiveAudioAyah] = useState<number>(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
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

  const [showPlayer, setShowPlayer] = useState(initialShowPlayer ?? isPractice);

  useEffect(() => {
    onPlayerVisibilityChange?.(showPlayer);
  }, [showPlayer, onPlayerVisibilityChange]);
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
          setError("Periksa koneksi internet Anda, lalu coba lagi.");
        } else {
          setQuranText(data);
        }
        setIsLoadingText(false);
      })
      .catch(() => {
        setError("Periksa koneksi internet Anda, lalu coba lagi.");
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

  const prevAudioAyahRef = useRef(0);
  useEffect(() => {
    if (activeAudioAyah > 0) {
      const previous = prevAudioAyahRef.current;
      prevAudioAyahRef.current = activeAudioAyah;
      setCurrentAyah(activeAudioAyah);
      // The first report after opening or restoring the player only
      // syncs the indicator. Scrolling then would yank the page.
      if (previous === 0 || previous === activeAudioAyah) return;
      const element = document.getElementById(`ayah-${activeAudioAyah}`);
      if (element) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Align the article top just below the fixed main header and the
        // slim session bar, so the active ayat sits in the free area
        // above the bottom dock instead of under either bar.
        const topOffset = window.innerWidth >= 768 ? 132 : 124;
        const top = element.getBoundingClientRect().top + window.scrollY - topOffset;
        window.scrollTo({ top: Math.max(top, 0), behavior: reduceMotion ? "auto" : "smooth" });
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

  const exitButton = () => (
    <button
      type="button"
      onClick={() => {
        audioService.playClick();
        onExit();
      }}
      aria-label="Keluar dari sesi hafalan"
      className={`min-h-11 whitespace-nowrap px-2.5 sm:px-4 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 text-[13px] sm:text-sm font-semibold ${focusRing}`}

    >
      Keluar
    </button>
  );

  // One slim row, shared by the player dock and the plain dock. Only
  // rendered once verses are ready, so loading and error states never
  // show controls that cannot be used. These two buttons are the only
  // ones that submit and set the schedule; per-ayah marks are notes.
  // With the player open the row is tight, so labels stay short; the
  // consequence is spelled out in the line under the display chips and
  // in the aria-labels either way.
  const gradingButtons = isPractice ? (
    <button
      type="button"
      onClick={() => {
        audioService.playClick();
        onCompletePractice();
      }}
      aria-label="Selesai latihan, kembali tanpa penilaian"
      className={`min-h-11 shrink-0 px-5 bg-teal-700 text-white font-bold rounded-lg hover:bg-teal-800 active:scale-[0.99] transition motion-reduce:transition-none text-sm ${focusRing} ${showPlayer ? "" : "w-full"}`}
    >
      {showPlayer ? "Selesai" : "Selesai latihan"}
    </button>
  ) : (
    <div className={`grid grid-cols-2 gap-1.5 ${showPlayer ? "shrink-0" : "w-full"}`}>
      <button
        type="button"
        onClick={() => submitReview("fail")}
        aria-label="Hasil potongan Lupa, ulangi besok, sesi selesai"
        className={`min-h-11 px-2.5 sm:px-3.5 rounded-lg border-2 border-red-300 dark:border-red-800 bg-white dark:bg-slate-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 active:scale-[0.99] transition motion-reduce:transition-none font-bold text-sm whitespace-nowrap ${focusRing}`}
      >
        {showPlayer ? "Lupa" : "Lupa, ulangi besok"}
      </button>
      <button
        type="button"
        onClick={() => submitReview("success")}
        aria-label="Hasil potongan Lancar, jadwal murajaah menjauh, sesi selesai"
        className={`min-h-11 px-2.5 sm:px-3.5 rounded-lg bg-teal-700 text-white hover:bg-teal-800 active:scale-[0.99] transition motion-reduce:transition-none font-bold text-sm whitespace-nowrap ${focusRing}`}
      >
        {showPlayer ? "Lancar" : "Lancar, jadwal menjauh"}
      </button>
    </div>
  );

  return (
    <section
      aria-label={isPractice ? "Sesi latihan hafalan" : "Sesi hafalan"}
      className="animate-fade-in mx-auto w-full max-w-[840px]"
    >
      {/*
        Slim session bar, one row. The main header is fixed and about 57px
        tall on mobile, 65px on desktop, plus the safe area. This bar
        sticks just below it: Keluar, surah and range, ayah indicator,
        Bantu Saya. Nothing else. The player lives in the bottom dock.
      */}
      <div className="sticky top-[calc(57px+env(safe-area-inset-top)+0.375rem)] md:top-[calc(65px+env(safe-area-inset-top)+0.5rem)] z-30 flex flex-nowrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm px-1.5 py-0.5 sm:px-2">
        {exitButton()}
        <h1 className="min-w-0 flex-1 truncate px-1 text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          {isPractice ? "Latihan · " : ""}{item.surahName}
          <span className="font-semibold text-slate-500 dark:text-slate-400">
            {" "}{item.startAyah}-{item.endAyah}
          </span>
        </h1>
        {dataReady && (
          <span className="shrink-0 text-sm font-bold text-teal-800 dark:text-teal-300 whitespace-nowrap" role="status" aria-label={`Ayat ${position} dari ${totalAyahs}`}>
            {position}/{totalAyahs}
          </span>
        )}
        {dataReady && (
        <button
          type="button"
          aria-pressed={showPlayer}
          aria-label={showPlayer ? "Tutup player" : "Bantu Saya, buka player"}
          onClick={() => {
            audioService.playClick();
            setShowPlayer((prev) => !prev);
          }}
          className={`min-h-11 shrink-0 whitespace-nowrap rounded-lg border flex items-center justify-center gap-1 text-[13px] sm:text-sm font-semibold ${showPlayer ? "w-11 px-0" : "px-2 sm:px-3"} ${
            showPlayer
              ? "bg-amber-200 dark:bg-amber-900/50 border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-100"
              : "bg-amber-100 dark:bg-amber-900/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-900/50"
          } ${focusRing}`}
        >
          <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
            {showPlayer ? <FaTimes /> : <FaHandPaper />}
          </span>
          {!showPlayer && <span>Bantu Saya</span>}
        </button>
        )}
      </div>

      {/*
        Display chips, in normal flow so they scroll away. One row that
        scrolls sideways on narrow screens instead of wrapping into a
        tall control card. The ayat is the content. Hidden until verses
        are ready: loading and error states show one instruction and
        one action, with Keluar still in the bar above.
      */}
      {dataReady && (
      <>
      <div className="mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex flex-nowrap gap-1.5" role="group" aria-label="Tampilan teks ayat">
          {HIDE_MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={hideTextMode === option.value}
              onClick={() => handleHideModeChange(option.value)}
              className={`min-h-11 shrink-0 px-3 rounded-full border text-[13px] font-semibold whitespace-nowrap ${
                hideTextMode === option.value
                  ? "bg-teal-700 border-teal-700 text-white"
                  : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              } ${focusRing}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className="h-6 w-px shrink-0 bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
        <button
          type="button"
          aria-pressed={showTranslation}
          aria-label={`Terjemahan ${showTranslation ? "tampil" : "sembunyi"}`}
          onClick={handleToggleTranslation}
          className={`min-h-11 shrink-0 px-3 rounded-full border text-[13px] font-semibold whitespace-nowrap ${
            showTranslation
              ? "bg-teal-700 border-teal-700 text-white"
              : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          } ${focusRing}`}
        >
          Terjemahan
        </button>
        <button
          type="button"
          aria-pressed={showTransliteration}
          aria-label={`Transliterasi ${showTransliteration ? "tampil" : "sembunyi"}`}
          onClick={handleToggleTransliteration}
          className={`min-h-11 shrink-0 px-3 rounded-full border text-[13px] font-semibold whitespace-nowrap ${
            showTransliteration
              ? "bg-teal-700 border-teal-700 text-white"
              : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          } ${focusRing}`}
        >
          Transliterasi
        </button>
        {remainingQuota !== undefined && (
          <span className="shrink-0 pl-1 text-[13px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {remainingQuota > 0 ? `Sisa kuota ${remainingQuota}` : "Kuota terisi"}
          </span>
        )}
      </div>
      {dataReady && showTranslation && !hasTranslation && (
        <p className="mt-1 text-sm font-medium text-amber-900 dark:text-amber-200" role="status">
          Terjemahan belum tersedia.
        </p>
      )}
      {dataReady && showTransliteration && !hasTransliteration && (
        <p className="mt-1 text-sm font-medium text-amber-900 dark:text-amber-200" role="status">
          Transliterasi belum tersedia.
        </p>
      )}
      <p className="mt-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
        {isPractice
          ? "Latihan bebas tidak mengubah jadwal murajaah."
          : "Catatan ayat opsional. Nilai potongan di bawah menentukan jadwal."}
      </p>
      </>
      )}

      {/* Ayah list. The page scrolls, there is no inner scroll trap.
          Bottom padding matches the dock height so the last ayat can
          always scroll fully clear of the sticky bottom dock. */}
      <div className={`mt-3 ${dataReady ? "pb-28" : "pb-8"}`}>
        {isLoadingText ? (
          <div className="flex flex-col items-center py-16" role="status">
            <div className="animate-spin motion-reduce:animate-none rounded-full h-10 w-10 border-4 border-teal-100 dark:border-teal-900 border-b-teal-700 dark:border-b-teal-300 mb-4" />
            <p className="text-slate-700 dark:text-slate-200 text-sm font-medium">
              Memuat ayat...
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
            {/* Bismillah only at a surah opening: never for Al-Fatihah
                (it is ayah 1 there, so it would double), never for
                At-Taubah, never mid-surah. The service strips the
                API copy from ayah 1, this is the only rendering. */}
            {item.startAyah === 1 && item.surahNo !== 1 && item.surahNo !== 9 && (
              <div className="text-center py-4" dir="rtl" lang="ar">
                <span className="font-arabic text-3xl md:text-4xl leading-relaxed text-slate-700 dark:text-slate-200 block">
                  {BISMILLAH}
                </span>
              </div>
            )}

            {quranText.map((verse) => {
              const isActive = activeAudioAyah === verse.number;
              const isRevealed = revealedDisplay.has(verse.number);
              const wasOpened = revealedRecord.has(verse.number);
              const textHidden = hideTextMode !== "full" && !isRevealed;
              const rating = ayahResults[verse.number];
              const displayText = stripAyahEndMarker(verse.text);
              // Aids that are switched on but must wait until this ayat
              // is opened, so blur, first-letter, and hidden modes do
              // not leak through the translation.
              const hiddenAids: string[] = [];
              if (textHidden && showTranslation && verse.translation) {
                hiddenAids.push("Terjemahan");
              }
              if (textHidden && showTransliteration && verse.transliteration) {
                hiddenAids.push(hiddenAids.length > 0 ? "transliterasi" : "Transliterasi");
              }

              return (
                <article
                  key={verse.number}
                  id={`ayah-${verse.number}`}
                  aria-label={`Ayat ${verse.number}`}
                  className={`scroll-mt-32 rounded-xl border bg-white dark:bg-slate-900 px-3 py-4 sm:px-4 sm:py-5 md:px-8 ${
                    isActive
                      ? "border-teal-600 dark:border-teal-400 ring-1 ring-teal-600 dark:ring-teal-400"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="inline-flex min-h-8 items-center px-2.5 rounded-full border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Ayat {verse.number}
                    </span>
                    {isActive && isAudioPlaying && (
                      <span className="text-sm font-semibold text-teal-800 dark:text-teal-300">
                        Sedang diputar
                      </span>
                    )}
                    {!isPractice &&
                      hideTextMode !== "full" &&
                      (isRevealed || wasOpened) && (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
                          <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true" />
                          {isRevealed ? "Dibuka" : "Pernah dibuka"}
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
                        Ayat {verse.number} · Ketuk untuk membuka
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
                          else if (showPlayer) handlePlayAyah(verse.number);
                        }}
                        className={`font-arabic text-[2rem] sm:text-4xl md:text-5xl leading-[1.95] sm:leading-[2.1] md:leading-[2.2] text-center text-slate-900 dark:text-amber-50 ${
                          textHidden && hideTextMode === "blur"
                            ? "blur-md select-none cursor-pointer"
                            : ""
                        } ${!textHidden && showPlayer ? "cursor-pointer" : ""}`}
                      >
                        {textHidden && hideTextMode === "first-letter"
                          ? firstLettersOnly(displayText)
                          : displayText}
                        {!textHidden && (
                          <span
                            aria-hidden="true"
                            className="mx-2 inline-flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-teal-700/60 dark:border-teal-300/60 px-1 align-middle font-sans text-sm font-bold text-teal-800 dark:text-teal-200"
                          >
                            {verse.number}
                          </span>
                        )}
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

                  {!textHidden ? (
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
                  ) : hiddenAids.length > 0 ? (
                    <p className="mt-3 text-center text-[13px] font-medium text-slate-600 dark:text-slate-300">
                      {hiddenAids.join(" dan ")} tampil setelah ayat dibuka.
                    </p>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                    {textHidden && hideTextMode === "first-letter" && (
                      <button
                        type="button"
                        onClick={() => revealAyah(verse.number)}
                        className={`min-h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
                      >
                        Buka
                      </button>
                    )}
                    {isRevealed && hideTextMode !== "full" && (
                      <button
                        type="button"
                        onClick={() => hideAyahAgain(verse.number)}
                        className={`min-h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
                      >
                        Sembunyikan
                      </button>
                    )}
                    {!textHidden && (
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
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-slate-200 dark:border-slate-700 pt-3">
                      <span
                        id={`rate-ayah-${verse.number}-label`}
                        className="text-[13px] font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Catatan ayat {verse.number}:
                      </span>
                      <div
                        className="flex gap-1.5"
                        role="group"
                        aria-labelledby={`rate-ayah-${verse.number}-label`}
                      >
                        <button
                          type="button"
                          aria-pressed={rating === "fail"}
                          aria-label={`Catat ayat ${verse.number} sebagai Lupa`}
                          onClick={() => handleRateAyah(verse.number, "fail")}
                          className={`min-h-11 px-3.5 rounded-lg border text-sm font-semibold ${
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
                          aria-label={`Catat ayat ${verse.number} sebagai Lancar`}
                          onClick={() => handleRateAyah(verse.number, "success")}
                          className={`min-h-11 px-3.5 rounded-lg border text-sm font-semibold ${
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
        Bottom dock, the only bottom sticky element. One slim row for the
        player when Bantu Saya is open, one slim row for grading, plus a
        one-line per-ayah summary in graded sessions. No second stacked
        panel, and the list padding above lets every ayat scroll clear
        of it. Absent entirely while loading or on error.
      */}
      {dataReady && (
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-30 -mt-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-lg overflow-hidden">
        {!isPractice && (
          <p className="px-3 pt-2 text-xs font-medium text-slate-700 dark:text-slate-200" role="status">
            Per ayat {ratedValues.length}/{totalAyahs} dinilai · {successCount} Lancar · {failCount} Lupa
            {majorityResult
              ? ` · Mayoritas ${majorityResult === "success" ? "Lancar" : "Lupa"}`
              : ratedValues.length > 0
                ? " · Seri, pilih hasil potongan"
                : ""}
          </p>
        )}
        {showPlayer ? (
          <QuranPlayer
            key={item.id}
            surahNo={item.surahNo}
            startAyah={item.startAyah}
            endAyah={item.endAyah}
            initialAyah={currentAyah}
            onHighlight={setActiveAudioAyah}
            onPlayingChange={setIsAudioPlaying}
            autoPlay={false}
            jumpToAyah={manualJumpAyah}
            audioSpeed={profile?.audioSpeed}
            onSpeedChange={(speed) => onUpdateProfileFields?.({ audioSpeed: speed })}
            audioRepeat={profile?.audioRepeat}
            onRepeatChange={(repeat) => onUpdateProfileFields?.({ audioRepeat: repeat })}
            trailing={gradingButtons}
          />
        ) : (
          <div className="px-2.5 py-1.5 sm:px-3">{gradingButtons}</div>
        )}
      </div>
      )}
    </section>
  );
};
