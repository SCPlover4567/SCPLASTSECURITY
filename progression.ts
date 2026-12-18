import type {
  CharacterSkinId,
  PlayerCosmetics,
  WeaponCharmDecorId,
  WeaponMuzzleDecorId,
  WeaponOpticDecorId,
  WeaponPatternId,
  WeaponTacticalDecorId,
} from './cosmetics';
import {
  CHARM_DECOR_LABELS,
  CHARACTER_SKINS,
  DEFAULT_COSMETICS,
  MUZZLE_DECOR_LABELS,
  OPTIC_DECOR_LABELS,
  TACTICAL_DECOR_LABELS,
  WEAPON_PATTERNS,
} from './cosmetics';
import { ROLES, RoleId, WEAPONS, WeaponId } from './data';
import { RP_ITEMS, RpItemId } from './rpItems';

export interface UnlockReq {
  level: number;
  price: number;
}

export type UnlockCategory =
  | 'role'
  | 'weapon'
  | 'rp'
  | 'skin'
  | 'pattern'
  | 'muzzle'
  | 'tactical'
  | 'optic'
  | 'charm';

export interface PlayerProgression {
  xp: number;
  level: number;
  credits: number;
  totalKills: number;
  totalEscapes: number;
  totalWins: number;
  totalRounds: number;
  totalEarned: number;
  unlockedRoles: RoleId[];
  unlockedWeapons: WeaponId[];
  unlockedRpItems: RpItemId[];
  unlockedSkins: CharacterSkinId[];
  unlockedPatterns: WeaponPatternId[];
  unlockedMuzzles: WeaponMuzzleDecorId[];
  unlockedTacticals: WeaponTacticalDecorId[];
  unlockedOptics: WeaponOpticDecorId[];
  unlockedCharms: WeaponCharmDecorId[];
}

export interface RewardResult {
  progression: PlayerProgression;
  xpGained: number;
  creditsGained: number;
  leveledUp: boolean;
  newLevels: number[];
  levelUpBonusCredits: number;
}

export const PROGRESSION_STORAGE_KEY = 'ls_progression_v1';
export const STARTING_CREDITS = 500;
export const MAX_LEVEL = 60;

export function xpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return 120 + (lv - 1) * 90;
}

export function getRankTitle(level: number): string {
  if (level >= 40) return 'O5 Konsey Üyesi';
  if (level >= 32) return 'Site Direktörü';
  if (level >= 25) return 'MTF Komutanı';
  if (level >= 20) return 'Binbaşı';
  if (level >= 15) return 'Yüzbaşı';
  if (level >= 11) return 'Teğmen';
  if (level >= 8) return 'Kıdemli Çavuş';
  if (level >= 5) return 'Muhafız Şefi';
  if (level >= 3) return 'Saha Ajanı';
  return 'Çaylak Personel';
}

export function getLevelUpBonus(level: number): number {
  return 200 + level * 50;
}

// ===== FREE STARTERS (Always unlocked at Lv.1, 0 ₵) =====
export const FREE_ROLES: RoleId[] = ['d', 'sci', 'guard', 'janitor', 's173', 's049'];
export const FREE_WEAPONS: WeaponId[] = ['pistol', 'smg', 'shotgun', 'luger', 'm1911', 'sten'];
export const FREE_RP_ITEMS: RpItemId[] = [
  'id_badge',
  'clipboard',
  'coffee',
  'water_bottle',
  'flashlight_flare',
  'handcuffs',
];
export const FREE_SKINS: CharacterSkinId[] = ['default'];
export const FREE_PATTERNS: WeaponPatternId[] = ['standard'];
export const FREE_MUZZLES: WeaponMuzzleDecorId[] = ['none'];
export const FREE_TACTICALS: WeaponTacticalDecorId[] = ['none', 'peq_combo_red'];
export const FREE_OPTICS: WeaponOpticDecorId[] = ['default'];
export const FREE_CHARMS: WeaponCharmDecorId[] = ['none'];

