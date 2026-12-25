// The series on the architecture map, and what goes in each. Kept by hand.
//
// `imageOf` names the building whose photo stands for the series (shown when a building has none of
// its own); `image` is used if that one has no photo.
//
// Where the items come from:
//   architects.json  every located built work of eight architects, from the Wikipedia lists of their
//                    works with coordinates from the articles or Wikidata (a snapshot; see `source`)
//   sets.json        closed sets: every building of a kind there will never be more of, checked by hand
//                    against the Wikipedia articles named in each series' `source`
//   ancient, and buildings over 350 m   read from the Wikipedia lists by build-data.mjs each time it runs

export const GROUPS = ['Architects', 'Closed sets', 'Ancient'];

export const SERIES = [
  // ---------------------------------------------------------------- architects
  {
    id: 'wright', group: 'Architects', label: 'Frank Lloyd Wright', color: '#b5482a', wiki: 'Frank_Lloyd_Wright',
    imageOf: 'wright-edgar-j-kaufmann-sr-house-fallingwater',
    image: 'Fallingwater3.jpg',
    about: 'The American architect of the Prairie houses, Fallingwater and the Guggenheim, who over 70 years designed more than 1,000 buildings, about 400 of them built.',
    rule: 'Every completed or posthumously built work in Wikipedia’s list (numbered by William Allin Storrer’s catalogue) that can be placed precisely; disputed attributions are left out. Demolished works are shown with a ✕.',
    source: 'https://en.wikipedia.org/wiki/List_of_Frank_Lloyd_Wright_works',
  },
  {
    id: 'corbusier', group: 'Architects', label: 'Le Corbusier', color: '#1f5fa8', wiki: 'Le_Corbusier',
    imageOf: 'corbusier-two-villas-at-weissenhof-estate',
    image: 'Villa Savoye.jpg',
    about: 'The Swiss-French pioneer of modern architecture: Villa Savoye, the Unités d’Habitation, Ronchamp and the capitol of Chandigarh. Seventeen of his works are one World Heritage Site.',
    rule: 'Every built work in Wikipedia’s list of his buildings, and the Pavillon Le Corbusier in Zürich. Unbuilt designs and city plans are left out.',
    source: 'https://en.wikipedia.org/wiki/List_of_Le_Corbusier_buildings',
  },
  {
    id: 'pei', group: 'Architects', label: 'I. M. Pei', color: '#5b7f1e', wiki: 'I._M._Pei',
    imageOf: 'pei-louvre-pyramid-and-la-pyramide-inversee-louvre',
    image: 'Louvre Museum Wikimedia Commons.jpg',
    about: 'The Chinese-American architect of the Louvre Pyramid, the National Gallery’s East Building and the Bank of China Tower.',
    rule: 'Every built project in Wikipedia’s list (from his firm’s own project list) that can be placed precisely. Master plans are left out.',
    source: 'https://en.wikipedia.org/wiki/List_of_I._M._Pei_projects',
  },
  {
    id: 'hundertwasser', group: 'Architects', label: 'Hundertwasser', artist: 'Friedensreich Hundertwasser', color: '#2cb1a1', wiki: 'Friedensreich_Hundertwasser',
    imageOf: 'hundertwasser-hundertwasserhaus',
    image: 'Hundertwasserhaus Wien.jpg',
    about: 'The Austrian painter turned architect of colourful, irregular buildings with onion domes and trees growing out of the windows.',
    rule: 'Every realised building project (new buildings, remodellings, façades, fountains) in the German Wikipedia list of his buildings.',
    source: 'https://de.wikipedia.org/wiki/Liste_der_Bauwerke_von_Friedensreich_Hundertwasser',
  },
  {
    id: 'kahn', group: 'Architects', label: 'Louis Kahn', color: '#6d5843', wiki: 'Louis_Kahn',
    imageOf: 'kahn-salk-institute-for-biological-studies',
    image: 'Salk Institute.jpg',
    about: 'The American architect of monumental concrete and brick: the Salk Institute, the Kimbell Art Museum and the National Assembly of Bangladesh.',
    rule: 'Every built work in the timeline of works in his Wikipedia article; unbuilt projects are left out.',
    source: 'https://en.wikipedia.org/wiki/Louis_Kahn#Timeline_of_works',
  },
  {
    id: 'gaudi', group: 'Architects', label: 'Antoni Gaudí', color: '#c2185b', wiki: 'Antoni_Gaudí',
    imageOf: 'gaudi-casa-batllo',
    image: 'Casa Batlló Barcelona.jpg',
    about: 'The Catalan architect of the Sagrada Família, Park Güell and Casa Batlló, almost all of it in and around Barcelona. Seven of his works are a World Heritage Site.',
    rule: 'Every work built in his lifetime in Wikipedia’s list, and four smaller works recorded in Wikidata. Unbuilt designs are left out.',
    source: 'https://en.wikipedia.org/wiki/List_of_Gaud%C3%AD_buildings',
  },
  {
    id: 'gehry', group: 'Architects', label: 'Frank Gehry', color: '#6a8ea0', wiki: 'Frank_Gehry',
    imageOf: 'gehry-guggenheim-museum-bilbao',
    image: 'Guggenheim-bilbao-jan05.jpg',
    about: 'The Canadian-American architect of the Guggenheim Bilbao and the Walt Disney Concert Hall, known for buildings of curving metal.',
    rule: 'Every completed work in Wikipedia’s list that can be placed precisely, and six early Los Angeles works recorded in Wikidata. About 25 small houses and interiors can’t be placed and are left out.',
    source: 'https://en.wikipedia.org/wiki/List_of_works_by_Frank_Gehry',
  },
  {
    id: 'hadid', group: 'Architects', label: 'Zaha Hadid', color: '#5e4b8b', wiki: 'Zaha_Hadid',
    imageOf: 'hadid-galaxy-soho',
    image: 'Heydar Aliyev Center.jpg',
    about: 'The Iraqi-British architect of flowing, futuristic buildings: the Heydar Aliyev Center, the MAXXI in Rome and the London Aquatics Centre. Her firm finished several after her death in 2016.',
    rule: 'Every built work in Wikipedia’s list, and 12 completed buildings of her firm recorded in Wikidata. Temporary pavilions are shown with a ✕. Her firm’s full list is longer.',
    source: 'https://en.wikipedia.org/wiki/List_of_works_by_Zaha_Hadid',
  },

  // ---------------------------------------------------------------- closed sets
  {
    id: 'seven-sisters', group: 'Closed sets', label: 'Seven Sisters', color: '#8e2430', wiki: 'Seven_Sisters_(Moscow)',
    imageOf: 'seven-sisters-main-building-of-moscow-state-university',
    image: 'Moscow State University crop.jpg',
    about: 'Seven Stalinist skyscrapers built in Moscow in 1947–57, and the five towers in the same style that the Soviet Union built in Warsaw, Riga, Prague, Bucharest and Kyiv.',
    rule: 'The seven Moscow towers and the five sister towers abroad named in Wikipedia’s article. The unbuilt eighth tower and later imitations are left out.',
    source: 'https://en.wikipedia.org/wiki/Seven_Sisters_(Moscow)',
  },
  {
    id: 'unites', group: 'Closed sets', label: 'Unités d’Habitation', short: 'Unités', color: '#ef7f39', wiki: "Unité_d'habitation",
    imageOf: 'unites-unite-d-habitation-of-berlin-corbusierhaus',
    image: "Unité d'habitation Marseille, France.jpg",
    about: 'Le Corbusier’s five housing blocks on pillars, each a “vertical village” with shops and a rooftop terrace, built in 1947–67.',
    rule: 'The five Unités built to Le Corbusier’s design. Imitations by other architects are left out.',
    source: 'https://en.wikipedia.org/wiki/Unit%C3%A9_d%27habitation',
  },
  {
    id: 'tallest', group: 'Closed sets', label: 'Former world’s tallest buildings', short: 'World’s tallest', color: '#2f4b7c', wiki: "History_of_the_world's_tallest_buildings",
    imageOf: 'tallest-burj-khalifa',
    image: 'Burj Khalifa.jpg',
    about: 'Every building that has held the title of world’s tallest since 1221: medieval cathedrals until 1894, then skyscrapers from Philadelphia City Hall to the Burj Khalifa.',
    rule: 'Both record tables in Wikipedia’s history of the world’s tallest buildings, measured to the top of the architecture (the CTBUH rule). Towers, masts and pyramids are left out.',
    source: 'https://en.wikipedia.org/wiki/History_of_the_world%27s_tallest_buildings',
  },
  {
    id: 'supertall', group: 'Closed sets', label: 'Buildings over 350 m', short: 'Over 350 m', color: '#0f8fb0', wiki: 'List_of_tallest_buildings',
    imageOf: 'supertall-burj-khalifa',
    image: 'Burj Khalifa.jpg',
    about: 'Every building in the world at least 350 m tall: about a hundred skyscrapers, most of them built since 2010 and more than half of them in China.',
    rule: 'Every completed or topped-out building in Wikipedia’s list of the tallest buildings, measured to the top of the architecture (the CTBUH rule). Towers and masts are left out. Read fresh each time the map is built, so new towers join.',
    source: 'https://en.wikipedia.org/wiki/List_of_tallest_buildings',
    page: 'List_of_tallest_buildings',
  },
  {
    id: 'olympic', group: 'Closed sets', label: 'Olympic stadiums', color: '#2a9d5c', wiki: 'Olympic_Stadium',
    imageOf: 'olympic-olympiastadion-berlin',
    image: 'Olympiastadion Berlin.jpg',
    about: 'The main stadium of every Summer and Winter Olympics held so far, from Athens 1896 to Milan–Cortina 2026.',
    rule: 'Every venue in Wikipedia’s Olympic Stadium table: the ceremonies venue of each Games, and the athletics or closing venue where that was separate. Stadiums later demolished and replaced on the same site are marked rebuilt.',
    source: 'https://en.wikipedia.org/wiki/Olympic_Stadium',
  },
  {
    id: 'world-cup', group: 'Closed sets', label: 'World Cup final stadiums', short: 'World Cup finals', color: '#7cb342', wiki: 'List_of_FIFA_World_Cup_finals',
    imageOf: 'world-cup-maracana-stadium',
    image: 'Maracana 2014 b.jpg',
    about: 'Every stadium that has hosted a men’s FIFA World Cup final (1930–2026) or a Women’s World Cup final (1991–2023).',
    rule: 'One entry per stadium, with every final it hosted. For 1950, which had no final, the deciding Uruguay–Brazil match at the Maracanã.',
    source: 'https://en.wikipedia.org/wiki/List_of_FIFA_World_Cup_finals',
  },
  {
    id: 'stave-churches', group: 'Closed sets', label: 'Norway’s stave churches', short: 'Stave churches', color: '#4e3b2a', wiki: 'Stave_church',
    imageOf: 'stave-churches-borgund-stave-church',
    image: 'Borgund stavkyrkje.jpg',
    about: 'The medieval wooden churches of Norway, of which once there were perhaps 1,000 or more. Twenty-eight survive; Urnes is a World Heritage Site.',
    rule: 'The 28 preserved stave churches in Wikipedia’s list (the Directorate for Cultural Heritage’s count). Replicas and the church moved to Poland are left out; churches moved to museums are shown where they stand now.',
    source: 'https://en.wikipedia.org/wiki/List_of_stave_churches_in_Norway',
  },
  {
    id: 'worlds-fair', group: 'Closed sets', label: 'World’s Fair landmarks', short: 'World’s Fairs', color: '#a33ea8', wiki: 'List_of_world_expositions',
    imageOf: 'worlds-fair-eiffel-tower',
    image: 'Tour Eiffel Wikimedia Commons.jpg',
    about: 'Buildings and monuments made for a world’s fair that are still standing, from the Eiffel Tower and the Atomium to the Space Needle.',
    rule: 'Structures built for a World or Specialised Expo on the BIE’s list (or one of the other fairs Wikipedia’s list singles out) that still stand, on site or moved, and have their own English Wikipedia article.',
    source: 'https://en.wikipedia.org/wiki/List_of_world_expositions',
  },

  // ---------------------------------------------------------------- ancient
  {
    id: 'amphitheatres', group: 'Ancient', label: 'Roman amphitheatres', short: 'Amphitheatres', color: '#a0522d', wiki: 'Roman_amphitheatre',
    imageOf: 'amphitheatres-colosseum',
    image: 'Colosseo 2020.jpg',
    about: 'The oval arenas, with seating all round, built across the Roman Empire for gladiator fights and spectacles. The remains of at least 230 are known.',
    rule: 'Every amphitheatre with coordinates in Wikipedia’s list of Roman amphitheatres.',
    source: 'https://en.wikipedia.org/wiki/List_of_Roman_amphitheatres',
    page: 'List_of_Roman_amphitheatres',
  },
  {
    id: 'theatres', group: 'Ancient', label: 'Roman theatres', short: 'Theatres', color: '#d08a4a', wiki: 'Roman_theatre_(structure)',
    imageOf: 'theatres-theatre-antique-d-orange',
    image: 'Orange Theatre antique.jpg',
    about: 'The semicircular theatres built for plays across the Roman Empire, some reworked from older Greek ones.',
    rule: 'Every theatre with coordinates in Wikipedia’s list of Roman theatres.',
    source: 'https://en.wikipedia.org/wiki/List_of_Roman_theatres',
    page: 'List_of_Roman_theatres',
  },
  {
    id: 'pyramids', group: 'Ancient', label: 'Egyptian pyramids', short: 'Pyramids', color: '#c9a227', wiki: 'Egyptian_pyramids',
    imageOf: 'pyramids-the-great-pyramid-of-giza',
    image: 'All Gizah Pyramids.jpg',
    about: 'The royal pyramids of ancient Egypt, from Djoser’s step pyramid (about 2650 BC) to the last ones of the Middle Kingdom.',
    rule: 'Every pyramid with coordinates in Wikipedia’s list of Egyptian pyramids.',
    source: 'https://en.wikipedia.org/wiki/List_of_Egyptian_pyramids',
    page: 'List_of_Egyptian_pyramids',
  },
];
