import {
  Coins,
  Crown,
  HelpCircle,
  Plus,
  Sparkles,
  Store,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatLongCountdown } from '../systems/specialOrder';
import type { ShopTierConfig, SpecialOrderStatus } from '../types/game';

interface TopHudProps {
  tier: ShopTierConfig;
  overallAccuracy: number | null;
  lives: number;
  maxLives: number;
  countdownLabel: string;
  coins: number;
  canAffordNextTier: boolean;
  adFreeOwned: boolean;
  soundEnabled: boolean;
  specialStatus: SpecialOrderStatus;
  isPlayingSpecial: boolean;
  onOpenLeaderboard: () => void;
  onOpenLives: () => void;
  onOpenShop: () => void;
  onOpenAdFree: () => void;
  onOpenSpecial: () => void;
  onOpenHelp: () => void;
  onToggleSound: () => void;
}

export function TopHud({
  tier,
  overallAccuracy,
  lives,
  maxLives,
  countdownLabel,
  coins,
  canAffordNextTier,
  adFreeOwned,
  soundEnabled,
  specialStatus,
  isPlayingSpecial,
  onOpenLeaderboard,
  onOpenLives,
  onOpenShop,
  onOpenAdFree,
  onOpenSpecial,
  onOpenHelp,
  onToggleSound,
}: TopHudProps) {
  const isZeroLives = lives <= 0;

  return (
    <header className="top-hud" aria-label="Üst bilgi çubuğu">
      {/* Left: Shop Tier + Overall Accuracy */}
      <div className="hud-group">
        <button
          type="button"
          className="wood-pill hud-pill"
          onClick={onOpenShop}
          title="Atölye seviyesini gör ve büyüt"
        >
          <span className="hud-tier-badge">Sv.{tier.id}</span>
          <span className="hud-tier-name">{tier.name}</span>
        </button>

        <button
          type="button"
          className="wood-pill hud-pill"
          onClick={onOpenLeaderboard}
          title="Genel Doğruluk ve Liderlik Tablosunu aç"
        >
          <Target size={16} color="#E0B45A" />
          <span className="hud-accuracy-label" style={{ opacity: 0.88 }}>Doğruluk:</span>
          <span className="hud-accuracy-num">
            {overallAccuracy !== null ? `%${overallAccuracy.toFixed(1)}` : '--%'}
          </span>
        </button>

        <button
          type="button"
          className={`wood-pill hud-pill hud-special-pill ${specialStatus.isActive ? 'is-live' : ''} ${isPlayingSpecial ? 'is-playing' : ''}`}
          onClick={onOpenSpecial}
          title="Her gün 18:00–19:00 Özel Sipariş (2× Altın)"
        >
          <Sparkles size={15} color={specialStatus.isActive ? '#FFE885' : '#E0B45A'} />
          <span className="hud-special-label">
            {isPlayingSpecial
              ? 'ÖZEL 2×'
              : specialStatus.isActive
                ? `ÖZEL 2×`
                : '18:00'}
          </span>
          <span className="hud-special-timer">
            {specialStatus.isActive
              ? formatLongCountdown(specialStatus.msUntilEnd)
              : formatLongCountdown(specialStatus.msUntilStart)}
          </span>
        </button>
      </div>

      {/* Center-Right: Daily Lives */}
      <div className="hud-group">
        <div
          className={`wood-pill hud-pill hud-lives-pill ${isZeroLives ? 'is-empty' : ''}`}
          role="group"
          aria-label={`Günlük hak ${lives} / ${maxLives}`}
        >
          <div className="wax-pips" aria-hidden="true">
            {Array.from({ length: maxLives }).map((_, idx) => (
              <span
                key={idx}
                className={`wax-pip ${idx < lives ? 'is-full' : ''}`}
              />
            ))}
          </div>
          <span className="hud-lives-text">
            {lives}/{maxLives}
          </span>
          {lives < maxLives && (
            <span className="hud-lives-timer" title="Sonraki hak yenilenme süresi">
              {countdownLabel}
            </span>
          )}
          <button
            type="button"
            className="hud-plus-btn"
            onClick={onOpenLives}
            aria-label="Hak yenile"
            title="Hak yenile"
          >
            <Plus size={16} strokeWidth={3} />
          </button>
        </div>

        {/* Right: Coins, Shop, Leaderboard, Ad-Free, Sound */}
        <div className="wood-pill hud-pill" title="Mevcut Altın">
          <Coins size={16} color="#F4D88C" />
          <span className="hud-coins-val">{coins.toLocaleString('tr-TR')}</span>
        </div>

        <button
          type="button"
          className="wood-pill hud-pill hud-shop-btn"
          onClick={onOpenShop}
          title="Dükkan ve Özelleştirme"
        >
          <Store size={16} color="#E0B45A" />
          <span className="hud-shop-label">Dükkan</span>
          {canAffordNextTier && (
            <span className="hud-notify-dot" aria-label="Atölye yükseltme hazır" />
          )}
        </button>

        <button
          type="button"
          className="wood-pill hud-pill hud-icon-btn"
          onClick={onOpenLeaderboard}
          aria-label="Sıralama tablosu"
          title="Sıralama tablosu"
        >
          <Trophy size={17} color="#F4D88C" />
        </button>

        <button
          type="button"
          className={`wood-pill hud-pill ${adFreeOwned ? 'hud-vip-pill' : ''}`}
          onClick={onOpenAdFree}
          title={adFreeOwned ? 'Reklamsız VIP aktif' : 'Reklamsız paketi incele'}
        >
          <Crown size={15} color={adFreeOwned ? '#F7E9B8' : '#E0B45A'} />
          <span className="hud-adfree-label">{adFreeOwned ? 'VIP' : 'Reklamsız'}</span>
        </button>

        <button
          type="button"
          className="wood-pill hud-pill hud-icon-btn"
          onClick={onOpenHelp}
          aria-label="Nasıl oynanır ve özel sipariş"
          title="Nasıl oynanır ve 18:00 Özel Sipariş"
        >
          <HelpCircle size={17} color="#F4D88C" />
        </button>

        <button
          type="button"
          className="wood-pill hud-pill hud-icon-btn"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
          title={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
        >
          {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
      </div>
    </header>
  );
}
