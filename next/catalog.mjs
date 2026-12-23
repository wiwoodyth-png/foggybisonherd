// Outside Lands 2026, transcribed from the three supplied daily posters.
// Keep set IDs stable across time and stage changes. A person's picks store these IDs.
// Enter local, 24-hour times. For a set ending after midnight use e.g. 24:30.
function minutes(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function set(id, stage, from, to, name, genre, aliases = []) {
  return { id, name, stage, genre, start: minutes(from), end: minutes(to), aliases };
}

export const FESTIVALS = [
  {
    id: 'ol26',
    name: 'Outside Lands',
    year: 2026,
    city: 'San Francisco',
    venue: 'Golden Gate Park',
    timezone: 'America/Los_Angeles',
    map: '/map.jpg',
    days: [
      {
        name: 'Friday',
        date: '2026-08-07',
        stages: [
          { id: 'lands-end', name: "Lands End" },
          { id: 'twin-peaks', name: "Twin Peaks" },
          { id: 'sutro', name: "Sutro" },
          { id: 'panhandle', name: "Panhandle" },
          { id: 'soma', name: "SOMA" },
          { id: 'dolores', name: "Hot Goth GF @ Dolores'" },
          { id: 'duboce', name: "Duboce Triangle" },
          { id: 'cocktail', name: "Cocktail Magic" },
        ],
        acts: [
          set('F-a1', 'lands-end', '12:05', '12:50', "Faouzia", 'Pop'),
          set('F-a2', 'lands-end', '13:20', '14:05', "Grace Ives", 'Electronic'),
          set('F-a3', 'lands-end', '14:35', '15:25', "Durand Bernarr", 'R&B'),
          set('F-a4', 'lands-end', '15:55', '16:45', "Wet Leg", 'Rock'),
          set('F-a5', 'lands-end', '17:15', '18:15', "GloRilla", 'Rap'),
          set('F-a6', 'lands-end', '18:45', '19:55', "Labrinth", 'R&B'),
          set('F-a7', 'lands-end', '20:40', '21:55', "Charli XCX", 'Pop'),

          set('F-b1', 'twin-peaks', '12:35', '13:20', "Nezza", 'Pop'),
          set('F-b2', 'twin-peaks', '14:05', '14:50', "Kerala Dust", 'Electronic'),
          set('F-b3', 'twin-peaks', '15:35', '16:25', "Alleycvt", 'Electronic'),
          set('F-b4', 'twin-peaks', '17:10', '18:00', "Tinashe", 'Pop'),
          set('F-b5', 'twin-peaks', '18:45', '19:35', "Clipse", 'Rap'),
          set('F-b6', 'twin-peaks', '20:25', '21:50', "Griztronics", 'Electronic'),

          set('F-c1', 'sutro', '12:25', '13:10', "Bad Nerves", 'Rock'),
          set('F-c2', 'sutro', '13:40', '14:25', "Die Spitz", 'Rock'),
          set('F-c3', 'sutro', '14:55', '15:40', "The Story So Far", 'Rock'),
          set('F-c4', 'sutro', '16:10', '17:10', "Sierra Ferrell", 'Folk/Country'),
          set('F-c5', 'sutro', '17:50', '18:50', "Geese", 'Rock'),
          set('F-c6', 'sutro', '19:20', '20:20', "Turnstile", 'Rock'),
          set('F-c7', 'sutro', '20:50', '21:50', "Modest Mouse", 'Rock'),

          set('F-d1', 'panhandle', '12:00', '12:30', "Dani Satin & Always Hallways", 'Pop'),
          set('F-d2', 'panhandle', '13:20', '14:00', "Chezile", 'Pop'),
          set('F-d3', 'panhandle', '14:50', '15:30', "Sawyer Hill", 'Rock'),
          set('F-d4', 'panhandle', '16:25', '17:05', "Billie Marten", 'Folk/Country'),
          set('F-d5', 'panhandle', '18:00', '18:40', "Goldie Boutilier", 'Pop'),
          set('F-d6', 'panhandle', '19:35', '20:20', "Dylan Brady", 'Electronic'),

          set('F-e1', 'soma', '12:00', '12:55', "Vertigo", 'Electronic'),
          set('F-e2', 'soma', '12:55', '14:25', "Luke Alessi", 'Electronic'),
          set('F-e3', 'soma', '14:25', '15:55', "Tobiahs", 'Electronic'),
          set('F-e4', 'soma', '15:55', '17:25', "MPH", 'Electronic'),
          set('F-e5', 'soma', '17:25', '18:55', "KI/KI", 'Electronic', ["Kiki"]),
          set('F-e6', 'soma', '18:55', '20:25', "¥ØU$UK€ ¥UK1MAT$U", 'Electronic', ["Yosuke Yukimatsu", "Yousuke Yukimatsu", "Yøsuke Yukimatsu"]),
          set('F-d7', 'soma', '20:25', '21:55', "Odd Mob & Omnom present Hyperbeam", 'Electronic', ["Odd Mob and OMNOM", "Hyperbeam"]),

          set('F-f1', 'dolores', '12:30', '13:15', "DJ Erinyes", 'Electronic'),
          set('F-f2', 'dolores', '13:15', '14:00', "DJ Dolomedes", 'Electronic'),
          set('F-f3', 'dolores', '14:00', '14:30', "Pink Stiletto", 'Electronic'),
          set('F-f4', 'dolores', '14:30', '15:20', "DJ Starr Noir", 'Electronic'),
          set('F-f5', 'dolores', '15:20', '15:50', "Hot Goth Freak Show", 'Electronic'),
          set('F-f6', 'dolores', '15:50', '16:35', "Soltera", 'Electronic'),
          set('F-f7', 'dolores', '16:35', '17:20', "DJ Hopeless & Hot Goth Pole Show", 'Electronic'),
          set('F-f8', 'dolores', '17:20', '18:05', "Ms. Boan", 'Electronic'),
          set('F-f9', 'dolores', '18:05', '18:35', "Hot Goth Freak Show", 'Electronic'),
          set('F-f10', 'dolores', '18:45', '19:30', "Light Asylum", 'Electronic'),
          set('F-f11', 'dolores', '19:30', '20:30', "Romy (DJ Set)", 'Electronic'),

          set('F-g1', 'duboce', '14:05', '14:35', "Nezza", 'Pop'),
          set('F-g2', 'duboce', '15:25', '15:55', "Chezile", 'Pop'),
          set('F-g3', 'duboce', '16:45', '17:15', "Luke Alessi", 'Electronic'),
          set('F-g4', 'duboce', '18:15', '18:45', "Alleycvt", 'Electronic'),
          set('F-g5', 'duboce', '19:55', '20:40', "Tobiahs", 'Electronic'),

          set('F-h1', 'cocktail', '12:30', '13:15', "Bingo Loco", 'Electronic'),
          set('F-h2', 'cocktail', '13:40', '14:25', "Bingo Loco", 'Electronic'),
          set('F-h3', 'cocktail', '14:50', '15:35', "Bingo Loco", 'Electronic'),
          set('F-h4', 'cocktail', '16:05', '16:50', "Open Mic hosted by Rainbow Girls", 'Folk/Country', ["Open Mic Rainbow Girls"]),
          set('F-h5', 'cocktail', '17:05', '18:05', "Bootie Mashup: Diva Pop w/ DJ Tyme", 'Electronic'),
          set('F-h6', 'cocktail', '18:20', '19:20', "The Emo Night Tour", 'Electronic'),
        ],
      },
      {
        name: 'Saturday',
        date: '2026-08-08',
        stages: [
          { id: 'lands-end', name: "Lands End" },
          { id: 'twin-peaks', name: "Twin Peaks" },
          { id: 'sutro', name: "Sutro" },
          { id: 'panhandle', name: "Panhandle" },
          { id: 'soma', name: "SOMA" },
          { id: 'dolores', name: "Oasis @ Dolores'" },
          { id: 'duboce', name: "Duboce Triangle" },
          { id: 'cocktail', name: "Cocktail Magic" },
        ],
        acts: [
          set('A-a1', 'lands-end', '12:10', '12:55', "Bandalos Chinos", 'Rock'),
          set('A-a2', 'lands-end', '13:25', '14:10', "Haute & Freddy", 'Pop'),
          set('A-a3', 'lands-end', '14:40', '15:30', "Audrey Hobert", 'Pop'),
          set('A-a4', 'lands-end', '16:00', '16:50', "Lucy Dacus", 'Rock'),
          set('A-a5', 'lands-end', '17:20', '18:20', "Ethel Cain", 'Folk/Country'),
          set('A-a6', 'lands-end', '18:50', '19:50', "DJO", 'Rock'),
          set('A-a7', 'lands-end', '20:35', '21:55', "The Strokes", 'Rock'),

          set('A-b1', 'twin-peaks', '12:30', '13:10', "Red Leather", 'Rock'),
          set('A-b2', 'twin-peaks', '13:55', '14:35', "After", 'Pop'),
          set('A-b3', 'twin-peaks', '15:10', '16:00', "Łaszewo", 'Pop', ["Laszewo"]),
          set('A-b4', 'twin-peaks', '16:45', '17:45', "Malcolm Todd", 'Pop'),
          set('A-b5', 'twin-peaks', '18:30', '19:20', "Dijon", 'R&B'),
          set('A-b6', 'twin-peaks', '20:10', '21:25', "The XX", 'Electronic'),

          set('A-c1', 'sutro', '12:35', '13:20', "Rio Kosta", 'Electronic'),
          set('A-c2', 'sutro', '13:50', '14:35', "Wunderhorse", 'Rock'),
          set('A-c3', 'sutro', '15:05', '15:50', "Sienna Spiro", 'R&B'),
          set('A-c4', 'sutro', '16:20', '17:05', "Yard Act", 'Rock'),
          set('A-c5', 'sutro', '17:35', '18:20', "Snow Strippers", 'Electronic'),
          set('A-c6', 'sutro', '18:50', '20:00', "It's Murph", 'Electronic'),
          set('A-c7', 'sutro', '20:45', '21:45', "PinkPantheress", 'Pop'),

          set('A-d1', 'panhandle', '12:00', '12:30', "Ryman", 'Folk/Country'),
          set('A-d2', 'panhandle', '13:10', '13:50', "Racing Mount Pleasant", 'Folk/Country'),
          set('A-d3', 'panhandle', '14:35', '15:05', "Ally Evenson", 'Pop'),
          set('A-d4', 'panhandle', '16:00', '16:40', "Automatic", 'Rock'),
          set('A-d5', 'panhandle', '17:45', '18:25', "Silvana Estrada", 'Folk/Country'),
          set('A-d6', 'panhandle', '19:20', '20:05', "DJ Trixie Mattel", 'Electronic'),

          set('A-e1', 'soma', '12:35', '13:55', "Bad Juuju", 'Electronic'),
          set('A-e2', 'soma', '13:55', '15:25', "1-800 Girls", 'Electronic', ["I-800 Girls", "1800 Girls"]),
          set('A-e3', 'soma', '15:25', '16:55', "Camoufly", 'Electronic'),
          set('A-e4', 'soma', '16:55', '18:25', "Sultan + Shepard", 'Electronic', ["Sultan and Shepard"]),
          set('A-e5', 'soma', '18:40', '20:10', "Ben Böhmer", 'Electronic', ["Ben Bohmer", "Ben Boehmer"]),
          set('A-e6', 'soma', '20:25', '21:55', "Lane 8", 'Electronic'),

          set('A-f1', 'dolores', '12:30', '13:15', "Oasis DJ Set: Beverly Chills", 'Electronic'),
          set('A-f2', 'dolores', '13:15', '14:15', "Out Tonight: A Musical Singalong feat. D'Arcy Drollinger", 'Electronic', ["Out Tonight Musical Singalong"]),
          set('A-f3', 'dolores', '15:15', '16:45', "Reparations w/ Nicki Jizz feat. Kori King", 'Electronic'),
          set('A-f4', 'dolores', '16:45', '17:45', "Oasis DJ Set: DJ Ion the Prize", 'Electronic'),
          set('A-f5', 'dolores', '17:45', '19:15', "Princess w/ Tito Soto feat. Lydia B Kollins", 'Electronic'),
          set('A-f6', 'dolores', '19:15', '20:30', "Princess DJ Set: DJ Vrok", 'Electronic'),

          set('A-g1', 'duboce', '12:15', '13:45', "Surprise Guest", 'Pop'),
          set('A-g2', 'duboce', '14:10', '14:40', "Bandalos Chinos", 'Rock'),
          set('A-g3', 'duboce', '15:30', '16:00', "Racing Mount Pleasant", 'Folk/Country'),
          set('A-g4', 'duboce', '16:50', '17:20', "Rio Kosta DJ Set", 'Electronic'),
          set('A-g5', 'duboce', '18:20', '18:50', "Łaszewo", 'Pop', ["Laszewo"]),
          set('A-g6', 'duboce', '19:50', '20:35', "Bad Juuju", 'Electronic'),

          set('A-h1', 'cocktail', '12:30', '13:15', "Bingo Loco", 'Electronic'),
          set('A-h2', 'cocktail', '13:40', '14:25', "Bingo Loco", 'Electronic'),
          set('A-h3', 'cocktail', '14:50', '15:35', "Bingo Loco", 'Electronic'),
          set('A-h4', 'cocktail', '16:05', '16:50', "Open Mic hosted by Rainbow Girls", 'Folk/Country', ["Open Mic Rainbow Girls"]),
          set('A-h5', 'cocktail', '17:05', '18:05', "Bootie Mashup: Hip Hop Fuego w/ DJ Airsun", 'Electronic'),
          set('A-h6', 'cocktail', '18:20', '19:20', "Electric Feels", 'Electronic'),
        ],
      },
      {
        name: 'Sunday',
        date: '2026-08-09',
        stages: [
          { id: 'lands-end', name: "Lands End" },
          { id: 'twin-peaks', name: "Twin Peaks" },
          { id: 'sutro', name: "Sutro" },
          { id: 'panhandle', name: "Panhandle" },
          { id: 'soma', name: "SOMA" },
          { id: 'dolores', name: "Polyglamorous @ Dolores'" },
          { id: 'duboce', name: "Duboce Triangle" },
          { id: 'cocktail', name: "Cocktail Magic" },
        ],
        acts: [
          set('U-a1', 'lands-end', '12:00', '12:40', "San Francisco Gay Men's Chorus", 'Pop'),
          set('U-a2', 'lands-end', '13:10', '13:55', "Sports", 'Pop'),
          set('U-a3', 'lands-end', '14:25', '15:15', "Balu Brigada", 'Pop'),
          set('U-a4', 'lands-end', '15:45', '16:45', "Jade", 'Pop'),
          set('U-a5', 'lands-end', '17:15', '18:15', "Disco Lines", 'Electronic'),
          set('U-a6', 'lands-end', '18:45', '19:45', "Empire of the Sun", 'Electronic'),
          set('U-a7', 'lands-end', '20:25', '21:55', "RÜFÜS DU SOL", 'Electronic', ["Rufus du Sol"]),

          set('U-b1', 'twin-peaks', '12:45', '13:25', "Magnus Ferrell", 'Pop'),
          set('U-b2', 'twin-peaks', '14:10', '14:55', "Sosocamo", 'Rap'),
          set('U-b3', 'twin-peaks', '15:40', '16:30', "Destin Conrad", 'R&B'),
          set('U-b4', 'twin-peaks', '17:15', '18:05', "KWN", 'Pop'),
          set('U-b5', 'twin-peaks', '18:50', '19:50', "Mariah the Scientist", 'R&B'),
          set('U-b6', 'twin-peaks', '20:40', '21:55', "Baby Keem", 'Rap'),

          set('U-c1', 'sutro', '12:40', '13:30', "Death Cab for Cutie", 'Rock'),
          set('U-c7', 'sutro', '13:50', '14:30', "Marlon Funaki", 'Rock'),
          set('U-c2', 'sutro', '15:00', '15:45', "Momma", 'Rock'),
          set('U-c3', 'sutro', '16:15', '17:05', "Kingfishr", 'Folk/Country'),
          set('U-c4', 'sutro', '17:35', '18:25', "The Temper Trap", 'Rock'),
          set('U-c5', 'sutro', '19:05', '19:55', "Not for Radio", 'Rock'),
          set('U-c6', 'sutro', '20:25', '21:40', "Death Cab for Cutie", 'Rock'),

          set('U-d1', 'panhandle', '12:00', '12:40', "Cruz Beckham", 'Pop'),
          set('U-d2', 'panhandle', '13:25', '14:05', "Day We Ran", 'Rock'),
          set('U-d3', 'panhandle', '14:55', '15:35', "Amble", 'Folk/Country'),
          set('U-d4', 'panhandle', '16:30', '17:10', "Night Tapes", 'Electronic'),
          set('U-d5', 'panhandle', '18:05', '18:45', "Infinity Song", 'R&B'),
          set('U-d6', 'panhandle', '19:50', '20:35', "Frost Children", 'Electronic'),

          set('U-e1', 'soma', '12:05', '13:35', "Etari", 'Electronic'),
          set('U-e2', 'soma', '13:35', '15:10', "X Club.", 'Electronic'),
          set('U-e3', 'soma', '15:10', '16:45', "Carlita", 'Electronic'),
          set('U-e4', 'soma', '16:45', '18:20', "Boys Noize", 'Electronic'),
          set('U-e5', 'soma', '18:20', '19:55', "Miss Monique", 'Electronic'),
          set('U-e6', 'soma', '19:55', '21:55', "Boris Brejcha", 'Electronic'),

          set('U-f1', 'dolores', '12:45', '14:25', "Charles Hawthorne", 'Electronic'),
          set('U-f2', 'dolores', '14:25', '15:45', "Mark O'Brien", 'Electronic'),
          set('U-f3', 'dolores', '15:45', '16:05', "Grace Towers & Friends", 'Electronic'),
          set('U-f4', 'dolores', '16:05', '17:05', "Stanley Frank Sensation", 'Electronic'),
          set('U-f5', 'dolores', '17:05', '18:05', "Beya", 'Electronic'),
          set('U-f6', 'dolores', '18:05', '18:25', "Grace Towers & Friends", 'Electronic'),
          set('U-f7', 'dolores', '18:25', '19:25', "Elaine & Robin", 'Electronic'),
          set('U-f8', 'dolores', '19:25', '20:25', "DJ Minx", 'Electronic'),

          set('U-g1', 'duboce', '14:05', '14:35', "Britton", 'Pop'),
          set('U-g2', 'duboce', '15:25', '15:55', "Day We Ran", 'Rock'),
          set('U-g3', 'duboce', '16:45', '17:30', "Frost Children DJ Set", 'Electronic'),
          set('U-g4', 'duboce', '18:15', '18:45', "Marlon Funaki", 'Rock'),
          set('U-g5', 'duboce', '19:45', '20:45', "Surprise Guest", 'Pop'),

          set('U-h1', 'cocktail', '12:30', '13:15', "Bingo Loco", 'Electronic'),
          set('U-h2', 'cocktail', '13:40', '14:25', "Bingo Loco", 'Electronic'),
          set('U-h3', 'cocktail', '14:50', '15:35', "Bingo Loco", 'Electronic'),
          set('U-h4', 'cocktail', '16:05', '16:50', "Open Mic hosted by Rainbow Girls", 'Folk/Country', ["Open Mic Rainbow Girls"]),
          set('U-h5', 'cocktail', '17:15', '17:45', "Aidan Corcoran", 'Pop'),
          set('U-h6', 'cocktail', '18:00', '19:00', "Help Me Lose My Mind: UK Garage & House w/ MPHD", 'Electronic'),
        ],
      },
    ],
  },
];

// Keep word boundaries while folding diacritics and common punctuation.
// Ł and Ø do not decompose into simple Latin letters with NFKD.
export function fold(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/['’‘]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function matches(act, query) {
  const q = fold(query);
  if (!q) return !String(query ?? '').trim();
  return [act.name, ...(act.aliases ?? [])].some(label => fold(label).includes(q));
}
