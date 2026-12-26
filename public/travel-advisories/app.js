/* Travel Advisory Map – U.S. State Department Travel Advisory levels on a world map. */
import {
  $, esc, norm, highlight, matchesQuery, createMap, inBounds, loadJSON, showLoadError,
  ResultList, initSidebar, hashRoute, chipGroup, savedFilters, restoreSelect, isDark, onThemeChange,
} from '../shared/map-kit.js';

const css = getComputedStyle(document.documentElement);
const COLORS = Object.fromEntries([1, 2, 3, 4].map((l) => [l, css.getPropertyValue(`--l${l}`).trim()]));
// country borders and the no-advisory fill, per theme
const EDGE = { light: { border: '#fff', outline: '#1d2433', none: css.getPropertyValue('--none').trim() }, dark: { border: '#1a1f28', outline: '#e4e8ef', none: '#3b424e' } };
const edge = () => EDGE[isDark() ? 'dark' : 'light'];
const TITLE = document.title;
const ALL_LEVELS = () => new Set(['1', '2', '3', '4']);
const LEVEL_TEXT = { 1: 'Exercise Normal Precautions', 2: 'Exercise Increased Caution', 3: 'Reconsider Travel', 4: 'Do Not Travel' };

// ------------------------------------------------------------------ state
const state = {
  advisories: [],
  byId: new Map(),
  layers: new Map(), // id -> [L.GeoJSON, …] (a few advisories cover several Natural Earth units; some are drawn by state)
  dots: new Map(), // id -> L.Marker, for places too small to click at world zoom
  filtered: [],
  visibleIds: new Set(),
  selectedId: null,
  selectedArea: null, // name of the area (state, province, …) picked on the map or in the detail panel
  filters: { q: '', levels: ALL_LEVELS(), risk: '', region: '', updated: '', inView: false },
  sort: 'level-desc',
};

const el = {
  stats: $('#stats'),
  risk: $('#risk'),
  region: $('#region'),
  updated: $('#updated'),
  inView: $('#in-view'),
  sort: $('#sort'),
  detail: $('#detail'),
  loading: $('#loading'),
  activeFilterCount: $('#active-filter-count'),
};

// ------------------------------------------------------------------ map
const { map, basemaps, overlays, shapeRenderer } = createMap('map', { center: [25, 10], zoom: 2, basemap: 'Light', labels: true });
const shapeLayer = L.layerGroup().addTo(map);
const dotLayer = L.layerGroup().addTo(map);
L.control.layers(basemaps, { ...overlays, 'Small-country markers': dotLayer }, { position: 'topright', collapsed: true }).addTo(map);
onThemeChange(() => shapeLayer.eachLayer((layer) => layer.resetStyle()));
const DOT_MAX_ZOOM = 6;
map.on('zoomend', () => {
  const show = map.getZoom() < DOT_MAX_ZOOM;
  map.getPane('markerPane').style.display = show ? '' : 'none';
});

/**
 * `area` is set for a state / province drawn on top of its country with a level of its own. An area
 * the level covers only part of is drawn fainter, with a dashed outline in its level's colour.
 */
function shapeStyle(a, { hover = false } = {}, area = null) {
  const { border, outline, none } = edge();
  if (!a) return { color: border, weight: 0.6, fillColor: none, fillOpacity: 0.45, opacity: 1 };
  const selected = a.id === state.selectedId;
  const areaSelected = selected && area && area.name === state.selectedArea;
  const visible = state.visibleIds.has(a.id) && (!area || state.filters.levels.has(String(area.level)));
  // a selected country keeps thin borders between its areas; only the picked area gets the thick one
  const weight = areaSelected ? 2.5 : hover ? 1.8 : selected ? (area ? 1 : 2.5) : area?.partial ? 1.2 : 0.6;
  const opacity = visible || selected ? (areaSelected ? 0.9 : selected ? 0.85 : hover ? 0.8 : 0.62) : 0.1;
  return {
    color: selected || hover ? outline : area?.partial ? COLORS[area.level] : border,
    weight,
    opacity: 1,
    dashArray: area?.partial ? '5 4' : null,
    fillColor: COLORS[area ? area.level : a.level],
    fillOpacity: area?.partial ? opacity * 0.55 : opacity,
  };
}

