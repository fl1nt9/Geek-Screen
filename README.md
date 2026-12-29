<div align="center">
  <h1>
    <img src="public/icons/logo.svg" alt="Geek Screen" width="76" />
    <br />
    Geek Screen
  </h1>

  <p><strong>Minimalist Stremio &amp; Nuvio Catalog &amp; Metadata Addon for DC and Marvel</strong></p>

  <p>
    <img src="https://img.shields.io/badge/version-1.1.0-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Version" />
    <img src="https://img.shields.io/badge/stremio-addon_protocol-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Stremio" />
    <img src="https://img.shields.io/badge/nuvio-compatible-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Nuvio" />
    <img src="https://img.shields.io/badge/catalogs-52-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Catalogs" />
    <img src="https://img.shields.io/badge/titles-451-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Titles" />
    <img src="https://img.shields.io/badge/languages-10-121212?style=flat-square&labelColor=1f1f1f&color=f2f2f2" alt="Languages" />
  </p>
</div>

---

## Overview

**Geek Screen** is a configurable Stremio &amp; Nuvio catalog and metadata addon for **DC Comics** and **Marvel Comics** movies, live-action series, and animations — organized by universe, era, release order, and chronological order across 10 languages.

---

## Usage

1. Open the configurator in your browser.
2. Select your preferred **language** and toggle the **DC** and **Marvel** catalogs you want under *Movies*, *Series*, and *Animations*.
3. *(Optional)* Enter a **TMDB** (v3 or v4 Bearer) and/or **IMDb** (OMDb / TV-API) key for live metadata enrichment.
4. Click **Install** (or copy the generated `manifest.json` URL and paste it into **Stremio** or **Nuvio** -> *Settings -> Content & Discovery -> Addons -> Add Addon*). You can also use the Stremio (`stremio://`) and Nuvio (`nuvio://`) icons in the footer for direct installation.

---

## Timeline & Catalog References

- [Chronologeek](https://chronologeek.app/pt/)
- [Story Order](https://storyorder.guide/)
- [Wikipedia — Films based on DC Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_DC_Comics_publications)
- [Wikipedia — Television series based on DC Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_DC_Comics_publications)
- [Wikipedia — Films based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_films_based_on_Marvel_Comics_publications)
- [Wikipedia — Television series based on Marvel Comics](https://en.wikipedia.org/wiki/List_of_television_series_based_on_Marvel_Comics_publications)

---

## Disclaimer

Geek Screen is a **catalog and metadata addon only**. It does not host, index, or provide video streams. Because Nuvio natively consumes standard Stremio Addon Protocol endpoints (`manifest.json`, `catalog`, `meta`), no extra Nuvio runtime package or QuickJS stream-scraper plugin is required. All franchise names, logos, and metadata belong to their respective copyright holders.
