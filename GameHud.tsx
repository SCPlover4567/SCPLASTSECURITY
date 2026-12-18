import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Compass,
  Copy,
  Crosshair,
  HeartPulse,
  KeyRound,
  Lock,
  Megaphone,
  MessageSquare,
  PackagePlus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Skull,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  UserCog,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { BotDifficulty } from '../game/bots';
import {
  EXIT_POS,
  FACILITY_ROOMS,
  HELIPAD_POS,
  MAP_HEIGHT,
  MAP_WIDTH,
  PANEL_POS,
  ROLES,
  RoleId,
  SCP914_POS,
  TEAM_COLORS,
  TeamId,
  VENT_SHAFT_RECTS,
  WEAPONS,
  WW2_WEAPON_IDS,
  WeaponId,
} from '../game/data';
import {
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  LastSecurityEngine,
} from '../game/engine';
import { EMOTE_CATEGORIES, EMOTE_LIST, EMOTION_LABELS, type EmoteCategory } from '../game/emotions';
import {
  CHARACTER_SKINS,
  CHARM_DECOR_LABELS,
  loadCosmetics,
  MUZZLE_DECOR_LABELS,
  OPTIC_DECOR_LABELS,
  saveCosmetics,
  TACTICAL_DECOR_LABELS,
  WEAPON_PATTERNS,
  type CharacterSkinId,
  type PlayerCosmetics,
  type WeaponCharmDecorId,
  type WeaponMuzzleDecorId,
  type WeaponOpticDecorId,
  type WeaponPatternId,
  type WeaponTacticalDecorId,
} from '../game/cosmetics';
import {
  DEFAULT_RP_KEYBINDS,
  formatKeyLabel,
  RP_ITEMS,
  RP_ITEM_CATEGORIES,
  RP_ITEM_LIST,
  type RpItemCategory,
  type RpKeybinds,
} from '../game/rpItems';
import {
  canPurchase,
  formatCredits,
  getRankTitle,
  getUnlockReq,
  isUnlocked,
  xpRequiredForLevel,
  type UnlockCategory,
} from '../game/progression';
import { RpPhase } from '../game/serverTypes';

export type UiOverlay = 'none' | 'chat' | 'scoreboard' | 'admin' | 'emotes' | 'rp_items';

interface GameHudProps {
  hud: HudSnapshot;
  isPC: boolean;
  settings: GameSettings;
  uiOverlay: UiOverlay;
  engineRef: React.MutableRefObject<LastSecurityEngine | null>;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onOpenOverlay: (overlay: UiOverlay) => void;
  onCloseOverlay: () => void;
  onResume: () => void;
  onReturnMenu: () => void;
}

const RP_PHASE_META: Record<RpPhase, { label: string; cls: string }> = {
  safe: { label: 'GÜVENLİ / TEST RP', cls: 'border-emerald-500/60 bg-emerald-950/80 text-emerald-300' },
  yellow: { label: 'SARI ALARM', cls: 'border-amber-500/60 bg-amber-950/80 text-amber-300' },
  red: { label: 'KIRMIZI ALARM', cls: 'border-red-500/60 bg-red-950/80 text-red-300' },
  breach_off: { label: 'TAM ROLEPLAY (İHLAL KAPALI)', cls: 'border-sky-500/60 bg-sky-950/80 text-sky-300' },
};

const QUICK_SPAWN_ROLES: { id: RoleId; label: string; team: TeamId }[] = [
  { id: 'd', label: 'Sınıf-D', team: 'D' },
  { id: 'sci', label: 'Bilim İnsanı', team: 'F' },
  { id: 'medic', label: 'Sıhhiye', team: 'F' },
  { id: 'guard', label: 'Muhafız', team: 'F' },
  { id: 'mtf', label: 'MTF Nu-7', team: 'F' },
  { id: 'mtf_e11', label: 'MTF E-11', team: 'F' },
  { id: 'mtf_b7', label: 'MTF Beta-7', team: 'F' },
  { id: 'mtf_a1', label: 'MTF Alpha-1', team: 'F' },
  { id: 'mtf_z9', label: 'MTF Zeta-9', team: 'F' },
  { id: 'mtf_e10', label: 'MTF Eta-10', team: 'F' },
  { id: 'mtf_t90', label: 'MTF Theta-90', team: 'F' },
  { id: 'mtf_i10', label: 'MTF Iota-10', team: 'F' },
  { id: 'mtf_k10', label: 'MTF Kappa-10', team: 'F' },
  { id: 'mtf_x8', label: 'MTF Xi-8', team: 'F' },
  { id: 'mtf_s9', label: 'MTF Sigma-9', team: 'F' },
  { id: 'chaos', label: 'Kaos', team: 'C' },
  { id: 'chaos_heavy', label: 'Kaos Ağır', team: 'C' },
  { id: 'chaos_sniper', label: 'Kaos Nişancı', team: 'C' },
  { id: 'chaos_engineer', label: 'Kaos Sabotaj', team: 'C' },
  { id: 'chaos_medic', label: 'Kaos Sıhhiye', team: 'C' },
  { id: 'chaos_pyro', label: 'Kaos Alev', team: 'C' },
  { id: 's173', label: 'SCP-173', team: 'S' },
  { id: 's049', label: 'SCP-049', team: 'S' },
  { id: 's096', label: 'SCP-096', team: 'S' },
  { id: 's939', label: 'SCP-939', team: 'S' },
  { id: 's106', label: 'SCP-106', team: 'S' },
  { id: 's682', label: 'SCP-682', team: 'S' },
  { id: 's035', label: 'SCP-035', team: 'S' },
  { id: 's008', label: 'SCP-008', team: 'S' },
  { id: 's055', label: 'SCP-055', team: 'S' },
  { id: 's023', label: 'SCP-023', team: 'S' },
  { id: 's457', label: 'SCP-457', team: 'S' },
  { id: 'o5_director', label: 'O5 Direktörü', team: 'F' },
  { id: 'janitor', label: 'Görevli', team: 'F' },
  { id: 'engineer', label: 'Mühendis', team: 'F' },
  { id: 'mtf_o1', label: 'MTF Omega-1', team: 'F' },
  { id: 'mtf_nu7h', label: 'MTF Nu-7 Ağır', team: 'F' },
  { id: 'chaos_exec', label: 'Kaos İnfazcı', team: 'C' },
  { id: 'd_veteran', label: 'Kıdemli Sınıf-D', team: 'D' },
];

const ADMIN_ANNOUNCE_PRESETS = [
  'MTF destek birimleri tesis güvenliğini devralıyor.',
  'Tüm personel acil durum sığınaklarına geçsin.',
  'Sınıf-D koğuşu yüksek alarm seviyesinde — kaçaklara ateş serbest.',
  'Alfa Savaş Başlığı prosedürü devrede; yüzeye tahliye olun.',
];

const ADMIN_TELEPORT_SPOTS: { label: string; x: number; y: number; tone: string }[] = [
  { label: 'Ana Lobi', x: 1800, y: 1190, tone: 'border-slate-500/40 text-slate-200' },
  { label: 'Helikopter Pisti', x: HELIPAD_POS[0], y: HELIPAD_POS[1], tone: 'border-sky-500/40 text-sky-200' },
  { label: 'Gözetleme Odası', x: 1800, y: 680, tone: 'border-blue-500/40 text-blue-200' },
  { label: 'SCP-914 Depoları', x: SCP914_POS[0], y: SCP914_POS[1], tone: 'border-zinc-500/40 text-zinc-200' },
  { label: 'Nükleer Reaktör', x: PANEL_POS[0], y: PANEL_POS[1], tone: 'border-amber-500/40 text-amber-200' },
  { label: 'Medbay', x: 890, y: 1790, tone: 'border-cyan-500/40 text-cyan-200' },
  { label: 'Sınıf-D Koğuşu', x: 1370, y: 1790, tone: 'border-orange-500/40 text-orange-200' },
  { label: 'Kaos Sığınağı', x: 3100, y: 2240, tone: 'border-emerald-500/40 text-emerald-200' },
  { label: 'Acil Kaçış Tüneli', x: 420, y: 2240, tone: 'border-red-500/40 text-red-200' },
  { label: 'SCP-682 Tankı', x: 2815, y: 420, tone: 'border-lime-500/40 text-lime-200' },
  { label: 'SCP-173 Hücresi', x: 2335, y: 440, tone: 'border-yellow-600/40 text-yellow-200' },
  { label: 'SCP-106 Hücresi', x: 285, y: 420, tone: 'border-purple-500/40 text-purple-200' },
];

type AdminTab = 'facility' | 'weapons' | 'bots' | 'self' | 'players';

type WeaponCategoryFilter = 'all' | 'ww2' | 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'sniper' | 'heavy';

const WEAPON_FILTER_TABS: { id: WeaponCategoryFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'ww2', label: '2. Dünya Savaşı (22)' },
  { id: 'pistol', label: 'Tabancalar' },
  { id: 'smg', label: 'Hafif Makineli' },
  { id: 'rifle', label: 'Piyade Tüfeği' },
  { id: 'shotgun', label: 'Pompalı' },
  { id: 'sniper', label: 'Keskin Nişancı' },
  { id: 'heavy', label: 'Ağır & Plazma' },
];

const NEW_WEAPON_IDS = new Set<WeaponId>([
  'usp_silenced',
  'mp7',
  'g36c',
  'aa12',
  'barrett',
  'plasma_rifle',
  'famas',
  'asval',
  'aug',
  'm1014',
  'm200',
  'tesla',
]);

