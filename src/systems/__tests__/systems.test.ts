import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ITEMS,
  SCISSOR_SKINS,
  SHOP_TIERS,
  STICKER_SKINS,
  STRING_SKINS,
  getItemsForTier,
  getScissorSkin,
  getStickerSkin,
  getStringSkin,
  getTierConfig,
  pickNextItem,
} from '../../data/catalog';
import {
  calculateRequiredStringPx,
  computeOverallAccuracy,
  evaluateWrap,
} from '../accuracyEngine';
import { resolveChalkStage } from '../chalkRules';
import {
  LIFE_COIN_COST,
  MAX_LIVES,
  REGEN_INTERVAL_MS,
  consumeLife,
  formatCountdown,
  grantOneLife,
  syncLives,
} from '../livesManager';
import { validateUsername } from '../profanityFilter';
import {
  AD_FREE_PRICE_LABEL,
  AD_FREE_PRODUCT_ID,
  AdService,
  BillingService,
  LeaderboardService,
  MIN_PACKAGES_FOR_LEADERBOARD,
  SEEDED_LEADERBOARD,
} from '../services';
import {
  formatLongCountdown,
  getSpecialOrderStatus,
  pickSpecialOrderItem,
} from '../specialOrder';
import {
  SAVE_KEY,
  applyWrapResult,
  createDefaultProfile,
  loadProfile,
  purchaseOrEquipScissor,
  purchaseOrEquipSticker,
  purchaseOrEquipString,
  purchaseOrEquipTier,
  resetProfile,
  saveProfile,
} from '../storeState';

describe('catalog', () => {
  it('defines 4 ordered shop tiers with expected thresholds and assets', () => {
    expect(SHOP_TIERS).toHaveLength(4);
    expect(SHOP_TIERS.map((t) => t.id)).toEqual([1, 2, 3, 4]);
    expect(SHOP_TIERS.map((t) => t.minAccuracy)).toEqual([70, 78, 85, 91]);
    expect(SHOP_TIERS.map((t) => t.upgradeCost)).toEqual([0, 650, 2200, 5500]);
    expect(SHOP_TIERS[0].boxTheme).toBe('kraft');
    expect(SHOP_TIERS[3].boxTheme).toBe('luxury_velvet');
    expect(getTierConfig(2).name).toBe('Zanaatkar Kutu Dükkanı');
  });

  it('defines 16 items (4 per tier) with kalem as item #0', () => {
    expect(ITEMS).toHaveLength(16);
    expect(ITEMS[0].id).toBe('kalem');
    expect(ITEMS[0].name).toBe('Kurşun Kalem');
    expect(ITEMS[0].tier).toBe(1);

    for (const tier of [1, 2, 3, 4] as const) {
      expect(getItemsForTier(tier)).toHaveLength(4);
    }

    for (const item of ITEMS) {
      expect(item.spritePath).toBe(`./assets/items/${item.id}.png`);
    }
  });

  it('keeps every item perimeter strictly inside 210..690 px and matches tier bands', () => {
    for (const item of ITEMS) {
      const expected =
        item.wrapMode === 'single_vertical'
          ? 2 * (item.boxH + item.boxD) + 36
          : item.wrapMode === 'single_horizontal'
            ? 2 * (item.boxW + item.boxD) + 36
            : 2 * (item.boxW + item.boxD) + 2 * (item.boxH + item.boxD) + 48;

      const requiredPx = calculateRequiredStringPx(item);
      expect(requiredPx).toBe(expected);
      expect(requiredPx).toBeGreaterThanOrEqual(210);
      expect(requiredPx).toBeLessThanOrEqual(690);
    }

    for (const item of getItemsForTier(1)) {
      const req = calculateRequiredStringPx(item);
      expect(item.wrapMode).not.toBe('cross');
      expect(req).toBeGreaterThanOrEqual(220);
      expect(req).toBeLessThanOrEqual(360);
    }

    for (const item of getItemsForTier(2)) {
      const req = calculateRequiredStringPx(item);
      expect(item.wrapMode).not.toBe('cross');
      expect(req).toBeGreaterThanOrEqual(320);
      expect(req).toBeLessThanOrEqual(460);
    }

    const tier3Cross = getItemsForTier(3).filter((i) => i.wrapMode === 'cross');
    const tier4Cross = getItemsForTier(4).filter((i) => i.wrapMode === 'cross');
    expect(tier3Cross.length).toBeGreaterThan(0);
    expect(tier4Cross.length).toBeGreaterThan(0);
    for (const item of [...tier3Cross, ...tier4Cross]) {
      const req = calculateRequiredStringPx(item);
      expect(req).toBeGreaterThanOrEqual(500);
      expect(req).toBeLessThanOrEqual(680);
    }
  });

  it('defines expected skin catalogs and fallback getters', () => {
    expect(SCISSOR_SKINS).toHaveLength(5);
    expect(STRING_SKINS).toHaveLength(5);
    expect(STICKER_SKINS).toHaveLength(6);

    expect(SCISSOR_SKINS[0]).toMatchObject({ id: 'demir_klasik', cost: 0 });
    expect(STRING_SKINS[0]).toMatchObject({ id: 'keten_sicim', cost: 0 });
    expect(STICKER_SKINS[0]).toMatchObject({ id: 'yok', cost: 0 });

    expect(getScissorSkin('nonexistent').id).toBe('demir_klasik');
    expect(getStringSkin('nonexistent').id).toBe('keten_sicim');
    expect(getStickerSkin('nonexistent').id).toBe('yok');
  });

  it('guarantees kalem on first job and avoids immediate repeat when possible', () => {
    expect(pickNextItem(1, 0).id).toBe('kalem');
    expect(pickNextItem(4, 0, 'parfum_sisesi').id).toBe('kalem');

    for (let i = 0; i < 20; i += 1) {
      const next = pickNextItem(2, 5, 'seramik_kupa');
      expect(next.tier).toBe(2);
      expect(next.id).not.toBe('seramik_kupa');
    }
  });
});

