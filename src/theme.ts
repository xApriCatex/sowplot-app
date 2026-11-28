import { Platform, useColorScheme } from 'react-native';

// Potting shed: kraft-paper seed packets and string-tag labels, inked in leaf green. It follows the phone's light or
// dark setting. Every text colour passes 4.5:1 on the background it sits on.
export const LIGHT = {
  bg: '#f4efe3',
  card: '#fcf9f2',
  cardHigh: '#e9e2d2',
  line: '#d8cfbb',
  text: '#1e1c17',
  muted: '#5a554a', // 6.6:1 on bg
  faint: '#686254', // 5.3:1 on bg
  accent: '#2f6b2a', // leaf green, 6.3:1 on bg
  accentText: '#fbf7ee',
  link: '#2f6b2a',
  danger: '#a3402f',
  /** An empty square of a bed: bare soil. */
  soil: '#e2d6bf',
  soilLine: '#c9b99b',
  scheme: 'light' as 'light' | 'dark',
  /**
   * Square colours by crop family (index = Crop.tint): herbs, leaves, pods and vines, roots, sun crops, beets,
   * fruiting crops. Each pair is a fill and its text, 4.5:1 or better.
   */
  tints: [
    ['#cfe0c8', '#1f3a1b'], // herbs: sage
    ['#b9dba5', '#173612'], // leaves: lettuce green
    ['#dbe3a0', '#353a0d'], // pods and vines: pea green
    ['#f0c9a0', '#4a2808'], // roots: carrot
    ['#f4dc8a', '#47360a'], // sun crops: corn and squash
    ['#e8bfd2', '#4d1631'], // beets and chard
    ['#f2b8ac', '#521a10'], // fruiting crops: tomato red
  ] as [string, string][],
};

export type Palette = typeof LIGHT;

export const DARK: Palette = {
  bg: '#141611', card: '#1d201a', cardHigh: '#282c24', line: '#343a30', text: '#ecebe3', muted: '#a8aa9e', faint: '#909387',
  accent: '#8fca7e', accentText: '#0f1c0b', link: '#a5d896', danger: '#e39d8f', soil: '#2a261f', soilLine: '#3d372d', scheme: 'dark',
  tints: [
    ['#3a4a36', '#e2eedd'], ['#2f4d24', '#dff2d2'], ['#454c1d', '#eef2c9'], ['#5a3a1c', '#fbe3cc'],
    ['#55461b', '#f9ecc0'], ['#552a3e', '#f7dbe7'], ['#5e2a22', '#fadad3'],
  ],
};

/** The browser preview can be forced to one look for screenshots (tools set sowplot.scheme). */
function forced(): 'light' | 'dark' | null {
  if (Platform.OS !== 'web') return null;
  try { const v = localStorage.getItem('sowplot.scheme'); return v === 'light' || v === 'dark' ? v : null; } catch { return null; }
}

export function useC(): Palette {
  const s = useColorScheme();
  return (forced() ?? s) === 'dark' ? DARK : LIGHT;
}

/** A crop's square colours, [fill, text]; an unknown tint falls back to the first. */
export const tintOf = (c: Palette, tint: number): [string, string] => c.tints[tint] ?? c.tints[0];

/** Styles that follow the palette: const useSt = themed(c => StyleSheet.create({...})); then const st = useSt(); */
export function themed<T>(make: (c: Palette) => T): () => T {
  const cache = new Map<Palette, T>();
  return () => {
    const c = useC();
    if (!cache.has(c)) cache.set(c, make(c));
    return cache.get(c)!;
  };
}

export const F = {
  serif: Platform.select({ ios: 'ui-serif', web: 'Georgia, "Times New Roman", serif', default: 'serif' }),
  sans: Platform.select({ ios: 'system-ui', web: '-apple-system, "Segoe UI", Roboto, Arial, sans-serif', default: 'normal' }),
};

/** Fixed-width digits so counts line up. */
export const NUM = { fontVariant: ['tabular-nums' as const] };

export const S = { xs: 4, s: 8, m: 16, l: 24, xl: 32 };
