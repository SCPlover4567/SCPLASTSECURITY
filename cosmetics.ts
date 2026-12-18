export type CharacterSkinId =
  | 'default'
  | 'night_ops'
  | 'arctic'
  | 'desert_tan'
  | 'crimson_elite'
  | 'hazard_bio'
  | 'cyber_cobalt'
  | 'gold_o5'
  | 'obsidian_stealth'
  | 'emerald_viper'
  | 'sakura_ronin'
  | 'titanium_frost'
  | 'blood_moon'
  | 'plasma_synth';

export type WeaponPatternId =
  | 'standard'
  | 'urban_camo'
  | 'woodland_camo'
  | 'crimson_web'
  | 'asiimov'
  | 'gold_royal'
  | 'carbon_hex'
  | 'hazard_stripe'
  | 'plasma_neon'
  | 'tiger_red'
  | 'obsidian_damascus'
  | 'emerald_fade'
  | 'frost_byte'
  | 'sakura_blossom'
  | 'cyber_violet'
  | 'rust_relic';

export type WeaponMuzzleDecorId =
  | 'none'
  | 'suppressor'
  | 'compensator'
  | 'muzzle_brake'
  | 'flash_hider'
  | 'bayonet';

export type WeaponTacticalDecorId =
  | 'none'
  | 'laser_red'
  | 'laser_green'
  | 'laser_blue'
  | 'laser_purple'
  | 'laser_amber'
  | 'tac_light'
  | 'peq_combo_red'
  | 'peq_combo_green'
  | 'peq_combo_blue'
  | 'peq_combo_purple';

export type WeaponOpticDecorId =
  | 'default'
  | 'red_dot'
  | 'holo_amber'
  | 'holo_green'
  | 'acog_4x'
  | 'tac_scope';

export type WeaponCharmDecorId =
  | 'none'
  | 'charm_scp'
  | 'charm_173'
  | 'charm_bullet'
  | 'charm_plasma'
  | 'charm_keycard'
  | 'charm_dogtag'
  | 'charm_bio'
  | 'emblem_tally';

export interface WeaponDecorationConfig {
  muzzle: WeaponMuzzleDecorId;
  tactical: WeaponTacticalDecorId;
  optic: WeaponOpticDecorId;
  charm: WeaponCharmDecorId;
}

export interface PlayerCosmetics {
  characterSkin: CharacterSkinId;
  weaponPattern: WeaponPatternId;
  weaponDecor: WeaponDecorationConfig;
}

export interface CharacterSkinDef {
  id: CharacterSkinId;
  name: string;
  swatch: string;
  primary: number;
  secondary: number;
  armor: number;
  visor: number;
  emissive: number;
  metalness?: number;
  roughness?: number;
}

