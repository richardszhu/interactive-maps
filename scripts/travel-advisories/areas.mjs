// Areas drawn on the map: the states / provinces an advisory gives a level of their own.
//
// The level statements themselves come from the advisories (the full advisory page via area-pages.json,
// or the RSS feed), and the details panel lists every one of them. This file says which Natural Earth
// admin-1 polygons they cover, which is a judgement call no script can make: "Do not travel to Cauca
// (excluding Popayán)" covers Cauca, "within 20 km of the border" covers no whole province.
//
// Per advisory:
//   asOf    the advisory date the areas were taken from. When the feed has a newer date the build warns:
//           check the areas against the new advisory, then bump asOf.
//   country Natural Earth adm0_a3, if it differs from the advisory id.
//   areas   [{ level, units, note?, partial? }]
//           units: Natural Earth admin-1 names (or "ISO-CODE Name" where a name repeats), each optionally
//                  [ref, display name] when the advisory calls it something else.
//           note: shown with the unit, e.g. "except Popayán".
//           match: words that name the area in the advisory's statements, besides its name, so the panel
//                  can link the statement to it (a note starting with a capital counts too).
//           partial: the level covers only part of the unit; drawn faint with a dashed outline.
//
// Units not listed keep the country's own level. Areas that are no whole unit (border strips, city
// neighbourhoods, roads) are not drawn: they appear only in the panel's list.

