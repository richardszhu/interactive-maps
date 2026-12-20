#!/usr/bin/env node
// Builds the static data files used by the web app:
//   public/world-heritage/data/sites.json        – every World Heritage property (attributes + component points)
//   public/world-heritage/data/boundaries.json   – GeoJSON boundary polygons keyed by property id
//
// Sources (all public, no key needed):
//   1. UNESCO Open Data – World Heritage List (data.unesco.org, dataset whc001)
//   2. UNESCO World Heritage Online Map Platform – official core-zone polygons (ArcGIS)
//   3. UNEP-WCMC World Database on Protected Areas – "World Heritage Site (natural or mixed)"
//      polygons, used to fill gaps for natural/mixed sites UNESCO has no polygon for.
//
// Usage: npm run build-data:heritage

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'public', 'world-heritage', 'data');

const WHC_EXPORT =
  'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json';
const UNESCO_FS =
  'https://services6.arcgis.com/eMd5K6XXEvJETxfQ/arcgis/rest/services/prd_whc_sites_dossiers_elements_v2_view/FeatureServer';
const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const OSM_POLYGONS = 'https://polygons.openstreetmap.fr/get_geojson.py';
const CACHE = join(ROOT, 'scripts', '.cache', 'world-heritage');
const WDPA_POLY =
  'https://data-gis.unep-wcmc.org/server/rest/services/ProtectedSites/The_World_Database_of_Protected_Areas/MapServer/1';

// Serial properties with no coordinates in any source: approximate centroid of their components.
const MANUAL_COORDS = {
  1567: [50.35, 2.85], // WWI Western Front funerary & memory sites (Flanders / Artois / Somme)
  868: [44.0, 0.9], // Routes of Santiago de Compostela in France (south-west France)
};

// ---------------------------------------------------------------- helpers