describe('accuracyEngine', () => {
  const tier1 = getTierConfig(1);
  const tier4 = getTierConfig(4);
  const kalem = ITEMS[0]; // requiredPx = 224
  const parfum = ITEMS.find((item) => item.id === 'parfum_sisesi')!;

  it('rewards exact cut (and ~2px snap) with 100% MÜKEMMEL! and +40% bonus', () => {
    const req = calculateRequiredStringPx(kalem);
    const exact = evaluateWrap(kalem, tier1, req);
    expect(exact.requiredPx).toBe(req);
    expect(exact.accuracy).toBe(100);
    expect(exact.passed).toBe(true);
    expect(exact.isPerfect).toBe(true);
    expect(exact.isKilPayi).toBe(false);
    expect(exact.isOverCut).toBe(false);
    expect(exact.isUnderCut).toBe(false);
    expect(exact.lifeLost).toBe(false);
    expect(exact.gradeLabel).toBe('MÜKEMMEL!');
    expect(exact.excessPenaltyCoins).toBe(0);
    expect(exact.earnedCoins).toBe(Math.round(exact.maxPossibleReward * 1.4));

    const snap = evaluateWrap(kalem, tier1, req + 2);
    expect(snap.accuracy).toBe(100);
    expect(snap.isPerfect).toBe(true);
    expect(snap.gradeLabel).toBe('MÜKEMMEL!');
  });

  it('rewards 95%..99.9% cuts with KIL PAYI! and +25% bonus', () => {
    const req = calculateRequiredStringPx(kalem); // 224 px
    const nearCut = evaluateWrap(kalem, tier1, req - 9); // ~96.0%
    expect(nearCut.accuracy).toBeGreaterThanOrEqual(95);
    expect(nearCut.accuracy).toBeLessThan(100);
    expect(nearCut.isPerfect).toBe(false);
    expect(nearCut.isKilPayi).toBe(true);
    expect(nearCut.gradeLabel).toBe('KIL PAYI!');
  });

  it('resolves escalating chalk stages across jobs and tiers', () => {
    expect(resolveChalkStage(1, 0)).toMatchObject({ id: 'apprentice', mode: 'full', holdMs: null });
    expect(resolveChalkStage(1, 2)).toMatchObject({ id: 'apprentice', mode: 'full' });
    expect(resolveChalkStage(1, 3)).toMatchObject({ id: 'tier1_zone', mode: 'blur_zone', holdMs: 900 });
    expect(resolveChalkStage(2, 10)).toMatchObject({ id: 'tier2_half', mode: 'half', holdMs: 850 });
    expect(resolveChalkStage(3, 25)).toMatchObject({ id: 'tier3_flash_half', mode: 'half', holdMs: 450 });
    expect(resolveChalkStage(4, 40)).toMatchObject({ id: 'tier4_master', mode: 'none', holdMs: 0 });
  });

  it('applies anti-cheat waste penalty for over-cut vs symmetric under-cut', () => {
    const req = calculateRequiredStringPx(kalem);
    const delta = Math.round(req * 0.12); // ~88% accuracy in tier 1

    const underCut = evaluateWrap(kalem, tier1, req - delta);
    const overCut = evaluateWrap(kalem, tier1, req + delta);

    expect(underCut.passed).toBe(true);
    expect(overCut.passed).toBe(true);
    expect(overCut.accuracy).toBe(underCut.accuracy);
    expect(overCut.isOverCut).toBe(true);
    expect(underCut.isUnderCut).toBe(true);
    expect(overCut.excessPenaltyCoins).toBeGreaterThan(0);
    expect(underCut.excessPenaltyCoins).toBe(0);
    expect(overCut.earnedCoins).toBeLessThan(underCut.earnedCoins);
  });

  it('invalidates wraps below tier minAccuracy and scales difficulty across tiers', () => {
    const req = calculateRequiredStringPx(parfum);
    const cut85 = Math.round(req * 0.85); // ~85% accuracy

    const inTier1 = evaluateWrap(parfum, tier1, cut85);
    const inTier4 = evaluateWrap(parfum, tier4, cut85);

    expect(inTier1.passed).toBe(true);
    expect(inTier1.lifeLost).toBe(false);
    expect(inTier1.earnedCoins).toBeGreaterThan(0);

    expect(inTier4.passed).toBe(false);
    expect(inTier4.lifeLost).toBe(true);
    expect(inTier4.earnedCoins).toBe(0);
    expect(inTier4.gradeLabel).toBe('GEÇERSİZ');
  });

  it('records full penalty coins when failing due to massive over-cut', () => {
    const req = calculateRequiredStringPx(kalem);
    const failOver = evaluateWrap(kalem, tier1, req * 1.8);

    expect(failOver.passed).toBe(false);
    expect(failOver.lifeLost).toBe(true);
    expect(failOver.excessPenaltyCoins).toBe(failOver.maxPossibleReward);
    expect(failOver.earnedCoins).toBe(0);
  });

  it('computes overall accuracy safely', () => {
    expect(computeOverallAccuracy(0, 0)).toBeNull();
    expect(computeOverallAccuracy(285.5, 3)).toBe(95.2);
    expect(computeOverallAccuracy(1200, 1)).toBe(100);
  });
});

