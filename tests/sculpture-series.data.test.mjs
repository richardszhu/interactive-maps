// Integrity checks for the sculpture series data (run after `npm run build-data:sculptures`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORKS } from '../scripts/sculpture-series/works.mjs';

const { meta, series, works } = JSON.parse(readFileSync(new URL('../public/sculpture-series/data/works.json', import.meta.url)));
const byId = new Map(works.map((w) => [w.id, w]));

test('the built file matches the hand-kept list', () => {
  assert.equal(works.length, WORKS.length, 'works.json is out of date: run npm run build-data:sculptures');
  assert.equal(meta.total, works.length);
  assert.equal(byId.size, works.length, 'duplicate ids');
  for (const s of series) assert.equal(s.count, works.filter((w) => w.series === s.id).length);
});

test('every work has the fields the app relies on', () => {
  const ids = new Set(series.map((s) => s.id));
  for (const w of works) {
    assert.match(w.id, /^[a-z0-9-]+$/);
    assert.ok(ids.has(w.series), `${w.id}: unknown series`);
    assert.ok(meta.statuses.includes(w.status), `${w.id}: unknown status`);
    assert.ok(w.title && w.place && w.city && w.country && w.note, `${w.id}: missing text`);
    assert.ok(Math.abs(w.lat) <= 90 && Math.abs(w.lon) <= 180, `${w.id}: bad coordinates`);
    assert.ok(w.sources.length && w.sources.every((u) => /^https?:\/\//.test(u)), `${w.id}: needs sources`);
  }
});

test('known casts are where they should be', () => {
  const near = (id, lat, lon) => {
    const w = byId.get(id);
    assert.ok(w, `${id} missing`);
    assert.ok(Math.abs(w.lat - lat) < 0.01 && Math.abs(w.lon - lon) < 0.01, `${id} is at ${w.lat},${w.lon}`);
  };
  near('vatican', 41.906, 12.455);
  near('un-new-york', 40.751, -73.968);
  near('berkeley', 37.871, -122.265);
  near('maman-bilbao', 43.269, -2.934);
  // Maman: the steel original and the edition of six bronzes
  assert.equal(works.filter((w) => w.series === 'maman').length, 7);
  assert.equal(byId.get('vatican').status, 'on-view');
  // Rodin: 12 Burghers of Calais (the legal maximum), an edition of 8 Gates of Hell (7 that can be seen)
  assert.equal(works.filter((w) => w.series === 'burghers').length, 12);
  assert.ok(works.filter((w) => w.series === 'gates').length <= 8);
  assert.ok(works.filter((w) => w.series === 'thinker').length >= 20);
  near('burghers-calais', 50.952, 1.853);
  near('thinker-paris-biron', 48.856, 2.316);
});
