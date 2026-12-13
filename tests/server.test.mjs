// Smoke test: the static server serves the app, data (gzipped) and vendored libraries.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const BASE = `http://localhost:${PORT}`;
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

test('serves index.html and every local asset it references', async () => {
  const res = await fetch(`${BASE}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /World Heritage Explorer/);
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 5);
  for (const ref of refs) {
    const r = await fetch(`${BASE}/${ref}`);
    assert.equal(r.status, 200, `${ref} → ${r.status}`);
  }
});

test('serves data gzipped', async () => {
  for (const f of ['sites.json', 'boundaries.json']) {
    const r = await fetch(`${BASE}/data/${f}`); // fetch sends accept-encoding: gzip and decodes
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-encoding'), 'gzip');
    const json = await r.json();
    assert.ok(json);
  }
});

test('404 and path traversal are handled', async () => {
  assert.equal((await fetch(`${BASE}/nope.txt`)).status, 404);
  assert.notEqual((await fetch(`${BASE}/..%2f..%2fpackage.json`)).status, 200);
});

test('app.js has no syntax errors', () => {
  const src = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Function(src));
});
