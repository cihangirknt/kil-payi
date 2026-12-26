import type {
  ItemConfig,
  ScissorSkin,
  ShopTierConfig,
  ShopTierId,
  StickerSkin,
  StringSkin,
} from '../types/game';

export const SHOP_TIERS: ShopTierConfig[] = [
  {
    id: 1,
    name: 'Eski Mahalle Atölyesi',
    subtitle: 'Sıcak Başlangıç',
    upgradeCost: 0,
    minAccuracy: 70,
    rewardMultiplier: 1.0,
    spoolSpeedPxPerSec: 215,
    tableAsset: './assets/tables/tier1_old_wood.png',
    boxTheme: 'kraft',
    description: 'Çam tezgahlı mahalle atölyesi. %70 ve üzeri doğrulukla siparişleri teslim et.',
    accentColor: '#C9953B',
  },
  {
    id: 2,
    name: 'Zanaatkar Kutu Dükkanı',
    subtitle: 'Düzenli Ceviz Tezgah',
    upgradeCost: 650,
    minAccuracy: 78,
    rewardMultiplier: 1.55,
    spoolSpeedPxPerSec: 245,
    tableAsset: './assets/tables/tier2_artisan_walnut.png',
    boxTheme: 'sage_linen',
    description: 'Daha hızlı makara ve özenli müşteriler. En az %78 doğruluk beklenir.',
    accentColor: '#4F7A5E',
  },
  {
    id: 3,
    name: 'Butik Hediye Atölyesi',
    subtitle: 'Modern Terrazzo Masa',
    upgradeCost: 2200,
    minAccuracy: 85,
    rewardMultiplier: 2.3,
    spoolSpeedPxPerSec: 275,
    tableAsset: './assets/tables/tier3_boutique_terrazzo.png',
    boxTheme: 'boutique_cream',
    description: 'Çapraz sicim bağlamalı butik siparişler. En az %85 doğruluk şarttır.',
    accentColor: '#B86F52',
  },
  {
    id: 4,
    name: 'Lüks Tasarım Stüdyosu',
    subtitle: 'Mermer İmza Atölyesi',
    upgradeCost: 5500,
    minAccuracy: 91,
    rewardMultiplier: 3.4,
    spoolSpeedPxPerSec: 305,
    tableAsset: './assets/tables/tier4_luxury_marble.png',
    boxTheme: 'luxury_velvet',
    description: 'Usta el işçiliği isteyen prestijli kutular. En az %91 doğruluk gerekir.',
    accentColor: '#D4AF5A',
  },
];

/**
 * 1:1 perimeter formulas (must stay aligned with accuracyEngine.ts):
 * - single_vertical:   2 * (boxH + boxD) + 36
 * - single_horizontal: 2 * (boxW + boxD) + 36
 * - cross:             2 * (boxW + boxD) + 2 * (boxH + boxD) + 48
 *
 * All 16 items stay strictly inside 210..690 px so every order fits comfortably
 * on the 820 px cutting track with room for over-cut detection.
 */
