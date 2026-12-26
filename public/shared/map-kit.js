/*
 * map-kit – the pieces every map in this repo shares: the Leaflet map with its basemaps, the
 * sidebar (search, lazily rendered result list, detail view, mobile toggle), hash deep links,
 * keyboard shortcuts, data loading and small text utilities.
 *
 * A map page provides the page skeleton (see any map's index.html) and builds its own layers,
 * filters and detail view on top of this.
 */

// ------------------------------------------------------------------ text utils
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Accent-folded, lower-cased, punctuation collapsed to spaces (Chinese characters are kept): used for search. */
export function norm(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ');
}

/** Escape `text` and wrap the parts matching the (normalised) query terms in <mark>. */
export function highlight(text, q) {
  const safe = esc(text);
  if (!q) return safe;
  // highlight on the accent-folded text, map back by index (same length after NFD folding per char)
  const folded = [...text].map((ch) => norm(ch) || ' ').join('');
  const ranges = [];
  for (const t of q.split(' ').filter(Boolean)) {
    let i = folded.indexOf(t);
    while (i !== -1) {
      ranges.push([i, i + t.length]);
      i = folded.indexOf(t, i + t.length);
    }
  }
  if (!ranges.length || folded.length !== [...text].length) return safe;
  ranges.sort((a, b) => a[0] - b[0]);
  const chars = [...text];
  let out = '';
  let pos = 0;
  for (const [a, b] of ranges) {
    if (a < pos) continue;
    out += esc(chars.slice(pos, a).join('')) + '<mark>' + esc(chars.slice(a, b).join('')) + '</mark>';
    pos = b;
  }
  return out + esc(chars.slice(pos).join(''));
}

/** True when every term of a normalised query occurs in the normalised haystack. */
export function matchesQuery(haystack, q) {
  return !q || q.split(' ').every((t) => haystack.includes(t));
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const isMobile = () => window.matchMedia('(max-width: 760px)').matches;

// ------------------------------------------------------------------ theme (see theme.js)
export const isDark = () => document.documentElement.dataset.theme === 'dark';
/** Calls `fn(dark)` whenever the light/dark theme changes. */
export function onThemeChange(fn) {
  window.addEventListener('themechange', (e) => fn(e.detail.theme === 'dark'));
}

// ------------------------------------------------------------------ map
export function createBasemaps() {
  return {
    Map: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors',
      maxZoom: 19,
    }),
    OpenStreetMap: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }),
    Light: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
      maxZoom: 16,
    }),
    // the street map with its colours inverted (see .tiles-invert in map-kit.css): keeps all the detail
    'Dark streets': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, &copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'tiles-invert',
    }),
    Dark: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
      maxZoom: 16,
    }),
    Terrain: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri, HERE, Garmin, FAO, NOAA, USGS, &copy; OpenStreetMap contributors',
      maxZoom: 19,
    }),
    Satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
      maxZoom: 19,
    }),
  };
}

const LABELS_URL = (dark) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${dark ? 'Dark' : 'Light'}_Gray_Reference/MapServer/tile/{z}/{y}/{x}`;

/**
 * The world map every page starts from: zoom control top right, a scale bar, the shared basemaps,
 * a canvas-rendered 'shapes' pane under the markers and (optionally) a place-name label layer that
 * sits above the shapes so choropleths stay readable.
 *
 * `basemap` is the light-theme default and `darkBasemap` the dark-theme one; switching theme swaps
 * between the two (unless the visitor picked another basemap, e.g. Satellite).
 */
export function createMap(id = 'map', { center = [25, 10], zoom = 3, basemap = 'Map', darkBasemap = 'Dark', labels = false } = {}) {
  const map = L.map(id, {
    worldCopyJump: true,
    zoomControl: false,
    minZoom: 2,
    maxBounds: [[-85, -400], [85, 400]],
    preferCanvas: true,
  }).setView(center, zoom);
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
  map.attributionControl.setPrefix(
    'Made by <a href="https://github.com/richardszhu" target="_blank" rel="noopener">Richard Zhu</a> · <a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>'
  );

  const basemaps = createBasemaps();
  let base = basemaps[isDark() ? darkBasemap : basemap].addTo(map);
  map.on('baselayerchange', (e) => (base = e.layer));

  map.createPane('shapes');
  map.getPane('shapes').style.zIndex = 390;
  const shapeRenderer = L.canvas({ pane: 'shapes', padding: 0.5, tolerance: 4 });

  const overlays = {};
  if (labels) {
    map.createPane('labels');
    map.getPane('labels').style.zIndex = 450;
    map.getPane('labels').style.pointerEvents = 'none';
    overlays['Place names'] = L.tileLayer(LABELS_URL(isDark()), { pane: 'labels', maxZoom: 16, attribution: '' }).addTo(map);
  }

  onThemeChange((dark) => {
    overlays['Place names']?.setUrl(LABELS_URL(dark));
    const [from, to] = dark ? [basemaps[basemap], basemaps[darkBasemap]] : [basemaps[darkBasemap], basemaps[basemap]];
    if (base !== from || from === to) return;
    map.removeLayer(from);
    base = to.addTo(map);
    to.bringToBack(); // (the layers control sees the add and updates its radio buttons)
  });
  return { map, basemaps, overlays, shapeRenderer };
}

/** Same check as `bounds.contains`, but also true for points on the neighbouring world copies. */
export function inBounds(bounds, lat, lon) {
  return bounds.contains([lat, lon]) || bounds.contains([lat, lon + 360]) || bounds.contains([lat, lon - 360]);
}

/** Great-circle distance in km. */
export function distanceKm(a, b) {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// ------------------------------------------------------------------ data
/** fetch + JSON with a readable error (including the file:// case). */
export async function loadJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url.split('/').pop()}: HTTP ${res.status}`);
  return res.json();
}