// ===== LEVEL & PRICE CATALOGS =====
export const ROLE_REQS: Record<RoleId, UnlockReq> = {
  // Free starters
  d: { level: 1, price: 0 },
  sci: { level: 1, price: 0 },
  guard: { level: 1, price: 0 },
  janitor: { level: 1, price: 0 },
  s173: { level: 1, price: 0 },
  s049: { level: 1, price: 0 },
  // Early tier (Lv. 2–5)
  d_veteran: { level: 2, price: 200 },
  medic: { level: 2, price: 250 },
  engineer: { level: 3, price: 320 },
  chaos: { level: 3, price: 350 },
  s096: { level: 3, price: 380 },
  s939: { level: 4, price: 420 },
  mtf: { level: 4, price: 450 },
  s008: { level: 5, price: 500 },
  chaos_medic: { level: 5, price: 520 },
  // Mid tier (Lv. 6–12)
  mtf_e11: { level: 6, price: 650 },
  mtf_z9: { level: 6, price: 650 },
  s023: { level: 7, price: 720 },
  chaos_sniper: { level: 7, price: 780 },
  mtf_b7: { level: 8, price: 850 },
  mtf_i10: { level: 8, price: 880 },
  chaos_engineer: { level: 9, price: 950 },
  s035: { level: 9, price: 980 },
  mtf_e10: { level: 10, price: 1100 },
  s457: { level: 10, price: 1150 },
  mtf_s9: { level: 11, price: 1200 },
  chaos_pyro: { level: 12, price: 1350 },
  // High tier (Lv. 13–24)
  mtf_t90: { level: 13, price: 1450 },
  mtf_k10: { level: 14, price: 1550 },
  chaos_exec: { level: 15, price: 1650 },
  s106: { level: 15, price: 1700 },
  s055: { level: 16, price: 1850 },
  mtf_nu7h: { level: 17, price: 1950 },
  chaos_heavy: { level: 18, price: 2100 },
  mtf_x8: { level: 20, price: 2400 },
  mtf_o1: { level: 21, price: 2600 },
  mtf_a1: { level: 22, price: 2800 },
  s682: { level: 24, price: 3200 },
  o5_director: { level: 25, price: 3500 },
};

export const WEAPON_REQS: Record<WeaponId, UnlockReq> = {
  // Free starters
  pistol: { level: 1, price: 0 },
  smg: { level: 1, price: 0 },
  shotgun: { level: 1, price: 0 },
  luger: { level: 1, price: 0 },
  m1911: { level: 1, price: 0 },
  sten: { level: 1, price: 0 },
  // Early tier (Lv. 2–5)
  walther_p38: { level: 2, price: 180 },
  tt33: { level: 2, price: 200 },
  usp_silenced: { level: 2, price: 240 },
  revolver: { level: 3, price: 280 },
  m3grease: { level: 3, price: 300 },
  mp40: { level: 3, price: 340 },
  m1carbine: { level: 4, price: 380 },
  mp7: { level: 4, price: 420 },
  thompson: { level: 5, price: 480 },
  rifle: { level: 5, price: 520 },
  ak: { level: 5, price: 520 },
  // Mid tier (Lv. 6–12)
  p90: { level: 6, price: 620 },
  trench_gun: { level: 6, price: 640 },
  famas: { level: 7, price: 700 },
  ppsh41: { level: 7, price: 750 },
  g36c: { level: 8, price: 820 },
  vector: { level: 8, price: 850 },
  m1garand: { level: 9, price: 920 },
  lee_enfield: { level: 9, price: 940 },
  aug: { level: 10, price: 1020 },
  spas12: { level: 10, price: 1050 },
  m1014: { level: 11, price: 1150 },
  deagle: { level: 11, price: 1180 },
  asval: { level: 12, price: 1250 },
  mosin: { level: 12, price: 1280 },
  // Veteran tier (Lv. 13–20)
  kar98k: { level: 13, price: 1380 },
  scar: { level: 14, price: 1480 },
  stg44: { level: 14, price: 1520 },
  bren: { level: 15, price: 1620 },
  dp28: { level: 16, price: 1750 },
  dmr: { level: 16, price: 1780 },
  aa12: { level: 17, price: 1900 },
  bar: { level: 18, price: 2050 },
  lmg: { level: 18, price: 2100 },
  springfield: { level: 19, price: 2250 },
  sniper: { level: 20, price: 2450 },
  // Elite / Experimental tier (Lv. 21–28)
  m200: { level: 22, price: 2750 },
  mg42: { level: 23, price: 2950 },
  barrett: { level: 24, price: 3200 },
  minigun: { level: 25, price: 3450 },
  plasma_rifle: { level: 26, price: 3700 },
  tesla: { level: 27, price: 3900 },
  ptrs41: { level: 27, price: 4000 },
  railgun: { level: 28, price: 4400 },
};

