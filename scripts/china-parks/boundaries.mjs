// Boundaries of China's national parks. China publishes none and keeps its protected areas out of
// the WDPA, so they come from an open research dataset (Zenodo 18828928, CC BY 4.0), and
// OpenStreetMap for Giant Panda. They date from the parks' pilot stage; PARKS in build-data.mjs
// says how each differs from today's park.
//
// The Zenodo dataset doesn't have the parks as such, but strips along their edges, in an Albers projection:
//   *_1kmbufferin   the first kilometre inside a park. Filled in, it is the park and its enclaves.
//   the other bands the land around a park (and in its enclaves), out to the park's convex hull.
// So a park is its filled inner strip minus the bands around it. Giant Panda has no inner strip for its
// Qinling section, hence OpenStreetMap; where they overlap, the two agree.
//
// (OpenStreetMap's "Sanjiangyuan National Park", relation 13373980, is no use: its area and extent
// are the older nature reserve's.)
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import polygonClipping from 'polygon-clipping';
import { ROOT, UA, getCachedJSON, round } from '../lib/parks.mjs';

const CACHE = join(ROOT, 'scripts', '.cache', 'china-parks');
const ZENODO = 'https://zenodo.org/api/records/18828928/files/National%20Parks%20Boundary.rar/content';
const AROUND = /_(1kmbuffer(_clip)?|1to2kmbuffer|2to5kmbuffer|5to10k?m?buffer|up10kmbuffer)\.shp$/;

/** Download `url` into the cache (once) and unpack it. `tar` must read RAR (bsdtar: macOS, Windows). */
export async function unpack(name, url) {
  const dir = join(CACHE, name);
  try {
    await access(join(dir, '.done'));
  } catch {
    await mkdir(dir, { recursive: true });
    const res = await fetch(url, { headers: UA });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const file = join(CACHE, `${name}.rar`);
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    execFileSync('tar', ['-xf', file, '-C', dir]);
    await writeFile(join(dir, '.done'), '');
  }
  return dir;
}

/** The polygons of a shapefile, as rings of [x, y]. Outer rings are clockwise, holes are not. */
function shpPolygons(buf) {
  const polys = [];
  for (let o = 100; o < buf.length; ) {
    const len = buf.readInt32BE(o + 4) * 2;
    const r = buf.subarray(o + 8, o + 8 + len);
    o += 8 + len;
    if (r.readInt32LE(0) !== 5) continue;
    const nParts = r.readInt32LE(36);
    const nPts = r.readInt32LE(40);
    const at = 44 + 4 * nParts;
    const starts = Array.from({ length: nParts }, (_, i) => r.readInt32LE(44 + 4 * i)).concat(nPts);
    const rings = starts.slice(0, -1).map((s, i) => Array.from({ length: starts[i + 1] - s }, (_, k) => [r.readDoubleLE(at + 16 * (s + k)), r.readDoubleLE(at + 16 * (s + k) + 8)]));
    polys.push(rings);
  }
  return polys;
}

/** Shoelace area; negative for a clockwise ring. */
const signedArea = (ring) => ring.slice(1).reduce((a, [x, y], i) => a + ring[i][0] * y - x * ring[i][1], 0) / 2;

/** Douglas–Peucker, in the ring's own units. */
function simplify(ring, tol) {
  const keep = new Set([0, ring.length - 1]);
  // a closed ring starts and ends at one point: split it at the point farthest from there
  const far = ring.reduce((b, p, i) => (Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]) > Math.hypot(ring[b][0] - ring[0][0], ring[b][1] - ring[0][1]) ? i : b), 0);
  keep.add(far);
  const stack = [[0, far], [far, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [dx, dy] = [ring[b][0] - ring[a][0], ring[b][1] - ring[a][1]];
    const d = Math.hypot(dx, dy) || 1;
    let best = tol;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const e = Math.abs((ring[i][0] - ring[a][0]) * dy - (ring[i][1] - ring[a][1]) * dx) / d;
      if (e > best) [best, at] = [e, i];
    }
    if (at > 0) {
      keep.add(at);
      stack.push([a, at], [at, b]);
    }
  }
  return ring.filter((_, i) => keep.has(i));
}