function tooltipHtml(a, name, area = null) {
  if (area) {
    return `<span style="--c:${COLORS[area.level]}"><b>${area.level}</b></span>${area.partial ? 'Parts of ' : ''}${esc(area.name)}, ${esc(a.name)}<small>Level ${area.level}: ${esc(area.levelText)}${area.note ? ` · ${esc(area.note)}` : ''}<br>${esc(a.name)} overall: Level ${a.level}</small>`;
  }
  if (!a) return `${esc(name)}<small>${name === 'United States of America' || /^(Puerto Rico|Guam|U\.S\.|American Samoa|N\. Mariana)/.test(name) ? 'United States' : 'No State Department advisory'}</small>`;
  return `<span style="--c:${COLORS[a.level]}"><b>${a.level}</b></span>${esc(a.name)}<small>Level ${a.level}: ${esc(a.levelText)}</small>`;
}

function dotIcon(a, selected = false) {
  return L.divIcon({
    html: `<div class="adv-dot${selected ? ' selected' : ''}" style="--c:${COLORS[a.level]}"></div>`,
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function setStyle(id, opts) {
  const a = state.byId.get(id);
  for (const layer of state.layers.get(id) || []) layer.setStyle(shapeStyle(a, opts, layer.area));
}

/** Keep the picked state's thick outline on top of its neighbours. */
function raiseSelectedArea() {
  for (const layer of state.layers.get(state.selectedId) || []) if (layer.area && layer.area.name === state.selectedArea) layer.bringToFront();
}

// ------------------------------------------------------------------ data
async function load() {
  try {
    const [{ meta, advisories }, shapes] = await Promise.all([loadJSON('data/advisories.json'), loadJSON('data/shapes.json')]);
    init(advisories, shapes, meta);
    el.loading.hidden = true;
    router.route();
  } catch (err) {
    showLoadError(el.loading, err);
  }
}

function init(advisories, shapes, meta) {
  state.advisories = advisories;
  for (const a of advisories) {
    a._sortName = norm(a.name).trim();
    a._search = norm(`${a.name} ${a.region} level ${a.level} ${a.levelText} ${a.risks.join(' ')} ${(a.areas || []).map((x) => x.name).join(' ')} ${a.areaLevels.map((x) => x.name || '').join(' ')}`);
    // every level some part of the country has, besides its own
    a._areaLevels = [...new Set([...a.areaLevels, ...(a.areas || [])].map((x) => x.level))].filter((l) => l !== a.level).sort();
    a._updated = a.updated ? Date.parse(a.updated) : 0;
    state.byId.set(a.id, a);
  }

  for (const f of shapes.features) {
    const a = f.properties.id ? state.byId.get(f.properties.id) : null;
    const area = a && f.properties.area ? a.areas.find((x) => x.name === f.properties.area) : null;
    const layer = L.geoJSON(f, { renderer: shapeRenderer, style: () => shapeStyle(a, {}, area) });
    layer.area = area;
    layer.bindTooltip(tooltipHtml(a, f.properties.name, area), { className: 'site-tip', sticky: true });
    if (a && area) {
      // a state: highlight and pick just this state
      layer.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        select(a.id, { area: area.name });
      });
      layer.on('mouseover', () => {
        if (a.id === state.selectedId && area.name === state.selectedArea) return;
        layer.setStyle(shapeStyle(a, { hover: true }, area));
        layer.bringToFront();
      });
      layer.on('mouseout', () => {
        if (a.id === state.selectedId && area.name === state.selectedArea) return;
        layer.setStyle(shapeStyle(a, {}, area));
        raiseSelectedArea();
      });
    } else if (a) {
      layer.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        select(a.id);
      });
      layer.on('mouseover', () => a.id !== state.selectedId && setStyle(a.id, { hover: true }));
      layer.on('mouseout', () => a.id !== state.selectedId && setStyle(a.id));
    }
    if (a) {
      if (!state.layers.has(a.id)) state.layers.set(a.id, []);
      state.layers.get(a.id).push(layer);
    }
    shapeLayer.addLayer(layer);
  }
  for (const a of advisories) {
    if (!a.small) continue;
    const m = L.marker([a.lat, a.lon], { icon: dotIcon(a), keyboard: false, riseOnHover: true });
    m.bindTooltip(tooltipHtml(a), { className: 'site-tip', direction: 'top', offset: [0, -6] });
    m.on('click', () => select(a.id));
    state.dots.set(a.id, m);
    dotLayer.addLayer(m);
  }

  // filter options
  const risks = new Map();
  advisories.forEach((a) => a.risks.forEach((r) => risks.set(r, (risks.get(r) || 0) + 1)));
  el.risk.append(...[...risks].sort((a, b) => b[1] - a[1]).map(([r, n]) => new Option(`${cap(r)} (${n})`, r)));
  const regions = [...new Set(advisories.map((a) => a.region).filter(Boolean))].sort();
  el.region.append(...regions.map((r) => new Option(r, r)));
  for (const l of [1, 2, 3, 4]) $(`[data-count="${l}"]`).textContent = advisories.filter((a) => a.level === l).length;

  const high = advisories.filter((a) => a.level >= 3).length;
  el.stats.textContent = `${advisories.length} Travel Advisories · ${high} at Level 3 or 4`;
  if (meta?.generated) $('#generated').textContent = ` · updated ${meta.generated.slice(0, 10)}`;

  restoreFilters();
  applyFilters();
  // don't open on an empty map when everything the saved filters show is elsewhere
  const start = map.getBounds();
  if (!state.filtered.some((a) => inBounds(start, a.lat, a.lon))) applyFilters({ fit: true });
}

