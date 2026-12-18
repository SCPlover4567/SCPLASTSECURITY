export type RpItemId =
  | 'handcuffs'
  | 'radio_hand'
  | 'id_badge'
  | 'nvg_case'
  | 'megaphone'
  | 'baton'
  | 'clipboard'
  | 'geiger'
  | 'scp_folder'
  | 'sample_vial'
  | 'emf_meter'
  | 'laptop'
  | 'coffee'
  | 'donut'
  | 'camera_rp'
  | 'flashlight_flare'
  | 'water_bottle'
  | 'med_notebook';

export type RpItemCategory = 'tactical' | 'research' | 'daily';

export type RpItemSfx =
  | 'rp_cuffs'
  | 'rp_radio'
  | 'rp_card'
  | 'rp_paper'
  | 'rp_geiger'
  | 'rp_vial'
  | 'rp_sip'
  | 'rp_bite'
  | 'rp_camera'
  | 'rp_flare'
  | 'rp_scan'
  | 'rp_horn'
  | 'rp_zap'
  | 'rp_beep'
  | 'rp_gulp';

export interface RpItemDef {
  id: RpItemId;
  category: RpItemCategory;
  label: string;
  shortLabel: string;
  icon: string;
  desc: string;
  useHint: string;
  cooldown: number;
  sfx: RpItemSfx;
  rpEquipText: string;
  rpUseText: string;
}

export interface RpDocumentCard {
  title: string;
  subtitle: string;
  body: string;
  tone: 'amber' | 'red' | 'cyan' | 'emerald';
}

export interface RpKeybinds {
  bagKey: string;
  useKey: string;
  holsterKey: string;
}

export const DEFAULT_RP_KEYBINDS: RpKeybinds = {
  bagKey: 'l',
  useKey: '6',
  holsterKey: '0',
};

const RP_KEYS_STORAGE = 'ls_rp_keys_v2';

export function loadRpKeybinds(): RpKeybinds {
  try {
    const raw = JSON.parse(localStorage.getItem(RP_KEYS_STORAGE) || 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_RP_KEYBINDS };
    const clean = (val: unknown, fb: string) =>
      typeof val === 'string' && val.trim().length >= 1 && val.trim().length <= 12
        ? val.trim().toLowerCase()
        : fb;
    return {
      bagKey: clean(raw.bagKey, DEFAULT_RP_KEYBINDS.bagKey),
      useKey: clean(raw.useKey, DEFAULT_RP_KEYBINDS.useKey),
      holsterKey: clean(raw.holsterKey, DEFAULT_RP_KEYBINDS.holsterKey),
    };
  } catch {
    return { ...DEFAULT_RP_KEYBINDS };
  }
}

export function saveRpKeybinds(kb: RpKeybinds): void {
  try {
    localStorage.setItem(RP_KEYS_STORAGE, JSON.stringify(kb));
  } catch {
    // ignore storage errors
  }
}

export function formatKeyLabel(k: string): string {
  if (!k) return '?';
  if (k === ' ') return 'BOŞLUK';
  return k.length === 1 ? k.toUpperCase() : k.toUpperCase();
}

export const RP_ITEM_CATEGORIES: { id: 'all' | RpItemCategory; label: string }[] = [
  { id: 'all', label: 'Tümü (18)' },
  { id: 'tactical', label: 'Taktik & Güvenlik (6)' },
  { id: 'research', label: 'Araştırma & SCP (6)' },
  { id: 'daily', label: 'Günlük RP (6)' },
];

