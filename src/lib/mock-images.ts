// Mock photos: Pixabay search terms per person and per House, and where the fetched files live.
// scripts/fetch-mock-images.ts downloads them once into public/mock (WebP) – Pixabay forbids permanent hotlinking,
// so the app only ever uses these local files. Credits: public/mock/credits.json.

export const userFacePath = (userId: string) => `/mock/users/${userId}/face.webp`;
/** Further photos of a person (n ≥ 2; 1 is the face): the lifestyle shots of the extra hosts. */
export const userPhotoPath = (userId: string, n: number) => `/mock/users/${userId}/${n}.webp`;
export const houseThemePath = (stayId: string, n: number) => `/mock/houses/${stayId}/${n}.webp`;
/** The foundation Houses' home photos (CLAUDE.md "Mock-Houses am Fundament"): the house itself – villa with pool, shared kitchen, desk with a
 * view, people at the table, roof terrace –, a shared pool by kind (lib/mock-foundation.ts picks one per House). */
export const homePhotoPath = (kind: HomePhotoKind, n: number) => `/mock/homes/${kind}-${n}.webp`;
export type HomePhotoKind = "villa" | "kitchen" | "desk" | "table" | "rooftop";
export const HOME_PHOTO_QUERIES: Record<HomePhotoKind, string[]> = {
  villa: ["villa pool tropical", "house swimming pool garden", "villa swimming pool garden", "tropical villa pool", "luxury villa pool", "bali villa", "tropical house pool", "villa terrace pool"],
  kitchen: ["modern kitchen interior", "kitchen interior wood", "kitchen dining room interior", "open plan kitchen", "scandinavian kitchen", "kitchen interior plants", "loft kitchen", "kitchen interior bright"],
  desk: ["desk window view", "home office interior", "laptop desk window", "workspace interior window", "desk interior plants", "home office desk plants", "study room interior", "work desk interior"],
  table: ["dining table interior", "outdoor dining table", "dining room interior", "garden dinner table", "friends dinner outdoor", "dinner party friends", "terrace dining table", "long dinner table outdoor"],
  rooftop: ["rooftop terrace", "rooftop terrace furniture", "rooftop lounge", "rooftop garden", "balcony furniture view", "terrace furniture", "rooftop chairs", "terrace lounge chairs"],
};
/** The home photos that fit, checked by eye (the others were off-topic and are gone) – the only ones used and fetched. */
export const GOOD_HOME_PHOTOS: Record<HomePhotoKind, number[]> = { villa: [1, 2, 4, 5, 8], kitchen: [1, 2, 4, 5, 7], desk: [1, 2, 3, 4, 5, 8], table: [1, 2, 3, 6, 7], rooftop: [1, 2, 6, 7, 8] };
export const placeCoverPath = (placeName: string) => `/mock/places/${placeName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.webp`;

/** One landscape photo per destination in the demand mock ("Where do you want to go next?"), by place name. Canggu has too few photos of its own: Bali's rice fields. */
export const PLACE_COVER_QUERIES: Record<string, string> = {
  Lisbon: "lisbon tram",
  Canggu: "bali rice field",
  "Mexico City": "mexico city",
  "Chiang Mai": "chiang mai",
  Tarifa: "tarifa",
  "Cape Town": "cape town",
  Tbilisi: "tbilisi",
  Madeira: "madeira",
};


/**
 * One portrait per person, matching their name (gender), age and what they do. Each names "man" or "woman" – the
 * fetch script only accepts hits whose tags say the same (see scripts/fetch-mock-images.ts).
 */
/** Whether the person is a woman – read from their portrait search ("woman …"); used for women-only Houses in the mock. */
export const isWoman = (userId: string) => /\bwoman\b/.test(FACE_QUERIES[userId] ?? "");

/** The portrait search for the people Lukas met in person (uf…), by gender – fetched separately, about half and half, never a photo twice. */
export const FRIEND_FACE_QUERY = { woman: "young woman portrait natural light", man: "young man portrait natural light" } as const;