// ------------------------------------------------------------------ filtering
function matches(a, f) {
  // a country also matches a level that only some of its states have
  if (!f.levels.has(String(a.level)) && !a._areaLevels.some((l) => f.levels.has(String(l)))) return false;
  if (f.risk && !a.risks.includes(f.risk)) return false;
  if (f.region && a.region !== f.region) return false;
  if (f.updated && Date.now() - a._updated > Number(f.updated) * 864e5) return false;
  return matchesQuery(a._search, f.q);
}

function applyFilters({ fit = false } = {}) {
  const f = state.filters;
  state.filtered = state.advisories.filter((a) => matches(a, f));
  state.visibleIds = new Set(state.filtered.map((a) => a.id));
  for (const a of state.advisories) {
    setStyle(a.id);
    const dot = state.dots.get(a.id);
    if (dot) {
      const show = state.visibleIds.has(a.id) || a.id === state.selectedId;
      if (show && !dotLayer.hasLayer(dot)) dotLayer.addLayer(dot);
      else if (!show) dotLayer.removeLayer(dot);
    }
  }
  updateFilterBadge();
  renderList();
  if (fit && state.filtered.length && state.filtered.length < state.advisories.length) {
    const b = L.latLngBounds(state.filtered.flatMap((a) => [[a.bbox[1], a.bbox[0]], [a.bbox[3], a.bbox[2]]]));
    map.fitBounds(b.pad(0.05), { maxZoom: 6 });
  }
}

function updateFilterBadge() {
  const f = state.filters;
  const n = [f.risk, f.region, f.updated].filter(Boolean).length;
  el.activeFilterCount.hidden = n === 0;
  el.activeFilterCount.textContent = n;
}

// ------------------------------------------------------------------ list
const SORTS = {
  'level-desc': (a, b) => b.level - a.level || a._sortName.localeCompare(b._sortName),
  name: (a, b) => a._sortName.localeCompare(b._sortName),
  updated: (a, b) => b._updated - a._updated || a._sortName.localeCompare(b._sortName),
  region: (a, b) => (a.region || '').localeCompare(b.region || '') || b.level - a.level || a._sortName.localeCompare(b._sortName),
};

