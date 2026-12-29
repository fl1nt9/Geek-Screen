import 'dotenv/config';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { ADDON_VERSION, decodeConfig, VALID_CATALOG_IDS } from '../shared/config.js';
import type { CatalogId, HeroesAddonConfig, StremioType } from '../shared/types.js';
import {
  buildExportBundle,
  buildManifest,
  getCatalogItemCounts,
  parseExtraString,
  resolveCatalog,
  resolveMeta,
} from './stremioEngine.js';
import { resolveEffectiveTmdbKey, verifyTmdbKey } from './tmdbService.js';
import { resolveEffectiveImdbKey, verifyImdbKey } from './imdbService.js';

function getBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;

  const protoHeader = req.headers['x-forwarded-proto'];
  const rawProto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader || req.protocol || 'https';
  const proto = rawProto.split(',')[0].trim() || 'https';

  const fwdHostHeader = req.headers['x-forwarded-host'];
  const rawFwdHost = Array.isArray(fwdHostHeader) ? fwdHostHeader[0] : fwdHostHeader;
  const fwdHost = rawFwdHost?.split(',')[0].trim() || '';

  const rawReqHost = req.headers.host || `localhost:${process.env.PORT || 7000}`;
  const reqHost = rawReqHost.split(',')[0].trim();

  // Beamup/Dokku proxies can send an internal app name (without a domain) in Host / x-forwarded-host.
  let host = fwdHost && (fwdHost.includes('.') || fwdHost.startsWith('localhost')) ? fwdHost : reqHost;
  if (host && !host.includes('.') && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
    host = `${host.replace(/:\d+$/, '')}.baby-beamup.club`;
  }
  return `${proto}://${host}`;
}

function isStremioType(value: string): value is StremioType {
  return value === 'movie' || value === 'series';
}

function isCatalogId(value: string): value is CatalogId {
  return VALID_CATALOG_IDS.has(value as CatalogId);
}

const PUBLIC_JSON_CACHE_CONTROL =
  'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600, stale-if-error=86400';
const PRIVATE_JSON_CACHE_CONTROL = 'private, max-age=300';
const MISS_JSON_CACHE_CONTROL = 'public, max-age=60, s-maxage=60';
const COMPACT_PUBLIC_CONFIG_RE = /^[0-9a-z]+\.[a-z]{2}-[A-Z]{2}$/i;

function getRequestConfig(req: Request, res: Response): HeroesAddonConfig {
  const existing = res.locals.decodedConfig as HeroesAddonConfig | undefined;
  if (existing) return existing;
  const decoded = decodeConfig(req.params.config);
  res.locals.decodedConfig = decoded;
  return decoded;
}

// Treat any :config carrying a user API key or non-compact format conservatively as private
function isPrivateConfigToken(rawConfig: string | undefined, config: HeroesAddonConfig): boolean {
  if (!rawConfig) return false;
  if (config.tmdbKey || config.imdbKey) return true;
  return !COMPACT_PUBLIC_CONFIG_RE.test(rawConfig);
}

// Public read-only CORS middleware required by the Stremio Addon Protocol specification
function stremioCors(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  next();
}

