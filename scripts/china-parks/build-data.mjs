#!/usr/bin/env node
// Builds China's data for the national parks map (public/national-parks/):
//   public/national-parks/data/cn/parks.json       – the five national parks and the 244 national
//                                                    scenic areas (国家级风景名胜区)
//   public/national-parks/data/cn/boundaries.json  – approximate boundaries of the national parks
//                                                    (see boundaries.mjs)
//
// Sources (public, no key needed):
//   1. Jiang et al. 2025, "Spatial Distribution Dataset of 244 Scenic and Historic Areas in Nine
//      Batches of China" (doi.org/10.3974/geodb.2025.05.02.V1): name, place, kind, batch, location.
//   2. Wikipedia – English articles (articles.mjs) for description and photo; the Chinese list and
//      its articles for the other areas' photos and links.
//   3. Zenodo 18828928 and OpenStreetMap – boundaries.
//
// Usage: npm run build-data:china   (needs a `tar` that reads RAR, like macOS's)

import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, qs, round, sleep, getCachedJSON, wikiSummaries, shorten, writeData } from '../lib/parks.mjs';
import { COLORS } from '../lib/park-colors.mjs';
import { unpack, parkOutline, osmOutline } from './boundaries.mjs';
import { ARTICLES, BIOSPHERE, NAMES, NO_CHINESE_ARTICLE, NO_PHOTO, WORLD_HERITAGE } from './articles.mjs';

const OUT = join(ROOT, 'public', 'national-parks', 'data', 'cn');
const SCENIC = 'https://geodoi.ac.cn/WebEn/down.aspx?fileID=9997';
const ZH_API = 'https://zh.wikipedia.org/w/api.php';
const DESIGNATION = 'https://www.forestry.gov.cn/c/www/xwdt/89848.jhtml'; // the 2021 announcement

const CATEGORIES = [
  { id: 'cn-park', label: 'National parks', color: COLORS.park, on: true, main: true },
  { id: 'cn-scenic', label: 'Scenic areas', color: COLORS.scenic, on: true },
];

/** The day the State Council published each batch (the dataset has the eighth wrong). */
const BATCHES = ['1982-11-08', '1988-08-01', '1994-01-10', '2002-05-17', '2004-01-13', '2005-12-31', '2009-12-28', '2012-10-31', '2017-03-21'];
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const BATCH_CN = '一二三四五六七八九';

/** Points the dataset has in the wrong place (from Wikipedia and Wikidata): Chinese name → [lat, lon]. */
const LOCATION_FIX = {
  玉华洞: [26.672, 117.495], // has Drum Mountain's, 200 km away
  紫云格凸河穿洞: [25.624, 106.222], // has Liping's, 300 km away; this is Getuhe town
  青云山: [25.819, 118.934], // has Shibachong Creek's; this is Linglu township, at its foot
  楠溪江: [28.342, 120.731], // was on an island off the coast; this is Yantou, on the scenic stretch
  三江并流: [27.738, 98.667], // was at the southern tip
};

