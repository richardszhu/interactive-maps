// Integrity checks for the generated data files (run after `npm run build-data`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { meta, sites } = JSON.parse(readFileSync(new URL('../public/world-heritage/data/sites.json', import.meta.url)));
const boundaries = JSON.parse(readFileSync(new URL('../public/world-heritage/data/boundaries.json', import.meta.url)));
const byId = new Map(sites.map((s) => [s.id, s]));

test('contains the whole World Heritage List', () => {
  assert.ok(sites.length >= 1199, `only ${sites.length} sites`); // 1199 in 2024, grows every year
  assert.equal(sites.length, meta.counts.sites);
  assert.equal(byId.size, sites.length, 'duplicate ids');
});

test('every site has the fields the app relies on', () => {
  for (const s of sites) {
    assert.ok(Number.isInteger(s.id) && s.id > 0, `bad id ${s.id}`);
    assert.ok(s.name, `site ${s.id} has no name`);
    assert.ok(['Cultural', 'Natural', 'Mixed'].includes(s.category), `site ${s.id} category ${s.category}`);
    assert.ok(s.lat >= -90 && s.lat <= 90 && s.lon >= -180 && s.lon <= 180, `site ${s.id} bad coords`);
    assert.ok(Array.isArray(s.states) && s.states.length, `site ${s.id} has no states`);
    assert.ok(Array.isArray(s.components));
    assert.ok(s.year === null || (s.year >= 1978 && s.year <= new Date().getFullYear() + 1), `site ${s.id} year ${s.year}`);
    for (const c of s.components) assert.ok(Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180, `site ${s.id} bad component`);
  }
});

test('category split looks like the real list', () => {
  const n = (c) => sites.filter((s) => s.category === c).length;
  assert.ok(n('Cultural') > 900 && n('Natural') > 200 && n('Mixed') >= 39);
});

test('well-known sites are present and correct', () => {
  const expect = [
    [1, 'Galápagos', 'Natural'],
    [274, 'Machu Picchu', 'Mixed'],
    [668, 'Angkor', 'Cultural'],
    [154, 'Great Barrier Reef', 'Natural'],
    [438, 'Great Wall', 'Cultural'],
  ];
  for (const [id, name, cat] of expect) {
    const s = byId.get(id);
    assert.ok(s, `missing ${id}`);
    assert.match(s.name, new RegExp(name));
    assert.equal(s.category, cat);
  }
});

test('boundaries reference real sites and are valid MultiPolygons', () => {
  assert.ok(boundaries.features.length > 600, `only ${boundaries.features.length} boundaries`);
  const seen = new Set();
  for (const f of boundaries.features) {
    const s = byId.get(f.properties.id);
    assert.ok(s, `boundary for unknown site ${f.properties.id}`);
    assert.ok(!seen.has(s.id), `duplicate boundary ${s.id}`);
    seen.add(s.id);
    assert.equal(s.boundary, f.properties.src);
    assert.equal(f.geometry.type, 'MultiPolygon');
    let minX = Infinity;
    let maxX = -Infinity;
    for (const poly of f.geometry.coordinates)
      for (const ring of poly) {
        assert.ok(ring.length >= 4, `site ${s.id} has a degenerate ring`);
        for (const [x, y] of ring) {
          assert.ok(Number.isFinite(x) && Number.isFinite(y) && Math.abs(y) <= 90);
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
        }
      }
    // antimeridian handling: no boundary should wrap around the globe
    assert.ok(maxX - minX < 90, `site ${s.id} boundary spans ${maxX - minX}°`);
  }
  const flagged = sites.filter((s) => s.boundary).length;
  assert.equal(flagged, boundaries.features.length, 'sites.boundary flag out of sync');
});

test('large natural landscapes have area boundaries', () => {
  for (const id of [1, 154, 754, 1023, 1325, 156 /* Serengeti */, 28 /* Yellowstone */]) {
    assert.ok(byId.get(id)?.boundary, `site ${id} (${byId.get(id)?.name}) has no boundary`);
  }
  const bigNatural = sites.filter((s) => s.category !== 'Cultural' && s.area > 100000);
  const covered = bigNatural.filter((s) => s.boundary).length;
  assert.ok(covered / bigNatural.length > 0.9, `only ${covered}/${bigNatural.length} big natural sites have boundaries`);
});

test('boundaries are near their site', () => {
  for (const f of boundaries.features) {
    const s = byId.get(f.properties.id);
    const xs = f.geometry.coordinates.flat(2);
    const lons = xs.map((p) => p[0]);
    const lats = xs.map((p) => p[1]);
    const pad = 2;
    const pts = [[s.lat, s.lon], ...s.components.map((c) => [c[0], c[1]])];
    const near = pts.some(
      ([lat, lon]) =>
        lat >= Math.min(...lats) - pad && lat <= Math.max(...lats) + pad &&
        [lon, lon + 360, lon - 360].some((l) => l >= Math.min(...lons) - pad && l <= Math.max(...lons) + pad)
    );
    assert.ok(near, `boundary of ${s.id} ${s.name} is far from the site`);
  }
});
