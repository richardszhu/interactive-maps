# Interactive Maps

Explorable world maps built on open data, sharing one map toolkit.

**Live site: https://richardszhu.github.io/interactive-maps/**

| Map | URL |
| --- | --- |
| [World Heritage Explorer](#world-heritage-explorer): every UNESCO World Heritage site | [/world-heritage/](https://richardszhu.github.io/interactive-maps/world-heritage/) |
| [Travel Advisory Map](#travel-advisory-map): U.S. State Department advisory levels | [/travel-advisories/](https://richardszhu.github.io/interactive-maps/travel-advisories/) |

Every page has a **dark mode**: it follows your system setting, and the 🌙 / ☀️ button switches it
(the choice is remembered). The maps switch to a dark basemap with it.

## Run it

```bash
npm start            # → http://localhost:8000
```

No install is needed: the data and the map libraries are committed. (Node 18+ is the only requirement.
Any static server works too, e.g. `python3 -m http.server -d public`. Opening the HTML files directly
from disk won't work because browsers block `fetch` on `file://`.)

---

## World Heritage Explorer

An interactive map of **every UNESCO World Heritage property** (1,273 sites as of the 2026 list),
with area boundaries for landscapes, cultural / natural / mixed colour-coding, filters, search and
links to each site's official UNESCO page.

![categories](https://img.shields.io/badge/cultural-991-c2562b) ![](https://img.shields.io/badge/natural-240-2e8b57) ![](https://img.shields.io/badge/mixed-42-7b55b5)

![Every World Heritage site on one map, clustered and colour-coded by category](docs/screenshots/overview.jpg)

| Site details with official boundary (satellite basemap) | Filtering by country |
| --- | --- |
| ![Machu Picchu selected, showing its boundary on satellite imagery and the details panel](docs/screenshots/site-detail.jpg) | ![The 62 Italian sites, filtered by country](docs/screenshots/filters.jpg) |

<p align="center">
  <img src="docs/screenshots/mobile.jpg" width="260" alt="Grand Canyon National Park on a phone">
  <br><sub>Works on phones</sub>
</p>

### Features

- **All sites on one map**, clustered; cluster rings show the cultural/natural/mixed mix.
- **Regions, not just points**: 796 properties are drawn as boundary polygons, coloured by category.
  - solid outline: official boundary (UNESCO World Heritage map platform, or WDPA for natural sites)
  - dashed outline: OpenStreetMap boundary (linked via Wikidata, so it may differ from the inscribed area)
  - dotted circle: *approximate extent* (the inscribed area as a circle) for large sites that have no digitised boundary
- **Cultural vs natural**: orange = cultural, green = natural, purple = mixed; sites *in danger* have a red ring.
- **Details panel**: photo, inscription year, criteria, area, description, component parts of serial sites
  (shown on the map and clickable), nearby World Heritage sites, and an **Official UNESCO page ↗** link.
- **Filters**: category, region, country, inscription year range, in danger, has boundary, transboundary.
  Sort by name, newest, oldest, largest or country.
- 🎲 random site, deep links (`world-heritage/#site=274` opens Machu Picchu).

### Data

`npm run build-data:heritage` regenerates `public/world-heritage/data/` from public sources (takes about a minute):

| Source | Used for |
| --- | --- |
| [UNESCO Open Data – World Heritage List](https://data.unesco.org/explore/dataset/whc001/) | every property: names, category, criteria, dates, area, description, image, component points |
| [UNESCO World Heritage Online Map Platform](https://whc.unesco.org/en/map) (ArcGIS feature service) | official core-zone polygons (547 properties) and component points |
| [UNEP-WCMC World Database on Protected Areas](https://www.protectedplanet.net/) | "World Heritage Site (natural or mixed)" polygons for natural sites UNESCO hasn't digitised (matched by name and country; 132 properties) |
| [Wikidata](https://www.wikidata.org/) + [OpenStreetMap](https://www.openstreetmap.org/) via polygons.openstreetmap.fr | remaining boundaries (117 properties), sanity-checked against the site's location and inscribed area |

Boundaries are simplified (detail scales with the size of the site), and polygons that cross the
180° meridian are unwrapped so they draw correctly. The match logs (`scripts/world-heritage/wdpa-match.log`,
`scripts/world-heritage/osm-match.log`) record every accepted and rejected match.

---

## Travel Advisory Map

Every **U.S. State Department Travel Advisory** (218 destinations) on a world map, coloured by level:
1 · exercise normal precautions, 2 · exercise increased caution, 3 · reconsider travel, 4 · do not travel.

![Countries coloured by travel advisory level, with the list sorted by highest level](docs/screenshots/travel-advisories.jpg)

### Features

- **Choropleth by level** with place names on top; islands and microstates too small to click get a
  square marker at world zoom.
- **Areas with their own level**: about 55 advisories give parts of the country a different level
  (Mexico's 32 states, "Do not travel to Cauca", "Reconsider travel to the Luanda metro area"). The
  details panel lists every one by level, and the states / provinces they cover are drawn on top of
  the country in their own level's colour; a dashed outline marks a level that covers only part of a
  province. Click one on the map or in the panel to see it. Filtering by a level also finds countries
  with only some areas at that level.
- **Details panel**: level, date of the last update, risk indicators (crime, terrorism, unrest,
  kidnapping, armed conflict, wrongful detention, health, natural hazards, landmines), the advisory
  text, other advisories in the same region, and a link to the **full advisory on travel.state.gov ↗**.
- **Filters**: level, risk indicator, region, recently updated. Sort by highest level, name, most
  recently updated or region.
- Deep links (`travel-advisories/#country=MEX` opens Mexico).

Not an official government site: always check the full advisory before you travel.

### Data

`npm run build-data:advisories` regenerates `public/travel-advisories/data/` (takes a few seconds):

| Source | Used for |
| --- | --- |
| [U.S. Department of State – Travel Advisories RSS feed](https://travel.state.gov/_res/rss/TAsTWs.xml) | every advisory: level, date, summary, risk indicators, link |
| [Natural Earth 1:50m Admin 0 countries](https://www.naturalearthdata.com/) (v5.1.2, public domain) | country polygons |
| Full advisory pages on travel.state.gov, via the [Wayback Machine](https://web.archive.org/) (`area-pages.json`) | the "Risks in specific areas" of each advisory |
| [Natural Earth 1:10m Admin 1 states and provinces](https://www.naturalearthdata.com/) (v5.1.2) | state / province polygons for those areas |
| `scripts/travel-advisories/areas.mjs` (kept by hand) | which states / provinces each area covers |

Advisories are matched to polygons by the ISO code in each advisory's URL. Places that have their own
advisory but that Natural Earth folds into another country (French Guiana, Guadeloupe, Martinique,
Bonaire, Saba and Sint Eustatius, Gaza, the West Bank) are cut out of the parent country.

Areas with their own level come from two places. The feed only carries each advisory's summary, which
often states some of them ("Do Not Travel to: Arauca, Cauca …"); the build reads those statements. The
full advisory page lists them all under "Risks in specific areas", but travel.state.gov doesn't serve
its pages to scripts, so `npm run fetch-area-pages:advisories` saves that section from the Wayback
Machine's latest copy of each page to `scripts/travel-advisories/area-pages.json` (it takes a while:
the archive rate-limits). The build uses a saved page instead of the feed only when the page was
issued on the advisory's current date, so an out-of-date copy is never shown.

Which states / provinces an area covers is kept by hand in `areas.mjs`, with the advisory date it was
checked against: when the feed has a newer date for that advisory, the build prints a warning to check
it and bump `asOf`.

To refresh everything: `npm run build-data:advisories && npm run fetch-area-pages:advisories && npm run build-data:advisories`.

---

## Deploy

Every push to `main` runs the tests and publishes `public/` to GitHub Pages
(`.github/workflows/pages.yml`). Each map is a sub-URL of the site, and the landing page at the root
links to them. Old links to the World Heritage map (`/#site=274`) redirect to `/world-heritage/#site=274`.

`npm run build-data` refreshes the data of every map.

## Tests

```bash
npm test
```

Checks each map's generated data (completeness, valid coordinates and geometry, known entries) and
smoke-tests the server, the landing page and every map's assets.

## Layout

```
public/
  index.html               landing page: pick a map
  shared/map-kit.{js,css}  what every map shares: Leaflet map + basemaps, sidebar with search,
                           lazily rendered result list and detail view, deep links, filter chips
  world-heritage/          index.html, app.js, styles.css, data/
  travel-advisories/       index.html, app.js, styles.css, data/
  vendor/                  Leaflet, Leaflet.markercluster
scripts/
  world-heritage/build-data.mjs, travel-advisories/build-data.mjs   data pipelines
  serve.mjs (static server), vendor.mjs
tests/                     node:test suites
```

### Adding a map

1. Copy `public/travel-advisories/` to `public/<new-map>/` and change its `app.js`: load your data, draw
   your layers, and wire the shared `ResultList`, `initSidebar`, `hashRoute` and `chipGroup` from
   `../shared/map-kit.js`.
2. Add a data pipeline in `scripts/<new-map>/build-data.mjs` and a `build-data:<new-map>` npm script.
3. Add a card to `public/index.html` (with a 720px-wide thumbnail in `public/shared/thumbs/`) and an
   entry in `MAPS` in `tests/server.test.mjs`.
