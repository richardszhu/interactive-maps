#!/usr/bin/env node
// Builds the data file used by the sculpture series map:
//   public/sculpture-series/data/works.json – every series and every cast or version of it
//
// The list itself is kept by hand in works.mjs, with the sources for each entry. This script checks
// it (ids, series, statuses, coordinates, sources) and that every photo it names exists on
// Wikimedia Commons, then writes the JSON.
//
// Usage: npm run build-data:sculptures

import { join } from 'node:path';
import { ROOT, commonsFiles, writeData } from '../lib/parks.mjs';
import { SERIES, WORKS } from './works.mjs';

const OUT = join(ROOT, 'public', 'sculpture-series', 'data');
const STATUSES = ['on-view', 'collection', 'restricted', 'unverified'];
const SETTINGS = ['outdoor', 'indoor', undefined];

function check() {
  const problems = [];
  const seriesIds = new Set(SERIES.map((s) => s.id));
  const ids = new Set();
  for (const w of WORKS) {
    const where = `${w.id || '(no id)'}:`;
    if (!/^[a-z0-9-]+$/.test(w.id || '')) problems.push(`${where} bad id`);
    if (ids.has(w.id)) problems.push(`${where} duplicate id`);
    ids.add(w.id);
    if (!seriesIds.has(w.series)) problems.push(`${where} unknown series ${w.series}`);
    if (!STATUSES.includes(w.status)) problems.push(`${where} unknown status ${w.status}`);
    if (!SETTINGS.includes(w.setting)) problems.push(`${where} unknown setting ${w.setting}`);
    for (const k of ['title', 'place', 'city', 'country', 'note']) if (!w[k]) problems.push(`${where} no ${k}`);
    if (!(Math.abs(w.lat) <= 90 && Math.abs(w.lon) <= 180)) problems.push(`${where} bad coordinates`);
    if (!w.sources?.length || w.sources.some((u) => !/^https?:\/\//.test(u))) problems.push(`${where} needs sources`);
  }
  if (problems.length) throw new Error(`works.mjs has problems:\n  ${problems.join('\n  ')}`);
}

async function main() {
  check();
  const names = [...new Set([...SERIES, ...WORKS].map((x) => x.image).filter(Boolean))];
  console.log(`Checking ${names.length} photos on Wikimedia Commons…`);
  const files = await commonsFiles(names);
  const image = (x) => {
    if (!x.image) return undefined;
    const name = files.get(x.image.replace(/_/g, ' '));
    if (!name) console.warn(`  ! ${x.id}: no Commons file "${x.image}", left out`);
    return name;
  };

  const series = SERIES.map((s) => ({ ...s, image: image(s), count: WORKS.filter((w) => w.series === s.id).length }));
  const works = WORKS.map((w) => ({ ...w, image: image(w) }));
  const counts = Object.fromEntries(STATUSES.map((st) => [st, works.filter((w) => w.status === st).length]));
  await writeData(OUT, {
    'works.json': { meta: { generated: new Date().toISOString(), statuses: STATUSES, counts, total: works.length }, series, works },
  });
  console.log(`Wrote ${works.length} works in ${series.length} series to ${OUT}/works.json`);
  for (const s of series) console.log(`  ${s.label}: ${s.count}`);
  console.log(`  ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