// `outline` says where a park's boundary comes from, `boundaryNote` how it differs from today's park.
const PARKS = [
  {
    id: 'cn-sanjiangyuan', name: 'Sanjiangyuan', local: '三江源国家公园', wiki: 'Sanjiangyuan', states: ['Qinghai'], lat: 34.0092, lon: 96.2067, areaKm2: 190700, whs: true, outline: () => parkOutline({ inner: ['长江源', '黄河源', '澜沧江'], around: '三江源' }),
    boundaryNote: 'Approximate boundary of the three original sections, about 123,000 km²; the park has since grown to 190,700 km². From a research dataset (Zenodo 18828928).',
    image: 'Hoh Xil.jpg',
    desc: 'The “source of three rivers”: the headwaters of the Yangtze, the Yellow River and the Lancang (Mekong), high on the Tibetan Plateau in Qinghai. China’s largest national park, it takes in the Hoh Xil wilderness, a World Heritage Site and calving ground of the Tibetan antelope.',
  },
  {
    id: 'cn-giant-panda', name: 'Giant Panda', local: '大熊猫国家公园', wiki: 'Giant Panda National Park', states: ['Sichuan', 'Shaanxi', 'Gansu'], areaKm2: 22000, whs: true, biosphere: true, outline: () => osmOutline(13556512),
    boundaryNote: 'Approximate boundary from the park’s pilot stage, about 27,000 km²; the final park is smaller. © OpenStreetMap contributors.',
    lat: 31.0, lon: 103.1, image: '¡Panda en peligro de extinción!.jpg',
    desc: 'Mountain forests across Sichuan, Shaanxi and Gansu that hold more than 70% of China’s wild giant pandas. The park joins up dozens of earlier nature reserves, so that separate groups of pandas can meet.',
  },
  {
    id: 'cn-tiger-leopard', name: 'Northeast China Tiger and Leopard', local: '东北虎豹国家公园', wiki: 'Northeast China Tiger and Leopard National Park', states: ['Jilin', 'Heilongjiang'], lat: 43.3333, lon: 130.1833, areaKm2: 14100, outline: () => parkOutline({ inner: ['东北虎'], around: '东北虎' }),
    boundaryNote: 'Approximate boundary from the park’s pilot stage, from a research dataset (Zenodo 18828928).',
    image: 'P.t.altaica Head 3.jpg',
    desc: 'Forested hills along the borders with Russia and North Korea, set aside for the recovery of China’s wild Siberian tigers and Amur leopards, which move back and forth across the Russian border.',
  },
  {
    id: 'cn-hainan-rainforest', name: 'Hainan Tropical Rainforest', local: '海南热带雨林国家公园', wiki: 'Hainan Island monsoon rain forests', states: ['Hainan'], lat: 18.9, lon: 109.45, areaKm2: 4269, outline: () => parkOutline({ inner: ['热带雨林'], around: '热带雨林' }),
    boundaryNote: 'Approximate boundary from the park’s pilot stage, from a research dataset (Zenodo 18828928).',
    image: '五指山 - panoramio.jpg',
    desc: 'The mountainous interior of Hainan Island, with the best preserved tropical rainforest in China. It is the only home of the Hainan gibbon, one of the rarest primates in the world.',
  },
  {
    id: 'cn-wuyishan', name: 'Wuyi Mountain', local: '武夷山国家公园', wiki: 'Wuyi Mountains', states: ['Fujian', 'Jiangxi'], lat: 27.7167, lon: 117.6833, areaKm2: 1280, whs: true, biosphere: true, outline: () => parkOutline({ inner: ['武夷山'], around: '武夷山' }),
    boundaryNote: 'Approximate boundary of the Fujian side only, about 1,000 km²; the smaller Jiangxi side is missing. From a research dataset (Zenodo 18828928).',
    image: 'Wuyi Mountains Sea of clouds 4.jpg',
    desc: 'Subtropical forest, gorges and red sandstone peaks on the border of Fujian and Jiangxi, also known for its temples and for oolong tea. The mountains are a World Heritage Site for both nature and culture.',
  },
];

/** The records of a dBASE file (in GB 18030, China's text encoding), as objects. */
function dbfRows(buf) {
  const [n, head, len] = [buf.readUInt32LE(4), buf.readUInt16LE(8), buf.readUInt16LE(10)];
  const fields = [];
  for (let o = 32; buf[o] !== 13; o += 32) fields.push([buf.toString('latin1', o, o + 11).split('\0')[0], buf[o + 16]]);
  const text = new TextDecoder('gb18030');
  return Array.from({ length: n }, (_, i) => {
    let o = head + i * len + 1;
    return Object.fromEntries(fields.map(([name, w]) => [name, text.decode(buf.subarray(o, (o += w))).replace(/\0/g, '').trim()]));
  });
}

