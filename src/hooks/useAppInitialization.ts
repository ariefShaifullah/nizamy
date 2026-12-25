import { useEffect } from 'react';
import { usePWA } from './usePWA.ts';
import { useHafalanReminder } from './useHafalanReminder.ts';
import { migrateFromLocalStorage } from '../services/db.service.ts';

/**
 * Hook to handle global application side-effects and initializations.
 * Page metadata is managed exclusively by <PageHead /> to avoid duplicate hooks.
 */
export const useAppInitialization = () => {
  const { needRefresh, updateServiceWorker } = usePWA();
  useHafalanReminder();

  useEffect(() => {
    migrateFromLocalStorage().catch(err =>
      console.error('Data migration failed:', err)
    );
  }, []);

  return {
    needRefresh,
    updateServiceWorker,
  };
};
