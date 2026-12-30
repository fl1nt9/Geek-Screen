import { DATABASE_UPDATES_MEDIA } from '../data/databaseUpdatesCatalog.js';
import { DC_MEDIA } from '../data/dcCatalog.js';
import { DC_UPDATES_MEDIA } from '../data/dcUpdatesCatalog.js';
import { FRANCHISES_MEDIA } from '../data/franchisesCatalog.js';
import { FRANCHISES_SERIES_MEDIA } from '../data/franchisesSeriesCatalog.js';
import { MARVEL_MEDIA } from '../data/marvelCatalog.js';
import { ADDON_VERSION, CATALOG_DEFINITIONS, getCatalogDefinition, getConfigCatalogMask } from '../shared/config.js';
import { getGenreLabel, getStremioCatalogLabel, getUniverseLabel, SUPPORTED_LANGUAGES, UI_STRINGS } from '../shared/i18n.js';
import type {
  CatalogDefinition,
  CatalogId,
  GenreKey,
  HeroesAddonConfig,
  MediaEntry,
  StremioManifest,
  StremioMetaDetail,
  StremioMetaPreview,
  StremioType,
  SupportedLanguage,
  UniverseKey,
} from '../shared/types.js';
import {
  discoverStudioExtrasFromTmdb,
  enrichCatalogPreviewsFromTmdb,
  enrichMetaFromTmdb,
  resolveEffectiveTmdbKey,
} from './tmdbService.js';
import {
  applyImdbToMetaDetail,
  applyImdbToPreview,
  fetchImdbBatch,
  fetchImdbTitleData,
  resolveEffectiveImdbKey,
} from './imdbService.js';

export const ALL_MEDIA: MediaEntry[] = [
  ...DC_MEDIA,
  ...DC_UPDATES_MEDIA,
  ...MARVEL_MEDIA,
  ...FRANCHISES_MEDIA,
  ...FRANCHISES_SERIES_MEDIA,
  ...DATABASE_UPDATES_MEDIA,
];
const MEDIA_BY_TYPE_AND_ID = new Map<string, MediaEntry>(
  ALL_MEDIA.map((entry) => [`${entry.type}:${entry.id}`, entry]),
);
const CATALOG_ENTRIES_CACHE = new Map<CatalogId, MediaEntry[]>();
const CATALOG_ENTRY_MAP_CACHE = new Map<CatalogId, Map<string, MediaEntry>>();
const CATALOG_UNIVERSES_CACHE = new Map<CatalogId, UniverseKey[]>();

const ALL_CATALOG_IDS = new Set<CatalogId>([
  'dc_movies_all',
  'dc_series_all',
  'dc_anim_movies_all',
  'dc_anim_series_all',
  'marvel_movies_all',
  'marvel_series_all',
  'marvel_anim_movies_all',
  'marvel_anim_series_all',
  'star_wars_anim_movies_all',
  'star_wars_anim_series_all',
  'star_trek_anim_series_all',
  'doctor_who_anim_movies_all',
  'doctor_who_anim_series_all',
  'lotr_anim_movies_all',
]);

const ALL_GENRE_KEYS: GenreKey[] = [
  'action',
  'adventure',
  'scifi',
  'fantasy',
  'drama',
  'crime',
  'thriller',
  'comedy',
  'animation',
  'mystery',
];

function getLocalizedTitle(entry: MediaEntry, lang: SupportedLanguage): string {
  return entry.titles[lang] || entry.titles['en-US'];
}

function getLocalizedDescription(entry: MediaEntry, lang: SupportedLanguage): string {
  return entry.descriptions[lang] || entry.descriptions['en-US'];
}

export function mediaEntryToPreview(entry: MediaEntry, lang: SupportedLanguage): StremioMetaPreview {
  const isImdbId = entry.id.startsWith('tt');
  const poster = entry.poster || `https://images.metahub.space/poster/medium/${entry.id}/img`;
  const background = entry.background || `https://images.metahub.space/background/medium/${entry.id}/img`;
  const logo = isImdbId ? `https://images.metahub.space/logo/medium/${entry.id}/img` : undefined;
  const localizedGenres = entry.genres.map((g) => getGenreLabel(g, lang));

  return {
    id: entry.id,
    type: entry.type,
    name: getLocalizedTitle(entry, lang),
    poster,
    posterShape: 'poster',
    background,
    logo,
    description: getLocalizedDescription(entry, lang),
    releaseInfo: entry.releaseInfo,
    imdbRating: entry.imdbRating,
    runtime: entry.runtime,
    genres: localizedGenres,
    director: entry.director,
    cast: entry.cast,
    language: lang,
  };
}