describe('livesManager', () => {
  it('exposes configured constants', () => {
    expect(MAX_LIVES).toBe(5);
    expect(REGEN_INTERVAL_MS).toBe(20 * 60 * 1000);
    expect(LIFE_COIN_COST).toBe(120);
  });

  it('strictly caps lives at MAX_LIVES on sync and grant', () => {
    const now = 1_000_000;
    const synced = syncLives(9, now - 10 * REGEN_INTERVAL_MS, now);
    expect(synced.lives).toBe(MAX_LIVES);
    expect(synced.lastLifeRegenAt).toBeNull();
    expect(synced.msUntilNextLife).toBe(0);
    expect(synced.gained).toBe(0);

    const granted = grantOneLife(MAX_LIVES, null, now);
    expect(granted).toEqual({
      lives: MAX_LIVES,
      lastLifeRegenAt: null,
      granted: false,
    });
  });

  it('regenerates one life every 20 minutes and preserves partial elapsed progress', () => {
    const start = 10_000_000;
    const after45Min = start + 45 * 60 * 1000;

    const synced = syncLives(1, start, after45Min);
    expect(synced.lives).toBe(3);
    expect(synced.gained).toBe(2);
    expect(synced.lastLifeRegenAt).toBe(start + 2 * REGEN_INTERVAL_MS);
    expect(synced.msUntilNextLife).toBe(15 * 60 * 1000);

    const afterLongTime = syncLives(2, start, start + 10 * REGEN_INTERVAL_MS);
    expect(afterLongTime.lives).toBe(MAX_LIVES);
    expect(afterLongTime.gained).toBe(3);
    expect(afterLongTime.lastLifeRegenAt).toBeNull();
  });

  it('starts timer when consuming from full lives and clears timer when granting to full', () => {
    const now = 500_000;
    const consumed = consumeLife(5, null, now);
    expect(consumed).toEqual({ lives: 4, lastLifeRegenAt: now });

    const consumedAgain = consumeLife(consumed.lives, consumed.lastLifeRegenAt, now + 60_000);
    expect(consumedAgain).toEqual({ lives: 3, lastLifeRegenAt: now });

    const toFull = grantOneLife(4, now, now + 5_000);
    expect(toFull).toEqual({ lives: 5, lastLifeRegenAt: null, granted: true });
  });

  it('grants one life from 0 -> 1 preserving active regen timer and 4 -> 5 clearing timer', () => {
    const start = 1_000_000;
    const now = start + 3 * 60 * 1000;

    const fromZero = grantOneLife(0, start, now);
    expect(fromZero).toEqual({ lives: 1, lastLifeRegenAt: start, granted: true });
    const syncedFromOne = syncLives(fromZero.lives, fromZero.lastLifeRegenAt, now);
    expect(syncedFromOne.lives).toBe(1);
    expect(syncedFromOne.msUntilNextLife).toBe(17 * 60 * 1000);

    const fromFour = grantOneLife(4, start, now);
    expect(fromFour).toEqual({ lives: 5, lastLifeRegenAt: null, granted: true });
    const syncedFromFive = syncLives(fromFour.lives, fromFour.lastLifeRegenAt, now);
    expect(syncedFromFive.lives).toBe(5);
    expect(syncedFromFive.msUntilNextLife).toBe(0);
  });

  it('formats countdown as MM:SS', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(5000)).toBe('00:05');
    expect(formatCountdown(125_000)).toBe('02:05');
    expect(formatCountdown(20 * 60 * 1000)).toBe('20:00');
  });
});

