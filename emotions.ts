export type EmoteId =
  | 'salute'
  | 'point'
  | 'halt'
  | 'inspect_area'
  | 'cower'
  | 'surrender'
  | 'wave'
  | 'thumbs_up'
  | 'clap'
  | 'nod'
  | 'shake_head'
  | 'shrug'
  | 'panic'
  | 'cry'
  | 'laugh'
  | 'facepalm'
  | 'sit'
  | 'taunt';

export type EmoteCategory = 'tactical' | 'social' | 'rp';

export type EmotionState = 'calm' | 'focused' | 'alert' | 'panic' | 'injured';

export type EmoteSfx =
  | 'emote_salute'
  | 'emote_wave'
  | 'emote_panic'
  | 'emote_rustle'
  | 'emote_clap'
  | 'emote_laugh'
  | 'emote_cry'
  | 'emote_scan';

export interface EmoteDef {
  id: EmoteId;
  key?: string;
  category: EmoteCategory;
  label: string;
  shortLabel: string;
  desc: string;
  icon: string;
  duration: number;
  loop: boolean;
  cancelsOnMove: boolean;
  rpText: string;
  sfx: EmoteSfx;
}

export const EMOTE_CATEGORIES: { id: 'all' | EmoteCategory; label: string }[] = [
  { id: 'all', label: 'Tümü (18)' },
  { id: 'tactical', label: 'Taktik (6)' },
  { id: 'social', label: 'Sosyal (6)' },
  { id: 'rp', label: 'Duygu & RP (6)' },
];

