/* Architecture Series – every building of a few famous architects and famous kinds, on one map. */
import { seriesMap } from '../shared/series-map.js';

seriesMap({
  name: 'Architecture Series',
  hashKey: 'building',
  storageKey: 'architecture-filters',
  noun: ['building', 'buildings'],
  itemWord: 'building',
  pinSize: 9,
  legendSeries: false, // the chips show the colours; 19 series would crowd the legend
  statuses: {
    standing: { label: 'Standing', long: 'Standing', style: 'solid' },
    ruins: { label: 'Ruins', long: 'Ancient remains: what survives varies from a whole arena to a few stones', style: 'faded' },
    rebuilt: { label: 'Rebuilt', long: 'Demolished and replaced on the same site', style: 'dashed' },
    demolished: { label: 'Demolished', long: 'Demolished or destroyed: the site is marked', style: 'gone' },
  },
  stats(meta, series, works) {
    const standing = works.filter((w) => w.status === 'standing').length;
    return `${works.length.toLocaleString()} buildings in ${series.length} series · ${standing.toLocaleString()} standing`;
  },
});