/** Inverse Albers equal-area conic (WGS 84; parallels 25° and 47°, meridian 105°, origin 0°). */
const albersInverse = (() => {
  const e2 = 0.00669437999014;
  const e = Math.sqrt(e2);
  const R = 6378137;
  const rad = Math.PI / 180;
  const q = (s) => (1 - e2) * (s / (1 - e2 * s * s) - Math.log((1 - e * s) / (1 + e * s)) / (2 * e));
  const m = (p) => Math.cos(p) / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const [p1, p2] = [25 * rad, 47 * rad];
  const n = (m(p1) ** 2 - m(p2) ** 2) / (q(Math.sin(p2)) - q(Math.sin(p1)));
  const C = m(p1) ** 2 + n * q(Math.sin(p1));
  const rho0 = (R * Math.sqrt(C)) / n;
  return ([x, y]) => {
    const rho = Math.hypot(x, rho0 - y);
    const Q = (C - ((rho * n) / R) ** 2) / n;
    let p = Math.asin(Q / 2);
    for (let i = 0; i < 8; i++) {
      const s = Math.sin(p);
      p += ((1 - e2 * s * s) ** 2 / (2 * Math.cos(p))) * (Q / (1 - e2) - s / (1 - e2 * s * s) + Math.log((1 - e * s) / (1 + e * s)) / (2 * e));
    }
    return [round(105 + Math.atan2(x, rho0 - y) / n / rad, 4), round(p / rad, 4)];
  };
})();

/**
 * A park's outline from the Zenodo strips, as MultiPolygon coordinates.
 * @param {string[]} inner   prefixes of the park's inner strips, one per section
 * @param {string}   around  prefix of the bands around the whole park
 */
export async function parkOutline({ inner, around }) {
  const dir = await unpack('zenodo-18828928', ZENODO);
  const files = (await readdir(dir)).map((f) => [f, f.normalize('NFC')]);
  const read = async (test) => {
    const found = files.filter(([, name]) => test(name));
    if (!found.length) throw new Error(`no shapefile for ${around}`);
    const polys = (await Promise.all(found.map(([f]) => readFile(join(dir, f))))).flatMap(shpPolygons);
    // snap to the metre, so that neighbouring bands share their edges
    return polys.map((p) => p.map((r) => r.map(([x, y]) => [Math.round(x), Math.round(y)])));
  };
  const strips = await read((n) => inner.some((i) => n === `${i}_1kmbufferin.shp`));
  const bands = await read((n) => n.startsWith(`${around}_`) && AROUND.test(n));
  const filled = strips.flatMap((p) => p.filter((r) => signedArea(r) < 0).map((r) => [r]));
  const park = polygonClipping.difference(polygonClipping.union(...filled.map((p) => [p])), ...bands.map((p) => [p]));
  return park
    .filter((poly) => Math.abs(signedArea(poly[0])) > 3e6) // slivers
    .map((poly) => poly.filter((r, i) => !i || Math.abs(signedArea(r)) > 1e6).map((r) => simplify(r, 150)).filter((r) => r.length >= 4))
    .filter((poly) => poly.length)
    .map((poly) => poly.map((r) => r.map(albersInverse)));
}

/** The outline of an OpenStreetMap relation (ODbL), as MultiPolygon coordinates. */
export async function osmOutline(relation) {
  const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=R${relation}&format=jsonv2&polygon_geojson=1&polygon_threshold=0.002`;
  const d = await getCachedJSON(url, 30);
  const g = d[0].geojson;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map((p) => p.map((r) => r.map(([x, y]) => [round(x, 4), round(y, 4)])));
}