export function showLoadError(loadingEl, err) {
  console.error(err);
  loadingEl.hidden = false;
  loadingEl.classList.add('error');
  loadingEl.textContent =
    location.protocol === 'file:'
      ? 'Could not load data. Please serve this folder over HTTP: run “npm start” and open http://localhost:8000'
      : `Could not load data (${err.message}).`;
}

// ------------------------------------------------------------------ result list
/**
 * A list that renders `PAGE` rows at a time as you scroll. Rows are <li data-id> elements; the page
 * supplies the row markup and colour, and gets click/hover callbacks with the item's id.
 */
export class ResultList {
  constructor({ listEl, countEl, noun = ['item', 'items'], row, onSelect, onHover, idOf = (x) => x.id, parseId = (s) => s }) {
    Object.assign(this, { listEl, countEl, noun, row, onSelect, onHover, idOf, parseId });
    this.items = [];
    this.rendered = 0;
    this.activeId = null;
    this.hoverId = null;
    listEl.addEventListener('scroll', () => {
      if (this.rendered < this.items.length && listEl.scrollTop + listEl.clientHeight > listEl.scrollHeight - 300) this.renderMore();
    });
    listEl.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-id]');
      if (li) onSelect?.(parseId(li.dataset.id));
    });
    listEl.addEventListener('mouseover', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li) return;
      const id = parseId(li.dataset.id);
      if (id !== this.hoverId) {
        this.unhover();
        this.hoverId = id;
        onHover?.(id, true);
      }
    });
    listEl.addEventListener('mouseleave', () => this.unhover());
  }

  static PAGE = 150;

  unhover() {
    if (this.hoverId === null) return;
    const id = this.hoverId;
    this.hoverId = null;
    this.onHover?.(id, false);
  }

  /** Show `items` (already filtered and sorted) out of `total`. `q` is the search query to highlight. */
  set(items, total, q = '') {
    this.items = items;
    this.q = q;
    const [one, many] = this.noun;
    this.countEl.textContent =
      items.length === total
        ? `${total.toLocaleString()} ${total === 1 ? one : many}`
        : `${items.length.toLocaleString()} of ${total.toLocaleString()} ${many}`;
    this.listEl.innerHTML = '';
    this.rendered = 0;
    if (!items.length) {
      this.listEl.innerHTML = `<li class="empty">No ${many} match these filters.</li>`;
      return;
    }
    this.renderMore();
    this.listEl.scrollTop = 0;
  }

  renderMore() {
    const frag = document.createDocumentFragment();
    const end = Math.min(this.rendered + ResultList.PAGE, this.items.length);
    for (let i = this.rendered; i < end; i++) {
      const item = this.items[i];
      const { html, color, className } = this.row(item, this.q);
      const li = document.createElement('li');
      li.dataset.id = this.idOf(item);
      li.style.setProperty('--c', color);
      if (className) li.className = className;
      if (this.idOf(item) === this.activeId) li.classList.add('active');
      li.innerHTML = html;
      frag.appendChild(li);
    }
    this.listEl.appendChild(frag);
    this.rendered = end;
  }

  setActive(id) {
    this.activeId = id;
    this.hoverId = null;
    this.listEl.querySelectorAll('li.active').forEach((n) => n.classList.remove('active'));
    if (id != null) this.listEl.querySelector(`li[data-id="${CSS.escape(String(id))}"]`)?.classList.add('active');
  }
}

