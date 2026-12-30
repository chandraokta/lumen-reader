import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Annotation,
  AppSettings,
  Book,
  BookContent,
  BookFile,
  Catalog,
  ReadingProgress,
  ReadingSession,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';

interface LumenDB extends DBSchema {
  books: { key: string; value: Book; indexes: { 'by-added': number; 'by-title': string } };
  contents: { key: string; value: BookContent };
  files: { key: string; value: BookFile };
  progress: { key: string; value: ReadingProgress };
  annotations: { key: string; value: Annotation; indexes: { 'by-book': string; 'by-created': number } };
  sessions: { key: string; value: ReadingSession; indexes: { 'by-book': string; 'by-started': number } };
  settings: { key: string; value: { key: string; value: AppSettings } };
  catalogs: { key: string; value: Catalog };
}

let dbPromise: Promise<IDBPDatabase<LumenDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<LumenDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LumenDB>('lumen-reader', 1, {
      upgrade(db) {
        const books = db.createObjectStore('books', { keyPath: 'id' });
        books.createIndex('by-added', 'addedAt');
        books.createIndex('by-title', 'title');
        db.createObjectStore('contents', { keyPath: 'bookId' });
        db.createObjectStore('files', { keyPath: 'bookId' });
        db.createObjectStore('progress', { keyPath: 'bookId' });
        const annotations = db.createObjectStore('annotations', { keyPath: 'id' });
        annotations.createIndex('by-book', 'bookId');
        annotations.createIndex('by-created', 'createdAt');
        const sessions = db.createObjectStore('sessions', { keyPath: 'id' });
        sessions.createIndex('by-book', 'bookId');
        sessions.createIndex('by-started', 'startedAt');
        db.createObjectStore('settings', { keyPath: 'key' });
        db.createObjectStore('catalogs', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

export async function getAllBooks(): Promise<Book[]> {
  const db = await getDB();
  const books = await db.getAll('books');
  return books.sort((a, b) => b.addedAt - a.addedAt);
}

export async function getBook(id: string): Promise<Book | undefined> {
  return (await getDB()).get('books', id);
}

export async function putBook(book: Book): Promise<void> {
  await (await getDB()).put('books', book);
}

export async function getContent(bookId: string): Promise<BookContent | undefined> {
  return (await getDB()).get('contents', bookId);
}

export async function putContent(content: BookContent): Promise<void> {
  await (await getDB()).put('contents', content);
}

export async function getFile(bookId: string): Promise<BookFile | undefined> {
  return (await getDB()).get('files', bookId);
}

export async function putFile(file: BookFile): Promise<void> {
  await (await getDB()).put('files', file);
}

export async function deleteBookDeep(bookId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'contents', 'files', 'progress', 'annotations', 'sessions'], 'readwrite');
  await tx.objectStore('books').delete(bookId);
  await tx.objectStore('contents').delete(bookId);
  await tx.objectStore('files').delete(bookId);
  await tx.objectStore('progress').delete(bookId);
  const annotationStore = tx.objectStore('annotations');
  const annotationIds = await annotationStore.index('by-book').getAllKeys(bookId);
  await Promise.all(annotationIds.map((id) => annotationStore.delete(id)));
  const sessionStore = tx.objectStore('sessions');
  const sessionIds = await sessionStore.index('by-book').getAllKeys(bookId);
  await Promise.all(sessionIds.map((id) => sessionStore.delete(id)));
  await tx.done;
}

export async function getAllProgress(): Promise<Record<string, ReadingProgress>> {
  const rows = await (await getDB()).getAll('progress');
  return Object.fromEntries(rows.map((p) => [p.bookId, p]));
}

export async function getProgress(bookId: string): Promise<ReadingProgress | undefined> {
  return (await getDB()).get('progress', bookId);
}

export async function saveProgress(progress: ReadingProgress): Promise<void> {
  await (await getDB()).put('progress', progress);
}

export async function getAllAnnotations(): Promise<Annotation[]> {
  const rows = await (await getDB()).getAll('annotations');
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

export async function putAnnotation(annotation: Annotation): Promise<void> {
  await (await getDB()).put('annotations', annotation);
}

export async function deleteAnnotation(id: string): Promise<void> {
  await (await getDB()).delete('annotations', id);
}

export async function getAllSessions(): Promise<ReadingSession[]> {
  const rows = await (await getDB()).getAll('sessions');
  return rows.sort((a, b) => a.startedAt - b.startedAt);
}

export async function putSession(session: ReadingSession): Promise<void> {
  await (await getDB()).put('sessions', session);
}

export async function clearSessions(): Promise<void> {
  await (await getDB()).clear('sessions');
}

export async function getSettings(): Promise<AppSettings> {
  const row = await (await getDB()).get('settings', 'app');
  if (!row) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...row.value,
    reader: { ...DEFAULT_SETTINGS.reader, ...row.value.reader },
    tts: { ...DEFAULT_SETTINGS.tts, ...row.value.tts },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await (await getDB()).put('settings', { key: 'app', value: settings });
}

export async function getCatalogs(): Promise<Catalog[]> {
  return (await getDB()).getAll('catalogs');
}

export async function putCatalog(catalog: Catalog): Promise<void> {
  await (await getDB()).put('catalogs', catalog);
}

export async function deleteCatalog(id: string): Promise<void> {
  await (await getDB()).delete('catalogs', id);
}

/** Used by the full backup restore. Records replace same-id entries. */
export async function restoreRecords(payload: {
  books: Book[];
  contents: BookContent[];
  files: BookFile[];
  progress: ReadingProgress[];
  annotations: Annotation[];
  sessions: ReadingSession[];
}): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'contents', 'files', 'progress', 'annotations', 'sessions'], 'readwrite');
  await Promise.all(payload.books.map((b) => tx.objectStore('books').put(b)));
  await Promise.all(payload.contents.map((c) => tx.objectStore('contents').put(c)));
  await Promise.all(payload.files.map((f) => tx.objectStore('files').put(f)));
  await Promise.all(payload.progress.map((p) => tx.objectStore('progress').put(p)));
  await Promise.all(payload.annotations.map((a) => tx.objectStore('annotations').put(a)));
  await Promise.all(payload.sessions.map((s) => tx.objectStore('sessions').put(s)));
  await tx.done;
}

export async function clearLibrary(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'contents', 'files', 'progress', 'annotations', 'sessions'], 'readwrite');
  await Promise.all([
    tx.objectStore('books').clear(),
    tx.objectStore('contents').clear(),
    tx.objectStore('files').clear(),
    tx.objectStore('progress').clear(),
    tx.objectStore('annotations').clear(),
    tx.objectStore('sessions').clear(),
  ]);
  await tx.done;
}
