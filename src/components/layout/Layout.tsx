import React, { useEffect, useState, useSyncExternalStore } from 'react';
// @ts-ignore
import { useLocation, Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext.tsx';
import { GlobalSettings } from '../../features/settings/components/GlobalSettings.tsx';
import { LegalModal, type LegalType } from '../../features/settings/components/LegalModal.tsx';
import { VoiceAssistant } from '../ui/VoiceAssistant.tsx';
import { useNizamyVoice } from '../../hooks/useNizamyVoice.ts';
import {
    getHeaderBackOverride,
    subscribeHeaderBackOverride,
} from './headerBack.ts';
import { FaSun, FaMoon, FaCog, FaArrowLeft, FaShieldAlt, FaFileContract, FaMicrophone, FaMicrophoneSlash } from 'react-icons/fa';

export const Header: React.FC = () => {
    const { toggleTheme, isDark } = useTheme();
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    // Asisten Suara. State hanya hidup di memori, tidak pernah disimpan,
    // jadi reload dan Reset Total selalu kembali ke state mati.
    const {
        isListening,
        isActive: isVoiceActive,
        status,
        transcript,
        interimTranscript,
        finalTranscript,
        feedback,
        errorMessage,
        startListening,
        stopListening,
        isSupported,
    } = useNizamyVoice();

    // Reset Total di Pengaturan mengumumkan dirinya lewat event ini
    // supaya mikrofon ikut mati sebelum halaman dimuat ulang.
    useEffect(() => {
        const handleReset = () => stopListening();
        window.addEventListener('nizamy:reset-total', handleReset);
        return () => window.removeEventListener('nizamy:reset-total', handleReset);
    }, [stopListening]);

    const location = useLocation();
    const isHome = location.pathname === '/';
    const registeredBackOverride = useSyncExternalStore(
        subscribeHeaderBackOverride,
        getHeaderBackOverride,
        getHeaderBackOverride,
    );
    // A hafalan session registers its dashboard as the one level up.
    // The route guard keeps this override from ever changing the
    // header on another page, even during an unmount race.
    const backOverride = location.pathname.startsWith('/hafalan')
        ? registeredBackOverride
        : null;

    // Satu warna teal untuk semua halaman, sesuai DESIGN.md.
    const titleColor = 'text-teal-600 dark:text-teal-400';

    // Simple subtitle map
    const subtitleMap: Record<string, string> = {
        '/zakat': 'Kalkulator Zakat',
        '/faraidh': 'Kalkulator Waris',
        '/hafalan': 'Hafalan Quran',
        '/mushaf': 'Al-Quran',
        '/hede': 'Cek Finansial',
        '/amal': 'Amal Yaumi',
        '/sholat': 'Jadwal Sholat',
        '/scanner': 'Cek Halal',
    };
    const subtitle = Object.entries(subtitleMap).find(([path]) => location.pathname.includes(path))?.[1] || '';

    const logoStyle = {
        maskImage: 'url("/images/logo_nizamy.png?v=6")',
        WebkitMaskImage: 'url("/images/logo_nizamy.png?v=6")',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center'
    };

    const voiceButtonLabel =
        status === 'listening'
            ? 'Asisten Suara sedang mendengarkan. Ketuk untuk berhenti.'
            : status === 'processing'
              ? 'Asisten Suara sedang memproses perintah. Ketuk untuk berhenti.'
              : 'Nyalakan Asisten Suara';

    const handleVoiceToggle = () => {
        if (isVoiceActive) {
            stopListening();
        } else {
            startListening();
        }
    };

    const handleToggle = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        toggleTheme();
    };

    return (
        <>
            <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg fixed top-0 left-0 right-0 z-header border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 pt-[env(safe-area-inset-top)]">
                <div className="container mx-auto px-4 py-2.5 md:py-3 flex justify-between items-center">
                    <Link
                        to={backOverride ? '/hafalan' : '/'}
                        aria-label={backOverride ? backOverride.label : 'NIZAMY, kembali ke Beranda'}
                        onClick={backOverride ? (event) => {
                            event.preventDefault();
                            backOverride.onBack();
                        } : undefined}
                        className="flex items-center space-x-2.5 hover:opacity-80 transition-opacity min-w-0 min-h-11 rounded-xl"
                    >
                        <div className="md:hidden shrink-0">
                            {isHome ? (
                                <div
                                    className="w-9 h-9 bg-teal-600 dark:bg-teal-400 transition-colors"
                                    style={logoStyle}
                                />
                            ) : (
                                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                                    <span className="icon-wrapper w-3.5 h-3.5 flex items-center justify-center"><FaArrowLeft /></span>
                                </div>
                            )}
                        </div>

                        <div
                            className="hidden md:block w-10 h-10 bg-teal-600 dark:bg-teal-400 transition-colors"
                            style={logoStyle}
                        />

                        <div className="text-left min-w-0">
                            <p className={`text-base md:text-xl font-extrabold tracking-tight leading-none ${titleColor}`}>NIZAMY</p>
                            {!isHome && (
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 uppercase tracking-wider font-semibold mt-0.5 truncate max-w-[140px] md:max-w-none">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </Link>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* Pemicu Asisten Suara. Selalu tampil: bila peramban
                            tidak mendukung, panel menjelaskan dengan jujur. */}
                        <button
                            type="button"
                            onClick={handleVoiceToggle}
                            aria-pressed={isVoiceActive}
                            aria-label={voiceButtonLabel}
                            title="Asisten Suara"
                            className={`min-w-11 h-11 px-3 rounded-xl border transition-colors flex items-center justify-center gap-2 active:scale-95 ${
                                isVoiceActive
                                    ? 'bg-teal-700 dark:bg-teal-600 text-white border-teal-700 dark:border-teal-600 shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
                            }`}
                        >
                            <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true">
                                {status === 'processing' ? (
                                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                ) : isVoiceActive ? (
                                    <FaMicrophone />
                                ) : (
                                    <FaMicrophoneSlash />
                                )}
                            </span>
                            <span className="hidden sm:inline text-xs font-bold">
                                {status === 'listening'
                                    ? 'Mendengarkan'
                                    : status === 'processing'
                                      ? 'Memproses'
                                      : 'Asisten Suara'}
                            </span>
                        </button>

                        {/* Theme Toggle */}
                        <button
                            onClick={handleToggle}
                            className="w-11 h-11 flex rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors items-center justify-center active:scale-95"
                            aria-label={isDark ? "Ubah ke Mode Terang" : "Ubah ke Mode Gelap"}
                        >
                            {isDark ? (
                                <div className="text-yellow-500 icon-wrapper w-4 h-4 flex items-center justify-center"><FaSun /></div>
                            ) : (
                                <div className="text-slate-600 dark:text-slate-300 icon-wrapper w-4 h-4 flex items-center justify-center"><FaMoon /></div>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                stopListening();
                                setIsSettingsOpen(true);
                            }}
                            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center active:scale-95"
                            aria-label="Pengaturan Aplikasi"
                        >
                            <span className="icon-wrapper w-4 h-4 flex items-center justify-center"><FaCog /></span>
                        </button>
                    </div>
                </div>
            </header>

            {isSettingsOpen && <GlobalSettings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />}

            <VoiceAssistant
                isListening={isListening}
                status={status}
                transcript={transcript}
                interimTranscript={interimTranscript}
                finalTranscript={finalTranscript}
                feedback={feedback}
                errorMessage={errorMessage}
                isSupported={isSupported}
                onStop={stopListening}
                onRestart={startListening}
            />
        </>
    );
};

export const Footer: React.FC = () => {
    const [legalType, setLegalType] = useState<LegalType>(null);

    return (
        <>
            <footer className="hidden md:block text-center py-6 mt-12 border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 transition-colors duration-200">
                <div className="container mx-auto px-4">
                    <div className="flex justify-center gap-2 mb-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                        <button
                            onClick={() => setLegalType('terms')}
                            className="min-h-11 px-3 rounded-lg hover:text-teal-700 dark:hover:text-teal-300 transition-colors flex items-center gap-1.5"
                        >
                            <span className="icon-wrapper w-3 h-3"><FaFileContract /></span> Syarat & Ketentuan
                        </button>
                        <button
                            onClick={() => setLegalType('privacy')}
                            className="min-h-11 px-3 rounded-lg hover:text-teal-700 dark:hover:text-teal-300 transition-colors flex items-center gap-1.5"
                        >
                            <span className="icon-wrapper w-3 h-3"><FaShieldAlt /></span> Kebijakan Privasi
                        </button>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 text-[13px]">
                        &copy; {new Date().getFullYear()} NIZAMY <span className="hidden sm:inline">· Suite Aplikasi Islam</span>
                    </p>
                </div>
            </footer>

            <LegalModal type={legalType} onClose={() => setLegalType(null)} />
        </>
    );
};