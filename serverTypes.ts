import type { BotDifficulty } from './bots';
import type { CharacterSkinId, WeaponDecorationConfig, WeaponPatternId } from './cosmetics';
import type { RoleId, TeamId, WeaponId } from './data';
import type { EmoteId } from './emotions';

export type ServerKind = 'public' | 'roleplay' | 'private';
export type RpPhase = 'safe' | 'yellow' | 'red' | 'breach_off';

export interface ServerSummary {
  id: string;
  name: string;
  kind: ServerKind;
  code: string;
  hasPassword: boolean;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  rpPhase: RpPhase;
  autoBreach: boolean;
  friendlyFire: boolean;
  description: string;
  official?: boolean;
}

export interface CreateServerPayload {
  name: string;
  kind: ServerKind;
  password?: string;
  maxPlayers: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  rpPhase: RpPhase;
  autoBreach: boolean;
  friendlyFire: boolean;
  hostName: string;
  description?: string;
}

export interface RemotePlayerState {
  clientId: string;
  name: string;
  roleId: RoleId;
  team: TeamId;
  x: number;
  y: number;
  yaw: number;
  hp: number;
  maxHp: number;
  weaponId: WeaponId | null;
  dead: boolean;
  sprint: boolean;
  kills: number;
  isHost: boolean;
  skin?: CharacterSkinId;
  weaponPattern?: WeaponPatternId;
  weaponDecor?: WeaponDecorationConfig;
  emote?: EmoteId | null;
}

export interface RemoteBotState {
  id: number;
  name: string;
  roleId: RoleId;
  x: number;
  y: number;
  ldx: number;
  ldy: number;
  hp: number;
  mhp: number;
  weaponId: WeaponId | null;
  dead: boolean;
  at: number;
}

export interface ChatMessage {
  id: number;
  sender: string;
  roleName: string;
  team: TeamId | 'SYS';
  channel: 'global' | 'radio' | 'me' | 'system';
  text: string;
  at: number;
}

export type AdminAction =
  | { type: 'set_rp_phase'; rpPhase: RpPhase }
  | { type: 'set_bots'; botCount: number; botDifficulty: BotDifficulty }
  | { type: 'spawn_bot'; roleId: RoleId; count?: number }
  | { type: 'clear_bots' }
  | { type: 'doors_all'; open: boolean }
  | { type: 'doors_mode'; mode: 'auto' | 'open' | 'locked' }
  | { type: 'warhead_toggle'; active: boolean }
  | { type: 'announce'; text: string }
  | { type: 'set_auto_breach'; enabled: boolean }
  | { type: 'restart_round' }
  | { type: 'spawn_wave' }
  | { type: 'breach_all'; breached: boolean }
  | { type: 'heal_all' }
  | { type: 'toggle_godmode' }
  | { type: 'admin_supply' }
  | { type: 'set_self_role'; roleId: RoleId }
  | { type: 'give_role_random'; roleId: RoleId; count: number }
  | { type: 'give_weapon'; weaponId: WeaponId }
  | { type: 'teleport_zone'; x: number; y: number; label: string }
  | { type: 'kick_player'; clientId: string }
  | { type: 'slay_player'; clientId: string }
  | { type: 'heal_player'; clientId: string };
