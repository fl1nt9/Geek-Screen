<div align="center">
  <h1>
    <img src="public/icons/logo.svg" alt="Geek Screen" width="76" />
    <br />
    Geek Screen
  </h1>

  <p><strong>Minimalist Stremio &amp; Nuvio Catalog &amp; Metadata Addon for 8 Franchises</strong></p>

  <p>
    <img src="https://img.shields.io/badge/version-1.1.0-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Version" />
    <img src="https://img.shields.io/badge/stremio-addon_protocol-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Stremio" />
    <img src="https://img.shields.io/badge/nuvio-compatible-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Nuvio" />
    <img src="https://img.shields.io/badge/franchises-8-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Franchises" />
    <img src="https://img.shields.io/badge/catalogs-67-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Catalogs" />
    <img src="https://img.shields.io/badge/titles-593-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Titles" />
    <img src="https://img.shields.io/badge/languages-10-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Languages" />
  </p>

  <p>
    <a href="https://b6227e03307a-geek-screen-docker.baby-beamup.club/">Configurator</a>
    &middot;
    <a href="https://b6227e03307a-geek-screen-docker.baby-beamup.club/manifest.json">Manifest URL</a>
    &middot;
    <a href="stremio://b6227e03307a-geek-screen-docker.baby-beamup.club/manifest.json">Install in Stremio</a>
  </p>
</div>

---

## Overview

**Geek Screen** is a configurable Stremio &amp; Nuvio catalog and metadata addon covering **8 major franchises** across movies, live-action series, and animations — organized by universe, era, release order, chronological order, and special viewing orders across **10 languages**.

### Franchises &amp; Coverage

| Franchise | Catalogs | Unique Titles | Notable Orders &amp; Eras |
| --- | :---: | :---: | --- |
| **DC Comics** | 24 | 268 | DCEU, DCU, Classic, Burton/Schumacher, Arrowverse, Elseworlds &amp; Streaming, DCAU, DCAMU, Tomorrowverse, Super Friends, Filmation |
| **Marvel Comics** | 23 | 207 | MCU (Release &amp; Chronological), X-Men (Fox), Sony Spider-Man, Spider-Verse, Super Sentai, Yostverse, Madhouse Anime, 80s/90s/Disney XD/Disney Jr |
| **Star Wars** | 6 | 38 | Release, Machete Order, Ernst Rister Order, Live-Action Series, Animations |
| **Doctor Who** | 4 | 17 | Movies, Live-Action Series, Animated Movies &amp; Series |
| **Star Trek** | 3 | 27 | Movies, Live-Action Series, Animated Series |
| **Middle-earth** | 3 | 14 | Lord of the Rings &amp; Hobbit Movies, Series, Animations |
| **Wizarding World** | 2 | 16 | Harry Potter &amp; Fantastic Beasts Movies, Series |
| **Indiana Jones** | 2 | 6 | Movies, Series |
| **Total** | **67** | **593** | Movies, Series &amp; Animations |

### Supported Languages (10)

`de-DE` (Deutsch) &middot; `en-US` (English) &middot; `es-ES` (Español) &middot; `fr-FR` (Français) &middot; `hi-IN` (हिन्दी) &middot; `ja-JP` (日本語) &middot; `pt-BR` (Português BR) &middot; `pt-PT` (Português PT) &middot; `ru-RU` (Русский) &middot; `zh-CN` (中文)

---

## Usage