export const RP_ITEM_REQS: Record<RpItemId, UnlockReq> = {
  // Free starters
  id_badge: { level: 1, price: 0 },
  clipboard: { level: 1, price: 0 },
  coffee: { level: 1, price: 0 },
  water_bottle: { level: 1, price: 0 },
  flashlight_flare: { level: 1, price: 0 },
  handcuffs: { level: 1, price: 0 },
  // Unlockable RP gear
  donut: { level: 2, price: 120 },
  med_notebook: { level: 2, price: 160 },
  radio_hand: { level: 3, price: 220 },
  scp_folder: { level: 4, price: 260 },
  camera_rp: { level: 5, price: 340 },
  baton: { level: 6, price: 420 },
  geiger: { level: 7, price: 460 },
  sample_vial: { level: 8, price: 520 },
  megaphone: { level: 9, price: 580 },
  nvg_case: { level: 10, price: 650 },
  emf_meter: { level: 12, price: 720 },
  laptop: { level: 14, price: 900 },
};

export const SKIN_REQS: Record<CharacterSkinId, UnlockReq> = {
  default: { level: 1, price: 0 },
  night_ops: { level: 2, price: 250 },
  desert_tan: { level: 3, price: 300 },
  arctic: { level: 4, price: 380 },
  hazard_bio: { level: 6, price: 520 },
  emerald_viper: { level: 8, price: 680 },
  crimson_elite: { level: 10, price: 850 },
  cyber_cobalt: { level: 12, price: 1050 },
  titanium_frost: { level: 14, price: 1250 },
  sakura_ronin: { level: 16, price: 1450 },
  obsidian_stealth: { level: 18, price: 1750 },
  blood_moon: { level: 20, price: 2100 },
  plasma_synth: { level: 22, price: 2450 },
  gold_o5: { level: 24, price: 2900 },
};

export const PATTERN_REQS: Record<WeaponPatternId, UnlockReq> = {
  standard: { level: 1, price: 0 },
  urban_camo: { level: 2, price: 180 },
  woodland_camo: { level: 2, price: 180 },
  rust_relic: { level: 3, price: 220 },
  hazard_stripe: { level: 4, price: 280 },
  carbon_hex: { level: 5, price: 360 },
  tiger_red: { level: 7, price: 480 },
  crimson_web: { level: 8, price: 560 },
  frost_byte: { level: 10, price: 680 },
  asiimov: { level: 11, price: 780 },
  sakura_blossom: { level: 13, price: 950 },
  emerald_fade: { level: 15, price: 1200 },
  cyber_violet: { level: 17, price: 1450 },
  plasma_neon: { level: 19, price: 1750 },
  obsidian_damascus: { level: 20, price: 1950 },
  gold_royal: { level: 22, price: 2400 },
};

export const MUZZLE_REQS: Record<WeaponMuzzleDecorId, UnlockReq> = {
  none: { level: 1, price: 0 },
  flash_hider: { level: 2, price: 160 },
  compensator: { level: 4, price: 280 },
  muzzle_brake: { level: 6, price: 380 },
  suppressor: { level: 8, price: 520 },
  bayonet: { level: 10, price: 640 },
};

export const TACTICAL_REQS: Record<WeaponTacticalDecorId, UnlockReq> = {
  none: { level: 1, price: 0 },
  peq_combo_red: { level: 1, price: 0 },
  laser_red: { level: 2, price: 160 },
  tac_light: { level: 2, price: 180 },
  laser_green: { level: 4, price: 260 },
  laser_amber: { level: 5, price: 320 },
  laser_blue: { level: 7, price: 420 },
  peq_combo_green: { level: 8, price: 520 },
  laser_purple: { level: 10, price: 620 },
  peq_combo_blue: { level: 12, price: 740 },
  peq_combo_purple: { level: 15, price: 920 },
};

export const OPTIC_REQS: Record<WeaponOpticDecorId, UnlockReq> = {
  default: { level: 1, price: 0 },
  red_dot: { level: 2, price: 200 },
  holo_amber: { level: 5, price: 360 },
  holo_green: { level: 7, price: 460 },
  acog_4x: { level: 10, price: 680 },
  tac_scope: { level: 13, price: 880 },
};

export const CHARM_REQS: Record<WeaponCharmDecorId, UnlockReq> = {
  none: { level: 1, price: 0 },
  charm_dogtag: { level: 2, price: 150 },
  charm_bullet: { level: 3, price: 220 },
  charm_scp: { level: 5, price: 340 },
  charm_173: { level: 7, price: 440 },
  charm_bio: { level: 9, price: 540 },
  charm_keycard: { level: 11, price: 680 },
  emblem_tally: { level: 13, price: 760 },
  charm_plasma: { level: 15, price: 920 },
};

