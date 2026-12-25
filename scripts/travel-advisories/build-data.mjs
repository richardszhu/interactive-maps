#!/usr/bin/env node
// Builds the static data files used by the travel advisory map:
//   public/travel-advisories/data/advisories.json – one entry per U.S. State Department Travel Advisory
//   public/travel-advisories/data/shapes.json     – country polygons (GeoJSON), each tagged with the
//                                                   advisory that covers it
//
// Sources (public, no key needed):
//   1. U.S. Department of State – Travel Advisories RSS feed (travel.state.gov)
//   2. Natural Earth 1:50m Admin 0 countries (public domain), pinned to a release
//   3. Natural Earth 1:10m Admin 1 states and provinces, for the areas drawn on the map (areas.mjs)
//   4. area-pages.json: the "Risks in specific areas" of each full advisory page, saved by
//      fetch-area-pages.mjs from the Wayback Machine (travel.state.gov doesn't serve the pages to scripts)
//
// Advisories are matched to polygons by the ISO 3166 alpha-3 code in each advisory's URL. Places with
// their own advisory that Natural Earth folds into another country (French Guiana, Gaza, Bonaire, …)
// are cut out of the parent country by bounding box.
//
// Areas with a level of their own ("Do not travel to Sinaloa", "Reconsider travel to the Luanda metro
// area") come from the full advisory page when area-pages.json has a copy issued on the advisory's
// current date, otherwise from the statements in the feed's summary. The states / provinces they cover
// (areas.mjs) are drawn on top of the country in their own level's colour.
//
// Usage: npm run build-data:advisories

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREAS } from './areas.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const AREA_PAGES = join(HERE, 'area-pages.json');
const OUT = join(ROOT, 'public', 'travel-advisories', 'data');

const FEED = 'https://travel.state.gov/_res/rss/TAsTWs.xml';
const NATURAL_EARTH =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson';
const NATURAL_EARTH_ADMIN1 =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_1_states_provinces.geojson';
/** Douglas–Peucker tolerance (degrees) for the 1:10m admin-1 polygons, to match the 1:50m countries. */
const ADMIN1_TOLERANCE = 0.01;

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

/** Fetches a URL, retrying network errors, rate limits and server errors. */
async function get(url, tries = 7) {
  for (let i = 1; ; i++) {
    let error;
    let retry = true;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'interactive-maps data build' }, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return res;
      error = new Error(`${url}: HTTP ${res.status}`);
      retry = res.status === 429 || res.status >= 500;
    } catch (err) {
      error = new Error(`${url}: ${err.message}`, { cause: err });
    }
    if (!retry || i >= tries) throw error;
    console.warn(`    ${error.message}, retrying…`);
    await new Promise((r) => setTimeout(r, 4000 * i));
  }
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

// ------------------------------------------------------------------ area levels
const LEVEL_PHRASE = [
  [4, 'do not travel'],
  [4, 'not travel'], // "Americans should not travel to:"
  [3, 'reconsider travel'],
  [2, 'exercise increased caution'],
  [1, 'exercise normal precautions?'],
];
// "Do Not Travel to: X", "Exercise increased caution in X", "Do not travel within 10 km of X", …
const STATEMENT = new RegExp(
  `^(?:(?:americans|u\\.s\\. citizens|travelers)\\s+should\\s+)?(${LEVEL_PHRASE.map(([, p]) => p).join('|')})(?:\\s+for any reason)?\\s*(?:(to|in|within|on|near|along)\\b\\s*:?|:)\\s*(.*)$`,
  'i',
);
const levelOf = (phrase) => LEVEL_PHRASE.find(([, p]) => new RegExp(`^${p}$`, 'i').test(phrase))[0];

