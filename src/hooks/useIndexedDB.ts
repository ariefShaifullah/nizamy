import { useState, useEffect, useCallback, useRef } from 'react';
import { dbGet, dbSet } from '../services/db.service.ts';

/**
 * React hook backed by the shared db.service.ts IndexedDB connection
 * (with onblocked/onversionchange handling, replacing raw idb-keyval).
 */
export function useIndexedDB<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((val: T) => T)) => void, boolean] {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [loading, setLoading] = useState(true);
  const userMutatedRef = useRef(false);
  const latestValueRef = useRef<T>(initialValue);

  useEffect(() => {
    latestValueRef.current = storedValue;
  }, [storedValue]);

  useEffect(() => {
    let isMounted = true;
    userMutatedRef.current = false;

    const loadFromDB = async () => {
      try {
        const value = await dbGet<T>(key);
        if (isMounted && value !== undefined && !userMutatedRef.current) {
          setStoredValue(value);
          latestValueRef.current = value;
        }
      } catch (error) {
        console.error(`Error loading key "${key}" from IndexedDB:`, error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadFromDB();
    return () => {
      isMounted = false;
    };
  }, [key]);

  const setValue = useCallback(
    (value: T | ((val: T) => T)) => {
      userMutatedRef.current = true;
      const nextValue =
        value instanceof Function ? value(latestValueRef.current) : value;
      latestValueRef.current = nextValue;
      setStoredValue(nextValue);

      dbSet(key, nextValue).catch((err) => {
        console.error(`Error saving key "${key}" to IndexedDB:`, err);
      });
    },
    [key]
  );

  return [storedValue, setValue, loading];
}
