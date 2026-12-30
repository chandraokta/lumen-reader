export type BookFormat =
  | 'txt'
  | 'md'
  | 'html'
  | 'epub'
  | 'pdf'
  | 'cbz'
  | 'cbr'
  | 'docx'
  | 'odt'
  | 'rtf'
  | 'fb2'
  | 'chm'
  | 'image';

export type ReadingStatus = 'unread' | 'reading' | 'finished';

export interface Chapter {
  id: string;
  title: string;
  html: string;
  text: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  addedAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
  favorite: boolean;
  rating: number;
  tags: string[];
  description: string;
  series?: string;
  language?: string;
  publisher?: string;
  cover: string;
  coverPalette?: number;
  totalWords: number;
  totalChars: number;
  sourceName?: string;
  fileSize: number;
  fingerprint: string;
  finishedAt?: number;
  /** Number of pages for PDF / comics. */
  totalPages?: number;
  /** Binary content is kept in the separate `files` store. */
  hasFile?: boolean;
  /** Reflowable content is kept in the separate `contents` store. */
  hasContent?: boolean;
}

export interface BookContent {
  bookId: string;
  chapters: Chapter[];
}

export interface ComicPage {
  name: string;
  type: string;
  blob: Blob;
}

export interface BookFile {
  bookId: string;
  pdfData?: Blob;
  comicPages?: ComicPage[];
}

export interface ReadingProgress {
  bookId: string;
  percent: number;
  chapterIndex: number;
  chapterFrac: number;
  page?: number;
  updatedAt: number;
}

export type AnnotationType = 'highlight' | 'note' | 'bookmark';

export interface Annotation {
  id: string;
  bookId: string;
  type: AnnotationType;
  chapterIndex: number;
  startOffset?: number;
  endOffset?: number;
  excerpt: string;
  note?: string;
  color?: string;
  label?: string;
  chapterTitle?: string;
  percent: number;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  startedAt: number;
  endedAt: number;
  ms: number;
  pagesTurned: number;
  wordsRead: number;
}

export interface Catalog {
  id: string;
  name: string;
  url: string;
  builtin?: boolean;
}

export type ReaderThemeId = 'paper' | 'white' | 'sepia' | 'sage' | 'graphite' | 'black';
export type ReaderFontId = 'newsreader' | 'manrope' | 'georgia' | 'times' | 'mono';

export interface ReaderSettings {
  themeId: ReaderThemeId;
  fontId: ReaderFontId;
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  margin: number;
  alignment: 'left' | 'justify' | 'center';
  pageMode: 'pages' | 'scroll';
  dualPage: boolean;
  animatePages: boolean;
  brightness: number;
  warm: number;
  eink: boolean;
  ruler: boolean;
  rulerOpacity: number;
  bold: boolean;
  italic: boolean;
  publisherStyles: boolean;
  hyphenation: boolean;
  statusBar: boolean;
  showChapter: boolean;
  showRemaining: boolean;
  showClock: boolean;
  keepAwake: boolean;
  autoScrollSpeed: number;
  wpm: number;
}

export interface TtsSettings {
  rate: number;
  pitch: number;
  volume: number;
  voiceURI: string;
  sleepMinutes: number;
}

export interface AppSettings {
  themeMode: 'light' | 'dark' | 'auto';
  accent: string;
  libraryView: 'grid' | 'list';
  showProgressOnCover: boolean;
  confirmDelete: boolean;
  dailyGoalMinutes: number;
  reader: ReaderSettings;
  tts: TtsSettings;
  seeded: boolean;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  themeId: 'paper',
  fontId: 'newsreader',
  fontSize: 20,
  lineHeight: 1.72,
  paragraphSpacing: 1.05,
  margin: 72,
  alignment: 'left',
  pageMode: 'pages',
  dualPage: false,
  animatePages: true,
  brightness: 100,
  warm: 0,
  eink: false,
  ruler: false,
  rulerOpacity: 0.18,
  bold: false,
  italic: false,
  publisherStyles: false,
  hyphenation: false,
  statusBar: true,
  showChapter: true,
  showRemaining: true,
  showClock: true,
  keepAwake: false,
  autoScrollSpeed: 42,
  wpm: 240,
};

export const DEFAULT_TTS_SETTINGS: TtsSettings = {
  rate: 1,
  pitch: 1,
  volume: 1,
  voiceURI: '',
  sleepMinutes: 0,
};

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'light',
  accent: '#2d6a55',
  libraryView: 'grid',
  showProgressOnCover: true,
  confirmDelete: true,
  dailyGoalMinutes: 30,
  reader: DEFAULT_READER_SETTINGS,
  tts: DEFAULT_TTS_SETTINGS,
  seeded: false,
};

export type AppScreen =
  | 'home'
  | 'shelf'
  | 'notes'
  | 'stats'
  | 'discover'
  | 'settings';
