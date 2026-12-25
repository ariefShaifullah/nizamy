import React from 'react';
import { FaPlay, FaPause, FaStepForward, FaStepBackward, FaTimes } from 'react-icons/fa';

interface MushafStickyPlayerProps {
    surahName?: string;
    surahNumber?: number;
    ayahNumber?: number;
    isPlaying: boolean;
    progress?: number;
    onTogglePlay: () => void;
    onNext: () => void;
    onPrev: () => void;
    onClose: () => void;
}

export const MushafStickyPlayer: React.FC<MushafStickyPlayerProps> = ({
    surahName,
    surahNumber,
    ayahNumber,
    isPlaying,
    progress = 0,
    onTogglePlay,
    onNext,
    onPrev,
    onClose
}) => {
    return (
        <div className="fixed bottom-0 left-0 right-0 z-sticky animate-fade-in-up bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]">
            <div className="relative max-w-3xl mx-auto">
                {/* Progress Bar */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-slate-100 dark:bg-slate-800">
                    <div
                        className="h-full bg-teal-500 transition-all duration-300 ease-linear"
                        style={{ width: `${progress}%` }}
                    ></div>
                </div>

                <div className="flex items-center justify-between p-3 gap-3">
                    {/* Left: Info */}
                    <div className="flex-1 min-w-0 flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-all ${isPlaying ? 'bg-teal-500 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                            <span className="font-bold text-xs font-sans tracking-tight">
                                {surahNumber}:{ayahNumber}
                            </span>
                        </div>
                        <div className="overflow-hidden">
                            <h4 className="font-bold text-slate-800 dark:text-white text-sm truncate leading-tight">
                                {surahName}
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                Ayat ke-{ayahNumber}
                            </p>
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-1 md:gap-3">
                        <button
                            type="button"
                            onClick={onPrev}
                            aria-label="Ayat sebelumnya"
                            className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors active:scale-95"
                        >
                            <FaStepBackward aria-hidden="true" />
                        </button>

                        <button
                            type="button"
                            onClick={onTogglePlay}
                            aria-label={isPlaying ? 'Jeda audio' : 'Putar audio'}
                            className="w-12 h-12 bg-teal-700 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-teal-800 active:scale-95 transition-colors"
                        >
                            {isPlaying ? <FaPause aria-hidden="true" /> : <span className="ml-0.5 flex items-center justify-center"><FaPlay aria-hidden="true" /></span>}
                        </button>

                        <button
                            type="button"
                            onClick={onNext}
                            aria-label="Ayat berikutnya"
                            className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors active:scale-95"
                        >
                            <FaStepForward aria-hidden="true" />
                        </button>
                    </div>

                    {/* Close */}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup pemutar audio"
                        className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-colors active:scale-95 ml-1 border-l border-slate-200 dark:border-slate-800"
                    >
                        <FaTimes aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
};