# Interactive Maps

Explorable maps built on open data, sharing one map toolkit.

**Live site: https://richardszhu.github.io/interactive-maps/**

| Map | URL |
| --- | --- |
| [World Heritage Explorer](#world-heritage-explorer): every UNESCO World Heritage site | [/world-heritage/](https://richardszhu.github.io/interactive-maps/world-heritage/) |
| [Travel Advisory Map](#travel-advisory-map): U.S. State Department advisory levels | [/travel-advisories/](https://richardszhu.github.io/interactive-maps/travel-advisories/) |
| [National Parks](#national-parks): every national park in the U.S., Canada and China, every NPS site and China's scenic areas | [/national-parks/](https://richardszhu.github.io/interactive-maps/national-parks/) |
| [Sculpture Series](#sculpture-series): every cast of Rodin's Thinker, Burghers and Gates, Sphere Within Sphere and Maman | [/sculpture-series/](https://richardszhu.github.io/interactive-maps/sculpture-series/) |
| [Architecture Series](#architecture-series): famous architects' works, buildings over 350 m, Olympic and World Cup stadiums, Roman arenas, pyramids | [/architecture-series/](https://richardszhu.github.io/interactive-maps/architecture-series/) |

Every page has a **dark mode**: it follows your system setting, and the 🌙 / ☀️ button switches it
(the choice is remembered). The maps switch to a dark basemap with it.

Each map remembers its filters and sort order (not the search) in the browser (`localStorage`); "Reset all
filters" goes back to the default ones.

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

**Refresh from GitHub:** run the [Refresh travel advisories](.github/workflows/refresh-advisories.yml)
workflow from the Actions tab (*Run workflow*). It rebuilds the data; if anything changed and the tests
pass, it commits the data to `main` and deploys the site. When an advisory is newer than its areas in
`areas.mjs`, the run shows a warning and the details panel says the drawn areas may be out of date, until
someone checks them and bumps `asOf`.

To refresh everything by hand: `npm run build-data:advisories && npm run fetch-area-pages:advisories && npm run build-data:advisories`.

---

## National Parks

Every **national park in the United States, Canada and China** on one map: the 64 U.S. national parks (with
Chiricahua in 2026) and every other unit of the National Park System (429 in all: monuments, historic
sites, battlefields, seashores, recreation areas, preserves, parkways and trails), and Canada's 48
national parks and park reserves (with Pituamkek in 2024), Rouge National Urban Park and its four
national marine conservation areas, each with its boundary. In China: the five national parks and the 244
national scenic areas (国家级风景名胜区, like Huangshan and the Li River), the latter as pins.

![National parks on one map, coloured by type](public/shared/thumbs/national-parks.jpg)

### Features

- **Each country keeps its own types**, as a group of chips under its name, but a type has the same
  colour everywhere (`scripts/lib/park-colors.mjs`). At first only the U.S. and Canadian
  national parks (green) are shown. U.S.: national parks, monuments, historic sites, seashores / lakes / rivers, preserves, and
  parkways / trails / other. Canada: national parks, the urban park, marine conservation areas.
  China: national parks, scenic areas. Clicking a country's name shows all of its types (or hides them). The boundaries of the U.S. non-park
  sites load the first time you show them.
- **Boundaries**, including every separate part of a park (Saguaro's two districts, Theodore Roosevelt's
  three units). Where a U.S. national preserve adjoins a park or monument (Denali, Katmai, Wrangell–St.
  Elias, …) it is drawn dashed. Parks that meet at the border, like Waterton Lakes and Glacier, sit side by side.
- **Details panel**: photo, date established, area, visitors with their rank in the country,
  description, World Heritage Site / Biosphere Reserve tags, nearest sites (across the border too), and
  links to **nps.gov** or **Parks Canada**, and Wikipedia. Chinese places also show (and can be searched by)
  their Chinese name.
- **Quick jumps** to the U.S. & southern Canada, Alaska & Yukon, the Arctic, Hawaii, the Caribbean, American Samoa, China and Guam.
- **Filters**: type, state or province, World Heritage Sites, Biosphere Reserves. Sort by name,
  most / least visited, largest, oldest, newest or state.
- 🎲 random site, deep links (`national-parks/#park=yell` opens Yellowstone, `#park=banff` Banff).

### Data

Each country has its own build script, writing to its own folder under `public/national-parks/data/`;
the map loads the folders listed in `app.js`. Adding a country means a new script with the same output
(see the meta fields described in `shared/parks-map.js`) and one more folder in that list.

**United States**: `npm run build-data:parks` regenerates `data/us/` (takes about a minute; Wikipedia
responses are cached in `scripts/.cache/parks/`):

| Source | Used for |
| --- | --- |
| [NPS Land Resources Division boundaries](https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/NPS_Land_Resources_Division_Boundary_and_Tract_Data_Service/FeatureServer) (ArcGIS) | every unit: code, name, designation, state, boundary (and its national preserve) |
| [Wikipedia – List of national parks of the United States](https://en.wikipedia.org/wiki/List_of_national_parks_of_the_United_States) (CC BY-SA) | national parks: date established, area, recreation visitors, description, photo, nps.gov page |
| [Wikipedia – List of areas in the National Park System](https://en.wikipedia.org/wiki/List_of_areas_in_the_United_States_National_Park_System), page summaries | every other unit: its article, area, description, photo and location |
| [Wikidata](https://www.wikidata.org/) | the year each other unit was established |

The NPS designations are grouped into the map's six types in `CATEGORIES` in the build script.
National parks are matched to their boundary unit by name ("Zion" → Zion National Park), since Sequoia
and Kings Canyon share one nps.gov site. Other units are matched to Wikipedia by name.
`SITE_FALLBACK`, `UNIT_FALLBACK` and `WIKI_FALLBACK` cover the names the matching misses. Boundaries are
generalised server-side, with a tolerance that scales with each unit's size, and split into two files:
the national parks, and everything else (loaded on demand).

**Canada**: `npm run build-data:canada` regenerates `data/ca/` (takes a few seconds):

| Source | Used for |
| --- | --- |
| [Wikipedia – List of national parks of Canada](https://en.wikipedia.org/wiki/List_of_national_parks_of_Canada) (CC BY-SA) | every park: name, province, location, date established, area, visitors, natural region, description, photo, World Heritage / Biosphere marks |
| [Wikidata](https://www.wikidata.org/) | each park's Parks Canada page (`URL_FALLBACK` for the ones it lacks) |
| [UNEP-WCMC World Database on Protected Areas](https://www.protectedplanet.net/) (from Canada's CPCAD) | boundaries, matched by name and designation (`WDPA_FALLBACK` for misses) |

The government's own [legislative boundaries](https://open.canada.ca/data/en/dataset/9e1507cd-f25c-4c64-995b-6563bf9d65bd)
leave out parks not yet scheduled under the Canada National Parks Act (Pukaskwa, Bruce Peninsula, Sable
Island, Mealy Mountains, Pituamkek), so the boundaries come from the WDPA instead. Canada's types get a
`ca-` prefix (`ca-park`) to keep them apart from the U.S. ones.

**China**: `npm run build-data:china` regenerates `data/cn/` (takes a few seconds; needs `npm install`, and a
`tar` that reads RAR files, like the one in macOS):

| Source | Used for |
| --- | --- |
| [Jiang et al. 2025](https://doi.org/10.3974/geodb.2025.05.02.V1), Spatial Distribution Dataset of 244 Scenic and Historic Areas | scenic areas: names, province and county, kind, batch, location (`LOCATION_FIX` for the wrong ones) |
| [Wikipedia](https://en.wikipedia.org/wiki/List_of_National_Scenic_and_Historic_Areas_of_China) in English, and in [Chinese](https://zh.wikipedia.org/wiki/国家级风景名胜区) for the areas without an English article | descriptions, photos, links (matched by hand in `articles.mjs`) |
| [Zenodo 18828928](https://zenodo.org/records/18828928) (CC BY 4.0), [OpenStreetMap](https://www.openstreetmap.org/relation/13556512) (ODbL) for Giant Panda | approximate boundaries of the national parks |

China keeps its protected areas out of the WDPA and publishes no boundaries, so the
parks' are approximate and from their pilot stage: Sanjiangyuan has since grown from 123,000 to 190,700 km², and
Wuyi Mountain lacks its Jiangxi side. The details panel says so for each. The scenic areas are pins only. They
are those named up to 2017; provinces have been reorganising theirs since 2026.

## Sculpture Series

Every known cast or version of famous **sculpture series**, on one world map: Rodin's *The Thinker*,
*The Burghers of Calais* and *The Gates of Hell*, Arnaldo Pomodoro's *Sphere Within Sphere* (and his
related *Sfera*, *Sfera grande* and *Rotante* spheres) and Louise Bourgeois's *Maman*.

![Every cast of five sculpture series on a world map](public/shared/thumbs/sculpture-series.jpg)

### Features

- **Colour by series**, and the marker's fill says whether you can see it: on public view (solid), in
  a museum collection but not on display (faded), on private or corporate grounds (dotted), or
  listed somewhere but unverified (dashed ring). Toggle each with the chips.
- **Details panel**: title, year, size, indoors or outdoors, a note on where exactly it stands, the
  **sources** for the entry, what the series is, and the other casts of the series, nearest first.
- Filters by country and "outdoors only"; sort by country, place, year or series. 🎲 random cast, deep
  links (`sculpture-series/#work=vatican`).

### Data

The list is kept by hand in `scripts/sculpture-series/works.mjs`, with sources for every entry:
there is no official open list for these series. `npm run build-data:sculptures` checks it (and that
each photo exists on Wikimedia Commons) and writes `public/sculpture-series/data/works.json`.

| Series | What counts | Sources |
| --- | --- | --- |
| *Sphere Within Sphere* (Pomodoro) | spheres in public places and collections | museum collection records, the Fondazione Arnaldo Pomodoro's pages and its [works-in-the-world map](https://www.fondazionearnaldopomodoro.it/la-fondazione/arnaldo-pomodoro/arnaldo-pomodoro-opere-nel-mondo/) (for coordinates), [Wikipedia](https://en.wikipedia.org/wiki/Sphere_Within_Sphere), news of installations and sales |
| *The Thinker* (Rodin) | the authorised monumental bronzes: cast in Rodin's lifetime, or for the Musée Rodin afterwards (numbered up to 12) | T. Beentjes, [*Casting Rodin's Thinker*](https://pure.uva.nl/ws/files/32106115/8.pdf) (2019, census of the casts), H. de Roos's RODIN-WEB lists (via the Wayback Machine), the holding museums |
| *The Burghers of Calais* (Rodin) | the 12 full-size bronzes | [Wikipedia](https://en.wikipedia.org/wiki/The_Burghers_of_Calais), the Musée Rodin, the holding museums |
| *The Gates of Hell* (Rodin) | the bronze casts (an edition of 8) | [Wikipedia](https://en.wikipedia.org/wiki/The_Gates_of_Hell), the holding museums' records |
| *Maman* (Bourgeois) | the steel original and the six bronzes | [Tate](https://www.tate.org.uk/press/press-releases/tate-acquires-louise-bourgeoiss-giant-spider-maman), [Wikipedia](https://en.wikipedia.org/wiki/Maman_(sculpture)), the holding museums |

The foundation's catalogue raisonné would settle the sphere list, but it is behind a login and may not
be reproduced, so the list is built from public sources and may miss spheres. Versions that are gone
(the Santa Giulia sphere in Milan, sold in 2025; the Rozzano sphere, burned in 2001) or that no source
can place are listed in `REMOVED` in `works.mjs` and left off the map.

---

## Architecture Series

About 1,500 buildings in 19 **series**, on one world map, in three groups:

- **Architects**: every located built work of Frank Lloyd Wright, Le Corbusier, I. M. Pei,
  Hundertwasser, Louis Kahn, Antoni Gaudí, Frank Gehry and Zaha Hadid.
- **Closed sets**: Moscow's Seven Sisters (and their five sister towers), Le Corbusier's five Unités
  d'Habitation, every former world's tallest building, every building of 350 m or more, every Olympic
  main stadium, every World Cup final stadium (men's and women's), Norway's 28 stave churches, and the
  World's Fair landmarks still standing.
- **Ancient**: Roman amphitheatres, Roman theatres and Egyptian pyramids.

![The architecture series on a world map](public/shared/thumbs/architecture-series.jpg)

### Features

- **Colour by series**, and the marker says whether the building still stands: standing (solid),
  ancient remains (faded), rebuilt on the same site (dashed ring) or demolished (✕).
- Series chips are grouped. Click a group's heading to show or hide the whole group.
- **Details panel**: three facts per series (height and floors, the Games, the pharaoh…), the lead of the
  building's Wikipedia article, its sources, and the rest of the series nearest first.
- Filters by country; sort by country, name, age (BC dates sort first) or series. 🎲 random building,
  deep links (`architecture-series/#building=supertall-burj-khalifa`).

### Data

`npm run build-data:architecture` writes `public/architecture-series/data/works.json` from:

| Source | Used for |
| --- | --- |
| `scripts/architecture-series/architects.json` | the architects' works: a snapshot built from the Wikipedia lists of each architect's works (Storrer's numbering for Wright, the German list for Hundertwasser), with coordinates from the articles or Wikidata. Works that can't be placed precisely are left out. |
| `scripts/architecture-series/sets.json` | the closed sets, checked by hand against the Wikipedia articles named in each series' `rule` in `series.mjs`. |
| [Wikipedia – List of tallest buildings](https://en.wikipedia.org/wiki/List_of_tallest_buildings) | buildings of 350 m or more, read fresh on each build, with coordinates from each article (or Wikidata). Two towers with no article can't be placed. |
| Wikipedia lists of [Roman amphitheatres](https://en.wikipedia.org/wiki/List_of_Roman_amphitheatres), [Roman theatres](https://en.wikipedia.org/wiki/List_of_Roman_theatres) and [Egyptian pyramids](https://en.wikipedia.org/wiki/List_of_Egyptian_pyramids) | the ancient sites with coordinates, read fresh on each build |
| Wikipedia page summaries, Wikimedia Commons | each building's description and photo |

Each series' inclusion rule is shown on the map in its details panel.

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
  shared/parks-map.{js,css} the national parks map: countries, categories, boundaries, details;
                           national-parks/app.js calls parksMap() with its settings
  national-parks/          index.html, app.js (settings), data/us/, data/ca/, data/cn/
  shared/series-map.{js,css} maps of the items in a few series: colour by series, a status per item,
                           sources, the rest of the series nearest first; each page calls seriesMap()
  sculpture-series/        index.html, app.js (settings), data/
  architecture-series/     index.html, app.js (settings), data/
  vendor/                  Leaflet, Leaflet.markercluster
scripts/
  world-heritage/build-data.mjs, travel-advisories/build-data.mjs,
  national-parks/build-data.mjs (U.S.), canada-parks/build-data.mjs (Canada),
  china-parks/build-data.mjs (China),
  sculpture-series/build-data.mjs (+ works.mjs, the hand-kept list)
  architecture-series/build-data.mjs (+ series.mjs, architects.json, sets.json)   data pipelines
  lib/parks.mjs            what the pipelines share (Wikipedia, Wikidata, Commons, ArcGIS helpers)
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
