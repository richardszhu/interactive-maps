#!/usr/bin/env node
// Builds Canada's data for the national parks map (public/national-parks/, U.S. and Canada):
//   public/national-parks/data/ca/parks.json       – every national park, national park reserve, the
//                                                    national urban park and the national marine
//                                                    conservation areas
//   public/national-parks/data/ca/boundaries.json  – their boundaries
//
// Sources (public, no key needed):
//   1. Wikipedia – "List of national parks of Canada": name, province, location, date established,
//      area, visitors, natural region, description and photo; World Heritage / Biosphere marks.
//   2. Wikidata – each park's official Parks Canada page.
//   3. UNEP-WCMC & IUCN – World Database on Protected Areas (from Canada's CPCAD): boundaries.
//      (The government's own legislative-boundary layer leaves out parks not yet scheduled
//      under the Canada National Parks Act, such as Pukaskwa, Bruce Peninsula and Sable Island.)
//
// Usage: npm run build-data:canada

import { join } from 'node:path';
import { ROOT, qs, round, getJSON, pool, wikitext, wikidataFacts, plain, nameKey, areaKm2, mergePolygons, offsetFor, writeData } from '../lib/parks.mjs';
import { COLORS } from '../lib/park-colors.mjs';

const OUT = join(ROOT, 'public', 'national-parks', 'data', 'ca');
const PAGE = 'List_of_national_parks_of_Canada';
const WDPA = 'https://data-gis.unep-wcmc.org/server/rest/services/ProtectedSites/The_World_Database_of_Protected_Areas/MapServer/1';

/** The map's colour groups. On the map their ids get a "ca-" prefix, apart from the U.S. ones. */
const CATEGORIES = [
  { id: 'park', label: 'National parks', color: COLORS.park, on: true, main: true },
  { id: 'urban', label: 'Urban park', color: COLORS.other, on: true },
  { id: 'marine', label: 'Marine conservation areas', color: COLORS.water, on: true },
];
/** WDPA designations that each category's rows are matched against. */
const DESIGNATIONS = {
  park: ['National Park', 'National Park Reserve'],
  urban: ['National Urban Park'],
  marine: ['National Marine Conservation Area', 'National Marine Park'],
};
/** Rows whose WDPA record the name match doesn't find: park name → WDPA site_id. */
const WDPA_FALLBACK = {
  'Saguenay–St. Lawrence': 555567527, // a "Marine Park", recorded twice (federal and Québec)
};
/** Parks Canada pages Wikidata doesn't have: park id → path on parks.canada.ca. */
const URL_FALLBACK = {
  'mingan-archipelago': 'pn-np/qc/mingan',
  'mount-revelstoke': 'pn-np/bc/revelstoke',
  pituamkek: 'pn-np/cnpn-cnnp/pituamkek',
  qausuittuq: 'pn-np/nu/qausuittuq',
  'tuktut-nogait': 'pn-np/nt/tuktutnogait',
  'gwaii-haanas-nmca': 'pn-np/bc/gwaiihaanas', // one page for the park reserve and the marine area
  'saguenay-st-lawrence-nmca': 'amnc-nmca/qc/saguenay',
};

/** Old pc.gc.ca addresses (often the French page) → the current English page on parks.canada.ca. */
const canonicalUrl = (url) =>
  url
    .replace(/^https?:\/\/(www\.)?(pc\.gc\.ca|parks\.canada\.ca)\/((fr|fra|en|eng)\/)?/, 'https://parks.canada.ca/')
    .replace(/\/(index(_[ef])?\.(aspx?|html?)|index)$/i, '')
    .replace(/\/$/, '');

/** "{{coord|53|24|N|59|22|W|…}}" or "{{coord|44.35|-68.21|…}}" → [lat, lon]. */
function parseCoord(cell) {
  const m = /\{\{coord\|([^}]*)\}\}/i.exec(cell);
  if (!m) return null;
  const args = m[1].split('|').map((s) => s.trim());
  const ns = args.findIndex((a) => a === 'N' || a === 'S');
  if (ns === -1) return [Number(args[0]), Number(args[1])];
  const ew = args.findIndex((a, i) => i > ns && (a === 'E' || a === 'W'));
  const dms = (parts) => parts.reduce((s, v, i) => s + Number(v || 0) / 60 ** i, 0);
  const lat = dms(args.slice(0, ns)) * (args[ns] === 'S' ? -1 : 1);
  const lon = dms(args.slice(ns + 1, ew)) * (args[ew] === 'W' ? -1 : 1);
  return [round(lat, 4), round(lon, 4)];
}