const slug = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PROVINCES = { Inner: 'Inner Mongolia' };
const provinceName = (s) => PROVINCES[s.split(' ')[0]] ?? s.split(' ')[0];

async function loadScenic() {
  console.log('1/3 Scenic areas…');
  const dir = join(await unpack('scenic-areas', SCENIC), 'NationalPark_China_1982-2017shp');
  const rows = dbfRows(await readFile(join(dir, (await readdir(dir)).find((f) => f.endsWith('.dbf')))));
  const byName = new Map();
  for (const r of rows) {
    const cn = r.Name_CN.replace('风景名胜区', '').trim();
    const province = provinceName(r.PAD_EN);
    // two areas are called 天台山
    const key = cn === '天台山' ? `${cn}/${r.PAD_CN.slice(0, 2)}` : cn;
    const known = byName.get(key);
    if (known) {
      known.states.push(province); // Hukou Waterfall is listed in both of its provinces
      continue;
    }
    const batch = BATCH_CN.indexOf(r.Batch_CN[1]);
    if (batch < 0) throw new Error(`${r.Name_CN}: unknown batch ${JSON.stringify(r)}`);
    const name = NAMES[key] ?? r.Name_EN.replace(' Scenic and Historic Area', '').trim();
    const [lat, lon] = LOCATION_FIX[key] ?? [Number(r.Lat), Number(r.Lon)];
    const kind = r.Class_CJJ1;
    byName.set(key, {
      id: `cn-${slug(name)}`,
      category: 'cn-scenic',
      type: 'National Scenic Area',
      name,
      fullName: name,
      local: r.Name_CN,
      wiki: ARTICLES[key] ?? null,
      url: null,
      states: cn === '长江三峡' ? ['Chongqing', 'Hubei'] : [province],
      lat: round(lat, 4),
      lon: round(lon, 4),
      established: BATCHES[batch],
      areaKm2: null,
      visitors: null,
      image: null,
      whs: key in WORLD_HERITAGE,
      biosphere: BIOSPHERE.includes(key),
      desc: `A National Scenic and Historic Area in ${r.CAD_EN}, ${province}${kind === 'Other Categories' ? '' : `, listed under “${kind.toLowerCase()}”`}. It was in the ${ORDINAL[batch]} batch that the State Council named, in ${BATCHES[batch].slice(0, 4)}.`,
    });
  }
  return [...byName.values()];
}

const cnName = (a) => a.local.replace('风景名胜区', '').trim();

/** Chinese Wikipedia's article and photo for the areas without an English one. */
async function addChineseArticles(areas) {
  const { parse } = await getCachedJSON(`${ZH_API}?${qs({ action: 'parse', page: '国家级风景名胜区', prop: 'wikitext', format: 'json', formatversion: 2 })}`);
  const key = (s) => s.replace(/风景名胜区|[^\u4e00-\u9fff]/g, '');
  const links = new Map(); // name → the last article linked in its row (the first is often the city)
  for (const row of parse.wikitext.split('\n|-')) {
    const cell = row.split(/\|\|/).find((c) => c.includes('风景名胜区'));
    const found = cell && [...cell.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)].map((m) => m[1]);
    if (found?.length) links.set(key(cell.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')), found.at(-1));
  }
  const todo = areas.filter((a) => !a.image && links.has(key(a.local)) && !NO_CHINESE_ARTICLE.includes(cnName(a)));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const { query, cached } = await getCachedJSON(`${ZH_API}?${qs({
      action: 'query', format: 'json', formatversion: 2, redirects: 1, converttitles: 1, prop: 'pageimages|pageprops', ppprop: 'disambiguation',
      piprop: 'original', pilimit: 50, titles: batch.map((a) => links.get(key(a.local))).join('|'),
    })}`);
    const step = new Map([...(query.converted || []), ...(query.normalized || []), ...(query.redirects || [])].map((r) => [r.from, r.to]));
    const pages = new Map(query.pages.filter((p) => !p.missing && !p.pageprops).map((p) => [p.title, p]));
    for (const a of batch) {
      let t = links.get(key(a.local));
      for (let k = 0; k < 4 && step.has(t); k++) t = step.get(t);
      const page = pages.get(t);
      if (!page || /[县縣市区區州]$/.test(t)) continue; // an article about the town around it
      if (!a.wiki) [a.wiki, a.wikiLang] = [t, 'zh'];
      a.image = commonsFile(page.original?.source);
    }
    if (!cached) await sleep(500);
  }
}

