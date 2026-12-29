import crypto from 'node:crypto';
import { getGenreLabel } from '../shared/i18n.js';
import type { StremioMetaDetail, StremioMetaPreview, StremioType, StremioVideo, Studio, SupportedLanguage } from '../shared/types.js';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_POSTER = 'https://image.tmdb.org/t/p/w500';
const TMDB_IMAGE_BACKDROP = 'https://image.tmdb.org/t/p/w1280';
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 400;

interface CacheRecord<T> {
  expiresAt: number;
  value: T;
}

const tmdbCache = new Map<string, CacheRecord<unknown>>();

function getCached<T>(key: string): T | undefined {
  const rec = tmdbCache.get(key);
  if (!rec) return undefined;
  if (Date.now() > rec.expiresAt) {
    tmdbCache.delete(key);
    return undefined;
  }
  // Refresh insertion order for lightweight LRU eviction
  tmdbCache.delete(key);
  tmdbCache.set(key, rec);
  return rec.value as T;
}

function setCached<T>(key: string, value: T): void {
  if (tmdbCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = tmdbCache.keys().next().value;
    if (oldestKey) tmdbCache.delete(oldestKey);
  }
  tmdbCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

function hashKey(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 12);
}

async function tmdbFetch<T>(
  path: string,
  params: Record<string, string>,
  apiKey: string,
): Promise<T | null> {
  if (!apiKey) return null;
  const safePath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${TMDB_BASE_URL}${safePath}`);

  // Support both TMDB v3 API keys (32 hex chars) and v4 Bearer tokens (JWT)
  const isBearer = apiKey.length > 48 && apiKey.includes('.');
  if (!isBearer) {
    url.searchParams.set('api_key', apiKey);
  }
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }

  const cacheKey = `${hashKey(apiKey)}:${safePath}:${url.searchParams.toString().replace(/api_key=[^&]+&?/, '')}`;
  const cached = getCached<T>(cacheKey);
  if (cached !== undefined) return cached;

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (isBearer) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as T;
    setCached(cacheKey, data);
    return data;
  } catch {
    return null;
  }
}

export function resolveEffectiveTmdbKey(userKey?: string): string {
  if (userKey && userKey.trim().length >= 8) {
    return userKey.trim();
  }
  const envKey = process.env.TMDB_API_KEY?.trim() ?? '';
  return envKey.length >= 8 ? envKey : '';
}

export async function verifyTmdbKey(apiKey: string): Promise<{ valid: boolean; mode: 'v3' | 'v4' | 'none' }> {
  const clean = apiKey.trim();
  if (clean.length < 8) return { valid: false, mode: 'none' };
  const mode = clean.length > 48 && clean.includes('.') ? 'v4' : 'v3';
  const result = await tmdbFetch<{ images?: unknown }>('/configuration', {}, clean);
  return { valid: Boolean(result?.images), mode };
}

interface TmdbDiscoverItem {
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
}

interface TmdbExternalIds {
  imdb_id?: string | null;
}

interface TmdbFindResult {
  movie_results?: TmdbDiscoverItem[];
  tv_results?: TmdbDiscoverItem[];
}

interface TmdbDetailResult extends TmdbDiscoverItem {
  runtime?: number;
  episode_run_time?: number[];
  genres?: Array<{ id: number; name: string }>;
  number_of_seasons?: number;
  credits?: {
    cast?: Array<{ name: string }>;
    crew?: Array<{ name: string; job: string }>;
  };
}

interface TmdbSeasonResult {
  episodes?: Array<{
    season_number: number;
    episode_number: number;
    name: string;
    overview?: string;
    air_date?: string;
    still_path?: string | null;
  }>;
}

export async function discoverStudioExtrasFromTmdb(options: {
  studio: Studio;
  type: StremioType;
  onlyAnimations: boolean;
  includeAnimations?: boolean;
  lang: SupportedLanguage;
  apiKey: string;
  existingIds: Set<string>;
  limit?: number;
}): Promise<StremioMetaPreview[]> {
  const { studio, type, onlyAnimations, includeAnimations, lang, apiKey, existingIds, limit = 8 } = options;
  if (!apiKey) return [];

  // Verified TMDB production company IDs
  const companies = studio === 'marvel' ? '420|7505' : '429|128064|184898';
  const endpoint = type === 'movie' ? '/discover/movie' : '/discover/tv';
  const params: Record<string, string> = {
    language: lang,
    with_companies: companies,
    sort_by: 'popularity.desc',
    include_adult: 'false',
    page: '1',
  };

  if (onlyAnimations) {
    params.with_genres = '16';
  } else if (includeAnimations === false) {
    params.without_genres = '16';
  }

  const discovered = await tmdbFetch<{ results?: TmdbDiscoverItem[] }>(endpoint, params, apiKey);
  if (!discovered?.results?.length) return [];

  const candidates = discovered.results.slice(0, limit + 4);
  const resolved = await Promise.all(
    candidates.map(async (item): Promise<StremioMetaPreview | null> => {
      const extPath = type === 'movie' ? `/movie/${item.id}/external_ids` : `/tv/${item.id}/external_ids`;
      const ext = await tmdbFetch<TmdbExternalIds>(extPath, {}, apiKey);
      const imdbId = ext?.imdb_id;
      if (!imdbId || !/^tt\d{5,12}$/.test(imdbId) || existingIds.has(imdbId)) {
        return null;
      }
      const dateStr = item.release_date || item.first_air_date || '';
      const year = dateStr.slice(0, 4);
      const poster = item.poster_path
        ? `${TMDB_IMAGE_POSTER}${item.poster_path}`
        : `https://images.metahub.space/poster/medium/${imdbId}/img`;
      const background = item.backdrop_path
        ? `${TMDB_IMAGE_BACKDROP}${item.backdrop_path}`
        : `https://images.metahub.space/background/medium/${imdbId}/img`;

      return {
        id: imdbId,
        type,
        name: item.title || item.name || imdbId,
        poster,
        posterShape: 'poster',
        background,
        description: item.overview || '',
        releaseInfo: year || '—',
        imdbRating: typeof item.vote_average === 'number' && item.vote_average > 0 ? item.vote_average.toFixed(1) : '7.0',
        runtime: type === 'movie' ? '120 min' : '45 min',
        genres: onlyAnimations
          ? [getGenreLabel('animation', lang)]
          : [getGenreLabel('action', lang), getGenreLabel('adventure', lang)],
        language: lang,
      };
    }),
  );

  return resolved.filter((x): x is StremioMetaPreview => x !== null).slice(0, limit);
}