// Apply Cache-Control only on GET 200 *.json responses, separating public vs private config tokens
function addonJsonCache(req: Request, res: Response, next: NextFunction): void {
  const originalJson = res.json.bind(res);
  res.json = (body: unknown): Response => {
    if (
      req.method === 'GET' &&
      res.statusCode === 200 &&
      req.path.toLowerCase().endsWith('.json')
    ) {
      const config = getRequestConfig(req, res);
      const isPrivate = isPrivateConfigToken(req.params.config, config);
      const isNullMeta =
        typeof body === 'object' && body !== null && 'meta' in body && (body as { meta: unknown }).meta === null;
      if (isPrivate) {
        res.setHeader('Cache-Control', PRIVATE_JSON_CACHE_CONTROL);
      } else if (isNullMeta) {
        res.setHeader('Cache-Control', MISS_JSON_CACHE_CONTROL);
      } else {
        res.setHeader('Cache-Control', PUBLIC_JSON_CACHE_CONTROL);
      }
    } else if (res.statusCode >= 400 && !res.getHeader('Cache-Control')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    return originalJson(body);
  };
  next();
}

// Wrap async route handlers so Express 4 forwards rejections to error middleware
function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Container / reverse-proxy healthcheck endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ status: 'ok' });
  });

  // Health & non-sensitive server capability status
  app.get('/api/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      addon: 'Geek Screen',
      version: ADDON_VERSION,
      serverTmdbConfigured: Boolean(resolveEffectiveTmdbKey()),
      serverImdbConfigured: Boolean(resolveEffectiveImdbKey()),
      catalogCounts: getCatalogItemCounts(),
    });
  });

  async function respondKeyVerification(
    res: Response,
    apiKey: string,
    verifier: (key: string) => Promise<{ valid: boolean; mode: string }>,
  ): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    if (!apiKey) {
      res.json({ configured: false, valid: false, mode: 'none' });
      return;
    }
    const check = await verifier(apiKey);
    res.json({ configured: true, ...check });
  }

  // Live TMDB key verification endpoint (checks either :config key or server TMDB_API_KEY)
  app.get(
    ['/api/tmdb/verify', '/api/tmdb/:config/verify'],
    asyncHandler(async (req: Request, res: Response) => {
      const config = getRequestConfig(req, res);
      await respondKeyVerification(res, resolveEffectiveTmdbKey(config.tmdbKey), verifyTmdbKey);
    }),
  );

  app.post(
    '/api/tmdb/verify',
    express.json({ limit: '4kb' }),
    asyncHandler(async (req: Request, res: Response) => {
      const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      await respondKeyVerification(res, rawKey, verifyTmdbKey);
    }),
  );

  // Live IMDb key verification endpoint (OMDb / TV-API)
  app.get(
    ['/api/imdb/verify', '/api/imdb/:config/verify'],
    asyncHandler(async (req: Request, res: Response) => {
      const config = getRequestConfig(req, res);
      await respondKeyVerification(res, resolveEffectiveImdbKey(config.imdbKey), verifyImdbKey);
    }),
  );

  app.post(
    '/api/imdb/verify',
    express.json({ limit: '4kb' }),
    asyncHandler(async (req: Request, res: Response) => {
      const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
      await respondKeyVerification(res, rawKey, verifyImdbKey);
    }),
  );

  // Stremio OPTIONS preflight for protocol routes
  app.options(['/manifest.json', '/:config/manifest.json', '/catalog/*', '/:config/catalog/*', '/meta/*', '/:config/meta/*'], stremioCors, (_req, res) => {
    res.status(204).end();
  });

  // 1. Manifest Routes
  app.get('/manifest.json', stremioCors, addonJsonCache, (req: Request, res: Response) => {
    const config = getRequestConfig(req, res);
    res.json(buildManifest(config, getBaseUrl(req), true));
  });

  app.get('/:config/manifest.json', stremioCors, addonJsonCache, (req: Request, res: Response) => {
    const config = getRequestConfig(req, res);
    res.json(buildManifest(config, getBaseUrl(req)));
  });

  // 2. Catalog Routes (with and without :config and :extra)
  async function handleCatalog(req: Request, res: Response) {
    const typeRaw = req.params.type;
    const idRaw = req.params.id?.replace(/\.json$/i, '');
    const extraRaw = req.params.extra?.replace(/\.json$/i, '');

    if (!isStremioType(typeRaw) || !isCatalogId(idRaw)) {
      res.status(404).json({ metas: [] });
      return;
    }

    const config = getRequestConfig(req, res);
    const extra = parseExtraString(extraRaw);
    const payload = await resolveCatalog({
      config,
      type: typeRaw,
      catalogId: idRaw,
      extra,
    });
    res.json(payload);
  }

  const catalogRouteHandler = asyncHandler(handleCatalog);
  app.get('/catalog/:type/:id.json', stremioCors, addonJsonCache, catalogRouteHandler);
  app.get('/catalog/:type/:id/:extra.json', stremioCors, addonJsonCache, catalogRouteHandler);
  app.get('/:config/catalog/:type/:id.json', stremioCors, addonJsonCache, catalogRouteHandler);
  app.get('/:config/catalog/:type/:id/:extra.json', stremioCors, addonJsonCache, catalogRouteHandler);

  // 3. Meta Routes (with and without :config)
  async function handleMeta(req: Request, res: Response) {
    const typeRaw = req.params.type;
    const idRaw = req.params.id?.replace(/\.json$/i, '');

    if (!isStremioType(typeRaw) || !/^(?:tt\d{5,12}|sh:[a-z0-9_]+)$/.test(idRaw)) {
      res.status(404).json({ meta: null });
      return;
    }

    const config = getRequestConfig(req, res);
    const payload = await resolveMeta({
      config,
      type: typeRaw,
      id: idRaw,
    });
    res.json(payload);
  }

  const metaRouteHandler = asyncHandler(handleMeta);
  app.get('/meta/:type/:id.json', stremioCors, addonJsonCache, metaRouteHandler);
  app.get('/:config/meta/:type/:id.json', stremioCors, addonJsonCache, metaRouteHandler);

  // 4. Export full static JSON bundle for download
  app.get(
    ['/api/export/bundle.json', '/api/export/:config/bundle.json'],
    stremioCors,
    addonJsonCache,
    asyncHandler(async (req: Request, res: Response) => {
      const config = getRequestConfig(req, res);
      const bundle = await buildExportBundle(config, getBaseUrl(req));
      res.setHeader('Content-Disposition', `attachment; filename="geek-screen-${config.lang}.json"`);
      res.json(bundle);
    }),
  );

  // Global JSON error fallback for unhandled route errors
  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
