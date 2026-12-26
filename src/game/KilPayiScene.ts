import Phaser from 'phaser';
import {
  getScissorSkin,
  getStickerSkin,
  getStringSkin,
  getTierConfig,
  ITEMS,
  SCISSOR_SKINS,
  SHOP_TIERS,
  STICKER_SKINS,
  STRING_SKINS,
} from '../data/catalog';
import { calculateRequiredStringPx, evaluateWrap } from '../systems/accuracyEngine';
import { resolveChalkStage } from '../systems/chalkRules';
import type {
  GameBridge,
  GamePhase,
  ItemConfig,
  ScissorSkin,
  ShopTierConfig,
  ShopTierId,
  StickerSkin,
  StringSkin,
  WrapEvaluation,
} from '../types/game';
import { AudioManager } from './AudioManager';
import {
  BOX_THEMES,
  drawGiftBoxBase,
  drawGiftBoxLid,
  drawPatternedString,
  drawScissors,
  drawStickerStamp,
  drawTwineSpool,
  drawWrappedRibbonAndBow,
  hexToNum,
} from './RendererHelpers';

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
export const ITEM_X = 365;
export const ITEM_Y = 252;
export const BOX_X = 760;
export const BOX_Y = 252;
export const SPOOL_X = 118;
export const TRACK_LEFT = 175;
export const TRACK_Y = 474;
export const MAX_CUT_PX = 820;

const MIN_VALID_CUT_PX = 24;
const TICK_STEP_PX = 22;

export interface KilPayiSceneConfig {
  bridge: GameBridge;
  initialTierId: ShopTierId;
  initialItem: ItemConfig;
  scissorId: string;
  stringId: string;
  stickerId: string;
  soundEnabled: boolean;
  totalJobs: number;
  deferChalkPreview?: boolean;
}

function getTableAssetStem(tableAsset: string): string {
  const cleaned = tableAsset.replace(/\\/g, '/');
  const file = cleaned.split('/').pop() ?? cleaned;
  return file.replace(/\.png$/i, '');
}

function resolveTableAssetUrl(tableAsset: string): string {
  if (tableAsset.startsWith('./') || tableAsset.startsWith('/') || tableAsset.startsWith('http')) {
    return tableAsset;
  }
  const stem = getTableAssetStem(tableAsset);
  return `./assets/tables/${stem}.png`;
}

function resolveItemAssetUrl(spritePath: string, itemId: string): string {
  if (!spritePath) {
    return `./assets/items/${itemId}.png`;
  }
  if (spritePath.startsWith('./') || spritePath.startsWith('/') || spritePath.startsWith('http')) {
    return spritePath;
  }
  const cleaned = spritePath.replace(/\\/g, '/');
  const file = cleaned.split('/').pop() ?? `${itemId}.png`;
  return `./assets/items/${file}`;
}

export class KilPayiScene extends Phaser.Scene {
  private bridge: GameBridge | null = null;
  private audio = new AudioManager(true);

  private currentTierId: ShopTierId = 1;
  private currentTier: ShopTierConfig = getTierConfig(1);
  private currentItem: ItemConfig = ITEMS[0];
  private scissorSkin: ScissorSkin = SCISSOR_SKINS[0];
  private stringSkin: StringSkin = STRING_SKINS[0];
  private stickerSkin: StickerSkin = STICKER_SKINS[0];
  private totalJobs = 0;
  private isFirstJob = false;
  private deferInitialChalk = false;
  private isSpecialOrder = false;

  private phase: GamePhase = 'idle_ready';
  private cutPx = 0;
  private lastTickCutPx = 0;
  private scissorAngleRad = 0.24;
  private cutOffsetX = 0;
  private trackStringAlpha = 1;
  private lidOpenProgress = 0;
  private wrapProgress = 0;
  private currentEval: WrapEvaluation | null = null;
  private spoolTime = 0;
  private isSceneReady = false;
  private failedTextureKeys = new Set<string>();
  private activeTweens: Phaser.Tweens.Tween[] = [];
  private activeTimers: Phaser.Time.TimerEvent[] = [];

  // Visual layers
  private bgImage: Phaser.GameObjects.Image | null = null;
  private bgFallbackGfx: Phaser.GameObjects.Graphics | null = null;
  private vignetteGfx: Phaser.GameObjects.Graphics | null = null;
  private trackGfx: Phaser.GameObjects.Graphics | null = null;
  private trackHintGfx: Phaser.GameObjects.Graphics | null = null;
  private trackHintTween: Phaser.Tweens.Tween | null = null;
  private chalkGfx: Phaser.GameObjects.Graphics | null = null;
  private chalkLabels: Phaser.GameObjects.Container | null = null;
  private chalkTraceGfx: Phaser.GameObjects.Graphics | null = null;
  private calibrationGfx: Phaser.GameObjects.Graphics | null = null;
  private calibrationLabels: Phaser.GameObjects.Container | null = null;

  // Chalk state
  private chalkSketchProgress = 0;
  private chalkActiveTween: Phaser.Tweens.Tween | null = null;
  private chalkTraceTween: Phaser.Tweens.Tween | null = null;
  private chalkHoldTimer: Phaser.Time.TimerEvent | null = null;
  private chalkRevealedForOrder = false;

  private itemShadowGfx: Phaser.GameObjects.Graphics | null = null;
  private itemSprite: Phaser.GameObjects.Image | null = null;
  private itemFallbackContainer: Phaser.GameObjects.Container | null = null;

  private boxBaseGfx: Phaser.GameObjects.Graphics | null = null;
  private boxLidGfx: Phaser.GameObjects.Graphics | null = null;
  private ribbonGfx: Phaser.GameObjects.Graphics | null = null;
  private flyingStringGfx: Phaser.GameObjects.Graphics | null = null;
  private stickerContainer: Phaser.GameObjects.Container | null = null;
  private stickerGfx: Phaser.GameObjects.Graphics | null = null;