export const ITEMS: ItemConfig[] = [
  // Tier 1 — single wraps (224..340 px). Item #0 MUST remain 'kalem'.
  {
    id: 'kalem',
    name: 'Kurşun Kalem',
    tier: 1,
    spritePath: './assets/items/kalem.png',
    boxW: 196,
    boxH: 64,
    boxD: 30,
    wrapMode: 'single_vertical', // 2*(64+30)+36 = 224 px
    baseReward: 45,
    flavorText: 'İlk sipariş! İnce ve uzun kutuya tek dikey bağ yeterli.',
  },
  {
    id: 'not_defteri',
    name: 'Kraft Not Defteri',
    tier: 1,
    spritePath: './assets/items/not_defteri.png',
    boxW: 124,
    boxH: 102,
    boxD: 28,
    wrapMode: 'single_horizontal', // 2*(124+28)+36 = 340 px
    baseReward: 60,
    flavorText: 'El dikişli sayfalar için temiz bir yatay düğüm.',
  },
  {
    id: 'ahsap_tarak',
    name: 'Ceviz Tarak',
    tier: 1,
    spritePath: './assets/items/ahsap_tarak.png',
    boxW: 168,
    boxH: 82,
    boxD: 26,
    wrapMode: 'single_vertical', // 2*(82+26)+36 = 252 px
    baseReward: 50,
    flavorText: 'Zımparalanmış ceviz tarak kutusuna sıkı bir sarım.',
  },
  {
    id: 'anahtarlik',
    name: 'Pirinç Anahtarlık',
    tier: 1,
    spritePath: './assets/items/anahtarlik.png',
    boxW: 106,
    boxH: 92,
    boxD: 34,
    wrapMode: 'single_horizontal', // 2*(106+34)+36 = 316 px
    baseReward: 55,
    flavorText: 'Küçük ama tok kutu; pirinç köşeleri tam kavra.',
  },

  // Tier 2 — single wraps (328..440 px)
  {
    id: 'dolma_kalem',
    name: 'Dolma Kalem',
    tier: 2,
    spritePath: './assets/items/dolma_kalem.png',
    boxW: 168,
    boxH: 76,
    boxD: 34,
    wrapMode: 'single_horizontal', // 2*(168+34)+36 = 440 px
    baseReward: 105,
    flavorText: 'İmza kutusu geniştir; sicimi boyuna tam ölç.',
  },
  {
    id: 'seramik_kupa',
    name: 'Seramik Kupa',
    tier: 2,
    spritePath: './assets/items/seramik_kupa.png',
    boxW: 112,
    boxH: 108,
    boxD: 54,
    wrapMode: 'single_vertical', // 2*(108+54)+36 = 360 px
    baseReward: 85,
    flavorText: 'Derin kupa kutusunda duvar yüksekliğini hesaba kat.',
  },
  {
    id: 'el_sabunu',
    name: 'Lavanta Sabunu',
    tier: 2,
    spritePath: './assets/items/el_sabunu.png',
    boxW: 104,
    boxH: 88,
    boxD: 42,
    wrapMode: 'single_horizontal', // 2*(104+42)+36 = 328 px
    baseReward: 75,
    flavorText: 'Doğal yağlarla hazırlanmış mis kokulu sabun kutusu.',
  },
  {
    id: 'deri_cuzdan',
    name: 'Deri Cüzdan',
    tier: 2,
    spritePath: './assets/items/deri_cuzdan.png',
    boxW: 152,
    boxH: 108,
    boxD: 40,
    wrapMode: 'single_horizontal', // 2*(152+40)+36 = 420 px
    baseReward: 95,
    flavorText: 'El kesimi deri cüzdan için pürüzsüz yatay sarım.',
  },

  // Tier 3 — compact cross wraps (544..648 px)
  {
    id: 'cep_saati',
    name: 'Antika Cep Saati',
    tier: 3,
    spritePath: './assets/items/cep_saati.png',
    boxW: 92,
    boxH: 92,
    boxD: 32,
    wrapMode: 'cross', // 2*(92+32)+2*(92+32)+48 = 544 px
    baseReward: 115,
    flavorText: 'Çapraz düğümle güvenceye alınacak zarif saat kutusu.',
  },
  {
    id: 'muzik_kutusu',
    name: 'Müzik Kutusu',
    tier: 3,
    spritePath: './assets/items/muzik_kutusu.png',
    boxW: 108,
    boxH: 88,
    boxD: 44,
    wrapMode: 'cross', // 2*(108+44)+2*(88+44)+48 = 616 px
    baseReward: 135,
    flavorText: 'Kurmalı melodi kutusu iki yönden de özenle bağlanmalı.',
  },
  {
    id: 'antika_kamera',
    name: 'Film Kamera',
    tier: 3,
    spritePath: './assets/items/antika_kamera.png',
    boxW: 98,
    boxH: 72,
    boxD: 44,
    wrapMode: 'cross', // 2*(98+44)+2*(72+44)+48 = 564 px
    baseReward: 125,
    flavorText: 'Hassas merceği sarsmamak için tam merkezde çapraz düğüm.',
  },
  {
    id: 'plak',
    name: 'Klasik Plak',
    tier: 3,
    spritePath: './assets/items/plak.png',
    boxW: 136,
    boxH: 136,
    boxD: 14,
    wrapMode: 'cross', // 2*(136+14)+2*(136+14)+48 = 648 px
    baseReward: 145,
    flavorText: 'İnce ama geniş plak zarfı; fazlalık bırakma.',
  },

  // Tier 4 — luxury cross wraps (572..664 px)
  {
    id: 'mucevher_kutusu',
    name: 'Mücevher Kutusu',
    tier: 4,
    spritePath: './assets/items/mucevher_kutusu.png',
    boxW: 100,
    boxH: 82,
    boxD: 40,
    wrapMode: 'cross', // 2*(100+40)+2*(82+40)+48 = 572 px
    baseReward: 155,
    flavorText: 'Kadife kaplı mücevher kutusu kusursuz ölçü ister.',
  },
  {
    id: 'kar_kuresi',
    name: 'Kar Küresi',
    tier: 4,
    spritePath: './assets/items/kar_kuresi.png',
    boxW: 94,
    boxH: 94,
    boxD: 54,
    wrapMode: 'cross', // 2*(94+54)+2*(94+54)+48 = 640 px
    baseReward: 180,
    flavorText: 'Yüksek cam fanus kutusunda kenar derinliğine dikkat et.',
  },
  {
    id: 'luks_saat',
    name: 'Mekanik Saat',
    tier: 4,
    spritePath: './assets/items/luks_saat.png',
    boxW: 108,
    boxH: 90,
    boxD: 46,
    wrapMode: 'cross', // 2*(108+46)+2*(90+46)+48 = 628 px
    baseReward: 170,
    flavorText: 'Koleksiyonluk mekanik saat için milimetrik çapraz bağ.',
  },
  {
    id: 'parfum_sisesi',
    name: 'Kristal Parfüm',
    tier: 4,
    spritePath: './assets/items/parfum_sisesi.png',
    boxW: 98,
    boxH: 122,
    boxD: 44,
    wrapMode: 'cross', // 2*(98+44)+2*(122+44)+48 = 664 px
    baseReward: 195,
    flavorText: 'Atölyenin en prestijli siparişi; kıl payı kesim şart.',
  },
];