export const CHARACTER_SKINS: Record<CharacterSkinId, CharacterSkinDef> = {
  default: {
    id: 'default',
    name: 'Standart Üniforma',
    swatch: '#475569',
    primary: 0x000000,
    secondary: 0x000000,
    armor: 0x000000,
    visor: 0x000000,
    emissive: 0x000000,
  },
  night_ops: {
    id: 'night_ops',
    name: 'Gece Operasyonu',
    swatch: '#181c24',
    primary: 0x181c24,
    secondary: 0x101318,
    armor: 0x12151b,
    visor: 0x38bdf8,
    emissive: 0x0284c7,
    metalness: 0.25,
    roughness: 0.5,
  },
  arctic: {
    id: 'arctic',
    name: 'Kutup Kamuflajı',
    swatch: '#dce4ed',
    primary: 0xd4dde8,
    secondary: 0x94a3b8,
    armor: 0xe2e8f0,
    visor: 0x22d3ee,
    emissive: 0x0891b2,
    metalness: 0.14,
    roughness: 0.58,
  },
  desert_tan: {
    id: 'desert_tan',
    name: 'Çöl Fırtınası',
    swatch: '#b59469',
    primary: 0xb29267,
    secondary: 0x70583c,
    armor: 0x9c7c54,
    visor: 0xf59e0b,
    emissive: 0xd97706,
    metalness: 0.12,
    roughness: 0.65,
  },
  crimson_elite: {
    id: 'crimson_elite',
    name: 'Kızıl Muhafız',
    swatch: '#991b1b',
    primary: 0x451215,
    secondary: 0x1c1416,
    armor: 0x8f1d22,
    visor: 0xff3b3b,
    emissive: 0xdc2626,
    metalness: 0.3,
    roughness: 0.44,
  },
  hazard_bio: {
    id: 'hazard_bio',
    name: 'Biyotehlike KBRN',
    swatch: '#eab308',
    primary: 0xd49b1a,
    secondary: 0x242629,
    armor: 0xca9216,
    visor: 0x4ade80,
    emissive: 0x16a34a,
    metalness: 0.18,
    roughness: 0.48,
  },
  cyber_cobalt: {
    id: 'cyber_cobalt',
    name: 'Kobalt Prototip',
    swatch: '#0284c7',
    primary: 0x1a2c47,
    secondary: 0x0f172a,
    armor: 0x1e3a5f,
    visor: 0x00f0ff,
    emissive: 0x06b6d4,
    metalness: 0.42,
    roughness: 0.34,
  },
  gold_o5: {
    id: 'gold_o5',
    name: 'O5 Altın Zırh',
    swatch: '#d4af37',
    primary: 0x1c1917,
    secondary: 0x141210,
    armor: 0xd4a437,
    visor: 0xfef08a,
    emissive: 0xeab308,
    metalness: 0.85,
    roughness: 0.24,
  },
  obsidian_stealth: {
    id: 'obsidian_stealth',
    name: 'Obsidyen Gölge',
    swatch: '#0c0d12',
    primary: 0x0d0e14,
    secondary: 0x08090d,
    armor: 0x1a1c24,
    visor: 0xa855f7,
    emissive: 0x9333ea,
    metalness: 0.45,
    roughness: 0.32,
  },
  emerald_viper: {
    id: 'emerald_viper',
    name: 'Zümrüt Engerek',
    swatch: '#059669',
    primary: 0x14332a,
    secondary: 0x0e1f1a,
    armor: 0x059669,
    visor: 0x34d399,
    emissive: 0x10b981,
    metalness: 0.32,
    roughness: 0.42,
  },
  sakura_ronin: {
    id: 'sakura_ronin',
    name: 'Kızıl Kiraz (Ronin)',
    swatch: '#ec4899',
    primary: 0x24151e,
    secondary: 0x180f14,
    armor: 0xbe185d,
    visor: 0xf9a8d4,
    emissive: 0xec4899,
    metalness: 0.28,
    roughness: 0.4,
  },
  titanium_frost: {
    id: 'titanium_frost',
    name: 'Titanyum Buz',
    swatch: '#94a3b8',
    primary: 0x64748b,
    secondary: 0x334155,
    armor: 0xcbd5e1,
    visor: 0x7dd3fc,
    emissive: 0x38bdf8,
    metalness: 0.72,
    roughness: 0.26,
  },
  blood_moon: {
    id: 'blood_moon',
    name: 'Kanlı Ay',
    swatch: '#dc2626',
    primary: 0x1e0e11,
    secondary: 0x12090b,
    armor: 0x7f1d1d,
    visor: 0xf87171,
    emissive: 0xef4444,
    metalness: 0.52,
    roughness: 0.36,
  },
  plasma_synth: {
    id: 'plasma_synth',
    name: 'Plazma Sentez',
    swatch: '#7c3aed',
    primary: 0x1e1633,
    secondary: 0x120d21,
    armor: 0x4c1d95,
    visor: 0x22d3ee,
    emissive: 0x8b5cf6,
    metalness: 0.58,
    roughness: 0.28,
  },
};

export interface WeaponPatternDef {
  id: WeaponPatternId;
  name: string;
  swatch: string;
  metalness: number;
  roughness: number;
  clearcoat?: number;
  emissive?: number;
  emissiveIntensity?: number;
}

