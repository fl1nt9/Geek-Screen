import { Fragment, type MouseEvent as ReactMouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare } from './components/StudioIcons';
import { CATALOG_DEFINITIONS, decodeConfig, DEFAULT_CONFIG, encodeConfig } from './shared/config';
import { getCatalogLabel, resolveLanguageFromLocales, UI_STRINGS } from './shared/i18n';
import type { CatalogDefinition, CatalogId, HeroesAddonConfig, Studio, SupportedLanguage } from './shared/types';

function detectBrowserLanguage(): SupportedLanguage {
  if (typeof navigator === 'undefined') return DEFAULT_CONFIG.lang;
  const browserLocales: string[] = [];

  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    browserLocales.push(...navigator.languages);
  } else if (navigator.language) {
    browserLocales.push(navigator.language);
  }

  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (intlLocale) browserLocales.push(intlLocale);
  } catch {
    // Ignore environments without Intl locale resolution
  }

  return resolveLanguageFromLocales(browserLocales);
}

function readInitialConfigFromPath(): HeroesAddonConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  const segments = window.location.pathname.split('/').filter(Boolean);
  if (segments.length >= 1 && segments[0] !== 'configure') {
    const candidate = segments[0];
    if (candidate !== 'manifest.json' && candidate !== 'api') {
      return decodeConfig(candidate);
    }
  }
  return { ...DEFAULT_CONFIG, lang: detectBrowserLanguage() };
}

async function verifyTmdbKeyDirect(apiKey: string, signal: AbortSignal): Promise<boolean> {
  const isBearer = apiKey.length > 48 && apiKey.includes('.');
  const url = isBearer
    ? 'https://api.themoviedb.org/3/configuration'
    : `https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(apiKey)}`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (isBearer) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(url, { method: 'GET', headers, signal });
  if (!res.ok) return false;
  const data = (await res.json()) as { images?: unknown };
  return Boolean(data?.images);
}