export async function enrichCatalogPreviewsFromTmdb(options: {
  metas: StremioMetaPreview[];
  lang: SupportedLanguage;
  apiKey: string;
  maxEnrich?: number;
}): Promise<StremioMetaPreview[]> {
  const { metas, lang, apiKey, maxEnrich = 24 } = options;
  if (!apiKey || metas.length === 0) return metas;

  const head = metas.slice(0, maxEnrich);
  const tail = metas.slice(maxEnrich);

  const enrichedHead = await Promise.all(
    head.map(async (meta): Promise<StremioMetaPreview> => {
      if (!/^tt\d{5,12}$/.test(meta.id)) return meta;
      const findRes = await tmdbFetch<TmdbFindResult>(
        `/find/${meta.id}`,
        { external_source: 'imdb_id', language: lang },
        apiKey,
      );
      const hit = meta.type === 'movie' ? findRes?.movie_results?.[0] : findRes?.tv_results?.[0];
      if (!hit) return meta;
      return {
        ...meta,
        name: hit.title || hit.name || meta.name,
        description: hit.overview || meta.description,
        poster: hit.poster_path ? `${TMDB_IMAGE_POSTER}${hit.poster_path}` : meta.poster,
        background: hit.backdrop_path ? `${TMDB_IMAGE_BACKDROP}${hit.backdrop_path}` : meta.background,
        imdbRating:
          typeof hit.vote_average === 'number' && hit.vote_average > 0
            ? hit.vote_average.toFixed(1)
            : meta.imdbRating,
      };
    }),
  );

  return [...enrichedHead, ...tail];
}

