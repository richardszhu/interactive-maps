#!/usr/bin/env node
// Builds the U.S. data for the national parks map (public/national-parks/, U.S. and Canada):
//   public/national-parks/data/us/parks.json            – every unit of the National Park System
//   public/national-parks/data/us/boundaries.json       – boundaries of the national parks (and the
//                                                         national preserves that adjoin them)
//   public/national-parks/data/us/boundaries-other.json – boundaries of every other unit, loaded
//                                                         only when the map shows them
//
// Sources (public, no key needed):
//   1. National Park Service – Land Resources Division boundary service (ArcGIS): every unit's
//      code, name, designation, state and official boundary.
//   2. Wikipedia – "List of national parks of the United States": date established, area,
//      recreation visitors, short description and photo of each national park.
//   3. Wikipedia – "List of areas in the United States National Park System": the article, year
//      and area of every other unit; its article's lead paragraph, photo and location come from
//      Wikipedia's page summaries.
//
// Usage: npm run build-data:parks

import { join } from 'node:path';
import {
  ROOT, qs, round, getJSON, pool, wikitext, wikiSummaries, wikidataFacts, shorten, plain, tableRows, nameKey, areaKm2,
  mergePolygons, offsetFor, writeData,
} from '../lib/parks.mjs';
import { COLORS } from '../lib/park-colors.mjs';

const OUT = join(ROOT, 'public', 'national-parks', 'data', 'us');
const NPS = 'https://services1.arcgis.com/fBc8EJBxQRMcHlei/arcgis/rest/services/NPS_Land_Resources_Division_Boundary_and_Tract_Data_Service/FeatureServer';
const PARKS_PAGE = 'List_of_national_parks_of_the_United_States';
const AREAS_PAGE = 'List_of_areas_in_the_United_States_National_Park_System';

/** National parks whose row cites no nps.gov page of their own: name → nps.gov site code. */
const SITE_FALLBACK = {};
/** National parks whose boundary unit the name match doesn't find: name → NPS unit code. */
const UNIT_FALLBACK = {};
/** Units whose Wikipedia article the name match doesn't find: unit code → article title. */
const WIKI_FALLBACK = {
  APPA: 'Appalachian Trail',
  THIS: 'Theodore Roosevelt Island',
  WHIS: 'Whiskeytown National Recreation Area',
  CRMO: 'Craters of the Moon National Monument and Preserve',
  CRMP: 'Craters of the Moon National Monument and Preserve',
  ANIA: 'Aniakchak National Monument and Preserve',
  LOSA: 'Saint Croix National Scenic Riverway',
  RRBH: 'Ronald Reagan Boyhood Home',
  SARA: 'Saratoga National Historical Park',
  MALL: 'National Mall',
  NACA: 'National Capital Parks',
};

/** The map's colour groups, and the NPS designations ("UNIT_TYPE") in each. */
const CATEGORIES = [
  { id: 'park', label: 'National parks', color: COLORS.park, on: true, main: true },
  { id: 'monument', label: 'Monuments', color: COLORS.monument, types: ['National Monuments'] },
  {
    id: 'historic', label: 'Historic sites', color: COLORS.historic,
    types: ['National Historic Sites', 'National Historical Parks', 'International Historic Sites', 'National Memorials',
      'National Battlefields', 'National Battlefield Parks', 'National Battlefield Sites', 'National Military Parks'],
  },
  {
    id: 'recreation', label: 'Seashores, lakes & rivers', color: COLORS.water,
    types: ['National Recreation Areas', 'National Seashores', 'National Lakeshores', 'National Rivers', 'National Wild & Scenic Rivers'],
  },
  { id: 'preserve', label: 'Preserves', color: COLORS.preserve, types: ['National Preserves', 'National Reserves'] },
  { id: 'other', label: 'Parkways, trails & other', color: COLORS.other, types: ['Parkways', 'National Scenic Trails', 'National Trails System', 'Other Designations', 'Affiliated Areas'] },
];
const CATEGORY_OF = Object.fromEntries(CATEGORIES.flatMap((c) => (c.types || []).map((t) => [t, c.id])));
const SINGULAR = {
  'National Parks': 'National Park', 'National Monuments': 'National Monument', 'National Preserves': 'National Preserve',
  'National Reserves': 'National Reserve', 'National Historic Sites': 'National Historic Site',
  'National Historical Parks': 'National Historical Park', 'International Historic Sites': 'International Historic Site',
  'National Memorials': 'National Memorial', 'National Battlefields': 'National Battlefield',
  'National Battlefield Parks': 'National Battlefield Park', 'National Battlefield Sites': 'National Battlefield Site',
  'National Military Parks': 'National Military Park', 'National Recreation Areas': 'National Recreation Area',
  'National Seashores': 'National Seashore', 'National Lakeshores': 'National Lakeshore', 'National Rivers': 'National River',
  'National Wild & Scenic Rivers': 'Wild & Scenic River', Parkways: 'Parkway', 'National Scenic Trails': 'National Scenic Trail',
  'National Trails System': 'National Trail', 'Other Designations': 'Park', 'Affiliated Areas': 'Affiliated Area',
};

