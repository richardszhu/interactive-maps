// Helpers shared by the national parks data pipelines (U.S. and Canada).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(ROOT, 'scripts', '.cache', 'parks');
export const UA = { 'User-Agent': 'interactive-maps-builder/1.0' };
export const WIKI_API = 'https://en.wikipedia.org/w/api.php';

export const qs = (params) => new URLSearchParams(params).toString();
export const round = (n, d = 5) => Math.round(n * 10 ** d) / 10 ** d;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function getJSON(url, { retries = 6 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let wait = 1000 * 2 ** attempt;
    try {
      const res = await fetch(url, { headers: UA });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status === 503) {
        // rate limited: wait as long as the server asks, and at least a few seconds
        wait = Math.max(5000 * 2 ** attempt, Number(res.headers.get('retry-after')) * 1000 || 0);
        throw new Error(`HTTP ${res.status} for ${url.slice(0, 100)}…`);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const json = await res.json();
      if (json?.error) throw new Error(`API error ${JSON.stringify(json.error)} for ${url}`);
      return json;
    } catch (err) {
      if (attempt >= retries) throw err;
      console.warn(`  retry ${attempt + 1} in ${wait}ms: ${err.message}`);
      await sleep(wait);
    }
  }
}

/** getJSON with an on-disk cache (scripts/.cache/parks), for the many per-page Wikipedia requests. */
export async function getCachedJSON(url, maxAgeDays = 7) {
  const file = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json');
  try {
    const { at, data } = JSON.parse(await readFile(file, 'utf8'));
    if (Date.now() - at < maxAgeDays * 864e5) return data && { ...data, cached: true };
  } catch {}
  const data = await getJSON(url);
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify({ at: Date.now(), data }));
  return data;
}

/** Run `fn` over `items`, `n` at a time. */
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    })
  );
  return out;
}

export async function wikitext(page) {
  const { parse } = await getCachedJSON(`${WIKI_API}?${qs({ action: 'parse', page, prop: 'wikitext', format: 'json', formatversion: 2 })}`, 1);
  return parse.wikitext;
}

/**
 * Wikipedia page summaries for many titles, 20 to a request: a plain-text lead paragraph, the page's
 * main photo (as a Commons file name) and its coordinates. Follows redirects. Returns a Map from
 * each requested title to its summary (missing pages are left out).
 */
export async function wikiSummaries(titles) {
  const out = new Map();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 20) {
    const batch = unique.slice(i, i + 20);
    const d = await getCachedJSON(`${WIKI_API}?${qs({
      action: 'query', format: 'json', formatversion: 2, redirects: 1,
      prop: 'extracts|pageimages|coordinates', exintro: 1, explaintext: 1, exlimit: 20,
      piprop: 'original', pilimit: 20, colimit: 20, coprimary: 'primary',
      titles: batch.join('|'),
    })}`);
    const q = d.query;
    // requested title → final title, through normalisation and redirects
    const step = new Map([...(q.normalized || []), ...(q.redirects || [])].map((r) => [r.from, r.to]));
    const pages = new Map(q.pages.filter((pg) => !pg.missing).map((pg) => [pg.title, pg]));
    for (const t of batch) {
      let final = t;
      for (let k = 0; k < 3 && step.has(final); k++) final = step.get(final);
      const pg = pages.get(final);
      if (!pg?.extract) continue;
      const src = pg.original?.source;
      out.set(t, {
        title: pg.title,
        extract: cleanExtract(pg.extract),
        image: src ? decodeURIComponent(src.split('?')[0].split('/').pop()).replace(/_/g, ' ') : null,
        lat: pg.coordinates?.[0]?.lat ?? null,
        lon: pg.coordinates?.[0]?.lon ?? null,
      });
    }
    process.stdout.write(`    ${Math.min(i + 20, unique.length)}/${unique.length}\r`);
    if (!d.cached) await sleep(1000); // Wikimedia asks API clients to go easy
  }
  process.stdout.write('\n');
  return out;
}

/**
 * Wikidata facts about English Wikipedia articles, 50 to a request: the year of inception (P571),
 * and the official website (P856). Returns a Map from article title to { year, website }.
 */
export async function wikidataFacts(titles) {
  const out = new Map();
  const unique = [...new Set(titles)];
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const d = await getCachedJSON(`https://www.wikidata.org/w/api.php?${qs({
      action: 'wbgetentities', format: 'json', sites: 'enwiki', titles: batch.join('|'), props: 'claims|sitelinks', sitefilter: 'enwiki',
    })}`);
    for (const e of Object.values(d.entities || {})) {
      const title = e.sitelinks?.enwiki?.title;
      if (!title) continue;
      const claim = (p) => (e.claims?.[p] || []).filter((c) => c.rank !== 'deprecated').sort((x, y) => (y.rank === 'preferred') - (x.rank === 'preferred'))[0]?.mainsnak?.datavalue?.value;
      const time = claim('P571')?.time; // "+1916-08-25T00:00:00Z"
      out.set(title, { year: time ? Number(time.slice(1, 5)) : null, website: claim('P856') ?? null });
    }
    if (!d.cached) await sleep(500);
  }
  return out;
}