  private trackStringGfx: Phaser.GameObjects.Graphics | null = null;
  private leadStringGfx: Phaser.GameObjects.Graphics | null = null;
  private spoolContainer: Phaser.GameObjects.Container | null = null;
  private scissorContainer: Phaser.GameObjects.Container | null = null;
  private fxLayer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: 'KilPayiScene' });
  }

  public init(data?: Partial<KilPayiSceneConfig>): void {
    if (data && data.bridge && data.initialItem && data.initialTierId) {
      this.configure(data as KilPayiSceneConfig);
    }
  }

  public configure(config: KilPayiSceneConfig): void {
    this.bridge = config.bridge;
    this.currentTierId = config.initialTierId;
    this.currentTier = getTierConfig(config.initialTierId);
    this.currentItem = config.initialItem;
    this.scissorSkin = getScissorSkin(config.scissorId);
    this.stringSkin = getStringSkin(config.stringId);
    this.stickerSkin = getStickerSkin(config.stickerId);
    this.totalJobs = config.totalJobs;
    this.isFirstJob = config.totalJobs === 0;
    this.deferInitialChalk = Boolean(config.deferChalkPreview);
    this.audio.setEnabled(config.soundEnabled);

    if (this.isSceneReady) {
      this.applyTableBackground();
      this.rebuildSpoolAndScissors();
      this.rebuildStickerGraphic();
      this.loadOrder(this.currentItem, this.totalJobs, this.deferInitialChalk);
    }
  }

  public preload(): void {
    this.load.on('loaderror', (file: { key?: string }) => {
      if (file?.key) {
        this.failedTextureKeys.add(file.key);
      }
    });

    for (const tier of SHOP_TIERS) {
      const key = getTableAssetStem(tier.tableAsset);
      if (!this.textures.exists(key)) {
        this.load.image(key, resolveTableAssetUrl(tier.tableAsset));
      }
    }

    for (const item of ITEMS) {
      const key = `item_${item.id}`;
      if (!this.textures.exists(key)) {
        this.load.image(key, resolveItemAssetUrl(item.spritePath, item.id));
      }
    }
  }

  public create(): void {
    this.isSceneReady = true;

    // 1. Table background & warm studio vignette
    this.bgFallbackGfx = this.add.graphics().setDepth(0);
    this.bgImage = this.add
      .image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, getTableAssetStem(this.currentTier.tableAsset))
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setDepth(1);
    this.vignetteGfx = this.add.graphics().setDepth(2);
    this.drawWarmVignette();

    // 2. Cutting track rail along bottom workbench (NO ruler numbers!)
    this.trackGfx = this.add.graphics().setDepth(4);
    this.trackHintGfx = this.add.graphics().setDepth(5);
    this.chalkGfx = this.add.graphics().setDepth(6);
    this.chalkLabels = this.add.container(0, 0).setDepth(7);
    this.chalkTraceGfx = this.add.graphics().setDepth(7);
    this.drawCuttingTrack();

    // 3. Soft elliptical drop shadow under left item
    this.itemShadowGfx = this.add.graphics().setDepth(8);

    // 4. Gift box base & cavity (sits beneath flying item when lid opens)
    this.boxBaseGfx = this.add.graphics().setPosition(BOX_X, BOX_Y).setDepth(10);

    // 5. Item sprite & fallback painted emblem (animates cleanly into box cavity!)
    this.itemSprite = this.add.image(ITEM_X, ITEM_Y, `item_${this.currentItem.id}`).setDepth(16);
    this.itemFallbackContainer = this.add.container(ITEM_X, ITEM_Y).setDepth(16).setVisible(false);

    // 6. Box lid (closes cleanly over settled item)
    this.boxLidGfx = this.add.graphics().setPosition(BOX_X, BOX_Y).setDepth(20);

    // 7. Wrapped ribbon loop + bow + dangling excess tail
    this.ribbonGfx = this.add.graphics().setPosition(BOX_X, BOX_Y).setDepth(24);

    // 8. Sticker / Wax seal stamp container
    this.stickerContainer = this.add.container(BOX_X + 68, BOX_Y - 46).setDepth(28);
    this.stickerGfx = this.add.graphics();
    this.stickerContainer.add(this.stickerGfx);
    this.stickerContainer.setVisible(false);

    // 9. Lower cutting string, lead string, spool, and articulated scissors
    this.leadStringGfx = this.add.graphics().setDepth(30);
    this.trackStringGfx = this.add.graphics().setDepth(31);
    this.flyingStringGfx = this.add.graphics().setDepth(32);
    this.calibrationGfx = this.add.graphics().setDepth(34);
    this.calibrationLabels = this.add.container(0, 0).setDepth(42);

    this.spoolContainer = this.add.container(SPOOL_X, TRACK_Y).setDepth(35);
    this.scissorContainer = this.add.container(TRACK_LEFT, TRACK_Y).setDepth(38);

    // 10. Particles & floating callouts layer
    this.fxLayer = this.add.container(0, 0).setDepth(50);

    // Apply initial visuals & order
    this.applyTableBackground();
    this.rebuildSpoolAndScissors();
    this.rebuildStickerGraphic();
    this.loadOrder(this.currentItem, this.totalJobs, this.deferInitialChalk);
  }

  public update(_time: number, delta: number): void {
    if (!this.isSceneReady) return;
    const dt = Math.min(0.05, delta / 1000);

    if (this.phase === 'spooling') {
      this.spoolTime += dt;
      // Accelerating spool: Special Orders always run at hardest Tier 4 speed & ramp!
      const effectiveTierId: ShopTierId = this.isSpecialOrder ? 4 : this.currentTierId;
      const baseSpoolSpeed = this.isSpecialOrder
        ? getTierConfig(4).spoolSpeedPxPerSec
        : this.currentTier.spoolSpeedPxPerSec;
      const accelRate = 0.36 + (effectiveTierId - 1) * 0.1;
      const accelFactor = 0.72 + Math.min(0.95, this.spoolTime * accelRate);
      const speed = baseSpoolSpeed * accelFactor;
      const prevCut = this.cutPx;
      this.cutPx = Math.min(MAX_CUT_PX, this.cutPx + speed * dt);

      // Rotate wooden bobbin proportionally to string length pulled out
      const deltaPx = this.cutPx - prevCut;
      if (this.spoolContainer) {
        this.spoolContainer.rotation += deltaPx / 28;
      }

      // Tick roughly every 22px
      if (this.cutPx - this.lastTickCutPx >= TICK_STEP_PX) {
        this.lastTickCutPx = this.cutPx;
        this.audio.playSpoolTick(this.cutPx / MAX_CUT_PX);
      }

      // Subtle vibrating tension wave & gently open blades while spooling
      const sway = Math.sin(this.spoolTime * 28) * 1.9 + Math.sin(this.spoolTime * 11) * 1.1;
      this.scissorAngleRad = 0.28 + Math.sin(this.spoolTime * 20) * 0.04;
      this.renderTrackStrings(sway);
      this.updateScissorsTransform();

      // Auto-snip at end of track
      if (this.cutPx >= MAX_CUT_PX) {
        this.stopSpoolingAndSnip();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Public Control API for React wrapper
  // ---------------------------------------------------------------------------

  public loadOrder(
    item: ItemConfig,
    totalJobs: number,
    deferChalkPreview = false,
    isSpecialOrder = false,
  ): void {
    this.clearTransientEffects();
    this.currentItem = item;
    this.totalJobs = totalJobs;
    this.isFirstJob = !isSpecialOrder && totalJobs === 0;
    this.isSpecialOrder = isSpecialOrder;
    this.phase = 'idle_ready';
    this.cutPx = 0;
    this.lastTickCutPx = 0;
    this.cutOffsetX = 0;
    this.trackStringAlpha = 1;
    this.lidOpenProgress = 0;
    this.wrapProgress = 0;
    this.currentEval = null;
    this.scissorAngleRad = 0.24;

    if (!this.isSceneReady) return;

    this.renderItemVisual();
    this.renderGiftBox();
    this.ribbonGfx?.clear();
    this.flyingStringGfx?.clear();
    this.stickerContainer?.setVisible(false);

    this.drawCuttingTrack();
    this.renderTrackStrings(0);
    this.updateScissorsTransform();
    this.updateFirstJobHint(this.isFirstJob);
    this.chalkRevealedForOrder = false;

    if (isSpecialOrder) {
      this.emitGoldSparkles(BOX_X, BOX_Y, 16);
      this.spawnFloatingText(
        LOGICAL_WIDTH / 2,
        108,
        '✨ 18:00 ÖZEL SİPARİŞ • 2× ALTIN',
        '#ffe582',
        30,
      );
    } else if (!deferChalkPreview) {
      this.playChalkPreview();
    }

    const requiredPx = calculateRequiredStringPx(item);
    this.bridge?.onPhaseChange('idle_ready', 0);
    this.bridge?.onOrderReady(item, requiredPx);
  }

  public replayChalkPreview(): void {
    if (!this.isSceneReady || this.phase !== 'idle_ready') return;
    this.playChalkPreview();
  }

  public startSpooling(): void {
    if (!this.isSceneReady || this.phase !== 'idle_ready') return;
    this.audio.unlock();
    this.phase = 'spooling';
    this.cutPx = 0;
    this.lastTickCutPx = 0;
    this.cutOffsetX = 0;
    this.trackStringAlpha = 1;
    this.spoolTime = 0;
    this.updateFirstJobHint(false);
    const stage = resolveChalkStage(this.currentTierId, this.totalJobs);
    this.fadeOutChalk(Math.max(180, stage.fadeMs));
    this.audio.playTap();
    this.bridge?.onPhaseChange('spooling', this.cutPx);
  }

  public stopSpoolingAndSnip(): void {
    if (!this.isSceneReady || this.phase !== 'spooling') return;

    if (this.cutPx < MIN_VALID_CUT_PX) {
      // Accidental tap — reset smoothly back to idle_ready (do NOT re-show chalk on Tiers 2–4)
      this.cutPx = 0;
      this.lastTickCutPx = 0;
      this.phase = 'idle_ready';
      this.scissorAngleRad = 0.24;
      this.renderTrackStrings(0);
      this.updateScissorsTransform();
      this.updateFirstJobHint(this.isFirstJob);
      const stage = resolveChalkStage(this.currentTierId, this.totalJobs);
      if (stage.holdMs === null && this.chalkRevealedForOrder) {
        this.restoreApprenticeChalk();
      }
      this.bridge?.onPhaseChange('idle_ready', 0);
      return;
    }

    this.phase = 'snipping';
    this.bridge?.onPhaseChange('snipping', this.cutPx);
    this.audio.playScissorSnip();

    const cutWorldX = TRACK_LEFT + this.cutPx;

    // Snip scissor blades shut crisply over 170ms
    const bladeState = { angle: this.scissorAngleRad, pop: 0 };
    const snipTween = this.tweens.add({
      targets: bladeState,
      angle: 0.03,
      pop: 14,
      duration: 170,
      ease: 'Back.easeIn',
      onUpdate: () => {
        this.scissorAngleRad = bladeState.angle;
        this.cutOffsetX = bladeState.pop;
        this.updateScissorsTransform();
        const relaxWave = Math.sin(bladeState.pop * 0.45) * (14 - bladeState.pop) * 0.28;
        this.renderTrackStrings(relaxWave);
      },
      onComplete: () => {
        this.emitFiberBurst(cutWorldX, TRACK_Y);
        // Settle scissor slightly open & transition to ready_to_box
        const relaxState = { angle: 0.03 };
        const relaxTween = this.tweens.add({
          targets: relaxState,
          angle: 0.16,
          duration: 180,
          ease: 'Quad.easeOut',
          onUpdate: () => {
            this.scissorAngleRad = relaxState.angle;
            this.updateScissorsTransform();
          },
        });
        this.activeTweens.push(relaxTween);

        this.phase = 'ready_to_box';
        this.bridge?.onPhaseChange('ready_to_box', this.cutPx);
      },
    });
    this.activeTweens.push(snipTween);
  }

  public triggerBoxAndWrap(): void {
    if (!this.isSceneReady || this.phase !== 'ready_to_box') return;
    this.audio.unlock();
    this.phase = 'wrapping';
    this.bridge?.onPhaseChange('wrapping', this.cutPx);

    const evaluation = this.isSpecialOrder
      ? evaluateWrap(this.currentItem, getTierConfig(4), this.cutPx, { isSpecialOrder: true })
      : evaluateWrap(this.currentItem, this.currentTier, this.cutPx);
    this.currentEval = evaluation;

    // Step 1: Open lid upward (260ms)
    const lidState = { open: 0 };
    const openTween = this.tweens.add({
      targets: lidState,
      open: 1,
      duration: 260,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        this.lidOpenProgress = lidState.open;
        this.renderGiftBox();
      },
      onComplete: () => {
        this.animateItemIntoBox(evaluation);
      },
    });
    this.activeTweens.push(openTween);
  }

  public cancelCurrentIfIdle(): void {
    if (this.phase === 'idle_ready' || this.phase === 'ready_to_box') {
      this.loadOrder(this.currentItem, this.totalJobs, false, this.isSpecialOrder);
    }
  }

  public updateAppearance(
    tierId: ShopTierId,
    scissorId: string,
    stringId: string,
    stickerId: string,
    playUpgradeEffect = false,
  ): void {
    const tierChanged = tierId !== this.currentTierId;
    this.currentTierId = tierId;
    this.currentTier = getTierConfig(tierId);
    this.scissorSkin = getScissorSkin(scissorId);
    this.stringSkin = getStringSkin(stringId);
    this.stickerSkin = getStickerSkin(stickerId);

    if (!this.isSceneReady) return;

    this.applyTableBackground();
    this.renderGiftBox();
    this.drawCuttingTrack();
    this.rebuildSpoolAndScissors();
    this.rebuildStickerGraphic();
    this.renderTrackStrings(0);
    this.updateScissorsTransform();

    if (this.phase === 'result' && this.currentEval && this.ribbonGfx) {
      drawWrappedRibbonAndBow(
        this.ribbonGfx,
        this.currentItem,
        this.stringSkin,
        this.currentEval,
        this.wrapProgress,
      );
    }

    if (playUpgradeEffect || tierChanged) {
      this.audio.playUpgrade();
      this.emitGoldSparkles(BOX_X, BOX_Y, 22);
      this.emitGoldSparkles(SPOOL_X, TRACK_Y, 10);
      this.spawnFloatingText(
        LOGICAL_WIDTH / 2,
        112,
        tierChanged ? this.currentTier.name : 'YENİLENDİ!',
        '#f7d27c',
        34,
      );
    }
  }

  public setSoundEnabled(enabled: boolean): void {
    this.audio.setEnabled(enabled);
  }

  public getCutPx(): number {
    return this.cutPx;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  // ---------------------------------------------------------------------------
  // Internal Animation Choreography
  // ---------------------------------------------------------------------------

  private animateItemIntoBox(evaluation: WrapEvaluation): void {
    const activeTarget: Phaser.GameObjects.GameObject | null = this.itemSprite?.visible
      ? this.itemSprite
      : this.itemFallbackContainer;

    // Fade out shadow as item lifts
    if (this.itemShadowGfx) {
      const shTween = this.tweens.add({
        targets: this.itemShadowGfx,
        alpha: 0,
        duration: 240,
        ease: 'Quad.easeOut',
      });
      this.activeTweens.push(shTween);
    }

    if (activeTarget) {
      const startX = ITEM_X;
      const startY = ITEM_Y;
      const baseScaleX =
        activeTarget === this.itemSprite && this.itemSprite ? this.itemSprite.scaleX : 1;
      const baseScaleY =
        activeTarget === this.itemSprite && this.itemSprite ? this.itemSprite.scaleY : 1;

      const flyState = { t: 0 };
      const flyTween = this.tweens.add({
        targets: flyState,
        t: 1,
        duration: 380,
        ease: 'Cubic.easeInOut',
        onUpdate: () => {
          const t = flyState.t;
          const arcLift = Math.sin(t * Math.PI) * 115;
          const x = Phaser.Math.Linear(startX, BOX_X, t);
          const y = Phaser.Math.Linear(startY, BOX_Y + 6, t) - arcLift;
          const shrink = 1 - t * 0.34;
          if (activeTarget === this.itemSprite && this.itemSprite) {
            this.itemSprite.setPosition(x, y);
            this.itemSprite.setScale(baseScaleX * shrink, baseScaleY * shrink);
            this.itemSprite.setAngle(Math.sin(t * Math.PI) * -9);
          } else if (this.itemFallbackContainer) {
            this.itemFallbackContainer.setPosition(x, y);
            this.itemFallbackContainer.setScale(shrink);
            this.itemFallbackContainer.setAngle(Math.sin(t * Math.PI) * -9);
          }
        },
        onComplete: () => {
          // Hide item right before lid slams shut
          this.itemSprite?.setVisible(false);
          this.itemFallbackContainer?.setVisible(false);
          this.closeLidAndWrap(evaluation);
        },
      });
      this.activeTweens.push(flyTween);
    } else {
      this.closeLidAndWrap(evaluation);
    }
  }

  private closeLidAndWrap(evaluation: WrapEvaluation): void {
    const lidState = { open: 1 };
    const closeTween = this.tweens.add({
      targets: lidState,
      open: 0,
      duration: 210,
      ease: 'Cubic.easeIn',
      onUpdate: () => {
        this.lidOpenProgress = lidState.open;
        this.renderGiftBox();
      },
      onComplete: () => {
        this.audio.playBoxThump();
        this.cameras.main.shake(120, 0.0045);
        this.emitDustPuffs(BOX_X, BOX_Y + this.currentItem.boxH * 0.42);
        this.liftStringAndWrap(evaluation);
      },
    });
    this.activeTweens.push(closeTween);
  }

  private liftStringAndWrap(evaluation: WrapEvaluation): void {
    this.audio.playRibbonWrap();

    const startX = TRACK_LEFT + this.cutOffsetX;
    const len = Math.max(24, this.cutPx);
    const liftState = { t: 0 };

    const liftTween = this.tweens.add({
      targets: liftState,
      t: 1,
      duration: 260,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        const t = liftState.t;
        this.trackStringAlpha = 1 - t;
        this.renderTrackStrings(0);

        if (this.flyingStringGfx) {
          this.flyingStringGfx.clear();
          const curLen = Phaser.Math.Linear(len, Math.min(len, 160), t);
          const curX = Phaser.Math.Linear(startX, BOX_X - curLen / 2, t);
          const curY = Phaser.Math.Linear(TRACK_Y, BOX_Y, t) - Math.sin(t * Math.PI) * 58;
          const sway = Math.sin(t * Math.PI * 2) * 14 * (1 - t);
          drawPatternedString(this.flyingStringGfx, curX, curY, curLen, this.stringSkin, sway);
        }
      },
      onComplete: () => {
        this.flyingStringGfx?.clear();
        this.animateRibbonWrap(evaluation);
      },
    });
    this.activeTweens.push(liftTween);
  }

  private animateRibbonWrap(evaluation: WrapEvaluation): void {
    const wrapState = { p: 0 };
    const wrapTween = this.tweens.add({
      targets: wrapState,
      p: 1,
      duration: 560,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        this.wrapProgress = wrapState.p;
        if (this.ribbonGfx) {
          drawWrappedRibbonAndBow(
            this.ribbonGfx,
            this.currentItem,
            this.stringSkin,
            evaluation,
            this.wrapProgress,
          );
        }
      },
      onComplete: () => {
        this.showWrapOutcome(evaluation);
      },
    });
    this.activeTweens.push(wrapTween);
  }

  private showWrapOutcome(evaluation: WrapEvaluation): void {
    if (!evaluation.passed) {
      this.audio.playFail();
      this.cameras.main.shake(190, 0.007);
      if (evaluation.isUnderCut) {
        this.emitCrimsonSparks(BOX_X, BOX_Y, 16);
        this.spawnFloatingText(BOX_X, BOX_Y - 108, 'KISA KALDI!', '#ff6e6e', 34);
      } else {
        this.emitCrimsonSparks(BOX_X, BOX_Y, 12);
        this.spawnFloatingText(BOX_X, BOX_Y - 108, 'ÇOK FAZLA İP!', '#ff8b52', 34);
      }
    } else if (evaluation.isPerfect) {
      // %100 MÜKEMMEL! Grand celebration
      this.audio.playPerfect();
      this.activeTimers.push(this.time.delayedCall(120, () => this.audio.playCoin()));
      this.activeTimers.push(this.time.delayedCall(250, () => this.audio.playCoin()));
      this.stampStickerWithBounce();
      this.emitPerfectShockwave(BOX_X, BOX_Y - 6);
      this.emitGoldSparkles(BOX_X, BOX_Y - 10, 30);
      this.activeTimers.push(
        this.time.delayedCall(180, () => this.emitGoldSparkles(BOX_X, BOX_Y - 12, 22)),
      );
      this.spawnFloatingText(BOX_X, BOX_Y - 112, '★ MÜKEMMEL! ★', '#ffe885', 46);
      this.spawnFloatingText(BOX_X, BOX_Y - 68, '%100', '#fff8e0', 30);
    } else if (evaluation.isKilPayi) {
      // %95 – %99.9 KIL PAYI!
      this.audio.playSuccess(true);
      this.activeTimers.push(this.time.delayedCall(120, () => this.audio.playCoin()));
      this.stampStickerWithBounce();
      this.emitRibbonGleamSweep(BOX_X, BOX_Y);
      this.emitGoldSparkles(BOX_X, BOX_Y - 10, 32);
      this.spawnFloatingText(BOX_X, BOX_Y - 108, 'KIL PAYI!', '#ffe07d', 42);
      this.spawnFloatingText(
        BOX_X,
        BOX_Y - 68,
        `%${evaluation.accuracy.toFixed(1)}`,
        '#fff4d6',
        26,
      );
    } else {
      this.audio.playSuccess(false);
      this.activeTimers.push(this.time.delayedCall(110, () => this.audio.playCoin()));
      this.stampStickerWithBounce();
      this.emitGoldSparkles(BOX_X, BOX_Y - 10, 14);
      if (evaluation.isOverCut && evaluation.excessPenaltyCoins > 0) {
        this.spawnFloatingText(BOX_X, BOX_Y - 108, 'Fazla İp!', '#f7b955', 32);
      } else {
        this.spawnFloatingText(BOX_X, BOX_Y - 108, 'HARİKA!', '#b8f0a8', 36);
      }
      this.spawnFloatingText(
        BOX_X,
        BOX_Y - 68,
        `%${evaluation.accuracy.toFixed(1)}`,
        '#fff4d6',
        24,
      );
    }

    this.showTrackCalibration(evaluation);

    const doneTimer = this.time.delayedCall(420, () => {
      this.phase = 'result';
      this.bridge?.onPhaseChange('result', this.cutPx);
      this.bridge?.onWrapComplete(evaluation, this.currentItem);
    });
    this.activeTimers.push(doneTimer);
  }

  private stampStickerWithBounce(): void {
    if (!this.stickerContainer || !this.stickerGfx || this.stickerSkin.shape === 'none') return;
    this.rebuildStickerGraphic();

    const targetX = BOX_X + Math.min(82, this.currentItem.boxW * 0.34);
    const targetY = BOX_Y - Math.min(60, this.currentItem.boxH * 0.28);
    this.stickerContainer.setPosition(targetX, targetY);
    this.stickerContainer.setVisible(true);
    this.stickerContainer.setScale(2.3);
    this.stickerContainer.setAlpha(0);
    this.stickerContainer.setAngle(-18);

    const stampTween = this.tweens.add({
      targets: this.stickerContainer,
      scale: 1,
      alpha: 1,
      angle: 8,
      duration: 280,
      ease: 'Back.easeOut',
    });
    this.activeTweens.push(stampTween);
  }

  // ---------------------------------------------------------------------------
  // Rendering Helpers
  // ---------------------------------------------------------------------------

  private applyTableBackground(): void {
    const key = getTableAssetStem(this.currentTier.tableAsset);
    const hasTex = this.textures.exists(key) && !this.failedTextureKeys.has(key);

    if (this.bgImage) {
      if (hasTex) {
        this.bgImage.setTexture(key);
        this.bgImage.setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT);
        this.bgImage.setVisible(true);
      } else {
        this.bgImage.setVisible(false);
      }
    }

    if (this.bgFallbackGfx) {
      this.bgFallbackGfx.clear();
      const bgColors: Record<ShopTierId, [number, number]> = {
        1: [0x6e4a2e, 0x4f331d],
        2: [0x8b6a4b, 0x624830],
        3: [0xcbb89d, 0xa28c70],
        4: [0x2f282a, 0x1a1518],
      };
      const [base, plank] = bgColors[this.currentTierId];
      this.bgFallbackGfx.fillStyle(base, 1);
      this.bgFallbackGfx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.bgFallbackGfx.fillStyle(plank, 0.35);
      for (let y = 0; y < LOGICAL_HEIGHT; y += 90) {
        this.bgFallbackGfx.fillRect(0, y, LOGICAL_WIDTH, 4);
      }
    }
  }

  private drawWarmVignette(): void {
    if (!this.vignetteGfx) return;
    const g = this.vignetteGfx;
    g.clear();
    // Subtle dark edge borders so workbench focus feels cozy and cinematic
    g.fillStyle(0x160c06, 0.14);
    g.fillRect(0, 0, LOGICAL_WIDTH, 56);
    g.fillStyle(0x160c06, 0.22);
    g.fillRect(0, LOGICAL_HEIGHT - 68, LOGICAL_WIDTH, 68);
    g.fillStyle(0x160c06, 0.12);
    g.fillRect(0, 0, 48, LOGICAL_HEIGHT);
    g.fillRect(LOGICAL_WIDTH - 48, 0, 48, LOGICAL_HEIGHT);
    // Warm overhead soft spotlight wash between item and box
    g.fillStyle(0xffe9c2, 0.06);
    g.fillEllipse(565, 255, 760, 390);
  }

  private drawCuttingTrack(): void {
    if (!this.trackGfx) return;
    const g = this.trackGfx;
    g.clear();

    const padLeft = 22;
    const padRight = 30;
    const railX = TRACK_LEFT - padLeft;
    const railW = MAX_CUT_PX + padLeft + padRight;
    const railH = 54;
    const railY = TRACK_Y - railH / 2;

    const accent = this.isSpecialOrder ? 0xf5cc62 : hexToNum(this.currentTier.accentColor);
    const isLuxury = this.currentTierId === 4 || this.isSpecialOrder;

    // Soft cast shadow of workbench guide mat
    g.fillStyle(0x140a04, 0.34);
    g.fillRoundedRect(railX + 3, railY + 6, railW, railH, 16);

    // Carved wooden / marble recessed cutting bed
    g.fillStyle(isLuxury ? 0x262124 : 0x452b18, 0.78);
    g.fillRoundedRect(railX, railY, railW, railH, 15);
    g.lineStyle(2.2, accent, 0.58);
    g.strokeRoundedRect(railX, railY, railW, railH, 15);

    // Inner shallow groove along string path (NO ruler numbers or target hints!)
    g.fillStyle(0x1c1108, 0.42);
    g.fillRoundedRect(TRACK_LEFT - 4, TRACK_Y - 5, MAX_CUT_PX + 12, 10, 5);

    // Subtle unnumbered brass decorative studs purely for woodcraft warmth
    g.fillStyle(accent, 0.36);
    for (let x = TRACK_LEFT + 90; x <= TRACK_LEFT + MAX_CUT_PX - 60; x += 180) {
      g.fillCircle(x, railY + 10, 2);
      g.fillCircle(x, railY + railH - 10, 2);
    }

    // Small subtle brass start notch marking x = TRACK_LEFT
    g.fillStyle(0xefc86e, 0.95);
    g.fillRect(TRACK_LEFT - 2, TRACK_Y - 19, 4, 38);
    g.fillStyle(0xfff1c4, 0.75);
    g.fillTriangle(
      TRACK_LEFT - 6,
      TRACK_Y - 24,
      TRACK_LEFT + 6,
      TRACK_Y - 24,
      TRACK_LEFT,
      TRACK_Y - 16,
    );

    // Subtle end bumper at TRACK_LEFT + MAX_CUT_PX
    g.fillStyle(accent, 0.65);
    g.fillRoundedRect(TRACK_LEFT + MAX_CUT_PX - 1, TRACK_Y - 16, 4, 32, 2);
  }

  private updateFirstJobHint(show: boolean): void {
    if (this.trackHintTween) {
      this.trackHintTween.stop();
      this.trackHintTween = null;
    }
    if (!this.trackHintGfx) return;
    this.trackHintGfx.clear();
    if (!show) return;

    const g = this.trackHintGfx;
    g.setX(0);
    g.setAlpha(0.9);
    g.lineStyle(3, 0xffe49c, 0.9);
    for (let i = 0; i < 3; i++) {
      const x = TRACK_LEFT + 38 + i * 24;
      g.beginPath();
      g.moveTo(x - 7, TRACK_Y - 9);
      g.lineTo(x + 4, TRACK_Y);
      g.lineTo(x - 7, TRACK_Y + 9);
      g.strokePath();
    }

    this.trackHintTween = this.tweens.add({
      targets: g,
      alpha: 0.25,
      x: 16,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private renderItemVisual(): void {
    const key = `item_${this.currentItem.id}`;
    const hasTex =
      this.textures.exists(key) &&
      this.textures.get(key).key !== '__MISSING' &&
      !this.failedTextureKeys.has(key);

    if (this.itemSprite && hasTex) {
      this.itemSprite.setTexture(key);
      this.itemSprite.setPosition(ITEM_X, ITEM_Y);
      this.itemSprite.setAngle(0);
      this.itemSprite.setScale(1);
      this.itemSprite.setVisible(true);

      const frame = this.textures.getFrame(key);
      const texW = Math.max(1, frame?.realWidth ?? this.itemSprite.width);
      const texH = Math.max(1, frame?.realHeight ?? this.itemSprite.height);

      const boxDiag = Math.hypot(this.currentItem.boxW, this.currentItem.boxH);
      const maxDim = Phaser.Math.Clamp(Math.round(boxDiag * 0.78), 112, 164);
      const maxH = 148;
      const scale = Math.min(maxDim / texW, maxH / texH);
      this.itemSprite.setScale(scale);

      const dispW = texW * scale;
      const dispH = texH * scale;
      if (this.itemShadowGfx) {
        this.itemShadowGfx.clear();
        this.itemShadowGfx.setAlpha(1);
        const shW = Math.max(76, dispW * 0.72);
        const shH = Math.max(24, dispH * 0.24);
        const shY = ITEM_Y + dispH * 0.44;
        this.itemShadowGfx.fillStyle(0x160a04, 0.34);
        this.itemShadowGfx.fillEllipse(ITEM_X + 6, shY, shW, shH);
        this.itemShadowGfx.fillStyle(0x160a04, 0.16);
        this.itemShadowGfx.fillEllipse(ITEM_X + 6, shY + 2, shW * 1.15, shH * 1.15);
      }

      this.itemFallbackContainer?.setVisible(false);
    } else {
      if (this.itemShadowGfx) {
        this.itemShadowGfx.clear();
        this.itemShadowGfx.setAlpha(1);
        const shW = Math.min(180, Math.max(90, this.currentItem.boxW * 0.8));
        const shH = Math.min(62, Math.max(30, this.currentItem.boxH * 0.3));
        this.itemShadowGfx.fillStyle(0x160a04, 0.34);
        this.itemShadowGfx.fillEllipse(ITEM_X + 6, ITEM_Y + 68, shW, shH);
        this.itemShadowGfx.fillStyle(0x160a04, 0.16);
        this.itemShadowGfx.fillEllipse(ITEM_X + 6, ITEM_Y + 70, shW * 1.15, shH * 1.15);
      }
      this.itemSprite?.setVisible(false);
      this.buildFallbackItemGraphic();
    }
  }

  private buildFallbackItemGraphic(): void {
    if (!this.itemFallbackContainer) return;
    this.itemFallbackContainer.removeAll(true);
    this.itemFallbackContainer.setPosition(ITEM_X, ITEM_Y);
    this.itemFallbackContainer.setScale(1);
    this.itemFallbackContainer.setAngle(0);
    this.itemFallbackContainer.setVisible(true);

    const pal = BOX_THEMES[this.currentTier.boxTheme];
    const g = this.add.graphics();
    const w = Math.min(185, Math.max(105, this.currentItem.boxW * 0.78));
    const h = Math.min(185, Math.max(105, this.currentItem.boxH * 0.78));

    g.fillStyle(pal.lidTopHighlight, 0.96);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.lineStyle(4, pal.edgeStroke, 0.85);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.fillStyle(pal.cornerAccent, 0.45);
    g.fillCircle(-w * 0.18, -h * 0.18, 22);

    const label = this.add
      .text(0, 0, this.currentItem.name, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#3a2414',
        align: 'center',
        wordWrap: { width: w - 24 },
      })
      .setOrigin(0.5);

    this.itemFallbackContainer.add([g, label]);
  }

  private renderGiftBox(): void {
    if (!this.boxBaseGfx || !this.boxLidGfx) return;
    this.boxBaseGfx.clear();
    this.boxLidGfx.clear();
    const boxTheme = this.isSpecialOrder ? 'luxury_velvet' : this.currentTier.boxTheme;
    drawGiftBoxBase(this.boxBaseGfx, this.currentItem, boxTheme);
    drawGiftBoxLid(
      this.boxLidGfx,
      this.currentItem,
      boxTheme,
      this.lidOpenProgress,
    );
  }

  private rebuildSpoolAndScissors(): void {
    if (this.spoolContainer) {
      drawTwineSpool(this.spoolContainer, this.stringSkin);
    }
    if (this.scissorContainer) {
      drawScissors(this.scissorContainer, this.scissorSkin, this.scissorAngleRad);
    }
  }

  private rebuildStickerGraphic(): void {
    if (!this.stickerGfx) return;
    drawStickerStamp(this.stickerGfx, this.stickerSkin);
  }

  private renderTrackStrings(swayOffset: number): void {
    if (this.leadStringGfx) {
      this.leadStringGfx.clear();
      // Always show taut lead string exiting spool to the start notch
      drawPatternedString(this.leadStringGfx, SPOOL_X + 26, TRACK_Y, TRACK_LEFT - (SPOOL_X + 26), this.stringSkin, 0);
    }

    if (this.trackStringGfx) {
      this.trackStringGfx.clear();
      this.trackStringGfx.setAlpha(this.trackStringAlpha);
      if (this.cutPx > 1) {
        drawPatternedString(
          this.trackStringGfx,
          TRACK_LEFT + this.cutOffsetX,
          TRACK_Y,
          this.cutPx,
          this.stringSkin,
          swayOffset,
        );
      }
    }
  }

  private updateScissorsTransform(): void {
    if (!this.scissorContainer) return;
    this.scissorContainer.setPosition(TRACK_LEFT + this.cutPx, TRACK_Y);
    drawScissors(this.scissorContainer, this.scissorSkin, this.scissorAngleRad);
  }

  // ---------------------------------------------------------------------------
  // Procedural Particles & Callouts
  // ---------------------------------------------------------------------------

  private emitFiberBurst(x: number, y: number): void {
    if (!this.fxLayer) return;
    const primary = hexToNum(this.stringSkin.primaryColor);
    const secondary = hexToNum(this.stringSkin.secondaryColor);

    for (let i = 0; i < 10; i++) {
      const bit = this.add.graphics();
      const col = i % 2 === 0 ? primary : secondary;
      bit.lineStyle(2.2, col, 1);
      bit.beginPath();
      bit.moveTo(-4, 0);
      bit.lineTo(4, 0);
      bit.strokePath();
      bit.setPosition(x, y);
      bit.setAngle(Phaser.Math.Between(0, 180));
      this.fxLayer.add(bit);

      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.Between(20, 62);
      const tw = this.tweens.add({
        targets: bit,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + 14,
        alpha: 0,
        angle: bit.angle + Phaser.Math.Between(-120, 120),
        duration: Phaser.Math.Between(260, 440),
        ease: 'Quad.easeOut',
        onComplete: () => bit.destroy(),
      });
      this.activeTweens.push(tw);
    }
  }

  private emitDustPuffs(x: number, y: number): void {
    if (!this.fxLayer) return;
    for (let i = 0; i < 8; i++) {
      const puff = this.add.graphics();
      puff.fillStyle(0xf5e8d0, 0.45);
      puff.fillCircle(0, 0, Phaser.Math.Between(7, 14));
      const side = i % 2 === 0 ? -1 : 1;
      puff.setPosition(x + side * Phaser.Math.Between(18, 68), y);
      this.fxLayer.add(puff);

      const tw = this.tweens.add({
        targets: puff,
        x: puff.x + side * Phaser.Math.Between(18, 52),
        y: puff.y + Phaser.Math.Between(6, 22),
        scale: 1.8,
        alpha: 0,
        duration: Phaser.Math.Between(340, 520),
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
      this.activeTweens.push(tw);
    }
  }

  private emitGoldSparkles(x: number, y: number, count: number): void {
    if (!this.fxLayer) return;
    const palette = [0xffe07d, 0xf8c34c, 0xfff5d4, 0xe8a73d];
    for (let i = 0; i < count; i++) {
      const sp = this.add.graphics();
      const col = palette[i % palette.length];
      sp.fillStyle(col, 1);
      if (i % 3 === 0) {
        // Tiny 4-point sparkle star
        sp.beginPath();
        sp.moveTo(0, -8);
        sp.lineTo(2.4, -2.4);
        sp.lineTo(8, 0);
        sp.lineTo(2.4, 2.4);
        sp.lineTo(0, 8);
        sp.lineTo(-2.4, 2.4);
        sp.lineTo(-8, 0);
        sp.lineTo(-2.4, -2.4);
        sp.closePath();
        sp.fillPath();
      } else {
        sp.fillRoundedRect(-4.5, -2.5, 9, 5, 1.5);
      }
      sp.setPosition(x, y);
      this.fxLayer.add(sp);

      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.Between(55, 165);
      const tw = this.tweens.add({
        targets: sp,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist - 18,
        angle: Phaser.Math.Between(-240, 240),
        scale: Phaser.Math.FloatBetween(0.3, 1.15),
        alpha: 0,
        duration: Phaser.Math.Between(520, 920),
        ease: 'Cubic.easeOut',
        onComplete: () => sp.destroy(),
      });
      this.activeTweens.push(tw);
    }
  }

  private emitCrimsonSparks(x: number, y: number, count: number): void {
    if (!this.fxLayer) return;
    for (let i = 0; i < count; i++) {
      const sp = this.add.graphics();
      sp.fillStyle(i % 2 === 0 ? 0xff5a5a : 0xffaa66, 1);
      sp.fillCircle(0, 0, Phaser.Math.Between(3, 5));
      sp.setPosition(x, y);
      this.fxLayer.add(sp);

      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.Between(36, 108);
      const tw = this.tweens.add({
        targets: sp,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + 14,
        alpha: 0,
        scale: 0.4,
        duration: Phaser.Math.Between(320, 560),
        ease: 'Quad.easeOut',
        onComplete: () => sp.destroy(),
      });
      this.activeTweens.push(tw);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    message: string,
    color: string,
    fontSize: number,
  ): void {
    if (!this.fxLayer) return;
    const txt = this.add
      .text(x, y, message, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color,
        stroke: '#241309',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScale(0.7);
    this.fxLayer.add(txt);

    const tw = this.tweens.add({
      targets: txt,
      y: y - 34,
      scale: 1.05,
      alpha: 0,
      duration: 1250,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
    this.activeTweens.push(tw);
  }

  private emitPerfectShockwave(x: number, y: number): void {
    if (!this.fxLayer) return;
    // Two expanding golden-ivory halo rings
    [0, 140].forEach((delay, idx) => {
      const ring = this.add.graphics();
      ring.setPosition(x, y);
      this.fxLayer?.add(ring);

      const state = { r: 24, a: 0.95 };
      const tw = this.tweens.add({
        targets: state,
        r: idx === 0 ? 185 : 145,
        a: 0,
        delay,
        duration: 620,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          ring.clear();
          ring.lineStyle(idx === 0 ? 6 : 3.5, idx === 0 ? 0xffe685 : 0xfff7dc, state.a);
          ring.strokeCircle(0, 0, state.r);
        },
        onComplete: () => ring.destroy(),
      });
      this.activeTweens.push(tw);
    });
  }

  private emitRibbonGleamSweep(x: number, y: number): void {
    if (!this.fxLayer) return;
    const gleam = this.add.graphics();
    gleam.fillStyle(0xffe89c, 0.48);
    gleam.fillRoundedRect(-12, -90, 24, 180, 12);
    gleam.setPosition(x - 110, y);
    gleam.setAngle(22);
    this.fxLayer.add(gleam);

    const tw = this.tweens.add({
      targets: gleam,
      x: x + 110,
      alpha: 0,
      duration: 460,
      ease: 'Cubic.easeOut',
      onComplete: () => gleam.destroy(),
    });
    this.activeTweens.push(tw);
  }

  private clearChalk(): void {
    if (this.chalkActiveTween) {
      this.chalkActiveTween.stop();
      this.chalkActiveTween = null;
    }
    if (this.chalkTraceTween) {
      this.chalkTraceTween.stop();
      this.chalkTraceTween = null;
    }
    if (this.chalkHoldTimer) {
      this.chalkHoldTimer.remove(false);
      this.chalkHoldTimer = null;
    }
    this.chalkGfx?.clear();
    this.chalkGfx?.setAlpha(1);
    this.chalkLabels?.removeAll(true);
    this.chalkLabels?.setAlpha(1);
    this.chalkTraceGfx?.clear();
    this.chalkTraceGfx?.setAlpha(1);
  }

  private clearCalibration(): void {
    this.calibrationGfx?.clear();
    this.calibrationLabels?.removeAll(true);
  }

  private drawChalkGeometry(progress: number): void {
    const g = this.chalkGfx;
    if (!g) return;
    g.clear();
    this.chalkLabels?.removeAll(true);

    const stage = resolveChalkStage(this.currentTierId, this.totalJobs);
    if (stage.mode === 'none') return;

    const requiredPx = calculateRequiredStringPx(this.currentItem);
    const targetX = TRACK_LEFT + requiredPx;
    const chalkColor = 0xfff6e2;
    const chalkSoft = 0xf5e7c4;

    if (stage.mode === 'full') {
      const currentEndX = TRACK_LEFT + requiredPx * progress;
      g.lineStyle(9, chalkSoft, 0.16);
      g.beginPath();
      g.moveTo(TRACK_LEFT, TRACK_Y);
      g.lineTo(currentEndX, TRACK_Y);
      g.strokePath();

      g.lineStyle(3.2, chalkColor, 0.88);
      const dashLen = 12;
      const gapLen = 8;
      let cursor = TRACK_LEFT + 4;
      while (cursor < currentEndX - 2) {
        const segEnd = Math.min(currentEndX, cursor + dashLen);
        const jitterY = Math.sin(cursor * 0.17) * 0.9;
        g.beginPath();
        g.moveTo(cursor, TRACK_Y + jitterY);
        g.lineTo(segEnd, TRACK_Y - jitterY * 0.6);
        g.strokePath();
        cursor += dashLen + gapLen;
      }

      if (progress >= 0.88) {
        const tickAlpha = Phaser.Math.Clamp((progress - 0.88) / 0.12, 0, 1);

        if (stage.showToleranceBrackets) {
          const tolPx = requiredPx * 0.035;
          const leftTol = TRACK_LEFT + Math.max(8, requiredPx - tolPx);
          const rightTol = TRACK_LEFT + Math.min(MAX_CUT_PX, requiredPx + tolPx);
          g.fillStyle(0xb9e5c5, 0.16 * tickAlpha);
          g.fillRect(leftTol, TRACK_Y - 14, rightTol - leftTol, 28);
          g.lineStyle(1.8, 0xb9e5c5, 0.58 * tickAlpha);
          g.beginPath();
          g.moveTo(leftTol, TRACK_Y - 11);
          g.lineTo(leftTol, TRACK_Y + 11);
          g.moveTo(rightTol, TRACK_Y - 11);
          g.lineTo(rightTol, TRACK_Y + 11);
          g.strokePath();
        }

        g.lineStyle(5, chalkSoft, 0.28 * tickAlpha);
        g.beginPath();
        g.moveTo(targetX, TRACK_Y - 18);
        g.lineTo(targetX, TRACK_Y + 18);
        g.strokePath();

        g.lineStyle(2.8, chalkColor, 0.96 * tickAlpha);
        g.beginPath();
        g.moveTo(targetX, TRACK_Y - 17);
        g.lineTo(targetX, TRACK_Y + 17);
        g.strokePath();

        const dy = TRACK_Y - 22;
        g.fillStyle(chalkColor, 0.96 * tickAlpha);
        g.beginPath();
        g.moveTo(targetX, dy - 5);
        g.lineTo(targetX + 5, dy);
        g.lineTo(targetX, dy + 5);
        g.lineTo(targetX - 5, dy);
        g.closePath();
        g.fillPath();
      }
    } else if (stage.mode === 'blur_zone') {
      // Soft feathered chalk cloud spanning ±14% around target — NO exact center line!
      const halfZone = Math.max(26, requiredPx * 0.14);
      const zoneLeft = Math.max(TRACK_LEFT + 6, targetX - halfZone);
      const zoneRight = Math.min(TRACK_LEFT + MAX_CUT_PX - 4, targetX + halfZone);
      const zoneW = Math.max(12, zoneRight - zoneLeft);
      const drawAlpha = progress;

      // Multi-layered soft misty cloud bands
      g.fillStyle(chalkSoft, 0.08 * drawAlpha);
      g.fillRoundedRect(zoneLeft - 8, TRACK_Y - 20, zoneW + 16, 40, 20);
      g.fillStyle(chalkColor, 0.14 * drawAlpha);
      g.fillRoundedRect(zoneLeft, TRACK_Y - 16, zoneW, 32, 16);
      g.fillStyle(chalkColor, 0.22 * drawAlpha);
      g.fillRoundedRect(zoneLeft + zoneW * 0.14, TRACK_Y - 11, zoneW * 0.72, 22, 11);

      // Gentle stippled chalk dust specs across the zone (deterministic pattern)
      g.fillStyle(chalkColor, 0.42 * drawAlpha);
      const dustCount = 16;
      for (let i = 0; i < dustCount; i++) {
        const u = (i + 0.5) / dustCount;
        const dx = zoneLeft + zoneW * u;
        const dy = TRACK_Y + Math.sin(i * 2.7) * 11;
        g.fillCircle(dx, dy, i % 3 === 0 ? 2.2 : 1.5);
      }

      // Faint leading trail to the zone start
      const trailEnd = TRACK_LEFT + (zoneLeft - TRACK_LEFT) * progress;
      g.lineStyle(2.2, chalkSoft, 0.36 * drawAlpha);
      let cursor = TRACK_LEFT + 4;
      while (cursor < trailEnd - 4) {
        g.beginPath();
        g.moveTo(cursor, TRACK_Y);
        g.lineTo(Math.min(trailEnd, cursor + 10), TRACK_Y);
        g.strokePath();
        cursor += 20;
      }
    } else if (stage.mode === 'half') {
      // Half-perimeter chalk mark (exact 0.5x) with bold ×2 chalk badge!
      const halfPx = requiredPx * 0.5;
      const halfX = TRACK_LEFT + halfPx;
      const currentEndX = TRACK_LEFT + halfPx * progress;

      g.lineStyle(8, chalkSoft, 0.18);
      g.beginPath();
      g.moveTo(TRACK_LEFT, TRACK_Y);
      g.lineTo(currentEndX, TRACK_Y);
      g.strokePath();

      g.lineStyle(3.2, chalkColor, 0.9);
      const dashLen = 11;
      const gapLen = 7;
      let cursor = TRACK_LEFT + 4;
      while (cursor < currentEndX - 2) {
        const segEnd = Math.min(currentEndX, cursor + dashLen);
        g.beginPath();
        g.moveTo(cursor, TRACK_Y);
        g.lineTo(segEnd, TRACK_Y);
        g.strokePath();
        cursor += dashLen + gapLen;
      }

      if (progress >= 0.85) {
        const tickAlpha = Phaser.Math.Clamp((progress - 0.85) / 0.15, 0, 1);
        g.lineStyle(3.2, chalkColor, 0.96 * tickAlpha);
        g.beginPath();
        g.moveTo(halfX, TRACK_Y - 17);
        g.lineTo(halfX, TRACK_Y + 17);
        g.strokePath();

        if (this.chalkLabels) {
          const badge = this.add
            .text(halfX, TRACK_Y - 30, '×2', {
              fontFamily: 'system-ui, -apple-system, sans-serif',
              fontSize: '13px',
              fontStyle: 'bold',
              color: '#241710',
              backgroundColor: '#fff3d1',
              padding: { x: 6, y: 2 },
            })
            .setOrigin(0.5)
            .setAlpha(tickAlpha);
          this.chalkLabels.add(badge);
        }
      }
    }
  }

  private drawChalkGuideArc(targetX: number): void {
    const g = this.chalkTraceGfx;
    if (!g) return;
    g.clear();
    g.setAlpha(0.75);

    const startX = BOX_X;
    const startY = BOX_Y + this.currentItem.boxH * 0.5 + 8;
    const endX = targetX;
    const endY = TRACK_Y - 28;
    const ctrlX = (startX + endX) * 0.5 + 32;
    const ctrlY = (startY + endY) * 0.5;

    const steps = 18;
    g.fillStyle(0xfff6e2, 0.85);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const inv = 1 - t;
      const px = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
      const py = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
      g.fillCircle(px, py, i === steps ? 3 : 2.1);
    }

    this.chalkTraceTween = this.tweens.add({
      targets: g,
      alpha: 0,
      delay: 140,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => {
        g.clear();
        this.chalkTraceTween = null;
      },
    });
  }

  private emitChalkDustSpecs(x: number, y: number): void {
    if (!this.fxLayer) return;
    for (let i = 0; i < 6; i++) {
      const dot = this.add.graphics();
      dot.fillStyle(0xfff6e2, 0.78);
      dot.fillCircle(0, 0, Phaser.Math.FloatBetween(1.8, 3.2));
      dot.setPosition(x + Phaser.Math.Between(-5, 5), y + Phaser.Math.Between(-10, 10));
      this.fxLayer.add(dot);

      const tw = this.tweens.add({
        targets: dot,
        x: dot.x + Phaser.Math.Between(-16, 16),
        y: dot.y + Phaser.Math.Between(-14, 14),
        alpha: 0,
        scale: 0.4,
        duration: Phaser.Math.Between(280, 460),
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      });
      this.activeTweens.push(tw);
    }
  }

  private playChalkPreview(): void {
    this.clearChalk();
    this.clearCalibration();
    this.chalkRevealedForOrder = true;
    this.chalkSketchProgress = 0;

    if (this.isSpecialOrder) {
      return;
    }

    const stage = resolveChalkStage(this.currentTierId, this.totalJobs);
    if (stage.mode === 'none') {
      return;
    }

    const requiredPx = calculateRequiredStringPx(this.currentItem);
    const visualTargetX =
      stage.mode === 'half' ? TRACK_LEFT + requiredPx * 0.5 : TRACK_LEFT + requiredPx;

    this.audio.playChalkSketch();
    this.drawChalkGuideArc(visualTargetX);

    const sketchState = { p: 0 };
    this.chalkActiveTween = this.tweens.add({
      targets: sketchState,
      p: 1,
      duration: 320,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        this.chalkSketchProgress = sketchState.p;
        this.drawChalkGeometry(sketchState.p);
      },
      onComplete: () => {
        this.chalkSketchProgress = 1;
        this.drawChalkGeometry(1);
        this.emitChalkDustSpecs(visualTargetX, TRACK_Y);

        if (stage.holdMs !== null) {
          this.chalkHoldTimer = this.time.delayedCall(stage.holdMs, () => {
            this.chalkHoldTimer = null;
            this.fadeOutChalk(stage.fadeMs);
          });
        } else {
          // Apprentice orders stay gently breathing until player holds İP ÇEK
          this.startApprenticeChalkBreath();
        }
      },
    });
  }

  private startApprenticeChalkBreath(): void {
    if (!this.chalkGfx) return;
    this.chalkGfx.setAlpha(0.92);
    this.chalkActiveTween = this.tweens.add({
      targets: this.chalkGfx,
      alpha: 0.68,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private restoreApprenticeChalk(): void {
    this.clearChalk();
    this.chalkSketchProgress = 1;
    this.drawChalkGeometry(1);
    this.startApprenticeChalkBreath();
  }

  private fadeOutChalk(durationMs: number): void {
    if (this.chalkHoldTimer) {
      this.chalkHoldTimer.remove(false);
      this.chalkHoldTimer = null;
    }
    if (this.chalkActiveTween) {
      this.chalkActiveTween.stop();
      this.chalkActiveTween = null;
    }
    if (!this.chalkGfx || this.chalkSketchProgress <= 0) return;

    const targets: Phaser.GameObjects.GameObject[] = [this.chalkGfx];
    if (this.chalkLabels) targets.push(this.chalkLabels);

    this.chalkActiveTween = this.tweens.add({
      targets,
      alpha: 0,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.chalkGfx?.clear();
        this.chalkLabels?.removeAll(true);
        this.chalkActiveTween = null;
      },
    });
  }

  private showTrackCalibration(evaluation: WrapEvaluation): void {
    this.clearCalibration();
    const g = this.calibrationGfx;
    const labels = this.calibrationLabels;
    if (!g || !labels) return;

    const reqX = TRACK_LEFT + Math.min(MAX_CUT_PX, evaluation.requiredPx);
    const cutX = TRACK_LEFT + Math.min(MAX_CUT_PX, evaluation.cutPx);
    const bandLeft = Math.min(reqX, cutX);
    const bandW = Math.max(0, Math.abs(cutX - reqX));

    const cutColor = evaluation.passed ? 0xe0b45a : 0xd95a52;
    const cutTextColor = evaluation.passed ? '#f8d98c' : '#ff9a94';
    const targetColor = 0x8ad8a0;

    // Shaded error delta band between required & player cut
    if (bandW > 2) {
      g.fillStyle(evaluation.passed ? 0xe0b45a : 0xd95a52, 0.28);
      g.fillRect(bandLeft, TRACK_Y - 12, bandW, 24);
    }

    // Target line + diamond pip
    g.lineStyle(3, targetColor, 0.96);
    g.beginPath();
    g.moveTo(reqX, TRACK_Y - 22);
    g.lineTo(reqX, TRACK_Y + 22);
    g.strokePath();

    g.fillStyle(targetColor, 1);
    g.beginPath();
    g.moveTo(reqX, TRACK_Y - 29);
    g.lineTo(reqX + 5, TRACK_Y - 24);
    g.lineTo(reqX, TRACK_Y - 19);
    g.lineTo(reqX - 5, TRACK_Y - 24);
    g.closePath();
    g.fillPath();

    // Player cut line
    g.lineStyle(3, cutColor, 0.98);
    g.beginPath();
    g.moveTo(cutX, TRACK_Y - 20);
    g.lineTo(cutX, TRACK_Y + 20);
    g.strokePath();

    const makeChip = (x: number, y: number, text: string, color: string) => {
      const lbl = this.add
        .text(x, y, text, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color,
          backgroundColor: '#241710',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5);
      return lbl;
    };

    // Place labels cleanly so they never overlap each other when close
    const tooClose = Math.abs(cutX - reqX) < 58;
    const reqY = TRACK_Y - 38;
    const cutY = tooClose ? TRACK_Y + 38 : TRACK_Y - 38;

    labels.add(makeChip(reqX, reqY, 'Hedef', '#b4f0c5'));
    labels.add(makeChip(cutX, cutY, 'Kesim', cutTextColor));

    g.setAlpha(0);
    labels.setAlpha(0);
    const calTw = this.tweens.add({
      targets: [g, labels],
      alpha: 1,
      duration: 240,
      ease: 'Quad.easeOut',
    });
    this.activeTweens.push(calTw);
  }

  private clearTransientEffects(): void {
    this.clearChalk();
    this.clearCalibration();

    for (const tw of this.activeTweens) {
      tw.stop();
    }
    this.activeTweens = [];

    for (const timer of this.activeTimers) {
      timer.remove(false);
    }
    this.activeTimers = [];

    this.fxLayer?.removeAll(true);
  }
}