/** The advisory HTML as a list of text blocks (paragraphs, list items, headings), each flagged if it is a list item. */
function blocks(html) {
  const out = [];
  let cur = '';
  let li = 0;
  const flush = () => {
    const t = text(cur);
    if (t) out.push({ text: t, li: li > 0 });
    cur = '';
  };
  for (const [, tagName, close, chunk] of html.matchAll(/<(\/?)(?:(li|p|ul|ol|h\d|br|div)\b)[^>]*>|([^<]+|<[^>]*>)/gi).map((m) => [m[0], m[2]?.toLowerCase(), m[1], m[3]])) {
    if (chunk !== undefined) {
      cur += chunk;
      continue;
    }
    flush();
    if (tagName === 'li') li += close ? -1 : 1;
  }
  flush();
  return out;
}

/**
 * Statements that give part of a country a different level from the country as a whole, e.g.
 * "Do Not Travel to the Southwest, Northwest, and Far North Regions …" or a "Reconsider Travel to:"
 * heading followed by a list of areas. Returns [{ level, text }], text being the area and the reason.
 */
function parseAreaLevels(html, name, countryLevel) {
  const out = [];
  const bs = blocks(html);
  const country = name.toLowerCase().replace(/^the /, '');
  for (let i = 0; i < bs.length; i++) {
    // a statement can open the block or any sentence in it
    for (const sentence of bs[i].text.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
      const m = STATEMENT.exec(sentence.trim());
      if (!m) continue;
      const level = levelOf(m[1]);
      const connector = m[2]?.toLowerCase();
      let rest = m[3].trim().replace(/\s*\.$/, '');
      if (/^(within|on|near|along)$/.test(connector)) rest = `${connector} ${rest}`;
      if (!rest || /:$/.test(rest) || /^(these|the following) areas\b/i.test(rest)) {
        // a heading: the areas are the list items that follow it
        const reason = /\b(due to .*?)\s*:?$/i.exec(rest)?.[1];
        // usually a list; some advisories use one paragraph per area instead
        const asList = bs[i + 1]?.li;
        for (let j = i + 1; j < bs.length && (asList ? bs[j].li : /\bdue to\b/i.test(bs[j].text) && bs[j].text.length < 400); j++, i++) {
          let t = bs[j].text.replace(/\s*\.$/, '');
          if (STATEMENT.test(t)) break;
          if (reason && !/\bdue to\b/i.test(t)) t += ` ${reason}`;
          if (level !== countryLevel) out.push({ level, text: cap(t) });
        }
        break;
      }
      const target = rest.toLowerCase().replace(/^(the|all of|any part of)\s+/, '');
      if (level === countryLevel || target.startsWith(country)) continue;
      out.push({ level, text: cap(rest) });
    }
  }
  // the same statement can appear twice (summary and details)
  return out.filter((x, i) => out.findIndex((y) => y.text === x.text) === i);
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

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
      areaLevels: parseAreaLevels(html, name, level),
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
function sqSegDist(p, a, b) {
  let [x, y] = a;
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx || dy) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) [x, y] = b;
    else if (t > 0) [x, y] = [x + dx * t, y + dy * t];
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
      if (d > maxD) [maxD, idx] = [d, i];
    }
    if (maxD > sqTol && idx > 0) {
      keep[idx] = 1;
      stack.push([first, idx], [idx, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
/** Simplify polygons, dropping holes and islands that collapse. */
const simplifyPolys = (polys, tol) =>
  polys
    .map((p) => p.map((ring) => douglasPeucker(ring, tol * tol)).filter((ring) => ring.length >= 4))
    .filter((p) => p.length);
const roundPolys = (polys) =>
  polys.map((p) => p.map((ring) => ring.map(([x, y]) => [round(x), round(y)]).filter((c, i, a) => !i || c[0] !== a[i - 1][0] || c[1] !== a[i - 1][1])));

const fold = (str) => [...str].map((c) => c.normalize('NFD')[0].toLowerCase()).join('');

/** Finds the drawn areas a statement names: [area name, …], longest names first so "Valle del Cauca" isn't also "Cauca". */
function linkAreas(statement, areas) {
  let hay = fold(`${statement.name || ''} ${statement.text}`);
  const found = [];
  // several areas can share a term ("Sulu Archipelago" is Sulu and Tawi-Tawi)
  const terms = new Map();
  for (const x of areas) for (const t of x.match) terms.set(fold(t), [...(terms.get(fold(t)) || []), x.name]);
  for (const [term, names] of [...terms].sort((p, q) => q[0].length - p[0].length)) {
    const re = new RegExp(`(^|[^a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`);
    const m = re.exec(hay);
    if (!m) continue;
    for (const n of names) if (!found.some(([x]) => x === n)) found.push([n, m.index]);
    hay = hay.slice(0, m.index) + ' '.repeat(m[0].length) + hay.slice(m.index + m[0].length);
  }
  // in the order the statement names them
  return found.sort((p, q) => p[1] - q[1]).map(([n]) => n);
}

/**
 * The areas.mjs units of an advisory: sets `a.areas` ([{ name, level, … }]) and returns their features,
 * drawn on top of the country.
 */
function areaFeatures(a, cfg, admin1) {
  const country = cfg.country || a.id;
  const units = admin1.filter((f) => f.properties.adm0_a3 === country);
  const find = (ref) => {
    const hits = units.filter((f) => {
      const { name, iso_3166_2: iso } = f.properties;
      return ref === name || ref === iso || ref === `${iso} ${name}`;
    });
    if (hits.length !== 1) throw new Error(`${a.name}: areas.mjs unit "${ref}" matches ${hits.length} Natural Earth units${hits.length ? ': use "ISO-CODE Name"' : ''}`);
    return hits[0];
  };
  if (a.updated && a.updated > cfg.asOf) {
    const msg = `${a.name}: advisory updated ${a.updated}, areas.mjs is as of ${cfg.asOf}: check its areas, then bump asOf`;
    // on GitHub Actions, an annotation on the run's summary page
    console.warn(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `    ⚠ ${msg}`);
  }

  const byName = new Map();
  const features = [];
  for (const entry of cfg.areas) {
    for (const unit of entry.units) {
      const [ref, display] = Array.isArray(unit) ? unit : [unit];
      const f = find(ref);
      const name = display || f.properties.name;
      const polys = roundPolys(simplifyPolys(polysOf(f.geometry), ADMIN1_TOLERANCE));
      // units drawn under one name (Transnistria's five districts) are one area
      let area = byName.get(name);
      if (area && area.level !== entry.level) throw new Error(`${a.name}: "${name}" has two levels in areas.mjs`);
      if (!area) {
        area = { name, level: entry.level, levelText: LEVELS[entry.level], note: entry.note, partial: entry.partial || undefined, bbox: bboxOf(polys) };
        // what to look for in the advisory's statements to link them to this area
        area.match = [...new Set([name, f.properties.name, ...(entry.match || []), ...(/^[A-Z]/.test(entry.note || '') ? [entry.note.split(/,| \(| except/)[0]] : [])])];
        byName.set(name, area);
      } else {
        const b = bboxOf(polys);
        area.bbox = [Math.min(area.bbox[0], b[0]), Math.min(area.bbox[1], b[1]), Math.max(area.bbox[2], b[2]), Math.max(area.bbox[3], b[3])];
      }
      features.push({ type: 'Feature', properties: { id: a.id, area: name }, geometry: toGeom(polys) });
    }
  }
  a.areas = [...byName.values()]
    .map((x) => ({ ...x, bbox: x.bbox.map(round) }))
    .sort((x, y) => y.level - x.level || x.name.localeCompare(y.name));
  a.areasAsOf = cfg.asOf;
  return features;
}

/** Links each of the advisory's statements to the drawn areas it names; warns about areas none names. */
function linkStatements(a) {
  if (!a.areas?.length) return;
  const linked = new Set();
  for (const st of a.areaLevels) {
    st.areas = linkAreas(st, a.areas.filter((x) => x.level === st.level));
    if (!st.areas.length) delete st.areas;
    else st.areas.forEach((n) => linked.add(n));
  }
  const loose = a.areas.filter((x) => !linked.has(x.name)).map((x) => x.name);
  if (loose.length) console.warn(`    · ${a.name}: no statement names ${loose.join(', ')} (give it a \`match\` in areas.mjs)`);
  for (const x of a.areas) delete x.match;
}

async function main() {
  console.log('1/3 Fetching Travel Advisories from travel.state.gov…');
  const advisories = parseFeed(await (await get(FEED)).text());
  // the feed is newest first: a fixed order keeps the files from changing when only the order does
  advisories.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`    ${advisories.length} advisories`);
  // area levels from the full advisory page, where the saved copy is of the current advisory
  const pages = await readFile(AREA_PAGES, 'utf8').then((t) => JSON.parse(t).pages, () => ({}));
  let fromPages = 0;
  for (const a of advisories) {
    const page = pages[a.id];
    if (page && page.issued === a.updated && page.areas.length) {
      a.areaLevels = page.areas.map(({ level, name, summary }) => ({ level, name, text: summary }));
      a.areaSource = { page: page.url };
      fromPages++;
    }
  }
  console.log(`    area levels: ${fromPages} from full advisory pages, ${advisories.filter((a) => !a.areaSource && a.areaLevels.length).length} from the feed`);

  console.log('2/3 Fetching Natural Earth country polygons…');
  const ne = await (await get(NATURAL_EARTH)).json();
  const neByCode = new Map();
  for (const f of ne.features) {
    const p = f.properties;
    for (const k of ['ADM0_A3', 'ISO_A3', 'ISO_A3_EH']) if (p[k] && p[k] !== '-99' && !neByCode.has(p[k])) neByCode.set(p[k], f);
  }

  let admin1 = [];
  if (Object.keys(AREAS).length) {
    console.log('    + Natural Earth state / province polygons for area-specific levels…');
    const want = new Set(Object.entries(AREAS).map(([id, c]) => c.country || id));
    admin1 = (await (await get(NATURAL_EARTH_ADMIN1)).json()).features.filter((f) => want.has(f.properties.adm0_a3));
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
  const areaShapes = [];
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
    if (AREAS[a.id]) areaShapes.push(...areaFeatures(a, AREAS[a.id], admin1));
    linkStatements(a);
  }
  const stale = Object.keys(AREAS).filter((id) => !advisories.some((a) => a.id === id));
  if (stale.length) throw new Error(`areas.mjs lists advisories the feed doesn't have: ${stale.join(', ')}`);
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

  // areas go on top of the countries
  features.push(...areaShapes);

  const counts = { advisories: advisories.length };
  for (const l of [1, 2, 3, 4]) counts[`level${l}`] = advisories.filter((a) => a.level === l).length;
  const meta = {
    generated: new Date().toISOString(),
    sources: { advisories: FEED, polygons: NATURAL_EARTH },
    counts,
  };
  const data = { meta, advisories: advisories.map(({ code, ...a }) => a) };
  const shapes = JSON.stringify({ type: 'FeatureCollection', features });
  await mkdir(OUT, { recursive: true });
  // nothing new: keep the old date, so the files don't change
  const old = await readFile(join(OUT, 'advisories.json'), 'utf8').then(JSON.parse, () => null);
  const oldShapes = await readFile(join(OUT, 'shapes.json'), 'utf8').catch(() => null);
  if (old?.meta && shapes === oldShapes && JSON.stringify({ ...data, meta: { ...meta, generated: old.meta.generated } }) === JSON.stringify(old)) {
    meta.generated = old.meta.generated;
    console.log('    no changes since the last build');
  }
  await writeFile(join(OUT, 'advisories.json'), JSON.stringify(data));
  await writeFile(join(OUT, 'shapes.json'), shapes);
  console.log(JSON.stringify(counts, null, 2));
  console.log(`Wrote ${OUT}/advisories.json and shapes.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