/** A plain-text extract without what's left of stripped templates: "( MURE)", "(; )", pronunciations. */
function cleanExtract(text) {
  return text
    .replace(/\s*\n+\s*/g, ' ') // some intros break lines mid-sentence
    // a parenthesis that opens with a space held a stripped template: "( MURE)", "( də-SHAY)", "( ; )"
    .replace(/\s*\(\s[^()]*\)|\s*\([\s,;:]*\)/g, '')
    .replace(/\(\s*[,;]\s*/g, '(')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

/** Trim a lead paragraph to at most `max` characters, at a sentence end. */
export function shorten(text, max = 600) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\u00a0'));
  return end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
}

/** Strip wikitext markup down to plain text. */
export function plain(wt) {
  let s = wt
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  // templates: keep a few that carry text, drop the rest (innermost first)
  for (let i = 0; i < 10 && /\{\{/.test(s); i++) {
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, body) => {
      const [name, ...args] = body.split('|').map((x) => x.trim());
      const n = name.toLowerCase();
      if (n === 'convert' || n === 'cvt')
        return `${args[0]} ${args[1]}`.replace(/\bacre\b/, 'acres').replace(/\bft\b/, 'feet').replace(/\bmi\b/, 'miles').replace(/\bm\b/, 'meters').replace(/\bkm\b/, 'kilometers').replace(/\bkm2\b/, 'km²');
      if (/^(nowrap|lang|sic|nobr|proper name|small)$/.test(n)) return args[args.length - 1];
      if (n === 'rp' || n === 'efn' || n === 'sfn') return '';
      return '';
    });
  }
  return s
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+ ([^\]]*)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&ndash;/g, '–')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

/** Cells of a wikitext table's data rows (header row skipped). */
export function tableRows(table) {
  return table
    .split(/\n\|-[^\n]*/)
    .slice(1)
    .map((row) =>
      row
        .split(/\n[!|]|\|\||!!/)
        .map((c) => c.replace(/^\s*(?:scope="?row"?|style="[^"]*"|data-sort-value="[^"]*")(?:\s+(?:scope="?row"?|style="[^"]*"))*\s*\|(?!\|)/, '').trim())
        .filter((c, i) => i > 0 || c)
    );
}

/** Name → key for matching across sources: accents, apostrophes, "&" and punctuation folded. */
export const nameKey = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ʻʼ'’`]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Polygon area in km² (spherical excess on a sphere; good to a fraction of a percent at park scale). */
export function areaKm2(multiPolygon) {
  const R = 6371.0088;
  const rad = Math.PI / 180;
  let total = 0;
  for (const poly of multiPolygon) {
    poly.forEach((ring, i) => {
      let a = 0;
      for (let j = 0; j < ring.length - 1; j++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[j + 1];
        a += (x2 - x1) * rad * (2 + Math.sin(y1 * rad) + Math.sin(y2 * rad));
      }
      a = Math.abs((a * R * R) / 2);
      total += i === 0 ? a : -a;
    });
  }
  return total;
}

/** GeoJSON (Multi)Polygon features → one MultiPolygon's coordinates, rounded. */
export function mergePolygons(features, digits = 5) {
  const coordinates = [];
  for (const f of features) {
    const g = f.geometry;
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const poly of polys) {
      const rings = poly.filter((r) => r.length >= 4).map((r) => r.map(([x, y]) => [round(x, digits), round(y, digits)]));
      if (rings.length) coordinates.push(rings);
    }
  }
  return coordinates;
}

/** ArcGIS generalisation tolerance (degrees) that scales with an area's size. */
export function offsetFor(km2) {
  const km = Math.sqrt(km2 || 10);
  return Math.min(0.005, Math.max(0.00002, (km / 111) * 0.004));
}

/** The Commons file names (of `names`) that exist, following redirects to the current name. */
export async function commonsFiles(names) {
  const found = new Map();
  for (let i = 0; i < names.length; i += 40) {
    const batch = names.slice(i, i + 40);
    const json = await getJSON(`https://commons.wikimedia.org/w/api.php?${qs({
      action: 'query', titles: batch.map((n) => `File:${n}`).join('|'), redirects: 1, format: 'json', formatversion: 2,
    })}`);
    const q = json.query;
    const back = new Map();
    for (const { from, to } of [...(q.normalized || []), ...(q.redirects || [])]) back.set(to, back.get(from) || from);
    for (const p of q.pages) {
      if (p.missing) continue;
      const asked = back.get(p.title) || p.title;
      found.set(asked.replace(/^File:/, ''), p.title.replace(/^File:/, ''));
    }
  }
  return found;
}

export async function writeData(dir, files) {
  await mkdir(dir, { recursive: true });
  for (const [name, data] of Object.entries(files)) await writeFile(join(dir, name), JSON.stringify(data));
}
