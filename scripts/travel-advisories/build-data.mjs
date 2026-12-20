#!/usr/bin/env node
// Builds the static data files used by the travel advisory map:
//   public/travel-advisories/data/advisories.json – one entry per U.S. State Department Travel Advisory
//   public/travel-advisories/data/shapes.json     – country polygons (GeoJSON), each tagged with the
//                                                   advisory that covers it
//
// Sources (public, no key needed):
//   1. U.S. Department of State – Travel Advisories RSS feed (travel.state.gov)
//   2. Natural Earth 1:50m Admin 0 countries (public domain), pinned to a release
//
// Advisories are matched to polygons by the ISO 3166 alpha-3 code in each advisory's URL. Places with
// their own advisory that Natural Earth folds into another country (French Guiana, Gaza, Bonaire, …)
// are cut out of the parent country by bounding box.
//
// Usage: npm run build-data:advisories

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'public', 'travel-advisories', 'data');

const FEED = 'https://travel.state.gov/_res/rss/TAsTWs.xml';
const NATURAL_EARTH =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson';

/** Advisory code → Natural Earth code, where they differ. */
const ALIAS = { XKS: 'KOS' };
/** Advisories whose URL has no ISO code: matched by title instead. */
const BY_TITLE = { Tonga: ['TON'], 'French West Indies': ['BLM', 'MAF'] };
/** Natural Earth units with no advisory of their own that the named advisory covers. */
const COVERED_BY = { SOL: 'SOM', CYN: 'CYP' };
/** Advisories for places Natural Earth folds into another country: [parent, [minLon, minLat, maxLon, maxLat]]. */
const CARVE = {
  GUF: ['FRA', [-55, 1.5, -51, 6.5]],
  GLP: ['FRA', [-62, 15.8, -60.9, 16.6]],
  MTQ: ['FRA', [-61.3, 14.3, -60.7, 15]],
  BES: ['NLD', [-68.5, 11.9, -68.1, 12.4]],
  XQX: ['NLD', [-63.4, 17.3, -62.8, 17.8]], // Saba and Sint Eustatius
  XGZ: ['PSX', [34, 31, 34.6, 31.7]],
  XWB: ['PSX', [34.8, 31.2, 35.7, 32.6]],
};
/** The United States and its territories: no advisory, drawn as "home". */
const HOME = new Set(['USA', 'PRI', 'GUM', 'VIR', 'ASM', 'MNP', 'UMI']);

const LEVELS = {
  1: 'Exercise Normal Precautions',
  2: 'Exercise Increased Caution',
  3: 'Reconsider Travel',
  4: 'Do Not Travel',
};
/** Risk indicators, recognised in the advisory's "… due to X, Y and Z" sentence. */
const RISKS = [
  ['crime', /crime/],
  ['terrorism', /terror/],
  ['unrest', /unrest|civil disturbance|demonstration/],
  ['kidnapping', /kidnap|hostage/],
  ['armed conflict', /conflict|\bwar\b|military/],
  ['wrongful detention', /wrongful|arbitrary|detention/],
  ['health', /health|disease|medical/],
  ['natural hazards', /natural disaster|hurricane|earthquake|volcan|weather|environmental/],
  ['landmines', /landmine|unexploded/],
];

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'interactive-maps data build' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const decode = (s) =>
  s
    .replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const text = (html) =>
  decode(html.replace(/<\/?(p|br|li|ul|ol|h\d|div)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
const tag = (xml, name) => {
  const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : '';
};

// ------------------------------------------------------------------ advisories
function parseFeed(xml) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  const out = [];
  for (const it of items) {
    const title = decode(tag(it, 'title'));
    const m = /^(.*?)\s+-\s+Level\s+(\d)\s*:\s*(.*)$/.exec(title);
    if (!m) throw new Error(`unexpected advisory title: ${title}`);
    const [, rawName, lvl] = m;
    const name = rawName.replace(/\s+Travel Advisory$/i, '');
    const level = Number(lvl);
    const url = tag(it, 'link');
    const code = /destination\.([a-z]{3})\.html/.exec(url)?.[1].toUpperCase();
    const html = tag(it, 'description');
    // the description opens with the level ("Reconsider travel"), then "<p>to X due to …"
    const lead = text(html.split(/<\/p>/i)[0].replace(/^[^<]*/, ''))
      .replace(/\s*(Please )?read the (entire|full) Travel Advisory\.?$/i, '');
    const because = /due to (.*?)(?:\.\s|\.$|$)/i.exec(lead)?.[1].toLowerCase() ?? '';
    const risks = RISKS.filter(([, re]) => re.test(because)).map(([k]) => k);
    if (because && !risks.length) risks.push('other');
    const date = new Date(tag(it, 'pubDate'));
    out.push({
      id: code || name.toUpperCase().replace(/[^A-Z]+/g, '-'),
      code,
      name,
      level,
      levelText: LEVELS[level],
      updated: Number.isNaN(+date) ? null : date.toISOString().slice(0, 10),
      url,
      risks,
      summary: lead,
      html: html.replace(/\s+/g, ' ').trim(),
    });
  }
  return out;
}

// ------------------------------------------------------------------ geometry
const round = (v) => Math.round(v * 1000) / 1000;
const polysOf = (g) => (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]);
const toGeom = (polys) =>
  polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
