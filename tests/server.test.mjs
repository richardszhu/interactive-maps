// Smoke test: the static server serves the landing page, every map with its assets and data, and
// the vendored libraries.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://localhost:${PORT}`;
const MAPS = {
  'world-heritage': { title: /World Heritage Explorer/, data: ['sites.json', 'boundaries.json'] },
  'travel-advisories': { title: /Travel Advisory Map/, data: ['advisories.json', 'shapes.json'] },
  'national-parks': {
    title: /National Parks/,
    data: ['us/parks.json', 'us/boundaries.json', 'us/boundaries-other.json', 'ca/parks.json', 'ca/boundaries.json'],
  },
};
let server;

before(async () => {
  server = spawn(process.execPath, ['scripts/serve.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'pipe',
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('http://') && resolve());
    server.on('error', reject);
    setTimeout(() => reject(new Error('server did not start')), 5000);
  });
});
after(() => server?.kill());

/** Fetch a page and every local src/href it references, relative to the page. */
async function checkPage(path, title) {
  const res = await fetch(`${BASE}${path}`);
  assert.equal(res.status, 200, path);
  const html = await res.text();
  assert.match(html, title);
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    const url = new URL(ref, `${BASE}${path}`);
    const r = await fetch(url);
    assert.equal(r.status, 200, `${path} → ${ref} → ${r.status}`);
  }
  return refs;
}

test('landing page links to every map', async () => {
  const refs = await checkPage('/', /Interactive Maps/);
  for (const name of Object.keys(MAPS)) assert.ok(refs.includes(`${name}/`), `landing page does not link to ${name}/`);
});

for (const [name, { title, data }] of Object.entries(MAPS)) {
  test(`${name}: page and every local asset it references`, async () => {
    const refs = await checkPage(`/${name}/`, title);
    assert.ok(refs.some((r) => r.startsWith('../shared/')), 'uses the shared map kit');
    // the page must work under any base path (GitHub Pages serves it under /<repo>/)
    assert.ok(!refs.some((r) => r.startsWith('/')), 'absolute asset path');
  });

  test(`${name}: serves data gzipped`, async () => {
    for (const f of data) {
      const r = await fetch(`${BASE}/${name}/data/${f}`); // fetch sends accept-encoding: gzip and decodes
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-encoding'), 'gzip');
      assert.ok(await r.json());
    }
  });
}

test('the old Canada parks map redirects to the national parks map, keeping deep links', async () => {
  const html = await (await fetch(`${BASE}/canada-parks/`)).text();
  assert.match(html, /location\.replace\('\.\.\/national-parks\/' \+ location\.hash\)/);
  assert.match(html, /http-equiv="refresh" content="0; url=\.\.\/national-parks\/"/);
});

test('404 and path traversal are handled', async () => {
  assert.equal((await fetch(`${BASE}/nope.txt`)).status, 404);
  assert.notEqual((await fetch(`${BASE}/..%2f..%2fpackage.json`)).status, 200);
});

test('every app script parses as an ES module', () => {
  const dirs = ['shared', ...Object.keys(MAPS)];
  for (const dir of dirs) {
    for (const f of readdirSync(new URL(`../public/${dir}/`, import.meta.url)).filter((f) => f.endsWith('.js'))) {
      // package.json has "type": "module", so node --check parses .js files as modules
      execFileSync(process.execPath, ['--check', `public/${dir}/${f}`], { cwd: new URL('..', import.meta.url) });
    }
  }
});
