import { Award, Heart, Scissors, Target, Volume2, VolumeX } from 'lucide-react';
import type { ShopTierConfig } from '../types/game';

interface TitleScreenProps {
  tier: ShopTierConfig;
  isReturning: boolean;
  overallAccuracy: number | null;
  lives: number;
  maxLives: number;
  soundEnabled: boolean;
  onEnter: () => void;
  onToggleSound: () => void;
}

export function TitleScreen({
  tier,
  isReturning,
  overallAccuracy,
  lives,
  maxLives,
  soundEnabled,
  onEnter,
  onToggleSound,
}: TitleScreenProps) {
  return (
    <section className="title-screen" aria-label="Kıl Payı Giriş Ekranı">
      <div
        className="title-bg"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 44%, rgba(58, 38, 26, 0.34) 0%, rgba(28, 17, 11, 0.78) 68%, rgba(16, 10, 6, 0.92) 100%), url('./assets/ui/title_bg.png')",
        }}
      />
      <div className="title-bg-fallback" aria-hidden="true" />

      <button
        type="button"
        className="wood-pill title-sound-btn ui-interactive"
        onClick={onToggleSound}
        aria-label={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
        title={soundEnabled ? 'Sesi kapat' : 'Sesi aç'}
      >
        {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>

      <div className="title-content">
        <div className="title-crest">
          <div className="title-wax-seal" aria-hidden="true">
            <Scissors size={22} strokeWidth={2.2} />
          </div>
          <p className="title-kicker">El İşi Paketleme Sanatı</p>
          <h1 className="title-logo">KIL PAYI</h1>
          <p className="title-subtitle">Usta Paketleme Atölyesi</p>
        </div>

        {isReturning && (
          <div className="title-stats-strip" aria-label="Mevcut ilerleme">
            <span className="title-stat-pill">
              <Award size={15} color="#E0B45A" />
              Sv.{tier.id} • {tier.name}
            </span>
            <span className="title-stat-pill">
              <Target size={15} color="#96C5A9" />
              Genel Doğruluk:{' '}
              {overallAccuracy !== null ? `%${overallAccuracy.toFixed(1)}` : '--%'}
            </span>
            <span className="title-stat-pill">
              <Heart size={15} color="#D95A52" fill="#B83B35" />
              {lives}/{maxLives} Hak
            </span>
          </div>
        )}

        <button
          type="button"
          className="btn-brass title-enter-btn"
          onClick={onEnter}
        >
          ATÖLYEYE GİR
        </button>

        <span className="title-footnote">
          İpi gözünle ölç • Tam zamanında bırak • Fazla ip cezasına dikkat et
        </span>
      </div>
    </section>
  );
}
