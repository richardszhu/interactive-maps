/* National Parks of Canada – every national park, park reserve and marine conservation area, with a visited checklist. */
import { parksMap } from '../shared/parks-map.js';

parksMap({
  name: 'National Parks of Canada',
  storageKey: 'canada-parks:visited',
  officialLabel: 'Parks Canada',
  boundarySource: 'World Database on Protected Areas, from Environment and Climate Change Canada',
  // the first is the start view; the rest jump to each region
  jumps: [
    ['All of Canada', [[42, -141], [76, -52]]],
    ['Rockies & Pacific', [[48.2, -133.5], [54.5, -113]]],
    ['Prairies', [[48.9, -115], [55, -95]]],
    ['Ontario & Québec', [[41.6, -91], [51, -61]]],
    ['Atlantic', [[43.3, -67.5], [50.3, -52.5]]],
    ['North', [[57, -141], [83, -60]]],
  ],
  stats(meta, parks, visited) {
    const you = visited.length ? `you have visited ${visited.length}` : 'tick the ones you have visited';
    return `${meta.counts.park} national parks · ${meta.counts.urban + meta.counts.marine} more protected areas · ${you}`;
  },
});