export const AREAS = {
  MEX: {
    asOf: '2026-05-29',
    areas: [
      { level: 4, units: ['Colima', 'Guerrero', 'Michoacán', 'Sinaloa', 'Tamaulipas', 'Zacatecas'] },
      { level: 3, units: ['Baja California', 'Chiapas', 'Chihuahua', 'Guanajuato', 'Jalisco', 'Morelos', 'Sonora'] },
      {
        level: 2,
        units: [
          'Aguascalientes', 'Baja California Sur', 'Coahuila', 'Durango', 'Hidalgo', ['Distrito Federal', 'Mexico City'],
          ['México', 'State of Mexico'], 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo',
          'San Luis Potosí', 'Tabasco', 'Tlaxcala', 'Veracruz',
        ],
      },
      { level: 1, units: ['Campeche', 'Yucatán'] },
    ],
  },
  IND: {
    asOf: '2025-06-16',
    areas: [
      { level: 4, units: ['Jammu and Kashmir', 'Manipur'] },
      { level: 4, units: ['Chhattisgarh', 'Jharkhand', 'Odisha'], partial: true, note: 'areas where Naxalite (Maoist) groups are active' },
      { level: 3, units: ['Assam', 'Arunachal Pradesh', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura'], note: 'Northeastern States' },
    ],
  },
  COL: {
    asOf: '2026-03-31',
    areas: [
      { level: 4, units: ['Arauca', 'Norte de Santander'] },
      { level: 4, units: ['Cauca'], note: 'except Popayán' },
      { level: 4, units: ['Valle del Cauca'], note: 'except Cali' },
    ],
  },
  NGA: {
    asOf: '2026-06-12',
    areas: [
      {
        level: 4,
        units: [
          'Borno', 'Jigawa', 'Kogi', 'Kwara', 'Niger', 'Plateau', 'Taraba', 'Yobe', 'Bauchi', 'Gombe', 'Kaduna', 'Kano',
          'Katsina', 'Sokoto', 'Zamfara', 'Abia', 'Anambra', 'Bayelsa', 'Delta', 'Enugu', 'Imo',
        ],
      },
      { level: 4, units: ['Rivers'], note: 'except Port Harcourt' },
      { level: 4, units: ['Adamawa'], partial: true, note: 'northern Adamawa' },
    ],
  },
  PAK: {
    asOf: '2026-06-16',
    areas: [
      { level: 4, units: [['Baluchistan', 'Balochistan'], ['K.P.', 'Khyber Pakhtunkhwa'], ['F.A.T.A.', 'former FATA']], match: ['FATA'] },
    ],
  },
  CMR: {
    asOf: '2026-05-15',
    areas: [
      { level: 4, units: [['Sud-Ouest', 'Southwest Region']], match: ['Southwest'] },
      { level: 4, units: [['Nord-Ouest', 'Northwest Region']], match: ['Northwest'] },
      { level: 4, units: [['Extrême-Nord', 'Far North Region']], match: ['Far North'] },
    ],
  },
  IDN: {
    asOf: '2026-07-07',
    areas: [{ level: 4, units: ['Papua'], partial: true, note: 'Central Papua and Highland Papua provinces' }],
  },
  ETH: {
    asOf: '2026-08-27',
    areas: [
      { level: 4, units: ['Tigray', 'Amhara', ['Gambela Peoples', 'Gambella'], ['Benshangul-Gumaz', 'Benishangul Gumuz']] },
      { level: 4, units: [['Oromiya', 'Oromia']], note: 'except Bishoftu and Bale Mountains National Park' },
      { level: 4, units: ['Afar', 'Somali', ['Southern Nations, Nationalities and Peoples', 'Central, South and Southwest Ethiopia']], partial: true, note: 'specific areas', match: ['Central Ethiopia', 'South Ethiopia', 'Southwest Ethiopia'] },
    ],
  },
  MOZ: {
    asOf: '2026-08-21',
    areas: [
      { level: 4, units: ['Cabo Delgado'] },
      { level: 4, units: ['Niassa'], partial: true, note: 'Niassa Special Reserve' },
      { level: 4, units: ['Nampula'], partial: true, note: 'certain districts in the north' },
    ],
  },
  KEN: {
    asOf: '2026-10-19',
    areas: [
      // Natural Earth has Kenya's former provinces; North-Eastern is exactly Garissa, Wajir and Mandera counties
      { level: 4, units: [['North-Eastern', 'Garissa, Wajir and Mandera counties']], match: ['Garissa'] },
      { level: 4, units: [['Coast', 'Coast']], match: ['Lamu'], partial: true, note: 'Lamu and Tana River counties (except Tsavo National Park), Kilifi north of highway C103, and the coast north of Malindi' },
      { level: 4, units: [['Rift Valley', 'Rift Valley']], partial: true, note: 'West Pokot County and western Turkana County' },
    ],
  },
  GTM: {
    asOf: '2026-12-01',
    areas: [{ level: 4, units: ['San Marcos', 'Huehuetenango'] }],
  },
  HND: {
    asOf: '2026-08-25',
    areas: [{ level: 4, units: ['Gracias a Dios'] }],
  },
  THA: {
    asOf: '2026-07-07',
    areas: [{ level: 2, units: ['Yala', 'Pattani', 'Narathiwat'] }],
  },
  BDI: {
    asOf: '2025-04-29',
    areas: [{ level: 4, units: ['Cibitoke', 'Bubanza'] }],
  },
  VEN: {
    asOf: '2026-06-27',
    areas: [
      { level: 4, units: ['Amazonas', 'Apure', ['Guárico', 'Guarico'], ['Táchira', 'Tachira']] },
      { level: 4, units: ['Aragua'], note: 'except Maracay' },
      { level: 4, units: [['Bolívar', 'Bolivar']], partial: true, note: 'rural areas' },
    ],
  },
  PRY: {
    asOf: '2026-08-19',
    areas: [{ level: 2, units: ['Alto Paraná', 'Amambay', 'Canindeyú', ['Concepción', 'Concepcion'], 'San Pedro'] }],
  },
  PNG: {
    asOf: '2025-04-29',
    areas: [
      { level: 4, units: ['Chimbu', 'Enga', 'Western Highlands', 'Southern Highlands', 'Eastern Highlands'], note: 'Highlands region, except the towns of Mt. Hagen and Goroka' },
      { level: 4, units: [['North Solomons', 'Bougainville']], partial: true, note: 'Central Bougainville, particularly near the Panguna mine' },
    ],
  },
  GEO: {
    asOf: '2025-03-13',
    areas: [
      { level: 4, units: ['Abkhazia'] },
      { level: 4, units: [['Shida Kartli', 'South Ossetia']], partial: true, note: 'South Ossetia' },
    ],
  },
  TJK: {
    asOf: '2026-09-04',
    areas: [{ level: 3, units: [['Gorno-Badakhshan', 'Gorno-Badakhshan Autonomous Oblast']] }],
  },
  MDA: {
    asOf: '2026-07-07',
    areas: [{ level: 3, units: [['Transnistria', 'Transnistria'], ['Stîngă Nistrului', 'Transnistria'], ['Camenca', 'Transnistria'], ['Grigoriopol', 'Transnistria'], ['Bender', 'Transnistria']] }],
  },
  AZE: {
    asOf: '2026-04-28',
    areas: [
      {
        level: 4,
        units: [
          ['Ağdam', 'Aghdam'], ['Füzuli', 'Fuzuli'], ['Qubadli', 'Gubadli'], ['Cəbrayıl', 'Jabrayil'], ['Kəlbəcər', 'Kalbajar'],
          ['Xocalı', 'Khojaly'], ['Xocavənd', 'Khojavend'], ['AZ-SUS Şuşa', 'Shusha'], ['AZ-X01~', 'Shusha'], ['Zəngilan', 'Zangilan'],
          ['Stepanakert', 'Khankendi'], ['AZ-LAN Lankaran', 'Lachın'],
        ],
        note: 'landmines',
      },
    ],
  },
  PHL: {
    asOf: '2026-09-01',
    areas: [{ level: 4, units: ['Sulu', 'Tawi-Tawi'], note: 'Sulu Archipelago' }],
  },
  BOL: {
    asOf: '2026-08-18',
    areas: [{ level: 4, units: ['Cochabamba'], partial: true, note: 'Chapare Province' }],
  },
  ECU: {
    asOf: '2026-08-18',
    areas: [
      { level: 3, units: [['Sucumbios', 'Sucumbios'], ['Manabi', 'Manabi'], 'Santa Elena', ['Santo Domingo de los Tsáchilas', 'Santo Domingo']] },
      { level: 3, units: ['El Oro'], note: 'Huaquillas and Arenillas: Level 4' },
      { level: 3, units: ['Los Rios'], note: 'Quevedo, Quinsaloma and Pueblo Viejo: Level 4' },
      { level: 4, units: ['Esmeraldas'], note: 'Esmeraldas City and north; south of the city: Level 3' },
      { level: 4, units: ['Guayas'], partial: true, note: 'parts of Guayaquil (Level 3 or 4) and Durán' },
    ],
  },
  ESP: {
    asOf: '2026-08-01',
    areas: [{ level: 3, units: ['Ceuta'] }],
  },
  XKS: {
    asOf: '2026-08-25',
    country: 'KOS',
    areas: [
      { level: 3, units: [['Leposavić', 'Leposavić'], ['Zubin Potok', 'Zubin Potok'], ['Zvečan', 'Zvečan']], note: 'North Kosovo' },
      { level: 3, units: [['Kosovska Mitrovica', 'Mitrovica']], match: ['North Kosovo'], partial: true, note: 'North Mitrovica (North Kosovo)' },
    ],
  },
  MYS: {
    asOf: '2026-02-22',
    areas: [{ level: 2, units: ['Sabah'], partial: true, note: 'islands and waters off eastern Sabah, from Kudat to Tawau' }],
  },
  TUN: {
    asOf: '2026-05-21',
    areas: [
      { level: 4, units: [['Kassérine', 'Kasserine'], 'Gafsa'], partial: true, note: 'mountain areas: Mount Chaambi National Park, Mounts Salloum, Sammamma, Mghila and Orbata' },
      { level: 4, units: ['Tataouine'], match: ['Remada'], partial: true, note: 'the desert south of Remada' },
    ],
  },
  DZA: {
    asOf: '2026-08-25',
    areas: [
      { level: 4, units: [['Tamanghasset', 'Tamanrasset'], ['Illizi', 'Illizi'], 'Tindouf'], match: ['Illiz'], note: 'including In Salah and In Guezzam' },
      { level: 4, units: ['Adrar'], match: ['Bordj Badji Mokhtar'], partial: true, note: 'Bordj Badji Mokhtar and the southern border' },
      { level: 4, units: [['Tébessa', 'Tebessa']], partial: true, note: 'the mountainous areas' },
    ],
  },
  MDG: {
    asOf: '2025-12-05',
    areas: [
      { level: 3, units: ['Menabe'], partial: true, note: 'south of Morondava, and RN34 between Miandrivazo and Malaimbandy' },
      { level: 3, units: ['Anosy'], partial: true, note: 'Betroka' },
      { level: 3, units: ['Betsiboka'], partial: true, note: 'Tsaratanana' },
    ],
  },
  OMN: {
    asOf: '2026-12-11',
    areas: [
      { level: 4, units: ['Musandam'] },
      { level: 4, units: [['Dhofar', 'Dhofar']], match: ['Yemen border'], partial: true, note: 'the Yemen border area' },
    ],
  },
  JOR: {
    asOf: '2026-10-23',
    areas: [{ level: 4, units: ['Mafraq'], match: ['Ruwayshid'], partial: true, note: 'Ruwayshid and the borders with Syria and Iraq' }],
  },
  BGD: {
    asOf: '2026-07-30',
    areas: [{ level: 4, units: [['Chittagong', 'Chittagong Hill Tracts']], partial: true, note: 'Chittagong Hill Tracts, and near the Burma border and the Cox’s Bazar refugee camps' }],
  },
  BEN: {
    asOf: '2026-01-07',
    areas: [{ level: 4, units: ['Alibori', 'Atakora', 'Borgou'], match: ['bordering Burkina Faso'], partial: true, note: 'areas bordering Burkina Faso, Niger and Nigeria' }],
  },
  TGO: {
    asOf: '2026-03-09',
    areas: [
      { level: 4, units: ['Savanes'], note: 'north of Kandé', match: ['Kande', 'Burkina Faso'] },
      { level: 4, units: ['Kara'], partial: true, note: 'north of Kandé', match: ['Kande'] },
    ],
  },
  GHA: {
    asOf: '2026-07-07',
    areas: [{ level: 3, units: ['Upper East', 'Upper West', ['Northern', 'Northeast and Savannah']], partial: true, note: 'the northern border, and Savannah Region west of the N12' }],
  },
  PAN: {
    asOf: '2026-08-19',
    areas: [{ level: 4, units: ['Darién'], partial: true, note: 'parts of the Darién Region' }],
  },
  EGY: {
    asOf: '2026-11-24',
    areas: [
      { level: 4, units: [["Shamal Sina'", 'North Sinai']], note: 'Central and Northern Sinai' },
      { level: 3, units: [['Matruh', 'Western Desert'], ['Al Wadi at Jadid', 'Western Desert']], match: ['Western and Libyan Deserts'], partial: true, note: 'Western and Libyan Deserts; the Libyan and Sudan border regions are Level 4' },
    ],
  },
};
