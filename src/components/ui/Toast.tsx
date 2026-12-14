import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { FaCheckCircle, FaExclamationTriangle, FaInfoCircle, FaTimes } from 'react-icons/fa';

type ToastType = 'success' | 'error' | 'info';

interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

// One toast at a time, shown briefly. Extra toasts wait in a short queue
// instead of stacking over the content and the bottom navigation.
const TOAST_DURATION_MS = 2500;
const MAX_QUEUED_TOASTS = 2;

const isModalOpen = () =>
  typeof document !== 'undefined' &&
  document.querySelector('[aria-modal="true"]') !== null;

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [current, setCurrent] = useState<ToastMessage | null>(null);
  const [queue, setQueue] = useState<ToastMessage[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRef = useRef<ToastMessage | null>(null);
  currentRef.current = current;

  // A toast never sits on top of a modal such as the tutorial. While a
  // modal is open the toast waits, then shows once the modal closes.
  useEffect(() => {
    const check = () => setModalOpen(isModalOpen());
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissCurrent = useCallback(() => {
    clearTimer();
    setCurrent(null);
  }, [clearTimer]);

  // Pause the visible toast back into the front of the queue when a
  // modal opens over it, so it is not lost and not layered above.
  useEffect(() => {
    if (modalOpen && currentRef.current) {
      const paused = currentRef.current;
      clearTimer();
      setCurrent(null);
      setQueue((prev) => [paused, ...prev].slice(0, MAX_QUEUED_TOASTS));
    }
  }, [modalOpen, clearTimer]);

  // Show the next queued toast when the slot is free and no modal is open.
  useEffect(() => {
    if (current || modalOpen || queue.length === 0) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    setCurrent(next);
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setCurrent(null);
    }, TOAST_DURATION_MS);
  }, [current, modalOpen, queue, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const text = message.trim();
    if (!text) return;
    setQueue((prev) => {
      // The same message twice in a row is one event, not two toasts.
      if (currentRef.current?.message === text) return prev;
      if (prev.some((toast) => toast.message === text)) return prev;
      const toast: ToastMessage = {
        id: Math.random().toString(36).slice(2, 11),
        message: text,
        type,
      };
      return [...prev, toast].slice(-MAX_QUEUED_TOASTS);
    });
  }, []);

  const icon =
    current?.type === 'success' ? (
      <FaCheckCircle aria-hidden="true" />
    ) : current?.type === 'error' ? (
      <FaExclamationTriangle aria-hidden="true" />
    ) : (
      <FaInfoCircle aria-hidden="true" />
    );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {current && !modalOpen && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-toast flex justify-center px-4 lg:bottom-6"
          role="status"
          aria-live="polite"
        >
          <div
            className={`pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl py-1.5 pl-4 pr-1.5 shadow-xl animate-fade-in-up ${
              current.type === 'success'
                ? 'bg-emerald-700 text-white'
                : current.type === 'error'
                  ? 'bg-red-700 text-white'
                  : 'bg-slate-800 text-white'
            }`}
          >
            <span className="icon-wrapper flex h-5 w-5 shrink-0 items-center justify-center">
              {icon}
            </span>
            <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-snug line-clamp-3">
              {current.message}
            </span>
            <button
              type="button"
              onClick={dismissCurrent}
              aria-label="Tutup pemberitahuan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full opacity-80 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="icon-wrapper flex h-4 w-4 items-center justify-center">
                <FaTimes aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};
