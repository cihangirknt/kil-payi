export type ShopTierId = 1 | 2 | 3 | 4;

export type BoxTheme =
  | 'kraft'
  | 'sage_linen'
  | 'boutique_cream'
  | 'luxury_velvet';

export type WrapMode = 'single_vertical' | 'single_horizontal' | 'cross';

export type ChalkStageId =
  | 'apprentice'
  | 'tier1_zone'
  | 'tier2_half'
  | 'tier3_flash_half'
  | 'tier4_master';

export interface ChalkStageInfo {
  id: ChalkStageId;
  badge: string;
  shortLabel: string;
  title: string;
  message: string;
  hintText: string;
  mode: 'full' | 'blur_zone' | 'half' | 'none';
  holdMs: number | null;
  fadeMs: number;
  showToleranceBrackets: boolean;
}

export type GamePhase =
  | 'idle_ready'
  | 'spooling'
  | 'snipping'
  | 'ready_to_box'
  | 'wrapping'
  | 'result';

export type ShopTab = 'tiers' | 'scissors' | 'strings' | 'stickers' | 'adfree';

export interface ShopTierConfig {
  id: ShopTierId;
  name: string;
  subtitle: string;
  upgradeCost: number;
  minAccuracy: number;
  rewardMultiplier: number;
  spoolSpeedPxPerSec: number;
  tableAsset: string;
  boxTheme: BoxTheme;
  description: string;
  accentColor: string;
}

export interface ItemConfig {
  id: string;
  name: string;
  tier: ShopTierId;
  spritePath: string;
  /** Exact visual width of the gift box in Phaser logical pixels (1280x720) */
  boxW: number;
  /** Exact visual height (top-down length) of the gift box in Phaser logical pixels */
  boxH: number;
  /** Exact visual depth (box wall height) in Phaser logical pixels */
  boxD: number;
  wrapMode: WrapMode;
  baseReward: number;
  flavorText: string;
}

export interface ScissorSkin {
  id: string;
  name: string;
  cost: number;
  description: string;
  bladeColor: string;
  bladeHighlight: string;
  handleColor: string;
  handleAccent: string;
  pivotColor: string;
}

export type StringPattern = 'twisted' | 'striped' | 'metallic' | 'velvet' | 'royal';

export interface StringSkin {
  id: string;
  name: string;
  cost: number;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  pattern: StringPattern;
  thickness: number;
}

export type StickerShape = 'none' | 'wax_round' | 'star' | 'kraft_tag' | 'heart_seal' | 'crown';

export interface StickerSkin {
  id: string;
  name: string;
  cost: number;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  shape: StickerShape;
  symbol: string;
}

export interface WrapEvaluation {
  requiredPx: number;
  cutPx: number;
  /** Positive means over-cut (excess string), negative means under-cut (short) */
  errorPx: number;
  errorRatio: number;
  accuracy: number;
  passed: boolean;
  isPerfect: boolean;
  isKilPayi: boolean;
  isOverCut: boolean;
  isUnderCut: boolean;
  maxPossibleReward: number;
  excessPenaltyCoins: number;
  earnedCoins: number;
  lifeLost: boolean;
  gradeLabel: string;
  detailMessage: string;
  isSpecialOrder?: boolean;
  rewardMultiplierApplied?: number;
}

export interface PlayerProfile {
  username: string;
  coins: number;
  shopTier: ShopTierId;
  lives: number;
  lastLifeRegenAt: number | null;
  totalJobs: number;
  successfulPackages: number;
  totalAccuracySum: number;
  bestAccuracy: number;
  currentStreak: number;
  ownedScissors: string[];
  equippedScissor: string;
  ownedStrings: string[];
  equippedString: string;
  ownedStickers: string[];
  equippedSticker: string;
  adFreeOwned: boolean;
  freeAdSkipsUsedToday: number;
  freeAdSkipsDate: string;
  seenChalkStages: ChalkStageId[];
  seenWelcomeGuide: boolean;
  specialNotificationEnabled: boolean;
  lastSpecialNotifiedDate: string | null;
  specialTotalJobs: number;
  specialSuccessfulPackages: number;
  specialAccuracySum: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  overallAccuracy: number;
  completedPackages: number;
  shopTier: ShopTierId;
  isPlayer: boolean;
}

export interface SpecialOrderLeaderboardEntry {
  id: string;
  username: string;
  avgAccuracy: number;
  specialCompleted: number;
  isPlayer: boolean;
}

export interface SpecialOrderStatus {
  isActive: boolean;
  isSimulated: boolean;
  msUntilStart: number;
  msUntilEnd: number;
  dateKey: string;
}

export interface LivesSyncResult {
  lives: number;
  lastLifeRegenAt: number | null;
  msUntilNextLife: number;
  gained: number;
}

export interface UsernameValidationResult {
  valid: boolean;
  reason?: string;
  sanitized?: string;
}

export interface GameSnapshot {
  phase: GamePhase;
  currentItem: ItemConfig;
  currentTier: ShopTierConfig;
  cutPx: number;
  requiredPx: number;
  isFirstJob: boolean;
}

export interface GameBridge {
  onPhaseChange: (phase: GamePhase, cutPx: number) => void;
  onWrapComplete: (evaluation: WrapEvaluation, item: ItemConfig) => void;
  onOrderReady: (item: ItemConfig, requiredPx: number) => void;
}