export function mediaEntryToDetail(entry: MediaEntry, lang: SupportedLanguage): StremioMetaDetail {
  const preview = mediaEntryToPreview(entry, lang);
  const videos =
    entry.type === 'series' && entry.episodes?.length
      ? entry.episodes.map((ep) => ({
          id: `${entry.id}:${ep.season}:${ep.episode}`,
          title: ep.titleLocalized?.[lang] || ep.title,
          season: ep.season,
          episode: ep.episode,
          released: ep.released,
          overview: ep.overviewLocalized?.[lang] || ep.overview,
        }))
      : undefined;

  return {
    ...preview,
    videos,
    links: [
      ...(entry.id.startsWith('tt')
        ? [
            {
              name: `IMDb ${entry.imdbRating}`,
              category: 'imdb',
              url: `https://www.imdb.com/title/${entry.id}/`,
            },
          ]
        : []),
      ...preview.genres.map((g) => ({
        name: g,
        category: 'Genres',
        url: `stremio:///discover`,
      })),
    ],
    behaviorHints:
      entry.type === 'movie'
        ? { defaultVideoId: entry.id }
        : { hasScheduledVideos: false },
  };
}

function getCatalogUniverses(def: CatalogDefinition): UniverseKey[] {
  const cached = CATALOG_UNIVERSES_CACHE.get(def.id);
  if (cached) return cached;
  const seen = new Set<UniverseKey>();
  for (const entry of filterEntriesForCatalog(def)) {
    seen.add(entry.universe);
  }
  const list = Array.from(seen);
  CATALOG_UNIVERSES_CACHE.set(def.id, list);
  return list;
}

function getCatalogEntryMap(def: CatalogDefinition): Map<string, MediaEntry> {
  const cached = CATALOG_ENTRY_MAP_CACHE.get(def.id);
  if (cached) return cached;
  const map = new Map(filterEntriesForCatalog(def).map((e) => [e.id, e]));
  CATALOG_ENTRY_MAP_CACHE.set(def.id, map);
  return map;
}

function getCatalogDiscoverOptions(def: CatalogDefinition, lang: SupportedLanguage): string[] {
  const genreOptions = ALL_GENRE_KEYS.map((g) => getGenreLabel(g, lang));
  if (def.universeFilter && def.universeFilter.length === 1) {
    return genreOptions;
  }
  const universeOptions = getCatalogUniverses(def).map((u) => getUniverseLabel(u, lang));
  return [...universeOptions, ...genreOptions];
}

export function buildManifest(config: HeroesAddonConfig, baseUrl?: string, isDefaultRoot = false): StremioManifest {
  const lang = isDefaultRoot ? 'en-US' : config.lang;
  const langOption = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
  const selectedIds = new Set(config.catalogs);
  const selectedDefs = CATALOG_DEFINITIONS.filter((def) => selectedIds.has(def.id));

  const typesSet = new Set<StremioType>();
  for (const def of selectedDefs) {
    typesSet.add(def.stremioType);
  }
  if (typesSet.size === 0) {
    typesSet.add('movie');
    typesSet.add('series');
  }

  const catalogMask = getConfigCatalogMask(config);

  return {
    id: isDefaultRoot ? 'com.geekscreen.metadata' : `com.geekscreen.metadata.${lang.toLowerCase()}.${catalogMask}`,
    version: ADDON_VERSION,
    name: isDefaultRoot ? 'Geek Screen' : `Geek Screen (${langOption?.shortLabel ?? lang})`,
    description: isDefaultRoot
      ? 'Catalogs and metadata for 8 major geek franchises (DC, Marvel, Star Wars, Star Trek, Indiana Jones, Whoniverse, The Lord of the Rings, and Wizarding World) across 10 languages, with optional TMDB & IMDb enrichment.'
      : UI_STRINGS[lang].manifestDescription,
    logo: baseUrl ? `${baseUrl}/icons/logo.svg` : undefined,
    resources: ['catalog', 'meta'],
    types: Array.from(typesSet),
    idPrefixes: ['tt', 'sh:'],
    catalogs: selectedDefs.map((def) => ({
      type: def.stremioType,
      id: def.id,
      name: getStremioCatalogLabel(def, lang),
      extra: [
        { name: 'search', isRequired: false },
        { name: 'genre', isRequired: false, options: getCatalogDiscoverOptions(def, lang) },
        { name: 'skip', isRequired: false },
      ],
    })),
    behaviorHints: {
      configurable: true,
      configurationRequired: false,
    },
    ...(isDefaultRoot
      ? {
          stremioAddonsConfig: {
            issuer: 'https://stremio-addons.net',
            signature:
              'eyJhbGciOiJkaXIiLCJlbmMiOiJBMTI4Q0JDLUhTMjU2In0..141OtsRz6c__Gq6EIjj0jQ.550Cu06SRgluTPviTiVgpULGiytn8xvqTdeMIudKPD02z7qzXw5sO3Q_roy8Wz_EmuB20NU0N52sFfR44tS2Aik7dbWPpzP5xja_t_coecz9wJ1pQvYtIO8LLPZDEXMc.Vk1fetW5YKZbDE87AxWsxQ',
          },
        }
      : {}),
  };
}