async function getJSON(url, { retries = 4 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'unesco-map-builder/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const json = await res.json();
      if (json && json.error) throw new Error(`API error ${JSON.stringify(json.error)} for ${url}`);
      return json;
    } catch (err) {
      if (attempt >= retries) throw err;
      const wait = 1000 * 2 ** attempt;
      console.warn(`  retry ${attempt + 1} in ${wait}ms: ${err.message}`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

function qs(params) {
  return new URLSearchParams(params).toString();
}

/** Page through an ArcGIS query endpoint returning GeoJSON features. */
async function arcgisAll(layerUrl, params, pageSize = 1000) {
  const features = [];
  for (let offset = 0; ; offset += pageSize) {
    const url = `${layerUrl}/query?${qs({
      ...params,
      resultOffset: offset,
      resultRecordCount: pageSize,
      f: 'geojson',
    })}`;
    const page = await getJSON(url);
    features.push(...page.features);
    process.stdout.write(`    ${features.length} features\r`);
    const more = page.exceededTransferLimit || page.properties?.exceededTransferLimit;
    if (!more || page.features.length === 0) break;
  }
  process.stdout.write('\n');
  return features;
}

const round = (n, d = 5) => Math.round(n * 10 ** d) / 10 ** d;

function roundCoords(c) {
  return typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(roundCoords);
}

/** Collect polygons (as arrays of rings) from a Polygon/MultiPolygon geometry. */
function polygonsOf(geom) {
  if (!geom) return [];
  if (geom.type === 'Polygon') return [geom.coordinates];
  if (geom.type === 'MultiPolygon') return geom.coordinates;
  return [];
}

function stripHtml(s) {
  if (!s) return '';
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normName(s) {
  return (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9 ]+/g, ' ');
}

const STOP = new Set(
  ('the of and de la le les des du national park parc parque nacional reserve reserves natural ' +
    'nature area areas site sites world heritage protected y e et del di da do das dos islands ' +
    'los las el island iles ile isle isla islas in on its with complex system')
    .split(' ')
);

function tokens(s) {
  return new Set(normName(s).split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t)));
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

// ---------------------------------------------------------------- 1. site list

async function loadSites() {
  console.log('1/5 Fetching World Heritage List from UNESCO Open Data…');
  const fields = [
    'id_no', 'name_en', 'short_description_en', 'category', 'date_inscribed', 'secondary_dates',
    'danger', 'danger_list', 'area_hectares', 'criteria_txt', 'states_names', 'iso_codes',
    'region', 'transboundary', 'main_image_url', 'components_list', 'components_count',
    'geo_point_2d', 'coordinates',
  ];
  const rows = await getJSON(`${WHC_EXPORT}?${qs({ select: fields.join(',') })}`);
  console.log(`    ${rows.length} properties`);

  const sites = rows.map((r) => {
    let components = [];
    try {
      components = JSON.parse(r.components_list || '[]')
        .filter((c) => Number.isFinite(c.latitude) && Number.isFinite(c.longitude))
        .map((c) => [round(c.latitude), round(c.longitude), (c.name || '').trim()]);
    } catch {
      /* ignore malformed */
    }
    let lat = r.geo_point_2d?.lat;
    let lon = r.geo_point_2d?.lon;
    if (!Number.isFinite(lat) && components.length) [lat, lon] = components[0];
    // For serial properties the centroid can fall in the sea or another country:
    // put the marker on the component nearest to it instead.
    if (Number.isFinite(lat) && components.length > 1) {
      let best = components[0];
      let bestD = Infinity;
      for (const c of components) {
        const d = (c[0] - lat) ** 2 + ((c[1] - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
        if (d < bestD) [best, bestD] = [c, d];
      }
      [lat, lon] = best;
    }
    return {
      id: Number(r.id_no),
      name: (r.name_en || '').trim(),
      category: r.category, // Cultural | Natural | Mixed
      year: Number(r.date_inscribed) || null,
      danger: r.danger === 'true' || r.danger === true,
      area: r.area_hectares ?? null,
      criteria: r.criteria_txt || '',
      states: r.states_names || [],
      iso: (r.iso_codes || []).map((c) => c.toUpperCase()),
      region: r.region || '',
      transboundary: r.transboundary === 'true' || r.transboundary === true,
      image: r.main_image_url || null,
      desc: stripHtml(r.short_description_en),
      lat: Number.isFinite(lat) ? round(lat) : null,
      lon: Number.isFinite(lon) ? round(lon) : null,
      components: components.length > 1 ? components : [],
    };
  });
  return sites.filter((s) => s.id);
}

// ---------------------------------------------------------------- 2. UNESCO polygons

async function loadUnescoPolygons() {
  console.log('2/5 Fetching official core-zone polygons from UNESCO map platform…');
  const feats = await arcgisAll(`${UNESCO_FS}/1`, {
    where: '1=1',
    outFields: 'property_id',
    outSR: 4326,
    maxAllowableOffset: 0.0004,
    geometryPrecision: 5,
    orderByFields: 'OBJECTID',
  });
  const byId = new Map();
  for (const f of feats) {
    const id = f.properties?.property_id;
    const polys = polygonsOf(f.geometry);
    if (!id || !polys.length) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(...polys);
  }
  console.log(`    polygons for ${byId.size} properties`);
  return byId;
}

async function loadUnescoPoints() {
  // UNESCO point layer: one point per component part of every property.
  // Used for country codes (iso3, for WDPA matching) and as a fallback for missing coordinates.
  const feats = await arcgisAll(
    `${UNESCO_FS}/0`,
    {
      where: '1=1',
      outFields: 'property_id,property_iso3,element_name_en',
      outSR: 4326,
      orderByFields: 'OBJECTID',
    },
    2000
  );
  const iso3 = new Map();
  const points = new Map();
  for (const f of feats) {
    const a = f.properties || {};
    if (!a.property_id) continue;
    if (a.property_iso3) {
      const set = iso3.get(a.property_id) || new Set();
      a.property_iso3.split(',').forEach((c) => c.trim() && set.add(c.trim().toUpperCase()));
      iso3.set(a.property_id, set);
    }
    const c = f.geometry?.type === 'Point' ? f.geometry.coordinates : null;
    if (c && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
      if (!points.has(a.property_id)) points.set(a.property_id, []);
      points.get(a.property_id).push([round(c[1]), round(c[0]), (a.element_name_en || '').trim()]);
    }
  }
  return { iso3, points };
}

// ---------------------------------------------------------------- 3. WDPA polygons

async function loadWdpa() {
  console.log('3/5 Fetching World Heritage polygons from the World Database on Protected Areas…');
  const feats = await arcgisAll(
    WDPA_POLY,
    {
      where: "desig_eng LIKE 'World Heritage%'",
      outFields: 'site_id,name,name_eng,iso3,rep_area,gis_area',
      outSR: 4326,
      maxAllowableOffset: 0.002,
      geometryPrecision: 4,
    },
    100
  );
  console.log(`    ${feats.length} WDPA World Heritage polygons`);
  return feats;
}

/** Match WDPA polygons (no UNESCO id) to natural/mixed sites lacking a UNESCO polygon. */
function matchWdpa(wdpa, sites, iso3ById, haveIds) {
  const candidates = sites.filter((s) => s.category !== 'Cultural' && !haveIds.has(s.id));
  const assigned = new Map(); // site id -> {score, polys, wdpaName}
  const log = [];
  for (const f of wdpa) {
    const p = f.properties;
    const polys = polygonsOf(f.geometry);
    if (!polys.length) continue;
    const isoSet = new Set((p.iso3 || '').split(/[;,]\s*/).map((c) => c.toUpperCase()));
    const t = new Set([...tokens(p.name), ...tokens(p.name_eng)]);
    const areaKm2 = p.rep_area || p.gis_area || 0;
    let best = null;
    for (const s of candidates) {
      const sIso = iso3ById.get(s.id);
      const sameCountry = sIso && [...sIso].some((c) => isoSet.has(c));
      const nameScore = jaccard(t, tokens(s.name));
      // overseas territories may be filed under a different country code: allow strong name matches
      if (!sameCountry && nameScore < 0.6) continue;
      const sKm2 = (s.area || 0) / 100;
      let areaScore = 0;
      if (sKm2 > 0 && areaKm2 > 0) {
        const ratio = Math.min(sKm2, areaKm2) / Math.max(sKm2, areaKm2);
        areaScore = ratio;
      }
      const score = nameScore * 0.65 + areaScore * 0.35;
      if (!best || score > best.score) best = { s, score, nameScore, areaScore };
    }
    // require a genuine name match (WDPA provides English names); area alone gives false positives
    if (best && best.nameScore > 0.34 && best.score >= 0.3) {
      const prev = assigned.get(best.s.id);
      if (!prev) assigned.set(best.s.id, { score: best.score, polys: [...polys], names: [p.name] });
      else {
        // multiple WDPA parcels for one site (serial properties) – merge
        prev.polys.push(...polys);
        prev.names.push(p.name);
      }
      log.push(`  ✓ ${p.name} → [${best.s.id}] ${best.s.name} (score ${best.score.toFixed(2)})`);
    } else {
      log.push(
        `  ✗ ${p.name} (${p.iso3}) best: ${best ? `[${best.s.id}] ${best.s.name} ${best.score.toFixed(2)}` : 'none'}`
      );
    }
  }
  return { assigned, log };
}

// ---------------------------------------------------------------- 4. OpenStreetMap polygons

/** World Heritage id -> OSM relation ids, via Wikidata (P757 = WHS id, P402 = OSM relation). */
async function loadWikidataOsm() {
  const query = 'SELECT ?whs ?osm WHERE { ?item wdt:P757 ?whs . ?item wdt:P402 ?osm . }';
  const res = await fetch(`${WIKIDATA_SPARQL}?${qs({ query })}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'unesco-map-builder/1.0' },
  });
  if (!res.ok) throw new Error(`Wikidata HTTP ${res.status}`);
  const json = await res.json();
  const map = new Map();
  for (const b of json.results.bindings) {
    const m = /^(\d+)/.exec(b.whs.value);
    const rel = /^\d+$/.test(b.osm.value) ? b.osm.value : null;
    if (!m || !rel) continue;
    const id = Number(m[1]);
    if (!map.has(id)) map.set(id, new Set());
    map.get(id).add(rel);
  }
  return map;
}

async function fetchOsmRelation(rel) {
  const file = join(CACHE, `osm-${rel}.json`);
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    /* not cached */
  }
  let geom = null;
  try {
    const res = await fetch(`${OSM_POLYGONS}?${qs({ id: rel, params: 0 })}`, {
      headers: { 'User-Agent': 'unesco-map-builder/1.0' },
    });
    const text = await res.text();
    if (res.ok && text.startsWith('{')) geom = JSON.parse(text);
  } catch {
    /* network issue – treat as unavailable, but do not cache */
    return null;
  }
  await writeFile(file, JSON.stringify(geom));
  return geom;
}

/** Approximate area in km² of polygons ([lon,lat] rings), outer minus holes. */
function areaKm2(polys) {
  const R = 6371.0088;
  let total = 0;
  for (const poly of polys) {
    poly.forEach((ring, i) => {
      let a = 0;
      for (let j = 0; j < ring.length - 1; j++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[j + 1];
        a += ((x2 - x1) * Math.PI) / 180 * (2 + Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
      }
      a = Math.abs((a * R * R) / 2);
      total += i === 0 ? a : -a;
    });
  }
  return total;
}

function bboxOf(polys) {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polys)
    for (const [x, y] of poly[0]) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  return [minX, minY, maxX, maxY];
}

/** Is any of the site's points inside (or within ~0.25° of) the polygons' bbox? */
function nearSite(polys, site) {
  const [minX, minY, maxX, maxY] = bboxOf(polys);
  const pad = 0.25;
  const pts = [[site.lat, site.lon], ...site.components.map((c) => [c[0], c[1]])];
  return pts.some(([lat, lon]) => lon >= minX - pad && lon <= maxX + pad && lat >= minY - pad && lat <= maxY + pad);
}

async function loadOsmPolygons(sites, haveIds) {
  console.log('4/5 Fetching OpenStreetMap boundaries (via Wikidata links) for remaining sites…');
  await mkdir(CACHE, { recursive: true });
  let links;
  try {
    links = await loadWikidataOsm();
  } catch (err) {
    console.warn(`    skipped OSM step: ${err.message}`);
    return new Map();
  }
  const todo = sites.filter((s) => !haveIds.has(s.id) && links.has(s.id) && s.lat !== null);
  console.log(`    ${todo.length} candidate sites`);
  const out = new Map();
  const log = [];
  let done = 0;
  const queue = [...todo];
  async function worker() {
    while (queue.length) {
      const site = queue.shift();
      const polys = [];
      for (const rel of links.get(site.id)) {
        const g = await fetchOsmRelation(rel);
        polys.push(...polygonsOf(g));
      }
      done++;
      process.stdout.write(`    ${done}/${todo.length}\r`);
      if (!polys.length) {
        log.push(`  ✗ [${site.id}] ${site.name}: no geometry`);
        continue;
      }
      const km2 = areaKm2(polys);
      const siteKm2 = (site.area || 0) / 100;
      // reject relations that are clearly not the property (e.g. a whole city or province)
      const tooBig = siteKm2 > 0 ? km2 > Math.max(siteKm2 * 6, siteKm2 + 5) : km2 > 200;
      // …or only a fragment of it (e.g. a single building of a 200 km² canal)
      const tooSmall = siteKm2 > 1 && km2 < siteKm2 / 30;
      if (!nearSite(polys, site) || tooBig || tooSmall) {
        log.push(`  ✗ [${site.id}] ${site.name}: rejected (osm ${km2.toFixed(1)} km², site ${siteKm2} km², near=${nearSite(polys, site)})`);
        continue;
      }
      log.push(`  ✓ [${site.id}] ${site.name}: osm ${km2.toFixed(1)} km² vs site ${siteKm2} km²`);
      out.set(site.id, polys);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  process.stdout.write('\n');
  await writeFile(join(ROOT, 'scripts', 'world-heritage', 'osm-match.log'), log.sort().join('\n') + '\n');
  console.log(`    accepted ${out.size} OSM boundaries`);
  return out;
}

// ---------------------------------------------------------------- simplification

function sqSegDist(p, a, b) {
  let [x, y] = a;
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx || dy) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) [x, y] = b;
    else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function douglasPeucker(points, sqTol) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let maxD = 0;
    let idx = -1;
    for (let i = first + 1; i < last; i++) {
      const d = sqSegDist(points[i], points[first], points[last]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > sqTol && idx > 0) {
      keep[idx] = 1;
      stack.push([first, idx], [idx, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Simplify polygons; tolerance scales with the property's size so tiny sites keep their shape. */
function simplifyPolys(polys) {
  const [minX, minY, maxX, maxY] = bboxOf(polys);
  const extent = Math.max(maxX - minX, maxY - minY);
  const tol = Math.min(0.003, Math.max(0.00003, extent / 1500));
  const out = [];
  for (const poly of polys) {
    const rings = [];
    poly.forEach((ring, i) => {
      let r = ring.length > 8 ? douglasPeucker(ring, tol * tol) : ring;
      if (r.length < 4) r = i === 0 ? ring : null; // keep outer rings even if they would collapse
      if (r) rings.push(r);
    });
    if (rings.length) out.push(rings);
  }
  return out;
}

/**
 * Make polygons that cross the antimeridian continuous: unwrap each ring so consecutive
 * longitudes never jump by more than 180°, then shift it by ±360° to sit next to the site
 * marker. Leaflet happily draws longitudes outside [-180, 180].
 */
function unwrapAntimeridian(polys, siteLon) {
  return polys.map((poly) =>
    poly.map((ring) => {
      const out = [];
      let offset = 0;
      for (let i = 0; i < ring.length; i++) {
        const [x, y] = ring[i];
        if (i > 0) {
          const d = x + offset - out[i - 1][0];
          if (d > 180) offset -= 360;
          else if (d < -180) offset += 360;
        }
        out.push([x + offset, y]);
      }
      const mean = out.reduce((a, p) => a + p[0], 0) / out.length;
      const shift = Math.round((siteLon - mean) / 360) * 360;
      return shift ? out.map(([x, y]) => [x + shift, y]) : out;
    })
  );
}

// ---------------------------------------------------------------- 5. assemble

async function main() {
  await mkdir(OUT, { recursive: true });
  const [sites, unescoPolys, unescoPts, wdpa] = await Promise.all([
    loadSites(),
    loadUnescoPolygons(),
    loadUnescoPoints(),
    loadWdpa(),
  ]);

  // fill missing coordinates / components from UNESCO's point layer
  for (const s of sites) {
    const pts = unescoPts.points.get(s.id);
    if (!pts?.length) continue;
    if (s.lat === null) {
      [s.lat, s.lon] = pts[0];
      console.log(`    filled coordinates for [${s.id}] ${s.name} from ${pts.length} UNESCO points`);
    }
    if (!s.components.length && pts.length > 1) s.components = pts;
  }
  for (const s of sites) {
    if (s.lat === null && MANUAL_COORDS[s.id]) {
      [s.lat, s.lon] = MANUAL_COORDS[s.id];
      s.approxLocation = true;
    }
  }
  const located = sites.filter((s) => s.lat !== null);
  if (located.length !== sites.length)
    console.warn(`    dropped ${sites.length - located.length} sites with no coordinates`);

  const siteIds = new Set(located.map((s) => s.id));
  const haveIds = new Set([...unescoPolys.keys()].filter((id) => siteIds.has(id)));
  const { assigned, log } = matchWdpa(wdpa, located, unescoPts.iso3, haveIds);
  await writeFile(join(ROOT, 'scripts', 'world-heritage', 'wdpa-match.log'), log.join('\n') + '\n');
  for (const id of assigned.keys()) haveIds.add(id);

  const osmPolys = await loadOsmPolygons(located, haveIds);

  console.log('5/5 Writing output…');
  const features = [];
  for (const s of located) {
    let polys = null;
    let source = null;
    if (unescoPolys.has(s.id)) [polys, source] = [unescoPolys.get(s.id), 'unesco'];
    else if (assigned.has(s.id)) [polys, source] = [assigned.get(s.id).polys, 'wdpa'];
    else if (osmPolys.has(s.id)) [polys, source] = [osmPolys.get(s.id), 'osm'];
    s.boundary = source; // 'unesco' | 'wdpa' | 'osm' | null
    if (!polys) continue;
    features.push({
      type: 'Feature',
      id: s.id,
      properties: { id: s.id, src: source },
      geometry: { type: 'MultiPolygon', coordinates: roundCoords(simplifyPolys(unwrapAntimeridian(polys, s.lon))) },
    });
  }

  const meta = {
    generated: new Date().toISOString(),
    counts: {
      sites: located.length,
      cultural: located.filter((s) => s.category === 'Cultural').length,
      natural: located.filter((s) => s.category === 'Natural').length,
      mixed: located.filter((s) => s.category === 'Mixed').length,
      danger: located.filter((s) => s.danger).length,
      withUnescoBoundary: located.filter((s) => s.boundary === 'unesco').length,
      withWdpaBoundary: located.filter((s) => s.boundary === 'wdpa').length,
      withOsmBoundary: located.filter((s) => s.boundary === 'osm').length,
    },
    sources: [
      'UNESCO World Heritage Centre – World Heritage List (data.unesco.org, whc001)',
      'UNESCO World Heritage Online Map Platform – property boundaries',
      'UNEP-WCMC & IUCN – World Database on Protected Areas (WDPA)',
      'OpenStreetMap contributors (ODbL), linked via Wikidata',
    ],
  };

  located.sort((a, b) => a.name.localeCompare(b.name));
  await writeFile(join(OUT, 'sites.json'), JSON.stringify({ meta, sites: located }));
  await writeFile(join(OUT, 'boundaries.json'), JSON.stringify({ type: 'FeatureCollection', features }));
  console.log(JSON.stringify(meta.counts, null, 2));
  console.log(`Wrote ${OUT}/sites.json and boundaries.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