async function verifyImdbKeyDirect(apiKey: string, signal: AbortSignal): Promise<boolean> {
  const isTvApi = /^k_[A-Za-z0-9]{6,}$/i.test(apiKey);
  if (isTvApi) {
    const res = await fetch(`https://tv-api.com/en/API/Title/${encodeURIComponent(apiKey)}/tt0468569`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { id?: string; errorMessage?: string };
    return Boolean(data?.id === 'tt0468569' && !data.errorMessage);
  }

  const res = await fetch(`https://www.omdbapi.com/?i=tt0468569&apikey=${encodeURIComponent(apiKey)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { Response?: string; imdbID?: string };
  return data?.Response === 'True' && data.imdbID === 'tt0468569';
}

type ApiValidationStatus = 'idle' | 'checking' | 'valid' | 'invalid';

function useApiKeyValidation(
  apiKey: string,
  endpoint: string,
  directVerify: (key: string, signal: AbortSignal) => Promise<boolean>,
): ApiValidationStatus {
  const [status, setStatus] = useState<ApiValidationStatus>(() => (apiKey.trim() ? 'checking' : 'idle'));

  useEffect(() => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setStatus('idle');
      return;
    }

    setStatus('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ apiKey: trimmed }),
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as { valid?: boolean };
            setStatus(data.valid ? 'valid' : 'invalid');
            return;
          }
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
        }

        const directValid = await directVerify(trimmed, controller.signal);
        setStatus(directValid ? 'valid' : 'invalid');
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setStatus('invalid');
        }
      }
    }, 450);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [apiKey, endpoint, directVerify]);

  return status;
}

function TabCornerCurves({ fillClass }: { fillClass: string }) {
  return (
    <>
      <svg
        viewBox="0 0 8 8"
        className={`w-2 h-2 absolute right-[calc(100%-0.5px)] bottom-0 pointer-events-none ${fillClass}`}
        aria-hidden="true"
      >
        <path d="M0 8H8V0A8 8 0 0 1 0 8Z" />
      </svg>
      <svg
        viewBox="0 0 8 8"
        className={`w-2 h-2 absolute left-[calc(100%-0.5px)] bottom-0 pointer-events-none ${fillClass}`}
        aria-hidden="true"
      >
        <path d="M0 0V8H8A8 8 0 0 1 0 0Z" />
      </svg>
    </>
  );
}

interface StudioTheme {
  accentHex: string;
  activeTabBgClass: string;
  activeSubTabInactiveClass: string;
  cornerFillClass: string;
  borderClass: string;
  focusRingClass: string;
}

const BLOCK_THEME: StudioTheme = {
  accentHex: '#00B2A4',
  activeTabBgClass: 'bg-[#00B2A4] text-[#0D2626]',
  activeSubTabInactiveClass: 'bg-transparent text-[#0D2626] hover:bg-[#0D2626]/15',
  cornerFillClass: 'fill-[#00B2A4]',
  borderClass: 'border-[#00B2A4]',
  focusRingClass: 'focus-visible:ring-[#00B2A4]',
};

interface StudioBlockConfig {
  id: Studio;
  label: string;
  logoSrc: string;
  logoHeightClass: string;
}

const STUDIO_BLOCKS: StudioBlockConfig[] = [
  { id: 'dc', label: 'DC', logoSrc: '/icons/dc.svg', logoHeightClass: 'h-[58px]' },
  { id: 'marvel', label: 'MARVEL', logoSrc: '/icons/marvel.svg', logoHeightClass: 'h-[50px]' },
  { id: 'star_wars', label: 'Star Wars', logoSrc: '/icons/star_wars.svg', logoHeightClass: 'h-[52px]' },
  { id: 'star_trek', label: 'Star Trek', logoSrc: '/icons/star_trek.svg', logoHeightClass: 'h-[44px]' },
  { id: 'indiana_jones', label: 'Indiana Jones', logoSrc: '/icons/indiana_jones.svg', logoHeightClass: 'h-[52px]' },
  { id: 'doctor_who', label: 'Whoniverse', logoSrc: '/icons/whoniverse.svg', logoHeightClass: 'h-[30px]' },
  { id: 'lotr', label: 'The Lord of the Rings', logoSrc: '/icons/the_lord_of_the_rings.svg', logoHeightClass: 'h-[50px]' },
  { id: 'harry_potter', label: 'Wizarding World', logoSrc: '/icons/wizarding_world.svg', logoHeightClass: 'h-[60px]' },
];

type BlockTab = 'movies' | 'series';
type FormatSubTab = 'live_action' | 'animation';

const INITIAL_STUDIO_TABS: Record<Studio, BlockTab> = {
  dc: 'movies',
  marvel: 'movies',
  star_wars: 'movies',
  star_trek: 'movies',
  indiana_jones: 'movies',
  doctor_who: 'movies',
  lotr: 'movies',
  harry_potter: 'movies',
};

const INITIAL_STUDIO_SUBTABS: Record<Studio, Record<BlockTab, FormatSubTab>> = {
  dc: { movies: 'live_action', series: 'live_action' },
  marvel: { movies: 'live_action', series: 'live_action' },
  star_wars: { movies: 'live_action', series: 'live_action' },
  star_trek: { movies: 'live_action', series: 'live_action' },
  indiana_jones: { movies: 'live_action', series: 'live_action' },
  doctor_who: { movies: 'live_action', series: 'live_action' },
  lotr: { movies: 'live_action', series: 'live_action' },
  harry_potter: { movies: 'live_action', series: 'live_action' },
};

interface StudioColumnProps {
  label: string;
  logoSrc: string;
  logoHeightClass: string;
  sectionPaddingClass: string;
  theme: StudioTheme;
  activeTab: BlockTab;
  onSelectTab: (tab: BlockTab) => void;
  tabItems: Array<{ id: BlockTab; label: string }>;
  activeSubTab: FormatSubTab;
  onSelectSubTab: (subTab: FormatSubTab) => void;
  subTabs: Array<{ id: FormatSubTab; label: string }>;
  catalogs: CatalogDefinition[];
  catalogCounts: Partial<Record<CatalogId, number>>;
  selectedCatalogSet: ReadonlySet<CatalogId>;
  lang: SupportedLanguage;
  emptyLabel: string;
  selectAllLabel: string;
  clearAllLabel: string;
  onToggleCatalog: (id: CatalogId) => void;
  onToggleAllCatalogs: (ids: CatalogId[], selectAll: boolean) => void;
}

function formatDisplayReleaseInfo(releaseInfo: string): string {
  return releaseInfo.trim().replace(/[-–]$/, '+');
}

function StudioColumn({
  label,
  logoSrc,
  logoHeightClass,
  sectionPaddingClass,
  theme,
  activeTab,
  onSelectTab,
  tabItems,
  activeSubTab,
  onSelectSubTab,
  subTabs,
  catalogs,
  catalogCounts,
  selectedCatalogSet,
  lang,
  emptyLabel,
  selectAllLabel,
  clearAllLabel,
  onToggleCatalog,
  onToggleAllCatalogs,
}: StudioColumnProps) {
  const [expandedIds, setExpandedIds] = useState<Set<CatalogId>>(() => new Set());
  const [loadingIds, setLoadingIds] = useState<Set<CatalogId>>(() => new Set());
  const [titlesCache, setTitlesCache] = useState<Record<string, Array<{ id: string; name: string; releaseInfo?: string }>>>({});

  const selectedCount = catalogs.reduce((count, c) => count + (selectedCatalogSet.has(c.id) ? 1 : 0), 0);
  const allSelected = catalogs.length > 0 && selectedCount === catalogs.length;
  const someSelected = selectedCount > 0 && !allSelected;

  const handleToggleExpand = async (catalog: CatalogDefinition) => {
    const isCurrentlyOpen = expandedIds.has(catalog.id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlyOpen) next.delete(catalog.id);
      else next.add(catalog.id);
      return next;
    });

    if (isCurrentlyOpen) return;

    const cacheKey = `${lang}:${catalog.id}`;
    if (titlesCache[cacheKey]) return;

    setLoadingIds((prev) => new Set(prev).add(catalog.id));
    try {
      const previewToken = encodeConfig({ lang, catalogs: [catalog.id], tmdbKey: '', imdbKey: '' });
      const items: Array<{ id: string; name: string; releaseInfo?: string }> = [];
      const seenIds = new Set<string>();
      for (let skip = 0; skip < 500; skip += 100) {
        const path =
          skip === 0
            ? `/${previewToken}/catalog/${catalog.stremioType}/${catalog.id}.json`
            : `/${previewToken}/catalog/${catalog.stremioType}/${catalog.id}/skip=${skip}.json`;
        const res = await fetch(path);
        if (!res.ok) break;
        const data = (await res.json()) as {
          metas?: Array<{ id?: string; name?: string; releaseInfo?: string }>;
        };
        const page = data.metas ?? [];
        for (const m of page) {
          if (m.id && m.name && !seenIds.has(m.id)) {
            seenIds.add(m.id);
            items.push({ id: m.id, name: m.name, releaseInfo: m.releaseInfo });
          }
        }
        if (page.length < 100) break;
      }
      setTitlesCache((prev) => ({ ...prev, [cacheKey]: items }));
    } catch {
      // Leave empty on network error; user can collapse and retry
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(catalog.id);
        return next;
      });
    }
  };
  return (
    <section className={`flex flex-col items-center ${sectionPaddingClass}`}>
      <div className="mb-7 flex items-center justify-center h-[62px]">
        <img src={logoSrc} alt={label} className={`${logoHeightClass} w-auto max-w-full object-contain`} />
      </div>

      <div className="w-full max-w-[440px] lg:w-fit lg:min-w-[440px] lg:max-w-full">
        <div
          className="grid grid-cols-2 items-end px-5 sm:px-8 -mb-px relative z-10"
          role="tablist"
          aria-label={label}
        >
          {tabItems.map((tab) => {
            const isActive = activeTab === tab.id;

            if (isActive) {
              return (
                <div
                  key={tab.id}
                  className={`relative w-full rounded-t-[10px] ${theme.activeTabBgClass} flex flex-col items-stretch px-1.5 sm:px-3 pt-1.5 pb-[6px]`}
                >
                  <TabCornerCurves fillClass={theme.cornerFillClass} />

                  <button
                    type="button"
                    role="tab"
                    aria-selected={true}
                    onClick={() => onSelectTab(tab.id)}
                    className="font-display font-extrabold text-[14px] sm:text-[17px] leading-none tracking-[0.02em] whitespace-nowrap text-center cursor-pointer focus-visible:outline-none"
                  >
                    {tab.label}
                  </button>

                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:gap-1.5 mt-1.5 w-full" role="tablist" aria-label={tab.label}>
                    {subTabs.map((sub, subIndex) => {
                      const subActive = activeSubTab === sub.id;
                      return (
                        <Fragment key={sub.id}>
                          {subIndex === 1 ? (
                            <span
                              className="w-px h-3 rounded-full bg-[#0D2626] shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                          <button
                            type="button"
                            role="tab"
                            aria-selected={subActive}
                            onClick={() => onSelectSubTab(sub.id)}
                            className={`inline-flex items-center justify-center rounded-full h-[19px] sm:h-[20px] pt-[3px] pb-[3.5px] sm:pt-[4px] sm:pb-[6px] px-1.5 sm:px-2 text-[7.5px] sm:text-[9px] font-display font-extrabold uppercase tracking-[0.01em] sm:tracking-[0.02em] leading-none whitespace-nowrap text-center transition-colors cursor-pointer focus-visible:outline-none ${
                              subActive
                                ? 'bg-[#0D2626] text-[#F2F2F2]'
                                : theme.activeSubTabInactiveClass
                            }`}
                          >
                            {sub.label}
                          </button>
                        </Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`relative w-full font-display font-extrabold text-[14px] sm:text-[17px] leading-none tracking-[0.02em] whitespace-nowrap text-center px-2.5 sm:px-3 pt-1.5 pb-[7px] rounded-t-[10px] cursor-pointer ${
                  isActive
                    ? theme.activeTabBgClass
                    : 'bg-transparent text-[#F2F2F2] hover:text-[#F2F2F2]/75'
                }`}
              >
                {isActive ? <TabCornerCurves fillClass={theme.cornerFillClass} /> : null}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          className={`border ${theme.borderClass} rounded-[16px] sm:rounded-[22px] bg-[#0D2626] px-4 sm:px-5 py-4 sm:py-5 flex flex-col justify-center`}
        >
          {catalogs.length > 0 ? (
            <div className="space-y-2.5 sm:space-y-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={someSelected ? 'mixed' : allSelected}
                onClick={() =>
                  onToggleAllCatalogs(
                    catalogs.map((c) => c.id),
                    !allSelected,
                  )
                }
                className={`w-full flex items-center gap-3 sm:gap-3.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-1 ${theme.focusRingClass} rounded-lg py-0.5`}
              >
                <CheckSquare checked={allSelected} indeterminate={someSelected} boxColor="#F2F2F2" />
                <span className="text-[15px] sm:text-[17px] font-medium text-[#F2F2F2] group-hover:text-[#F2F2F2]/80 transition-colors leading-snug">
                  {allSelected ? selectAllLabel : clearAllLabel}
                </span>
              </button>
              {catalogs.map((catalog) => {
                const checked = selectedCatalogSet.has(catalog.id);
                const count = catalogCounts[catalog.id];
                const displayTitle = `${getCatalogLabel(catalog.id, lang)}${typeof count === 'number' ? ` (${count})` : ''}`;
                const isExpanded = expandedIds.has(catalog.id);
                const isLoading = loadingIds.has(catalog.id);
                const items = titlesCache[`${lang}:${catalog.id}`] ?? [];
                return (
                  <div key={catalog.id} className="w-full">
                    <div className="w-full flex items-center gap-1.5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => onToggleCatalog(catalog.id)}
                        className={`min-w-0 flex items-center gap-3 sm:gap-3.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-1 ${theme.focusRingClass} rounded-lg py-0.5`}
                      >
                        <CheckSquare checked={checked} boxColor={theme.accentHex} />
                        <span className="text-[15px] sm:text-[17px] font-medium text-[#F2F2F2] group-hover:text-[#F2F2F2]/80 transition-colors leading-snug">
                          {getCatalogLabel(catalog.id, lang)}
                          {typeof count === 'number' ? (
                            <span className="font-extrabold"> ({count})</span>
                          ) : null}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={displayTitle}
                        onClick={() => void handleToggleExpand(catalog)}
                        className={`shrink-0 inline-flex items-center justify-center p-1 rounded-lg hover:bg-[#00B2A4]/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 ${theme.focusRingClass}`}
                      >
                        <span className="relative block w-3 h-[11px]" aria-hidden="true">
                          <span
                            className={`absolute top-[3.75px] left-0 w-3 h-[3.5px] rounded-full bg-[#00B2A4] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isExpanded ? 'opacity-0' : 'opacity-100'
                            }`}
                          />
                          <img
                            src="/icons/arrow.svg"
                            alt=""
                            className={`absolute top-[3.75px] left-0 w-3 h-[10.5px] object-contain origin-top transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isExpanded
                                ? 'opacity-100 scale-y-100'
                                : 'opacity-0 scale-y-0'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                    {isExpanded ? (
                      <div className="catalog-scroll mt-1.5 ml-[10px] sm:ml-[11px] mr-1 max-h-[240px] overflow-y-auto overflow-x-hidden">
                        <div className="catalog-hscroll pl-[23px] sm:pl-[26px] pr-2">
                          <div className="space-y-1 w-max min-w-full">
                            {isLoading ? (
                              <p className="text-[12px] sm:text-[13px] font-mono text-[#F2F2F2]/45">...</p>
                            ) : items.length > 0 ? (
                              items.map((item, idx) => (
                                <div
                                  key={`${item.id}-${idx}`}
                                  className="text-[12.5px] sm:text-[13.5px] text-[#F2F2F2]/80 leading-tight flex items-baseline gap-1.5 whitespace-nowrap select-text"
                                >
                                  <span className="font-mono text-[11px] text-[#00B2A4]/80 shrink-0">
                                    {idx + 1}.
                                  </span>
                                  <span>
                                    {item.name}
                                    {item.releaseInfo ? (
                                      <span className="text-[#00B2A4] font-mono text-[11.5px] ml-1">
                                        ({formatDisplayReleaseInfo(item.releaseInfo)})
                                      </span>
                                    ) : null}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <p className="text-[12px] sm:text-[13px] text-[#F2F2F2]/45">{emptyLabel}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-[15px] sm:text-[16px] font-medium text-[#F2F2F2]/40">
              {emptyLabel}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const [config, setConfig] = useState<HeroesAddonConfig>(() => readInitialConfigFromPath());
  const [studioTabs, setStudioTabs] = useState<Record<Studio, BlockTab>>(INITIAL_STUDIO_TABS);
  const [studioSubTabs, setStudioSubTabs] = useState<Record<Studio, Record<BlockTab, FormatSubTab>>>(INITIAL_STUDIO_SUBTABS);
  const [copied, setCopied] = useState(false);
  const [catalogCounts, setCatalogCounts] = useState<Partial<Record<CatalogId, number>>>({});
  const tmdbStatus = useApiKeyValidation(config.tmdbKey, '/api/tmdb/verify', verifyTmdbKeyDirect);
  const imdbStatus = useApiKeyValidation(config.imdbKey, '/api/imdb/verify', verifyImdbKeyDirect);

  const copiedTimeoutRef = useRef<number | null>(null);
  const installFallbackCleanupRef = useRef<(() => void) | null>(null);

  const t = UI_STRINGS[config.lang];

  const configToken = useMemo(() => encodeConfig(config), [config]);

  const manifestHttpsUrl = useMemo(() => {
    if (typeof window === 'undefined') return `/${configToken}/manifest.json`;
    return `${window.location.origin}/${configToken}/manifest.json`;
  }, [configToken]);

  const stremioInstallUrl = useMemo(() => {
    if (typeof window === 'undefined') return `stremio://localhost:7000/${configToken}/manifest.json`;
    return `stremio://${window.location.host}/${configToken}/manifest.json`;
  }, [configToken]);

  const stremioWebInstallUrl = useMemo(
    () => `https://web.stremio.com/#/addons?addon=${encodeURIComponent(manifestHttpsUrl)}`,
    [manifestHttpsUrl],
  );

  // Update HTML lang attribute to match selected metadata language
  useEffect(() => {
    document.documentElement.lang = config.lang;
  }, [config.lang]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/status', { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<{ catalogCounts?: Partial<Record<CatalogId, number>> }>) : null))
      .then((data) => {
        if (data?.catalogCounts) {
          setCatalogCounts(data.catalogCounts);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) window.clearTimeout(copiedTimeoutRef.current);
      if (installFallbackCleanupRef.current) installFallbackCleanupRef.current();
    };
  }, []);

  const selectedCatalogSet = useMemo(() => new Set<CatalogId>(config.catalogs), [config.catalogs]);

  const handleSelectStudioTab = (studio: Studio, tab: BlockTab) => {
    setStudioTabs((prev) => ({ ...prev, [studio]: tab }));
  };

  const handleSelectStudioSubTab = (studio: Studio, tab: BlockTab, subTab: FormatSubTab) => {
    setStudioSubTabs((prev) => ({
      ...prev,
      [studio]: { ...prev[studio], [tab]: subTab },
    }));
  };

  const handleToggleCatalog = (catalogId: CatalogId) => {
    setConfig((prev) => {
      const exists = prev.catalogs.includes(catalogId);
      const nextCatalogs = exists
        ? prev.catalogs.filter((id) => id !== catalogId)
        : [...prev.catalogs, catalogId];
      return { ...prev, catalogs: nextCatalogs };
    });
  };

  const handleToggleAllCatalogs = (ids: CatalogId[], selectAll: boolean) => {
    setConfig((prev) => {
      if (selectAll) {
        const merged = new Set<CatalogId>(prev.catalogs);
        for (const id of ids) merged.add(id);
        return { ...prev, catalogs: Array.from(merged) };
      }
      const removeSet = new Set<CatalogId>(ids);
      return { ...prev, catalogs: prev.catalogs.filter((id) => !removeSet.has(id)) };
    });
  };

  const handleCopyManifestUrl = async () => {
    try {
      await navigator.clipboard.writeText(manifestHttpsUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = manifestHttpsUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    setCopied(true);
    if (copiedTimeoutRef.current) window.clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = window.setTimeout(() => setCopied(false), 2600);
  };

  const handleInstallStremio = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (installFallbackCleanupRef.current) {
      installFallbackCleanupRef.current();
      installFallbackCleanupRef.current = null;
    }

    let handledByApp = false;
    const cleanup = () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('blur', markHandled);
      window.removeEventListener('pagehide', markHandled);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (installFallbackCleanupRef.current === cleanup) {
        installFallbackCleanupRef.current = null;
      }
    };
    const markHandled = () => {
      handledByApp = true;
      cleanup();
    };
    const onVisibilityChange = () => {
      if (document.hidden) markHandled();
    };

    window.addEventListener('blur', markHandled);
    window.addEventListener('pagehide', markHandled);
    document.addEventListener('visibilitychange', onVisibilityChange);

    const fallbackTimer = window.setTimeout(() => {
      cleanup();
      if (!handledByApp && !document.hidden) {
        window.location.assign(stremioWebInstallUrl);
      }
    }, 1500);

    installFallbackCleanupRef.current = cleanup;
    window.location.href = stremioInstallUrl;
  };

  const tabItems = useMemo<Array<{ id: BlockTab; label: string }>>(
    () => [
      { id: 'movies', label: t.tabMovies },
      { id: 'series', label: t.tabSeries },
    ],
    [t],
  );

  const subTabs = useMemo<Array<{ id: FormatSubTab; label: string }>>(
    () => [
      { id: 'live_action', label: t.subLiveAction },
      { id: 'animation', label: t.subAnimation },
    ],
    [t],
  );

  const apiFields = [
    {
      id: 'tmdb-api-input',
      iconSrc: '/icons/tmdb.svg',
      iconAlt: 'TMDB',
      label: t.apiTmdbLabel,
      value: config.tmdbKey,
      status: tmdbStatus,
      onChange: (value: string) => setConfig((prev) => ({ ...prev, tmdbKey: value })),
    },
    {
      id: 'imdb-api-input',
      iconSrc: '/icons/imdb.svg',
      iconAlt: 'IMDb',
      label: t.apiTmdbLabel.replace(/TMDB/i, 'IMDb'),
      value: config.imdbKey,
      status: imdbStatus,
      onChange: (value: string) => setConfig((prev) => ({ ...prev, imdbKey: value })),
    },
  ];

  return (
    <div className="min-h-screen bg-[#0D2626] text-[#F2F2F2] flex flex-col justify-between px-5 sm:px-8 lg:px-10 py-7 lg:py-8 select-none">
      {/* ==================== TOP BAR ==================== */}
      <header className="w-full max-w-[1360px] mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-start gap-y-3.5 sm:gap-x-4">
          {apiFields.map((field, index) => (
            <Fragment key={field.id}>
              {index === 1 ? (
                <span
                  className="hidden sm:block w-px h-[30px] rounded-full bg-[#00B2A4] shrink-0"
                  aria-hidden="true"
                />
              ) : null}
              <div
                className={`flex items-start gap-2.5 w-full max-w-[360px] sm:max-w-[380px] min-w-0 justify-self-center ${
                  index === 0 ? 'lg:pr-6' : 'lg:pl-6'
                }`}
              >
                <img
                  src={field.iconSrc}
                  alt={field.iconAlt}
                  className="h-[30px] w-auto shrink-0 object-contain"
                />
                <div className="flex flex-col flex-1 min-w-0">
                  <div
                    className={`w-full h-[30px] rounded-full p-px ${
                      field.status === 'checking'
                        ? 'tmdb-pill-spin'
                        : field.status === 'invalid'
                          ? 'bg-[#F90606]'
                          : 'bg-[#00B2A4]'
                    }`}
                  >
                    <div className="relative w-full h-full bg-[#0D2626] rounded-full flex items-center">
                      {!field.value ? (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center gap-2 px-3 pointer-events-none"
                        >
                          <img
                            src="/icons/key.svg?v=2"
                            alt=""
                            className="w-3.5 h-3.5 shrink-0 object-contain opacity-40"
                          />
                          <span className="text-xs sm:text-sm font-mono text-[#F2F2F2]/40 truncate">
                            {t.apiKeyPlaceholder}
                          </span>
                        </div>
                      ) : null}
                      <input
                        id={field.id}
                        type="text"
                        value={field.value}
                        onChange={(e) => field.onChange(e.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                        aria-label={field.label}
                        className={`w-full h-full bg-transparent rounded-full pl-4 text-xs sm:text-sm font-mono text-[#F2F2F2] focus:outline-none ${
                          field.status === 'valid' || field.status === 'invalid' ? 'pr-9' : 'pr-4'
                        }`}
                      />
                      {field.status === 'valid' || field.status === 'invalid' ? (
                        <span
                          role="status"
                          aria-live="polite"
                          aria-label={field.status === 'valid' ? t.tmdbValidated : t.tmdbInvalid}
                          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-3 w-3 items-center justify-center pointer-events-none"
                        >
                          <span
                            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                              field.status === 'valid' ? 'bg-[#00B2A4]' : 'bg-[#F90606]'
                            }`}
                          />
                          <span
                            className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                              field.status === 'valid'
                                ? 'bg-[#00B2A4] shadow-[0_0_6px_rgba(0,178,164,0.85)]'
                                : 'bg-[#F90606] shadow-[0_0_6px_rgba(249,6,6,0.85)]'
                            }`}
                          />
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {field.status === 'valid' || field.status === 'invalid' ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`mt-1 flex items-center justify-center text-[11px] leading-none font-medium pointer-events-none ${
                        field.status === 'valid' ? 'text-[#00B2A4]' : 'text-[#F90606]'
                      }`}
                    >
                      {field.status === 'valid' ? t.tmdbValidated : t.tmdbInvalid}
                    </div>
                  ) : null}
                </div>
              </div>
            </Fragment>
          ))}
        </div>
      </header>

      {/* ==================== MAIN SPLIT COLUMNS ==================== */}
      <main className="w-full max-w-[1360px] mx-auto flex-1 flex items-center pt-7 pb-0 lg:py-10">
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 items-start gap-y-10 lg:gap-y-14">
          {STUDIO_BLOCKS.map((studio, index) => {
            const activeTab = studioTabs[studio.id];
            const activeSubTab = studioSubTabs[studio.id][activeTab];
            const catalogs = CATALOG_DEFINITIONS.filter((c) => {
              if (c.studio !== studio.id) return false;
              if (activeSubTab === 'live_action') return c.tab === activeTab;
              return c.tab === 'animations' && c.animSubTab === activeTab;
            });
            return (
              <StudioColumn
                key={studio.id}
                label={studio.id === 'lotr' ? getCatalogLabel('lotr_movies_all', config.lang) : studio.label}
                logoSrc={studio.logoSrc}
                logoHeightClass={studio.logoHeightClass}
                sectionPaddingClass={index % 2 === 0 ? 'lg:pr-10' : 'lg:pl-10'}
                theme={BLOCK_THEME}
                activeTab={activeTab}
                onSelectTab={(tab) => handleSelectStudioTab(studio.id, tab)}
                tabItems={tabItems}
                activeSubTab={activeSubTab}
                onSelectSubTab={(sub) => handleSelectStudioSubTab(studio.id, activeTab, sub)}
                subTabs={subTabs}
                catalogs={catalogs}
                catalogCounts={catalogCounts}
                selectedCatalogSet={selectedCatalogSet}
                lang={config.lang}
                emptyLabel={t.comingSoonLabel}
                selectAllLabel={t.selectAllLabel}
                clearAllLabel={t.clearAllLabel}
                onToggleCatalog={handleToggleCatalog}
                onToggleAllCatalogs={handleToggleAllCatalogs}
              />
            );
          })}
        </div>
      </main>

      {/* ==================== BOTTOM ACTION BAR ==================== */}
      <footer className="w-full max-w-[1360px] mx-auto pt-7 lg:pt-4 pb-0">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-3.5 lg:gap-4">
          {/* Bottom-Left (1st on Mobile): Copyable Manifest Link Pill + Copiado! Confirmation */}
          <div className="order-1 lg:order-none flex items-center justify-center lg:pr-10">
            <div className="flex flex-col lg:flex-row items-center justify-center gap-0 lg:gap-3 w-full lg:w-auto max-w-full">
              <div
                title={manifestHttpsUrl}
                className="border border-[#00B2A4] rounded-full h-[44px] bg-[#0D2626] pl-5 pr-4 flex items-center gap-3 w-full max-w-[340px] lg:w-auto lg:min-w-[310px]"
              >
                <span className="font-mono font-light text-[15px] sm:text-[17px] text-[#F2F2F2] truncate flex-1 select-all">
                  {configToken}
                </span>
                <span className="w-px h-[24px] rounded-full bg-[#00B2A4] shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleCopyManifestUrl}
                  aria-label={t.copyTooltip}
                  title={t.copyTooltip}
                  className={`hover:opacity-70 active:scale-95 transition-all shrink-0 cursor-pointer p-0.5 ${
                    copied ? 'text-[#00B2A4]' : 'text-[#F2F2F2]'
                  }`}
                >
                  <svg
                    viewBox="0 0 100 99.902397"
                    aria-hidden="true"
                    className="w-5 h-5 fill-current"
                  >
                    <g transform="translate(-154.45866,-155.04857)">
                      <path d="m 194.20829,155.04857 c -6.01947,0 -11.01469,4.99521 -11.01469,11.01461 v 11.33005 h 9.44074 v -11.33005 c 0,-0.9532 0.62026,-1.57404 1.57395,-1.57404 h 49.23897 c 0.95319,0 1.57074,0.62025 1.57074,1.57404 v 49.24868 c 0,0.95319 -0.61771,1.57404 -1.57074,1.57404 h -11.43087 v 9.44065 h 11.43087 c 6.01948,0 11.0114,-4.99521 11.0114,-11.01469 v -49.24868 c 0,-6.0194 -4.99192,-11.01453 -11.0114,-11.01461 z m -28.73815,28.64063 c -6.01956,0 -11.01148,4.99184 -11.01148,11.01132 v 49.23905 c 0,6.01948 4.99192,11.0114 11.01148,11.0114 h 49.23897 c 6.01948,0 11.01461,-4.99192 11.01461,-11.0114 v -49.23905 c 0,-6.01948 -4.99513,-11.01132 -11.01461,-11.01132 z m 0,9.43737 h 49.23897 c 0.95319,0 1.57395,0.62025 1.57395,1.57395 v 49.23905 c 0,0.95328 -0.62025,1.57395 -1.57395,1.57395 h -49.23897 c -0.95327,0 -1.57082,-0.62025 -1.57082,-1.57395 v -49.23905 c 0,-0.95328 0.61771,-1.57395 1.57082,-1.57395 z" />
                    </g>
                  </svg>
                </button>
              </div>

              <span
                role="status"
                aria-live="polite"
                className={`text-[#22C55E] text-sm font-medium whitespace-nowrap transition-opacity duration-200 min-w-[72px] text-center lg:text-left ${
                  copied ? 'mt-1.5 lg:mt-0 opacity-100' : 'h-0 overflow-hidden lg:h-auto lg:overflow-visible opacity-0'
                }`}
              >
                {t.copiedLabel}
              </span>
            </div>
          </div>

          {/* Bottom-Center (Bottom on Mobile): Static Stremio & Nuvio Emblems (non-interactive) */}
          <div className="order-3 lg:order-none mt-3.5 lg:mt-0 flex items-center justify-center gap-4" aria-hidden="true">
            <img
              src="/icons/stremio.svg?v=4"
              alt=""
              className="h-[42px] w-auto object-contain transition-transform duration-200 hover:scale-110"
            />
            <span className="w-px h-[34px] rounded-full bg-[#00B2A4] shrink-0" />
            <img
              src="/icons/nuvio.svg?v=4"
              alt=""
              className="h-[42px] w-auto object-contain transition-transform duration-200 hover:scale-110"
            />
          </div>

          {/* Bottom-Right (2nd on Mobile, below Copy Link): INSTALAR Pill Button */}
          <div className="order-2 lg:order-none flex justify-center lg:pl-10">
            <a
              href={stremioInstallUrl}
              onClick={handleInstallStremio}
              className="w-full max-w-[340px] sm:w-auto sm:min-w-[232px] border border-[#00B2A4] rounded-full px-10 h-[44px] inline-flex items-center justify-center font-display font-extrabold text-[19px] tracking-[0.04em] text-[#F2F2F2] bg-[#0D2626] hover:bg-[#F2F2F2] hover:border-[#F2F2F2] hover:text-[#0D2626] active:bg-[#F2F2F2] active:border-[#F2F2F2] active:text-[#0D2626] focus-visible:bg-[#F2F2F2] focus-visible:border-[#F2F2F2] focus-visible:text-[#0D2626] transition-colors whitespace-nowrap"
            >
              {t.installButton}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
