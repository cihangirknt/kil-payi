import { useState } from 'react';
import { CheckCircle2, Crown, Lock, ShieldAlert, Sparkles, Target, Trophy, UserCheck, X } from 'lucide-react';
import { computeOverallAccuracy } from '../systems/accuracyEngine';
import { validateUsername } from '../systems/profanityFilter';
import {
  LeaderboardService,
  MIN_PACKAGES_FOR_LEADERBOARD,
} from '../systems/services';
import type { PlayerProfile } from '../types/game';

interface LeaderboardModalProps {
  profile: PlayerProfile;
  onSaveUsername: (sanitizedName: string) => void;
  onClose: () => void;
}

export function LeaderboardModal({
  profile,
  onSaveUsername,
  onClose,
}: LeaderboardModalProps) {
  const [nameInput, setNameInput] = useState(profile.username);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);

  const liveValidation =
    nameInput.trim().length > 0 ? validateUsername(nameInput) : null;

  const entries = LeaderboardService.buildLeaderboard(profile);
  const specialBoard = LeaderboardService.buildSpecialTop5(profile);
  const isUnlocked = LeaderboardService.isUnlocked(profile);
  const projectedRank = LeaderboardService.getPlayerProjectedRank(profile);
  const overallAccuracy = computeOverallAccuracy(
    profile.totalAccuracySum,
    profile.totalJobs
  );

  const progressPct = Math.min(
    100,
    (profile.successfulPackages / MIN_PACKAGES_FOR_LEADERBOARD) * 100
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateUsername(nameInput);
    if (!res.valid || !res.sanitized) {
      setFeedback({
        text: res.reason ?? 'Lütfen uygun bir kullanıcı adı girin.',
        isError: true,
      });
      return;
    }
    onSaveUsername(res.sanitized);
    setNameInput(res.sanitized);
    setFeedback({
      text: `Kullanıcı adın kaydedildi: ${res.sanitized}`,
      isError: false,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Liderlik Tablosu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="parchment-card modal-card lb-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Trophy size={21} color="#F4D88C" />
            Usta Paketleyiciler Sıralaması
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Sıralamayı kapat"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="lb-top-grid">
            {/* Nickname Form */}
            <form className="lb-box" onSubmit={handleSave}>
              <label
                htmlFor="kilpayi-username"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--brass-dark)',
                }}
              >
                <UserCheck size={14} />
                Usta Takma Adı
              </label>
              <div className="lb-nick-row">
                <input
                  id="kilpayi-username"
                  type="text"
                  className="lb-nick-input"
                  value={nameInput}
                  maxLength={16}
                  placeholder="Örn: UstaDeniz"
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (feedback) setFeedback(null);
                  }}
                />
                <button
                  type="submit"
                  className="btn-brass"
                  style={{ height: 38, padding: '0 16px', fontSize: 12.5, borderRadius: 10 }}
                >
                  Kaydet
                </button>
              </div>
              {feedback ? (
                <div
                  className={`lb-nick-feedback ${feedback.isError ? 'is-error' : 'is-ok'}`}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  {feedback.isError ? <ShieldAlert size={14} /> : <CheckCircle2 size={14} />}
                  {feedback.text}
                </div>
              ) : liveValidation && !liveValidation.valid ? (
                <div
                  className="lb-nick-feedback is-error"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <ShieldAlert size={14} />
                  {liveValidation.reason}
                </div>
              ) : (
                <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  3–16 karakter. Küfür, reklam ve yönetici taklidi filtrelenir.
                </span>
              )}
            </form>

            {/* Gate Progress Banner */}
            <div className="lb-box">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 800,
                    color: isUnlocked ? 'var(--sage-dark)' : 'var(--wood-espresso)',
                  }}
                >
                  {isUnlocked ? <Trophy size={14} /> : <Lock size={14} />}
                  Sıralama Şartı: {Math.min(profile.successfulPackages, MIN_PACKAGES_FOR_LEADERBOARD)} /{' '}
                  {MIN_PACKAGES_FOR_LEADERBOARD} Paketleme
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: 'var(--brass-dark)',
                  }}
                >
                  <Target size={13} />
                  {overallAccuracy !== null ? `%${overallAccuracy.toFixed(1)}` : '--%'}
                </span>
              </div>

              <div className="lb-progress-track" aria-label="Sıralama ilerlemesi">
                <div className="lb-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>

              <span style={{ fontSize: 11.5, color: 'var(--ink-soft)', lineHeight: 1.35 }}>
                {isUnlocked
                  ? 'Tebrikler! Sıralamadasın ve genel doğruluk yüzdenle yarışıyorsun.'
                  : `${MIN_PACKAGES_FOR_LEADERBOARD} başarılı paketlemeye ulaşınca genel sıralamaya girersin.${
                      projectedRank !== null ? ` Tahmini sıran: #${projectedRank}.` : ''
                    }`}
              </span>
            </div>
          </div>

          <div className="lb-split-grid">
            <div className="lb-scroll">
              <table className="lb-table">
                <thead>
                  <tr>
                    <th className="lb-col-rank">Sıra</th>
                    <th>Usta</th>
                    <th className="lb-col-tier">Atölye</th>
                    <th className="lb-col-pkg">Paket</th>
                    <th className="lb-col-acc">Doğruluk %</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, idx) => {
                    const rank = idx + 1;
                    const medalClass =
                      rank === 1 ? 'is-1' : rank === 2 ? 'is-2' : rank === 3 ? 'is-3' : '';
                    return (
                      <tr
                        key={entry.id}
                        className={entry.isPlayer ? 'is-player' : ''}
                      >
                        <td>
                          <span className={`lb-rank-medal ${medalClass}`}>{rank}</span>
                        </td>
                        <td>
                          {entry.username}
                          {entry.isPlayer && (
                            <span className="lb-you-chip">SEN</span>
                          )}
                        </td>
                        <td>Sv.{entry.shopTier}</td>
                        <td>{entry.completedPackages}</td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontFamily: 'var(--font-display)',
                            fontSize: 15,
                            fontWeight: 700,
                          }}
                        >
                          %{entry.overallAccuracy.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 18:00 Special Order Top 5 Showcase */}
            <aside className="lb-special-panel" aria-label="18:00 Özel Sipariş İlk 5">
              <div className="lb-special-header">
                <Crown size={16} color="#FFE885" />
                <span>18:00 Özel • İlk 5</span>
              </div>
              <p className="lb-special-sub">
                En zor seviyede (2× Altın) en yüksek ortalamaya sahip ilk 5 usta:
              </p>

              <div className="lb-special-list">
                {specialBoard.top5.map((entry, idx) => {
                  const rank = idx + 1;
                  const medalClass =
                    rank === 1 ? 'is-1' : rank === 2 ? 'is-2' : rank === 3 ? 'is-3' : '';
                  return (
                    <div
                      key={entry.id}
                      className={`lb-special-row ${entry.isPlayer ? 'is-player' : ''}`}
                    >
                      <span className={`lb-rank-medal ${medalClass}`}>{rank}</span>
                      <div className="lb-special-meta">
                        <span className="lb-special-name">
                          {entry.username}
                          {entry.isPlayer && <span className="lb-you-chip">SEN</span>}
                        </span>
                        <span className="lb-special-count">
                          {entry.specialCompleted} özel paket
                        </span>
                      </div>
                      <span className="lb-special-acc">
                        %{entry.avgAccuracy.toFixed(1)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {specialBoard.playerEntry &&
              !specialBoard.top5.some((e) => e.isPlayer) ? (
                <div className="lb-special-self">
                  <Sparkles size={13} color="#C9953B" />
                  <span>
                    Senin özel ortalaman: <strong>%{specialBoard.playerEntry.avgAccuracy.toFixed(1)}</strong>{' '}
                    ({profile.specialTotalJobs} deneme)
                  </span>
                </div>
              ) : !specialBoard.playerEntry ? (
                <div className="lb-special-self">
                  <Sparkles size={13} color="#C9953B" />
                  <span>18:00–19:00 arası katılıp ilk 5’e gir!</span>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