export const WEAPON_PATTERNS: Record<WeaponPatternId, WeaponPatternDef> = {
  standard: {
    id: 'standard',
    name: 'Fabrika Çıkışı',
    swatch: '#3a4047',
    metalness: 0.82,
    roughness: 0.32,
  },
  urban_camo: {
    id: 'urban_camo',
    name: 'Şehir Dijital',
    swatch: '#64748b',
    metalness: 0.28,
    roughness: 0.56,
  },
  woodland_camo: {
    id: 'woodland_camo',
    name: 'Orman Kamuflaj',
    swatch: '#4d6b3c',
    metalness: 0.18,
    roughness: 0.64,
  },
  crimson_web: {
    id: 'crimson_web',
    name: 'Kızıl Ağ',
    swatch: '#b91c1c',
    metalness: 0.45,
    roughness: 0.34,
    clearcoat: 0.45,
  },
  asiimov: {
    id: 'asiimov',
    name: 'Vakıf Prototip',
    swatch: '#f97316',
    metalness: 0.25,
    roughness: 0.32,
    clearcoat: 0.4,
  },
  gold_royal: {
    id: 'gold_royal',
    name: '24K Altın Kaplama',
    swatch: '#eab308',
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.65,
  },
  carbon_hex: {
    id: 'carbon_hex',
    name: 'Karbon Altıgen',
    swatch: '#1e293b',
    metalness: 0.55,
    roughness: 0.3,
    clearcoat: 0.5,
  },
  hazard_stripe: {
    id: 'hazard_stripe',
    name: 'Site-19 Tehlike',
    swatch: '#facc15',
    metalness: 0.35,
    roughness: 0.44,
  },
  plasma_neon: {
    id: 'plasma_neon',
    name: 'Plazma Devre',
    swatch: '#06b6d4',
    metalness: 0.62,
    roughness: 0.28,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.28,
  },
  tiger_red: {
    id: 'tiger_red',
    name: 'Kızıl Kaplan',
    swatch: '#dc2626',
    metalness: 0.4,
    roughness: 0.34,
    clearcoat: 0.5,
  },
  obsidian_damascus: {
    id: 'obsidian_damascus',
    name: 'Şam Çeliği',
    swatch: '#475569',
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.55,
  },
  emerald_fade: {
    id: 'emerald_fade',
    name: 'Zümrüt Geçiş',
    swatch: '#10b981',
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.6,
  },
  frost_byte: {
    id: 'frost_byte',
    name: 'Buzul Dijital',
    swatch: '#7dd3fc',
    metalness: 0.42,
    roughness: 0.36,
    clearcoat: 0.45,
  },
  sakura_blossom: {
    id: 'sakura_blossom',
    name: 'Kiraz Çiçeği',
    swatch: '#f472b6',
    metalness: 0.22,
    roughness: 0.36,
    clearcoat: 0.55,
  },
  cyber_violet: {
    id: 'cyber_violet',
    name: 'Siber Mor',
    swatch: '#a855f7',
    metalness: 0.64,
    roughness: 0.26,
    emissive: 0x9333ea,
    emissiveIntensity: 0.24,
  },
  rust_relic: {
    id: 'rust_relic',
    name: 'Kalıntı Paslı',
    swatch: '#92400e',
    metalness: 0.38,
    roughness: 0.76,
  },
};

export const MUZZLE_DECOR_LABELS: Record<WeaponMuzzleDecorId, string> = {
  none: 'Standart Namlu',
  suppressor: 'Taktik Susturucu',
  compensator: 'CNC Kompansatör',
  muzzle_brake: 'Ağır Namlu Freni',
  flash_hider: 'Alev Gizleyen',
  bayonet: 'Taktik Süngü',
};

export const TACTICAL_DECOR_LABELS: Record<WeaponTacticalDecorId, string> = {
  none: 'Yan Ray Boş',
  laser_red: 'PEQ-15 Kırmızı Lazer',
  laser_green: 'PEQ-15 Yeşil Lazer',
  laser_blue: 'Kobalt Mavi Lazer',
  laser_purple: 'Ultraviyole Mor Lazer',
  laser_amber: 'Kehribar Lazer',
  tac_light: 'SureFire Taktik Işık',
  peq_combo_red: 'PEQ + Işık (Kırmızı)',
  peq_combo_green: 'PEQ + Işık (Yeşil)',
  peq_combo_blue: 'PEQ + Işık (Mavi)',
  peq_combo_purple: 'PEQ + Işık (Mor)',
};

