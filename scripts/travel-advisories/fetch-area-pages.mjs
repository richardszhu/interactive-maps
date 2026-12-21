#!/usr/bin/env node
// Saves the "Risks in specific areas" section of every Travel Advisory page to area-pages.json.
//
// The RSS feed only carries each advisory's summary; the per-area levels (Mexico's 32 states, India's
// Jammu and Kashmir, …) are on the full advisory page. travel.state.gov does not serve those pages to
// scripts, so this reads the latest copy the Internet Archive's Wayback Machine has of each.
// build-data.mjs then uses a page only if its "Date issued" matches the advisory's date in the feed,
// so an out-of-date copy is never shown.
//
// Usage (after `npm run build-data:advisories`, which it takes the advisory list from; run the build
// again afterwards to use the result):
//   npm run fetch-area-pages:advisories

import { readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ADVISORIES = join(HERE, '..', '..', 'public', 'travel-advisories', 'data', 'advisories.json');
const OUT = join(HERE, 'area-pages.json');
const PAGE = (slug) => `travel.state.gov/en/international-travel/travel-advisories/${slug}.html`;
/** Page slugs that don't follow from the advisory's name. */
const SLUG = {
  XKS: 'kosovo',
  CIV: 'cote-d-ivoire',
  XGZ: 'israel', // Gaza and the West Bank share Israel's page
  XWB: 'israel',
  MAC: 'macau',
  HKG: 'hong-kong',
};
/** The Wayback Machine rate-limits bursts: one request at a time, this far apart (ms). */
const SPACING = 2500;

const slugOf = (a) =>
  SLUG[a.id] ||
  a.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url, { tries = 4, allow404 = false } = {}) {
  for (let i = 1; ; i++) {
    await sleep(Math.max(0, last + SPACING - Date.now()));
    last = Date.now();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'interactive-maps data build' }, signal: AbortSignal.timeout(60_000) });
      if (allow404 && res.status === 404) return null;
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return { url: res.url, body: Buffer.from(await res.arrayBuffer()) };
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${err.message}`);
      await sleep(err.status === 429 ? 60_000 * i : 3000 * i);
    }
  }
}

const decode = (s) =>
  s
    .replace(/&nbsp;|&#160;|\u00a0/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;/g, '’')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** The page's issue date and its areas: [{ level, name, summary }]. */
export function parsePage(html) {
  const d = /Date issued:\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(html);
  const issued = d ? `${d[3]}-${String(MONTHS.indexOf(d[1].toLowerCase()) + 1).padStart(2, '0')}-${d[2].padStart(2, '0')}` : null;
  const section = html.split('cmp-traveladvisory__body-container-risk-areas')[1] || '';
  const areas = [];
  const parts = section.split(/<div class="risk-level level-(\d)">/);
  for (let i = 1; i < parts.length; i += 2) {
    const level = Number(parts[i]);
    for (const m of parts[i + 1].matchAll(/<div class="location-name"[^>]*>([\s\S]*?)<\/div>\s*<div class="location-summary[^"]*"[^>]*>([\s\S]*?)(?=<div class="location-name"|<\/div>\s*<\/div>\s*<\/div>|$)/g)) {
      // the summary opens with the level and the reasons: "Do not travel due to terrorism and crime."
      const first = /<p>([\s\S]*?)<\/p>/.exec(m[2]);
      areas.push({ level, name: text(m[1]), summary: first ? text(first[1]) : '' });
    }
  }
  return { issued, areas };
}

/** The archived page body, gunzipped if the archive stored it compressed. */
const unzip = (buf) => (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf).toString('utf8');

async function fetchOne(a) {
  const slug = slugOf(a);
  // a far-future timestamp redirects to the latest copy: one request per page
  let res = await get(`https://web.archive.org/web/2099id_/https://${PAGE(slug)}`, { allow404: true });
  let page = res && parsePage(unzip(res.body));
  let snapshot = res && /\/web\/(\d{14})/.exec(res.url)?.[1];
  if (!page?.issued) {
    // the latest copy can be an error page: ask for the latest good one
    const cdx = JSON.parse(
      unzip((await get(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(PAGE(slug))}&filter=statuscode:200&output=json&fl=timestamp&limit=-1`)).body),
    );
    snapshot = cdx[1]?.[0];
    if (!snapshot) return { slug, missing: true };
    page = parsePage(unzip((await get(`https://web.archive.org/web/${snapshot}id_/https://${PAGE(slug)}`)).body));
  }
  return { slug, snapshot, ...page };
}

async function main() {
  const all = JSON.parse(await readFile(ADVISORIES, 'utf8')).advisories;
  // only advisories that mention areas of their own: the others' pages have none
  const advisories = all.filter((a) => /some areas have (an )?increased risk/i.test(a.html) || a.areaLevels?.length);
  // keep what an earlier run saved, so a failed fetch doesn't lose a page
  const pages = await readFile(OUT, 'utf8').then((s) => JSON.parse(s).pages, () => ({}));
  const missing = [];
  const failed = [];
  console.log(`Fetching ${advisories.length} advisory pages from the Wayback Machine…`);
  for (const [i, a] of advisories.entries()) {
    try {
      const r = await fetchOne(a);
      if (r.missing) missing.push(a.name);
      else pages[a.id] = { url: `https://web.archive.org/web/${r.snapshot}/https://${PAGE(r.slug)}`, issued: r.issued, areas: r.areas };
    } catch (err) {
      failed.push(`${a.name} (${err.message})`);
    }
    process.stdout.write(`\r    ${i + 1}/${advisories.length}`);
  }
  process.stdout.write('\n');

  const sorted = Object.fromEntries(Object.entries(pages).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUT, JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), pages: sorted }, null, 1) + '\n');
  const current = all.filter((a) => pages[a.id]?.issued === a.updated);
  console.log(`${Object.keys(pages).length} pages archived, ${current.length} up to date with the feed.`);
  console.log(`${current.filter((a) => pages[a.id].areas.length).length} up-to-date pages list areas with their own level.`);
  const stale = advisories.filter((a) => pages[a.id] && pages[a.id].issued !== a.updated);
  if (stale.length) console.log(`Archived copy older than the feed (${stale.length}): ${stale.map((a) => `${a.name} (${pages[a.id].issued} < ${a.updated})`).join(', ')}`);
  if (missing.length) console.log(`Not archived (${missing.length}): ${missing.join(', ')}`);
  if (failed.length) console.log(`Failed (${failed.length}): ${failed.join('; ')}`);
  console.log(`Wrote ${OUT}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
