import type { ChalkStageId, ChalkStageInfo, ShopTierId } from '../types/game';

export const VALID_CHALK_STAGES: ReadonlySet<ChalkStageId> = new Set<ChalkStageId>([
  'apprentice',
  'tier1_zone',
  'tier2_half',
  'tier3_flash_half',
  'tier4_master',
]);

export const CHALK_STAGES: Record<ChalkStageId, ChalkStageInfo> = {
  apprentice: {
    id: 'apprentice',
    badge: 'Çıraklık Eğitimi • İlk 3 Sipariş',
    shortLabel: 'Eğitim İzi',
    title: 'Hoş Geldin! Tebeşir İziyle Alış',
    message:
      'İlk 3 siparişte tebeşir izi hedef uzunluğu net gösterir. İP ÇEK butonuna bastığın anda iz silinir — kutunun boyutunu gözünle eşleştirmeye alış!',
    hintText: 'Tebeşir izine odaklan • Basılı tut',
    mode: 'full',
    holdMs: null,
    fadeMs: 260,
    showToleranceBrackets: true,
  },
  tier1_zone: {
    id: 'tier1_zone',
    badge: 'Yeni Aşama • Bulanık Bölge',
    shortLabel: 'Bulanık Bölge',
    title: 'Çıraklık Bitti: Artık Bulanık Tebeşir Bölgesi!',
    message:
      'Artık tam kesim çizgisi gizlendi! Rayda yalnızca 0.9 sn boyunca geniş ve bulanık bir tebeşir bölgesi görünecek. Tam merkezini kutuya bakarak gözünle bulmalısın!',
    hintText: 'Bulanık tebeşir bölgesinin merkezini kestir',
    mode: 'blur_zone',
    holdMs: 900,
    fadeMs: 360,
    showToleranceBrackets: false,
  },
  tier2_half: {
    id: 'tier2_half',
    badge: 'Yeni Kural • Yarım Çevre (×2)',
    shortLabel: 'Yarım İz ×2',
    title: 'Zanaatkar Seviyesi: Yarım Çevre İzi (×2)!',
    message:
      'Artık tebeşir gereken ipin yalnızca TAM YARISINI (0.85 sn) gösterecek. Gözünle iki katını hesaplayıp makara ivmelenirken tam zamanında bırak!',
    hintText: 'Yarım iz (×2) • İki katını gözünle hesapla',
    mode: 'half',
    holdMs: 850,
    fadeMs: 340,
    showToleranceBrackets: false,
  },
  tier3_flash_half: {
    id: 'tier3_flash_half',
    badge: 'Yeni Kural • Hızlı Yarım İz (×2)',
    shortLabel: 'Hızlı ×2',
    title: 'Butik Hassasiyeti: Hızlı Yarım Çevre İzi!',
    message:
      'Yarım çevre izi artık yalnızca 0.45 sn parlayıp silinecek ve makara daha hızlı ivmelenecek. Çift sarım kutularında gözünü keskin tut!',
    hintText: 'Hızlı yarım iz (×2) • Makara hızlanıyor',
    mode: 'half',
    holdMs: 450,
    fadeMs: 280,
    showToleranceBrackets: false,
  },
  tier4_master: {
    id: 'tier4_master',
    badge: 'Usta Modu • İzsiz',
    shortLabel: 'Usta • İzsiz',
    title: 'Lüks Stüdyo: Tebeşir İzi Artık Tamamen Kalktı!',
    message:
      'Artık gerçek bir ustasın! Rayda hiç tebeşir izi çıkmayacak. Yalnızca kutuya bakarak saf göz kararıyla (%91+ doğruluk) kesmelisin!',
    hintText: 'Usta Modu • Tebeşir izi yok, saf göz kararı',
    mode: 'none',
    holdMs: 0,
    fadeMs: 0,
    showToleranceBrackets: false,
  },
};

export function resolveChalkStage(
  shopTier: ShopTierId,
  totalJobs: number
): ChalkStageInfo {
  if (shopTier === 1) {
    return totalJobs < 3 ? CHALK_STAGES.apprentice : CHALK_STAGES.tier1_zone;
  }
  if (shopTier === 2) {
    return CHALK_STAGES.tier2_half;
  }
  if (shopTier === 3) {
    return CHALK_STAGES.tier3_flash_half;
  }
  return CHALK_STAGES.tier4_master;
}
