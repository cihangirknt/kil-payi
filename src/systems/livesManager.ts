import type { LivesSyncResult } from '../types/game';

export const MAX_LIVES = 5;
export const REGEN_INTERVAL_MS = 20 * 60 * 1000;
export const LIFE_COIN_COST = 120;

export function syncLives(
  lives: number,
  lastLifeRegenAt: number | null,
  nowMs: number
): LivesSyncResult {
  const clampedLives = Math.max(0, Math.min(MAX_LIVES, Math.floor(lives)));

  if (clampedLives >= MAX_LIVES) {
    return {
      lives: MAX_LIVES,
      lastLifeRegenAt: null,
      msUntilNextLife: 0,
      gained: 0,
    };
  }

  if (lastLifeRegenAt === null || !Number.isFinite(lastLifeRegenAt)) {
    return {
      lives: clampedLives,
      lastLifeRegenAt: nowMs,
      msUntilNextLife: REGEN_INTERVAL_MS,
      gained: 0,
    };
  }

  const elapsed = Math.max(0, nowMs - lastLifeRegenAt);
  const potentialGained = Math.floor(elapsed / REGEN_INTERVAL_MS);
  const nextLives = Math.min(MAX_LIVES, clampedLives + potentialGained);
  const gained = nextLives - clampedLives;

  if (nextLives >= MAX_LIVES) {
    return {
      lives: MAX_LIVES,
      lastLifeRegenAt: null,
      msUntilNextLife: 0,
      gained,
    };
  }

  const nextRegenAt = lastLifeRegenAt + potentialGained * REGEN_INTERVAL_MS;
  const elapsedIntoCurrent = Math.max(0, nowMs - nextRegenAt);
  const msUntilNextLife = Math.max(0, REGEN_INTERVAL_MS - elapsedIntoCurrent);

  return {
    lives: nextLives,
    lastLifeRegenAt: nextRegenAt,
    msUntilNextLife,
    gained,
  };
}

export function consumeLife(
  lives: number,
  lastLifeRegenAt: number | null,
  nowMs: number
): { lives: number; lastLifeRegenAt: number | null } {
  const synced = syncLives(lives, lastLifeRegenAt, nowMs);

  if (synced.lives <= 0) {
    return {
      lives: 0,
      lastLifeRegenAt: synced.lastLifeRegenAt ?? nowMs,
    };
  }

  const nextLives = synced.lives - 1;
  const nextRegenAt =
    synced.lives >= MAX_LIVES ? nowMs : (synced.lastLifeRegenAt ?? nowMs);

  return {
    lives: nextLives,
    lastLifeRegenAt: nextRegenAt,
  };
}

export function grantOneLife(
  lives: number,
  lastLifeRegenAt: number | null,
  nowMs: number
): { lives: number; lastLifeRegenAt: number | null; granted: boolean } {
  const synced = syncLives(lives, lastLifeRegenAt, nowMs);

  if (synced.lives >= MAX_LIVES) {
    return {
      lives: MAX_LIVES,
      lastLifeRegenAt: null,
      granted: false,
    };
  }

  const nextLives = synced.lives + 1;
  return {
    lives: nextLives,
    lastLifeRegenAt: nextLives >= MAX_LIVES ? null : synced.lastLifeRegenAt,
    granted: true,
  };
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