export function createDefaultProgression(): PlayerProgression {
  return {
    xp: 0,
    level: 1,
    credits: STARTING_CREDITS,
    totalKills: 0,
    totalEscapes: 0,
    totalWins: 0,
    totalRounds: 0,
    totalEarned: STARTING_CREDITS,
    unlockedRoles: [...FREE_ROLES],
    unlockedWeapons: [...FREE_WEAPONS],
    unlockedRpItems: [...FREE_RP_ITEMS],
    unlockedSkins: [...FREE_SKINS],
    unlockedPatterns: [...FREE_PATTERNS],
    unlockedMuzzles: [...FREE_MUZZLES],
    unlockedTacticals: [...FREE_TACTICALS],
    unlockedOptics: [...FREE_OPTICS],
    unlockedCharms: [...FREE_CHARMS],
  };
}

function uniqValid<T extends string>(arr: unknown, validMap: Record<string, unknown>, base: T[]): T[] {
  const out = new Set<T>(base);
  if (Array.isArray(arr)) {
    for (const item of arr) {
      if (typeof item === 'string' && item in validMap) {
        out.add(item as T);
      }
    }
  }
  return Array.from(out);
}

export function loadProgression(): PlayerProgression {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESSION_STORAGE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return createDefaultProgression();
    const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(raw.level) || 1)));
    const xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
    const credits = Math.max(0, Math.floor(Number(raw.credits) || 0));
    return {
      xp,
      level,
      credits,
      totalKills: Math.max(0, Math.floor(Number(raw.totalKills) || 0)),
      totalEscapes: Math.max(0, Math.floor(Number(raw.totalEscapes) || 0)),
      totalWins: Math.max(0, Math.floor(Number(raw.totalWins) || 0)),
      totalRounds: Math.max(0, Math.floor(Number(raw.totalRounds) || 0)),
      totalEarned: Math.max(0, Math.floor(Number(raw.totalEarned) || STARTING_CREDITS)),
      unlockedRoles: uniqValid<RoleId>(raw.unlockedRoles, ROLES, FREE_ROLES),
      unlockedWeapons: uniqValid<WeaponId>(raw.unlockedWeapons, WEAPONS, FREE_WEAPONS),
      unlockedRpItems: uniqValid<RpItemId>(raw.unlockedRpItems, RP_ITEMS, FREE_RP_ITEMS),
      unlockedSkins: uniqValid<CharacterSkinId>(raw.unlockedSkins, CHARACTER_SKINS, FREE_SKINS),
      unlockedPatterns: uniqValid<WeaponPatternId>(raw.unlockedPatterns, WEAPON_PATTERNS, FREE_PATTERNS),
      unlockedMuzzles: uniqValid<WeaponMuzzleDecorId>(raw.unlockedMuzzles, MUZZLE_DECOR_LABELS, FREE_MUZZLES),
      unlockedTacticals: uniqValid<WeaponTacticalDecorId>(raw.unlockedTacticals, TACTICAL_DECOR_LABELS, FREE_TACTICALS),
      unlockedOptics: uniqValid<WeaponOpticDecorId>(raw.unlockedOptics, OPTIC_DECOR_LABELS, FREE_OPTICS),
      unlockedCharms: uniqValid<WeaponCharmDecorId>(raw.unlockedCharms, CHARM_DECOR_LABELS, FREE_CHARMS),
    };
  } catch {
    return createDefaultProgression();
  }
}

