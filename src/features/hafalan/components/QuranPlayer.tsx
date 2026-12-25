import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getAyahAudioUrl } from "../logic/hafalan.service.ts";
import { QORI_LIST } from "../../../constants.ts";
import { useToast } from "../../../components/ui/Toast.tsx";
import { FaCog, FaTimes } from "react-icons/fa";

interface QuranPlayerProps {
  surahNo: number;
  startAyah: number;
  endAyah: number;
  onHighlight: (ayah: number) => void;
  autoPlay?: boolean;
  jumpToAyah?: number | null;
  initialAyah?: number;
  audioSpeed?: number;
  onSpeedChange?: (speed: number) => void;
  audioRepeat?: RepeatOption;
  onRepeatChange?: (repeat: RepeatOption) => void;
  /** Session text aids, toggled from the same settings sheet. */
  showTranslation?: boolean;
  onToggleTranslation?: () => void;
  showTransliteration?: boolean;
  onToggleTransliteration?: () => void;
  /** Grading buttons rendered at the end of the same slim row. */
  trailing?: React.ReactNode;
  /** Reports play/pause so the session can label the active ayat honestly.
      Pass a stable setter, not an inline closure. */
  onPlayingChange?: (playing: boolean) => void;
}

type RepeatOption = 1 | 3 | 5 | "continuous";

const REPEAT_OPTIONS: { value: RepeatOption; label: string }[] = [
  { value: 1, label: "1x" },
  { value: 3, label: "3x" },
  { value: 5, label: "5x" },
  { value: "continuous", label: "Terus" },
];

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-teal-300 dark:focus-visible:ring-offset-slate-900";

const iconButton =
  "w-11 h-11 shrink-0 rounded-full flex items-center justify-center";

/**
 * Slim player bar. It lives inside the session bottom dock, so it is one
 * row: prev, play/pause, next, play state, settings, grading. Text
 * aids, repeat, speed, and qari sit in a session settings sheet
 * that opens on demand instead of taking
 * screen space all the time. The ayat is the content, this is a remote.
 */
