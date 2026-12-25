// Integrity checks for the Canada national parks data (run after `npm run build-data:canada`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLORS } from '../scripts/lib/park-colors.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/national-parks/data/ca/${f}`, import.meta.url)));
const { meta, parks } = read('parks.json');
const boundaries = read('boundaries.json');
const byId = new Map(parks.map((p) => [p.id, p]));

test('contains every national park, reserve and marine conservation area', () => {
  assert.ok(meta.counts['ca-park'] >= 48, `only ${meta.counts['ca-park']} national parks and reserves`); // 48 with Pituamkek (2024)
  assert.ok(meta.counts['ca-marine'] >= 4);
  assert.equal(meta.counts['ca-urban'], 1);
  assert.equal(parks.length, meta.counts.total);
  assert.equal(byId.size, parks.length, 'duplicate ids');
});

test('every park has the fields the app relies on', () => {
  const cats = meta.categories.map((c) => c.id);
  for (const p of parks) {
    assert.match(p.id, /^[a-z0-9-]+$/, `bad id ${p.id}`);
    assert.ok(cats.includes(p.category));
    assert.ok(p.name && p.fullName && p.type);
    assert.match(p.url, /^https:\/\/parks\.canada\.ca\//, `${p.id}: ${p.url}`);
    assert.ok(p.states.length, `${p.id} has no province`);
    assert.ok(p.lat > 41 && p.lat < 84 && p.lon > -142 && p.lon < -52, `${p.id} is outside Canada`);
    assert.match(p.established, /^\d{4}(-\d{2}-\d{2})?$/);
    assert.ok(p.areaKm2 > 0, `${p.id} has no area`);
    assert.ok(p.desc.length > 60 && !/[{}[\]|]|<ref/.test(p.desc), `${p.id} description has markup: ${p.desc}`);
  }
});

test('well-known parks are correct', () => {
  const banff = byId.get('banff');
  assert.equal(banff.established, '1885-11-25');
  assert.deepEqual(banff.states, ['Alberta']);
  assert.ok(banff.whs);
  assert.ok(byId.get('wood-buffalo').areaKm2 > 40000, 'Wood Buffalo is the largest');
  assert.ok(byId.get('waterton-lakes').whs && byId.get('waterton-lakes').biosphere);
  for (const id of ['pukaskwa', 'bruce-peninsula', 'sable-island', 'mealy-mountains', 'pituamkek']) assert.ok(byId.get(id)?.boundary, `${id} has no boundary`);
});

test('the countries fit together on the national parks map', () => {
  const us = JSON.parse(readFileSync(new URL('../public/national-parks/data/us/parks.json', import.meta.url)));
  const cn = JSON.parse(readFileSync(new URL('../public/national-parks/data/cn/parks.json', import.meta.url)));
  const ids = [us, { parks }, cn].flatMap((c) => c.parks.map((p) => p.id));
  assert.equal(new Set(ids).size, ids.length, 'park ids are shared between countries');
  const cats = [us.meta, meta, cn.meta].flatMap((m) => m.categories.map((c) => c.id));
  assert.equal(new Set(cats).size, cats.length, 'category ids are shared between countries');
  for (const m of [us.meta, meta, cn.meta]) {
    for (const c of m.categories) assert.ok(Object.values(COLORS).includes(c.color), `${c.id}: ${c.color} is not a shared colour`);
    assert.equal(m.categories.find((c) => c.main).color, COLORS.park, 'national parks have one colour');
    assert.ok(m.code && m.country && m.officialLabel && m.boundarySource && 'visitorsLabel' in m && m.files.boundaries, `${m.country} meta is incomplete`);
    assert.equal(m.categories.filter((c) => c.main).length, 1, `${m.country} needs one main category`);
    if (m.categories.some((c) => c.lazy)) assert.ok(m.files.other, `${m.country} has lazy categories but no second boundary file`);
  }
  // the map's start view and quick jumps are written for these countries
  const app = readFileSync(new URL('../public/national-parks/app.js', import.meta.url), 'utf8');
  assert.match(app, /countries: \['data\/us\/', 'data\/ca\/', 'data\/cn\/'\]/);
});

test('every park has one boundary, near it', () => {
  const seen = new Set();
  for (const f of boundaries.features) {
    const p = byId.get(f.properties.id);
    assert.ok(p, `boundary for unknown park ${f.properties.id}`);
    assert.ok(!seen.has(p.id), `duplicate ${p.id}`);
    seen.add(p.id);
    assert.equal(f.geometry.type, 'MultiPolygon');
    const pts = f.geometry.coordinates.flat(2);
    const lons = pts.map((c) => c[0]);
    const lats = pts.map((c) => c[1]);
    const pad = 1.5;
    assert.ok(
      p.lat >= Math.min(...lats) - pad && p.lat <= Math.max(...lats) + pad && p.lon >= Math.min(...lons) - pad && p.lon <= Math.max(...lons) + pad,
      `boundary of ${p.id} is far from its marker`
    );
  }
  for (const p of parks) assert.ok(seen.has(p.id), `${p.id} has no boundary`);
});
