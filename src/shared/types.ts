export type SupportedLanguage =
  | 'pt-BR'
  | 'pt-PT'
  | 'en-US'
  | 'es-ES'
  | 'ru-RU'
  | 'de-DE'
  | 'fr-FR'
  | 'hi-IN'
  | 'ja-JP'
  | 'zh-CN';

export type Studio = 'dc' | 'marvel' | 'star_wars' | 'star_trek' | 'indiana_jones' | 'doctor_who' | 'lotr' | 'harry_potter';

export type MediaTab = 'movies' | 'series' | 'animations';

export type StremioType = 'movie' | 'series';

export type CatalogId =
  // DC Movies
  | 'dc_movies_all'
  | 'dc_dceu_release'
  | 'dc_dceu_chrono'
  | 'dc_dcu_release'
  | 'dc_dcu_chrono'
  // DC Series
  | 'dc_series_all'
  | 'dc_series_classic'
  | 'dc_series_burton_schumacher'
  | 'dc_series_arrowverse'
  | 'dc_series_udc_hbomax'
  | 'dc_series_udc_dcstudios'
  // DC Animations (Movies)
  | 'dc_anim_movies_all'
  | 'dc_anim_movies_dcau'
  | 'dc_dcamu_chrono'
  | 'dc_tomorrowverse_chrono'
  // DC Animations (Series)
  | 'dc_anim_series_all'
  | 'dc_anim_filmation'
  | 'dc_anim_superfriends'
  | 'dc_anim_new_batman'
  | 'dc_anim_dcau'
  | 'dc_anim_harley_quinn'
  | 'dc_anim_my_adventures'
  | 'dc_anim_udc'
  // Marvel Movies
  | 'marvel_movies_all'
  | 'marvel_mcu_release'
  | 'marvel_mcu_chrono'
  | 'marvel_xmen_fox_chrono'
  | 'marvel_sony_spider'
  // Marvel Series
  | 'marvel_series_all'
  | 'marvel_mcu_series_release'
  | 'marvel_xmen_series'
  | 'marvel_sony_spider_series'
  | 'marvel_supersentai_series'
  // Marvel Animations (Movies)
  | 'marvel_anim_movies_all'
  | 'marvel_disneyxd_anim_movies'
  | 'marvel_spiderverse_movies'
  | 'marvel_yostverse_movies'
  | 'marvel_madhouse_anime_movies'
  // Marvel Animations (Series)
  | 'marvel_anim_series_all'
  | 'marvel_90s_anim_series'
  | 'marvel_disneyxd_anim_series'
  | 'marvel_mcu_anim_series'
  | 'marvel_madhouse_anime_series'
  | 'marvel_80s_anim_series'
  | 'marvel_yostverse_series'
  | 'marvel_disneyjr_anim_series'
  // Additional Franchises (Movies)
  | 'star_wars_movies_all'
  | 'star_wars_machete'
  | 'star_wars_ernst_rister'
  | 'star_trek_movies_all'
  | 'indiana_jones_movies_all'
  | 'doctor_who_movies_all'
  | 'lotr_movies_all'
  | 'harry_potter_movies_all'
  // Additional Franchises (Series)
  | 'star_wars_series_all'
  | 'star_trek_series_all'
  | 'indiana_jones_series_all'
  | 'doctor_who_series_all'
  | 'lotr_series_all'
  | 'harry_potter_series_all'
  // Additional Franchises (Animations)
  | 'star_wars_anim_movies_all'
  | 'star_wars_anim_series_all'
  | 'star_trek_anim_series_all'
  | 'doctor_who_anim_movies_all'
  | 'doctor_who_anim_series_all'
  | 'lotr_anim_movies_all'
  // DC Series Elseworlds & Streaming (appended to preserve bitmask)
  | 'dc_series_elseworlds';

export interface HeroesAddonConfig {
  lang: SupportedLanguage;
  catalogs: CatalogId[];
  tmdbKey: string;
  imdbKey: string;
}

export interface CatalogDefinition {
  id: CatalogId;
  studio: Studio;
  tab: MediaTab;
  animSubTab?: 'movies' | 'series';
  stremioType: StremioType;
  sortMode: 'release' | 'chronological' | 'rating' | 'curated';
  defaultEnabled: boolean;
  universeFilter?: string[];
  itemIds?: string[];
  includeAnimations?: boolean;
  onlyAnimations?: boolean;
}

