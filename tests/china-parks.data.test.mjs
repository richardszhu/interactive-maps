// Integrity checks for China's data on the national parks map (run after `npm run build-data:china`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { areaKm2 } from '../scripts/lib/parks.mjs';
import { WORLD_HERITAGE } from '../scripts/china-parks/articles.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url)));
const { meta, parks } = read('national-parks/data/cn/parks.json');
const boundaries = read('national-parks/data/cn/boundaries.json');
const byId = new Map(parks.map((p) => [p.id, p]));

test('has the five national parks and all 244 scenic areas', () => {
  assert.equal(meta.counts['cn-park'], 5);
  assert.equal(meta.counts['cn-scenic'], 244);
  assert.equal(parks.length, 249);
  assert.equal(byId.size, 249, 'duplicate ids');
});

test('every place has the fields the app relies on', () => {
  const cats = meta.categories.map((c) => c.id);
  const points = new Map();
  for (const p of parks) {
    assert.match(p.id, /^cn-[a-z0-9-]+$/, `bad id ${p.id}`);
    assert.ok(cats.includes(p.category) && p.name && p.fullName && p.type);
    assert.match(p.local, /^[\u4e00-\u9fff—\-（）()]+$/, `${p.id}: ${p.local}`);
    assert.ok(p.states.length && p.states.every(Boolean), `${p.id} has no province`);
    assert.ok(p.lat > 18 && p.lat < 54 && p.lon > 73 && p.lon < 135.1, `${p.id} is outside China`);
    assert.match(p.established, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(p.desc.length > 60, `${p.id} has no description`);
    assert.ok(p.boundaryNote, `${p.id} does not say what its location is based on`);
    const at = `${p.lat},${p.lon}`;
    assert.ok(!points.has(at), `${p.id} is at the same point as ${points.get(at)}`);
    points.set(at, p.id);
  }
});

test('batches have their official sizes', () => {
  const sizes = {};
  for (const p of parks) if (p.category === 'cn-scenic') sizes[p.established.slice(0, 4)] = (sizes[p.established.slice(0, 4)] || 0) + 1;
  assert.deepEqual(sizes, { 1982: 44, 1988: 40, 1994: 35, 2002: 32, 2004: 26, 2005: 10, 2009: 21, 2012: 17, 2017: 19 });
});

test('World Heritage marks point at sites in China', () => {
  const sites = new Map(read('world-heritage/data/sites.json').sites.map((s) => [s.id, s]));
  for (const [name, id] of Object.entries(WORLD_HERITAGE)) assert.ok(sites.get(id)?.states.includes('China'), `${name}: ${id}`);
  assert.equal(parks.filter((p) => p.category === 'cn-scenic' && p.whs).length, Object.keys(WORLD_HERITAGE).length);
});

test('every national park has a boundary of the size its source should have, around its marker', () => {
  // the parks' published areas at the pilot stage, when the boundaries were drawn (Wuyi: Fujian side)
  const pilot = { 'cn-sanjiangyuan': 123100, 'cn-giant-panda': 27134, 'cn-tiger-leopard': 14612, 'cn-hainan-rainforest': 4403, 'cn-wuyishan': 1001 };
  assert.deepEqual(boundaries.features.map((f) => f.properties.id).sort(), Object.keys(pilot).sort());
  for (const f of boundaries.features) {
    const p = byId.get(f.properties.id);
    const share = areaKm2(f.geometry.coordinates) / pilot[p.id];
    assert.ok(share > 0.95 && share < 1.05, `${p.id}: boundary is ${share.toFixed(2)} of the expected area`);
    const pts = f.geometry.coordinates.flat(2);
    for (const [k, v] of [[0, p.lon], [1, p.lat]]) assert.ok(v > Math.min(...pts.map((c) => c[k])) && v < Math.max(...pts.map((c) => c[k])), `${p.id} marker is outside its boundary`);
  }
});

test('only the U.S. and Canadian national parks are shown at first', () => {
  const on = ['us', 'ca', 'cn'].flatMap((c) => read(`national-parks/data/${c}/parks.json`).meta.categories.filter((k) => k.on).map((k) => k.id));
  assert.deepEqual(on, ['park', 'ca-park']);
});