export const SCISSOR_SKINS: ScissorSkin[] = [
  {
    id: 'demir_klasik',
    name: 'Demir Klasik',
    cost: 0,
    description: 'Her ustanın güvendiği sade dövme çelik makas.',
    bladeColor: '#B8C0C8',
    bladeHighlight: '#E7ECF0',
    handleColor: '#5B4636',
    handleAccent: '#8C6E54',
    pivotColor: '#7A828A',
  },
  {
    id: 'altin_terzi',
    name: 'Altın Terzi',
    cost: 250,
    description: 'Pirinç kulplu, sıcak parıltılı terzi makası.',
    bladeColor: '#D6D9DE',
    bladeHighlight: '#F8FAFC',
    handleColor: '#C59633',
    handleAccent: '#F0CF7B',
    pivotColor: '#A8781C',
  },
  {
    id: 'gul_emaye',
    name: 'Gül Emaye',
    cost: 450,
    description: 'Bakır yansımalı ve gül kurusu emaye saplı zarif tasarım.',
    bladeColor: '#D9C5C1',
    bladeHighlight: '#FFF2EE',
    handleColor: '#B55B65',
    handleAccent: '#E39AA3',
    pivotColor: '#D49A7A',
  },
  {
    id: 'gece_celik',
    name: 'Gece Çeliği',
    cost: 750,
    description: 'Karartılmış keskin ağız ve lacivert mat tutuş.',
    bladeColor: '#4A5666',
    bladeHighlight: '#8DA2BA',
    handleColor: '#1E2A3A',
    handleAccent: '#48607E',
    pivotColor: '#C8D0DA',
  },
  {
    id: 'zumrut_usta',
    name: 'Zümrüt Usta',
    cost: 1200,
    description: 'Zümrüt emaye kulplu ve altın perçinli başyapıt makas.',
    bladeColor: '#CFD8D3',
    bladeHighlight: '#F2FAF6',
    handleColor: '#25614A',
    handleAccent: '#55A884',
    pivotColor: '#E0B954',
  },
];

