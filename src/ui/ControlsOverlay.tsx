import { useEffect, useRef, useState } from 'react';
import {
  Coins,
  PackageCheck,
  Scissors,
  Sparkles,
  Target,
  WrapText,
} from 'lucide-react';
import { getTierConfig } from '../data/catalog';
import { resolveChalkStage } from '../systems/chalkRules';
import type { GamePhase, ItemConfig, ShopTierConfig, WrapMode } from '../types/game';

interface ControlsOverlayProps {
  item: ItemConfig;
  tier: ShopTierConfig;
  phase: GamePhase;
  lives: number;
  totalJobs: number;
  isSpecialOrder: boolean;
  specialVipNote?: string | null;
  onExitSpecial?: () => void;
  onStartSpool: () => void;
  onStopSpool: () => void;
  onBoxAndWrap: () => void;
  onNeedLives: () => void;
  onNextOrder?: () => void;
}

function getWrapModeLabel(mode: WrapMode): string {
  switch (mode) {
    case 'cross':
      return 'Çift Sarım';
    case 'single_vertical':
    case 'single_horizontal':
    default:
      return 'Tek Sarım';
  }
}

function detectTouchOrCompact(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.innerHeight <= 540
  );
}

export function ControlsOverlay({
  item,
  tier,
  phase,
  lives,
  totalJobs,
  isSpecialOrder,
  specialVipNote,
  onExitSpecial,
  onStartSpool,
  onStopSpool,
  onBoxAndWrap,
  onNeedLives,
  onNextOrder,
}: ControlsOverlayProps) {
  const holdingRef = useRef(false);
  const [isTouchOrCompact, setIsTouchOrCompact] = useState<boolean>(detectTouchOrCompact);

  useEffect(() => {
    const syncCompact = () => setIsTouchOrCompact(detectTouchOrCompact());
    window.addEventListener('resize', syncCompact);
    window.addEventListener('orientationchange', syncCompact);
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener?.('change', syncCompact);
    return () => {
      window.removeEventListener('resize', syncCompact);
      window.removeEventListener('orientationchange', syncCompact);
      mq.removeEventListener?.('change', syncCompact);
    };
  }, []);
  const effectiveTier = isSpecialOrder ? getTierConfig(4) : tier;
  const maxReward = Math.round(
    item.baseReward * effectiveTier.rewardMultiplier * (isSpecialOrder ? 2 : 1)
  );
  const chalkStage = resolveChalkStage(effectiveTier.id, totalJobs);
  const isFirstJob = !isSpecialOrder && totalJobs === 0;

  // Global release safety net so spooling never gets stuck if pointer leaves button
  useEffect(() => {
    const release = () => {
      if (holdingRef.current) {
        holdingRef.current = false;
        onStopSpool();
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, [onStopSpool]);

  const handleSpoolPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (lives <= 0) {
      onNeedLives();
      return;
    }
    if (phase !== 'idle_ready') return;
    holdingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback when pointer capture isn't supported
    }
    onStartSpool();
  };

  const handleSpoolPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!holdingRef.current) return;
    holdingRef.current = false;
    onStopSpool();
  };

  const isSpooling = phase === 'spooling';
  const showHoldButton = phase === 'idle_ready' || phase === 'spooling';
  const showBoxButton = phase === 'ready_to_box';
  const isBusy = phase === 'snipping' || phase === 'wrapping';
  const showResultRecovery = phase === 'result';

  return (
    <div className="controls-overlay" aria-label="Oyun kontrolleri">
      {/* Bottom-left Order Ticket */}
      <aside
        className={`parchment-card order-ticket ${isSpecialOrder ? 'is-special' : ''}`}
        aria-label="Sipariş fişi"
      >
        {isFirstJob && phase === 'idle_ready' && (
          <div className="order-onboarding-pill">
            <Sparkles size={14} color="#F4D88C" />
            Tebeşir izine gözünü kilitle • İp çekince iz silinir, tam noktada bırak!
          </div>
        )}
        <div className="order-ticket-header">
          <span
            className="order-ticket-kicker"
            style={{ color: isSpecialOrder ? '#945d05' : undefined }}
          >
            {isSpecialOrder ? '✨ 18:00 ÖZEL SİPARİŞ • 2×' : 'Sipariş Fişi'}
          </span>
          {isSpecialOrder && onExitSpecial ? (
            <button
              type="button"
              className="order-exit-special-btn"
              onClick={onExitSpecial}
            >
              Normal
            </button>
          ) : (
            <span className="order-ticket-kicker" style={{ color: 'var(--sage-dark)' }}>
              Sv.{tier.id} • {chalkStage.shortLabel}
            </span>
          )}
        </div>
        <h3 className="order-ticket-name">{item.name}</h3>
        {isSpecialOrder && specialVipNote && (
          <p className="order-special-note">{specialVipNote}</p>
        )}
        <div className="order-badges">
          <span className="order-badge is-target">
            <Target size={12} />
            Min %{effectiveTier.minAccuracy}
          </span>
          <span className="order-badge">
            <WrapText size={12} />
            {getWrapModeLabel(item.wrapMode)}
          </span>
          <span className={`order-badge is-reward ${isSpecialOrder ? 'is-gold' : ''}`}>
            <Coins size={12} />+{maxReward} Altın
          </span>
        </div>
      </aside>

      {/* Bottom-right Thumb-friendly Action Zone */}
      <div className="action-zone">
        {showHoldButton && (
          <>
            <span className={`action-hint ${isSpooling ? 'is-active' : ''}`}>
              {isSpooling
                ? 'BIRAKINCA KESER!'
                : lives <= 0
                  ? 'Hak bitti • Dokunarak yenile'
                  : isSpecialOrder
                    ? 'Özel Sipariş • İzsiz Usta Modu (2×)'
                    : chalkStage.hintText}
            </span>
            <button
              type="button"
              className={`btn-wax btn-hold-string ${isSpooling ? 'is-pressed' : ''}`}
              onPointerDown={handleSpoolPointerDown}
              onPointerUp={handleSpoolPointerUp}
              onPointerCancel={handleSpoolPointerUp}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span className="btn-main-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Scissors size={22} />
                {isSpooling ? 'BIRAK!' : 'İP ÇEK'}
              </span>
              <span className="btn-sub-label">
                {isSpooling
                  ? 'MAKAS HAZIR'
                  : lives <= 0
                    ? 'HAK YENİLE'
                    : isTouchOrCompact
                      ? 'BASILI TUT'
                      : 'BASILI TUT / BOŞLUK'}
              </span>
            </button>
          </>
        )}

        {showBoxButton && (
          <>
            <span className="action-hint">İp kesildi • Şimdi paketle</span>
            <button
              type="button"
              className="btn-brass btn-box-ready"
              onClick={onBoxAndWrap}
            >
              <span className="btn-main-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <PackageCheck size={23} />
                KUTULA!
              </span>
              <span className="btn-sub-label">
                {isTouchOrCompact ? 'DOKUN' : 'DOKUN / ENTER'}
              </span>
            </button>
          </>
        )}

        {isBusy && (
          <div className="btn-busy-pill" aria-live="polite">
            <Scissors size={18} color="#E0B45A" />
            <span>{phase === 'snipping' ? 'Makas kesiyor...' : 'Özenle paketleniyor...'}</span>
          </div>
        )}

        {showResultRecovery && lives <= 0 && (
          <>
            <span className="action-hint">Hak bitti • Dokunarak yenile</span>
            <button
              type="button"
              className="btn-wax btn-hold-string"
              onClick={onNeedLives}
            >
              <span className="btn-main-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Scissors size={22} />
                HAK YENİLE
              </span>
              <span className="btn-sub-label">0/5 HAK</span>
            </button>
          </>
        )}

        {showResultRecovery && lives > 0 && onNextOrder && (
          <>
            <span className="action-hint">Yeni sipariş hazır</span>
            <button
              type="button"
              className="btn-brass btn-box-ready"
              onClick={onNextOrder}
            >
              <span className="btn-main-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <PackageCheck size={23} />
                YENİ SİPARİŞ
              </span>
              <span className="btn-sub-label">DOKUN</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