const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina',
  ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands',
  GU: 'Guam', MP: 'Northern Mariana Islands', SAMOA: 'American Samoa', AS: 'American Samoa',
};
const STATE_NAMES = new Set(Object.values(STATES));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** km², to 4 significant-ish digits: small sites (African Burial Ground, 0.0014 km²) don't round to 0. */
const km2 = (x) => round(x, x < 1 ? 5 : x < 100 ? 2 : 1);
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));

// ---------------------------------------------------------------- 1. NPS units

async function loadUnits() {
  console.log('1/5 NPS units…');
  const { features } = await getJSON(`${NPS}/2/query?${qs({ where: '1=1', outFields: 'UNIT_CODE,UNIT_NAME,UNIT_TYPE,STATE', returnGeometry: false, f: 'json' })}`);
  const byCode = new Map();
  for (const { attributes: a } of features) {
    if (!a.UNIT_CODE) continue;
    if (!byCode.has(a.UNIT_CODE)) byCode.set(a.UNIT_CODE, []);
    byCode.get(a.UNIT_CODE).push(a);
  }
  const { features: pts } = await getJSON(`${NPS}/0/query?${qs({ where: '1=1', outFields: 'UNIT_CODE', outSR: 4326, f: 'json' })}`);
  const centroids = new Map(pts.filter((p) => p.geometry).map((p) => [p.attributes.UNIT_CODE, [round(p.geometry.y, 4), round(p.geometry.x, 4)]]));
  console.log(`    ${byCode.size} units`);
  return { byCode, centroids };
}

/** A unit's main record: its non-preserve part when it has one (Denali's park, not its preserve). */
const primaryOf = (parts) => parts.find((a) => a.UNIT_TYPE !== 'National Preserves') || parts[0];

// ---------------------------------------------------------------- 2. the national parks