export async function enrichMetaFromTmdb(options: {
  imdbId: string;
  type: StremioType;
  lang: SupportedLanguage;
  apiKey: string;
  baseMeta?: StremioMetaDetail;
}): Promise<StremioMetaDetail | null> {
  const { imdbId, type, lang, apiKey, baseMeta } = options;
  if (!apiKey || !/^tt\d{5,12}$/.test(imdbId)) return baseMeta ?? null;

  const findRes = await tmdbFetch<TmdbFindResult>(
    `/find/${imdbId}`,
    { external_source: 'imdb_id', language: lang },
    apiKey,
  );
  const hit = type === 'movie' ? findRes?.movie_results?.[0] : findRes?.tv_results?.[0];
  if (!hit) return baseMeta ?? null;

  const detailPath = type === 'movie' ? `/movie/${hit.id}` : `/tv/${hit.id}`;
  const detail = await tmdbFetch<TmdbDetailResult>(
    detailPath,
    { language: lang, append_to_response: 'credits' },
    apiKey,
  );

  const name = detail?.title || detail?.name || hit.title || hit.name || baseMeta?.name || imdbId;
  const description = detail?.overview || hit.overview || baseMeta?.description || '';
  const poster =
    (detail?.poster_path ? `${TMDB_IMAGE_POSTER}${detail.poster_path}` : undefined) ||
    baseMeta?.poster ||
    `https://images.metahub.space/poster/medium/${imdbId}/img`;
  const background =
    (detail?.backdrop_path ? `${TMDB_IMAGE_BACKDROP}${detail.backdrop_path}` : undefined) ||
    baseMeta?.background ||
    `https://images.metahub.space/background/medium/${imdbId}/img`;

  const genres =
    detail?.genres?.length
      ? detail.genres.map((g) => g.name)
      : baseMeta?.genres ?? [];

  const cast =
    detail?.credits?.cast?.length
      ? detail.credits.cast.slice(0, 6).map((c) => c.name)
      : baseMeta?.cast;

  const director =
    detail?.credits?.crew?.length
      ? detail.credits.crew
          .filter((c) => c.job === 'Director' || c.job === 'Executive Producer')
          .slice(0, 3)
          .map((c) => c.name)
      : baseMeta?.director;

  let videos: StremioVideo[] | undefined = baseMeta?.videos;
  if (type === 'series' && detail?.id) {
    const totalSeasons = Math.min(Math.max(detail.number_of_seasons ?? 1, 1), 10);
    const seasonNumbers = Array.from({ length: totalSeasons }, (_, idx) => idx + 1);
    const seasonResults = await Promise.all(
      seasonNumbers.map((seasonNum) =>
        tmdbFetch<TmdbSeasonResult>(`/tv/${detail.id}/season/${seasonNum}`, { language: lang }, apiKey),
      ),
    );
    const collected: StremioVideo[] = [];
    for (const seasonData of seasonResults) {
      if (!seasonData?.episodes?.length) continue;
      for (const ep of seasonData.episodes) {
        collected.push({
          id: `${imdbId}:${ep.season_number}:${ep.episode_number}`,
          title: ep.name || `Episode ${ep.episode_number}`,
          season: ep.season_number,
          episode: ep.episode_number,
          released: ep.air_date ? `${ep.air_date}T00:00:00.000Z` : '2020-01-01T00:00:00.000Z',
          overview: ep.overview || undefined,
          thumbnail: ep.still_path ? `${TMDB_IMAGE_POSTER}${ep.still_path}` : undefined,
        });
      }
    }
    if (collected.length > 0) {
      videos = collected;
    }
  }

  const runtimeMinutes = detail?.runtime || detail?.episode_run_time?.[0];
  const dateStr = detail?.release_date || detail?.first_air_date || '';

  return {
    id: imdbId,
    type,
    name,
    poster,
    posterShape: 'poster',
    background,
    logo: baseMeta?.logo ?? `https://images.metahub.space/logo/medium/${imdbId}/img`,
    description,
    releaseInfo: baseMeta?.releaseInfo || dateStr.slice(0, 4) || '—',
    imdbRating:
      baseMeta?.imdbRating ||
      (typeof detail?.vote_average === 'number' && detail.vote_average > 0
        ? detail.vote_average.toFixed(1)
        : '7.5'),
    runtime: runtimeMinutes ? `${runtimeMinutes} min` : baseMeta?.runtime || '120 min',
    genres,
    director,
    cast,
    language: lang,
    videos,
  };
}
