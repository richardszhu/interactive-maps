// The sculpture series map's data, kept by hand: every cast or version of each series, with where it
// stands, whether you can see it, and the sources that say so. `npm run build-data:sculptures` checks
// this file and writes public/sculpture-series/data/works.json.
//
// status:
//   on-view     – on public display (outdoors, or in a museum / hotel / lobby you can walk into)
//   collection  – owned by a museum but not on display at present
//   restricted  – on private or corporate grounds: visits by invitation or appointment only
//   unverified  – listed somewhere, but no primary source confirms it is (still) there
// Versions that were destroyed, sold to an unknown buyer, are in storage or can't be confirmed are left
// out (see REMOVED).
//
// Coordinates: the sculpture itself where a source pins it (OpenStreetMap, the Fondazione Arnaldo
// Pomodoro's "Opere nel mondo" map), otherwise the building that holds it.

export const SERIES = [
  {
    id: 'spheres',
    label: 'Sphere Within Sphere',
    artist: 'Arnaldo Pomodoro',
    color: '#b8860b',
    wiki: 'Sphere_Within_Sphere',
    image: '11713 - Vatican - Cortile della Pigna (3482438956).jpg',
    about:
      'Arnaldo Pomodoro’s polished bronze spheres, cracked open to show a gear-like interior: “Sfera con sfera” (a sphere within a sphere), and the related “Sfera”, “Sfera grande” and “Rotante” spheres. He made his first in 1963; the one for Expo 67 in Montreal made them famous.',
    rule:
      'Spheres by Arnaldo Pomodoro in public places and collections, from museum collection records, the Fondazione Arnaldo Pomodoro, and news of installations. There is no complete public list: the foundation’s catalogue raisonné is behind a login.',
  },
  {
    id: 'maman',
    label: 'Maman',
    artist: 'Louise Bourgeois',
    color: '#5b6b7f',
    wiki: 'Maman_(sculpture)',
    image: 'Maman de Louise Bourgeois - Bilbao.jpg',
    about:
      'Louise Bourgeois’s spider, over 9 m tall, a tribute to her mother, a weaver. The steel original (1999) is at Tate; six bronzes were cast from it.',
    rule: 'The steel original and the edition of six bronzes, as listed by Tate when it bought the original in 2008.',
  },
  {
    id: 'thinker',
    label: 'The Thinker',
    artist: 'Auguste Rodin',
    color: '#2f7d6d',
    wiki: 'The_Thinker',
    image: 'The Thinker Rodin Phila.JPG',
    about:
      'Rodin’s seated poet-thinker, first made for the Gates of Hell. He had it enlarged to monumental size in 1903–04, and it became his best-known work.',
    rule:
      'The monumental (about 1.8 m) bronzes that are authorised: cast in Rodin’s lifetime, or for the Musée Rodin afterwards (numbered up to 12). Following T. Beentjes’s census of the casts (2019). Smaller casts, plasters, unauthorised editions and replicas are left out.',
  },
  {
    id: 'burghers',
    label: 'The Burghers of Calais',
    artist: 'Auguste Rodin',
    color: '#8a5a9e',
    wiki: 'The_Burghers_of_Calais',
    image: 'Calais mairie bourgeois de calais.jpg',
    about:
      'Six leading citizens of Calais offering their lives to Edward III to end the siege of 1347. Commissioned by Calais, unveiled in 1895.',
    rule: 'The 12 full-size bronze casts of the group (French law limits an original edition to 12).',
  },
  {
    id: 'gates',
    label: 'The Gates of Hell',
    artist: 'Auguste Rodin',
    color: '#a33b3b',
    wiki: 'The_Gates_of_Hell',
    image: "Zürich - Kunsthaus - Rodin's Höllentor IMG 7384 ShiftN.jpg",
    about:
      'A 6 m portal inspired by Dante’s Inferno, which Rodin worked on for 37 years; the Thinker and the Kiss began as figures on it. It was first cast in bronze after his death.',
    rule: 'The bronze casts (an edition of 8), all made after Rodin’s death for the Musée Rodin. The plasters are left out.',
  },
];

