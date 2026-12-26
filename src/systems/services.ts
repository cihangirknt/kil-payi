import type {
  LeaderboardEntry,
  PlayerProfile,
  SpecialOrderLeaderboardEntry,
} from '../types/game';
import { computeOverallAccuracy } from './accuracyEngine';

export const MIN_PACKAGES_FOR_LEADERBOARD = 50;
export const AD_FREE_PRODUCT_ID = 'com.kilpayi.adfree';
export const AD_FREE_PRICE_LABEL = '49,99 ₺';

interface CapacitorAdMobPlugin {
  showRewardVideoAd?: () => Promise<{ amount?: number } | void>;
  showRewardedVideoAd?: () => Promise<{ amount?: number } | void>;
}

interface CapacitorBillingPlugin {
  purchaseProduct?: (options: { productId: string }) => Promise<{
    success?: boolean;
    active?: boolean;
  }>;
  restorePurchases?: () => Promise<{
    activeEntitlements?: string[];
    productIds?: string[];
  }>;
}

interface CapacitorGlobal {
  Plugins?: {
    AdMob?: CapacitorAdMobPlugin;
    Purchases?: CapacitorBillingPlugin;
    InAppPurchase?: CapacitorBillingPlugin;
    Billing?: CapacitorBillingPlugin;
  };
}

function getCapacitorPlugins(): CapacitorGlobal['Plugins'] | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const win = window as Window & { Capacitor?: CapacitorGlobal };
  return win.Capacitor?.Plugins;
}

export interface RewardedAdResult {
  rewarded: boolean;
  mode: 'native' | 'simulated' | 'ad_free';
  message: string;
}

export interface RewardedAdOptions {
  simulateDurationMs?: number;
  onProgress?: (progress: number) => void;
}

export const AdService = {
  hasNativeAdMob(): boolean {
    const adMob = getCapacitorPlugins()?.AdMob;
    return Boolean(adMob?.showRewardVideoAd || adMob?.showRewardedVideoAd);
  },

  shouldShowInterstitial(profile: PlayerProfile): boolean {
    return !profile.adFreeOwned;
  },

  async showRewardedAd(
    profile: PlayerProfile,
    options: RewardedAdOptions = {}
  ): Promise<RewardedAdResult> {
    if (profile.adFreeOwned) {
      options.onProgress?.(1);
      return {
        rewarded: true,
        mode: 'ad_free',
        message: 'Reklamsız paket aktif — ödül anında verildi!',
      };
    }

    const adMob = getCapacitorPlugins()?.AdMob;
    if (adMob?.showRewardVideoAd || adMob?.showRewardedVideoAd) {
      try {
        if (adMob.showRewardVideoAd) {
          await adMob.showRewardVideoAd();
        } else if (adMob.showRewardedVideoAd) {
          await adMob.showRewardedVideoAd();
        }
        options.onProgress?.(1);
        return {
          rewarded: true,
          mode: 'native',
          message: 'Ödüllü reklam tamamlandı.',
        };
      } catch {
        // Fall back to simulated browser flow if native bridge fails.
      }
    }

    const durationMs = Math.max(0, options.simulateDurationMs ?? 3000);
    if (durationMs === 0) {
      options.onProgress?.(1);
      return {
        rewarded: true,
        mode: 'simulated',
        message: 'Ödüllü reklam tamamlandı (test modu).',
      };
    }

    const startedAt = Date.now();
    await new Promise<void>((resolve) => {
      const interval = setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const progress = Math.min(1, elapsed / durationMs);
        options.onProgress?.(progress);
        if (progress >= 1) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
    });

    return {
      rewarded: true,
      mode: 'simulated',
      message: 'Ödüllü reklam tamamlandı (test modu).',
    };
  },
};

export interface BillingResult {
  success: boolean;
  adFreeOwned: boolean;
  mode: 'native' | 'sandbox';
  productId: string;
  message: string;
}

function getBillingPlugin(): CapacitorBillingPlugin | undefined {
  const plugins = getCapacitorPlugins();
  return plugins?.Purchases ?? plugins?.InAppPurchase ?? plugins?.Billing;
}