const list = new ResultList({
  listEl: $('#results'),
  countEl: $('#result-count'),
  noun: ['advisory', 'advisories'],
  row(a, q) {
    const meta = [a.region, areaRange(a), a.risks.length ? a.risks.join(', ') : null, state.sort === 'updated' ? fmtDate(a.updated) : null]
      .filter(Boolean)
      .join(' · ');
    return {
      color: COLORS[a.level],
      html: `<div class="r-name"><span class="r-level">L${a.level}</span>${highlight(a.name, q)}</div><div class="r-meta">${highlight(meta, q)}</div>`,
    };
  },
  onSelect: (id) => select(id),
  onHover(id, on) {
    if (id !== state.selectedId) setStyle(id, { hover: on });
  },
});

function renderList() {
  let items = state.filtered;
  if (state.filters.inView) {
    const b = map.getBounds();
    items = items.filter((a) => inBounds(b, a.lat, a.lon));
  }
  list.set([...items].sort(SORTS[state.sort]), state.advisories.length, state.filters.q);
}

// ------------------------------------------------------------------ selection / detail
function select(id, { fly = true, updateHash = true, area = null } = {}) {
  const a = state.byId.get(id);
  if (!a) return;
  const prev = state.selectedId;
  state.selectedId = id;
  state.selectedArea = a.areas?.some((x) => x.name === area) ? area : null;
  if (prev && prev !== id) restyle(prev);
  restyle(id);
  for (const layer of state.layers.get(id) || []) layer.bringToFront();
  raiseSelectedArea();

  renderDetail(a);
  list.setActive(id);
  if (fly) flyTo(a, selectedArea(a));
  if (updateHash) router.push(id);
  document.title = `${a.name}: Level ${a.level} – Travel Advisory Map`;
}

function restyle(id) {
  setStyle(id);
  const a = state.byId.get(id);
  const dot = state.dots.get(id);
  if (dot) {
    dot.setIcon(dotIcon(a, id === state.selectedId));
    if (id === state.selectedId && !dotLayer.hasLayer(dot)) dotLayer.addLayer(dot);
    if (id !== state.selectedId && !state.visibleIds.has(id)) dotLayer.removeLayer(dot);
  }
}

function clearSelection({ updateHash = true } = {}) {
  const id = state.selectedId;
  state.selectedId = state.selectedArea = null;
  if (id) restyle(id);
  sidebar.showDetail(false);
  list.setActive(null);
  document.title = TITLE;
  if (updateHash) router.clear();
}

function flyTo(a, area = null) {
  const [w, s, e, n] = (area || a).bbox;
  // countries spanning the antimeridian (Russia, Fiji, …) would zoom out to the whole world
  if (e - w > 300) map.flyTo([a.lat, a.lon], 3, { duration: 0.9 });
  else map.flyToBounds([[s, w], [n, e]], { padding: [30, 30], maxZoom: a.small ? 9 : area ? 7 : 6, duration: 0.9 });
}

const selectedArea = (a) => a.areas?.find((x) => x.name === state.selectedArea) || null;

/** "some areas Level 3, 4" for a country with parts at another level. */
function areaRange(a) {
  return a._areaLevels.length ? `some areas Level ${a._areaLevels.join(', ')}` : null;
}