function parseTable(wt, heading, category) {
  const start = wt.indexOf(heading);
  const tStart = wt.indexOf('{|', start);
  const table = wt.slice(tStart, wt.indexOf('\n|}', tStart));
  const rows = [];
  for (const row of table.split(/\n\|-[^\n]*/).slice(1)) {
    const cells = row
      .split(/\n[!|]/)
      .map((c) => c.replace(/^\s*(?:(?:scope|style)=("[^"]*"|\S+)\s*)+\|(?!\|)/, '').trim())
      .filter((c, i) => i > 0 || c);
    if (cells.length < 8) continue;
    const [nameCell, imageCell, locCell, dateCell, areaCell, visitorsCell, regionCell, descCell] = cells;
    const link = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(nameCell);
    if (!link) continue;
    const name = plain((link[2] || link[1]).replace(/<br\s*\/?>/g, ''));
    const marks = nameCell.slice(link.index + link[0].length);
    const coord = parseCoord(locCell);
    if (!coord) throw new Error(`${name}: no coordinates`);
    const provinces = [...locCell.split(/<br|<small/)[0].matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((m) => (m[2] || m[1]).trim());
    const sortDate = /data-sort-value="?(\d{4}(?:-\d{2}-\d{2})?)/.exec(dateCell)?.[1] ?? /\b(1[89]\d\d|20\d\d)\b/.exec(dateCell)?.[1] ?? null;
    const km2 = Number(/\{\{convert\|\s*([\d,.]+)\s*\|km2/.exec(areaCell)?.[1].replace(/,/g, '')) || null;
    const visitors = Number(visitorsCell.replace(/<ref[\s\S]*$/, '').replace(/[^\d]/g, '')) || null;
    const image = /\[\[(?:File|Image):([^|\]]+)/i.exec(imageCell)?.[1].trim().replace(/_/g, ' ') ?? null;
    const reserve = /\(Reserve\)/i.test(marks) || /reserve/i.test(link[1]);
    const urban = /\(Urban\)/i.test(marks);
    const cat = urban ? 'urban' : category;
    const type =
      cat === 'urban' ? 'National Urban Park'
      : cat === 'marine' ? (/marine park/i.test(link[1]) ? 'National Marine Park' : `National Marine Conservation Area${reserve ? ' Reserve' : ''}`)
      : `National Park${reserve ? ' Reserve' : ''}`;
    rows.push({
      id: nameKey(name).replace(/ /g, '-').replace(/^akami-.*mealy-mountains$/, 'mealy-mountains') + (category === 'marine' ? '-nmca' : ''),
      category: cat,
      type,
      name,
      fullName: link[1].trim().replace(/\s*\(.*\)$/, ''),
      wiki: link[1].trim(),
      url: null,
      states: provinces,
      lat: coord[0],
      lon: coord[1],
      established: sortDate,
      areaKm2: km2,
      visitors,
      image,
      whs: /[*‡]/.test(marks),
      biosphere: /[†‡]/.test(marks),
      region: plain(regionCell),
      desc: plain(descCell),
    });
  }
  return rows;
}

async function loadParks() {
  console.log('1/3 Wikipedia list of national parks of Canada…');
  const wt = await wikitext(PAGE);
  const parks = [
    ...parseTable(wt, '==National parks and national park reserves==', 'park'),
    ...parseTable(wt, '==National Marine Conservation Areas==', 'marine'),
  ];
  const header = wt.slice(wt.indexOf('==National parks and national park reserves=='));
  const visitorsLabel = `Visitors ${/Annual visitors \(([^)]+)\)/.exec(header)?.[1] ?? ''}`.trim();
  if (new Set(parks.map((p) => p.id)).size !== parks.length) throw new Error('duplicate park ids');
  console.log(`    ${parks.length} parks and marine areas`);

  const facts = await wikidataFacts(parks.map((p) => p.wiki));
  for (const p of parks) {
    const site = facts.get(p.wiki)?.website;
    if (URL_FALLBACK[p.id]) p.url = `https://parks.canada.ca/${URL_FALLBACK[p.id]}`;
    else if (site && /parks\.canada\.ca|pc\.gc\.ca/.test(site)) p.url = canonicalUrl(site);
    else throw new Error(`${p.name}: no Parks Canada page (add it to URL_FALLBACK)`);
  }
  return { parks, visitorsLabel };
}

// ---------------------------------------------------------------- boundaries

/** WDPA names end in "National Park Of Canada" and the like: keep the part that names the park. */
const wdpaKey = (name) =>
  nameKey(name)
    .replace(/\b(national (park|urban park|marine park|marine conservation area)( reserve)?( of canada)?)\b.*$/, '')
    .trim();

async function loadBoundaries(parks) {
  console.log('2/3 WDPA records…');
  const desigs = Object.values(DESIGNATIONS).flat();
  const { features } = await getJSON(`${WDPA}/query?${qs({
    where: `iso3='CAN' AND desig_eng IN (${desigs.map((d) => `'${d}'`).join(',')})`,
    outFields: 'site_id,name_eng,desig_eng,gis_area',
    returnGeometry: false,
    f: 'json',
  })}`);
  const records = features.map((f) => f.attributes);
  for (const p of parks) {
    const key = nameKey(p.name);
    const hits = records.filter((r) => DESIGNATIONS[p.category].includes(r.desig_eng) && (wdpaKey(r.name_eng) === key || wdpaKey(r.name_eng).startsWith(key + ' ') || key.startsWith(wdpaKey(r.name_eng) + ' ')));
    const ids = WDPA_FALLBACK[p.name] ? [WDPA_FALLBACK[p.name]] : [...new Set(hits.map((r) => r.site_id))];
    if (!ids.length) console.warn(`    ! ${p.name}: no WDPA record (add it to WDPA_FALLBACK)`);
    else if (ids.length > 1) console.warn(`    ! ${p.name}: several WDPA records ${ids.join(', ')} – using all`);
    p._wdpa = ids;
  }
  const used = new Set(parks.flatMap((p) => p._wdpa));
  for (const r of records) if (!used.has(r.site_id)) console.log(`    unused WDPA record: ${r.site_id} ${r.name_eng} (${r.desig_eng})`);

  console.log('3/3 Boundaries…');
  const out = await pool(parks.filter((p) => p._wdpa.length), 3, async (p) => {
    const fc = await getJSON(`${WDPA}/query?${qs({
      where: `site_id IN (${p._wdpa.join(',')})`,
      outFields: 'site_id',
      outSR: 4326,
      maxAllowableOffset: offsetFor(p.areaKm2 ?? 500),
      geometryPrecision: 5,
      f: 'geojson',
    })}`);
    const coordinates = mergePolygons(fc.features);
    if (!coordinates.length) {
      console.warn(`    ! ${p.name}: empty boundary`);
      return null;
    }
    p.boundary = true;
    p.areaKm2 ??= round(areaKm2(coordinates), 1);
    return { type: 'Feature', properties: { id: p.id, kind: 'park' }, geometry: { type: 'MultiPolygon', coordinates } };
  });
  for (const p of parks) delete p._wdpa;
  return out.filter(Boolean);
}

async function main() {
  const { parks, visitorsLabel } = await loadParks();
  const features = await loadBoundaries(parks);
  parks.sort((a, b) => a.name.localeCompare(b.name));
  for (const p of parks) p.category = `ca-${p.category}`;
  const categories = CATEGORIES.map((c) => ({ ...c, id: `ca-${c.id}` }));
  const counts = Object.fromEntries(categories.map((c) => [c.id, parks.filter((p) => p.category === c.id).length]));
  const meta = {
    generated: new Date().toISOString(),
    code: 'ca',
    country: 'Canada',
    visitorsLabel,
    regionLabel: 'Province / territory',
    officialLabel: 'Parks Canada',
    boundarySource: 'World Database on Protected Areas, from Environment and Climate Change Canada',
    files: { boundaries: 'boundaries.json' },
    categories,
    counts: { ...counts, total: parks.length, withBoundary: parks.filter((p) => p.boundary).length },
    sources: [
      'Wikipedia – List of national parks of Canada (CC BY-SA 4.0); Wikidata',
      'UNEP-WCMC & IUCN – World Database on Protected Areas (from CPCAD, Environment and Climate Change Canada)',
    ],
  };
  await writeData(OUT, { 'parks.json': { meta, parks }, 'boundaries.json': { type: 'FeatureCollection', features } });
  console.log(JSON.stringify(meta.counts));
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
