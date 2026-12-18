import type { RoleId, WeaponId } from './data';
import type {
  CharacterSkinId,
  WeaponDecorationConfig,
  WeaponPatternId,
} from './cosmetics';
import type {
  AdminAction,
  ChatMessage,
  CreateServerPayload,
  RemoteBotState,
  RemotePlayerState,
  ServerSummary,
} from './serverTypes';

export interface JoinedRoomInfo extends ServerSummary {
  doorsOverride: 'auto' | 'open' | 'locked';
  warheadActive: boolean;
  roundEpoch: number;
  breachedIds?: string[];
}

export interface NetworkCallbacks {
  onJoined: (payload: {
    clientId: string;
    isHost: boolean;
    isBotAuthority: boolean;
    room: JoinedRoomInfo;
    players: RemotePlayerState[];
    bots: RemoteBotState[];
    chat: ChatMessage[];
  }) => void;
  onPlayerJoined: (player: RemotePlayerState, chat?: ChatMessage) => void;
  onPlayerState: (player: RemotePlayerState) => void;
  onPlayerLeft: (clientId: string) => void;
  onShoot: (data: {
    clientId: string;
    ax: number;
    ay: number;
    bx: number;
    by: number;
    weaponId: WeaponId | null;
  }) => void;
  onPlayerHit: (data: { dmg: number; attackerName: string; attackerId: string }) => void;
  onWallBreached?: (breachId: string, actorName: string) => void;
  onChat: (msg: ChatMessage) => void;
  onRoomUpdate: (room: JoinedRoomInfo, action?: AdminAction, chat?: ChatMessage) => void;
  onBotSync: (bots: RemoteBotState[]) => void;
  onBotAuthority: (active: boolean) => void;
  onAdminEffect?: (effect: 'heal' | 'slay', actorName: string) => void;
  onForceRole?: (roleId: RoleId, actorName: string) => void;
  onError: (message: string) => void;
  onDisconnect: () => void;
}

const STATIC_HOST_MSG =
  'Çok oyunculu sunucu odaları yalnızca Node.js sunucusuyla aktif; Bot ve Solo RP modlarını hemen oynayabilirsin.';

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(STATIC_HOST_MSG);
  }
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    throw new Error(STATIC_HOST_MSG);
  }
}

export async function fetchServerList(): Promise<ServerSummary[]> {
  const res = await fetch('./api/servers');
  if (!res.ok) {
    if (res.status === 404 || !(res.headers.get('content-type') || '').includes('application/json')) {
      throw new Error(STATIC_HOST_MSG);
    }
    throw new Error('Sunucu listesi alınamadı.');
  }
  const data = await parseJsonSafe(res);
  return Array.isArray(data.servers) ? (data.servers as ServerSummary[]) : [];
}

export async function lookupServerCode(code: string): Promise<ServerSummary> {
  const res = await fetch(`./api/servers/lookup?code=${encodeURIComponent(code.trim())}`);
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || 'Sunucu bulunamadı.'));
  return data.server as ServerSummary;
}