/** The advisory's areas with their own level, grouped by level; areas drawn on the map are clickable. */
function areasHtml(a) {
  if (!a.areaLevels.length && !a.areas?.length) return '';
  const drawn = new Set(a.areaLevels.flatMap((x) => x.areas || []));
  const chip = (name) => {
    const area = a.areas.find((x) => x.name === name);
    return `<button type="button" class="area-chip${name === state.selectedArea ? ' active' : ''}${area.partial ? ' partial' : ''}" data-area="${esc(name)}" title="${area.partial ? 'Parts of ' : ''}${esc(name)}${area.note ? `: ${esc(area.note)}` : ''}">${esc(name)}</button>`;
  };
  const groups = [4, 3, 2, 1]
    .map((l) => [l, a.areaLevels.filter((x) => x.level === l), (a.areas || []).filter((x) => x.level === l && !drawn.has(x.name))])
    .filter(([, statements, extra]) => statements.length || extra.length);
  const fromPage = a.areaSource?.page;
  return `
    <div class="d-areas">
      <h3>Areas with their own level</h3>
      ${a.areas?.length && a.updated > a.areasAsOf
        ? `<div class="d-area-stale">The areas drawn on the map are from the ${fmtDate(a.areasAsOf)} advisory and may be out of date: check the full advisory.</div>`
        : ''}
      ${groups.map(([l, statements, extra]) => `
        <div class="d-area-group l${l}" style="--c:${COLORS[l]}">
          <div class="d-area-head"><b>${l}</b>${esc(LEVEL_TEXT[l])}</div>
          <ul>
            ${statements.map((x) => {
              const one = x.areas?.length === 1 ? x.areas[0] : null;
              const body = x.name ? `<strong>${esc(x.name)}</strong>${x.text ? ` ${esc(x.text)}` : ''}` : esc(x.text);
              return `<li${one ? ` class="linked${one === state.selectedArea ? ' active' : ''}" data-area="${esc(one)}"` : ''}>${body}${x.areas?.length > 1 ? `<span class="area-chips">${x.areas.map(chip).join('')}</span>` : ''}</li>`;
            }).join('')}
            ${extra.length ? `<li><span class="area-chips">${extra.map((x) => chip(x.name)).join('')}</span></li>` : ''}
          </ul>
        </div>`).join('')}
      <div class="d-area-src">${fromPage
        ? `From the <a href="${esc(fromPage)}" target="_blank" rel="noopener">full advisory</a> (archived copy).`
        : 'From the advisory summary; the full advisory may give more detail.'}
        ${a.areas?.length ? ' Areas drawn on the map are underlined: click one to see it; a dashed outline marks a level that covers only part of it.' : ''}</div>
    </div>`;
}

function renderDetail(a) {
  const area = selectedArea(a);
  const others = state.advisories
    .filter((o) => o.id !== a.id && o.region === a.region)
    .sort(SORTS['level-desc']);
  el.detail.innerHTML = `
    <div class="d-body">
      <div class="d-level l${a.level}" style="--c:${COLORS[a.level]}">
        <b>${a.level}</b>
        <div><span>Level ${a.level}</span><strong>${esc(a.levelText)}</strong></div>
      </div>
      ${area ? `
        <div class="d-area-sel" style="--c:${COLORS[area.level]}">
          <b>${area.level}</b>
          <div><span>${area.partial ? 'Parts of ' : ''}${esc(area.name)}</span><strong>Level ${area.level}: ${esc(area.levelText)}</strong>${area.note ? `<em>${esc(area.note)}</em>` : ''}</div>
        </div>` : ''}
      <h2>${esc(a.name)}</h2>
      <div class="d-states">${esc(a.region || '')}${a.updated ? ` · advisory updated ${fmtDate(a.updated)}` : ''}</div>
      ${a.risks.length ? `<div class="d-tags">${a.risks.map((r) => `<span class="tag risk-tag">${esc(cap(r))}</span>`).join('')}</div>` : ''}
      <div class="d-actions">
        <a class="btn primary" href="${esc(a.url)}" target="_blank" rel="noopener">Full advisory on travel.state.gov ↗</a>
        <button class="btn" type="button" data-act="zoom">Zoom to country</button>
      </div>
      ${areasHtml(a)}
      <div class="d-advisory">${sanitize(a.html)}</div>
      <div class="d-note">Summary from the State Department's Travel Advisories feed. Read the full advisory for the latest details.</div>
      ${others.length ? `
        <div class="d-nearby">
          <h3>Elsewhere in ${esc(a.region)}</h3>
          <ul>${others.map((o) => `<li data-id="${esc(o.id)}" style="--c:${COLORS[o.level]}"><span class="dot"></span><b>${esc(o.name)}</b><em>Level ${o.level}</em></li>`).join('')}</ul>
        </div>` : ''}
    </div>`;
  sidebar.showDetail(true);
}

