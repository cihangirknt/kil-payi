import { getItemsForTier } from '../data/catalog';
import type { ItemConfig, SpecialOrderStatus } from '../types/game';

export const SPECIAL_START_HOUR = 18;
export const SPECIAL_END_HOUR = 19;
export const SPECIAL_REWARD_MULTIPLIER = 2;
export const SPECIAL_MIN_ACCURACY = 91;

const VIP_NOTES: ReadonlyArray<string> = [
  '18:00 Akşam VIP Siparişi — Tek milim taşmasın!',
  'Kuyumcu özel teslimatı — Kıl payı ustalık bekleniyor!',
  'Koleksiyoncu ricası: İz yok, saf göz kararı isterim.',
  'Gala gecesi hediyesi — Kusursuz kesime 2× Altın!',
  'Usta sınavı — Akşamın en zor çapraz sarım paketi!',
];

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSpecialOrderStatus(
  nowDate: Date = new Date(),
  simulatedActive = false
): SpecialOrderStatus {
  const dateKey = formatLocalDateKey(nowDate);
  const hour = nowDate.getHours();
  const inScheduledWindow = hour >= SPECIAL_START_HOUR && hour < SPECIAL_END_HOUR;

  if (inScheduledWindow) {
    const end = new Date(nowDate);
    end.setHours(SPECIAL_END_HOUR, 0, 0, 0);
    return {
      isActive: true,
      isSimulated: false,
      msUntilStart: 0,
      msUntilEnd: Math.max(0, end.getTime() - nowDate.getTime()),
      dateKey,
    };
  }

  const nextStart = new Date(nowDate);
  nextStart.setHours(SPECIAL_START_HOUR, 0, 0, 0);
  if (nowDate.getTime() >= nextStart.getTime()) {
    nextStart.setDate(nextStart.getDate() + 1);
  }
  const msUntilStart = Math.max(0, nextStart.getTime() - nowDate.getTime());

  if (simulatedActive) {
    return {
      isActive: true,
      isSimulated: true,
      msUntilStart,
      msUntilEnd: 59 * 60 * 1000 + 59 * 1000,
      dateKey,
    };
  }

  return {
    isActive: false,
    isSimulated: false,
    msUntilStart,
    msUntilEnd: 0,
    dateKey,
  };
}

export function formatLongCountdown(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hours > 0) {
    return `${hours}s ${String(mins).padStart(2, '0')}dk`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function simpleHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function pickSpecialOrderItem(
  dateKey: string,
  orderIndex = 0
): { item: ItemConfig; vipNote: string } {
  const pool = getItemsForTier(4);
  const seed = simpleHash(`${dateKey}-special-${orderIndex}`);
  const item = pool[seed % pool.length];
  const vipNote = VIP_NOTES[seed % VIP_NOTES.length];
  return { item, vipNote };
}
