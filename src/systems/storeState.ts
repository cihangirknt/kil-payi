import {
  SCISSOR_SKINS,
  SHOP_TIERS,
  STICKER_SKINS,
  STRING_SKINS,
  getScissorSkin,
  getStickerSkin,
  getStringSkin,
  getTierConfig,
} from '../data/catalog';
import type { ChalkStageId, PlayerProfile, ShopTierId, WrapEvaluation } from '../types/game';
import { VALID_CHALK_STAGES } from './chalkRules';
import { MAX_LIVES, consumeLife, syncLives } from './livesManager';

export const SAVE_KEY = 'kil_payi_save_v1';

export interface PurchaseActionResult {
  profile: PlayerProfile;
  ok: boolean;
  status: 'purchased' | 'equipped' | 'insufficient_coins' | 'locked' | 'not_found';
}

function getIsoDate(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export function createDefaultProfile(nowMs: number = Date.now()): PlayerProfile {
  return {
    username: '',
    coins: 120,
    shopTier: 1,
    lives: MAX_LIVES,
    lastLifeRegenAt: null,
    totalJobs: 0,
    successfulPackages: 0,
    totalAccuracySum: 0,
    bestAccuracy: 0,
    currentStreak: 0,
    ownedScissors: ['demir_klasik'],
    equippedScissor: 'demir_klasik',
    ownedStrings: ['keten_sicim'],
    equippedString: 'keten_sicim',
    ownedStickers: ['yok'],
    equippedSticker: 'yok',
    adFreeOwned: false,
    freeAdSkipsUsedToday: 0,
    freeAdSkipsDate: getIsoDate(nowMs),
    seenChalkStages: [],
    seenWelcomeGuide: false,
    specialNotificationEnabled: true,
    lastSpecialNotifiedDate: null,
    specialTotalJobs: 0,
    specialSuccessfulPackages: 0,
    specialAccuracySum: 0,
    soundEnabled: true,
    hapticsEnabled: true,
  };
}

function isValidTierId(value: unknown): value is ShopTierId {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

function ensureOwnedList(
  raw: unknown,
  defaultId: string,
  validIds: Set<string>
): string[] {
  const unique = new Set<string>([defaultId]);
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (typeof entry === 'string' && validIds.has(entry)) {
        unique.add(entry);
      }
    }
  }
  return Array.from(unique);
}

export function saveProfile(profile: PlayerProfile): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or restricted WebView failures.
  }
}

