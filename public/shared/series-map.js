/*
 * series-map – a world map of the items in a few series (every cast of a sculpture, every building of
 * a kind): colour by series, a status per item (on view, demolished, …) drawn as the marker's fill,
 * details with sources, and the other items of the series nearest first. Each page (sculpture-series/,
 * architecture-series/) calls seriesMap() with its settings; its data file is written by
 * scripts/<map>/build-data.mjs:
 *   { meta: { generated, statuses: [...], counts: { status: n } }, series: [...], works: [...] }
 */
import {
  $, esc, norm, highlight, createMap, inBounds, distanceKm, loadJSON, showLoadError,
  ResultList, initSidebar, hashRoute, chipGroup, savedFilters, restoreSelect,
} from './map-kit.js';

const IMAGE_URL = (file, w = 800) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${w}`;
const FILE_PAGE = (file) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`;
const WIKI_URL = (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;

/**
 * @param {object} cfg
 * @param {string} cfg.name       the map's name, for the page title ("Sculpture Series")
 * @param {string} cfg.hashKey    deep-link key (#work=…)
 * @param {string[]} cfg.noun     ['sculpture', 'sculptures']
 * @param {string} cfg.itemWord   what one item of a series is called ("cast", "building")
 * @param {object} cfg.statuses   status id -> { label, long, style }; style is how the marker is drawn:
 *                                'solid' | 'faded' | 'dotted' | 'dashed' | 'gone'. The first status is the main one.
 * @param {(w) => Array} [cfg.facts]  three [label, value] pairs for the details panel (default: the item's own `facts`)
 * @param {number} [cfg.pinSize]  marker diameter in px (default 14; smaller for crowded maps)
 * @param {boolean} [cfg.legendSeries]  list the series in the legend too (default true)
 * @param {boolean} [cfg.statusFilter]  status chips, a status legend and a marker style per status (default
 *                                true); when false, each item just says its status in its details
 * @param {string} cfg.storageKey  where the filters and sort order are remembered (localStorage)
 *
 * Series may carry a `group` ("Architects", "Ancient"…): the chips are then shown under group headings,
 * and clicking a heading turns its whole group on or off. Items may carry `sortYear` (negative for BC)
 * for the oldest-first sort; otherwise the first year in `year` is used.
 * @param {(meta, series, works) => string} cfg.stats  the line under the title
 */
export function seriesMap(cfg) {
  const TITLE = document.title;
  const STATUS = cfg.statuses;
  const MAIN = Object.keys(STATUS)[0];
  const PIN = cfg.pinSize || 14;
  const facts = cfg.facts || ((w) => w.facts || []);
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
  const STATUS_UI = cfg.statusFilter !== false;
  const styleOf = (w) => STATUS[w.status].style;
  const pinStyle = (w) => (STATUS_UI ? styleOf(w) : ''); // how the marker and list dots are drawn

  // ---------------------------------------------------------------- map
  const { map, basemaps } = createMap('map', { center: [30, 10], zoom: 2, basemap: 'Light', darkBasemap: 'Dark' });
  const markerLayer = L.layerGroup().addTo(map);
  L.control.layers(basemaps, { [cfg.noun[1][0].toUpperCase() + cfg.noun[1].slice(1)]: markerLayer }, { position: 'topright', collapsed: true }).addTo(map);

  function pinIcon(w, selected = false) {
    const cls = ['work-pin', pinStyle(w), selected ? 'selected' : ''].filter(Boolean).join(' ');
    const box = PIN + 4; // with the 2px ring
    return L.divIcon({ html: `<div class="${cls}" style="--c:${colorOf(w)};--s:${PIN}px"></div>`, className: '', iconSize: [box, box], iconAnchor: [box / 2, box / 2] });
  }

  function tooltipHtml(w) {
    const s = state.series.get(w.series);
    const where = w.place && w.place !== w.title ? `${w.place}, ${w.city}` : w.city;
    return `${esc(w.title)}<small>${esc(s.label)} · ${esc(where)}${w.status === MAIN ? '' : ` · ${esc(STATUS[w.status].label)}`}</small>`;
  }

  // ---------------------------------------------------------------- data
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
      w._sortName = norm(w.place || w.title).trim();
      w._year = w.sortYear ?? (Number(/\d{3,4}/.exec(w.year || '')?.[0]) || null);
      const s = state.series.get(w.series);
      w._search = norm(`${w.title} ${w.place || ''} ${w.city} ${w.country} ${s.label} ${s.artist || ''} ${w.group || ''} ${w.also || ''}`);
      state.byId.set(w.id, w);
      const m = L.marker([w.lat, w.lon], { icon: pinIcon(w), riseOnHover: true, keyboard: false, zIndexOffset: w.status === MAIN ? 500 : 0 });
      m.bindTooltip(tooltipHtml(w), { className: 'site-tip', direction: 'top', offset: [0, -8] });
      m.on('click', () => selectWork(w.id));
      state.markers.set(w.id, m);
    }

    const chip = (s) => `<label class="chip" style="--c:${s.color}"><input type="checkbox" name="series" value="${s.id}" checked><span class="dot"></span>${esc(s.short || s.label)} <em>${s.count}</em></label>`;
    const groups = [...new Set(series.map((s) => s.group))];
    $('#series-chips').classList.toggle('grouped', !!groups[0]);
    $('#series-chips').innerHTML = groups[0]
      ? groups.map((g) => `<button type="button" class="chip-group-label" data-group="${esc(g)}" title="Show or hide all of these">${esc(g)}</button>${series.filter((s) => s.group === g).map(chip).join('')}`).join('')
      : series.map(chip).join('');
    $('#series-chips').addEventListener('click', (e) => {
      const g = e.target.closest('.chip-group-label')?.dataset.group;
      if (g == null) return;
      const boxes = series.filter((s) => s.group === g).map((s) => $(`input[name="series"][value="${s.id}"]`));
      const on = !boxes.some((b) => b.checked);
      boxes.forEach((b) => (b.checked = on));
      boxes[0].dispatchEvent(new Event('change', { bubbles: true })); // bubbles so the filters are saved
    });
    const statuses = meta.statuses.filter((st) => meta.counts[st]);
    $('#status-chips').innerHTML = statuses
      .map((st) => `<label class="chip" style="--c:var(--muted)" title="${esc(STATUS[st].long)}"><input type="checkbox" name="status" value="${st}" checked><span class="dot"></span>${esc(STATUS[st].label)} <em>${meta.counts[st]}</em></label>`)
      .join('');
    if (cfg.legendSeries === false) $('#legend-series').nextElementSibling?.remove();
    $('#legend-series').innerHTML = cfg.legendSeries === false ? '' : series
      .map((s) => `<div><span class="sw" style="--c:${s.color}"></span>${esc(s.label)}${s.artist ? ` <small>(${esc(s.artist)})</small>` : ''}</div>`)
      .join('');
    $('#legend-status').innerHTML = statuses.map((st) => `<div><span class="sw-status ${STATUS[st].style}"></span>${esc(STATUS[st].long.split(':')[0])}</div>`).join('');
    if (!STATUS_UI) {
      $('#status-chips').remove();
      $('#legend-status').previousElementSibling?.classList.contains('legend-sep') && $('#legend-status').previousElementSibling.remove();
      $('#legend-status').remove();
    }

    const countryCounts = new Map();
    works.forEach((w) => countryCounts.set(w.country, (countryCounts.get(w.country) || 0) + 1));
    el.country.append(...[...countryCounts.keys()].sort().map((c) => new Option(`${c} (${countryCounts.get(c)})`, c)));
    if (!works.some((w) => w.setting)) el.outdoor.closest('label').remove();

    el.stats.textContent = cfg.stats(meta, series, works);
    if (meta.generated) $('#generated').textContent = ` · updated ${meta.generated.slice(0, 10)}`;

    resetSeries = chipGroup('series', (set) => {
      state.filters.series = set;
      applyFilters();
    });
    const allStatuses = () => new Set(Object.keys(STATUS));
    resetStatus = STATUS_UI
      ? chipGroup('status', (set) => {
        state.filters.status = set;
        applyFilters();
      })
      : allStatuses; // no status chips: every status shows
    restoreFilters();
    applyFilters();
  }

  // ---------------------------------------------------------------- filtering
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
    if (state.selectedId) show.add(state.selectedId); // the selected item stays on the map
    markerLayer.clearLayers();
    for (const id of show) markerLayer.addLayer(state.markers.get(id));
    state.filtered = visible;
    const n = [f.country, f.outdoor].filter(Boolean).length;
    el.activeFilterCount.hidden = n === 0;
    el.activeFilterCount.textContent = n;
    renderList();
    if (fit && visible.length) map.fitBounds(L.latLngBounds(visible.map((w) => [w.lat, w.lon])).pad(0.2), { maxZoom: 10 });
  }

  // ---------------------------------------------------------------- list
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
    noun: cfg.noun,
    row(w, q) {
      const s = state.series.get(w.series);
      const st = w.status === MAIN ? '' : ` · ${esc(STATUS[w.status].label)}`;
      const name = w.place || w.title;
      const sub = w.place ? ` · ${highlight(w.title, q)}` : ` · ${esc(s.label)}`;
      return {
        color: s.color,
        className: pinStyle(w),
        html: `<div class="r-name">${highlight(name, q)}</div><div class="r-meta">${highlight(w.city, q)}, ${highlight(w.country, q)}${sub}${w.year ? ` (${esc(w.year)})` : ''}${st}</div>`,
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

  // ---------------------------------------------------------------- selection / detail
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
    document.title = `${w.title}, ${w.city} – ${cfg.name}`;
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

  /** The other items of the same series, nearest first. */
  function others(w) {
    return state.works
      .filter((o) => o.series === w.series && o.id !== w.id)
      .map((o) => [o, distanceKm(w, o)])
      .sort((a, b) => a[1] - b[1]);
  }

  function renderDetail(w) {
    const s = state.series.get(w.series);
    const photo = w.image || s.image;
    const img = photo
      ? `<img class="d-hero" src="${IMAGE_URL(photo)}" alt="${esc(w.image ? w.title : s.label)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.nextElementSibling?.remove(); this.remove()">
         <div class="d-hero-credit">${w.image ? '' : `Another ${esc(cfg.itemWord)} of ${esc(s.label)} · `}<a href="${FILE_PAGE(photo)}" target="_blank" rel="noopener">Photo: Wikimedia Commons</a></div>`
      : '';
    const rest = others(w);
    const many = cfg.itemWord + (rest.length === 1 ? '' : 's');
    const where = w.place ? `${esc(w.place)}<br>${esc(w.city)}, ${esc(w.country)}` : `${esc(w.city)}, ${esc(w.country)}`;
    el.detail.innerHTML = `
      ${img}
      <div class="d-body">
        <div class="d-tags">
          <span class="tag" style="--c:${s.color}">${esc(s.label)}</span>
          <span class="tag status-${styleOf(w)}">${esc(STATUS[w.status].label)}</span>
        </div>
        <h2>${esc(w.title)}</h2>
        <div class="d-states">${where}</div>
        <dl class="d-facts">${facts(w).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v || '—')}</dd></div>`).join('')}</dl>
        ${w.note ? `<p class="d-desc">${esc(w.note)}</p>` : ''}
        <div class="d-note">${esc(STATUS[w.status].long)}.</div>
        <div class="d-actions">
          <a class="btn primary" href="https://www.google.com/maps/search/?api=1&query=${w.lat},${w.lon}" target="_blank" rel="noopener">Google Maps ↗</a>
          ${w.wiki ? `<a class="btn" href="${WIKI_URL(w.wiki)}" target="_blank" rel="noopener">Wikipedia ↗</a>` : ''}
          ${s.wiki && s.wiki !== w.wiki ? `<a class="btn" href="${WIKI_URL(s.wiki)}" target="_blank" rel="noopener">${esc(s.label)} on Wikipedia ↗</a>` : ''}
        </div>
        <div class="d-sources">
          <h3>Sources</h3>
          <ol>${w.sources.map((u) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></li>`).join('')}</ol>
        </div>
        <div class="d-series">
          <h3>About ${esc(s.label)}${s.artist ? ` (${esc(s.artist)})` : ''}</h3>
          <p>${esc(s.about)}</p>
          <p class="rule">What’s on this map: ${esc(s.rule)}</p>
        </div>
        ${rest.length ? `<div class="d-others">
          <h3>The other ${rest.length} ${esc(many)}, nearest first</h3>
          <ul>${rest.map(([o, km]) => `<li data-id="${o.id}" class="${pinStyle(o)}" style="--c:${s.color}"><span class="dot"></span><b>${esc(o.place ? o.city : o.title)}</b><span>${esc(o.place || o.city)}</span><em>${fmtKm(km)}</em></li>`).join('')}</ul>
        </div>` : ''}
      </div>`;
    sidebar.showDetail(true);
  }

  el.detail.addEventListener('click', (e) => {
    const li = e.target.closest('.d-others li[data-id]');
    if (li) selectWork(li.dataset.id);
  });

  // ---------------------------------------------------------------- routing & controls
  const router = hashRoute(cfg.hashKey, (value) => {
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
    Object.assign(state.filters, { q: '', country: '', outdoor: false, series: resetSeries(), status: resetStatus() });
    sidebar.clearSearch();
    el.country.value = '';
    el.outdoor.checked = false;
    applyFilters();
    saveFilters();
  });

  // ---------------------------------------------------------------- saved filters
  // everything but the search text; the series and statuses that are off, so new ones still show
  let resetSeries, resetStatus; // set in init(), once the chips exist
  const store = savedFilters(cfg.storageKey);
  function saveFilters() {
    const { series, status, country, outdoor, inView } = state.filters;
    store.save({
      offSeries: [...state.series.keys()].filter((id) => !series.has(id)),
      offStatus: Object.keys(STATUS).filter((st) => !status.has(st)),
      country, outdoor, inView,
      sort: state.sort,
    });
  }
  /** Set the state and the controls to the saved filters, or to the defaults where there are none. */
  function restoreFilters() {
    const f = state.filters;
    const saved = store.read();
    const list = (v) => (Array.isArray(v) ? v : []);
    f.series = resetSeries(list(saved.offSeries));
    f.status = resetStatus(list(saved.offStatus));
    f.country = restoreSelect(el.country, saved.country);
    el.outdoor.checked = f.outdoor = saved.outdoor === true && el.outdoor.isConnected;
    el.inView.checked = f.inView = saved.inView === true;
    state.sort = restoreSelect(el.sort, saved.sort);
  }
  $('#list-view').addEventListener('change', saveFilters); // bubbles up after the control's own listener
  $('#random').addEventListener('click', () => {
    const pool = state.filtered.length ? state.filtered : state.works;
    selectWork(pool[Math.floor(Math.random() * pool.length)].id);
  });

  // expose for debugging / tests
  window.SERIES = { state, map, selectWork, clearSelection, applyFilters };
  load();
}

const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`);
