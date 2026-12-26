import { getTierConfig } from '../data/catalog';
import type { ItemConfig, ShopTierConfig, WrapEvaluation } from '../types/game';

export interface EvaluateWrapOptions {
  isSpecialOrder?: boolean;
}

export function calculateRequiredStringPx(item: ItemConfig): number {
  switch (item.wrapMode) {
    case 'single_vertical':
      return 2 * (item.boxH + item.boxD) + 36;
    case 'single_horizontal':
      return 2 * (item.boxW + item.boxD) + 36;
    case 'cross':
      return 2 * (item.boxW + item.boxD) + 2 * (item.boxH + item.boxD) + 48;
  }
}

export function evaluateWrap(
  item: ItemConfig,
  tier: ShopTierConfig,
  cutPx: number,
  options?: EvaluateWrapOptions
): WrapEvaluation {
  const isSpecialOrder = Boolean(options?.isSpecialOrder);
  const effectiveTier = isSpecialOrder ? getTierConfig(4) : tier;
  const rewardMultiplierApplied = isSpecialOrder ? 2 : 1;

  const requiredPx = calculateRequiredStringPx(item);
  const safeCutPx = Number.isFinite(cutPx) ? Math.max(0, cutPx) : 0;
  const errorPx = safeCutPx - requiredPx;
  const isSnapPerfect = Math.abs(errorPx) <= 2.2;
  const errorRatio = isSnapPerfect ? 0 : Math.abs(errorPx) / requiredPx;
  const accuracy = isSnapPerfect
    ? 100
    : Math.max(0, Math.min(100, Number(((1 - errorRatio) * 100).toFixed(1))));

  const passed = accuracy >= effectiveTier.minAccuracy;
  const isPerfect = passed && accuracy === 100;
  const isKilPayi = passed && !isPerfect && accuracy >= 95.0;
  const isOverCut = !isPerfect && safeCutPx > requiredPx + 4;
  const isUnderCut = !isPerfect && safeCutPx < requiredPx - 4;
  const maxPossibleReward = Math.round(
    item.baseReward * effectiveTier.rewardMultiplier * rewardMultiplierApplied
  );

  if (!passed) {
    const excessPenaltyCoins = safeCutPx > requiredPx ? maxPossibleReward : 0;
    const detailMessage = isOverCut
      ? `İp çok fazla kesildi (%${accuracy.toFixed(1)}). İsraf nedeniyle sipariş geçersiz sayıldı.`
      : isUnderCut
        ? `İp kutuya kısa geldi (%${accuracy.toFixed(1)}). En az %${effectiveTier.minAccuracy} doğruluk gerekiyor.`
        : `Doğruluk %${effectiveTier.minAccuracy} sınırının altında kaldı (%${accuracy.toFixed(1)}).`;

    return {
      requiredPx,
      cutPx: safeCutPx,
      errorPx,
      errorRatio,
      accuracy,
      passed: false,
      isPerfect: false,
      isKilPayi: false,
      isOverCut,
      isUnderCut,
      maxPossibleReward,
      excessPenaltyCoins,
      earnedCoins: 0,
      lifeLost: true,
      gradeLabel: 'GEÇERSİZ',
      detailMessage,
      isSpecialOrder,
      rewardMultiplierApplied,
    };
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      (accuracy - effectiveTier.minAccuracy) / Math.max(1, 100 - effectiveTier.minAccuracy)
    )
  );
  const rawReward = Math.round(maxPossibleReward * (0.45 + 0.55 * t));

  let earnedCoins: number;
  let excessPenaltyCoins: number;

  if (!isPerfect && safeCutPx > requiredPx) {
    const wastePenalty = Math.round(maxPossibleReward * errorRatio * 0.65);
    earnedCoins = Math.max(10, rawReward - wastePenalty);
    excessPenaltyCoins = Math.max(0, maxPossibleReward - earnedCoins);
  } else {
    earnedCoins = rawReward;
    excessPenaltyCoins = 0;
  }

  let gradeLabel: string;
  let detailMessage: string;

  if (isPerfect) {
    earnedCoins = Math.round(maxPossibleReward * 1.4);
    excessPenaltyCoins = 0;
    gradeLabel = 'MÜKEMMEL!';
    detailMessage = 'Kusursuz %100 isabet! +%40 Mükemmel Usta Bonusu kazandın!';
  } else if (isKilPayi) {
    earnedCoins = Math.round(earnedCoins * 1.25);
    gradeLabel = 'KIL PAYI!';
    detailMessage =
      safeCutPx > requiredPx
        ? 'Müthiş göz kararı! Hafif fazlalığa rağmen +%25 kıl payı bonusu kazandın.'
        : 'Tam kararında kesim! +%25 kıl payı bonusu eklendi.';
  } else if (accuracy >= 88) {
    gradeLabel = 'HARİKA';
    detailMessage = isOverCut
      ? 'Çok iyi iş çıkardın, ancak fazla kesilen ip kazançtan düşüldü.'
      : isUnderCut
        ? 'Düğüm zarifçe oturdu, çok az daha pay bırakırsan kıl payı yakalarsın.'
        : 'Tertemiz bir paketleme oldu.';
  } else {
    gradeLabel = 'BAŞARILI';
    detailMessage = isOverCut
      ? 'Sipariş kabul edildi, fakat ip israfı ödülünü azalttı.'
      : 'Sipariş teslim edildi; daha yüksek doğruluk daha fazla kazandırır.';
  }

  return {
    requiredPx,
    cutPx: safeCutPx,
    errorPx,
    errorRatio,
    accuracy,
    passed: true,
    isPerfect,
    isKilPayi,
    isOverCut,
    isUnderCut,
    maxPossibleReward,
    excessPenaltyCoins,
    earnedCoins,
    lifeLost: false,
    gradeLabel,
    detailMessage,
    isSpecialOrder,
    rewardMultiplierApplied,
  };
}

export function computeOverallAccuracy(
  totalAccuracySum: number,
  totalJobs: number
): number | null {
  if (totalJobs <= 0 || !Number.isFinite(totalAccuracySum)) {
    return null;
  }
  return Math.max(
    0,
    Math.min(100, Number((totalAccuracySum / totalJobs).toFixed(1)))
  );
}
