import React, { useEffect, useMemo, useRef } from 'react';
import { FaMicrophone, FaMicrophoneSlash, FaTimes, FaCheck, FaRedoAlt, FaExclamationTriangle } from 'react-icons/fa';
// @ts-ignore
import { useLocation } from 'react-router-dom';
import type { VoiceStatus } from '../../hooks/useNizamyVoice.ts';

interface VoiceAssistantOverlayProps {
    isListening: boolean;
    status: VoiceStatus;
    transcript: string;
    interimTranscript?: string;
    finalTranscript?: string;
    feedback: string | null;
    errorMessage?: string | null;
    isSupported?: boolean;
    onStop: () => void;
    onRestart: () => void;
}

const SUGGESTIONS_DB: Record<string, string[]> = {
    '/zakat': ['Hitung Zakat Emas 50 gram', 'Hitung Zakat Maal 100 juta', 'Hitung Zakat Fitrah'],
    '/faraidh': ['Hitung Waris 1 Miliar', 'Ada istri, ibu, dan anak laki-laki', 'Hitung Waris'],
    '/mushaf': ['Buka Surat Yasin', 'Buka Ayat Kursi', 'Buka Al Kahfi ayat 10'],
    '/hafalan': ['Buka Hafalan', 'Buka Murajaah', 'Kembali ke Beranda'],
    '/hede': ['Mulai Diagnosis', 'Cek Finansial', 'Buka Klinik Finansial'],
    '/amal': ['Buka Amal Yaumi', 'Catat Ibadah', 'Buka Amal Yaumi Hari Ini'],
    '/sholat': ['Cek Arah Kiblat', 'Buka Kompas Kiblat', 'Lihat Jadwal Sholat'],
    'default': ['Buka Arah Kiblat', 'Jadwal Sholat', 'Hitung Zakat', 'Buka Surat Yasin'],
};

const STATUS_LABEL: Record<VoiceStatus, string> = {
    idle: 'Asisten Suara mati',
    listening: 'Mendengarkan',
    processing: 'Memproses perintah',
    success: 'Perintah dikenali',
    error: 'Asisten Suara bermasalah',
    standby: 'Belum terdengar suara',
};