export const RP_ITEMS: Record<RpItemId, RpItemDef> = {
  // === TAKTİK & GÜVENLİK (6) ===
  handcuffs: {
    id: 'handcuffs',
    category: 'tactical',
    label: 'Çelik Kelepçe',
    shortLabel: 'Kelepçe',
    icon: '⛓️',
    desc: 'Şüpheli Sınıf-D veya davetsiz misafirleri etkisizleştirip kelepçelemek için kullanılır.',
    useHint: 'Yakındaki kişiye kelepçe takma RP’si + kayıt kartı',
    cooldown: 2.0,
    sfx: 'rp_cuffs',
    rpEquipText: 'kemerinden çelik kelepçelerini çıkardı.',
    rpUseText: 'kelepçeyi şakırdatarak kontrol altına alma hamlesi yaptı.',
  },
  radio_hand: {
    id: 'radio_hand',
    category: 'tactical',
    label: 'Taktik El Telsizi',
    shortLabel: 'Telsiz',
    icon: '📻',
    desc: 'Kısa mesafeli şifreli frekans yayını yapar ve çevreyi tarar.',
    useHint: 'Telsiz anonsu gönderir + 6 sn radar desteği',
    cooldown: 5.0,
    sfx: 'rp_radio',
    rpEquipText: 'taktik el telsizini kulağına yaklaştırdı.',
    rpUseText: 'telsiz mandalına basarak bulundukları sektörün durumunu bildirdi.',
  },
  id_badge: {
    id: 'id_badge',
    category: 'tactical',
    label: 'Vakıf Kimlik Kartı',
    shortLabel: 'Kimlik Kartı',
    icon: '🪪',
    desc: 'Rolünüzü ve güvenlik yetki seviyenizi gösteren resmi SCP Vakfı kartı.',
    useHint: 'Yetki kartını ekranda ve sohbette resmen ibraz eder',
    cooldown: 1.8,
    sfx: 'rp_card',
    rpEquipText: 'resmi Vakıf kimlik kartını çıkardı.',
    rpUseText: 'güvenlik kimlik kartını havaya kaldırıp yetkisini gösterdi.',
  },
  nvg_case: {
    id: 'nvg_case',
    category: 'tactical',
    label: 'Termal Mesafe Tarayıcı',
    shortLabel: 'Tarayıcı',
    icon: '🔭',
    desc: 'Öndeki karanlık koridorları tarayarak en yakın SCP veya düşman mesafesini raporlar.',
    useHint: 'En yakın SCP/düşmanın mesafesini ve durum kartını açar',
    cooldown: 2.8,
    sfx: 'rp_scan',
    rpEquipText: 'termal mesafe tarayıcısını göz hizasına kaldırdı.',
    rpUseText: 'termal tarayıcıyla önündeki koridoru taradı.',
  },
  megaphone: {
    id: 'megaphone',
    category: 'tactical',
    label: 'Sektör Megafonu',
    shortLabel: 'Megafon',
    icon: '📣',
    desc: 'Geniş koridorlarda kalabalığa yüksek sesle emir ve tahliye anonsu vermek için kullanılır.',
    useHint: 'Sektör çapında vurgulu anons ve +4 sn radar dalgası',
    cooldown: 5.5,
    sfx: 'rp_horn',
    rpEquipText: 'el megafonunu omzundan çıkarıp açtı.',
    rpUseText: 'megafondan yüksek sesli tahliye ve düzen çağrısı yaptı!',
  },
  baton: {
    id: 'baton',
    category: 'tactical',
    label: 'Elektrikli Şok Jopu',
    shortLabel: 'Şok Jopu',
    icon: '⚡',
    desc: 'Yüksek voltajlı güvenlik jopu. İsyan bastırma ve düzen sağlama rolü için tasarlandı.',
    useHint: 'Şok kıvılcımı çıkarır; yakındaki düşmanı sarsar (+22 hasar)',
    cooldown: 1.6,
    sfx: 'rp_zap',
    rpEquipText: 'yüksek voltajlı şok jopunu ateşledi.',
    rpUseText: 'şok jopunu savurup mavi kıvılcımlar saçtı!',
  },

  // === ARAŞTIRMA & SCP (6) ===
  clipboard: {
    id: 'clipboard',
    category: 'research',
    label: 'Araştırma Panosu',
    shortLabel: 'Pano',
    icon: '📋',
    desc: 'Üzerinde deney tutanakları ve kontrol listesi bulunan ahşap araştırmacı panosu.',
    useHint: 'Detaylı saha gözlem raporu kartı açar ve kaydeder',
    cooldown: 2.0,
    sfx: 'rp_paper',
    rpEquipText: 'kalemini ve araştırma panosunu eline aldı.',
    rpUseText: 'panodaki deney tutanağına yeni saha gözlemi işledi.',
  },
  geiger: {
    id: 'geiger',
    category: 'research',
    label: 'Geiger / Anomali Sayacı',
    shortLabel: 'Geiger',
    icon: '☢️',
    desc: 'Yakındaki SCP varlıklarına göre gerçek zamanlı tık sesi çıkaran anomali dedektörü.',
    useHint: 'Anlık radyasyon (µSv/h) ve en yakın SCP mesafesini ölçer',
    cooldown: 1.8,
    sfx: 'rp_geiger',
    rpEquipText: 'sarı Geiger anomali dedektörünü açtı.',
    rpUseText: 'Geiger sayacını havada gezdirerek anomali seviyesini ölçtü.',
  },
  scp_folder: {
    id: 'scp_folder',
    category: 'research',
    label: 'Gizli SCP Dosyası',
    shortLabel: 'SCP Dosyası',
    icon: '📁',
    desc: 'Kırmızı "GİZLİ" damgalı muhafaza protokolü ve anomali özet klasörü.',
    useHint: 'Ekranda rastgele bir SCP’nin gizli brifing kartını açar',
    cooldown: 2.4,
    sfx: 'rp_paper',
    rpEquipText: 'kırmızı damgalı gizli SCP dosyasını çıkardı.',
    rpUseText: 'gizli dosyayı açıp muhafaza protokolünü yüksek sesle inceledi.',
  },
  sample_vial: {
    id: 'sample_vial',
    category: 'research',
    label: 'Anomali Örnek Tüpü',
    shortLabel: 'Örnek Tüpü',
    icon: '🧪',
    desc: 'Çelik muhafaza kafesli, parlayan biyolojik örnek taşıma tüpü.',
    useHint: 'Numune stabilite raporunu hesaplar ve gösterir',
    cooldown: 2.2,
    sfx: 'rp_vial',
    rpEquipText: 'çelik kafesli anomali örnek tüpünü dikkatle tuttu.',
    rpUseText: 'parlayan örnek tüpünü ışığa tutup yoğunluğunu kontrol etti.',
  },
  emf_meter: {
    id: 'emf_meter',
    category: 'research',
    label: 'EMF Alan Ölçer',
    shortLabel: 'EMF Ölçer',
    icon: '📡',
    desc: 'Elektromanyetik parazit ve anomali izlerini 5 LED göstergesiyle canlı ölçer.',
    useHint: 'Canlı mG elektromanyetik anomali raporu üretir',
    cooldown: 1.8,
    sfx: 'rp_beep',
    rpEquipText: 'el tipi EMF alan ölçerini çalıştırdı.',
    rpUseText: 'EMF cihazını koridora doğrultup manyetik dalga taradı.',
  },
  laptop: {
    id: 'laptop',
    category: 'research',
    label: 'Saha Terminali (Laptop)',
    shortLabel: 'Terminal',
    icon: '💻',
    desc: 'Tesis kameraları, aktif SCP sayısı ve alarm durumunu özetleyen dayanıklı laptop.',
    useHint: 'Canlı tesis tanılama raporu kartı açar + 5 sn radar',
    cooldown: 4.5,
    sfx: 'rp_beep',
    rpEquipText: 'zırhlı saha terminalini açıp ağa bağlandı.',
    rpUseText: 'terminalden tesis güvenlik durumunu sorguladı.',
  },

  // === GÜNLÜK RP (6) ===
  coffee: {
    id: 'coffee',
    category: 'daily',
    label: 'Vakıf Kahve Kupası',
    shortLabel: 'Kahve',
    icon: '☕',
    desc: 'Sıcak ve dumanı tüten klasik Site-19 nöbet kahvesi.',
    useHint: 'Yudum al: +24 Stamina yeniler',
    cooldown: 6.5,
    sfx: 'rp_sip',
    rpEquipText: 'sıcak Vakıf kahve kupasını eline aldı.',
    rpUseText: 'kahvesinden sıcak bir yudum alıp nefeslendi.',
  },
  donut: {
    id: 'donut',
    category: 'daily',
    label: 'Kafeterya Çöreği',
    shortLabel: 'Çörek',
    icon: '🍩',
    desc: 'Güvenlik personelinin vazgeçilmez şekerli mola çöreği.',
    useHint: 'Isırık al: +12 Can ve +14 Stamina yeniler',
    cooldown: 8.5,
    sfx: 'rp_bite',
    rpEquipText: 'kafeteryadan aldığı taze çöreği çıkardı.',
    rpUseText: 'çöreğinden bir ısırık alarak moral topladı.',
  },
  camera_rp: {
    id: 'camera_rp',
    category: 'daily',
    label: 'Saha Fotoğraf Makinesi',
    shortLabel: 'Kamera',
    icon: '📷',
    desc: 'Olay yeri delillerini ve anomali izlerini belgelemek için vizörlü flaşlı kamera.',
    useHint: 'Gerçek flaş efekti ve poz sayacıyla kanıt fotoğrafı çeker',
    cooldown: 1.8,
    sfx: 'rp_camera',
    rpEquipText: 'saha fotoğraf makinesini hazırladı.',
    rpUseText: 'flaşı patlatarak olay yerinin fotoğrafını çekti.',
  },
  flashlight_flare: {
    id: 'flashlight_flare',
    category: 'daily',
    label: 'İşaret Fişeği',
    shortLabel: 'Fişek',
    icon: '🧨',
    desc: 'Karanlık koridorları 25 saniye boyunca kıpkırmızı aydınlatıp kıvılcım saçan gerçek 3D fişek.',
    useHint: 'Yere ışıklı & kıvılcımlı kırmızı işaret fişeği bırakır (25 sn)',
    cooldown: 7.0,
    sfx: 'rp_flare',
    rpEquipText: 'acil durum işaret fişeğini eline aldı.',
    rpUseText: 'işaret fişeğini ateşleyip zemine fırlattı!',
  },
  water_bottle: {
    id: 'water_bottle',
    category: 'daily',
    label: 'Soğuk Su Şişesi',
    shortLabel: 'Su Şişesi',
    icon: '💧',
    desc: 'Uzun nöbet ve kovalamacalar sonrası serinlemek için plastik matara şişesi.',
    useHint: 'Bir yudum iç: +16 Stamina ve +4 Can',
    cooldown: 5.5,
    sfx: 'rp_gulp',
    rpEquipText: 'kemerinden soğuk su şişesini çıkardı.',
    rpUseText: 'suyundan ferahlatıcı bir yudum aldı.',
  },
  med_notebook: {
    id: 'med_notebook',
    category: 'daily',
    label: 'Tıbbi Not Defteri',
    shortLabel: 'Sağlık Defteri',
    icon: '📓',
    desc: 'Kendi nabız, zırh ve stres durumunuzu kaydedip moral kontrolü yapmanızı sağlar.',
    useHint: 'Kişisel sağlık durum kartı açar + 6 Can sakinleşme',
    cooldown: 4.5,
    sfx: 'rp_paper',
    rpEquipText: 'tıbbi kontrol defterini ve kalemini açtı.',
    rpUseText: 'kendi sağlık ve stres değerlerini deftere not etti.',
  },
};

