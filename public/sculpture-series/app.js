/* Sculpture Series – every known cast or version of famous sculpture series, on one map. */
import { seriesMap } from '../shared/series-map.js';

seriesMap({
  name: 'Sculpture Series',
  hashKey: 'work',
  storageKey: 'sculpture-filters',
  statusFilter: false, // few casts aren't on view: each one just says so
  noun: ['sculpture', 'sculptures'],
  itemWord: 'cast',
  statuses: {
    'on-view': { label: 'On view', long: 'On public view', style: 'solid' },
    collection: { label: 'Not on view', long: 'In a collection, not on view', style: 'faded' },
    restricted: { label: 'Private grounds', long: 'On private grounds: by invitation or appointment', style: 'dotted' },
    unverified: { label: 'Unverified', long: 'Unverified: no primary source confirms it is there', style: 'dashed' },
  },
  facts: (w) => [
    ['Year', w.year],
    ['Size', w.size],
    ['Setting', { outdoor: 'Outdoors', indoor: 'Indoors' }[w.setting]],
  ],
  stats(meta, series, works) {
    const onView = works.filter((w) => w.status === 'on-view').length;
    return `${works.length} casts of ${series.length} sculpture series · ${onView} on public view`;
  },
});
