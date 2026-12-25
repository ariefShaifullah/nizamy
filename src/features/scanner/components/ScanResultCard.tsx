import React from 'react';
import type { ScanResult } from '../../../types.ts';
import {
  FaCheckCircle,
  FaExclamationTriangle,
  FaTimesCircle,
  FaQuestionCircle,
  FaRedo,
  FaInfoCircle,
  FaExternalLinkAlt,
} from 'react-icons/fa';

interface ScanResultCardProps {
  result: ScanResult;
  onReset: () => void;
}

export const ScanResultCard: React.FC<ScanResultCardProps> = ({ result, onReset }) => {
  const config = {
    halal: {
      color: 'bg-teal-700',
      textColor: 'text-teal-800 dark:text-teal-300',
      borderColor: 'border-teal-200 dark:border-teal-800',
      icon: <FaCheckCircle />,
      label: 'Tidak Terdeteksi Bahan Kritis',
    },
    syubhat: {
      color: 'bg-amber-600',
      textColor: 'text-amber-800 dark:text-amber-300',
      borderColor: 'border-amber-200 dark:border-amber-800',
      icon: <FaExclamationTriangle />,
      label: 'Ada Bahan Perlu Dipastikan',
    },
    haram: {
      color: 'bg-red-700',
      textColor: 'text-red-800 dark:text-red-300',
      borderColor: 'border-red-200 dark:border-red-800',
      icon: <FaTimesCircle />,
      label: 'Terdeteksi Bahan Non-Halal',
    },
    unknown: {
      color: 'bg-slate-600',
      textColor: 'text-slate-700 dark:text-slate-300',
      borderColor: 'border-slate-300 dark:border-slate-700',
      icon: <FaQuestionCircle />,
      label: 'Teks Kemasan Belum Terbaca',
    },
  }[result.status];

  const criticalIngredients = result.ingredients.filter((i) => i.status === 'critical');
  const warningIngredients = result.ingredients.filter((i) => i.status === 'warning');

  return (
    <div className="w-full max-w-md mx-auto px-2 pb-6">
      <div className={`rounded-2xl bg-white dark:bg-slate-900 border ${config.borderColor} text-center p-6`}>
        <div className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center text-white mb-4 ${config.color}`} aria-hidden="true">
          <span className="text-2xl">{config.icon}</span>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
          Pemeriksaan Komposisi (Eksperimental)
        </p>
        <h2 className={`text-xl font-bold ${config.textColor} mb-1`}>
          {config.label}
        </h2>
        <p className="text-slate-900 dark:text-white font-semibold text-base mb-4">
          {result.productName || 'Analisis Selesai'}
        </p>

        <div className="mb-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-left text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
          <p className="font-bold mb-1">Batas Wewenang</p>
          <p>
            Pembacaan ini memakai model bahasa otomatis untuk membantu membaca teks kemasan dan <strong>bukan sertifikasi atau fatwa halal resmi</strong>. Selalu pastikan status kehalalan melalui logo halal dan situs resmi BPJPH.
          </p>
          <a
            href="https://bpjph.halal.go.id/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-2 font-semibold text-teal-800 dark:text-teal-300 underline"
          >
            Cek Resmi di BPJPH <FaExternalLinkAlt className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed text-left border border-slate-200 dark:border-slate-700">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Catatan Pembacaan Teks
          </p>
          <p>{result.reasoning}</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 justify-center">
          {result.detectedLogos.length > 0
            ? result.detectedLogos.map((logo, idx) => (
              <span
                key={idx}
                className="px-3 py-1 bg-teal-700 text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
              >
                <FaCheckCircle aria-hidden="true" />
                Tampak Logo {logo} (verifikasi fisik)
              </span>
            ))
            : result.status !== 'unknown' && (
              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5">
                <FaInfoCircle aria-hidden="true" />
                Logo halal tidak terbaca di foto
              </span>
            )}
        </div>
      </div>

      {(criticalIngredients.length > 0 || warningIngredients.length > 0) && (
        <div className="mt-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm mb-3">
            Rincian Bahan Terbaca
          </h3>
          <div className="space-y-2.5">
            {criticalIngredients.map((item, idx) => (
              <div
                key={`crit-${idx}`}
                className="flex justify-between items-start gap-3 p-3 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-900/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-red-800 dark:text-red-300 text-sm break-words">
                    {item.name}
                  </p>
                  <p className="text-xs text-red-700 dark:text-red-300/90 mt-0.5">
                    {item.reason || 'Perlu dihindari bila sesuai label'}
                  </p>
                </div>
                <FaTimesCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              </div>
            ))}
            {warningIngredients.map((item, idx) => (
              <div
                key={`warn-${idx}`}
                className="flex justify-between items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-amber-900 dark:text-amber-300 text-sm break-words">
                    {item.name}
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                    {item.reason || 'Sumber bahan perlu dipastikan'}
                  </p>
                </div>
                <FaExclamationTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <button
          type="button"
          onClick={onReset}
          className="w-full min-h-12 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-sm transition-colors inline-flex items-center justify-center gap-2"
        >
          <FaRedo aria-hidden="true" />
          Pindai Kemasan Lain
        </button>
      </div>
    </div>
  );
};
