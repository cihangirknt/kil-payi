import { Bell, BellOff, Clock, HelpCircle, Scissors, Sparkles, Store, Trophy, X } from 'lucide-react';

interface HowToPlayModalProps {
  notificationEnabled: boolean;
  onToggleNotification: () => void;
  onClose: () => void;
}

export function HowToPlayModal({
  notificationEnabled,
  onToggleNotification,
  onClose,
}: HowToPlayModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Nasıl Oynanır"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="parchment-card modal-card guide-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <HelpCircle size={20} color="#F4D88C" />
            Kıl Payı Nasıl Oynanır?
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

        <div className="modal-body guide-body">
          <div className="guide-grid">
            <div className="guide-tile">
              <div className="guide-icon">
                <Scissors size={20} />
              </div>
              <h4>1. Ölç, Kes & Kutula</h4>
              <p>
                Ürüne ve yanındaki kutuya bak. <strong>İP ÇEK</strong> butonuna basılı
                tut, bırakınca makas keser; sonra <strong>KUTULA!</strong> ile paketle.
              </p>
            </div>

            <div className="guide-tile">
              <div className="guide-icon is-crimson">
                <Sparkles size={20} />
              </div>
              <h4>2. Kıl Payı & Hile Yok</h4>
              <p>
                Fazla ip ödülden düşer! <strong>%95–99.9 KIL PAYI! (+%25)</strong>,{' '}
                <strong>%100 MÜKEMMEL! (+%40)</strong>. Hedef altı <strong>-1 Hak</strong>{' '}
                (maks. 5 hak, 20 dk’da +1).
              </p>
            </div>

            <div className="guide-tile">
              <div className="guide-icon is-sage">
                <Store size={20} />
              </div>
              <h4>3. Atölyeyi Büyüt & Sıralama</h4>
              <p>
                Altınlarınla tezgâhını büyüt, yeni makas/ip/mühür aç.{' '}
                <strong>50 başarılı paket</strong> sonrası genel sıralamaya gir!
              </p>
            </div>

            <div className="guide-tile is-special">
              <div className="guide-icon is-gold">
                <Clock size={20} />
              </div>
              <h4>4. Her Gün 18:00–19:00 Özel Sipariş</h4>
              <p>
                Her akşam <strong>18:00–19:00</strong> arasında en zor seviyede (izsiz,{' '}
                <strong>%91+</strong>) gelir ve <strong>2× Altın</strong> kazandırır! En
                yüksek ortalamalı <strong>İlk 5 Usta</strong> sıralamanın yanında sergilenir.
              </p>
            </div>
          </div>

          <div className="guide-footer">
            <button
              type="button"
              className={`guide-notif-btn ${notificationEnabled ? 'is-on' : ''}`}
              onClick={onToggleNotification}
            >
              {notificationEnabled ? <Bell size={16} /> : <BellOff size={16} />}
              <span>
                18:00 Bildirimi: {notificationEnabled ? 'Açık' : 'Kapalı'}
              </span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="guide-tip-inline">
                <Trophy size={13} color="#8C6222" />
                İstediğin zaman <strong>?</strong> tuşundan açabilirsin
              </span>
              <button
                type="button"
                className="btn-brass guide-start-btn"
                onClick={onClose}
              >
                Anladım, Başlayalım!
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
