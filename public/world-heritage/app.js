/* World Heritage Explorer – interactive map of every UNESCO World Heritage property. */
import {
  $, esc, norm, highlight, createMap, inBounds, distanceKm, loadJSON, showLoadError,
  ResultList, initSidebar, hashRoute, chipGroup, savedFilters, restoreSelect,
} from '../shared/map-kit.js';

const COLORS = { Cultural: '#c2562b', Natural: '#2e8b57', Mixed: '#7b55b5' };
const TITLE = document.title;
const OFFICIAL_URL = (id) => `https://whc.unesco.org/en/list/${id}/`;
const BOUNDARY_NOTE = {
  unesco: 'Boundary: official core zone from the UNESCO World Heritage Online Map Platform.',
  wdpa: 'Boundary: World Heritage polygon from the World Database on Protected Areas (UNEP-WCMC/IUCN).',
  osm: 'Boundary: from OpenStreetMap (linked via Wikidata) – may differ from the inscribed area.',
  approx: 'No digitised boundary is available; the dotted circle shows the inscribed area (approximate extent only).',
  none: 'No digitised boundary is available for this property.',
};

// ------------------------------------------------------------------ state
const state = {
  sites: [],
  byId: new Map(),
  markers: new Map(), // id -> L.Marker
  partMarkers: new Map(), // id -> L.Marker[] for serial-site parts far from the main pin
  shapes: new Map(), // id -> L.Layer (polygon or approx circle)
  filtered: [],
  selectedId: null,
  filters: {
    q: '',
    cats: new Set(['Cultural', 'Natural', 'Mixed']),
    region: '',
    country: '',
    yearMin: 0,
    yearMax: 9999,
    danger: false,
    hasBoundary: false,
    transboundary: false,
    inView: false,
  },
  sort: 'name',
  yearBounds: [1978, 2025],
};

const el = {
  stats: $('#stats'),
  region: $('#region'),
  country: $('#country'),
  yearMin: $('#year-min'),
  yearMax: $('#year-max'),
  yearLabel: $('#year-label'),
  danger: $('#danger'),
  hasBoundary: $('#has-boundary'),
  transboundary: $('#transboundary'),
  inView: $('#in-view'),
  sort: $('#sort'),
  detail: $('#detail'),
  loading: $('#loading'),
  activeFilterCount: $('#active-filter-count'),
};

// ------------------------------------------------------------------ map
const { map, basemaps, shapeRenderer } = createMap('map', { darkBasemap: 'Dark streets' });

const boundaryLayer = L.layerGroup().addTo(map);
const approxLayer = L.layerGroup().addTo(map);
const componentLayer = L.layerGroup().addTo(map);
const tinyLayer = L.layerGroup().addTo(map); // halos for selected-site parts too small to see
const selectedLayer = L.layerGroup().addTo(map); // selected marker lives outside the cluster
const cluster = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: (z) => (z < 4 ? 60 : z < 7 ? 45 : 30),
  disableClusteringAtZoom: 10,
  spiderfyOnMaxZoom: true,
  chunkedLoading: true,
  iconCreateFunction: clusterIcon,
}).addTo(map);
// a cluster made of one site's parts selects that site (the default zoom still runs, then the fly-to wins)
cluster.on('clusterclick', (e) => {
  const sites = new Set(e.layer.getAllChildMarkers().map((m) => m.options.site));
  if (sites.size === 1) selectSite([...sites][0].id);
});

L.control
  .layers(basemaps, {
    'Site markers': cluster,
    'Boundaries': boundaryLayer,
    'Approximate extents': approxLayer,
  }, { position: 'topright', collapsed: true })
  .addTo(map);