export function saveProgression(p: PlayerProgression): void {
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

export function resetProgression(): PlayerProgression {
  const fresh = createDefaultProgression();
  saveProgression(fresh);
  return fresh;
}

export function getUnlockReq(category: UnlockCategory, id: string): UnlockReq {
  switch (category) {
    case 'role':
      return ROLE_REQS[id as RoleId] ?? { level: 1, price: 0 };
    case 'weapon':
      return WEAPON_REQS[id as WeaponId] ?? { level: 1, price: 0 };
    case 'rp':
      return RP_ITEM_REQS[id as RpItemId] ?? { level: 1, price: 0 };
    case 'skin':
      return SKIN_REQS[id as CharacterSkinId] ?? { level: 1, price: 0 };
    case 'pattern':
      return PATTERN_REQS[id as WeaponPatternId] ?? { level: 1, price: 0 };
    case 'muzzle':
      return MUZZLE_REQS[id as WeaponMuzzleDecorId] ?? { level: 1, price: 0 };
    case 'tactical':
      return TACTICAL_REQS[id as WeaponTacticalDecorId] ?? { level: 1, price: 0 };
    case 'optic':
      return OPTIC_REQS[id as WeaponOpticDecorId] ?? { level: 1, price: 0 };
    case 'charm':
      return CHARM_REQS[id as WeaponCharmDecorId] ?? { level: 1, price: 0 };
  }
}

export function isUnlocked(p: PlayerProgression, category: UnlockCategory, id: string): boolean {
  const req = getUnlockReq(category, id);
  if (req.price === 0 && req.level <= 1) return true;
  switch (category) {
    case 'role':
      return p.unlockedRoles.includes(id as RoleId);
    case 'weapon':
      return p.unlockedWeapons.includes(id as WeaponId);
    case 'rp':
      return p.unlockedRpItems.includes(id as RpItemId);
    case 'skin':
      return p.unlockedSkins.includes(id as CharacterSkinId);
    case 'pattern':
      return p.unlockedPatterns.includes(id as WeaponPatternId);
    case 'muzzle':
      return p.unlockedMuzzles.includes(id as WeaponMuzzleDecorId);
    case 'tactical':
      return p.unlockedTacticals.includes(id as WeaponTacticalDecorId);
    case 'optic':
      return p.unlockedOptics.includes(id as WeaponOpticDecorId);
    case 'charm':
      return p.unlockedCharms.includes(id as WeaponCharmDecorId);
  }
}

export function canPurchase(
  p: PlayerProgression,
  category: UnlockCategory,
  id: string
): { ok: boolean; reason?: 'owned' | 'level' | 'credits'; req: UnlockReq } {
  const req = getUnlockReq(category, id);
  if (isUnlocked(p, category, id)) {
    return { ok: false, reason: 'owned', req };
  }
  if (p.level < req.level) {
    return { ok: false, reason: 'level', req };
  }
  if (p.credits < req.price) {
    return { ok: false, reason: 'credits', req };
  }
  return { ok: true, req };
}

export function purchaseUnlock(
  p: PlayerProgression,
  category: UnlockCategory,
  id: string
): { ok: boolean; progression: PlayerProgression; message: string } {
  const check = canPurchase(p, category, id);
  if (!check.ok) {
    if (check.reason === 'owned') return { ok: true, progression: p, message: 'Zaten sahip.' };
    if (check.reason === 'level') {
      return {
        ok: false,
        progression: p,
        message: `Bu öğe için Seviye ${check.req.level} gerekli (Mevcut: Lv.${p.level}).`,
      };
    }
    return {
      ok: false,
      progression: p,
      message: `Yetersiz kredi! ${formatCredits(check.req.price)} gerekli (Mevcut: ${formatCredits(p.credits)}).`,
    };
  }

  const next: PlayerProgression = {
    ...p,
    credits: p.credits - check.req.price,
    unlockedRoles: [...p.unlockedRoles],
    unlockedWeapons: [...p.unlockedWeapons],
    unlockedRpItems: [...p.unlockedRpItems],
    unlockedSkins: [...p.unlockedSkins],
    unlockedPatterns: [...p.unlockedPatterns],
    unlockedMuzzles: [...p.unlockedMuzzles],
    unlockedTacticals: [...p.unlockedTacticals],
    unlockedOptics: [...p.unlockedOptics],
    unlockedCharms: [...p.unlockedCharms],
  };

  switch (category) {
    case 'role':
      next.unlockedRoles.push(id as RoleId);
      break;
    case 'weapon':
      next.unlockedWeapons.push(id as WeaponId);
      break;
    case 'rp':
      next.unlockedRpItems.push(id as RpItemId);
      break;
    case 'skin':
      next.unlockedSkins.push(id as CharacterSkinId);
      break;
    case 'pattern':
      next.unlockedPatterns.push(id as WeaponPatternId);
      break;
    case 'muzzle':
      next.unlockedMuzzles.push(id as WeaponMuzzleDecorId);
      break;
    case 'tactical':
      next.unlockedTacticals.push(id as WeaponTacticalDecorId);
      break;
    case 'optic':
      next.unlockedOptics.push(id as WeaponOpticDecorId);
      break;
    case 'charm':
      next.unlockedCharms.push(id as WeaponCharmDecorId);
      break;
  }

  saveProgression(next);
  return {
    ok: true,
    progression: next,
    message: `Satın alındı! (-${formatCredits(check.req.price)})`,
  };
}

export function applyProgressionReward(
  p: PlayerProgression,
  xpDelta: number,
  creditsDelta: number,
  statDelta?: Partial<Pick<PlayerProgression, 'totalKills' | 'totalEscapes' | 'totalWins' | 'totalRounds'>>
): RewardResult {
  const xpGained = Math.max(0, Math.floor(xpDelta));
  const creditsGained = Math.max(0, Math.floor(creditsDelta));

  let level = p.level;
  let xp = p.xp + xpGained;
  const newLevels: number[] = [];
  let levelUpBonusCredits = 0;

  while (level < MAX_LEVEL && xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    newLevels.push(level);
    levelUpBonusCredits += getLevelUpBonus(level);
  }

  const totalCreditsAdded = creditsGained + levelUpBonusCredits;
  const next: PlayerProgression = {
    ...p,
    xp,
    level,
    credits: p.credits + totalCreditsAdded,
    totalEarned: p.totalEarned + totalCreditsAdded,
    totalKills: p.totalKills + (statDelta?.totalKills ?? 0),
    totalEscapes: p.totalEscapes + (statDelta?.totalEscapes ?? 0),
    totalWins: p.totalWins + (statDelta?.totalWins ?? 0),
    totalRounds: p.totalRounds + (statDelta?.totalRounds ?? 0),
  };

  saveProgression(next);
  return {
    progression: next,
    xpGained,
    creditsGained,
    leveledUp: newLevels.length > 0,
    newLevels,
    levelUpBonusCredits,
  };
}

export function sanitizeCosmeticsForProgression(
  c: PlayerCosmetics,
  p: PlayerProgression
): PlayerCosmetics {
  return {
    characterSkin: isUnlocked(p, 'skin', c.characterSkin)
      ? c.characterSkin
      : DEFAULT_COSMETICS.characterSkin,
    weaponPattern: isUnlocked(p, 'pattern', c.weaponPattern)
      ? c.weaponPattern
      : DEFAULT_COSMETICS.weaponPattern,
    weaponDecor: {
      muzzle: isUnlocked(p, 'muzzle', c.weaponDecor.muzzle)
        ? c.weaponDecor.muzzle
        : DEFAULT_COSMETICS.weaponDecor.muzzle,
      tactical: isUnlocked(p, 'tactical', c.weaponDecor.tactical)
        ? c.weaponDecor.tactical
        : DEFAULT_COSMETICS.weaponDecor.tactical,
      optic: isUnlocked(p, 'optic', c.weaponDecor.optic)
        ? c.weaponDecor.optic
        : DEFAULT_COSMETICS.weaponDecor.optic,
      charm: isUnlocked(p, 'charm', c.weaponDecor.charm)
        ? c.weaponDecor.charm
        : DEFAULT_COSMETICS.weaponDecor.charm,
    },
  };
}

export function formatCredits(amount: number): string {
  return `${Math.max(0, Math.floor(amount)).toLocaleString('tr-TR')} ₵`;
}

export function unlockAllItems(p: PlayerProgression): PlayerProgression {
  const next: PlayerProgression = {
    ...p,
    unlockedRoles: Object.keys(ROLES) as RoleId[],
    unlockedWeapons: Object.keys(WEAPONS) as WeaponId[],
    unlockedRpItems: Object.keys(RP_ITEMS) as RpItemId[],
    unlockedSkins: Object.keys(CHARACTER_SKINS) as CharacterSkinId[],
    unlockedPatterns: Object.keys(WEAPON_PATTERNS) as WeaponPatternId[],
    unlockedMuzzles: Object.keys(MUZZLE_DECOR_LABELS) as WeaponMuzzleDecorId[],
    unlockedTacticals: Object.keys(TACTICAL_DECOR_LABELS) as WeaponTacticalDecorId[],
    unlockedOptics: Object.keys(OPTIC_DECOR_LABELS) as WeaponOpticDecorId[],
    unlockedCharms: Object.keys(CHARM_DECOR_LABELS) as WeaponCharmDecorId[],
  };
  saveProgression(next);
  return next;
}

export function setOwnerLevel(p: PlayerProgression, targetLevel: number): PlayerProgression {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(targetLevel)));
  const next: PlayerProgression = {
    ...p,
    level: clamped,
    xp: 0,
  };
  saveProgression(next);
  return next;
}
