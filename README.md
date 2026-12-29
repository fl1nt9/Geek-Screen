<div align="center">
  <p>
    <img src="public/icons/logo-readme.svg" alt="Geek Screen" width="260" />
  </p>

  <p><strong>Catalogs &amp; Metadata for the Greatest Geek Franchises in History</strong></p>

  <p>
    <img src="https://img.shields.io/badge/version-1.0.0-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Version" />
    <img src="https://img.shields.io/badge/stremio-addon_protocol-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Stremio" />
    <img src="https://img.shields.io/badge/nuvio-compatible-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Nuvio" />
    <img src="https://img.shields.io/badge/franchises-8-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Franchises" />
    <img src="https://img.shields.io/badge/catalogs-67-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Catalogs" />
    <img src="https://img.shields.io/badge/titles-593-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Titles" />
    <img src="https://img.shields.io/badge/languages-10-121212?style=flat-square&labelColor=00B2A4&color=f2f2f2" alt="Languages" />
  </p>

  <p>
    <a href="https://b6227e03307a-geek-screen-docker.baby-beamup.club/">Configurator</a>
    &middot;
    <a href="https://b6227e03307a-geek-screen-docker.baby-beamup.club/manifest.json">Manifest URL</a>
    &nbsp;&nbsp;
    <a href="stremio://b6227e03307a-geek-screen-docker.baby-beamup.club/manifest.json"><img src="public/icons/stremio.svg" alt="Stremio" height="20" valign="middle" /></a>
    &nbsp;<img src="public/icons/divider.svg" alt="|" height="18" valign="middle" />&nbsp;
    <a href="nuvio://b6227e03307a-geek-screen-docker.baby-beamup.club/manifest.json"><img src="public/icons/nuvio.svg" alt="Nuvio" height="20" valign="middle" /></a>
  </p>
</div>

---

## Overview

**Geek Screen** is a configurable Stremio &amp; Nuvio catalog and metadata addon covering **8 franchises** across movies, live-action series, and animations — organized by universe, era, release order, chronological order, and special viewing orders across **10 languages**.

| Franchise | Catalogs | Titles | Included Universes &amp; Orders |
| --- | :---: | :---: | --- |
| **DC Comics** | 24 | 268 | DCEU, DCU, Classic, Burton/Schumacher, Arrowverse, Elseworlds &amp; Streaming, DCAU, DCAMU, Tomorrowverse, Super Friends, Filmation |
| **Marvel Comics** | 23 | 207 | MCU (Release &amp; Chronological), X-Men (Fox), Sony Spider-Man, Spider-Verse, Super Sentai, Yostverse, Madhouse Anime, 80s/90s/Disney XD/Disney Jr |
| **Star Wars** | 6 | 38 | Release, Machete Order, Ernst Rister Order, Live-Action Series, Animations |
| **Star Trek** | 3 | 27 | Movies, Live-Action Series, Animated Series |
| **Indiana Jones** | 2 | 6 | Movies, Series |
| **Whoniverse** | 4 | 17 | Doctor Who Movies, Live-Action Series, Animated Movies &amp; Series |
| **The Lord of the Rings** | 3 | 14 | Middle-earth Movies, Series, Animations |
| **Wizarding World** | 2 | 16 | Harry Potter &amp; Fantastic Beasts Movies, Series |

**Languages (10):** `de-DE` &middot; `en-US` &middot; `es-ES` &middot; `fr-FR` &middot; `hi-IN` &middot; `ja-JP` &middot; `pt-BR` &middot; `pt-PT` &middot; `ru-RU` &middot; `zh-CN`

---

## Usage

1. Open the [configurator](https://b6227e03307a-geek-screen-docker.baby-beamup.club/).
2. Choose your **language** and select the catalogs you want under *Movies*, *Series*, and *Animations*.
3. *(Optional)* Add a **TMDB** (v3 or v4 Bearer) and/or **IMDb** (OMDb / TV-API) key for live metadata enrichment.
4. Click **Install**, or paste the generated `manifest.json` URL into **Stremio** or **Nuvio** (`Settings -> Content & Discovery -> Addons -> Add Addon`). Direct `stremio://` and `nuvio://` buttons are available in the footer.

---

## Self-Hosting (Optional)

```bash
cp .env.example .env
docker compose up -d --build
```

Optional environment variables: `PORT`, `TMDB_API_KEY`, `IMDB_API_KEY`, `PUBLIC_BASE_URL`. Automated Beamup deploys run via `.github/workflows/beamup-deploy.yml`.

---

## Timeline &amp; Catalog References

- **DC &amp; Marvel**
  - [Chronologeek](https://chronologeek.app/pt/)
  - [Story Order](https://storyorder.guide/)
  - [Wikipedia — Films based on DC Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_DC_Comics_publications)
  - [Wikipedia — Television series based on DC Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_DC_Comics_publications)
  - [Wikipedia — Films based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_Marvel_Comics_publications)
  - [Wikipedia — Television series based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_Marvel_Comics_publications)
- **Star Wars**
  - [Wikipedia — List of Star Wars films](https://en.wikipedia.org/wiki/List_of_Star_Wars_films)
  - [Wikipedia — List of Star Wars television series](https://en.wikipedia.org/wiki/List_of_Star_Wars_television_series)
- **Star Trek**
  - [Wikipedia — List of Star Trek films](https://en.wikipedia.org/wiki/List_of_Star_Trek_films)
  - [Wikipedia — List of Star Trek television series](https://en.wikipedia.org/wiki/List_of_Star_Trek_television_series)
- **Indiana Jones**
  - [Wikipedia — Indiana Jones (franchise)](https://en.wikipedia.org/wiki/Indiana_Jones_(franchise))
- **Whoniverse (Doctor Who)**
  - [Wikipedia — List of Doctor Who episodes (2005–present)](https://en.wikipedia.org/wiki/List_of_Doctor_Who_episodes_(2005%E2%80%93present))
- **The Lord of the Rings (Middle-earth)**
  - [Wikipedia — Middle-earth in film](https://en.wikipedia.org/wiki/Middle-earth_in_film)
- **Wizarding World**
  - [Wikipedia — Wizarding World](https://en.wikipedia.org/wiki/Wizarding_World)

---

## Disclaimer

Geek Screen is a **catalog and metadata addon only**. It does not host, index, or provide video streams. Because Nuvio natively consumes standard Stremio Addon Protocol endpoints (`manifest.json`, `catalog`, `meta`), no extra Nuvio runtime package or QuickJS stream-scraper plugin is required. All franchise names, logos, and metadata belong to their respective copyright holders.