export const FACE_QUERIES: Record<string, string> = {
  u1: 'young man smiling',
  u2: 'young woman smiling beach',
  u3: 'man smiling beard',
  u4: 'young woman smiling sporty',
  u5: 'young man smiling beard',
  u6: 'indian woman smiling',
  u7: 'young hispanic man',
  u8: 'young woman smiling outdoor',
  u9: 'young woman smiling yoga',
  u10: 'man beard smiling',
  u11: 'japanese woman',
  u12: 'brazilian man smiling',
  u13: 'woman red hair smiling',
  u14: 'young man smiling',
  u15: 'young woman smiling',
  u16: 'asian man smiling',
  u17: 'young man casual',
  u18: 'young man headphones',
  u19: 'young woman city',
  u20: 'man glasses smiling casual',
  u21: 'young indian man',
  u22: 'man blonde beard',
  u23: 'arab man smiling',
  u24: 'spanish woman smiling',
  u25: 'woman yoga smiling',
  u26: 'man surfer smiling',
  u27: 'young woman smiling outdoor',
  u28: 'man outdoor smiling',
  u29: 'woman fitness smiling',
  u30: 'black man smiling',
  u31: 'woman smiling glasses',
  u32: 'young man headphones music',
  u33: 'woman winter smiling',
  u34: 'young indian woman',
  u35: 'young man student',
  u36: 'mexican woman smiling',
  u37: 'businessman smiling',
  u38: 'woman smiling nature',
  u39: 'young man smiling festival',
  u40: 'young woman winter',
  u41: 'woman smiling laptop',
  u42: 'young man smiling beach',
  u43: 'woman smiling',
  u44: 'young man smiling snow',
  u45: 'young woman smiling city',
  u46: 'young asian man',
  u47: 'woman smiling beach',
  u48: 'man smiling sport',
  // Extra hosts whose own portrait query (imageQueries[0] in mock-houses-extra.ts) found no usable face – a child,
  // shirtless, text on a shirt, a hidden face or no person at all. These plainer searches replace it.
  p5: 'man smiling casual',
  p6: 'young asian woman smiling',
  p7: 'man smiling outdoor',
  p9: 'man smiling beard casual',
  p10: 'hispanic woman smiling',
  p11: 'man smiling sport',
  p12: 'young woman smiling city',
  p13: 'japanese man',
  p15: 'arab man smiling',
  p16: 'blonde woman smiling',
  p18: 'young woman smiling',
  p19: 'man smiling glasses',
  p20: 'young man smiling casual',
  p21: 'asian woman smiling',
  p26: 'black man smiling',
  p30: 'woman dark hair smiling',
  p33: 'young woman smiling',
  p34: 'man smiling beard',
  p35: 'young woman smiling outdoor',
  p36: 'hispanic man smiling',
  p37: 'chinese man smiling',
};