function bboxOf(polys) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of polys) for (const [x, y] of p[0]) {
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  }
  return b;
}
const inside = (bb, box) => bb[0] >= box[0] && bb[1] >= box[1] && bb[2] <= box[2] && bb[3] <= box[3];
const roundPolys = (polys) =>
  polys.map((p) => p.map((ring) => ring.map(([x, y]) => [round(x), round(y)]).filter((c, i, a) => !i || c[0] !== a[i - 1][0] || c[1] !== a[i - 1][1])));

async function main() {
  console.log('1/3 Fetching Travel Advisories from travel.state.gov…');
  const advisories = parseFeed(await (await get(FEED)).text());
  console.log(`    ${advisories.length} advisories`);

  console.log('2/3 Fetching Natural Earth country polygons…');
  const ne = await (await get(NATURAL_EARTH)).json();
  const neByCode = new Map();
  for (const f of ne.features) {
    const p = f.properties;
    for (const k of ['ADM0_A3', 'ISO_A3', 'ISO_A3_EH']) if (p[k] && p[k] !== '-99' && !neByCode.has(p[k])) neByCode.set(p[k], f);
  }

  console.log('3/3 Matching advisories to countries…');
  const features = [];
  const used = new Set();
  const carvedOut = new Map(); // parent NE code -> boxes to remove from it
  for (const [, [parent, box]] of Object.entries(CARVE)) {
    if (!carvedOut.has(parent)) carvedOut.set(parent, []);
    carvedOut.get(parent).push(box);
  }
  const unmatched = [];
  for (const a of advisories) {
    const neCodes = BY_TITLE[a.name] || (a.code && CARVE[a.code] ? [] : [ALIAS[a.code] || a.code]);
    let polys = [];
    let region = null;
    let label = null;
    for (const c of neCodes) {
      const f = neByCode.get(c);
      if (!f) continue;
      used.add(f);
      polys.push(...polysOf(f.geometry));
      region ??= f.properties.SUBREGION;
      label ??= [f.properties.LABEL_Y, f.properties.LABEL_X];
      if (carvedOut.has(c)) polys = polys.filter((p) => !carvedOut.get(c).some((box) => inside(bboxOf([p]), box)));
    }
    if (a.code && CARVE[a.code]) {
      const [parent, box] = CARVE[a.code];
      const f = neByCode.get(parent);
      used.add(f);
      polys = polysOf(f.geometry).filter((p) => inside(bboxOf([p]), box));
      region = f.properties.SUBREGION;
    }
    if (!polys.length) {
      unmatched.push(a.name);
      continue;
    }
    const bb = bboxOf(polys);
    a.region = region;
    [a.lat, a.lon] = label && !CARVE[a.code] ? label.map(round) : [round((bb[1] + bb[3]) / 2), round((bb[0] + bb[2]) / 2)];
    a.bbox = bb.map(round);
    // too small to click at world zoom: also drawn as a dot
    a.small = Math.max(bb[2] - bb[0], bb[3] - bb[1]) < 1.2;
    features.push({ type: 'Feature', properties: { id: a.id }, geometry: toGeom(roundPolys(polys)) });
  }
  if (unmatched.length) throw new Error(`no polygon for: ${unmatched.join(', ')}`);

  const ids = new Set(advisories.map((a) => a.id));
  for (const f of ne.features) {
    if (used.has(f)) continue;
    const p = f.properties;
    const coveredBy = COVERED_BY[p.ADM0_A3];
    const props = coveredBy && ids.has(coveredBy)
      ? { id: coveredBy, name: p.NAME }
      : { id: null, name: p.NAME, home: HOME.has(p.ADM0_A3) || undefined };
    features.push({ type: 'Feature', properties: props, geometry: toGeom(roundPolys(polysOf(f.geometry))) });
  }

  advisories.sort((a, b) => a.name.localeCompare(b.name));
  const counts = { advisories: advisories.length };
  for (const l of [1, 2, 3, 4]) counts[`level${l}`] = advisories.filter((a) => a.level === l).length;
  const meta = {
    generated: new Date().toISOString(),
    sources: { advisories: FEED, polygons: NATURAL_EARTH },
    counts,
  };
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, 'advisories.json'), JSON.stringify({ meta, advisories: advisories.map(({ code, ...a }) => a) }));
  await writeFile(join(OUT, 'shapes.json'), JSON.stringify({ type: 'FeatureCollection', features }));
  console.log(JSON.stringify(counts, null, 2));
  console.log(`Wrote ${OUT}/advisories.json and shapes.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
