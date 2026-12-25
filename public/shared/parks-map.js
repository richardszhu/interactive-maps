/*
 * parks-map – national parks of one or more countries on one map: boundaries, colour groups per
 * country (national parks, monuments, marine areas, …), details, filters and a checklist of the
 * parks you have visited. Each country's data is a folder built by its own script
 * (scripts/national-parks/build-data.mjs for the U.S., scripts/canada-parks/build-data.mjs for
 * Canada); the page lists the folders in cfg.countries.
 */
import {
  $, esc, highlight, norm, createMap, inBounds, distanceKm, loadJSON, showLoadError,
  ResultList, initSidebar, hashRoute, chipGroup,
} from './map-kit.js';

const VISITED = '#d9822b';
const IMAGE_URL = (file, w = 800) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${w}`;
const WIKI_URL = (p) => `https://en.wikipedia.org/wiki/${encodeURIComponent(p.wiki.replace(/ /g, '_'))}`;

/**
 * @param {object} cfg
 * @param {string} cfg.name            the map's name, for the page title ("National Parks")
 * @param {string[]} cfg.countries     data folders, one per country ("data/us/"); each holds parks.json
 *                                     and the boundary files its meta.files names
 * @param {string} cfg.storageKey      localStorage key of the visited checklist
 * @param {string[]} [cfg.oldStorageKeys] earlier checklists to fold into it (from retired maps)
 * @param {Array}  cfg.jumps           [[label, [[s, w], [n, e]]], …] quick-jump buttons; the first is the start view
 * @param {(state, visited) => string} cfg.stats  the line under the title
 *
 * Each country's meta gives its code, name, categories (ids unique across countries; `main` for
 * its national parks, `lazy` for those whose boundaries are in meta.files.other, loaded the first
 * time they are shown), visitorsLabel, officialLabel and boundarySource.
 */
