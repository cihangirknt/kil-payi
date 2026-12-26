import { useState } from 'react';
import {
  Clock,
  Coins,
  Crown,
  Heart,
  PlayCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { LIFE_COIN_COST, MAX_LIVES } from '../systems/livesManager';
import { AdService } from '../systems/services';
import type { PlayerProfile } from '../types/game';

interface LivesModalProps {
  profile: PlayerProfile;
  countdownLabel: string;
  hasPendingOrder?: boolean;
  onClose: () => void;
  onBuyLifeWithCoins: () => void;
  onGrantAdLife: () => void;
}

export function LivesModal({
  profile,
  countdownLabel,
  hasPendingOrder = false,
  onClose,
  onBuyLifeWithCoins,
  onGrantAdLife,
}: LivesModalProps) {
  const [adRunning, setAdRunning] = useState(false);
  const [adProgress, setAdProgress] = useState(0);
  const [adNote, setAdNote] = useState<string | null>(null);

  const isFull = profile.lives >= MAX_LIVES;
  const canAffordCoinLife = profile.coins >= LIFE_COIN_COST && !isFull;

  const handleWatchAd = async () => {
    if (isFull || adRunning) return;
    setAdNote(null);

    if (profile.adFreeOwned) {
      const result = await AdService.showRewardedAd(profile);
      if (result.rewarded) {
        setAdNote(result.message);
        onGrantAdLife();
      }
      return;
    }

    setAdRunning(true);
    setAdProgress(0);
    try {
      const result = await AdService.showRewardedAd(profile, {
        simulateDurationMs: 3000,
        onProgress: (p) => setAdProgress(p),
      });
      if (result.rewarded) {
        setAdNote(result.message);
        onGrantAdLife();
      }
    } finally {
      setAdRunning(false);
      setAdProgress(0);
    }
  };

  const remainingSeconds = Math.max(0, Math.ceil((1 - adProgress) * 3));

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Günlük Hak Yenileme"
      onClick={(e) => {
        if (e.target === e.currentTarget && !adRunning) onClose();
      }}
    >
      <div className="parchment-card modal-card lives-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Heart size={20} color="#D95A52" fill="#B83B35" />
            Günlük Haklar
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            disabled={adRunning}
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="lives-summary">
            <div className="lives-pips-lg" aria-label={`${profile.lives} / ${MAX_LIVES} hak`}>
              {Array.from({ length: MAX_LIVES }).map((_, idx) => (
                <span
                  key={idx}
                  className={`wax-pip-lg ${idx < profile.lives ? 'is-full' : ''}`}
                />
              ))}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 28,
                fontWeight: 800,
                color: 'var(--wood-espresso)',
              }}
            >
              {profile.lives} / {MAX_LIVES}
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-soft)' }}>
              En fazla 5 hak • Her 20 dakikada +1
            </span>
            {!isFull && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 12px',
                  borderRadius: 99,
                  background: 'rgba(42, 29, 21, 0.1)',
                  fontSize: 13,
                  fontWeight: 800,
                  fontVariantNumeric: 'tabular-nums',
                  color: 'var(--wax-crimson-dark)',
                }}
              >
                <Clock size={14} />
                Sonraki hak: {countdownLabel}
              </span>
            )}
          </div>

          {adRunning ? (
            <div className="ad-sim-box" aria-live="polite">
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontWeight: 800 }}>
                <PlayCircle size={20} color="#F4D88C" />
                Ödüllü Reklam Oynatılıyor...
              </div>
              <div className="ad-sim-bar">
                <div
                  className="ad-sim-bar-fill"
                  style={{ width: `${Math.round(adProgress * 100)}%` }}
                />
              </div>
              <span style={{ fontSize: 12.5, color: 'var(--parchment-aged)' }}>
                {remainingSeconds} saniye içinde +1 Hak kazanılacak
              </span>
            </div>
          ) : (
            <div className="lives-actions">
              <button
                type="button"
                className="btn-brass lives-action-btn"
                disabled={!canAffordCoinLife}
                onClick={onBuyLifeWithCoins}
              >
                <Coins size={18} />
                Oyun Parası ile +1 Hak ({LIFE_COIN_COST} Altın)
              </button>

              <button
                type="button"
                className="btn-sage lives-action-btn"
                disabled={isFull}
                onClick={() => {
                  void handleWatchAd();
                }}
              >
                {profile.adFreeOwned ? (
                  <>
                    <Crown size={18} color="#F7E9B8" />
                    VIP Anında +1 Hak (Reklamsız)
                  </>
                ) : (
                  <>
                    <PlayCircle size={18} />
                    Reklam İzle • +1 Hak
                  </>
                )}
              </button>

              {adNote && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: '7px 12px',
                    borderRadius: 10,
                    background: 'rgba(62, 107, 82, 0.14)',
                    color: 'var(--sage-dark)',
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  <Sparkles size={14} />
                  {adNote}
                </div>
              )}

              {!isFull && profile.coins < LIFE_COIN_COST && (
                <span style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-muted)' }}>
                  Altın bakiyen: {profile.coins.toLocaleString('tr-TR')} • Hak almak için{' '}
                  {LIFE_COIN_COST - profile.coins} Altın daha gerekli.
                </span>
              )}
              {isFull && (
                <span style={{ textAlign: 'center', fontSize: 12.5, fontWeight: 700, color: 'var(--sage-dark)' }}>
                  Hakların tamamen dolu! Atölyeye dönüp siparişlere devam edebilirsin.
                </span>
              )}

              {profile.lives > 0 && (
                <button
                  type="button"
                  className="btn-brass lives-action-btn"
                  onClick={onClose}
                >
                  {hasPendingOrder ? 'OYUNA DEVAM ET' : 'ATÖLYEYE DÖN'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
