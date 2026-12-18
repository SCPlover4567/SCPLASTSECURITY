import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type { BotDifficulty } from './src/game/bots.ts';
import {
  CHARM_DECOR_LABELS,
  CHARACTER_SKINS,
  MUZZLE_DECOR_LABELS,
  OPTIC_DECOR_LABELS,
  TACTICAL_DECOR_LABELS,
  WEAPON_PATTERNS,
  type CharacterSkinId,
  type WeaponCharmDecorId,
  type WeaponDecorationConfig,
  type WeaponMuzzleDecorId,
  type WeaponOpticDecorId,
  type WeaponPatternId,
  type WeaponTacticalDecorId,
} from './src/game/cosmetics.ts';
import { ROLES, type RoleId, type TeamId, type WeaponId } from './src/game/data.ts';
import type {
  AdminAction,
  ChatMessage,
  CreateServerPayload,
  RemoteBotState,
  RemotePlayerState,
  RpPhase,
  ServerKind,
  ServerSummary,
} from './src/game/serverTypes.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface RoomClient {
  id: string;
  ws: WebSocket;
  roomId: string;
  isHost: boolean;
  state: RemotePlayerState;
}

interface ServerRoom {
  id: string;
  name: string;
  kind: ServerKind;
  code: string;
  passwordSalt: string | null;
  passwordHash: string | null;
  hostToken: string | null;
  hostName: string;
  maxPlayers: number;
  botCount: number;
  botDifficulty: BotDifficulty;
  rpPhase: RpPhase;
  autoBreach: boolean;
  friendlyFire: boolean;
  description: string;
  official: boolean;
  doorsOverride: 'auto' | 'open' | 'locked';
  warheadActive: boolean;
  roundEpoch: number;
  breachedIds: Set<string>;
  botAuthorityId: string | null;
  clients: Map<string, RoomClient>;
  chatHistory: ChatMessage[];
  lastBots: RemoteBotState[];
  createdAt: number;
}

const VALID_ROLES = new Set<RoleId>(Object.keys(ROLES) as RoleId[]);
const VALID_KINDS = new Set<ServerKind>(['public', 'roleplay', 'private']);
const VALID_DIFFS = new Set<BotDifficulty>(['easy', 'normal', 'hard']);
const VALID_PHASES = new Set<RpPhase>(['safe', 'yellow', 'red', 'breach_off']);

function sanitizeDecor(raw: unknown): WeaponDecorationConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const muzzle = (String(obj.muzzle) in MUZZLE_DECOR_LABELS ? obj.muzzle : 'none') as WeaponMuzzleDecorId;
  const tactical = (String(obj.tactical) in TACTICAL_DECOR_LABELS ? obj.tactical : 'none') as WeaponTacticalDecorId;
  const optic = (String(obj.optic) in OPTIC_DECOR_LABELS ? obj.optic : 'default') as WeaponOpticDecorId;
  const charm = (String(obj.charm) in CHARM_DECOR_LABELS ? obj.charm : 'none') as WeaponCharmDecorId;
  return { muzzle, tactical, optic, charm };
}

let nextChatId = 1;
const rooms = new Map<string, ServerRoom>();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function genInviteCode(): string {
  const digits = crypto.randomInt(1000, 9999);
  return `SCP-${digits}`;
}