/** 2–3 photos of the world of each House – the activity and the place, never the accommodation itself. */
export const THEME_QUERIES: Record<string, string[]> = {
  s1: ['gym training', 'bali rice fields', 'healthy breakfast bowl'],
  s2: ['filming camera', 'uluwatu cliff', 'bali sunset'],
  s3: ['laptop team', 'lisbon tram', 'surfer portugal'],
  s4: ['muay thai', 'boxing gym', 'phuket'],
  s5: ['chiang mai temple', 'coworking space', 'mountain hiking'],
  s6: ['bangkok street food', 'meditation', 'healthy breakfast'],
  s7: ['coding laptop', 'da nang beach', 'coworking'],
  s8: ['backpackers friends', 'lombok beach', 'waterfall jungle'],
  s9: ['surfboards beach', 'ericeira', 'surfer sunset'],
  s10: ['laptop beach', 'bali surf beach', 'villa pool'],
  s11: ['pilates', 'pilates class', 'bali beach sunrise'],
  s12: ['cooking friends', 'mexico city street', 'tacos'],
  s13: ['kyoto temple', 'matcha', 'laptop desk'],
  s14: ['jiu jitsu', 'brazil beach', 'martial arts training'],
  s15: ['porto ribeira', 'reading book cafe', 'port wine'],
  s16: ['laptop ecommerce', 'bangkok skyline', 'gym weights'],
  s17: ['hoi an lanterns', 'vietnam street food', 'backpacker travel'],
  s18: ['laptop night desk', 'bali beach', 'coffee laptop'],
  s19: ['skiing friends', 'innsbruck mountains', 'mountain hut snow'],
  s20: ['video production', 'lisbon rooftop', 'camera lens'],
  s21: ['gaming pc', 'podcast microphone', 'lisbon street'],
  s22: ['bangkok night market', 'street photographer', 'thai street food'],
  s23: ['video game controller', 'chess board', 'bali surf'],
  s24: ['surfer waves portugal', 'surf wetsuit beach', 'portugal coast'],
  s25: ['digital nomad', 'coffee laptop cafe', 'bali beach'],
  s26: ['stock market chart', 'bangkok night skyline', 'weightlifting'],
  s27: ['blockchain laptop code', 'office laptop', 'lisbon view'],
  s28: ['forex trading chart', 'dubai skyline', 'boxing gym'],
  s29: ['seville plaza', 'friends talking cafe', 'tapas friends'],
  s30: ['yoga class', 'yoga studio', 'bali rice terrace'],
  s31: ['surf lesson', 'surfboards beach', 'surfer wave'],
  s32: ['scuba diving', 'scuba diver', 'sea turtle'],
  s33: ['rock climbing', 'railay beach', 'climber cliff'],
  s34: ['crossfit workout', 'kettlebell', 'barcelona beach'],
  s35: ['marathon runners', 'cape town mountain', 'running shoes'],
  s36: ['writing desk', 'notebook coffee', 'tbilisi old town'],
  s37: ['music studio', 'mixing console', 'berlin graffiti'],
  s38: ['northern lights', 'photographer camera', 'lofoten'],
  s39: ['doctor hospital', 'stethoscope', 'cape town'],
  s40: ['seoul street night', 'students studying library', 'korean food'],
  s41: ['woman laptop', 'mexico city', 'coworking women'],
  s42: ['madeira cliffs', 'team meeting', 'hiking levada'],
  s43: ['meditation', 'healthy breakfast', 'thailand beach'],
  s44: ['music festival crowd', 'festival stage lights', 'antwerp cathedral'],
  s45: ['ski touring', 'chamonix mont blanc', 'skiing powder'],
  s46: ['laptop beach', 'canary islands', 'coworking office'],
  s47: ['surfer', 'tenerife beach', 'laptop ocean'],
  s48: ['madeira coast', 'digital nomad', 'villa pool'],
  s49: ['ski chalet', 'skiing friends', 'zillertal'],
  s50: ['friends dinner', 'brandenburg gate', 'berlin tv tower'],
  s51: ['gaming setup', 'esports', 'seoul night'],
  s52: ['kitesurfing', 'tarifa beach', 'kitesurf wave'],
  s53: ['padel', 'marbella beach', 'tennis racket'],
};

/**
 * Extra Houses (imageQueries in mock-houses-extra.ts): long queries the fetch script had to shorten to one loose word
 * ("ibiza", "le") and that came back off-theme. Short searches Pixabay tags well, by "{house}/{photo number}".
 */
export const THEME_QUERY_FIXES: Record<string, string> = {
  'x1/2': 'nightclub', 'x1/4': 'cliff sunset', 'x3/4': 'nightlife', 'x4/1': 'beach party', 'x5/3': 'garden party',
  'x5/4': 'concert crowd', 'x9/2': 'meeting', 'x9/4': 'dinner friends', 'x10/1': 'whiteboard', 'x10/4': 'presentation',
  'x11/2': 'living room', 'x12/2': 'kitesurfing', 'x15/1': 'racing car', 'x16/2': 'paris street', 'x26/4': 'dance couple',
  'x27/4': 'fondue', 'x35/4': 'surfer', 'x37/1': 'runners', 'x38/2': 'boxing gloves', 'x38/3': 'thailand beach',
  'x42/1': 'gamer', 'x43/3': 'street art', 'x44/3': 'courtyard', 'x44/4': 'museum', 'x46/2': 'fruit market',
  'x46/4': 'wine tasting', 'x49/1': 'pretzel',
};
