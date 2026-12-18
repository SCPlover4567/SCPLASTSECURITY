import { EXIT_POS, PANEL_POS, RoleId, SCP914_POS } from './data';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export interface BotPresetConfig {
  enabled: boolean;
  count: number; // total target bots (0 - 38)
  difficulty: BotDifficulty;
}

export const DEFAULT_BOT_CONFIG: BotPresetConfig = {
  enabled: true,
  count: 24,
  difficulty: 'normal',
};

export interface NavNode {
  id: string;
  x: number;
  y: number;
  neighbors: string[];
}

export const SITE_NAV_GRAPH: NavNode[] = [
  // North Wing: Helipad, Gözetleme, North Containment Spine & SCP Chambers
  { id: 'HELIPAD', x: 1800, y: 440, neighbors: ['HELI_W', 'HELI_E'] },
  { id: 'HELI_W', x: 1440, y: 580, neighbors: ['HELIPAD', 'NC_W_MID'] },
  { id: 'HELI_E', x: 2160, y: 580, neighbors: ['HELIPAD', 'NC_E_MID'] },
  { id: 'OBS_ROOM', x: 1800, y: 690, neighbors: ['NC_W_MID', 'NC_E_MID', 'LOBI_N'] },

  { id: 'SCP106_CELL', x: 285, y: 480, neighbors: ['NC_106'] },
  { id: 'SCP049_CELL', x: 530, y: 490, neighbors: ['NC_049'] },
  { id: 'SCP008_CELL', x: 770, y: 490, neighbors: ['NC_008'] },
  { id: 'SCP035_CELL', x: 1010, y: 490, neighbors: ['NC_035'] },
  { id: 'SCP055_CELL', x: 1255, y: 480, neighbors: ['NC_055'] },

  { id: 'SCP173_CELL', x: 2335, y: 490, neighbors: ['NC_173'] },
  { id: 'SCP096_CELL', x: 2565, y: 490, neighbors: ['NC_096'] },
  { id: 'SCP682_CELL', x: 2815, y: 480, neighbors: ['NC_682'] },
  { id: 'SCP939_CELL', x: 3062, y: 490, neighbors: ['NC_939'] },
  { id: 'SCP023_CELL', x: 3287, y: 490, neighbors: ['NC_023'] },

  { id: 'NC_WEST', x: 220, y: 740, neighbors: ['VENT_NW', 'NC_106', 'MCN_W'] },
  { id: 'NC_106', x: 305, y: 740, neighbors: ['NC_WEST', 'SCP106_CELL', 'NC_049', 'MCN_W'] },
  { id: 'NC_049', x: 540, y: 740, neighbors: ['NC_106', 'SCP049_CELL', 'NC_008'] },
  { id: 'NC_008', x: 780, y: 740, neighbors: ['NC_049', 'SCP008_CELL', 'NC_035', 'MCN_LAB'] },
  { id: 'NC_035', x: 1020, y: 740, neighbors: ['NC_008', 'SCP035_CELL', 'NC_055', 'MCN_LAB'] },
  { id: 'NC_055', x: 1255, y: 740, neighbors: ['NC_035', 'SCP055_CELL', 'NC_W_MID'] },
  { id: 'NC_W_MID', x: 1425, y: 740, neighbors: ['NC_055', 'HELI_W', 'OBS_ROOM', 'LOBI_NW'] },
  { id: 'NC_E_MID', x: 2175, y: 740, neighbors: ['HELI_E', 'OBS_ROOM', 'LOBI_NE', 'NC_173'] },
  { id: 'NC_173', x: 2305, y: 740, neighbors: ['NC_E_MID', 'SCP173_CELL', 'NC_096', 'MCN_DINING'] },
  { id: 'NC_096', x: 2535, y: 740, neighbors: ['NC_173', 'SCP096_CELL', 'NC_682', 'MCN_DINING'] },
  { id: 'NC_682', x: 2775, y: 740, neighbors: ['NC_096', 'SCP682_CELL', 'NC_939'] },
  { id: 'NC_939', x: 3035, y: 740, neighbors: ['NC_682', 'SCP939_CELL', 'NC_023', 'MCN_KITCHEN'] },
  { id: 'NC_023', x: 3255, y: 740, neighbors: ['NC_939', 'SCP023_CELL', 'NC_EAST'] },
  { id: 'NC_EAST', x: 3340, y: 740, neighbors: ['NC_023', 'VENT_NE'] },

  // Middle Spine & Central Rooms
  { id: 'MCN_W', x: 375, y: 890, neighbors: ['NC_WEST', 'NC_106', 'STORAGE_914', 'MCN_LAB'] },
  { id: 'MCN_LAB', x: 1015, y: 890, neighbors: ['MCN_W', 'NC_008', 'NC_035', 'LABS', 'LOBI_NW'] },
  { id: 'LOBI_NW', x: 1480, y: 890, neighbors: ['NC_W_MID', 'MCN_LAB', 'LOBI_CENTER'] },
  { id: 'LOBI_N', x: 1800, y: 920, neighbors: ['OBS_ROOM', 'LOBI_CENTER'] },
  { id: 'LOBI_NE', x: 2120, y: 890, neighbors: ['NC_E_MID', 'LOBI_CENTER', 'MCN_DINING'] },
  { id: 'MCN_DINING', x: 2485, y: 890, neighbors: ['LOBI_NE', 'NC_173', 'NC_096', 'DINING', 'MCN_KITCHEN'] },
  { id: 'MCN_KITCHEN', x: 3085, y: 890, neighbors: ['MCN_DINING', 'NC_939', 'KITCHEN'] },

  { id: 'STORAGE_914', x: SCP914_POS[0], y: 1200, neighbors: ['MCN_W', 'LABS', 'MCS_W', 'VENT_W_STOR'] },
  { id: 'LABS', x: 1015, y: 1185, neighbors: ['MCN_LAB', 'STORAGE_914', 'LOBI_CENTER', 'MCS_LAB'] },
  { id: 'LOBI_CENTER', x: 1800, y: 1190, neighbors: ['LOBI_NW', 'LOBI_N', 'LOBI_NE', 'LABS', 'DINING', 'LOBI_SW', 'LOBI_S', 'LOBI_SE'] },
  { id: 'DINING', x: 2485, y: 1190, neighbors: ['MCN_DINING', 'LOBI_CENTER', 'KITCHEN', 'MCS_DINING'] },
  { id: 'KITCHEN', x: 3085, y: 1190, neighbors: ['MCN_KITCHEN', 'DINING', 'MCS_KITCHEN', 'VENT_E_KITCH'] },

  { id: 'MCS_W', x: 375, y: 1490, neighbors: ['STORAGE_914', 'REACTOR', 'MCS_LAB'] },
  { id: 'MCS_LAB', x: 1015, y: 1490, neighbors: ['MCS_W', 'LABS', 'MEDBAY', 'LOUNGE', 'LOBI_SW'] },
  { id: 'LOBI_SW', x: 1480, y: 1490, neighbors: ['MCS_LAB', 'LOBI_CENTER', 'LOBI_S'] },
  { id: 'LOBI_S', x: 1800, y: 1500, neighbors: ['LOBI_CENTER', 'LOBI_SW', 'LOBI_SE', 'ENTRANCE'] },
  { id: 'LOBI_SE', x: 2120, y: 1490, neighbors: ['LOBI_CENTER', 'LOBI_S', 'MCS_EZ'] },
  { id: 'MCS_EZ', x: 2275, y: 1490, neighbors: ['LOBI_SE', 'OFFICES', 'MCS_DINING'] },
  { id: 'MCS_DINING', x: 2485, y: 1490, neighbors: ['MCS_EZ', 'DINING', 'ARCHIVE', 'MCS_KITCHEN'] },
  { id: 'MCS_KITCHEN', x: 3175, y: 1490, neighbors: ['MCS_DINING', 'KITCHEN', 'TECH'] },

  // South Wing
  { id: 'REACTOR', x: PANEL_POS[0], y: 1785, neighbors: ['MCS_W', 'MEDBAY', 'ESCAPE_TUNNEL', 'VENT_W_REAC'] },
  { id: 'MEDBAY', x: 885, y: 1785, neighbors: ['MCS_LAB', 'REACTOR', 'LOUNGE', 'VENT_SW_MED'] },
  { id: 'LOUNGE', x: 1420, y: 1680, neighbors: ['MCS_LAB', 'MEDBAY', 'ENTRANCE', 'VENT_SW_LNG'] },
  { id: 'ENTRANCE', x: 1800, y: 1780, neighbors: ['LOBI_S', 'LOUNGE', 'OFFICES', 'VENT_SW_ENT', 'VENT_SE_ENT'] },
  { id: 'OFFICES', x: 2275, y: 1780, neighbors: ['MCS_EZ', 'ENTRANCE', 'ARCHIVE', 'VENT_SE_OFF'] },
  { id: 'ARCHIVE', x: 2740, y: 1780, neighbors: ['MCS_DINING', 'OFFICES', 'TECH', 'BUNKER'] },
  { id: 'TECH', x: 3180, y: 1780, neighbors: ['MCS_KITCHEN', 'ARCHIVE', 'BUNKER', 'VENT_E_TECH'] },

  // Lower Tunnels & Chaos Underground Bunker
  { id: 'ESCAPE_TUNNEL', x: 380, y: 2180, neighbors: ['REACTOR', 'SUR_EXIT', 'VENT_W_ESC', 'VENT_SW_ESC'] },
  { id: 'SUR_EXIT', x: EXIT_POS[0], y: EXIT_POS[1], neighbors: ['ESCAPE_TUNNEL'] },
  { id: 'BUNKER', x: 3090, y: 2180, neighbors: ['TECH', 'ARCHIVE', 'VENT_E_BUNK', 'VENT_SE_BUNK'] },

  // Walkable Ventilation Duct Graph (Used heavily by Chaos & stealth escapes)
  { id: 'VENT_E_BUNK', x: 3440, y: 2180, neighbors: ['BUNKER', 'VENT_E_TECH'] },
  { id: 'VENT_E_TECH', x: 3440, y: 1785, neighbors: ['VENT_E_BUNK', 'TECH', 'VENT_E_KITCH'] },
  { id: 'VENT_E_KITCH', x: 3440, y: 1185, neighbors: ['VENT_E_TECH', 'KITCHEN', 'VENT_NE'] },
  { id: 'VENT_NE', x: 3440, y: 730, neighbors: ['VENT_E_KITCH', 'NC_EAST'] },

  { id: 'VENT_SE_BUNK', x: 2710, y: 2080, neighbors: ['BUNKER', 'VENT_SE_OFF'] },
  { id: 'VENT_SE_OFF', x: 2270, y: 2080, neighbors: ['VENT_SE_BUNK', 'OFFICES', 'VENT_SE_ENT'] },
  { id: 'VENT_SE_ENT', x: 2060, y: 2080, neighbors: ['VENT_SE_OFF', 'ENTRANCE'] },

  { id: 'VENT_W_ESC', x: 120, y: 2180, neighbors: ['ESCAPE_TUNNEL', 'VENT_W_REAC'] },
  { id: 'VENT_W_REAC', x: 120, y: 1785, neighbors: ['VENT_W_ESC', 'REACTOR', 'VENT_W_STOR'] },
  { id: 'VENT_W_STOR', x: 120, y: 1185, neighbors: ['VENT_W_REAC', 'STORAGE_914', 'VENT_NW'] },
  { id: 'VENT_NW', x: 120, y: 730, neighbors: ['VENT_W_STOR', 'NC_WEST'] },

  { id: 'VENT_SW_ESC', x: 720, y: 2080, neighbors: ['ESCAPE_TUNNEL', 'VENT_SW_MED'] },
  { id: 'VENT_SW_MED', x: 895, y: 2080, neighbors: ['VENT_SW_ESC', 'MEDBAY', 'VENT_SW_LNG'] },
  { id: 'VENT_SW_LNG', x: 1355, y: 2080, neighbors: ['VENT_SW_MED', 'LOUNGE', 'VENT_SW_ENT'] },
  { id: 'VENT_SW_ENT', x: 1540, y: 2080, neighbors: ['VENT_SW_LNG', 'ENTRANCE'] },
];