function clusterIcon(c) {
  // a serial site can have several pins (its far-off parts) in one cluster: count each site once
  const sites = new Set(c.getAllChildMarkers().map((m) => m.options.site));
  const n = sites.size;
  if (n === 1) {
    // several pins of one serial site: draw them as one pin (the site's own if it is among them), not a "1" bubble
    const [site] = sites;
    const hasMain = c.getAllChildMarkers().some((m) => !m.options.part);
    const icon = hasMain ? pinIcon(site) : partIcon(site);
    icon.options.html = icon.options.html.replace('<div ', `<div title="${esc(site.name)}" `);
    return icon;
  }
  const counts = { Cultural: 0, Natural: 0, Mixed: 0 };
  for (const s of sites) counts[s.category]++;
  const a = (counts.Cultural / n) * 100;
  const b = a + (counts.Natural / n) * 100;
  const size = n < 10 ? 32 : n < 50 ? 38 : n < 200 ? 46 : 54;
  const inner = size - 10;
  const bg = `conic-gradient(${COLORS.Cultural} 0 ${a}%, ${COLORS.Natural} ${a}% ${b}%, ${COLORS.Mixed} ${b}% 100%)`;
  return L.divIcon({
    html: `<div class="wh-cluster" style="width:${size}px;height:${size}px;background:${bg}"><span style="width:${inner}px;height:${inner}px">${n}</span></div>`,
    className: '',
    iconSize: [size, size],
  });
}

/** A secondary part of a serial site: a small hollow ring, so one site's parts don't read as many sites. */
function partIcon(site) {
  return L.divIcon({
    html: `<div class="part-pin" style="--c:${COLORS[site.category]}"></div>`,
    className: '',
    iconSize: [13, 13],
    iconAnchor: [6.5, 6.5],
  });
}