export interface LocalizedTextMap {
  'pt-BR': string;
  'pt-PT': string;
  'en-US': string;
  'es-ES': string;
  'ru-RU': string;
  'de-DE': string;
  'fr-FR': string;
  'hi-IN': string;
  'ja-JP': string;
  'zh-CN': string;
}

export interface EpisodeEntry {
  season: number;
  episode: number;
  released: string;
  title: string;
  titleLocalized?: Partial<LocalizedTextMap>;
  overview: string;
  overviewLocalized?: Partial<LocalizedTextMap>;
}

export type UniverseKey =
  | 'UEDC'
  | 'UDC'
  | 'DC_ELSEWORLDS'
  | 'ARROWVERSE'
  | 'DCAMU'
  | 'TOMORROWVERSE'
  | 'DCAU'
  | 'DC_ANIM_SERIES'
  | 'DC_ANIM_STANDALONE'
  | 'MCU'
  | 'XMEN_FOX'
  | 'SONY_SPIDER'
  | 'MARVEL_LEGACY'
  | 'DEFENDERS'
  | 'SPIDERVERSE'
  | 'MARVEL_ANIM_MOVIE'
  | 'XMEN97'
  | 'MARVEL_ANIM_CLASSIC'
  | 'STAR_WARS'
  | 'STAR_TREK'
  | 'INDIANA_JONES'
  | 'DOCTOR_WHO'
  | 'MIDDLE_EARTH'
  | 'WIZARDING_WORLD';

export interface MediaEntry {
  id: string; // Real IMDb ID (tt...)
  tmdbId?: number;
  type: StremioType;
  studio: Studio;
  isAnimation: boolean;
  universe: UniverseKey;
  phase?: string;
  releaseYear: number;
  releaseInfo: string;
  releaseOrder: number;
  chronologicalOrder: number;
  imdbRating: string;
  runtime: string;
  genres: GenreKey[];
  director: string[];
  cast: string[];
  titles: LocalizedTextMap;
  descriptions: Partial<LocalizedTextMap> & { 'en-US': string; 'pt-BR': string };
  poster?: string;
  background?: string;
  episodes?: EpisodeEntry[];
}

export type GenreKey =
  | 'action'
  | 'adventure'
  | 'scifi'
  | 'fantasy'
  | 'drama'
  | 'crime'
  | 'thriller'
  | 'comedy'
  | 'animation'
  | 'mystery';

export interface StremioCatalogExtra {
  name: 'genre' | 'search' | 'skip';
  isRequired?: boolean;
  options?: string[];
}

export interface StremioCatalogDescriptor {
  type: StremioType;
  id: CatalogId;
  name: string;
  extra: StremioCatalogExtra[];
}

export interface StremioManifest {
  id: string;
  version: string;
  name: string;
  description: string;
  logo?: string;
  background?: string;
  resources: Array<'catalog' | 'meta'>;
  types: StremioType[];
  idPrefixes: string[];
  catalogs: StremioCatalogDescriptor[];
  behaviorHints: {
    configurable: boolean;
    configurationRequired: boolean;
  };
  stremioAddonsConfig?: {
    issuer: string;
    signature: string;
  };
}

export interface StremioVideo {
  id: string;
  title: string;
  season: number;
  episode: number;
  released: string;
  overview?: string;
  thumbnail?: string;
}

export interface StremioMetaPreview {
  id: string;
  type: StremioType;
  name: string;
  poster: string;
  posterShape: 'poster' | 'square' | 'landscape';
  background: string;
  logo?: string;
  description: string;
  releaseInfo: string;
  imdbRating: string;
  runtime: string;
  genres: string[];
  director?: string[];
  cast?: string[];
  country?: string;
  language?: string;
  links?: Array<{ name: string; category: string; url: string }>;
}

export interface StremioMetaDetail extends StremioMetaPreview {
  videos?: StremioVideo[];
  behaviorHints?: {
    defaultVideoId?: string;
    hasScheduledVideos?: boolean;
  };
}
