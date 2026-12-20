# World Heritage Explorer

An interactive map of **every UNESCO World Heritage property** (1,273 sites as of the 2026 list),
with area boundaries for landscapes, cultural / natural / mixed colour-coding, filters, search and
links to each site's official UNESCO page.

**Live site: https://richardszhu.github.io/unesco-map/**

![categories](https://img.shields.io/badge/cultural-991-c2562b) ![](https://img.shields.io/badge/natural-240-2e8b57) ![](https://img.shields.io/badge/mixed-42-7b55b5)

![Every World Heritage site on one map, clustered and colour-coded by category](docs/screenshots/overview.jpg)

| Site details with official boundary (satellite basemap) | Filtering by country |
| --- | --- |
| ![Machu Picchu selected, showing its boundary on satellite imagery and the details panel](docs/screenshots/site-detail.jpg) | ![The 62 Italian sites, filtered by country](docs/screenshots/filters.jpg) |

<p align="center">
  <img src="docs/screenshots/mobile.jpg" width="260" alt="Grand Canyon National Park on a phone">
  <br><sub>Works on phones</sub>
</p>

## Run it

```bash
npm start            # → http://localhost:8000
```

No install is needed: the data and the map libraries are committed. (Node 18+ is the only requirement.
Any static server works too, e.g. `python3 -m http.server -d public`. Opening `index.html` directly from
disk won't work because browsers block `fetch` on `file://`.)

## Features

- **All sites on one map**, clustered; cluster rings show the cultural/natural/mixed mix.
- **Regions, not just points**: 796 properties are drawn as boundary polygons, coloured by category.
  - solid outline: official boundary (UNESCO World Heritage map platform, or WDPA for natural sites)
  - dashed outline: OpenStreetMap boundary (linked via Wikidata, so it may differ from the inscribed area)
  - dotted circle: *approximate extent* (the inscribed area as a circle) for large sites that have no digitised boundary
- **Cultural vs natural**: orange = cultural, green = natural, purple = mixed; sites *in danger* have a red ring.
- **Details panel**: photo, inscription year, criteria, area, description, component parts of serial sites
  (shown on the map and clickable), nearby World Heritage sites, and an **Official UNESCO page ↗** link.
- **Search** by site or country (accent-insensitive; press `/` to focus, `Enter` to open the top hit, `Esc` to clear).
- **Filters**: category, region, country, inscription year range, in danger, has boundary, transboundary.
  Sort by name, newest, oldest, largest or country. Tick **In view** to list only what is on screen.
- 🎲 random site, deep links (`#site=274` opens Machu Picchu; back/forward works), basemaps
  (street, OSM, light, terrain, satellite), works on phones.

## Data

`npm run build-data` regenerates `public/data/` from public sources (takes about a minute):

| Source | Used for |
| --- | --- |
| [UNESCO Open Data – World Heritage List](https://data.unesco.org/explore/dataset/whc001/) | every property: names, category, criteria, dates, area, description, image, component points |
| [UNESCO World Heritage Online Map Platform](https://whc.unesco.org/en/map) (ArcGIS feature service) | official core-zone polygons (547 properties) and component points |
| [UNEP-WCMC World Database on Protected Areas](https://www.protectedplanet.net/) | "World Heritage Site (natural or mixed)" polygons for natural sites UNESCO hasn't digitised (matched by name and country; 132 properties) |
| [Wikidata](https://www.wikidata.org/) + [OpenStreetMap](https://www.openstreetmap.org/) via polygons.openstreetmap.fr | remaining boundaries (117 properties), sanity-checked against the site's location and inscribed area |

Boundaries are simplified (detail scales with the size of the site), and polygons that cross the
180° meridian are unwrapped so they draw correctly. The match logs (`scripts/wdpa-match.log`,
`scripts/osm-match.log`) record every accepted and rejected match.

## Deploy

Every push to `main` runs the tests and publishes `public/` to GitHub Pages
(`.github/workflows/pages.yml`).

## Tests

```bash
npm test
```

Checks the generated data (completeness, valid coordinates and geometry, known sites, boundaries
close to their sites, no globe-wrapping polygons) and smoke-tests the server and assets.

## Layout

```
public/            static web app (index.html, app.js, styles.css, data/, vendor/)
scripts/           build-data.mjs (data pipeline), serve.mjs (static server), vendor.mjs
tests/             node:test suites
```