describe('profanityFilter', () => {
  it('blocks Turkish and English profanity including evasions and leetspeak', () => {
    const blocked = [
      'a.m.k',
      's1k',
      'o.c',
      'o ç',
      'p1c',
      'oruspu',
      'yarrak',
      'gotveren',
      'aaammmkkk',
      'siiiik',
      'f*ck',
      'sh1t',
      'b1tch',
      'asshole',
      'amk_usta',
      's1k1',
    ];

    for (const candidate of blocked) {
      const result = validateUsername(candidate);
      expect(result.valid, `Expected "${candidate}" to be blocked`).toBe(false);
    }
  });

  it('blocks impersonation, URLs, invalid length, and pure digits/symbols', () => {
    const blocked = [
      'ab',
      'CokUzunKullaniciAdi123',
      '12345',
      '_____',
      'admin',
      'adm1n',
      'moderator',
      'yetkili',
      'sistem',
      'kilpayi',
      'Kıl Payı',
      'yonetici',
      'destek',
      'example.com',
      'https://test.tr',
      'www.oyun.net',
    ];

    for (const candidate of blocked) {
      const result = validateUsername(candidate);
      expect(result.valid, `Expected "${candidate}" to be blocked`).toBe(false);
    }
  });

  it('allows benign Turkish words with zero false positives', () => {
    const allowed = [
      'kalem',
      'kasa',
      'sıkı',
      'asık',
      'klasik',
      'şaka',
      'amca',
      'emek',
      'makas',
      'paket',
      'usta',
      'atölye',
      'sicim',
      'kupa',
      'saat',
      'masa',
      'kutu',
      'Usta_Kalem',
      'Sıkı Kutu',
      'Klasik Atölye',
      'eksikparça',
    ];

    for (const candidate of allowed) {
      const result = validateUsername(candidate);
      expect(result.valid, `Expected "${candidate}" to be allowed`).toBe(true);
    }
  });
});

