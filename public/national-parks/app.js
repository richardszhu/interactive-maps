/* U.S. National Parks – every unit of the National Park System, with a checklist of the ones you have visited. */
import { parksMap } from '../shared/parks-map.js';

parksMap({
  name: 'U.S. National Parks',
  storageKey: 'national-parks:visited',
  officialLabel: 'nps.gov',
  boundarySource: 'National Park Service',
  otherBoundaries: 'data/boundaries-other.json',
  preserves: true,
  noun: ['site', 'sites'],
  // the first is the start view; the rest jump to the parks outside the lower 48
  jumps: [
    ['Lower 48', [[24.5, -124.5], [49.3, -67]]],
    ['Alaska', [[56.5, -163], [69, -141]]],
    ['Hawaii', [[18.9, -160.3], [22.3, -154.8]]],
    ['Caribbean', [[17.6, -67.4], [18.6, -64.5]]],
    ['American Samoa', [[-14.4, -170.85], [-14.15, -169.4]]],
    ['Guam & Saipan', [[13.2, 144.5], [15.3, 145.9]]],
  ],
  stats(meta, parks, visited) {
    const nParks = meta.counts.park;
    const vParks = visited.filter((p) => p.category === 'park').length;
    const others = visited.length - vParks;
    const you = visited.length
      ? `you have visited ${vParks} of ${nParks} national parks${others ? ` and ${others} other site${others === 1 ? '' : 's'}` : ''}`
      : 'tick the ones you have visited';
    return `${nParks} national parks · ${meta.counts.total} NPS sites · ${you}`;
  },
});