export interface CatalogExtraParams {
  search?: string;
  genre?: string;
  skip?: number;
}

export function parseExtraString(extraRaw?: string): CatalogExtraParams {
  if (!extraRaw) return {};
  const result: CatalogExtraParams = {};
  const parts = extraRaw.split('&');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    let key: string;
    let val: string;
    try {
      key = decodeURIComponent(part.slice(0, eqIndex)).trim();
      val = decodeURIComponent(part.slice(eqIndex + 1)).trim();
    } catch {
      continue;
    }
    if (key === 'search' && val.length <= 120) {
      result.search = val;
    } else if (key === 'genre' && val.length <= 64) {
      result.genre = val;
    } else if (key === 'skip') {
      const parsed = Number.parseInt(val, 10);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 10000) {
        result.skip = parsed;
      }
    }
  }
  return result;
}

function filterEntriesForCatalog(def: CatalogDefinition): MediaEntry[] {
  const cached = CATALOG_ENTRIES_CACHE.get(def.id);
  if (cached) return cached;

  const itemIdSet = def.itemIds ? new Set(def.itemIds) : null;
  const universeSet = def.universeFilter ? new Set(def.universeFilter) : null;

  let items = ALL_MEDIA.filter((entry) => {
    if (entry.studio !== def.studio) return false;
    if (entry.type !== def.stremioType) return false;
    if (def.onlyAnimations && !entry.isAnimation) return false;
    if (def.includeAnimations === false && entry.isAnimation) return false;
    if (itemIdSet && !itemIdSet.has(entry.id)) return false;
    if (universeSet && !universeSet.has(entry.universe)) return false;
    return true;
  });

  if (def.sortMode === 'curated' && def.itemIds) {
    const orderMap = new Map(def.itemIds.map((id, idx) => [id, idx]));
    items = [...items].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
  } else if (def.sortMode === 'chronological') {
    items = [...items].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder || a.releaseYear - b.releaseYear);
  } else if (def.sortMode === 'rating') {
    items = [...items].sort(
      (a, b) => (Number.parseFloat(b.imdbRating) || 0) - (Number.parseFloat(a.imdbRating) || 0),
    );
  } else {
    items = [...items].sort((a, b) => a.releaseOrder - b.releaseOrder || a.releaseYear - b.releaseYear);
  }

  CATALOG_ENTRIES_CACHE.set(def.id, items);
  return items;
}

let cachedCatalogCounts: Record<CatalogId, number> | null = null;

export function getCatalogItemCounts(): Record<CatalogId, number> {
  if (cachedCatalogCounts) return cachedCatalogCounts;
  const counts = {} as Record<CatalogId, number>;
  for (const def of CATALOG_DEFINITIONS) {
    counts[def.id] = filterEntriesForCatalog(def).length;
  }
  cachedCatalogCounts = counts;
  return counts;
}

