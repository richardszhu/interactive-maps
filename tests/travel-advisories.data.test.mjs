// Integrity checks for the travel advisory data (run after `npm run build-data:advisories`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/travel-advisories/data/${f}`, import.meta.url)));
const { meta, advisories } = read('advisories.json');
const shapes = read('shapes.json');
const byId = new Map(advisories.map((a) => [a.id, a]));

test('contains the whole advisory list', () => {
  assert.ok(advisories.length >= 200, `only ${advisories.length} advisories`);
  assert.equal(advisories.length, meta.counts.advisories);
  assert.equal(byId.size, advisories.length, 'duplicate ids');
});

test('every advisory has the fields the app relies on', () => {
  for (const a of advisories) {
    assert.ok(a.name && !/advisory/i.test(a.name), `bad name ${a.name}`);
    assert.ok([1, 2, 3, 4].includes(a.level), `${a.name} level ${a.level}`);
    assert.ok(a.levelText, a.name);
    assert.match(a.url, /^https:\/\/travel\.state\.gov\//, a.name);
    assert.ok(a.updated === null || /^\d{4}-\d{2}-\d{2}$/.test(a.updated), `${a.name} updated ${a.updated}`);
    assert.ok(Array.isArray(a.risks));
    assert.ok(Math.abs(a.lat) <= 90 && Math.abs(a.lon) <= 180, `${a.name} bad coords`);
    assert.equal(a.bbox.length, 4);
    assert.ok(a.html, `${a.name} has no advisory text`);
  }
});

test('known advisories', () => {
  const level = (id) => byId.get(id)?.level;
  assert.equal(byId.get('JPN')?.name, 'Japan');
  assert.equal(level('AFG'), 4);
  assert.equal(level('PRK'), 4);
  assert.ok(level('CAN') <= 2);
  assert.ok(!byId.has('USA'), 'no advisory for the United States itself');
});

test('every advisory is drawn, and only once per Natural Earth unit', () => {
  const drawn = new Set(shapes.features.map((f) => f.properties.id).filter(Boolean));
  for (const a of advisories) assert.ok(drawn.has(a.id), `${a.name} has no shape`);
  for (const f of shapes.features) {
    const { id, name } = f.properties;
    assert.ok(id === null || byId.has(id), `shape for unknown advisory ${id}`);
    assert.ok(id || name, 'shape with neither advisory nor name');
    assert.ok(['Polygon', 'MultiPolygon'].includes(f.geometry.type));
  }
});

test('places with their own advisory are cut out of the parent country', () => {
  const ringsOf = (id) =>
    shapes.features
      .filter((f) => f.properties.id === id)
      .flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
  const inGuiana = (poly) => poly[0].every(([x, y]) => x > -55 && x < -51 && y > 1 && y < 6.5);
  assert.ok(ringsOf('GUF').some(inGuiana), 'French Guiana has its own shape');
  assert.ok(!ringsOf('FRA').some(inGuiana), 'France still includes French Guiana');
  assert.ok(ringsOf('XGZ').length && ringsOf('XWB').length, 'Gaza and the West Bank');
});

test('areas with their own level', () => {
  const withAreas = advisories.filter((a) => a.areaLevels.length);
  assert.ok(withAreas.length >= 40, `only ${withAreas.length} advisories with area levels`);
  for (const a of advisories) {
    assert.ok(Array.isArray(a.areaLevels), a.name);
    for (const x of a.areaLevels) {
      assert.ok([1, 2, 3, 4].includes(x.level), `${a.name}: level ${x.level}`);
      assert.ok(x.name || x.text, `${a.name}: empty area statement`);
      for (const n of x.areas || []) assert.ok(a.areas?.some((y) => y.name === n), `${a.name}: links to unknown area ${n}`);
    }
  }
  // known statements from the feed
  const has = (id, level, re) => byId.get(id).areaLevels.some((x) => x.level === level && re.test(`${x.name || ''} ${x.text}`));
  assert.ok(has('COL', 4, /Arauca/), 'Colombia: Arauca is Do Not Travel');
  assert.ok(has('NGA', 4, /Borno/), 'Nigeria: Borno is Do Not Travel');
  assert.ok(has('THA', 2, /Yala/), 'Thailand: Yala is Exercise Increased Caution');
});

test('areas drawn on the map', () => {
  const mex = byId.get('MEX');
  assert.equal(mex.areas?.length, 32, 'Mexico: a level for each of its 32 states');
  assert.equal(mex.areas.find((x) => x.name === 'Sinaloa')?.level, 4, 'Sinaloa is Do Not Travel');
  assert.ok(mex.areas.some((x) => x.level !== mex.level), 'some states differ from the country level');
  for (const a of advisories.filter((a) => a.areas)) {
    const drawn = new Set(shapes.features.filter((f) => f.properties.id === a.id).map((f) => f.properties.area).filter(Boolean));
    for (const x of a.areas) {
      assert.ok([1, 2, 3, 4].includes(x.level) && x.levelText, `${a.name}: ${x.name}`);
      assert.equal(x.bbox.length, 4);
      assert.ok(drawn.has(x.name), `${a.name}: ${x.name} has no shape`);
    }
  }
});
