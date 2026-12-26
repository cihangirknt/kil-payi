import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';
import Phaser from 'phaser';
import { getTierConfig, pickNextItem, SHOP_TIERS } from './data/catalog';
import { KilPayiScene, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './game/KilPayiScene';
import { computeOverallAccuracy } from './systems/accuracyEngine';
import { resolveChalkStage } from './systems/chalkRules';
import {
  formatCountdown,
  grantOneLife,
  LIFE_COIN_COST,
  MAX_LIVES,
  syncLives,
} from './systems/livesManager';
import { NotificationService } from './systems/notifications';
import { BillingService } from './systems/services';
import {
  getSpecialOrderStatus,
  pickSpecialOrderItem,
} from './systems/specialOrder';
import {
  applyWrapResult,
  loadProfile,
  purchaseOrEquipScissor,
  purchaseOrEquipSticker,
  purchaseOrEquipString,
  purchaseOrEquipTier,
  saveProfile,
} from './systems/storeState';
import type {
  ChalkStageInfo,
  GameBridge,
  GamePhase,
  ItemConfig,
  PlayerProfile,
  ShopTab,
  ShopTierId,
  SpecialOrderStatus,
  WrapEvaluation,
} from './types/game';
import { ControlsOverlay } from './ui/ControlsOverlay';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { LeaderboardModal } from './ui/LeaderboardModal';
import { LivesModal } from './ui/LivesModal';
import { PortraitGuard } from './ui/PortraitGuard';
import { ResultModal } from './ui/ResultModal';
import { RuleChangeModal } from './ui/RuleChangeModal';
import { ShopModal } from './ui/ShopModal';
import { SpecialOrderModal } from './ui/SpecialOrderModal';
import { TitleScreen } from './ui/TitleScreen';
import { TopHud } from './ui/TopHud';

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [screen, setScreen] = useState<'title' | 'workshop'>('title');
  const [phase, setPhase] = useState<GamePhase>('idle_ready');
  const [currentItem, setCurrentItem] = useState<ItemConfig>(() =>
    pickNextItem(profile.shopTier, profile.totalJobs)
  );
  const [lastResult, setLastResult] = useState<{
    evaluation: WrapEvaluation;
    item: ItemConfig;
  } | null>(null);

  const [shopOpen, setShopOpen] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<ShopTab>('tiers');
  const [shopStatus, setShopStatus] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [livesOpen, setLivesOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [specialModalOpen, setSpecialModalOpen] = useState(false);
  const [simulatedSpecialHour, setSimulatedSpecialHour] = useState(false);
  const [isPlayingSpecial, setIsPlayingSpecial] = useState(false);
  const [specialOrderIndex, setSpecialOrderIndex] = useState(0);
  const [specialVipNote, setSpecialVipNote] = useState<string | null>(null);
  const [specialStatus, setSpecialStatus] = useState<SpecialOrderStatus>(() =>
    getSpecialOrderStatus(new Date(), false)
  );
  const [notifToast, setNotifToast] = useState<{ title: string; body: string } | null>(null);
  const [ruleAnnouncement, setRuleAnnouncement] = useState<ChalkStageInfo | null>(null);
  const pendingTierUpgradeRef = useRef<boolean>(false);
  const simulatedSpecialRef = useRef<boolean>(false);
  const isPlayingSpecialRef = useRef<boolean>(false);
  simulatedSpecialRef.current = simulatedSpecialHour;
  isPlayingSpecialRef.current = isPlayingSpecial;

  const [msUntilNextLife, setMsUntilNextLife] = useState<number>(() => {
    return syncLives(profile.lives, profile.lastLifeRegenAt, Date.now()).msUntilNextLife;
  });

  const phaserHostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<KilPayiScene | null>(null);
  const profileRef = useRef<PlayerProfile>(profile);
  const phaseRef = useRef<GamePhase>(phase);
  const screenRef = useRef<'title' | 'workshop'>(screen);
  const initialItemRef = useRef<ItemConfig>(currentItem);
  const spaceHoldingRef = useRef<boolean>(false);

  profileRef.current = profile;
  phaseRef.current = phase;
  screenRef.current = screen;

  const commitProfile = useCallback((next: PlayerProfile) => {
    profileRef.current = next;
    setProfile(next);
    saveProfile(next);
  }, []);

  const showSpecialToast = useCallback((title: string, body: string) => {
    setNotifToast({ title, body });
  }, []);

  // Native Android/iOS startup hooks: lock landscape, immersive status bar, daily 18:00 reminder
  useEffect(() => {
    const refreshScale = () => {
      gameRef.current?.scale.refresh();
    };
    window.addEventListener('resize', refreshScale);
    window.addEventListener('orientationchange', refreshScale);

    let delayedTimer: number | undefined;
    if (Capacitor.isNativePlatform()) {
      ScreenOrientation.lock({ orientation: 'landscape' }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#2A1D15' }).catch(() => {});
      StatusBar.hide().catch(() => {});
      if (profileRef.current.specialNotificationEnabled) {
        NotificationService.scheduleDaily1800Notification().catch(() => {});
      }
      delayedTimer = window.setTimeout(refreshScale, 350);
    }

    return () => {
      window.removeEventListener('resize', refreshScale);
      window.removeEventListener('orientationchange', refreshScale);
      if (delayedTimer !== undefined) {
        window.clearTimeout(delayedTimer);
      }
    };
  }, []);

  // Schedule daily 18:00 local notification when toggled on native Capacitor devices
  useEffect(() => {
    if (profile.specialNotificationEnabled && NotificationService.hasNativeLocalNotifications()) {
      NotificationService.scheduleDaily1800Notification().catch(() => {});
    }
  }, [profile.specialNotificationEnabled]);

  // Tick life regeneration + 18:00 Special Order window every 1000ms
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const current = profileRef.current;
      const synced = syncLives(current.lives, current.lastLifeRegenAt, nowMs);
      setMsUntilNextLife(synced.msUntilNextLife);

      const nextSpecial = getSpecialOrderStatus(now, simulatedSpecialRef.current);
      setSpecialStatus(nextSpecial);

      let updatedProfile = current;
      let dirty = false;

      if (
        synced.lives !== current.lives ||
        synced.lastLifeRegenAt !== current.lastLifeRegenAt
      ) {
        updatedProfile = {
          ...updatedProfile,
          lives: synced.lives,
          lastLifeRegenAt: synced.lastLifeRegenAt,
        };
        dirty = true;
      }

      if (
        nextSpecial.isActive &&
        !nextSpecial.isSimulated &&
        updatedProfile.specialNotificationEnabled &&
        updatedProfile.lastSpecialNotifiedDate !== nextSpecial.dateKey
      ) {
        updatedProfile = {
          ...updatedProfile,
          lastSpecialNotifiedDate: nextSpecial.dateKey,
        };
        dirty = true;
        NotificationService.triggerImmediateNotification(showSpecialToast);
      }

      if (dirty) {
        commitProfile(updatedProfile);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [commitProfile, showSpecialToast]);

  // Instantiate Phaser once cleanly
  useEffect(() => {
    const host = phaserHostRef.current;
    if (!host || gameRef.current) return;

    const bridge: GameBridge = {
      onPhaseChange: (nextPhase) => {
        setPhase(nextPhase);
      },
      onOrderReady: (item) => {
        setCurrentItem(item);
      },
      onWrapComplete: (evaluation, item) => {
        const updated = applyWrapResult(profileRef.current, evaluation, Date.now());
        commitProfile(updated);
        const synced = syncLives(updated.lives, updated.lastLifeRegenAt, Date.now());
        setMsUntilNextLife(synced.msUntilNextLife);
        setLastResult({ evaluation, item });
      },
    };

    const scene = new KilPayiScene();
    sceneRef.current = scene;

    const initialProfile = profileRef.current;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host,
      width: LOGICAL_WIDTH,
      height: LOGICAL_HEIGHT,
      backgroundColor: '#2A1D15',
      transparent: false,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      audio: {
        noAudio: true,
      },
      scene: [],
    });

    game.scene.add('KilPayiScene', scene, true, {
      bridge,
      initialTierId: initialProfile.shopTier,
      initialItem: initialItemRef.current,
      scissorId: initialProfile.equippedScissor,
      stringId: initialProfile.equippedString,
      stickerId: initialProfile.equippedSticker,
      soundEnabled: initialProfile.soundEnabled,
      totalJobs: initialProfile.totalJobs,
      deferChalkPreview: true,
    });

    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
  }, [commitProfile]);

  const handleToggleSound = useCallback(() => {
    const nextSound = !profileRef.current.soundEnabled;
    const nextProfile = { ...profileRef.current, soundEnabled: nextSound };
    commitProfile(nextProfile);
    sceneRef.current?.setSoundEnabled(nextSound);
  }, [commitProfile]);

  const handleStartSpool = useCallback(() => {
    if (profileRef.current.lives <= 0) {
      setLivesOpen(true);
      return;
    }
    sceneRef.current?.startSpooling();
  }, []);

  const handleStopSpool = useCallback(() => {
    sceneRef.current?.stopSpoolingAndSnip();
  }, []);

  const handleBoxAndWrap = useCallback(() => {
    sceneRef.current?.triggerBoxAndWrap();
  }, []);

  const startSpecialOrderRound = useCallback(() => {
    const current = profileRef.current;
    if (current.lives <= 0) {
      setSpecialModalOpen(false);
      setLivesOpen(true);
      return;
    }
    const status = getSpecialOrderStatus(new Date(), simulatedSpecialRef.current);
    if (!status.isActive) return;

    const nextIdx = specialOrderIndex + 1;
    setSpecialOrderIndex(nextIdx);
    const { item: spItem, vipNote } = pickSpecialOrderItem(status.dateKey, nextIdx);
    setSpecialModalOpen(false);
    setShopOpen(false);
    setLeaderboardOpen(false);
    setHelpOpen(false);
    setLastResult(null);
    setNotifToast(null);
    setIsPlayingSpecial(true);
    setSpecialVipNote(vipNote);
    setCurrentItem(spItem);
    sceneRef.current?.loadOrder(spItem, current.totalJobs, true, true);
  }, [specialOrderIndex]);

  const exitSpecialOrderRound = useCallback(() => {
    const current = profileRef.current;
    setIsPlayingSpecial(false);
    setSpecialVipNote(null);
    setSpecialModalOpen(false);
    setLastResult(null);
    const next = pickNextItem(current.shopTier, current.totalJobs, currentItem.id);
    setCurrentItem(next);
    const stage = resolveChalkStage(current.shopTier, current.totalJobs);
    const shouldAnnounce = !current.seenChalkStages.includes(stage.id);
    sceneRef.current?.loadOrder(next, current.totalJobs, shouldAnnounce, false);
    if (shouldAnnounce) {
      setRuleAnnouncement(stage);
    }
  }, [currentItem.id]);

  const handleNextOrder = useCallback(() => {
    const current = profileRef.current;
    if (current.lives <= 0) {
      setLastResult(null);
      setLivesOpen(true);
      return;
    }
    setLastResult(null);

    if (isPlayingSpecialRef.current) {
      const status = getSpecialOrderStatus(new Date(), simulatedSpecialRef.current);
      if (status.isActive) {
        const nextIdx = specialOrderIndex + 1;
        setSpecialOrderIndex(nextIdx);
        const { item: spItem, vipNote } = pickSpecialOrderItem(status.dateKey, nextIdx);
        setSpecialVipNote(vipNote);
        setCurrentItem(spItem);
        sceneRef.current?.loadOrder(spItem, current.totalJobs, true, true);
        return;
      }
      setIsPlayingSpecial(false);
      setSpecialVipNote(null);
    }

    const next = pickNextItem(current.shopTier, current.totalJobs, currentItem.id);
    setCurrentItem(next);
    const stage = resolveChalkStage(current.shopTier, current.totalJobs);
    const shouldAnnounce = !current.seenChalkStages.includes(stage.id);
    sceneRef.current?.loadOrder(next, current.totalJobs, shouldAnnounce, false);
    if (shouldAnnounce) {
      setRuleAnnouncement(stage);
    }
  }, [currentItem.id, specialOrderIndex]);

  const handleAcknowledgeRule = useCallback(() => {
    const active = ruleAnnouncement;
    setRuleAnnouncement(null);
    if (active) {
      const current = profileRef.current;
      if (!current.seenChalkStages.includes(active.id)) {
        commitProfile({
          ...current,
          seenChalkStages: [...current.seenChalkStages, active.id],
        });
      }
    }
    window.setTimeout(() => {
      sceneRef.current?.replayChalkPreview();
    }, 80);
  }, [commitProfile, ruleAnnouncement]);

  const handleToggleSpecialNotification = useCallback(async () => {
    const nextEnabled = !profileRef.current.specialNotificationEnabled;
    commitProfile({
      ...profileRef.current,
      specialNotificationEnabled: nextEnabled,
    });
    if (nextEnabled) {
      await NotificationService.scheduleDaily1800Notification();
    } else {
      await NotificationService.cancelDaily1800Notification();
    }
  }, [commitProfile]);

  const handleTestSpecialNotification = useCallback(() => {
    NotificationService.triggerImmediateNotification(showSpecialToast);
  }, [showSpecialToast]);

  const handleToggleSimulatedHour = useCallback(() => {
    setSimulatedSpecialHour((prev) => {
      const next = !prev;
      setSpecialStatus(getSpecialOrderStatus(new Date(), next));
      return next;
    });
  }, []);

  const handleCloseHelp = useCallback(() => {
    setHelpOpen(false);
    const current = profileRef.current;
    if (!current.seenWelcomeGuide) {
      const nextProfile = { ...current, seenWelcomeGuide: true };
      commitProfile(nextProfile);
      const stage = resolveChalkStage(nextProfile.shopTier, nextProfile.totalJobs);
      if (!nextProfile.seenChalkStages.includes(stage.id)) {
        setRuleAnnouncement(stage);
      } else {
        window.setTimeout(() => {
          sceneRef.current?.replayChalkPreview();
        }, 90);
      }
    }
  }, [commitProfile]);

  // Global keyboard shortcuts (Space hold/release, Enter box/next)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (screenRef.current !== 'workshop') return;

      if (e.code === 'Space' && !e.repeat) {
        if (shopOpen || leaderboardOpen || livesOpen || ruleAnnouncement || helpOpen || specialModalOpen) return;
        if (lastResult) {
          e.preventDefault();
          handleNextOrder();
          return;
        }
        if (phaseRef.current === 'result') {
          e.preventDefault();
          handleNextOrder();
          return;
        }
        e.preventDefault();
        if (phaseRef.current === 'idle_ready') {
          if (profileRef.current.lives <= 0) {
            setLivesOpen(true);
            return;
          }
          spaceHoldingRef.current = true;
          sceneRef.current?.startSpooling();
        } else if (phaseRef.current === 'ready_to_box') {
          sceneRef.current?.triggerBoxAndWrap();
        }
      } else if (e.code === 'Enter' && !e.repeat) {
        if (shopOpen || leaderboardOpen || livesOpen || ruleAnnouncement || helpOpen || specialModalOpen) return;
        if (lastResult || phaseRef.current === 'result') {
          e.preventDefault();
          handleNextOrder();
        } else if (phaseRef.current === 'ready_to_box') {
          e.preventDefault();
          sceneRef.current?.triggerBoxAndWrap();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceHoldingRef.current) {
        spaceHoldingRef.current = false;
        sceneRef.current?.stopSpoolingAndSnip();
      }
    };

    const onBlur = () => {
      if (spaceHoldingRef.current) {
        spaceHoldingRef.current = false;
        sceneRef.current?.stopSpoolingAndSnip();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleNextOrder, helpOpen, lastResult, leaderboardOpen, livesOpen, ruleAnnouncement, shopOpen, specialModalOpen]);

  const openShop = useCallback((tab: ShopTab) => {
    setShopStatus(null);
    setShopInitialTab(tab);
    setLeaderboardOpen(false);
    setLivesOpen(false);
    setShopOpen(true);
  }, []);

  const handlePurchaseTier = useCallback(
    (tierId: ShopTierId) => {
      const res = purchaseOrEquipTier(profileRef.current, tierId);
      if (!res.ok) {
        setShopStatus({
          text:
            res.status === 'insufficient_coins'
              ? 'Bu atölye yükseltmesi için yeterli Altın yok.'
              : 'Önce bir önceki atölye seviyesini açmalısın.',
          isError: true,
        });
        return;
      }
      commitProfile(res.profile);
      sceneRef.current?.updateAppearance(
        res.profile.shopTier,
        res.profile.equippedScissor,
        res.profile.equippedString,
        res.profile.equippedSticker,
        true
      );
      if (res.status === 'purchased') {
        const nextTier = getTierConfig(res.profile.shopTier);
        pendingTierUpgradeRef.current = true;
        setShopStatus({
          text: `Tebrikler! ${nextTier.name} açıldı ve tezgâhın yenilendi.`,
          isError: false,
        });
      }
    },
    [commitProfile]
  );

  const handleSelectScissor = useCallback(
    (skinId: string) => {
      const res = purchaseOrEquipScissor(profileRef.current, skinId);
      if (!res.ok) {
        setShopStatus({ text: 'Bu makas için yeterli Altın yok.', isError: true });
        return;
      }
      commitProfile(res.profile);
      sceneRef.current?.updateAppearance(
        res.profile.shopTier,
        res.profile.equippedScissor,
        res.profile.equippedString,
        res.profile.equippedSticker,
        res.status === 'purchased'
      );
      setShopStatus({
        text:
          res.status === 'purchased'
            ? 'Yeni makas satın alındı ve kuşanıldı!'
            : 'Makas kuşanıldı.',
        isError: false,
      });
    },
    [commitProfile]
  );

  const handleSelectString = useCallback(
    (skinId: string) => {
      const res = purchaseOrEquipString(profileRef.current, skinId);
      if (!res.ok) {
        setShopStatus({ text: 'Bu ip için yeterli Altın yok.', isError: true });
        return;
      }
      commitProfile(res.profile);
      sceneRef.current?.updateAppearance(
        res.profile.shopTier,
        res.profile.equippedScissor,
        res.profile.equippedString,
        res.profile.equippedSticker,
        res.status === 'purchased'
      );
      setShopStatus({
        text:
          res.status === 'purchased'
            ? 'Yeni ip satın alındı ve makaraya takıldı!'
            : 'İp makaraya takıldı.',
        isError: false,
      });
    },
    [commitProfile]
  );

  const handleSelectSticker = useCallback(
    (skinId: string) => {
      const res = purchaseOrEquipSticker(profileRef.current, skinId);
      if (!res.ok) {
        setShopStatus({ text: 'Bu çıkartma için yeterli Altın yok.', isError: true });
        return;
      }
      commitProfile(res.profile);
      sceneRef.current?.updateAppearance(
        res.profile.shopTier,
        res.profile.equippedScissor,
        res.profile.equippedString,
        res.profile.equippedSticker,
        res.status === 'purchased'
      );
      setShopStatus({
        text:
          res.status === 'purchased'
            ? 'Yeni mühür çıkartması alındı ve seçildi!'
            : 'Çıkartma seçildi.',
        isError: false,
      });
    },
    [commitProfile]
  );

  const handlePurchaseAdFree = useCallback(async () => {
    const result = await BillingService.purchaseAdFree();
    if (result.success && result.adFreeOwned) {
      commitProfile({ ...profileRef.current, adFreeOwned: true });
    }
    setShopStatus({
      text: result.message,
      isError: !result.success,
    });
  }, [commitProfile]);

  const handleRestorePurchases = useCallback(async () => {
    const result = await BillingService.restorePurchases(profileRef.current.adFreeOwned);
    if (result.adFreeOwned && !profileRef.current.adFreeOwned) {
      commitProfile({ ...profileRef.current, adFreeOwned: true });
    }
    setShopStatus({
      text: result.message,
      isError: !result.success,
    });
  }, [commitProfile]);

  const handleSaveUsername = useCallback(
    (sanitizedName: string) => {
      commitProfile({ ...profileRef.current, username: sanitizedName });
    },
    [commitProfile]
  );

  const handleBuyLifeWithCoins = useCallback(() => {
    const current = profileRef.current;
    if (current.coins < LIFE_COIN_COST) return;
    const nowMs = Date.now();
    const res = grantOneLife(current.lives, current.lastLifeRegenAt, nowMs);
    if (!res.granted) return;
    const synced = syncLives(res.lives, res.lastLifeRegenAt, nowMs);
    setMsUntilNextLife(synced.msUntilNextLife);
    commitProfile({
      ...current,
      coins: current.coins - LIFE_COIN_COST,
      lives: res.lives,
      lastLifeRegenAt: res.lastLifeRegenAt,
    });
  }, [commitProfile]);

  const handleGrantAdLife = useCallback(() => {
    const current = profileRef.current;
    const nowMs = Date.now();
    const res = grantOneLife(current.lives, current.lastLifeRegenAt, nowMs);
    if (!res.granted) return;
    const synced = syncLives(res.lives, res.lastLifeRegenAt, nowMs);
    setMsUntilNextLife(synced.msUntilNextLife);
    commitProfile({
      ...current,
      lives: res.lives,
      lastLifeRegenAt: res.lastLifeRegenAt,
    });
  }, [commitProfile]);

  const handleCloseLives = useCallback(() => {
    setLivesOpen(false);
    if (
      phaseRef.current === 'result' &&
      !lastResult &&
      profileRef.current.lives > 0
    ) {
      handleNextOrder();
    }
  }, [handleNextOrder, lastResult]);

  // Safety net: if a pending result screen is closed (or auto-regen grants a life)
  // while phase is still 'result' and no modals are open, automatically advance to a new order.
  useEffect(() => {
    if (
      screen === 'workshop' &&
      phase === 'result' &&
      !lastResult &&
      !livesOpen &&
      !shopOpen &&
      !leaderboardOpen &&
      !helpOpen &&
      !specialModalOpen &&
      !ruleAnnouncement &&
      profile.lives > 0
    ) {
      handleNextOrder();
    }
  }, [
    handleNextOrder,
    helpOpen,
    lastResult,
    leaderboardOpen,
    livesOpen,
    phase,
    profile.lives,
    ruleAnnouncement,
    screen,
    shopOpen,
    specialModalOpen,
  ]);

  const currentTier = useMemo(
    () => getTierConfig(profile.shopTier),
    [profile.shopTier]
  );

  const overallAccuracy = useMemo(
    () => computeOverallAccuracy(profile.totalAccuracySum, profile.totalJobs),
    [profile.totalAccuracySum, profile.totalJobs]
  );

  const canAffordNextTier = useMemo(() => {
    const nextTier = SHOP_TIERS.find((t) => t.id === profile.shopTier + 1);
    return Boolean(nextTier && profile.coins >= nextTier.upgradeCost);
  }, [profile.coins, profile.shopTier]);

  const countdownLabel = useMemo(
    () => formatCountdown(msUntilNextLife),
    [msUntilNextLife]
  );

  const specialAvgAccuracy = useMemo(
    () =>
      computeOverallAccuracy(
        profile.specialAccuracySum,
        profile.specialTotalJobs
      ),
    [profile.specialAccuracySum, profile.specialTotalJobs]
  );

  return (
    <main className="app-shell">
      {/* Phaser Canvas Container */}
      <div
        ref={phaserHostRef}
        className="phaser-stage"
        aria-label="Kıl Payı Paketleme Tezgâhı"
      />

      {/* Active Workshop HUD & Overlays */}
      {screen === 'workshop' && (
        <div className="ui-layer">
          <TopHud
            tier={currentTier}
            overallAccuracy={overallAccuracy}
            lives={profile.lives}
            maxLives={MAX_LIVES}
            countdownLabel={countdownLabel}
            coins={profile.coins}
            canAffordNextTier={canAffordNextTier}
            adFreeOwned={profile.adFreeOwned}
            soundEnabled={profile.soundEnabled}
            specialStatus={specialStatus}
            isPlayingSpecial={isPlayingSpecial}
            onOpenLeaderboard={() => {
              setShopOpen(false);
              setLivesOpen(false);
              setHelpOpen(false);
              setSpecialModalOpen(false);
              setLeaderboardOpen(true);
            }}
            onOpenLives={() => {
              setShopOpen(false);
              setLeaderboardOpen(false);
              setHelpOpen(false);
              setSpecialModalOpen(false);
              setLivesOpen(true);
            }}
            onOpenShop={() => {
              setHelpOpen(false);
              setSpecialModalOpen(false);
              openShop('tiers');
            }}
            onOpenAdFree={() => {
              setHelpOpen(false);
              setSpecialModalOpen(false);
              openShop('adfree');
            }}
            onOpenSpecial={() => {
              setShopOpen(false);
              setLeaderboardOpen(false);
              setLivesOpen(false);
              setHelpOpen(false);
              setSpecialModalOpen(true);
            }}
            onOpenHelp={() => {
              setShopOpen(false);
              setLeaderboardOpen(false);
              setLivesOpen(false);
              setSpecialModalOpen(false);
              setHelpOpen(true);
            }}
            onToggleSound={handleToggleSound}
          />

          {notifToast && (
            <div className="special-notif-toast" role="status" aria-live="polite">
              <div className="special-notif-text">
                <strong>{notifToast.title}</strong>
                <span>{notifToast.body}</span>
              </div>
              <div className="special-notif-btns">
                <button
                  type="button"
                  className="btn-brass"
                  style={{ height: 32, padding: '0 12px', fontSize: 11.5, borderRadius: 9 }}
                  onClick={() => {
                    setNotifToast(null);
                    setSpecialModalOpen(true);
                  }}
                >
                  İncele
                </button>
                <button
                  type="button"
                  className="special-notif-close"
                  onClick={() => setNotifToast(null)}
                  aria-label="Bildirimi kapat"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          {!lastResult && (
            <ControlsOverlay
              item={currentItem}
              tier={currentTier}
              phase={phase}
              lives={profile.lives}
              totalJobs={profile.totalJobs}
              isSpecialOrder={isPlayingSpecial}
              specialVipNote={specialVipNote}
              onExitSpecial={exitSpecialOrderRound}
              onStartSpool={handleStartSpool}
              onStopSpool={handleStopSpool}
              onBoxAndWrap={handleBoxAndWrap}
              onNeedLives={() => setLivesOpen(true)}
              onNextOrder={handleNextOrder}
            />
          )}

          {lastResult && (
            <ResultModal
              evaluation={lastResult.evaluation}
              item={lastResult.item}
              lives={profile.lives}
              onNextOrder={handleNextOrder}
              onOpenLives={() => {
                setLastResult(null);
                setLivesOpen(true);
              }}
            />
          )}

          {shopOpen && (
            <ShopModal
              profile={profile}
              initialTab={shopInitialTab}
              statusMessage={shopStatus}
              onClose={() => {
                setShopOpen(false);
                setShopStatus(null);
                if (pendingTierUpgradeRef.current) {
                  pendingTierUpgradeRef.current = false;
                  const current = profileRef.current;
                  const next = pickNextItem(current.shopTier, current.totalJobs, currentItem.id);
                  setCurrentItem(next);
                  setLastResult(null);
                  const stage = resolveChalkStage(current.shopTier, current.totalJobs);
                  const shouldAnnounce = !current.seenChalkStages.includes(stage.id);
                  sceneRef.current?.loadOrder(next, current.totalJobs, shouldAnnounce);
                  if (shouldAnnounce) {
                    setRuleAnnouncement(stage);
                  }
                }
              }}
              onPurchaseTier={handlePurchaseTier}
              onSelectScissor={handleSelectScissor}
              onSelectString={handleSelectString}
              onSelectSticker={handleSelectSticker}
              onPurchaseAdFree={handlePurchaseAdFree}
              onRestorePurchases={handleRestorePurchases}
            />
          )}

          {leaderboardOpen && (
            <LeaderboardModal
              profile={profile}
              onSaveUsername={handleSaveUsername}
              onClose={() => setLeaderboardOpen(false)}
            />
          )}

          {livesOpen && (
            <LivesModal
              profile={profile}
              countdownLabel={countdownLabel}
              hasPendingOrder={phase === 'result' && !lastResult}
              onClose={handleCloseLives}
              onBuyLifeWithCoins={handleBuyLifeWithCoins}
              onGrantAdLife={handleGrantAdLife}
            />
          )}

          {ruleAnnouncement && (
            <RuleChangeModal
              stage={ruleAnnouncement}
              onAcknowledge={handleAcknowledgeRule}
            />
          )}

          {helpOpen && (
            <HowToPlayModal
              notificationEnabled={profile.specialNotificationEnabled}
              onToggleNotification={handleToggleSpecialNotification}
              onClose={handleCloseHelp}
            />
          )}

          {specialModalOpen && (
            <SpecialOrderModal
              status={specialStatus}
              isPlayingSpecial={isPlayingSpecial}
              simulatedSpecialHour={simulatedSpecialHour}
              notificationEnabled={profile.specialNotificationEnabled}
              lives={profile.lives}
              specialTotalJobs={profile.specialTotalJobs}
              specialAvgAccuracy={specialAvgAccuracy}
              onStartSpecial={startSpecialOrderRound}
              onExitSpecial={exitSpecialOrderRound}
              onToggleNotification={handleToggleSpecialNotification}
              onTestNotification={handleTestSpecialNotification}
              onToggleSimulatedHour={handleToggleSimulatedHour}
              onClose={() => setSpecialModalOpen(false)}
            />
          )}
        </div>
      )}

      {/* Full-bleed Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          tier={currentTier}
          isReturning={profile.totalJobs > 0}
          overallAccuracy={overallAccuracy}
          lives={profile.lives}
          maxLives={MAX_LIVES}
          soundEnabled={profile.soundEnabled}
          onEnter={() => {
            setScreen('workshop');
            const current = profileRef.current;
            if (!current.seenWelcomeGuide) {
              setHelpOpen(true);
              return;
            }
            const stage = resolveChalkStage(current.shopTier, current.totalJobs);
            if (!current.seenChalkStages.includes(stage.id)) {
              setRuleAnnouncement(stage);
            } else {
              window.setTimeout(() => {
                sceneRef.current?.replayChalkPreview();
              }, 90);
            }
          }}
          onToggleSound={handleToggleSound}
        />
      )}

      {/* Portrait Orientation Guard */}
      <PortraitGuard />
    </main>
  );
}
