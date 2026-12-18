import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import {
  animateViewmodelWeaponParts,
  CharacterAnimState,
  computeViewmodelHandsPose,
  computeViewmodelPose,
  createCharacterAnimState,
  createViewmodelAnimState,
  stepViewmodelDynamics,
  triggerViewmodelEmote,
  triggerViewmodelEquip,
  triggerViewmodelInspect,
  triggerViewmodelRecoil,
  updateCharacterRigAnimation,
  ViewmodelAnimState,
} from './animations';
import { soundEngine, SoundType } from './audio';
import { EMOTES, type EmoteId, type EmotionState } from './emotions';
import {
  BotDifficulty,
  BotPresetConfig,
  DEFAULT_BOT_CONFIG,
  getDifficultyMultipliers,
  nearestNavNode,
  nextWaypointToward,
  pickBotGoalNode,
  pickBotName,
  pickBotRoster,
} from './bots';
import {
  EXIT_POS,
  FACILITY_ROOMS,
  MAP_HEIGHT,
  MAP_WIDTH,
  PANEL_POS,
  ROLES,
  ROLE_DEFAULT_WEAPON,
  RoleId,
  SCP914_POS,
  SPOTS,
  SpotId,
  TEAM_COLORS,
  TIMED_EVENTS,
  TeamId,
  VENT_SHAFT_RECTS,
  WEAPONS,
  WORLD_SCALE as SC,
  WeaponId,
  ZONES,
  ZoneId,
} from './data';
import {
  createConfiguredRenderer,
  detectSoftwareGl,
  getLightBeamTexture,
  getSoftParticleTexture,
  pbrMat,
  setMaxAnisotropy,
  setupStudioEnvironment,
} from './materials';
import {
  CharacterParts,
  buildCharacterModel,
  buildFirstPersonLimbs,
} from './models/characters';
import { buildWeaponModel } from './models/weapons';
import { buildDroppedFlareProp, buildRpItemModel } from './models/rpItems';
import {
  formatKeyLabel,
  loadRpKeybinds,
  RESEARCH_NOTES,
  RP_ITEMS,
  RP_ITEM_LIST,
  saveRpKeybinds,
  SCP_BRIEF_LOGS,
  type RpDocumentCard,
  type RpItemId,
  type RpKeybinds,
} from './rpItems';
import {
  DEFAULT_COSMETICS,
  getLaserColorHex,
  hasWeaponTacLight,
  type CharacterSkinId,
  type PlayerCosmetics,
  type WeaponPatternId,
} from './cosmetics';
import {
  applyProgressionReward,
  formatCredits,
  getUnlockReq,
  isUnlocked,
  loadProgression,
  purchaseUnlock,
  sanitizeCosmeticsForProgression,
  setOwnerLevel,
  unlockAllItems,
  type PlayerProgression,
  type UnlockCategory,
} from './progression';
import { GameNetworkClient, JoinedRoomInfo } from './network';
import type {
  AdminAction,
  ChatMessage,
  RemoteBotState,
  RemotePlayerState,
  RpPhase,
} from './serverTypes';
import { BreachableSpot, DoorObject, WallRect, buildFacilityWorld } from './world';

export interface FeedItem {
  id: number;
  text: string;
  at: number;
}

export interface MinimapEntity {
  x: number;
  y: number;
  team: TeamId;
  isPlayer: boolean;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  roleName: string;
  team: TeamId;
  kills: number;
  alive: boolean;
  isBot: boolean;
  isHost: boolean;
  isSelf: boolean;
}

export interface HudSnapshot {
  state: 'menu' | 'play' | 'over';
  paused: boolean;
  roundTime: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  roleId: RoleId;
  roleName: string;
  roleGoal: string;
  team: TeamId;
  cardLevel: number;
  weaponId: WeaponId | null;
  weaponName: string;
  weapons: WeaponId[];
  activeSlot: number;
  mag: number;
  magMax: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  nades: number;
  medkits: number;
  adrenaline: number;
  adrenTimer: number;
  scpBuffActive: boolean;
  crouching: boolean;
  flashlightOn: boolean;
  laserOn: boolean;
  hasLaser: boolean;
  laserColorHex: number | null;
  hasTacLight: boolean;
  kills: number;
  streak: number;
  aliveCount: number;
  warheadTimer: number;
  detonated: boolean;
  deconActive: boolean;
  nextWaveTimer: number;
  abilityCooldown: number;
  abilityLabel: string;
  nearPanel: boolean;
  nearScp914: boolean;
  nearBreachLabel: string | null;
  breachedIds: string[];
  scp914Busy: number;
  isDead: boolean;
  spectatingName: string | null;
  zoomed: boolean;
  sniperScope: boolean;
  hitmarker: boolean;
  headshotHit: boolean;
  crosshairSpread: number;
  crosshairOffsetX: number;
  crosshairOffsetY: number;
  damageFlash: number;
  damageDirDeg: number | null;
  zoneLabel: string;
  objectiveLabel: string | null;
  objectiveDistM: number | null;
  radarBoost: number;
  playerX: number;
  playerY: number;
  playerYaw: number;
  toasts: string[];
  feed: FeedItem[];
  minimapEntities: MinimapEntity[];
  roundResultTitle: string | null;
  // Server / Bot / RP extensions
  roomInfo: JoinedRoomInfo | null;
  isHost: boolean;
  rpPhase: RpPhase;
  autoBreach: boolean;
  doorsOverride: 'auto' | 'open' | 'locked';
  godMode: boolean;
  botCount: number;
  botDifficulty: BotDifficulty;
  chat: ChatMessage[];
  scoreboard: ScoreboardEntry[];
  announcement: string | null;
  opticShieldTimer: number;
  activeEmote: EmoteId | null;
  emotionState: EmotionState;
  thirdPerson: boolean;
  activeRpItem: RpItemId | null;
  rpItemCooldown: number;
  rpGeigerDistM: number | null;
  rpEmfLevel: number;
  rpPhotoCount: number;
  rpDocument: RpDocumentCard | null;
  rpKeybinds: RpKeybinds;
  cameraFlash: number;
  progression: PlayerProgression;
  levelUpBanner: { level: number; bonus: number } | null;
}

export interface StartGameOptions {
  playerName?: string;
  botConfig?: BotPresetConfig;
  rpPhase?: RpPhase;
  autoBreach?: boolean;
  cosmetics?: PlayerCosmetics;
  serverJoin?: {
    serverId?: string;
    code?: string;
    password?: string;
    hostToken?: string;
  };
}

interface GameEntity {
  id: number;
  name: string;
  isBot: boolean;
  k: RoleId;
  team: TeamId;
  x: number;
  y: number;
  r: number;
  hp: number;
  mhp: number;
  armor: number;
  maxArmor: number;
  sp: number;
  card: number;
  rng: number;
  dmg: number;
  acd: number;
  melee: boolean;
  noclip: boolean;
  cd: number;
  buff: number;
  dash: number;
  ab: number;
  ldx: number;
  ldy: number;
  mx: number;
  my: number;
  wt: number;
  tx: number;
  ty: number;
  goalNodeId: string;
  aiCd: number;
  cachedTargetId: number | null;
  aggroId: number | null;
  lastSeenX: number;
  lastSeenY: number;
  lastSeenTimer: number;
  heardX: number;
  heardY: number;
  heardTimer: number;
  stuckTimer: number;
  stuckX: number;
  stuckY: number;
  steerBias: number;
  scpAlert: number;
  escapedWard?: boolean;
  huntTargetId?: number | null;
  dead: boolean;
  rt: number;
  dtAnim: number;
  dk: number;
  kx: number;
  ky: number;
  px: number;
  py: number;
  ph: number;
  at: number;
  kick: number;
  mz: number;
  rl: number;
  w: WeaponId | null;
  weapons: WeaponId[];
  weaponMags: Partial<Record<WeaponId, number>>;
  weaponRes: Partial<Record<WeaponId, number>>;
  activeSlot: number;
  mag: number;
  res: number;
  nd: number;
  ncd: number;
  medkits: number;
  adrenaline: number;
  adrenTimer: number;
  opticShieldTimer: number;
  emote: EmoteId | null;
  emoteTimer: number;
  crouch: boolean;
  stam: number;
  bob: number;
  spr: boolean;
  p: boolean;
  nt: number;
  gone: boolean;
  mesh?: THREE.Group;
  parts?: CharacterParts;
  pool?: THREE.Mesh;
  animState: CharacterAnimState;
}

interface RemotePlayerVisual {
  state: RemotePlayerState;
  mesh: THREE.Group;
  parts: CharacterParts;
  label: THREE.Sprite;
  px: number;
  py: number;
  ph: number;
  at: number;
  roleId: RoleId;
  weaponId: WeaponId | null;
  skin?: CharacterSkinId;
  weaponPattern?: WeaponPatternId;
  weaponDecorKey?: string;
  animState: CharacterAnimState;
}

interface RemoteBotVisual {
  id: number;
  roleId: RoleId;
  weaponId: WeaponId | null;
  x: number;
  y: number;
  tx: number;
  ty: number;
  ldx: number;
  ldy: number;
  hp: number;
  mhp: number;
  dead: boolean;
  at: number;
  px: number;
  py: number;
  ph: number;
  name: string;
  mesh: THREE.Group;
  parts: CharacterParts;
  animState: CharacterAnimState;
}

interface PickupItem {
  t: 'card' | 'med' | 'ammo' | 'nade' | 'armor';
  x: number;
  y: number;
  lvl: number;
  mesh: THREE.Group;
}

interface TracerItem {
  mesh: THREE.Mesh;
  t: number;
  maxT: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  l: number;
}

interface NadeItem {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
  l: number;
}

interface BoomItem {
  mesh: THREE.Mesh;
  l: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface GameSettings {
  sensitivity: number;
  fov: number;
  volume: number;
  graphics: GraphicsQuality;
}

const TacticalPostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignette: { value: 0.34 },
    uChromatic: { value: 0.0008 },
    uDamage: { value: 0 },
    uAdren: { value: 0 },
    uContrast: { value: 1.07 },
    uSaturation: { value: 1.09 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uChromatic;
    uniform float uDamage;
    uniform float uAdren;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 caOffset = centered * uChromatic * (0.6 + dist * 2.2 + uDamage * 4.0);

      float r = texture2D(tDiffuse, clamp(vUv + caOffset, 0.0, 1.0)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv - caOffset, 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b);

      // Filmic contrast + subtle saturation boost
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;

      // Subtle cool shadow / warm highlight split tone
      col += mix(vec3(-0.008, 0.002, 0.012), vec3(0.012, 0.006, -0.006), smoothstep(0.15, 0.85, lum));

      // Vignette + combat damage/adrenaline edge tint
      float vig = smoothstep(0.32, 0.92, dist);
      col *= 1.0 - vig * uVignette;
      col = mix(col, vec3(0.85, 0.08, 0.08), vig * uDamage * 0.42);
      col = mix(col, col + vec3(0.0, 0.14, 0.22), vig * uAdren * 0.28);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _spreadDir = new THREE.Vector3();
const _hitPos = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _botMuzzle = new THREE.Vector3();
const _botTarget = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _decalUp = new THREE.Vector3(0, 0, 1);
const _laserOrigin = new THREE.Vector3();
const _laserDir = new THREE.Vector3();
const _laserHitPos = new THREE.Vector3();
const _laserHitNormal = new THREE.Vector3();

function grpOf(team: TeamId): 'F' | 'C' | 'S' {
  if (team === 'F') return 'F';
  if (team === 'S') return 'S';
  return 'C';
}

function makeNameTagSprite(name: string, colorHex: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.fillRect(6, 6, 244, 36);
  ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, 244, 36);
  ctx.font = 'bold 20px "Chakra Petch", system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 20), 128, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  spr.scale.set(1.75, 0.34, 1);
  spr.position.set(0, 2.25, 0);
  return spr;
}

export class LastSecurityEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private envTex: THREE.Texture;
  private isSoftwareGl: boolean;
  private composer: EffectComposer | null = null;
  private vmPass: RenderPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private tacticalPass: ShaderPass | null = null;
  private fxaaPass: ShaderPass | null = null;

  // Shared geometry / material pools (eliminates per-shot lag)
  private particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  private particleMats = new Map<number, THREE.MeshStandardMaterial>();
  private tracerGeo = new THREE.CylinderGeometry(0.02, 0.032, 1, 6, 1, true);
  private tracerMat = new THREE.MeshBasicMaterial({
    color: 0xffeb85,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private plasmaTracerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private decalGeo = new THREE.PlaneGeometry(0.22, 0.22);
  private decalMat!: THREE.MeshBasicMaterial;
  private plasmaDecalMat!: THREE.MeshBasicMaterial;
  private decals: THREE.Mesh[] = [];
  private poolGeo = new THREE.CircleGeometry(1, 12);

  private walls: WallRect[] = [];
  private doors: DoorObject[] = [];
  private breachables: BreachableSpot[] = [];
  private ventFans: THREE.Group[] = [];
  private dustPoints!: THREE.Points;
  private warheadAlarmLight!: THREE.PointLight;
  private worldMuzzleLight!: THREE.PointLight;
  private rotor!: THREE.Group;
  private tailRotor!: THREE.Group;
  private fireLight!: THREE.PointLight;
  private panelBeacon!: THREE.Mesh;
  private scp914Gear1!: THREE.Mesh;
  private scp914Gear2!: THREE.Mesh;
  private scp914Light!: THREE.Mesh;
  private flashlight!: THREE.SpotLight;
  private weaponSpillLight!: THREE.PointLight;
  private flashlightBeam!: THREE.Mesh;
  private flashlightOn = false;
  private worldLaserBeam!: THREE.Group;
  private worldLaserCoreMat!: THREE.MeshBasicMaterial;
  private worldLaserHaloMat!: THREE.MeshBasicMaterial;
  private worldLaserDot!: THREE.Mesh;
  private worldLaserDotMat!: THREE.MeshBasicMaterial;
  private worldLaserSprite!: THREE.Sprite;
  private worldLaserSpriteMat!: THREE.SpriteMaterial;
  private worldLaserLight!: THREE.PointLight;
  private laserOn = true;
  private boomLight: THREE.PointLight;

  // Viewmodel (isolated dual-pass scene so depthTest=true prevents inside-out rendering)
  private vmScene = new THREE.Scene();
  private vmCamera = new THREE.PerspectiveCamera(75, 1, 0.01, 10);
  private vmRoot = new THREE.Group();
  private vmWeapons: Partial<Record<WeaponId, THREE.Group>> = {};
  private vmHands: THREE.Group | null = null;
  private vmFists: THREE.Group | null = null;
  private vmClaws: THREE.Group | null = null;
  private vmMuzzleLight = new THREE.PointLight(0xffcc66, 0, 6);
  private vmMuzzleFlash!: THREE.Mesh;
  private swayX = 0;
  private swayY = 0;
  private vmAnim: ViewmodelAnimState = createViewmodelAnimState();
  private vmRpRoot = new THREE.Group();
  private vmRpItems: Partial<Record<RpItemId, THREE.Group>> = {};
  private activeRpItem: RpItemId | null = null;
  private rpItemCooldown = 0;
  private rpItemUseTimer = 0;
  private rpGeigerTickTimer = 0;
  private rpGeigerDistM: number | null = null;
  private rpEmfLevel = 0;
  private rpPhotoCount = 0;
  private rpDocument: RpDocumentCard | null = null;
  private rpDocumentTimer = 0;
  private rpKeybinds: RpKeybinds = loadRpKeybinds();
  private progression: PlayerProgression = loadProgression();
  private levelUpBanner: { level: number; bonus: number } | null = null;
  private levelUpBannerTimer = 0;
  private survivalRewardTimer = 45;
  private rpRewardCooldown = 0;
  private flareSparkTimer = 0;
  private cameraFlash = 0;
  private activeFlares: {
    group: THREE.Group;
    light: THREE.PointLight;
    flameMat: THREE.MeshStandardMaterial;
    life: number;
    maxLife: number;
  }[] = [];

  // Runtime state
  private entities: GameEntity[] = [];
  private player!: GameEntity;
  private playerName = 'Ajan';
  private spectateTarget: GameEntity | null = null;
  private pickups: PickupItem[] = [];
  private tracers: TracerItem[] = [];
  private particles: ParticleItem[] = [];
  private nades: NadeItem[] = [];
  private booms: BoomItem[] = [];
  private entityMeshes: THREE.Object3D[] = [];

  // Multiplayer / Server / RP / Bot state
  private net: GameNetworkClient;
  private roomInfo: JoinedRoomInfo | null = null;
  private isHost = true;
  private isBotAuthority = true;
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private remoteBots = new Map<number, RemoteBotVisual>();
  private botConfig: BotPresetConfig = { ...DEFAULT_BOT_CONFIG };
  private rpPhase: RpPhase = 'red';
  private autoBreach = true;
  private doorsOverride: 'auto' | 'open' | 'locked' = 'auto';
  private godMode = false;
  private chatMessages: ChatMessage[] = [];
  private announcement: { text: string; until: number } | null = null;
  private netSyncTimer = 0;
  private botSyncTimer = 0;
  private lastStartRole: RoleId | 'rand' = 'mtf';
  private lastStartOptions?: StartGameOptions;
  private playerCosmetics: PlayerCosmetics = structuredClone(DEFAULT_COSMETICS);
  public inputBlocked = false;

  private gameState: 'menu' | 'play' | 'over' = 'menu';
  private paused = false;
  private yaw = 0;
  private pitch = 0;
  private zoom = false;
  private atkOn = false;
  private sprint = false;
  private thirdPerson = false;
  private lastEmote: EmoteId = 'salute';
  private keys: Record<string, boolean> = {};
  public joyX = 0;
  public joyY = 0;

  private roundTime = 0;
  private warhead = 0;
  private warheadAuto = false;
  private detonated = false;
  private endAt = 0;
  private eventIdx = 0;
  private waveNum = 0;
  private nextWave = 100;
  private autoDone = false;
  private dEscapeAlertTimer = 0;
  private kills = 0;
  private streak = 0;
  private flash = 0;
  private damageDirDeg: number | null = null;
  private damageDirTimer = 0;
  private hitmarkerTimer = 0;
  private headshotTimer = 0;
  private scp914Timer = 0;
  private radarBoost = 0;
  private eyeHeight = 1.72;
  private scpSoundTimer = 8;
  private scpTrailTimer = 0;
  private nextEntityId = 1;
  private feedId = 1;
  private botSpawnSeq = 0;
  private roundResultTitle: string | null = null;

  private toasts: { text: string; at: number }[] = [];
  private feed: FeedItem[] = [];

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudTimer = 0;
  private renderingSuspended = false;

  public settings: GameSettings = {
    sensitivity: 0.0022,
    fov: 75,
    volume: 0.8,
    graphics: 'high',
  };

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onPauseChange: (paused: boolean) => void;
  private onRoundEnd: (title: string) => void;
  private onUiShortcut?: (action: 'chat' | 'scoreboard' | 'admin' | 'emotes' | 'rp_items') => void;
  private onProgressionChange?: (p: PlayerProgression) => void;

  public readonly isPC: boolean;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: {
      onHudUpdate: (snap: HudSnapshot) => void;
      onPauseChange: (paused: boolean) => void;
      onRoundEnd: (title: string) => void;
      onUiShortcut?: (action: 'chat' | 'scoreboard' | 'admin' | 'emotes' | 'rp_items') => void;
      onProgressionChange?: (p: PlayerProgression) => void;
    }
  ) {
    this.canvas = canvas;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onPauseChange = callbacks.onPauseChange;
    this.onRoundEnd = callbacks.onRoundEnd;
    this.onUiShortcut = callbacks.onUiShortcut;
    this.onProgressionChange = callbacks.onProgressionChange;

    this.isPC =
      window.matchMedia('(pointer:fine)').matches &&
      !/Android|iPhone|iPad/i.test(navigator.userAgent);

    try {
      const saved = JSON.parse(localStorage.getItem('scpsl') || 'null');
      if (saved) {
        this.settings.sensitivity = saved.s || this.settings.sensitivity;
        this.settings.fov = saved.f || this.settings.fov;
        this.settings.volume = saved.v == null ? this.settings.volume : saved.v;
        if (saved.g === 'low' || saved.g === 'medium' || saved.g === 'high' || saved.g === 'ultra') {
          this.settings.graphics = saved.g;
        }
      }
    } catch {
      // ignore storage failure
    }
    soundEngine.masterVolume = this.settings.volume;

    this.isSoftwareGl = detectSoftwareGl();
    this.renderer = createConfiguredRenderer(canvas, this.isSoftwareGl);
    this.renderer.autoClear = false;
    setMaxAnisotropy(this.renderer);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x202b34);
    this.scene.fog = new THREE.Fog(0x202b34, 18, this.isPC ? 125 : 95);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, 1, 0.1, 260);
    this.camera.rotation.order = 'YXZ';

    this.vmCamera.fov = Math.max(54, this.settings.fov);
    this.vmCamera.updateProjectionMatrix();

    this.envTex = setupStudioEnvironment(this.renderer, this.scene);
    this.vmScene.environment = this.envTex;

    const vmHemi = new THREE.HemisphereLight(0xcbe0f5, 0x3b443b, 0.95);
    const vmKey = new THREE.DirectionalLight(0xfff2dc, 1.4);
    vmKey.position.set(2.5, 4, 3);
    const vmRim = new THREE.DirectionalLight(0x6da8d8, 0.65);
    vmRim.position.set(-3, 2, -2);
    this.vmScene.add(vmHemi, vmKey, vmRim);

    const hemi = new THREE.HemisphereLight(0xb8d4e8, 0x354038, 0.85);
    this.scene.add(hemi);

