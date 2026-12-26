import { Bell, BellOff, Clock, Coins, Crown, Play, ShieldAlert, Sparkles, X } from 'lucide-react';
import { formatLongCountdown } from '../systems/specialOrder';
import type { SpecialOrderStatus } from '../types/game';

interface SpecialOrderModalProps {
  status: SpecialOrderStatus;
  isPlayingSpecial: boolean;
  simulatedSpecialHour: boolean;
  notificationEnabled: boolean;
  lives: number;
  specialTotalJobs: number;
  specialAvgAccuracy: number | null;
  onStartSpecial: () => void;
  onExitSpecial: () => void;
  onToggleNotification: () => void;
  onTestNotification: () => void;
  onToggleSimulatedHour: () => void;
  onClose: () => void;
}

export function SpecialOrderModal({
  status,
  isPlayingSpecial,
  simulatedSpecialHour,
  notificationEnabled,
  lives,
  specialTotalJobs,
  specialAvgAccuracy,
  onStartSpecial,
  onExitSpecial,
  onToggleNotification,
  onTestNotification,
  onToggleSimulatedHour,
  onClose,
}: SpecialOrderModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="18:00 Özel Sipariş"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="parchment-card modal-card special-card">
        <div className="modal-header special-modal-header">
          <h2 className="modal-title">
            <Sparkles size={20} color="#FFE885" />
            18:00–19:00 Özel Sipariş
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body special-body">
          <div className={`special-status-banner ${status.isActive ? 'is-live' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Clock size={22} color={status.isActive ? '#FFE885' : '#E0B45A'} />
              <div>
                <div className="special-status-kicker">
                  {status.isActive
                    ? status.isSimulated
                      ? 'TEST MODU AKTİF'
                      : 'ŞU AN AKTİF!'
                    : 'GÜNLÜK ÖZEL ETKİNLİK'}
                </div>
                <div className="special-status-time">
                  {status.isActive
                    ? `Kalan süre: ${formatLongCountdown(status.msUntilEnd)}`
                    : `Sonraki 18:00’a: ${formatLongCountdown(status.msUntilStart)}`}
                </div>
              </div>
            </div>
            <span className="special-2x-chip">2× ALTIN</span>
          </div>

          <div className="special-rules-row">
            <div className="special-rule-pill">
              <ShieldAlert size={15} color="#B83B35" />
              <span>En Zor • Min %91</span>
            </div>
            <div className="special-rule-pill">
              <Coins size={15} color="#C9953B" />
              <span>Çift Ödül (2×)</span>
            </div>
            <div className="special-rule-pill">
              <Crown size={15} color="#8C6222" />
              <span>İlk 5 Usta Sergisi</span>
            </div>
          </div>

          {specialTotalJobs > 0 && (
            <div className="special-player-stat">
              <span>Senin Özel Sipariş Ortalaman:</span>
              <strong>
                {specialAvgAccuracy !== null ? `%${specialAvgAccuracy.toFixed(1)}` : '--%'} (
                {specialTotalJobs} deneme)
              </strong>
            </div>
          )}

          {isPlayingSpecial ? (
            <button
              type="button"
              className="btn-ghost-parchment special-main-btn"
              onClick={onExitSpecial}
            >
              Normal Atölyeye Dön
            </button>
          ) : (
            <button
              type="button"
              className="btn-brass special-main-btn"
              disabled={!status.isActive}
              onClick={onStartSpecial}
            >
              <Play size={17} />
              {lives <= 0
                ? 'HAK YENİLE VE OYNA'
                : status.isActive
                  ? 'ÖZEL SİPARİŞE BAŞLA (2× ALTIN)'
                  : '18:00’DA AÇILACAK'}
            </button>
          )}

          <div className="special-controls-box">
            <div className="special-ctrl-row">
              <div>
                <div className="special-ctrl-title">Her gün 18:00 bildirimi</div>
                <div className="special-ctrl-sub">
                  “Bu özel sipariş seni bekliyor!” hatırlatıcısı
                </div>
              </div>
              <button
                type="button"
                className={`guide-notif-btn ${notificationEnabled ? 'is-on' : ''}`}
                onClick={onToggleNotification}
              >
                {notificationEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                <span>{notificationEnabled ? 'Açık' : 'Kapalı'}</span>
              </button>
            </div>

            <div className="special-ctrl-actions">
              <button
                type="button"
                className="btn-ghost-parchment special-small-btn"
                onClick={onTestNotification}
              >
                <Bell size={14} />
                18:00 Bildirimini Test Et
              </button>
              <button
                type="button"
                className={`special-sim-btn ${simulatedSpecialHour ? 'is-on' : ''}`}
                onClick={onToggleSimulatedHour}
              >
                <Sparkles size={14} />
                {simulatedSpecialHour
                  ? 'Test Saatini Kapat'
                  : 'Test Modu: Şimdi Aç'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