const NODE_MAP = new Map(SITE_NAV_GRAPH.map((n) => [n.id, n]));

export function nearestNavNode(x: number, y: number, allowVents = true): NavNode {
  let best = SITE_NAV_GRAPH[0];
  let bestD = Infinity;
  for (const n of SITE_NAV_GRAPH) {
    if (!allowVents && n.id.startsWith('VENT_')) continue;
    const d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function nextWaypointToward(
  fromX: number,
  fromY: number,
  goalNodeId: string,
  allowVents = true
): NavNode {
  const start = nearestNavNode(fromX, fromY, allowVents);
  if (start.id === goalNodeId) return start;

  const queue: string[] = [start.id];
  const parent = new Map<string, string | null>([[start.id, null]]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === goalNodeId) {
      let step = cur;
      while (parent.get(step) && parent.get(step) !== start.id) {
        step = parent.get(step)!;
      }
      return NODE_MAP.get(step) || start;
    }
    const node = NODE_MAP.get(cur);
    if (!node) continue;
    for (const nb of node.neighbors) {
      if (!allowVents && nb.startsWith('VENT_')) continue;
      if (!parent.has(nb)) {
        parent.set(nb, cur);
        queue.push(nb);
      }
    }
  }
  return start;
}

const BOT_CALLSIGNS: Record<RoleId, string[]> = {
  d: ['D-4912', 'D-7730', 'D-1104', 'D-8821', 'D-3095', 'D-6542', 'D-9183', 'D-2044', 'D-5519', 'D-3310'],
  sci: ['Dr. Yılmaz', 'Dr. Kaya', 'Prof. Demir', 'Dr. Arslan', 'Araştırmacı Öz', 'Dr. Şahin'],
  medic: ['Sıhhiye Deniz', 'Dr. Ece', 'Paramedik Bora', 'Sıhhiye Emre'],
  guard: ['Muhafız Can', 'Muhafız Mert', 'Güv. Şefi Alp', 'Muhafız Eren', 'Muhafız Kaan'],
  mtf: ['Nu-7 Çekiç', 'Nu-7 Kalkan', 'Nu-7 Kurt', 'Nu-7 Şahin'],
  mtf_e11: ['E-11 Tilki-1', 'E-11 Tilki-2', 'E-11 Gölge', 'E-11 Poyraz'],
  mtf_b7: ['B-7 KBRN-1', 'B-7 Radyon', 'B-7 İzotop', 'B-7 Karantina'],
  mtf_a1: ['A-1 Kızıl-1', 'A-1 Konsey', 'A-1 Muhafız', 'A-1 Sıfır'],
  mtf_z9: ['Z-9 Köstebek-1', 'Z-9 Kazıcı', 'Z-9 Tünel', 'Z-9 Kuvars'],
  mtf_e10: ['E-10 Gölge-Göz', 'E-10 Kalkan', 'E-10 Prizma', 'E-10 Kör'],
  mtf_t90: ['T-90 Açı', 'T-90 Kıvılcım', 'T-90 Zırh', 'T-90 Kesici'],
  mtf_i10: ['I-10 Federal-1', 'I-10 Ajan-K', 'I-10 Baskın', 'I-10 Şahin'],
  mtf_k10: ['K-10 Skynet-1', 'K-10 Siber', 'K-10 Veri', 'K-10 Piksel'],
  mtf_x8: ['X-8 Demir', 'X-8 Kale', 'X-8 Kış', 'X-8 Sonhat'],
  mtf_s9: ['S-9 Valkür-1', 'S-9 Paraşüt', 'S-9 Kartal', 'S-9 İrtifa'],
  chaos: ['Kaos Çakal', 'Kaos Akrep', 'Kaos Boran', 'Kaos Kuzgun', 'Kaos Sancak'],
  chaos_heavy: ['Kaos Balyoz', 'Kaos Demir', 'Kaos Zırh', 'Kaos Tank'],
  chaos_sniper: ['Kaos Baykuş', 'Kaos Hayalet', 'Kaos Kartal', 'Kaos Keskin'],
  chaos_engineer: ['Kaos Dinamit', 'Kaos Sabotaj', 'Kaos Mayın', 'Kaos Patlatıcı'],
  chaos_medic: ['Kaos Serum', 'Kaos Doktor', 'Kaos İksir', 'Kaos Sıhhiye'],
  chaos_pyro: ['Kaos Alev', 'Kaos Termit', 'Kaos Kor', 'Kaos Kıvılcım'],
  s173: ['SCP-173'],
  s049: ['SCP-049'],
  s096: ['SCP-096'],
  s939: ['SCP-939'],
  s106: ['SCP-106'],
  s682: ['SCP-682'],
  s035: ['SCP-035'],
  s008: ['SCP-008'],
  s055: ['SCP-055'],
  s023: ['SCP-023'],
  o5_director: ['O5-1 Direktör', 'O5-7 Gözcü'],
  janitor: ['Görevli Ahmet', 'Görevli Murat', 'Bakımcı Selim'],
  engineer: ['Müh. Kerem', 'Müh. Baran', 'Tekn. Emre'],
  mtf_o1: ['O-1 Yasa-1', 'O-1 Terazi', 'O-1 Etik'],
  mtf_nu7h: ['Nu-7 Balyoz', 'Nu-7 Ağır-1', 'Nu-7 Topçu'],
  chaos_exec: ['Kaos İnfaz', 'Kaos Orak', 'Kaos Gölge'],
  d_veteran: ['D-9901', 'D-4488', 'D-1914'],
  s457: ['SCP-457'],
};

export function pickBotName(role: RoleId, index: number): string {
  const pool = BOT_CALLSIGNS[role];
  const base = pool[index % pool.length];
  const suffix = index >= pool.length ? ` #${Math.floor(index / pool.length) + 1}` : '';
  return `[BOT] ${base}${suffix}`;
}

export function pickBotRoster(totalCount: number, includeScps = true): RoleId[] {
  const roster: RoleId[] = [];
  if (totalCount <= 0) return roster;

  if (includeScps && totalCount >= 5) {
    const allScps: RoleId[] = ['s173', 's049', 's096', 's939', 's106', 's682', 's035', 's008', 's055', 's023', 's457'];
    // Shuffle so all 11 SCP anomalies rotate naturally across matches
    for (let i = allScps.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allScps[i], allScps[j]] = [allScps[j], allScps[i]];
    }
    const scpCount = totalCount >= 32 ? 11 : totalCount >= 22 ? 7 : 5;
    roster.push(...allScps.slice(0, scpCount));
  } else if (includeScps && totalCount >= 2) {
    roster.push('s682', 's457');
  }

  const weights: RoleId[] = [
    'd', 'd', 'd_veteran',
    'sci', 'sci', 'janitor', 'engineer',
    'medic', 'o5_director',
    'guard', 'guard',
    'mtf', 'mtf_e11', 'mtf_b7', 'mtf_a1', 'mtf_o1', 'mtf_nu7h',
    'mtf_z9', 'mtf_e10', 'mtf_t90', 'mtf_i10', 'mtf_k10', 'mtf_x8', 'mtf_s9',
    'chaos', 'chaos_heavy', 'chaos_sniper', 'chaos_engineer', 'chaos_medic', 'chaos_pyro', 'chaos_exec',
  ];
  let idx = 0;
  while (roster.length < totalCount) {
    roster.push(weights[idx % weights.length]);
    idx++;
  }
  return roster;
}