    const mapCx = (MAP_WIDTH * SC) / 2;
    const mapCz = (MAP_HEIGHT * SC) / 2;
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.15);
    sun.position.set(mapCx + 26, 56, mapCz + 22);
    sun.target.position.set(mapCx, 0, mapCz);
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 140;
    const d = 38;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.sunLight = sun;
    this.scene.add(sun, sun.target);

    const rimLight = new THREE.DirectionalLight(0x6da8d8, 0.36);
    rimLight.position.set(-40, 30, -40);
    this.scene.add(rimLight);

    this.boomLight = new THREE.PointLight(0xffaa44, 0, 35, 1.6);
    this.scene.add(this.boomLight);

    this.worldMuzzleLight = new THREE.PointLight(0xffc664, 0, 14, 1.7);
    this.scene.add(this.worldMuzzleLight);

    const world = buildFacilityWorld(this.scene, this.isSoftwareGl);
    this.walls = world.walls;
    this.doors = world.doors;
    this.breachables = world.breachables;
    this.ventFans = world.ventFans;
    this.dustPoints = world.dustPoints;
    this.warheadAlarmLight = world.warheadAlarmLight;
    this.rotor = world.rotor;
    this.tailRotor = world.tailRotor;
    this.fireLight = world.fireLight;
    this.panelBeacon = world.panelBeacon;
    this.scp914Gear1 = world.scp914Gear1;
    this.scp914Gear2 = world.scp914Gear2;
    this.scp914Light = world.scp914Light;

    // Shared procedural impact decal materials
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0x0b0d10,
      map: getSoftParticleTexture(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.plasmaDecalMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: getSoftParticleTexture(),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // Weapon/helmet tactical flashlight + spill bounce light + subtle volumetric beam
    this.flashlight = new THREE.SpotLight(0xfff4dd, 0, 28, Math.PI / 5.4, 0.48, 1.35);
    this.flashlight.position.set(0.15, -0.08, 0);
    this.flashlight.target.position.set(0, -0.1, -9);
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.camera.near = 0.25;
    this.flashlight.shadow.camera.far = 36;
    this.flashlight.shadow.bias = -0.0008;
    this.flashlight.castShadow = false;

    this.weaponSpillLight = new THREE.PointLight(0xdbeafe, 0, 8.5, 1.5);
    this.weaponSpillLight.position.set(0.16, -0.06, -0.75);

    const beamGeo = new THREE.ConeGeometry(1.55, 7.2, 16, 1, true);
    beamGeo.translate(0, -3.6, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.flashlightBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff3d6,
        map: getLightBeamTexture(),
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    this.flashlightBeam.position.set(0.15, -0.08, -0.2);
    this.flashlightBeam.visible = false;
    this.camera.add(this.flashlight, this.flashlight.target, this.weaponSpillLight, this.flashlightBeam);

    // Real-time 3D world laser raycast beam + impact dot + bloom halo + bounce point light
    this.worldLaserBeam = new THREE.Group();
    const lCoreGeo = new THREE.CylinderGeometry(0.0022, 0.0032, 1, 6, 1, true);
    lCoreGeo.translate(0, 0.5, 0);
    lCoreGeo.rotateX(Math.PI / 2);
    this.worldLaserCoreMat = new THREE.MeshBasicMaterial({
      color: 0xff2233,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lHaloGeo = new THREE.CylinderGeometry(0.007, 0.011, 1, 6, 1, true);
    lHaloGeo.translate(0, 0.5, 0);
    lHaloGeo.rotateX(Math.PI / 2);
    this.worldLaserHaloMat = new THREE.MeshBasicMaterial({
      color: 0xff2233,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lCoreMesh = new THREE.Mesh(lCoreGeo, this.worldLaserCoreMat);
    const lHaloMesh = new THREE.Mesh(lHaloGeo, this.worldLaserHaloMat);
    lCoreMesh.frustumCulled = false;
    lHaloMesh.frustumCulled = false;
    this.worldLaserBeam.add(lCoreMesh, lHaloMesh);
    this.worldLaserBeam.visible = false;
    this.worldLaserBeam.frustumCulled = false;

    this.worldLaserDotMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.worldLaserDot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), this.worldLaserDotMat);
    this.worldLaserDot.visible = false;

    this.worldLaserSpriteMat = new THREE.SpriteMaterial({
      color: 0xff2233,
      map: getSoftParticleTexture(),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.worldLaserSprite = new THREE.Sprite(this.worldLaserSpriteMat);
    this.worldLaserSprite.scale.set(0.24, 0.24, 1);
    this.worldLaserSprite.visible = false;

    this.worldLaserLight = new THREE.PointLight(0xff2233, 0, 4.4, 1.6);
    this.scene.add(
      this.worldLaserBeam,
      this.worldLaserDot,
      this.worldLaserSprite,
      this.worldLaserLight
    );

    // Post-processing pipeline (disabled automatically on Software WebGL or Low quality)
    if (!this.isSoftwareGl) {
      this.setupPostProcessing();
    }

    this.net = new GameNetworkClient({
      onJoined: ({ clientId, isHost, isBotAuthority, room, players, bots, chat }) => {
        this.roomInfo = room;
        this.isHost = isHost;
        this.isBotAuthority = isBotAuthority;
        this.rpPhase = room.rpPhase;
        this.autoBreach = room.autoBreach;
        this.doorsOverride = room.doorsOverride;
        this.botConfig = {
          enabled: room.botCount > 0,
          count: room.botCount,
          difficulty: room.botDifficulty,
        };
        this.chatMessages = chat;
        this.clearRemoteVisuals();
        for (const pl of players) {
          if (pl.clientId !== clientId) this.upsertRemotePlayer(pl);
        }
        if (!isBotAuthority) {
          this.clearLocalAiBots();
          this.applyRemoteBots(bots);
        } else {
          this.syncLocalBotsToTargetCount(room.botCount);
        }
        if (Array.isArray(room.breachedIds)) {
          for (const bId of room.breachedIds) {
            const spot = this.breachables.find((b) => b.id === bId);
            if (spot && !spot.breached) this.breachSpot(spot, false, undefined, false);
          }
        }
        this.toast(`🌐 Bağlanıldı: ${room.name} (${room.code})`);
        this.pushHudSnapshot();
      },
      onPlayerJoined: (pl, chat) => {
        this.upsertRemotePlayer(pl);
        if (chat) this.pushChatMessage(chat);
      },
      onPlayerState: (pl) => {
        this.upsertRemotePlayer(pl);
      },
      onPlayerLeft: (cId) => {
        const rp = this.remotePlayers.get(cId);
        if (rp) {
          this.scene.remove(rp.mesh);
          this.remotePlayers.delete(cId);
          this.toast(`👋 ${rp.state.name} odadan ayrıldı.`);
        }
      },
      onShoot: (data) => {
        this.spawnTracer3D(
          data.ax * SC,
          1.32,
          data.ay * SC,
          data.bx * SC,
          1.32,
          data.by * SC,
          data.weaponId === 'railgun' || data.weaponId === 'plasma_rifle' || data.weaponId === 'tesla'
        );
        if (data.weaponId && this.player) {
          soundEngine.play(data.weaponId, 0.9, Math.hypot(data.ax - this.player.x, data.ay - this.player.y));
        }
        const rp = this.remotePlayers.get(data.clientId);
        if (rp) rp.at = 0.14;
      },
      onPlayerHit: ({ dmg, attackerName }) => {
        if (!this.player || this.player.dead) return;
        this.hitEntity(this.player, dmg, null, attackerName);
      },
      onWallBreached: (breachId, actorName) => {
        const spot = this.breachables.find((b) => b.id === breachId);
        if (spot && !spot.breached) {
          this.breachSpot(spot, true, actorName, false);
        }
      },
      onChat: (msg) => {
        this.pushChatMessage(msg);
      },
      onRoomUpdate: (room, action, chat) => {
        this.roomInfo = room;
        this.rpPhase = room.rpPhase;
        this.autoBreach = room.autoBreach;
        this.doorsOverride = room.doorsOverride;
        this.botConfig = {
          enabled: room.botCount > 0,
          count: room.botCount,
          difficulty: room.botDifficulty,
        };
        if (room.warheadActive && !this.warhead && !this.detonated) {
          this.warhead = 90;
          this.warheadAuto = false;
        } else if (!room.warheadActive && this.warhead > 0) {
          this.warhead = 0;
        }
        if (chat) {
          this.pushChatMessage(chat);
          if (chat.channel === 'system') {
            this.announcement = { text: chat.text, until: performance.now() / 1000 + 6 };
          }
        }
        if (action) {
          if (action.type === 'set_bots' && this.isBotAuthority) {
            this.syncLocalBotsToTargetCount(action.botCount);
          } else if (action.type === 'spawn_bot' && this.isBotAuthority) {
            const qty = Math.max(1, Math.min(10, action.count || 1));
            for (let i = 0; i < qty; i++) this.spawnNpc(action.roleId);
          } else if (action.type === 'clear_bots' && this.isBotAuthority) {
            this.clearLocalAiBots();
          } else if (action.type === 'spawn_wave') {
            this.triggerReinforcementWave();
          } else if (action.type === 'breach_all') {
            this.setAllBreaches(action.breached);
          } else if (action.type === 'heal_all') {
            this.healAllEntitiesLocal(false);
          } else if (action.type === 'restart_round') {
            this.restartCurrentRound(false);
          }
        }
        this.pushHudSnapshot();
      },
      onAdminEffect: (effect, actorName) => {
        if (!this.player) return;
        if (effect === 'heal') {
          this.player.dead = false;
          this.player.hp = this.player.mhp;
          this.player.armor = this.player.maxArmor;
          this.player.stam = 100;
          this.spectateTarget = null;
          soundEngine.play('heal', 0.8);
          this.toast(`💚 Yönetici (${actorName}) seni iyileştirdi!`);
        } else if (effect === 'slay') {
          if (!this.player.dead) {
            const wasGod = this.godMode;
            this.godMode = false;
            this.hitEntity(this.player, 99999, null, `${actorName} (Yönetici)`);
            this.godMode = wasGod;
          }
          this.toast(`⚡ Yönetici (${actorName}) tarafından infaz edildin.`);
        }
        this.pushHudSnapshot();
      },
      onForceRole: (roleId, actorName) => {
        if (!this.player || !(roleId in ROLES)) return;
        this.applySelfRoleSwitch(roleId);
        this.toast(`👑 ${actorName} rolünü değiştirdi: ${ROLES[roleId].n}`);
        this.pushHudSnapshot();
      },
      onBotSync: (bots) => {
        if (!this.isBotAuthority) {
          this.applyRemoteBots(bots);
        }
      },
      onBotAuthority: (active) => {
        this.isBotAuthority = active;
        if (active && this.entities.filter((e) => e.isBot).length === 0 && this.botConfig.enabled) {
          this.clearRemoteBots();
          this.syncLocalBotsToTargetCount(this.botConfig.count);
        }
      },
      onError: (msg) => {
        this.toast(`⚠️ ${msg}`);
      },
      onDisconnect: () => {
        if (this.gameState === 'play' && this.roomInfo) {
          this.toast('⚠️ Sunucu bağlantısı kesildi — yerel bot moduna geçildi.');
          this.roomInfo = null;
          this.isBotAuthority = true;
          this.isHost = true;
          this.clearRemoteVisuals();
        }
      },
    });

    this.setupViewmodel();
    this.applyGraphicsSettings();
    this.resize();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.compile(this.vmScene, this.vmCamera);
    }

    this.startTick();
  }

  private setupPostProcessing(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const composer = new EffectComposer(this.renderer);

    const worldPass = new RenderPass(this.scene, this.camera);
    composer.addPass(worldPass);

    const vmPass = new RenderPass(this.vmScene, this.vmCamera);
    vmPass.clear = false;
    vmPass.clearDepth = true;
    composer.addPass(vmPass);

    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.34, 0.88);
    composer.addPass(bloomPass);

    const tacticalPass = new ShaderPass(TacticalPostShader);
    composer.addPass(tacticalPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    const fxaaPass = new ShaderPass(FXAAShader);
    const pr = this.renderer.getPixelRatio();
    fxaaPass.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
    composer.addPass(fxaaPass);

    this.composer = composer;
    this.vmPass = vmPass;
    this.bloomPass = bloomPass;
    this.tacticalPass = tacticalPass;
    this.fxaaPass = fxaaPass;
  }

  private applyGraphicsSettings(): void {
    const q = this.settings.graphics;
    const dpr = window.devicePixelRatio || 1;
    const usePost = !this.isSoftwareGl && q !== 'low';

    if (this.isSoftwareGl || q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.flashlight.castShadow = false;
      this.scene.fog = new THREE.Fog(0x202b34, 16, 85);
      if (this.dustPoints) this.dustPoints.visible = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sunLight.castShadow = true;
      this.flashlight.castShadow = false;
      if (this.sunLight.shadow.mapSize.x !== 1024) {
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.scene.fog = new THREE.Fog(0x202b34, 18, 125);
      if (this.dustPoints) this.dustPoints.visible = true;
    } else if (q === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.flashlight.castShadow = false;
      if (this.sunLight.shadow.mapSize.x !== 1024) {
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.scene.fog = new THREE.Fog(0x202b34, 20, 155);
      if (this.dustPoints) this.dustPoints.visible = true;
    } else {
      // Ultra: 2048 soft shadows, flashlight shadows, Bloom + FXAA + full DPR
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.castShadow = true;
      this.flashlight.castShadow = true;
      if (this.sunLight.shadow.mapSize.x !== 2048) {
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.scene.fog = new THREE.Fog(0x202b34, 22, 185);
      if (this.dustPoints) this.dustPoints.visible = true;
    }

    if (usePost && this.bloomPass && this.tacticalPass && this.fxaaPass) {
      this.bloomPass.enabled = q === 'high' || q === 'ultra';
      this.bloomPass.strength = q === 'ultra' ? 0.46 : 0.32;
      this.bloomPass.radius = q === 'ultra' ? 0.42 : 0.3;
      this.bloomPass.threshold = 0.88;
      this.tacticalPass.enabled = true;
      this.fxaaPass.enabled = true;
    }

    this.resize();
  }

  private setupViewmodel(): void {
    this.scene.add(this.camera);
    this.vmScene.add(this.vmCamera);
    this.vmScene.add(this.vmRoot);
    this.vmScene.add(this.vmMuzzleLight);
    this.vmMuzzleLight.position.set(0.15, -0.05, -0.7);

    this.rebuildViewmodelWeapons();

    const flashGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd266,
      transparent: true,
      opacity: 0.9,
    });
    this.vmMuzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    this.vmMuzzleFlash.scale.set(1, 1, 2.2);
    this.vmMuzzleFlash.visible = false;
    this.vmRoot.add(this.vmMuzzleFlash);

    this.vmRoot.position.set(0.21, -0.22, -0.52);
    this.vmRpRoot.visible = false;
    this.vmScene.add(this.vmRpRoot);
    for (const def of RP_ITEM_LIST) {
      const m = buildRpItemModel(def.id, this.isSoftwareGl);
      m.visible = false;
      this.vmRpItems[def.id] = m;
      this.vmRpRoot.add(m);
    }
    this.vmRpRoot.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = (o as THREE.Mesh).material;
        const arr = Array.isArray(mat) ? mat : [mat];
        arr.forEach((mm) => {
          mm.depthTest = true;
          if (!mm.transparent) mm.depthWrite = true;
          if ('fog' in mm) (mm as THREE.MeshStandardMaterial).fog = false;
        });
      }
    });
    this.applyViewmodelRenderFlags();
  }

  private rebuildViewmodelWeapons(): void {
    const wIds = Object.keys(WEAPONS) as WeaponId[];
    for (const wId of wIds) {
      const prev = this.vmWeapons[wId];
      if (prev) this.vmRoot.remove(prev);
      const gun = buildWeaponModel(wId, this.isSoftwareGl, {
        pattern: this.playerCosmetics.weaponPattern,
        decor: this.playerCosmetics.weaponDecor,
        showLaserBeam: false,
      });
      gun.scale.setScalar(0.86);
      gun.visible = false;
      this.vmWeapons[wId] = gun;
      this.vmRoot.add(gun);
    }
    this.applyViewmodelRenderFlags();
  }

  public setPlayerCosmetics(cosmetics: PlayerCosmetics): void {
    this.playerCosmetics = structuredClone(cosmetics);
    this.rebuildViewmodelWeapons();
    if (this.player) {
      this.rebuildPlayerArms(this.player.k);
    }
  }

  private rebuildPlayerArms(roleId: RoleId): void {
    if (this.vmHands) this.vmRoot.remove(this.vmHands);
    if (this.vmFists) this.vmRoot.remove(this.vmFists);
    if (this.vmClaws) this.vmRoot.remove(this.vmClaws);

    const limbs = buildFirstPersonLimbs(roleId, this.playerCosmetics.characterSkin);
    this.vmHands = limbs.hands;
    this.vmFists = limbs.fists;
    this.vmClaws = limbs.claws;
    this.vmRoot.add(this.vmHands, this.vmFists, this.vmClaws);
    this.applyViewmodelRenderFlags();
  }

  private applyViewmodelRenderFlags(): void {
    this.vmRoot.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = (o as THREE.Mesh).material;
        const mats = Array.isArray(m) ? m : [m];
        mats.forEach((mat) => {
          mat.depthTest = true;
          if (!mat.transparent) {
            mat.depthWrite = true;
          }
          if ('fog' in mat) {
            (mat as THREE.MeshStandardMaterial).fog = false;
          }
        });
        o.renderOrder = 0;
      }
    });
  }

  public setRenderingSuspended(suspended: boolean): void {
    this.renderingSuspended = suspended;
  }

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.keys = {};
      this.atkOn = false;
      this.zoom = false;
    }
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const prevGfx = this.settings.graphics;
    Object.assign(this.settings, partial);
    soundEngine.masterVolume = this.settings.volume;
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.vmCamera.fov = Math.max(54, this.settings.fov);
    this.vmCamera.updateProjectionMatrix();
    if (partial.graphics && partial.graphics !== prevGfx) {
      this.applyGraphicsSettings();
    }
    try {
      localStorage.setItem(
        'scpsl',
        JSON.stringify({
          s: this.settings.sensitivity,
          f: this.settings.fov,
          v: this.settings.volume,
          g: this.settings.graphics,
        })
      );
    } catch {
      // ignore
    }
  }

  public resize = (): void => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = aspect;
    this.vmCamera.updateProjectionMatrix();

    if (this.composer) {
      const pr = this.renderer.getPixelRatio();
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      if (this.bloomPass) {
        this.bloomPass.resolution.set(w, h);
      }
      if (this.fxaaPass) {
        this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.gameState !== 'play') return;

    if (e.key === 'Tab') {
      e.preventDefault();
      this.onUiShortcut?.('scoreboard');
      return;
    }
    if (e.key === 'F4') {
      e.preventDefault();
      this.onUiShortcut?.('admin');
      return;
    }

    if (this.inputBlocked) return;

    const k = e.key.toLowerCase();
    if ((k === 't' || e.key === 'Enter') && !this.paused) {
      e.preventDefault();
      this.onUiShortcut?.('chat');
      return;
    }

    this.keys[k] = true;
    if (e.key === 'Shift' && this.player?.team === 'S') this.ability();
    if (k === 'v' || e.code === 'KeyV') this.ability();
    if (k === 'e') this.act();
    if (k === 'r') this.reload();
    if (k === 'g') this.throwNade();
    if (k === '1') this.switchWeaponSlot(0);
    if (k === '2') this.switchWeaponSlot(1);
    if (k === '3' || k === 'h') this.useMedkit();
    if (k === '4') this.useAdrenaline();
    if (k === 'q') this.toggleFlashlight();
    if (k === 'k') this.toggleLaser();
    if (k === 'y') this.inspectWeapon();
    if (k === 'x' && !this.paused) {
      e.preventDefault();
      this.onUiShortcut?.('emotes');
      return;
    }
    if (
      (k === this.rpKeybinds.bagKey || (this.rpKeybinds.bagKey === 'l' && e.code === 'KeyL')) &&
      !this.paused
    ) {
      e.preventDefault();
      this.onUiShortcut?.('rp_items');
      return;
    }
    if (
      (k === this.rpKeybinds.useKey || (this.rpKeybinds.useKey === '6' && e.code === 'Digit6')) &&
      !this.paused &&
      this.activeRpItem
    ) {
      e.preventDefault();
      this.useActiveRpItem();
      return;
    }
    if (
      (k === this.rpKeybinds.holsterKey || (this.rpKeybinds.holsterKey === '0' && e.code === 'Digit0')) &&
      !this.paused &&
      this.activeRpItem
    ) {
      this.holsterRpItem();
      return;
    }
    if (k === 'z' && !this.paused) this.triggerEmote(this.lastEmote);
    if (k === 'b' && !this.paused) this.toggleThirdPerson();
    if (k === 'c' && this.player && !this.player.dead) {
      this.player.crouch = !this.player.crouch;
    }
    if (k === 'm') soundEngine.muted = !soundEngine.muted;
    if (k === 'f') this.toggleFullscreen();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.key.toLowerCase()] = false;
  };

  private onMouseWheel = (e: WheelEvent) => {
    if (this.gameState !== 'play' || this.paused || this.inputBlocked || !this.player?.weapons.length) return;
    if (this.player.weapons.length > 1) {
      const next = (this.player.activeSlot + (e.deltaY > 0 ? 1 : -1) + this.player.weapons.length) % this.player.weapons.length;
      this.switchWeaponSlot(next);
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (
      !this.inputBlocked &&
      document.pointerLockElement === this.canvas &&
      this.gameState === 'play' &&
      !this.paused &&
      !this.player?.dead
    ) {
      const k = this.settings.sensitivity * (this.camera.fov / this.settings.fov);
      this.yaw -= e.movementX * k;
      this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - e.movementY * k));
      this.swayX = Math.max(-0.04, Math.min(0.04, this.swayX - e.movementX * 0.00025));
      this.swayY = Math.max(-0.03, Math.min(0.03, this.swayY + e.movementY * 0.00025));
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.isPC || this.gameState !== 'play' || this.paused || this.inputBlocked) return;
    if (document.pointerLockElement !== this.canvas) {
      this.requestLock();
      return;
    }
    if (e.button === 0) {
      if (this.activeRpItem) {
        this.useActiveRpItem();
        return;
      }
      this.atkOn = true;
    } else if (e.button === 2) {
      if (this.activeRpItem) {
        this.holsterRpItem();
        return;
      }
      this.zoom = true;
      if (this.player && !this.player.w && !this.player.dead) this.ability();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.atkOn = false;
    if (e.button === 2) this.zoom = false;
  };

  private onPointerLockChange = () => {
    if (
      this.isPC &&
      this.gameState === 'play' &&
      !this.inputBlocked &&
      document.pointerLockElement !== this.canvas
    ) {
      this.paused = true;
      this.zoom = false;
      this.atkOn = false;
      this.onPauseChange(true);
    }
  };

  private onBlur = () => {
    this.atkOn = false;
    this.zoom = false;
    this.keys = {};
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onMouseWheel, { passive: true });
    document.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onBlur);
  }

  public requestLock(): void {
    try {
      this.canvas.requestPointerLock?.();
    } catch {
      // ignore
    }
  }

  public exitLock(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock();
    } catch {
      // ignore
    }
  }

  public resumeGame(): void {
    this.paused = false;
    this.inputBlocked = false;
    this.onPauseChange(false);
    if (this.isPC) this.requestLock();
  }

  public returnToMenu(): void {
    this.paused = false;
    this.inputBlocked = false;
    this.zoom = false;
    this.atkOn = false;
    this.godMode = false;
    this.gameState = 'menu';
    this.activeRpItem = null;
    this.vmRoot.visible = false;
    this.vmRpRoot.visible = false;
    this.clearActiveFlares();
    this.net.disconnect();
    this.roomInfo = null;
    this.clearRemoteVisuals();
    this.exitLock();
    this.onPauseChange(false);
  }

  private clearActiveFlares(): void {
    for (const fl of this.activeFlares) {
      this.scene.remove(fl.group);
    }
    this.activeFlares = [];
  }

  public toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch {
      // ignore
    }
  }

  public setTouchAttack(active: boolean): void {
    this.atkOn = active;
  }

  public adjustLook(dx: number, dy: number): void {
    this.yaw -= dx * 0.006;
    this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.005));
  }

  private pushChatMessage(msg: ChatMessage): void {
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 36) this.chatMessages.shift();
  }

  public sendChat(channel: 'global' | 'radio', text: string): void {
    const clean = text.trim();
    if (!clean || !this.player) return;

    // Owner-only slash command interceptor (runs locally before network send)
    if (clean.startsWith('/')) {
      const spaceIdx = clean.indexOf(' ');
      const cmd = (spaceIdx === -1 ? clean : clean.slice(0, spaceIdx)).toLowerCase();
      const rest = spaceIdx === -1 ? '' : clean.slice(spaceIdx + 1).trim();
      const args = rest ? rest.split(/\s+/) : [];
      if (this.isOwnerCommand(cmd)) {
        if (!this.isHost) {
          this.pushOwnerSystemMsg('🔒 Bu komut sadece oyun sahibi (OWNER) tarafından kullanılabilir!');
          this.toast('🔒 Yetkin yok: Sadece OWNER kullanabilir.');
          this.pushHudSnapshot();
          return;
        }
        this.executeOwnerCommand(cmd, args, rest);
        this.pushHudSnapshot();
        return;
      }
    }

    if (this.roomInfo && this.net.connected) {
      this.net.sendChat(channel, clean);
      return;
    }

    // Solo local RP chat handling
    let finalChannel: ChatMessage['channel'] = channel;
    let body = clean;
    if (clean.startsWith('/me ')) {
      finalChannel = 'me';
      body = clean.slice(4).trim();
    } else if (clean.startsWith('/do ')) {
      finalChannel = 'me';
      body = `[DURUM] ${clean.slice(4).trim()}`;
    } else if (clean.startsWith('/anons ')) {
      finalChannel = 'system';
      body = `📢 [TESİS ANONSU] ${clean.slice(7).trim()}`;
      this.announcement = { text: body, until: performance.now() / 1000 + 6 };
    }
    this.pushChatMessage({
      id: this.feedId++,
      sender: this.playerName,
      roleName: ROLES[this.player.k].n,
      team: finalChannel === 'system' ? 'SYS' : this.player.team,
      channel: finalChannel,
      text: body,
      at: Date.now(),
    });
    this.pushHudSnapshot();
  }

  private pushOwnerSystemMsg(text: string): void {
    this.pushChatMessage({
      id: this.feedId++,
      sender: '👑 OWNER',
      roleName: 'Komut Sistemi',
      team: 'SYS',
      channel: 'system',
      text,
      at: Date.now(),
    });
  }

  private isOwnerCommand(cmd: string): boolean {
    return [
      '/komutlar',
      '/help',
      '/yardim',
      '/spawn',
      '/olustur',
      '/bot',
      '/silah',
      '/gun',
      '/give',
      '/esya',
      '/item',
      '/pickup',
      '/rp',
      '/fisek',
      '/flare',
      '/patlat',
      '/boom',
      '/rol',
      '/role',
      '/para',
      '/kredi',
      '/money',
      '/level',
      '/seviye',
      '/xp',
      '/hepsiniac',
      '/unlockall',
      '/god',
      '/olumsuz',
      '/heal',
      '/can',
      '/supply',
      '/techizat',
      '/hiz',
      '/speed',
      '/clear',
      '/temizle',
      '/killscp',
      '/scpsil',
      '/breach',
      '/kir',
      '/repair',
      '/onar',
      '/warhead',
      '/baslik',
      '/tp',
    ].includes(cmd);
  }

  private resolveOwnerRoleAlias(raw: string): RoleId | null {
    const q = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return null;
    if (q in ROLES) return q as RoleId;
    const aliases: Record<string, RoleId> = {
      '173': 's173',
      '049': 's049',
      '096': 's096',
      '106': 's106',
      '682': 's682',
      '939': 's939',
      '035': 's035',
      '008': 's008',
      '055': 's055',
      '023': 's023',
      '457': 's457',
      scp173: 's173',
      scp049: 's049',
      scp096: 's096',
      scp106: 's106',
      scp682: 's682',
      scp939: 's939',
      scp035: 's035',
      scp008: 's008',
      scp055: 's055',
      scp023: 's023',
      scp457: 's457',
      kaos: 'chaos',
      'chaos insurgency': 'chaos',
      chaos_insurgency: 'chaos',
      'kaos isyani': 'chaos',
      'kaos isyanı': 'chaos',
      'kaos askeri': 'chaos',
      'normal kaos': 'chaos',
      'class d': 'd',
      'class-d': 'd',
      dclass: 'd',
      scientist: 'sci',
      bilim: 'sci',
      doktor: 'medic',
      sihhiye: 'medic',
      muhafiz: 'guard',
      guvenlik: 'guard',
      gorevli: 'janitor',
      hadame: 'janitor',
      muhendis: 'engineer',
      o5: 'o5_director',
      direktor: 'o5_director',
      sinifd: 'd',
      mahkum: 'd',
      kidemli: 'd_veteran',
      ntf: 'mtf_e11',
      alpha: 'mtf_a1',
      omega: 'mtf_o1',
      kbrn: 'mtf_b7',
      jugg: 'chaos_heavy',
      pyro: 'chaos_pyro',
      infazci: 'chaos_exec',
    };
    if (aliases[q]) return aliases[q];
    const match = (Object.keys(ROLES) as RoleId[]).find((id) =>
      ROLES[id].n.toLowerCase().includes(q)
    );
    return match ?? null;
  }

  private resolveOwnerWeaponAlias(raw: string): WeaponId | null {
    const q = raw.trim().toLowerCase();
    if (!q) return null;
    if (q in WEAPONS) return q as WeaponId;
    const aliases: Record<string, WeaponId> = {
      garand: 'm1garand',
      kar: 'kar98k',
      k98: 'kar98k',
      tommy: 'thompson',
      ppsh: 'ppsh41',
      p38: 'walther_p38',
      enfield: 'lee_enfield',
      trench: 'trench_gun',
      ptrs: 'ptrs41',
      awm: 'sniper',
      m4: 'rifle',
      mp5: 'smg',
      saw: 'lmg',
      plazma: 'plasma_rifle',
      deag: 'deagle',
      colt: 'revolver',
      pompali: 'shotgun',
    };
    if (aliases[q]) return aliases[q];
    const match = (Object.keys(WEAPONS) as WeaponId[]).find(
      (id) => id.includes(q) || WEAPONS[id].n.toLowerCase().includes(q)
    );
    return match ?? null;
  }

  private findSpawnPointInFront(dist = 92, radius = 16): [number, number] {
    const p = this.player;
    const fx = p.x - Math.sin(this.yaw) * dist;
    const fy = p.y - Math.cos(this.yaw) * dist;
    if (!this.hitWall(fx, fy, radius)) return [fx, fy];
    for (const d of [64, 42, 118, 22]) {
      const tx = p.x - Math.sin(this.yaw) * d;
      const ty = p.y - Math.cos(this.yaw) * d;
      if (!this.hitWall(tx, ty, radius)) return [tx, ty];
    }
    return this.findClearSpot([p.x - 100, p.y - 100, 200, 200]);
  }

  private executeOwnerCommand(cmd: string, args: string[], rest: string): void {
    const p = this.player;
    if (!p) return;

    if (cmd === '/komutlar' || cmd === '/help' || cmd === '/yardim') {
      this.pushOwnerSystemMsg(
        '👑 OWNER KOMUTLARI: /give role random 5 players chaos insurgency · /spawn <rol|682|mtf_a1> [adet] · /silah <id|mg42|railgun> · /esya <med|armor|ammo|nade|card1-4> [adet] · /rp <id> · /fisek [adet] · /patlat · /rol <id> · /para <miktar> · /level <1-60> · /xp <miktar> · /hepsiniac · /god · /can [all] · /techizat · /hiz · /tp <lobi|hcz|medbay|reaktor|914|helipad|cikis|kaos|d> · /breach · /repair · /killscp · /temizle · /warhead start|stop'
      );
      return;
    }

    if (cmd === '/give' && args[0]?.toLowerCase() === 'role') {
      let idx = 1;
      if (args[idx]?.toLowerCase() === 'random' || args[idx]?.toLowerCase() === 'rastgele') {
        idx++;
      }
      let count = 1;
      const parsedNum = parseInt(args[idx] || '', 10);
      if (!Number.isNaN(parsedNum) && parsedNum > 0) {
        count = Math.max(1, Math.min(32, parsedNum));
        idx++;
      }
      const filler = (args[idx] || '').toLowerCase();
      if (['players', 'player', 'kisi', 'kişi', 'bots', 'bot'].includes(filler)) {
        idx++;
      }
      const roleQuery = args.slice(idx).join(' ');
      const roleKey = this.resolveOwnerRoleAlias(roleQuery);
      if (!roleKey) {
        this.pushOwnerSystemMsg(
          'Kullanım: /give role random 5 players chaos insurgency (veya mtf, d, s173...)'
        );
        return;
      }

      if (this.roomInfo && this.net.connected) {
        this.net.sendAdminAction({ type: 'give_role_random', roleId: roleKey, count });
        const realCount = this.remotePlayers.size + 1;
        const remainingForBots = this.isBotAuthority ? Math.max(0, count - realCount) : 0;
        if (remainingForBots > 0) {
          this.convertRandomBotsToRole(roleKey, remainingForBots, false);
        }
        this.pushOwnerSystemMsg(
          `👑 Rastgele ${count} kişi ${ROLES[roleKey].n} rolüne geçiriliyor!`
        );
        return;
      }

      const changed = this.convertRandomBotsToRole(roleKey, count, true);
      soundEngine.play('pick', 0.85);
      this.toast(`👑 ${changed} kişi ${ROLES[roleKey].n} oldu!`);
      this.pushOwnerSystemMsg(
        `✅ Rastgele ${changed} kişi doğrudan ${ROLES[roleKey].n} rolüne geçirildi.`
      );
      return;
    }

    if (cmd === '/spawn' || cmd === '/olustur' || cmd === '/bot') {
      const roleKey = this.resolveOwnerRoleAlias(args[0] || '');
      if (!roleKey) {
        this.pushOwnerSystemMsg('Kullanım: /spawn <rol_id> [adet] — Örn: /spawn s682 1 · /spawn mtf_a1 2 · /spawn 173');
        return;
      }
      const qty = Math.max(1, Math.min(10, parseInt(args[1] || '1', 10) || 1));
      if (this.roomInfo && this.net.connected && !this.isBotAuthority) {
        this.net.sendAdminAction({ type: 'spawn_bot', roleId: roleKey, count: qty });
        this.pushOwnerSystemMsg(`🤖 ${qty}x ${ROLES[roleKey].n} oluşturma isteği gönderildi.`);
        return;
      }
      for (let i = 0; i < qty; i++) {
        const ent = this.spawnNpc(roleKey);
        const angleSpread = (i - (qty - 1) / 2) * 0.35;
        const dist = 92 + (i % 3) * 26;
        const tx = p.x - Math.sin(this.yaw + angleSpread) * dist;
        const ty = p.y - Math.cos(this.yaw + angleSpread) * dist;
        const [sx, sy] = !this.hitWall(tx, ty, ent.r) ? [tx, ty] : this.findSpawnPointInFront(78, ent.r);
        ent.x = sx;
        ent.y = sy;
        ent.px = sx;
        ent.py = sy;
        ent.mesh?.position.set(sx * SC, 0, sy * SC);
        this.spawnParticles(sx, sy, 1.15, ROLES[roleKey].t === 'S' ? 0xef4444 : 0x38bdf8, 10);
      }
      soundEngine.play('pick', 0.75);
      this.toast(`👑 ${qty}x ${ROLES[roleKey].n} oluşturuldu!`);
      this.pushOwnerSystemMsg(`✅ Önünde ${qty}x ${ROLES[roleKey].n} oluşturuldu.`);
      return;
    }

    if (cmd === '/silah' || cmd === '/gun' || cmd === '/give') {
      const wId = this.resolveOwnerWeaponAlias(args[0] || '');
      if (!wId) {
        this.pushOwnerSystemMsg('Kullanım: /silah <isim|id> — Örn: /silah railgun · /silah mg42 · /silah kar98k · /silah minigun');
        return;
      }
      p.dead = false;
      p.melee = false;
      this.equipWeapon(p, wId);
      p.res = WEAPONS[wId].mag * 6;
      p.weaponRes[wId] = p.res;
      this.spectateTarget = null;
      soundEngine.play('pick', 0.85);
      this.toast(`👑 Silah verildi: ${WEAPONS[wId].n}`);
      this.pushOwnerSystemMsg(`🔫 ${WEAPONS[wId].n} envanterine verildi (Owner ayrıcalığı).`);
      return;
    }

    if (cmd === '/esya' || cmd === '/item' || cmd === '/pickup') {
      const raw = (args[0] || '').toLowerCase();
      const qty = Math.max(1, Math.min(8, parseInt(args[1] || '1', 10) || 1));
      let type: PickupItem['t'] | null = null;
      let lvl = 0;
      if (raw === 'med' || raw === 'can' || raw === 'kit') type = 'med';
      else if (raw === 'armor' || raw === 'zirh') type = 'armor';
      else if (raw === 'ammo' || raw === 'mermi') type = 'ammo';
      else if (raw === 'nade' || raw === 'bomba') type = 'nade';
      else if (raw.startsWith('card') || raw.startsWith('kart')) {
        type = 'card';
        lvl = Math.max(1, Math.min(4, parseInt(raw.replace(/\D/g, ''), 10) || 3));
      }
      if (!type) {
        this.pushOwnerSystemMsg('Kullanım: /esya <med|armor|ammo|nade|card1|card2|card3|card4> [adet]');
        return;
      }
      for (let i = 0; i < qty; i++) {
        const [sx, sy] = this.findSpawnPointInFront(62 + i * 24, 10);
        this.addPickupAt(type, sx, sy, lvl);
        this.spawnParticles(sx, sy, 0.75, 0xfbbf24, 6);
      }
      soundEngine.play('pick', 0.75);
      this.pushOwnerSystemMsg(`📦 Önünde ${qty}x ${raw} oluşturuldu.`);
      return;
    }

    if (cmd === '/rp') {
      const q = (args[0] || '').toLowerCase();
      const match = (Object.keys(RP_ITEMS) as RpItemId[]).find(
        (id) => id === q || id.includes(q) || RP_ITEMS[id].label.toLowerCase().includes(q)
      );
      if (!match) {
        this.pushOwnerSystemMsg('Kullanım: /rp <id> — Örn: /rp laptop · /rp baton · /rp megaphone · /rp coffee · /rp emf_meter');
        return;
      }
      this.zoom = false;
      this.atkOn = false;
      this.activeRpItem = match;
      this.rpItemUseTimer = 0.25;
      soundEngine.play('pick', 0.7);
      this.pushOwnerSystemMsg(`🎒 RP eşyası eline verildi: ${RP_ITEMS[match].icon} ${RP_ITEMS[match].label}`);
      return;
    }

    if (cmd === '/fisek' || cmd === '/flare') {
      const qty = Math.max(1, Math.min(5, parseInt(args[0] || '1', 10) || 1));
      for (let i = 0; i < qty; i++) {
        const [sx, sy] = this.findSpawnPointInFront(48 + i * 22, 8);
        const fl = buildDroppedFlareProp();
        fl.group.position.set(sx * SC, 0.02, sy * SC);
        fl.group.rotation.y = this.yaw + Math.random() * 0.6;
        this.scene.add(fl.group);
        this.activeFlares.push({ ...fl, life: 30, maxLife: 30 });
        if (this.activeFlares.length > 10) {
          const old = this.activeFlares.shift();
          if (old) this.scene.remove(old.group);
        }
      }
      soundEngine.play('rp_flare', 0.8);
      this.pushOwnerSystemMsg(`🧨 ${qty}x kırmızı işaret fişeği oluşturuldu!`);
      return;
    }

    if (cmd === '/patlat' || cmd === '/boom') {
      const [bx, by] = this.findSpawnPointInFront(98, 10);
      const boom = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xff9a33, transparent: true, opacity: 0.9 })
      );
      boom.position.set(bx * SC, 1.5, by * SC);
      this.scene.add(boom);
      this.booms.push({ mesh: boom, l: 0.48 });
      this.spawnParticles(bx, by, 1.4, 0xffaa33, 18);
      this.spawnParticles(bx, by, 1.4, 0x444444, 12);
      this.boomLight.position.set(bx * SC, 2.6, by * SC);
      this.boomLight.intensity = 9;
      soundEngine.play('boom', 1.0);
      for (const o of this.entities) {
        if (o !== p && !o.dead && Math.hypot(o.x - bx, o.y - by) < 130) {
          this.hitEntity(o, 95, p);
        }
      }
      const nearSpot = this.nearestBreachable(bx, by, 120, true);
      if (nearSpot) this.breachSpot(nearSpot, true, this.playerName, true);
      this.pushOwnerSystemMsg('💥 Patlama oluşturuldu!');
      return;
    }

    if (cmd === '/rol' || cmd === '/role') {
      const roleKey = this.resolveOwnerRoleAlias(args[0] || '');
      if (!roleKey) {
        this.pushOwnerSystemMsg('Kullanım: /rol <rol_id> — Örn: /rol o5_director · /rol s682 · /rol mtf_a1');
        return;
      }
      this.performAdminAction({ type: 'set_self_role', roleId: roleKey });
      this.pushOwnerSystemMsg(`🎭 Rolün değiştirildi: ${ROLES[roleKey].n}`);
      return;
    }

    if (cmd === '/para' || cmd === '/kredi' || cmd === '/money') {
      const amt = Math.max(1, Math.min(1000000, parseInt(args[0] || '1000', 10) || 1000));
      this.grantReward(0, amt, 'Owner Kredi');
      this.pushOwnerSystemMsg(`💰 +${formatCredits(amt)} eklendi! Toplam: ${formatCredits(this.progression.credits)}`);
      return;
    }

    if (cmd === '/xp') {
      const amt = Math.max(1, Math.min(500000, parseInt(args[0] || '500', 10) || 500));
      this.grantReward(amt, 0, 'Owner XP');
      this.pushOwnerSystemMsg(`✨ +${amt} XP eklendi! Mevcut: LV.${this.progression.level}`);
      return;
    }

    if (cmd === '/level' || cmd === '/seviye') {
      const target = Math.max(1, Math.min(60, parseInt(args[0] || '10', 10) || 10));
      const updated = setOwnerLevel(this.progression, target);
      this.setProgression(updated);
      soundEngine.play('heal', 0.85);
      this.pushOwnerSystemMsg(`👑 Seviyen LV.${updated.level} olarak ayarlandı!`);
      return;
    }

    if (cmd === '/hepsiniac' || cmd === '/unlockall') {
      const updated = unlockAllItems(this.progression);
      this.setProgression(updated);
      soundEngine.play('heal', 0.9);
      this.toast('👑 Tüm karakterler, silahlar, RP eşyaları ve kozmetikler açıldı!');
      this.pushOwnerSystemMsg('🔓 Owner ayrıcalığı: Tüm kilitler açıldı!');
      return;
    }

    if (cmd === '/god' || cmd === '/olumsuz') {
      this.performAdminAction({ type: 'toggle_godmode' });
      this.pushOwnerSystemMsg(`🛡️ Tanrı Modu: ${this.godMode ? 'AÇIK' : 'KAPALI'}`);
      return;
    }

    if (cmd === '/heal' || cmd === '/can') {
      if (args[0]?.toLowerCase() === 'all' || args[0]?.toLowerCase() === 'herkes') {
        this.healAllEntitiesLocal(true);
        this.pushOwnerSystemMsg('💚 Herkes tamamen iyileştirildi!');
      } else {
        p.dead = false;
        p.hp = p.mhp;
        p.armor = Math.max(p.maxArmor, p.armor);
        p.stam = 100;
        this.spectateTarget = null;
        soundEngine.play('heal', 0.8);
        this.pushOwnerSystemMsg('💚 Can, zırh ve stamina fullendi!');
      }
      return;
    }

    if (cmd === '/supply' || cmd === '/techizat') {
      this.performAdminAction({ type: 'admin_supply' });
      this.pushOwnerSystemMsg('🎒 Tam teçhizat ve O5 kartı verildi!');
      return;
    }

    if (cmd === '/hiz' || cmd === '/speed') {
      p.adrenTimer = 30;
      p.buff = 30;
      p.stam = 100;
      soundEngine.play('adren', 0.8);
      this.pushOwnerSystemMsg('⚡ 30 sn süper hız takviyesi aktif!');
      return;
    }

    if (cmd === '/clear' || cmd === '/temizle') {
      this.clearLocalAiBots();
      this.pushOwnerSystemMsg('🧹 Tüm botlar/NPC’ler temizlendi.');
      return;
    }

    if (cmd === '/killscp' || cmd === '/scpsil') {
      let count = 0;
      for (const e of this.entities) {
        if (!e.dead && e.team === 'S' && e !== p) {
          this.hitEntity(e, 99999, p);
          count++;
        }
      }
      this.pushOwnerSystemMsg(`☠️ ${count} SCP etkisizleştirildi.`);
      return;
    }

    if (cmd === '/breach' || cmd === '/kir') {
      this.setAllBreaches(true);
      this.pushOwnerSystemMsg('💥 Tüm havalandırma ve zayıf duvarlar kırıldı.');
      return;
    }

    if (cmd === '/repair' || cmd === '/onar') {
      this.setAllBreaches(false);
      this.pushOwnerSystemMsg('🧱 Tüm duvarlar ve havalandırmalar onarıldı.');
      return;
    }

    if (cmd === '/warhead' || cmd === '/baslik') {
      const mode = (args[0] || 'start').toLowerCase();
      const start = mode !== 'stop' && mode !== 'dur' && mode !== 'off';
      this.performAdminAction({ type: 'warhead_toggle', active: start });
      this.pushOwnerSystemMsg(start ? '☢️ Alfa Savaş Başlığı başlatıldı!' : '☢️ Alfa Savaş Başlığı durduruldu.');
      return;
    }

    if (cmd === '/tp') {
      const z = (rest || '').toLowerCase();
      const zones: Record<string, { x: number; y: number; label: string }> = {
        lobi: { x: 1800, y: 1200, label: 'Ana Lobi' },
        hcz: { x: 1800, y: 520, label: 'Ağır Muhafaza (HCZ)' },
        scp: { x: 1800, y: 520, label: 'SCP Koridoru' },
        medbay: { x: 1120, y: 1880, label: 'Medbay' },
        med: { x: 1120, y: 1880, label: 'Medbay' },
        reaktor: { x: 520, y: 1880, label: 'Nükleer Reaktör' },
        '914': { x: SCP914_POS[0], y: SCP914_POS[1], label: 'SCP-914 Odası' },
        helipad: { x: 1800, y: 220, label: 'Helikopter Pisti' },
        cikis: { x: EXIT_POS[0], y: EXIT_POS[1], label: 'Acil Kaçış' },
        exit: { x: EXIT_POS[0], y: EXIT_POS[1], label: 'Acil Kaçış' },
        kaos: { x: 3080, y: 2040, label: 'Kaos Sığınağı' },
        d: { x: 2050, y: 1880, label: 'Sınıf-D Bölümü' },
      };
      const dest = zones[z];
      if (!dest) {
        this.pushOwnerSystemMsg('Kullanım: /tp <lobi|hcz|medbay|reaktor|914|helipad|cikis|kaos|d>');
        return;
      }
      this.performAdminAction({ type: 'teleport_zone', x: dest.x, y: dest.y, label: dest.label });
      this.pushOwnerSystemMsg(`🧭 Işınlanıldı: ${dest.label}`);
      return;
    }
  }

  private setAllBreaches(breached: boolean): void {
    for (const b of this.breachables) {
      if (breached) {
        if (!b.breached) this.breachSpot(b, false, this.playerName, false);
      } else {
        b.breached = false;
        b.wallRect.breached = false;
        b.mesh.visible = true;
        b.debrisMesh.visible = false;
      }
    }
    this.toast(breached ? '💥 Tüm havalandırma ve zayıf duvarlar kırıldı!' : '🧱 Tüm ihlal noktaları onarıldı!');
  }

  private healAllEntitiesLocal(includeSelf: boolean): void {
    for (const e of this.entities) {
      if (e.dead) continue;
      if (!includeSelf && e === this.player) continue;
      e.hp = e.mhp;
      e.armor = e.maxArmor;
      if (e === this.player) {
        e.stam = 100;
        soundEngine.play('heal', 0.75);
      }
    }
    if (includeSelf) this.toast('💚 Tüm yaşayan birimler iyileştirildi!');
  }

  private triggerReinforcementWave(): void {
    const isMtf = this.waveNum % 2 === 0;
    this.waveNum++;
    this.nextWave = this.roundTime + 120;
    const mtfSquad: RoleId[] = [
      'mtf',
      'mtf_e11',
      'mtf_b7',
      'mtf_a1',
      'mtf_z9',
      'mtf_e10',
      'mtf_t90',
      'mtf_i10',
      'mtf_k10',
      'mtf_x8',
      'mtf_s9',
      'mtf_o1',
      'mtf_nu7h',
      'medic',
    ];
    const chaosSquad: RoleId[] = [
      'chaos',
      'chaos_heavy',
      'chaos_sniper',
      'chaos_engineer',
      'chaos_medic',
      'chaos_pyro',
      'chaos_exec',
    ];
    const pickWaveRole = (): RoleId =>
      isMtf
        ? mtfSquad[(Math.random() * mtfSquad.length) | 0]
        : chaosSquad[(Math.random() * chaosSquad.length) | 0];
    const roleKey: RoleId = pickWaveRole();
    this.toast(isMtf ? '🚁 MTF Destek Timleri tesise ulaştı!' : '🚙 Kaos İsyanı ağır takviyesi geldi!');
    if (this.isBotAuthority && (this.botConfig.enabled || this.entities.some((e) => e.isBot))) {
      for (let i = 0; i < 4; i++) this.spawnNpc(pickWaveRole());
    }

    if (this.player && this.player.dead) {
      const fresh = this.createEntity(roleKey, undefined, false);
      Object.assign(this.player, fresh);
      this.player.p = true;
      this.player.nd = 2;
      this.player.stam = 100;
      this.spectateTarget = null;
      this.flash = 0.3;
      this.yaw = 0;
      this.rebuildPlayerArms(roleKey);
      this.toast(`✅ Yeniden doğdun: ${ROLES[roleKey].n}`);
    }
  }

  public performAdminAction(action: AdminAction): void {
    if (!this.isHost) {
      this.toast('🔒 Bu işlem için sunucu sahibi yetkisi gerekir.');
      return;
    }

    // Self-targeted tactical admin actions always execute locally (and sync via player_state)
    if (action.type === 'toggle_godmode') {
      this.godMode = !this.godMode;
      if (this.godMode && this.player) {
        this.player.dead = false;
        this.player.hp = this.player.mhp;
        this.player.armor = this.player.maxArmor;
        this.player.stam = 100;
        this.spectateTarget = null;
      }
      this.toast(this.godMode ? '🛡️ Tanrı Modu AÇIK (Ölümsüzlük & Sınırsız Dayanıklılık)' : '🛡️ Tanrı Modu KAPALI');
      this.pushHudSnapshot();
      return;
    }
    if (action.type === 'admin_supply') {
      const p = this.player;
      if (p) {
        p.dead = false;
        p.hp = p.mhp;
        p.maxArmor = Math.max(100, p.maxArmor);
        p.armor = p.maxArmor;
        p.stam = 100;
        p.card = 4;
        p.medkits = 3;
        p.adrenaline = 3;
        p.nd = 3;
        p.rl = 0;
        for (const wId of p.weapons) {
          p.weaponMags[wId] = WEAPONS[wId].mag;
          p.weaponRes[wId] = WEAPONS[wId].mag * 5;
        }
        if (p.w) {
          p.mag = WEAPONS[p.w].mag;
          p.res = WEAPONS[p.w].mag * 5;
        }
        this.spectateTarget = null;
        soundEngine.play('pick', 0.75);
        this.toast('🎒 Yönetici Teçhizatı: O5 Kart (Lv.4), Tam Can/Zırh & Mühimmat!');
      }
      this.pushHudSnapshot();
      return;
    }
    if (action.type === 'set_self_role') {
      this.applySelfRoleSwitch(action.roleId);
      this.pushHudSnapshot();
      return;
    }
    if (action.type === 'give_weapon') {
      const p = this.player;
      if (p) {
        if (!isUnlocked(this.progression, 'weapon', action.weaponId)) {
          const req = getUnlockReq('weapon', action.weaponId);
          this.toast(
            `🔒 ${WEAPONS[action.weaponId].n} kilitli! (Lv.${req.level} · ${formatCredits(req.price)})`
          );
          this.pushHudSnapshot();
          return;
        }
        p.dead = false;
        p.melee = false;
        this.equipWeapon(p, action.weaponId);
        p.res = WEAPONS[action.weaponId].mag * 5;
        p.weaponRes[action.weaponId] = p.res;
        soundEngine.play('pick', 0.7);
        this.toast(`🔫 Silah verildi: ${WEAPONS[action.weaponId].n}`);
      }
      this.pushHudSnapshot();
      return;
    }
    if (action.type === 'teleport_zone') {
      const p = this.player;
      if (p) {
        const [tx, ty] = !this.hitWall(action.x, action.y, p.r)
          ? [action.x, action.y]
          : this.findClearSpot([action.x - 65, action.y - 65, 130, 130]);
        p.dead = false;
        p.x = tx;
        p.y = ty;
        p.px = tx;
        p.py = ty;
        this.spectateTarget = null;
        soundEngine.play('flash', 0.6);
        this.toast(`🧭 Işınlanıldı: ${action.label}`);
      }
      this.pushHudSnapshot();
      return;
    }

    if (this.roomInfo && this.net.connected) {
      this.net.sendAdminAction(action);
      return;
    }

    // Solo / Local host execution
    if (action.type === 'set_rp_phase') {
      this.rpPhase = action.rpPhase;
      this.toast(`🎭 RP Fazı: ${action.rpPhase}`);
    } else if (action.type === 'set_bots') {
      this.botConfig = {
        enabled: action.botCount > 0,
        count: action.botCount,
        difficulty: action.botDifficulty,
      };
      this.syncLocalBotsToTargetCount(action.botCount);
      this.toast(`🤖 Botlar güncellendi: ${action.botCount} (${action.botDifficulty})`);
    } else if (action.type === 'spawn_bot') {
      const qty = Math.max(1, Math.min(10, action.count || 1));
      for (let i = 0; i < qty; i++) this.spawnNpc(action.roleId);
      this.toast(`🤖 Bot eklendi: ${qty}x ${ROLES[action.roleId].n}`);
    } else if (action.type === 'clear_bots') {
      this.clearLocalAiBots();
      this.toast('🧹 Tüm botlar temizlendi.');
    } else if (action.type === 'doors_all') {
      this.doorsOverride = action.open ? 'open' : 'locked';
      this.toast(action.open ? '🔓 Tüm kapılar açıldı!' : '🔒 Tüm kapılar kilitlendi!');
    } else if (action.type === 'doors_mode') {
      this.doorsOverride = action.mode;
      this.toast(
        action.mode === 'open'
          ? '🔓 Kapılar: Tümünü Aç'
          : action.mode === 'locked'
            ? '🔒 Kapılar: Tümünü Kilitle'
            : '🔑 Kapılar: Otomatik Kart Modu'
      );
    } else if (action.type === 'warhead_toggle') {
      if (action.active && !this.warhead && !this.detonated) {
        this.warhead = 90;
        this.warheadAuto = false;
        this.toast('☢️ Alfa Savaş Başlığı başlatıldı!');
      } else if (!action.active && this.warhead > 0) {
        this.warhead = 0;
        this.toast('☢️ Alfa Savaş Başlığı durduruldu.');
      }
    } else if (action.type === 'set_auto_breach') {
      this.autoBreach = action.enabled;
      this.toast(action.enabled ? '⚠️ Otomatik ihlal açıldı.' : '🛡️ Otomatik ihlal kapatıldı.');
    } else if (action.type === 'spawn_wave') {
      this.triggerReinforcementWave();
    } else if (action.type === 'breach_all') {
      this.setAllBreaches(action.breached);
    } else if (action.type === 'heal_all') {
      this.healAllEntitiesLocal(true);
    } else if (action.type === 'heal_player' && action.clientId === 'self' && this.player) {
      this.player.dead = false;
      this.player.hp = this.player.mhp;
      this.player.armor = this.player.maxArmor;
      this.player.stam = 100;
      soundEngine.play('heal', 0.75);
      this.toast('💚 Kendini iyileştirdin.');
    } else if (action.type === 'slay_player' && action.clientId === 'self' && this.player) {
      const wasGod = this.godMode;
      this.godMode = false;
      this.hitEntity(this.player, 99999, null, 'Yönetici');
      this.godMode = wasGod;
    } else if (action.type === 'announce') {
      const msg = `📢 ${action.text.trim()}`;
      this.announcement = { text: msg, until: performance.now() / 1000 + 6 };
      this.pushChatMessage({
        id: this.feedId++,
        sender: 'YÖNETİCİ',
        roleName: 'Tesis Anonsu',
        team: 'SYS',
        channel: 'system',
        text: msg,
        at: Date.now(),
      });
    } else if (action.type === 'restart_round') {
      this.restartCurrentRound(false);
    }
    this.pushHudSnapshot();
  }

  private applySelfRoleSwitch(roleId: RoleId): void {
    const p = this.player;
    if (!p) return;
    const keepPos = !p.dead;
    const px = p.x;
    const py = p.y;
    const fresh = this.createEntity(roleId, undefined, false);
    if (keepPos && !this.hitWall(px, py, fresh.r)) {
      fresh.x = px;
      fresh.y = py;
    }
    fresh.p = true;
    fresh.nd = Math.max(fresh.nd, fresh.team === 'F' || fresh.team === 'C' ? 2 : 0);
    fresh.stam = 100;
    if (p.mesh) {
      this.scene.remove(p.mesh);
      p.mesh = undefined;
      p.parts = undefined;
    }
    Object.assign(p, fresh);
    this.spectateTarget = null;
    this.rebuildPlayerArms(roleId);
    this.ensurePlayerRigMesh();
    soundEngine.play('pick', 0.7);
    this.toast(`🎭 Rol değiştirildi: ${ROLES[roleId].n}`);
  }

  private convertRandomBotsToRole(roleId: RoleId, count: number, spawnMissing: boolean): number {
    const candidates = this.entities.filter((e) => e.isBot && !e.dead && e.k !== roleId);
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const toConvert = candidates.slice(0, count);
    let totalChanged = 0;

    for (const bot of toConvert) {
      const bx = bot.x;
      const by = bot.y;
      const bLdx = bot.ldx;
      const bLdy = bot.ldy;
      const bRotY = bot.mesh?.rotation.y ?? 0;
      const bId = bot.id;
      const bName = bot.name;
      const oldMesh = bot.mesh;
      const oldPool = bot.pool;
      if (oldMesh) {
        this.scene.remove(oldMesh);
        const idx = this.entityMeshes.indexOf(oldMesh);
        if (idx >= 0) this.entityMeshes.splice(idx, 1);
      }
      if (oldPool) this.scene.remove(oldPool);

      const fresh = this.createEntity(roleId, undefined, true);
      fresh.id = bId;
      fresh.name = bName;
      if (!this.hitWall(bx, by, fresh.r)) {
        fresh.x = bx;
        fresh.y = by;
        fresh.px = bx;
        fresh.py = by;
      }
      fresh.ldx = bLdx;
      fresh.ldy = bLdy;
      Object.assign(bot, fresh);
      const built = buildCharacterModel(roleId, {
        weaponId: bot.w,
        isSoftwareGl: this.isSoftwareGl,
        seed: bot.id * 0.37,
      });
      built.root.position.set(bot.x * SC, 0, bot.y * SC);
      built.root.rotation.y = bRotY;
      this.scene.add(built.root);
      this.entityMeshes.push(built.root);
      bot.mesh = built.root;
      bot.parts = built.parts;
      this.spawnParticles(bot.x, bot.y, 1.1, ROLES[roleId].t === 'C' ? 0x22c55e : 0x38bdf8, 8);
      totalChanged++;
    }

    if (spawnMissing && totalChanged < count) {
      const extra = count - totalChanged;
      for (let i = 0; i < extra; i++) {
        const ent = this.spawnNpc(roleId);
        this.spawnParticles(ent.x, ent.y, 1.1, ROLES[roleId].t === 'C' ? 0x22c55e : 0x38bdf8, 8);
        totalChanged++;
      }
    }

    return totalChanged;
  }

  private toast(text: string): void {
    this.toasts.push({ text, at: performance.now() / 1000 });
    if (this.toasts.length > 6) this.toasts.shift();
  }

  private findClearSpot(zoneKey: ZoneId | SpotId | [number, number, number, number]): [number, number] {
    let rect: [number, number, number, number];
    if (Array.isArray(zoneKey)) {
      rect = zoneKey;
    } else {
      const z = (ZONES as Record<string, { x: number; y: number; w: number; h: number }>)[zoneKey];
      rect = z ? [z.x, z.y, z.w, z.h] : SPOTS[zoneKey as SpotId];
    }

    for (let i = 0; i < 80; i++) {
      const x = rect[0] + 34 + Math.random() * Math.max(16, rect[2] - 68);
      const y = rect[1] + 34 + Math.random() * Math.max(16, rect[3] - 68);
      if (!this.hitWall(x, y, 16)) return [x, y];
    }
    return [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2];
  }

  private hitWall(x: number, y: number, r: number, forSight = false): boolean {
    if (x < r || y < r || x > MAP_WIDTH - r || y > MAP_HEIGHT - r) return true;
    for (const w of this.walls) {
      if (w.breached) continue;
      if (forSight && (w.topY ?? 4.0) < 1.35) continue;
      if (x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h) return true;
    }
    for (const d of this.doors) {
      if (!d.open && x + r > d.x && x - r < d.x + d.w && y + r > d.y && y - r < d.y + d.h) return true;
    }
    return false;
  }

  private nearestBreachable(
    x: number,
    y: number,
    maxDist: number,
    onlyIntact = true
  ): BreachableSpot | null {
    let best: BreachableSpot | null = null;
    let bestD = maxDist;
    for (const b of this.breachables) {
      if (onlyIntact && b.breached) continue;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const d = Math.hypot(cx - x, cy - y);
      if (d <= bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private breachSpot(
    spot: BreachableSpot,
    fx = true,
    actorName?: string,
    broadcast = true
  ): void {
    if (spot.breached) return;
    spot.breached = true;
    spot.wallRect.breached = true;
    spot.mesh.visible = false;
    spot.debrisMesh.visible = true;

    const cx = spot.x + spot.w / 2;
    const cy = spot.y + spot.h / 2;
    if (fx) {
      if (spot.kind === 'wall') {
        const boom = new THREE.Mesh(
          new THREE.SphereGeometry(1, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xff9a33, transparent: true, opacity: 0.85 })
        );
        boom.position.set(cx * SC, 1.5, cy * SC);
        this.scene.add(boom);
        this.booms.push({ mesh: boom, l: 0.4 });
        this.spawnParticles(cx, cy, 1.4, 0xffaa33, 12);
        this.spawnParticles(cx, cy, 1.4, 0x444444, 8);
        this.boomLight.position.set(cx * SC, 2.4, cy * SC);
        this.boomLight.intensity = 7;
        soundEngine.play('boom', 1.0, this.player ? Math.hypot(cx - this.player.x, cy - this.player.y) : 0);
        this.toast(`💥 ${actorName ? `${actorName}: ` : ''}${spot.label} patlatıldı!`);
        this.alertNearbyScps(cx, cy, 850);
      } else {
        this.spawnParticles(cx, cy, 1.1, 0x38bdf8, 6);
        soundEngine.play('door', 0.8, this.player ? Math.hypot(cx - this.player.x, cy - this.player.y) : 0);
        this.toast(`🔧 ${spot.label} açıldı!`);
        this.alertNearbyScps(cx, cy, 420);
      }
      if (actorName && actorName === this.playerName && this.gameState === 'play') {
        this.grantReward(35, 70, 'İhlal Bonusu');
      }
    }

    if (broadcast && this.roomInfo && this.net.connected) {
      this.net.sendWallBreach(spot.id);
    }
  }

  private canBreakVent(e: Pick<GameEntity, 'k' | 'team'> | null | undefined): boolean {
    return !!e && (e.team === 'C' || e.k === 'd' || e.team === 'D');
  }

  private isHumanLookingAt(
    observer: GameEntity,
    target: GameEntity,
    minDot: number,
    maxRange: number
  ): boolean {
    const dx = target.x - observer.x;
    const dy = target.y - observer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1 || dist > maxRange) return false;
    const lookX = observer === this.player ? -Math.sin(this.yaw) : observer.ldx;
    const lookY = observer === this.player ? -Math.cos(this.yaw) : observer.ldy;
    const dot = (dx * lookX + dy * lookY) / dist;
    return dot >= minDot && this.los(observer.x, observer.y, target.x, target.y);
  }

  private alertNearbyScps(
    x: number,
    y: number,
    baseRadius: number,
    source?: GameEntity | null
  ): void {
    for (const s of this.entities) {
      if (!s.isBot || s.dead || s.team !== 'S') continue;
      const mult = s.k === 's939' ? 1.55 : s.k === 's023' || s.k === 's096' ? 1.25 : 1.0;
      const dist = Math.hypot(s.x - x, s.y - y);
      if (dist <= baseRadius * mult) {
        s.heardX = x;
        s.heardY = y;
        s.heardTimer = Math.max(s.heardTimer, 7.5);
        if (
          source &&
          !source.dead &&
          this.isEntityHostile(s, source) &&
          dist < 260 &&
          !s.cachedTargetId
        ) {
          s.lastSeenX = source.x;
          s.lastSeenY = source.y;
          s.lastSeenTimer = Math.max(s.lastSeenTimer, 3.5);
        }
      }
    }
  }

  private steerToward(
    e: GameEntity,
    targetX: number,
    targetY: number,
    speedScale = 1,
    weaveOffset = 0
  ): void {
    const dx = targetX - e.x;
    const dy = targetY - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    let baseAngle = Math.atan2(dy, dx) + weaveOffset;

    if (!e.noclip) {
      const probe = e.r + 20;
      const testBlocked = (ang: number) =>
        this.hitWall(e.x + Math.cos(ang) * probe, e.y + Math.sin(ang) * probe, e.r);

      if (testBlocked(baseAngle)) {
        const b = e.steerBias >= 0 ? 1 : -1;
        const offsets = [0.52 * b, -0.52 * b, 1.02 * b, -1.02 * b, 1.48 * b, -1.48 * b];
        let found = false;
        for (const off of offsets) {
          if (!testBlocked(baseAngle + off)) {
            baseAngle += off;
            found = true;
            break;
          }
        }
        if (!found) {
          baseAngle += Math.PI * 0.75 * b;
        }
      }
    }

    const ux = Math.cos(baseAngle);
    const uy = Math.sin(baseAngle);
    e.mx = ux * speedScale;
    e.my = uy * speedScale;
    if (dist > 4) {
      e.ldx = ux;
      e.ldy = uy;
    }
  }

  private isSecurityOrMtf(k: RoleId): boolean {
    return k === 'guard' || k === 'mtf' || k.startsWith('mtf_');
  }

  private isInDClassWard(e: { x: number; y: number }): boolean {
    const z = ZONES.DBL;
    return e.x >= z.x && e.x <= z.x + z.w && e.y >= z.y && e.y <= z.y + z.h;
  }

  private los(ax: number, ay: number, bx: number, by: number): boolean {
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.min(20, Math.ceil(dist / 26));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.hitWall(ax + (bx - ax) * t, ay + (by - ay) * t, 2, true)) return false;
    }
    return true;
  }

  private isEntityHostile(a: GameEntity, b: GameEntity): boolean {
    if (a.team === b.team) return false;
    // Escaped Class-D vs Foundation Security/MTF: immediate kill-on-sight once D-Class leaves ward (bot or player)
    if (a.k === 'd' && b.team === 'F') {
      if (a.aggroId === b.id || b.aggroId === a.id) return true;
      if (this.isSecurityOrMtf(b.k)) {
        return !!(a.escapedWard || !this.isInDClassWard(a) || a.w);
      }
      return false;
    }
    if (b.k === 'd' && a.team === 'F') {
      if (a.aggroId === b.id || b.aggroId === a.id) return true;
      if (this.isSecurityOrMtf(a.k)) {
        return !!(b.escapedWard || !this.isInDClassWard(b) || b.w);
      }
      return false;
    }
    // In RP Safe phase, remaining Foundation & Class-D hold fire unless explicitly aggroed
    if (this.rpPhase === 'safe') {
      const aHuman = a.team === 'F' || a.team === 'D';
      const bHuman = b.team === 'F' || b.team === 'D';
      if (aHuman && bHuman) {
        return a.aggroId === b.id || b.aggroId === a.id;
      }
    }
    if (a.team === 'D' || b.team === 'D') return a.team === 'S' || b.team === 'S';
    return true;
  }

  private isRemoteHostile(aTeam: TeamId, bTeam: TeamId): boolean {
    if (this.roomInfo?.friendlyFire) return true;
    if (aTeam === bTeam) return false;
    if (this.rpPhase === 'safe' && (aTeam === 'F' || aTeam === 'D') && (bTeam === 'F' || bTeam === 'D')) {
      return false;
    }
    if (aTeam === 'D' || bTeam === 'D') return aTeam === 'S' || bTeam === 'S';
    return true;
  }

  private createEntity(k: RoleId, zoneOverride?: ZoneId | SpotId, isBot = false): GameEntity {
    const role = ROLES[k];
    let spawnTarget: ZoneId | SpotId | [number, number, number, number] = zoneOverride || role.z;
    if (!zoneOverride && role.t === 'S') {
      if (!isBot) {
        spawnTarget = 'HCZ_SPINE';
      } else if (k === 's106') {
        spawnTarget = [185, 430, 195, 175];
      } else if (k === 's049') {
        spawnTarget = [435, 430, 185, 175];
      } else if (k === 's008') {
        spawnTarget = [675, 430, 185, 175];
      } else if (k === 's035') {
        spawnTarget = [915, 430, 185, 175];
      } else if (k === 's055') {
        spawnTarget = [1155, 430, 195, 175];
      } else if (k === 's173') {
        spawnTarget = [2245, 430, 175, 175];
      } else if (k === 's096') {
        spawnTarget = [2475, 430, 175, 175];
      } else if (k === 's682') {
        spawnTarget = [2705, 430, 215, 175];
      } else if (k === 's939') {
        spawnTarget = [2975, 430, 175, 175];
      } else if (k === 's023') {
        spawnTarget = [3200, 430, 175, 175];
      } else {
        spawnTarget = [2705, 430, 215, 175];
      }
    }
    const [x, y] = this.findClearSpot(spawnTarget);
    const id = this.nextEntityId++;
    const botIndex = this.botSpawnSeq++;
    const ent: GameEntity = {
      id,
      name: isBot ? pickBotName(k, botIndex) : this.playerName,
      isBot,
      k,
      team: role.t,
      x,
      y,
      r: role.t === 'S' ? 12 : 9,
      hp: role.hp,
      mhp: role.hp,
      armor: role.armor || 0,
      maxArmor: Math.max(role.armor || 0, 75),
      sp: role.sp,
      card: role.card,
      rng: role.rng || 0,
      dmg: role.dmg || 0,
      acd: role.acd || 0.5,
      melee: !!role.melee,
      noclip: !!role.noclip,
      cd: 0,
      buff: 0,
      dash: 0,
      ab: 0,
      ldx: 1,
      ldy: 0,
      mx: 0,
      my: 0,
      wt: 0,
      tx: x,
      ty: y,
      goalNodeId: pickBotGoalNode(k, role.card, this.roundTime, id),
      aiCd: Math.random() * 0.16,
      cachedTargetId: null,
      aggroId: null,
      lastSeenX: x,
      lastSeenY: y,
      lastSeenTimer: 0,
      heardX: x,
      heardY: y,
      heardTimer: 0,
      stuckTimer: 0,
      stuckX: x,
      stuckY: y,
      steerBias: id % 2 === 0 ? 1 : -1,
      scpAlert: 0,
      dead: false,
      rt: 0,
      dtAnim: 0,
      dk: 0,
      kx: 0,
      ky: 0,
      px: x,
      py: y,
      ph: 0,
      at: 0,
      kick: 0,
      mz: 0,
      rl: 0,
      w: null,
      weapons: [],
      weaponMags: {},
      weaponRes: {},
      activeSlot: 0,
      mag: 0,
      res: 0,
      nd: 0,
      ncd: 0,
      medkits:
        k === 'medic' || k === 'chaos_medic'
          ? 3
          : [
                'mtf',
                'mtf_e11',
                'mtf_b7',
                'mtf_a1',
                'mtf_z9',
                'mtf_e10',
                'mtf_t90',
                'mtf_i10',
                'mtf_k10',
                'mtf_x8',
                'mtf_s9',
                'mtf_o1',
                'mtf_nu7h',
                'o5_director',
                'engineer',
                'guard',
                'chaos',
                'chaos_heavy',
                'chaos_sniper',
                'chaos_engineer',
                'chaos_pyro',
                'chaos_exec',
                'sci',
              ].includes(k)
            ? 1
            : 0,
      adrenaline:
        k === 'medic' || k === 'chaos_medic' || k === 'mtf_a1' || k === 'mtf_i10' || k === 'mtf_s9' || k === 'mtf_o1'
          ? 2
          : [
                'mtf',
                'mtf_e11',
                'mtf_b7',
                'mtf_z9',
                'mtf_e10',
                'mtf_t90',
                'mtf_k10',
                'mtf_x8',
                'mtf_nu7h',
                'o5_director',
                'chaos',
                'chaos_heavy',
                'chaos_sniper',
                'chaos_engineer',
                'chaos_pyro',
                'chaos_exec',
                'd_veteran',
              ].includes(k)
            ? 1
            : 0,
      adrenTimer: 0,
      opticShieldTimer: 0,
      emote: null,
      emoteTimer: 0,
      crouch: false,
      stam: 100,
      bob: 0,
      spr: false,
      p: !isBot,
      nt: 0,
      gone: false,
      escapedWard: false,
      huntTargetId: null,
      animState: createCharacterAnimState(),
    };

    const defW = ROLE_DEFAULT_WEAPON[k];
    if (defW) {
      let w: WeaponId = defW;
      const r = Math.random();
      if (k === 'mtf') {
        if (r < 0.22) w = 'scar';
        else if (r < 0.42) w = 'g36c';
        else if (r < 0.6) w = 'p90';
        else if (r < 0.76) w = 'dmr';
        else if (r < 0.88) w = 'sniper';
      } else if (k === 'mtf_e11') {
        if (r < 0.25) w = 'p90';
        else if (r < 0.45) w = 'mp7';
        else if (r < 0.65) w = 'vector';
        else if (r < 0.82) w = 'famas';
        else if (r < 0.92) w = 'aug';
        else w = 'g36c';
      } else if (k === 'mtf_b7') {
        if (r < 0.28) w = 'spas12';
        else if (r < 0.48) w = 'm1014';
        else if (r < 0.68) w = 'aa12';
        else if (r < 0.86) w = 'scar';
        else w = 'g36c';
      } else if (k === 'mtf_a1') {
        if (r < 0.22) w = 'scar';
        else if (r < 0.4) w = 'plasma_rifle';
        else if (r < 0.56) w = 'tesla';
        else if (r < 0.72) w = 'railgun';
        else if (r < 0.86) w = 'barrett';
        else w = 'm200';
      } else if (k === 'mtf_z9') {
        if (r < 0.24) w = 'smg';
        else if (r < 0.44) w = 'mp7';
        else if (r < 0.64) w = 'm1014';
        else if (r < 0.82) w = 'spas12';
        else w = 'p90';
      } else if (k === 'mtf_e10') {
        if (r < 0.24) w = 'vector';
        else if (r < 0.46) w = 'asval';
        else if (r < 0.66) w = 'mp7';
        else if (r < 0.84) w = 'aug';
        else w = 'dmr';
      } else if (k === 'mtf_t90') {
        if (r < 0.28) w = 'scar';
        else if (r < 0.5) w = 'aa12';
        else if (r < 0.7) w = 'lmg';
        else if (r < 0.85) w = 'tesla';
        else w = 'plasma_rifle';
      } else if (k === 'mtf_i10') {
        if (r < 0.26) w = 'rifle';
        else if (r < 0.48) w = 'famas';
        else if (r < 0.68) w = 'g36c';
        else if (r < 0.84) w = 'asval';
        else w = 'dmr';
      } else if (k === 'mtf_k10') {
        if (r < 0.24) w = 'p90';
        else if (r < 0.44) w = 'asval';
        else if (r < 0.64) w = 'plasma_rifle';
        else if (r < 0.82) w = 'tesla';
        else w = 'railgun';
      } else if (k === 'mtf_x8') {
        if (r < 0.34) w = 'lmg';
        else if (r < 0.56) w = 'scar';
        else if (r < 0.76) w = 'm1014';
        else if (r < 0.88) w = 'aa12';
        else w = 'minigun';
      } else if (k === 'mtf_s9') {
        if (r < 0.26) w = 'aug';
        else if (r < 0.48) w = 'g36c';
        else if (r < 0.68) w = 'scar';
        else if (r < 0.84) w = 'm200';
        else w = 'barrett';
      } else if (k === 'chaos') {
        if (r < 0.18) w = 'lmg';
        else if (r < 0.34) w = 'famas';
        else if (r < 0.5) w = 'spas12';
        else if (r < 0.64) w = 'm1014';
        else if (r < 0.78) w = 'aa12';
        else if (r < 0.9) w = 'vector';
        else w = 'minigun';
      } else if (k === 'chaos_heavy') {
        if (r < 0.45) w = 'lmg';
        else if (r < 0.76) w = 'minigun';
        else w = 'aa12';
      } else if (k === 'chaos_sniper') {
        if (r < 0.32) w = 'sniper';
        else if (r < 0.56) w = 'm200';
        else if (r < 0.76) w = 'barrett';
        else if (r < 0.9) w = 'asval';
        else w = 'dmr';
      } else if (k === 'chaos_engineer') {
        if (r < 0.28) w = 'm1014';
        else if (r < 0.5) w = 'spas12';
        else if (r < 0.7) w = 'aa12';
        else if (r < 0.85) w = 'tesla';
        else w = 'ak';
      } else if (k === 'chaos_medic') {
        if (r < 0.32) w = 'vector';
        else if (r < 0.54) w = 'famas';
        else if (r < 0.74) w = 'mp7';
        else if (r < 0.88) w = 'p90';
        else w = 'smg';
      } else if (k === 'chaos_pyro') {
        if (r < 0.32) w = 'scar';
        else if (r < 0.58) w = 'aug';
        else if (r < 0.8) w = 'lmg';
        else w = 'm1014';
      } else if (k === 'o5_director') {
        w = r < 0.4 ? 'scar' : r < 0.72 ? 'railgun' : 'plasma_rifle';
      } else if (k === 'engineer') {
        w = r < 0.5 ? 'smg' : 'm1014';
      } else if (k === 'mtf_o1') {
        w = r < 0.4 ? 'p90' : r < 0.72 ? 'm200' : 'plasma_rifle';
      } else if (k === 'mtf_nu7h') {
        w = r < 0.45 ? 'lmg' : r < 0.75 ? 'minigun' : 'bar';
      } else if (k === 'chaos_exec') {
        w = r < 0.45 ? 'asval' : r < 0.78 ? 'thompson' : 'ak';
      } else if (k === 'd_veteran') {
        w = r < 0.55 ? 'm1911' : 'tt33';
      } else if (k === 'guard') {
        if (r < 0.2) w = 'smg';
        else if (r < 0.38) w = 'usp_silenced';
        else if (r < 0.56) w = 'revolver';
        else if (r < 0.74) w = 'm1014';
        else if (r < 0.88) w = 'shotgun';
      }
      this.equipWeapon(ent, w);
      if (
        [
          'medic',
          'mtf',
          'mtf_e11',
          'mtf_b7',
          'mtf_a1',
          'mtf_z9',
          'mtf_e10',
          'mtf_t90',
          'mtf_i10',
          'mtf_k10',
          'mtf_x8',
          'mtf_s9',
          'mtf_o1',
          'mtf_nu7h',
          'o5_director',
          'engineer',
          'chaos',
          'chaos_heavy',
          'chaos_sniper',
          'chaos_engineer',
          'chaos_medic',
          'chaos_pyro',
          'chaos_exec',
        ].includes(k)
      ) {
        const sidearm: WeaponId =
          k === 'chaos' ||
          k === 'chaos_sniper' ||
          k === 'chaos_engineer' ||
          k === 'chaos_pyro' ||
          k === 'chaos_exec' ||
          k === 'o5_director' ||
          k === 'mtf_a1' ||
          k === 'mtf_o1' ||
          k === 'mtf_b7' ||
          k === 'mtf_t90' ||
          k === 'mtf_i10' ||
          k === 'mtf_x8' ||
          k === 'mtf_nu7h'
            ? 'deagle'
            : k === 'mtf_e11' || k === 'mtf_e10' || k === 'mtf_s9'
              ? 'usp_silenced'
              : k === 'chaos_heavy'
                ? 'revolver'
                : 'pistol';
        ent.weapons = [w, sidearm];
        ent.weaponMags[sidearm] = WEAPONS[sidearm].mag;
        ent.weaponRes[sidearm] = WEAPONS[sidearm].mag * 3;
      }
    }
    return ent;
  }

  private equipWeapon(e: GameEntity, w: WeaponId, keepAmmo = false): void {
    const q = WEAPONS[w];
    if (e.w && e.weapons.includes(e.w)) {
      e.weaponMags[e.w] = e.mag;
      e.weaponRes[e.w] = e.res;
    }

    if (!e.weapons.includes(w)) {
      if (e.weapons.length < 2) {
        e.weapons.push(w);
        e.activeSlot = e.weapons.length - 1;
      } else {
        e.weapons[e.activeSlot] = w;
      }
    } else {
      e.activeSlot = e.weapons.indexOf(w);
    }

    e.w = w;
    e.rng = q.rng;
    e.dmg = q.dmg;
    e.acd = q.cd;
    e.mag = keepAmmo && e.weaponMags[w] !== undefined ? e.weaponMags[w]! : q.mag;
    e.res = keepAmmo && e.weaponRes[w] !== undefined ? e.weaponRes[w]! : q.mag * 3;
    e.weaponMags[w] = e.mag;
    e.weaponRes[w] = e.res;
    e.rl = 0;

    if (e.parts?.weaponMount) {
      while (e.parts.weaponMount.children.length > 0) {
        e.parts.weaponMount.remove(e.parts.weaponMount.children[0]);
      }
      const gun = buildWeaponModel(w, this.isSoftwareGl, {
        pattern: e === this.player ? this.playerCosmetics.weaponPattern : undefined,
        decor: e === this.player ? this.playerCosmetics.weaponDecor : undefined,
        showLaserBeam: false,
      });
      gun.scale.setScalar(0.92);
      e.parts.weaponMount.add(gun);
    }
    if (e === this.player) {
      triggerViewmodelEquip(this.vmAnim);
    }
  }

  public switchWeaponSlot(slot: number): void {
    const p = this.player;
    if (!p || p.dead || slot < 0 || slot >= p.weapons.length) return;
    if (this.activeRpItem) {
      this.activeRpItem = null;
      this.rpItemUseTimer = 0;
      this.vmRpRoot.visible = false;
      soundEngine.play('pick', 0.45);
      this.pushHudSnapshot();
      return;
    }
    const target = p.weapons[slot];
    if (!target || target === p.w) return;
    this.equipWeapon(p, target, true);
    soundEngine.play('pick', 0.45);
  }

  public getRpKeybinds(): RpKeybinds {
    return { ...this.rpKeybinds };
  }

  public setRpKeybinds(next: RpKeybinds): void {
    this.rpKeybinds = {
      bagKey: next.bagKey.trim().toLowerCase(),
      useKey: next.useKey.trim().toLowerCase(),
      holsterKey: next.holsterKey.trim().toLowerCase(),
    };
    saveRpKeybinds(this.rpKeybinds);
    this.toast(
      `⌨️ RP tuşları güncellendi: Çanta [${formatKeyLabel(this.rpKeybinds.bagKey)}] · Kullan [${formatKeyLabel(this.rpKeybinds.useKey)}] · Bırak [${formatKeyLabel(this.rpKeybinds.holsterKey)}]`
    );
    this.pushHudSnapshot();
  }

  public clearRpDocument(): void {
    this.rpDocument = null;
    this.rpDocumentTimer = 0;
    this.pushHudSnapshot();
  }

  public getProgression(): PlayerProgression {
    return this.progression;
  }

  public setProgression(p: PlayerProgression): void {
    this.progression = p;
    this.onProgressionChange?.(p);
    this.pushHudSnapshot();
  }

  public purchaseItem(category: UnlockCategory, id: string): { ok: boolean; message: string } {
    const res = purchaseUnlock(this.progression, category, id);
    if (res.ok) {
      this.progression = res.progression;
      soundEngine.play('pick', 0.85);
      this.toast(`🛍️ ${res.message}`);
      this.onProgressionChange?.(this.progression);
      this.pushHudSnapshot();
    } else {
      this.toast(`🔒 ${res.message}`);
    }
    return { ok: res.ok, message: res.message };
  }

  public grantReward(
    xp: number,
    credits: number,
    label?: string,
    statDelta?: Partial<Pick<PlayerProgression, 'totalKills' | 'totalEscapes' | 'totalWins' | 'totalRounds'>>
  ): void {
    const res = applyProgressionReward(this.progression, xp, credits, statDelta);
    this.progression = res.progression;
    this.onProgressionChange?.(this.progression);
    if (label && (res.xpGained > 0 || res.creditsGained > 0)) {
      this.toast(`✨ ${label}: +${res.xpGained} XP · +${formatCredits(res.creditsGained)}`);
    }
    if (res.leveledUp) {
      const lastLvl = res.newLevels[res.newLevels.length - 1];
      this.levelUpBanner = { level: lastLvl, bonus: res.levelUpBonusCredits };
      this.levelUpBannerTimer = 4.2;
      soundEngine.play('heal', 0.85);
      this.toast(
        `🎉 SEVİYE ATLADIN! Lv.${lastLvl} (+${formatCredits(res.levelUpBonusCredits)} Bonus)`
      );
    }
  }

  public equipRpItem(id: RpItemId, autoUse = false): void {
    const p = this.player;
    if (!p || p.dead || this.gameState !== 'play') return;
    if (p.team === 'S') {
      this.toast('⚠️ SCP varlıkları roleplay eşyalarını kullanamaz.');
      return;
    }
    const def = RP_ITEMS[id];
    if (!def) return;
    if (!isUnlocked(this.progression, 'rp', id)) {
      const req = getUnlockReq('rp', id);
      this.toast(
        `🔒 ${def.label} kilitli! L menüsünden aç (Lv.${req.level} · ${formatCredits(req.price)})`
      );
      return;
    }
    this.zoom = false;
    this.atkOn = false;
    this.activeRpItem = id;
    this.rpItemUseTimer = 0.25;
    soundEngine.play('pick', 0.5);
    this.toast(
      `${def.icon} Eline aldın: ${def.label} (Sol Tık / ${formatKeyLabel(this.rpKeybinds.useKey)}: Kullan)`
    );
    this.pushRpFeed(`${def.icon} ${this.playerName} ${def.rpEquipText}`);
    if (autoUse) {
      this.useActiveRpItem();
    } else {
      this.pushHudSnapshot();
    }
  }

  public holsterRpItem(): void {
    if (!this.activeRpItem) return;
    this.activeRpItem = null;
    this.rpItemUseTimer = 0;
    this.rpGeigerDistM = null;
    this.rpEmfLevel = 0;
    this.vmRpRoot.visible = false;
    soundEngine.play('pick', 0.4);
    this.pushHudSnapshot();
  }

  private pushRpFeed(text: string): void {
    this.feed.push({
      id: this.feedId++,
      text,
      at: performance.now() / 1000,
    });
    if (this.feed.length > 8) this.feed.shift();
    if (this.roomInfo && this.net.connected) {
      this.net.sendChat('global', `/me ${text.replace(`${this.playerName} `, '')}`);
    }
  }

  private findNearestScpDistanceM(px: number, py: number): number | null {
    let best = Infinity;
    for (const ent of this.entities) {
      if (ent.dead || ent.team !== 'S') continue;
      const d = Math.hypot(ent.x - px, ent.y - py) * SC;
      if (d < best) best = d;
    }
    return best < Infinity ? best : null;
  }

  public useActiveRpItem(): void {
    const p = this.player;
    const id = this.activeRpItem;
    if (!p || p.dead || !id || this.gameState !== 'play') return;
    if (this.rpItemCooldown > 0) return;

    const def = RP_ITEMS[id];
    this.rpItemCooldown = def.cooldown;
    this.rpItemUseTimer = 0.65;
    soundEngine.play(def.sfx, 0.85);

    const zone = this.getZoneLabel(p.x, p.y);
    let customMsg = `${def.icon} ${this.playerName} ${def.rpUseText}`;

    switch (id) {
      case 'handcuffs': {
        let target: GameEntity | null = null;
        let best = 140;
        for (const ent of this.entities) {
          if (ent === p || ent.dead || ent.team === 'S') continue;
          const d = Math.hypot(ent.x - p.x, ent.y - p.y);
          if (d < best) {
            best = d;
            target = ent;
          }
        }
        if (target) {
          customMsg = `⛓️ ${this.playerName}, ${target.name} adlı kişiyi kelepçeleyip kontrol altına aldı.`;
          this.toast(`⛓️ ${target.name} kelepçeleme RP’si yapıldı.`);
          this.rpDocument = {
            title: 'Gözaltı Tutanağı',
            subtitle: `Memur: ${this.playerName} · ${zone}`,
            body: `Hedef: ${target.name} (${ROLES[target.k].n}) kelepçelenerek güvenlik altına alındı.`,
            tone: 'amber',
          };
          this.rpDocumentTimer = 5.5;
        } else {
          this.toast('⛓️ Yakında kelepçelenecek kimse yok, kelepçe hazırlandı.');
        }
        break;
      }
      case 'radio_hand': {
        this.radarBoost = Math.max(this.radarBoost, 6);
        customMsg = `📻 ${this.playerName} [TELSİZ]: "${zone} bölgesindeyim, durum kontrolü yapılıyor."`;
        this.toast(`📻 Telsiz yayını gönderildi (${zone}) · +6 sn radar`);
        break;
      }
      case 'id_badge': {
        customMsg = `🪪 ${this.playerName}, kimliğini gösterdi: ${ROLES[p.k].n} (Seviye ${p.card} Yetki).`;
        this.toast(`🪪 Kimlik ibraz edildi: ${ROLES[p.k].n} · LVL ${p.card}`);
        this.rpDocument = {
          title: 'Resmi Vakıf Kimlik Kartı',
          subtitle: `Yetki Seviyesi: LVL ${p.card}`,
          body: `${this.playerName} · ${ROLES[p.k].n} (${ROLES[p.k].teamLabel}) — Site-19 Aktif Personel`,
          tone: 'cyan',
        };
        this.rpDocumentTimer = 6.0;
        break;
      }
      case 'nvg_case': {
        const dScp = this.findNearestScpDistanceM(p.x, p.y);
        if (dScp !== null) {
          const mTxt = Math.round(dScp);
          customMsg = `🔭 ${this.playerName} termal tarayıcıyla ölçüm yaptı: en yakın anomali ${mTxt}m mesafede!`;
          this.toast(`🔭 Termal Tarama: En yakın SCP ${mTxt} metre`);
          this.rpDocument = {
            title: 'Termal Mesafe Raporu',
            subtitle: `Sektör: ${zone}`,
            body: `En yakın aktif SCP ısı/anomali izi: ${mTxt} metre.`,
            tone: mTxt < 18 ? 'red' : 'amber',
          };
          this.rpDocumentTimer = 5.0;
        } else {
          this.toast('🔭 Termal Tarama: Yakında SCP sinyali yok.');
        }
        break;
      }
      case 'megaphone': {
        this.radarBoost = Math.max(this.radarBoost, 4);
        this.spawnParticles(p.x, p.y, 1.35, 0xfbbf24, 10);
        customMsg = `📣 [MEGAFON] ${this.playerName} (${zone}): "Tüm personel pozisyonunu korusun ve talimatları beklesin!"`;
        this.toast(`📣 Megafon anonsu yayınlandı (${zone})!`);
        break;
      }
      case 'baton': {
        this.spawnParticles(
          p.x - Math.sin(this.yaw) * 28,
          p.y - Math.cos(this.yaw) * 28,
          1.15,
          0x38bdf8,
          12
        );
        let hitCount = 0;
        for (const ent of this.entities) {
          if (ent === p || ent.dead || !this.isEntityHostile(p, ent)) continue;
          if (Math.hypot(ent.x - p.x, ent.y - p.y) < 95) {
            this.hitEntity(ent, 22, p);
            hitCount++;
          }
        }
        if (hitCount > 0) {
          customMsg = `⚡ ${this.playerName}, elektrikli şok jopuyla ${hitCount} hedefi sarstı!`;
          this.toast(`⚡ Şok Jopu: ${hitCount} hedefe elektrik verildi!`);
        } else {
          this.toast('⚡ Şok Jopu ateşlendi!');
        }
        break;
      }
      case 'clipboard': {
        const note = RESEARCH_NOTES[(Math.random() * RESEARCH_NOTES.length) | 0];
        customMsg = `📋 ${this.playerName} not düştü: "${note}"`;
        this.toast(`📋 Saha notu eklendi`);
        this.rpDocument = {
          title: 'Saha Araştırma Panosu',
          subtitle: `Bölge: ${zone}`,
          body: note,
          tone: 'amber',
        };
        this.rpDocumentTimer = 6.5;
        break;
      }
      case 'geiger': {
        const dScp = this.findNearestScpDistanceM(p.x, p.y);
        this.rpGeigerDistM = dScp;
        if (dScp !== null) {
          const sev = dScp < 14 ? 'KRİTİK' : dScp < 28 ? 'YÜKSEK' : 'DÜŞÜK';
          const uSv = dScp < 14 ? (14.2 + Math.random() * 8).toFixed(1) : dScp < 28 ? (3.5 + Math.random() * 4).toFixed(1) : '0.45';
          customMsg = `☢️ ${this.playerName} Geiger ölçümü: ${sev} anomali (${Math.round(dScp)}m · ${uSv} µSv/h).`;
          this.toast(`☢️ Anomali: ${sev} (${uSv} µSv/h · ${Math.round(dScp)}m)`);
          this.rpDocument = {
            title: 'Geiger Radyasyon Ölçümü',
            subtitle: `Seviye: ${sev}`,
            body: `Ölçülen değer: ${uSv} µSv/h · En yakın anomali mesafesi: ${Math.round(dScp)}m`,
            tone: dScp < 14 ? 'red' : 'amber',
          };
          this.rpDocumentTimer = 5.0;
        } else {
          this.toast('☢️ Anomali Seviyesi: Güvenli (0.12 µSv/h)');
        }
        break;
      }
      case 'scp_folder': {
        const brief = SCP_BRIEF_LOGS[(Math.random() * SCP_BRIEF_LOGS.length) | 0];
        customMsg = `📁 ${this.playerName} gizli dosya okudu — ${brief}`;
        this.toast('📁 Gizli SCP brifing dosyası açıldı');
        this.rpDocument = {
          title: 'GİZLİ — Muhafaza Dosyası',
          subtitle: 'Seviye 3+ Erişim',
          body: brief,
          tone: 'red',
        };
        this.rpDocumentTimer = 7.5;
        break;
      }
      case 'sample_vial': {
        const pct = 62 + ((Math.random() * 36) | 0);
        customMsg = `🧪 ${this.playerName} örnek tüpünü inceledi: biyolojik stabilite %${pct}.`;
        this.toast(`🧪 Örnek Tüpü: Stabilite %${pct}`);
        this.rpDocument = {
          title: 'Numune Stabilite Kontrolü',
          subtitle: `Sektör: ${zone}`,
          body: `Biyolojik örnek stabilitesi %${pct}. Muhafaza sıcaklığı: 4.2°C — Güvenli.`,
          tone: 'emerald',
        };
        this.rpDocumentTimer = 5.0;
        break;
      }
      case 'emf_meter': {
        const dScp = this.findNearestScpDistanceM(p.x, p.y);
        const lvl = dScp === null ? 1 : dScp < 10 ? 5 : dScp < 20 ? 4 : dScp < 32 ? 3 : dScp < 46 ? 2 : 1;
        this.rpEmfLevel = lvl;
        const mg = lvl === 5 ? 9.4 : lvl === 4 ? 6.2 : lvl === 3 ? 3.8 : lvl === 2 ? 1.9 : 0.4;
        customMsg = `📡 ${this.playerName} EMF ölçümü yaptı: Seviye ${lvl}/5 (${mg} mG).`;
        this.toast(`📡 EMF Seviye ${lvl}/5 (${mg} mG)`);
        this.rpDocument = {
          title: 'EMF Elektromanyetik Tarama',
          subtitle: `Seviye ${lvl} / 5`,
          body: `Alan şiddeti: ${mg} mG · Durum: ${lvl >= 4 ? 'Aşırı parazit — SCP çok yakın!' : lvl >= 2 ? 'Orta düzey anomali izi' : 'Temiz ortam'}`,
          tone: lvl >= 4 ? 'red' : lvl >= 2 ? 'amber' : 'emerald',
        };
        this.rpDocumentTimer = 5.0;
        break;
      }
      case 'laptop': {
        this.radarBoost = Math.max(this.radarBoost, 5);
        const scpsAlive = this.entities.filter((e) => !e.dead && e.team === 'S').length;
        const humansAlive = this.entities.filter((e) => !e.dead && e.team !== 'S').length;
        const alarmTxt = this.warhead > 0 ? 'ALFA BAŞLIĞI AKTİF' : this.rpPhase === 'red' ? 'KIRMIZI ALARM' : 'NORMAL';
        customMsg = `💻 ${this.playerName} saha terminalini taradı: ${scpsAlive} SCP aktif · ${humansAlive} personel · Alarm: ${alarmTxt}.`;
        this.toast(`💻 Terminal taraması tamamlandı (+5 sn radar)`);
        this.rpDocument = {
          title: 'Site-19 Saha Terminali',
          subtitle: `Konum: ${zone}`,
          body: `Aktif SCP: ${scpsAlive} · Hayatta Personel: ${humansAlive} · Alarm: ${alarmTxt}`,
          tone: 'cyan',
        };
        this.rpDocumentTimer = 6.5;
        break;
      }
      case 'coffee': {
        p.stam = Math.min(100, p.stam + 24);
        this.toast('☕ Sıcak kahveden yudum aldın (+24 Stamina)');
        break;
      }
      case 'donut': {
        p.hp = Math.min(p.mhp, p.hp + 12);
        p.stam = Math.min(100, p.stam + 14);
        this.toast('🍩 Çörek yedin (+12 Can, +14 Stamina)');
        break;
      }
      case 'water_bottle': {
        p.hp = Math.min(p.mhp, p.hp + 4);
        p.stam = Math.min(100, p.stam + 16);
        this.toast('💧 Su içtin (+16 Stamina, +4 Can)');
        break;
      }
      case 'med_notebook': {
        p.hp = Math.min(p.mhp, p.hp + 6);
        customMsg = `📓 ${this.playerName} sağlık durumunu kontrol etti (${Math.round(p.hp)}/${p.mhp} HP · ${Math.round(p.armor)} Zırh).`;
        this.toast('📓 Sağlık kontrolü kaydedildi (+6 Can)');
        this.rpDocument = {
          title: 'Kişisel Sağlık Defteri',
          subtitle: `${this.playerName}`,
          body: `Can: ${Math.round(p.hp)}/${p.mhp} HP · Zırh: ${Math.round(p.armor)}/${p.maxArmor} · Dayanıklılık: %${Math.round(p.stam)}`,
          tone: 'emerald',
        };
        this.rpDocumentTimer = 5.5;
        break;
      }
      case 'camera_rp': {
        this.cameraFlash = 1.0;
        this.rpPhotoCount++;
        customMsg = `📷 ${this.playerName}, "${zone}" bölgesinde kanıt fotoğrafı çekti (#${this.rpPhotoCount}).`;
        this.toast(`📷 Fotoğraf #${this.rpPhotoCount} kaydedildi (${zone})`);
        break;
      }
      case 'flashlight_flare': {
        const fx = (p.x - Math.sin(this.yaw) * 42) * SC;
        const fz = (p.y - Math.cos(this.yaw) * 42) * SC;
        const fl = buildDroppedFlareProp();
        fl.group.position.set(fx, 0.02, fz);
        fl.group.rotation.y = this.yaw + Math.random() * 0.4;
        this.scene.add(fl.group);
        this.activeFlares.push({ ...fl, life: 25, maxLife: 25 });
        if (this.activeFlares.length > 6) {
          const old = this.activeFlares.shift();
          if (old) this.scene.remove(old.group);
        }
        customMsg = `🧨 ${this.playerName}, ${zone} zeminine kırmızı işaret fişeği attı!`;
        this.toast('🧨 İşaret fişeği yakıldı (25 sn kıvılcımlı aydınlatma)');
        break;
      }
    }

    this.pushRpFeed(customMsg);
    if (this.rpRewardCooldown <= 0) {
      this.rpRewardCooldown = 14;
      this.grantReward(12, 20, 'Roleplay');
    }
    this.pushHudSnapshot();
  }

  public useMedkit(): void {
    const p = this.player;
    if (!p || p.dead || p.medkits <= 0 || p.hp >= p.mhp) return;
    p.medkits--;
    p.hp = Math.min(p.mhp, p.hp + 45);
    soundEngine.play('heal', 0.75);
    this.toast('🩹 İlk yardım çantası kullanıldı (+45 HP)');
  }

  public useAdrenaline(): void {
    const p = this.player;
    if (!p || p.dead || p.adrenaline <= 0) return;
    p.adrenaline--;
    p.adrenTimer = 8;
    p.stam = 100;
    soundEngine.play('adren', 0.75);
    this.toast('💉 Adrenalin enjekte edildi! (+Hız, Stamina & Yenilenme)');
  }

  public toggleFlashlight(): void {
    if (!this.player || this.player.dead) return;
    this.flashlightOn = !this.flashlightOn;
    soundEngine.play('flash', 0.55);
  }

  public toggleLaser(): void {
    if (!this.player || this.player.dead || !this.player.w) return;
    if (getLaserColorHex(this.playerCosmetics.weaponDecor.tactical) === null) {
      this.toast('🔴 Bu silahta lazer modülü takılı değil (3B Atölye > Taktik Ray)');
      return;
    }
    this.laserOn = !this.laserOn;
    soundEngine.play('flash', 0.42);
  }

  public inspectWeapon(): void {
    if (!this.player || this.player.dead || !this.player.w || this.player.rl > 0 || this.zoom) return;
    triggerViewmodelInspect(this.vmAnim);
  }

  private ensurePlayerRigMesh(): void {
    if (!this.player) return;
    if (this.player.mesh) {
      this.scene.remove(this.player.mesh);
      this.player.mesh = undefined;
      this.player.parts = undefined;
    }
    const built = buildCharacterModel(this.player.k, {
      weaponId: this.player.w,
      isSoftwareGl: this.isSoftwareGl,
      seed: this.player.id * 0.17,
      skin: this.playerCosmetics.characterSkin,
      weaponPattern: this.playerCosmetics.weaponPattern,
      weaponDecor: this.playerCosmetics.weaponDecor,
    });
    built.root.position.set(this.player.x * SC, 0, this.player.y * SC);
    built.root.visible = false;
    this.scene.add(built.root);
    this.entityMeshes.push(built.root);
    this.player.mesh = built.root;
    this.player.parts = built.parts;
  }

  public triggerEmote(id: EmoteId): void {
    const p = this.player;
    if (!p || p.dead || this.gameState !== 'play') return;
    if (p.team === 'S') {
      this.toast('⚠️ SCP varlıkları insan ifadelerini kullanamaz.');
      return;
    }
    const def = EMOTES[id];
    if (!def) return;
    this.lastEmote = id;
    p.emote = id;
    p.emoteTimer = def.duration;
    this.zoom = false;
    triggerViewmodelEmote(this.vmAnim, id, Math.min(def.duration, 3.2));
    soundEngine.play(def.sfx, 0.72);
    this.ensurePlayerRigMesh();
    this.toast(`${def.icon} ${def.label}`);
    this.feed.push({
      id: this.feedId++,
      text: `${def.icon} ${this.playerName} ${def.rpText}`,
      at: performance.now() / 1000,
    });
    if (this.feed.length > 8) this.feed.shift();
    if (this.roomInfo && this.net.connected) {
      this.net.sendChat('global', `/me ${def.icon} ${def.rpText}`);
    }
    this.pushHudSnapshot();
  }

  public cancelEmote(): void {
    if (!this.player || !this.player.emote) return;
    this.player.emote = null;
    this.player.emoteTimer = 0;
    this.vmAnim.activeEmote = null;
    this.vmAnim.emoteTimer = 0;
  }

  public toggleThirdPerson(): void {
    if (!this.player || this.player.dead) return;
    this.thirdPerson = !this.thirdPerson;
    if (this.thirdPerson) {
      this.zoom = false;
      this.ensurePlayerRigMesh();
    }
    this.toast(this.thirdPerson ? '🎥 3. Şahıs Kamera Açık (B)' : '👁️ 1. Şahıs Kamera Açık (B)');
    this.pushHudSnapshot();
  }

  private computeEmotionState(e: GameEntity): EmotionState {
    if (e.dead) return 'calm';
    if (e.hp < e.mhp * 0.35) return 'injured';
    if (e.team === 'S') return e.buff > 0 ? 'focused' : 'alert';
    for (const o of this.entities) {
      if (o === e || o.dead || o.team !== 'S') continue;
      if (Math.hypot(o.x - e.x, o.y - e.y) < 280) {
        return !e.w || e.k === 'd' || e.k === 'sci' ? 'panic' : 'alert';
      }
    }
    if (e === this.player ? this.zoom || this.atkOn : !!e.cachedTargetId) return 'focused';
    if (e.heardTimer > 0 || e.lastSeenTimer > 0 || this.rpPhase === 'red') return 'alert';
    return 'calm';
  }

  private spawnNpc(k: RoleId, zoneOverride?: ZoneId | SpotId): GameEntity {
    const ent = this.createEntity(k, zoneOverride, true);
    const botDecor = ent.w
      ? k.startsWith('mtf')
        ? {
            muzzle: (k === 'mtf_a1' || k === 'mtf_s9' ? 'suppressor' : 'compensator') as 'suppressor' | 'compensator',
            tactical: (k === 'mtf_k10' || k === 'mtf_x8' ? 'peq_combo_green' : 'peq_combo_red') as 'peq_combo_green' | 'peq_combo_red',
            optic: (k === 'mtf_a1' || k === 'mtf_s9' ? 'tac_scope' : 'red_dot') as 'tac_scope' | 'red_dot',
            charm: 'none' as const,
          }
        : k.startsWith('chaos')
          ? {
              muzzle: (k === 'chaos_sniper' ? 'suppressor' : 'compensator') as 'suppressor' | 'compensator',
              tactical: (k === 'chaos_pyro' || k === 'chaos_engineer' ? 'tac_light' : 'peq_combo_green') as 'tac_light' | 'peq_combo_green',
              optic: (k === 'chaos_sniper' ? 'tac_scope' : 'holo_amber') as 'tac_scope' | 'holo_amber',
              charm: 'none' as const,
            }
          : {
              muzzle: 'none' as const,
              tactical: 'tac_light' as const,
              optic: 'default' as const,
              charm: 'none' as const,
            }
      : undefined;
    const built = buildCharacterModel(k, {
      weaponId: ent.w,
      isSoftwareGl: this.isSoftwareGl,
      seed: ent.id * 0.37,
      weaponDecor: botDecor,
    });
    built.root.position.set(ent.x * SC, 0, ent.y * SC);
    this.scene.add(built.root);
    this.entityMeshes.push(built.root);
    ent.mesh = built.root;
    ent.parts = built.parts;
    this.entities.push(ent);
    return ent;
  }

  private clearLocalAiBots(): void {
    for (const e of this.entities) {
      if (e.isBot) {
        if (e.mesh) this.scene.remove(e.mesh);
        if (e.pool) this.scene.remove(e.pool);
      }
    }
    this.entities = this.entities.filter((e) => !e.isBot);
  }

  private syncLocalBotsToTargetCount(targetCount: number): void {
    const currentBots = this.entities.filter((e) => e.isBot && !e.dead);
    if (targetCount <= 0) {
      this.clearLocalAiBots();
      return;
    }
    if (currentBots.length > targetCount) {
      let toRemove = currentBots.length - targetCount;
      for (let i = this.entities.length - 1; i >= 0 && toRemove > 0; i--) {
        const e = this.entities[i];
        if (e.isBot) {
          if (e.mesh) this.scene.remove(e.mesh);
          if (e.pool) this.scene.remove(e.pool);
          this.entities.splice(i, 1);
          toRemove--;
        }
      }
    } else if (currentBots.length < targetCount) {
      const hasScp = currentBots.some((b) => b.team === 'S');
      const needed = targetCount - currentBots.length;
      const roster = pickBotRoster(needed, !hasScp);
      roster.forEach((rKey, idx) => {
        const zOverride = rKey === 'guard' && idx % 2 === 1 ? 'EZ' : undefined;
        this.spawnNpc(rKey, zOverride);
      });
    }
  }

  private clearRemoteVisuals(): void {
    for (const rp of this.remotePlayers.values()) {
      this.scene.remove(rp.mesh);
    }
    this.remotePlayers.clear();
    this.clearRemoteBots();
  }

  private clearRemoteBots(): void {
    for (const rb of this.remoteBots.values()) {
      this.scene.remove(rb.mesh);
    }
    this.remoteBots.clear();
  }

  private upsertRemotePlayer(pl: RemotePlayerState): void {
    const decorKey = JSON.stringify(pl.weaponDecor ?? {});
    const existing = this.remotePlayers.get(pl.clientId);
    if (existing) {
      if (
        existing.roleId !== pl.roleId ||
        existing.weaponId !== pl.weaponId ||
        existing.skin !== pl.skin ||
        existing.weaponPattern !== pl.weaponPattern ||
        existing.weaponDecorKey !== decorKey
      ) {
        this.scene.remove(existing.mesh);
        this.remotePlayers.delete(pl.clientId);
      } else {
        existing.state = pl;
        return;
      }
    }

    const built = buildCharacterModel(pl.roleId, {
      weaponId: pl.weaponId,
      isSoftwareGl: this.isSoftwareGl,
      seed: pl.name.length * 0.19,
      skin: pl.skin,
      weaponPattern: pl.weaponPattern,
      weaponDecor: pl.weaponDecor,
    });
    built.root.position.set(pl.x * SC, 0, pl.y * SC);
    const label = makeNameTagSprite(pl.name, TEAM_COLORS[pl.team]);
    built.root.add(label);
    this.scene.add(built.root);
    this.remotePlayers.set(pl.clientId, {
      state: pl,
      mesh: built.root,
      parts: built.parts,
      label,
      px: pl.x,
      py: pl.y,
      ph: 0,
      at: 0,
      roleId: pl.roleId,
      weaponId: pl.weaponId,
      skin: pl.skin,
      weaponPattern: pl.weaponPattern,
      weaponDecorKey: decorKey,
      animState: createCharacterAnimState(),
    });
  }

  private applyRemoteBots(bots: RemoteBotState[]): void {
    const incomingIds = new Set<number>();
    for (const b of bots) {
      incomingIds.add(b.id);
      const existing = this.remoteBots.get(b.id);
      if (existing && (existing.roleId !== b.roleId || existing.weaponId !== b.weaponId)) {
        this.scene.remove(existing.mesh);
        this.remoteBots.delete(b.id);
      }
      const cur = this.remoteBots.get(b.id);
      if (cur) {
        cur.tx = b.x;
        cur.ty = b.y;
        cur.ldx = b.ldx;
        cur.ldy = b.ldy;
        cur.hp = b.hp;
        cur.mhp = b.mhp;
        cur.dead = b.dead;
        cur.at = Math.max(cur.at, b.at);
      } else {
        const built = buildCharacterModel(b.roleId, {
          weaponId: b.weaponId,
          isSoftwareGl: this.isSoftwareGl,
          seed: b.id * 0.37,
        });
        built.root.position.set(b.x * SC, 0, b.y * SC);
        this.scene.add(built.root);
        this.remoteBots.set(b.id, {
          id: b.id,
          roleId: b.roleId,
          weaponId: b.weaponId,
          x: b.x,
          y: b.y,
          tx: b.x,
          ty: b.y,
          ldx: b.ldx,
          ldy: b.ldy,
          hp: b.hp,
          mhp: b.mhp,
          dead: b.dead,
          at: b.at,
          px: b.x,
          py: b.y,
          ph: 0,
          name: b.name,
          mesh: built.root,
          parts: built.parts,
          animState: createCharacterAnimState(),
        });
      }
    }
    for (const [id, rb] of this.remoteBots) {
      if (!incomingIds.has(id)) {
        this.scene.remove(rb.mesh);
        this.remoteBots.delete(id);
      }
    }
  }

  private addPickup(t: PickupItem['t'], zk: ZoneId | SpotId | null, lvl: number): void {
    const randomCompoundZones: (ZoneId | SpotId)[] = ['LCZ', 'HCZ', 'EZ', 'SUR'];
    const resolvedZone =
      zk ?? randomCompoundZones[(Math.random() * randomCompoundZones.length) | 0];
    const [x, y] = this.findClearSpot(resolvedZone);
    this.addPickupAt(t, x, y, lvl);
  }

  private addPickupAt(t: PickupItem['t'], x: number, y: number, lvl: number): void {
    const grp = new THREE.Group();
    grp.position.set(x * SC, 0.75, y * SC);

    if (t === 'card') {
      const cardColors = [0x999999, 0x22c55e, 0xeab308, 0xef4444];
      const c = cardColors[Number(lvl)] || 0x22c55e;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.28, 0.04),
        pbrMat(c, { roughness: 0.3, metalness: 0.4, emissive: c, emissiveIntensity: 0.4 })
      );
      grp.add(m);
    } else if (t === 'med') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.3, 0.24),
        pbrMat(0xf4f4f5, { roughness: 0.45 })
      );
      const cross1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.06, 0.26),
        pbrMat(0xef4444, { emissive: 0x991111, emissiveIntensity: 0.4 })
      );
      const cross2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.18, 0.26),
        pbrMat(0xef4444, { emissive: 0x991111, emissiveIntensity: 0.4 })
      );
      grp.add(box, cross1, cross2);
    } else if (t === 'ammo') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.28, 0.26),
        pbrMat(0x3f4f32, { roughness: 0.65, metalness: 0.2 })
      );
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.06, 0.27), pbrMat(0xd4a442, { metalness: 0.8 }));
      grp.add(box, band);
    } else if (t === 'nade') {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        pbrMat(0x2d3f2c, { roughness: 0.55, metalness: 0.3 })
      );
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), pbrMat(0x999999, { metalness: 0.8 }));
      cap.position.y = 0.2;
      grp.add(body, cap);
    } else if (t === 'armor') {
      const vest = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.44, 0.22),
        pbrMat(0x1f2937, { roughness: 0.55, metalness: 0.35 })
      );
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.26, 0.25),
        pbrMat(0x38bdf8, { roughness: 0.3, emissive: 0x0284c7, emissiveIntensity: 0.45 })
      );
      grp.add(vest, plate);
    }

    this.scene.add(grp);
    this.pickups.push({ t, x, y, lvl, mesh: grp });
  }

  public startGame(roleChoice: RoleId | 'rand', options?: StartGameOptions): void {
    this.lastStartRole = roleChoice;
    this.lastStartOptions = options;
    this.net.disconnect();
    this.roomInfo = null;
    this.clearRemoteVisuals();
    this.chatMessages = [];
    this.announcement = null;
    this.isHost = true;
    this.isBotAuthority = true;

    this.playerName = (options?.playerName || '').trim().slice(0, 20) || 'Ajan';
    this.botConfig = options?.botConfig ? { ...options.botConfig } : { ...DEFAULT_BOT_CONFIG };
    this.rpPhase = options?.rpPhase ?? 'red';
    this.autoBreach = options?.autoBreach ?? true;
    this.doorsOverride = 'auto';
    if (options?.cosmetics) {
      this.playerCosmetics = sanitizeCosmeticsForProgression(
        structuredClone(options.cosmetics),
        this.progression
      );
      this.rebuildViewmodelWeapons();
    }

    this.restartCurrentRound(true);

    if (options?.serverJoin) {
      this.net.connectAndJoin({
        ...options.serverJoin,
        playerName: this.playerName,
        roleId: this.player.k,
      });
    } else {
      this.pushChatMessage({
        id: this.feedId++,
        sender: 'SİSTEM',
        roleName: 'Yerel Oyun',
        team: 'SYS',
        channel: 'system',
        text: `Site-19 oturumu başladı (${this.botConfig.enabled ? `${this.botConfig.count} Bot Aktif` : 'Botsuz'}). F4 ile Yönetici Panelini açabilirsin.`,
        at: Date.now(),
      });
    }
  }

  private restartCurrentRound(lockPointer: boolean): void {
    let k: RoleId;
    if (this.lastStartRole === 'rand') {
      const owned = this.progression.unlockedRoles.filter((id) => id in ROLES);
      const pool: RoleId[] = owned.length > 0 ? owned : ['d', 'sci', 'guard', 's173', 's049'];
      k = pool[(Math.random() * pool.length) | 0];
    } else {
      k = isUnlocked(this.progression, 'role', this.lastStartRole) ? this.lastStartRole : 'd';
    }

    this.entityMeshes.forEach((m) => this.scene.remove(m));
    this.entityMeshes = [];
    this.pickups.forEach((p) => this.scene.remove(p.mesh));
    this.pickups = [];
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
    });
    this.tracers = [];
    this.decals.forEach((d) => {
      this.scene.remove(d);
    });
    this.decals = [];
    this.nades.forEach((n) => this.scene.remove(n.mesh));
    this.nades = [];
    this.booms.forEach((b) => this.scene.remove(b.mesh));
    this.booms = [];
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles = [];
    this.flashlightOn = false;
    this.flashlight.intensity = 0;
    if (this.weaponSpillLight) this.weaponSpillLight.intensity = 0;
    if (this.flashlightBeam) this.flashlightBeam.visible = false;
    if (this.worldLaserBeam) this.worldLaserBeam.visible = false;
    if (this.worldLaserDot) this.worldLaserDot.visible = false;
    if (this.worldLaserSprite) this.worldLaserSprite.visible = false;
    if (this.worldLaserLight) this.worldLaserLight.intensity = 0;
    this.doors.forEach((d) => {
      d.open = false;
      d.wasOpen = false;
      d.mesh.position.y = 2;
    });
    this.breachables.forEach((b) => {
      b.breached = false;
      b.wallRect.breached = false;
      b.mesh.visible = true;
      b.debrisMesh.visible = false;
    });

    this.kills = 0;
    this.streak = 0;
    this.roundTime = 0;
    this.warhead = 0;
    this.warheadAuto = false;
    this.detonated = false;
    this.endAt = 0;
    this.eventIdx = 0;
    this.waveNum = 0;
    this.nextWave = 100;
    this.autoDone = false;
    this.toasts = [];
    this.feed = [];
    this.entities = [];
    this.spectateTarget = null;
    this.hitmarkerTimer = 0;
    this.headshotTimer = 0;
    this.scp914Timer = 0;
    this.radarBoost = 0;
    this.eyeHeight = 1.72;
    this.flashlightOn = false;
    this.laserOn = true;
    this.flashlight.intensity = 0;
    this.flash = 0;
    this.activeRpItem = null;
    this.rpItemCooldown = 0;
    this.rpItemUseTimer = 0;
    this.rpGeigerDistM = null;
    this.rpEmfLevel = 0;
    this.rpPhotoCount = 0;
    this.rpDocument = null;
    this.rpDocumentTimer = 0;
    this.cameraFlash = 0;
    this.survivalRewardTimer = 45;
    this.rpRewardCooldown = 0;
    this.vmRpRoot.visible = false;
    this.clearActiveFlares();
    this.damageDirDeg = null;
    this.damageDirTimer = 0;
    this.roundResultTitle = null;
    this.botSpawnSeq = 0;
    this.dEscapeAlertTimer = 0;

    if (this.isBotAuthority && this.botConfig.enabled && this.botConfig.count > 0) {
      const roster = pickBotRoster(this.botConfig.count, true);
      roster.forEach((rKey, idx) => {
        const zOverride = rKey === 'guard' && idx % 2 === 1 ? 'EZ' : undefined;
        this.spawnNpc(rKey, zOverride);
      });
    }

    this.player = this.createEntity(k, undefined, false);
    this.player.p = true;
    this.player.nd =
      (
        {
          guard: 1,
          medic: 1,
          mtf: 2,
          mtf_e11: 2,
          mtf_b7: 2,
          mtf_a1: 3,
          mtf_z9: 2,
          mtf_e10: 2,
          mtf_t90: 3,
          mtf_i10: 2,
          mtf_k10: 2,
          mtf_x8: 3,
          mtf_s9: 2,
          mtf_o1: 2,
          mtf_nu7h: 3,
          o5_director: 2,
          engineer: 1,
          chaos: 2,
          chaos_heavy: 2,
          chaos_sniper: 1,
          chaos_engineer: 3,
          chaos_medic: 1,
          chaos_pyro: 3,
          chaos_exec: 2,
          d_veteran: 1,
        } as Partial<Record<RoleId, number>>
      )[k] || 0;
    this.player.stam = 100;
    this.entities.push(this.player);

    this.rebuildPlayerArms(k);
    this.ensurePlayerRigMesh();

    this.yaw = 0;
    this.pitch = 0;
    this.zoom = false;
    this.thirdPerson = false;
    this.paused = false;
    this.inputBlocked = false;

    for (let i = 0; i < 2; i++) this.addPickup('card', 'LCZ', 1);
    for (let i = 0; i < 2; i++) this.addPickup('card', 'SUR', 1);
    for (let i = 0; i < 2; i++) this.addPickup('card', 'LCZ', 2);
    for (let i = 0; i < 2; i++) this.addPickup('card', 'EZ', 2);
    for (let i = 0; i < 2; i++) this.addPickup('card', 'HCZ', 3);
    this.addPickup('card', 'EZ', 3);
    for (let i = 0; i < 10; i++) this.addPickup('med', null, 0);

    // Spawn Kevlar Armor Vests in LCZ Armory, HCZ, and EZ
    this.addPickup('armor', 'LCZ', 0);
    this.addPickup('armor', 'HCZ', 0);
    this.addPickup('armor', 'EZ', 0);
    this.addPickup('armor', 'SUR', 0);

    for (let i = 0; i < 8; i++) this.addPickup('ammo', null, 0);
    for (let i = 0; i < 7; i++) this.addPickup('nade', null, 0);

    soundEngine.unlock();
    this.gameState = 'play';
    if (lockPointer && this.isPC) {
      this.requestLock();
    }
    this.onPauseChange(false);
    this.pushHudSnapshot();
  }

  public reload(): void {
    const p = this.player;
    if (!p || p.dead || !p.w || p.rl > 0) return;
    if (p.mag >= WEAPONS[p.w].mag || p.res <= 0) return;
    soundEngine.play('reload', 0.6);
    p.rl = WEAPONS[p.w].rel;
  }

  public ability(): void {
    const p = this.player;
    if (!p || p.dead || p.ab > 0) return;
    if (p.k === 's173') {
      if (!p.mx && !p.my) {
        p.ldx = -Math.sin(this.yaw);
        p.ldy = -Math.cos(this.yaw);
      }
      p.dash = 0.4;
      p.buff = 0.85;
      p.ab = 4;
      this.spawnParticles(p.x, p.y, 0.9, 0x9ca3af, 8);
      soundEngine.play('scp_173', 0.8);
      this.toast('🗿 SCP-173: Göz kırpma atılması!');
    } else if (p.k === 's049') {
      p.hp = Math.min(p.mhp, p.hp + 45);
      p.buff = 3.5;
      p.ab = 9;
      this.spawnParticles(p.x, p.y, 1.1, 0x22c55e, 12);
      soundEngine.play('scp_049', 0.85);
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 120) {
          this.hitEntity(o, 30, p);
        }
      }
      this.toast('🧑‍⚕️ SCP-049: Veba Halesi! (+45 HP)');
    } else if (p.k === 's096') {
      p.buff = 4.8;
      p.ab = 10;
      this.spawnParticles(p.x, p.y, 1.25, 0xdc2626, 14);
      soundEngine.play('scp_096', 0.95);
      // Enraged 096 smashes nearby doors open!
      for (const d of this.doors) {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;
        if (Math.hypot(dcx - p.x, dcy - p.y) < 115 && d.lvl <= 3) {
          d.lock = 0;
          d.open = true;
        }
      }
      this.toast('😱 SCP-096: ÖFKE ÇIĞLIĞI!');
    } else if (p.k === 's939') {
      this.radarBoost = 6.5;
      p.dash = 0.28;
      p.buff = 2.0;
      p.ab = 7;
      this.spawnParticles(p.x, p.y, 1.0, 0xef4444, 10);
      soundEngine.play('scp_939', 0.85);
      this.toast('🐕 SCP-939: Ekolokasyon Nabzı (Avlar haritada belirdi!)');
    } else if (p.k === 's106') {
      const fx = -Math.sin(this.yaw);
      const fy = -Math.cos(this.yaw);
      this.spawnParticles(p.x, p.y, 0.9, 0x111111, 12);
      p.x = Math.max(20, Math.min(MAP_WIDTH - 20, p.x + fx * 155));
      p.y = Math.max(20, Math.min(MAP_HEIGHT - 20, p.y + fy * 155));
      p.buff = 2.2;
      p.ab = 7;
      this.spawnParticles(p.x, p.y, 0.9, 0x111111, 12);
      soundEngine.play('scp_106', 0.85);
      this.toast('👤 SCP-106: Cep Boyutu Sıçraması!');
    } else if (p.k === 'medic') {
      p.hp = Math.min(p.mhp, p.hp + 45);
      p.ab = 12;
      this.spawnParticles(p.x, p.y, 1.0, 0x10b981, 12);
      for (const o of this.entities) {
        if (
          o !== p &&
          !o.dead &&
          (o.team === 'F' || o.team === 'D') &&
          Math.hypot(o.x - p.x, o.y - p.y) < 160
        ) {
          o.hp = Math.min(o.mhp, o.hp + 35);
          this.spawnParticles(o.x, o.y, 1.0, 0x34d399, 6);
        }
      }
      soundEngine.play('heal', 0.85);
      this.toast('🩺 Sıhhiye Alan İyileştirmesi! (+45 HP & Dostlara +35 HP)');
    } else if (p.k === 'mtf' || p.k === 'guard') {
      this.radarBoost = 6;
      p.ab = 14;
      soundEngine.play('pick', 0.6);
      this.toast('📡 Taktik Tarama Aktif (6 sn geniş radar)');
    } else if (p.k === 'mtf_e11') {
      this.radarBoost = 7;
      p.buff = 2.5;
      p.ab = 13;
      soundEngine.play('pick', 0.7);
      this.toast('🦊 E-11 Dokuz Kuyruklu Tilki: Termal Tarama & Hız!');
    } else if (p.k === 'mtf_b7') {
      p.hp = Math.min(p.mhp, p.hp + 25);
      p.armor = Math.min(p.maxArmor, p.armor + 30);
      p.buff = 3;
      p.ab = 14;
      this.spawnParticles(p.x, p.y, 1.0, 0x22c55e, 10);
      soundEngine.play('heal', 0.7);
      this.toast('☣️ Beta-7 KBRN Arındırma: +25 Can & +30 Zırh!');
    } else if (p.k === 'mtf_a1') {
      this.radarBoost = 6;
      p.buff = 4;
      p.ab = 13;
      soundEngine.play('adren', 0.8);
      this.toast('🩸 Alpha-1 O5 Muhafızı: Aşırı Yük & Tarama!');
    } else if (p.k === 'mtf_z9') {
      this.radarBoost = 7;
      p.armor = Math.min(p.maxArmor, p.armor + 20);
      p.buff = 2.5;
      p.ab = 13;
      soundEngine.play('pick', 0.7);
      this.toast('⛏️ Zeta-9 Köstebekler: Yeraltı Feneri & +20 Zırh!');
    } else if (p.k === 'mtf_e10') {
      this.radarBoost = 8;
      p.opticShieldTimer = 8;
      p.buff = 3.5;
      p.ab = 13;
      soundEngine.play('scramble', 0.8);
      this.toast('🕶️ Eta-10 SCRAMBLE Optik Kalkan: 8 sn SCP-096/023 Koruması & %18 Hasar Azaltma!');
    } else if (p.k === 'mtf_t90') {
      p.armor = Math.min(p.maxArmor, p.armor + 35);
      p.buff = 2.8;
      p.ab = 14;
      soundEngine.play('armor', 0.75);
      this.toast('📐 Theta-90 Açı Öğütücüler: +35 Zırh & Yarma Gücü!');
    } else if (p.k === 'mtf_i10') {
      this.radarBoost = 6;
      p.buff = 3.5;
      p.ab = 12;
      soundEngine.play('adren', 0.75);
      this.toast('🪪 Iota-10 Federaller: Federal Baskın Hızı & Tarama!');
    } else if (p.k === 'mtf_k10') {
      this.radarBoost = 10;
      p.buff = 2.5;
      p.ab = 13;
      soundEngine.play('pick', 0.75);
      this.toast('💻 Kappa-10 Skynet: 10 sn Tesis Ağ Taraması!');
    } else if (p.k === 'mtf_x8') {
      p.hp = Math.min(p.mhp, p.hp + 25);
      p.armor = Math.min(p.maxArmor, p.armor + 45);
      p.buff = 2.5;
      p.ab = 15;
      soundEngine.play('armor', 0.8);
      this.toast('❄️ Xi-8 En Son Düşenler: +25 Can & +45 Ağır Zırh!');
    } else if (p.k === 'mtf_s9') {
      this.radarBoost = 6;
      p.buff = 4.0;
      p.ab = 12;
      soundEngine.play('adren', 0.8);
      this.toast('🪂 Sigma-9 Valkürler: Hava İndirme Sürati & Tarama!');
    } else if (p.k === 'chaos') {
      p.buff = 3.5;
      p.ab = 12;
      soundEngine.play('adren', 0.7);
      this.toast('⚡ Kaos Taarruz Patlaması (+Hız)');
    } else if (p.k === 'chaos_heavy') {
      p.armor = Math.min(p.maxArmor, p.armor + 40);
      p.buff = 2.5;
      p.ab = 14;
      soundEngine.play('pick', 0.75);
      this.toast('🛡️ Juggernaut Zırh Takviyesi (+40 Zırh & Bastırma)');
    } else if (p.k === 'chaos_sniper') {
      this.radarBoost = 6;
      p.buff = 3.5;
      p.ab = 13;
      soundEngine.play('pick', 0.65);
      this.toast('🎯 Kaos Keskin Nişancı: Keşif Tarama & Çeviklik!');
    } else if (p.k === 'chaos_engineer') {
      p.armor = Math.min(p.maxArmor, p.armor + 20);
      p.ab = 12;
      this.spawnParticles(p.x, p.y, 1.1, 0xf97316, 12);
      soundEngine.play('boom', 0.85);
      for (const o of this.entities) {
        if (o !== p && !o.dead && this.isEntityHostile(p, o) && Math.hypot(o.x - p.x, o.y - p.y) < 95) {
          this.hitEntity(o, 38, p);
        }
      }
      for (const d of this.doors) {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;
        if (Math.hypot(dcx - p.x, dcy - p.y) < 115) {
          d.lock = 0;
          d.open = true;
        }
      }
      const nearSpot = this.nearestBreachable(p.x, p.y, 125, true);
      if (nearSpot && (nearSpot.kind !== 'vent' || this.canBreakVent(p))) {
        this.breachSpot(nearSpot, true, this.playerName, true);
      }
      this.toast('🧨 Kaos Sabotaj Uzmanı: C4 Şok Dalgası & Kapı Hack!');
    } else if (p.k === 'chaos_medic') {
      p.hp = Math.min(p.mhp, p.hp + 45);
      p.buff = 2.5;
      p.ab = 11;
      this.spawnParticles(p.x, p.y, 1.0, 0x10b981, 12);
      for (const o of this.entities) {
        if (
          o !== p &&
          !o.dead &&
          (o.team === 'C' || o.team === 'D') &&
          Math.hypot(o.x - p.x, o.y - p.y) < 175
        ) {
          o.hp = Math.min(o.mhp, o.hp + 45);
          this.spawnParticles(o.x, o.y, 1.0, 0x34d399, 6);
        }
      }
      soundEngine.play('heal', 0.85);
      this.toast('💉 Kaos Saha Sıhhiyesi: Çatışma Alanı Tedavisi (+45 HP)!');
    } else if (p.k === 'chaos_pyro') {
      p.armor = Math.min(p.maxArmor, p.armor + 25);
      p.buff = 3.0;
      p.ab = 12;
      this.spawnParticles(p.x, p.y, 1.15, 0xf97316, 14);
      this.spawnParticles(p.x, p.y, 0.9, 0xef4444, 10);
      soundEngine.play('boom', 0.8);
      for (const o of this.entities) {
        if (o !== p && !o.dead && this.isEntityHostile(p, o) && Math.hypot(o.x - p.x, o.y - p.y) < 130) {
          this.hitEntity(o, 36, p);
        }
      }
      this.toast('🔥 Kaos Alev Taarruz: Termit Patlaması!');
    } else if (p.k === 's682') {
      p.hp = Math.min(p.mhp, p.hp + 95);
      p.armor = Math.min(p.maxArmor, p.armor + 40);
      p.buff = 4.0;
      p.ab = 15;
      this.spawnParticles(p.x, p.y, 1.2, 0x84cc16, 14);
      soundEngine.play('scp_682', 0.95);
      for (const d of this.doors) {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;
        if (Math.hypot(dcx - p.x, dcy - p.y) < 125 && d.lvl <= 3) {
          d.lock = 0;
          d.open = true;
        }
      }
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 125) {
          this.hitEntity(o, 32, p);
        }
      }
      this.toast('🐊 SCP-682: Uyarlanabilir Yenilenme & Asit Kükremesi (+95 HP)!');
    } else if (p.k === 's035') {
      p.buff = 2.8;
      p.ab = 11;
      this.spawnParticles(p.x, p.y, 1.15, 0x18181b, 14);
      soundEngine.play('scp_035', 0.85);
      let hits = 0;
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 130) {
          this.hitEntity(o, 38, p);
          hits++;
        }
      }
      if (hits > 0) p.hp = Math.min(p.mhp, p.hp + hits * 15);
      this.toast('🎭 SCP-035: Aşındırıcı Maske Dalgası!');
    } else if (p.k === 's008') {
      p.hp = Math.min(p.mhp, p.hp + 40);
      p.buff = 3.5;
      p.ab = 11;
      this.spawnParticles(p.x, p.y, 1.15, 0x4ade80, 14);
      soundEngine.play('scp_008', 0.85);
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 140) {
          this.hitEntity(o, 30, p);
        }
      }
      this.toast('🧟 SCP-008: Veba Biyo-Bulutu (+40 HP)!');
    } else if (p.k === 's055') {
      if (!p.mx && !p.my) {
        p.ldx = -Math.sin(this.yaw);
        p.ldy = -Math.cos(this.yaw);
      }
      p.dash = 0.36;
      p.buff = 3.2;
      this.radarBoost = 7;
      p.ab = 9;
      this.spawnParticles(p.x, p.y, 1.2, 0x9333ea, 14);
      soundEngine.play('scp_055', 0.85);
      this.toast('🟪 SCP-055: Bilişsel Silme Fazı!');
    } else if (p.k === 's023') {
      if (!p.mx && !p.my) {
        p.ldx = -Math.sin(this.yaw);
        p.ldy = -Math.cos(this.yaw);
      }
      p.dash = 0.38;
      p.buff = 2.2;
      p.ab = 9;
      this.spawnParticles(p.x, p.y, 1.0, 0xf97316, 14);
      soundEngine.play('scp_023', 0.85);
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 120) {
          this.hitEntity(o, 34, p);
        }
      }
      this.toast('🐺 SCP-023: Kül Bakışı Atılması!');
    } else if (p.k === 'o5_director') {
      this.radarBoost = 12;
      p.armor = Math.min(p.maxArmor, p.armor + 30);
      p.buff = 3.5;
      p.ab = 14;
      soundEngine.play('pick', 0.8);
      this.toast('👑 O5 Konsey Direktörü: 12 sn Tam Tesis Taraması & +30 Zırh!');
    } else if (p.k === 'janitor') {
      p.stam = 100;
      p.buff = 3.8;
      p.ab = 10;
      soundEngine.play('pick', 0.6);
      this.toast('🧹 Tesis Görevlisi: Hızlı Servis Adımı!');
    } else if (p.k === 'engineer') {
      p.armor = Math.min(p.maxArmor, p.armor + 35);
      p.hp = Math.min(p.mhp, p.hp + 15);
      p.ab = 12;
      soundEngine.play('armor', 0.75);
      this.toast('🔧 Vakıf Mühendisi: Teknik Kalkan (+35 Zırh, +15 Can)!');
    } else if (p.k === 'mtf_o1') {
      this.radarBoost = 7;
      p.armor = Math.min(p.maxArmor, p.armor + 35);
      p.buff = 3.8;
      p.ab = 13;
      soundEngine.play('adren', 0.8);
      this.toast('⚖️ MTF Omega-1: Etik Komite Kalkanı!');
    } else if (p.k === 'mtf_nu7h') {
      p.armor = Math.min(p.maxArmor, p.armor + 45);
      p.buff = 3.0;
      p.ab = 14;
      soundEngine.play('armor', 0.85);
      this.toast('💥 MTF Nu-7 Ağır Topçu: +45 Ağır Zırh Bastırması!');
    } else if (p.k === 'chaos_exec') {
      this.radarBoost = 5;
      p.buff = 4.2;
      p.ab = 11;
      soundEngine.play('adren', 0.8);
      this.toast('🗡️ Kaos İnfazcı: Kızıl İnfaz Sürati!');
    } else if (p.k === 'd_veteran') {
      p.stam = 100;
      p.hp = Math.min(p.mhp, p.hp + 20);
      p.buff = 3.8;
      p.ab = 12;
      soundEngine.play('adren', 0.75);
      this.toast('🧱 Kıdemli Sınıf-D: Firar Adrenalini!');
    } else if (p.k === 's457') {
      p.buff = 3.6;
      p.ab = 11;
      this.spawnParticles(p.x, p.y, 1.2, 0xff5500, 18);
      this.spawnParticles(p.x, p.y, 1.0, 0xfacc15, 10);
      soundEngine.play('boom', 0.85);
      for (const o of this.entities) {
        if (o !== p && !o.dead && o.team !== 'S' && Math.hypot(o.x - p.x, o.y - p.y) < 135) {
          this.hitEntity(o, 40, p);
        }
      }
      this.toast('🔥 SCP-457: Cehennem Alev Dalgası!');
    }
  }

  private runScp914Upgrade(): void {
    const p = this.player;
    if (!p || p.dead) return;
    if (this.scp914Timer > 0) {
      this.toast(`⚙️ SCP-914 işliyor... (${this.scp914Timer.toFixed(1)} sn)`);
      return;
    }

    let upgradedSomething = false;
    this.scp914Timer = 2.4;
    soundEngine.play('scp914', 0.85);
    this.spawnParticles(SCP914_POS[0], SCP914_POS[1], 1.4, 0x10b981, 12);

    if (p.card < 4) {
      p.card++;
      upgradedSomething = true;
      this.toast(
        p.card === 4
          ? '💳 SCP-914: O5 KONSEY KARTI (Seviye 4) üretildi!'
          : `🪪 SCP-914: Kart Seviye ${p.card} seviyesine yükseltildi!`
      );
    }

    const gunUpgradeMap: Partial<Record<WeaponId, WeaponId>> = {
      pistol: 'usp_silenced',
      usp_silenced: 'smg',
      smg: 'mp7',
      mp7: 'p90',
      p90: 'vector',
      vector: 'famas',
      famas: 'asval',
      asval: 'aug',
      rifle: 'g36c',
      g36c: 'aug',
      aug: 'scar',
      scar: 'dmr',
      dmr: 'sniper',
      sniper: 'm200',
      m200: 'barrett',
      barrett: 'plasma_rifle',
      plasma_rifle: 'tesla',
      tesla: 'railgun',
      revolver: 'deagle',
      deagle: 'ak',
      ak: 'lmg',
      lmg: 'minigun',
      shotgun: 'm1014',
      m1014: 'spas12',
      spas12: 'aa12',
      aa12: 'lmg',
      // WWII chains
      luger: 'walther_p38',
      walther_p38: 'm1911',
      m1911: 'tt33',
      tt33: 'deagle',
      sten: 'm3grease',
      m3grease: 'mp40',
      mp40: 'thompson',
      thompson: 'ppsh41',
      ppsh41: 'p90',
      m1carbine: 'm1garand',
      m1garand: 'stg44',
      stg44: 'ak',
      lee_enfield: 'kar98k',
      kar98k: 'mosin',
      mosin: 'springfield',
      springfield: 'ptrs41',
      ptrs41: 'barrett',
      trench_gun: 'spas12',
      bren: 'bar',
      bar: 'dp28',
      dp28: 'mg42',
      mg42: 'minigun',
    };
    if (!p.w && p.team !== 'S' && p.card >= 2) {
      this.equipWeapon(p, 'pistol');
      upgradedSomething = true;
      this.toast(`⚙️ SCP-914: Savunma silahı üretildi (${WEAPONS.pistol.n})`);
    } else if (p.w && gunUpgradeMap[p.w]) {
      const nextGun = gunUpgradeMap[p.w]!;
      this.equipWeapon(p, nextGun);
      upgradedSomething = true;
      this.toast(`⚙️ SCP-914 Silah Yükseltmesi: ${WEAPONS[nextGun].n}`);
    } else if (p.armor < p.maxArmor) {
      p.armor = Math.min(p.maxArmor, p.armor + 35);
      upgradedSomething = true;
      this.toast('🛡️ SCP-914: +35 Zırh onarıldı!');
    }

    if (!upgradedSomething) {
      p.medkits = Math.min(3, p.medkits + 1);
      if (p.w) p.res += 30;
      this.toast('⚙️ SCP-914: +1 İlk Yardım & +30 Mermi üretildi!');
    }
  }

  public act(): void {
    if (this.gameState !== 'play' || !this.player || this.player.dead) return;
    if (Math.hypot(this.player.x - PANEL_POS[0], this.player.y - PANEL_POS[1]) <= 105) {
      if (this.player.card < 3) {
        this.toast('🔒 Seviye 3 kart gerekli!');
      } else if (!this.warhead && !this.detonated) {
        if (this.roomInfo && this.isHost) {
          this.performAdminAction({ type: 'warhead_toggle', active: true });
        } else {
          this.warhead = 90;
          this.warheadAuto = false;
          this.toast('☢️ ALFA SAVAŞ BAŞLIĞI başlatıldı! 90 sn içinde yüzeye çık!');
        }
      } else if (this.warhead > 10 && !this.warheadAuto) {
        if (this.roomInfo && this.isHost) {
          this.performAdminAction({ type: 'warhead_toggle', active: false });
        } else {
          this.warhead = 0;
          this.toast('☢️ Geri sayım iptal edildi.');
        }
      }
      return;
    }
    if (Math.hypot(this.player.x - SCP914_POS[0], this.player.y - SCP914_POS[1]) <= 95) {
      this.runScp914Upgrade();
      return;
    }
    const nearBreach = this.nearestBreachable(this.player.x, this.player.y, 95, true);
    if (nearBreach) {
      if (nearBreach.kind === 'vent') {
        if (this.canBreakVent(this.player)) {
          this.breachSpot(nearBreach, true, this.playerName, true);
        } else {
          this.toast('🔒 Havalandırma menfezlerini sadece Kaos İsyanı ve Sınıf-D kırabilir!');
        }
      } else if (this.player.team === 'C') {
        this.breachSpot(nearBreach, true, `${this.playerName} (C4)`, true);
      } else {
        this.toast('💥 Bu duvarı patlatmak için Kaos C4’ü veya El Bombası (G) gerekir!');
      }
      return;
    }
    this.ability();
  }

  public throwNade(): void {
    const p = this.player;
    if (this.gameState !== 'play' || !p || p.dead || !p.nd || p.ncd > 0) return;
    p.nd--;
    p.ncd = 0.8;
    p.at = 0.2;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      pbrMat(0x2a3a2a, { roughness: 0.6, metalness: 0.3 })
    );
    m.position.set(p.x * SC, 1.4, p.y * SC);
    this.scene.add(m);
    this.nades.push({
      mesh: m,
      x: p.x,
      y: p.y,
      h: 1.4,
      vx: -Math.sin(this.yaw) * 420,
      vy: -Math.cos(this.yaw) * 420,
      vh: 3 + this.pitch * 6,
      l: 1.3,
    });
    soundEngine.play('pin', 0.6);
  }

  private spawnParticles(x: number, y: number, h: number, color: number, count: number): void {
    if (this.particles.length > 48) return;
    let mat = this.particleMats.get(color);
    if (!mat) {
      mat = pbrMat(color, { roughness: 0.7 });
      this.particleMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x * SC, h, y * SC);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4,
        vy: 1 + Math.random() * 3,
        vz: (Math.random() - 0.5) * 4,
        l: 0.4 + Math.random() * 0.35,
      });
    }
  }

  private hitEntity(
    target: GameEntity,
    dmg: number,
    source: GameEntity | null,
    customSrcName?: string,
    isHeadshot = false
  ): void {
    if (target.dead) return;
    if (target === this.player && this.godMode) return;
    let remainingDmg = dmg;
    let hitArmor = false;
    if (target.armor > 0 && source) {
      const absorbed = Math.min(target.armor, dmg * 0.55);
      target.armor = Math.max(0, target.armor - absorbed);
      remainingDmg = dmg - absorbed * 0.85;
      hitArmor = absorbed > 0.5;
    }
    if (target.opticShieldTimer > 0 && source) {
      remainingDmg *= 0.82;
    }
    if (target === this.player && target.emote && remainingDmg >= 8) {
      this.cancelEmote();
    }

    target.hp -= remainingDmg;
    if (target.k === 's682' && source && source.team !== 'S' && target.hp > 0) {
      target.armor = Math.min(target.maxArmor, target.armor + 2);
    }
    if (source && !source.dead && source.team === 'S') {
      if (source.k === 's106') {
        source.hp = Math.min(source.mhp, source.hp + 10);
        this.spawnParticles(target.x, target.y, 1.0, 0x111111, 4);
      } else if (source.k === 's035') {
        source.hp = Math.min(source.mhp, source.hp + 8);
      } else if (source.k === 's023') {
        this.spawnParticles(target.x, target.y, 1.1, 0xf97316, 5);
      }
    }
    if (source) target.aggroId = source.id;
    if (source === this.player) {
      this.hitmarkerTimer = 0.18;
      if (isHeadshot) this.headshotTimer = 0.28;
    }
    const dist = target === this.player ? 0 : Math.hypot(target.x - this.player.x, target.y - this.player.y);
    if (source === this.player && isHeadshot) {
      soundEngine.play('headshot', 0.8, 0);
    } else if (hitArmor) {
      soundEngine.play('armor', 0.7, dist);
    } else {
      soundEngine.play(target === this.player ? 'hurt' : 'hit', 0.7, dist);
    }

    if (target === this.player) {
      this.flash = 0.5;
      if (source) {
        const dx = source.x - target.x;
        const dy = source.y - target.y;
        const fwd = dx * -Math.sin(this.yaw) + dy * -Math.cos(this.yaw);
        const rgt = dx * Math.cos(this.yaw) + dy * -Math.sin(this.yaw);
        this.damageDirDeg = (Math.atan2(rgt, fwd) * 180) / Math.PI;
        this.damageDirTimer = 1.05;
      }
    }
    this.spawnParticles(
      target.x,
      target.y,
      isHeadshot ? 1.65 : 1.2,
      isHeadshot ? 0xfacc15 : target.team === 'S' ? 0x55dd66 : 0xaa1515,
      isHeadshot ? 6 : 4
    );

    if (target.hp <= 0) {
      target.dead = true;
      target.rt = 7;
      target.dk = (Math.random() * 3) | 0;
      const srcName = customSrcName || (source ? (source.p ? this.playerName : source.name) : '☢️');
      const tgtName = target.p ? this.playerName : target.name;
      this.feed.push({
        id: this.feedId++,
        text: `${srcName} ${isHeadshot ? '🎯 ' : '➜ '}${tgtName}`,
        at: performance.now() / 1000,
      });
      if (this.feed.length > 8) this.feed.shift();

      soundEngine.play('die', 0.8, dist);

      if (source) {
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const d = Math.hypot(dx, dy) || 1;
        target.kx = dx / d;
        target.ky = dy / d;
        if (source.k === 's049' && !source.dead) {
          source.hp = Math.min(source.mhp, source.hp + 25);
          if (target.team !== 'S' && (this.isBotAuthority || !this.roomInfo)) {
            const activeZombies = this.entities.filter((x) => !x.dead && x.k === 's008').length;
            if (activeZombies < 4 && this.entities.length < 34) {
              const zombie = this.spawnNpc('s008');
              if (!this.hitWall(target.x, target.y, zombie.r)) {
                zombie.x = target.x;
                zombie.y = target.y;
                zombie.px = target.x;
                zombie.py = target.y;
                zombie.mesh?.position.set(target.x * SC, 0, target.y * SC);
              }
              this.spawnParticles(zombie.x, zombie.y, 1.15, 0x22c55e, 10);
              this.toast('🧑‍⚕️ SCP-049 kurbanını SCP-049-2 zombisine dönüştürdü!');
            }
          }
        }
      }
      if (target.k === 's173') {
        this.spawnParticles(target.x, target.y, 1.2, 0x999999, 8);
      }
      if (source === this.player) {
        this.kills++;
        this.streak++;
        soundEngine.play('kill', 0.65);
        const isScpKill = target.team === 'S';
        const xpReward = 45 + (isScpKill ? 45 : 0) + (isHeadshot ? 25 : 0) + (this.streak >= 3 ? 20 : 0);
        const creditReward =
          90 + (isScpKill ? 90 : 0) + (isHeadshot ? 45 : 0) + (this.streak >= 3 ? 50 : 0);
        this.grantReward(
          xpReward,
          creditReward,
          isScpKill ? 'SCP İmha' : isHeadshot ? 'Kafa Vuruşu' : 'Etkisizleştirme',
          { totalKills: 1 }
        );
        if (this.streak >= 2) {
          this.toast(`🔥 ${this.streak}’li Seri! (${isHeadshot ? 'Tam Kafadan!' : tgtName})`);
        }
      }
      if (target === this.player) {
        this.streak = 0;
        this.spectateTarget = null;
        if (!this.detonated) this.nextWave = Math.min(this.nextWave, this.roundTime + 25);
        this.toast('☠️ Öldün! Bir sonraki takviye dalgasını bekle.');
      }
    }
  }

  private nearestHostile(
    e: GameEntity,
    range: number,
    filter?: (o: GameEntity) => boolean
  ): GameEntity | null {
    let best: GameEntity | null = null;
    let bestDistSq = range * range;
    for (const o of this.entities) {
      if (o.dead || o === e) continue;
      if (filter ? !filter(o) : !this.isEntityHostile(e, o)) continue;
      const dx = o.x - e.x;
      const dy = o.y - e.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = o;
      }
    }
    return best;
  }

  private isPointInsideRoofedZone(x: number, y: number): boolean {
    for (const r of FACILITY_ROOMS) {
      if (r.roofed && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return true;
      }
    }
    for (const v of VENT_SHAFT_RECTS) {
      if (x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h) {
        return true;
      }
    }
    return false;
  }

  private intersectRayAABB(
    ox: number,
    oy: number,
    oz: number,
    invDx: number,
    invDy: number,
    invDz: number,
    minX: number,
    minY: number,
    minZ: number,
    maxX: number,
    maxY: number,
    maxZ: number,
    maxT: number,
    outNormal?: THREE.Vector3
  ): number {
    let tmin = 0;
    let tmax = maxT;
    let hitAxis = -1;
    let hitSign = 1;

    const tx1 = (minX - ox) * invDx;
    const tx2 = (maxX - ox) * invDx;
    const txmin = Math.min(tx1, tx2);
    const txmax = Math.max(tx1, tx2);
    if (txmin > tmin) {
      tmin = txmin;
      hitAxis = 0;
      hitSign = tx1 < tx2 ? -1 : 1;
    }
    tmax = Math.min(tmax, txmax);
    if (tmax < tmin) return -1;

    const ty1 = (minY - oy) * invDy;
    const ty2 = (maxY - oy) * invDy;
    const tymin = Math.min(ty1, ty2);
    const tymax = Math.max(ty1, ty2);
    if (tymin > tmin) {
      tmin = tymin;
      hitAxis = 1;
      hitSign = ty1 < ty2 ? -1 : 1;
    }
    tmax = Math.min(tmax, tymax);
    if (tmax < tmin) return -1;

    const tz1 = (minZ - oz) * invDz;
    const tz2 = (maxZ - oz) * invDz;
    const tzmin = Math.min(tz1, tz2);
    const tzmax = Math.max(tz1, tz2);
    if (tzmin > tmin) {
      tmin = tzmin;
      hitAxis = 2;
      hitSign = tz1 < tz2 ? -1 : 1;
    }
    tmax = Math.min(tmax, tzmax);
    if (tmax < tmin || tmax <= 0) return -1;

    if (outNormal && hitAxis >= 0) {
      outNormal.set(hitAxis === 0 ? hitSign : 0, hitAxis === 1 ? hitSign : 0, hitAxis === 2 ? hitSign : 0);
    }
    return tmin;
  }

  private raycastWorldObstacle3D(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
    checkSurfaces = true,
    outNormal?: THREE.Vector3
  ): number {
    let bestT = maxDist;
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    const invDx = Math.abs(dir.x) > 1e-7 ? 1 / dir.x : 1e12;
    const invDy = Math.abs(dir.y) > 1e-7 ? 1 / dir.y : 1e12;
    const invDz = Math.abs(dir.z) > 1e-7 ? 1 / dir.z : 1e12;

    for (const w of this.walls) {
      if (w.breached) continue;
      const topY = w.topY ?? 4.0;
      const t = this.intersectRayAABB(
        ox,
        oy,
        oz,
        invDx,
        invDy,
        invDz,
        w.x * SC,
        0,
        w.y * SC,
        (w.x + w.w) * SC,
        topY,
        (w.y + w.h) * SC,
        bestT,
        outNormal
      );
      if (t >= 0 && t < bestT) bestT = t;
    }

    for (const d of this.doors) {
      if (d.open) continue;
      const t = this.intersectRayAABB(
        ox,
        oy,
        oz,
        invDx,
        invDy,
        invDz,
        d.x * SC,
        0,
        d.y * SC,
        (d.x + d.w) * SC,
        4.0,
        (d.y + d.h) * SC,
        bestT,
        outNormal
      );
      if (t >= 0 && t < bestT) bestT = t;
    }

    if (checkSurfaces) {
      if (dir.y < -1e-5 && oy > 0) {
        const tFloor = -oy / dir.y;
        if (tFloor > 0 && tFloor < bestT) {
          bestT = tFloor;
          outNormal?.set(0, 1, 0);
        }
      } else if (dir.y > 1e-5 && oy < 4.0) {
        const tCeil = (4.0 - oy) / dir.y;
        if (tCeil > 0 && tCeil < bestT) {
          const hx = (ox + dir.x * tCeil) / SC;
          const hz = (oz + dir.z * tCeil) / SC;
          if (this.isPointInsideRoofedZone(hx, hz)) {
            bestT = tCeil;
            outNormal?.set(0, -1, 0);
          }
        }
      }
    }

    return bestT;
  }

  private getPlayerMuzzleRay(w: WeaponId, outOrigin: THREE.Vector3, outDir: THREE.Vector3): void {
    const p = this.player;
    this.camera.position.set(p.x * SC, this.eyeHeight, p.y * SC);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.syncViewmodelTransform(true);
    this.camera.updateMatrixWorld(true);
    this.vmRoot.updateMatrixWorld(true);

    outOrigin.set(0, 0.03 * 0.86, -WEAPONS[w].mz * 0.86);
    outOrigin.applyMatrix4(this.vmRoot.matrixWorld);
    outOrigin.applyMatrix4(this.camera.matrixWorld);

    outDir.set(0, 0, -1).applyQuaternion(this.vmRoot.quaternion).applyQuaternion(this.camera.quaternion).normalize();

    // Prevent gun muzzle from poking through walls or closed doors at point-blank range
    _v3.subVectors(outOrigin, this.camera.position);
    const eyeToMuzzle = _v3.length();
    if (eyeToMuzzle > 0.05) {
      _v2.copy(_v3).divideScalar(eyeToMuzzle);
      const blockT = this.raycastWorldObstacle3D(this.camera.position, _v2, eyeToMuzzle, false);
      if (blockT < eyeToMuzzle - 0.01) {
        outOrigin.copy(this.camera.position).addScaledVector(_v2, Math.max(0.05, blockT - 0.04));
      }
    }
  }

  private castBarrelRayHit(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDistM: number
  ): {
    hitDist: number;
    hitObstacle: boolean;
    entity: GameEntity | null;
    remotePlayer: RemotePlayerVisual | null;
    isHeadshot: boolean;
  } {
    _hitNormal.set(0, 1, 0);
    const wallT = this.raycastWorldObstacle3D(origin, dir, maxDistM, true, _hitNormal);
    let bestD = wallT;
    let best: GameEntity | null = null;
    let bestRemote: RemotePlayerVisual | null = null;
    let bestHeadshot = false;

    const testSphere = (cx: number, cy: number, cz: number, rad: number): number => {
      _v2.set(cx, cy, cz);
      _v3.subVectors(origin, _v2);
      const b = _v3.dot(dir);
      const c = _v3.dot(_v3) - rad * rad;
      const disc = b * b - c;
      if (disc < 0) return -1;
      const tHit = -b - Math.sqrt(disc);
      return tHit >= 0 ? tHit : -1;
    };

    for (const o of this.entities) {
      if (o === this.player || o.dead || !this.isEntityHostile(this.player, o)) continue;
      const headY =
        o.k === 's939' || o.k === 's023'
          ? 1.05
          : o.k === 's682'
            ? 1.15
            : o.k === 's096'
              ? 2.15
              : 1.72;
      const bodyY = o.k === 's939' || o.k === 's023' ? 0.85 : o.k === 's682' ? 0.9 : 1.1;
      const tHead = testSphere(o.x * SC, headY, o.y * SC, 0.36);
      const tBody = testSphere(o.x * SC, bodyY, o.y * SC, 0.8);
      const hitHead = tHead >= 0 && tHead <= bestD;
      const t = hitHead ? tHead : tBody;
      if (t < 0 || t > bestD) continue;
      best = o;
      bestRemote = null;
      bestD = t;
      bestHeadshot = hitHead;
    }

    for (const rp of this.remotePlayers.values()) {
      if (rp.state.dead || !this.isRemoteHostile(this.player.team, rp.state.team)) continue;
      const headY =
        rp.roleId === 's939' || rp.roleId === 's023'
          ? 1.05
          : rp.roleId === 's682'
            ? 1.15
            : rp.roleId === 's096'
              ? 2.15
              : 1.72;
      const bodyY = rp.roleId === 's939' || rp.roleId === 's023' ? 0.85 : rp.roleId === 's682' ? 0.9 : 1.1;
      const tHead = testSphere(rp.state.x * SC, headY, rp.state.y * SC, 0.36);
      const tBody = testSphere(rp.state.x * SC, bodyY, rp.state.y * SC, 0.82);
      const hitHead = tHead >= 0 && tHead <= bestD;
      const t = hitHead ? tHead : tBody;
      if (t < 0 || t > bestD) continue;
      best = null;
      bestRemote = rp;
      bestD = t;
      bestHeadshot = hitHead;
    }

    const hitObstacle = !best && !bestRemote && wallT < maxDistM - 0.02;
    return {
      hitDist: bestD,
      hitObstacle,
      entity: best,
      remotePlayer: bestRemote,
      isHeadshot: bestHeadshot,
    };
  }

  private aimCone(range: number, cone: number): GameEntity | null {
    let best: GameEntity | null = null;
    let bestAngle = cone;
    const fx = -Math.sin(this.yaw);
    const fy = -Math.cos(this.yaw);
    for (const o of this.entities) {
      if (o.dead || o === this.player || !this.isEntityHostile(this.player, o)) continue;
      const dx = o.x - this.player.x;
      const dy = o.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > range || d < 0.001) continue;
      const a = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dy * fy) / d)));
      if (a < bestAngle && this.los(this.player.x, this.player.y, o.x, o.y)) {
        bestAngle = a;
        best = o;
      }
    }
    return best;
  }

  private spawnImpactDecal(pos: THREE.Vector3, normal: THREE.Vector3, isPlasma = false): void {
    if (this.settings.graphics === 'low' || this.isSoftwareGl) return;
    if (this.decals.length >= 42) {
      const oldest = this.decals.shift();
      if (oldest) this.scene.remove(oldest);
    }
    const decal = new THREE.Mesh(this.decalGeo, isPlasma ? this.plasmaDecalMat : this.decalMat);
    decal.position.copy(pos).addScaledVector(normal, 0.018);
    _v1.copy(decal.position).add(normal);
    decal.lookAt(_v1);
    decal.rotateZ(Math.random() * Math.PI * 2);
    const s = isPlasma ? 1.45 : 0.78 + Math.random() * 0.4;
    decal.scale.setScalar(s);
    this.scene.add(decal);
    this.decals.push(decal);
  }

  private spawnTracer3D(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    isPlasma = false
  ): void {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.05) return;

    const mesh = new THREE.Mesh(this.tracerGeo, isPlasma ? this.plasmaTracerMat : this.tracerMat);
    mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    _v1.set(bx, by, bz);
    _v2.set(0, 1, 0);
    _lookMat.lookAt(mesh.position, _v1, _v2);
    mesh.quaternion.setFromRotationMatrix(_lookMat);
    mesh.rotateX(Math.PI / 2);
    mesh.scale.set(isPlasma ? 1.65 : 1, len, isPlasma ? 1.65 : 1);
    this.scene.add(mesh);
    const maxT = isPlasma ? 0.19 : 0.085;
    this.tracers.push({ mesh, t: maxT, maxT });
  }

  private perturbDirection(baseDir: THREE.Vector3, spreadRad: number, out: THREE.Vector3): void {
    if (spreadRad <= 1e-5) {
      out.copy(baseDir);
      return;
    }
    _up.set(0, 1, 0);
    if (Math.abs(baseDir.y) > 0.96) _up.set(1, 0, 0);
    _right.crossVectors(baseDir, _up).normalize();
    _up.crossVectors(_right, baseDir).normalize();
    const ang = Math.random() * Math.PI * 2;
    const r = Math.random() * spreadRad;
    out
      .copy(baseDir)
      .addScaledVector(_right, Math.cos(ang) * r)
      .addScaledVector(_up, Math.sin(ang) * r)
      .normalize();
  }

  private attack(e: GameEntity): void {
    if (e.cd > 0 || e.dead) return;
    const R = e.rng || (e.melee ? 55 : 0);
    if (!R) return;

    if (e.w) {
      if (e.rl > 0) return;
      if (e.mag <= 0) {
        if (e === this.player) {
          if (e.res > 0) this.reload();
          else if (!e.nt || this.roundTime > e.nt) {
            soundEngine.play('flash', 0.35);
            this.toast('❌ Mermi bitti!');
            e.nt = this.roundTime + 3;
          }
        } else {
          e.rl = WEAPONS[e.w].rel;
        }
        return;
      }
    }

    const diff = getDifficultyMultipliers(this.botConfig.difficulty);
    const isPlayerGun = e === this.player && !!e.rng && !!e.w;

    // Player ranged firing: strictly follows the 3D weapon barrel muzzle + direction
    if (isPlayerGun && e.w) {
      const q = WEAPONS[e.w];
      const pellets = q.pel || 1;
      e.cd = e.acd;

      this.getPlayerMuzzleRay(e.w, _rayOrigin, _rayDir);

      if (e === this.player && e.emote) this.cancelEmote();
      const crouchMult = e.crouch ? 0.55 : 1;
      const isPlasma = e.w === 'railgun' || e.w === 'plasma_rifle' || e.w === 'tesla';
      const adsMult = this.zoom
        ? e.w === 'sniper' || e.w === 'barrett' || e.w === 'm200' || e.w === 'springfield' || e.w === 'dmr'
          ? 0.15
          : 0.35
        : 1;
      const hasActiveLaser =
        getLaserColorHex(this.playerCosmetics.weaponDecor.tactical) !== null && this.laserOn;
      const laserMult = hasActiveLaser ? (this.zoom ? 0.85 : 0.72) : 1;
      const spreadEff = q.spread * crouchMult * adsMult * laserMult * (pellets > 1 ? 0.95 : 0.55);
      const maxDistM = R * SC;

      const entityHits = new Map<GameEntity, { dmg: number; isHeadshot: boolean }>();
      const remoteHits = new Map<RemotePlayerVisual, { dmg: number; isHeadshot: boolean }>();
      let firstImpactX = _rayOrigin.x + _rayDir.x * maxDistM;
      let firstImpactZ = _rayOrigin.z + _rayDir.z * maxDistM;
      let anyHit = false;
      let anyHeadshot = false;

      for (let i = 0; i < pellets; i++) {
        this.perturbDirection(_rayDir, spreadEff, _spreadDir);
        const res = this.castBarrelRayHit(_rayOrigin, _spreadDir, maxDistM);
        _hitPos.copy(_rayOrigin).addScaledVector(_spreadDir, res.hitDist);
        if (i === 0) {
          firstImpactX = _hitPos.x;
          firstImpactZ = _hitPos.z;
        }

        this.spawnTracer3D(
          _rayOrigin.x,
          _rayOrigin.y,
          _rayOrigin.z,
          _hitPos.x,
          _hitPos.y,
          _hitPos.z,
          isPlasma
        );

        if (res.entity) {
          anyHit = true;
          anyHeadshot = anyHeadshot || res.isHeadshot;
          const pelletDmg =
            e.dmg * (pellets > 1 ? 1 - (0.5 * (res.hitDist / SC)) / R : 1) * (res.isHeadshot ? 1.6 : 1);
          const prev = entityHits.get(res.entity);
          entityHits.set(res.entity, {
            dmg: (prev?.dmg ?? 0) + pelletDmg,
            isHeadshot: !!(prev?.isHeadshot || res.isHeadshot),
          });
        } else if (res.remotePlayer) {
          anyHit = true;
          anyHeadshot = anyHeadshot || res.isHeadshot;
          const pelletDmg =
            e.dmg * (pellets > 1 ? 1 - (0.5 * (res.hitDist / SC)) / R : 1) * (res.isHeadshot ? 1.6 : 1);
          const prev = remoteHits.get(res.remotePlayer);
          remoteHits.set(res.remotePlayer, {
            dmg: (prev?.dmg ?? 0) + pelletDmg,
            isHeadshot: !!(prev?.isHeadshot || res.isHeadshot),
          });
        } else if (res.hitObstacle && (i === 0 || isPlasma)) {
          const hitX = _hitPos.x / SC;
          const hitY = _hitPos.z / SC;
          const ventHit = this.nearestBreachable(hitX, hitY, 55, true);
          if (ventHit && ventHit.kind === 'vent' && this.canBreakVent(this.player)) {
            this.breachSpot(ventHit, true, this.playerName, true);
          }
          this.spawnParticles(
            hitX,
            hitY,
            Math.max(0.08, _hitPos.y),
            isPlasma ? 0x38bdf8 : 0xfbbf24,
            isPlasma ? 8 : 3
          );
          this.spawnImpactDecal(_hitPos, _hitNormal, isPlasma);
        }
      }

      this.worldMuzzleLight.position.copy(_rayOrigin);
      this.worldMuzzleLight.color.setHex(isPlasma ? 0x38bdf8 : 0xffbe55);
      this.worldMuzzleLight.intensity = 4.2;

      if (anyHit) {
        this.hitmarkerTimer = 0.18;
        if (anyHeadshot) this.headshotTimer = 0.28;
      }

      for (const [targetEnt, info] of entityHits) {
        this.hitEntity(targetEnt, info.dmg, e, undefined, info.isHeadshot);
      }

      if (this.roomInfo && this.net.connected) {
        if (remoteHits.size > 0) {
          for (const [rp, info] of remoteHits) {
            this.net.sendShoot({
              ax: _rayOrigin.x / SC,
              ay: _rayOrigin.z / SC,
              bx: rp.state.x,
              by: rp.state.y,
              weaponId: e.w,
              targetClientId: rp.state.clientId,
              dmg: info.dmg,
            });
          }
        } else {
          this.net.sendShoot({
            ax: _rayOrigin.x / SC,
            ay: _rayOrigin.z / SC,
            bx: firstImpactX / SC,
            by: firstImpactZ / SC,
            weaponId: e.w,
          });
        }
      }

      const muzzleType = this.playerCosmetics.weaponDecor.muzzle;
      const compMult = muzzleType === 'compensator' ? 0.82 : 1;
      const isSuppressed = muzzleType === 'suppressor' || e.w === 'usp_silenced';
      e.mag--;
      e.kick = q.kick * compMult * (e.crouch ? 0.6 : 1) * (this.zoom ? 0.7 : 1);
      e.mz = isSuppressed ? 0.025 : 0.06;
      e.at = 0.14;
      triggerViewmodelRecoil(this.vmAnim, e.kick, this.zoom);
      soundEngine.play(e.w, isSuppressed ? 0.72 : 1, 0);
      if (e.w === 'm1garand' && e.mag === 0) {
        soundEngine.play('garand_ping', 0.9, 0);
      }
      this.alertNearbyScps(e.x, e.y, isSuppressed ? 260 : 560, e);
      return;
    }

    // Melee (Player or SCP) or Bot ranged fire
    const t = e === this.player ? this.aimCone(R, 0.9) : this.nearestHostile(e, R);
    if (!t) return;
    if (e !== this.player && !e.noclip && !this.los(e.x, e.y, t.x, t.y)) return;

    const baseCd = e.dash > 0 ? e.acd / 2 : e.acd;
    e.cd = e === this.player ? baseCd : baseCd * diff.reactionDelay;
    if (e !== this.player) {
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.ldx = dx / d;
      e.ldy = dy / d;
    }

    if (e.rng && e.w) {
      const q = WEAPONS[e.w];
      const pellets = q.pel || 1;
      if (e.mesh && e.parts?.weaponMount) {
        e.mesh.updateMatrixWorld(true);
        _botMuzzle.set(0, 0.03 * 0.92, -q.mz * 0.92).applyMatrix4(e.parts.weaponMount.matrixWorld);
      } else {
        _botMuzzle.set(e.x * SC, 1.25, e.y * SC);
      }

      const targetY =
        t.k === 's939' || t.k === 's023'
          ? 0.85
          : t.k === 's682'
            ? 0.9
            : t.crouch
              ? 0.95
              : 1.25;
      const headY =
        t.k === 's939' || t.k === 's023'
          ? 1.05
          : t.k === 's682'
            ? 1.15
            : t.k === 's096'
              ? 2.15
              : 1.72;
      _botTarget.set(t.x * SC, targetY, t.y * SC);
      _dir.subVectors(_botTarget, _botMuzzle);
      const ddM = _dir.length() || 0.1;
      _dir.divideScalar(ddM);
      const maxBotDistM = Math.min(R * SC, ddM + 1.5);
      const dd = ddM / SC;
      const botSpread =
        q.spread * (1.55 - diff.aimAccuracy * 0.85) * (e.crouch ? 0.65 : 1) +
        (pellets > 1 ? 0.024 : 0.014);

      const testBotRaySphere = (cx: number, cy: number, cz: number, rad: number): number => {
        _v2.set(cx, cy, cz);
        _v3.subVectors(_botMuzzle, _v2);
        const b = _v3.dot(_spreadDir);
        const c = _v3.dot(_v3) - rad * rad;
        const disc = b * b - c;
        if (disc < 0) return -1;
        const hitT = -b - Math.sqrt(disc);
        return hitT >= 0 ? hitT : -1;
      };

      let totalBotDmg = 0;
      let anyHeadshot = false;
      const hitRadBody = 0.72 + diff.aimAccuracy * 0.24;

      for (let i = 0; i < pellets; i++) {
        this.perturbDirection(_dir, botSpread, _spreadDir);
        _hitNormal.set(0, 1, 0);
        const wallT = this.raycastWorldObstacle3D(_botMuzzle, _spreadDir, maxBotDistM, true, _hitNormal);
        const tHead = testBotRaySphere(t.x * SC, headY, t.y * SC, 0.34);
        const tBody = testBotRaySphere(t.x * SC, targetY, t.y * SC, hitRadBody);
        const hitHead = tHead >= 0 && tHead < wallT;
        const entT = hitHead ? tHead : tBody >= 0 && tBody < wallT ? tBody : -1;

        const finalDist = entT >= 0 ? entT : wallT;
        _hitPos.copy(_botMuzzle).addScaledVector(_spreadDir, finalDist);
        const botIsPlasma = e.w === 'railgun' || e.w === 'plasma_rifle' || e.w === 'tesla';
        this.spawnTracer3D(
          _botMuzzle.x,
          _botMuzzle.y,
          _botMuzzle.z,
          _hitPos.x,
          _hitPos.y,
          _hitPos.z,
          botIsPlasma
        );

        if (entT >= 0) {
          const pelletDmg =
            e.dmg * (pellets > 1 ? 1 - (0.5 * dd) / R : 1) * (hitHead ? 1.35 : 1);
          totalBotDmg += pelletDmg;
          anyHeadshot = anyHeadshot || hitHead;
        } else if (wallT < maxBotDistM - 0.05 && i === 0) {
          this.spawnParticles(_hitPos.x / SC, _hitPos.z / SC, Math.max(0.1, _hitPos.y), 0xfbbf24, 2);
          this.spawnImpactDecal(_hitPos, _hitNormal, botIsPlasma);
        }
      }

      if (totalBotDmg > 0) {
        this.hitEntity(t, totalBotDmg, e, undefined, anyHeadshot);
      }
      e.mz = 0.06;
      const distToPlayer = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      const botIsPlasmaFlash = e.w === 'railgun' || e.w === 'plasma_rifle' || e.w === 'tesla';
      if (distToPlayer < 420) {
        this.worldMuzzleLight.position.copy(_botMuzzle);
        this.worldMuzzleLight.color.setHex(botIsPlasmaFlash ? 0x38bdf8 : 0xffbe55);
        this.worldMuzzleLight.intensity = 3.2 * (1 - distToPlayer / 450);
      }
      this.spawnParticles(
        _botMuzzle.x / SC,
        _botMuzzle.z / SC,
        _botMuzzle.y,
        botIsPlasmaFlash ? 0x38bdf8 : 0xfde047,
        1
      );
      e.mag--;
      soundEngine.play(e.w, 1, distToPlayer);
      if (e.w === 'm1garand' && e.mag === 0) {
        soundEngine.play('garand_ping', 0.9, distToPlayer);
      }
      this.alertNearbyScps(e.x, e.y, 540, e);
    } else {
      soundEngine.play(
        e.team === 'S' ? this.getScpSound(e.k) : 'claw',
        0.82,
        e === this.player ? 0 : Math.hypot(e.x - this.player.x, e.y - this.player.y)
      );
      if (e === this.player) {
        this.vmAnim.attackParity = 1 - this.vmAnim.attackParity;
      }
      const strikeDmg = e.dmg * (e.dash > 0 ? 3 : 1) * (e.team === 'S' && e.buff > 0 ? 1.18 : 1);
      this.hitEntity(t, strikeDmg, e);
    }
    e.at = e.rng ? 0.16 : 0.36;
  }

  private moveEntity(e: GameEntity, dx: number, dy: number): void {
    if (e.noclip) {
      e.x += dx;
      e.y += dy;
    } else {
      // Sub-stepped axis-independent sliding prevents high-speed buffs/dashes from snagging on walls
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.min(8, Math.ceil(dist / 3.5)));
      const sdx = dx / steps;
      const sdy = dy / steps;
      for (let i = 0; i < steps; i++) {
        e.x += sdx;
        if (this.hitWall(e.x, e.y, e.r)) e.x -= sdx;
        e.y += sdy;
        if (this.hitWall(e.x, e.y, e.r)) e.y -= sdy;
      }
    }
    e.x = Math.max(e.r, Math.min(MAP_WIDTH - e.r, e.x));
    e.y = Math.max(e.r, Math.min(MAP_HEIGHT - e.r, e.y));
  }

  private stepEntity(e: GameEntity, dt: number): void {
    e.cd -= dt;
    e.buff = Math.max(0, e.buff - dt);
    e.dash = Math.max(0, e.dash - dt);
    e.ab = Math.max(0, e.ab - dt);
    if (e.opticShieldTimer > 0) {
      e.opticShieldTimer = Math.max(0, e.opticShieldTimer - dt);
    }
    if (e.emoteTimer > 0) {
      e.emoteTimer = Math.max(0, e.emoteTimer - dt);
      if (e.emoteTimer <= 0) e.emote = null;
    }
    if (!e.p) e.mz = Math.max(0, e.mz - dt);
    if (e.adrenTimer > 0) {
      e.adrenTimer = Math.max(0, e.adrenTimer - dt);
      e.hp = Math.min(e.mhp, e.hp + dt * 3.5);
    }
    if (e.rl > 0 && e.w && e !== this.player) {
      e.rl -= dt;
      if (e.rl <= 0) {
        e.mag = WEAPONS[e.w].mag;
      }
    }
    // Cap optic shield speed boost smoothly (1.28x) so movement stays crisp and controllable
    const buffSpeedMult = e.buff > 0 ? (e.opticShieldTimer > 0 ? 1.28 : 1.58) : 1;
    let sp =
      e.sp *
      buffSpeedMult *
      (e.adrenTimer > 0 ? 1.24 : 1) *
      (e.crouch ? 0.58 : 1) *
      (e.spr ? 1.45 : 1);
    let mx = e.mx;
    let my = e.my;
    if (e.emote && (mx || my) && EMOTES[e.emote].cancelsOnMove) {
      e.emote = null;
      e.emoteTimer = 0;
      if (e === this.player) {
        this.vmAnim.activeEmote = null;
        this.vmAnim.emoteTimer = 0;
      }
    }
    if (e.dash > 0) {
      sp = 520;
      mx = e.ldx;
      my = e.ldy;
    } else if (mx || my) {
      const l = Math.hypot(mx, my);
      e.ldx = mx / l;
      e.ldy = my / l;
    }
    const l = Math.hypot(mx, my) || 1;
    if (mx || my) {
      this.moveEntity(e, (mx / l) * sp * dt * Math.min(1, l), (my / l) * sp * dt * Math.min(1, l));
    }
  }

  private getScpSound(k: RoleId): SoundType {
    switch (k) {
      case 's173':
        return 'scp_173';
      case 's049':
        return 'scp_049';
      case 's096':
        return 'scp_096';
      case 's939':
        return 'scp_939';
      case 's106':
        return 'scp_106';
      case 's682':
        return 'scp_682';
      case 's035':
        return 'scp_035';
      case 's008':
        return 'scp_008';
      case 's055':
        return 'scp_055';
      case 's023':
        return 'scp_023';
      default:
        return 'scp';
    }
  }

  private runScpAi(e: GameEntity, dt: number): void {
    e.aiCd -= dt;
    e.wt -= dt;
    e.lastSeenTimer = Math.max(0, e.lastSeenTimer - dt);
    e.heardTimer = Math.max(0, e.heardTimer - dt);
    e.scpAlert = Math.max(0, e.scpAlert - dt);
    e.crouch = false;

    const diff = getDifficultyMultipliers(this.botConfig.difficulty);
    const rpTimersPaused =
      !this.autoBreach || this.rpPhase === 'breach_off' || this.rpPhase === 'safe';

    // Anti-stuck detector for non-noclip SCPs
    if (!e.noclip && e.dash <= 0 && (Math.abs(e.mx) > 0.05 || Math.abs(e.my) > 0.05)) {
      e.stuckTimer += dt;
      if (e.stuckTimer >= 0.55) {
        if (Math.hypot(e.x - e.stuckX, e.y - e.stuckY) < 8) {
          e.steerBias = -e.steerBias;
          e.wt = 0;
          const fallback = nearestNavNode(e.x, e.y, false);
          e.tx = fallback.x;
          e.ty = fallback.y;
        }
        e.stuckX = e.x;
        e.stuckY = e.y;
        e.stuckTimer = 0;
      }
    } else {
      e.stuckTimer = 0;
      e.stuckX = e.x;
      e.stuckY = e.y;
    }

    // Passive adaptive regeneration for SCP-682 out of combat
    if (e.k === 's682' && !e.cachedTargetId && e.hp < e.mhp) {
      e.hp = Math.min(e.mhp, e.hp + dt * 3.5);
    }

    // Containment pacing while cell door is locked (first 45s)
    if (e.y < 660 && !e.noclip && !rpTimersPaused && this.roundTime < 45) {
      e.spr = false;
      const observer = this.nearestHostile(e, 240);
      if (observer) {
        const dx = observer.x - e.x;
        const dy = observer.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.ldx = dx / d;
        e.ldy = dy / d;
      }
      if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 16) {
        e.wt = 2.0 + Math.random() * 1.5;
        e.tx = e.x + (Math.random() - 0.5) * 90;
        e.ty = Math.max(430, Math.min(600, 515 + (Math.random() - 0.5) * 90));
      }
      if (Math.hypot(e.tx - e.x, e.ty - e.y) > 14) {
        this.steerToward(e, e.tx, e.ty, 0.45);
      } else {
        e.mx = 0;
        e.my = 0;
      }
      return;
    }

    // Active SCP bots push open unlocked / low-clearance doors so they never stall in hallways
    if (!e.noclip && (this.roundTime >= 45 || rpTimersPaused || e.y >= 660)) {
      for (const door of this.doors) {
        if (door.open) continue;
        const dcx = door.x + door.w / 2;
        const dcy = door.y + door.h / 2;
        if (Math.hypot(dcx - e.x, dcy - e.y) < 62 && door.lvl <= 2 && door.lock <= 0) {
          door.open = true;
        }
      }
    }

    let target: GameEntity | null = null;
    if (e.cachedTargetId) {
      target =
        this.entities.find(
          (o) => o.id === e.cachedTargetId && !o.dead && this.isEntityHostile(e, o)
        ) || null;
      if (target) {
        const dCur = Math.hypot(target.x - e.x, target.y - e.y);
        const canSense =
          this.los(e.x, e.y, target.x, target.y) ||
          (e.k === 's106' && dCur < 260) ||
          (e.k === 's939' && dCur < 175) ||
          (e.k === 's096' && e.scpAlert > 0 && dCur < 440);
        if (canSense && dCur < diff.sightRange + 180) {
          e.lastSeenX = target.x;
          e.lastSeenY = target.y;
          e.lastSeenTimer = 6.5;
        } else {
          target = null;
          e.cachedTargetId = null;
        }
      } else {
        e.cachedTargetId = null;
      }
    }

    if (e.aiCd <= 0) {
      e.aiCd = 0.12 + Math.random() * 0.06;

      // Prioritize attacker if shot/damaged
      if (e.aggroId) {
        const attacker =
          this.entities.find(
            (o) => o.id === e.aggroId && !o.dead && this.isEntityHostile(e, o)
          ) || null;
        if (attacker) {
          const ad = Math.hypot(attacker.x - e.x, attacker.y - e.y);
          if (ad < 560 && (this.los(e.x, e.y, attacker.x, attacker.y) || ad < 190 || e.noclip)) {
            target = attacker;
            e.cachedTargetId = attacker.id;
            e.lastSeenX = attacker.x;
            e.lastSeenY = attacker.y;
            e.lastSeenTimer = 7.0;
          }
        } else {
          e.aggroId = null;
        }
      }

      if (!target) {
        const senseRange =
          diff.sightRange +
          (e.k === 's939' || e.k === 's023' || e.k === 's106' ? 125 : 70);
        let best: GameEntity | null = null;
        let bestScore = Infinity;
        for (const o of this.entities) {
          if (o.dead || o === e || !this.isEntityHostile(e, o)) continue;
          const d = Math.hypot(o.x - e.x, o.y - e.y);
          if (d > senseRange) continue;
          const hasLos =
            this.los(e.x, e.y, o.x, o.y) ||
            (e.k === 's106' && d < 240) ||
            (e.k === 's939' && d < 165);
          if (!hasLos) continue;
          // Prefer closer prey, and slightly prefer wounded targets
          const score = d * (0.75 + 0.25 * (o.hp / Math.max(1, o.mhp)));
          if (score < bestScore) {
            bestScore = score;
            best = o;
          }
        }
        if (best) {
          target = best;
          e.cachedTargetId = best.id;
          e.lastSeenX = best.x;
          e.lastSeenY = best.y;
          e.lastSeenTimer = 6.5;
        }
      }
    }

    if (target) {
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const distToPlayer = Math.hypot(e.x - this.player.x, e.y - this.player.y);

      if (e.k === 's173') {
        // Classic weeping-angel / blink-stalker behavior
        let watched = false;
        for (const o of this.entities) {
          if (o.dead || o.team === 'S' || !this.isEntityHostile(e, o)) continue;
          if (this.isHumanLookingAt(o, e, 0.42, 420)) {
            watched = true;
            break;
          }
        }
        if (watched) {
          if (e.scpAlert <= 0) {
            // Simulated human blink window every ~2.3s
            e.scpAlert = 2.3;
            e.ldx = dx / d;
            e.ldy = dy / d;
            if (d < 235 && e.ab <= 0) {
              e.dash = 0.34;
              e.ab = 4.2;
              soundEngine.play('scp_173', 0.6, distToPlayer);
            }
          }
          e.mx = 0;
          e.my = 0;
          e.spr = false;
          if (d <= (e.rng || 55)) this.attack(e);
          return;
        }
        e.spr = true;
        if (e.ab <= 0 && d < 250 && d > 58) {
          e.ldx = dx / d;
          e.ldy = dy / d;
          e.dash = 0.36;
          e.ab = 4.5;
          soundEngine.play('scp_173', 0.5, distToPlayer);
        }
        this.steerToward(e, target.x, target.y, 1.05);
        this.attack(e);
        return;
      }

      if (e.k === 's096') {
        const lookedAt = target.opticShieldTimer <= 0 && this.isHumanLookingAt(target, e, 0.65, 360);
        if ((lookedAt || e.aggroId != null || e.hp < e.mhp * 0.96) && e.scpAlert <= 0) {
          e.scpAlert = 7.0;
          e.buff = 4.8;
          e.ab = 11;
          soundEngine.play('scp_096', 0.9, distToPlayer);
        }
        const enraged = e.scpAlert > 0 || e.buff > 0;
        if (enraged) {
          for (const door of this.doors) {
            const dcx = door.x + door.w / 2;
            const dcy = door.y + door.h / 2;
            if (Math.hypot(dcx - e.x, dcy - e.y) < 105 && door.lvl <= 3) {
              door.lock = 0;
              door.open = true;
            }
          }
        }
        e.spr = enraged;
        this.steerToward(e, target.x, target.y, enraged ? 1.1 : 0.78);
        this.attack(e);
        return;
      }

      if (e.k === 's049') {
        e.spr = d > 110;
        if (e.ab <= 0 && d < 120 && (e.hp < e.mhp * 0.85 || d < 85)) {
          e.hp = Math.min(e.mhp, e.hp + 40);
          e.buff = 3.5;
          e.ab = 9;
          this.spawnParticles(e.x, e.y, 1.1, 0x22c55e, 10);
          soundEngine.play('scp_049', 0.75, distToPlayer);
          for (const o of this.entities) {
            if (o !== e && !o.dead && o.team !== 'S' && Math.hypot(o.x - e.x, o.y - e.y) < 120) {
              this.hitEntity(o, 24, e);
            }
          }
        }
        this.steerToward(e, target.x, target.y, 1.0);
        this.attack(e);
        return;
      }

      if (e.k === 's939') {
        e.spr = d > 80;
        if (e.ab <= 0 && d < 230 && d > 55) {
          e.ldx = dx / d;
          e.ldy = dy / d;
          e.dash = 0.28;
          e.ab = 7;
          soundEngine.play('scp_939', 0.8, distToPlayer);
        }
        const weave = d > 70 ? Math.sin(this.roundTime * 3.8 + e.id) * 0.24 : 0;
        this.steerToward(e, target.x, target.y, 1.05, weave);
        this.attack(e);
        return;
      }

      if (e.k === 's106') {
        e.spr = d > 95;
        if (e.ab <= 0 && d > 105 && d < 245) {
          this.spawnParticles(e.x, e.y, 0.8, 0x111111, 8);
          const step = Math.min(125, d - 34);
          e.x = Math.max(20, Math.min(MAP_WIDTH - 20, e.x + (dx / d) * step));
          e.y = Math.max(20, Math.min(MAP_HEIGHT - 20, e.y + (dy / d) * step));
          this.spawnParticles(e.x, e.y, 0.8, 0x111111, 8);
          e.buff = 2.0;
          e.ab = 7.5;
          soundEngine.play('scp_106', 0.75, distToPlayer);
        }
        this.steerToward(e, target.x, target.y, 1.0);
        this.attack(e);
        return;
      }

      if (e.k === 's682') {
        e.spr = d > 95;
        // Smash locked doors in its path during combat
        for (const door of this.doors) {
          const dcx = door.x + door.w / 2;
          const dcy = door.y + door.h / 2;
          if (Math.hypot(dcx - e.x, dcy - e.y) < 110 && door.lvl <= 3) {
            door.lock = 0;
            door.open = true;
          }
        }
        if (e.ab <= 0 && (e.hp < e.mhp * 0.75 || d < 150)) {
          e.hp = Math.min(e.mhp, e.hp + 75);
          e.armor = Math.min(e.maxArmor, e.armor + 30);
          e.buff = 4.0;
          e.ab = 14;
          this.spawnParticles(e.x, e.y, 1.1, 0x84cc16, 12);
          soundEngine.play('scp_682', 0.85, distToPlayer);
          for (const o of this.entities) {
            if (o !== e && !o.dead && o.team !== 'S' && Math.hypot(o.x - e.x, o.y - e.y) < 115) {
              this.hitEntity(o, 22, e);
            }
          }
        }
        this.steerToward(e, target.x, target.y, 1.04);
        this.attack(e);
        return;
      }

      if (e.k === 's035') {
        e.spr = d > 85;
        if (e.ab <= 0 && d < 125) {
          e.buff = 2.5;
          e.ab = 10;
          this.spawnParticles(e.x, e.y, 1.0, 0x18181b, 10);
          soundEngine.play('scp_035', 0.8, distToPlayer);
          let hits = 0;
          for (const o of this.entities) {
            if (o !== e && !o.dead && o.team !== 'S' && Math.hypot(o.x - e.x, o.y - e.y) < 125) {
              this.hitEntity(o, 26, e);
              hits++;
            }
          }
          if (hits > 0) e.hp = Math.min(e.mhp, e.hp + hits * 15);
        }
        const weave = d > 65 ? Math.sin(this.roundTime * 4.2 + e.id) * 0.28 : 0;
        this.steerToward(e, target.x, target.y, 1.05, weave);
        this.attack(e);
        return;
      }

      if (e.k === 's008') {
        e.spr = true;
        if (e.ab <= 0 && d < 130) {
          e.hp = Math.min(e.mhp, e.hp + 35);
          e.buff = 3.5;
          e.ab = 11;
          this.spawnParticles(e.x, e.y, 1.0, 0x4ade80, 10);
          soundEngine.play('scp_008', 0.8, distToPlayer);
          for (const o of this.entities) {
            if (o !== e && !o.dead && o.team !== 'S' && Math.hypot(o.x - e.x, o.y - e.y) < 130) {
              this.hitEntity(o, 22, e);
            }
          }
        }
        this.steerToward(e, target.x, target.y, 1.05);
        this.attack(e);
        return;
      }

      if (e.k === 's055') {
        e.spr = d > 75;
        const targetAiming = this.isHumanLookingAt(target, e, 0.74, 320);
        if (e.ab <= 0 && d < 210 && (targetAiming || d > 110)) {
          const flankAngle = Math.atan2(dy, dx) + (e.steerBias >= 0 ? 0.55 : -0.55);
          e.ldx = Math.cos(flankAngle);
          e.ldy = Math.sin(flankAngle);
          e.dash = 0.3;
          e.buff = 3.0;
          e.ab = 9;
          this.spawnParticles(e.x, e.y, 1.0, 0x9333ea, 10);
          soundEngine.play('scp_055', 0.7, distToPlayer);
        }
        const flankWeave = d > 70 ? (targetAiming ? 0.42 * e.steerBias : 0.18 * e.steerBias) : 0;
        this.steerToward(e, target.x, target.y, 1.08, flankWeave);
        this.attack(e);
        return;
      }

      if (e.k === 's023') {
        e.spr = true;
        const metGaze = target.opticShieldTimer <= 0 && this.isHumanLookingAt(target, e, 0.62, 260);
        if (e.ab <= 0 && (metGaze || d < 175)) {
          e.ldx = dx / d;
          e.ldy = dy / d;
          e.dash = 0.35;
          e.ab = 8.5;
          this.spawnParticles(e.x, e.y, 0.85, 0xf97316, 10);
          soundEngine.play('scp_023', 0.75, distToPlayer);
          for (const o of this.entities) {
            if (o !== e && !o.dead && o.team !== 'S' && Math.hypot(o.x - e.x, o.y - e.y) < 110) {
              this.hitEntity(o, 20, e);
            }
          }
        }
        const weave = d > 65 ? Math.sin(this.roundTime * 4.5 + e.id) * 0.25 : 0;
        this.steerToward(e, target.x, target.y, 1.12, weave);
        this.attack(e);
        return;
      }
    }

    // No active LOS target: pursue last-seen location, gunfire sound, or roam active hotspots
    if (e.lastSeenTimer > 0) {
      const distLast = Math.hypot(e.lastSeenX - e.x, e.lastSeenY - e.y);
      if (distLast < 32) {
        e.lastSeenTimer = 0;
      } else {
        e.spr = true;
        if (e.noclip || this.los(e.x, e.y, e.lastSeenX, e.lastSeenY)) {
          this.steerToward(e, e.lastSeenX, e.lastSeenY, 1.0);
        } else {
          if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 30) {
            e.wt = 0.7;
            e.goalNodeId = nearestNavNode(e.lastSeenX, e.lastSeenY, false).id;
            const wp = nextWaypointToward(e.x, e.y, e.goalNodeId, false);
            e.tx = wp.x;
            e.ty = wp.y;
          }
          this.steerToward(e, e.tx, e.ty, 1.0);
        }
        return;
      }
    }

    if (e.heardTimer > 0) {
      const distHeard = Math.hypot(e.heardX - e.x, e.heardY - e.y);
      if (distHeard < 45) {
        e.heardTimer = 0;
      } else {
        e.spr = distHeard > 180;
        if (e.noclip || this.los(e.x, e.y, e.heardX, e.heardY)) {
          this.steerToward(e, e.heardX, e.heardY, 0.96);
        } else {
          if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 30) {
            e.wt = 0.85;
            e.goalNodeId = nearestNavNode(e.heardX, e.heardY, false).id;
            const wp = nextWaypointToward(e.x, e.y, e.goalNodeId, false);
            e.tx = wp.x;
            e.ty = wp.y;
          }
          this.steerToward(e, e.tx, e.ty, 0.96);
        }
        return;
      }
    }

    // Active facility patrol (prefers populated sectors or key hubs)
    e.spr = false;
    if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 30) {
      e.wt = 1.6 + Math.random() * 1.4;
      let chosenGoal = pickBotGoalNode(e.k, e.card, this.roundTime, e.id);
      if ((e.id + Math.floor(this.roundTime / 14)) % 2 === 0) {
        const prey = this.nearestHostile(e, 1800);
        if (prey) {
          chosenGoal = nearestNavNode(prey.x, prey.y, false).id;
        }
      }
      e.goalNodeId = chosenGoal;
      if (e.noclip) {
        const gNode = nearestNavNode(e.x, e.y, false);
        const prey = this.nearestHostile(e, 2000);
        e.tx = prey ? prey.x : gNode.x;
        e.ty = prey ? prey.y : gNode.y;
      } else {
        const wp = nextWaypointToward(e.x, e.y, e.goalNodeId, false);
        e.tx = wp.x + (Math.random() - 0.5) * 32;
        e.ty = wp.y + (Math.random() - 0.5) * 32;
      }
    }
    this.steerToward(e, e.tx, e.ty, 0.86);
  }

  private runAi(e: GameEntity, dt: number): void {
    if (e.team === 'S') {
      this.runScpAi(e, dt);
      return;
    }

    e.aiCd -= dt;
    e.wt -= dt;

    const diff = getDifficultyMultipliers(this.botConfig.difficulty);
    const allowVents = this.canBreakVent(e);

    // Re-evaluate target / LOS at 6 Hz instead of every frame (eliminates CPU spikes)
    let target: GameEntity | null = null;
    if (e.cachedTargetId) {
      target =
        this.entities.find(
          (o) =>
            o.id === e.cachedTargetId &&
            !o.dead &&
            !(o.k === 's055' && o.buff > 0) &&
            this.isEntityHostile(e, o)
        ) || null;
      if (!target) e.cachedTargetId = null;
    }

    const huntTarget = e.huntTargetId
      ? this.entities.find((o) => o.id === e.huntTargetId && !o.dead && this.isEntityHostile(e, o)) || null
      : null;

    if (e.aiCd <= 0) {
      e.aiCd = 0.14 + Math.random() * 0.08;
      if (e.k === 'd' || e.k === 'sci') {
        const threat = this.nearestHostile(
          e,
          260,
          (o) =>
            !(o.k === 's055' && o.buff > 0) &&
            (o.team === 'S' ||
              o.team === 'C' ||
              (e.k === 'd' && !!(e.escapedWard || !this.isInDClassWard(e)) && this.isSecurityOrMtf(o.k)))
        );
        if (threat && this.los(e.x, e.y, threat.x, threat.y)) {
          target = threat;
          e.cachedTargetId = threat.id;
        } else {
          e.cachedTargetId = null;
          target = null;
        }
      } else {
        const range = diff.sightRange;
        if (
          huntTarget &&
          Math.hypot(huntTarget.x - e.x, huntTarget.y - e.y) < 520 &&
          this.los(e.x, e.y, huntTarget.x, huntTarget.y)
        ) {
          target = huntTarget;
          e.cachedTargetId = huntTarget.id;
        } else {
          const cand = this.nearestHostile(
            e,
            range,
            (o) => this.isEntityHostile(e, o) && !(o.k === 's055' && o.buff > 0)
          );
          if (cand && this.los(e.x, e.y, cand.x, cand.y)) {
            target = cand;
            e.cachedTargetId = cand.id;
          } else {
            e.cachedTargetId = null;
            target = null;
          }
        }
      }

      // Smart bot pickup collection (keycards nearby)
      if (!target && (e.k === 'd' || e.k === 'sci')) {
        for (let i = this.pickups.length - 1; i >= 0; i--) {
          const pk = this.pickups[i];
          if (pk.t === 'card' && Number(pk.lvl) > e.card && Math.hypot(pk.x - e.x, pk.y - e.y) < 32) {
            e.card = Number(pk.lvl);
            this.scene.remove(pk.mesh);
            this.pickups.splice(i, 1);
          }
        }
      }
    }

    if (target) {
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.ldx = dx / d;
      e.ldy = dy / d;
      if (e.k === 'd' || e.k === 'sci') {
        if (!e.w) {
          e.mx = -dx / d;
          e.my = -dy / d;
          return;
        }
      }
      e.crouch = !!(e.rng && d > 135 && Math.floor(this.roundTime * 0.7 + e.id) % 3 === 0);
      if (e.rng && d < e.rng * 0.58) {
        // Tactical strafe while firing
        const strafe = Math.sin(this.roundTime * 2.2 + e.id) > 0 ? 0.56 : -0.56;
        e.mx = (-dy / d) * strafe;
        e.my = (dx / d) * strafe;
      } else {
        e.mx = dx / d;
        e.my = dy / d;
      }
      this.attack(e);
      return;
    }

    e.crouch = false;

    // Nearest MTF / Security unit actively hunts escaped D-Class (bot or player) across corridors!
    if (huntTarget) {
      const hDist = Math.hypot(huntTarget.x - e.x, huntTarget.y - e.y);
      if (hDist < 220 && this.los(e.x, e.y, huntTarget.x, huntTarget.y)) {
        e.tx = huntTarget.x;
        e.ty = huntTarget.y;
      } else if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 32) {
        e.wt = 0.75;
        e.goalNodeId = nearestNavNode(huntTarget.x, huntTarget.y, allowVents).id;
        const wp = nextWaypointToward(e.x, e.y, e.goalNodeId, allowVents);
        e.tx = wp.x;
        e.ty = wp.y;
      }
      const dx = e.tx - e.x;
      const dy = e.ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.mx = dx / d;
      e.my = dy / d;
      e.spr = hDist > 160;
      return;
    }

    e.spr = false;
    // Waypoint graph patrol / escape navigation
    if (e.wt <= 0 || Math.hypot(e.tx - e.x, e.ty - e.y) < 28) {
      e.wt = 1.8 + Math.random() * 1.5;
      e.goalNodeId = pickBotGoalNode(e.k, e.card, this.roundTime, e.id);
      const wp = nextWaypointToward(e.x, e.y, e.goalNodeId, allowVents);
      e.tx = wp.x + (Math.random() - 0.5) * 45;
      e.ty = wp.y + (Math.random() - 0.5) * 45;
    }

    const dx = e.tx - e.x;
    const dy = e.ty - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.mx = (dx / d) * 0.72;
    e.my = (dy / d) * 0.72;

    // Only Chaos Insurgency and D-Class can break vents; Chaos can also breach C4 walls
    const botBreach = this.nearestBreachable(e.x, e.y, 70, true);
    if (botBreach) {
      if (
        (botBreach.kind === 'vent' && allowVents) ||
        (botBreach.kind === 'wall' && e.team === 'C' && this.roundTime > 12)
      ) {
        this.breachSpot(botBreach, true, e.name, true);
      }
    }

    // Bot Escape check at Exit Gate
    if ((e.k === 'd' || e.k === 'sci') && Math.hypot(EXIT_POS[0] - e.x, EXIT_POS[1] - e.y) < 62) {
      e.dead = true;
      e.gone = true;
      this.toast(`🏃 ${e.name} tesisten kaçtı!`);
    }
  }

  private animateCharacterRig(
    mesh: THREE.Group,
    parts: CharacterParts,
    animState: CharacterAnimState,
    roleId: RoleId,
    x: number,
    y: number,
    px: number,
    py: number,
    ph: number,
    ldx: number,
    ldy: number,
    at: number,
    buff: number,
    dash: number,
    hasWeapon: boolean,
    sprinting: boolean,
    crouching: boolean,
    reloading: boolean,
    baseSp: number,
    idSeed: number,
    dt: number,
    isEngaging = false,
    reloadProgress = 0,
    emote: EmoteId | null = null,
    emotion: EmotionState = 'calm'
  ): number {
    const moveSpeedNorm = Math.min(1.35, Math.hypot(x - px, y - py) / Math.max(dt, 0.001) / (baseSp || 150));

    updateCharacterRigAnimation(
      parts,
      animState,
      {
        roleId,
        moveSpeedNorm,
        sprinting,
        crouching,
        hasWeapon,
        isEngaging,
        attackTimer: at,
        reloading,
        reloadProgress,
        buffActive: buff > 0,
        dashTimer: dash,
        emote,
        emotion,
        time: this.roundTime,
        seed: idSeed,
      },
      dt
    );

    mesh.position.set(x * SC, 0, y * SC);

    let dRot = Math.atan2(ldx, ldy) - mesh.rotation.y;
    dRot = Math.atan2(Math.sin(dRot), Math.cos(dRot));
    mesh.rotation.y += dRot * Math.min(1, dt * 11);
    return ph + animState.phase;
  }

  private animateEntity(e: GameEntity, dt: number): void {
    e.at = Math.max(0, e.at - dt);
    if (!e.mesh || !e.parts) return;
    const p = e.parts;

    if (e.dead) {
      const first = !e.dtAnim;
      e.dtAnim += dt;
      const t = e.dtAnim;
      const f = Math.min(1, t / 0.72);
      // Natural collapse curve (knees buckle fast, torso settles with slight bounce)
      const buckle = Math.min(1, t / 0.28);
      const ef = 1 - Math.pow(1 - f, 3);
      const m = e.mesh;

      if (first) {
        m.rotation.y = Math.atan2(e.ldx, e.ldy);
        const poolColor =
          e.k === 's106' || e.k === 's035'
            ? 0x111113
            : e.k === 's682' || e.k === 's008'
              ? 0x367d18
              : e.k === 's055'
                ? 0x6b21a8
                : e.k === 's023'
                  ? 0xc2410c
                  : e.k === 's173'
                    ? 0x555555
                    : 0x6a0f0f;
        const pool = new THREE.Mesh(
          this.poolGeo,
          new THREE.MeshBasicMaterial({ color: poolColor, transparent: true, opacity: 0.78 })
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(e.x * SC, 0.04, e.y * SC);
        pool.scale.setScalar(0.05);
        this.scene.add(pool);
        this.entityMeshes.push(pool);
        e.pool = pool;
      }

      if (f < 1 && (e.kx || e.ky)) {
        this.moveEntity(e, e.kx * 220 * (1 - f) * dt, e.ky * 220 * (1 - f) * dt);
      }

      // Sink corpse smoothly in final 1s without mutating shared PBR materials
      const sinkY = e.rt < 1.0 ? -(1.0 - Math.max(0, e.rt)) * 1.4 : 0;
      m.position.set(e.x * SC, (e.k === 's106' ? -1.7 * ef : 0.18 * ef) + sinkY, e.y * SC);

      if (e.k === 's106') {
        p.la.rotation.x = p.ra.rotation.x = -1.2;
        p.body.position.y = -0.35 * ef;
      } else {
        // Multi-joint ragdoll-like collapse: knees buckle, spine folds/twists, arms splay out
        const sideSign = e.kx > 0 ? 1 : -1;
        m.rotation.x = e.dk === 2 ? 0.25 * ef : (e.dk === 1 ? 1.48 : -1.48) * ef * (e.k === 's096' ? 0.65 : 1);
        m.rotation.z = e.dk === 2 ? 1.48 * ef * sideSign : 0.18 * sideSign * ef;

        p.body.position.y = THREE.MathUtils.lerp(0, -0.18, buckle) * (1 - ef * 0.5);
        p.head.rotation.x = (e.dk === 1 ? -0.35 : 0.42) * ef;
        p.head.rotation.z = 0.25 * sideSign * ef;

        if (p.llLower) p.llLower.rotation.x = 1.25 * buckle * (1 - 0.5 * ef);
        if (p.rlLower) p.rlLower.rotation.x = 1.15 * buckle * (1 - 0.4 * ef);
        p.ll.rotation.x = -0.75 * buckle + 0.35 * ef;
        p.rl.rotation.x = -0.65 * buckle - 0.18 * ef;

        p.la.rotation.x = -1.9 * (1 - ef) + 0.32 * ef;
        p.ra.rotation.x = -1.5 * (1 - ef) - 0.24 * ef;
        p.la.rotation.z = -0.45 * ef;
        p.ra.rotation.z = 0.48 * ef;
        if (p.laForearm) p.laForearm.rotation.x = -0.25 * ef;
        if (p.raForearm) p.raForearm.rotation.x = -0.42 * ef;
        if (p.weaponMount) p.weaponMount.position.y = 1.14 - 0.35 * ef;
      }

      if (e.pool) {
        e.pool.scale.setScalar(0.1 + ef * (e.k === 's173' ? 0.7 : 1.15));
        if (e.rt < 1.0) {
          (e.pool.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.78 * e.rt);
        }
      }
      return;
    }

    const rlProgress = e.rl > 0 && e.w ? 1 - e.rl / WEAPONS[e.w].rel : 0;
    const emo = this.computeEmotionState(e);
    const botEmote =
      e.emote ??
      (e.isBot && emo === 'panic' && !e.w && e.hp < e.mhp * 0.9 ? 'panic' : null);
    this.animateCharacterRig(
      e.mesh,
      p,
      e.animState,
      e.k,
      e.x,
      e.y,
      e.px,
      e.py,
      e.ph,
      e.ldx,
      e.ldy,
      e.at,
      e.buff,
      e.dash,
      !!e.w,
      e.spr,
      e.crouch,
      e.rl > 0,
      e.sp,
      e.id,
      dt,
      !!e.cachedTargetId && e.rl <= 0,
      rlProgress,
      botEmote,
      emo
    );
    e.px = e.x;
    e.py = e.y;
  }

  private inZone(e: GameEntity, k: ZoneId): boolean {
    const z = ZONES[k];
    return e.x > z.x && e.x < z.x + z.w && e.y > z.y && e.y < z.y + z.h;
  }

  private inFacility(e: GameEntity): boolean {
    return e.x >= 80 && e.x <= 3500 && e.y >= 120 && e.y <= 2450;
  }

  private finishRound(title: string): void {
    this.gameState = 'over';
    this.paused = false;
    this.inputBlocked = false;
    this.zoom = false;
    this.vmRoot.visible = false;
    this.roundResultTitle = title;
    this.net.disconnect();
    this.roomInfo = null;
    this.clearRemoteVisuals();
    this.exitLock();
    this.onRoundEnd(title);
    this.pushHudSnapshot();
  }

  private computeRoundWinner(): void {
    const counts = { F: 0, C: 0, S: 0 };
    this.entities.forEach((e) => {
      if (!e.dead) counts[grpOf(e.team)]++;
    });
    let winner: 'F' | 'C' | 'S' | null = null;
    let max = 0;
    (['F', 'C', 'S'] as const).forEach((k) => {
      if (counts[k] > max) {
        max = counts[k];
        winner = k;
      }
    });
    const labels = { F: 'Vakıf', C: 'Kaos İsyanı ve Sınıf-D', S: 'SCP’ler' };
    const isPlayerWin = winner && grpOf(this.player.team) === winner;
    this.grantReward(
      isPlayerWin ? 120 : 45,
      isPlayerWin ? 300 : 110,
      isPlayerWin ? 'Tur Zaferi' : 'Tur Sonu',
      { totalRounds: 1, totalWins: isPlayerWin ? 1 : 0 }
    );
    const msg = winner
      ? `${isPlayerWin ? '🏆 TAKIMIN KAZANDI!' : '💀 Tur bitti'} — ${labels[winner]} kazandı`
      : '☢️ Kimse hayatta kalamadı — beraberlik';
    this.finishRound(msg);
  }

  private updateWorld(dt: number): void {
    this.roundTime += dt;

    if (this.rpItemCooldown > 0) this.rpItemCooldown = Math.max(0, this.rpItemCooldown - dt);
    if (this.rpItemUseTimer > 0) this.rpItemUseTimer = Math.max(0, this.rpItemUseTimer - dt);
    if (this.rpRewardCooldown > 0) this.rpRewardCooldown = Math.max(0, this.rpRewardCooldown - dt);
    if (this.levelUpBannerTimer > 0) {
      this.levelUpBannerTimer -= dt;
      if (this.levelUpBannerTimer <= 0) {
        this.levelUpBannerTimer = 0;
        this.levelUpBanner = null;
      }
    }
    if (this.player && !this.player.dead && this.gameState === 'play') {
      this.survivalRewardTimer -= dt;
      if (this.survivalRewardTimer <= 0) {
        this.survivalRewardTimer = 45;
        this.grantReward(20, 40, 'Hayatta Kalma');
      }
    }
    if (this.rpDocumentTimer > 0) {
      this.rpDocumentTimer -= dt;
      if (this.rpDocumentTimer <= 0) {
        this.rpDocument = null;
        this.rpDocumentTimer = 0;
      }
    }
    if (this.cameraFlash > 0) this.cameraFlash = Math.max(0, this.cameraFlash - dt * 3.8);

    // Live Geiger counter proximity clicking when held
    if (this.activeRpItem === 'geiger' && this.player && !this.player.dead) {
      const dScp = this.findNearestScpDistanceM(this.player.x, this.player.y);
      this.rpGeigerDistM = dScp;
      if (dScp !== null && dScp < 48) {
        this.rpGeigerTickTimer -= dt;
        if (this.rpGeigerTickTimer <= 0) {
          soundEngine.play('rp_geiger', Math.min(0.45, 0.14 + (1 - dScp / 48) * 0.3));
          this.rpGeigerTickTimer = Math.max(0.28, (dScp / 48) * 1.45);
        }
      }
    }

    // Live EMF meter level update when held
    if (this.activeRpItem === 'emf_meter' && this.player && !this.player.dead) {
      const dScp = this.findNearestScpDistanceM(this.player.x, this.player.y);
      this.rpEmfLevel = dScp === null ? 1 : dScp < 10 ? 5 : dScp < 20 ? 4 : dScp < 32 ? 3 : dScp < 46 ? 2 : 1;
    }

    // Update burning 3D emergency floor flares + rising red spark particles
    this.flareSparkTimer -= dt;
    const emitFlareSparks = this.flareSparkTimer <= 0;
    if (emitFlareSparks) this.flareSparkTimer = 0.22;
    for (let i = this.activeFlares.length - 1; i >= 0; i--) {
      const fl = this.activeFlares[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.scene.remove(fl.group);
        this.activeFlares.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, fl.life / 3);
      const flick = 0.85 + Math.sin(this.roundTime * 29 + i * 3.1) * 0.18;
      fl.light.intensity = 5.8 * flick * fade;
      fl.flameMat.emissiveIntensity = 3.4 * flick * fade;
      if (emitFlareSparks) {
        this.spawnParticles(fl.group.position.x / SC, fl.group.position.z / SC, 0.16, 0xff4522, 1);
      }
    }

    const rpTimersPaused = !this.autoBreach || this.rpPhase === 'breach_off' || this.rpPhase === 'safe';

    if (!rpTimersPaused) {
      while (this.eventIdx < TIMED_EVENTS.length && this.roundTime >= TIMED_EVENTS[this.eventIdx][0]) {
        this.toast(TIMED_EVENTS[this.eventIdx++][1]);
      }

      if (!this.autoDone && this.roundTime > 420 && !this.warhead && !this.detonated) {
        this.autoDone = true;
        this.warhead = 90;
        this.warheadAuto = true;
        this.toast('☢️ OTOMATİK ALFA SAVAŞ BAŞLIĞI başladı! Yüzeye kaçın!');
      }

      if (this.roundTime > 240) {
        this.entities.forEach((e) => {
          if (!e.dead && this.inZone(e, 'LCZ')) this.hitEntity(e, dt * 12, null);
        });
      }
    }

    if (this.warhead > 0) {
      const prevFloor = Math.floor(this.warhead);
      this.warhead -= dt;
      if (Math.floor(this.warhead) !== prevFloor) {
        soundEngine.play('alarm', 0.4);
      }
      if (this.warhead <= 0) {
        this.warhead = 0;
        this.detonated = true;
        this.endAt = this.roundTime + 4;
        soundEngine.play('boom', 1.5);
        this.toast('💥 PATLAMA!');
        this.entities.forEach((e) => {
          if (!e.dead && this.inFacility(e)) this.hitEntity(e, 9999, null);
        });
      }
    }

    if (!this.detonated && this.roundTime >= this.nextWave) {
      this.triggerReinforcementWave();
    }

    // Player movement & camera input
    if (!this.inputBlocked) {
      this.yaw += ((this.keys['arrowleft'] ? 1 : 0) - (this.keys['arrowright'] ? 1 : 0)) * 2 * dt;
      this.pitch = Math.max(
        -1.35,
        Math.min(1.35, this.pitch + ((this.keys['arrowup'] ? 1 : 0) - (this.keys['arrowdown'] ? 1 : 0)) * 1.5 * dt)
      );
    }

    const ix = this.inputBlocked ? 0 : this.joyX + (this.keys['d'] ? 1 : 0) - (this.keys['a'] ? 1 : 0);
    const iy = this.inputBlocked ? 0 : this.joyY + (this.keys['s'] ? 1 : 0) - (this.keys['w'] ? 1 : 0);
    const fx = -Math.sin(this.yaw);
    const fy = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const ry = -Math.sin(this.yaw);

    this.player.mx = this.player.dead ? 0 : fx * -iy + rx * ix;
    this.player.my = this.player.dead ? 0 : fy * -iy + ry * ix;

    const moving = Math.hypot(this.player.mx, this.player.my) > 0.1;
    this.player.spr =
      !this.player.dead &&
      !this.inputBlocked &&
      moving &&
      this.player.stam > 3 &&
      ((!!this.keys['shift'] && this.player.team !== 'S') || Math.hypot(this.joyX, this.joyY) > 0.93);
    this.sprint = this.player.spr;
    this.player.stam = this.godMode
      ? 100
      : Math.max(0, Math.min(100, this.player.stam + (this.player.spr ? -22 : 14) * dt));

    // Doors (respects RP/Private server overrides + bot keycard clearance)
    for (const d of this.doors) {
      let open = false;
      if (this.doorsOverride === 'open') {
        open = true;
      } else if (this.doorsOverride === 'locked') {
        open = false;
      } else if (!rpTimersPaused && d.lock > 0 && this.roundTime >= d.lock) {
        open = true;
      } else {
        const dcx = d.x + d.w / 2;
        const dcy = d.y + d.h / 2;
        if (
          !this.player.dead &&
          Math.abs(this.player.x - dcx) < 90 &&
          Math.abs(this.player.y - dcy) < 90
        ) {
          const lockedByTimer = !rpTimersPaused && this.roundTime < d.lock;
          if (lockedByTimer) {
            if (this.roundTime > d.noticeTimer) {
              this.toast(`⏳ Kapı ${Math.ceil(d.lock - this.roundTime)} sn sonra açılacak.`);
              d.noticeTimer = this.roundTime + 3;
            }
          } else if (d.lvl === 0 || (this.player.team === 'S' ? d.lvl <= 2 : this.player.card >= d.lvl)) {
            open = true;
          } else if (this.roundTime > d.noticeTimer) {
            this.toast(`🔒 Seviye ${d.lvl} kart gerekli!`);
            d.noticeTimer = this.roundTime + 3;
          }
        }
        // Smart bots can also open doors they have clearance for
        if (!open && (rpTimersPaused || this.roundTime >= d.lock)) {
          for (const e of this.entities) {
            if (!e.isBot || e.dead) continue;
            if (Math.abs(e.x - dcx) < 75 && Math.abs(e.y - dcy) < 75) {
              if (d.lvl === 0 || (e.team === 'S' ? d.lvl <= 2 : e.card >= d.lvl)) {
                open = true;
                break;
              }
            }
          }
        }
      }

      d.open = open;
      if (open && !d.wasOpen) {
        soundEngine.play('door', 0.6, Math.hypot(this.player.x - d.x, this.player.y - d.y));
      }
      d.wasOpen = open;
      d.mesh.position.y += ((open ? -2.2 : 2) - d.mesh.position.y) * Math.min(1, dt * 6);
    }

    // D-Class Ward Escape Detection + Nearest MTF/Security Pursuit Assignment (bot OR player)
    const escapedD: GameEntity[] = [];
    for (const e of this.entities) {
      e.huntTargetId = null;
      if (e.dead || e.k !== 'd') continue;
      if (!e.escapedWard && !this.isInDClassWard(e)) {
        e.escapedWard = true;
        if (e === this.player) {
          this.toast('🚨 D-KOĞUŞUNDAN ÇIKTIN! En yakın MTF ve Güvenlik birimleri seni avlıyor!');
        } else if (this.roundTime >= this.dEscapeAlertTimer) {
          this.dEscapeAlertTimer = this.roundTime + 6;
          this.toast(`🚨 ${e.name} D-Koğuşundan çıktı! En yakın Güvenlik/MTF imhaya yöneldi!`);
        }
      }
      if (e.escapedWard) escapedD.push(e);
    }
    if (escapedD.length > 0) {
      const hunters = this.entities.filter((b) => b.isBot && !b.dead && this.isSecurityOrMtf(b.k));
      const claimedHunters = new Set<number>();
      for (const dEnt of escapedD) {
        let bestHunter: GameEntity | null = null;
        let bestDistSq = Infinity;
        for (const h of hunters) {
          if (claimedHunters.has(h.id) && hunters.length > claimedHunters.size) continue;
          const dx = dEnt.x - h.x;
          const dy = dEnt.y - h.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestHunter = h;
          }
        }
        if (bestHunter) {
          bestHunter.huntTargetId = dEnt.id;
          claimedHunters.add(bestHunter.id);
        }
      }
    }

    // Entities update
    for (const e of this.entities) {
      if (e.dead) {
        if (e !== this.player) {
          e.rt -= dt;
          if (e.rt <= 0) e.gone = true;
        }
        continue;
      }
      if (e !== this.player) this.runAi(e, dt);
      this.stepEntity(e, dt);
    }

    if (this.entities.some((e) => e.gone)) {
      this.entities
        .filter((e) => e.gone)
        .forEach((e) => {
          if (e.mesh) this.scene.remove(e.mesh);
          if (e.pool) this.scene.remove(e.pool);
        });
      this.entities = this.entities.filter((e) => !e.gone);
    }

    if ((this.atkOn || (!this.inputBlocked && this.keys[' '])) && !this.player.dead) {
      this.attack(this.player);
    }

    // Pickups
    if (!this.player.dead) {
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        pk.mesh.rotation.y += dt * 1.6;
        pk.mesh.position.y = 0.7 + Math.sin(this.roundTime * 3 + i) * 0.1;

        if (Math.hypot(pk.x - this.player.x, pk.y - this.player.y) < 30) {
          if (pk.t === 'card') {
            const lvl = Number(pk.lvl);
            if (lvl <= this.player.card) continue;
            this.player.card = lvl;
            this.toast(`🪪 Seviye ${lvl} kart alındı!`);
          } else if (pk.t === 'nade') {
            this.player.nd++;
            this.toast('💣 El bombası alındı!');
          } else if (pk.t === 'ammo') {
            if (!this.player.w) continue;
            this.player.res += 30;
            this.toast('📦 +30 mermi');
          } else if (pk.t === 'armor') {
            if (this.player.armor >= this.player.maxArmor) continue;
            this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 50);
            this.toast('🛡️ Çelik Yelek alındı (+50 Zırh)');
          } else if (pk.t === 'med') {
            if (this.player.medkits >= 3 && this.player.hp >= this.player.mhp) continue;
            if (this.player.hp < this.player.mhp * 0.65 && this.player.medkits === 0) {
              this.player.hp = Math.min(this.player.mhp, this.player.hp + 40);
              this.toast('🩹 +40 Can iyileşildi');
            } else if (this.player.medkits < 3) {
              this.player.medkits++;
              this.toast(`🩹 İlk Yardım Çantası çantaya eklendi (${this.player.medkits}/3 · Tuş: 3/H)`);
            } else {
              this.player.hp = Math.min(this.player.mhp, this.player.hp + 40);
              this.toast('🩹 +40 Can iyileşildi');
            }
          }

          this.scene.remove(pk.mesh);
          this.pickups.splice(i, 1);
          soundEngine.play('pick', 0.6);
          if (pk.t === 'med') this.addPickup('med', null, 0);
        }
      }
    }

    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.t -= dt;
      const frac = Math.max(0, tr.t / tr.maxT);
      tr.mesh.scale.x = frac;
      tr.mesh.scale.z = frac;
      if (tr.t <= 0) {
        this.scene.remove(tr.mesh);
        this.tracers.splice(i, 1);
      }
    }

    this.flash = Math.max(0, this.flash - dt);
    this.damageDirTimer = Math.max(0, this.damageDirTimer - dt);
    if (this.damageDirTimer <= 0) this.damageDirDeg = null;
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.headshotTimer = Math.max(0, this.headshotTimer - dt);
    this.scp914Timer = Math.max(0, this.scp914Timer - dt);
    this.radarBoost = Math.max(0, this.radarBoost - dt);
    this.player.ncd = Math.max(0, this.player.ncd - dt);
    this.boomLight.intensity = Math.max(0, this.boomLight.intensity - dt * 14);
    this.worldMuzzleLight.intensity = Math.max(0, this.worldMuzzleLight.intensity - dt * 72);

    // Grenades & Explosions
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i];
      n.l -= dt;
      const nx = n.x + n.vx * dt;
      const ny = n.y + n.vy * dt;
      if (this.hitWall(nx, n.y, 4)) n.vx *= -0.4;
      else n.x = nx;
      if (this.hitWall(n.x, ny, 4)) n.vy *= -0.4;
      else n.y = ny;
      n.h += n.vh * dt;
      n.vh -= 9 * dt;
      if (n.h < 0.2) {
        n.h = 0.2;
        n.vh *= -0.4;
        n.vx *= 0.6;
        n.vy *= 0.6;
      }
      n.mesh.position.set(n.x * SC, n.h, n.y * SC);
      n.mesh.rotation.x += dt * 8;
      if (n.l <= 0) {
        const boom = new THREE.Mesh(
          new THREE.SphereGeometry(1, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xff9a33, transparent: true, opacity: 0.8 })
        );
        boom.position.set(n.x * SC, 0.8, n.y * SC);
        this.scene.add(boom);
        this.booms.push({ mesh: boom, l: 0.4 });
        this.spawnParticles(n.x, n.y, 0.8, 0xffaa33, 10);
        this.spawnParticles(n.x, n.y, 0.8, 0x444444, 6);
        this.boomLight.position.set(n.x * SC, 2.2, n.y * SC);
        this.boomLight.intensity = 6;
        soundEngine.play('boom', 1, Math.hypot(n.x - this.player.x, n.y - this.player.y));
        this.alertNearbyScps(n.x, n.y, 900, this.player);

        for (const b of this.breachables) {
          if (!b.breached && Math.hypot(b.x + b.w / 2 - n.x, b.y + b.h / 2 - n.y) < 145) {
            if (b.kind === 'vent' && !this.canBreakVent(this.player)) continue;
            this.breachSpot(b, true, this.playerName, true);
          }
        }
        for (const e of this.entities) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - n.x, e.y - n.y);
          if (d < 170 && this.los(n.x, n.y, e.x, e.y)) {
            this.hitEntity(e, 110 * (1 - d / 170), this.player);
          }
        }
        this.scene.remove(n.mesh);
        this.nades.splice(i, 1);
      }
    }

    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i];
      b.l -= dt;
      const f = 1 - b.l / 0.4;
      b.mesh.scale.setScalar(0.5 + f * 4.5);
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - f));
      if (b.l <= 0) {
        this.scene.remove(b.mesh);
        this.booms.splice(i, 1);
      }
    }

    // Ambient SCP sound (signature vocalization per anomaly)
    this.scpSoundTimer -= dt;
    if (this.scpSoundTimer <= 0) {
      this.scpSoundTimer = 6.5 + Math.random() * 7.5;
      const scps = this.entities.filter((e) => e.team === 'S' && !e.dead && !e.p);
      if (scps.length) {
        const s = scps[(Math.random() * scps.length) | 0];
        soundEngine.play(
          this.getScpSound(s.k),
          0.75,
          Math.hypot(s.x - this.player.x, s.y - this.player.y)
        );
      }
    }

    // Subtle SCP anomaly ambient aura particles for nearby entities
    this.scpTrailTimer -= dt;
    if (this.scpTrailTimer <= 0) {
      this.scpTrailTimer = 0.28;
      for (const s of this.entities) {
        if (s.team !== 'S' || s.dead || s.p) continue;
        if (Math.hypot(s.x - this.player.x, s.y - this.player.y) > 420) continue;
        if (s.k === 's106') {
          this.spawnParticles(s.x, s.y, 0.35, 0x111827, 1);
        } else if (s.k === 's023') {
          this.spawnParticles(s.x, s.y, 0.75, 0xf97316, 1);
        } else if (s.k === 's055') {
          this.spawnParticles(s.x, s.y, 1.05, 0x9333ea, 1);
        } else if (s.k === 's008') {
          this.spawnParticles(s.x, s.y, 0.9, 0x4ade80, 1);
        } else if (s.k === 's682' && s.buff > 0) {
          this.spawnParticles(s.x, s.y, 0.85, 0x84cc16, 2);
        } else if (s.k === 's096' && s.buff > 0) {
          this.spawnParticles(s.x, s.y, 1.15, 0xdc2626, 2);
        }
      }
    }

    // Weapon kick & bob
    this.player.kick *= Math.pow(0.002, dt);
    this.player.mz = Math.max(0, this.player.mz - dt);
    const prevBob = this.player.bob;
    this.player.bob =
      prevBob + dt * (Math.hypot(this.player.mx, this.player.my) > 0.1 ? (this.sprint ? 13 : 9) : 0);
    if (Math.floor(this.player.bob / Math.PI) !== Math.floor(prevBob / Math.PI) && !this.player.dead) {
      soundEngine.play('step', 0.35);
    }

    if (this.player.rl > 0 && this.player.w) {
      this.player.rl -= dt;
      if (this.player.rl <= 0) {
        const needed = Math.min(WEAPONS[this.player.w].mag - this.player.mag, this.player.res);
        this.player.mag += needed;
        this.player.res -= needed;
      }
    }

    stepViewmodelDynamics(this.vmAnim, dt, {
      zoomed: this.zoom,
      sprinting: this.sprint && Math.hypot(this.player.mx, this.player.my) > 0.1,
      crouching: this.player.crouch,
      reloading: this.player.rl > 0,
      firingRecently: this.player.at > 0 || this.atkOn,
    });

    for (const e of this.entities) this.animateEntity(e, dt);

    // Animate remote players smoothly
    for (const rp of this.remotePlayers.values()) {
      rp.at = Math.max(0, rp.at - dt);
      rp.mesh.visible = !rp.state.dead;
      if (rp.state.dead) continue;
      const nx = rp.px + (rp.state.x - rp.px) * Math.min(1, dt * 14);
      const ny = rp.py + (rp.state.y - rp.py) * Math.min(1, dt * 14);
      const ldx = -Math.sin(rp.state.yaw);
      const ldy = -Math.cos(rp.state.yaw);
      rp.ph = this.animateCharacterRig(
        rp.mesh,
        rp.parts,
        rp.animState,
        rp.roleId,
        nx,
        ny,
        rp.px,
        rp.py,
        rp.ph,
        ldx,
        ldy,
        rp.at,
        0,
        0,
        !!rp.weaponId,
        !!rp.state.sprint,
        false,
        false,
        ROLES[rp.roleId].sp,
        rp.state.x,
        dt,
        false,
        0,
        rp.state.emote ?? null,
        rp.state.hp < rp.state.maxHp * 0.35 ? 'injured' : 'calm'
      );
      rp.px = nx;
      rp.py = ny;
    }

    // Animate synced remote bots (when not bot authority)
    for (const rb of this.remoteBots.values()) {
      rb.at = Math.max(0, rb.at - dt);
      rb.mesh.visible = !rb.dead;
      if (rb.dead) continue;
      rb.x += (rb.tx - rb.x) * Math.min(1, dt * 12);
      rb.y += (rb.ty - rb.y) * Math.min(1, dt * 12);
      rb.ph = this.animateCharacterRig(
        rb.mesh,
        rb.parts,
        rb.animState,
        rb.roleId,
        rb.x,
        rb.y,
        rb.px,
        rb.py,
        rb.ph,
        rb.ldx,
        rb.ldy,
        rb.at,
        0,
        0,
        !!rb.weaponId,
        false,
        false,
        false,
        ROLES[rb.roleId].sp,
        rb.id,
        dt
      );
      rb.px = rb.x;
      rb.py = rb.y;
    }

    // Network sync (20 Hz player state + 10 Hz bot authority sync)
    if (this.roomInfo && this.net.connected) {
      this.netSyncTimer += dt;
      if (this.netSyncTimer >= 0.05) {
        this.netSyncTimer = 0;
        this.net.sendPlayerState({
          x: this.player.x,
          y: this.player.y,
          yaw: this.yaw,
          roleId: this.player.k,
          hp: this.player.hp,
          maxHp: this.player.mhp,
          weaponId: this.player.w,
          dead: this.player.dead,
          sprint: this.player.spr,
          kills: this.kills,
          skin: this.playerCosmetics.characterSkin,
          weaponPattern: this.playerCosmetics.weaponPattern,
          weaponDecor: this.playerCosmetics.weaponDecor,
          emote: this.player.emote,
        });
      }

      if (this.isBotAuthority) {
        this.botSyncTimer += dt;
        if (this.botSyncTimer >= 0.1) {
          this.botSyncTimer = 0;
          const payload: RemoteBotState[] = this.entities
            .filter((e) => e.isBot)
            .map((e) => ({
              id: e.id,
              name: e.name,
              roleId: e.k,
              x: Math.round(e.x),
              y: Math.round(e.y),
              ldx: Number(e.ldx.toFixed(2)),
              ldy: Number(e.ldy.toFixed(2)),
              hp: Math.round(e.hp),
              mhp: e.mhp,
              weaponId: e.w,
              dead: e.dead,
              at: Number(e.at.toFixed(2)),
            }));
          this.net.sendBotSync(payload);
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.l -= dt;
      pt.vy -= 9 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.04, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      if (pt.l <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Player Escape check
    if (
      !this.player.dead &&
      (this.player.k === 'd' || this.player.k === 'sci') &&
      Math.hypot(EXIT_POS[0] - this.player.x, EXIT_POS[1] - this.player.y) < 62
    ) {
      this.grantReward(180, 450, 'Tesisten Kaçış!', { totalEscapes: 1, totalRounds: 1, totalWins: 1 });
      this.finishRound(
        `🏃 KAÇTIN! ${this.player.k === 'd' ? 'Kaos’a katıldın 🥷' : 'MTF seni kurtardı 💂'}`
      );
      return;
    }

    // Only auto-end round in solo/public non-roleplay matches
    const isRoleplay = this.roomInfo?.kind === 'roleplay' || this.rpPhase === 'breach_off' || this.rpPhase === 'safe';
    if (this.detonated && this.roundTime > this.endAt) {
      this.computeRoundWinner();
    } else if (!isRoleplay && this.roundTime > 12 && !this.detonated && this.remotePlayers.size === 0) {
      const aliveTeams = new Set<string>();
      this.entities.forEach((e) => {
        if (!e.dead) aliveTeams.add(grpOf(e.team));
      });
      if (aliveTeams.size <= 1) this.computeRoundWinner();
    }
  }

  private getZoneLabel(x: number, y: number): string {
    for (const v of VENT_SHAFT_RECTS) {
      if (x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h) {
        return v.label;
      }
    }
    const ordered = FACILITY_ROOMS.filter(
      (r) => r.id !== 'north_corridor' && r.id !== 'mid_corridor_n' && r.id !== 'mid_corridor_s'
    );
    for (const r of ordered) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r.label;
      }
    }
    for (const r of FACILITY_ROOMS) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r.label;
      }
    }
    return 'Site-19 Tesisi';
  }

  private syncViewmodelTransform(forBallistics = false): void {
    const p = this.player;
    if (!p) return;
    const w = p.w;
    const rl = w && p.rl > 0 ? 1 - p.rl / WEAPONS[w].rel : 0;
    const moveSpeedNorm = Math.min(1.2, Math.hypot(p.mx, p.my));
    const pose = computeViewmodelPose(this.vmAnim, {
      weaponId: w,
      bob: p.bob,
      moveSpeedNorm,
      swayX: this.swayX,
      swayY: this.swayY,
      reloadProgress: rl,
      time: this.roundTime,
      forBallistics,
    });
    this.vmRoot.position.set(pose.posX, pose.posY, pose.posZ);
    this.vmRoot.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
  }

  private updateCameraAndViewmodel(): void {
    this.rotor.rotation.y += 0.35;
    this.tailRotor.rotation.z += 0.55;
    for (const f of this.ventFans) f.rotation.y += 0.16;
    this.fireLight.intensity = 1.1 + Math.random() * 0.45;
    const gearSpd = this.scp914Timer > 0 ? 0.14 : 0.015;
    this.scp914Gear1.rotation.z += gearSpd;
    this.scp914Gear2.rotation.z -= gearSpd * 1.4;
    (this.scp914Light.material as THREE.MeshStandardMaterial).emissiveIntensity =
      this.scp914Timer > 0 ? 2.4 + Math.sin(this.roundTime * 18) * 0.9 : 1.1;

    if (this.warhead > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.roundTime * 10);
      (this.panelBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.0 + pulse * 1.4;
      this.warheadAlarmLight.intensity = 1.2 + pulse * 3.4;
    } else {
      this.warheadAlarmLight.intensity = 0;
    }

    if (this.dustPoints && this.dustPoints.visible) {
      this.dustPoints.position.x = Math.sin(this.roundTime * 0.22) * 0.45;
      this.dustPoints.position.y = Math.sin(this.roundTime * 0.35) * 0.14;
      this.dustPoints.position.z = Math.cos(this.roundTime * 0.19) * 0.45;
    }

    // Texel-snapped player-centered shadow frustum for razor-sharp shadows near player
    if (this.sunLight.castShadow && this.player) {
      const focusX = (this.player.dead && this.spectateTarget ? this.spectateTarget.x : this.player.x) * SC;
      const focusZ = (this.player.dead && this.spectateTarget ? this.spectateTarget.y : this.player.y) * SC;
      const mapSize = this.sunLight.shadow.mapSize.x || 1024;
      const texel = 76 / mapSize;
      const sx = Math.round(focusX / texel) * texel;
      const sz = Math.round(focusZ / texel) * texel;
      this.sunLight.target.position.set(sx, 0, sz);
      this.sunLight.position.set(sx + 26, 56, sz + 22);
      this.sunLight.target.updateMatrixWorld();
    }

    if (this.gameState === 'menu' || !this.player) {
      const t = performance.now() * 0.00018;
      this.camera.position.set(1800 * SC + Math.cos(t) * 26, 20, 1250 * SC + Math.sin(t) * 26);
      this.camera.lookAt(1800 * SC, 2, 1250 * SC);
      this.vmRoot.visible = false;
      return;
    }

    if (this.player.dead) {
      if (!this.spectateTarget || this.spectateTarget.dead) {
        this.spectateTarget = this.entities.find((e) => !e.dead && !e.p) || null;
      }
      const target = this.spectateTarget || this.player;
      this.camera.position.set(
        target.x * SC - Math.sin(this.yaw) * 4,
        2.9,
        target.y * SC - Math.cos(this.yaw) * 4
      );
      this.camera.rotation.set(-0.35, this.yaw, 0);
    } else {
      const baseEye =
        this.player.k === 's939' || this.player.k === 's023'
          ? 1.1
          : this.player.k === 's682'
            ? 1.25
            : this.player.k === 's096'
              ? 2.15
              : 1.72;
      const targetEye = this.player.crouch && this.player.team !== 'S' ? 1.14 : baseEye;
      this.eyeHeight += (targetEye - this.eyeHeight) * 0.22;
      const emo = this.computeEmotionState(this.player);
      const emoBreath =
        emo === 'panic' || emo === 'injured'
          ? Math.sin(this.roundTime * (emo === 'panic' ? 8.5 : 4.2)) * 0.018
          : 0;
      const moveAmt = Math.min(1, Math.hypot(this.player.mx, this.player.my));
      const camBobY = Math.sin(this.player.bob * 2) * (this.sprint ? 0.022 : 0.01) * moveAmt * (1 - this.vmAnim.adsBlend * 0.8);
      const camRoll = -Math.cos(this.player.bob) * (this.sprint ? 0.011 : 0.004) * moveAmt * (1 - this.vmAnim.adsBlend * 0.85);
      const showThirdPerson =
        !this.player.dead &&
        this.gameState === 'play' &&
        !this.zoom &&
        (this.thirdPerson || (!!this.player.emote && this.player.team !== 'S'));

      if (showThirdPerson) {
        if (!this.player.mesh) this.ensurePlayerRigMesh();
        if (this.player.mesh) {
          this.player.mesh.visible = true;
          this.player.ldx = -Math.sin(this.yaw);
          this.player.ldy = -Math.cos(this.yaw);
        }
        // Wall-clamped over-shoulder 3rd-person orbit camera
        const desiredDist = this.player.emote ? 3.2 : 3.6;
        const backX = Math.sin(this.yaw);
        const backZ = Math.cos(this.yaw);
        let safeDist = desiredDist;
        for (let step = 0.6; step <= desiredDist; step += 0.35) {
          const tx = this.player.x + (backX * step) / SC;
          const ty = this.player.y + (backZ * step) / SC;
          if (this.hitWall(tx, ty, 6)) {
            safeDist = Math.max(0.85, step - 0.35);
            break;
          }
        }
        const camY = this.eyeHeight + 0.32 + Math.max(-0.45, -Math.sin(this.pitch) * 1.15);
        this.camera.position.set(
          this.player.x * SC + backX * safeDist,
          camY,
          this.player.y * SC + backZ * safeDist
        );
        this.camera.lookAt(
          this.player.x * SC,
          this.player.crouch || this.player.emote === 'sit' ? 1.05 : 1.48,
          this.player.y * SC
        );
      } else {
        if (this.player.mesh) this.player.mesh.visible = false;
        this.camera.position.set(this.player.x * SC, this.eyeHeight + camBobY + emoBreath, this.player.y * SC);
        this.camera.rotation.set(this.pitch + this.vmAnim.recoilPitch * 0.35 + emoBreath * 0.5, this.yaw, camRoll);
      }
    }

    const targetFov =
      this.zoom && this.player.w && !this.player.dead
        ? this.player.w === 'barrett'
          ? 18
          : this.player.w === 'm200'
            ? 19
            : this.player.w === 'springfield'
              ? 21
              : this.player.w === 'sniper'
                ? 22
                : this.player.w === 'dmr'
                  ? 32
                  : 48
        : (this.sprint || this.player.adrenTimer > 0) && !this.player.dead
          ? this.settings.fov + 6
          : this.settings.fov;

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.2;
      this.camera.updateProjectionMatrix();
      this.vmCamera.fov = Math.max(54, this.camera.fov);
      this.vmCamera.updateProjectionMatrix();
    }

    const isThirdPersonNow =
      !this.player.dead &&
      this.gameState === 'play' &&
      !this.zoom &&
      (this.thirdPerson || (!!this.player.emote && this.player.team !== 'S'));

    const holdingRpItem = !!this.activeRpItem && !this.player.dead && this.gameState === 'play';

    this.vmRoot.visible =
      !this.player.dead &&
      this.gameState === 'play' &&
      !isThirdPersonNow &&
      !holdingRpItem &&
      !(
        this.zoom &&
        (this.player.w === 'sniper' ||
          this.player.w === 'barrett' ||
          this.player.w === 'm200' ||
          this.player.w === 'springfield' ||
          this.player.w === 'dmr')
      );

    // Held 3D Roleplay item viewmodel display & gentle animated sway/use pose
    this.vmRpRoot.visible = holdingRpItem && !isThirdPersonNow;
    if (this.vmRpRoot.visible && this.activeRpItem) {
      const mvNorm = Math.min(1.2, Math.hypot(this.player.mx, this.player.my));
      const bobX = Math.sin(this.player.bob * 0.5) * 0.012 * mvNorm;
      const bobY = Math.abs(Math.cos(this.player.bob * 0.5)) * 0.012 * mvNorm;
      const usePulse = this.rpItemUseTimer > 0 ? Math.sin(Math.min(1, this.rpItemUseTimer / 0.65) * Math.PI) : 0;
      const isSipOrEat =
        this.activeRpItem === 'coffee' ||
        this.activeRpItem === 'donut' ||
        this.activeRpItem === 'water_bottle';
      const isRead =
        this.activeRpItem === 'clipboard' ||
        this.activeRpItem === 'scp_folder' ||
        this.activeRpItem === 'id_badge' ||
        this.activeRpItem === 'laptop' ||
        this.activeRpItem === 'med_notebook';
      const isCamera =
        this.activeRpItem === 'camera_rp' ||
        this.activeRpItem === 'nvg_case' ||
        this.activeRpItem === 'megaphone';
      const isSwing = this.activeRpItem === 'baton';

      this.vmRpRoot.position.set(
        (isCamera ? 0.0 : 0.14) - usePulse * (isSipOrEat || isRead || isCamera ? 0.12 : 0.03) + bobX + this.swayX * 0.8,
        -0.14 + usePulse * (isSipOrEat ? 0.11 : isCamera ? 0.08 : isSwing ? -0.05 : 0.04) - bobY + this.swayY * 0.8,
        -0.42 + usePulse * (isSipOrEat ? 0.14 : isCamera ? 0.11 : isSwing ? -0.14 : -0.05)
      );
      this.vmRpRoot.rotation.set(
        usePulse * (isSipOrEat ? 0.55 : isRead ? 0.22 : isSwing ? -0.68 : -0.18),
        Math.sin(this.roundTime * 1.4) * 0.04 + this.swayX * 1.6,
        usePulse * (this.activeRpItem === 'handcuffs' ? 0.35 : isSwing ? 0.25 : 0.08)
      );
      for (const def of RP_ITEM_LIST) {
        const mesh = this.vmRpItems[def.id];
        if (mesh) mesh.visible = def.id === this.activeRpItem;
      }
    }

    const activeW = this.player.w;
    const isScopeView =
      !this.player.dead &&
      this.zoom &&
      (activeW === 'sniper' ||
        activeW === 'barrett' ||
        activeW === 'm200' ||
        activeW === 'springfield' ||
        activeW === 'dmr');
    const tacId = this.playerCosmetics.weaponDecor.tactical;
    const hasTacLightMod = !!activeW && hasWeaponTacLight(tacId);
    const activeLaserHex = !!activeW && this.laserOn ? getLaserColorHex(tacId) : null;

    // 1. Realistic Tactical Weapon Light / Helmet Flashlight (sway-coupled, dual-spill, live lens glow)
    const lightAllowed = !this.player.dead && this.gameState === 'play' && this.flashlightOn;
    if (lightAllowed) {
      if (hasTacLightMod) {
        this.flashlight.color.setHex(0xeef7ff);
        this.flashlight.intensity = 5.6;
        this.flashlight.distance = 38;
        this.flashlight.angle = Math.PI / 5.8;
        this.flashlight.penumbra = 0.42;
        this.flashlight.decay = 1.25;
        this.flashlight.position.set(0.17 + this.swayX * 0.45, -0.11 + this.swayY * 0.45, -0.26);
        this.flashlight.target.position.set(this.swayX * 1.4, -0.06 + this.swayY * 1.4, -10);
        this.flashlight.castShadow = !this.isSoftwareGl && this.settings.graphics !== 'low';
        this.weaponSpillLight.color.setHex(0xdbeafe);
        this.weaponSpillLight.intensity = 0.85;
        (this.flashlightBeam.material as THREE.MeshBasicMaterial).color.setHex(0xe0f2fe);
        (this.flashlightBeam.material as THREE.MeshBasicMaterial).opacity = 0.075;
      } else {
        this.flashlight.color.setHex(0xfff4dd);
        this.flashlight.intensity = 3.6;
        this.flashlight.distance = 26;
        this.flashlight.angle = Math.PI / 5.2;
        this.flashlight.penumbra = 0.52;
        this.flashlight.decay = 1.35;
        this.flashlight.position.set(0.14 + this.swayX * 0.25, -0.06 + this.swayY * 0.25, -0.12);
        this.flashlight.target.position.set(this.swayX * 0.8, -0.08 + this.swayY * 0.8, -9);
        this.flashlight.castShadow = !this.isSoftwareGl && this.settings.graphics === 'ultra';
        this.weaponSpillLight.color.setHex(0xfff4dd);
        this.weaponSpillLight.intensity = 0.32;
        (this.flashlightBeam.material as THREE.MeshBasicMaterial).color.setHex(0xfff3d6);
        (this.flashlightBeam.material as THREE.MeshBasicMaterial).opacity = 0.05;
      }
      this.flashlightBeam.position.copy(this.flashlight.position);
      this.flashlightBeam.visible = !isScopeView;
    } else {
      this.flashlight.intensity = 0;
      this.weaponSpillLight.intensity = 0;
      this.flashlightBeam.visible = false;
    }

    if (!this.vmRoot.visible) {
      this.worldLaserBeam.visible = false;
      this.worldLaserDot.visible = false;
      this.worldLaserSprite.visible = false;
      this.worldLaserLight.intensity = 0;
      return;
    }

    const w = this.player.w;
    const at = this.player.at;
    const moveSpeedNorm = Math.min(1.2, Math.hypot(this.player.mx, this.player.my));
    this.swayX *= 0.84;
    this.swayY *= 0.84;

    (Object.keys(this.vmWeapons) as WeaponId[]).forEach((k) => {
      const m = this.vmWeapons[k];
      if (m) m.visible = k === w;
    });

    // Update active weapon's tac-light lens & PEQ emitter diode glow
    if (w && this.vmWeapons[w]) {
      const wMesh = this.vmWeapons[w]!;
      const lensMat = wMesh.userData.tacLightLensMat as THREE.MeshStandardMaterial | undefined;
      if (lensMat) lensMat.emissiveIntensity = lightAllowed && hasTacLightMod ? 3.4 : 0.05;
      const emitterMat = wMesh.userData.laserEmitterMat as THREE.MeshStandardMaterial | undefined;
      if (emitterMat) emitterMat.emissiveIntensity = activeLaserHex !== null ? 3.2 : 0.04;
      const statusMat = wMesh.userData.laserStatusMat as THREE.MeshStandardMaterial | undefined;
      if (statusMat) statusMat.emissiveIntensity = activeLaserHex !== null ? 1.8 : 0.04;
    }

    // 2. Real-time World Raycast Weapon Laser System (beam + impact dot + bloom halo + point light)
    if (
      activeLaserHex !== null &&
      w &&
      this.vmWeapons[w] &&
      this.player.rl <= 0 &&
      this.vmAnim.inspectTimer <= 0 &&
      !isScopeView
    ) {
      this.syncViewmodelTransform(false);
      this.camera.updateMatrixWorld(true);
      this.vmRoot.updateMatrixWorld(true);

      const localOrigin = this.vmWeapons[w]!.userData.laserOriginLocal as THREE.Vector3 | undefined;
      if (localOrigin) {
        _laserOrigin.copy(localOrigin).multiplyScalar(0.86);
      } else {
        _laserOrigin.set(0.036, 0.02, -WEAPONS[w].mz * 0.72);
      }
      _laserOrigin.applyMatrix4(this.vmRoot.matrixWorld);
      _laserOrigin.applyMatrix4(this.camera.matrixWorld);

      _laserDir
        .set(0, 0, -1)
        .applyQuaternion(this.vmRoot.quaternion)
        .applyQuaternion(this.camera.quaternion)
        .normalize();

      // Prevent origin clipping through point-blank walls
      _v3.subVectors(_laserOrigin, this.camera.position);
      const eyeToEmit = _v3.length();
      if (eyeToEmit > 0.05) {
        _v2.copy(_v3).divideScalar(eyeToEmit);
        const wallBlock = this.raycastWorldObstacle3D(this.camera.position, _v2, eyeToEmit, false);
        if (wallBlock < eyeToEmit - 0.01) {
          _laserOrigin.copy(this.camera.position).addScaledVector(_v2, Math.max(0.05, wallBlock - 0.04));
        }
      }

      const maxLaserM = 72;
      const hitRes = this.castBarrelRayHit(_laserOrigin, _laserDir, maxLaserM);
      const hitD = hitRes.hitDist;
      _laserHitPos.copy(_laserOrigin).addScaledVector(_laserDir, hitD);
      _laserHitNormal.copy(_hitNormal);

      this.worldLaserCoreMat.color.setHex(activeLaserHex);
      this.worldLaserHaloMat.color.setHex(activeLaserHex);
      this.worldLaserSpriteMat.color.setHex(activeLaserHex);
      this.worldLaserLight.color.setHex(activeLaserHex);

      this.worldLaserBeam.position.copy(_laserOrigin);
      this.worldLaserBeam.lookAt(_laserHitPos);
      this.worldLaserBeam.scale.set(1, 1, Math.max(0.05, hitD));
      this.worldLaserBeam.visible = true;

      const hitAnything = hitD < maxLaserM - 0.1 || !!hitRes.entity || !!hitRes.remotePlayer;
      if (hitAnything) {
        const dotScale = Math.max(0.7, Math.min(2.4, 0.75 + hitD * 0.042));
        this.worldLaserDot.position.copy(_laserHitPos).addScaledVector(_laserHitNormal, 0.02);
        this.worldLaserDot.scale.setScalar(dotScale);
        this.worldLaserDot.visible = true;

        this.worldLaserSprite.position.copy(_laserHitPos).addScaledVector(_laserHitNormal, 0.03);
        const haloScale = 0.22 * dotScale;
        this.worldLaserSprite.scale.set(haloScale, haloScale, 1);
        this.worldLaserSprite.visible = true;

        this.worldLaserLight.position.copy(_laserHitPos).addScaledVector(_laserHitNormal, 0.18);
        this.worldLaserLight.intensity = 1.05;
      } else {
        this.worldLaserDot.visible = false;
        this.worldLaserSprite.visible = false;
        this.worldLaserLight.intensity = 0;
      }
    } else {
      this.worldLaserBeam.visible = false;
      this.worldLaserDot.visible = false;
      this.worldLaserSprite.visible = false;
      this.worldLaserLight.intensity = 0;
    }

    const rl = w && this.player.rl > 0 ? 1 - this.player.rl / WEAPONS[w].rel : 0;
    if (w && this.vmWeapons[w]) {
      const wDef = WEAPONS[w];
      animateViewmodelWeaponParts(this.vmWeapons[w]!, w, {
        cooldownNorm: this.player.cd > 0 ? Math.min(1, this.player.cd / wDef.cd) : 0,
        recoilNorm: Math.min(1, this.player.kick / Math.max(0.01, wDef.kick)),
        reloadProgress: rl,
        firingActive: this.atkOn,
        bob: this.player.bob,
        moveSpeedNorm,
        swayX: this.swayX,
        time: this.roundTime,
      });
    }

    if (this.vmHands) {
      this.vmHands.visible = !!w;
      const handsPose = computeViewmodelHandsPose({
        reloadProgress: rl,
        bob: this.player.bob,
        moveSpeedNorm,
        adsBlend: this.vmAnim.adsBlend,
        time: this.roundTime,
      });
      const handL = this.vmHands.userData.left as THREE.Group | undefined;
      if (handL && handL.userData.basePos && handL.userData.baseRot) {
        const bp = handL.userData.basePos as THREE.Vector3;
        const br = handL.userData.baseRot as THREE.Euler;
        handL.position.set(
          bp.x + handsPose.leftPos[0],
          bp.y + handsPose.leftPos[1],
          bp.z + handsPose.leftPos[2]
        );
        handL.rotation.set(
          br.x + handsPose.leftRot[0],
          br.y + handsPose.leftRot[1],
          br.z + handsPose.leftRot[2]
        );
      }
      const handR = this.vmHands.userData.right as THREE.Group | undefined;
      if (handR && handR.userData.basePos && handR.userData.baseRot) {
        const bp = handR.userData.basePos as THREE.Vector3;
        const br = handR.userData.baseRot as THREE.Euler;
        handR.position.set(
          bp.x + handsPose.rightPos[0],
          bp.y + handsPose.rightPos[1],
          bp.z + handsPose.rightPos[2]
        );
        handR.rotation.set(
          br.x + handsPose.rightRot[0],
          br.y + handsPose.rightRot[1],
          br.z + handsPose.rightRot[2]
        );
      }
    }
    if (this.vmFists) this.vmFists.visible = !w && !this.player.melee;
    if (this.vmClaws) this.vmClaws.visible = !!this.player.melee;

    this.vmMuzzleFlash.visible = this.player.mz > 0 && !!w;
    if (w) {
      this.vmMuzzleFlash.position.set(0, 0.03 * 0.86, -WEAPONS[w].mz * 0.86);
      const isPlasma = w === 'railgun' || w === 'plasma_rifle' || w === 'tesla';
      (this.vmMuzzleFlash.material as THREE.MeshBasicMaterial).color.setHex(
        isPlasma ? 0x38bdf8 : 0xffd266
      );
      this.vmMuzzleLight.color.setHex(isPlasma ? 0x38bdf8 : 0xffcc66);
    }
    this.vmMuzzleLight.intensity = this.player.mz > 0 ? 2.2 : 0;

    this.syncViewmodelTransform(false);

    if (this.player.melee && this.vmClaws) {
      const s = at > 0 ? Math.sin(Math.min(1, at / 0.36) * Math.PI) : 0;
      const role = this.player.k;
      const enraged = this.player.buff > 0;
      const bobSpeed = role === 's055' ? 4.2 : role === 's096' && enraged ? 12 : 2.5;
      const idleBreath = Math.sin(this.roundTime * bobSpeed) * (role === 's055' ? 0.028 : enraged ? 0.022 : 0.015);
      const clawR = this.vmClaws.userData.right as THREE.Group | undefined;
      const clawL = this.vmClaws.userData.left as THREE.Group | undefined;
      const useLeft = role === 's173' ? false : this.vmAnim.attackParity === 1;
      const dualLunge = role === 's173' || (role === 's096' && enraged);
      if (clawR && clawR.userData.basePos && clawR.userData.baseRot) {
        const bp = clawR.userData.basePos as THREE.Vector3;
        const br = clawR.userData.baseRot as THREE.Euler;
        const a = dualLunge || !useLeft ? s : s * 0.25;
        const jitterX = role === 's096' && enraged ? Math.sin(this.roundTime * 28) * 0.012 : 0;
        clawR.position.set(bp.x - a * 0.14 + jitterX, bp.y + a * 0.16 + idleBreath, bp.z - a * 0.36);
        clawR.rotation.set(
          br.x - a * (role === 's049' ? 0.95 : 1.15),
          br.y + a * 0.45 + (role === 's055' ? Math.sin(this.roundTime * 3) * 0.12 : 0),
          br.z + a * 0.65
        );
      }
      if (clawL && clawL.userData.basePos && clawL.userData.baseRot) {
        const bp = clawL.userData.basePos as THREE.Vector3;
        const br = clawL.userData.baseRot as THREE.Euler;
        const a = dualLunge || useLeft ? s : s * 0.25;
        const jitterX = role === 's096' && enraged ? Math.cos(this.roundTime * 28) * 0.012 : 0;
        clawL.position.set(bp.x + a * 0.14 + jitterX, bp.y + a * 0.16 - idleBreath, bp.z - a * 0.36);
        clawL.rotation.set(
          br.x - a * 1.15,
          br.y - a * 0.45 - (role === 's055' ? Math.sin(this.roundTime * 3) * 0.12 : 0),
          br.z - a * 0.65
        );
      }
    } else if (!w && this.vmFists) {
      const s = at > 0 ? Math.sin(Math.min(1, at / 0.36) * Math.PI) : 0;
      const idleBob = Math.sin(this.roundTime * 2.8) * 0.012;
      const fistR = this.vmFists.userData.right as THREE.Group | undefined;
      const fistL = this.vmFists.userData.left as THREE.Group | undefined;
      const useLeft = this.vmAnim.attackParity === 1;
      if (fistR && fistR.userData.basePos && fistR.userData.baseRot) {
        const bp = fistR.userData.basePos as THREE.Vector3;
        const br = fistR.userData.baseRot as THREE.Euler;
        const a = !useLeft ? s : s * 0.15;
        fistR.position.set(bp.x - a * 0.12, bp.y + a * 0.08 + idleBob, bp.z - a * 0.38);
        fistR.rotation.set(br.x - a * 0.5, br.y + a * 0.35, br.z + a * 0.4);
      }
      if (fistL && fistL.userData.basePos && fistL.userData.baseRot) {
        const bp = fistL.userData.basePos as THREE.Vector3;
        const br = fistL.userData.baseRot as THREE.Euler;
        const a = useLeft ? s : s * 0.15;
        fistL.position.set(bp.x + a * 0.12, bp.y + a * 0.08 - idleBob, bp.z - a * 0.38);
        fistL.rotation.set(br.x - a * 0.5, br.y - a * 0.35, br.z - a * 0.4);
      }
    }
  }

  private pushHudSnapshot(): void {
    const now = performance.now() / 1000;
    const activeToasts = this.toasts.filter((t) => now - t.at < 4.5).map((t) => t.text);
    const activeFeed = this.feed.filter((f) => now - f.at < 6).slice(-4);
    const activeAnnounce =
      this.announcement && this.announcement.until > now ? this.announcement.text : null;
    const p = this.player;

    if (!p) {
      this.onHudUpdate({
        state: this.gameState,
        paused: this.paused,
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
        nearBreachLabel: null,
        breachedIds: [],
        scp914Busy: 0,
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
        roundResultTitle: this.roundResultTitle,
        roomInfo: this.roomInfo,
        isHost: this.isHost,
        rpPhase: this.rpPhase,
        autoBreach: this.autoBreach,
        doorsOverride: this.doorsOverride,
        godMode: this.godMode,
        botCount: this.botConfig.count,
        botDifficulty: this.botConfig.difficulty,
        chat: this.chatMessages,
        scoreboard: [],
        announcement: activeAnnounce,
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
        rpKeybinds: this.rpKeybinds,
        cameraFlash: 0,
        progression: this.progression,
        levelUpBanner: this.levelUpBanner,
      });
      return;
    }

    const radarRange = this.radarBoost > 0 ? 1600 : 520;
    const minimapEntities: MinimapEntity[] = [];
    for (const e of this.entities) {
      if (!e.dead && (e === p || Math.hypot(e.x - p.x, e.y - p.y) < radarRange)) {
        minimapEntities.push({ x: e.x, y: e.y, team: e.team, isPlayer: e === p });
      }
    }
    for (const rp of this.remotePlayers.values()) {
      if (!rp.state.dead && Math.hypot(rp.state.x - p.x, rp.state.y - p.y) < radarRange) {
        minimapEntities.push({ x: rp.state.x, y: rp.state.y, team: rp.state.team, isPlayer: false });
      }
    }
    for (const rb of this.remoteBots.values()) {
      if (!rb.dead && Math.hypot(rb.x - p.x, rb.y - p.y) < radarRange) {
        minimapEntities.push({ x: rb.x, y: rb.y, team: ROLES[rb.roleId].t, isPlayer: false });
      }
    }

    const scoreboard: ScoreboardEntry[] = [
      {
        id: 'self',
        name: this.playerName,
        roleName: ROLES[p.k].n,
        team: p.team,
        kills: this.kills,
        alive: !p.dead,
        isBot: false,
        isHost: this.isHost,
        isSelf: true,
      },
      ...Array.from(this.remotePlayers.values()).map((rp) => ({
        id: rp.state.clientId,
        name: rp.state.name,
        roleName: ROLES[rp.state.roleId].n,
        team: rp.state.team,
        kills: rp.state.kills,
        alive: !rp.state.dead,
        isBot: false,
        isHost: rp.state.isHost,
        isSelf: false,
      })),
      ...this.entities
        .filter((e) => e.isBot)
        .slice(0, 24)
        .map((e) => ({
          id: `bot_${e.id}`,
          name: e.name,
          roleName: ROLES[e.k].n,
          team: e.team,
          kills: 0,
          alive: !e.dead,
          isBot: true,
          isHost: false,
          isSelf: false,
        })),
    ];

    const aliveRemotePlayers = Array.from(this.remotePlayers.values()).filter((r) => !r.state.dead).length;
    const aliveRemoteBots = Array.from(this.remoteBots.values()).filter((b) => !b.dead).length;
    const aliveLocal = this.entities.filter((e) => !e.dead).length;

    let objectiveLabel: string | null = null;
    let objectiveDistM: number | null = null;
    if (p.k === 'd' || p.k === 'sci') {
      if (p.card < 2) {
        objectiveLabel = 'SCP-914 / Kart';
        objectiveDistM = Math.round(Math.hypot(SCP914_POS[0] - p.x, SCP914_POS[1] - p.y) * SC);
      } else {
        objectiveLabel = 'Çıkış Kapısı';
        objectiveDistM = Math.round(Math.hypot(EXIT_POS[0] - p.x, EXIT_POS[1] - p.y) * SC);
      }
    } else if (p.team === 'F' || p.team === 'C') {
      objectiveLabel = 'Savaş Başlığı';
      objectiveDistM = Math.round(Math.hypot(PANEL_POS[0] - p.x, PANEL_POS[1] - p.y) * SC);
    }

    const movingAmt = Math.hypot(p.mx, p.my);
    const activeLaserHex = p.w ? getLaserColorHex(this.playerCosmetics.weaponDecor.tactical) : null;
    const hasLaser = activeLaserHex !== null;
    const hasTacLight = !!p.w && hasWeaponTacLight(this.playerCosmetics.weaponDecor.tactical);
    const crosshairSpread = Math.round(
      ((this.zoom ? 2 : 6) +
        (movingAmt > 0.1 ? (this.sprint ? 10 : 5) : 0) +
        p.kick * 140 -
        (p.crouch ? 2 : 0)) *
        (hasLaser && this.laserOn ? 0.78 : 1)
    );

    let crosshairOffsetX = 0;
    let crosshairOffsetY = 0;
    if (
      p.w &&
      !p.dead &&
      p.rl <= 0 &&
      !(
        this.zoom &&
        (p.w === 'sniper' || p.w === 'barrett' || p.w === 'm200' || p.w === 'springfield' || p.w === 'dmr')
      )
    ) {
      this.getPlayerMuzzleRay(p.w, _rayOrigin, _rayDir);
      _v2.copy(_rayOrigin).addScaledVector(_rayDir, 38).project(this.camera);
      crosshairOffsetX = Math.max(-18, Math.min(18, _v2.x * 50));
      crosshairOffsetY = Math.max(-18, Math.min(18, _v2.y * 50));
    }

    const wDef = p.w ? WEAPONS[p.w] : null;
    this.onHudUpdate({
      state: this.gameState,
      paused: this.paused,
      roundTime: this.roundTime,
      hp: Math.max(0, Math.ceil(p.hp)),
      maxHp: p.mhp,
      armor: Math.round(p.armor),
      maxArmor: p.maxArmor,
      stamina: Math.round(p.stam),
      roleId: p.k,
      roleName: ROLES[p.k].n,
      roleGoal: ROLES[p.k].goal,
      team: p.team,
      cardLevel: p.card,
      weaponId: p.w,
      weaponName: wDef ? wDef.n : p.melee ? 'Pençe / Yakın Dövüş' : 'Silahsız',
      weapons: [...p.weapons],
      activeSlot: p.activeSlot,
      mag: p.mag,
      magMax: wDef ? wDef.mag : 0,
      reserve: p.res,
      reloading: p.rl > 0,
      reloadProgress: wDef && p.rl > 0 ? 1 - p.rl / wDef.rel : 0,
      nades: p.nd,
      medkits: p.medkits,
      adrenaline: p.adrenaline,
      adrenTimer: Math.ceil(p.adrenTimer),
      scpBuffActive: p.team === 'S' && p.buff > 0,
      crouching: p.crouch,
      flashlightOn: this.flashlightOn,
      laserOn: this.laserOn,
      hasLaser,
      laserColorHex: activeLaserHex,
      hasTacLight,
      kills: this.kills,
      streak: this.streak,
      aliveCount: aliveLocal + aliveRemotePlayers + aliveRemoteBots,
      warheadTimer: this.warhead,
      detonated: this.detonated,
      deconActive: this.roundTime > 240 && this.autoBreach && this.rpPhase !== 'breach_off' && this.rpPhase !== 'safe',
      nextWaveTimer: Math.max(0, Math.ceil(this.nextWave - this.roundTime)),
      abilityCooldown: Math.max(0, Math.ceil(p.ab)),
      abilityLabel: ROLES[p.k].abilityLabel || 'Yetenek',
      nearPanel: Math.hypot(p.x - PANEL_POS[0], p.y - PANEL_POS[1]) < 105,
      nearScp914: Math.hypot(p.x - SCP914_POS[0], p.y - SCP914_POS[1]) < 95,
      nearBreachLabel: (() => {
        if (p.dead) return null;
        const nb = this.nearestBreachable(p.x, p.y, 95, true);
        if (!nb) return null;
        if (nb.kind === 'vent') {
          return this.canBreakVent(p)
            ? `E tuşuna bas: ${nb.label} (Kır)`
            : `🔒 ${nb.label} (Sadece Kaos & Sınıf-D kırabilir)`;
        }
        return p.team === 'C'
          ? `E tuşuna bas: C4 ile Patlat (${nb.label})`
          : `El Bombası (G) ile Patlatılabilir: ${nb.label}`;
      })(),
      breachedIds: this.breachables.filter((b) => b.breached).map((b) => b.id),
      scp914Busy: Number(this.scp914Timer.toFixed(1)),
      isDead: p.dead,
      spectatingName: p.dead && this.spectateTarget ? ROLES[this.spectateTarget.k].n : null,
      zoomed: this.zoom,
      sniperScope:
        this.zoom &&
        !p.dead &&
        (p.w === 'sniper' || p.w === 'barrett' || p.w === 'm200' || p.w === 'springfield' || p.w === 'dmr'),
      hitmarker: this.hitmarkerTimer > 0,
      headshotHit: this.headshotTimer > 0,
      crosshairSpread: Math.max(2, crosshairSpread),
      crosshairOffsetX,
      crosshairOffsetY,
      damageFlash: this.flash,
      damageDirDeg: this.damageDirDeg,
      zoneLabel: this.getZoneLabel(p.x, p.y),
      objectiveLabel,
      objectiveDistM,
      radarBoost: Math.ceil(this.radarBoost),
      playerX: p.x,
      playerY: p.y,
      playerYaw: this.yaw,
      toasts: activeToasts,
      feed: activeFeed,
      minimapEntities,
      roundResultTitle: this.roundResultTitle,
      roomInfo: this.roomInfo,
      isHost: this.isHost,
      rpPhase: this.rpPhase,
      autoBreach: this.autoBreach,
      doorsOverride: this.doorsOverride,
      godMode: this.godMode,
      botCount: this.isBotAuthority ? this.entities.filter((e) => e.isBot).length : this.botConfig.count,
      botDifficulty: this.botConfig.difficulty,
      chat: [...this.chatMessages],
      scoreboard,
      announcement: activeAnnounce,
      opticShieldTimer: Math.max(0, Number(p.opticShieldTimer.toFixed(1))),
      activeEmote: p.emote,
      emotionState: this.computeEmotionState(p),
      thirdPerson: this.thirdPerson,
      activeRpItem: this.activeRpItem,
      rpItemCooldown: Number(this.rpItemCooldown.toFixed(1)),
      rpGeigerDistM: this.rpGeigerDistM !== null ? Math.round(this.rpGeigerDistM) : null,
      rpEmfLevel: this.rpEmfLevel,
      rpPhotoCount: this.rpPhotoCount,
      rpDocument: this.rpDocument,
      rpKeybinds: { ...this.rpKeybinds },
      cameraFlash: this.cameraFlash,
      progression: this.progression,
      levelUpBanner: this.levelUpBanner,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (st === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startTick(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
      if (!this.renderingSuspended) {
        if (this.gameState === 'play' && !this.paused) {
          this.updateWorld(dt);
        }
        this.updateCameraAndViewmodel();

        const useComposer =
          !this.isSoftwareGl &&
          this.settings.graphics !== 'low' &&
          this.composer &&
          this.vmPass &&
          this.tacticalPass;

        if (useComposer && this.composer && this.vmPass && this.tacticalPass) {
          this.vmPass.enabled = this.vmRoot.visible || this.vmRpRoot.visible;
          const lowHp = this.player && !this.player.dead ? Math.max(0, 1 - this.player.hp / Math.max(1, this.player.mhp * 0.4)) : 0;
          const dmgVal = Math.min(1, Math.max(this.flash * 1.4, lowHp * 0.55));
          const adrenVal = this.player && this.player.adrenTimer > 0 ? Math.min(1, this.player.adrenTimer / 3) : 0;
          this.tacticalPass.uniforms['uDamage'].value = dmgVal;
          this.tacticalPass.uniforms['uAdren'].value = adrenVal;
          this.tacticalPass.uniforms['uVignette'].value = 0.34 + dmgVal * 0.2 + (this.zoom ? 0.14 : 0);
          this.tacticalPass.uniforms['uChromatic'].value = 0.0007 + dmgVal * 0.0032 + adrenVal * 0.0011;
          this.composer.render();
        } else {
          this.renderer.clear();
          this.renderer.render(this.scene, this.camera);
          if (this.vmRoot.visible || this.vmRpRoot.visible) {
            this.renderer.clearDepth();
            this.renderer.render(this.vmScene, this.vmCamera);
          }
        }

        this.hudTimer += dt;
        if (this.hudTimer >= 0.08) {
          this.hudTimer = 0;
          this.pushHudSnapshot();
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.net.disconnect();

    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onMouseWheel);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);

    this.composer?.dispose();
    this.tracerGeo.dispose();
    this.tracerMat.dispose();
    this.plasmaTracerMat.dispose();
    this.worldLaserCoreMat.dispose();
    this.worldLaserHaloMat.dispose();
    this.worldLaserDotMat.dispose();
    this.worldLaserSpriteMat.dispose();
    this.decalGeo.dispose();
    this.decalMat?.dispose();
    this.plasmaDecalMat?.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