export const EMOTES: Record<EmoteId, EmoteDef> = {
  // === TAKTİK & KOMUT (6) ===
  salute: {
    id: 'salute',
    key: '1',
    category: 'tactical',
    label: 'Askeri Selam',
    shortLabel: 'Selam',
    desc: 'Sağ eli şakağa götürerek saygı selamı verir.',
    icon: '🫡',
    duration: 2.3,
    loop: false,
    cancelsOnMove: false,
    rpText: 'hazır ola geçip nizami bir selam verdi.',
    sfx: 'emote_salute',
  },
  point: {
    id: 'point',
    key: '2',
    category: 'tactical',
    label: 'İleri / İşaret Et',
    shortLabel: 'İşaret',
    desc: 'Tehlike veya hedef yönünü parmağıyla gösterir.',
    icon: '👉',
    duration: 2.2,
    loop: false,
    cancelsOnMove: false,
    rpText: 'önündeki hedefi işaret etti.',
    sfx: 'emote_rustle',
  },
  halt: {
    id: 'halt',
    key: '3',
    category: 'tactical',
    label: 'Dur / Bekle',
    shortLabel: 'Dur',
    desc: 'Avuç içi öne dönük taktiksel dur işareti.',
    icon: '✋',
    duration: 2.4,
    loop: false,
    cancelsOnMove: false,
    rpText: 'elini kaldırarak dur işareti yaptı.',
    sfx: 'emote_rustle',
  },
  inspect_area: {
    id: 'inspect_area',
    key: '4',
    category: 'tactical',
    label: 'Etrafı Tara',
    shortLabel: 'Tara',
    desc: 'Alnına siper edip sağa sola bakarak bölgeyi tarar.',
    icon: '🔍',
    duration: 3.4,
    loop: false,
    cancelsOnMove: true,
    rpText: 'gözlerini kısarak etrafı dikkatle taradı.',
    sfx: 'emote_scan',
  },
  cower: {
    id: 'cower',
    key: '5',
    category: 'tactical',
    label: 'Siper Al / Sin',
    shortLabel: 'Siper Al',
    desc: 'Yere sinip omuzlarını koruyarak saklanır.',
    icon: '🛡️',
    duration: 16,
    loop: true,
    cancelsOnMove: true,
    rpText: 'hemen alçalıp siper pozisyonuna geçti.',
    sfx: 'emote_rustle',
  },
  surrender: {
    id: 'surrender',
    key: '6',
    category: 'tactical',
    label: 'Teslim Ol',
    shortLabel: 'Teslim',
    desc: 'İki elini havaya kaldırıp teslim olduğunu gösterir.',
    icon: '🙌',
    duration: 12,
    loop: true,
    cancelsOnMove: true,
    rpText: 'ellerini havaya kaldırarak teslim oldu.',
    sfx: 'emote_rustle',
  },

  // === SOSYAL & İFADE (6) ===
  wave: {
    id: 'wave',
    key: '7',
    category: 'social',
    label: 'El Salla',
    shortLabel: 'El Salla',
    desc: 'Dost birimlere el sallayarak işaret verir.',
    icon: '👋',
    duration: 2.5,
    loop: false,
    cancelsOnMove: false,
    rpText: 'el sallayarak dikkat çekti.',
    sfx: 'emote_wave',
  },
  thumbs_up: {
    id: 'thumbs_up',
    key: '8',
    category: 'social',
    label: 'Tamam / Onay',
    shortLabel: 'Onay',
    desc: 'Başparmak yukarı — takım arkadaşına onay verir.',
    icon: '👍',
    duration: 2.0,
    loop: false,
    cancelsOnMove: false,
    rpText: 'başparmağını kaldırarak onay verdi.',
    sfx: 'emote_salute',
  },
  clap: {
    id: 'clap',
    key: '9',
    category: 'social',
    label: 'Alkışla',
    shortLabel: 'Alkışla',
    desc: 'Ellerini göğüs hizasında ritmik şekilde çırpar.',
    icon: '👏',
    duration: 3.4,
    loop: true,
    cancelsOnMove: false,
    rpText: 'ritmik biçimde alkışladı.',
    sfx: 'emote_clap',
  },
  nod: {
    id: 'nod',
    category: 'social',
    label: 'Baş Salla (Evet)',
    shortLabel: 'Evet',
    desc: 'Kararlı bir şekilde başını öne eğerek onaylar.',
    icon: '✅',
    duration: 1.9,
    loop: false,
    cancelsOnMove: false,
    rpText: 'başını sallayarak onayladı.',
    sfx: 'emote_rustle',
  },
  shake_head: {
    id: 'shake_head',
    category: 'social',
    label: 'Baş Salla (Hayır)',
    shortLabel: 'Hayır',
    desc: 'Başını ve elini iki yana sallayarak reddeder.',
    icon: '❌',
    duration: 2.1,
    loop: false,
    cancelsOnMove: false,
    rpText: 'başını iki yana sallayarak reddetti.',
    sfx: 'emote_wave',
  },
  shrug: {
    id: 'shrug',
    category: 'social',
    label: 'Omuz Silk',
    shortLabel: 'Omuz Silk',
    desc: 'Kollarını yana açıp bilmiyorum dercesine omuz silker.',
    icon: '🤷',
    duration: 2.3,
    loop: false,
    cancelsOnMove: false,
    rpText: 'bilmediğini göstererek omuz silkti.',
    sfx: 'emote_rustle',
  },

  // === DUYGU & RP (6) ===
  panic: {
    id: 'panic',
    category: 'rp',
    label: 'Panik / Korku',
    shortLabel: 'Panik',
    desc: 'Titreyerek başını korur ve panikle nefes alır.',
    icon: '😱',
    duration: 4.5,
    loop: true,
    cancelsOnMove: true,
    rpText: 'korkuyla sarsılıp başını korumaya aldı.',
    sfx: 'emote_panic',
  },
  cry: {
    id: 'cry',
    category: 'rp',
    label: 'Ağla / Çök',
    shortLabel: 'Ağla',
    desc: 'Diz çöküp yüzünü elleriyle kapatarak hıçkırır.',
    icon: '😭',
    duration: 12,
    loop: true,
    cancelsOnMove: true,
    rpText: 'çöküp yüzünü elleriyle kapatarak ağlamaya başladı.',
    sfx: 'emote_cry',
  },
  laugh: {
    id: 'laugh',
    category: 'rp',
    label: 'Kahkaha At',
    shortLabel: 'Kahkaha',
    desc: 'Geriye yaslanıp omuzlarını sarsarak güler.',
    icon: '😂',
    duration: 3.1,
    loop: false,
    cancelsOnMove: false,
    rpText: 'omuzları sarsılarak kahkaha attı.',
    sfx: 'emote_laugh',
  },
  facepalm: {
    id: 'facepalm',
    category: 'rp',
    label: 'Yüzünü Kapat',
    shortLabel: 'Facepalm',
    desc: 'İç çekip elini alnına vurarak başını sallar.',
    icon: '🤦',
    duration: 2.6,
    loop: false,
    cancelsOnMove: false,
    rpText: 'iç çekerek elini alnına götürdü.',
    sfx: 'emote_rustle',
  },
  sit: {
    id: 'sit',
    category: 'rp',
    label: 'Çök / Dinlen',
    shortLabel: 'Dinlen',
    desc: 'Yere çömelip nefesini toparlamaya çalışır.',
    icon: '🧘',
    duration: 30,
    loop: true,
    cancelsOnMove: true,
    rpText: 'yere çömelerek dinlenmeye geçti.',
    sfx: 'emote_rustle',
  },
  taunt: {
    id: 'taunt',
    category: 'rp',
    label: 'Meydan Oku',
    shortLabel: 'Meydan Oku',
    desc: 'Göğsüne vurup cesurca meydan okur.',
    icon: '😤',
    duration: 2.3,
    loop: false,
    cancelsOnMove: false,
    rpText: 'göğsüne vurup meydan okudu.',
    sfx: 'emote_wave',
  },
};

export const EMOTE_LIST: EmoteDef[] = Object.values(EMOTES);

export function isValidEmoteId(val: unknown): val is EmoteId {
  return typeof val === 'string' && val in EMOTES;
}

export const EMOTION_LABELS: Record<EmotionState, { label: string; color: string }> = {
  calm: { label: 'Sakin', color: '#94a3b8' },
  focused: { label: 'Odaklanmış', color: '#38bdf8' },
  alert: { label: 'Tetikte', color: '#facc15' },
  panic: { label: 'Panikte', color: '#f97316' },
  injured: { label: 'Yaralı', color: '#ef4444' },
};