el.detail.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="zoom"]')) flyTo(state.byId.get(state.selectedId));
  const areaEl = e.target.closest('.d-areas [data-area]');
  if (areaEl) {
    const name = areaEl.dataset.area;
    select(state.selectedId, { area: name === state.selectedArea ? null : name, updateHash: false });
  }
  const near = e.target.closest('.d-nearby li[data-id]');
  if (near) select(near.dataset.id);
});

/** The feed's advisory HTML, reduced to a few formatting tags; links open in a new tab. */
const ALLOWED = new Set(['P', 'B', 'STRONG', 'I', 'EM', 'UL', 'OL', 'LI', 'H5', 'BR', 'A']);
function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const out = document.createElement('div');
  (function copy(from, to) {
    for (const node of from.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.append(node.textContent);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (!ALLOWED.has(node.tagName)) {
          copy(node, to); // unwrap
          continue;
        }
        const el = document.createElement(node.tagName);
        if (node.tagName === 'A') {
          const href = node.getAttribute('href') || '';
          if (!/^https?:\/\//i.test(href)) {
            copy(node, to);
            continue;
          }
          el.href = href;
          el.target = '_blank';
          el.rel = 'noopener';
        }
        copy(node, el);
        to.append(el);
      }
    }
  })(doc.body.firstChild, out);
  // the first line repeats the level ("Do not travel"), which the header already shows
  if (out.firstChild?.nodeType === Node.TEXT_NODE) out.firstChild.remove();
  return out.innerHTML;
}

// ------------------------------------------------------------------ routing
const router = hashRoute('country', (id) => {
  if (id && state.byId.has(id)) select(id, { updateHash: false });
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
  onEnter: () => list.items.length && select(list.items[0].id),
  onBack: () => clearSelection(),
  onEscape: () => state.selectedId && clearSelection(),
});

const resetLevels = chipGroup('level', (levels) => {
  state.filters.levels = levels;
  applyFilters();
});
for (const key of ['risk', 'region', 'updated']) {
  el[key].addEventListener('change', () => {
    state.filters[key] = el[key].value;
    applyFilters({ fit: key === 'region' });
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
  Object.assign(state.filters, { q: '', levels: resetLevels(), risk: '', region: '', updated: '' });
  sidebar.clearSearch();
  el.risk.value = el.region.value = el.updated.value = '';
  applyFilters();
});

// ------------------------------------------------------------------ saved filters
const store = savedFilters('advisories-filters'); // everything but the search text
function saveFilters() {
  const { levels, risk, region, updated, inView } = state.filters;
  store.save({ off: [...ALL_LEVELS()].filter((l) => !levels.has(l)), risk, region, updated, inView, sort: state.sort });
}
/** Set the state and the controls to the saved filters, or to the defaults where there are none. */
function restoreFilters() {
  const f = state.filters;
  const saved = store.read();
  f.levels = resetLevels(Array.isArray(saved.off) ? saved.off : []);
  for (const key of ['risk', 'region', 'updated']) {
    el[key].value = '';
    f[key] = restoreSelect(el[key], saved[key]);
  }
  el.inView.checked = f.inView = saved.inView === true;
  el.sort.value = state.sort;
  state.sort = restoreSelect(el.sort, saved.sort);
}
$('#list-view').addEventListener('change', saveFilters); // bubbles up after the control's own listener
$('#reset-filters').addEventListener('click', saveFilters);

// ------------------------------------------------------------------ utils
function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmtDate(iso) {
  return iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
}

// expose for debugging / tests
window.TAM = { state, map, select, clearSelection, applyFilters };

load();
