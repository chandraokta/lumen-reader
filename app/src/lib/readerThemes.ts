import type { ReaderFontId, ReaderThemeId } from '../types';

export interface ReaderTheme {
  id: ReaderThemeId;
  name: string;
  bg: string;
  fg: string;
  muted: string;
  surface: string;
  line: string;
  accent: string;
  selection: string;
}

export const READER_THEMES: Record<ReaderThemeId, ReaderTheme> = {
  paper: { id: 'paper', name: 'Kertas', bg: '#f5ecd9', fg: '#3b3228', muted: '#8a7a65', surface: 'rgba(247,240,225,.92)', line: 'rgba(59,50,40,.14)', accent: '#9b5b32', selection: 'rgba(215,160,90,.35)' },
  white: { id: 'white', name: 'Putih', bg: '#fffefb', fg: '#202522', muted: '#818780', surface: 'rgba(255,254,251,.94)', line: 'rgba(32,37,34,.12)', accent: '#2c6a55', selection: 'rgba(120,190,160,.35)' },
  sepia: { id: 'sepia', name: 'Sepia', bg: '#e8d6b4', fg: '#49351f', muted: '#8a7457', surface: 'rgba(235,219,190,.93)', line: 'rgba(73,53,31,.16)', accent: '#8d5224', selection: 'rgba(190,130,60,.3)' },
  sage: { id: 'sage', name: 'Sage', bg: '#dfe8d8', fg: '#263c31', muted: '#6f8577', surface: 'rgba(226,235,220,.93)', line: 'rgba(38,60,49,.14)', accent: '#3e725c', selection: 'rgba(110,170,130,.34)' },
  graphite: { id: 'graphite', name: 'Grafit', bg: '#1b2020', fg: '#d7d4c8', muted: '#959d98', surface: 'rgba(28,34,34,.93)', line: 'rgba(215,212,200,.13)', accent: '#d3a96a', selection: 'rgba(211,169,106,.34)' },
  black: { id: 'black', name: 'AMOLED', bg: '#000000', fg: '#d5d5cf', muted: '#8e9691', surface: 'rgba(10,12,12,.94)', line: 'rgba(213,213,207,.16)', accent: '#dbb16e', selection: 'rgba(219,177,110,.36)' },
};

export const FONT_STACKS: Record<ReaderFontId, string> = {
  newsreader: '"Newsreader Variable", "Newsreader", Georgia, serif',
  manrope: '"Manrope Variable", "Manrope", system-ui, sans-serif',
  georgia: 'Georgia, "Times New Roman", serif',
  times: '"Times New Roman", Times, serif',
  mono: '"Cascadia Mono", "Courier New", monospace',
};

export const HIGHLIGHT_COLORS: Array<{ id: string; name: string; css: string }> = [
  { id: 'amber', name: 'Kuning', css: '#f1d17d' },
  { id: 'leaf', name: 'Hijau daun', css: '#b8d99a' },
  { id: 'rose', name: 'Merah muda', css: '#efb2ae' },
  { id: 'sky', name: 'Biru langit', css: '#acd0e8' },
  { id: 'violet', name: 'Ungu', css: '#cdb9e8' },
];