function seedOfficialRooms(): void {
  const presets: Omit<
    ServerRoom,
    | 'passwordSalt'
    | 'passwordHash'
    | 'hostToken'
    | 'doorsOverride'
    | 'warheadActive'
    | 'roundEpoch'
    | 'breachedIds'
    | 'botAuthorityId'
    | 'clients'
    | 'chatHistory'
    | 'lastBots'
    | 'createdAt'
  >[] = [
    {
      id: 'tr-official-pvp',
      name: 'TR-1 · Site-19 Resmi Çatışma',
      kind: 'public',
      code: 'TR1-PVP',
      hostName: 'Vakıf Sistemi',
      maxPlayers: 24,
      botCount: 24,
      botDifficulty: 'normal',
      rpPhase: 'red',
      autoBreach: true,
      friendlyFire: false,
      description: 'Klasik çok oyunculu + akıllı botlu tesis çatışması. 45. sn ihlal aktif.',
      official: true,
    },
    {
      id: 'tr-official-rp',
      name: 'TR-2 · Ağır Roleplay (SCP:RP)',
      kind: 'roleplay',
      code: 'TR2-RP',
      hostName: 'O5 Konseyi',
      maxPlayers: 24,
      botCount: 20,
      botDifficulty: 'normal',
      rpPhase: 'safe',
      autoBreach: false,
      friendlyFire: false,
      description: 'Test fazı, telsiz iletişimi, /me ve /do komutları ile ciddi Site-19 RP.',
      official: true,
    },
    {
      id: 'tr-official-riot',
      name: 'TR-3 · Sınıf-D İsyan RP',
      kind: 'roleplay',
      code: 'TR3-ISYAN',
      hostName: 'Sektör Şefi',
      maxPlayers: 20,
      botCount: 28,
      botDifficulty: 'hard',
      rpPhase: 'yellow',
      autoBreach: true,
      friendlyFire: false,
      description: 'Kalabalık bot kadrosuyla yüksek tempolu D-Blok kaçış ve isyan rolü.',
      official: true,
    },
  ];

  for (const p of presets) {
    rooms.set(p.id, {
      ...p,
      passwordSalt: null,
      passwordHash: null,
      hostToken: null,
      doorsOverride: 'auto',
      warheadActive: false,
      roundEpoch: 1,
      breachedIds: new Set(),
      botAuthorityId: null,
      clients: new Map(),
      chatHistory: [
        {
          id: nextChatId++,
          sender: 'CASSIE',
          roleName: 'Tesis Anonsu',
          team: 'SYS',
          channel: 'system',
          text: `${p.name} sunucusu aktif. İyi oyunlar!`,
          at: Date.now(),
        },
      ],
      lastBots: [],
      createdAt: Date.now(),
    });
  }
}

seedOfficialRooms();

function toSummary(room: ServerRoom): ServerSummary {
  return {
    id: room.id,
    name: room.name,
    kind: room.kind,
    code: room.kind === 'private' ? '' : room.code,
    hasPassword: !!room.passwordHash,
    hostName: room.hostName,
    playerCount: room.clients.size,
    maxPlayers: room.maxPlayers,
    botCount: room.botCount,
    botDifficulty: room.botDifficulty,
    rpPhase: room.rpPhase,
    autoBreach: room.autoBreach,
    friendlyFire: room.friendlyFire,
    description: room.description,
    official: room.official,
  };
}

function broadcast(room: ServerRoom, payload: unknown, excludeId?: string): void {
  const raw = JSON.stringify(payload);
  for (const [id, cl] of room.clients) {
    if (id !== excludeId && cl.ws.readyState === WebSocket.OPEN) {
      cl.ws.send(raw);
    }
  }
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function teamForRole(roleId: RoleId): TeamId {
  return ROLES[roleId]?.t || 'F';
}

function roleDisplayName(roleId: RoleId): string {
  return ROLES[roleId]?.n || 'Personel';
}

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLen);
}

const app = express();
app.use(express.json({ limit: '64kb' }));

// REST API: Server Browser + Create Private/Roleplay Servers
app.get('/api/servers', (_req, res) => {
  const list = Array.from(rooms.values())
    .filter((r) => r.kind !== 'private')
    .map(toSummary);
  res.json({ servers: list });
});

app.get('/api/servers/lookup', (req, res) => {
  const code = sanitizeText(req.query.code, 20).toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Davet kodu gerekli.' });
    return;
  }
  const found = Array.from(rooms.values()).find((r) => r.code.toUpperCase() === code);
  if (!found) {
    res.status(404).json({ error: 'Bu davet koduna sahip sunucu bulunamadı.' });
    return;
  }
  res.json({
    server: {
      ...toSummary(found),
      code: found.code,
    },
  });
});