export const BillingService = {
  hasNativeBilling(): boolean {
    return Boolean(getBillingPlugin()?.purchaseProduct);
  },

  async purchaseAdFree(): Promise<BillingResult> {
    const plugin = getBillingPlugin();
    if (plugin?.purchaseProduct) {
      try {
        const response = await plugin.purchaseProduct({
          productId: AD_FREE_PRODUCT_ID,
        });
        const purchased = Boolean(response.success ?? response.active);
        return {
          success: purchased,
          adFreeOwned: purchased,
          mode: 'native',
          productId: AD_FREE_PRODUCT_ID,
          message: purchased
            ? 'Reklamsız paket başarıyla etkinleştirildi!'
            : 'Satın alma iptal edildi veya tamamlanamadı.',
        };
      } catch {
        return {
          success: false,
          adFreeOwned: false,
          mode: 'native',
          productId: AD_FREE_PRODUCT_ID,
          message: 'Mağaza bağlantısı sırasında bir hata oluştu.',
        };
      }
    }

    return {
      success: true,
      adFreeOwned: true,
      mode: 'sandbox',
      productId: AD_FREE_PRODUCT_ID,
      message: 'Reklamsız paket test modunda etkinleştirildi.',
    };
  },

  async restorePurchases(currentlyOwned = false): Promise<BillingResult> {
    const plugin = getBillingPlugin();
    if (plugin?.restorePurchases) {
      try {
        const response = await plugin.restorePurchases();
        const ownedList = [
          ...(response.activeEntitlements ?? []),
          ...(response.productIds ?? []),
        ];
        const found = ownedList.includes(AD_FREE_PRODUCT_ID);
        return {
          success: found,
          adFreeOwned: found,
          mode: 'native',
          productId: AD_FREE_PRODUCT_ID,
          message: found
            ? 'Satın alımın başarıyla geri yüklendi.'
            : 'Geri yüklenecek bir satın alım bulunamadı.',
        };
      } catch {
        return {
          success: false,
          adFreeOwned: currentlyOwned,
          mode: 'native',
          productId: AD_FREE_PRODUCT_ID,
          message: 'Satın alımlar kontrol edilirken bir hata oluştu.',
        };
      }
    }

    return {
      success: currentlyOwned,
      adFreeOwned: currentlyOwned,
      mode: 'sandbox',
      productId: AD_FREE_PRODUCT_ID,
      message: currentlyOwned
        ? 'Reklamsız paketin zaten etkin.'
        : 'Geri yüklenecek test satın alımı bulunamadı.',
    };
  },
};

export const SEEDED_LEADERBOARD: ReadonlyArray<LeaderboardEntry> = [
  { id: 'lb-01', username: 'UstaKemal', overallAccuracy: 98.1, completedPackages: 420, shopTier: 4, isPlayer: false },
  { id: 'lb-02', username: 'ZeynepAtölye', overallAccuracy: 97.4, completedPackages: 368, shopTier: 4, isPlayer: false },
  { id: 'lb-03', username: 'MakasSelin', overallAccuracy: 96.6, completedPackages: 312, shopTier: 4, isPlayer: false },
  { id: 'lb-04', username: 'KetenUstası', overallAccuracy: 95.8, completedPackages: 295, shopTier: 4, isPlayer: false },
  { id: 'lb-05', username: 'MertKutu', overallAccuracy: 95.1, completedPackages: 274, shopTier: 4, isPlayer: false },
  { id: 'lb-06', username: 'DefneButik', overallAccuracy: 94.3, completedPackages: 248, shopTier: 3, isPlayer: false },
  { id: 'lb-07', username: 'ClaraStudio', overallAccuracy: 93.7, completedPackages: 230, shopTier: 4, isPlayer: false },
  { id: 'lb-08', username: 'EmreSicim', overallAccuracy: 92.8, completedPackages: 215, shopTier: 3, isPlayer: false },
  { id: 'lb-09', username: 'LaleHediye', overallAccuracy: 91.9, completedPackages: 198, shopTier: 3, isPlayer: false },
  { id: 'lb-10', username: 'HakanCeviz', overallAccuracy: 90.6, completedPackages: 184, shopTier: 3, isPlayer: false },
  { id: 'lb-11', username: 'NoraWraps', overallAccuracy: 89.8, completedPackages: 172, shopTier: 3, isPlayer: false },
  { id: 'lb-12', username: 'BurakKraft', overallAccuracy: 88.9, completedPackages: 165, shopTier: 3, isPlayer: false },
  { id: 'lb-13', username: 'ElifDüğüm', overallAccuracy: 87.7, completedPackages: 151, shopTier: 2, isPlayer: false },
  { id: 'lb-14', username: 'OzanZanaat', overallAccuracy: 86.5, completedPackages: 140, shopTier: 2, isPlayer: false },
  { id: 'lb-15', username: 'KenjiRibbon', overallAccuracy: 85.4, completedPackages: 129, shopTier: 2, isPlayer: false },
  { id: 'lb-16', username: 'AslıTezgah', overallAccuracy: 84.1, completedPackages: 118, shopTier: 2, isPlayer: false },
  { id: 'lb-17', username: 'KeremPaket', overallAccuracy: 82.9, completedPackages: 106, shopTier: 2, isPlayer: false },
  { id: 'lb-18', username: 'PınarMühür', overallAccuracy: 81.6, completedPackages: 95, shopTier: 2, isPlayer: false },
  { id: 'lb-19', username: 'LucaPaper', overallAccuracy: 80.2, completedPackages: 88, shopTier: 2, isPlayer: false },
  { id: 'lb-20', username: 'SedaAtölye', overallAccuracy: 78.9, completedPackages: 79, shopTier: 2, isPlayer: false },
  { id: 'lb-21', username: 'TarıkKağıt', overallAccuracy: 77.6, completedPackages: 72, shopTier: 1, isPlayer: false },
  { id: 'lb-22', username: 'DenizKeten', overallAccuracy: 76.4, completedPackages: 66, shopTier: 1, isPlayer: false },
  { id: 'lb-23', username: 'ArdaÇırak', overallAccuracy: 75.3, completedPackages: 60, shopTier: 1, isPlayer: false },
  { id: 'lb-24', username: 'BuseHediye', overallAccuracy: 74.2, completedPackages: 55, shopTier: 1, isPlayer: false },
];

