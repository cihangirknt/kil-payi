import { Cloud, Divide, EyeOff, Sparkles, Zap } from 'lucide-react';
import type { ChalkStageInfo } from '../types/game';

interface RuleChangeModalProps {
  stage: ChalkStageInfo;
  onAcknowledge: () => void;
}

function renderStageIcon(id: ChalkStageInfo['id']) {
  switch (id) {
    case 'apprentice':
      return <Sparkles size={34} />;
    case 'tier1_zone':
      return <Cloud size={34} />;
    case 'tier2_half':
      return <Divide size={34} />;
    case 'tier3_flash_half':
      return <Zap size={34} />;
    case 'tier4_master':
      return <EyeOff size={34} />;
  }
}

export function RuleChangeModal({ stage, onAcknowledge }: RuleChangeModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Atölye Kural Değişikliği"
    >
      <div className="parchment-card modal-card rule-card">
        <div className="modal-header">
          <h2 className="modal-title" style={{ fontSize: 18 }}>
            <Sparkles size={19} color="#F4D88C" />
            Atölye Duyurusu
          </h2>
          <span className="rule-badge">{stage.badge}</span>
        </div>

        <div className="rule-body">
          <div className="rule-icon-circle">{renderStageIcon(stage.id)}</div>
          <h3 className="rule-title">{stage.title}</h3>
          <p className="rule-message">{stage.message}</p>
          <button
            type="button"
            className="btn-brass rule-confirm-btn"
            onClick={onAcknowledge}
          >
            ANLADIM, BAŞLAYALIM!
          </button>
        </div>
      </div>
    </div>
  );
}