function pinIcon(site, selected = false) {
  const cls = ['site-pin', site.category, site.danger ? 'danger' : '', selected ? 'selected' : '']
    .filter(Boolean)
    .join(' ');
  return L.divIcon({
    html: `<div class="${cls}" style="--c:${COLORS[site.category]}"></div>`,
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function tooltipHtml(s) {
  return `${esc(s.name)}<small>${esc(s.category)} · ${esc(s.states.join(', '))} · ${s.year ?? ''}</small>`;
}

function shapeStyle(site, highlight = false) {
  const c = COLORS[site.category];
  const base = {
    color: c,
    weight: highlight ? 3.5 : 1.6,
    opacity: highlight ? 1 : 0.85,
    fillColor: c,
    fillOpacity: highlight ? 0.32 : 0.16,
    dashArray: null,
  };
  if (site.boundary === 'osm') base.dashArray = '6 4';
  if (site._approx) {
    base.dashArray = '2 5';
    base.fillOpacity = highlight ? 0.18 : 0.06;
    base.weight = highlight ? 3 : 1.6;
  }
  return base;
}

// ------------------------------------------------------------------ data
async function load() {
  try {
    const { meta, sites } = await loadJSON('data/sites.json');
    initSites(sites, meta);
    el.loading.hidden = true;
    router.route();
    // boundaries are larger – load them after the markers are interactive
    initBoundaries(await loadJSON('data/boundaries.json'));
  } catch (err) {
    showLoadError(el.loading, err);
  }
}

function initSites(sites, meta) {
  state.sites = sites;
  for (const s of sites) {
    s._sortName = norm(s.name).trim();
    s._search = norm(`${s.name} ${s.states.join(' ')} ${s.region}`);
    s._regions = s.region.split(',').map((r) => r.trim()).filter(Boolean);
    state.byId.set(s.id, s);
  }

  // filter options
  const regions = [...new Set(sites.flatMap((s) => s._regions))].sort();
  el.region.append(...regions.map((r) => new Option(r, r)));
  const countryCounts = new Map();
  sites.forEach((s) => s.states.forEach((c) => countryCounts.set(c, (countryCounts.get(c) || 0) + 1)));
  const countries = [...countryCounts.keys()].sort((a, b) => a.localeCompare(b));
  el.country.append(...countries.map((c) => new Option(`${c} (${countryCounts.get(c)})`, c)));
  const years = sites.map((s) => s.year).filter(Boolean);
  state.yearBounds = [Math.min(...years), Math.max(...years)];
  for (const r of [el.yearMin, el.yearMax]) {
    r.min = state.yearBounds[0];
    r.max = state.yearBounds[1];
    r.step = 1;
  }
  restoreFilters();

  for (const cat of Object.keys(COLORS)) {
    const n = sites.filter((s) => s.category === cat).length;
    document.querySelector(`[data-count="${cat}"]`).textContent = n;
  }
  const nBound = sites.filter((s) => s.boundary).length;
  el.stats.textContent = `${sites.length.toLocaleString()} World Heritage sites · ${nBound} with mapped boundaries`;
  if (meta?.generated) $('#generated').textContent = ` · updated ${meta.generated.slice(0, 10)}`;

  // markers
  for (const s of sites) {
    const m = L.marker([s.lat, s.lon], { icon: pinIcon(s), site: s, riseOnHover: true, keyboard: false });
    m.bindTooltip(tooltipHtml(s), { className: 'site-tip', direction: 'top', offset: [0, -8] });
    m.on('click', () => selectSite(s.id));
    state.markers.set(s.id, m);
    const parts = farParts(s).map(([lat, lon, name]) => {
      const pm = L.marker([lat, lon], { icon: partIcon(s), site: s, part: true, riseOnHover: true, keyboard: false });
      pm.bindTooltip(`${esc(s.name)}<small>${name ? `${esc(name)} · ` : ''}one of ${s.components.length} parts</small>`, {
        className: 'site-tip', direction: 'top', offset: [0, -8],
      });
      pm.on('click', () => selectSite(s.id));
      return pm;
    });
    if (parts.length) state.partMarkers.set(s.id, parts);
  }

  // approximate extents for properties without a boundary: a circle with the inscribed area
  for (const s of sites) {
    if (s.boundary || !s.area || s.area < 500 || s.components.length > 1) continue;
    s._approx = true;
    const radius = Math.sqrt((s.area * 10000) / Math.PI); // ha -> m²
    const circle = L.circle([s.lat, s.lon], { radius, renderer: shapeRenderer, ...shapeStyle(s) });
    bindShape(circle, s);
    state.shapes.set(s.id, circle);
  }

  applyFilters();
  // don't open on an empty map when everything the saved filters show is elsewhere
  const start = map.getBounds();
  if (!state.filtered.some((s) => inBounds(start, s.lat, s.lon))) applyFilters({ fit: true });
}

/**
 * Every part of a serial site gets a pin of its own (e.g. the Amazonia Theaters in Belém
 * and Manaus), so each place with World Heritage shows on the map. Parts within
 * SAME_PLACE_KM of a pin already placed for the site are the same spot and are skipped.
 */
const SAME_PLACE_KM = 1;
function farParts(s) {
  const far = [];
  for (const c of s.components) {
    const at = { lat: c[0], lon: c[1] };
    const placed = [s, ...far.map(([lat, lon]) => ({ lat, lon }))];
    if (placed.every((p) => distanceKm(p, at) > SAME_PLACE_KM)) far.push(c);
  }
  return far;
}

/** All of a site's pins: the main one plus any far-off parts. */
const sitePins = (id) => [state.markers.get(id), ...(state.partMarkers.get(id) || [])];

function initBoundaries(geojson) {
  for (const f of geojson.features) {
    const s = state.byId.get(f.properties.id);
    if (!s) continue;
    const layer = L.geoJSON(f, { renderer: shapeRenderer, style: () => shapeStyle(s), interactive: true });
    bindShape(layer, s);
    state.shapes.set(s.id, layer);
  }
  applyFilters();
  // re-highlight current selection now that its shape exists
  if (state.selectedId) {
    highlightShape(state.selectedId, true);
    updateTinyHalos();
    const sel = state.byId.get(state.selectedId);
    if (sel.boundary) flyToSite(sel); // refit now that the real boundary is known
  }
}

function bindShape(layer, s) {
  layer.bindTooltip(tooltipHtml(s), { className: 'site-tip', sticky: true });
  layer.on('click', (e) => {
    L.DomEvent.stopPropagation(e);
    selectSite(s.id);
  });
  layer.on('mouseover', () => {
    if (state.selectedId !== s.id) layer.setStyle(shapeStyle(s, true));
  });
  layer.on('mouseout', () => {
    if (state.selectedId !== s.id) layer.setStyle(shapeStyle(s));
  });
}

// ------------------------------------------------------------------ filtering
function matches(s, f) {
  if (!f.cats.has(s.category)) return false;
  if (f.region && !s._regions.includes(f.region)) return false;
  if (f.country && !s.states.includes(f.country)) return false;
  if (s.year && (s.year < f.yearMin || s.year > f.yearMax)) return false;
  if (f.danger && !s.danger) return false;
  if (f.hasBoundary && !s.boundary) return false;
  if (f.transboundary && !s.transboundary) return false;
  if (f.q) {
    const terms = f.q.split(' ');
    if (!terms.every((t) => s._search.includes(t) || String(s.id) === t)) return false;
  }
  return true;
}

function applyFilters({ fit = false } = {}) {
  const f = state.filters;
  const visible = state.sites.filter((s) => matches(s, f));
  const visibleIds = new Set(visible.map((s) => s.id));

  // markers
  cluster.clearLayers();
  cluster.addLayers(visible.filter((s) => s.id !== state.selectedId).flatMap((s) => sitePins(s.id)));

  // shapes
  boundaryLayer.clearLayers();
  approxLayer.clearLayers();
  for (const [id, layer] of state.shapes) {
    if (!visibleIds.has(id) && id !== state.selectedId) continue;
    (state.byId.get(id)._approx ? approxLayer : boundaryLayer).addLayer(layer);
  }

  state.filtered = visible;
  updateFilterBadge();
  renderList();

  if (fit && visible.length && visible.length < state.sites.length) {
    // transboundary serial sites can stretch the view across continents – ignore them if possible
    const local = visible.filter((s) => !s.transboundary);
    const pts = (local.length ? local : visible).map((s) => [s.lat, s.lon]);
    const b = L.latLngBounds(pts);
    map.fitBounds(b.pad(0.15), { maxZoom: 8 });
  }
}

function updateFilterBadge() {
  const f = state.filters;
  let n = 0;
  if (f.region) n++;
  if (f.country) n++;
  if (f.yearMin > state.yearBounds[0] || f.yearMax < state.yearBounds[1]) n++;
  if (f.danger) n++;
  if (f.hasBoundary) n++;
  if (f.transboundary) n++;
  el.activeFilterCount.hidden = n === 0;
  el.activeFilterCount.textContent = n;
}

// ------------------------------------------------------------------ list
const SORTS = {
  name: (a, b) => a._sortName.localeCompare(b._sortName),
  'year-desc': (a, b) => (b.year || 0) - (a.year || 0) || a.name.localeCompare(b.name),
  'year-asc': (a, b) => (a.year || 0) - (b.year || 0) || a.name.localeCompare(b.name),
  'area-desc': (a, b) => (b.area || 0) - (a.area || 0),
  country: (a, b) => (a.states[0] || '').localeCompare(b.states[0] || '') || a.name.localeCompare(b.name),
};

const list = new ResultList({
  listEl: $('#results'),
  countEl: $('#result-count'),
  noun: ['site', 'sites'],
  parseId: Number,
  row(s, q) {
    const extra = state.sort === 'area-desc' && s.area ? ` · ${fmtArea(s.area)}` : '';
    return {
      color: COLORS[s.category],
      className: s.danger ? 'danger' : '',
      html: `<div class="r-name">${highlight(s.name, q)}</div><div class="r-meta">${highlight(s.states.join(', '), q)} · ${s.year ?? '—'}${extra}${s.danger ? ' · <span class="danger-text">in danger</span>' : ''}</div>`,
    };
  },
  onSelect: (id) => selectSite(id, { fly: true }),
  onHover(id, on) {
    if (id === state.selectedId) return;
    highlightShape(id, on, true);
    for (const m of sitePins(id)) m?._icon?.querySelector('.site-pin, .part-pin')?.classList.toggle('selected', on);
  },
});

function renderList() {
  let items = state.filtered;
  if (state.filters.inView) {
    const b = map.getBounds();
    items = items.filter((s) => inBounds(b, s.lat, s.lon));
  }
  list.set([...items].sort(SORTS[state.sort]), state.sites.length, state.filters.q);
}

// ------------------------------------------------------------------ selection / detail
function highlightShape(id, on, noFront = false) {
  const layer = state.shapes.get(id);
  const s = state.byId.get(id);
  if (!layer || !s) return;
  layer.setStyle(shapeStyle(s, on));
  if (on && !noFront && layer.bringToFront) layer.bringToFront();
}

function selectSite(id, { fly = true, updateHash = true } = {}) {
  const s = state.byId.get(id);
  if (!s) return;
  const prev = state.selectedId;
  if (prev && prev !== id) {
    highlightShape(prev, false);
    releaseMarker(prev);
  }
  state.selectedId = id;

  // make sure the selected site is visible even if filtered out
  const marker = state.markers.get(id);
  cluster.removeLayers(sitePins(id)); // its parts are drawn as component pins while selected
  selectedLayer.clearLayers();
  selectedLayer.addLayer(marker);
  marker.setIcon(pinIcon(s, true));
  const shape = state.shapes.get(id);
  if (shape) {
    const group = s._approx ? approxLayer : boundaryLayer;
    if (!group.hasLayer(shape)) group.addLayer(shape);
    highlightShape(id, true);
  }

  // component points
  componentLayer.clearLayers();
  for (const [lat, lon, name] of s.components) {
    L.marker([lat, lon], {
      icon: L.divIcon({ html: `<div class="comp-pin" style="--c:${COLORS[s.category]}"></div>`, className: '', iconSize: [13, 13], iconAnchor: [6.5, 6.5] }),
      keyboard: false,
    })
      .bindTooltip(`${esc(name || 'Component')}<small>part of ${esc(s.name)}</small>`, { className: 'site-tip', direction: 'top' })
      .addTo(componentLayer);
  }

  updateTinyHalos();

  renderDetail(s);
  list.setActive(id);

  if (fly) flyToSite(s);
  if (updateHash) router.push(id);
  document.title = `${s.name} – World Heritage Explorer`;
}

/** Put a previously selected marker back into the cluster (if it passes the filters). */
function releaseMarker(id) {
  const m = state.markers.get(id);
  const site = state.byId.get(id);
  if (!m) return;
  selectedLayer.removeLayer(m);
  m.setIcon(pinIcon(site));
  if (matches(site, state.filters)) cluster.addLayers(sitePins(id));
}

function flyToSite(s) {
  const shape = state.shapes.get(s.id);
  let bounds = null;
  if (shape?.getBounds) bounds = shape.getBounds();
  if (s.components.length > 1) {
    const cb = L.latLngBounds(s.components.map((c) => [c[0], c[1]]));
    bounds = bounds ? bounds.extend(cb) : cb;
  }
  if (bounds && bounds.isValid() && !(bounds.getNorthEast().equals(bounds.getSouthWest()))) {
    map.flyToBounds(bounds.pad(0.12), { maxZoom: 15, duration: 0.9 });
  } else {
    const z = Math.max(map.getZoom(), s.area > 100000 ? 7 : s.area > 5000 ? 10 : 13);
    map.flyTo([s.lat, s.lon], z, { duration: 0.9 });
  }
}

/**
 * Parts of the selected site's boundary that render smaller than a few pixels at the current
 * zoom (e.g. two small theatres 1,300 km apart) get a fixed-size halo so they stay visible.
 */
const TINY_PX = 10;
function updateTinyHalos() {
  tinyLayer.clearLayers();
  const s = state.byId.get(state.selectedId);
  const shape = s && state.shapes.get(s.id);
  if (!shape || s._approx || !shape.eachLayer) return;
  const c = COLORS[s.category];
  shape.eachLayer((poly) => {
    const latlngs = poly.getLatLngs?.();
    if (!latlngs) return;
    // a MultiPolygon layer holds several parts: [[ring, ...holes], ...]; a Polygon holds [ring, ...holes]
    const parts = Array.isArray(latlngs[0]?.[0]) ? latlngs : [latlngs];
    for (const part of parts) {
      const b = L.latLngBounds(part.flat(Infinity));
      if (!b.isValid()) continue;
      const ne = map.latLngToLayerPoint(b.getNorthEast());
      const sw = map.latLngToLayerPoint(b.getSouthWest());
      if (Math.max(Math.abs(ne.x - sw.x), Math.abs(ne.y - sw.y)) >= TINY_PX) continue;
      L.circleMarker(b.getCenter(), {
        radius: 11, color: c, weight: 2.5, opacity: 0.95, fillColor: c, fillOpacity: 0.35,
        interactive: false, pane: 'shapes',
      }).addTo(tinyLayer);
    }
  });
}
map.on('zoomend', updateTinyHalos);

function clearSelection({ updateHash = true } = {}) {
  const id = state.selectedId;
  if (id) {
    highlightShape(id, false);
    releaseMarker(id);
  }
  state.selectedId = null;
  componentLayer.clearLayers();
  tinyLayer.clearLayers();
  sidebar.showDetail(false);
  list.setActive(null);
  document.title = TITLE;
  if (updateHash) router.clear();
  // re-apply so a filtered-out selection disappears again
  if (id && !matches(state.byId.get(id), state.filters)) applyFilters();
}

function nearbySites(s, n = 6) {
  return state.sites
    .filter((a) => a.id !== s.id)
    .map((a) => [a, distanceKm(s, a)])
    .sort((x, y) => x[1] - y[1])
    .slice(0, n);
}

function renderDetail(s) {
  const boundaryKey = s.boundary || (s._approx ? 'approx' : 'none');
  const comps = s.components;
  const nearby = nearbySites(s);
  const img = s.image
    ? `<img class="d-hero" src="${esc(s.image)}" alt="${esc(s.name)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">`
    : '';
  el.detail.innerHTML = `
    ${img}
    <div class="d-body">
      <div class="d-tags">
        <span class="tag" style="--c:${COLORS[s.category]}">${s.category}</span>
        ${s.danger ? '<span class="tag danger">In danger</span>' : ''}
        ${s.transboundary ? '<span class="tag plain">Transboundary</span>' : ''}
        ${comps.length > 1 ? `<span class="tag plain">Serial · ${comps.length} parts</span>` : ''}
      </div>
      <h2>${esc(s.name)}</h2>
      <div class="d-states">${esc(s.states.join(', '))}${s.region ? ` · ${esc(s.region)}` : ''}</div>
      <dl class="d-facts">
        <div><dt>Inscribed</dt><dd>${s.year ?? '—'}</dd></div>
        <div><dt>Criteria</dt><dd>${esc(s.criteria || '—')}</dd></div>
        <div><dt>Area</dt><dd>${s.area ? fmtArea(s.area) : '—'}</dd></div>
      </dl>
      <div class="d-actions">
        <a class="btn primary" href="${OFFICIAL_URL(s.id)}" target="_blank" rel="noopener">Official UNESCO page ↗</a>
        <button class="btn" type="button" data-act="zoom">Zoom to site</button>
        <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}" target="_blank" rel="noopener">Google Maps ↗</a>
      </div>
      <p class="d-desc">${esc(s.desc || 'No description available.')}</p>
      <div class="d-note">${BOUNDARY_NOTE[boundaryKey]}${s.approxLocation ? ' Marker position is approximate.' : ''}</div>
      ${comps.length > 1 ? `
        <div class="d-components">
          <h3>Component parts (${comps.length})</h3>
          <ol>${comps.map((c, i) => `<li data-comp="${i}">${esc(c[2] || `Component ${i + 1}`)}</li>`).join('')}</ol>
        </div>` : ''}
      <div class="d-nearby">
        <h3>Nearby World Heritage sites</h3>
        <ul>${nearby.map(([a, km]) => `<li data-id="${a.id}" style="--c:${COLORS[a.category]}"><span class="dot"></span><b>${esc(a.name)}</b><em>${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km</em></li>`).join('')}</ul>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-top:14px">UNESCO reference no. ${s.id}</p>
    </div>`;
  sidebar.showDetail(true);
}

el.detail.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-act="zoom"]')) flyToSite(state.byId.get(state.selectedId));
  const comp = t.closest('[data-comp]');
  if (comp) {
    const c = state.byId.get(state.selectedId).components[Number(comp.dataset.comp)];
    map.flyTo([c[0], c[1]], Math.max(map.getZoom(), 14), { duration: 0.8 });
  }
  const near = t.closest('.d-nearby li[data-id]');
  if (near) selectSite(Number(near.dataset.id));
});

// ------------------------------------------------------------------ routing
const router = hashRoute('site', (value) => {
  const id = Number(value);
  if (value && state.byId.has(id)) selectSite(id, { updateHash: false });
  else if (state.selectedId) clearSelection({ updateHash: false });
});

// ------------------------------------------------------------------ controls
const sidebar = initSidebar({
  map,
  onSearch(q) {
    state.filters.q = q;
    if (sidebar.detailOpen) clearSelection();
    applyFilters();
  },
  onEnter: () => list.items.length && selectSite(list.items[0].id),
  onBack: () => clearSelection(),
  onEscape: () => state.selectedId && clearSelection(),
});

const resetCats = chipGroup('cat', (cats) => {
  state.filters.cats = cats;
  applyFilters();
});
el.region.addEventListener('change', () => {
  state.filters.region = el.region.value;
  applyFilters({ fit: true });
});
el.country.addEventListener('change', () => {
  state.filters.country = el.country.value;
  applyFilters({ fit: true });
});
function updateYearLabel() {
  el.yearLabel.textContent = `${state.filters.yearMin} – ${state.filters.yearMax}`;
}
let yearTimer;
for (const r of [el.yearMin, el.yearMax]) {
  r.addEventListener('input', () => {
    let lo = Number(el.yearMin.value);
    let hi = Number(el.yearMax.value);
    if (lo > hi) {
      if (r === el.yearMin) el.yearMin.value = lo = hi;
      else el.yearMax.value = hi = lo;
    }
    state.filters.yearMin = lo;
    state.filters.yearMax = hi;
    updateYearLabel();
    clearTimeout(yearTimer);
    yearTimer = setTimeout(() => applyFilters(), 80);
  });
}
for (const [input, key] of [[el.danger, 'danger'], [el.hasBoundary, 'hasBoundary'], [el.transboundary, 'transboundary']]) {
  input.addEventListener('change', () => {
    state.filters[key] = input.checked;
    applyFilters();
  });
}
el.inView.addEventListener('change', () => {
  state.filters.inView = el.inView.checked;
  renderList();
});
map.on('moveend', () => {
  if (state.filters.inView) renderList();
});
el.sort.addEventListener('change', () => {
  state.sort = el.sort.value;
  renderList();
});
$('#reset-filters').addEventListener('click', () => {
  Object.assign(state.filters, {
    q: '',
    cats: new Set(['Cultural', 'Natural', 'Mixed']),
    region: '',
    country: '',
    yearMin: state.yearBounds[0],
    yearMax: state.yearBounds[1],
    danger: false,
    hasBoundary: false,
    transboundary: false,
  });
  sidebar.clearSearch();
  resetCats();
  el.region.value = el.country.value = '';
  el.yearMin.value = state.yearBounds[0];
  el.yearMax.value = state.yearBounds[1];
  el.danger.checked = el.hasBoundary.checked = el.transboundary.checked = false;
  updateYearLabel();
  applyFilters();
});
$('#random').addEventListener('click', () => {
  const pool = state.filtered.length ? state.filtered : state.sites;
  selectSite(pool[Math.floor(Math.random() * pool.length)].id);
});

// ------------------------------------------------------------------ saved filters
// everything but the search text; the years only if they were narrowed, so new inscriptions still show
const store = savedFilters('heritage-filters');
function saveFilters() {
  const { cats, region, country, yearMin, yearMax, danger, hasBoundary, transboundary, inView } = state.filters;
  const [first, last] = state.yearBounds;
  store.save({
    off: Object.keys(COLORS).filter((c) => !cats.has(c)),
    region, country, danger, hasBoundary, transboundary, inView,
    yearMin: yearMin > first ? yearMin : null,
    yearMax: yearMax < last ? yearMax : null,
    sort: state.sort,
  });
}
/** Set the state and the controls to the saved filters, or to the defaults where there are none. */
function restoreFilters() {
  const f = state.filters;
  const saved = store.read();
  const [first, last] = state.yearBounds;
  const year = (y, fallback) => (Number.isInteger(y) && y >= first && y <= last ? y : fallback);
  f.cats = resetCats(Array.isArray(saved.off) ? saved.off : []);
  for (const key of ['region', 'country']) {
    el[key].value = '';
    f[key] = restoreSelect(el[key], saved[key]);
  }
  for (const key of ['danger', 'hasBoundary', 'transboundary', 'inView']) el[key].checked = f[key] = saved[key] === true;
  el.yearMin.value = f.yearMin = year(saved.yearMin, first);
  el.yearMax.value = f.yearMax = Math.max(f.yearMin, year(saved.yearMax, last));
  updateYearLabel();
  el.sort.value = state.sort;
  state.sort = restoreSelect(el.sort, saved.sort);
}
$('#list-view').addEventListener('change', saveFilters); // bubbles up after the control's own listener
$('#reset-filters').addEventListener('click', saveFilters);

// ------------------------------------------------------------------ utils
function fmtArea(ha) {
  if (ha >= 100) return `${Math.round(ha / 100).toLocaleString()} km²`;
  return `${ha < 10 ? ha.toFixed(1) : Math.round(ha)} ha`;
}

// expose for debugging / tests
window.WHE = { state, map, selectSite, clearSelection, applyFilters };

load();
