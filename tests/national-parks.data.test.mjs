// Integrity checks for the U.S. national parks data (run after `npm run build-data:parks`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/national-parks/data/us/${f}`, import.meta.url)));
const { meta, parks } = read('parks.json');
const main = read('boundaries.json');
const other = read('boundaries-other.json');
const byId = new Map(parks.map((p) => [p.id, p]));
const nationalParks = parks.filter((p) => p.category === 'park');
const CATEGORIES = meta.categories.map((c) => c.id);

test('contains every national park and every other NPS unit', () => {
  assert.ok(nationalParks.length >= 63, `only ${nationalParks.length} national parks`); // 63 in 2020, 64 with Chiricahua (2026)
  assert.ok(parks.length >= 420, `only ${parks.length} NPS units`);
  assert.equal(parks.length, meta.counts.total);
  assert.equal(byId.size, parks.length, 'duplicate ids');
  assert.deepEqual(CATEGORIES, ['park', 'monument', 'historic', 'recreation', 'preserve', 'other']);
  for (const c of CATEGORIES) assert.equal(parks.filter((p) => p.category === c).length, meta.counts[c]);
  assert.ok(meta.counts.monument > 70 && meta.counts.historic > 150);
});

test('every unit has the fields the app relies on', () => {
  for (const p of parks) {
    assert.match(p.id, /^[a-z]{4}$/, `bad id ${p.id}`);
    assert.ok(CATEGORIES.includes(p.category), `${p.id} category ${p.category}`);
    assert.ok(p.name && p.fullName && p.type, `${p.id} has no name`);
    assert.match(p.url, /^https:\/\/www\.nps\.gov\/[a-z]{4}\/$/, `${p.id}: bad nps.gov link`);
    assert.ok(p.states.length, `${p.id} has no state`);
    assert.ok(Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180, `${p.id} bad coords`);
    assert.ok(p.established === null || /^\d{4}(-\d{2}-\d{2})?$/.test(p.established), `${p.id} established ${p.established}`);
    assert.ok(p.areaKm2 > 0, `${p.id} has no area`);
    assert.ok(p.desc.length > 60 && !/[{}[\]|]|<ref|\(\s/.test(p.desc), `${p.id} description has markup: ${p.desc}`);
  }
  for (const p of nationalParks) {
    assert.match(p.established, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.visitors > 0, `${p.id} has no visitor count`);
  }
  assert.ok(parks.filter((p) => p.image).length / parks.length > 0.9, 'most units have a photo');
});

test('well-known units are correct', () => {
  const yell = byId.get('yell');
  assert.equal(yell.established, '1872-03-01');
  assert.deepEqual([...yell.states].sort(), ['Idaho', 'Montana', 'Wyoming']);
  assert.ok(yell.whs && yell.biosphere);
  assert.equal(byId.get('kica').url, 'https://www.nps.gov/seki/'); // Sequoia and Kings Canyon share one nps.gov site
  assert.ok(byId.get('dena').preserve, 'Denali has a national preserve');
  assert.ok(byId.get('wrst').areaKm2 > 30000, 'Wrangell–St. Elias is the largest');
  assert.equal(byId.get('stli').category, 'monument'); // Statue of Liberty
  assert.equal(byId.get('gett').category, 'historic'); // Gettysburg
  assert.equal(byId.get('caha').category, 'recreation'); // Cape Hatteras
  assert.equal(byId.get('blri').category, 'other'); // Blue Ridge Parkway
  assert.equal(byId.get('afbg').areaKm2 < 0.01, true, 'tiny sites keep their area');
});

test('every unit has one boundary, near it, in the right file', () => {
  const kinds = new Set();
  for (const [fc, isPark] of [[main, true], [other, false]]) {
    for (const f of fc.features) {
      const p = byId.get(f.properties.id);
      assert.ok(p, `boundary for unknown unit ${f.properties.id}`);
      assert.equal(p.category === 'park', isPark, `${p.id} is in the wrong boundary file`);
      assert.ok(['park', 'preserve'].includes(f.properties.kind));
      const k = `${p.id}:${f.properties.kind}`;
      assert.ok(!kinds.has(k), `duplicate ${k}`);
      kinds.add(k);
      assert.equal(f.geometry.type, 'MultiPolygon');
      const pts = f.geometry.coordinates.flat(2);
      assert.ok(pts.length >= 4);
      if (p.category === 'other' || f.properties.kind === 'preserve') continue; // trails and parkways are long; a preserve can lie apart
      const lons = pts.map((c) => c[0]);
      const lats = pts.map((c) => c[1]);
      const pad = 1;
      assert.ok(
        p.lat >= Math.min(...lats) - pad && p.lat <= Math.max(...lats) + pad && p.lon >= Math.min(...lons) - pad && p.lon <= Math.max(...lons) + pad,
        `boundary of ${p.id} is far from its marker`
      );
    }
  }
  for (const p of parks) assert.ok(kinds.has(`${p.id}:park`), `${p.id} has no boundary`);
  assert.equal(parks.filter((p) => p.preserve).length, [...kinds].filter((k) => k.endsWith(':preserve')).length);
});