export const QuranPlayer: React.FC<QuranPlayerProps> = ({
  surahNo,
  startAyah,
  endAyah,
  onHighlight,
  autoPlay = false,
  jumpToAyah,
  initialAyah,
  audioSpeed,
  onSpeedChange,
  audioRepeat,
  onRepeatChange,
  showTranslation = false,
  onToggleTranslation,
  showTransliteration = false,
  onToggleTransliteration,
  trailing,
  onPlayingChange,
}) => {
  const { showToast } = useToast();
  const qoriSelectId = useId();
  const speedSelectId = useId();
  const [currentAyah, setCurrentAyah] = useState(() =>
    initialAyah && initialAyah >= startAyah && initialAyah <= endAyah
      ? initialAyah
      : startAyah,
  );
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedQori, setSelectedQori] = useState(
    () => localStorage.getItem("preferredQori") || "Husary_64kbps",
  );
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(
    audioSpeed && SPEED_OPTIONS.includes(audioSpeed) ? audioSpeed : 1,
  );
  const [repeatOption, setRepeatOption] = useState<RepeatOption>(
    audioRepeat === 3 || audioRepeat === 5 || audioRepeat === "continuous"
      ? audioRepeat
      : 1,
  );
  const [isBuffering, setIsBuffering] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const repeatDoneRef = useRef(0);
  const onHighlightRef = useRef(onHighlight);
  onHighlightRef.current = onHighlight;

  const totalAyahs = endAyah - startAyah + 1;
  const position = Math.min(Math.max(currentAyah - startAyah + 1, 1), totalAyahs);

  useEffect(() => {
    if (audioSpeed && SPEED_OPTIONS.includes(audioSpeed)) {
      setPlaybackSpeed(audioSpeed);
    }
  }, [audioSpeed]);

  useEffect(() => {
    if (audioRepeat === 1 || audioRepeat === 3 || audioRepeat === 5 || audioRepeat === "continuous") {
      setRepeatOption(audioRepeat);
    }
  }, [audioRepeat]);

  useEffect(() => {
    if (jumpToAyah && jumpToAyah >= startAyah && jumpToAyah <= endAyah) {
      repeatDoneRef.current = 0;
      setCurrentAyah(jumpToAyah);
      setIsPlaying(true);
    }
  }, [jumpToAyah, startAyah, endAyah]);

  // Closing the help player must stop the audio and clear the highlight.
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      onHighlightRef.current(0);
    };
  }, []);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    return () => onPlayingChange?.(false);
  }, [onPlayingChange]);

  // Escape closes the settings sheet first. Capture phase plus
  // stopImmediatePropagation keeps the session-level Escape exit from
  // also firing while the sheet is open.
  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [settingsOpen]);

  useEffect(() => {
    if (!audioRef.current) return;

    onHighlight(currentAyah);

    if (isPlaying) {
      const url = getAyahAudioUrl(selectedQori, surahNo, currentAyah);
      if (audioRef.current.src !== url) {
        setIsBuffering(true);
        audioRef.current.src = url;
        audioRef.current.playbackRate = playbackSpeed;
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsBuffering(false))
            .catch((e) => {
              if (e.name !== "AbortError") {
                console.warn("Audio play failed", e);
                setIsBuffering(false);
                setIsPlaying(false);
                if (
                  e.name === "NotSupportedError" ||
                  e.message?.includes("no supported source")
                ) {
                  showToast("Format audio tidak didukung di perangkat Anda.", "error");
                }
              }
            });
        }
      } else if (audioRef.current.paused) {
        audioRef.current.playbackRate = playbackSpeed;
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch((e) => {
            if (e.name !== "AbortError") setIsPlaying(false);
          });
        }
      }
    } else {
      audioRef.current.pause();
    }
    // showToast is intentionally not a dependency: a new toast function
    // identity must not restart playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAyah, isPlaying, selectedQori, surahNo, playbackSpeed, onHighlight]);

  const handleEnded = () => {
    const shouldRepeat =
      repeatOption === "continuous" || repeatDoneRef.current + 1 < repeatOption;
    if (shouldRepeat && audioRef.current) {
      repeatDoneRef.current += 1;
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = playbackSpeed;
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((e) => {
          if (e.name !== "AbortError") setIsPlaying(false);
        });
      }
      return;
    }
    repeatDoneRef.current = 0;
    if (currentAyah < endAyah) {
      setCurrentAyah((prev) => prev + 1);
    } else {
      setCurrentAyah(startAyah);
      setIsPlaying(false);
    }
  };

  const goToAyah = (ayah: number) => {
    repeatDoneRef.current = 0;
    setCurrentAyah(Math.min(Math.max(ayah, startAyah), endAyah));
  };

  const handleQoriChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newVal = e.target.value;
    repeatDoneRef.current = 0;
    setSelectedQori(newVal);
    localStorage.setItem("preferredQori", newVal);
  };

  const handleSpeedChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newSpeed = Number(e.target.value);
    setPlaybackSpeed(newSpeed);
    if (audioRef.current) audioRef.current.playbackRate = newSpeed;
    onSpeedChange?.(newSpeed);
  };

  const statusText = isBuffering ? "Memuat" : isPlaying ? "Diputar" : "Berhenti";

  return (
    <div className="relative">
      <audio
        ref={audioRef}
        onEnded={handleEnded}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onError={() => {
          setIsPlaying(false);
          setIsBuffering(false);
          showToast("Audio gagal dimuat. Periksa koneksi internet Anda.", "error");
        }}
      />

      {/* Thin progress line on the top edge of the bar. */}
      <div
        className="absolute inset-x-0 top-0 h-0.5 bg-slate-200 dark:bg-slate-700 overflow-hidden rounded-t-xl"
        role="progressbar"
        aria-label={`Kemajuan audio, ayat ${position} dari ${totalAyahs}`}
        aria-valuemin={1}
        aria-valuemax={totalAyahs}
        aria-valuenow={position}
      >
        <div
          className="h-full bg-teal-600 dark:bg-teal-400 transition-all duration-300 motion-reduce:transition-none"
          style={{ width: `${(position / totalAyahs) * 100}%` }}
        />
      </div>

      <div className="flex flex-nowrap items-center gap-0.5 px-1 py-1.5 sm:gap-1 sm:px-2">
        <button
          type="button"
          onClick={() => goToAyah(currentAyah - 1)}
          disabled={currentAyah <= startAyah}
          aria-label="Ayat sebelumnya"
          className={`${iconButton} text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          aria-label={isPlaying ? "Jeda audio" : "Putar audio"}
          aria-pressed={isPlaying}
          className={`${iconButton} w-11 shadow-sm ${
            isPlaying
              ? "bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200"
              : "bg-teal-700 text-white hover:bg-teal-800"
          } ${focusRing}`}
        >
          {isBuffering ? (
            <svg className="animate-spin h-5 w-5 motion-reduce:animate-none" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          ) : isPlaying ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 ml-0.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={() => goToAyah(currentAyah + 1)}
          disabled={currentAyah >= endAyah}
          aria-label="Ayat berikutnya"
          className={`${iconButton} text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
        </button>

        {/* One ayah indicator lives in the session bar. The player only
            shows its own state, in full-strength text. */}
        <p className="hidden min-w-0 flex-1 truncate px-1 text-sm font-semibold text-slate-700 dark:text-slate-200 sm:block" aria-hidden="true">
          {statusText}
        </p>
        <span className="sr-only" role="status">
          Audio ayat {currentAyah}, {position} dari {totalAyahs}, {statusText}
        </span>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Pengaturan sesi: terjemahan, transliterasi, ulangi, kecepatan, qari"
          aria-haspopup="dialog"
          className={`${iconButton} ${trailing ? "" : "ml-auto"} text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
        >
          <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
            <FaCog />
          </span>
        </button>

        {trailing && <div className="ml-auto shrink-0">{trailing}</div>}
      </div>

      {settingsOpen && createPortal(
        <div className="fixed inset-0 z-modal flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Pengaturan sesi">
          <button
            type="button"
            aria-label="Tutup pengaturan sesi"
            onClick={() => setSettingsOpen(false)}
            className="absolute inset-0 bg-slate-950/50"
          />
          <div className="relative w-full max-w-md max-h-[75dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Pengaturan sesi</h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Tutup pengaturan sesi"
                className={`${iconButton} text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${focusRing}`}
              >
                <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
                  <FaTimes />
                </span>
              </button>
            </div>

            <div className="mt-3">
              <span className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Teks bantuan
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={showTranslation}
                  aria-label={`Terjemahan ${showTranslation ? "tampil" : "sembunyi"}`}
                  onClick={onToggleTranslation}
                  className={`min-h-11 px-2 rounded-lg border text-sm font-semibold ${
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
                  onClick={onToggleTransliteration}
                  className={`min-h-11 px-2 rounded-lg border text-sm font-semibold ${
                    showTransliteration
                      ? "bg-teal-700 border-teal-700 text-white"
                      : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  } ${focusRing}`}
                >
                  Transliterasi
                </button>
              </div>
            </div>

            <div className="mt-3">
              <span id={`${qoriSelectId}-repeat-label`} className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Ulangi
              </span>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-labelledby={`${qoriSelectId}-repeat-label`}>
                {REPEAT_OPTIONS.map((option) => (
                  <button
                    key={String(option.value)}
                    type="button"
                    aria-pressed={repeatOption === option.value}
                    onClick={() => {
                      repeatDoneRef.current = 0;
                      setRepeatOption(option.value);
                      onRepeatChange?.(option.value);
                    }}
                    className={`min-h-11 px-2 rounded-lg border text-sm font-semibold ${
                      repeatOption === option.value
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    } ${focusRing}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Stacked on mobile so long qari names stay readable in
                full instead of truncating inside a half-width select. */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={speedSelectId} className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Kecepatan
                </label>
                <select
                  id={speedSelectId}
                  value={String(playbackSpeed)}
                  onChange={handleSpeedChange}
                  className={`min-h-11 w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-2 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 ${focusRing}`}
                >
                  {SPEED_OPTIONS.map((speed) => (
                    <option key={speed} value={String(speed)}>
                      {speed}x
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={qoriSelectId} className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Qari
                </label>
                <select
                  id={qoriSelectId}
                  value={selectedQori}
                  onChange={handleQoriChange}
                  className={`min-h-11 w-full text-sm border border-slate-300 dark:border-slate-600 rounded-lg px-2 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 ${focusRing}`}
                >
                  {QORI_LIST.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};