export const WORKS = [
  // ---------------------------------------------------------------- Sphere Within Sphere: Italy, Vatican, Monaco
  {
    id: 'vatican', series: 'spheres', title: 'Sfera con sfera', year: '1989–90', size: '4 m', setting: 'outdoor', status: 'on-view',
    place: 'Vatican Museums, Cortile della Pigna', city: 'Vatican City', country: 'Vatican City', lat: 41.90578, lon: 12.4546,
    image: 'Patio de la Piña - panoramio.jpg',
    note: 'The best known: 4 m across, in the courtyard of the Vatican Museums (you need a museum ticket).',
    sources: ['https://www.patronsvaticanmuseums.org/restoration/projects/sphere-within-sphere', 'https://www.lazienki-krolewskie.pl/en/aktualnosci/arnaldo-pomodoro-sfera-con-sfera'],
  },
  {
    id: 'monaco', series: 'spheres', title: 'Sfera con sfera', year: '1982', setting: 'outdoor', status: 'on-view',
    place: 'Chemin des Sculptures, Fontvieille (Quai Jean-Charles Rey)', city: 'Monaco', country: 'Monaco', lat: 43.72803, lon: 7.41986,
    note: 'Gold-patinated bronze on the Fontvieille sculpture path; one of three 1982–83 casts, with Dublin and Tel Aviv.',
    sources: ['https://cheminsculpturesrainier3.mc/sculptures/sfera-con-sfera/', 'https://www.lazienki-krolewskie.pl/en/aktualnosci/arnaldo-pomodoro-sfera-con-sfera'],
  },
  {
    id: 'rome-farnesina', series: 'spheres', title: 'Sfera grande', year: '1966–67', size: '3.5 m', setting: 'outdoor', status: 'on-view',
    place: 'Palazzo della Farnesina (Ministry of Foreign Affairs)', city: 'Rome', country: 'Italy', lat: 41.9356, lon: 12.45861,
    image: 'Sfera Grande, A. Pomodoro.jpg',
    note: 'The sphere made for the Italian pavilion at Expo 67 in Montreal, now on a fountain in front of the ministry.',
    sources: ['https://luoghidelcontemporaneo.cultura.gov.it/en/esplora/sfera-grande-roma_en/', 'https://commons.wikimedia.org/wiki/File:Sfera_Grande,_A._Pomodoro.jpg'],
  },
  {
    id: 'pesaro', series: 'spheres', title: 'Sfera grande', year: '1998 (cast)', setting: 'outdoor', status: 'on-view',
    place: 'Piazzale della Libertà', city: 'Pesaro', country: 'Italy', lat: 43.91414, lon: 12.91845,
    note: 'On the seafront. A 1998 bronze cast of the model that has stood in Pesaro since 1971.',
    sources: ['https://luoghidelcontemporaneo.cultura.gov.it/en/esplora/sfera-grande-pesaro_en/', 'https://www.centropagina.it/pesaro/pesaro-sfregiata-palla-pomodoro-vandali/'],
  },
  {
    id: 'milan-gallerie', series: 'spheres', title: 'Sfera grande', year: '1966', size: '3.5 m', setting: 'outdoor', status: 'on-view',
    place: 'Gallerie d’Italia, Alessandro Manzoni garden', city: 'Milan', country: 'Italy', lat: 45.46821, lon: 9.19106,
    note: 'Fiberglass, from the Agrati collection of Intesa Sanpaolo; installed in the museum’s garden in 2023.',
    sources: ['https://gallerieditalia.com/en/milan/exhibitions-and-initiatives/highlights/2023/05/09/a-new-work-of-art-in-the-garden-of-alessandro-manzoni/'],
  },
  {
    id: 'milan-novecento', series: 'spheres', title: 'Sfera n. 5', year: '1965', size: '80 cm', setting: 'indoor', status: 'on-view',
    place: 'Museo del Novecento', city: 'Milan', country: 'Italy', lat: 45.46348, lon: 9.19029,
    note: 'Bronze, on loan from the Fondazione Arnaldo Pomodoro since 2021.',
    sources: ['https://www.fondazionearnaldopomodoro.it/la-colonna-del-viaggiatore-e-la-sfera-n-5-di-arnaldo-pomodoro-al-museo-del-novecento-di-milano/'],
  },
  {
    id: 'milan-negri', series: 'spheres', title: 'Sfera di San Leo', year: '1996–2000', size: '5.5 m', setting: 'outdoor', status: 'on-view',
    place: 'Mario Negri Institute for Pharmacological Research', city: 'Milan', country: 'Italy', lat: 45.50087, lon: 9.15599,
    note: 'White fiberglass version, on loan from the foundation since 2009, in the institute’s grounds (visible from the street).',
    sources: ['https://www.fondazionearnaldopomodoro.it/pomodoro-arnaldo-sfera-di-san-leo-1996-2000/'],
  },
  {
    id: 'monza', series: 'spheres', title: 'Sfera', year: '1987 (installed)', setting: 'outdoor', status: 'on-view',
    place: 'Via Vittorio Emanuele II, by the Tribunale', city: 'Monza', country: 'Italy', lat: 45.58452, lon: 9.27614,
    note: 'A bronze split sphere the city bought in 1987, in a flowerbed by the courthouse car park. Only one source (a local newspaper) describes it.',
    sources: ['https://www.ilcittadinomb.it/news/cultura-e-tempo-libero/addio-ad-arnaldo-pomodoro-la-scultura-invisibile-davanti-al-tribunale-di-monza/'],
  },
  {
    id: 'rome-ripetta', series: 'spheres', title: 'Sfera', setting: 'indoor', status: 'on-view',
    place: 'Hotel Palazzo Ripetta', city: 'Rome', country: 'Italy', lat: 41.90859, lon: 12.47596,
    note: 'A large sphere in the hotel lobby, restored in 2022.',
    sources: ['https://www.relaischateaux.com/it/details/palazzo-ripetta/', 'https://forbes.it/2026/06/25/un-volume-fotografico-racconta-la-storia-e-larte-di-palazzo-ripetta'],
  },
  {
    id: 'rome-hilton-airport', series: 'spheres', title: 'Sfera nella sfera', setting: 'indoor', status: 'on-view',
    place: 'Hilton Rome Airport', city: 'Fiumicino', country: 'Italy', lat: 41.79141, lon: 12.25553,
    note: 'Bronze, in the hotel’s entrance hall.',
    sources: ['https://www.qualitytravel.it/hilton-rome-airport-rinnova-il-suo-design-un-omaggio-al-viaggio-tra-cielo-e-mare/168610', 'https://romeartweek.com/en/hotels/?id=31'],
  },
  {
    id: 'verona-byblos', series: 'spheres', title: 'Sfera', setting: 'indoor', status: 'on-view',
    place: 'Byblos Art Hotel Villa Amistà', city: 'San Pietro in Cariano (Verona)', country: 'Italy', lat: 45.49041, lon: 10.90176,
    note: 'In the hotel restaurant’s “Pomodoro room”. The hotel closes from mid-November to early March.',
    sources: ['https://www.byblosarthotel.com/en/news/arnaldo-pomodoro-a-life/'],
  },
  {
    id: 'venice-guggenheim', series: 'spheres', title: 'Sfera n. 3', year: '1964', size: '59 cm', setting: 'indoor', status: 'on-view',
    place: 'Peggy Guggenheim Collection', city: 'Venice', country: 'Italy', lat: 45.43084, lon: 12.33154,
    note: 'Bronze, listed by the museum as on view.',
    sources: ['https://www.guggenheim-venice.it/en/art/works/sphere-no-3/'],
  },
  {
    id: 'rome-circolo', series: 'spheres', title: 'Rotante primo sezionale n. 2', year: '1966', size: '1.2 m', status: 'restricted',
    place: 'Circolo del Ministero degli Affari Esteri', city: 'Rome', country: 'Italy', lat: 41.93539, lon: 12.47817,
    note: 'Fiberglass, on loan from the foundation since 2017, at the foreign ministry’s members’ club.',
    sources: ['https://www.fondazionearnaldopomodoro.it/pomodoro-arnaldo-rotante-primo-sezionale-n-2-1966-2-2/'],
  },
  {
    id: 'parma-barilla', series: 'spheres', title: 'Sfera con sfera', year: '1979–80', size: '2.5 m', status: 'restricted',
    place: 'Collezione Barilla di Arte Moderna (Barilla headquarters)', city: 'Parma', country: 'Italy', lat: 44.82596, lon: 10.36885,
    note: 'Bronze, in Barilla’s corporate collection: visits by invitation or appointment only.',
    sources: ['https://artsandculture.google.com/asset/sfera-con-sfera-arnaldo-pomodoro/dAGfDPITRhwygw'],
  },
  {
    id: 'milan-monumentale', series: 'spheres', title: 'Sphere on the Goglio tomb', setting: 'outdoor', status: 'unverified',
    place: 'Cimitero Monumentale, Goglio tomb', city: 'Milan', country: 'Italy', lat: 45.4861, lon: 9.17633,
    note: 'Wikimedia Commons credits this sphere to Arnaldo Pomodoro, but il Giornale credits it to his brother Giò Pomodoro.',
    sources: ['https://commons.wikimedia.org/wiki/Category:Cimitero_Monumentale_(Milan)_-_Monumento_Angelo_Goglio', 'https://www.ilgiornale.it/news/monumentale-i-tesori-delle-tombe.html'],
  },
  {
    id: 'trieste-revoltella', series: 'spheres', title: 'Sfera n. 4', year: '1964', setting: 'indoor', status: 'unverified',
    place: 'Museo Revoltella', city: 'Trieste', country: 'Italy', lat: 45.64701, lon: 13.76316,
    note: 'Recorded on Wikidata (inventory 3973), with no museum record online.',
    sources: ['https://www.wikidata.org/wiki/Q136222654'],
  },
  {
    id: 'gubbio-cappuccini', series: 'spheres', title: 'Sphere (unconfirmed)', status: 'unverified',
    place: 'Park Hotel ai Cappuccini', city: 'Gubbio', country: 'Italy', lat: 43.3575, lon: 12.56653,
    note: 'The hotel has Pomodoro works in its garden and building; Wikipedia lists a sphere, but no other source confirms one.',
    sources: ['https://en.wikipedia.org/wiki/Sphere_Within_Sphere', 'https://www.italytraveller.com/it/z/park-hotel-ai-cappuccini'],
  },
  {
    id: 'rome-gnam', series: 'spheres', title: 'Sphere (unconfirmed)', setting: 'indoor', status: 'unverified',
    place: 'Galleria Nazionale d’Arte Moderna e Contemporanea', city: 'Rome', country: 'Italy', lat: 41.91709, lon: 12.48257,
    note: 'Listed by Wikipedia; the gallery holds work by Pomodoro, but no record of a sphere was found.',
    sources: ['https://en.wikipedia.org/wiki/Sphere_Within_Sphere'],
  },

  // ---------------------------------------------------------------- Sphere Within Sphere: rest of Europe
  {
    id: 'dublin', series: 'spheres', title: 'Sfera con sfera', year: '1982–83', size: '≈2 m', setting: 'outdoor', status: 'on-view',
    place: 'Trinity College, Eavan Boland Library', city: 'Dublin', country: 'Ireland', lat: 53.3438, lon: -6.2559,
    image: "Arnaldo Pomodoro's 'Sfera con Sfera' at The Berkeley Library, Trinity College Dublin.JPG",
    note: 'Bronze, given by the artist, outside the library formerly called the Berkeley Library.',
    sources: ['https://www.tcd.ie/artcollections/engage/art-on-campus/arnaldo-pomodoro-sfera-con-sfera-bronze/'],
  },
  {
    id: 'warsaw', series: 'spheres', title: 'Sfera con sfera', year: '1979–80', size: '2.5 m', setting: 'outdoor', status: 'on-view',
    place: 'Royal Łazienki Museum, Modernist Garden by the New Orangery', city: 'Warsaw', country: 'Poland', lat: 52.2121, lon: 21.03317,
    image: 'Kula w kuli łazienki królewskie.jpg',
    note: 'Fiberglass, on loan from the Fondazione Arnaldo Pomodoro until July 2027.',
    sources: ['https://www.lazienki-krolewskie.pl/pl/wydarzenia/arnaldo-pomodoro-sfera-con-sfera'],
  },
  {
    id: 'barcelona-sunol', series: 'spheres', title: 'Rotante massimo III', year: '1967–68', size: '80 cm', setting: 'indoor', status: 'on-view',
    place: 'Fundació Suñol', city: 'Barcelona', country: 'Spain', lat: 41.38279, lon: 2.12653,
    note: 'Bronze. The foundation shows its collection in rotating exhibitions and booked tours of its store.',
    sources: ['https://www.fundaciosunol.org/en/obra/rotante-massimo-iii/'],
  },
  {
    id: 'rotterdam-boijmans', series: 'spheres', title: 'Sfera no. 6', year: '1963–65', size: '1.2 m', setting: 'indoor', status: 'collection',
    place: 'Museum Boijmans Van Beuningen', city: 'Rotterdam', country: 'Netherlands', lat: 51.91413, lon: 4.47327,
    note: 'Polished bronze, bought in 1967. The museum building is closed for renovation.',
    sources: ['https://www.boijmans.nl/en/collection/artworks/40615/sfera-no-6'],
  },

  // ---------------------------------------------------------------- Sphere Within Sphere: Asia
  {
    id: 'hakone', series: 'spheres', title: 'Sfera con sfera', year: '1978–80', size: '2.5 m', setting: 'outdoor', status: 'on-view',
    place: 'Hakone Open-Air Museum', city: 'Hakone', country: 'Japan', lat: 35.24392, lon: 139.05221,
    note: 'Bronze, in the museum’s sculpture park.',
    sources: ['https://www.hakone-oam.or.jp/en/permanent/outdoor'],
  },
  {
    id: 'tel-aviv', series: 'spheres', title: 'Sfera con sfera', year: '1984', setting: 'outdoor', status: 'on-view',
    place: 'Tel Aviv University, George S. Wise Senate Building', city: 'Tel Aviv', country: 'Israel', lat: 32.1113, lon: 34.80516,
    image: 'Pomodoro SferaconSfera TAU-3.jpg',
    note: 'Bronze; one of three 1982–83 casts, with Dublin and Monaco.',
    sources: ['https://english.tau.ac.il/node/884', 'https://www.lazienki-krolewskie.pl/en/aktualnosci/arnaldo-pomodoro-sfera-con-sfera'],
  },
  {
    id: 'kushiro', series: 'spheres', title: 'Sfera', year: '1989–90', size: '2 m', setting: 'outdoor', status: 'on-view',
    place: 'Hokkaido Museum of Art, Kushiro', city: 'Kushiro', country: 'Japan', lat: 42.98279, lon: 144.37982,
    note: 'Bronze, an outdoor monument of the museum (Wikipedia calls it the Kushiro City Museum).',
    sources: ['https://artplatform.go.jp/collections/W772457'],
  },
  {
    id: 'miyazaki', series: 'spheres', title: 'Sfera con sfera', year: '1963', size: '1 m', setting: 'indoor', status: 'on-view',
    place: 'Miyazaki Prefectural Art Museum', city: 'Miyazaki', country: 'Japan', lat: 31.93426, lon: 131.41918,
    note: 'Bronze artist’s proof, shown in the museum’s rotating collection displays, so not always on view.',
    sources: ['https://artplatform.go.jp/collections/W357281'],
  },
  {
    id: 'tehran-tmoca', series: 'spheres', title: 'Rotante primo sezionale n. 3', year: '1967–75', setting: 'outdoor', status: 'on-view',
    place: 'Tehran Museum of Contemporary Art, front garden', city: 'Tehran', country: 'Iran', lat: 35.7113, lon: 51.39049,
    note: 'Restored in 2015 with the foundation’s help.',
    sources: ['https://www.fondazionearnaldopomodoro.it/dusting-the-earth-cerimonia-di-presentazione-del-restauro-di-rotante-primo-sezionale-di-arnaldo-pomodoro-al-moca-di-tehran/'],
  },
  {
    id: 'tehran-time-museum', series: 'spheres', title: 'Sfera grande', year: '1974', size: '≈3 m', setting: 'outdoor', status: 'on-view',
    place: 'Time Museum (Dafineh), courtyard', city: 'Tehran', country: 'Iran', lat: 35.80548, lon: 51.4199,
    note: 'Formerly in Eram Park; restored and unveiled in the museum courtyard in August 2026.',
    sources: ['https://www.tehrantimes.com/news/529333/Restored-Pomodoro-sphere-unveiled-at-Tehran-museum'],
  },
  {
    id: 'amada', series: 'spheres', title: 'Sfera con sfera', year: '1991', setting: 'outdoor', status: 'restricted',
    place: 'Amada Co. headquarters', city: 'Isehara', country: 'Japan', lat: 35.41745, lon: 139.33942,
    note: 'A 1991 cast owned by the machine-tool maker Amada. Whether it stands at its Isehara headquarters or its Fujinomiya works is unclear.',
    sources: ['https://www.lazienki-krolewskie.pl/en/aktualnosci/arnaldo-pomodoro-sfera-con-sfera'],
  },

  // ---------------------------------------------------------------- Sphere Within Sphere: United States
  {
    id: 'un-new-york', series: 'spheres', title: 'Sphere Within Sphere', year: '1996 (gift)', size: '3.3 m', setting: 'outdoor', status: 'on-view',
    place: 'United Nations Headquarters, Visitors’ Plaza',
    image: 'Bronze reflection - Flickr - LANSA301.jpg', city: 'New York', country: 'United States', lat: 40.75088, lon: -73.96757,
    note: 'A gift from Italy, unveiled in 1996; the artist’s proof of the 1991 cast.',
    sources: ['https://www.un.org/ungifts/node/343', 'https://press.un.org/en/1996/19961120.note5389.html'],
  },
  {
    id: 'hirshhorn', series: 'spheres', title: 'Sphere No. 6 (Sphere Within Sphere)', year: '1963–65', size: '1.2 m', setting: 'outdoor', status: 'on-view',
    place: 'Hirshhorn Museum and Sculpture Garden', city: 'Washington, D.C.', country: 'United States', lat: 38.88822, lon: -77.02297,
    image: 'Arnaldo Pomodoro Sculpture.jpg',
    note: 'Bronze, in the Sculpture Garden, which reopened in October 2026 after its redesign.',
    sources: ['https://hirshhorn.si.edu/wp-content/themes/Hirshhorn_Mobile/collection_tour.php', 'https://www.wikidata.org/wiki/Q29838279'],
  },
  {
    id: 'des-moines', series: 'spheres', title: 'Sphere Within a Sphere', year: '1999', size: '≈3.4 m', setting: 'outdoor', status: 'on-view',
    place: 'American Republic Insurance Company headquarters', city: 'Des Moines', country: 'United States', lat: 41.58982, lon: -93.62529,
    note: 'An 18,000 lb bronze that turns on its axis, at the building entrance.',
    sources: ['https://dsmpublicartfoundation.org/public-art/sphere-within-a-sphere/'],
  },
  {
    id: 'berkeley', series: 'spheres', title: 'Sphere Within a Sphere', year: '1969', setting: 'outdoor', status: 'on-view',
    place: 'UC Berkeley, Crescent Lawn (BAMPFA collection)', city: 'Berkeley', country: 'United States', lat: 37.87056, lon: -122.26542,
    note: 'On the Crescent Lawn at the west entrance of the campus, next to Calder’s Hawk for Peace.',
    sources: ['https://bampfa.org/press/bampfa-installs-mark-di-suvero-sculpture-uc-berkeley-campus'],
  },
  {
    id: 'san-diego', series: 'spheres', title: 'Rotating Sphere with Interior Space', year: '1967', size: '60 cm', setting: 'indoor', status: 'on-view',
    place: 'The San Diego Museum of Art', city: 'San Diego', country: 'United States', lat: 32.73219, lon: -117.15043,
    note: 'Bronze, bought in 1968; the museum’s record doesn’t say whether it is on display.',
    sources: ['https://collection.sdmart.org/objects-1/info/2306'],
  },
  {
    id: 'dallas', series: 'spheres', title: 'Rotante massimo III', year: '1968', size: '80 cm', status: 'on-view',
    place: 'Dallas Museum of Art, Rose Family Sculpture Terrace', city: 'Dallas', country: 'United States', lat: 32.78758, lon: -96.80085,
    note: 'Bronze, on view on the level 2 sculpture terrace.',
    sources: ['https://dma.org/art/collection/object/3163508'],
  },
  {
    id: 'princeton', series: 'spheres', title: 'Sphere VI', year: '1966', size: '1.2 m', setting: 'indoor', status: 'on-view',
    place: 'Princeton University, near Fine Hall (Putnam Collection)', city: 'Princeton', country: 'United States', lat: 40.34579, lon: -74.65239,
    note: 'Polished bronze from the campus’s Putnam Collection; it first stood in a dormitory courtyard.',
    sources: ['https://artmuseum.princeton.edu/art/collections/objects/31413'],
  },
  {
    id: 'mount-sinai', series: 'spheres', title: 'Sfera grande', setting: 'outdoor', status: 'on-view',
    place: 'Mount Sinai Hospital, Nathan Cummings Plaza', city: 'New York', country: 'United States', lat: 40.79024, lon: -73.95333,
    note: 'On the Fifth Avenue side of the Guggenheim Pavilion.',
    sources: ['https://icahn.mssm.edu/files/ISMMS/Assets/About%20the%20School/Academic%20IT%20(AIT)/MS%20Journal%20Art%2072_6_pages_413_417.pdf'],
  },
  {
    id: 'ann-arbor', series: 'spheres', title: 'Sfera', year: '1983', size: '1 m', status: 'on-view',
    place: 'University of Michigan Museum of Art', city: 'Ann Arbor', country: 'United States', lat: 42.27559, lon: -83.73978,
    note: 'Bronze, given in 2019; the museum’s record doesn’t say whether it is on display.',
    sources: ['https://umma.umich.edu/objects/sfera-2019-2-181/'],
  },
  {
    id: 'de-young', series: 'spheres', title: 'Sfera con sfera (Sphere No. 2)', year: '1963', size: '1 m', status: 'collection',
    place: 'de Young Museum', city: 'San Francisco', country: 'United States', lat: 37.77154, lon: -122.46867,
    note: 'Bronze, given in 2014; listed by the museum as not on view.',
    sources: ['https://www.famsf.org/artworks/sfera-con-sfera-sphere-no-2'],
  },
  {
    id: 'milwaukee', series: 'spheres', title: 'Sphere No. 5', year: '1965', size: '84 cm', setting: 'indoor', status: 'collection',
    place: 'Milwaukee Art Museum', city: 'Milwaukee', country: 'United States', lat: 43.0401, lon: -87.89702,
    note: 'Bronze; listed by the museum as not on view.',
    sources: ['https://collection.mam.org/details.php?id=9177'],
  },
  {
    id: 'chicago', series: 'spheres', title: 'Rotating with Central Perforation', year: '1966', size: '60 cm', setting: 'indoor', status: 'collection',
    place: 'Art Institute of Chicago', city: 'Chicago', country: 'United States', lat: 41.87966, lon: -87.62373,
    note: 'Listed by the museum as not on view.',
    sources: ['https://www.artic.edu/artworks/30346'],
  },
  {
    id: 'richmond', series: 'spheres', title: 'Rotating Sphere', year: '1968–69', size: '1.9 m', status: 'collection',
    place: 'Virginia Museum of Fine Arts', city: 'Richmond', country: 'United States', lat: 37.55604, lon: -77.47479,
    note: 'Bronze, 3,900 lb; listed by the museum as not on view.',
    sources: ['https://www.vmfa.museum/artworks/rotating-sphere-74348'],
  },
  {
    id: 'worcester', series: 'spheres', title: 'Rotante dal foro centrale', year: '1966', size: '2 m', status: 'collection',
    place: 'Worcester Art Museum', city: 'Worcester', country: 'United States', lat: 42.27314, lon: -71.80199,
    note: 'Bronze; listed by the museum as not on view.',
    sources: ['https://worcester.emuseum.com/objects/18102/rotante-dal-foro-centrale'],
  },
  {
    id: 'moma', series: 'spheres', title: 'Sphere, I', year: '1963', size: '1.1 m', setting: 'indoor', status: 'collection',
    place: 'Museum of Modern Art', city: 'New York', country: 'United States', lat: 40.76147, lon: -73.97762,
    note: 'Bronze; listed by the museum as not on view.',
    sources: ['https://www.moma.org/collection/works/82007'],
  },
  {
    id: 'indianapolis-cts', series: 'spheres', title: 'Sphere (unconfirmed)', status: 'unverified',
    place: 'Christian Theological Seminary', city: 'Indianapolis', country: 'United States', lat: 39.83315, lon: -86.17835,
    note: 'Listed by Wikipedia and pinned on the foundation’s map, but no source confirms a sphere is there today.',
    sources: ['https://en.wikipedia.org/wiki/Sphere_Within_Sphere'],
  },
  {
    id: 'columbus', series: 'spheres', title: 'Sphere (unconfirmed)', status: 'unverified',
    place: 'Columbus Museum of Art', city: 'Columbus', country: 'United States', lat: 39.96416, lon: -82.98771,
    note: 'Listed by Wikipedia and pinned on the foundation’s map, but the museum has no online record of a sphere.',
    sources: ['https://en.wikipedia.org/wiki/Sphere_Within_Sphere'],
  },

  // ---------------------------------------------------------------- Maman
  {
    id: 'maman-tate', series: 'maman', title: 'Maman (steel original)', year: '1999', size: '9.27 m', status: 'collection',
    image: 'Louise Bourgeois & St Pauls (1805146867).jpg',
    place: 'Tate', city: 'London', country: 'United Kingdom', lat: 51.5078, lon: -0.0994,
    note: 'The steel and marble original, made for the opening of Tate Modern’s Turbine Hall in 2000 and bought by Tate in 2008. It is often lent out rather than on show in London.',
    sources: ['https://www.tate.org.uk/press/press-releases/tate-acquires-louise-bourgeoiss-giant-spider-maman'],
  },
  {
    id: 'maman-ottawa', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'outdoor', status: 'on-view',
    place: 'National Gallery of Canada, plaza',
    image: 'Giant spider strikes again!.jpg', city: 'Ottawa', country: 'Canada', lat: 45.42954, lon: -75.69891,
    note: 'Bronze, bought in 2004 for $3.2 million, on the plaza outside the gallery.',
    sources: ['https://en.wikipedia.org/wiki/Maman_(sculpture)', 'https://www.tate.org.uk/press/press-releases/tate-acquires-louise-bourgeoiss-giant-spider-maman'],
  },
  {
    id: 'maman-bilbao', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'outdoor', status: 'on-view',
    image: 'Maman de Louise Bourgeois - Bilbao.jpg',
    place: 'Guggenheim Museum Bilbao', city: 'Bilbao', country: 'Spain', lat: 43.26861, lon: -2.93389,
    note: 'Bronze, by the river beside the museum.',
    sources: ['https://www.guggenheim-bilbao.eus/en/the-collection/works/maman', 'https://www.tate.org.uk/press/press-releases/tate-acquires-louise-bourgeoiss-giant-spider-maman'],
  },
  {
    id: 'maman-tokyo', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'outdoor', status: 'on-view',
    place: 'Roppongi Hills, Mori Tower', city: 'Tokyo', country: 'Japan', lat: 35.66056, lon: 139.72917,
    note: 'Bronze, at the foot of Mori Tower, outside the Mori Art Museum.',
    sources: ['https://www.tate.org.uk/press/press-releases/tate-acquires-louise-bourgeoiss-giant-spider-maman', 'https://en.wikipedia.org/wiki/Maman_(sculpture)'],
  },
  {
    id: 'maman-bentonville', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'outdoor', status: 'on-view',
    place: 'Crystal Bridges Museum of American Art', city: 'Bentonville', country: 'United States', lat: 36.38217, lon: -94.2038,
    note: 'Bronze, bought in 2015.',
    sources: ['https://en.wikipedia.org/wiki/Maman_(sculpture)', 'https://www.artnews.com/art-news/artists/louise-bourgeois-spider-sculptures-history-1202687603/'],
  },
  {
    id: 'maman-hoam', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'outdoor', status: 'on-view',
    place: 'Ho-Am Art Museum (Leeum collection)', city: 'Yongin', country: 'South Korea', lat: 37.29472, lon: 127.19139,
    note: 'Bronze, owned by Leeum. It stood in Leeum’s courtyard in Seoul until 2021, when it moved to the Ho-Am Art Museum.',
    sources: ['https://www.leeumhoam.org/leeum/collection/traditional/209', 'https://www.koreatimes.co.kr/www/culture/2021/12/262_321185.html'],
  },
  {
    id: 'maman-doha', series: 'maman', title: 'Maman', year: '1999', size: '9.27 m', setting: 'indoor', status: 'on-view',
    place: 'Qatar National Convention Centre', city: 'Doha', country: 'Qatar', lat: 25.32221, lon: 51.43771,
    note: 'Bronze, owned by Qatar Museums, inside the convention centre.',
    sources: ['http://www.qm.org.qa/en/project/maman-louise-bourgeois'],
  },

  // ---------------------------------------------------------------- Rodin: The Thinker, The Burghers of Calais, The Gates of Hell
  { id: "thinker-louisville", series: "thinker", title: "The Thinker", year: "1903–04", size: "1.8 m", setting: "outdoor", status: "on-view", place: "University of Louisville, Grawemeyer Hall (front lawn), Belknap Campus", city: "Louisville", country: "United States", lat: 38.21508, lon: -85.76043, image: "Grawhallul.jpg", note: "The first monumental bronze (Hébrard, lost wax), shown at the 1904 St. Louis World’s Fair; on the lawn of Grawemeyer Hall since 1949.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures", "http://louisville.edu/uofltoday/campus-news/fact-sheet-the-thinker-at-the-university-of-louisville"] },
  { id: "thinker-detroit", series: "thinker", title: "The Thinker", year: "1904", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Detroit Institute of Arts, Woodward Avenue entrance", city: "Detroit", country: "United States", lat: 42.3591, lon: -83.06529, image: "Detroit Institute of Arts January 2015 04.jpg", note: "Cast in Rodin’s lifetime for the Lübeck collector Max Linde; outside the museum’s Woodward Avenue entrance.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://dia.org/collection/thinker-58666"] },
  { id: "thinker-paris-biron", series: "thinker", title: "The Thinker", year: "1904", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Musée Rodin, Garden of the Hôtel Biron", city: "Paris", country: "France", lat: 48.85561, lon: 2.31551, image: "L'allée du Penseur de Rodin.JPG", note: "The Panthéon cast: it stood in front of the Panthéon from 1906 and moved to the Musée Rodin’s garden in 1922.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://www.musee-rodin.fr/en/musee/collections/oeuvres/thinker", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm"] },
  { id: "thinker-copenhagen", series: "thinker", title: "The Thinker", year: "1904", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Ny Carlsberg Glyptotek", city: "Copenhagen", country: "Denmark", lat: 55.67208, lon: 12.57125, image: "Ny Carlsberg Glyptotek - The Thinker.jpg", note: "The second Hébrard lost-wax cast, made in Rodin’s lifetime.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures"] },
  { id: "thinker-buenos-aires", series: "thinker", title: "The Thinker", year: "1906–07", size: "1.8 m", setting: "outdoor", status: "on-view", place: "City of Buenos Aires, Plaza del Congreso", city: "Buenos Aires", country: "Argentina", lat: -34.60952, lon: -58.38837, image: "Escultura El Pensador - Rodin.jpg", note: "Bought from Rodin in 1907; in the Plaza del Congreso, facing the Congress building.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures"] },
  { id: "thinker-waldemarsudde", series: "thinker", title: "The Thinker", year: "1908–09", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Prins Eugens Waldemarsudde, Garden", city: "Stockholm", country: "Sweden", lat: 59.31985, lon: 18.11326, image: "Tänkaren 2006.jpg", note: "Ordered from Rodin by Prince Eugen of Sweden and delivered in 1909; in the garden of his former home, now a museum.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures"] },
  { id: "thinker-san-francisco", series: "thinker", title: "The Thinker", year: "c.1904–1915", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Fine Arts Museums of San Francisco, Legion of Honor, Court of Honor", city: "San Francisco", country: "United States", lat: 37.78472, lon: -122.50049, image: "Legion thinker2.jpg", note: "Bought in 1915 by Alma de Bretteville Spreckels, the museum’s founder; in the Court of Honor.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://www.famsf.org/artworks/the-thinker"] },
  { id: "thinker-cleveland", series: "thinker", title: "The Thinker", year: "1916", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Cleveland Museum of Art, South entrance", city: "Cleveland", country: "United States", lat: 41.5083, lon: -81.61155, image: "Clevelandart 1917.42.jpg", note: "Bought from Rodin in 1916. A bomb damaged it in 1970, and the museum shows it unrepaired.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://www.clevelandart.org/art/1917.42"] },
  { id: "thinker-meudon", series: "thinker", title: "The Thinker", year: "1917–18", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Musée Rodin – Meudon (Villa des Brillants), Tomb of Auguste and Rose Rodin", city: "Meudon", country: "France", lat: 48.81507, lon: 2.25093, image: "Tombe de Rodin.JPG", note: "On the tomb of Rodin and Rose Beuret at his home in Meudon, cast around the time of his death.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures"] },
  { id: "thinker-philadelphia", series: "thinker", title: "The Thinker", year: "1919", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Rodin Museum (Philadelphia Museum of Art), Entrance gate / Dorrance H. Hamilton Garden", city: "Philadelphia", country: "United States", lat: 39.96155, lon: -75.17444, image: "The Thinker Rodin Phila.JPG", note: "A gift of Jules Mastbaum, the founder of the Rodin Museum; at the entrance gate.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://rodinmuseum.org/collection/object/103355"] },
  { id: "thinker-kyoto", series: "thinker", title: "The Thinker", year: "1923", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Kyoto National Museum, Fountain garden", city: "Kyoto", country: "Japan", lat: 34.99, lon: 135.77232, image: "At Kyoto 2024 526.jpg", note: "An authorised posthumous cast, in the museum’s garden.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://www.kyohaku.go.jp/eng/tenji/yagai/hunsui/item01.html"] },
  { id: "thinker-laeken", series: "thinker", title: "The Thinker", year: "1926", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Laeken Cemetery, Tomb of Jef Dillen", city: "Brussels (Laeken)", country: "Belgium", lat: 50.88009, lon: 4.3546, image: "Rodin The Thinker Laeken cemetery.jpg", note: "On the grave of Jef Dillen in Laeken Cemetery, Brussels, since 1927.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm"] },
  { id: "thinker-tokyo", series: "thinker", title: "The Thinker", year: "1926", size: "1.8 m", setting: "outdoor", status: "on-view", place: "National Museum of Western Art, Forecourt", city: "Tokyo", country: "Japan", lat: 35.71555, lon: 139.77594, image: "The Thinker in Ueno.jpg", note: "From the Matsukata collection; in the museum’s forecourt.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://collection.nmwa.go.jp/en/S.1959-0040.html"] },
  { id: "thinker-baltimore", series: "thinker", title: "The Thinker", year: "1928", size: "1.8 m", setting: "indoor", status: "on-view", place: "Baltimore Museum of Art", city: "Baltimore", country: "United States", lat: 39.32582, lon: -76.61972, note: "Given by the Baltimore collector Jacob Epstein; now indoors in the Antioch Court.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://collection.artbma.org/objects/37068/the-thinker"] },
  { id: "thinker-columbia", series: "thinker", title: "The Thinker", year: "1930", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Columbia University, Philosophy Hall lawn, Morningside Heights campus", city: "New York", country: "United States", lat: 40.80738, lon: -73.96098, image: "\"The Thinker\" statue at Columbia University IMG 0936.JPG", note: "On the lawn of Philosophy Hall.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures"] },
  { id: "thinker-moscow", series: "thinker", title: "The Thinker", year: "1942?", size: "1.8 m", status: "collection", place: "Pushkin State Museum of Fine Arts", city: "Moscow", country: "Russia", lat: 55.74703, lon: 37.60603, note: "An authorised Alexis Rudier cast in the Pushkin Museum’s collection; where it is displayed could not be confirmed.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20070928020412id_/http://www.penseur.org/lists/alexis.htm"] },
  { id: "thinker-kansas-city", series: "thinker", title: "The Thinker", year: "probably c.1949", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Nelson-Atkins Museum of Art, Donald J. Hall Sculpture Park", city: "Kansas City", country: "United States", lat: 39.0444, lon: -94.58099, note: "In the Donald J. Hall Sculpture Park.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://art.nelson-atkins.org/objects/56316/the-thinker"] },
  { id: "thinker-shizuoka", series: "thinker", title: "The Thinker", year: "1965", size: "1.8 m", setting: "indoor", status: "on-view", place: "Shizuoka Prefectural Museum of Art, Rodin Wing", city: "Shizuoka", country: "Japan", lat: 34.99226, lon: 138.44528, note: "Georges Rudier cast 8/12 (1965), in the museum’s Rodin Wing.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "https://en.wikipedia.org/wiki/List_of_The_Thinker_sculptures", "http://web.archive.org/web/20190920191013id_/https://www.kentfineart.net/auguste-rodin-thinker", "http://web.archive.org/web/20150421220638id_/http://www.penseur.org:80/lists/georges.htm"] },
  { id: "thinker-bielefeld", series: "thinker", title: "The Thinker", year: "1966–68", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Kunsthalle Bielefeld", city: "Bielefeld", country: "Germany", lat: 52.01811, lon: 8.52586, image: "Le Penseur by Rodin (Kunsthalle Bielefeld) 2014-04-10.JPG", note: "Georges Rudier cast 9/12, in the sculpture park by the Kunsthalle.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20150421220638id_/http://www.penseur.org:80/lists/georges.htm"] },
  { id: "thinker-stanford", series: "thinker", title: "The Thinker", year: "1968 or 1972", size: "1.8 m", setting: "indoor", status: "on-view", place: "Iris & B. Gerald Cantor Center for Visual Arts, Stanford University", city: "Stanford", country: "United States", lat: 37.43298, lon: -122.17084, note: "Georges Rudier cast 10/12, shown indoors at the Cantor Arts Center.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20150421220638id_/http://www.penseur.org:80/lists/georges.htm", "https://clintonwhitehouse3.archives.gov/WH/Tours/Garden_Exhibit7/thinker.html", "https://stanforddaily.com/?p=1055256"] },
  { id: "thinker-pasadena", series: "thinker", title: "The Thinker", year: "1968–69", size: "1.8 m", setting: "outdoor", status: "on-view", place: "Norton Simon Museum, Sculpture garden / front", city: "Pasadena", country: "United States", lat: 34.14605, lon: -118.15853, image: "The Thinker (Norton Simon Museum).jpg", note: "Georges Rudier cast 11/12, at the front of the museum.", sources: ["https://pure.uva.nl/ws/files/32106115/8.pdf", "http://web.archive.org/web/20150421220638id_/http://www.penseur.org:80/lists/georges.htm", "https://www.nortonsimon.org/art/detail/M.1970.2.S"] },
  { id: "burghers-calais", series: "burghers", title: "The Burghers of Calais", year: "1895", size: "2.2 m", setting: "outdoor", status: "on-view", place: "City of Calais, In front of the Hôtel de Ville", city: "Calais", country: "France", lat: 50.95235, lon: 1.85344, image: "Calais mairie bourgeois de calais.jpg", note: "The original commission, unveiled in 1895 in front of the town hall, where the story it tells took place.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-copenhagen", series: "burghers", title: "The Burghers of Calais", year: "1903", size: "2.2 m", status: "on-view", place: "Ny Carlsberg Glyptotek", city: "Copenhagen", country: "Denmark", lat: 55.6725, lon: 12.57194, note: "The second cast (1903), at the Ny Carlsberg Glyptotek.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-mariemont", series: "burghers", title: "The Burghers of Calais", year: "1905", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Musée royal de Mariemont, Park of Mariemont", city: "Morlanwelz", country: "Belgium", lat: 50.46558, lon: 4.23172, note: "The third cast (1905), in the park of the Musée royal de Mariemont. It was lent to the city of Mons in 2024.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.rtbf.be/article/a-mons-une-colossale-sculpture-de-rodin-sejournera-pendant-plusieurs-mois-11351807"] },
  { id: "burghers-london", series: "burghers", title: "The Burghers of Calais", year: "1908", size: "2.2 m", setting: "outdoor", status: "on-view", place: "UK Parliament (Victoria Tower Gardens), Victoria Tower Gardens, Westminster", city: "London", country: "United Kingdom", lat: 51.49748, lon: -0.12491, note: "The fourth cast, bought by the British government in 1911; in Victoria Tower Gardens beside Parliament.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-philadelphia", series: "burghers", title: "The Burghers of Calais", year: "1925", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Rodin Museum (Philadelphia Museum of Art)", city: "Philadelphia", country: "United States", lat: 39.96172, lon: -75.17395, note: "Back in the museum’s east garden since 2012.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-paris", series: "burghers", title: "The Burghers of Calais", year: "1926", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Musée Rodin, Sculpture garden, Hôtel Biron", city: "Paris", country: "France", lat: 48.85573, lon: 2.31638, note: "In the Musée Rodin’s garden.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-basel", series: "burghers", title: "The Burghers of Calais", year: "1943", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Kunstmuseum Basel, Courtyard", city: "Basel", country: "Switzerland", lat: 47.55409, lon: 7.59423, note: "In the courtyard of the Kunstmuseum.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-washington", series: "burghers", title: "The Burghers of Calais", year: "1943", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Hirshhorn Museum and Sculpture Garden (Smithsonian), Sculpture Garden", city: "Washington, D.C.", country: "United States", lat: 38.8882, lon: -77.023, image: "The Burghers of Calais - Hirshhorn Sculpture Garden.JPG", note: "In the Hirshhorn’s Sculpture Garden.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-tokyo", series: "burghers", title: "The Burghers of Calais", year: "1953", size: "2.2 m", setting: "outdoor", status: "on-view", place: "National Museum of Western Art, Forecourt", city: "Tokyo", country: "Japan", lat: 35.71555, lon: 139.77594, note: "A Georges Rudier cast from the Matsukata collection, in the museum’s forecourt.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://collection.nmwa.go.jp/en/S.1959-0008.html"] },
  { id: "burghers-pasadena", series: "burghers", title: "The Burghers of Calais", year: "1968", size: "2.2 m", setting: "outdoor", status: "on-view", place: "Norton Simon Museum", city: "Pasadena", country: "United States", lat: 34.14626, lon: -118.15872, note: "Cast 10/12, at the museum’s main entrance.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "burghers-new-york", series: "burghers", title: "The Burghers of Calais", year: "1985", size: "2.2 m", setting: "indoor", status: "on-view", place: "Metropolitan Museum of Art", city: "New York", country: "United States", lat: 40.7794, lon: -73.9631, image: "Bourgeoiscalais-Met.jpg", note: "Cast 11, a gift of the Cantor Foundation in 1989.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.metmuseum.org/art/collection/search/191803"] },
  { id: "burghers-seoul", series: "burghers", title: "The Burghers of Calais", year: "1995", size: "2.2 m", setting: "indoor", status: "on-view", place: "Samsung Foundation of Culture (ex-Plateau/Rodin Gallery), Leeum Museum of Art", city: "Seoul", country: "South Korea", lat: 37.53797, lon: 126.99949, note: "The twelfth and last cast (1995), back on view at the Leeum since 2025 after nine years in storage.", sources: ["https://en.wikipedia.org/wiki/The_Burghers_of_Calais", "https://fr.wikipedia.org/wiki/Les_Bourgeois_de_Calais", "https://www.musee-rodin.fr/en/museum/institution/original-bronze-casts", "https://www.inquirer.com/arts/rodin-museum-reinstallation-hands-philadelphia-20220223.html"] },
  { id: "gates-philadelphia", series: "gates", title: "The Gates of Hell", year: "1926–28", size: "6.4 m", setting: "outdoor", status: "on-view", place: "Rodin Museum (Philadelphia Museum of Art), Entrance portal", city: "Philadelphia", country: "United States", lat: 39.96186, lon: -75.17404, note: "The first bronze cast, commissioned by Jules Mastbaum; it forms the entrance portal of the Rodin Museum.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://artplatform.go.jp/collections/W533271", "https://www.seoul.co.kr/news/1999/05/13/19990513015001"] },
  { id: "gates-paris", series: "gates", title: "The Gates of Hell", year: "1928", size: "6.4 m", setting: "outdoor", status: "on-view", place: "Musée Rodin, Sculpture garden, Hôtel Biron", city: "Paris", country: "France", lat: 48.85546, lon: 2.31673, note: "The second cast, in the Musée Rodin’s garden.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://www.musee-rodin.fr/en/musee/collections/oeuvres/gates-hell"] },
  { id: "gates-tokyo", series: "gates", title: "The Gates of Hell", year: "1930–33", size: "6.4 m", setting: "outdoor", status: "on-view", place: "National Museum of Western Art, Forecourt", city: "Tokyo", country: "Japan", lat: 35.71555, lon: 139.77594, note: "The third cast, from the Matsukata collection, in the museum’s forecourt.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://collection.nmwa.go.jp/en/S.1959-0045.html"] },
  { id: "gates-zurich", series: "gates", title: "The Gates of Hell", year: "1942–47", size: "6.4 m", setting: "outdoor", status: "on-view", place: "Kunsthaus Zürich, Beside the entrance, Heimplatz", city: "Zürich", country: "Switzerland", lat: 47.37045, lon: 8.54816, image: "Zürich - Kunsthaus - Rodin's Höllentor IMG 7384 ShiftN.jpg", note: "The fourth cast, ordered in 1942 for Hitler’s planned museum in Linz and bought by the Kunsthaus in 1949; beside the entrance.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://collection.kunsthaus.ch/en/collection/item/2070"] },
  { id: "gates-stanford", series: "gates", title: "The Gates of Hell", year: "1977–81", size: "6.4 m", setting: "outdoor", status: "on-view", place: "Iris & B. Gerald Cantor Center for Visual Arts, Stanford University, Rodin Sculpture Garden", city: "Stanford", country: "United States", lat: 37.43249, lon: -122.1708, note: "Cast no. 5 (Coubertin), in the Rodin Sculpture Garden.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "http://cantorcollection.stanford.edu/Obj1619?sid=2300&x=31839"] },
  { id: "gates-shizuoka", series: "gates", title: "The Gates of Hell", year: "1992", size: "6.4 m", setting: "indoor", status: "on-view", place: "Shizuoka Prefectural Museum of Art, Rodin Wing", city: "Shizuoka", country: "Japan", lat: 34.99226, lon: 138.44528, note: "Cast 6/8 (Coubertin, 1992), indoors in the museum’s Rodin Wing.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://artplatform.go.jp/collections/W533271", "https://www.seoul.co.kr/news/1999/05/13/19990513015001"] },
  { id: "gates-mexico", series: "gates", title: "The Gates of Hell", year: "before 2016", size: "6.4 m", setting: "indoor", status: "on-view", place: "Museo Soumaya, Plaza Carso", city: "Mexico City", country: "Mexico", lat: 19.4407, lon: -99.2046, image: "La puerta del Infierno .jpg", note: "The eighth and last cast allowed (Coubertin), unveiled in 2016 at the Museo Soumaya.", sources: ["https://en.wikipedia.org/wiki/The_Gates_of_Hell", "https://fr.wikipedia.org/wiki/La_Porte_de_l%27Enfer", "https://artplatform.go.jp/collections/W533271", "https://www.seoul.co.kr/news/1999/05/13/19990513015001"] },
];

/** Versions left out of the map: gone, or not where any source can place them. Shown in the README. */
export const REMOVED = [
  { series: 'spheres', what: 'Sfera di San Leo (bronze), Milano Santa Giulia', why: 'sold in July 2025; buyer and location unknown', source: 'https://blog.urbanfile.org/2026/10/20/milano-santa-giulia-che-fine-ha-fatto-la-sfera-di-arnaldo-pomodoro-pare-sia-stata-venduta/' },
  { series: 'spheres', what: 'Sfera grande (fiberglass), Rozzano', why: 'burned by vandals on 31 December 2001', source: 'https://www.exibart.com/evento-arte/una-scultura-per-piazza-berlinguer/' },
  { series: 'spheres', what: 'Intesa Sanpaolo regional headquarters, Florence', why: 'listed only by Wikipedia; no location', source: 'https://en.wikipedia.org/wiki/Sphere_Within_Sphere' },
  { series: 'spheres', what: 'Ministries of Health and Social Affairs, The Hague', why: 'one 2010 photo; the building’s art was sold off in 2024', source: 'https://www.flickr.com/photos/piet_musterd/4865581766/' },
  { series: 'spheres', what: 'Interprogramme offices, Lugano', why: 'documented in 1981; no sign it is still there', source: 'https://commons.wikimedia.org/wiki/File:Paolo_Monti_-_Servizio_fotografico_(Lugano,_1981)_-_BEIC_6354157.jpg' },
  { series: 'gates', what: 'The 7th cast, Samsung Foundation of Culture, Seoul', why: 'in storage since the Rodin Gallery (Plateau) closed in 2016', source: 'https://en.wikipedia.org/wiki/The_Gates_of_Hell' },
  { series: 'thinker', what: 'Monumental Thinkers at Houston, New Orleans, Nagoya, Recife, Singapore, Taiwan, Amsterdam and elsewhere', why: 'not in Beentjes’s census of the authorised casts, and no foundry or edition record shows they are', source: 'https://pure.uva.nl/ws/files/32106115/8.pdf' },
];
