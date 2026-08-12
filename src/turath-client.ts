import {
  getAuthor as sdkGetAuthor,
  getBookFile as sdkGetBookFile,
  getBookInfo as sdkGetBookInfo,
  getPage as sdkGetPage,
  search as sdkSearch,
  type SearchOptions,
} from 'turath-sdk';
import { TurathCache } from './turath-cache.js';

const API_BASE_URL = 'https://api.turath.io/';
const FILES_BASE_URL = 'https://files.turath.io/books/';
const API_VERSION = 3;

export type AuthorResult = Awaited<ReturnType<typeof sdkGetAuthor>>;
export type BookInfoResult = Awaited<ReturnType<typeof sdkGetBookInfo>>;
export type BookFileResult = Awaited<ReturnType<typeof sdkGetBookFile>>;
export type PageResult = Awaited<ReturnType<typeof sdkGetPage>>;
export type TurathSearchResults = Awaited<ReturnType<typeof sdkSearch>>;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

export const turathCache = new TurathCache({
  ttlMs: envInt('TURATH_CACHE_TTL_MS', 30 * 24 * 60 * 60 * 1000),
  directory: process.env.TURATH_CACHE_DIR || undefined,
  maxEntries: envInt('TURATH_CACHE_MAX_ENTRIES', 5000),
});

function apiUrl(path: string, params: Record<string, number | string>): string {
  const url = new URL(path.startsWith('/') ? path.slice(1) : path, API_BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export function authorUrl(id: number): string {
  return apiUrl('/author', { id, ver: API_VERSION });
}

export function bookInfoUrl(id: number): string {
  return apiUrl('/book', { id, include: 'indexes', ver: API_VERSION });
}

export function bookFileUrl(id: number): string {
  return new URL(`${id}.json`, FILES_BASE_URL).toString();
}

export function pageUrl(bookId: number, pageNumber: number): string {
  return apiUrl('/page', { book_id: bookId, pg: pageNumber, ver: API_VERSION });
}

export function searchUrl(query: string, options: SearchOptions = {}): string {
  const params: Record<string, number | string> = { q: query, ver: API_VERSION };
  if (options.author !== undefined) params.author = options.author;
  if (options.book !== undefined) params.book = options.book;
  if (options.category !== undefined) params.cat_id = options.category;
  if (options.page !== undefined) params.page = options.page;
  if (options.precision !== undefined) params.precision = options.precision;
  if (options.sortField !== undefined) params.sort = options.sortField;
  return apiUrl('/search', params);
}

interface AuthorRecord {
  id: number;
  is_deleted: string;
  name: string;
  biography: string;
  death: string;
}

/**
 * Fetches the raw author record directly from the turath.io API.
 * The published `turath-sdk@1.1.0` `getAuthor` helper destructures an
 * `info` field that the `/author` endpoint does not return (the API returns
 * `biography`/`name`/`death` instead), so it always throws "not found" for
 * valid authors. We fall back to this request and normalize the biography
 * into the SDK's documented `{ info }` shape.
 */
async function fetchAuthorRecord(id: number): Promise<AuthorRecord> {
  const response = await fetch(authorUrl(id), { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Author ${id} not found`);
  }
  const record = (await response.json()) as Partial<AuthorRecord>;
  if (!record.biography) {
    // The API returns 200 with an empty object for unknown authors.
    throw new Error(`Author ${id} not found`);
  }
  return record as AuthorRecord;
}

export async function fetchAuthor(id: number): Promise<AuthorResult> {
  return turathCache.getOrSet(`author:${id}`, async (): Promise<AuthorResult> => {
    try {
      return await sdkGetAuthor(id);
    } catch {
      // The SDK's own helper is broken for the current API shape; recover
      // by reading the endpoint directly. Throws "Author {id} not found"
      // when the author genuinely does not exist.
      const record = await fetchAuthorRecord(id);
      return { info: record.biography };
    }
  });
}

export async function fetchBookInfo(id: number): Promise<BookInfoResult> {
  return turathCache.getOrSet(`book-info:${id}`, () => sdkGetBookInfo(id));
}

export async function fetchBookFile(id: number): Promise<BookFileResult> {
  return turathCache.getOrSet(`book-file:${id}`, () => sdkGetBookFile(id));
}

export async function fetchPage(bookId: number, pageNumber: number): Promise<PageResult> {
  return turathCache.getOrSet(`page:${bookId}:${pageNumber}`, () => sdkGetPage(bookId, pageNumber));
}

export async function runSearch(
  query: string,
  options: SearchOptions = {},
): Promise<TurathSearchResults> {
  return sdkSearch(query, options);
}

export function turathCacheStats(): ReturnType<TurathCache['stats']> {
  return turathCache.stats();
}