export function parksMap(cfg) {
  const TITLE = document.title;
  const state = {
    countries: new Map(), // code -> meta (+ dir)
    parks: [],
    byId: new Map(),
    cats: new Map(), // id -> { label, color, on }
    markers: new Map(), // id -> L.Marker
    shapes: new Map(), // id -> { park?: L.GeoJSON, preserve?: L.GeoJSON }
    visited: loadVisited(),
    filtered: [],
    selectedId: null,
    filters: { q: '', cats: new Set(), visit: new Set(['todo', 'visited']), region: '', whs: false, biosphere: false, inView: false },
    sort: 'name',
    otherLoaded: new Set(), // country codes whose "other" boundaries were requested
  };

  const el = {
    stats: $('#stats'),
    catChips: $('#cat-chips'),
    region: $('#region'),
    whs: $('#whs'),
    biosphere: $('#biosphere'),
    inView: $('#in-view'),
    sort: $('#sort'),
    detail: $('#detail'),
    loading: $('#loading'),
    activeFilterCount: $('#active-filter-count'),
  };

  // ---------------------------------------------------------------- visited checklist (kept in this browser)
  function readList(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  }
  function loadVisited() {
    const visited = new Set(readList(cfg.storageKey));
    // fold in the checklists of maps this one replaced, once
    const old = (cfg.oldStorageKeys || []).filter((k) => localStorage.getItem(k) != null);
    if (old.length) {
      for (const k of old) readList(k).forEach((id) => visited.add(id));
      saveVisited(visited);
      old.forEach((k) => localStorage.removeItem(k));
    }
    return visited;
  }
  function saveVisited(visited) {
    try {
      localStorage.setItem(cfg.storageKey, JSON.stringify([...visited].sort()));
    } catch {}
  }

  function toggleVisited(id) {
    if (state.visited.has(id)) state.visited.delete(id);
    else state.visited.add(id);
    saveVisited(state.visited);
    refreshPark(id);
    updateCounts();
    applyFilters();
  }

  /** Redraw everything that shows whether a park was visited. */
  function refreshPark(id) {
    const p = state.byId.get(id);
    state.markers.get(id)?.setIcon(pinIcon(p, id === state.selectedId));
    state.markers.get(id)?.setTooltipContent(tooltipHtml(p));
    state.shapes.get(id)?.park?.setTooltipContent(tooltipHtml(p));
    restyleShapes(id);
    if (id === state.selectedId) renderDetail(p);
  }

  const isVisited = (p) => state.visited.has(p.id);
  const catColor = (p) => state.cats.get(p.category)?.color ?? '#666';
  const colorOf = (p) => (isVisited(p) ? VISITED : catColor(p));
  const isMain = (p) => !!state.cats.get(p.category)?.main; // national parks: bigger pins
  const countryOf = (p) => state.countries.get(p.country);

  // ---------------------------------------------------------------- map
  const { map, basemaps } = createMap('map', { basemap: cfg.basemap || 'Terrain', darkBasemap: 'Dark streets' });
  map.fitBounds(cfg.jumps[0][1]);

  const preserveLayer = L.layerGroup().addTo(map);
  const boundaryLayer = L.layerGroup().addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  L.control
    .layers(basemaps, { Markers: markerLayer, Boundaries: boundaryLayer, 'National preserves': preserveLayer }, { position: 'topright', collapsed: true })
    .addTo(map);

  if (cfg.jumps.length > 1) {
    const JumpControl = L.Control.extend({
      onAdd() {
        const div = L.DomUtil.create('div', 'jump-bar leaflet-bar');
        div.innerHTML = cfg.jumps.map(([name], i) => `<button type="button" data-jump="${i}">${esc(name)}</button>`).join('');
        L.DomEvent.disableClickPropagation(div);
        div.addEventListener('click', (e) => {
          const b = e.target.closest('[data-jump]');
          if (b) map.flyToBounds(cfg.jumps[b.dataset.jump][1], { duration: 0.9 });
        });
        return div;
      },
    });
    new JumpControl({ position: 'topleft' }).addTo(map);
  }

  function pinIcon(p, selected = false) {
    const cls = ['park-pin', isMain(p) ? '' : 'minor', isVisited(p) ? 'visited' : '', selected ? 'selected' : ''].filter(Boolean).join(' ');
    const size = isMain(p) ? 20 : 16;
    return L.divIcon({ html: `<div class="${cls}" style="--c:${colorOf(p)}"></div>`, className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
  }

  function tooltipHtml(p) {
    const v = p.visitors ? ` · ${fmtVisitors(p.visitors)} visitors` : '';
    return `${esc(p.name)}${isVisited(p) ? ' ✓' : ''}<small>${esc(p.type)} · ${esc(p.states.join(', '))}${v}</small>`;
  }

  function shapeStyle(p, kind, hi = false) {
    const c = colorOf(p);
    if (kind === 'preserve')
      return { color: c, weight: hi ? 2.5 : 1.2, opacity: hi ? 0.9 : 0.6, fillColor: c, fillOpacity: hi ? 0.12 : 0.05, dashArray: '5 4' };
    return { color: c, weight: hi ? 3.5 : 1.6, opacity: hi ? 1 : 0.85, fillColor: c, fillOpacity: hi ? 0.32 : 0.18, dashArray: null };
  }

  function restyleShapes(id, hi = id === state.selectedId) {
    const p = state.byId.get(id);
    const s = state.shapes.get(id);
    if (!s) return;
    for (const kind of ['park', 'preserve']) s[kind]?.setStyle(shapeStyle(p, kind, hi));
  }

  // ---------------------------------------------------------------- data
  async function load() {
    try {
      const data = await Promise.all(cfg.countries.map((dir) => loadJSON(`${dir}parks.json`).then((d) => ({ ...d, dir }))));
      initParks(data);
      el.loading.hidden = true;
      router.route();
      await Promise.all(data.map(({ meta, dir }) => loadJSON(`${dir}${meta.files.boundaries}`).then(addBoundaries)));
      loadOther();
    } catch (err) {
      showLoadError(el.loading, err);
    }
  }

  /** Load a country's second boundary file the first time one of its "lazy" categories is shown or selected. */
  function loadOther() {
    const sel = state.selectedId && state.byId.get(state.selectedId);
    for (const [code, meta] of state.countries) {
      if (!meta.files.other || state.otherLoaded.has(code)) continue;
      const wanted = meta.categories.some((c) => c.lazy && (state.filters.cats.has(c.id) || sel?.category === c.id));
      if (!wanted) continue;
      state.otherLoaded.add(code);
      loadJSON(`${meta.dir}${meta.files.other}`).then(addBoundaries, (err) => {
        console.error(err);
        state.otherLoaded.delete(code);
      });
    }
  }

  function initParks(data) {
    for (const { meta, parks, dir } of data) {
      state.countries.set(meta.code, { ...meta, dir });
      for (const c of meta.categories) state.cats.set(c.id, { ...c, country: meta.code });
      for (const p of parks) p.country = meta.code;
      // visitor rank within the country (the years differ between countries)
      parks.filter((p) => p.visitors).sort((a, b) => b.visitors - a.visitors).forEach((p, i) => (p._rank = i + 1));
      state.parks.push(...parks);
    }
    const parks = state.parks;
    // names shared by two parks ("Glacier" in Montana and in British Columbia) get their state in short lists
    const names = new Map();
    parks.forEach((p) => names.set(p.name, (names.get(p.name) || 0) + 1));
    parks.forEach((p) => (p._label = names.get(p.name) > 1 ? `${p.name} (${p.states[0]})` : p.name));
    state.filters.cats = new Set([...state.cats.values()].filter((c) => c.on).map((c) => c.id));
    for (const p of parks) {
      p._sortName = norm(p.name).trim();
      p._search = norm(`${p.name} ${p.fullName} ${p.type} ${p.states.join(' ')} ${p.region || ''} ${countryOf(p).country} ${p.id}`);
      state.byId.set(p.id, p);
      const m = L.marker([p.lat, p.lon], { icon: pinIcon(p), riseOnHover: true, keyboard: false, zIndexOffset: isMain(p) ? 1000 : 0 });
      m.bindTooltip(tooltipHtml(p), { className: 'site-tip', direction: 'top', offset: [0, -9] });
      m.on('click', () => selectPark(p.id));
      state.markers.set(p.id, m);
    }

    // category chips, a group per country; the country's name toggles its whole group
    const many = state.countries.size > 1;
    el.catChips.innerHTML = [...state.countries.values()]
      .map((meta) => `<div class="cat-group" role="group" aria-label="${esc(meta.country)}">`
        + (many ? `<button type="button" class="cat-country" data-country="${meta.code}" title="Show or hide all of ${esc(meta.country)}">${esc(meta.country)}</button>` : '')
        + meta.categories
          .map((c) => `<label class="chip" style="--c:${c.color}"><input type="checkbox" name="cat" value="${c.id}"${c.on ? ' checked' : ''}><span class="dot"></span>${esc(c.label)} <em>${meta.counts[c.id]}</em></label>`)
          .join('')
        + '</div>')
      .join('');
    const readCats = () => new Set([...el.catChips.querySelectorAll('input[name="cat"]:checked')].map((c) => c.value));
    const catsChanged = () => {
      state.filters.cats = readCats();
      loadOther();
      applyFilters();
    };
    el.catChips.addEventListener('change', catsChanged);
    el.catChips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-country]');
      if (!b) return;
      const inputs = [...b.parentElement.querySelectorAll('input[name="cat"]')];
      const on = !inputs.every((c) => c.checked); // show all of it, or hide it if all is on already
      inputs.forEach((c) => (c.checked = on));
      catsChanged();
    });

    // the region list, grouped by country
    for (const meta of state.countries.values()) {
      const counts = new Map();
      parks.filter((p) => p.country === meta.code).forEach((p) => p.states.forEach((s) => counts.set(s, (counts.get(s) || 0) + 1)));
      const group = many ? Object.assign(document.createElement('optgroup'), { label: meta.country }) : el.region;
      group.append(...[...counts.keys()].filter((s) => s !== '—').sort().map((s) => new Option(`${s} (${counts.get(s)})`, s)));
      if (many) el.region.append(group);
    }
    const generated = [...state.countries.values()].map((m) => m.generated).sort()[0];
    if (generated) $('#generated').textContent = ` · updated ${generated.slice(0, 10)}`;
    updateCounts();
    applyFilters();
  }

  function addBoundaries(geojson) {
    for (const f of geojson.features) {
      const p = state.byId.get(f.properties.id);
      if (!p) continue;
      const kind = f.properties.kind;
      const layer = L.geoJSON(f, { style: () => shapeStyle(p, kind) });
      layer.bindTooltip(kind === 'park' ? tooltipHtml(p) : `${esc(p.preserve)}<small>next to ${esc(p.fullName)}</small>`, { className: 'site-tip', sticky: true });
      layer.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        selectPark(p.id);
      });
      layer.on('mouseover', () => p.id !== state.selectedId && restyleShapes(p.id, true));
      layer.on('mouseout', () => p.id !== state.selectedId && restyleShapes(p.id, false));
      const entry = state.shapes.get(p.id) || {};
      entry[kind] = layer;
      state.shapes.set(p.id, entry);
    }
    applyFilters();
    const sel = state.selectedId && state.byId.get(state.selectedId);
    if (sel && geojson.features.some((f) => f.properties.id === sel.id)) {
      restyleShapes(sel.id, true);
      flyToPark(sel); // refit now that the boundary is known
    }
  }

  function updateCounts() {
    const v = state.parks.filter(isVisited).length;
    $('[data-count="visited"]').textContent = v;
    $('[data-count="todo"]').textContent = state.parks.length - v;
    el.stats.textContent = cfg.stats(state, state.parks.filter(isVisited));
  }

  // ---------------------------------------------------------------- filtering
  function matches(p, f) {
    if (!f.cats.has(p.category)) return false;
    if (!f.visit.has(isVisited(p) ? 'visited' : 'todo')) return false;
    if (f.region && !p.states.includes(f.region)) return false;
    if (f.whs && !p.whs) return false;
    if (f.biosphere && !p.biosphere) return false;
    if (f.q && !f.q.split(' ').every((t) => p._search.includes(t))) return false;
    return true;
  }

  function applyFilters({ fit = false } = {}) {
    const f = state.filters;
    const visible = state.parks.filter((p) => matches(p, f));
    const show = new Set(visible.map((p) => p.id));
    if (state.selectedId) show.add(state.selectedId); // the selected park stays on the map

    markerLayer.clearLayers();
    boundaryLayer.clearLayers();
    preserveLayer.clearLayers();
    for (const id of show) {
      markerLayer.addLayer(state.markers.get(id));
      const s = state.shapes.get(id);
      if (s?.park) boundaryLayer.addLayer(s.park);
      if (s?.preserve) preserveLayer.addLayer(s.preserve);
    }
    // national parks on top of the large recreation areas and preserves around them
    for (const p of visible) if (isMain(p)) state.shapes.get(p.id)?.park?.bringToFront();
    if (state.selectedId) state.shapes.get(state.selectedId)?.park?.bringToFront();

    state.filtered = visible;
    updateFilterBadge();
    renderList();

    if (fit && visible.length && visible.length < state.parks.length) {
      map.fitBounds(L.latLngBounds(visible.map((p) => [p.lat, p.lon])).pad(0.2), { maxZoom: 8 });
    }
  }

  function updateFilterBadge() {
    const f = state.filters;
    const n = [f.region, f.whs, f.biosphere].filter(Boolean).length;
    el.activeFilterCount.hidden = n === 0;
    el.activeFilterCount.textContent = n;
  }

  // ---------------------------------------------------------------- list
  const byName = (a, b) => a._sortName.localeCompare(b._sortName);
  /** Missing values sort last, whichever the direction. */
  const by = (key, dir) => (a, b) => {
    const x = a[key];
    const y = b[key];
    if (x == null || y == null) return (x == null) - (y == null) || byName(a, b);
    return (x < y ? -1 : x > y ? 1 : 0) * dir || byName(a, b);
  };
  const SORTS = {
    name: byName,
    'visitors-desc': by('visitors', -1),
    'visitors-asc': by('visitors', 1),
    'area-desc': by('areaKm2', -1),
    oldest: by('established', 1),
    newest: by('established', -1),
    state: (a, b) => a.states[0].localeCompare(b.states[0]) || byName(a, b),
  };

  function rowExtra(p) {
    if (state.sort.startsWith('visitors')) return p.visitors ? `${fmtVisitors(p.visitors)} visitors` : '';
    if (state.sort === 'area-desc') return p.areaKm2 ? fmtArea(p.areaKm2) : '';
    return p.established ? `est. ${p.established.slice(0, 4)}` : '';
  }

  const list = new ResultList({
    listEl: $('#results'),
    countEl: $('#result-count'),
    noun: cfg.noun || ['park', 'parks'],
    row(p, q) {
      const v = isVisited(p);
      const extra = rowExtra(p);
      const type = isMain(p) && !/reserve/i.test(p.type) ? '' : `${esc(p.type)} · `;
      return {
        color: colorOf(p),
        html: `<button type="button" class="r-visit${v ? ' on' : ''}" data-visit="${p.id}" title="${v ? 'Visited – click to undo' : 'Mark as visited'}" aria-label="${v ? 'Unmark' : 'Mark'} ${esc(p.name)} as visited" aria-pressed="${v}">✓</button>`
          + `<div class="r-name">${highlight(p.name, q)}</div><div class="r-meta">${type}${highlight(p.states.join(', '), q)}${extra ? ` · ${extra}` : ''}</div>`,
      };
    },
    onSelect: (id) => selectPark(id),
    onHover(id, on) {
      if (id === state.selectedId) return;
      restyleShapes(id, on);
      state.markers.get(id)?._icon?.querySelector('.park-pin')?.classList.toggle('selected', on);
    },
  });
  // the ✓ button in a row ticks the park off without opening it
  $('#results').addEventListener('click', (e) => {
    const b = e.target.closest('[data-visit]');
    if (!b) return;
    e.stopPropagation();
    toggleVisited(b.dataset.visit);
  }, true);

  function renderList() {
    let items = state.filtered;
    if (state.filters.inView) {
      const b = map.getBounds();
      items = items.filter((p) => inBounds(b, p.lat, p.lon));
    }
    list.set([...items].sort(SORTS[state.sort]), state.parks.length, state.filters.q);
  }

  // ---------------------------------------------------------------- selection / detail
  function selectPark(id, { fly = true, updateHash = true } = {}) {
    const p = state.byId.get(id);
    if (!p) return;
    const prev = state.selectedId;
    state.selectedId = id;
    if (prev && prev !== id) {
      restyleShapes(prev, false);
      state.markers.get(prev).setIcon(pinIcon(state.byId.get(prev)));
    }
    loadOther();
    if (prev !== id) applyFilters(); // keeps the park on the map even if the filters hide it
    state.markers.get(id).setIcon(pinIcon(p, true));
    restyleShapes(id, true);
    state.shapes.get(id)?.park?.bringToFront();

    renderDetail(p);
    list.setActive(id);
    if (fly) flyToPark(p);
    if (updateHash) router.push(id);
    document.title = `${p.fullName} – ${cfg.name}`;
  }

  function flyToPark(p) {
    const b = state.shapes.get(p.id)?.park?.getBounds();
    if (b?.isValid()) map.flyToBounds(b.pad(0.1), { maxZoom: 14, duration: 0.9 });
    else map.flyTo([p.lat, p.lon], Math.max(map.getZoom(), 10), { duration: 0.9 });
  }

  function clearSelection({ updateHash = true } = {}) {
    const id = state.selectedId;
    state.selectedId = null;
    if (id) {
      restyleShapes(id, false);
      state.markers.get(id).setIcon(pinIcon(state.byId.get(id)));
    }
    sidebar.showDetail(false);
    list.setActive(null);
    document.title = TITLE;
    if (updateHash) router.clear();
    if (id) applyFilters(); // a filtered-out park disappears again
  }

  /** The nearest parks of the categories on show (or of the park's own category). */
  function nearbyParks(p, n = 5) {
    const cats = state.filters.cats.size ? state.filters.cats : new Set([p.category]);
    return state.parks
      .filter((a) => a.id !== p.id && (cats.has(a.category) || a.category === p.category))
      .map((a) => [a, distanceKm(p, a)])
      .sort((x, y) => x[1] - y[1])
      .slice(0, n);
  }

  function renderDetail(p) {
    const v = isVisited(p);
    const img = p.image
      ? `<img class="d-hero" src="${IMAGE_URL(p.image)}" alt="${esc(p.fullName)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">`
      : '';
    const meta = countryOf(p);
    const rank = p._rank ? ` <small title="among ${esc(meta.country)}'s parks">#${p._rank}</small>` : '';
    el.detail.innerHTML = `
      ${img}
      <div class="d-body">
        <div class="d-tags">
          <span class="tag" style="--c:${catColor(p)}">${esc(p.type)}</span>
          ${p.whs ? '<span class="tag plain">World Heritage Site</span>' : ''}
          ${p.biosphere ? '<span class="tag plain">Biosphere Reserve</span>' : ''}
          ${p.preserve ? '<span class="tag plain">With national preserve</span>' : ''}
        </div>
        <h2>${esc(p.fullName)}</h2>
        <div class="d-states">${esc(p.states.join(', '))}${state.countries.size > 1 ? `, ${esc(meta.country)}` : ''}${p.region ? ` · ${esc(p.region)}` : ''}</div>
        <dl class="d-facts">
          <div><dt>Established</dt><dd>${p.established ? fmtDate(p.established) : '—'}</dd></div>
          <div><dt>Area</dt><dd>${p.areaKm2 ? fmtArea(p.areaKm2) : '—'}</dd></div>
          <div><dt>${esc(meta.visitorsLabel)}</dt><dd>${p.visitors ? `${fmtVisitors(p.visitors)}${rank}` : '—'}</dd></div>
        </dl>
        <button type="button" class="visit-btn${v ? ' on' : ''}" data-act="visit" aria-pressed="${v}">
          <span class="box">✓</span>${v ? 'Visited' : 'Mark as visited'}
        </button>
        <div class="d-actions">
          <a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(meta.officialLabel)} ↗</a>
          ${p.wiki ? `<a class="btn" href="${WIKI_URL(p)}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ''}
          <button class="btn" type="button" data-act="zoom">Zoom to park</button>
          <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.fullName)}" target="_blank" rel="noopener">Google Maps ↗</a>
        </div>
        <p class="d-desc">${esc(p.desc || 'No description available.')}</p>
        <div class="d-note">
          Boundary: ${esc(meta.boundarySource)}.${p.preserve ? ` The dashed area is ${esc(p.preserve)}, which adjoins the park (hunting is allowed there, and it is not counted in the park's area).` : ''}
          Description: Wikipedia.
        </div>
        <div class="d-nearby">
          <h3>Nearest</h3>
          <ul>${nearbyParks(p).map(([a, km]) => `<li data-id="${a.id}" style="--c:${colorOf(a)}"><span class="dot"></span><b>${esc(a._label)}</b><em>${fmtKm(km)}</em></li>`).join('')}</ul>
        </div>
      </div>`;
    sidebar.showDetail(true);
  }

  el.detail.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-act="zoom"]')) flyToPark(state.byId.get(state.selectedId));
    if (t.closest('[data-act="visit"]')) toggleVisited(state.selectedId);
    const near = t.closest('.d-nearby li[data-id]');
    if (near) selectPark(near.dataset.id);
  });

  // ---------------------------------------------------------------- routing
  const router = hashRoute('park', (value) => {
    if (value && state.byId.has(value)) selectPark(value, { updateHash: false });
    else if (state.selectedId) clearSelection({ updateHash: false });
  });

  // ---------------------------------------------------------------- controls
  const sidebar = initSidebar({
    map,
    onSearch(q) {
      state.filters.q = q;
      if (sidebar.detailOpen) clearSelection();
      applyFilters();
    },
    onEnter: () => list.items.length && selectPark(list.items[0].id),
    onBack: () => clearSelection(),
    onEscape: () => state.selectedId && clearSelection(),
  });

  const resetVisit = chipGroup('visit', (visit) => {
    state.filters.visit = visit;
    applyFilters();
  });
  el.region.addEventListener('change', () => {
    state.filters.region = el.region.value;
    applyFilters({ fit: true });
  });
  for (const [input, key] of [[el.whs, 'whs'], [el.biosphere, 'biosphere']]) {
    input.addEventListener('change', () => {
      state.filters[key] = input.checked;
      applyFilters();
    });
  }
  el.inView.addEventListener('change', () => {
    state.filters.inView = el.inView.checked;
    renderList();
  });
  map.on('moveend', () => state.filters.inView && renderList());
  el.sort.addEventListener('change', () => {
    state.sort = el.sort.value;
    renderList();
  });
  $('#reset-filters').addEventListener('click', () => {
    Object.assign(state.filters, { q: '', region: '', whs: false, biosphere: false });
    state.filters.visit = resetVisit();
    // back to the categories on show at first
    document.querySelectorAll('input[name="cat"]').forEach((c) => (c.checked = !!state.cats.get(c.value)?.on));
    state.filters.cats = new Set([...state.cats.values()].filter((c) => c.on).map((c) => c.id));
    sidebar.clearSearch();
    el.region.value = '';
    el.whs.checked = el.biosphere.checked = false;
    applyFilters();
  });
  $('#random').addEventListener('click', () => {
    const pool = state.filtered.length ? state.filtered : state.parks;
    selectPark(pool[Math.floor(Math.random() * pool.length)].id);
  });
  // the visited checklist can change in another tab
  window.addEventListener('storage', (e) => {
    if (e.key !== cfg.storageKey) return;
    state.visited = loadVisited();
    for (const p of state.parks) refreshPark(p.id);
    updateCounts();
    applyFilters();
  });

  // expose for debugging / tests
  window.PARKS = { state, map, selectPark, clearSelection, applyFilters };
  load();
}

// ------------------------------------------------------------------ formatting
const fmtKm = (km) => `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`;
function fmtArea(km2) {
  const f = (n) => (n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString());
  if (km2 < 1) {
    const ha = km2 * 100;
    return `${ha < 10 ? ha.toFixed(1) : Math.round(ha)} ha <small>${f(ha * 2.4710538)} acres</small>`;
  }
  return `${f(km2)} km² <small>${f(km2 / 2.589988)} mi²</small>`;
}
function fmtVisitors(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}
/** "1872-03-01" → "Mar 1, 1872"; a bare year stays as it is. */
function fmtDate(iso) {
  if (/^\d{4}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
