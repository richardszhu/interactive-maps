// Copies browser libraries from node_modules into public/vendor (committed, so the app runs without npm install).
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = join(ROOT, 'public', 'vendor');
const NM = join(ROOT, 'node_modules');
await mkdir(V, { recursive: true });
const files = [
  ['leaflet/dist/leaflet.js', 'leaflet/leaflet.js'],
  ['leaflet/dist/leaflet.css', 'leaflet/leaflet.css'],
  ['leaflet/dist/images', 'leaflet/images'],
  ['leaflet.markercluster/dist/leaflet.markercluster.js', 'markercluster/leaflet.markercluster.js'],
  ['leaflet.markercluster/dist/MarkerCluster.css', 'markercluster/MarkerCluster.css'],
];
for (const [from, to] of files) {
  await mkdir(dirname(join(V, to)), { recursive: true });
  await cp(join(NM, from), join(V, to), { recursive: true });
}
console.log('vendored into public/vendor');