app.post('/api/servers', (req, res) => {
  const body = (req.body || {}) as Partial<CreateServerPayload>;
  const name = sanitizeText(body.name, 42);
  if (name.length < 2) {
    res.status(400).json({ error: 'Sunucu adı en az 2 karakter olmalıdır.' });
    return;
  }

  const kind: ServerKind = VALID_KINDS.has(body.kind as ServerKind)
    ? (body.kind as ServerKind)
    : 'private';
  const botDifficulty: BotDifficulty = VALID_DIFFS.has(body.botDifficulty as BotDifficulty)
    ? (body.botDifficulty as BotDifficulty)
    : 'normal';
  const rpPhase: RpPhase = VALID_PHASES.has(body.rpPhase as RpPhase)
    ? (body.rpPhase as RpPhase)
    : kind === 'roleplay'
      ? 'safe'
      : 'red';

  const maxPlayers = Math.max(2, Math.min(32, Number(body.maxPlayers) || 16));
  const botCount = Math.max(0, Math.min(38, Number(body.botCount ?? 20)));
  const hostName = sanitizeText(body.hostName, 24) || 'Sunucu Sahibi';
  const description =
    sanitizeText(body.description, 120) ||
    (kind === 'private'
      ? 'Özel davet kodlu sunucu'
      : 'Özel Roleplay sunucusu');

  const rawPass = sanitizeText(body.password, 32);
  const passwordSalt = rawPass ? crypto.randomBytes(12).toString('hex') : null;
  const passwordHash = rawPass && passwordSalt ? hashPassword(rawPass, passwordSalt) : null;

  let code = genInviteCode();
  while (Array.from(rooms.values()).some((r) => r.code === code)) {
    code = genInviteCode();
  }

  const id = `srv_${crypto.randomBytes(6).toString('hex')}`;
  const hostToken = crypto.randomBytes(16).toString('hex');

  const room: ServerRoom = {
    id,
    name,
    kind,
    code,
    passwordSalt,
    passwordHash,
    hostToken,
    hostName,
    maxPlayers,
    botCount,
    botDifficulty,
    rpPhase,
    autoBreach: body.autoBreach !== false,
    friendlyFire: !!body.friendlyFire,
    description,
    official: false,
    doorsOverride: 'auto',
    warheadActive: false,
    roundEpoch: 1,
    breachedIds: new Set(),
    botAuthorityId: null,
    clients: new Map(),
    chatHistory: [
      {
        id: nextChatId++,
        sender: 'SİSTEM',
        roleName: 'Sunucu',
        team: 'SYS',
        channel: 'system',
        text: `${name} kuruldu (${kind === 'private' ? 'Özel Sunucu' : 'Roleplay Sunucusu'}).`,
        at: Date.now(),
      },
    ],
    lastBots: [],
    createdAt: Date.now(),
  };

  rooms.set(id, room);
  res.status(201).json({
    server: { ...toSummary(room), code: room.code },
    hostToken,
    inviteCode: room.code,
  });
});

function packZipEntries(entries: { rel: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const { rel, data: raw } of entries) {
    const compressed = zlib.deflateRawSync(raw);
    const crc = zlib.crc32(raw) >>> 0;
    const nameBuf = Buffer.from(rel, 'utf8');

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x5421, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(compressed.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, compressed);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x5421, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(compressed.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function collectDirEntries(dirAbs: string, relBase: string, out: { rel: string; data: Buffer }[]) {
  if (!fs.existsSync(dirAbs)) return;
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const abs = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) collectDirEntries(abs, rel, out);
    else if (ent.isFile()) out.push({ rel, data: fs.readFileSync(abs) });
  }
}

function buildProjectZipBuffer(): Buffer {
  const rootFiles = [
    'index.html',
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'server.ts',
    '.env.example',
    'metadata.json',
  ];
  const entries: { rel: string; data: Buffer }[] = [];
  for (const name of rootFiles) {
    const abs = path.join(__dirname, name);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      entries.push({ rel: name, data: fs.readFileSync(abs) });
    }
  }
  collectDirEntries(path.join(__dirname, 'src'), 'src', entries);
  collectDirEntries(path.join(__dirname, 'public'), 'public', entries);
  entries.sort((a, b) => a.rel.localeCompare(b.rel));
  return packZipEntries(entries);
}