export const VoiceAssistant: React.FC<VoiceAssistantOverlayProps> = ({
    isListening,
    status,
    transcript,
    interimTranscript = '',
    finalTranscript = '',
    feedback,
    errorMessage = null,
    isSupported = true,
    onStop,
    onRestart,
}) => {
    const location = useLocation();
    const stopButtonRef = useRef<HTMLButtonElement>(null);

    const suggestions = useMemo(() => {
        const path = location.pathname;
        const key = Object.keys(SUGGESTIONS_DB).find(
            (candidate) => candidate !== 'default' && path.includes(candidate),
        );
        return SUGGESTIONS_DB[key ?? 'default'].slice(0, 3);
    }, [location.pathname]);

    // Fokus pindah ke tombol Berhenti saat panel terbuka, supaya pengguna
    // keyboard langsung tahu cara keluar. Escape juga menutup panel.
    useEffect(() => {
        if (!isListening) return;
        stopButtonRef.current?.focus();
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onStop();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isListening, onStop]);

    if (!isListening) return null;

    const isActive = status === 'listening' || status === 'processing';
    const shownFinal = finalTranscript || (status !== 'listening' ? transcript : '');
    const shownInterim = status === 'listening' ? interimTranscript : '';

    let description = 'Ucapkan perintah Anda, misalnya contoh di bawah ini.';
    if (status === 'processing') {
        description = 'Mohon tunggu, perintah Anda sedang diproses.';
    } else if (status === 'success') {
        description = feedback ?? 'Perintah dikenali. Mengalihkan Anda.';
    } else if (status === 'error') {
        description = errorMessage ?? 'Asisten Suara mengalami kendala. Coba lagi sebentar lagi.';
    } else if (status === 'standby') {
        description = 'Mikrofon berhenti karena belum ada suara yang terdengar. Ketuk Coba Lagi bila Anda siap bicara.';
    }

    // z-modal: panel harus di atas bar sesi hafalan (z-overlay) dan header (z-header).
    return (
        <div className="fixed inset-0 z-modal flex flex-col justify-end font-sans">
            <button
                type="button"
                aria-label="Tutup Asisten Suara"
                className="absolute inset-0 bg-black/40 cursor-default"
                onClick={onStop}
            />

            <section
                role="dialog"
                aria-modal="true"
                aria-label="Asisten Suara"
                className="relative w-full max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-t-3xl shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.35)] border-t border-slate-200 dark:border-slate-700 p-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] animate-fade-in-up"
            >
                <div className="flex items-start gap-4">
                    <div
                        aria-hidden="true"
                        className={`relative shrink-0 w-14 h-14 rounded-full flex items-center justify-center ${
                            status === 'error'
                                ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                : status === 'success'
                                  ? 'bg-teal-700 dark:bg-teal-500 text-white'
                                  : isActive
                                    ? 'bg-teal-700 dark:bg-teal-500 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                    >
                        {status === 'listening' && (
                            <span className="absolute inset-0 rounded-full bg-teal-500/25 animate-ping" />
                        )}
                        <span className="relative icon-wrapper w-6 h-6 flex items-center justify-center">
                            {status === 'processing' ? (
                                <span className="w-6 h-6 border-[3px] border-white/40 border-t-white rounded-full animate-spin" />
                            ) : status === 'success' ? (
                                <FaCheck />
                            ) : status === 'error' ? (
                                <FaExclamationTriangle />
                            ) : status === 'standby' ? (
                                <FaMicrophoneSlash />
                            ) : (
                                <FaMicrophone />
                            )}
                        </span>
                    </div>

                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-bold leading-tight text-slate-900 dark:text-white">
                            {STATUS_LABEL[status]}
                        </h2>
                        <p
                            role={status === 'error' ? 'alert' : 'status'}
                            aria-live="polite"
                            className={`mt-1 text-sm leading-relaxed ${
                                status === 'error'
                                    ? 'text-red-700 dark:text-red-300'
                                    : 'text-slate-600 dark:text-slate-300'
                            }`}
                        >
                            {description}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onStop}
                        aria-label="Tutup Asisten Suara"
                        className="shrink-0 w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                        <span className="icon-wrapper w-4 h-4 flex items-center justify-center">
                            <FaTimes />
                        </span>
                    </button>
                </div>

                <div className="mt-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                        Ucapan Anda
                    </p>
                    <div aria-live="polite" className="mt-2 min-h-[3rem] space-y-1">
                        {shownFinal && (
                            <p className="text-base font-semibold text-slate-900 dark:text-white">
                                {shownFinal}
                            </p>
                        )}
                        {shownInterim && (
                            <p className="text-base text-slate-600 dark:text-slate-300">
                                {shownInterim}
                                <span className="text-sm"> (sementara)</span>
                            </p>
                        )}
                        {!shownFinal && !shownInterim && (
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                {isActive
                                    ? 'Belum ada ucapan yang terdengar.'
                                    : 'Tidak ada ucapan yang tercatat.'}
                            </p>
                        )}
                    </div>
                </div>

                {isSupported && status !== 'success' && (
                    <div className="mt-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                            Contoh perintah
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {suggestions.map((suggestion) => (
                                <li
                                    key={suggestion}
                                    className="rounded-full border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-900/30 px-3 py-1.5 text-sm font-medium text-teal-800 dark:text-teal-200"
                                >
                                    &ldquo;{suggestion}&rdquo;
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
                    {(status === 'error' || status === 'standby') && isSupported && (
                        <button
                            type="button"
                            onClick={onRestart}
                            className="flex-1 min-h-11 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                        >
                            <span className="icon-wrapper w-4 h-4 flex items-center justify-center">
                                <FaRedoAlt />
                            </span>
                            Coba Lagi
                        </button>
                    )}
                    <button
                        type="button"
                        ref={stopButtonRef}
                        onClick={onStop}
                        className={`flex-1 min-h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                            isActive
                                ? 'bg-red-700 hover:bg-red-800 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                        }`}
                    >
                        {isActive ? 'Berhenti' : 'Tutup'}
                    </button>
                </div>
            </section>
        </div>
    );
};