export function loadProfile(nowMs: number = Date.now()): PlayerProfile {
  const fallback = createDefaultProfile(nowMs);
  const storage = getStorage();
  if (!storage) {
    return fallback;
  }

  let parsed: Partial<PlayerProfile> | null = null;
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) {
      return fallback;
    }
    const data: unknown = JSON.parse(raw);
    if (data && typeof data === 'object') {
      parsed = data as Partial<PlayerProfile>;
    }
  } catch {
    return fallback;
  }

  if (!parsed) {
    return fallback;
  }

  const scissorIds = new Set(SCISSOR_SKINS.map((s) => s.id));
  const stringIds = new Set(STRING_SKINS.map((s) => s.id));
  const stickerIds = new Set(STICKER_SKINS.map((s) => s.id));

  const ownedScissors = ensureOwnedList(
    parsed.ownedScissors,
    'demir_klasik',
    scissorIds
  );
  const ownedStrings = ensureOwnedList(
    parsed.ownedStrings,
    'keten_sicim',
    stringIds
  );
  const ownedStickers = ensureOwnedList(
    parsed.ownedStickers,
    'yok',
    stickerIds
  );

  const rawLives =
    typeof parsed.lives === 'number' && Number.isFinite(parsed.lives)
      ? parsed.lives
      : MAX_LIVES;
  const rawLastRegen =
    typeof parsed.lastLifeRegenAt === 'number' &&
    Number.isFinite(parsed.lastLifeRegenAt)
      ? parsed.lastLifeRegenAt
      : null;
  const synced = syncLives(rawLives, rawLastRegen, nowMs);

  const today = getIsoDate(nowMs);
  const sameDay = parsed.freeAdSkipsDate === today;

  return {
    username: typeof parsed.username === 'string' ? parsed.username : '',
    coins:
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : fallback.coins,
    shopTier: isValidTierId(parsed.shopTier) ? parsed.shopTier : 1,
    lives: synced.lives,
    lastLifeRegenAt: synced.lastLifeRegenAt,
    totalJobs:
      typeof parsed.totalJobs === 'number' && Number.isFinite(parsed.totalJobs)
        ? Math.max(0, Math.floor(parsed.totalJobs))
        : 0,
    successfulPackages:
      typeof parsed.successfulPackages === 'number' &&
      Number.isFinite(parsed.successfulPackages)
        ? Math.max(0, Math.floor(parsed.successfulPackages))
        : 0,
    totalAccuracySum:
      typeof parsed.totalAccuracySum === 'number' &&
      Number.isFinite(parsed.totalAccuracySum)
        ? Math.max(0, parsed.totalAccuracySum)
        : 0,
    bestAccuracy:
      typeof parsed.bestAccuracy === 'number' &&
      Number.isFinite(parsed.bestAccuracy)
        ? Math.max(0, Math.min(100, parsed.bestAccuracy))
        : 0,
    currentStreak:
      typeof parsed.currentStreak === 'number' &&
      Number.isFinite(parsed.currentStreak)
        ? Math.max(0, Math.floor(parsed.currentStreak))
        : 0,
    ownedScissors,
    equippedScissor:
      typeof parsed.equippedScissor === 'string' &&
      ownedScissors.includes(parsed.equippedScissor)
        ? parsed.equippedScissor
        : 'demir_klasik',
    ownedStrings,
    equippedString:
      typeof parsed.equippedString === 'string' &&
      ownedStrings.includes(parsed.equippedString)
        ? parsed.equippedString
        : 'keten_sicim',
    ownedStickers,
    equippedSticker:
      typeof parsed.equippedSticker === 'string' &&
      ownedStickers.includes(parsed.equippedSticker)
        ? parsed.equippedSticker
        : 'yok',
    adFreeOwned: Boolean(parsed.adFreeOwned),
    freeAdSkipsUsedToday:
      sameDay &&
      typeof parsed.freeAdSkipsUsedToday === 'number' &&
      Number.isFinite(parsed.freeAdSkipsUsedToday)
        ? Math.max(0, Math.floor(parsed.freeAdSkipsUsedToday))
        : 0,
    freeAdSkipsDate: today,
    seenChalkStages: Array.isArray(parsed.seenChalkStages)
      ? Array.from(
          new Set(
            parsed.seenChalkStages.filter(
              (entry): entry is ChalkStageId =>
                typeof entry === 'string' && VALID_CHALK_STAGES.has(entry as ChalkStageId)
            )
          )
        )
      : [],
    seenWelcomeGuide: Boolean(parsed.seenWelcomeGuide),
    specialNotificationEnabled:
      typeof parsed.specialNotificationEnabled === 'boolean'
        ? parsed.specialNotificationEnabled
        : true,
    lastSpecialNotifiedDate:
      typeof parsed.lastSpecialNotifiedDate === 'string'
        ? parsed.lastSpecialNotifiedDate
        : null,
    specialTotalJobs:
      typeof parsed.specialTotalJobs === 'number' && Number.isFinite(parsed.specialTotalJobs)
        ? Math.max(0, Math.floor(parsed.specialTotalJobs))
        : 0,
    specialSuccessfulPackages:
      typeof parsed.specialSuccessfulPackages === 'number' &&
      Number.isFinite(parsed.specialSuccessfulPackages)
        ? Math.max(0, Math.floor(parsed.specialSuccessfulPackages))
        : 0,
    specialAccuracySum:
      typeof parsed.specialAccuracySum === 'number' &&
      Number.isFinite(parsed.specialAccuracySum)
        ? Math.max(0, parsed.specialAccuracySum)
        : 0,
    soundEnabled:
      typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    hapticsEnabled:
      typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true,
  };
}

export function resetProfile(nowMs: number = Date.now()): PlayerProfile {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(SAVE_KEY);
    } catch {
      // Ignore restricted storage environments.
    }
  }
  const fresh = createDefaultProfile(nowMs);
  saveProfile(fresh);
  return fresh;
}