export function getLaserColorHex(tactical?: WeaponTacticalDecorId): number | null {
  switch (tactical) {
    case 'laser_red':
    case 'peq_combo_red':
      return 0xff2233;
    case 'laser_green':
    case 'peq_combo_green':
      return 0x22ff66;
    case 'laser_blue':
    case 'peq_combo_blue':
      return 0x38bdf8;
    case 'laser_purple':
    case 'peq_combo_purple':
      return 0xc084fc;
    case 'laser_amber':
      return 0xfbbf24;
    default:
      return null;
  }
}

export function hasWeaponTacLight(tactical?: WeaponTacticalDecorId): boolean {
  return (
    tactical === 'tac_light' ||
    tactical === 'peq_combo_red' ||
    tactical === 'peq_combo_green' ||
    tactical === 'peq_combo_blue' ||
    tactical === 'peq_combo_purple'
  );
}

export const OPTIC_DECOR_LABELS: Record<WeaponOpticDecorId, string> = {
  default: 'Varsayılan Nişangâh',
  red_dot: 'Kırmızı Nokta Refleks',
  holo_amber: 'Amber Holografik',
  holo_green: 'Zümrüt Holografik',
  acog_4x: '4x Taktik ACOG',
  tac_scope: 'Zümrüt Taktik Dürbün',
};

export const CHARM_DECOR_LABELS: Record<WeaponCharmDecorId, string> = {
  none: 'Süs Yok',
  charm_scp: 'SCP Vakıf Madalyonu',
  charm_173: 'Mini SCP-173 Tılsımı',
  charm_bullet: 'Altın .50 Mermi Tılsımı',
  charm_plasma: 'Plazma Küp Tılsımı',
  charm_keycard: 'O5 Kart Tılsımı',
  charm_dogtag: 'Asker Künyesi',
  charm_bio: 'Biyo-Tehlike Simgesi',
  emblem_tally: 'Avcı Çentikleri & Mühür',
};

export const DEFAULT_COSMETICS: PlayerCosmetics = {
  characterSkin: 'default',
  weaponPattern: 'standard',
  weaponDecor: {
    muzzle: 'none',
    tactical: 'peq_combo_red',
    optic: 'default',
    charm: 'none',
  },
};

const STORAGE_KEY = 'ls_cosmetics_v1';

export function loadCosmetics(): PlayerCosmetics {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_COSMETICS);
    const charSkin = (raw.characterSkin in CHARACTER_SKINS ? raw.characterSkin : 'default') as CharacterSkinId;
    const wPat = (raw.weaponPattern in WEAPON_PATTERNS ? raw.weaponPattern : 'standard') as WeaponPatternId;
    const dec = raw.weaponDecor || {};
    let muzzle: WeaponMuzzleDecorId = 'none';
    let tactical: WeaponTacticalDecorId = 'peq_combo_red';
    if (dec.muzzle === 'laser_red' || dec.muzzle === 'laser_green') {
      tactical = dec.muzzle;
      muzzle = 'none';
    } else if (dec.muzzle in MUZZLE_DECOR_LABELS) {
      muzzle = dec.muzzle as WeaponMuzzleDecorId;
    }
    if (dec.tactical && dec.tactical in TACTICAL_DECOR_LABELS) {
      tactical = dec.tactical as WeaponTacticalDecorId;
    }
    const optic = (dec.optic in OPTIC_DECOR_LABELS ? dec.optic : 'default') as WeaponOpticDecorId;
    const charm = (dec.charm in CHARM_DECOR_LABELS ? dec.charm : 'none') as WeaponCharmDecorId;
    return {
      characterSkin: charSkin,
      weaponPattern: wPat,
      weaponDecor: { muzzle, tactical, optic, charm },
    };
  } catch {
    return structuredClone(DEFAULT_COSMETICS);
  }
}

export function saveCosmetics(cosmetics: PlayerCosmetics): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cosmetics));
  } catch {
    // ignore storage errors
  }
}
