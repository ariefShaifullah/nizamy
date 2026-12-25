import React, { useState } from 'react';
import { HeirsForm } from './components/HeirsForm.tsx';
import { ResultsDisplay } from './components/ResultsDisplay.tsx';
import { HistoryPanel } from './components/HistoryPanel.tsx';
import { FAQ } from '../../components/ui/FAQ.tsx';
import { FARAIDH_FAQ } from './constants.ts';
import { FaraidhProvider, useFaraidh } from './context/FaraidhContext.tsx';
import { FaPen, FaChartPie, FaHistory } from 'react-icons/fa';

type FaraidhTab = 'input' | 'result' | 'history';

// Inner Component that consumes the context
const FaraidhContent: React.FC<{ 
    activeTab: FaraidhTab; 
    setActiveTab: (tab: FaraidhTab) => void 
}> = ({ activeTab, setActiveTab }) => {
    // Consume Context (No more passing props down!)
    const { 
        result, 
        deceasedGender, 
        history, 
        loadFromHistory, 
        clearHistory 
    } = useFaraidh();

    const switchTab = (tab: FaraidhTab) => {
        setActiveTab(tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <div className="max-w-screen-2xl mx-auto pb-0 lg:pb-16 animate-fade-in px-0 md:px-6">
            {/* Desktop Header */}
            <div className="text-center mb-6 lg:mb-12">
                <div className="inline-flex items-center justify-center p-2 mb-2">
                    <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                        Kalkulator Waris Islam (Faraidh)
                    </h1>
                </div>
                <p className="max-w-2xl mx-auto text-base md:text-lg text-slate-600 dark:text-slate-300 px-4">
                    Hitung pembagian harta waris secara deterministik, transparan, dan disertai rujukan dalil.
                </p>
            </div>

            <div className="flex flex-col lg:flex-row gap-8 lg:gap-12 items-start mt-4 lg:mt-0 relative">
                <div className={`flex-1 w-full min-w-0 ${activeTab === 'input' ? 'block' : 'hidden lg:block'}`}>
                    {/* Components now consume context internally */}
                    <HeirsForm />
                    
                    <div className="hidden lg:block mt-10">
                        <HistoryPanel history={history} onLoad={loadFromHistory} onClear={clearHistory} />
                    </div>
                </div>
                
                <div className={`w-full lg:w-[480px] xl:w-[580px] shrink-0 ${activeTab === 'result' ? 'block' : 'hidden lg:block'}`}>
                    <div className="lg:sticky lg:top-28 transition-all duration-300 pb-24 lg:pb-0 space-y-6">
                        <ResultsDisplay result={result} deceasedGender={deceasedGender} />
                    </div>
                </div>

                <div className={`w-full lg:hidden ${activeTab === 'history' ? 'block' : 'hidden'} pb-24`}>
                    <HistoryPanel history={history} onLoad={loadFromHistory} onClear={clearHistory} />
                    {history.length === 0 && (
                        <div className="text-center py-12 text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700 mx-4">
                            Belum ada riwayat perhitungan.
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-12 lg:mt-20 pb-24 lg:pb-0 border-t border-slate-200 dark:border-slate-700 pt-10">
                <FAQ 
                    title="Pertanyaan Umum (FAQ) Waris"
                    subtitle="Temukan jawaban atas pertanyaan umum seputar hukum Faraidh dan cara pembagiannya."
                    data={FARAIDH_FAQ}
                />
            </div>

            {/* Mobile Bottom Navigation */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2 px-4 z-navigation flex justify-between items-center">
                <button 
                    type="button"
                    onClick={() => switchTab('input')}
                    className={`flex flex-col items-center justify-center min-h-11 p-2 rounded-xl transition-colors flex-1 ${
                        activeTab === 'input' 
                        ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60' 
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <span className="icon-wrapper w-5 h-5 mb-1" aria-hidden="true"><FaPen /></span>
                    <span className="text-[11px] font-bold">Input</span>
                </button>
                
                <button 
                    type="button"
                    onClick={() => switchTab('result')}
                    className={`flex flex-col items-center justify-center min-h-11 p-2 rounded-xl transition-colors flex-1 mx-2 ${
                        activeTab === 'result' 
                        ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60' 
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <div className="relative">
                        <span className="icon-wrapper w-5 h-5 mb-1 flex items-center justify-center" aria-hidden="true"><FaChartPie /></span>
                        {result && (
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-500 rounded-full border border-white dark:border-slate-900" aria-hidden="true"></span>
                        )}
                    </div>
                    <span className="text-[11px] font-bold">Hasil</span>
                </button>

                <button 
                    type="button"
                    onClick={() => switchTab('history')}
                    className={`flex flex-col items-center justify-center min-h-11 p-2 rounded-xl transition-colors flex-1 ${
                        activeTab === 'history' 
                        ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60' 
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                >
                    <span className="icon-wrapper w-5 h-5 mb-1" aria-hidden="true"><FaHistory /></span>
                    <span className="text-[11px] font-bold">Riwayat</span>
                </button>
            </div>
        </div>
    );
};

// Main Component - Wrapper for Provider
const FaraidhCalculator: React.FC = () => {
    const [activeTab, setActiveTab] = useState<FaraidhTab>('input');

    return (
        <FaraidhProvider setActiveTab={setActiveTab}>
            <FaraidhContent activeTab={activeTab} setActiveTab={setActiveTab} />
        </FaraidhProvider>
    );
};

export default FaraidhCalculator;