1. Open the [configurator](https://b6227e03307a-geek-screen-docker.baby-beamup.club/) in your browser.
2. Select your preferred **language** and toggle the catalogs you want under *Movies*, *Series*, and *Animations* for any of the 8 franchises.
3. *(Optional)* Enter a **TMDB** (v3 or v4 Bearer) and/or **IMDb** (OMDb / TV-API) key for live metadata enrichment and key verification.
4. Click **Install**, or copy the generated `manifest.json` URL and paste it into **Stremio** or **Nuvio** (`Settings -> Content & Discovery -> Addons -> Add Addon`). Direct deep links (`stremio://` and `nuvio://`) are available in the footer.

You can also export a static JSON bundle directly from `/api/export/bundle.json` (or `/api/export/:config/bundle.json`).

---

## Protocol &amp; API Endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /manifest.json` | Default public addon manifest (`com.geekscreen.metadata`) |
| `GET /:config/manifest.json` | User-configured manifest (language, catalog bitmask, optional keys) |
| `GET /catalog/:type/:id.json` | Catalog list (`movie` or `series`) |
| `GET /catalog/:type/:id/:extra.json` | Catalog with `search`, `genre`, or `skip` extras |
| `GET /meta/:type/:id.json` | Detailed metadata for `tt...` and `sh:...` IDs |
| `GET /api/status` | Server version, enrichment status, and live item counts per catalog |
| `GET\|POST /api/tmdb/verify` | Verify a TMDB v3/v4 API key |
| `GET\|POST /api/imdb/verify` | Verify an IMDb (OMDb / TV-API) key |
| `GET /api/export/bundle.json` | Download full static JSON export bundle |
| `GET /health` | Container / reverse-proxy healthcheck |

All catalog and meta endpoints also accept the `/:config/` prefix. Public unconfigured and compact bitmask responses are cached with `public, max-age=300, s-maxage=1800`; tokens carrying user API keys are served with `private, max-age=300`.

---

## Local Development

Requires **Node.js >= 20.0.0**.

```bash
npm install
cp .env.example .env
npm run dev
```

Available scripts:
- `npm run dev` — Run Express + Vite dev server (`tsx server.ts --dev`)
- `npm run build` — Build frontend bundle to `dist/`
- `npm start` — Start production server (`tsx server.ts`)
- `npm run lint` — Type-check with `tsc --noEmit`
- `npm run clean` — Remove `dist/`

### Environment Variables

| Variable | Required | Description |
| --- | :---: | --- |
| `PORT` | No | Server port (defaults to `3000` locally, `7000` in Docker) |
| `TMDB_API_KEY` | No | Optional server-side TMDB v3 key or v4 Bearer token |
| `IMDB_API_KEY` | No | Optional server-side OMDb or TV-API (`k_...`) key |
| `PUBLIC_BASE_URL` | No | Optional explicit public base URL override for manifest `logo` generation |

---

## Deployment

- **Stremio Beamup:** Configured via `beamup.json` (`geek-screen-docker`) and automated on push to `main`/`master` via `.github/workflows/beamup-deploy.yml` (`Stremio/beamup-deploy-action@v1.0.1`). Reverse-proxy headers without a domain suffix (Dokku/Beamup) are normalized automatically to `.baby-beamup.club`.
- **Docker / Compose:** Ready-to-use multi-stage `Dockerfile` (`node:22-alpine`, non-root `node` user, built-in `/health` check) and `compose.yaml`:
  ```bash
  docker compose up -d --build
  ```
- **Vercel:** Serverless entrypoint provided via `api/index.ts` and `vercel.json`.

---

## Timeline &amp; Catalog References

- [Chronologeek](https://chronologeek.app/pt/)
- [Story Order](https://storyorder.guide/)
- [Wikipedia — Films based on DC Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_DC_Comics_publications)
- [Wikipedia — Television series based on DC Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_DC_Comics_publications)
- [Wikipedia — Films based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_Marvel_Comics_publications)
- [Wikipedia — Television series based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_Marvel_Comics_publications)

---

## Disclaimer

Geek Screen is a **catalog and metadata addon only**. It does not host, index, or provide video streams. Because Nuvio natively consumes standard Stremio Addon Protocol endpoints (`manifest.json`, `catalog`, `meta`), no extra Nuvio runtime package or QuickJS stream-scraper plugin is required. All franchise names, logos, and metadata belong to their respective copyright holders.