async function loadNationalParks(byCode) {
  console.log('2/5 Wikipedia list of national parks…');
  const wt = await wikitext(PARKS_PAGE);
  const start = wt.indexOf('{| class="wikitable');
  const table = wt.slice(start, wt.indexOf('\n|}', start));
  const header = table.slice(0, table.indexOf('\n|-'));
  const visitorsYear = Number(/visitors \((\d{4})\)/.exec(header)?.[1]) || null;
  if (!visitorsYear) throw new Error('could not read the visitors year from the table header');

  const units = [...byCode.values()].map(primaryOf);
  const parks = [];
  for (const row of table.split(/\n\|-[^\n]*/).slice(1)) {
    const cells = row.split(/\n[!|]/).map((c) => c.replace(/^\s*scope="row"\s*\|\s*/, '').trim()).filter((c, i) => i > 0 || c);
    if (cells.length < 7) continue;
    const [nameCell, imageCell, locCell, dateCell, areaCell, visitorsCell, descCell] = cells;

    const link = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(nameCell);
    if (!link) throw new Error(`no park link in ${nameCell}`);
    const wiki = link[1].trim();
    const name = plain(link[2] || link[1]);
    const coord = /\{\{coord\|(-?[\d.]+)\|(-?[\d.]+)/.exec(locCell);
    if (!coord) throw new Error(`${name}: no coordinates`);
    const states = [...locCell.split(/<br|<small/)[0].matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((m) => (m[2] || m[1]).trim());
    const d = /([A-Z][a-z]+) (\d{1,2}), (\d{4})/.exec(dateCell);
    if (!d) throw new Error(`${name}: no date established in ${dateCell}`);
    const acres = num(/\{\{convert\|([\d,.]+)\|acre/.exec(areaCell)?.[1] ?? '');
    const visitors = num(visitorsCell.replace(/<ref[\s\S]*$/, ''));
    const image = /\[\[(?:File|Image):([^|\]]+)/i.exec(imageCell)?.[1].trim().replace(/_/g, ' ') ?? null;
    // nps.gov site: Sequoia and Kings Canyon share one (seki), so the id comes from the boundary unit
    const site = (/nps\.gov\/([a-z]{4})\b/i.exec(descCell)?.[1] ?? SITE_FALLBACK[name])?.toLowerCase();
    if (!site) throw new Error(`${name}: no nps.gov page (add it to SITE_FALLBACK)`);
    // the table marks World Heritage Sites "(WHS)" and Biosphere Reserves "(BR)" at the end of the description
    let desc = plain(descCell);
    const whs = /\(WHS\)/.test(desc);
    const biosphere = /\(BR\)/.test(desc);
    desc = desc.replace(/\s*\((?:WHS|BR)\)/g, '').trim();

    // the boundary unit, by name ("Zion" → "Zion National Park", "National Park of American Samoa")
    const n = nameKey(name);
    const hits = units.filter((u) => {
      const un = nameKey(u.UNIT_NAME || '');
      return un.startsWith(`${n} national park`) || un === `national park of ${n}`;
    });
    const code = UNIT_FALLBACK[name] ?? hits[0]?.UNIT_CODE ?? (byCode.has(site.toUpperCase()) ? site.toUpperCase() : null);
    if (!code) throw new Error(`${name}: no NPS boundary unit (add it to UNIT_FALLBACK)`);

    parks.push({
      id: code.toLowerCase(),
      category: 'park',
      type: 'National Park',
      name,
      fullName: wiki.replace(/\s*\(.*\)$/, ''),
      wiki,
      url: `https://www.nps.gov/${site}/`,
      states,
      lat: round(Number(coord[1]), 4),
      lon: round(Number(coord[2]), 4),
      established: `${d[3]}-${String(MONTHS.indexOf(d[1]) + 1).padStart(2, '0')}-${d[2].padStart(2, '0')}`,
      areaKm2: acres ? round(acres * 0.0040468564224, 1) : null,
      visitors: Number.isFinite(visitors) && visitors > 0 ? visitors : null,
      image,
      whs,
      biosphere,
      desc,
    });
  }
  if (new Set(parks.map((p) => p.id)).size !== parks.length) throw new Error('two national parks matched the same NPS unit');
  console.log(`    ${parks.length} national parks (visitors ${visitorsYear})`);
  return { parks, visitorsYear };
}

// ---------------------------------------------------------------- 3. every other unit

/** Every unit in Wikipedia's list of areas: article title, states, year and acres. */
async function loadAreasList() {
  console.log('3/5 Wikipedia list of areas in the National Park System…');
  const wt = await wikitext(AREAS_PAGE);
  const entries = [];
  // skip the "Former …", "Authorized …" and "Transferred …" sections
  for (const sec of wt.split(/\n(?===+[^=\n]+==+)/)) {
    const heading = /^==+([^=\n]+)==+/.exec(sec)?.[1].trim() ?? '';
    if (/former|authorized|transferred|see also|references|external|heritage areas/i.test(heading)) continue;
    for (const table of sec.match(/\{\|[\s\S]*?\n\|\}/g) || []) {
      for (const cells of tableRows(table)) {
        const link = /\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/.exec(cells[0] || '');
        if (!link) continue;
        const rest = cells.slice(1).join(' | ');
        const states = [...(cells[1] || '').matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].map((m) => (m[2] || m[1]).trim()).filter((s) => STATE_NAMES.has(s));
        const year = Number(/\b(1[789]\d\d|20\d\d)\b/.exec(cells[2] || '')?.[1]) || null;
        const acres = num(/\{\{convert\|\s*([\d,.]+)\s*\|acre/.exec(rest)?.[1] ?? '') || null;
        entries.push({ title: link[1].trim(), label: plain(link[2] || link[1]), states, year, acres });
      }
    }
  }
  console.log(`    ${entries.length} entries`);
  return entries;
}

async function loadOtherUnits(byCode, centroids, parkIds) {
  const list = await loadAreasList();
  const byKey = new Map();
  for (const e of list) for (const k of [nameKey(e.title), nameKey(e.label)]) if (!byKey.has(k)) byKey.set(k, e);

  const units = [];
  for (const [code, parts] of byCode) {
    if (parkIds.has(code.toLowerCase())) continue;
    const a = primaryOf(parts);
    const category = CATEGORY_OF[a.UNIT_TYPE];
    if (!category) {
      console.warn(`    ! ${code} ${a.UNIT_NAME}: unknown designation ${a.UNIT_TYPE}`);
      continue;
    }
    const fallback = WIKI_FALLBACK[code];
    const entry = fallback ? byKey.get(nameKey(fallback)) || { title: fallback, states: [] } : byKey.get(nameKey(a.UNIT_NAME));
    units.push({ code, a, category, entry });
  }
  const unmatched = units.filter((u) => !u.entry);
  console.log(`    ${units.length} other units, ${units.length - unmatched.length} matched to the list`);
  for (const u of unmatched) console.log(`      unmatched: ${u.code} ${u.a.UNIT_NAME}`);

  console.log('4/5 Wikipedia summaries…');
  const byTitle = await wikiSummaries(units.map((u) => u.entry?.title || u.a.UNIT_NAME));
  const summaries = units.map((u) => byTitle.get(u.entry?.title || u.a.UNIT_NAME) ?? null);
  for (const [i, u] of units.entries()) if (!summaries[i]) console.log(`      no Wikipedia page: ${u.code} ${u.a.UNIT_NAME}`);
  // the list's year column is commented out, so the year comes from Wikidata
  const facts = await wikidataFacts(summaries.filter(Boolean).map((s) => s.title));

  const out = [];
  units.forEach((u, i) => {
    const s = summaries[i];
    const { a, entry } = u;
    const stateCodes = String(a.STATE || '').split(/[-,\s]+/).map((c) => STATES[c.toUpperCase()]).filter(Boolean);
    const states = entry?.states.length ? entry.states : [...new Set(stateCodes)];
    const c = centroids.get(u.code);
    let [lat, lon] = s?.lat != null ? [round(s.lat, 4), round(s.lon, 4)] : c || [null, null];
    if (c && lat != null && Math.hypot(lat - c[0], lon - c[1]) > 3) [lat, lon] = c; // the article's point is somewhere else
    if (lat == null) {
      console.warn(`    ! ${u.code} ${a.UNIT_NAME}: no location`);
      return;
    }
    out.push({
      id: u.code.toLowerCase(),
      category: u.category,
      type: SINGULAR[a.UNIT_TYPE] || a.UNIT_TYPE,
      name: a.UNIT_NAME,
      fullName: a.UNIT_NAME,
      wiki: s?.title ?? null,
      url: `https://www.nps.gov/${u.code.toLowerCase()}/`,
      states: states.length ? states : ['—'],
      lat,
      lon,
      established: String(entry?.year || facts.get(s?.title)?.year || '') || null,
      areaKm2: entry?.acres ? km2(entry.acres * 0.0040468564224) : null,
      visitors: null,
      image: s?.image ?? null,
      whs: false,
      biosphere: false,
      desc: s ? shorten(s.extract) : '',
    });
  });
  return out;
}

// ---------------------------------------------------------------- 5. boundaries

/**
 * One query per unit so the generalisation (maxAllowableOffset, in degrees) can scale with its
 * size: Gateway Arch keeps its shape while Wrangell–St. Elias doesn't carry every glacier.
 */
async function loadBoundaries(units) {
  console.log('5/5 NPS boundaries…');
  let done = 0;
  const results = await pool(units, 6, async (p) => {
    const fc = await getJSON(`${NPS}/2/query?${qs({
      where: `UNIT_CODE='${p.id.toUpperCase()}'`,
      outFields: 'UNIT_NAME,UNIT_TYPE',
      outSR: 4326,
      maxAllowableOffset: offsetFor(p.areaKm2 ?? 100),
      geometryPrecision: 5,
      f: 'geojson',
    })}`);
    if (++done % 100 === 0) console.log(`    ${done}/${units.length}`);
    const parts = fc.features.filter((f) => f.geometry);
    // a national preserve that shares a unit with a park or monument is drawn as its own, dashed area
    const isPreserve = (f) => f.properties.UNIT_TYPE === 'National Preserves' && parts.some((g) => g.properties.UNIT_TYPE !== 'National Preserves');
    const main = parts.filter((f) => !isPreserve(f));
    const preserve = parts.filter(isPreserve);
    const features = [];
    if (main.length) {
      p.boundary = true;
      features.push({ type: 'Feature', properties: { id: p.id, kind: 'park' }, geometry: { type: 'MultiPolygon', coordinates: mergePolygons(main) } });
    } else console.warn(`    ! ${p.name}: no boundary`);
    if (preserve.length) {
      p.preserve = preserve[0].properties.UNIT_NAME;
      features.push({ type: 'Feature', properties: { id: p.id, kind: 'preserve' }, geometry: { type: 'MultiPolygon', coordinates: mergePolygons(preserve) } });
    }
    if (p.areaKm2 == null && main.length) p.areaKm2 = km2(areaKm2(features[0].geometry.coordinates));
    return features;
  });
  return results.flat();
}

// ---------------------------------------------------------------- assemble

async function main() {
  const { byCode, centroids } = await loadUnits();
  const { parks, visitorsYear } = await loadNationalParks(byCode);
  const others = await loadOtherUnits(byCode, centroids, new Set(parks.map((p) => p.id)));
  const all = [...parks, ...others].sort((a, b) => a.name.localeCompare(b.name));
  const features = await loadBoundaries(all);

  const parkIds = new Set(parks.map((p) => p.id));
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, all.filter((p) => p.category === c.id).length]));
  const meta = {
    generated: new Date().toISOString(),
    code: 'us',
    country: 'United States',
    visitorsLabel: `Visitors ${visitorsYear}`,
    regionLabel: 'State',
    officialLabel: 'nps.gov',
    boundarySource: 'National Park Service',
    // the national parks' boundaries load first; the rest ("lazy" categories) when first shown
    files: { boundaries: 'boundaries.json', other: 'boundaries-other.json' },
    categories: CATEGORIES.map(({ types, ...c }) => (c.main ? c : { ...c, lazy: true })),
    counts: { ...counts, total: all.length, withBoundary: all.filter((p) => p.boundary).length, withDescription: all.filter((p) => p.desc).length },
    sources: [
      'National Park Service – Land Resources Division boundaries',
      'Wikipedia – List of national parks of the United States; List of areas in the United States National Park System; page summaries (CC BY-SA 4.0)',
    ],
  };
  await writeData(OUT, {
    'parks.json': { meta, parks: all },
    'boundaries.json': { type: 'FeatureCollection', features: features.filter((f) => parkIds.has(f.properties.id)) },
    'boundaries-other.json': { type: 'FeatureCollection', features: features.filter((f) => !parkIds.has(f.properties.id)) },
  });
  console.log(JSON.stringify(meta.counts));
  console.log(`Wrote ${OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