export const RP_ITEM_LIST: RpItemDef[] = Object.values(RP_ITEMS);

export const SCP_BRIEF_LOGS: string[] = [
  'SCP-173 [Euclid]: Göz temasını asla kesmeyin; kırpma öncesi sesli uyarı verin.',
  'SCP-096 [Euclid]: Yüzüne bakan her personel derhal izole edilmelidir.',
  'SCP-049 [Euclid]: Fiziksel temastan kaçının, doktor kimyasal olarak tehlikelidir.',
  'SCP-106 [Keter]: Korozyon izleri tespit edilirse Femur Breaker protokolünü hazırlayın.',
  'SCP-682 [Keter]: Ağır silah desteği olmadan doğrudan çatışmaya girmeyin.',
  'SCP-939 [Keter]: Ses taklidine karşı telsiz doğrulama kodunu kullanın.',
  'SCP-035 [Keter]: Maskeye yaklaşan personelin zihinsel durumu kontrol edilmelidir.',
  'SCP-008 [Euclid]: Biyolojik sızıntı şüphesinde karantina kapılarını kilitleyin.',
  'SCP-457 [Euclid]: Açık alev ve oksijen kaynaklarını derhal ortamdan uzaklaştırın.',
];

export const RESEARCH_NOTES: string[] = [
  'Hava basıncı normal, ancak koridordan metalik sürtünme sesleri geliyor.',
  'Güvenlik kamerası 4B noktasında kısa süreli elektromanyetik parazit saptandı.',
  'Sınıf-D denekleri üzerinde yapılan gözlemler kayıt altına alındı.',
  'Havalandırma kapaklarının bütünlüğü kontrol edilmeli; kaçak riski yüksek.',
  'Otomatik karantina kapılarının tepki süresi 0.8 saniye gecikiyor.',
  'Zeminde olağandışı siyah korozyon izi ve yoğun ozon kokusu ölçüldü.',
  'Kuzey sektör ışıklandırmasında anlık voltaj düşüşü kaydedildi.',
];

export function isValidRpItemId(val: unknown): val is RpItemId {
  return typeof val === 'string' && val in RP_ITEMS;
}
