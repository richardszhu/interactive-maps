/* Sculpture Series – every known cast or version of famous sculpture series, on one map. */
import {
  $, esc, norm, highlight, createMap, inBounds, distanceKm, loadJSON, showLoadError,
  ResultList, initSidebar, hashRoute, chipGroup,
} from '../shared/map-kit.js';

const TITLE = document.title;
const IMAGE_URL = (file, w = 800) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${w}`;
const FILE_PAGE = (file) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;
const STATUS = {
  'on-view': { label: 'On view', long: 'On public view' },
  collection: { label: 'Not on view', long: 'In a collection, not on view' },
  restricted: { label: 'Private grounds', long: 'On private grounds: by invitation or appointment' },
  unverified: { label: 'Unverified', long: 'Unverified: no primary source confirms it is there' },
};

// ------------------------------------------------------------------ state
const state = {
  works: [],
  byId: new Map(),
  series: new Map(), // id -> series
  markers: new Map(), // id -> L.Marker
  filtered: [],
  selectedId: null,
  filters: { q: '', series: new Set(), status: new Set(Object.keys(STATUS)), country: '', outdoor: false, inView: false },
  sort: 'country',
};

const el = {
  stats: $('#stats'),
  country: $('#country'),
  outdoor: $('#outdoor'),
  inView: $('#in-view'),
  sort: $('#sort'),
  detail: $('#detail'),
  loading: $('#loading'),
  activeFilterCount: $('#active-filter-count'),
};

const colorOf = (w) => state.series.get(w.series).color;

// ------------------------------------------------------------------ map
const { map, basemaps } = createMap('map', { center: [30, 10], zoom: 2, basemap: 'Light', darkBasemap: 'Dark' });
const markerLayer = L.layerGroup().addTo(map);
L.control.layers(basemaps, { Sculptures: markerLayer }, { position: 'topright', collapsed: true }).addTo(map);

function pinIcon(w, selected = false) {
  const cls = ['work-pin', w.status, selected ? 'selected' : ''].filter(Boolean).join(' ');
  return L.divIcon({ html: `<div class="${cls}" style="--c:${colorOf(w)}"></div>`, className: '', iconSize: [16, 16], iconAnchor: [8, 8] });
}

function tooltipHtml(w) {
  const s = state.series.get(w.series);
  return `${esc(w.title)}<small>${esc(s.label)} · ${esc(w.place)}, ${esc(w.city)}${w.status === 'on-view' ? '' : ` · ${esc(STATUS[w.status].label)}`}</small>`;
}

// ------------------------------------------------------------------ data
async function load() {
  try {
    const { meta, series, works } = await loadJSON('data/works.json');
    init(meta, series, works);
    el.loading.hidden = true;
    router.route();
  } catch (err) {
    showLoadError(el.loading, err);
  }
}

function init(meta, series, works) {
  for (const s of series) state.series.set(s.id, s);
  state.filters.series = new Set(series.map((s) => s.id));
  state.works = works;
  for (const w of works) {
    w._sortName = norm(w.place).trim();
    w._year = Number(/\d{4}/.exec(w.year || '')?.[0]) || null;
    w._search = norm(`${w.title} ${w.place} ${w.city} ${w.country} ${state.series.get(w.series).label} ${state.series.get(w.series).artist}`);
    state.byId.set(w.id, w);
    const m = L.marker([w.lat, w.lon], { icon: pinIcon(w), riseOnHover: true, keyboard: false, zIndexOffset: w.status === 'on-view' ? 500 : 0 });
    m.bindTooltip(tooltipHtml(w), { className: 'site-tip', direction: 'top', offset: [0, -8] });
    m.on('click', () => selectWork(w.id));
    state.markers.set(w.id, m);
  }

  $('#series-chips').innerHTML = series
    .map((s) => `<label class="chip" style="--c:${s.color}"><input type="checkbox" name="series" value="${s.id}" checked><span class="dot"></span>${esc(s.label)} <em>${s.count}</em></label>`)
    .join('');
  $('#status-chips').innerHTML = meta.statuses
    .map((st) => `<label class="chip" style="--c:var(--muted)" title="${esc(STATUS[st].long)}"><input type="checkbox" name="status" value="${st}" checked><span class="dot"></span>${esc(STATUS[st].label)} <em>${meta.counts[st]}</em></label>`)
    .join('');
  $('#legend-series').innerHTML = series.map((s) => `<div><span class="sw" style="--c:${s.color}"></span>${esc(s.label)} <small>(${esc(s.artist)})</small></div>`).join('');

  const countryCounts = new Map();
  works.forEach((w) => countryCounts.set(w.country, (countryCounts.get(w.country) || 0) + 1));
  el.country.append(...[...countryCounts.keys()].sort().map((c) => new Option(`${c} (${countryCounts.get(c)})`, c)));

  const onView = works.filter((w) => w.status === 'on-view').length;
  el.stats.textContent = `${works.length} casts of ${series.length} sculpture series · ${onView} on public view`;
  if (meta.generated) $('#generated').textContent = ` · updated ${meta.generated.slice(0, 10)}`;

  chipGroup('series', (set) => {
    state.filters.series = set;
    applyFilters();
  });
  chipGroup('status', (set) => {
    state.filters.status = set;
    applyFilters();
  });
  applyFilters();
}

// ------------------------------------------------------------------ filtering
function matches(w, f) {
  if (!f.series.has(w.series)) return false;
  if (!f.status.has(w.status)) return false;
  if (f.country && w.country !== f.country) return false;
  if (f.outdoor && w.setting !== 'outdoor') return false;
  if (f.q && !f.q.split(' ').every((t) => w._search.includes(t))) return false;
  return true;
}

function applyFilters({ fit = false } = {}) {
  const f = state.filters;
  const visible = state.works.filter((w) => matches(w, f));
  const show = new Set(visible.map((w) => w.id));
  if (state.selectedId) show.add(state.selectedId); // the selected sculpture stays on the map
  markerLayer.clearLayers();
  for (const id of show) markerLayer.addLayer(state.markers.get(id));
  state.filtered = visible;
  const n = [f.country, f.outdoor].filter(Boolean).length;
  el.activeFilterCount.hidden = n === 0;
  el.activeFilterCount.textContent = n;
  renderList();
  if (fit && visible.length) map.fitBounds(L.latLngBounds(visible.map((w) => [w.lat, w.lon])).pad(0.2), { maxZoom: 10 });
}

// ------------------------------------------------------------------ list
const byName = (a, b) => a._sortName.localeCompare(b._sortName);
const SORTS = {
  country: (a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city) || byName(a, b),
  name: byName,
  oldest: (a, b) => (a._year == null) - (b._year == null) || (a._year || 0) - (b._year || 0) || byName(a, b),
  series: (a, b) => a.series.localeCompare(b.series) || byName(a, b),
};

const list = new ResultList({
  listEl: $('#results'),
  countEl: $('#result-count'),
  noun: ['sculpture', 'sculptures'],
  row(w, q) {
    const s = state.series.get(w.series);
    const st = w.status === 'on-view' ? '' : ` · ${esc(STATUS[w.status].label)}`;
    return {
      color: s.color,
      className: w.status,
      html: `<div class="r-name">${highlight(w.place, q)}</div><div class="r-meta">${highlight(w.city, q)}, ${highlight(w.country, q)} · ${highlight(w.title, q)}${w._year ? ` (${w._year})` : ''}${st}</div>`,
    };
  },
  onSelect: (id) => selectWork(id),
  onHover(id, on) {
    if (id === state.selectedId) return;
    state.markers.get(id)?._icon?.querySelector('.work-pin')?.classList.toggle('selected', on);
  },
});

function renderList() {
  let items = state.filtered;
  if (state.filters.inView) {
    const b = map.getBounds();
    items = items.filter((w) => inBounds(b, w.lat, w.lon));
  }
  list.set([...items].sort(SORTS[state.sort]), state.works.length, state.filters.q);
}

// ------------------------------------------------------------------ selection / detail
function selectWork(id, { fly = true, updateHash = true } = {}) {
  const w = state.byId.get(id);
  if (!w) return;
  const prev = state.selectedId;
  state.selectedId = id;
  if (prev && prev !== id) state.markers.get(prev).setIcon(pinIcon(state.byId.get(prev)));
  if (prev !== id) applyFilters();
  state.markers.get(id).setIcon(pinIcon(w, true));
  renderDetail(w);
  list.setActive(id);
  if (fly) map.flyTo([w.lat, w.lon], Math.max(map.getZoom(), 15), { duration: 0.9 });
  if (updateHash) router.push(id);
  document.title = `${w.title}, ${w.city} – Sculpture Series`;
}

function clearSelection({ updateHash = true } = {}) {
  const id = state.selectedId;
  state.selectedId = null;
  if (id) state.markers.get(id).setIcon(pinIcon(state.byId.get(id)));
  sidebar.showDetail(false);
  list.setActive(null);
  document.title = TITLE;
  if (updateHash) router.clear();
  if (id) applyFilters();
}

/** The other casts of the same series, nearest first. */
function otherCasts(w) {
  return state.works
    .filter((o) => o.series === w.series && o.id !== w.id)
    .map((o) => [o, distanceKm(w, o)])
    .sort((a, b) => a[1] - b[1]);
}

function renderDetail(w) {
  const s = state.series.get(w.series);
  const photo = w.image || s.image;
  const img = photo
    ? `<img class="d-hero" src="${IMAGE_URL(photo)}" alt="${esc(w.image ? `${w.title}, ${w.place}` : s.label)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.nextElementSibling?.remove(); this.remove()">
       <div class="d-hero-credit">${w.image ? '' : `Another cast of ${esc(s.label)} · `}<a href="${FILE_PAGE(photo)}" target="_blank" rel="noopener">Photo: Wikimedia Commons</a></div>`
    : '';
  const others = otherCasts(w);
  const setting = { outdoor: 'Outdoors', indoor: 'Indoors' }[w.setting] || '—';
  el.detail.innerHTML = `
    ${img}
    <div class="d-body">
      <div class="d-tags">
        <span class="tag" style="--c:${s.color}">${esc(s.label)}</span>
        <span class="tag status-${w.status}">${esc(STATUS[w.status].label)}</span>
      </div>
      <h2>${esc(w.title)}</h2>
      <div class="d-states">${esc(w.place)}<br>${esc(w.city)}, ${esc(w.country)}</div>
      <dl class="d-facts">
        <div><dt>Year</dt><dd>${esc(w.year || '—')}</dd></div>
        <div><dt>Size</dt><dd>${esc(w.size || '—')}</dd></div>
        <div><dt>Setting</dt><dd>${setting}</dd></div>
      </dl>
      <p class="d-desc">${esc(w.note)}</p>
      <div class="d-note">${esc(STATUS[w.status].long)}.</div>
      <div class="d-actions">
        <a class="btn primary" href="https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lon}" target="_blank" rel="noopener">Google Maps ↗</a>
        <a class="btn" href="https://en.wikipedia.org/wiki/${esc(s.wiki)}" target="_blank" rel="noopener">${esc(s.label)} on Wikipedia ↗</a>
      </div>
      <div class="d-sources">
        <h3>Sources</h3>
        <ol>${w.sources.map((u) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></li>`).join('')}</ol>
      </div>
      <div class="d-series">
        <h3>About ${esc(s.label)} (${esc(s.artist)})</h3>
        <p>${esc(s.about)}</p>
        <p class="rule">What’s on this map: ${esc(s.rule)}</p>
      </div>
      <div class="d-others">
        <h3>The other ${others.length} ${others.length === 1 ? 'cast' : 'casts'}, nearest first</h3>
        <ul>${others.map(([o, km]) => `<li data-id="${o.id}" class="${o.status}" style="--c:${s.color}"><span class="dot"></span><b>${esc(o.city)}</b><span>${esc(o.place)}</span><em>${fmtKm(km)}</em></li>`).join('')}</ul>
      </div>
    </div>`;
  sidebar.showDetail(true);
}

el.detail.addEventListener('click', (e) => {
  const li = e.target.closest('.d-others li[data-id]');
  if (li) selectWork(li.dataset.id);
});

const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`);

// ------------------------------------------------------------------ routing & controls
const router = hashRoute('work', (value) => {
  if (value && state.byId.has(value)) selectWork(value, { updateHash: false });
  else if (state.selectedId) clearSelection({ updateHash: false });
});

const sidebar = initSidebar({
  map,
  onSearch(q) {
    state.filters.q = q;
    if (sidebar.detailOpen) clearSelection();
    applyFilters();
  },
  onEnter: () => list.items.length && selectWork(list.items[0].id),
  onBack: () => clearSelection(),
  onEscape: () => state.selectedId && clearSelection(),
});

el.country.addEventListener('change', () => {
  state.filters.country = el.country.value;
  applyFilters({ fit: true });
});
el.outdoor.addEventListener('change', () => {
  state.filters.outdoor = el.outdoor.checked;
  applyFilters();
});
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
  document.querySelectorAll('input[name="series"], input[name="status"]').forEach((c) => (c.checked = true));
  Object.assign(state.filters, { q: '', country: '', outdoor: false, series: new Set(state.series.keys()), status: new Set(Object.keys(STATUS)) });
  sidebar.clearSearch();
  el.country.value = '';
  el.outdoor.checked = false;
  applyFilters();
});
$('#random').addEventListener('click', () => {
  const pool = state.filtered.length ? state.filtered : state.works;
  selectWork(pool[Math.floor(Math.random() * pool.length)].id);
});

// expose for debugging / tests
window.SCULPTURES = { state, map, selectWork, clearSelection, applyFilters };
load();
