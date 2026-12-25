#!/usr/bin/env node
// Builds the data file used by the architecture series map:
//   public/architecture-series/data/works.json – every series and every building in it
//
//   architects.json, sets.json   the architects' works and the closed sets (snapshots, with sources)
//   Wikipedia                    the lists of the tallest buildings (350 m and up), Roman amphitheatres,
//                                Roman theatres and Egyptian pyramids,
//                                read fresh; and the lead paragraph of each building's article, for its
//                                description where the snapshot has none
//   Wikimedia Commons            checks that every photo exists
//
// Usage: npm run build-data:architecture

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, qs, round, getCachedJSON, wikitext, wikiSummaries, plain, tableRows, shorten, commonsFiles, writeData } from '../lib/parks.mjs';
import { SERIES, GROUPS } from './series.mjs';

const HERE = join(ROOT, 'scripts', 'architecture-series');
const OUT = join(ROOT, 'public', 'architecture-series', 'data');
const STATUSES = ['standing', 'ruins', 'rebuilt', 'demolished'];

/** Country names as the rest of the map spells them. */
const COUNTRY = { England: 'United Kingdom', Wales: 'United Kingdom', Scotland: 'United Kingdom', 'The Netherlands': 'Netherlands', 'Palestinian territories': 'Palestine' };
const country = (c) => COUNTRY[c] || c;
const metres = (s) => s.replace(/\s*\(.*$/, '').replace(/ meters$/, ' m');

const slug = (s) =>
  String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');

// ---------------------------------------------------------------- wikitext helpers

/** {{coord|…}} → [lat, lon], for decimal or degree/minute/second forms. */
function coord(wt) {
  const m = /\{\{\s*coord\s*\|([^{}]*)\}\}/i.exec(wt);
  if (!m) return null;
  const parts = m[1].split('|').map((x) => x.trim()).filter((x) => x && !x.includes('=') && !x.includes(':'));
  const ns = parts.findIndex((x) => /^[NS]$/i.test(x));
  let lat, lon;
  if (ns >= 0) {
    const ew = parts.findIndex((x, i) => i > ns && /^[EW]$/i.test(x));
    const dms = (xs) => xs.reduce((sum, x, i) => sum + Number(x) / 60 ** i, 0);
    lat = dms(parts.slice(0, ns)) * (/S/i.test(parts[ns]) ? -1 : 1);
    lon = dms(parts.slice(ns + 1, ew)) * (/W/i.test(parts[ew]) ? -1 : 1);
  } else {
    [lat, lon] = parts.slice(0, 2).map(Number);
  }
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [round(lat), round(lon)] : null;
}

/** The first [[File:…]] in a cell, as a Commons file name. */
const fileIn = (wt) => /\[\[(?:File|Image):([^|\]]+)/i.exec(wt)?.[1].trim().replace(/_/g, ' ') || null;

/** The target of the first wikilink in a cell. */
const linkIn = (wt) => /\[\[([^\]|#]+)/.exec(wt.replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, ''))?.[1].trim() || null;

/**
 * The data rows of one table as cells, with cells that span several rows (rowspan=…) repeated in each
 * row they cover, so that every row lines up with the header.
 */
function grid(table) {
  const carry = []; // column → { v, n } still to repeat
  const out = [];
  for (const row of table.split(/\n\|-[^\n]*/).slice(1)) {
    if (/^\s*!/.test(row)) continue; // a header row
    const raw = row.split(/\n\||\|\|/).slice(1);
    const cells = [];
    const fill = () => {
      while (carry[cells.length]?.n > 0) {
        const c = carry[cells.length];
        c.n--;
        cells.push(c.v);
      }
    };
    for (let c of raw) {
      fill();
      const span = Number(/^\s*[^|[\]{}]*rowspan\s*=\s*"?(\d+)/i.exec(c)?.[1] || 1);
      c = c.replace(/^\s*[^|[\]{}]*=[^|[\]{}]*\|(?!\|)/, '').trim();
      if (span > 1) carry[cells.length] = { v: c, n: span - 1 };
      cells.push(c);
    }
    fill();
    out.push(cells);
  }
  return out;
}

/** Coordinates (P625) from Wikidata for English Wikipedia articles that have none of their own. */
async function wikidataCoords(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const d = await getCachedJSON(`https://www.wikidata.org/w/api.php?${qs({
      action: 'wbgetentities', format: 'json', sites: 'enwiki', titles: titles.slice(i, i + 50).join('|'), props: 'claims|sitelinks', sitefilter: 'enwiki',
    })}`);
    for (const e of Object.values(d.entities || {})) {
      const v = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      const title = e.sitelinks?.enwiki?.title;
      if (v && title) out.set(title, [round(v.latitude), round(v.longitude)]);
    }
  }
  return out;
}

/** The data rows of every table on a page, as cells. */
function tables(wt) {
  return [...wt.matchAll(/\n\{\|[\s\S]*?\n\|\}/g)].flatMap((m) => tableRows(m[0]));
}

// ---------------------------------------------------------------- the ancient lists

async function amphitheatres(s) {
  const out = [];
  for (const cells of tables(await wikitext(s.page))) {
    const at = cells.findIndex((c) => /\{\{\s*coord/i.test(c));
    if (at < 3) continue;
    const ll = coord(cells[at]);
    if (!ll) continue;
    const [roman, modern, country_, built] = cells.map(plain);
    const notes = cells[at + 2] || '';
    const article = [linkIn(notes)].find((t) => t && /amphi|arena|colosse|coliseum/i.test(t)) || null;
    const town = modern || roman;
    out.push({
      title: article && !/^List/.test(article) ? article : `Amphitheatre of ${town}`,
      city: town, country: country(country_), lat: ll[0], lon: ll[1], year: built || undefined,
      note: `The remains of a Roman amphitheatre${roman && roman !== town ? ` at ${roman}` : ''}, in today’s ${town}.`,
      image: fileIn(cells.slice(at).join(' ')), wiki: article || undefined,
      facts: [['Built', built], ['Size', plain(cells[at + 1] || '') ? `${plain(cells[at + 1]).replace(/\s*x\s*/i, ' × ')} m` : ''], ['Roman town', roman]],
      also: roman,
    });
  }
  return out;
}

async function theatres(s) {
  const out = [];
  for (const cells of tables(await wikitext(s.page))) {
    const at = cells.findIndex((c) => /\{\{\s*coord/i.test(c));
    if (at < 3) continue;
    const ll = coord(cells[at]);
    if (!ll) continue;
    const [name, roman, modern, country_] = cells.map(plain);
    const article = linkIn(cells[0]);
    const town = modern || roman;
    out.push({
      title: name || `Theatre of ${town}`,
      city: town, country: country(country_), lat: ll[0], lon: ll[1],
      note: `The remains of a Roman theatre${roman && roman !== town ? ` at ${roman}` : ''}, in today’s ${town}.`,
      image: fileIn(cells.slice(at).join(' ')), wiki: article || undefined,
      facts: [['Roman town', roman], ['Diameter', metres(plain(cells[at + 1] || ''))], ['Modern town', modern]],
      also: roman,
    });
  }
  return out;
}

async function pyramids(s) {
  const out = [];
  for (const cells of tables(await wikitext(s.page))) {
    const at = cells.findIndex((c) => /\{\{\s*coord/i.test(c));
    if (at < 6) continue;
    const ll = coord(cells[at]);
    if (!ll) continue;
    const [dates, dynasty, pharaoh, name, site, , height] = cells.map((c) => plain(c.split('\n')[0]));
    const bc = /(\d{3,4})\s*(?:–|-)?\s*\d*\s*BCE?/.exec(cells[0] + ' ' + cells[1]);
    out.push({
      title: name || `Pyramid of ${pharaoh}`,
      city: site, country: 'Egypt', lat: ll[0], lon: ll[1],
      year: dates || undefined, sortYear: bc ? -Number(bc[1]) : undefined,
      image: fileIn(cells.slice(at).join(' ')), wiki: linkIn(cells[3]) || undefined,
      facts: [['Pharaoh', pharaoh], ['Dynasty', dynasty.replace(/^(\d+)(st|nd|rd|th)?$/, (_, n, sfx) => `${n}${sfx || 'th'}`)], ['Height', height ? `${height} m` : '']],
      also: `${pharaoh} ${plain(cells[1])}`,
    });
  }
  return out;
}

/** Buildings of 350 m or more. The list has no coordinates: they come from each building's article. */
async function supertall(s) {
  const rows = [];
  // the main table only (the tables further down rank by other measures), made regular: heights given
  // as two plain numbers (m, ft) become one {{cvt}} cell like the rest, layout templates are unwrapped
  const page = await wikitext(s.page);
  const main = page.slice(page.indexOf('== Tallest buildings in the world'), page.indexOf('== Alternative measurements'))
    .replace(/\n\|\s*(\d{3}(?:\.\d+)?)\s*\n\|\s*\d,\d{3}\s*(?=\n)/g, '\n| {{cvt|$1|m|ft|disp=table|0}}')
    .replace(/\n\|([^|\n]*\|)?\s*[\d.]+\s*\|\|[^|\n]*\|?\s*(\{\{\s*cvt\b[^}]*\}\})/g, (_, attr, cvt) => `\n|${attr || ''} ${cvt}`) // "530 || {{cvt|530|m|…}}"
    .replace(/\{\{\s*left\s*\}\}/gi, '')
    .replace(/\{\{\s*align\s*\|[^|{}]*\|([^{}]*)\}\}/gi, '$1');
  for (const cells of [...main.matchAll(/\n\{\|[\s\S]*?\n\|\}/g)].flatMap((m) => grid(m[0]))) {
    const at = cells.findIndex((c) => /\{\{\s*cvt\s*\|/i.test(c));
    if (at < 2) continue;
    // [rank, name, height…]: after the clean-up above, the height is always one {{cvt}} cell
    const m = Number(/\{\{\s*cvt\s*\|\s*([\d.]+)\s*\|\s*m\b/i.exec(cells[at])?.[1]);
    if (!(m >= 350)) continue;
    const wiki = linkIn(cells[1]);
    if (!wiki || rows.some((r) => r.title === plain(cells[1]))) continue; // twin towers can share an article
    rows.push({
      wiki, m,
      title: plain(cells[1]),
      floors: plain((cells[at + 1] || '')).replace(/\s*\(.*$/, ''),
      image: fileIn((cells[at + 2] || '')),
      city: plain((cells[at + 3] || '')),
      country: /\{\{\s*flag(?:country|u)?\s*\|([^|}]+)/i.exec((cells[at + 4] || ''))?.[1].trim() || plain((cells[at + 4] || '')),
      year: plain((cells[at + 5] || '')),
      comment: plain((cells[at + 6] || '')),
    });
    if (rows.length > 150) break;
  }
  const where = await wikiSummaries(rows.map((r) => r.wiki));
  const missing = rows.filter((r) => where.get(r.wiki)?.lat == null);
  const fromWikidata = await wikidataCoords(missing.map((r) => where.get(r.wiki)?.title || r.wiki));
  const out = [];
  for (const r of rows) {
    const sum = where.get(r.wiki);
    const ll = sum?.lat != null ? [round(sum.lat), round(sum.lon)] : fromWikidata.get(sum?.title || r.wiki);
    if (!ll) {
      console.warn(`  ! ${r.title}: no coordinates in its article or on Wikidata, left out`);
      continue;
    }
    out.push({
      title: r.title, city: r.city, country: r.country, lat: ll[0], lon: ll[1],
      year: r.year || undefined, sortYear: Number(r.year) || undefined, status: 'standing',
      image: r.image, wiki: r.wiki, note: r.comment ? `${r.comment.replace(/\.?$/, '.')}` : undefined,
      facts: [['Height', `${r.m} m`], ['Floors', r.floors], ['Completed', r.year]],
    });
  }
  return out;
}

const ANCIENT = { amphitheatres, theatres, pyramids, supertall };

// ---------------------------------------------------------------- main

function check(works) {
  const problems = [];
  const seriesIds = new Set(SERIES.map((s) => s.id));
  const ids = new Set();
  for (const w of works) {
    const where = `${w.id || '(no id)'}:`;
    if (!/^[a-z0-9-]+$/.test(w.id || '')) problems.push(`${where} bad id`);
    if (ids.has(w.id)) problems.push(`${where} duplicate id`);
    ids.add(w.id);
    if (!seriesIds.has(w.series)) problems.push(`${where} unknown series ${w.series}`);
    if (!STATUSES.includes(w.status)) problems.push(`${where} unknown status ${w.status}`);
    for (const k of ['title', 'city', 'country']) if (!w[k]) problems.push(`${where} no ${k}`);
    if (!(Math.abs(w.lat) <= 90 && Math.abs(w.lon) <= 180)) problems.push(`${where} bad coordinates`);
    if (!w.sources?.length || w.sources.some((u) => !/^https?:\/\//.test(u))) problems.push(`${where} needs sources`);
  }
  for (const s of SERIES) if (!GROUPS.includes(s.group)) problems.push(`series ${s.id}: unknown group ${s.group}`);
  if (problems.length) throw new Error(`The buildings have problems:\n  ${problems.slice(0, 40).join('\n  ')}`);
}

async function main() {
  const works = [
    ...JSON.parse(await readFile(join(HERE, 'architects.json'), 'utf8')),
    ...JSON.parse(await readFile(join(HERE, 'sets.json'), 'utf8')),
  ];
  const ids = new Set(works.map((w) => w.id));
  for (const s of SERIES.filter((x) => ANCIENT[x.id])) {
    console.log(`Reading ${s.page}…`);
    const items = await ANCIENT[s.id](s);
    for (const w of items) {
      let id = `${s.id}-${slug(w.title)}`;
      if (ids.has(id)) id = `${id}-${slug(w.city)}`;
      for (let n = 2; ids.has(id); n++) id = id.replace(/-\d+$/, '') + `-${n}`;
      ids.add(id);
      works.push({ id, series: s.id, status: s.group === 'Ancient' ? 'ruins' : 'standing', ...w, sources: [s.source, ...(w.wiki ? [`https://en.wikipedia.org/wiki/${encodeURIComponent(w.wiki.replace(/ /g, '_'))}`] : [])] });
    }
    console.log(`  ${items.length} with coordinates`);
  }
  check(works);

  // a description from the article's lead paragraph, where the snapshot has none
  const generic = (w) => ['amphitheatres', 'theatres', 'supertall'].includes(w.series);
  const need = works.filter((w) => w.wiki);
  const titles = [...need.map((w) => w.wiki), ...SERIES.map((s) => s.wiki.replace(/_/g, ' '))];
  console.log(`Reading ${new Set(titles).size} Wikipedia summaries…`);
  const summaries = await wikiSummaries(titles);
  for (const w of need) {
    const sum = summaries.get(w.wiki);
    if (!sum) continue;
    if (!w.note || generic(w)) w.note = shorten(sum.extract, 420);
    w.fallbackImage = sum.image; // the article's photo, if the snapshot's is missing
  }
  for (const s of SERIES) s.fallbackImage = summaries.get(s.wiki.replace(/_/g, ' '))?.image;

  const names = [...new Set([...SERIES, ...works].flatMap((x) => [x.image, x.fallbackImage]).filter(Boolean))];
  console.log(`Checking ${names.length} photos on Wikimedia Commons…`);
  const files = await commonsFiles(names);
  let missing = 0;
  const image = (x) => {
    if (!x.image) return undefined;
    const name = files.get(x.image.replace(/_/g, ' '));
    if (!name) missing++;
    return name;
  };

  const out = works.map((w) => {
    const facts = w.facts?.map(([k, v]) => [k, v || null]);
    const { fallbackImage, ...rest } = w;
    return { ...rest, image: image(w) || image({ image: fallbackImage }), facts };
  });
  const series = SERIES.map(({ page, fallbackImage, ...s }) => ({
    ...s,
    // the photo of the series' best-known building, else the series article's
    image: out.find((w) => w.id === s.imageOf)?.image || image(s) || image({ image: fallbackImage }),
    count: works.filter((w) => w.series === s.id).length,
  }));
  const counts = Object.fromEntries(STATUSES.map((st) => [st, out.filter((w) => w.status === st).length]));
  await writeData(OUT, {
    'works.json': { meta: { generated: new Date().toISOString(), statuses: STATUSES, counts, total: out.length }, series, works: out },
  });
  console.log(`Wrote ${out.length} buildings in ${series.length} series to ${OUT}/works.json (${missing} photos not found, left out)`);
  for (const s of series) console.log(`  ${s.label}: ${s.count}`);
  console.log(`  ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