/** The Commons file behind an image URL; null for a wiki's own (non-free) files, and for maps, flags and logos. */
function commonsFile(src) {
  if (!src?.includes('/wikipedia/commons/')) return null;
  return photo(decodeURIComponent(src.split('?')[0].split('/').pop()).replace(/_/g, ' '));
}
const photo = (file) => (file && /\.(jpe?g|webp)$/i.test(file) && !/\bmap\b|locat|logo/i.test(file) ? file : null);

async function main() {
  const scenic = await loadScenic();
  console.log(`    ${scenic.length} areas`);

  console.log('2/3 Wikipedia articles…');
  const summaries = await wikiSummaries(scenic.filter((a) => a.wiki).map((a) => a.wiki));
  for (const a of scenic) {
    if (!a.wiki) continue;
    const s = summaries.get(a.wiki);
    if (!s) throw new Error(`${a.name}: no article "${a.wiki}"`);
    a.wiki = s.title;
    a.desc = shorten(s.extract);
    a.image = photo(s.image);
  }
  await addChineseArticles(scenic);
  for (const a of scenic) if (NO_PHOTO.includes(cnName(a))) a.image = null;

  console.log('3/3 Boundaries…');
  const features = [];
  const national = [];
  for (const { outline, ...p } of PARKS) {
    const park = {
      category: 'cn-park', type: 'National Park', fullName: `${p.name} National Park`, url: DESIGNATION, established: '2021-10-12',
      visitors: null, whs: false, biosphere: false, ...p, boundary: true, ownDesc: true,
    };
    features.push({ type: 'Feature', properties: { id: p.id, kind: 'park' }, geometry: { type: 'MultiPolygon', coordinates: await outline() } });
    national.push(park);
  }
  for (const a of scenic) a.boundaryNote = 'Location only; China publishes no boundaries for its scenic areas.';

  const parks = [...national, ...scenic].sort((a, b) => a.name.localeCompare(b.name));
  if (new Set(parks.map((p) => p.id)).size !== parks.length) throw new Error('duplicate ids');
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, parks.filter((p) => p.category === c.id).length]));
  const meta = {
    generated: new Date().toISOString(),
    code: 'cn',
    country: 'China',
    visitorsLabel: null, // no comparable figures
    regionLabel: 'Province',
    officialLabel: 'Official announcement',
    boundarySource: 'Zenodo 18828928 (CC BY 4.0) and OpenStreetMap (ODbL), approximate',
    files: { boundaries: 'boundaries.json' },
    categories: CATEGORIES,
    counts: { ...counts, total: parks.length, withBoundary: features.length },
    sources: [
      'Jiang et al. 2025 – Spatial Distribution Dataset of 244 Scenic and Historic Areas in Nine Batches of China, doi:10.3974/geodb.2025.05.02.V1',
      'Wikipedia (English and Chinese) – articles and list of scenic areas (CC BY-SA 4.0)',
      'Zenodo 18828928 – National Parks Boundary (CC BY 4.0)',
      'OpenStreetMap contributors – Giant Panda National Park boundary (ODbL)',
    ],
  };
  await writeData(OUT, { 'parks.json': { meta, parks }, 'boundaries.json': { type: 'FeatureCollection', features } });
  console.log(JSON.stringify(meta.counts), `${parks.filter((p) => p.image).length} photos, ${parks.filter((p) => p.wiki && !p.wikiLang).length} English and ${parks.filter((p) => p.wikiLang).length} Chinese articles`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
