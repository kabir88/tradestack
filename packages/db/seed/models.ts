// { brandSlug, name, silhouette, skuBase }
// skuBase is the product code prefix used for authentication

export const models = [
  // ─── NIKE ───────────────────────────────────────────────
  { brandSlug: 'nike', name: 'Air Force 1 Low',   silhouette: 'low',    skuBase: '315122' },
  { brandSlug: 'nike', name: 'Air Force 1 High',  silhouette: 'high',   skuBase: '315121' },
  { brandSlug: 'nike', name: 'Dunk Low',          silhouette: 'low',    skuBase: 'DD1391' },
  { brandSlug: 'nike', name: 'Dunk High',         silhouette: 'high',   skuBase: 'DD1399' },
  { brandSlug: 'nike', name: 'Dunk SB Low',       silhouette: 'low',    skuBase: 'BQ6817' },
  { brandSlug: 'nike', name: 'Air Max 1',         silhouette: 'low',    skuBase: '319986' },
  { brandSlug: 'nike', name: 'Air Max 90',        silhouette: 'low',    skuBase: 'CN8490' },
  { brandSlug: 'nike', name: 'Air Max 95',        silhouette: 'low',    skuBase: 'AT2865' },
  { brandSlug: 'nike', name: 'Air Max 97',        silhouette: 'low',    skuBase: 'DM0027' },
  { brandSlug: 'nike', name: 'Air Max 270',       silhouette: 'low',    skuBase: 'AH8050' },
  { brandSlug: 'nike', name: 'Air Max Plus',      silhouette: 'low',    skuBase: 'DC9334' },
  { brandSlug: 'nike', name: 'Blazer Mid 77',     silhouette: 'mid',    skuBase: 'CI1172' },
  { brandSlug: 'nike', name: 'Cortez',            silhouette: 'low',    skuBase: 'DZ2795' },

  // ─── JORDAN BRAND ────────────────────────────────────────
  { brandSlug: 'jordan', name: 'Air Jordan 1 Low',     silhouette: 'low',  skuBase: '553558' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 Mid',     silhouette: 'mid',  skuBase: '554724' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 High',    silhouette: 'high', skuBase: '555088' },
  { brandSlug: 'jordan', name: 'Air Jordan 1 High OG', silhouette: 'high', skuBase: 'DZ5485' },
  { brandSlug: 'jordan', name: 'Air Jordan 2',         silhouette: 'high', skuBase: 'DX2454' },
  { brandSlug: 'jordan', name: 'Air Jordan 3',         silhouette: 'mid',  skuBase: 'CT8532' },
  { brandSlug: 'jordan', name: 'Air Jordan 4',         silhouette: 'mid',  skuBase: 'FQ8138' },
  { brandSlug: 'jordan', name: 'Air Jordan 5',         silhouette: 'mid',  skuBase: 'DD0587' },
  { brandSlug: 'jordan', name: 'Air Jordan 6',         silhouette: 'mid',  skuBase: 'CT8529' },
  { brandSlug: 'jordan', name: 'Air Jordan 6 Rings',   silhouette: 'high', skuBase: '322992' },
  { brandSlug: 'jordan', name: 'Air Jordan 11',        silhouette: 'high', skuBase: 'CT8012' },
  { brandSlug: 'jordan', name: 'Air Jordan 11 Low',    silhouette: 'low',  skuBase: 'AH7860' },
  { brandSlug: 'jordan', name: 'Air Jordan 12',        silhouette: 'mid',  skuBase: 'CT8013' },
  { brandSlug: 'jordan', name: 'Air Jordan 13',        silhouette: 'mid',  skuBase: '414571' },
  { brandSlug: 'jordan', name: 'Air Jordan 14',        silhouette: 'mid',  skuBase: '487471' },
  { brandSlug: 'jordan', name: 'Air Jordan 18',        silhouette: 'high', skuBase: 'AA2494' },
  { brandSlug: 'jordan', name: 'Air Jordan 23',        silhouette: 'high', skuBase: '374185' },

  // ─── ADIDAS ──────────────────────────────────────────────
  { brandSlug: 'adidas', name: 'Yeezy Boost 350 V2',  silhouette: 'low',    skuBase: 'HQ4540' },
  { brandSlug: 'adidas', name: 'Yeezy Boost 700',     silhouette: 'low',    skuBase: 'HQ6979' },
  { brandSlug: 'adidas', name: 'Yeezy Boost 700 V2',  silhouette: 'low',    skuBase: 'GY7924' },
  { brandSlug: 'adidas', name: 'Yeezy Foam Runner',   silhouette: 'slide',  skuBase: 'GV7905' },
  { brandSlug: 'adidas', name: 'Yeezy Slide',         silhouette: 'slide',  skuBase: 'GZ5554' },
  { brandSlug: 'adidas', name: 'NMD R1',              silhouette: 'low',    skuBase: 'GZ7946' },
  { brandSlug: 'adidas', name: 'Ultra Boost 1.0',     silhouette: 'low',    skuBase: 'HQ4199' },
  { brandSlug: 'adidas', name: 'Ultra Boost 22',      silhouette: 'low',    skuBase: 'GX5590' },
  { brandSlug: 'adidas', name: 'Samba OG',            silhouette: 'low',    skuBase: 'B75806' },
  { brandSlug: 'adidas', name: 'Gazelle',             silhouette: 'low',    skuBase: 'BB5476' },
  { brandSlug: 'adidas', name: 'Campus 00s',          silhouette: 'low',    skuBase: 'HQ8708' },
  { brandSlug: 'adidas', name: 'Forum 84 Low',        silhouette: 'low',    skuBase: 'FY7755' },
  { brandSlug: 'adidas', name: 'Forum 84 High',       silhouette: 'high',   skuBase: 'FY4976' },

  // ─── NEW BALANCE ─────────────────────────────────────────
  { brandSlug: 'new-balance', name: '550',    silhouette: 'low', skuBase: 'BB550' },
  { brandSlug: 'new-balance', name: '990v3',  silhouette: 'low', skuBase: 'M990' },
  { brandSlug: 'new-balance', name: '2002R',  silhouette: 'low', skuBase: 'M2002' },
  { brandSlug: 'new-balance', name: '1906R',  silhouette: 'low', skuBase: 'M1906' },
  { brandSlug: 'new-balance', name: '327',    silhouette: 'low', skuBase: 'MS327' },

  // ─── ASICS ───────────────────────────────────────────────
  { brandSlug: 'asics', name: 'Gel-Kayano 14',  silhouette: 'low', skuBase: '1201A019' },
  { brandSlug: 'asics', name: 'Gel-1130',       silhouette: 'low', skuBase: '1201A255' },
];
