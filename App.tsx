import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud, UiOverlay } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { ModelShowcase } from './components/ModelShowcase';
import { DEFAULT_BOT_CONFIG } from './game/bots';
import {
  loadCosmetics,
  saveCosmetics,
  type PlayerCosmetics,
} from './game/cosmetics';
import { RoleId } from './game/data';
import {
  GameSettings,
  HudSnapshot,
  LastSecurityEngine,
  StartGameOptions,
} from './game/engine';
import { loadRpKeybinds } from './game/rpItems';
import {
  loadProgression,
  purchaseUnlock,
  resetProgression,
  sanitizeCosmeticsForProgression,
  type PlayerProgression,
  type UnlockCategory,
} from './game/progression';

type ViewMode = 'menu' | 'play' | 'showcase';

const INITIAL_HUD: HudSnapshot = {
  state: 'menu',
  paused: false,
  roundTime: 0,
  hp: 100,
  maxHp: 100,
  armor: 0,
  maxArmor: 75,
  stamina: 100,
  roleId: 'mtf',
  roleName: '',
  roleGoal: '',
  team: 'F',
  cardLevel: 0,
  weaponId: null,
  weaponName: '',
  weapons: [],
  activeSlot: 0,
  mag: 0,
  magMax: 0,
  reserve: 0,
  reloading: false,
  reloadProgress: 0,
  nades: 0,
  medkits: 0,
  adrenaline: 0,
  adrenTimer: 0,
  scpBuffActive: false,
  crouching: false,
  flashlightOn: false,
  laserOn: true,
  hasLaser: false,
  laserColorHex: null,
  hasTacLight: false,
  kills: 0,
  streak: 0,
  aliveCount: 0,
  warheadTimer: 0,
  detonated: false,
  deconActive: false,
  nextWaveTimer: 0,
  abilityCooldown: 0,
  abilityLabel: '',
  nearPanel: false,
  nearScp914: false,
  scp914Busy: 0,
  nearBreachLabel: null,
  breachedIds: [],
  isDead: false,
  spectatingName: null,
  zoomed: false,
  sniperScope: false,
  hitmarker: false,
  headshotHit: false,
  crosshairSpread: 6,
  crosshairOffsetX: 0,
  crosshairOffsetY: 0,
  damageFlash: 0,
  damageDirDeg: null,
  zoneLabel: 'Site-19',
  objectiveLabel: null,
  objectiveDistM: null,
  radarBoost: 0,
  playerX: 0,
  playerY: 0,
  playerYaw: 0,
  toasts: [],
  feed: [],
  minimapEntities: [],
  roundResultTitle: null,
  roomInfo: null,
  isHost: true,
  rpPhase: 'red',
  autoBreach: true,
  doorsOverride: 'auto',
  godMode: false,
  botCount: DEFAULT_BOT_CONFIG.count,
  botDifficulty: DEFAULT_BOT_CONFIG.difficulty,
  chat: [],
  scoreboard: [],
  announcement: null,
  opticShieldTimer: 0,
  activeEmote: null,
  emotionState: 'calm',
  thirdPerson: false,
  activeRpItem: null,
  rpItemCooldown: 0,
  rpGeigerDistM: null,
  rpEmfLevel: 0,
  rpPhotoCount: 0,
  rpDocument: null,
  rpKeybinds: loadRpKeybinds(),
  cameraFlash: 0,
  progression: loadProgression(),
  levelUpBanner: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<LastSecurityEngine | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('menu');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [isPC, setIsPC] = useState(true);
  const [uiOverlay, setUiOverlay] = useState<UiOverlay>('none');
  const [roundResultTitle, setRoundResultTitle] = useState<string | null>(null);
  const [settings, setSettings] = useState<GameSettings>({
    sensitivity: 0.0022,
    fov: 75,
    volume: 0.8,
    graphics: 'high',
  });
  const [cosmetics, setCosmetics] = useState<PlayerCosmetics>(() => loadCosmetics());
  const [progression, setProgression] = useState<PlayerProgression>(() => loadProgression());

  const handleSetUiOverlay = useCallback((next: UiOverlay) => {
    setUiOverlay((prev) => {
      const target = prev === next && next !== 'none' ? 'none' : next;
      const engine = engineRef.current;
      if (engine) {
        if (target === 'chat' || target === 'admin' || target === 'emotes' || target === 'rp_items') {
          engine.setInputBlocked(true);
          engine.exitLock();
        } else {
          engine.setInputBlocked(false);
          if (target === 'none' && engine.isPC) {
            engine.requestLock();
          }
        }
      }
      return target;
    });
  }, []);

  const closeUiOverlay = useCallback(() => {
    setUiOverlay('none');
    const engine = engineRef.current;
    if (engine) {
      engine.setInputBlocked(false);
      if (engine.isPC) {
        engine.requestLock();
      }
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new LastSecurityEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onPauseChange: (paused) => {
        setHud((prev) => ({ ...prev, paused }));
      },
      onRoundEnd: (title) => {
        setRoundResultTitle(title);
        setUiOverlay('none');
        setViewMode('menu');
      },
      onUiShortcut: (action) => {
        if (action === 'scoreboard') {
          setUiOverlay((prev) => (prev === 'scoreboard' ? 'none' : 'scoreboard'));
        } else if (action === 'chat') {
          handleSetUiOverlay('chat');
        } else if (action === 'admin') {
          handleSetUiOverlay('admin');
        } else if (action === 'emotes') {
          handleSetUiOverlay('emotes');
        } else if (action === 'rp_items') {
          handleSetUiOverlay('rp_items');
        }
      },
      onProgressionChange: (nextProg) => {
        setProgression(nextProg);
      },
    });

    engineRef.current = engine;
    engine.setRenderingSuspended(true);
    setIsPC(engine.isPC);
    setSettings({ ...engine.settings });

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleSetUiOverlay]);

  useEffect(() => {
    engineRef.current?.setRenderingSuspended(viewMode !== 'play');
  }, [viewMode]);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleUpdateCosmetics = useCallback(
    (next: PlayerCosmetics) => {
      const safe = sanitizeCosmeticsForProgression(next, progression);
      setCosmetics(safe);
      saveCosmetics(safe);
      engineRef.current?.setPlayerCosmetics(safe);
    },
    [progression]
  );

  const handlePurchaseUnlock = useCallback(
    (category: UnlockCategory, id: string) => {
      const res = purchaseUnlock(progression, category, id);
      if (res.ok) {
        setProgression(res.progression);
        engineRef.current?.setProgression(res.progression);
      }
      return res;
    },
    [progression]
  );

  const handleResetProgression = useCallback(() => {
    const fresh = resetProgression();
    setProgression(fresh);
    const safeCos = sanitizeCosmeticsForProgression(cosmetics, fresh);
    setCosmetics(safeCos);
    saveCosmetics(safeCos);
    engineRef.current?.setProgression(fresh);
    engineRef.current?.setPlayerCosmetics(safeCos);
  }, [cosmetics]);

  const handleStartRole = useCallback(
    (roleId: RoleId | 'rand', options?: StartGameOptions) => {
      setRoundResultTitle(null);
      setUiOverlay('none');
      setViewMode('play');
      const safeCos = sanitizeCosmeticsForProgression(options?.cosmetics ?? cosmetics, progression);
      engineRef.current?.startGame(roleId, {
        ...options,
        cosmetics: safeCos,
      });
    },
    [cosmetics, progression]
  );

  const handleReturnMenu = useCallback(() => {
    setUiOverlay('none');
    engineRef.current?.returnToMenu();
    setViewMode('menu');
  }, []);

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#08090b]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Persistent Game WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${viewMode === 'play' ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {viewMode === 'menu' && (
        <div className="absolute inset-0 z-20">
          <MainMenu
            roundResultTitle={roundResultTitle}
            settings={settings}
            cosmetics={cosmetics}
            progression={progression}
            onUpdateSettings={handleUpdateSettings}
            onUpdateCosmetics={handleUpdateCosmetics}
            onPurchaseUnlock={handlePurchaseUnlock}
            onResetProgression={handleResetProgression}
            onStartRole={handleStartRole}
            onOpenShowcase={() => setViewMode('showcase')}
          />
        </div>
      )}

      {viewMode === 'play' && (
        <GameHud
          hud={hud}
          isPC={isPC}
          settings={settings}
          uiOverlay={uiOverlay}
          engineRef={engineRef}
          onUpdateSettings={handleUpdateSettings}
          onOpenOverlay={handleSetUiOverlay}
          onCloseOverlay={closeUiOverlay}
          onResume={() => {
            setUiOverlay('none');
            engineRef.current?.resumeGame();
          }}
          onReturnMenu={handleReturnMenu}
        />
      )}

      {viewMode === 'showcase' && (
        <div className="absolute inset-0 z-30">
          <ModelShowcase
            cosmetics={cosmetics}
            onUpdateCosmetics={handleUpdateCosmetics}
            onBack={() => setViewMode('menu')}
            onPlayRole={(rId) => handleStartRole(rId)}
          />
        </div>
      )}
    </div>
  );
}