describe('storeState', () => {
  const store = new Map<string, string>();
  const mockLocalStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', mockLocalStorage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates default profile and persists round-trip cleanly', () => {
    const now = Date.UTC(2026, 11, 26, 10, 0, 0);
    const initial = createDefaultProfile(now);
    expect(initial.coins).toBe(120);
    expect(initial.shopTier).toBe(1);
    expect(initial.lives).toBe(5);
    expect(initial.equippedScissor).toBe('demir_klasik');
    expect(initial.equippedString).toBe('keten_sicim');
    expect(initial.equippedSticker).toBe('yok');

    const modified = { ...initial, username: 'Zeynep', coins: 420, lives: 3, lastLifeRegenAt: now };
    saveProfile(modified);
    expect(store.has(SAVE_KEY)).toBe(true);

    // Loading 25 minutes later should regenerate 1 life automatically.
    const loaded = loadProfile(now + 25 * 60 * 1000);
    expect(loaded.username).toBe('Zeynep');
    expect(loaded.coins).toBe(420);
    expect(loaded.lives).toBe(4);

    const reset = resetProfile(now);
    expect(reset.coins).toBe(120);
    expect(reset.username).toBe('');
  });

  it('applies pass and fail wrap evaluations accurately', () => {
    const now = 1_000_000;
    const profile = createDefaultProfile(now);
    const tier1 = getTierConfig(1);
    const kalem = ITEMS[0];
    const req = calculateRequiredStringPx(kalem);

    const passEval = evaluateWrap(kalem, tier1, req);
    const afterPass = applyWrapResult(profile, passEval, now);
    expect(afterPass.coins).toBe(profile.coins + passEval.earnedCoins);
    expect(afterPass.totalJobs).toBe(1);
    expect(afterPass.successfulPackages).toBe(1);
    expect(afterPass.currentStreak).toBe(1);
    expect(afterPass.lives).toBe(5);

    const failEval = evaluateWrap(kalem, tier1, req * 0.4);
    const afterFail = applyWrapResult(afterPass, failEval, now + 1000);
    expect(afterFail.totalJobs).toBe(2);
    expect(afterFail.successfulPackages).toBe(1);
    expect(afterFail.currentStreak).toBe(0);
    expect(afterFail.lives).toBe(4);
    expect(afterFail.lastLifeRegenAt).toBe(now + 1000);
  });

  it('handles purchasing and equipping tiers and cosmetic skins', () => {
    const poor = createDefaultProfile(0);
    expect(purchaseOrEquipTier(poor, 2).status).toBe('insufficient_coins');
    expect(purchaseOrEquipTier(poor, 3).status).toBe('locked');

    const rich = { ...poor, coins: 2000 };
    const tierRes = purchaseOrEquipTier(rich, 2);
    expect(tierRes.ok).toBe(true);
    expect(tierRes.status).toBe('purchased');
    expect(tierRes.profile.shopTier).toBe(2);
    expect(tierRes.profile.coins).toBe(1350);

    const sciRes = purchaseOrEquipScissor(tierRes.profile, 'altin_terzi');
    expect(sciRes.status).toBe('purchased');
    expect(sciRes.profile.equippedScissor).toBe('altin_terzi');
    expect(purchaseOrEquipScissor(sciRes.profile, 'demir_klasik').status).toBe('equipped');

    const strRes = purchaseOrEquipString(sciRes.profile, 'firinci_kirmizi');
    expect(strRes.status).toBe('purchased');
    expect(strRes.profile.equippedString).toBe('firinci_kirmizi');

    const stkRes = purchaseOrEquipSticker(strRes.profile, 'kirmizi_balmumu');
    expect(stkRes.status).toBe('purchased');
    expect(stkRes.profile.equippedSticker).toBe('kirmizi_balmumu');
  });
});

