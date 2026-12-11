/**
 * Prototype data for the homepage variants: real shows, with AniList's scores,
 * genres, synopses, episode counts, streaming services and next episodes.
 * Image ids name files the prototype serves locally (see HomeVariants.stories).
 */
export type ProtoShow = {
  id: string; titleEn: string; slug: string; rating: number; tags: string[]; description: string;
  episodeCount: number | null; status: string; next: string; studio: string; sites: string[];
};
export const SHOWS: Record<string, ProtoShow> = Object.fromEntries(
  ([
 {
  "id": "romelia.jpg",
  "titleEn": "Romelia War Chronicle",
  "slug": "romelia",
  "rating": 7.4,
  "tags": [
   "Adventure",
   "Drama",
   "Fantasy"
  ],
  "description": "Romelia and her party succeed in defeating the Demon King Zelgis, though Prince Henri’s reckless charge forces them into a grueling battle. In the aftermath, Romelia is branded \"dead…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Sat 7:00 AM",
  "studio": "Atra",
  "sites": [
   "YouTube",
   "Crunchyroll"
  ]
 },
 {
  "id": "sato.jpg",
  "titleEn": "The Cold Sato-san is Only Sweet to Me",
  "slug": "sato",
  "rating": 6.6,
  "tags": [
   "Comedy",
   "Romance"
  ],
  "description": "Sato-san is the unattainable flower of the class. She is always cold and curt with classmates, but only I know she's actually very cute when she smiles, even if she's not much of a…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Tue 8:00 AM",
  "studio": "Tezuka Productions",
  "sites": [
   "Crunchyroll",
   "Bilibili TV"
  ]
 },
 {
  "id": "nia.jpg",
  "titleEn": "Nia Liston: The Merciless Maiden",
  "slug": "nia",
  "rating": 7.4,
  "tags": [
   "Action",
   "Fantasy"
  ],
  "description": "A great hero lies undefeated on her deathbed, regretting that she never found a foe who could take her down. She never intended to meet her fate anywhere other than on the battlefield, and…",
  "episodeCount": 25,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Tue 7:25 AM",
  "studio": "KONAMI animation",
  "sites": [
   "HIDIVE",
   "Bilibili TV",
   "iQ"
  ]
 },
 {
  "id": "chojo.jpg",
  "titleEn": "Super Psychic Policeman Chojo",
  "slug": "chojo",
  "rating": 6.5,
  "tags": [
   "Comedy",
   "Slice of Life"
  ],
  "description": "The ultimate police duo is here to keep the peace! Rookie officer Nao just joined the force. She’s got a black belt in judo and earned the nickname “Gorilla” for her insane strength. Then…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Tue 9:00 AM",
  "studio": "Arvo Animation",
  "sites": [
   "Crunchyroll"
  ]
 },
 {
  "id": "laidoff.jpg",
  "titleEn": "The Laid-Off Cheat-Granting Mage",
  "slug": "laidoff",
  "rating": 7.3,
  "tags": [
   "Adventure",
   "Comedy",
   "Fantasy"
  ],
  "description": "Rein, an enchanter, is suddenly expelled from his guild one day. But instead of despairing, he declares, “Now I can do anything!” and begins reclaiming the massive number of enhancement…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Tue 10:00 AM",
  "studio": "P.A.WORKS",
  "sites": [
   "Crunchyroll",
   "YouTube",
   "Bilibili TV"
  ]
 },
 {
  "id": "redriver.jpg",
  "titleEn": "Red River",
  "slug": "redriver",
  "rating": 6.1,
  "tags": [
   "Action",
   "Adventure",
   "Drama"
  ],
  "description": "After a mysterious hand drags her beneath a puddle, modern Japanese teenager Yuri awakens in the Hittite Empire of the 14th century BCE. Thrust into a deadly struggle for the throne, she…",
  "episodeCount": 24,
  "status": "CURRENTLY_AIRING",
  "next": "EP 23 · Tue 11:35 AM",
  "studio": "Tatsunoko Production",
  "sites": [
   "Crunchyroll"
  ]
 },
 {
  "id": "detective.jpg",
  "titleEn": "The Detective Is Already Dead Season 2",
  "slug": "detective",
  "rating": 7.0,
  "tags": [
   "Comedy",
   "Drama",
   "Mystery"
  ],
  "description": "After thwarting a hijacking with beautiful, silver-haired detective Siesta, Kimihiko leads a life of globe-trotting and crime-solving—until Siesta dies. A year later, a new case will open…",
  "episodeCount": 13,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Wed 7:30 AM",
  "studio": "ENGI",
  "sites": [
   "Crunchyroll"
  ]
 },
 {
  "id": "sasaki.jpg",
  "titleEn": "Sasaki and Peeps Season 2",
  "slug": "sasaki",
  "rating": 7.0,
  "tags": [
   "Comedy",
   "Fantasy",
   "Mahou Shoujo"
  ],
  "description": "The second season of Sasaki to Pii-chan.",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 10 · Wed 8:00 AM",
  "studio": "SILVER LINK.",
  "sites": [
   "Crunchyroll",
   "Bilibili TV"
  ]
 },
 {
  "id": "blackclover.jpg",
  "titleEn": "Black Clover Season 2",
  "slug": "blackclover",
  "rating": 8.8,
  "tags": [
   "Action",
   "Fantasy"
  ],
  "description": "As tyranny engulfs the Clover Kingdom, Asta and the Magic Knights launch a desperate raid on the Spade Kingdom to rescue their squad captains from the Dark Triad. But their mission leads…",
  "episodeCount": null,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Sat 9:00 AM",
  "studio": "Studio Pierrot",
  "sites": [
   "Crunchyroll",
   "Bilibili TV",
   "iQ"
  ]
 },
 {
  "id": "apothecary.jpg",
  "titleEn": "The Apothecary Diaries Season 3",
  "slug": "apothecary",
  "rating": 8.5,
  "tags": [
   "Drama",
   "Mystery"
  ],
  "description": "In the aftermath of the Shi Clan’s rebellion, things have finally settled down, and Maomao has returned to her old life as a pharmacist in the pleasure district. One day, triggered by a…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Fri 9:00 AM",
  "studio": "OLM",
  "sites": [
   "Crunchyroll",
   "Netflix"
  ]
 },
 {
  "id": "ramparts.jpg",
  "titleEn": "The Ramparts of Ice Season 2",
  "slug": "ramparts",
  "rating": 8.3,
  "tags": [
   "Comedy",
   "Drama",
   "Romance"
  ],
  "description": "Koyuki, the isolated girl; Miki, the former school idol; Minato, the guy with no concept of personal space; and Youta, the gentle basketball player. Clumsy, frustrating, yet deeply…",
  "episodeCount": 13,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Thu 9:56 AM",
  "studio": "Studio KAI",
  "sites": [
   "Netflix"
  ]
 },
 {
  "id": "ranma.jpg",
  "titleEn": "Ranma ½ (2024) Season 3",
  "slug": "ranma",
  "rating": 7.9,
  "tags": [
   "Action",
   "Comedy",
   "Romance"
  ],
  "description": "The third season of Ranma 1/2 (2024). More rivals and misadventures follow Ranma and Akane as Cologne trains Ryouga, a cookie war crumbles out of control, and Shampoo brews new schemes.",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Sat 10:55 AM",
  "studio": "MAPPA",
  "sites": [
   "Netflix"
  ]
 },
 {
  "id": "lastboss.jpg",
  "titleEn": "A Wild Last Boss Appeared! Season 2",
  "slug": "lastboss",
  "rating": 7.4,
  "tags": [
   "Action",
   "Adventure",
   "Fantasy"
  ],
  "description": "The second season of Yasei no Last Boss ga Arawareta!",
  "episodeCount": null,
  "status": "CURRENTLY_AIRING",
  "next": "EP 12 · Sat 8:30 AM",
  "studio": "WAO World",
  "sites": [
   "Crunchyroll",
   "YouTube"
  ]
 },
 {
  "id": "sword.jpg",
  "titleEn": "Reincarnated as a Sword Season 2",
  "slug": "sword",
  "rating": 7.5,
  "tags": [
   "Action",
   "Adventure",
   "Fantasy"
  ],
  "description": "The second season of Tensei Shitara Ken Deshita. Note: Each episode was streamed one week in advance of the TV broadcast starting on October 1, 2026 on Abema. Regular broadcasting began on…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Wed 10:30 AM",
  "studio": "C2C",
  "sites": [
   "HIDIVE",
   "Amazon Prime Video",
   "iQ",
   "YouTube"
  ]
 },
 {
  "id": "overgeared.jpg",
  "titleEn": "Overgeared",
  "slug": "overgeared",
  "rating": 7.8,
  "tags": [
   "Action",
   "Adventure",
   "Comedy"
  ],
  "description": "Sin Yeong-U (a.k.a. Grid), an unlucky man in life and a low-level player in the popular VR game “Satisfy,” finds a powerful item that earns him a rare legendary class title: “Pagma’s…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 12 · Sun 9:30 AM",
  "studio": "J.C.STAFF",
  "sites": [
   "Crunchyroll"
  ]
 },
 {
  "id": "tougen.jpg",
  "titleEn": "Tougen Anki: Nikko Kegon Falls Arc",
  "slug": "tougen",
  "rating": 7.3,
  "tags": [
   "Action",
   "Mystery",
   "Supernatural"
  ],
  "description": "After battling in Kyoto and Nerima, the Rasetsu Academy students have grown stronger. But Yaoroshi leaves the academy to join the Oni Brigade for their \"the total eradication of the…",
  "episodeCount": 12,
  "status": "CURRENTLY_AIRING",
  "next": "EP 11 · Fri 9:30 AM",
  "studio": "Studio Hibari",
  "sites": [
   "YouTube",
   "Crunchyroll",
   "Bilibili TV",
   "Amazon Prime Video"
  ]
 }
] as ProtoShow[]).map((s) => [s.slug, s])
);