export async function resolveCatalog(options: {
  config: HeroesAddonConfig;
  type: StremioType;
  catalogId: CatalogId;
  extra: CatalogExtraParams;
}): Promise<{ metas: StremioMetaPreview[] }> {
  const { config, type, catalogId, extra } = options;
  const def = getCatalogDefinition(catalogId);
  if (!def || def.stremioType !== type) {
    return { metas: [] };
  }

  const entries = filterEntriesForCatalog(def);
  let metas: StremioMetaPreview[] = entries.map((entry) => mediaEntryToPreview(entry, config.lang));

  // Optional live TMDB expansion for "ALL" catalogs when a TMDB API key is active
  const effectiveKey = resolveEffectiveTmdbKey(config.tmdbKey);
  if (effectiveKey && ALL_CATALOG_IDS.has(catalogId) && !extra.search && !extra.genre) {
    const existingIds = new Set(metas.map((m) => m.id));
    const tmdbExtras = await discoverStudioExtrasFromTmdb({
      studio: def.studio,
      type: def.stremioType,
      onlyAnimations: Boolean(def.onlyAnimations),
      includeAnimations: def.includeAnimations,
      lang: config.lang,
      apiKey: effectiveKey,
      existingIds,
      limit: 12,
    });
    metas = [...metas, ...tmdbExtras];
  }

  if (extra.genre) {
    const targetFilter = extra.genre.toLowerCase();
    const universeIds = new Set<string>(
      entries
        .filter((e) => getUniverseLabel(e.universe, config.lang).toLowerCase() === targetFilter)
        .map((e) => e.id),
    );
    if (universeIds.size > 0) {
      metas = metas.filter((m) => universeIds.has(m.id));
    } else {
      metas = metas.filter((m) => m.genres.some((g) => g.toLowerCase() === targetFilter));
    }
  }

  if (extra.search) {
    const q = extra.search.toLowerCase();
    const entryById = getCatalogEntryMap(def);
    metas = metas.filter((m) => {
      const entry = entryById.get(m.id);
      const matchesAllTitles = entry
        ? Object.values(entry.titles).some((t) => t.toLowerCase().includes(q))
        : false;
      return (
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        matchesAllTitles
      );
    });
  }

  const skip = extra.skip ?? 0;
  let page = metas.slice(skip, skip + 100);

  const effectiveImdbKey = resolveEffectiveImdbKey(config.imdbKey);

  if (page.length > 0 && (effectiveKey || effectiveImdbKey)) {
    const [tmdbPage, imdbMap] = await Promise.all([
      effectiveKey
        ? enrichCatalogPreviewsFromTmdb({
            metas: page,
            lang: config.lang,
            apiKey: effectiveKey,
            maxEnrich: 20,
          })
        : Promise.resolve(page),
      effectiveImdbKey
        ? fetchImdbBatch(
            page.map((m) => m.id),
            effectiveImdbKey,
            20,
          )
        : Promise.resolve(null),
    ]);

    page = imdbMap
      ? tmdbPage.map((meta) => applyImdbToPreview(meta, imdbMap.get(meta.id), Boolean(effectiveKey)))
      : tmdbPage;
  }

  return { metas: page };
}

export async function resolveMeta(options: {
  config: HeroesAddonConfig;
  type: StremioType;
  id: string;
}): Promise<{ meta: StremioMetaDetail | null }> {
  const { config, type, id } = options;
  if (!/^(?:tt\d{5,12}|sh:[a-z0-9_]+)$/.test(id)) {
    return { meta: null };
  }

  const entry = MEDIA_BY_TYPE_AND_ID.get(`${type}:${id}`);
  const baseMeta = entry ? mediaEntryToDetail(entry, config.lang) : undefined;
  const isImdbId = id.startsWith('tt');
  const effectiveKey = isImdbId ? resolveEffectiveTmdbKey(config.tmdbKey) : '';
  const effectiveImdbKey = isImdbId ? resolveEffectiveImdbKey(config.imdbKey) : '';

  if (effectiveKey || effectiveImdbKey) {
    const [tmdbMeta, imdbData] = await Promise.all([
      effectiveKey
        ? enrichMetaFromTmdb({
            imdbId: id,
            type,
            lang: config.lang,
            apiKey: effectiveKey,
            baseMeta,
          })
        : Promise.resolve(null),
      effectiveImdbKey ? fetchImdbTitleData(id, effectiveImdbKey) : Promise.resolve(null),
    ]);

    const merged = applyImdbToMetaDetail({
      imdbId: id,
      type,
      imdb: imdbData,
      baseMeta: tmdbMeta ?? baseMeta,
      preferExistingLocalized: Boolean(tmdbMeta),
    });

    if (merged) {
      return { meta: merged };
    }
  }

  return { meta: baseMeta ?? null };
}

export async function buildExportBundle(config: HeroesAddonConfig, baseUrl?: string) {
  const manifest = buildManifest(config, baseUrl);
  const catalogs: Record<string, StremioMetaPreview[]> = {};

  for (const cat of manifest.catalogs) {
    const result = await resolveCatalog({
      config,
      type: cat.type,
      catalogId: cat.id,
      extra: {},
    });
    catalogs[`${cat.type}/${cat.id}`] = result.metas;
  }

  return {
    generatedAt: new Date().toISOString(),
    addon: 'Geek Screen',
    language: config.lang,
    manifest,
    catalogs,
  };
}