function buildGithubPagesZipBuffer(): Buffer | null {
  const distDir = path.join(__dirname, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) return null;
  const entries: { rel: string; data: Buffer }[] = [{ rel: '.nojekyll', data: Buffer.alloc(0) }];
  collectDirEntries(distDir, '', entries);
  entries.sort((a, b) => a.rel.localeCompare(b.rel));
  return packZipEntries(entries);
}

app.get('/api/download-files.zip', (_req, res) => {
  try {
    const zipBuf = buildProjectZipBuffer();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="last-security-site19.zip"');
    res.setHeader('Content-Length', String(zipBuf.length));
    res.send(zipBuf);
  } catch {
    res.status(500).json({ error: 'Dosya arşivi oluşturulamadı.' });
  }
});

app.get('/api/download-github-pages.zip', (_req, res) => {
  try {
    const zipBuf = buildGithubPagesZipBuffer();
    if (!zipBuf) {
      res.status(404).json({ error: 'Derlenmiş sürüm bulunamadı.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="last-security-github-pages.zip"');
    res.setHeader('Content-Length', String(zipBuf.length));
    res.send(zipBuf);
  } catch {
    res.status(500).json({ error: 'GitHub Pages arşivi oluşturulamadı.' });
  }
});

const httpServer = http.createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

wss.on('connection', (ws) => {
  let client: RoomClient | null = null;

  ws.on('message', (rawBuf) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(rawBuf.toString());
    } catch {
      return;
    }

    const type = String(msg.type || '');

    if (type === 'join') {
      const serverId = sanitizeText(msg.serverId, 48);
      const codeInput = sanitizeText(msg.code, 20).toUpperCase();
      const room =
        (serverId && rooms.get(serverId)) ||
        (codeInput ? Array.from(rooms.values()).find((r) => r.code.toUpperCase() === codeInput) : undefined);

      if (!room) {
        sendJson(ws, { type: 'error', message: 'Sunucu bulunamadı veya süresi doldu.' });
        return;
      }

      if (room.clients.size >= room.maxPlayers) {
        sendJson(ws, { type: 'error', message: 'Sunucu kapasitesi dolu.' });
        return;
      }

      if (room.passwordHash && room.passwordSalt) {
        const pwd = sanitizeText(msg.password, 32);
        const tokenMatches = room.hostToken && msg.hostToken === room.hostToken;
        if (!tokenMatches && (!pwd || !verifyPassword(pwd, room.passwordSalt, room.passwordHash))) {
          sendJson(ws, { type: 'error', message: 'Sunucu şifresi hatalı.' });
          return;
        }
      }

      // Leave previous room if any
      if (client) {
        const oldRoom = rooms.get(client.roomId);
        if (oldRoom) {
          oldRoom.clients.delete(client.id);
          broadcast(oldRoom, { type: 'player_left', clientId: client.id });
        }
      }

      const clientId = crypto.randomBytes(6).toString('hex');
      const roleId: RoleId = VALID_ROLES.has(msg.roleId as RoleId) ? (msg.roleId as RoleId) : 'mtf';
      const playerName = sanitizeText(msg.playerName, 22) || `Ajan-${clientId.slice(0, 4)}`;
      const isHost =
        (!!room.hostToken && msg.hostToken === room.hostToken) ||
        (room.official === false && room.clients.size === 0 && !room.hostToken);

      if (!room.botAuthorityId || !room.clients.has(room.botAuthorityId)) {
        room.botAuthorityId = clientId;
      }

      const state: RemotePlayerState = {
        clientId,
        name: playerName,
        roleId,
        team: teamForRole(roleId),
        x: 600,
        y: 600,
        yaw: 0,
        hp: 100,
        maxHp: 100,
        weaponId: null,
        dead: false,
        sprint: false,
        kills: 0,
        isHost,
      };

      client = { id: clientId, ws, roomId: room.id, isHost, state };
      room.clients.set(clientId, client);

      const joinChat: ChatMessage = {
        id: nextChatId++,
        sender: 'SİSTEM',
        roleName: 'Sunucu',
        team: 'SYS',
        channel: 'system',
        text: `${playerName} (${roleDisplayName(roleId)}) odaya katıldı.`,
        at: Date.now(),
      };
      room.chatHistory.push(joinChat);
      if (room.chatHistory.length > 40) room.chatHistory.shift();

      sendJson(ws, {
        type: 'joined',
        clientId,
        isHost,
        isBotAuthority: room.botAuthorityId === clientId,
        room: {
          ...toSummary(room),
          code: room.code,
          doorsOverride: room.doorsOverride,
          warheadActive: room.warheadActive,
          roundEpoch: room.roundEpoch,
          breachedIds: Array.from(room.breachedIds),
        },
        players: Array.from(room.clients.values()).map((c) => c.state),
        bots: room.lastBots,
        chat: room.chatHistory.slice(-20),
      });

      broadcast(room, { type: 'player_joined', player: state, chat: joinChat }, clientId);
      return;
    }

    if (!client) return;
    const room = rooms.get(client.roomId);
    if (!room) return;

    if (type === 'player_state') {
      const roleId = VALID_ROLES.has(msg.roleId as RoleId) ? (msg.roleId as RoleId) : client.state.roleId;
      client.state.x = Number(msg.x) || 0;
      client.state.y = Number(msg.y) || 0;
      client.state.yaw = Number(msg.yaw) || 0;
      client.state.roleId = roleId;
      client.state.team = teamForRole(roleId);
      client.state.hp = Math.max(0, Number(msg.hp) || 0);
      client.state.maxHp = Math.max(1, Number(msg.maxHp) || 100);
      client.state.weaponId = (msg.weaponId as WeaponId) || null;
      client.state.dead = !!msg.dead;
      client.state.sprint = !!msg.sprint;
      client.state.kills = Number(msg.kills) || 0;
      if (typeof msg.skin === 'string' && msg.skin in CHARACTER_SKINS) {
        client.state.skin = msg.skin as CharacterSkinId;
      }
      if (typeof msg.weaponPattern === 'string' && msg.weaponPattern in WEAPON_PATTERNS) {
        client.state.weaponPattern = msg.weaponPattern as WeaponPatternId;
      }
      const decor = sanitizeDecor(msg.weaponDecor);
      if (decor) {
        client.state.weaponDecor = decor;
      }
      const VALID_EMOTES = new Set([
        'salute',
        'wave',
        'thumbs_up',
        'point',
        'halt',
        'surrender',
        'panic',
        'sit',
        'taunt',
      ]);
      if (msg.emote === null || msg.emote === undefined || msg.emote === '') {
        client.state.emote = null;
      } else if (typeof msg.emote === 'string' && VALID_EMOTES.has(msg.emote)) {
        client.state.emote = msg.emote as RemotePlayerState['emote'];
      }

      broadcast(room, { type: 'player_state', player: client.state }, client.id);
    } else if (type === 'shoot') {
      broadcast(
        room,
        {
          type: 'shoot',
          clientId: client.id,
          ax: Number(msg.ax) || 0,
          ay: Number(msg.ay) || 0,
          bx: Number(msg.bx) || 0,
          by: Number(msg.by) || 0,
          weaponId: msg.weaponId || null,
        },
        client.id
      );
      if (typeof msg.targetClientId === 'string' && Number(msg.dmg) > 0) {
        const target = room.clients.get(msg.targetClientId);
        if (target) {
          sendJson(target.ws, {
            type: 'player_hit',
            dmg: Math.min(200, Math.max(1, Number(msg.dmg))),
            attackerName: client.state.name,
            attackerId: client.id,
          });
        }
      }
    } else if (type === 'chat') {
      let text = sanitizeText(msg.text, 200);
      if (!text) return;
      let channel: ChatMessage['channel'] =
        msg.channel === 'radio' ? 'radio' : 'global';

      if (text.startsWith('/me ')) {
        channel = 'me';
        text = text.slice(4).trim();
      } else if (text.startsWith('/do ')) {
        channel = 'me';
        text = `[DURUM] ${text.slice(4).trim()}`;
      } else if (text.startsWith('/radyo ') || text.startsWith('/r ')) {
        channel = 'radio';
        text = text.replace(/^\/(radyo|r)\s+/, '');
      } else if (text.startsWith('/anons ') && client.isHost) {
        channel = 'system';
        text = `📢 [TESİS ANONSU] ${text.slice(7).trim()}`;
      }
      if (!text) return;

      const chatMsg: ChatMessage = {
        id: nextChatId++,
        sender: client.state.name,
        roleName: roleDisplayName(client.state.roleId),
        team: channel === 'system' ? 'SYS' : client.state.team,
        channel,
        text,
        at: Date.now(),
      };
      room.chatHistory.push(chatMsg);
      if (room.chatHistory.length > 40) room.chatHistory.shift();
      broadcast(room, { type: 'chat', message: chatMsg });
    } else if (type === 'wall_breach') {
      const breachId = sanitizeText(msg.breachId, 48);
      if (breachId && !room.breachedIds.has(breachId)) {
        room.breachedIds.add(breachId);
        broadcast(
          room,
          { type: 'wall_breached', breachId, actorName: client.state.name },
          client.id
        );
      }
    } else if (type === 'bot_sync') {
      if (room.botAuthorityId !== client.id) return;
      if (Array.isArray(msg.bots)) {
        room.lastBots = msg.bots.slice(0, 42) as RemoteBotState[];
        broadcast(room, { type: 'bot_sync', bots: room.lastBots }, client.id);
      }
    } else if (type === 'admin_action') {
      if (!client.isHost) {
        sendJson(ws, { type: 'error', message: 'Bu işlem için sunucu sahibi yetkisi gerekir.' });
        return;
      }
      const action = msg.action as AdminAction | undefined;
      if (!action || typeof action.type !== 'string') return;

      let announceText = '';
      if (action.type === 'set_rp_phase' && VALID_PHASES.has(action.rpPhase)) {
        room.rpPhase = action.rpPhase;
        const labels: Record<RpPhase, string> = {
          safe: '🟢 Güvenli / Test Fazı',
          yellow: '🟡 Sarı Alarm',
          red: '🔴 Kırmızı Alarm (İhlal)',
          breach_off: '🎭 Tam Roleplay (Otomatik İhlal Kapalı)',
        };
        announceText = `Sunucu durumu değiştirildi: ${labels[action.rpPhase]}`;
      } else if (action.type === 'set_bots') {
        room.botCount = Math.max(0, Math.min(38, Number(action.botCount) || 0));
        room.botDifficulty = VALID_DIFFS.has(action.botDifficulty) ? action.botDifficulty : room.botDifficulty;
        announceText = `Bot ayarı güncellendi: ${room.botCount} bot (${room.botDifficulty}).`;
      } else if (action.type === 'doors_all') {
        room.doorsOverride = action.open ? 'open' : 'locked';
        announceText = action.open ? '🔓 Tüm tesis kapıları açıldı!' : '🔒 Tüm tesis kapıları kilitlendi!';
      } else if (action.type === 'doors_mode') {
        const mode = action.mode === 'open' || action.mode === 'locked' ? action.mode : 'auto';
        room.doorsOverride = mode;
        announceText =
          mode === 'open'
            ? '🔓 Tüm tesis kapıları açıldı!'
            : mode === 'locked'
              ? '🔒 Tüm tesis kapıları kilitlendi!'
              : '🚪 Kapılar normal kartlı moda döndürüldü.';
      } else if (action.type === 'warhead_toggle') {
        room.warheadActive = !!action.active;
        announceText = room.warheadActive
          ? '☢️ Yönetici tarafından Alfa Savaş Başlığı başlatıldı!'
          : '☢️ Alfa Savaş Başlığı iptal edildi.';
      } else if (action.type === 'set_auto_breach') {
        room.autoBreach = !!action.enabled;
        announceText = room.autoBreach ? '⚠️ Otomatik ihlal açıldı.' : '🛡️ Otomatik ihlal kapatıldı.';
      } else if (action.type === 'breach_all') {
        if (!action.breached) {
          room.breachedIds.clear();
          announceText = '🛠️ Yönetici tüm duvar ve havalandırma ihlallerini onardı.';
        } else {
          announceText = '💥 Yönetici tüm duvar ve havalandırma ihlallerini açtı!';
        }
      } else if (action.type === 'spawn_wave') {
        announceText = '🚁 Yönetici acil takviye dalgası çağırdı!';
      } else if (action.type === 'heal_all') {
        for (const c of room.clients.values()) {
          sendJson(c.ws, { type: 'admin_effect', effect: 'heal', actorName: client.state.name });
        }
        announceText = '🩹 Yönetici tüm personeli iyileştirdi.';
      } else if (action.type === 'kick_player' && action.clientId !== client.id && action.clientId !== 'self') {
        const target = room.clients.get(action.clientId);
        if (target) {
          sendJson(target.ws, { type: 'error', message: 'Sunucu sahibi tarafından odadan çıkarıldınız.' });
          target.ws.close();
          announceText = `👢 ${target.state.name} odadan çıkarıldı.`;
        }
      } else if (action.type === 'slay_player') {
        const target = action.clientId === 'self' ? client : room.clients.get(action.clientId);
        if (target) {
          sendJson(target.ws, { type: 'admin_effect', effect: 'slay', actorName: client.state.name });
        }
      } else if (action.type === 'heal_player') {
        const target = action.clientId === 'self' ? client : room.clients.get(action.clientId);
        if (target) {
          sendJson(target.ws, { type: 'admin_effect', effect: 'heal', actorName: client.state.name });
        }
      } else if (action.type === 'announce') {
        const clean = sanitizeText(action.text, 160);
        if (clean) announceText = `📢 ${clean}`;
      } else if (action.type === 'give_role_random' && VALID_ROLES.has(action.roleId)) {
        const targetCount = Math.max(1, Math.min(32, Number(action.count) || 1));
        const pool = Array.from(room.clients.values());
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const picked = pool.slice(0, targetCount);
        for (const c of picked) {
          c.state.roleId = action.roleId;
          c.state.team = teamForRole(action.roleId);
          sendJson(c.ws, {
            type: 'force_role',
            roleId: action.roleId,
            actorName: client.state.name,
          });
        }
        announceText = `👑 ${client.state.name} rastgele ${picked.length} oyuncuyu ${roleDisplayName(action.roleId)} rolüne geçirdi!`;
      } else if (action.type === 'restart_round') {
        room.roundEpoch++;
        room.doorsOverride = 'auto';
        room.warheadActive = false;
        room.breachedIds.clear();
        announceText = '🔄 Tur sunucu sahibi tarafından yeniden başlatıldı!';
      }

      let sysMsg: ChatMessage | undefined;
      if (announceText) {
        sysMsg = {
          id: nextChatId++,
          sender: 'YÖNETİCİ',
          roleName: 'Sunucu Sahibi',
          team: 'SYS',
          channel: 'system',
          text: announceText,
          at: Date.now(),
        };
        room.chatHistory.push(sysMsg);
        if (room.chatHistory.length > 40) room.chatHistory.shift();
      }

      broadcast(room, {
        type: 'room_update',
        room: {
          ...toSummary(room),
          code: room.code,
          doorsOverride: room.doorsOverride,
          warheadActive: room.warheadActive,
          roundEpoch: room.roundEpoch,
          breachedIds: Array.from(room.breachedIds),
        },
        action,
        chat: sysMsg,
      });
    }
  });

  ws.on('close', () => {
    if (!client) return;
    const room = rooms.get(client.roomId);
    if (!room) return;
    room.clients.delete(client.id);

    if (room.botAuthorityId === client.id) {
      const nextAuth = room.clients.keys().next().value || null;
      room.botAuthorityId = nextAuth;
      if (nextAuth) {
        const nextClient = room.clients.get(nextAuth);
        if (nextClient) sendJson(nextClient.ws, { type: 'bot_authority', active: true });
      }
    }

    broadcast(room, { type: 'player_left', clientId: client.id });

    // Clean up empty non-official rooms after 10 minutes
    if (!room.official && room.clients.size === 0) {
      setTimeout(() => {
        const current = rooms.get(room.id);
        if (current && !current.official && current.clients.size === 0) {
          rooms.delete(room.id);
        }
      }, 10 * 60 * 1000);
    }
  });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Last Security server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
