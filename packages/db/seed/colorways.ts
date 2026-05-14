// { brandSlug, modelName, name, officialSku, releaseYear, category }
// officialSku must be globally unique — this is the authentication fingerprint

export const colorways = [

  // ─── AIR JORDAN 4 ─────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Thunder Re-Engineered',    officialSku: 'FQ8138-001', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Bred Reimagined',          officialSku: 'FV5029-006', releaseYear: '2024', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Military Blue',            officialSku: 'DH6927-111', releaseYear: '2024', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'White Cement Reimagined',  officialSku: 'FJ0621-100', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Oxidized Green',           officialSku: 'FQ8138-300', releaseYear: '2024', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'Red Cement',               officialSku: 'DH6927-600', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 4', name: 'SB Pine Green',            officialSku: 'DR5415-103', releaseYear: '2023', category: 'COLLABORATION' as const },

  // ─── AIR JORDAN 1 HIGH OG ─────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Chicago Reimagined', officialSku: 'DZ5485-612', releaseYear: '2022', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Yellow Toe',         officialSku: 'DZ5485-701', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'UNC Toe',            officialSku: 'DZ5485-400', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Black/White',        officialSku: 'DZ5485-010', releaseYear: '2022', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Bred Patent',        officialSku: 'DZ5485-601', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 1 High OG', name: 'Lucky Green',        officialSku: 'DZ5485-031', releaseYear: '2023', category: 'GENERAL_RELEASE' as const },

  // ─── AIR JORDAN 11 ────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Gratitude',      officialSku: 'CT8012-170', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Cherry',         officialSku: 'CT8012-116', releaseYear: '2022', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Bred',           officialSku: '378037-061', releaseYear: '2019', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 11', name: 'Velvet Heiress', officialSku: 'CT8012-500', releaseYear: '2024', category: 'RETRO' as const },

  // ─── AIR JORDAN 3 ─────────────────────────────────────
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'White Cement Reimagined', officialSku: 'DN3707-100', releaseYear: '2023', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Fear',                    officialSku: 'DN3707-001', releaseYear: '2023', category: 'LIMITED_RELEASE' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Black Cat',               officialSku: 'CK9246-010', releaseYear: '2020', category: 'RETRO' as const },
  { brandSlug: 'jordan', modelName: 'Air Jordan 3', name: 'Lucky Green',             officialSku: 'DN3707-300', releaseYear: '2023', category: 'GENERAL_RELEASE' as const },

  // ─── NIKE DUNK LOW ────────────────────────────────────
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Panda',         officialSku: 'DD1391-100', releaseYear: '2021', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Court Purple',  officialSku: 'DD1391-500', releaseYear: '2021', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Barely Green',  officialSku: 'DD1503-121', releaseYear: '2021', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Iowa Hawkeyes', officialSku: 'DD1391-700', releaseYear: '2021', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Reverse Panda', officialSku: 'DD1503-113', releaseYear: '2023', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Dunk Low', name: 'Triple Black',  officialSku: 'DD1503-002', releaseYear: '2023', category: 'GENERAL_RELEASE' as const },

  // ─── NIKE DUNK SB LOW ─────────────────────────────────
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Travis Scott',        officialSku: 'DX9109-003', releaseYear: '2023', category: 'COLLABORATION' as const },
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Grateful Dead Bears', officialSku: 'CJ5378-600', releaseYear: '2020', category: 'COLLABORATION' as const },
  { brandSlug: 'nike', modelName: 'Dunk SB Low', name: 'Staple NYC Pigeon',   officialSku: '304292-011', releaseYear: '2005', category: 'COLLABORATION' as const },

  // ─── NIKE AIR FORCE 1 ─────────────────────────────────
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Triple White',      officialSku: 'CW2288-111', releaseYear: '2020', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Triple Black',      officialSku: 'CW2288-001', releaseYear: '2020', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Louis Vuitton',     officialSku: 'DM0109-060', releaseYear: '2022', category: 'COLLABORATION' as const },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Off-White MCA',     officialSku: 'AO4297-100', releaseYear: '2019', category: 'COLLABORATION' as const },
  { brandSlug: 'nike', modelName: 'Air Force 1 Low', name: 'Travis Scott Sail', officialSku: 'AH7582-200', releaseYear: '2018', category: 'COLLABORATION' as const },

  // ─── ADIDAS YEEZY BOOST 350 V2 ───────────────────────
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Zebra',           officialSku: 'CP9654',     releaseYear: '2017', category: 'LIMITED_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Beluga 2.0',      officialSku: 'BY9612',     releaseYear: '2017', category: 'LIMITED_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Onyx',            officialSku: 'HQ4540',     releaseYear: '2022', category: 'LIMITED_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'Natural',         officialSku: 'FZ5246',     releaseYear: '2021', category: 'LIMITED_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Yeezy Boost 350 V2', name: 'CMPCT Slate Blue', officialSku: 'GX3686',    releaseYear: '2022', category: 'LIMITED_RELEASE' as const },

  // ─── ADIDAS SAMBA ──────────────────────────────────────
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'Black/White',       officialSku: 'B75807',  releaseYear: '2023', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'White/Black',       officialSku: 'B75806',  releaseYear: '2023', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'adidas', modelName: 'Samba OG', name: 'Wales Bonner Cream', officialSku: 'IE0580', releaseYear: '2023', category: 'COLLABORATION' as const },

  // ─── NEW BALANCE 550 ──────────────────────────────────
  { brandSlug: 'new-balance', modelName: '550', name: 'White/Green',         officialSku: 'BB550WT1', releaseYear: '2020', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'new-balance', modelName: '550', name: 'White/Red',           officialSku: 'BB550SE1', releaseYear: '2021', category: 'GENERAL_RELEASE' as const },
  { brandSlug: 'new-balance', modelName: '550', name: 'Aime Leon Dore Grey', officialSku: 'BB550LG1', releaseYear: '2021', category: 'COLLABORATION' as const },
];
