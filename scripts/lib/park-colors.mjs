// One colour per type of place, the same in every country of the national parks map.
// A new country reuses these; add one only for a type that fits none of them.
export const COLORS = {
  park: '#2f7d4a', // national parks (also --park in national-parks/index.html)
  water: '#1f78b4', // seashores, lakes, rivers and marine areas
  monument: '#a0522d',
  historic: '#7b4fa8',
  preserve: '#7a8f1f',
  scenic: '#c2388b', // China's national scenic areas
  other: '#6c757d', // parkways, trails, urban parks, …
};