export function pickBotGoalNode(role: RoleId, cardLevel: number, roundTime: number, seed: number): string {
  if (role === 'd' || role === 'sci') {
    if (cardLevel >= 3 || roundTime > 150) return 'SUR_EXIT';
    if (cardLevel >= 2) return seed % 2 === 0 ? 'MEDBAY' : 'REACTOR';
    return seed % 3 === 0 ? 'STORAGE_914' : 'LABS';
  }
  if (
    role === 'guard' ||
    role === 'medic' ||
    role === 'mtf' ||
    role.startsWith('mtf_')
  ) {
    const patrol = ['LOBI_CENTER', 'OBS_ROOM', 'LABS', 'DINING', 'ENTRANCE', 'REACTOR', 'MEDBAY'];
    const slot = Math.floor((roundTime / 26 + seed) % patrol.length);
    return patrol[slot];
  }
  if (role.startsWith('chaos')) {
    // Chaos Insurgency infiltrates via Vents & Breach Walls into Labs, Dining, Reactor, and North Containment
    const targets = ['TECH', 'KITCHEN', 'DINING', 'LOBI_CENTER', 'OFFICES', 'REACTOR', 'NC_682', 'NC_008'];
    const slot = Math.floor((roundTime / 28 + seed) % targets.length);
    return targets[slot];
  }
  const scpTargets = ['LOBI_CENTER', 'LABS', 'DINING', 'MEDBAY', 'LOUNGE', 'ENTRANCE'];
  const slot = Math.floor((roundTime / 22 + seed) % scpTargets.length);
  return scpTargets[slot];
}

export function getDifficultyMultipliers(diff: BotDifficulty): {
  aimAccuracy: number;
  reactionDelay: number;
  sightRange: number;
} {
  if (diff === 'easy') return { aimAccuracy: 0.35, reactionDelay: 1.45, sightRange: 250 };
  if (diff === 'hard') return { aimAccuracy: 0.78, reactionDelay: 0.8, sightRange: 400 };
  return { aimAccuracy: 0.56, reactionDelay: 1.0, sightRange: 325 };
}