export const STRING_SKINS: StringSkin[] = [
  {
    id: 'keten_sicim',
    name: 'Keten Sicim',
    cost: 0,
    description: 'Doğal bükümlü klasik kraft paket ipi.',
    primaryColor: '#C8A575',
    secondaryColor: '#9E7B4E',
    pattern: 'twisted',
    thickness: 5,
  },
  {
    id: 'firinci_kirmizi',
    name: 'Fırıncı Kırmızısı',
    cost: 200,
    description: 'Krem ve kırmızı şeritli nostaljik hediye sicimi.',
    primaryColor: '#C6403A',
    secondaryColor: '#F5EFE2',
    pattern: 'striped',
    thickness: 5,
  },
  {
    id: 'altin_simli',
    name: 'Altın Simli',
    cost: 500,
    description: 'Işıltılı altın tel örgülü şık butik kordonu.',
    primaryColor: '#D6AE48',
    secondaryColor: '#F6E39C',
    pattern: 'metallic',
    thickness: 5,
  },
  {
    id: 'zumrut_kadife',
    name: 'Zümrüt Kadife',
    cost: 800,
    description: 'Yumuşak dokulu derin zümrüt yeşili kurdele.',
    primaryColor: '#2C6F55',
    secondaryColor: '#1B4937',
    pattern: 'velvet',
    thickness: 7,
  },
  {
    id: 'kraliyet_lacivert',
    name: 'Kraliyet Laciverti',
    cost: 1100,
    description: 'Altın kenarlı gece laciverti imza kurdelesi.',
    primaryColor: '#233A63',
    secondaryColor: '#DFBA5B',
    pattern: 'royal',
    thickness: 7,
  },
];

export const STICKER_SKINS: StickerSkin[] = [
  {
    id: 'yok',
    name: 'Mühürsüz',
    cost: 0,
    description: 'Düğümün sade güzelliğini ön plana çıkar.',
    primaryColor: 'transparent',
    secondaryColor: 'transparent',
    shape: 'none',
    symbol: '',
  },
  {
    id: 'kirmizi_balmumu',
    name: 'Kırmızı Balmumu',
    cost: 180,
    description: 'Klasik sıcak mühür damgasıyla tamamlanan paket.',
    primaryColor: '#9E2B25',
    secondaryColor: '#D4574D',
    shape: 'wax_round',
    symbol: 'K',
  },
  {
    id: 'altin_yildiz',
    name: 'Altın Yıldız',
    cost: 320,
    description: 'Özenli paketler için parlak yıldız etiketi.',
    primaryColor: '#D4A437',
    secondaryColor: '#FCE6A0',
    shape: 'star',
    symbol: '★',
  },
  {
    id: 'el_yapimi_kraft',
    name: 'El Yapımı Etiket',
    cost: 480,
    description: 'Zanaatkar imzalı yuvarlatılmış kraft damgası.',
    primaryColor: '#B58958',
    secondaryColor: '#F3E3CA',
    shape: 'kraft_tag',
    symbol: '✦',
  },
  {
    id: 'kalp_muhur',
    name: 'Kalp Mührü',
    cost: 650,
    description: 'Özel hediyeler için sıcak gül tonlu kalp mührü.',
    primaryColor: '#BD4B63',
    secondaryColor: '#F3BAC6',
    shape: 'heart_seal',
    symbol: '♥',
  },
  {
    id: 'usta_tac',
    name: 'Usta Tacı',
    cost: 1000,
    description: 'Yalnızca en ince işi çıkaranlara yakışan taç mührü.',
    primaryColor: '#1F3147',
    secondaryColor: '#E1BD5C',
    shape: 'crown',
    symbol: '♛',
  },
];

export function getTierConfig(id: ShopTierId): ShopTierConfig {
  return SHOP_TIERS.find((tier) => tier.id === id) ?? SHOP_TIERS[0];
}

export function getScissorSkin(id: string): ScissorSkin {
  return SCISSOR_SKINS.find((skin) => skin.id === id) ?? SCISSOR_SKINS[0];
}

export function getStringSkin(id: string): StringSkin {
  return STRING_SKINS.find((skin) => skin.id === id) ?? STRING_SKINS[0];
}

export function getStickerSkin(id: string): StickerSkin {
  return STICKER_SKINS.find((skin) => skin.id === id) ?? STICKER_SKINS[0];
}

export function getItemsForTier(tier: ShopTierId): ItemConfig[] {
  return ITEMS.filter((item) => item.tier === tier);
}

export function pickNextItem(
  tier: ShopTierId,
  totalJobs: number,
  previousItemId?: string
): ItemConfig {
  if (totalJobs === 0) {
    return ITEMS[0];
  }

  const tierItems = getItemsForTier(tier);
  const pool = tierItems.length > 0 ? tierItems : ITEMS;

  if (pool.length === 1 || !previousItemId) {
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const candidates = pool.filter((item) => item.id !== previousItemId);
  const finalPool = candidates.length > 0 ? candidates : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}