describe('services', () => {
  it('seeds 24 leaderboard entries spanning 74.2..98.1 and 55..420 packages', () => {
    expect(SEEDED_LEADERBOARD).toHaveLength(24);
    const accuracies = SEEDED_LEADERBOARD.map((e) => e.overallAccuracy);
    const counts = SEEDED_LEADERBOARD.map((e) => e.completedPackages);

    expect(Math.min(...accuracies)).toBe(74.2);
    expect(Math.max(...accuracies)).toBe(98.1);
    expect(Math.min(...counts)).toBe(55);
    expect(Math.max(...counts)).toBe(420);
  });

  it('locks player out of leaderboard until 50 successful packages and totalJobs > 0', () => {
    const almost = {
      ...createDefaultProfile(0),
      username: 'YeniUsta',
      totalJobs: 49,
      successfulPackages: 49,
      totalAccuracySum: 49 * 96,
    };

    expect(MIN_PACKAGES_FOR_LEADERBOARD).toBe(50);
    expect(LeaderboardService.isUnlocked(almost)).toBe(false);
    expect(LeaderboardService.buildLeaderboard(almost).some((e) => e.isPlayer)).toBe(false);
    expect(LeaderboardService.getPlayerProjectedRank(almost)).toBe(4);
    expect(LeaderboardService.getPlayerProjectedRank(createDefaultProfile(0))).toBeNull();

    const unlocked = {
      ...almost,
      totalJobs: 50,
      successfulPackages: 50,
      totalAccuracySum: 50 * 96,
    };
    expect(LeaderboardService.isUnlocked(unlocked)).toBe(true);
    const board = LeaderboardService.buildLeaderboard(unlocked);
    expect(board).toHaveLength(25);
    const playerEntry = board.find((e) => e.isPlayer);
    expect(playerEntry).toBeDefined();
    expect(playerEntry?.overallAccuracy).toBe(96);
    expect(board.indexOf(playerEntry!) + 1).toBe(4);
  });

  it('provides AdService and BillingService sandbox/ad-free flows', async () => {
    expect(AD_FREE_PRODUCT_ID).toBe('com.kilpayi.adfree');
    expect(AD_FREE_PRICE_LABEL).toBe('49,99 ₺');

    const standard = createDefaultProfile(0);
    expect(AdService.shouldShowInterstitial(standard)).toBe(true);
    const simResult = await AdService.showRewardedAd(standard, { simulateDurationMs: 0 });
    expect(simResult.rewarded).toBe(true);
    expect(simResult.mode).toBe('simulated');

    const adFree = { ...standard, adFreeOwned: true };
    expect(AdService.shouldShowInterstitial(adFree)).toBe(false);
    const instantResult = await AdService.showRewardedAd(adFree);
    expect(instantResult.mode).toBe('ad_free');

    const purchase = await BillingService.purchaseAdFree();
    expect(purchase.success).toBe(true);
    expect(purchase.adFreeOwned).toBe(true);
    expect(purchase.mode).toBe('sandbox');

    const restoreMissing = await BillingService.restorePurchases(false);
    expect(restoreMissing.adFreeOwned).toBe(false);
    const restoreOwned = await BillingService.restorePurchases(true);
    expect(restoreOwned.adFreeOwned).toBe(true);
  });
});

