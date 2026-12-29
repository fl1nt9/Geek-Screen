import crypto from 'node:crypto';
import type { StremioMetaDetail, StremioMetaPreview, StremioType } from '../shared/types.js';

const OMDB_BASE_URL = 'https://www.omdbapi.com/';
const TV_API_BASE_URL = 'https://tv-api.com/en/API/Title';
const CACHE_TTL_MS = 15 * 60 * 1000;
const INVALID_CACHE_TTL_MS = 30 * 1000;
const MAX_CACHE_ENTRIES = 500;

interface CacheRecord<T> {
  expiresAt: number;
  value: T;
}

export interface ImdbTitleData {
  id: string;
  title?: string;
  year?: string;
  imdbRating?: string;
  poster?: string;
  plot?: string;
  runtime?: string;
  director?: string[];
  cast?: string[];
  genres?: string[];
  country?: string;
  language?: string;
}

const imdbCache = new Map<string, CacheRecord<unknown>>();

function getCached<T>(key: string): T | undefined {
  const rec = imdbCache.get(key);
  if (!rec) return undefined;
  if (Date.now() > rec.expiresAt) {
    imdbCache.delete(key);
    return undefined;
  }
  // Refresh insertion order for lightweight LRU eviction
  imdbCache.delete(key);
  imdbCache.set(key, rec);
  return rec.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  if (imdbCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imdbCache.keys().next().value;
    if (oldestKey) imdbCache.delete(oldestKey);
  }
  imdbCache.set(key, { expiresAt: Date.now() + ttlMs, value });
}

function keyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 10);
}

function detectImdbProvider(apiKey: string): 'omdb' | 'tv-api' {
  return /^k_[A-Za-z0-9]{6,}$/i.test(apiKey) ? 'tv-api' : 'omdb';
}

function cleanValue(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return undefined;
  return trimmed;
}

function splitCsv(raw?: string): string[] | undefined {
  const cleaned = cleanValue(raw);
  if (!cleaned) return undefined;
  const items = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : undefined;
}

export function resolveEffectiveImdbKey(configKey?: string): string {
  const userKey = (configKey ?? '').trim();
  if (userKey) return userKey;
  return (process.env.IMDB_API_KEY ?? process.env.OMDB_API_KEY ?? '').trim();
}

interface OmdbResponse {
  Response?: string;
  Error?: string;
  imdbID?: string;
  Title?: string;
  Year?: string;
  imdbRating?: string;
  Poster?: string;
  Plot?: string;
  Runtime?: string;
  Director?: string;
  Actors?: string;
  Genre?: string;
  Country?: string;
  Language?: string;
}