// ------------------------------------------------------------------ sidebar
/**
 * Wires the shared sidebar: list ⇄ detail views, the mobile show/hide toggle, the search box
 * (debounced; `/` focuses it, Enter picks the top hit, Esc clears it or closes the detail view).
 */
export function initSidebar({ map, onSearch, onEnter, onBack, onEscape }) {
  const el = {
    sidebar: $('#sidebar'),
    listView: $('#list-view'),
    detailView: $('#detail-view'),
    search: $('#search'),
    open: $('#sidebar-open'),
  };

  function show(visible) {
    el.sidebar.classList.toggle('collapsed', !visible);
    el.open.hidden = visible;
    setTimeout(() => map.invalidateSize(), 50);
  }
  $('#sidebar-toggle').addEventListener('click', () => show(false));
  el.open.addEventListener('click', () => show(true));

  let timer;
  let lastQ = '';
  function runSearch() {
    clearTimeout(timer);
    const q = norm(el.search.value).trim();
    if (q === lastQ) return;
    lastQ = q;
    onSearch(q);
  }
  el.search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 120);
  });
  el.search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      runSearch();
      onEnter?.();
    }
  });
  $('#back').addEventListener('click', () => onBack());

  document.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    if (e.key === '/' && active !== el.search && !/INPUT|SELECT|TEXTAREA/.test(active.tagName)) {
      e.preventDefault();
      show(true);
      el.search.focus();
      el.search.select();
    } else if (e.key === 'Escape') {
      if (active === el.search && el.search.value) {
        el.search.value = '';
        el.search.dispatchEvent(new Event('input'));
      } else onEscape?.();
    }
  });

  return {
    show,
    /** Switch to the detail view (scrolled to the top) or back to the list. */
    showDetail(on) {
      el.listView.hidden = on;
      el.detailView.hidden = !on;
      if (on) el.detailView.scrollTop = 0;
      if (on && isMobile()) show(true);
    },
    get detailOpen() {
      return !el.detailView.hidden;
    },
    clearSearch() {
      el.search.value = '';
      lastQ = '';
    },
  };
}

// ------------------------------------------------------------------ deep links
/**
 * `#key=value` deep links with back/forward support. `onRoute(value | null)` is called on load
 * (via `route()`) and on popstate.
 */
export function hashRoute(key, onRoute) {
  const re = new RegExp(`(?:^#|&)${key}=([^&]+)`);
  const read = () => {
    const m = re.exec(location.hash);
    return m ? decodeURIComponent(m[1]) : null;
  };
  window.addEventListener('popstate', () => onRoute(read()));
  return {
    route: () => onRoute(read()),
    push(value) {
      const h = `#${key}=${encodeURIComponent(value)}`;
      if (location.hash !== h) history.pushState(null, '', h);
    },
    clear() {
      if (location.hash) history.pushState(null, '', location.pathname + location.search);
    },
  };
}

// ------------------------------------------------------------------ filter chips
/**
 * Toggle chips (`<label class="chip" style="--c:…"><input type=checkbox name=… value=…>`): calls
 * `onChange(Set of checked values)`. Returns a function that re-checks every chip, or only those
 * not in the `off` list it is given, and returns the checked values.
 */
export function chipGroup(name, onChange) {
  const inputs = [...document.querySelectorAll(`input[name="${name}"]`)];
  const read = () => new Set(inputs.filter((c) => c.checked).map((c) => c.value));
  inputs.forEach((cb) => cb.addEventListener('change', () => onChange(read())));
  return (off = []) => {
    inputs.forEach((c) => (c.checked = !off.includes(c.value)));
    return read();
  };
}

// ------------------------------------------------------------------ saved filters
/**
 * A map's filters and sort order, remembered in localStorage under `key`. Save only what differs
 * from the defaults, or in a way that new options still get theirs, so later data isn't hidden.
 */
export function savedFilters(key) {
  return {
    /** The saved object, or {} if there is none (or it is unreadable). */
    read() {
      try {
        const v = JSON.parse(localStorage.getItem(key));
        return v && typeof v === 'object' ? v : {};
      } catch {
        return {};
      }
    },
    save(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {} // storage is off: the filters just aren't remembered
    },
  };
}

/** Pick `value` in a <select> if it (still) has that option; returns the value now picked. */
export function restoreSelect(select, value) {
  if ([...select.options].some((o) => o.value === value)) select.value = value;
  return select.value;
}
