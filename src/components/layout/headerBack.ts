export interface HeaderBackOverride {
  label: string;
  onBack: () => void;
}

let currentOverride: HeaderBackOverride | null = null;
const listeners = new Set<() => void>();

const notify = () => {
  listeners.forEach((listener) => listener());
};

export const registerHeaderBackOverride = (
  override: HeaderBackOverride,
): (() => void) => {
  currentOverride = override;
  notify();

  return () => {
    if (currentOverride !== override) return;
    currentOverride = null;
    notify();
  };
};

export const subscribeHeaderBackOverride = (
  listener: () => void,
): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getHeaderBackOverride = (): HeaderBackOverride | null =>
  currentOverride;