function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.overallAccuracy !== a.overallAccuracy) {
      return b.overallAccuracy - a.overallAccuracy;
    }
    if (b.completedPackages !== a.completedPackages) {
      return b.completedPackages - a.completedPackages;
    }
    return a.username.localeCompare(b.username, 'tr-TR');
  });
}

function createPlayerEntry(profile: PlayerProfile): LeaderboardEntry {
  return {
    id: 'player-self',
    username: profile.username.trim() || 'Sen',
    overallAccuracy:
      computeOverallAccuracy(profile.totalAccuracySum, profile.totalJobs) ?? 0,
    completedPackages: profile.successfulPackages,
    shopTier: profile.shopTier,
    isPlayer: true,
  };
}

export const SEEDED_SPECIAL_TOP5: ReadonlyArray<SpecialOrderLeaderboardEntry> = [
  { id: 'sp-01', username: 'UstaKemal', avgAccuracy: 98.6, specialCompleted: 46, isPlayer: false },
  { id: 'sp-02', username: 'MakasSelin', avgAccuracy: 97.5, specialCompleted: 39, isPlayer: false },
  { id: 'sp-03', username: 'ZeynepAtölye', avgAccuracy: 96.4, specialCompleted: 34, isPlayer: false },
  { id: 'sp-04', username: 'ClaraStudio', avgAccuracy: 95.3, specialCompleted: 27, isPlayer: false },
  { id: 'sp-05', username: 'KetenUstası', avgAccuracy: 94.4, specialCompleted: 22, isPlayer: false },
];

export const LeaderboardService = {
  isUnlocked(profile: PlayerProfile): boolean {
    return (
      profile.successfulPackages >= MIN_PACKAGES_FOR_LEADERBOARD &&
      profile.totalJobs > 0
    );
  },

  buildLeaderboard(profile: PlayerProfile): LeaderboardEntry[] {
    const base = SEEDED_LEADERBOARD.map((entry) => ({ ...entry }));
    if (this.isUnlocked(profile)) {
      base.push(createPlayerEntry(profile));
    }
    return sortLeaderboard(base);
  },

  getPlayerProjectedRank(profile: PlayerProfile): number | null {
    if (profile.totalJobs <= 0) {
      return null;
    }
    const entries = sortLeaderboard([
      ...SEEDED_LEADERBOARD.map((entry) => ({ ...entry })),
      createPlayerEntry(profile),
    ]);
    const index = entries.findIndex((entry) => entry.isPlayer);
    return index >= 0 ? index + 1 : null;
  },

  buildSpecialTop5(profile: PlayerProfile): {
    top5: SpecialOrderLeaderboardEntry[];
    playerEntry: SpecialOrderLeaderboardEntry | null;
  } {
    const base: SpecialOrderLeaderboardEntry[] = SEEDED_SPECIAL_TOP5.map((e) => ({ ...e }));
    let playerEntry: SpecialOrderLeaderboardEntry | null = null;

    if (profile.specialTotalJobs > 0) {
      const avg = computeOverallAccuracy(
        profile.specialAccuracySum,
        profile.specialTotalJobs
      ) ?? 0;
      playerEntry = {
        id: 'sp-player',
        username: profile.username.trim() || 'Sen',
        avgAccuracy: avg,
        specialCompleted: profile.specialSuccessfulPackages,
        isPlayer: true,
      };
      base.push(playerEntry);
    }

    base.sort((a, b) => {
      if (b.avgAccuracy !== a.avgAccuracy) return b.avgAccuracy - a.avgAccuracy;
      if (b.specialCompleted !== a.specialCompleted) {
        return b.specialCompleted - a.specialCompleted;
      }
      return a.username.localeCompare(b.username, 'tr-TR');
    });

    return {
      top5: base.slice(0, 5),
      playerEntry,
    };
  },
};