function getWeaponCategoryGroup(id: WeaponId): Exclude<WeaponCategoryFilter, 'all' | 'ww2'> {
  if (
    id === 'pistol' ||
    id === 'revolver' ||
    id === 'deagle' ||
    id === 'usp_silenced' ||
    id === 'luger' ||
    id === 'm1911' ||
    id === 'walther_p38' ||
    id === 'tt33'
  ) {
    return 'pistol';
  }
  if (
    id === 'smg' ||
    id === 'p90' ||
    id === 'vector' ||
    id === 'mp7' ||
    id === 'thompson' ||
    id === 'mp40' ||
    id === 'ppsh41' ||
    id === 'sten' ||
    id === 'm3grease'
  ) {
    return 'smg';
  }
  if (
    id === 'rifle' ||
    id === 'ak' ||
    id === 'scar' ||
    id === 'g36c' ||
    id === 'famas' ||
    id === 'asval' ||
    id === 'aug' ||
    id === 'm1garand' ||
    id === 'kar98k' ||
    id === 'mosin' ||
    id === 'lee_enfield' ||
    id === 'stg44' ||
    id === 'm1carbine'
  ) {
    return 'rifle';
  }
  if (
    id === 'shotgun' ||
    id === 'spas12' ||
    id === 'aa12' ||
    id === 'm1014' ||
    id === 'trench_gun'
  ) {
    return 'shotgun';
  }
  if (
    id === 'dmr' ||
    id === 'sniper' ||
    id === 'barrett' ||
    id === 'm200' ||
    id === 'springfield' ||
    id === 'ptrs41'
  ) {
    return 'sniper';
  }
  return 'heavy';
}

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  isPC,
  settings,
  uiOverlay,
  engineRef,
  onUpdateSettings,
  onOpenOverlay,
  onCloseOverlay,
  onResume,
  onReturnMenu,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookLast = useRef({ x: 0, y: 0 });

  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState<'global' | 'radio'>('global');

  // Admin panel local inputs & tab states
  const [adminTab, setAdminTab] = useState<AdminTab>('facility');
  const [adminBotCount, setAdminBotCount] = useState(hud.botCount);
  const [adminBotDiff, setAdminBotDiff] = useState<BotDifficulty>(hud.botDifficulty);
  const [botRoleFilter, setBotRoleFilter] = useState<'all' | TeamId>('all');
  const [botSpawnQty, setBotSpawnQty] = useState<1 | 3>(1);
  const [selfRoleTarget, setSelfRoleTarget] = useState<RoleId>(hud.roleId || 'mtf_a1');
  const [giveWeaponTarget, setGiveWeaponTarget] = useState<WeaponId>('scar');
  const [weaponCategoryFilter, setWeaponCategoryFilter] = useState<WeaponCategoryFilter>('all');
  const [emoteCategoryFilter, setEmoteCategoryFilter] = useState<'all' | EmoteCategory>('all');
  const [rpItemCategoryFilter, setRpItemCategoryFilter] = useState<'all' | RpItemCategory>('all');
  const [rpModalTab, setRpModalTab] = useState<'items' | 'cosmetics'>('items');
  const [rebindingRpKey, setRebindingRpKey] = useState<keyof RpKeybinds | null>(null);
  const [liveCosmetics, setLiveCosmetics] = useState<PlayerCosmetics>(() => loadCosmetics());
  const [weaponSearch, setWeaponSearch] = useState('');
  const [announceInput, setAnnounceInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const applyLiveCosmetics = (next: PlayerCosmetics) => {
    setLiveCosmetics(next);
    saveCosmetics(next);
    engineRef.current?.setPlayerCosmetics(next);
  };

  const tryBuyAndApplyCosmetic = (
    category: UnlockCategory,
    id: string,
    applyFn: () => void
  ) => {
    if (isUnlocked(hud.progression, category, id)) {
      applyFn();
      return;
    }
    const res = engineRef.current?.purchaseItem(category, id);
    if (res?.ok) {
      applyFn();
    }
  };

  useEffect(() => {
    if (!rebindingRpKey) return;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.key.toLowerCase();
      if (raw === 'escape') {
        setRebindingRpKey(null);
        return;
      }
      if (['w', 'a', 's', 'd', 'tab', 'f4', 'shift', 'control', 'alt', 'meta'].includes(raw)) {
        return;
      }
      const next: RpKeybinds = {
        ...hud.rpKeybinds,
        [rebindingRpKey]: raw,
      };
      engineRef.current?.setRpKeybinds(next);
      setRebindingRpKey(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [rebindingRpKey, hud.rpKeybinds, engineRef]);

  useEffect(() => {
    if (uiOverlay !== 'rp_items') {
      setRebindingRpKey(null);
    } else {
      setLiveCosmetics(loadCosmetics());
    }
  }, [uiOverlay]);

  useEffect(() => {
    if (uiOverlay !== 'rp_items' || rebindingRpKey) return;
    const onRpCloseKey = (ev: KeyboardEvent) => {
      const low = ev.key.toLowerCase();
      if (
        ev.key === 'Escape' ||
        low === hud.rpKeybinds.bagKey ||
        (hud.rpKeybinds.bagKey === 'l' && ev.code === 'KeyL')
      ) {
        ev.preventDefault();
        onCloseOverlay();
      }
    };
    window.addEventListener('keydown', onRpCloseKey);
    return () => window.removeEventListener('keydown', onRpCloseKey);
  }, [uiOverlay, rebindingRpKey, hud.rpKeybinds.bagKey, onCloseOverlay]);

  useEffect(() => {
    setAdminBotCount(hud.botCount);
    setAdminBotDiff(hud.botDifficulty);
  }, [hud.botCount, hud.botDifficulty]);

  useEffect(() => {
    setSelfRoleTarget(hud.roleId);
  }, [hud.roleId]);

  useEffect(() => {
    if (uiOverlay === 'chat') {
      setTimeout(() => chatInputRef.current?.focus(), 20);
    }
  }, [uiOverlay]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [hud.chat.length]);

  useEffect(() => {
    if (uiOverlay !== 'emotes') return;
    const onEmoteKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key.toLowerCase() === 'x') {
        ev.preventDefault();
        onCloseOverlay();
        return;
      }
      const match = EMOTE_LIST.find((em) => em.key === ev.key);
      if (match) {
        ev.preventDefault();
        engineRef.current?.triggerEmote(match.id);
        onCloseOverlay();
      }
    };
    window.addEventListener('keydown', onEmoteKey);
    return () => window.removeEventListener('keydown', onEmoteKey);
  }, [uiOverlay, onCloseOverlay, engineRef]);

  useEffect(() => {
    const c = minimapRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const mw = c.width;
    const mh = c.height;
    const s = mw / MAP_WIDTH;

    ctx.clearRect(0, 0, mw, mh);
    ctx.fillStyle = 'rgba(8, 10, 14, 0.92)';
    ctx.fillRect(0, 0, mw, mh);

    // Facility outer frame
    ctx.fillStyle = 'rgba(20, 24, 30, 0.85)';
    ctx.fillRect(60 * s, 60 * s, 3480 * s, 2380 * s);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(60 * s, 60 * s, 3480 * s, 2380 * s);

    // Site-19 Blueprint Rooms
    for (const r of FACILITY_ROOMS) {
      ctx.fillStyle = r.minimapColor;
      ctx.globalAlpha = r.roofed ? 0.72 : 0.85;
      ctx.fillRect(r.x * s, r.y * s, r.w * s, r.h * s);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s);
    }

    // Ventilation Duct Corridors (Chaos infiltration paths)
    ctx.save();
    ctx.setLineDash([2, 2]);
    for (const v of VENT_SHAFT_RECTS) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.fillRect(v.x * s, v.y * s, v.w * s, v.h * s);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(v.x * s, v.y * s, v.w * s, v.h * s);
    }
    ctx.restore();

    // Central Ana Lobi SCP emblem dot
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(1800 * s, 1190 * s, 3.2, 0, Math.PI * 2);
    ctx.stroke();

    // Key tactical landmarks (Escape Tunnel, Warhead Panel, SCP-914)
    ctx.fillStyle = '#fde047';
    ctx.fillRect(EXIT_POS[0] * s - 2.5, EXIT_POS[1] * s - 2.5, 5, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(PANEL_POS[0] * s - 2.5, PANEL_POS[1] * s - 2.5, 5, 5);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(SCP914_POS[0] * s - 2.5, SCP914_POS[1] * s - 2.5, 5, 5);

    if (hud.radarBoost > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hud.playerX * s, hud.playerY * s, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const e of hud.minimapEntities) {
      ctx.fillStyle = e.isPlayer ? '#ffffff' : '#' + TEAM_COLORS[e.team].toString(16).padStart(6, '0');
      ctx.fillRect(e.x * s - 1.5, e.y * s - 1.5, 3, 3);
    }

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hud.playerX * s, hud.playerY * s);
    ctx.lineTo(
      hud.playerX * s - Math.sin(hud.playerYaw) * 11,
      hud.playerY * s - Math.cos(hud.playerYaw) * 11
    );
    ctx.stroke();
  }, [hud.minimapEntities, hud.playerX, hud.playerY, hud.playerYaw, hud.radarBoost, hud.breachedIds]);

  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (chatText.trim()) {
      engineRef.current?.sendChat(chatChannel, chatText);
      setChatText('');
    }
    onCloseOverlay();
  };

  const hpPct = hud.maxHp > 0 ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 0;
  const armorPct = hud.maxArmor > 0 ? Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100)) : 0;
  const spreadPx = Math.max(4, Math.min(26, hud.crosshairSpread));
  const rpMeta = RP_PHASE_META[hud.rpPhase];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Damage Vignette */}
      {hud.damageFlash > 0 && (
        <div
          className="absolute inset-0 bg-red-600/35 pointer-events-none"
          style={{ opacity: Math.min(1, hud.damageFlash * 1.4) }}
        />
      )}

      {/* SCP Anomaly Surge Edge Aura */}
      {hud.team === 'S' && hud.scpBuffActive && !hud.isDead && (
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
            hud.roleId === 's055'
              ? 'shadow-[inset_0_0_95px_rgba(147,51,234,0.55)]'
              : hud.roleId === 's049' || hud.roleId === 's008' || hud.roleId === 's682'
                ? 'shadow-[inset_0_0_95px_rgba(34,197,94,0.48)]'
                : hud.roleId === 's023'
                  ? 'shadow-[inset_0_0_95px_rgba(249,115,22,0.52)]'
                  : hud.roleId === 's106' || hud.roleId === 's035'
                    ? 'shadow-[inset_0_0_110px_rgba(15,23,42,0.72)]'
                    : 'shadow-[inset_0_0_105px_rgba(220,38,38,0.58)]'
          }`}
        />
      )}

      {/* Directional Damage Arc */}
      {hud.damageDirDeg !== null && hud.damageFlash > 0.04 && !hud.isDead && (
        <div
          className="absolute left-1/2 top-1/2 w-56 h-56 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            transform: `translate(-50%, -50%) rotate(${hud.damageDirDeg.toFixed(1)}deg)`,
            opacity: Math.min(0.95, hud.damageFlash * 1.9),
          }}
        >
          <div className="mx-auto w-0 h-0 border-l-[12px] border-r-[12px] border-b-[18px] border-l-transparent border-r-transparent border-b-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
        </div>
      )}

      {/* Sniper / DMR Scope Overlay */}
      {hud.sniperScope && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-[78vmin] h-[78vmin] rounded-full border-2 border-zinc-800 shadow-[0_0_0_9999px_rgba(0,0,0,0.96)] relative">
            <div className="absolute inset-x-0 top-1/2 h-px bg-red-500/80" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-red-500/80" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-red-500" />
          </div>
        </div>
      )}

      {/* Dynamic Crosshair & Critical Hitmarker */}
      {!hud.isDead && !hud.paused && uiOverlay === 'none' && !hud.sniperScope && (
        <div
          className="absolute left-1/2 top-1/2 pointer-events-none"
          style={{
            transform: `translate(calc(-50% + ${hud.crosshairOffsetX.toFixed(2)}vw), calc(-50% - ${hud.crosshairOffsetY.toFixed(2)}vh))`,
          }}
        >
          <div className="relative flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-white shadow-[0_0_4px_#000]" />
            <span
              className="absolute h-[1.5px] w-2 bg-white/85 shadow-[0_0_2px_#000]"
              style={{ right: `${spreadPx}px` }}
            />
            <span
              className="absolute h-[1.5px] w-2 bg-white/85 shadow-[0_0_2px_#000]"
              style={{ left: `${spreadPx}px` }}
            />
            <span
              className="absolute w-[1.5px] h-2 bg-white/85 shadow-[0_0_2px_#000]"
              style={{ bottom: `${spreadPx}px` }}
            />
            <span
              className="absolute w-[1.5px] h-2 bg-white/85 shadow-[0_0_2px_#000]"
              style={{ top: `${spreadPx}px` }}
            />
          </div>
        </div>
      )}

      {hud.hitmarker && (
        <div
          className="absolute left-1/2 top-1/2 pointer-events-none"
          style={{
            transform: `translate(calc(-50% + ${hud.crosshairOffsetX.toFixed(2)}vw), calc(-50% - ${hud.crosshairOffsetY.toFixed(2)}vh))`,
          }}
        >
          <svg
            width={hud.headshotHit ? '34' : '28'}
            height={hud.headshotHit ? '34' : '28'}
            viewBox="0 0 28 28"
            className={hud.headshotHit ? 'stroke-amber-400 stroke-[2.6]' : 'stroke-white stroke-[2.2]'}
          >
            <line x1="5" y1="5" x2="10" y2="10" />
            <line x1="23" y1="5" x2="18" y2="10" />
            <line x1="5" y1="23" x2="10" y2="18" />
            <line x1="23" y1="23" x2="18" y2="18" />
          </svg>
        </div>
      )}

      {/* Non-blocking SCRAMBLE Optic Shield Visor Overlay (no backdrop-filter) */}
      {hud.opticShieldTimer > 0 && !hud.isDead && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(16,185,129,0.03) 45%, rgba(6,78,59,0.22) 100%), repeating-linear-gradient(0deg, rgba(16,185,129,0.05) 0px, rgba(16,185,129,0.05) 1px, transparent 1px, transparent 4px)',
          }}
        >
          <div className="absolute top-6 left-6 w-12 h-12 border-t-2 border-l-2 border-emerald-400/75" />
          <div className="absolute top-6 right-6 w-12 h-12 border-t-2 border-r-2 border-emerald-400/75" />
          <div className="absolute bottom-6 left-6 w-12 h-12 border-b-2 border-l-2 border-emerald-400/75" />
          <div className="absolute bottom-6 right-6 w-12 h-12 border-b-2 border-r-2 border-emerald-400/75" />
          <div className="absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#06241b]/85 border border-emerald-400/55 text-[11px] font-mono-tabular tracking-widest text-emerald-300 uppercase">
            SCRAMBLE OPTİK KALKAN AKTİF · {hud.opticShieldTimer.toFixed(1)}s · SCP-096/023 KORUMASI
          </div>
        </div>
      )}

      {/* Top-Left Player Status */}
      <div className="absolute top-3 left-3 bg-[#090b0f]/86 border border-white/12 px-3.5 py-2.5 min-w-[255px]">
        <div className="flex items-center justify-between gap-4">
          <span className="font-display text-sm font-bold text-white">{hud.roleName}</span>
          <span className="text-xs font-mono-tabular text-amber-300">
            Kart Sv.{hud.cardLevel === 4 ? '4 (O5)' : hud.cardLevel}
          </span>
        </div>

        <div className="mt-0.5 text-[11px] text-zinc-400">
          Site-19 · {hud.zoneLabel}
          {hud.streak >= 2 ? ` · Seri: ${hud.streak}` : ''}
        </div>

        {hud.maxArmor > 0 && hud.armor > 0 && (
          <div className="mt-2 space-y-0.5">
            <div className="h-1.5 w-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${armorPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-1.5 h-2 w-full bg-zinc-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${
              hpPct > 50 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs font-mono-tabular text-zinc-300">
          <span>
            {hud.hp} HP{hud.armor > 0 ? ` · ${hud.armor} Zırh` : ''}
          </span>
          <span>Leş: {hud.kills} · Canlı: {hud.aliveCount}</span>
        </div>

        {(hud.adrenTimer > 0 ||
          hud.opticShieldTimer > 0 ||
          hud.crouching ||
          hud.flashlightOn ||
          (hud.hasLaser && hud.laserOn) ||
          hud.radarBoost > 0 ||
          hud.emotionState !== 'calm') && (
          <div className="mt-1 text-[10px] font-mono-tabular text-sky-300 flex flex-wrap items-center gap-x-1.5">
            <span>
              {[
                hud.opticShieldTimer > 0 ? `SCRAMBLE: ${hud.opticShieldTimer.toFixed(0)}sn` : null,
                hud.adrenTimer > 0 ? `Adrenalin: ${hud.adrenTimer}sn` : null,
                hud.crouching ? 'Eğilmiş' : null,
                hud.flashlightOn ? (hud.hasTacLight ? 'Silah Işığı Açık' : 'Fener Açık') : null,
                hud.hasLaser && hud.laserOn ? 'Lazer Açık' : null,
                hud.radarBoost > 0 ? `Radar: ${hud.radarBoost}sn` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {hud.emotionState !== 'calm' && (
              <span style={{ color: EMOTION_LABELS[hud.emotionState].color }}>
                · {EMOTION_LABELS[hud.emotionState].label}
              </span>
            )}
          </div>
        )}

        <p className="mt-1.5 text-[11px] text-zinc-400 max-w-[270px] truncate">{hud.roleGoal}</p>
      </div>

      {/* Top-Center Server Info / RP Phase / Objectives / Announcements */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 w-[min(540px,92vw)]">
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
          {hud.roomInfo && (
            <div className="px-2.5 py-0.5 bg-black/82 border border-white/15 text-zinc-200 font-semibold flex items-center gap-2">
              <span>{hud.roomInfo.name}</span>
              <span className="font-mono-tabular text-amber-300">{hud.roomInfo.code}</span>
            </div>
          )}
          <div className={`px-2.5 py-0.5 border text-[10px] font-bold tracking-wider ${rpMeta.cls}`}>
            {rpMeta.label}
          </div>
          {hud.isHost && (
            <div className="px-2 py-0.5 bg-amber-950/85 border border-amber-500/50 text-[10px] font-bold text-amber-300">
              YÖNETİCİ (F4)
            </div>
          )}
        </div>

        {hud.objectiveLabel && hud.objectiveDistM !== null && !hud.isDead && (
          <div className="px-3 py-0.5 bg-black/75 border border-white/12 text-[11px] font-mono-tabular text-zinc-200">
            Hedef: <span className="text-amber-300 font-semibold">{hud.objectiveLabel}</span> · {hud.objectiveDistM}m
          </div>
        )}

        {hud.announcement && (
          <div className="w-full px-4 py-2 bg-red-950/95 border border-red-500 text-white text-xs font-bold text-center shadow-lg">
            {hud.announcement}
          </div>
        )}

        {hud.warheadTimer > 0 && (
          <div className="px-4 py-1.5 bg-red-900/90 border border-red-500 text-white font-display text-sm font-bold tracking-wide font-mono-tabular">
            ALFA SAVAŞ BAŞLIĞI: {Math.ceil(hud.warheadTimer)} sn
          </div>
        )}
        {hud.deconActive && (
          <div className="px-3 py-1 bg-amber-950/90 border border-amber-500/80 text-amber-200 text-xs font-semibold">
            LCZ DEKONTAMİNASYON GAZI AKTİF
          </div>
        )}
        {hud.nearPanel && (
          <div className="px-3 py-1 bg-zinc-900/90 border border-white/25 text-white text-xs font-semibold">
            E tuşuna bas: Savaş Başlığı Paneli
          </div>
        )}
        {hud.nearScp914 && (
          <div className="px-3.5 py-1 bg-emerald-950/92 border border-emerald-400/70 text-emerald-100 text-xs font-semibold">
            {hud.scp914Busy > 0
              ? `SCP-914 İşliyor (${hud.scp914Busy} sn)...`
              : 'E tuşuna bas: SCP-914 Yükseltme (Kart / Silah / Zırh)'}
          </div>
        )}
        {hud.nearBreachLabel && (
          <div
            className={`px-3.5 py-1 border text-xs font-bold ${
              hud.nearBreachLabel.includes('Havalandırma')
                ? 'bg-cyan-950/92 border-cyan-400/75 text-cyan-100'
                : 'bg-amber-950/92 border-amber-500/80 text-amber-100'
            }`}
          >
            {hud.nearBreachLabel}
          </div>
        )}
        {hud.levelUpBanner && (
          <div className="px-5 py-2 bg-gradient-to-r from-amber-900/95 via-yellow-600/90 to-amber-900/95 border border-amber-300 text-white text-center shadow-2xl">
            <div className="font-display text-sm font-bold tracking-wider">
              🎉 SEVİYE ATLADIN — LV.{hud.levelUpBanner.level}
            </div>
            <div className="text-[11px] font-mono-tabular text-amber-100">
              {getRankTitle(hud.levelUpBanner.level)} · +{formatCredits(hud.levelUpBanner.bonus)} Bonus
            </div>
          </div>
        )}
        {hud.toasts.map((msg, idx) => (
          <div
            key={`${idx}-${msg}`}
            className="px-3.5 py-1 bg-black/82 border border-white/15 text-amber-200 text-xs font-medium text-center"
          >
            {msg}
          </div>
        ))}
      </div>

      {/* Top-Right Progression Bar, Minimap & Kill Feed */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="w-[152px] bg-[#090b0f]/90 border border-amber-500/35 px-2.5 py-1.5 text-[10px]">
          <div className="flex items-center justify-between gap-1 font-mono-tabular">
            <span className="font-bold text-amber-300">LV.{hud.progression.level}</span>
            <span className="font-bold text-emerald-300">{formatCredits(hud.progression.credits)}</span>
          </div>
          <div className="w-full h-1.5 bg-zinc-800 mt-1 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(
                    (hud.progression.xp / Math.max(1, xpRequiredForLevel(hud.progression.level))) * 100
                  )
                )}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[9px] text-zinc-400 mt-0.5 truncate">
            <span className="truncate">{getRankTitle(hud.progression.level)}</span>
            <span className="font-mono-tabular shrink-0 ml-1">
              {hud.progression.xp}/{xpRequiredForLevel(hud.progression.level)}
            </span>
          </div>
        </div>
        <canvas
          ref={minimapRef}
          width={140}
          height={105}
          className="border border-white/15 bg-black/80"
        />
        <div className="flex flex-col items-end gap-1">
          {hud.feed.map((f) => (
            <div
              key={f.id}
              className="px-2.5 py-1 bg-black/75 border border-white/10 text-[11px] text-zinc-200 font-medium"
            >
              {f.text}
            </div>
          ))}
        </div>
      </div>

      {/* Live RP Chat Feed & Input (Left Middle-Bottom) */}
      {(hud.chat.length > 0 || uiOverlay === 'chat') && (
        <div
          className={`absolute left-4 bottom-24 w-[min(370px,84vw)] ${
            uiOverlay === 'chat' ? 'pointer-events-auto z-30' : 'pointer-events-none'
          }`}
        >
          <div
            className={`p-2.5 space-y-1 max-h-40 overflow-y-auto border ${
              uiOverlay === 'chat'
                ? 'bg-[#090b10]/95 border-sky-500/60 shadow-2xl'
                : 'bg-black/45 border-white/10'
            }`}
          >
            {hud.chat.slice(-10).map((m) => (
              <div key={m.id} className="text-[11px] leading-snug break-words">
                {m.channel === 'system' ? (
                  <span className="text-amber-300 font-semibold">{m.text}</span>
                ) : m.channel === 'me' ? (
                  <span className="text-purple-300 italic">
                    * {m.sender} {m.text}
                  </span>
                ) : (
                  <>
                    <span
                      className={`font-bold ${
                        m.channel === 'radio' ? 'text-emerald-400' : 'text-sky-300'
                      }`}
                    >
                      {m.channel === 'radio' ? '[TELSİZ] ' : ''}
                      {m.sender} ({m.roleName}):{' '}
                    </span>
                    <span className="text-zinc-100">{m.text}</span>
                  </>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {uiOverlay === 'chat' && (
            <form
              onSubmit={handleSendChat}
              className="mt-1.5 bg-[#0a0c12]/98 border border-sky-500/70 p-2 space-y-1.5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setChatChannel('global')}
                    className={`px-2 py-0.5 border font-bold cursor-pointer flex items-center gap-1 ${
                      chatChannel === 'global'
                        ? 'bg-sky-700 border-sky-400 text-white'
                        : 'bg-white/5 border-white/10 text-zinc-400'
                    }`}
                  >
                    <MessageSquare className="w-3 h-3" />
                    Genel
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatChannel('radio')}
                    className={`px-2 py-0.5 border font-bold cursor-pointer flex items-center gap-1 ${
                      chatChannel === 'radio'
                        ? 'bg-emerald-700 border-emerald-400 text-white'
                        : 'bg-white/5 border-white/10 text-zinc-400'
                    }`}
                  >
                    <Radio className="w-3 h-3" />
                    Telsiz
                  </button>
                </div>
                <span className="text-zinc-400">
                  {hud.isHost ? (
                    <span className="text-amber-300 font-bold">👑 OWNER · /komutlar</span>
                  ) : (
                    '/me · /do · /radyo'
                  )}
                </span>
              </div>
              {hud.isHost && (
                <div className="flex flex-wrap gap-1">
                  {[
                    ['/komutlar', 'Yardım'],
                    ['/spawn s682', '+SCP-682'],
                    ['/spawn mtf_a1', '+Alpha-1'],
                    ['/silah railgun', 'Railgun'],
                    ['/esya med 2', '+Med'],
                    ['/fisek', 'Fişek'],
                    ['/para 5000', '+5000₵'],
                    ['/god', 'God'],
                    ['/hepsiniac', 'Hepsini Aç'],
                  ].map(([cmd, label]) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => engineRef.current?.sendChat(chatChannel, cmd)}
                      className="px-1.5 py-0.5 bg-amber-950/70 hover:bg-amber-800/80 border border-amber-500/40 text-amber-200 text-[9px] font-bold cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  ref={chatInputRef}
                  type="text"
                  maxLength={180}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      onCloseOverlay();
                    }
                  }}
                  placeholder={hud.isHost ? 'Mesaj veya komut yazın (/komutlar)...' : 'Mesaj yazın veya /me eylem...'}
                  className="flex-1 bg-black/75 border border-white/20 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onCloseOverlay}
                  className="px-2 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Bottom-Left Loadout, Consumables & Weapon Status */}
      {!hud.isDead && (
        <div className="absolute bottom-4 left-4 flex flex-col gap-2">
          {/* Tactical Slots */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
            {hud.weapons.map((wId, idx) => (
              <button
                key={`${wId}-${idx}`}
                type="button"
                onClick={() => engineRef.current?.switchWeaponSlot(idx)}
                className={`px-2 py-1 border cursor-pointer ${
                  hud.activeSlot === idx
                    ? 'bg-red-950/85 border-red-500 text-white font-bold'
                    : 'bg-[#090b0f]/82 border-white/12 text-zinc-300 hover:border-white/30'
                }`}
              >
                [{idx + 1}] {WEAPONS[wId].n}
              </button>
            ))}
            {hud.team !== 'S' && (
              <>
                <button
                  type="button"
                  onClick={() => engineRef.current?.useMedkit()}
                  className={`px-2 py-1 border cursor-pointer ${
                    hud.medkits > 0
                      ? 'bg-[#090b0f]/82 border-emerald-500/50 text-emerald-300 hover:bg-emerald-950/60'
                      : 'bg-[#090b0f]/60 border-white/10 text-zinc-500'
                  }`}
                >
                  [3] İlk Yardım ({hud.medkits})
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.useAdrenaline()}
                  className={`px-2 py-1 border cursor-pointer ${
                    hud.adrenaline > 0
                      ? 'bg-[#090b0f]/82 border-sky-500/50 text-sky-300 hover:bg-sky-950/60'
                      : 'bg-[#090b0f]/60 border-white/10 text-zinc-500'
                  }`}
                >
                  [4] Adrenalin ({hud.adrenaline})
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleFlashlight()}
                  className={`px-2 py-1 border cursor-pointer ${
                    hud.flashlightOn
                      ? 'bg-amber-950/80 border-amber-400 text-amber-200'
                      : 'bg-[#090b0f]/82 border-white/12 text-zinc-300'
                  }`}
                >
                  [Q] {hud.hasTacLight ? 'Silah Işığı' : 'Fener'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenOverlay('rp_items')}
                  className="px-2 py-1 border bg-[#090b0f]/82 border-amber-500/45 text-amber-200 hover:bg-amber-950/60 cursor-pointer"
                >
                  [{formatKeyLabel(hud.rpKeybinds.bagKey)}] RP &amp; Kozmetik
                </button>
                {hud.hasLaser && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleLaser()}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 border cursor-pointer ${
                      hud.laserOn
                        ? 'bg-zinc-900/90 border-white/40 text-white'
                        : 'bg-[#090b0f]/82 border-white/12 text-zinc-400'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{
                        backgroundColor:
                          hud.laserOn && hud.laserColorHex
                            ? `#${hud.laserColorHex.toString(16).padStart(6, '0')}`
                            : '#52525b',
                      }}
                    />
                    [K] Lazer
                  </button>
                )}
                {hud.weaponId && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.inspectWeapon();
                    }}
                    className="px-2 py-1 border bg-[#090b0f]/82 border-white/12 text-zinc-300 hover:border-white/30 cursor-pointer"
                  >
                    [Y] İncele
                  </button>
                )}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenOverlay('emotes');
                  }}
                  className="px-2 py-1 border bg-[#090b0f]/82 border-sky-500/40 text-sky-300 hover:bg-sky-950/50 cursor-pointer"
                >
                  [X] İfadeler
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.toggleThirdPerson();
                  }}
                  className={`px-2 py-1 border cursor-pointer ${
                    hud.thirdPerson
                      ? 'bg-sky-950/80 border-sky-400 text-sky-200'
                      : 'bg-[#090b0f]/82 border-white/12 text-zinc-300 hover:border-white/30'
                  }`}
                >
                  [B] {hud.thirdPerson ? '1. Şahıs' : '3. Şahıs'}
                </button>
              </>
            )}
            {hud.abilityLabel && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.ability();
                }}
                className={`px-2 py-1 border cursor-pointer ${
                  hud.opticShieldTimer > 0
                    ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200'
                    : hud.abilityCooldown <= 0
                      ? 'bg-[#090b0f]/85 border-amber-500/60 text-amber-300'
                      : 'bg-[#090b0f]/65 border-white/10 text-zinc-400'
                }`}
              >
                [V] {hud.abilityLabel}{' '}
                {hud.opticShieldTimer > 0
                  ? `(${hud.opticShieldTimer.toFixed(0)}s Aktif)`
                  : hud.abilityCooldown > 0
                    ? `(${hud.abilityCooldown}s)`
                    : 'Hazır'}
              </button>
            )}
          </div>

          {/* Primary Weapon / Ammo Box */}
          <div className="bg-[#090b0f]/86 border border-white/12 px-4 py-2.5 min-w-[215px]">
            <div className="font-display text-sm font-bold text-white">{hud.weaponName}</div>
            {hud.weaponId ? (
              <div className="mt-1 flex items-baseline gap-2 font-mono-tabular">
                <span className="text-xl font-bold text-white">{hud.mag}</span>
                <span className="text-xs text-zinc-400">/ {hud.reserve}</span>
                {hud.reloading && (
                  <span className="ml-2 text-xs text-amber-400">
                    Şarjör ({Math.round(hud.reloadProgress * 100)}%)
                  </span>
                )}
              </div>
            ) : hud.team === 'S' ? (
              <div className="mt-1 flex flex-col gap-0.5 text-xs">
                <div className={hud.scpBuffActive ? 'text-rose-300 font-semibold' : 'text-zinc-300'}>
                  {hud.scpBuffActive
                    ? `⚡ ${hud.abilityLabel || 'Anomali Gücü'} AKTİF!`
                    : hud.abilityCooldown > 0
                      ? `${hud.abilityLabel || 'Yetenek'}: ${hud.abilityCooldown} sn`
                      : `${hud.abilityLabel || 'Yetenek'} Hazır (V / Shift / Sağ Tık)`}
                </div>
                <div className="text-[11px] text-zinc-400">[Sol Tık] Pençe / Anomali Saldırısı</div>
              </div>
            ) : (
              <div className="mt-1 text-xs text-zinc-400">
                {hud.abilityCooldown > 0
                  ? `${hud.abilityLabel || 'Yetenek'}: ${hud.abilityCooldown} sn`
                  : `${hud.abilityLabel || 'Yetenek'} Hazır (V / Shift / Sağ Tık)`}
              </div>
            )}
            {hud.nades > 0 && (
              <div className="mt-1 text-xs text-zinc-300 font-mono-tabular">
                El Bombası: {hud.nades} (G)
              </div>
            )}
          </div>
        </div>
      )}

      {/* Spectator Banner */}
      {hud.isDead && !hud.detonated && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-black/85 border border-white/15 px-5 py-2.5 text-center">
          <div className="text-sm font-semibold text-white">
            İzleniyor: {hud.spectatingName || 'Tesis'}
          </div>
          <div className="text-xs text-zinc-400 font-mono-tabular mt-0.5">
            Sonraki takviye dalgası: {hud.nextWaveTimer} sn
          </div>
        </div>
      )}

      {/* Bottom-Center Stamina + Controls Tip */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        {hud.stamina < 99 && !hud.isDead && (
          <div className="w-36 h-1.5 bg-black/70 border border-white/15 overflow-hidden">
            <div
              className={`h-full ${hud.stamina < 20 ? 'bg-red-500' : 'bg-emerald-400'}`}
              style={{ width: `${hud.stamina}%` }}
            />
          </div>
        )}
        {isPC && (
          <div className="text-[11px] text-zinc-300/80 whitespace-nowrap bg-black/55 px-3 py-0.5">
            WASD Yürü · Shift Koş · C Eğil · 1-2 Silah · {formatKeyLabel(hud.rpKeybinds.bagKey)} RP &amp; Kozmetik · X İfadeler · Z Hızlı İfade · B 3. Şahıs · Q Fener · K Lazer · Y İncele · E Etkileşim · G Bomba · T Sohbet · TAB Skor · F4 Admin
          </div>
        )}
      </div>

      {/* Camera Flash Burst Effect (when using Saha Fotoğraf Makinesi) */}
      {hud.cameraFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-40 bg-white"
          style={{ opacity: Math.min(0.85, hud.cameraFlash * 0.85) }}
        />
      )}

      {/* Subtle Viewfinder Brackets while holding Saha Fotoğraf Makinesi */}
      {hud.activeRpItem === 'camera_rp' && uiOverlay === 'none' && !hud.isDead && (
        <div className="pointer-events-none fixed inset-10 z-10 border border-white/15">
          <div className="absolute -top-px -left-px w-8 h-8 border-t-2 border-l-2 border-amber-300/85" />
          <div className="absolute -top-px -right-px w-8 h-8 border-t-2 border-r-2 border-amber-300/85" />
          <div className="absolute -bottom-px -left-px w-8 h-8 border-b-2 border-l-2 border-amber-300/85" />
          <div className="absolute -bottom-px -right-px w-8 h-8 border-b-2 border-r-2 border-amber-300/85" />
          <div className="absolute top-2 right-3 font-mono-tabular text-[11px] font-bold text-amber-200 bg-black/60 px-2 py-0.5">
            REC ● · POZ #{hud.rpPhotoCount}
          </div>
        </div>
      )}

      {/* RP Document / Scan Result Card Popup */}
      {hud.rpDocument && uiOverlay === 'none' && !hud.isDead && (
        <div
          className={`pointer-events-auto fixed top-20 right-5 z-20 w-72 max-w-[85vw] p-3 border shadow-2xl bg-[#0b0e14]/94 ${
            hud.rpDocument.tone === 'red'
              ? 'border-red-500/70'
              : hud.rpDocument.tone === 'cyan'
                ? 'border-sky-400/70'
                : hud.rpDocument.tone === 'emerald'
                  ? 'border-emerald-400/70'
                  : 'border-amber-400/70'
          }`}
        >
          <div className="flex items-start justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10">
            <div>
              <div className="text-[11px] font-bold text-white uppercase tracking-wide">
                {hud.rpDocument.title}
              </div>
              <div className="text-[10px] text-zinc-400">{hud.rpDocument.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.clearRpDocument()}
              className="text-[10px] px-1.5 py-0.5 bg-white/10 hover:bg-white/20 text-zinc-300 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="text-xs text-zinc-100 leading-snug">{hud.rpDocument.body}</div>
        </div>
      )}

      {/* Active Held RP Item Status Bar */}
      {hud.activeRpItem && uiOverlay === 'none' && !hud.isDead && (
        <div className="pointer-events-none fixed bottom-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 bg-[#0b0e14]/92 border border-amber-400/50 text-zinc-100 shadow-lg">
          <span className="text-xl leading-none">{RP_ITEMS[hud.activeRpItem].icon}</span>
          <div className="text-left leading-tight">
            <div className="text-xs font-bold text-amber-200 flex items-center gap-2">
              <span>{RP_ITEMS[hud.activeRpItem].label}</span>
              {hud.activeRpItem === 'geiger' && hud.rpGeigerDistM !== null && (
                <span
                  className={`font-mono-tabular text-[10px] px-1.5 py-0.5 border ${
                    hud.rpGeigerDistM < 14
                      ? 'bg-red-900/70 border-red-400 text-red-200'
                      : hud.rpGeigerDistM < 28
                        ? 'bg-amber-900/70 border-amber-400 text-amber-200'
                        : 'bg-emerald-900/60 border-emerald-400/60 text-emerald-200'
                  }`}
                >
                  ☢️ {hud.rpGeigerDistM}m
                </span>
              )}
              {hud.activeRpItem === 'emf_meter' && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-black/60 border border-white/15">
                  {[1, 2, 3, 4, 5].map((lv) => (
                    <span
                      key={lv}
                      className={`w-2 h-2.5 ${
                        lv <= hud.rpEmfLevel
                          ? lv >= 5
                            ? 'bg-red-500'
                            : lv >= 3
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          : 'bg-zinc-700'
                      }`}
                    />
                  ))}
                  <span className="ml-1 font-mono-tabular text-[10px] text-amber-200">
                    {hud.rpEmfLevel}/5
                  </span>
                </span>
              )}
              {hud.activeRpItem === 'camera_rp' && (
                <span className="font-mono-tabular text-[10px] text-sky-300">
                  #{hud.rpPhotoCount}
                </span>
              )}
              {hud.rpItemCooldown > 0 && (
                <span className="font-mono-tabular text-[10px] text-zinc-400">
                  ({hud.rpItemCooldown.toFixed(1)}s)
                </span>
              )}
            </div>
            <div className="text-[10px] text-zinc-300">
              Sol Tık / {formatKeyLabel(hud.rpKeybinds.useKey)}: Kullan · Sağ Tık /{' '}
              {formatKeyLabel(hud.rpKeybinds.holsterKey)} / 1-2: Silaha Dön
            </div>
          </div>
        </div>
      )}

      {/* Roleplay Items & Live Cosmetics Overlay */}
      {uiOverlay === 'rp_items' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/45 grid place-items-center p-4">
          <div className="w-full max-w-3xl bg-[#0b0e14]/96 border border-amber-400/30 p-5 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {rpModalTab === 'items'
                    ? `Roleplay Çantası (${RP_ITEM_LIST.length})`
                    : 'Canlı Kozmetik & Lazer Atölyesi'}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  <span className="text-amber-300 font-bold font-mono-tabular">LV.{hud.progression.level}</span>
                  {' · '}
                  <span className="text-emerald-300 font-bold font-mono-tabular">{formatCredits(hud.progression.credits)}</span>
                  {' · '}
                  {rpModalTab === 'items'
                    ? `Sol Tık / ${formatKeyLabel(hud.rpKeybinds.useKey)} kullan · ${formatKeyLabel(hud.rpKeybinds.holsterKey)} silaha dön`
                    : 'Seviye ve krediyle kilidi açıp anında kuşanabilirsin.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRpModalTab('items')}
                  className={`text-xs px-2.5 py-1 border font-bold cursor-pointer ${
                    rpModalTab === 'items'
                      ? 'bg-amber-700/80 border-amber-400 text-white'
                      : 'bg-white/5 border-white/15 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  RP Eşyaları ({RP_ITEM_LIST.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRpModalTab('cosmetics')}
                  className={`text-xs px-2.5 py-1 border font-bold cursor-pointer ${
                    rpModalTab === 'cosmetics'
                      ? 'bg-sky-700/80 border-sky-400 text-white'
                      : 'bg-white/5 border-white/15 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  Kozmetik
                </button>
                <button
                  type="button"
                  onClick={onCloseOverlay}
                  className="text-xs px-2.5 py-1 bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                >
                  Kapat ({formatKeyLabel(hud.rpKeybinds.bagKey)})
                </button>
              </div>
            </div>

            {rpModalTab === 'items' ? (
              <>
                {/* Customizable RP Keybind Assignment Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3 py-2 bg-black/45 border border-white/10 text-[11px]">
                  <span className="text-zinc-400 font-semibold">Tuş Atamaları:</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['bagKey', 'Çanta'],
                        ['useKey', 'Kullan'],
                        ['holsterKey', 'Bırak'],
                      ] as [keyof RpKeybinds, string][]
                    ).map(([field, label]) => {
                      const active = rebindingRpKey === field;
                      return (
                        <button
                          key={field}
                          type="button"
                          onClick={() => setRebindingRpKey(active ? null : field)}
                          className={`px-2 py-1 border text-[10px] font-bold cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-600 border-amber-300 text-white animate-pulse'
                              : 'bg-white/5 border-white/15 text-zinc-200 hover:bg-white/15'
                          }`}
                        >
                          {label}: [{active ? 'Tuşa Bas...' : formatKeyLabel(hud.rpKeybinds[field])}]
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.setRpKeybinds({ ...DEFAULT_RP_KEYBINDS });
                        setRebindingRpKey(null);
                      }}
                      className="px-2 py-1 border border-white/10 bg-white/5 hover:bg-white/10 text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                    >
                      Varsayılan (L/6/0)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {RP_ITEM_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setRpItemCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 border text-[11px] font-bold cursor-pointer transition-colors ${
                        rpItemCategoryFilter === cat.id
                          ? 'bg-amber-700/75 border-amber-400 text-white'
                          : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-y-auto pr-1">
                  {RP_ITEM_LIST.filter(
                    (it) => rpItemCategoryFilter === 'all' || it.category === rpItemCategoryFilter
                  ).map((it) => {
                    const isHeld = hud.activeRpItem === it.id;
                    const unlocked = isUnlocked(hud.progression, 'rp', it.id);
                    const req = getUnlockReq('rp', it.id);
                    const buyState = canPurchase(hud.progression, 'rp', it.id);
                    return (
                      <div
                        key={it.id}
                        className={`p-3 border flex flex-col justify-between gap-2 ${
                          isHeld
                            ? 'bg-amber-950/45 border-amber-400/80 text-white'
                            : unlocked
                              ? 'bg-white/[0.04] border-white/12 text-zinc-100'
                              : 'bg-black/45 border-zinc-800 text-zinc-300'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xl leading-none">{it.icon}</span>
                            {isHeld ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-600 text-white">
                                ELİNDE
                              </span>
                            ) : !unlocked ? (
                              <span className="text-[9px] font-bold font-mono-tabular px-1.5 py-0.5 bg-zinc-900 border border-amber-500/40 text-amber-300">
                                🔒 LV.{req.level} · {formatCredits(req.price)}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs font-bold">{it.label}</div>
                          <div className="text-[10px] text-zinc-400 mt-0.5 line-clamp-2">{it.desc}</div>
                          <div className="text-[9px] text-amber-300/90 mt-1">{it.useHint}</div>
                        </div>
                        {unlocked ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                engineRef.current?.equipRpItem(it.id, false);
                                onCloseOverlay();
                              }}
                              className="flex-1 py-1 bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold cursor-pointer"
                            >
                              Eline Al
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                engineRef.current?.equipRpItem(it.id, true);
                                onCloseOverlay();
                              }}
                              className="flex-1 py-1 bg-amber-700/75 hover:bg-amber-600/85 border border-amber-400/60 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Kullan
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const res = engineRef.current?.purchaseItem('rp', it.id);
                              if (res?.ok) {
                                engineRef.current?.equipRpItem(it.id, false);
                                onCloseOverlay();
                              }
                            }}
                            disabled={!buyState.ok}
                            className={`w-full py-1.5 border text-[10px] font-bold ${
                              buyState.ok
                                ? 'bg-emerald-700/85 hover:bg-emerald-600 border-emerald-400/70 text-white cursor-pointer'
                                : 'bg-zinc-900 border-white/10 text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            {buyState.ok
                              ? `Satın Al & Al (${formatCredits(req.price)})`
                              : buyState.reason === 'level'
                                ? `Seviye ${req.level} Gerekli`
                                : `Yetersiz (${formatCredits(req.price)})`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {hud.activeRpItem && (
                  <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">
                      Şu an elinde:{' '}
                      <strong className="text-amber-300">{RP_ITEMS[hud.activeRpItem].label}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.holsterRpItem();
                        onCloseOverlay();
                      }}
                      className="px-2.5 py-1 bg-rose-950/60 border border-rose-500/40 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                    >
                      Eşyayı Bırak (Silaha Dön)
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-4 overflow-y-auto pr-1 text-xs">
                <div>
                  <div className="text-[11px] font-bold text-zinc-300 mb-1.5">
                    Karakter Skini ({Object.keys(CHARACTER_SKINS).length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(CHARACTER_SKINS) as CharacterSkinId[]).map((skinId) => {
                      const sk = CHARACTER_SKINS[skinId];
                      const active = liveCosmetics.characterSkin === skinId;
                      const unlocked = isUnlocked(hud.progression, 'skin', skinId);
                      const req = getUnlockReq('skin', skinId);
                      return (
                        <button
                          key={skinId}
                          type="button"
                          onClick={() =>
                            tryBuyAndApplyCosmetic('skin', skinId, () =>
                              applyLiveCosmetics({ ...liveCosmetics, characterSkin: skinId })
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] cursor-pointer ${
                            active
                              ? 'bg-amber-600/30 border-amber-400 text-white font-bold'
                              : unlocked
                                ? 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                                : 'bg-black/50 border-zinc-800 text-zinc-400 hover:border-amber-500/50'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ backgroundColor: sk.swatch }} />
                          <span>{sk.name}</span>
                          {!unlocked && (
                            <span className="text-[9px] font-mono-tabular text-amber-300 ml-0.5">
                              🔒L{req.level}·{req.price}₵
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-zinc-300 mb-1.5">
                    Silah Deseni ({Object.keys(WEAPON_PATTERNS).length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(WEAPON_PATTERNS) as WeaponPatternId[]).map((patId) => {
                      const pat = WEAPON_PATTERNS[patId];
                      const active = liveCosmetics.weaponPattern === patId;
                      const unlocked = isUnlocked(hud.progression, 'pattern', patId);
                      const req = getUnlockReq('pattern', patId);
                      return (
                        <button
                          key={patId}
                          type="button"
                          onClick={() =>
                            tryBuyAndApplyCosmetic('pattern', patId, () =>
                              applyLiveCosmetics({ ...liveCosmetics, weaponPattern: patId })
                            )
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] cursor-pointer ${
                            active
                              ? 'bg-sky-600/30 border-sky-400 text-white font-bold'
                              : unlocked
                                ? 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                                : 'bg-black/50 border-zinc-800 text-zinc-400 hover:border-sky-500/50'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-full border border-white/30" style={{ backgroundColor: pat.swatch }} />
                          <span>{pat.name}</span>
                          {!unlocked && (
                            <span className="text-[9px] font-mono-tabular text-amber-300 ml-0.5">
                              🔒L{req.level}·{req.price}₵
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between gap-2 bg-black/45 border border-white/12 px-3 py-2 text-[11px] text-zinc-300">
                    <span className="text-zinc-400">Namlu</span>
                    <select
                      value={liveCosmetics.weaponDecor.muzzle}
                      onChange={(e) => {
                        const val = e.target.value as WeaponMuzzleDecorId;
                        tryBuyAndApplyCosmetic('muzzle', val, () =>
                          applyLiveCosmetics({
                            ...liveCosmetics,
                            weaponDecor: { ...liveCosmetics.weaponDecor, muzzle: val },
                          })
                        );
                      }}
                      className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                    >
                      {(Object.keys(MUZZLE_DECOR_LABELS) as WeaponMuzzleDecorId[]).map((id) => {
                        const unlocked = isUnlocked(hud.progression, 'muzzle', id);
                        const req = getUnlockReq('muzzle', id);
                        return (
                          <option key={id} value={id} className="bg-[#0e1117] text-white">
                            {MUZZLE_DECOR_LABELS[id]}
                            {!unlocked ? ` (Lv.${req.level} · ${req.price}₵)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="flex items-center justify-between gap-2 bg-black/45 border border-white/12 px-3 py-2 text-[11px] text-zinc-300">
                    <span className="text-zinc-400">Lazer / Işık</span>
                    <select
                      value={liveCosmetics.weaponDecor.tactical}
                      onChange={(e) => {
                        const val = e.target.value as WeaponTacticalDecorId;
                        tryBuyAndApplyCosmetic('tactical', val, () =>
                          applyLiveCosmetics({
                            ...liveCosmetics,
                            weaponDecor: { ...liveCosmetics.weaponDecor, tactical: val },
                          })
                        );
                      }}
                      className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                    >
                      {(Object.keys(TACTICAL_DECOR_LABELS) as WeaponTacticalDecorId[]).map((id) => {
                        const unlocked = isUnlocked(hud.progression, 'tactical', id);
                        const req = getUnlockReq('tactical', id);
                        return (
                          <option key={id} value={id} className="bg-[#0e1117] text-white">
                            {TACTICAL_DECOR_LABELS[id]}
                            {!unlocked ? ` (Lv.${req.level} · ${req.price}₵)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="flex items-center justify-between gap-2 bg-black/45 border border-white/12 px-3 py-2 text-[11px] text-zinc-300">
                    <span className="text-zinc-400">Nişangâh</span>
                    <select
                      value={liveCosmetics.weaponDecor.optic}
                      onChange={(e) => {
                        const val = e.target.value as WeaponOpticDecorId;
                        tryBuyAndApplyCosmetic('optic', val, () =>
                          applyLiveCosmetics({
                            ...liveCosmetics,
                            weaponDecor: { ...liveCosmetics.weaponDecor, optic: val },
                          })
                        );
                      }}
                      className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                    >
                      {(Object.keys(OPTIC_DECOR_LABELS) as WeaponOpticDecorId[]).map((id) => {
                        const unlocked = isUnlocked(hud.progression, 'optic', id);
                        const req = getUnlockReq('optic', id);
                        return (
                          <option key={id} value={id} className="bg-[#0e1117] text-white">
                            {OPTIC_DECOR_LABELS[id]}
                            {!unlocked ? ` (Lv.${req.level} · ${req.price}₵)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  <label className="flex items-center justify-between gap-2 bg-black/45 border border-white/12 px-3 py-2 text-[11px] text-zinc-300">
                    <span className="text-zinc-400">Süs / Tılsım</span>
                    <select
                      value={liveCosmetics.weaponDecor.charm}
                      onChange={(e) => {
                        const val = e.target.value as WeaponCharmDecorId;
                        tryBuyAndApplyCosmetic('charm', val, () =>
                          applyLiveCosmetics({
                            ...liveCosmetics,
                            weaponDecor: { ...liveCosmetics.weaponDecor, charm: val },
                          })
                        );
                      }}
                      className="bg-transparent text-white font-medium focus:outline-none text-right cursor-pointer"
                    >
                      {(Object.keys(CHARM_DECOR_LABELS) as WeaponCharmDecorId[]).map((id) => {
                        const unlocked = isUnlocked(hud.progression, 'charm', id);
                        const req = getUnlockReq('charm', id);
                        return (
                          <option key={id} value={id} className="bg-[#0e1117] text-white">
                            {CHARM_DECOR_LABELS[id]}
                            {!unlocked ? ` (Lv.${req.level} · ${req.price}₵)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Realistic Emotions / Emote Picker Overlay (X) */}
      {uiOverlay === 'emotes' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/45 grid place-items-center p-4">
          <div className="w-full max-w-2xl bg-[#0b0e14]/96 border border-white/20 p-5 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Duygu &amp; İfade Menüsü ({EMOTE_LIST.length})
                </h3>
                <p className="text-[11px] text-zinc-400">
                  1-9 hızlı tuşları veya tıklayarak uygula · Z son ifadeyi tekrarlar · B 3. şahıs kamera
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseOverlay}
                className="text-xs px-2.5 py-1 bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
              >
                Kapat (X)
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {EMOTE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEmoteCategoryFilter(cat.id)}
                  className={`px-2.5 py-1 border text-[11px] font-bold cursor-pointer transition-colors ${
                    emoteCategoryFilter === cat.id
                      ? 'bg-sky-700/75 border-sky-400 text-white'
                      : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1">
              {EMOTE_LIST.filter(
                (em) => emoteCategoryFilter === 'all' || em.category === emoteCategoryFilter
              ).map((em) => {
                const active = hud.activeEmote === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => {
                      engineRef.current?.triggerEmote(em.id);
                      onCloseOverlay();
                    }}
                    className={`p-2.5 border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-950/70 border-sky-400 text-white'
                        : 'bg-white/[0.04] border-white/12 hover:border-sky-400/70 hover:bg-sky-950/35 text-zinc-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xl leading-none">{em.icon}</span>
                      <div className="flex items-center gap-1">
                        {em.loop && (
                          <span className="text-[9px] font-bold px-1 py-0.5 bg-amber-900/60 border border-amber-500/40 text-amber-200">
                            SÜREKLİ
                          </span>
                        )}
                        {em.key && (
                          <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 bg-black/50 border border-white/15 text-zinc-300">
                            {em.key}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-xs font-bold leading-tight">{em.shortLabel}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5 line-clamp-2">{em.desc}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">
                Mevcut duygu:{' '}
                <strong style={{ color: EMOTION_LABELS[hud.emotionState].color }}>
                  {EMOTION_LABELS[hud.emotionState].label}
                </strong>
              </span>
              {hud.activeEmote && (
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.cancelEmote();
                    onCloseOverlay();
                  }}
                  className="px-2.5 py-1 bg-rose-950/60 border border-rose-500/40 text-rose-300 hover:bg-rose-900/60 cursor-pointer"
                >
                  İfadeyi İptal Et
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scoreboard Overlay (TAB) */}
      {uiOverlay === 'scoreboard' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/65 grid place-items-center p-4">
          <div className="w-full max-w-2xl bg-[#0c0e14]/96 border border-white/20 p-5 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  {hud.roomInfo ? `${hud.roomInfo.name} (${hud.roomInfo.code})` : 'TESİS PERSONELİ VE SKOR TABLOSU'}
                </h3>
              </div>
              <button
                onClick={onCloseOverlay}
                className="text-xs px-2.5 py-1 bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
              >
                Kapat (TAB)
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 text-xs">
              <div className="grid grid-cols-12 px-2.5 py-1 text-zinc-400 font-bold border-b border-white/10">
                <span className="col-span-5">Oyuncu / Bot</span>
                <span className="col-span-4">Rol</span>
                <span className="col-span-2 text-center">Durum</span>
                <span className="col-span-1 text-right">Leş</span>
              </div>
              {hud.scoreboard.map((row) => (
                <div
                  key={row.id}
                  className={`grid grid-cols-12 items-center px-2.5 py-1.5 border ${
                    row.isSelf
                      ? 'bg-sky-950/50 border-sky-500/50 text-white'
                      : 'bg-white/[0.03] border-white/8 text-zinc-200'
                  }`}
                >
                  <span className="col-span-5 font-semibold flex items-center gap-1.5 truncate">
                    {row.isBot && (
                      <span className="px-1 py-0.5 text-[9px] bg-zinc-800 border border-white/15 text-zinc-300">
                        BOT
                      </span>
                    )}
                    {row.isHost && !row.isBot && (
                      <span className="px-1 py-0.5 text-[9px] bg-amber-950 border border-amber-500/50 text-amber-300">
                        SAHİP
                      </span>
                    )}
                    <span className="truncate">{row.name}</span>
                  </span>
                  <span className="col-span-4 text-zinc-300 truncate">{row.roleName}</span>
                  <span
                    className={`col-span-2 text-center font-semibold ${
                      row.alive ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {row.alive ? 'Hayatta' : 'Ölü'}
                  </span>
                  <span className="col-span-1 text-right font-mono-tabular">{row.kills}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Host Admin & Facility Command Center (F4) */}
      {uiOverlay === 'admin' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/80 backdrop-blur-sm grid place-items-center p-3 sm:p-5">
          <div className="w-full max-w-4xl bg-[#0c0f15] border border-amber-500/45 shadow-2xl max-h-[90vh] flex flex-col text-xs overflow-hidden">
            {/* Header + Live Telemetry Strip */}
            <div className="p-4 sm:px-5 border-b border-white/10 bg-gradient-to-r from-amber-950/35 via-[#0f131c] to-red-950/25 space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 bg-amber-500/15 border border-amber-500/40 grid place-items-center text-amber-400">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-bold tracking-wide text-amber-300">
                        TESİS YÖNETİM &amp; OPERASYON MERKEZİ
                      </h3>
                      {hud.roomInfo && (
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(hud.roomInfo!.code).catch(() => {});
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 1800);
                          }}
                          className="px-2 py-0.5 bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-mono-tabular text-sky-300 flex items-center gap-1 cursor-pointer"
                          title="Oda kodunu kopyala"
                        >
                          {hud.roomInfo.code}
                          {copiedCode ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {hud.isHost
                        ? 'Oda, RP fazı, kapı/ihlal, bot ordusu, oyuncu ve taktik yönetici araçlarını tek merkezden yönet.'
                        : 'Sadece oda kurucusu veya tek oyunculu oturum sahibi yönetici komutlarını kullanabilir.'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={onCloseOverlay}
                  className="p-1.5 bg-white/10 hover:bg-white/20 text-zinc-200 cursor-pointer"
                  aria-label="Kapat"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Live Facility Telemetry Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px]">
                <div className="bg-black/45 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-zinc-400">Tur Süresi</span>
                  <span className="font-mono-tabular font-bold text-white">{fmtTime(hud.roundTime)}</span>
                </div>
                <div className="bg-black/45 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-zinc-400">Hayatta</span>
                  <span className="font-mono-tabular font-bold text-emerald-300">{hud.aliveCount}</span>
                </div>
                <div className="bg-black/45 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-zinc-400">Aktif Bot</span>
                  <span className="font-mono-tabular font-bold text-red-300">{hud.botCount}</span>
                </div>
                <div className="bg-black/45 border border-white/10 px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-zinc-400">Kapı Modu</span>
                  <span className="font-bold text-sky-300">
                    {hud.doorsOverride === 'open'
                      ? 'Açık'
                      : hud.doorsOverride === 'locked'
                        ? 'Kilitli'
                        : 'Kartlı'}
                  </span>
                </div>
                <div className="bg-black/45 border border-white/10 px-2.5 py-1.5 flex items-center justify-between col-span-2 sm:col-span-1">
                  <span className="text-zinc-400">Savaş Başlığı</span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      hud.warheadTimer > 0 ? 'text-red-400 animate-pulse' : 'text-zinc-300'
                    }`}
                  >
                    {hud.warheadTimer > 0 ? `${Math.ceil(hud.warheadTimer)} sn` : 'Hazır'}
                  </span>
                </div>
              </div>

              {/* Navigation Tabs */}
              {hud.isHost && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-0.5">
                  {(
                    [
                      { id: 'facility', label: 'Tesis & RP', icon: Sliders },
                      { id: 'weapons', label: 'Silah Al', icon: Crosshair },
                      { id: 'bots', label: 'Bot & Birim', icon: Bot },
                      { id: 'self', label: 'Yönetici Araçları', icon: UserCog },
                      { id: 'players', label: 'Oyuncular & Oda', icon: Users },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = adminTab === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setAdminTab(t.id)}
                        className={`py-2 px-3 border font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-amber-600/25 border-amber-400 text-amber-200'
                            : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {!hud.isHost ? (
                <div className="p-4 bg-red-950/50 border border-red-700/60 text-red-200">
                  Bu odada yönetici (Host) yetkiniz bulunmuyor.
                </div>
              ) : (
                <>
                  {/* TAB 1: FACILITY & RP */}
                  {adminTab === 'facility' && (
                    <div className="space-y-4">
                      {/* RP Phase */}
                      <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                        <div className="font-bold text-white flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Sliders className="w-4 h-4 text-sky-400" />
                            Roleplay ve Alarm Fazı
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            Aktif: {RP_PHASE_META[hud.rpPhase].label}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {(['safe', 'yellow', 'red', 'breach_off'] as RpPhase[]).map((phase) => (
                            <button
                              key={phase}
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'set_rp_phase',
                                  rpPhase: phase,
                                })
                              }
                              className={`py-2 px-2 border font-bold text-[11px] cursor-pointer ${
                                hud.rpPhase === phase
                                  ? RP_PHASE_META[phase].cls
                                  : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              {RP_PHASE_META[phase].label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Doors + Tactical Facility Events */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <KeyRound className="w-4 h-4 text-emerald-400" />
                            Kapı Erişim Kontrolü
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'doors_mode',
                                  mode: 'auto',
                                })
                              }
                              className={`py-2 px-2 border font-semibold cursor-pointer flex items-center justify-center gap-1 ${
                                hud.doorsOverride === 'auto'
                                  ? 'bg-sky-700/60 border-sky-400 text-sky-100'
                                  : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Kartlı
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'doors_mode',
                                  mode: 'open',
                                })
                              }
                              className={`py-2 px-2 border font-semibold cursor-pointer flex items-center justify-center gap-1 ${
                                hud.doorsOverride === 'open'
                                  ? 'bg-emerald-700/70 border-emerald-400 text-emerald-100'
                                  : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              Hepsini Aç
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'doors_mode',
                                  mode: 'locked',
                                })
                              }
                              className={`py-2 px-2 border font-semibold cursor-pointer flex items-center justify-center gap-1 ${
                                hud.doorsOverride === 'locked'
                                  ? 'bg-red-800/80 border-red-400 text-red-100'
                                  : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              <Lock className="w-3.5 h-3.5" />
                              Kilitle
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'breach_all',
                                  breached: true,
                                })
                              }
                              className="flex-1 py-1.5 px-2.5 bg-orange-950/70 hover:bg-orange-900/70 border border-orange-500/40 text-orange-200 font-semibold cursor-pointer flex items-center justify-center gap-1"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              Tüm Havalandırma/Duvarları Kır
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'breach_all',
                                  breached: false,
                                })
                              }
                              className="py-1.5 px-2.5 bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-zinc-200 font-semibold cursor-pointer flex items-center gap-1"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                              Onar
                            </button>
                          </div>
                        </div>

                        <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-400" />
                            Tur ve Olay Operasyonları
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'warhead_toggle',
                                  active: hud.warheadTimer <= 0,
                                })
                              }
                              className={`py-2 px-2 border font-semibold cursor-pointer ${
                                hud.warheadTimer > 0
                                  ? 'bg-red-700/80 border-red-400 text-white'
                                  : 'bg-amber-950/70 hover:bg-amber-900/70 border-amber-500/40 text-amber-200'
                              }`}
                            >
                              {hud.warheadTimer > 0 ? '☢️ Başlığı Durdur' : '☢️ Başlığı Başlat'}
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'set_auto_breach',
                                  enabled: !hud.autoBreach,
                                })
                              }
                              className="py-2 px-2 bg-white/8 hover:bg-white/15 border border-white/15 text-zinc-200 font-semibold cursor-pointer"
                            >
                              Otomatik İhlal: {hud.autoBreach ? 'Açık' : 'Kapalı'}
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({ type: 'spawn_wave' })
                              }
                              className="py-2 px-2 bg-indigo-900/60 hover:bg-indigo-800/70 border border-indigo-400/40 text-indigo-200 font-semibold cursor-pointer"
                            >
                              🚁 Takviye Dalgası Çağır
                            </button>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({ type: 'heal_all' })
                              }
                              className="py-2 px-2 bg-emerald-900/60 hover:bg-emerald-800/70 border border-emerald-400/40 text-emerald-200 font-semibold cursor-pointer flex items-center justify-center gap-1"
                            >
                              <HeartPulse className="w-3.5 h-3.5" />
                              Herkesi İyileştir
                            </button>
                          </div>
                          <button
                            onClick={() =>
                              engineRef.current?.performAdminAction({ type: 'restart_round' })
                            }
                            className="w-full py-2 px-3 bg-sky-900/60 hover:bg-sky-800/70 border border-sky-400/45 text-sky-100 font-bold cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Turu Sıfırla ve Yeniden Başlat
                          </button>
                        </div>
                      </div>

                      {/* Facility Announcement + Presets */}
                      <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Megaphone className="w-4 h-4 text-amber-400" />
                          CASSIE / Tesis Geneli Anons Sistemi
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {ADMIN_ANNOUNCE_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'announce',
                                  text: preset,
                                })
                              }
                              className="px-2.5 py-1 bg-white/6 hover:bg-amber-950/60 border border-white/12 text-[11px] text-zinc-300 hover:text-amber-200 cursor-pointer"
                            >
                              ⚡ {preset}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={140}
                            value={announceInput}
                            onChange={(e) => setAnnounceInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && announceInput.trim()) {
                                engineRef.current?.performAdminAction({
                                  type: 'announce',
                                  text: announceInput.trim(),
                                });
                                setAnnounceInput('');
                              }
                            }}
                            placeholder="Özel CASSIE / Tesis Anonsu yaz (Enter)..."
                            className="flex-1 bg-black/70 border border-white/20 px-3 py-2 text-white"
                          />
                          <button
                            onClick={() => {
                              if (!announceInput.trim()) return;
                              engineRef.current?.performAdminAction({
                                type: 'announce',
                                text: announceInput.trim(),
                              });
                              setAnnounceInput('');
                            }}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
                          >
                            Anons Geç
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: WEAPON ARMORY (SILAH AL) */}
                  {adminTab === 'weapons' && (() => {
                    const allWeaponIds = Object.keys(WEAPONS) as WeaponId[];
                    const query = weaponSearch.trim().toLowerCase();
                    const filteredWeapons = allWeaponIds.filter((wId) => {
                      if (weaponCategoryFilter === 'ww2') {
                        if (!WW2_WEAPON_IDS.has(wId)) return false;
                      } else if (
                        weaponCategoryFilter !== 'all' &&
                        getWeaponCategoryGroup(wId) !== weaponCategoryFilter
                      ) {
                        return false;
                      }
                      if (!query) return true;
                      const w = WEAPONS[wId];
                      return (
                        w.n.toLowerCase().includes(query) ||
                        w.caliber.toLowerCase().includes(query) ||
                        w.category.toLowerCase().includes(query) ||
                        wId.toLowerCase().includes(query)
                      );
                    });

                    return (
                      <div className="space-y-3.5">
                        {/* Active Weapon Slots + Quick Supply */}
                        <div className="p-3.5 bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mr-1">
                              Aktif Yuvalar:
                            </span>
                            {[0, 1].map((slotIdx) => {
                              const slotWeaponId = hud.weapons[slotIdx];
                              const isActiveSlot =
                                hud.activeSlot === slotIdx && Boolean(slotWeaponId);
                              return (
                                <button
                                  key={slotIdx}
                                  onClick={() => {
                                    if (slotWeaponId) {
                                      engineRef.current?.switchWeaponSlot(slotIdx);
                                    }
                                  }}
                                  disabled={!slotWeaponId}
                                  className={`px-3 py-1.5 border text-[11px] font-semibold flex items-center gap-1.5 ${
                                    isActiveSlot
                                      ? 'bg-red-700/45 border-red-400 text-white cursor-pointer'
                                      : slotWeaponId
                                        ? 'bg-white/6 hover:bg-white/12 border-white/15 text-zinc-200 cursor-pointer'
                                        : 'bg-black/40 border-white/10 text-zinc-500 cursor-default'
                                  }`}
                                >
                                  <span className="font-mono-tabular font-bold text-amber-300">
                                    [{slotIdx + 1}]
                                  </span>
                                  <span>
                                    {slotWeaponId ? WEAPONS[slotWeaponId].n : 'Boş Yuva'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <button
                            onClick={() =>
                              engineRef.current?.performAdminAction({ type: 'admin_supply' })
                            }
                            className="px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/70 border border-amber-500/45 text-amber-200 font-bold text-[11px] cursor-pointer flex items-center gap-1.5"
                          >
                            <PackagePlus className="w-3.5 h-3.5 text-amber-400" />
                            Tam Mühimmat &amp; O5 Kart
                          </button>
                        </div>

                        {/* Search + Category Filters */}
                        <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="relative flex-1 min-w-[200px]">
                              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={weaponSearch}
                                onChange={(e) => setWeaponSearch(e.target.value)}
                                placeholder="Silah adı, kalibre veya tür ara (örn. Garand, MG 42, Thompson, Barrett)..."
                                className="w-full bg-black/70 border border-white/20 pl-8 pr-3 py-1.5 text-white text-xs"
                              />
                            </div>
                            <span className="text-[11px] font-mono-tabular text-zinc-400 px-2">
                              {filteredWeapons.length} / {allWeaponIds.length} Silah
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {WEAPON_FILTER_TABS.map((cat) => (
                              <button
                                key={cat.id}
                                onClick={() => setWeaponCategoryFilter(cat.id)}
                                className={`px-2.5 py-1 border text-[11px] font-bold cursor-pointer transition-colors ${
                                  weaponCategoryFilter === cat.id
                                    ? 'bg-red-700/75 border-red-400 text-white'
                                    : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                                }`}
                              >
                                {cat.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Weapon Armory Cards */}
                        {filteredWeapons.length === 0 ? (
                          <div className="p-6 bg-black/40 border border-white/10 text-center text-zinc-400 text-xs">
                            Aramanızla eşleşen silah bulunamadı.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {filteredWeapons.map((wId) => {
                              const w = WEAPONS[wId];
                              const isEquippedNow = hud.weaponId === wId;
                              const isInSlot = hud.weapons.includes(wId);
                              const isNew = NEW_WEAPON_IDS.has(wId);
                              const isWw2 = WW2_WEAPON_IDS.has(wId);
                              const unlocked = isUnlocked(hud.progression, 'weapon', wId);
                              const req = getUnlockReq('weapon', wId);
                              const buyState = canPurchase(hud.progression, 'weapon', wId);
                              const dmgText = w.pel ? `${w.dmg}×${w.pel}` : `${w.dmg}`;
                              return (
                                <div
                                  key={wId}
                                  className={`p-3 border flex flex-col justify-between gap-2.5 transition-colors ${
                                    isEquippedNow
                                      ? 'bg-red-950/35 border-red-400/75'
                                      : isInSlot
                                        ? 'bg-amber-950/25 border-amber-500/45'
                                        : unlocked
                                          ? 'bg-white/[0.03] border-white/12 hover:border-white/25'
                                          : 'bg-black/45 border-zinc-800'
                                  }`}
                                >
                                  <div className="space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-bold text-white text-xs truncate">
                                          {w.n}
                                        </div>
                                        <div className="text-[10px] text-zinc-400 truncate">
                                          {w.category} • {w.caliber}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {isWw2 && (
                                          <span className="px-1.5 py-0.5 bg-amber-700/85 border border-amber-400/40 text-amber-100 text-[9px] font-bold tracking-wide">
                                            WW2
                                          </span>
                                        )}
                                        {isNew && (
                                          <span className="px-1.5 py-0.5 bg-sky-600/80 text-white text-[9px] font-bold tracking-wide">
                                            YENİ
                                          </span>
                                        )}
                                        {!unlocked ? (
                                          <span className="px-1.5 py-0.5 bg-zinc-900 border border-amber-500/40 text-amber-300 text-[9px] font-bold font-mono-tabular">
                                            🔒L{req.level}
                                          </span>
                                        ) : isEquippedNow ? (
                                          <span className="px-1.5 py-0.5 bg-red-600 text-white text-[9px] font-bold">
                                            ELİNDE
                                          </span>
                                        ) : isInSlot ? (
                                          <span className="px-1.5 py-0.5 bg-amber-600 text-white text-[9px] font-bold">
                                            YUVADA
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>

                                    <p className="text-[10px] text-zinc-400 leading-snug line-clamp-2">
                                      {w.desc}
                                    </p>

                                    <div className="grid grid-cols-3 gap-1 pt-0.5 text-[10px] font-mono-tabular">
                                      <div className="bg-black/45 border border-white/8 px-1.5 py-1 flex items-center justify-between">
                                        <span className="text-zinc-500">HS</span>
                                        <span className="text-red-300 font-bold">{dmgText}</span>
                                      </div>
                                      <div className="bg-black/45 border border-white/8 px-1.5 py-1 flex items-center justify-between">
                                        <span className="text-zinc-500">ŞRJ</span>
                                        <span className="text-amber-300 font-bold">{w.mag}</span>
                                      </div>
                                      <div className="bg-black/45 border border-white/8 px-1.5 py-1 flex items-center justify-between">
                                        <span className="text-zinc-500">MNZ</span>
                                        <span className="text-sky-300 font-bold">{w.rng}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {unlocked ? (
                                    <button
                                      onClick={() =>
                                        engineRef.current?.performAdminAction({
                                          type: 'give_weapon',
                                          weaponId: wId,
                                        })
                                      }
                                      className={`w-full py-1.5 px-3 font-bold text-[11px] cursor-pointer flex items-center justify-center gap-1.5 transition-colors ${
                                        isEquippedNow
                                          ? 'bg-emerald-700/80 hover:bg-emerald-600 text-white'
                                          : 'bg-red-700 hover:bg-red-600 text-white'
                                      }`}
                                    >
                                      <Crosshair className="w-3.5 h-3.5" />
                                      {isEquippedNow ? 'Mühimmatı Yenile' : 'Silahı Al ve Kuşan'}
                                    </button>
                                  ) : (
                                    <button
                                      disabled={!buyState.ok}
                                      onClick={() => {
                                        const res = engineRef.current?.purchaseItem('weapon', wId);
                                        if (res?.ok) {
                                          engineRef.current?.performAdminAction({
                                            type: 'give_weapon',
                                            weaponId: wId,
                                          });
                                        }
                                      }}
                                      className={`w-full py-1.5 px-3 font-bold text-[11px] flex items-center justify-center gap-1.5 border ${
                                        buyState.ok
                                          ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400/70 text-white cursor-pointer'
                                          : 'bg-zinc-900 border-white/10 text-zinc-500 cursor-not-allowed'
                                      }`}
                                    >
                                      <Lock className="w-3 h-3" />
                                      {buyState.ok
                                        ? `Satın Al (${formatCredits(req.price)})`
                                        : buyState.reason === 'level'
                                          ? `Lv.${req.level} · ${formatCredits(req.price)}`
                                          : `Yetersiz (${formatCredits(req.price)})`}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* TAB 2: BOT & UNIT SPAWNER */}
                  {adminTab === 'bots' && (
                    <div className="space-y-4">
                      <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white flex items-center gap-1.5">
                            <Bot className="w-4 h-4 text-red-400" />
                            Bot Nüfusu ve Yapay Zekâ Zorluğu
                          </span>
                          <span className="font-mono-tabular text-zinc-300">
                            Aktif: {hud.botCount} ({hud.botDifficulty})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={36}
                            step={2}
                            value={adminBotCount}
                            onChange={(e) => setAdminBotCount(Number(e.target.value))}
                            className="flex-1 min-w-[140px] accent-red-600"
                          />
                          <span className="font-mono-tabular text-white w-16 text-center">
                            {adminBotCount} Bot
                          </span>
                          <select
                            value={adminBotDiff}
                            onChange={(e) => setAdminBotDiff(e.target.value as BotDifficulty)}
                            className="bg-black/70 border border-white/15 px-2.5 py-1.5 text-white"
                          >
                            <option value="easy">Kolay</option>
                            <option value="normal">Normal</option>
                            <option value="hard">Zor</option>
                          </select>
                          <button
                            onClick={() =>
                              engineRef.current?.performAdminAction({
                                type: 'set_bots',
                                botCount: adminBotCount,
                                botDifficulty: adminBotDiff,
                              })
                            }
                            className="px-3.5 py-1.5 bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                          >
                            Botları Uygula
                          </button>
                          <button
                            onClick={() => engineRef.current?.performAdminAction({ type: 'clear_bots' })}
                            className="px-2.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-white/15 text-zinc-200 cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Temizle
                          </button>
                        </div>
                      </div>

                      <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                { id: 'all', label: 'Tümü' },
                                { id: 'F', label: 'Vakıf / MTF' },
                                { id: 'D', label: 'Sınıf-D' },
                                { id: 'C', label: 'Kaos İsyanı' },
                                { id: 'S', label: 'SCP Anomalileri' },
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                onClick={() => setBotRoleFilter(f.id)}
                                className={`px-2.5 py-1 border text-[11px] font-bold cursor-pointer ${
                                  botRoleFilter === f.id
                                    ? 'bg-red-700/70 border-red-400 text-white'
                                    : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-zinc-400 mr-1">Adet:</span>
                            {([1, 3] as const).map((q) => (
                              <button
                                key={q}
                                onClick={() => setBotSpawnQty(q)}
                                className={`px-2.5 py-1 border font-mono-tabular font-bold cursor-pointer ${
                                  botSpawnQty === q
                                    ? 'bg-amber-600 border-amber-400 text-white'
                                    : 'bg-white/5 border-white/12 text-zinc-300'
                                }`}
                              >
                                {q}x
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                          {QUICK_SPAWN_ROLES.filter(
                            (r) => botRoleFilter === 'all' || r.team === botRoleFilter
                          ).map((r) => {
                            const teamBorder =
                              r.team === 'F'
                                ? 'border-sky-500/35 hover:bg-sky-950/60'
                                : r.team === 'C'
                                  ? 'border-emerald-500/35 hover:bg-emerald-950/60'
                                  : r.team === 'S'
                                    ? 'border-red-500/35 hover:bg-red-950/60'
                                    : 'border-orange-500/35 hover:bg-orange-950/60';
                            return (
                              <button
                                key={r.id}
                                onClick={() =>
                                  engineRef.current?.performAdminAction({
                                    type: 'spawn_bot',
                                    roleId: r.id,
                                    count: botSpawnQty,
                                  })
                                }
                                className={`px-2.5 py-2 bg-white/5 border ${teamBorder} text-zinc-100 font-semibold cursor-pointer text-left flex items-center justify-between`}
                              >
                                <span className="truncate">
                                  {ROLES[r.id].e} {r.label}
                                </span>
                                <span className="text-[10px] font-mono-tabular text-zinc-400 ml-1">
                                  +{botSpawnQty}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: ADMIN SELF TOOLS */}
                  {adminTab === 'self' && (
                    <div className="space-y-4">
                      {/* Survival & Supply */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          onClick={() =>
                            engineRef.current?.performAdminAction({ type: 'toggle_godmode' })
                          }
                          className={`p-3.5 border text-left cursor-pointer flex items-center justify-between ${
                            hud.godMode
                              ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                              : 'bg-white/[0.03] hover:bg-white/8 border-white/12 text-zinc-200'
                          }`}
                        >
                          <div>
                            <div className="font-bold flex items-center gap-1.5">
                              <Shield className="w-4 h-4 text-emerald-400" />
                              Tanrı Modu (Ölümsüzlük &amp; Sınırsız Depar)
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              Hasar almayı kapatır, dayanıklılığı sabit %100 tutar.
                            </div>
                          </div>
                          <span
                            className={`px-2 py-1 font-bold text-[11px] ${
                              hud.godMode
                                ? 'bg-emerald-600 text-white'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {hud.godMode ? 'AÇIK' : 'KAPALI'}
                          </span>
                        </button>

                        <button
                          onClick={() =>
                            engineRef.current?.performAdminAction({ type: 'admin_supply' })
                          }
                          className="p-3.5 bg-amber-950/45 hover:bg-amber-900/55 border border-amber-500/45 text-left cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="font-bold text-amber-200 flex items-center gap-1.5">
                              <PackagePlus className="w-4 h-4 text-amber-400" />
                              O5 Yetkisi + Tam Teçhizat Doldur
                            </div>
                            <div className="text-[11px] text-zinc-300 mt-0.5">
                              Lv.4 O5 Kart, %100 Can/Zırh, 3 İlk Yardım, 3 Adrenalin, 3 El Bombası.
                            </div>
                          </div>
                          <span className="px-2.5 py-1 bg-amber-600 text-white font-bold">
                            UYGULA
                          </span>
                        </button>
                      </div>

                      {/* Role Swap & Weapon Spawner */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2">
                          <div className="font-bold text-white flex items-center gap-1.5">
                            <UserCog className="w-4 h-4 text-sky-400" />
                            Anında Rolünü Değiştir
                          </div>
                          <div className="flex gap-2">
                            <select
                              value={selfRoleTarget}
                              onChange={(e) => setSelfRoleTarget(e.target.value as RoleId)}
                              className="flex-1 bg-black/75 border border-white/20 px-2.5 py-2 text-white"
                            >
                              {QUICK_SPAWN_ROLES.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {ROLES[r.id].e} {ROLES[r.id].n}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'set_self_role',
                                  roleId: selfRoleTarget,
                                })
                              }
                              className="px-3.5 py-2 bg-sky-700 hover:bg-sky-600 text-white font-bold cursor-pointer"
                            >
                              Dönüş
                            </button>
                          </div>
                        </div>

                        <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <Crosshair className="w-4 h-4 text-red-400" />
                              Hızlı Silah Ver (Tam Mühimmat)
                            </div>
                            <button
                              onClick={() => setAdminTab('weapons')}
                              className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer"
                            >
                              Tüm Cephaneliği Aç →
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <select
                              value={giveWeaponTarget}
                              onChange={(e) => setGiveWeaponTarget(e.target.value as WeaponId)}
                              className="flex-1 bg-black/75 border border-white/20 px-2.5 py-2 text-white"
                            >
                              {(Object.keys(WEAPONS) as WeaponId[]).map((wId) => (
                                <option key={wId} value={wId}>
                                  {WEAPONS[wId].n} ({WEAPONS[wId].category})
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'give_weapon',
                                  weaponId: giveWeaponTarget,
                                })
                              }
                              className="px-3.5 py-2 bg-red-700 hover:bg-red-600 text-white font-bold cursor-pointer"
                            >
                              Kuşan
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Quick Teleport Grid */}
                      <div className="p-3.5 bg-white/[0.03] border border-white/10 space-y-2.5">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Compass className="w-4 h-4 text-cyan-400" />
                          Hızlı Tesis Işınlanma Noktaları
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                          {ADMIN_TELEPORT_SPOTS.map((spot) => (
                            <button
                              key={spot.label}
                              onClick={() =>
                                engineRef.current?.performAdminAction({
                                  type: 'teleport_zone',
                                  x: spot.x,
                                  y: spot.y,
                                  label: spot.label,
                                })
                              }
                              className={`py-2 px-2.5 bg-white/5 hover:bg-white/12 border ${spot.tone} font-semibold text-left cursor-pointer truncate`}
                            >
                              🧭 {spot.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 4: PLAYERS & ROOM MODERATION */}
                  {adminTab === 'players' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white/[0.03] border border-white/10">
                        <div>
                          <div className="font-bold text-white">
                            {hud.roomInfo
                              ? `${hud.roomInfo.name} (${hud.roomInfo.code})`
                              : 'Yerel Tek Oyunculu Oturum'}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Oyuncular ve ilk 24 bot gerçek zamanlı listelenir. İnsan oyunculara doğrudan müdahale edebilirsin.
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() =>
                              engineRef.current?.performAdminAction({ type: 'heal_all' })
                            }
                            className="px-3 py-1.5 bg-emerald-900/60 hover:bg-emerald-800/70 border border-emerald-500/40 text-emerald-200 font-semibold cursor-pointer flex items-center gap-1"
                          >
                            <HeartPulse className="w-3.5 h-3.5" />
                            Tümünü İyileştir
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                        {hud.scoreboard.map((entry) => (
                          <div
                            key={entry.id}
                            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border ${
                              entry.isSelf
                                ? 'bg-amber-950/35 border-amber-500/40'
                                : 'bg-white/[0.03] border-white/10'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  entry.alive ? 'bg-emerald-400' : 'bg-red-500'
                                }`}
                              />
                              <span className="font-bold text-white truncate">{entry.name}</span>
                              {entry.isHost && (
                                <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/40 text-[10px] text-amber-300 font-bold">
                                  HOST
                                </span>
                              )}
                              {entry.isBot && (
                                <span className="px-1.5 py-0.5 bg-zinc-700/60 border border-white/15 text-[10px] text-zinc-300">
                                  BOT
                                </span>
                              )}
                              <span className="text-zinc-400 truncate">· {entry.roleName}</span>
                              <span className="font-mono-tabular text-zinc-400 text-[11px]">
                                ({entry.kills} Skor)
                              </span>
                            </div>

                            {!entry.isBot && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    engineRef.current?.performAdminAction({
                                      type: 'heal_player',
                                      clientId: entry.id,
                                    })
                                  }
                                  className="px-2 py-1 bg-emerald-900/60 hover:bg-emerald-800/70 border border-emerald-500/40 text-emerald-200 font-semibold cursor-pointer flex items-center gap-1"
                                >
                                  <HeartPulse className="w-3 h-3" />
                                  İyileştir
                                </button>
                                <button
                                  onClick={() =>
                                    engineRef.current?.performAdminAction({
                                      type: 'slay_player',
                                      clientId: entry.id,
                                    })
                                  }
                                  className="px-2 py-1 bg-orange-950/70 hover:bg-orange-900/70 border border-orange-500/40 text-orange-200 font-semibold cursor-pointer flex items-center gap-1"
                                >
                                  <Skull className="w-3 h-3" />
                                  İnfaz
                                </button>
                                {!entry.isSelf && hud.roomInfo && (
                                  <button
                                    onClick={() =>
                                      engineRef.current?.performAdminAction({
                                        type: 'kick_player',
                                        clientId: entry.id,
                                      })
                                    }
                                    className="px-2 py-1 bg-red-950/80 hover:bg-red-800/80 border border-red-500/45 text-red-200 font-semibold cursor-pointer"
                                  >
                                    Odadan At
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Touch Controls */}
      {!isPC && !hud.paused && uiOverlay === 'none' && (
        <>
          <div
            className="pointer-events-auto absolute inset-y-0 left-0 w-[40%]"
            onPointerDown={(e) => {
              if (joyTouchId.current === null) {
                joyTouchId.current = e.pointerId;
                joyOrigin.current = { x: e.clientX, y: e.clientY };
              }
            }}
            onPointerMove={(e) => {
              if (joyTouchId.current === e.pointerId && engineRef.current) {
                let dx = e.clientX - joyOrigin.current.x;
                let dy = e.clientY - joyOrigin.current.y;
                const d = Math.hypot(dx, dy);
                const max = 50;
                if (d > max) {
                  dx *= max / d;
                  dy *= max / d;
                }
                engineRef.current.joyX = dx / max;
                engineRef.current.joyY = dy / max;
              }
            }}
            onPointerUp={(e) => {
              if (joyTouchId.current === e.pointerId && engineRef.current) {
                joyTouchId.current = null;
                engineRef.current.joyX = 0;
                engineRef.current.joyY = 0;
              }
            }}
          />
          <div
            className="pointer-events-auto absolute inset-y-0 right-0 w-[60%]"
            onPointerDown={(e) => {
              if (lookTouchId.current === null) {
                lookTouchId.current = e.pointerId;
                lookLast.current = { x: e.clientX, y: e.clientY };
              }
            }}
            onPointerMove={(e) => {
              if (lookTouchId.current === e.pointerId && engineRef.current) {
                engineRef.current.adjustLook(
                  e.clientX - lookLast.current.x,
                  e.clientY - lookLast.current.y
                );
                lookLast.current = { x: e.clientX, y: e.clientY };
              }
            }}
            onPointerUp={(e) => {
              if (lookTouchId.current === e.pointerId) lookTouchId.current = null;
            }}
          />

          <div className="pointer-events-auto fixed bottom-6 right-5 grid grid-cols-2 gap-2.5 z-20">
            <button
              onPointerDown={() => engineRef.current?.reload()}
              className="w-13 h-13 rounded-full bg-black/75 border border-white/25 text-white text-sm font-bold"
            >
              R
            </button>
            <button
              onPointerDown={() => engineRef.current?.act()}
              className="w-13 h-13 rounded-full bg-black/75 border border-white/25 text-white text-sm font-bold"
            >
              E
            </button>
            <button
              onPointerDown={() => engineRef.current?.throwNade()}
              className="w-13 h-13 rounded-full bg-black/75 border border-white/25 text-white text-sm font-bold"
            >
              G
            </button>
            <button
              onPointerDown={() => engineRef.current?.setTouchAttack(true)}
              onPointerUp={() => engineRef.current?.setTouchAttack(false)}
              onPointerCancel={() => engineRef.current?.setTouchAttack(false)}
              className="w-14 h-14 rounded-full bg-red-700/85 border-2 border-red-400 text-white text-xs font-bold"
            >
              ATEŞ
            </button>
          </div>
        </>
      )}

      {/* Pause Overlay */}
      {hud.paused && uiOverlay === 'none' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/78 grid place-items-center p-4">
          <div className="w-full max-w-sm bg-[#0f1217] border border-white/15 p-6 shadow-2xl space-y-4">
            <h2 className="font-display text-2xl font-bold text-white text-center">
              DURAKLATILDI
            </h2>

            <button
              onClick={onResume}
              className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-display font-bold tracking-wide cursor-pointer"
            >
              DEVAM ET
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onOpenOverlay('admin')}
                className="py-2 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/40 text-xs font-bold text-amber-200 cursor-pointer"
              >
                Bot / Admin (F4)
              </button>
              <button
                onClick={() => onOpenOverlay('scoreboard')}
                className="py-2 bg-sky-950/60 hover:bg-sky-900/60 border border-sky-500/40 text-xs font-bold text-sky-200 cursor-pointer"
              >
                Skor Tablosu (TAB)
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300 pt-1">
              <div>
                <span className="block mb-1">Grafik Kalitesi</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => onUpdateSettings({ graphics: g })}
                      className={`py-1.5 border font-bold cursor-pointer ${
                        settings.graphics === g
                          ? 'bg-red-700 border-red-400 text-white'
                          : 'bg-white/5 border-white/15 text-zinc-300'
                      }`}
                    >
                      {g === 'low' ? 'Düşük' : g === 'medium' ? 'Dengeli' : g === 'high' ? 'Yüksek' : 'Ultra'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Fare Hassasiyeti</span>
                  <span className="font-mono-tabular">{Math.round(settings.sensitivity * 10000)}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  value={Math.round(settings.sensitivity * 10000)}
                  onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) / 10000 })}
                  className="w-full accent-red-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Ses Seviyesi</span>
                  <span className="font-mono-tabular">{Math.round(settings.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.volume * 100)}
                  onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) / 100 })}
                  className="w-full accent-red-600"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Görüş Açısı (FOV)</span>
                  <span className="font-mono-tabular">{settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={110}
                  value={settings.fov}
                  onChange={(e) => onUpdateSettings({ fov: Number(e.target.value) })}
                  className="w-full accent-red-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => engineRef.current?.toggleFullscreen()}
                className="py-2.5 bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Tam Ekran (F)
              </button>
              <button
                onClick={onReturnMenu}
                className="py-2.5 bg-white/8 hover:bg-red-950/60 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Ana Menüye Dön
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
