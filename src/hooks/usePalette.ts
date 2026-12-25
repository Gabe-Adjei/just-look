import { useState } from 'react';

export type Palette = 'light' | 'dark';
const KEY = 'just-look:palette';

export function usePalette() {
  const [palette, setPalette] = useState<Palette>(() => {
    try {
      return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  function togglePalette() {
    const next = palette === 'light' ? 'dark' : 'light';
    setPalette(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // The switch still works for this visit when storage is unavailable.
    }
  }
  return { palette, togglePalette };
}
