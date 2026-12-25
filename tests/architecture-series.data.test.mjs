import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { meta, series, works } = JSON.parse(readFileSync(new URL('../public/architecture-series/data/works.json', import.meta.url)));
const byId = new Map(works.map((w) => [w.id, w]));
const count = (id) => works.filter((w) => w.series === id).length;

test('architecture series data is complete and consistent', () => {
  assert.equal(meta.total, works.length);
  assert.equal(new Set(works.map((w) => w.id)).size, works.length, 'ids are unique');
  const ids = new Set(series.map((s) => s.id));
  for (const w of works) {
    assert.ok(ids.has(w.series), `${w.id}: series`);
    assert.ok(meta.statuses.includes(w.status), `${w.id}: status`);
    assert.ok(w.title && w.city && w.country, `${w.id}: names`);
    assert.ok(Math.abs(w.lat) <= 90 && Math.abs(w.lon) <= 180, `${w.id}: coordinates`);
    assert.ok(w.sources?.length, `${w.id}: sources`);
  }
  for (const s of series) assert.equal(s.count, count(s.id), `${s.id}: count`);
});

test('the closed sets have their known sizes', () => {
  assert.equal(count('unites'), 5);
  assert.equal(count('stave-churches'), 28);
  assert.equal(count('seven-sisters'), 12);
  assert.ok(count('supertall') >= 90, 'about a hundred buildings of 350 m or more');
  assert.ok(count('amphitheatres') >= 200 && count('theatres') >= 200 && count('pyramids') >= 40, 'the ancient lists parsed');
});

test('well-known buildings are where they should be', () => {
  const near = (id, lat, lon) => {
    const w = byId.get(id);
    assert.ok(w, `${id} exists`);
    assert.ok(Math.abs(w.lat - lat) < 0.02 && Math.abs(w.lon - lon) < 0.02, `${id} at ${w.lat},${w.lon}`);
  };
  near('amphitheatres-colosseum', 41.890, 12.492);
  near('pyramids-the-great-pyramid-of-giza', 29.979, 31.134);
  near('supertall-burj-khalifa', 25.197, 55.274);
  near('gehry-guggenheim-museum-bilbao', 43.269, -2.934);
  assert.equal(byId.get('tallest-old-st-paul-s-cathedral').status, 'demolished');
});
