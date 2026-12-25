import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { useLocalStorage } from './useLocalStorage.ts';

describe('useLocalStorage', () => {
  const storageMap = new Map<string, string>();
  const originalWindow = globalThis.window;

  beforeEach(() => {
    storageMap.clear();
    const mockLocalStorage = {
      getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
      setItem: vi.fn((key: string, val: string) => {
        storageMap.set(key, val);
      }),
      removeItem: vi.fn((key: string) => {
        storageMap.delete(key);
      }),
      clear: vi.fn(() => {
        storageMap.clear();
      }),
    };
    vi.stubGlobal('window', { localStorage: mockLocalStorage });
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      vi.unstubAllGlobals();
    } else {
      vi.stubGlobal('window', originalWindow);
    }
  });

  it('reads existing JSON value from localStorage', () => {
    storageMap.set('hede_roadmap_progress', JSON.stringify(['step-1']));
    let captured: string[] = [];

    function Harness() {
      const [val] = useLocalStorage<string[]>('hede_roadmap_progress', []);
      captured = val;
      return React.createElement('div', null, val.join(','));
    }

    const html = renderToString(React.createElement(Harness));
    expect(captured).toEqual(['step-1']);
    expect(html).toContain('step-1');
  });

  it('returns fallback inline array when key is absent without throwing', () => {
    let captured: string[] = [];

    function Harness() {
      const [val] = useLocalStorage<string[]>('missing_key', []);
      captured = val;
      return React.createElement('div', null, String(val.length));
    }

    renderToString(React.createElement(Harness));
    expect(captured).toEqual([]);
  });

  it('does not include initialValue in readValue/effect loop deps', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useLocalStorage.ts'),
      'utf-8'
    );
    expect(src).toContain('initialValueRef');
    expect(src).not.toContain('[key, initialValue]');
    expect(src).toContain('prevKeyRef');
  });
});
