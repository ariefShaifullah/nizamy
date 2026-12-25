import React, { useCallback } from 'react';
import type { Heir } from '../../../types.ts';
import { FaPlus, FaMinus } from 'react-icons/fa';
import { audioService } from '../../../services/audio.service.ts';
import { useFaraidh } from '../context/FaraidhContext.tsx';

interface HeirInputProps {
  label: string;
  heirKey: Heir;
}

export const HeirInput: React.FC<HeirInputProps> = React.memo(({ label, heirKey }) => {
  const { heirs, dispatch } = useFaraidh();
  const count = heirs[heirKey];

  const onIncrement = useCallback(() => {
    audioService.playClick();
    dispatch({ type: 'INCREMENT', payload: heirKey });
  }, [dispatch, heirKey]);

  const onDecrement = useCallback(() => {
    if (count > 0) audioService.playClick();
    dispatch({ type: 'DECREMENT', payload: heirKey });
  }, [dispatch, heirKey, count]);

  const onManualChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const numVal = val === '' ? 0 : parseInt(val, 10);
    if (!isNaN(numVal)) {
        dispatch({ type: 'SET_COUNT', payload: { heir: heirKey, count: numVal } });
    }
  }, [dispatch, heirKey]);
  
  const isActive = count > 0;

  return (
    <div 
        className={`
            group flex items-center justify-between py-3 px-3 rounded-xl transition-all duration-300
            ${isActive 
                ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800' 
                : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-transparent'
            }
        `}
    >
      <div className="flex-1 pr-4 select-none">
          <span className={`text-sm font-medium transition-colors duration-200 ${
              isActive 
              ? 'text-blue-700 dark:text-blue-300 font-semibold' 
              : 'text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'
          }`}>
              {label}
          </span>
      </div>
      
      <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
        <button
          type="button"
          onClick={onDecrement}
          className={`
            w-11 h-11 flex items-center justify-center rounded-lg transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600
            ${count === 0 
              ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed' 
              : 'bg-white dark:bg-slate-800 text-red-600 border border-slate-200 dark:border-slate-700 hover:text-red-700'
            }
          `}
          disabled={count === 0}
          aria-label={`Kurangi jumlah ${label}`}
        >
          <span className="text-xs" aria-hidden="true"><FaMinus /></span>
        </button>
        
        <input
            type="number"
            min="0"
            value={count === 0 ? '' : count}
            onChange={onManualChange}
            placeholder="0"
            aria-label={`Jumlah ${label}`}
            className={`
                w-11 min-h-11 text-center font-mono text-base font-bold bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg
                [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none
                placeholder-slate-400 dark:placeholder-slate-600
                ${isActive ? 'text-teal-700 dark:text-teal-300' : 'text-slate-700 dark:text-slate-200'}
            `}
        />
        
        <button
          type="button"
          onClick={onIncrement}
          className="w-11 h-11 flex items-center justify-center rounded-lg bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 border border-slate-200 dark:border-slate-700 hover:bg-teal-50 dark:hover:bg-teal-950/40 active:scale-95 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          aria-label={`Tambah jumlah ${label}`}
        >
          <span className="text-xs" aria-hidden="true"><FaPlus /></span>
        </button>
      </div>
    </div>
  );
});