interface TvApiTitleResponse {
  id?: string;
  title?: string;
  year?: string;
  imDbRating?: string;
  image?: string;
  plot?: string;
  runtimeStr?: string;
  directors?: string;
  stars?: string;
  genres?: string;
  countries?: string;
  languages?: string;
  errorMessage?: string;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function verifyImdbKey(apiKey: string): Promise<{ valid: boolean; mode: 'omdb' | 'tv-api' }> {
  const trimmed = apiKey.trim();
  const provider = detectImdbProvider(trimmed);
  if (!trimmed || trimmed.length < 6) {
    return { valid: false, mode: provider };
  }

  const cacheKey = `verify:${keyFingerprint(trimmed)}`;
  const cached = getCached<{ valid: boolean; mode: 'omdb' | 'tv-api' }>(cacheKey);
  if (cached) return cached;

  let valid = false;
  if (provider === 'tv-api') {
    const data = await fetchJson<TvApiTitleResponse>(
      `${TV_API_BASE_URL}/${encodeURIComponent(trimmed)}/tt0468569`,
    );
    valid = Boolean(data?.id === 'tt0468569' && !data.errorMessage);
  } else {
    const data = await fetchJson<OmdbResponse>(
      `${OMDB_BASE_URL}?i=tt0468569&apikey=${encodeURIComponent(trimmed)}`,
    );
    valid = data?.Response === 'True' && data.imdbID === 'tt0468569';
  }

  const result = { valid, mode: provider };
  setCached(cacheKey, result, valid ? CACHE_TTL_MS : INVALID_CACHE_TTL_MS);
  return result;
}

export async function fetchImdbTitleData(imdbId: string, apiKey: string): Promise<ImdbTitleData | null> {
  if (!/^tt\d{5,12}$/.test(imdbId)) return null;

  const provider = detectImdbProvider(apiKey);
  const cacheKey = `title:${keyFingerprint(apiKey)}:${imdbId}`;
  const cached = getCached<ImdbTitleData | null>(cacheKey);
  if (cached !== undefined) return cached;

  let parsed: ImdbTitleData | null = null;

  if (provider === 'tv-api') {
    const data = await fetchJson<TvApiTitleResponse>(
      `${TV_API_BASE_URL}/${encodeURIComponent(apiKey)}/${encodeURIComponent(imdbId)}`,
    );
    if (data?.id && !data.errorMessage) {
      const rating = cleanValue(data.imDbRating);
      const poster = cleanValue(data.image);
      parsed = {
        id: imdbId,
        title: cleanValue(data.title),
        year: cleanValue(data.year),
        imdbRating: rating && /^\d+(\.\d+)?$/.test(rating) ? Number.parseFloat(rating).toFixed(1) : undefined,
        poster: poster?.startsWith('http') ? poster : undefined,
        plot: cleanValue(data.plot),
        runtime: cleanValue(data.runtimeStr),
        director: splitCsv(data.directors),
        cast: splitCsv(data.stars),
        genres: splitCsv(data.genres),
        country: cleanValue(data.countries),
        language: cleanValue(data.languages),
      };
    }
  } else {
    const data = await fetchJson<OmdbResponse>(
      `${OMDB_BASE_URL}?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(apiKey)}`,
    );
    if (data?.Response === 'True') {
      const rating = cleanValue(data.imdbRating);
      const poster = cleanValue(data.Poster);
      parsed = {
        id: imdbId,
        title: cleanValue(data.Title),
        year: cleanValue(data.Year),
        imdbRating: rating && /^\d+(\.\d+)?$/.test(rating) ? Number.parseFloat(rating).toFixed(1) : undefined,
        poster: poster?.startsWith('http') ? poster : undefined,
        plot: cleanValue(data.Plot),
        runtime: cleanValue(data.Runtime),
        director: splitCsv(data.Director),
        cast: splitCsv(data.Actors),
        genres: splitCsv(data.Genre),
        country: cleanValue(data.Country),
        language: cleanValue(data.Language),
      };
    }
  }

  // Avoid caching transient network/timeout failures for the full 15 min TTL
  if (parsed) {
    setCached(cacheKey, parsed);
  }
  return parsed;
}

export async function fetchImdbBatch(
  imdbIds: string[],
  apiKey: string,
  maxEnrich = 20,
): Promise<Map<string, ImdbTitleData>> {
  const results = new Map<string, ImdbTitleData>();
  const slice = imdbIds.slice(0, maxEnrich);
  const BATCH_SIZE = 6;

  for (let i = 0; i < slice.length; i += BATCH_SIZE) {
    const batch = slice.slice(i, i + BATCH_SIZE);
    const settled = await Promise.all(batch.map((id) => fetchImdbTitleData(id, apiKey)));
    for (let j = 0; j < batch.length; j++) {
      const item = settled[j];
      if (item) results.set(batch[j], item);
    }
  }

  return results;
}

export function applyImdbToPreview(
  meta: StremioMetaPreview,
  imdb: ImdbTitleData | undefined,
  preferExistingLocalized: boolean,
): StremioMetaPreview {
  if (!imdb) return meta;
  return {
    ...meta,
    // IMDb rating is always authoritative when available
    imdbRating: imdb.imdbRating ?? meta.imdbRating,
    poster: preferExistingLocalized ? meta.poster || imdb.poster || '' : imdb.poster || meta.poster,
    description: meta.description || imdb.plot || '',
    runtime: meta.runtime || imdb.runtime || '',
    director: meta.director?.length ? meta.director : imdb.director,
    cast: meta.cast?.length ? meta.cast : imdb.cast,
  };
}

export function applyImdbToMetaDetail(options: {
  imdbId: string;
  type: StremioType;
  imdb: ImdbTitleData | null;
  baseMeta?: StremioMetaDetail | null;
  preferExistingLocalized: boolean;
}): StremioMetaDetail | null {
  const { imdbId, type, imdb, baseMeta, preferExistingLocalized } = options;
  if (!imdb) return baseMeta ?? null;

  if (baseMeta) {
    return {
      ...baseMeta,
      imdbRating: imdb.imdbRating ?? baseMeta.imdbRating,
      poster: preferExistingLocalized ? baseMeta.poster || imdb.poster || '' : imdb.poster || baseMeta.poster,
      description: baseMeta.description || imdb.plot || '',
      runtime: baseMeta.runtime || imdb.runtime || '',
      director: baseMeta.director?.length ? baseMeta.director : imdb.director,
      cast: baseMeta.cast?.length ? baseMeta.cast : imdb.cast,
      country: baseMeta.country || imdb.country,
      language: baseMeta.language || imdb.language,
      releaseInfo: baseMeta.releaseInfo || imdb.year || '',
    };
  }

  if (!imdb.title) return null;

  return {
    id: imdbId,
    type,
    name: imdb.title,
    poster: imdb.poster || `https://images.metahub.space/poster/medium/${imdbId}/img`,
    posterShape: 'poster',
    background: `https://images.metahub.space/background/medium/${imdbId}/img`,
    logo: `https://images.metahub.space/logo/medium/${imdbId}/img`,
    description: imdb.plot || '',
    releaseInfo: imdb.year || '',
    imdbRating: imdb.imdbRating || '7.0',
    runtime: imdb.runtime || (type === 'series' ? '45 min' : '120 min'),
    genres: imdb.genres || [],
    director: imdb.director,
    cast: imdb.cast,
    country: imdb.country,
    language: imdb.language,
  };
}
