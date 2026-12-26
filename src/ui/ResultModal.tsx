import { AlertTriangle, ArrowRight, Coins, HeartOff } from 'lucide-react';
import type { ItemConfig, WrapEvaluation } from '../types/game';

interface ResultModalProps {
  evaluation: WrapEvaluation;
  item: ItemConfig;
  lives: number;
  onNextOrder: () => void;
  onOpenLives: () => void;
}

export function ResultModal({
  evaluation,
  item,
  lives,
  onNextOrder,
  onOpenLives,
}: ResultModalProps) {
  const maxBarPx = Math.max(evaluation.requiredPx, evaluation.cutPx, 1);
  const reqPct = Math.max(4, Math.min(100, (evaluation.requiredPx / maxBarPx) * 100));
  const cutPct = Math.max(4, Math.min(100, (evaluation.cutPx / maxBarPx) * 100));

  const signedErrorPct =
    evaluation.requiredPx > 0
      ? ((evaluation.cutPx - evaluation.requiredPx) / evaluation.requiredPx) * 100
      : 0;
  const absErrorPct = Math.abs(signedErrorPct);

  let diffLabel = 'Tam isabet!';
  if (absErrorPct >= 0.4) {
    diffLabel =
      signedErrorPct > 0
        ? `%${absErrorPct.toFixed(1)} fazla`
        : `%${absErrorPct.toFixed(1)} eksik`;
  }

  const stampClass = evaluation.isPerfect
    ? 'is-perfect'
    : evaluation.isKilPayi
      ? 'is-kilpayi'
      : evaluation.passed
        ? 'is-pass'
        : 'is-fail';

  const accuracyClass = evaluation.isPerfect
    ? 'is-perfect'
    : evaluation.isKilPayi
      ? 'is-kilpayi'
      : evaluation.passed
        ? ''
        : 'is-fail';

  const stampText = evaluation.isPerfect
    ? '★ MÜKEMMEL! ★'
    : evaluation.passed
      ? evaluation.gradeLabel
      : 'GEÇERSİZ • -1 HAK';

  const accuracyDisplay = evaluation.isPerfect
    ? '%100'
    : `%${evaluation.accuracy.toFixed(1)}`;

  const needsRefill = lives <= 0;

  return (
    <div className="modal-backdrop is-result" role="dialog" aria-modal="true" aria-label="Paketleme Sonucu">
      <div className={`parchment-card result-card ${evaluation.isPerfect ? 'is-perfect' : ''} ${evaluation.isSpecialOrder ? 'is-special' : ''}`}>
        {evaluation.isSpecialOrder && (
          <div className="result-special-ribbon">
            ✨ 18:00 ÖZEL SİPARİŞ • 2× ALTIN
          </div>
        )}
        <div className="result-top">
          <span className="result-item-label">{item.name}</span>
          <span className={`result-stamp ${stampClass}`}>{stampText}</span>
        </div>

        <div className="result-score-row">
          <div className={`result-accuracy ${accuracyClass}`}>
            {accuracyDisplay}
          </div>
          <div className="result-detail">{evaluation.detailMessage}</div>
        </div>

        {/* String comparison bar */}
        <div className="string-compare" aria-label="İp uzunluğu karşılaştırması">
          <div className="compare-header">
            <span>İp Ölçümü</span>
            <span
              style={{
                color: evaluation.isOverCut
                  ? 'var(--wax-crimson-dark)'
                  : evaluation.isUnderCut
                    ? '#9e5715'
                    : 'var(--sage-dark)',
              }}
            >
              {diffLabel}
            </span>
          </div>
          <div className="compare-row">
            <span>Gereken</span>
            <div className="compare-track">
              <div className="compare-fill-req" style={{ width: `${reqPct}%` }} />
            </div>
            <span>{Math.round(evaluation.requiredPx)} px</span>
          </div>
          <div className="compare-row">
            <span>Kesilen</span>
            <div className="compare-track">
              <div
                className={`compare-fill-cut ${
                  evaluation.isOverCut ? 'is-over' : evaluation.isUnderCut ? 'is-under' : ''
                }`}
                style={{ width: `${cutPct}%` }}
              />
            </div>
            <span>{Math.round(evaluation.cutPx)} px</span>
          </div>
        </div>

        {/* Anti-cheat over-cut notice */}
        {evaluation.isOverCut && evaluation.excessPenaltyCoins > 0 && (
          <div className="result-penalty-box">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={16} />
              Fazla İp Kesintisi
            </span>
            <span>-{evaluation.excessPenaltyCoins} Altın</span>
          </div>
        )}

        {/* Payout summary */}
        <div className="result-payout-box">
          <span className="result-payout-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Coins size={17} color="#C9953B" />
            Kazanılan
          </span>
          <span className={`result-payout-val ${evaluation.earnedCoins <= 0 ? 'is-zero' : ''}`}>
            {evaluation.earnedCoins > 0 ? `+${evaluation.earnedCoins} Altın` : '0 Altın'}
          </span>
        </div>

        {needsRefill ? (
          <button
            type="button"
            className="btn-wax result-action-btn"
            onClick={onOpenLives}
          >
            <HeartOff size={18} />
            HAK YENİLE (0/5)
          </button>
        ) : (
          <button
            type="button"
            className="btn-brass result-action-btn"
            onClick={onNextOrder}
          >
            SIRADAKİ SİPARİŞ
            <ArrowRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
