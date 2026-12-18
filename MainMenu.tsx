import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Box,
  Check,
  Copy,
  Download,
  Globe,
  Info,
  KeyRound,
  Lock,
  Map as MapIcon,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  ShoppingBag,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { BotDifficulty, BotPresetConfig, DEFAULT_BOT_CONFIG } from '../game/bots';
import {
  CHARACTER_SKINS,
  CHARM_DECOR_LABELS,
  MUZZLE_DECOR_LABELS,
  OPTIC_DECOR_LABELS,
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
import { ROLES, RoleId, WEAPONS, WeaponId } from '../game/data';
import { GameSettings, GraphicsQuality, StartGameOptions } from '../game/engine';
import {
  createServerRoom,
  fetchServerList,
  lookupServerCode,
} from '../game/network';
import {
  canPurchase,
  formatCredits,
  getRankTitle,
  getUnlockReq,
  isUnlocked,
  xpRequiredForLevel,
  type PlayerProgression,
  type UnlockCategory,
} from '../game/progression';
import { RP_ITEM_LIST } from '../game/rpItems';
import { RpPhase, ServerKind, ServerSummary } from '../game/serverTypes';

interface MainMenuProps {
  roundResultTitle: string | null;
  settings: GameSettings;
  cosmetics: PlayerCosmetics;
  progression: PlayerProgression;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onUpdateCosmetics: (next: PlayerCosmetics) => void;
  onPurchaseUnlock: (category: UnlockCategory, id: string) => { ok: boolean; message: string };
  onResetProgression: () => void;
  onStartRole: (roleId: RoleId | 'rand', options?: StartGameOptions) => void;
  onOpenShowcase: () => void;
}

type ModalPage = 'guide' | 'maps' | 'settings' | 'about' | 'servers' | 'shop' | null;
type ShopTab = 'roles' | 'weapons' | 'cosmetics' | 'rp' | 'profile';
type ServerTab = 'browse' | 'code' | 'create';
type RoleCategoryFilter = 'all' | 'foundation' | 'insurgent' | 'scp';

interface SelectedServerTarget {
  server: ServerSummary;
  password?: string;
  hostToken?: string;
}

const RP_PHASE_LABELS: Record<RpPhase, { label: string; color: string }> = {
  safe: { label: 'Güvenli / Test RP', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/50' },
  yellow: { label: 'Sarı Alarm', color: 'text-amber-300 border-amber-500/40 bg-amber-950/50' },
  red: { label: 'Kırmızı Alarm (İhlal)', color: 'text-red-400 border-red-500/40 bg-red-950/50' },
  breach_off: { label: 'Tam Roleplay (İhlal Yok)', color: 'text-sky-300 border-sky-500/40 bg-sky-950/50' },
};

const GRAPHICS_LABELS: Record<GraphicsQuality, string> = {
  low: 'Düşük',
  medium: 'Dengeli',
  high: 'Yüksek',
  ultra: 'Ultra',
};

export function MainMenu({
  roundResultTitle,
  settings,
  cosmetics,
  progression,
  onUpdateSettings,
  onUpdateCosmetics,
  onPurchaseUnlock,
  onResetProgression,
  onStartRole,
  onOpenShowcase,
}: MainMenuProps) {
  const [modal, setModal] = useState<ModalPage>(null);
  const [shopTab, setShopTab] = useState<ShopTab>('roles');
  const [shopNotice, setShopNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);
  const [roleDrawerOpen, setRoleDrawerOpen] = useState(!!roundResultTitle);
  const [roleFilter, setRoleFilter] = useState<RoleCategoryFilter>('all');
  const [previewRoleId, setPreviewRoleId] = useState<RoleId>('mtf');

  const notifyShop = (ok: boolean, text: string) => {
    setShopNotice({ ok, text });
    setTimeout(() => setShopNotice((cur) => (cur?.text === text ? null : cur)), 3200);
  };

  const handleRoleCardClick = (rId: RoleId) => {
    if (isUnlocked(progression, 'role', rId)) {
      setRoleNotice(null);
      launchRole(rId);
      return;
    }
    const check = canPurchase(progression, 'role', rId);
    if (check.ok) {
      const res = onPurchaseUnlock('role', rId);
      if (res.ok) {
        setRoleNotice(`✅ ${ROLES[rId].n} açıldı! Başlatılıyor...`);
        launchRole(rId);
        return;
      }
      setRoleNotice(res.message);
      return;
    }
    if (check.reason === 'level') {
      setRoleNotice(`🔒 ${ROLES[rId].n} için Seviye ${check.req.level} gerekli (Mevcut: Lv.${progression.level}).`);
    } else {
      setRoleNotice(
        `🔒 ${ROLES[rId].n} için ${formatCredits(check.req.price)} gerekli (Mevcut: ${formatCredits(progression.credits)}).`
      );
    }
  };

  // Player & Solo Bot setup
  const [playerName, setPlayerName] = useState('Ajan-47');
  const [botConfig, setBotConfig] = useState<BotPresetConfig>({ ...DEFAULT_BOT_CONFIG });
  const [soloRpPhase, setSoloRpPhase] = useState<RpPhase>('red');

  // Server browser / private / roleplay states
  const [serverTab, setServerTab] = useState<ServerTab>('browse');
  const [serverFilter, setServerFilter] = useState<'all' | 'roleplay' | 'public'>('all');
  const [servers, setServers] = useState<ServerSummary[]>([]);
  const [loadingServers, setLoadingServers] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedServer, setSelectedServer] = useState<SelectedServerTarget | null>(null);

  // Password modal/prompt when joining protected server from list
  const [pendingProtectedServer, setPendingProtectedServer] = useState<ServerSummary | null>(null);
  const [pendingPassword, setPendingPassword] = useState('');

  // Join by invite code
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [codeLookupResult, setCodeLookupResult] = useState<ServerSummary | null>(null);
  const [codePasswordInput, setCodePasswordInput] = useState('');

  // Create server form
  const [createName, setCreateName] = useState('Site-19 Özel Roleplay');
  const [createKind, setCreateKind] = useState<ServerKind>('private');
  const [createPassword, setCreatePassword] = useState('');
  const [createMaxPlayers, setCreateMaxPlayers] = useState(16);
  const [createBotCount, setCreateBotCount] = useState(18);
  const [createBotDiff, setCreateBotDiff] = useState<BotDifficulty>('normal');
  const [createRpPhase, setCreateRpPhase] = useState<RpPhase>('yellow');
  const [createAutoBreach, setCreateAutoBreach] = useState(false);
  const [createFriendlyFire, setCreateFriendlyFire] = useState(false);
  const [createDesc, setCreateDesc] = useState('Ciddi RP kuralları ve düzenli ekip oyunu.');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createdNotice, setCreatedNotice] = useState<{ code: string; name: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadServers = useCallback(async () => {
    setLoadingServers(true);
    setServerError(null);
    try {
      const list = await fetchServerList();
      setServers(list);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sunucular yüklenemedi.');
    } finally {
      setLoadingServers(false);
    }
  }, []);

  useEffect(() => {
    if (modal === 'servers') {
      loadServers();
    }
  }, [modal, loadServers]);

  const handleSelectServer = (srv: ServerSummary) => {
    if (srv.hasPassword) {
      setPendingProtectedServer(srv);
      setPendingPassword('');
      return;
    }
    setSelectedServer({ server: srv });
    setModal(null);
    setRoleDrawerOpen(true);
  };

  const handleConfirmProtectedJoin = () => {
    if (!pendingProtectedServer) return;
    setSelectedServer({
      server: pendingProtectedServer,
      password: pendingPassword,
    });
    setPendingProtectedServer(null);
    setPendingPassword('');
    setModal(null);
    setRoleDrawerOpen(true);
  };

  const handleLookupCode = async () => {
    setServerError(null);
    setCodeLookupResult(null);
    try {
      const srv = await lookupServerCode(inviteCodeInput);
      setCodeLookupResult(srv);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Kod bulunamadı.');
    }
  };

  const handleConfirmCodeJoin = () => {
    if (!codeLookupResult) return;
    setSelectedServer({
      server: codeLookupResult,
      password: codePasswordInput || undefined,
    });
    setModal(null);
    setRoleDrawerOpen(true);
  };

  const handleCreateServer = async () => {
    setCreatingRoom(true);
    setServerError(null);
    try {
      const res = await createServerRoom({
        name: createName.trim() || 'Özel Site-19 Odası',
        kind: createKind,
        password: createPassword.trim() || undefined,
        maxPlayers: createMaxPlayers,
        botCount: createBotCount,
        botDifficulty: createBotDiff,
        rpPhase: createRpPhase,
        autoBreach: createAutoBreach,
        friendlyFire: createFriendlyFire,
        hostName: playerName.trim() || 'Kurucu',
        description: createDesc.trim(),
      });
      setSelectedServer({
        server: res.server,
        password: createPassword.trim() || undefined,
        hostToken: res.hostToken,
      });
      setCreatedNotice({ code: res.inviteCode, name: res.server.name });
      loadServers();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Sunucu oluşturulamadı.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const launchRole = (roleId: RoleId | 'rand') => {
    const cleanName = playerName.trim() || 'Ajan-47';
    if (selectedServer) {
      onStartRole(roleId, {
        playerName: cleanName,
        botConfig: {
          enabled: selectedServer.server.botCount > 0,
          count: selectedServer.server.botCount,
          difficulty: selectedServer.server.botDifficulty,
        },
        rpPhase: selectedServer.server.rpPhase,
        autoBreach: selectedServer.server.autoBreach,
        serverJoin: {
          serverId: selectedServer.server.id,
          code: selectedServer.server.code,
          password: selectedServer.password,
          hostToken: selectedServer.hostToken,
        },
      });
    } else {
      onStartRole(roleId, {
        playerName: cleanName,
        botConfig,
        rpPhase: soloRpPhase,
        autoBreach: soloRpPhase !== 'breach_off',
      });
    }
  };

  const filteredServers = servers.filter((s) =>
    serverFilter === 'all' ? true : s.kind === serverFilter
  );

  const allRoleIds = Object.keys(ROLES) as RoleId[];
  const foundationCount = allRoleIds.filter((id) => ROLES[id].t === 'F').length;
  const insurgentCount = allRoleIds.filter((id) => ROLES[id].t === 'D' || ROLES[id].t === 'C').length;
  const scpCount = allRoleIds.filter((id) => ROLES[id].t === 'S').length;

  const filteredRoleIds = allRoleIds.filter((rId) => {
    const t = ROLES[rId].t;
    if (roleFilter === 'foundation') return t === 'F';
    if (roleFilter === 'insurgent') return t === 'D' || t === 'C';
    if (roleFilter === 'scp') return t === 'S';
    return true;
  });

  const previewRole = ROLES[previewRoleId];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080606] text-zinc-100">
      {/* Generated Atmospheric Facility Backdrop */}
      <div
        className="absolute inset-0 bg-cover bg-center animate-menu-drift"
        style={{
          backgroundImage: `url('./src/assets/images/menu_facility_bg_1797277656168.jpg')`,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/75 to-black/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/45" />

      {/* Top Red Alert Bar */}
      <div className="relative z-10 h-1.5 w-full bg-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)]" />

      {/* Top-Right Facility Alert Box */}
      <div className="hidden sm:block absolute top-5 right-8 z-10 bg-[#180709]/90 border border-red-800/80 px-4 py-2.5 text-center shadow-2xl">
        <div className="font-display text-xs font-bold tracking-widest text-red-400">
          {selectedServer ? `SUNUCU BAĞLANTISI HAZIR · ${selectedServer.server.code}` : 'KIRMIZI ALARM'}
        </div>
        <div className="text-[11px] text-zinc-300 mt-0.5">
          {selectedServer
            ? `${selectedServer.server.name} (${selectedServer.server.kind === 'private' ? 'Özel' : 'Roleplay'})`
            : 'Site-19 Akıllı Bot & Çok Oyunculu RP Sistemi Aktif'}
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="relative z-10 h-[calc(100%-6px)] flex items-center px-5 sm:px-10 lg:px-14 overflow-y-auto py-6">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Command Panel */}
          <section className="lg:col-span-5 bg-[#0a0b0e]/92 border border-white/15 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-4 mb-2">
              <div className="flex items-center gap-3.5">
                <div className="font-display text-5xl font-bold tracking-tighter leading-none text-white">
                  LS
                </div>
                <div className="w-12 h-12 rounded-full border-2 border-zinc-300 grid place-items-center text-lg font-bold text-zinc-200 shrink-0">
                  ✦
                </div>
              </div>
              <div className="text-right">
                <span className="block text-[10px] tracking-[0.2em] text-zinc-400">SITE-19</span>
                <span className="text-xs font-semibold text-emerald-400">FPS Optimize Sürüm</span>
              </div>
            </div>

            <div className="text-xs tracking-[0.18em] text-zinc-400 mt-1">
              LAST SECURITY · CONTAINMENT BREACH
            </div>
            <h1 className="font-display text-3xl font-bold tracking-wide text-white mt-0.5">
              LAST <span className="text-red-500">SECURITY</span>
            </h1>

            {roundResultTitle ? (
              <div className="my-3 p-3 bg-red-950/60 border border-red-700/70 text-xs font-semibold text-red-200">
                {roundResultTitle}
              </div>
            ) : (
              <div className="my-3 py-2 border-y border-red-900/75 flex items-center gap-2 text-red-400 text-xs font-bold tracking-wider">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>TESİS GÜVENLİĞİ İHLAL EDİLDİ</span>
              </div>
            )}

            {/* Player Level, Rank & Credits Card */}
            <div className="mb-3 p-3 bg-gradient-to-r from-amber-950/40 via-black/60 to-emerald-950/35 border border-amber-500/35">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 bg-amber-600 text-white font-display font-bold text-xs shrink-0">
                    LV.{progression.level}
                  </span>
                  <span className="font-semibold text-amber-100 truncate">
                    {getRankTitle(progression.level)}
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-emerald-300 shrink-0">
                  {formatCredits(progression.credits)}
                </span>
              </div>
              <div className="w-full h-1.5 bg-zinc-800 mt-2 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((progression.xp / Math.max(1, xpRequiredForLevel(progression.level))) * 100)
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-400 mt-1 font-mono-tabular">
                <span>XP: {progression.xp} / {xpRequiredForLevel(progression.level)}</span>
                <span>{progression.totalKills} Leş · {progression.totalWins} Zafer</span>
              </div>
            </div>

            {/* Player Name + Bot Quick Setup */}
            <div className="mb-3 p-3 bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center gap-2">
                <label className="text-[11px] text-zinc-400 shrink-0 w-20">Takma Ad:</label>
                <input
                  type="text"
                  maxLength={20}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="flex-1 bg-black/60 border border-white/15 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-red-500"
                  placeholder="Ajan-47"
                />
              </div>

              {!selectedServer && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-zinc-300 font-semibold">
                      <Bot className="w-3.5 h-3.5 text-red-400" />
                      Bot Sistemi
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setBotConfig((b) => ({
                            ...b,
                            enabled: !b.enabled,
                            count: !b.enabled ? Math.max(12, b.count || 24) : 0,
                          }))
                        }
                        className={`px-2 py-0.5 text-[11px] font-bold border cursor-pointer ${
                          botConfig.enabled && botConfig.count > 0
                            ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                            : 'bg-zinc-900 border-white/15 text-zinc-400'
                        }`}
                      >
                        {botConfig.enabled && botConfig.count > 0 ? `${botConfig.count} Bot Açık` : 'Botlar Kapalı'}
                      </button>
                      <select
                        value={botConfig.difficulty}
                        onChange={(e) =>
                          setBotConfig((b) => ({ ...b, difficulty: e.target.value as BotDifficulty }))
                        }
                        className="bg-black/70 border border-white/15 px-2 py-0.5 text-[11px] text-zinc-200 focus:outline-none"
                      >
                        <option value="easy">Kolay</option>
                        <option value="normal">Normal</option>
                        <option value="hard">Zor</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={36}
                      step={2}
                      value={botConfig.enabled ? botConfig.count : 0}
                      onChange={(e) => {
                        const c = Number(e.target.value);
                        setBotConfig((b) => ({ ...b, enabled: c > 0, count: c }));
                      }}
                      className="flex-1 accent-red-600"
                    />
                    <select
                      value={soloRpPhase}
                      onChange={(e) => setSoloRpPhase(e.target.value as RpPhase)}
                      className="bg-black/70 border border-white/15 px-2 py-0.5 text-[11px] text-zinc-200 focus:outline-none"
                      title="Solo RP Modu"
                    >
                      <option value="red">Kırmızı Alarm (Çatışma)</option>
                      <option value="yellow">Sarı Alarm</option>
                      <option value="safe">Güvenli / Test RP</option>
                      <option value="breach_off">Tam RP (İhlal Yok)</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <nav className="grid gap-2">
              <button
                onClick={() => setRoleDrawerOpen((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 bg-gradient-to-r from-red-700 to-red-950 hover:from-red-600 hover:to-red-900 border border-red-500 text-white font-display text-base font-bold tracking-wide transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>{selectedServer ? 'SUNUCUYA GİR · ROL SEÇ' : 'OYNA · ROL SEÇ'}</span>
                </span>
                <span className="text-[11px] font-sans font-semibold text-red-200">
                  {selectedServer ? selectedServer.server.code : `${botConfig.enabled ? botConfig.count : 0} Bot`}
                </span>
              </button>

              <button
                onClick={() => setModal('servers')}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-sky-950/55 hover:bg-sky-900/60 border border-sky-500/50 text-sky-100 text-xs font-bold tracking-wide transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>SUNUCULAR (PRIVATE &amp; ROLEPLAY)</span>
                </span>
                <span className="text-[11px] text-sky-300">Oda Kur / Kodla Katıl</span>
              </button>

              <button
                onClick={() => {
                  setShopTab('roles');
                  setModal('shop');
                }}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-amber-950/55 hover:bg-amber-900/60 border border-amber-500/50 text-amber-100 text-xs font-bold tracking-wide transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>MAĞAZA &amp; SEVİYE KİLİTLERİ</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-emerald-300">
                  {formatCredits(progression.credits)}
                </span>
              </button>

              <button
                onClick={onOpenShowcase}
                className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-white/8 hover:bg-red-950/50 border border-white/15 hover:border-red-500/80 text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Box className="w-4 h-4 text-red-400 shrink-0" />
                  <span>3B ATÖLYE · SKİN &amp; SİLAH DEKORASYONU</span>
                </span>
                <span className="text-[10px] text-amber-300 font-normal truncate max-w-[140px]">
                  {CHARACTER_SKINS[cosmetics.characterSkin].name} · {WEAPON_PATTERNS[cosmetics.weaponPattern].name}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setModal('guide')}
                  className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/12 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Oyun Rehberi</span>
                </button>
                <button
                  onClick={() => setModal('maps')}
                  className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/12 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MapIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Harita Bölgeleri</span>
                </button>
                <button
                  onClick={() => setModal('settings')}
                  className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/12 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Ayarlar &amp; FPS</span>
                </button>
                <button
                  onClick={() => setModal('about')}
                  className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/12 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>Hakkında</span>
                </button>
              </div>
            </nav>
          </section>

          {/* Right Role Selection Grid */}
          <section
            className={`lg:col-span-7 bg-[#0a0b0e]/92 border border-white/12 p-5 sm:p-6 shadow-2xl transition-opacity duration-200 ${
              roleDrawerOpen ? 'opacity-100' : 'opacity-95'
            }`}
          >
            {selectedServer && (
              <div className="mb-3 p-3 bg-sky-950/45 border border-sky-500/50 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <div className="font-bold text-sky-200 flex items-center gap-2">
                    {selectedServer.server.kind === 'private' ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Users className="w-3.5 h-3.5 text-sky-400" />
                    )}
                    <span>{selectedServer.server.name}</span>
                    <span className="font-mono-tabular px-1.5 py-0.5 bg-black/50 border border-white/15 text-[10px]">
                      {selectedServer.server.code}
                    </span>
                    {selectedServer.hostToken && (
                      <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px]">
                        KURUCU
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-300 mt-0.5">
                    {RP_PHASE_LABELS[selectedServer.server.rpPhase].label} ·{' '}
                    {selectedServer.server.botCount} Bot · Rol seçerek doğrudan bağlan
                  </div>
                </div>
                <button
                  onClick={() => setSelectedServer(null)}
                  className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-zinc-200 cursor-pointer"
                >
                  Solo Moda Dön
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-white">
                  GÖREV VE ROL SEÇİMİ
                </h2>
                <p className="text-xs text-zinc-400">
                  Vakıf, Sınıf-D / Kaos veya SCP anomalilerinden birini seçerek tesise gir
                </p>
              </div>
              <button
                onClick={() => launchRole('rand')}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold tracking-wide transition-colors cursor-pointer shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5" />
                RASTGELE ROL
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {(
                [
                  ['all', `Tümü (${allRoleIds.length})`],
                  ['foundation', `Vakıf (${foundationCount})`],
                  ['insurgent', `Sınıf-D & Kaos (${insurgentCount})`],
                  ['scp', `SCP Anomalileri (${scpCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setRoleFilter(key)}
                  className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                    roleFilter === key
                      ? 'bg-red-700/80 border-red-400 text-white'
                      : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {roleNotice && (
              <div className="mb-2.5 px-3 py-1.5 bg-amber-950/75 border border-amber-500/60 text-amber-200 text-xs font-semibold">
                {roleNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[43vh] overflow-y-auto pr-1">
              {filteredRoleIds.map((rId) => {
                const r = ROLES[rId];
                const isScp = r.t === 'S';
                const unlocked = isUnlocked(progression, 'role', rId);
                const req = getUnlockReq('role', rId);
                const buyState = canPurchase(progression, 'role', rId);
                return (
                  <button
                    key={rId}
                    onMouseEnter={() => setPreviewRoleId(rId)}
                    onFocus={() => setPreviewRoleId(rId)}
                    onClick={() => handleRoleCardClick(rId)}
                    className={`group text-left p-3 border transition-colors cursor-pointer ${
                      !unlocked
                        ? buyState.ok
                          ? 'bg-emerald-950/25 border-emerald-500/50 hover:bg-emerald-950/45'
                          : 'bg-black/45 border-zinc-800 hover:border-amber-500/40'
                        : previewRoleId === rId
                          ? 'bg-red-950/35 border-red-500/70'
                          : 'bg-white/[0.04] hover:bg-red-950/45 border-white/10 hover:border-red-500/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white group-hover:text-red-300 flex items-center gap-1.5">
                        {!unlocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        {r.n}
                      </span>
                      {unlocked ? (
                        <span
                          className={`text-[11px] font-mono-tabular ${
                            isScp ? 'text-amber-400' : 'text-sky-400'
                          }`}
                        >
                          {r.hp} HP{r.armor ? ` · ${r.armor} Zırh` : ''}
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 border ${
                            buyState.ok
                              ? 'bg-emerald-700/70 border-emerald-400 text-white'
                              : 'bg-zinc-900 border-amber-500/40 text-amber-300'
                          }`}
                        >
                          {buyState.ok ? `AÇ · ${formatCredits(req.price)}` : `LV.${req.level} · ${formatCredits(req.price)}`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-300 mt-1 line-clamp-1">{r.goal}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {r.abilityLabel ? `Yetenek: ${r.abilityLabel} · ` : ''}
                      {r.info}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Active Role Tactical Brief */}
            <div className="mt-3 p-3 bg-black/55 border border-white/10 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-bold text-white">
                  {previewRole.n} · <span className="text-zinc-400 font-sans font-normal">{previewRole.teamLabel}</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-amber-300">
                  {previewRole.hp} HP{previewRole.armor ? ` · ${previewRole.armor} Zırh` : ''} · Kart Sv.{previewRole.card}
                  {previewRole.abilityLabel ? ` · ${previewRole.abilityLabel}` : ''}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">{previewRole.lore}</p>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Footer Info */}
      <div className="hidden sm:flex fixed bottom-3 left-6 right-6 z-10 items-center justify-between text-[11px] text-zinc-400 pointer-events-none">
        <span>SITE-19 · AKILLI BOT NAVİGASYONU · PRIVATE &amp; ROLEPLAY SUNUCULARI</span>
        <span>LAST SECURITY · GELİŞTİRİLMİŞ 3B SÜRÜM</span>
      </div>

      {/* Server Browser / Create Modal */}
      {modal === 'servers' && (
        <div
          className="fixed inset-0 z-30 bg-black/82 grid place-items-center p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-3xl bg-[#0d1016] border border-sky-700/60 p-5 sm:p-6 shadow-2xl max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <div>
                <h3 className="font-display text-xl font-bold text-sky-300 flex items-center gap-2">
                  <Globe className="w-5 h-5" />
                  SUNUCU TARAYICISI · PRIVATE &amp; ROLEPLAY
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Resmi veya oyuncu Roleplay sunucularına katıl, davet koduyla özel odaya gir ya da kendi sunucunu kur.
                </p>
              </div>
              <button
                onClick={() => setModal(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 mb-4">
              <button
                onClick={() => setServerTab('browse')}
                className={`px-3.5 py-2 text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                  serverTab === 'browse'
                    ? 'bg-sky-700/70 border-sky-400 text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Sunucu Listesi ({servers.length})
              </button>
              <button
                onClick={() => setServerTab('code')}
                className={`px-3.5 py-2 text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                  serverTab === 'code'
                    ? 'bg-amber-700/70 border-amber-400 text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Kodla Katıl (Private Server)
              </button>
              <button
                onClick={() => setServerTab('create')}
                className={`px-3.5 py-2 text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                  serverTab === 'create'
                    ? 'bg-red-700/80 border-red-400 text-white'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Sunucu Kur
              </button>
            </div>

            {serverError && (
              <div className="mb-3 p-2.5 bg-red-950/70 border border-red-600/70 text-xs text-red-200">
                {serverError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto pr-1">
              {serverTab === 'browse' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {(['all', 'roleplay', 'public'] as const).map((f) => (
                        <button
                          key={f}
                          onClick={() => setServerFilter(f)}
                          className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                            serverFilter === f
                              ? 'bg-white/15 border-white/40 text-white'
                              : 'bg-white/5 border-white/10 text-zinc-400'
                          }`}
                        >
                          {f === 'all' ? 'Tümü' : f === 'roleplay' ? 'Roleplay' : 'Genel Çatışma'}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={loadServers}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] text-zinc-200 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingServers ? 'animate-spin' : ''}`} />
                      Yenile
                    </button>
                  </div>

                  {pendingProtectedServer && (
                    <div className="p-3 bg-amber-950/40 border border-amber-500/60 flex flex-wrap items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-xs text-amber-200 font-semibold">
                        {pendingProtectedServer.name} için şifre gir:
                      </span>
                      <input
                        type="password"
                        value={pendingPassword}
                        onChange={(e) => setPendingPassword(e.target.value)}
                        placeholder="Sunucu şifresi"
                        className="flex-1 min-w-[140px] bg-black/70 border border-white/20 px-2.5 py-1 text-xs text-white"
                      />
                      <button
                        onClick={handleConfirmProtectedJoin}
                        className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer"
                      >
                        Onayla
                      </button>
                      <button
                        onClick={() => setPendingProtectedServer(null)}
                        className="px-2 py-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        İptal
                      </button>
                    </div>
                  )}

                  {filteredServers.map((srv) => {
                    const phaseMeta = RP_PHASE_LABELS[srv.rpPhase];
                    return (
                      <div
                        key={srv.id}
                        className="p-3.5 bg-white/[0.04] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-white">
                              {srv.name}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 border font-bold ${
                                srv.kind === 'roleplay'
                                  ? 'border-sky-500/50 bg-sky-950/60 text-sky-300'
                                  : 'border-red-500/50 bg-red-950/60 text-red-300'
                              }`}
                            >
                              {srv.kind === 'roleplay' ? 'ROLEPLAY' : 'GENEL'}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 border ${phaseMeta.color}`}>
                              {phaseMeta.label}
                            </span>
                            {srv.hasPassword && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                          </div>
                          <p className="text-xs text-zinc-400">{srv.description}</p>
                          <div className="text-[11px] text-zinc-400 flex flex-wrap gap-3 font-mono-tabular">
                            <span>Oyuncu: {srv.playerCount}/{srv.maxPlayers}</span>
                            <span>Bot: {srv.botCount} ({srv.botDifficulty})</span>
                            <span>Kurucu: {srv.hostName}</span>
                            <span>Kod: {srv.code}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleSelectServer(srv)}
                          className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Seç ve Bağlan
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {serverTab === 'code' && (
                <div className="space-y-4 p-2">
                  <p className="text-xs text-zinc-300">
                    Arkadaşının oluşturduğu özel (Private) veya Roleplay sunucusunun davet kodunu gir (ör. <span className="font-mono-tabular text-amber-300">SCP-4821</span>).
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inviteCodeInput}
                      onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                      placeholder="SCP-XXXX"
                      className="flex-1 bg-black/60 border border-white/20 px-3 py-2 text-sm font-mono-tabular text-white focus:outline-none focus:border-amber-500"
                    />
                    <button
                      onClick={handleLookupCode}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Odayı Bul
                    </button>
                  </div>

                  {codeLookupResult && (
                    <div className="p-4 bg-white/[0.04] border border-amber-500/50 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-display text-base font-bold text-white">
                            {codeLookupResult.name}
                          </div>
                          <div className="text-xs text-zinc-400">
                            Kurucu: {codeLookupResult.hostName} · {codeLookupResult.playerCount}/{codeLookupResult.maxPlayers} Oyuncu · {codeLookupResult.botCount} Bot
                          </div>
                        </div>
                        <span className={`text-[11px] px-2 py-0.5 border ${RP_PHASE_LABELS[codeLookupResult.rpPhase].color}`}>
                          {RP_PHASE_LABELS[codeLookupResult.rpPhase].label}
                        </span>
                      </div>

                      {codeLookupResult.hasPassword && (
                        <div>
                          <label className="block text-xs text-zinc-300 mb-1">Oda Şifresi:</label>
                          <input
                            type="password"
                            value={codePasswordInput}
                            onChange={(e) => setCodePasswordInput(e.target.value)}
                            placeholder="Şifreyi girin"
                            className="w-full bg-black/60 border border-white/20 px-3 py-2 text-xs text-white"
                          />
                        </div>
                      )}

                      <button
                        onClick={handleConfirmCodeJoin}
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Bu Özel Sunucuyu Seç (Rol Seçerek Gir)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {serverTab === 'create' && (
                <div className="space-y-3.5 text-xs">
                  {createdNotice && (
                    <div className="p-3.5 bg-emerald-950/60 border border-emerald-500/60 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-emerald-300">
                          ✅ "{createdNotice.name}" oluşturuldu ve seçildi!
                        </div>
                        <div className="text-zinc-300 mt-0.5">
                          Davet Kodu: <strong className="font-mono-tabular text-white">{createdNotice.code}</strong> — Bu pencereyi kapatıp sağdan rol seçerek sunucuyu başlat.
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyCode(createdNotice.code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-black/50 border border-white/20 text-white cursor-pointer"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedCode ? 'Kopyalandı' : 'Kodu Kopyala'}
                        </button>
                        <button
                          onClick={() => {
                            setModal(null);
                            setRoleDrawerOpen(true);
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                        >
                          Rol Seçmeye Geç
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-400 mb-1">Sunucu Adı</label>
                      <input
                        type="text"
                        maxLength={40}
                        value={createName}
                        onChange={(e) => setCreateName(e.target.value)}
                        className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Sunucu Türü</label>
                      <select
                        value={createKind}
                        onChange={(e) => setCreateKind(e.target.value as ServerKind)}
                        className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                      >
                        <option value="private">Private Server (Sadece Davet Kodu ile)</option>
                        <option value="roleplay">Roleplay Server (Sunucu Listesinde Görünür)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Şifre (İsteğe Bağlı)</label>
                      <input
                        type="password"
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        placeholder="Şifresiz bırakmak için boş bırak"
                        className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Başlangıç RP Durumu</label>
                      <select
                        value={createRpPhase}
                        onChange={(e) => setCreateRpPhase(e.target.value as RpPhase)}
                        className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                      >
                        <option value="safe">Güvenli / Test RP</option>
                        <option value="yellow">Sarı Alarm</option>
                        <option value="red">Kırmızı Alarm (İhlal)</option>
                        <option value="breach_off">Tam Roleplay (İhlal Kapalı)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">
                        Bot Sayısı: <span className="text-white font-mono-tabular">{createBotCount}</span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={36}
                        step={2}
                        value={createBotCount}
                        onChange={(e) => setCreateBotCount(Number(e.target.value))}
                        className="w-full accent-red-600"
                      />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Bot Zorluğu</label>
                      <select
                        value={createBotDiff}
                        onChange={(e) => setCreateBotDiff(e.target.value as BotDifficulty)}
                        className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                      >
                        <option value="easy">Kolay</option>
                        <option value="normal">Normal</option>
                        <option value="hard">Zor</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">
                        Maks. Oyuncu: <span className="text-white font-mono-tabular">{createMaxPlayers}</span>
                      </label>
                      <input
                        type="range"
                        min={4}
                        max={32}
                        step={2}
                        value={createMaxPlayers}
                        onChange={(e) => setCreateMaxPlayers(Number(e.target.value))}
                        className="w-full accent-sky-500"
                      />
                    </div>
                    <div className="flex items-center gap-4 pt-4">
                      <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={createAutoBreach}
                          onChange={(e) => setCreateAutoBreach(e.target.checked)}
                          className="accent-red-600"
                        />
                        Otomatik İhlal / Gaz
                      </label>
                      <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={createFriendlyFire}
                          onChange={(e) => setCreateFriendlyFire(e.target.checked)}
                          className="accent-red-600"
                        />
                        Dost Ateşi
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-zinc-400 mb-1">Kısa Açıklama / RP Kuralları</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={createDesc}
                      onChange={(e) => setCreateDesc(e.target.value)}
                      className="w-full bg-black/60 border border-white/15 px-3 py-2 text-white"
                    />
                  </div>

                  <button
                    onClick={handleCreateServer}
                    disabled={creatingRoom}
                    className="w-full py-3 bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white font-display text-sm font-bold tracking-wide cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Shield className="w-4 h-4" />
                    {creatingRoom ? 'SUNUCU KURULUYOR...' : 'SUNUCUYU OLUŞTUR VE YÖNETİCİ OL'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Standard Info Modals */}
      {modal && modal !== 'servers' && (
        <div
          className="fixed inset-0 z-30 bg-black/80 grid place-items-center p-4"
          onClick={() => setModal(null)}
        >
          <div
            className={`w-full ${modal === 'shop' ? 'max-w-3xl' : 'max-w-lg'} bg-[#101217] border border-red-800/70 p-6 shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <h3 className="font-display text-xl font-bold text-red-400">
                {modal === 'guide' && 'OYUN REHBERİ VE KONTROLLER'}
                {modal === 'maps' && 'TESİS HARİTA BÖLGELERİ'}
                {modal === 'settings' && 'OYUN AYARLARI VE PERFORMANS'}
                {modal === 'about' && 'LAST SECURITY HAKKINDA'}
                {modal === 'shop' && 'MAĞAZA, SEVİYE & KİLİT SİSTEMİ'}
              </h3>
              <button
                onClick={() => setModal(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modal === 'shop' && (
              <div className="space-y-3 max-h-[65vh] flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-black/55 border border-amber-500/35 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-amber-600 text-white font-display font-bold">
                      LV.{progression.level}
                    </span>
                    <span className="text-amber-100 font-semibold">{getRankTitle(progression.level)}</span>
                    <span className="text-zinc-400 font-mono-tabular">
                      ({progression.xp}/{xpRequiredForLevel(progression.level)} XP)
                    </span>
                  </div>
                  <span className="font-mono-tabular font-bold text-emerald-300 text-sm">
                    {formatCredits(progression.credits)}
                  </span>
                </div>

                {shopNotice && (
                  <div
                    className={`px-3 py-1.5 border text-xs font-semibold ${
                      shopNotice.ok
                        ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
                        : 'bg-red-950/70 border-red-500/60 text-red-200'
                    }`}
                  >
                    {shopNotice.text}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['roles', `Karakterler (${progression.unlockedRoles.length}/${Object.keys(ROLES).length})`],
                      ['weapons', `Silahlar (${progression.unlockedWeapons.length}/${Object.keys(WEAPONS).length})`],
                      ['cosmetics', 'Kozmetik & Eklenti'],
                      ['rp', `RP Eşyaları (${progression.unlockedRpItems.length}/${RP_ITEM_LIST.length})`],
                      ['profile', 'Profil'],
                    ] as [ShopTab, string][]
                  ).map(([tabId, label]) => (
                    <button
                      key={tabId}
                      onClick={() => setShopTab(tabId)}
                      className={`px-2.5 py-1.5 border text-xs font-bold cursor-pointer ${
                        shopTab === tabId
                          ? 'bg-amber-700 border-amber-400 text-white'
                          : 'bg-white/5 border-white/12 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="overflow-y-auto pr-1 space-y-2.5 flex-1">
                  {shopTab === 'roles' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(Object.keys(ROLES) as RoleId[])
                        .sort((a, b) => getUnlockReq('role', a).level - getUnlockReq('role', b).level)
                        .map((id) => {
                          const r = ROLES[id];
                          const unlocked = isUnlocked(progression, 'role', id);
                          const req = getUnlockReq('role', id);
                          const buyState = canPurchase(progression, 'role', id);
                          return (
                            <div
                              key={id}
                              className={`p-2.5 border flex items-center justify-between gap-2 text-xs ${
                                unlocked ? 'bg-white/[0.04] border-white/12' : 'bg-black/45 border-zinc-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-white truncate">{r.n}</div>
                                <div className="text-[10px] text-zinc-400 truncate">
                                  {r.hp} HP · {r.teamLabel}
                                </div>
                              </div>
                              {unlocked ? (
                                <button
                                  onClick={() => {
                                    setModal(null);
                                    launchRole(id);
                                  }}
                                  className="px-2.5 py-1 bg-sky-700/80 hover:bg-sky-600 text-white text-[10px] font-bold cursor-pointer shrink-0"
                                >
                                  Oyna
                                </button>
                              ) : (
                                <button
                                  disabled={!buyState.ok}
                                  onClick={() => {
                                    const res = onPurchaseUnlock('role', id);
                                    notifyShop(res.ok, res.ok ? `✅ ${r.n} satın alındı!` : res.message);
                                  }}
                                  className={`px-2.5 py-1 border text-[10px] font-bold font-mono-tabular shrink-0 ${
                                    buyState.ok
                                      ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white cursor-pointer'
                                      : 'bg-zinc-900 border-white/10 text-zinc-500 cursor-not-allowed'
                                  }`}
                                >
                                  LV.{req.level} · {formatCredits(req.price)}
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {shopTab === 'weapons' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(Object.keys(WEAPONS) as WeaponId[])
                        .sort((a, b) => getUnlockReq('weapon', a).level - getUnlockReq('weapon', b).level)
                        .map((id) => {
                          const w = WEAPONS[id];
                          const unlocked = isUnlocked(progression, 'weapon', id);
                          const req = getUnlockReq('weapon', id);
                          const buyState = canPurchase(progression, 'weapon', id);
                          return (
                            <div
                              key={id}
                              className={`p-2.5 border flex items-center justify-between gap-2 text-xs ${
                                unlocked ? 'bg-white/[0.04] border-white/12' : 'bg-black/45 border-zinc-800'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-white truncate">{w.n}</div>
                                <div className="text-[10px] text-zinc-400 truncate">
                                  {w.category} · Hasar {w.pel ? `${w.dmg}×${w.pel}` : w.dmg}
                                </div>
                              </div>
                              {unlocked ? (
                                <span className="px-2 py-0.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold shrink-0">
                                  Açık
                                </span>
                              ) : (
                                <button
                                  disabled={!buyState.ok}
                                  onClick={() => {
                                    const res = onPurchaseUnlock('weapon', id);
                                    notifyShop(res.ok, res.ok ? `✅ ${w.n} satın alındı!` : res.message);
                                  }}
                                  className={`px-2.5 py-1 border text-[10px] font-bold font-mono-tabular shrink-0 ${
                                    buyState.ok
                                      ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white cursor-pointer'
                                      : 'bg-zinc-900 border-white/10 text-zinc-500 cursor-not-allowed'
                                  }`}
                                >
                                  LV.{req.level} · {formatCredits(req.price)}
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}

                  {shopTab === 'rp' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {RP_ITEM_LIST.map((it) => {
                        const unlocked = isUnlocked(progression, 'rp', it.id);
                        const req = getUnlockReq('rp', it.id);
                        const buyState = canPurchase(progression, 'rp', it.id);
                        return (
                          <div
                            key={it.id}
                            className={`p-2.5 border flex items-center justify-between gap-2 text-xs ${
                              unlocked ? 'bg-white/[0.04] border-white/12' : 'bg-black/45 border-zinc-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">
                                {it.icon} {it.label}
                              </div>
                              <div className="text-[10px] text-zinc-400 truncate">{it.useHint}</div>
                            </div>
                            {unlocked ? (
                              <span className="px-2 py-0.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold shrink-0">
                                Açık
                              </span>
                            ) : (
                              <button
                                disabled={!buyState.ok}
                                onClick={() => {
                                  const res = onPurchaseUnlock('rp', it.id);
                                  notifyShop(res.ok, res.ok ? `✅ ${it.label} açıldı!` : res.message);
                                }}
                                className={`px-2.5 py-1 border text-[10px] font-bold font-mono-tabular shrink-0 ${
                                  buyState.ok
                                    ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white cursor-pointer'
                                    : 'bg-zinc-900 border-white/10 text-zinc-500 cursor-not-allowed'
                                }`}
                              >
                                LV.{req.level} · {formatCredits(req.price)}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {shopTab === 'cosmetics' && (
                    <div className="space-y-3 text-xs">
                      <div>
                        <div className="font-bold text-zinc-200 mb-1.5">Karakter Skinleri</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(Object.keys(CHARACTER_SKINS) as CharacterSkinId[]).map((id) => {
                            const sk = CHARACTER_SKINS[id];
                            const unlocked = isUnlocked(progression, 'skin', id);
                            const active = cosmetics.characterSkin === id;
                            const req = getUnlockReq('skin', id);
                            const buyState = canPurchase(progression, 'skin', id);
                            return (
                              <button
                                key={id}
                                onClick={() => {
                                  if (unlocked) {
                                    onUpdateCosmetics({ ...cosmetics, characterSkin: id });
                                    notifyShop(true, `✨ ${sk.name} kuşanıldı!`);
                                  } else if (buyState.ok) {
                                    const res = onPurchaseUnlock('skin', id);
                                    if (res.ok) {
                                      onUpdateCosmetics({ ...cosmetics, characterSkin: id });
                                      notifyShop(true, `✅ ${sk.name} satın alındı ve kuşanıldı!`);
                                    }
                                  } else {
                                    notifyShop(false, `${sk.name}: Lv.${req.level} · ${formatCredits(req.price)} gerekli.`);
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] cursor-pointer ${
                                  active
                                    ? 'bg-amber-600/35 border-amber-400 text-white font-bold'
                                    : unlocked
                                      ? 'bg-white/5 border-white/12 text-zinc-200 hover:bg-white/10'
                                      : buyState.ok
                                        ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                                        : 'bg-black/50 border-zinc-800 text-zinc-400'
                                }`}
                              >
                                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sk.swatch }} />
                                {sk.name}
                                {!unlocked && <span className="font-mono-tabular text-[9px]">L{req.level}·{req.price}₵</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <div className="font-bold text-zinc-200 mb-1.5">Silah Desenleri</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(Object.keys(WEAPON_PATTERNS) as WeaponPatternId[]).map((id) => {
                            const pat = WEAPON_PATTERNS[id];
                            const unlocked = isUnlocked(progression, 'pattern', id);
                            const active = cosmetics.weaponPattern === id;
                            const req = getUnlockReq('pattern', id);
                            const buyState = canPurchase(progression, 'pattern', id);
                            return (
                              <button
                                key={id}
                                onClick={() => {
                                  if (unlocked) {
                                    onUpdateCosmetics({ ...cosmetics, weaponPattern: id });
                                    notifyShop(true, `✨ ${pat.name} kuşanıldı!`);
                                  } else if (buyState.ok) {
                                    const res = onPurchaseUnlock('pattern', id);
                                    if (res.ok) {
                                      onUpdateCosmetics({ ...cosmetics, weaponPattern: id });
                                      notifyShop(true, `✅ ${pat.name} satın alındı ve kuşanıldı!`);
                                    }
                                  } else {
                                    notifyShop(false, `${pat.name}: Lv.${req.level} · ${formatCredits(req.price)} gerekli.`);
                                  }
                                }}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 border text-[11px] cursor-pointer ${
                                  active
                                    ? 'bg-sky-600/35 border-sky-400 text-white font-bold'
                                    : unlocked
                                      ? 'bg-white/5 border-white/12 text-zinc-200 hover:bg-white/10'
                                      : buyState.ok
                                        ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                                        : 'bg-black/50 border-zinc-800 text-zinc-400'
                                }`}
                              >
                                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pat.swatch }} />
                                {pat.name}
                                {!unlocked && <span className="font-mono-tabular text-[9px]">L{req.level}·{req.price}₵</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(
                          [
                            ['muzzle', 'Namlu Eklentileri', MUZZLE_DECOR_LABELS],
                            ['tactical', 'Lazer & Işık', TACTICAL_DECOR_LABELS],
                            ['optic', 'Nişangâhlar', OPTIC_DECOR_LABELS],
                            ['charm', 'Silah Tılsımları', CHARM_DECOR_LABELS],
                          ] as [UnlockCategory, string, Record<string, string>][]
                        ).map(([cat, title, labels]) => (
                          <div key={cat} className="p-2 bg-black/40 border border-white/10 space-y-1.5">
                            <div className="text-[11px] font-bold text-zinc-300">{title}</div>
                            <div className="flex flex-wrap gap-1">
                              {Object.keys(labels).map((id) => {
                                const unlocked = isUnlocked(progression, cat, id);
                                const req = getUnlockReq(cat, id);
                                const buyState = canPurchase(progression, cat, id);
                                return (
                                  <button
                                    key={id}
                                    onClick={() => {
                                      if (unlocked) {
                                        const nextDecor = { ...cosmetics.weaponDecor };
                                        if (cat === 'muzzle') nextDecor.muzzle = id as WeaponMuzzleDecorId;
                                        if (cat === 'tactical') nextDecor.tactical = id as WeaponTacticalDecorId;
                                        if (cat === 'optic') nextDecor.optic = id as WeaponOpticDecorId;
                                        if (cat === 'charm') nextDecor.charm = id as WeaponCharmDecorId;
                                        onUpdateCosmetics({ ...cosmetics, weaponDecor: nextDecor });
                                        notifyShop(true, `✨ ${labels[id]} kuşanıldı!`);
                                      } else if (buyState.ok) {
                                        const res = onPurchaseUnlock(cat, id);
                                        if (res.ok) notifyShop(true, `✅ ${labels[id]} açıldı!`);
                                      } else {
                                        notifyShop(false, `${labels[id]}: Lv.${req.level} · ${formatCredits(req.price)}`);
                                      }
                                    }}
                                    className={`px-2 py-0.5 border text-[10px] cursor-pointer ${
                                      unlocked
                                        ? 'bg-white/5 border-white/15 text-zinc-200'
                                        : buyState.ok
                                          ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                                          : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                                    }`}
                                  >
                                    {labels[id]}
                                    {!unlocked ? ` (L${req.level}·${req.price}₵)` : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {shopTab === 'profile' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div className="p-3 bg-black/50 border border-white/10">
                          <div className="text-[10px] text-zinc-400">Toplam Leş</div>
                          <div className="font-mono-tabular text-lg font-bold text-red-400">{progression.totalKills}</div>
                        </div>
                        <div className="p-3 bg-black/50 border border-white/10">
                          <div className="text-[10px] text-zinc-400">Tur Zaferi</div>
                          <div className="font-mono-tabular text-lg font-bold text-amber-300">{progression.totalWins}</div>
                        </div>
                        <div className="p-3 bg-black/50 border border-white/10">
                          <div className="text-[10px] text-zinc-400">Kaçış Sayısı</div>
                          <div className="font-mono-tabular text-lg font-bold text-sky-300">{progression.totalEscapes}</div>
                        </div>
                        <div className="p-3 bg-black/50 border border-white/10">
                          <div className="text-[10px] text-zinc-400">Kazanılan Kredi</div>
                          <div className="font-mono-tabular text-lg font-bold text-emerald-300">{formatCredits(progression.totalEarned)}</div>
                        </div>
                      </div>
                      <div className="p-3 bg-black/45 border border-white/10 text-zinc-300 leading-relaxed">
                        <strong className="text-white">Kazanım Rehberi:</strong> Düşman etkisizleştirme (+45 XP · +90 ₵), Kafa Vuruşu bonusu (+25 XP · +45 ₵), SCP İmha (+90 XP · +180 ₵), Duvar/Havalandırma İhlali (+35 XP · +70 ₵), Roleplay (+12 XP · +20 ₵), Hayatta Kalma (+20 XP · +40 ₵), Kaçış (+180 XP · +450 ₵), Tur Zaferi (+120 XP · +300 ₵). Her seviye atlayışında ekstra kredi bonusu verilir!
                      </div>
                      <button
                        onClick={() => {
                          onResetProgression();
                          notifyShop(true, 'İlerleme ve kilitler sıfırlandı.');
                        }}
                        className="px-3 py-1.5 bg-rose-950/70 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-xs font-bold cursor-pointer"
                      >
                        İlerlemeyi Sıfırla (Lv.1 · 500 ₵)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {modal === 'guide' && (
              <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
                <p>
                  <strong className="text-white">Hareket &amp; Taktik Aydınlatma:</strong> WASD ile yürü, Shift ile koş, C ile eğil (daha isabetli atış ve düşük geri tepme), Q ile silah/kask fenerini aç/kapat, K ile taktik lazeri aç/kapat, Y ile silahını incele.
                </p>
                <p>
                  <strong className="text-white">Çatışma &amp; Ekipman:</strong> Sol Tık ateş/saldırı (kafa vuruşları 1.6x hasar verir), Sağ Tık nişan/dürbün, 1-2 veya Fare Tekerleği ile silah değiştir, 3/H İlk Yardım Kiti, 4 Adrenalin, R şarjör, G el bombası.
                </p>
                <p>
                  <strong className="text-white">Havalandırma, C4 &amp; SCP-914:</strong> Sadece <strong className="text-cyan-300">Kaos İsyanı ve Sınıf-D</strong> havalandırma menfezlerini kırabilir; zayıf duvarlar ise Kaos C4’ü veya el bombasıyla patlatılabilir. E tuşuyla Nükleer Reaktördeki Savaş Başlığını veya SCP Depolarındaki <strong className="text-emerald-300">SCP-914 Makinesini</strong> çalıştır.
                </p>
                <p>
                  <strong className="text-white">Roleplay &amp; Sunucu:</strong> L ile RP Eşyaları ve Kozmetik menüsünü aç (6 ile kullan, 0 ile bırak; tuşlar menüden değiştirilebilir), T veya Enter ile sohbet/telsiz (`/me`, `/do`, `/radyo`, `/anons`), TAB ile skor tablosu, F4 ile Sunucu Sahibi &amp; Bot Yönetim Paneli açılır.
                </p>
              </div>
            )}

            {modal === 'maps' && (
              <div className="space-y-2.5 text-sm text-zinc-300 leading-relaxed">
                <p><strong className="text-white">Kuzey Kanadı (Muhafaza &amp; Helipad):</strong> Açık hava Helikopter Pisti (MTF çıkarma noktası), Gözetleme Odası ve çevresindeki <strong className="text-red-300">SCP-106, SCP-049, SCP-008, SCP-035, SCP-055, SCP-173, SCP-096, SCP-682, SCP-939, SCP-023</strong> özel muhafaza hücreleri.</p>
                <p><strong className="text-white">Merkez Omurga:</strong> Vakıf amblemli dev <strong className="text-white">Ana Lobi</strong>, batıda Araştırma Laboratuvarları ile <strong className="text-emerald-300">SCP Depoları (SCP-914)</strong>, doğuda Yemekhane ve Mutfak.</p>
                <p><strong className="text-white">Güney Kanadı:</strong> Nükleer Reaktör (Alfa Savaş Başlığı Paneli), Medbay (Sağlık Merkezi), Personel Dinlenme &amp; Sınıf-D Bölümü, Ana Giriş, Yönetim Ofisleri, Kayıt/Arşiv ve Teknik Servis.</p>
                <p><strong className="text-cyan-300">Acil Kaçış, Yeraltı Sığınağı &amp; Havalandırma:</strong> Güneybatıda Acil Kaçış Tünelleri; güneydoğuda Kaos İsyanı’nın Yeraltı Sığınağı, duvarları bypass eden 4 ana <strong className="text-cyan-300">Havalandırma Hattı</strong> ve patlatılabilir C4 geçişleri.</p>
              </div>
            )}

            {modal === 'settings' && (
              <div className="space-y-4 text-sm text-zinc-200">
                <div>
                  <span className="block mb-1.5">Grafik Kalitesi (Bloom · Gölgeler · FXAA)</span>
                  <div className="grid grid-cols-4 gap-2">
                    {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                      <button
                        key={g}
                        onClick={() => onUpdateSettings({ graphics: g })}
                        className={`py-2 px-2 text-xs font-bold border cursor-pointer ${
                          settings.graphics === g
                            ? 'bg-red-700 border-red-400 text-white'
                            : 'bg-white/5 border-white/15 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {GRAPHICS_LABELS[g]}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Fare Hassasiyeti</span>
                    <span className="font-mono-tabular text-zinc-400">
                      {Math.round(settings.sensitivity * 10000)}
                    </span>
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
                    <span>Ana Ses Seviyesi</span>
                    <span className="font-mono-tabular text-zinc-400">
                      {Math.round(settings.volume * 100)}%
                    </span>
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
                    <span className="font-mono-tabular text-zinc-400">{settings.fov}°</span>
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
            )}

            {modal === 'about' && (
              <div className="space-y-4 text-sm text-zinc-300 leading-relaxed">
                <p>
                  <strong className="text-white">LAST SECURITY</strong>, Site-19 yeraltı tesisinde geçen çok taraflı bir 3B hayatta kalma, taktiksel çatışma ve Roleplay oyunudur.
                </p>
                <p>
                  Geliştirilmiş 25 düğümlü koridor navigasyonuna sahip akıllı bot sistemi, davet kodlu Private sunucular, RP fazı kontrollü Roleplay sunucuları, {Object.keys(WEAPONS).length} PBR silah modeli ve sıfır-kasma GPU optimizasyonu ile güncellenmiştir.
                </p>
                <div className="pt-3 border-t border-zinc-800 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Oyunun Dosyalarını İndir (.zip)
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <a
                      href="./api/download-files.zip"
                      download="last-security-site19.zip"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold tracking-wide transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Kaynak Dosyaları İndir (.zip)
                    </a>
                    <a
                      href="./api/download-github-pages.zip"
                      download="last-security-github-pages.zip"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 text-xs font-bold tracking-wide transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Derlenmiş Web Sürümünü İndir (.zip)
                    </a>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={() => setModal(null)}
              className="mt-5 px-5 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-bold tracking-wide cursor-pointer"
            >
              KAPAT
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
