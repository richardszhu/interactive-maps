/* National Parks – every national park in the U.S., Canada and China (and every other U.S.
   National Park Service site, Canadian marine conservation area and Chinese national scenic area). */
import { parksMap } from '../shared/parks-map.js';

parksMap({
  name: 'National Parks',
  countries: ['data/us/', 'data/ca/', 'data/cn/'],
  noun: ['site', 'sites'],
  // the first is the start view; the rest jump to the parks off its edges
  jumps: [
    ['U.S. & Canada', [[25, -128], [60, -56]]],
    ['Alaska & Yukon', [[54, -168], [70, -128]]],
    ['Arctic', [[62, -141], [83, -60]]],
    ['Hawaii', [[18.9, -160.3], [22.3, -154.8]]],
    ['Caribbean', [[17.6, -67.4], [18.6, -64.5]]],
    ['Samoa', [[-14.4, -170.85], [-14.15, -169.4]]],
    ['China', [[18, 74], [53, 134]]],
    ['Guam', [[13.2, 144.5], [15.3, 145.9]]],
  ],
  stats(state) {
    const isPark = (p) => state.cats.get(p.category).main;
    const parks = state.parks.filter(isPark);
    return `${parks.length} national parks in ${state.countries.size} countries · ${state.parks.length} sites`;
  },
});