describe('specialOrder & Top 5 showcase', () => {
  it('activates only during 18:00..18:59 local time unless simulated', () => {
    const before = new Date(2026, 11, 26, 17, 30, 0);
    const beforeStatus = getSpecialOrderStatus(before, false);
    expect(beforeStatus.isActive).toBe(false);
    expect(beforeStatus.msUntilStart).toBe(30 * 60 * 1000);
    expect(formatLongCountdown(beforeStatus.msUntilStart)).toBe('30:00');

    const active = new Date(2026, 11, 26, 18, 25, 0);
    const activeStatus = getSpecialOrderStatus(active, false);
    expect(activeStatus.isActive).toBe(true);
    expect(activeStatus.isSimulated).toBe(false);
    expect(activeStatus.msUntilEnd).toBe(35 * 60 * 1000);

    const after = new Date(2026, 11, 26, 19, 10, 0);
    const afterStatus = getSpecialOrderStatus(after, false);
    expect(afterStatus.isActive).toBe(false);
    expect(afterStatus.msUntilStart).toBe((22 * 60 + 50) * 60 * 1000);
    expect(formatLongCountdown(afterStatus.msUntilStart)).toBe('22s 50dk');

    const sim = getSpecialOrderStatus(after, true);
    expect(sim.isActive).toBe(true);
    expect(sim.isSimulated).toBe(true);
  });

  it('enforces hardest Tier 4 accuracy (91%) and 2x gold for Special Orders even at Tier 1', () => {
    const tier1 = getTierConfig(1);
    const tier4 = getTierConfig(4);
    const { item } = pickSpecialOrderItem('2026-12-26', 1);
    expect(item.tier).toBe(4);
    const req = calculateRequiredStringPx(item);

    // 88% passes normal Tier 1, but MUST fail Special Order (min 91%)!
    const cut88 = Math.round(req * 0.88);
    expect(evaluateWrap(item, tier1, cut88).passed).toBe(true);
    const specialFail = evaluateWrap(item, tier1, cut88, { isSpecialOrder: true });
    expect(specialFail.passed).toBe(false);
    expect(specialFail.lifeLost).toBe(true);
    expect(specialFail.isSpecialOrder).toBe(true);

    // Exact 100% special cut pays 2x Tier 4 maxReward * 1.4!
    const specialPerfect = evaluateWrap(item, tier1, req, { isSpecialOrder: true });
    expect(specialPerfect.isPerfect).toBe(true);
    expect(specialPerfect.rewardMultiplierApplied).toBe(2);
    expect(specialPerfect.maxPossibleReward).toBe(
      Math.round(item.baseReward * tier4.rewardMultiplier * 2)
    );
  });

  it('builds and sorts Top 5 Special Order showcase including qualified player', () => {
    const base = createDefaultProfile(0);
    const empty = LeaderboardService.buildSpecialTop5(base);
    expect(empty.top5).toHaveLength(5);
    expect(empty.playerEntry).toBeNull();

    const champ: typeof base = {
      ...base,
      username: 'ÖzelUsta',
      specialTotalJobs: 5,
      specialSuccessfulPackages: 5,
      specialAccuracySum: 5 * 99.1,
    };
    const res = LeaderboardService.buildSpecialTop5(champ);
    expect(res.top5).toHaveLength(5);
    expect(res.top5[0].isPlayer).toBe(true);
    expect(res.top5[0].username).toBe('ÖzelUsta');
    expect(res.top5[0].avgAccuracy).toBe(99.1);
  });
});