export async function createServerRoom(payload: CreateServerPayload): Promise<{
  server: ServerSummary;
  hostToken: string;
  inviteCode: string;
}> {
  const res = await fetch('./api/servers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(String(data.error || 'Sunucu oluşturulamadı.'));
  return data as {
    server: ServerSummary;
    hostToken: string;
    inviteCode: string;
  };
}

export class GameNetworkClient {
  private ws: WebSocket | null = null;
  private callbacks: NetworkCallbacks;
  public connected = false;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  public connectAndJoin(params: {
    serverId?: string;
    code?: string;
    password?: string;
    hostToken?: string;
    playerName: string;
    roleId: RoleId;
  }): void {
    this.disconnect();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      ws.send(
        JSON.stringify({
          type: 'join',
          serverId: params.serverId || '',
          code: params.code || '',
          password: params.password || '',
          hostToken: params.hostToken || '',
          playerName: params.playerName,
          roleId: params.roleId,
        })
      );
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const t = String(msg.type || '');
      if (t === 'joined') {
        this.callbacks.onJoined({
          clientId: String(msg.clientId),
          isHost: !!msg.isHost,
          isBotAuthority: !!msg.isBotAuthority,
          room: msg.room as JoinedRoomInfo,
          players: (msg.players as RemotePlayerState[]) || [],
          bots: (msg.bots as RemoteBotState[]) || [],
          chat: (msg.chat as ChatMessage[]) || [],
        });
      } else if (t === 'player_joined') {
        this.callbacks.onPlayerJoined(msg.player as RemotePlayerState, msg.chat as ChatMessage | undefined);
      } else if (t === 'player_state') {
        this.callbacks.onPlayerState(msg.player as RemotePlayerState);
      } else if (t === 'player_left') {
        this.callbacks.onPlayerLeft(String(msg.clientId));
      } else if (t === 'shoot') {
        this.callbacks.onShoot({
          clientId: String(msg.clientId),
          ax: Number(msg.ax) || 0,
          ay: Number(msg.ay) || 0,
          bx: Number(msg.bx) || 0,
          by: Number(msg.by) || 0,
          weaponId: (msg.weaponId as WeaponId) || null,
        });
      } else if (t === 'player_hit') {
        this.callbacks.onPlayerHit({
          dmg: Number(msg.dmg) || 0,
          attackerName: String(msg.attackerName || 'Oyuncu'),
          attackerId: String(msg.attackerId || ''),
        });
      } else if (t === 'wall_breached') {
        this.callbacks.onWallBreached?.(
          String(msg.breachId || ''),
          String(msg.actorName || 'Kaos İsyanı')
        );
      } else if (t === 'chat') {
        this.callbacks.onChat(msg.message as ChatMessage);
      } else if (t === 'room_update') {
        this.callbacks.onRoomUpdate(
          msg.room as JoinedRoomInfo,
          msg.action as AdminAction | undefined,
          msg.chat as ChatMessage | undefined
        );
      } else if (t === 'bot_sync') {
        this.callbacks.onBotSync((msg.bots as RemoteBotState[]) || []);
      } else if (t === 'bot_authority') {
        this.callbacks.onBotAuthority(!!msg.active);
      } else if (t === 'admin_effect') {
        const eff = msg.effect === 'slay' ? 'slay' : 'heal';
        this.callbacks.onAdminEffect?.(eff, String(msg.actorName || 'Yönetici'));
      } else if (t === 'force_role') {
        if (typeof msg.roleId === 'string') {
          this.callbacks.onForceRole?.(msg.roleId as RoleId, String(msg.actorName || 'Owner'));
        }
      } else if (t === 'error') {
        this.callbacks.onError(String(msg.message || 'Sunucu hatası'));
      }
    };

    ws.onclose = () => {
      this.connected = false;
      this.callbacks.onDisconnect();
    };
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    yaw: number;
    roleId: RoleId;
    hp: number;
    maxHp: number;
    weaponId: WeaponId | null;
    dead: boolean;
    sprint: boolean;
    kills: number;
    skin?: CharacterSkinId;
    weaponPattern?: WeaponPatternId;
    weaponDecor?: WeaponDecorationConfig;
    emote?: string | null;
  }): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'player_state', ...state }));
    }
  }

  public sendShoot(data: {
    ax: number;
    ay: number;
    bx: number;
    by: number;
    weaponId: WeaponId | null;
    targetClientId?: string;
    dmg?: number;
  }): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'shoot', ...data }));
    }
  }

  public sendChat(channel: 'global' | 'radio', text: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat', channel, text }));
    }
  }

  public sendBotSync(bots: RemoteBotState[]): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'bot_sync', bots }));
    }
  }

  public sendAdminAction(action: AdminAction): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'admin_action', action }));
    }
  }

  public sendWallBreach(breachId: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'wall_breach', breachId }));
    }
  }

  public disconnect(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }
}