export function applyWrapResult(
  profile: PlayerProfile,
  evaluation: WrapEvaluation,
  nowMs: number = Date.now()
): PlayerProfile {
  const synced = syncLives(profile.lives, profile.lastLifeRegenAt, nowMs);
  const totalJobs = profile.totalJobs + 1;
  const totalAccuracySum = Number(
    (profile.totalAccuracySum + evaluation.accuracy).toFixed(2)
  );
  const bestAccuracy = Math.max(profile.bestAccuracy, evaluation.accuracy);

  const isSpecial = Boolean(evaluation.isSpecialOrder);
  const specialTotalJobs = profile.specialTotalJobs + (isSpecial ? 1 : 0);
  const specialAccuracySum = isSpecial
    ? Number((profile.specialAccuracySum + evaluation.accuracy).toFixed(2))
    : profile.specialAccuracySum;

  if (evaluation.passed && !evaluation.lifeLost) {
    return {
      ...profile,
      coins: profile.coins + evaluation.earnedCoins,
      lives: synced.lives,
      lastLifeRegenAt: synced.lastLifeRegenAt,
      totalJobs,
      successfulPackages: profile.successfulPackages + 1,
      totalAccuracySum,
      bestAccuracy,
      currentStreak: profile.currentStreak + 1,
      specialTotalJobs,
      specialSuccessfulPackages:
        profile.specialSuccessfulPackages + (isSpecial ? 1 : 0),
      specialAccuracySum,
    };
  }

  const afterLoss = consumeLife(synced.lives, synced.lastLifeRegenAt, nowMs);
  return {
    ...profile,
    lives: afterLoss.lives,
    lastLifeRegenAt: afterLoss.lastLifeRegenAt,
    totalJobs,
    totalAccuracySum,
    bestAccuracy,
    currentStreak: 0,
    specialTotalJobs,
    specialAccuracySum,
  };
}

export function purchaseOrEquipTier(
  profile: PlayerProfile,
  targetTier: ShopTierId
): PurchaseActionResult {
  const validTier = SHOP_TIERS.some((tier) => tier.id === targetTier);
  if (!validTier) {
    return { profile, ok: false, status: 'not_found' };
  }

  if (targetTier <= profile.shopTier) {
    return { profile, ok: true, status: 'equipped' };
  }

  if (targetTier > profile.shopTier + 1) {
    return { profile, ok: false, status: 'locked' };
  }

  const tierConfig = getTierConfig(targetTier);
  if (profile.coins < tierConfig.upgradeCost) {
    return { profile, ok: false, status: 'insufficient_coins' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - tierConfig.upgradeCost,
      shopTier: targetTier,
    },
    ok: true,
    status: 'purchased',
  };
}

export function purchaseOrEquipScissor(
  profile: PlayerProfile,
  skinId: string
): PurchaseActionResult {
  const exists = SCISSOR_SKINS.some((skin) => skin.id === skinId);
  if (!exists) {
    return { profile, ok: false, status: 'not_found' };
  }

  if (profile.ownedScissors.includes(skinId)) {
    return {
      profile: { ...profile, equippedScissor: skinId },
      ok: true,
      status: 'equipped',
    };
  }

  const skin = getScissorSkin(skinId);
  if (profile.coins < skin.cost) {
    return { profile, ok: false, status: 'insufficient_coins' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - skin.cost,
      ownedScissors: [...profile.ownedScissors, skinId],
      equippedScissor: skinId,
    },
    ok: true,
    status: 'purchased',
  };
}

export function purchaseOrEquipString(
  profile: PlayerProfile,
  skinId: string
): PurchaseActionResult {
  const exists = STRING_SKINS.some((skin) => skin.id === skinId);
  if (!exists) {
    return { profile, ok: false, status: 'not_found' };
  }

  if (profile.ownedStrings.includes(skinId)) {
    return {
      profile: { ...profile, equippedString: skinId },
      ok: true,
      status: 'equipped',
    };
  }

  const skin = getStringSkin(skinId);
  if (profile.coins < skin.cost) {
    return { profile, ok: false, status: 'insufficient_coins' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - skin.cost,
      ownedStrings: [...profile.ownedStrings, skinId],
      equippedString: skinId,
    },
    ok: true,
    status: 'purchased',
  };
}

export function purchaseOrEquipSticker(
  profile: PlayerProfile,
  skinId: string
): PurchaseActionResult {
  const exists = STICKER_SKINS.some((skin) => skin.id === skinId);
  if (!exists) {
    return { profile, ok: false, status: 'not_found' };
  }

  if (profile.ownedStickers.includes(skinId)) {
    return {
      profile: { ...profile, equippedSticker: skinId },
      ok: true,
      status: 'equipped',
    };
  }

  const skin = getStickerSkin(skinId);
  if (profile.coins < skin.cost) {
    return { profile, ok: false, status: 'insufficient_coins' };
  }

  return {
    profile: {
      ...profile,
      coins: profile.coins - skin.cost,
      ownedStickers: [...profile.ownedStickers, skinId],
      equippedSticker: skinId,
    },
    ok: true,
    status: 'purchased',
  };
}
