import { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Lock,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  X,
} from 'lucide-react';
import {
  SCISSOR_SKINS,
  SHOP_TIERS,
  STICKER_SKINS,
  STRING_SKINS,
} from '../data/catalog';
import { AD_FREE_PRICE_LABEL, BillingService } from '../systems/services';
import type {
  PlayerProfile,
  ScissorSkin,
  ShopTab,
  ShopTierId,
  StickerSkin,
  StringSkin,
} from '../types/game';

interface ShopModalProps {
  profile: PlayerProfile;
  initialTab: ShopTab;
  statusMessage: { text: string; isError: boolean } | null;
  onClose: () => void;
  onPurchaseTier: (tierId: ShopTierId) => void;
  onSelectScissor: (skinId: string) => void;
  onSelectString: (skinId: string) => void;
  onSelectSticker: (skinId: string) => void;
  onPurchaseAdFree: () => Promise<void>;
  onRestorePurchases: () => Promise<void>;
}

function ScissorPreview({ skin }: { skin: ScissorSkin }) {
  return (
    <svg width="118" height="58" viewBox="0 0 120 60" aria-hidden="true">
      {/* Upper blade */}
      <path
        d="M52 29 L106 16 L112 20 L56 33 Z"
        fill={skin.bladeColor}
        stroke="#241A13"
        strokeWidth="1.2"
      />
      <path d="M56 29 L104 18" stroke={skin.bladeHighlight} strokeWidth="1.4" opacity="0.85" />
      {/* Lower blade */}
      <path
        d="M52 31 L106 44 L112 40 L56 27 Z"
        fill={skin.bladeColor}
        stroke="#241A13"
        strokeWidth="1.2"
      />
      <path d="M56 31 L104 42" stroke={skin.bladeHighlight} strokeWidth="1.2" opacity="0.7" />
      {/* Upper handle ring */}
      <ellipse
        cx="26"
        cy="17"
        rx="14"
        ry="10"
        fill="none"
        stroke={skin.handleColor}
        strokeWidth="6"
      />
      <ellipse
        cx="26"
        cy="17"
        rx="14"
        ry="10"
        fill="none"
        stroke={skin.handleAccent}
        strokeWidth="1.5"
        opacity="0.75"
      />
      {/* Lower handle ring */}
      <ellipse
        cx="26"
        cy="43"
        rx="14"
        ry="10"
        fill="none"
        stroke={skin.handleColor}
        strokeWidth="6"
      />
      <ellipse
        cx="26"
        cy="43"
        rx="14"
        ry="10"
        fill="none"
        stroke={skin.handleAccent}
        strokeWidth="1.5"
        opacity="0.75"
      />
      {/* Connecting shanks */}
      <path d="M38 20 L54 29" stroke={skin.handleColor} strokeWidth="5" strokeLinecap="round" />
      <path d="M38 40 L54 31" stroke={skin.handleColor} strokeWidth="5" strokeLinecap="round" />
      {/* Pivot rivet */}
      <circle cx="56" cy="30" r="4.2" fill={skin.pivotColor} stroke="#241A13" strokeWidth="1.2" />
      <circle cx="55" cy="29" r="1.4" fill="#FFF7DF" opacity="0.8" />
    </svg>
  );
}

function StringPreview({ skin }: { skin: StringSkin }) {
  const sw = Math.max(5, Math.min(10, skin.thickness * 1.4));
  const patternId = `str-pat-${skin.id}`;
  return (
    <svg width="100%" height="58" viewBox="0 0 220 58" aria-hidden="true">
      <defs>
        <pattern id={patternId} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="18" height="18" fill={skin.primaryColor} />
          <rect
            width={skin.pattern === 'striped' ? 9 : 6}
            height="18"
            fill={skin.secondaryColor}
            opacity={skin.pattern === 'velvet' ? 0.5 : 0.9}
          />
          {skin.pattern === 'metallic' || skin.pattern === 'royal' ? (
            <rect x="6" width="2" height="18" fill="#FFF4C8" opacity="0.75" />
          ) : null}
        </pattern>
      </defs>
      {/* Loose twine curve */}
      <path
        d="M12 38 C 60 8, 120 54, 168 24 S 200 18, 212 30"
        fill="none"
        stroke="rgba(36, 26, 19, 0.22)"
        strokeWidth={sw + 2}
        strokeLinecap="round"
        transform="translate(0, 3)"
      />
      <path
        d="M12 38 C 60 8, 120 54, 168 24 S 200 18, 212 30"
        fill="none"
        stroke={`url(#${patternId})`}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      {/* Spool dot accents */}
      <circle cx="12" cy="38" r="3" fill={skin.secondaryColor} />
      <circle cx="212" cy="30" r="3" fill={skin.secondaryColor} />
    </svg>
  );
}

function StickerPreview({ skin }: { skin: StickerSkin }) {
  if (skin.shape === 'none') {
    return (
      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: 'var(--ink-muted)',
          border: '1.5px dashed rgba(120, 96, 77, 0.45)',
          padding: '6px 14px',
          borderRadius: 999,
        }}
      >
        Etiketsiz Sade
      </span>
    );
  }

  return (
    <svg width="68" height="62" viewBox="0 0 68 62" aria-hidden="true">
      {skin.shape === 'wax_round' && (
        <>
          <circle cx="34" cy="33" r="24" fill="rgba(28, 16, 10, 0.22)" />
          <circle cx="34" cy="31" r="23" fill={skin.primaryColor} />
          <circle cx="34" cy="31" r="16" fill="none" stroke={skin.secondaryColor} strokeWidth="2.2" />
        </>
      )}
      {skin.shape === 'star' && (
        <>
          <polygon
            points="34,7 41,22 57,24 45,35 48,51 34,43 20,51 23,35 11,24 27,22"
            fill={skin.primaryColor}
            stroke={skin.secondaryColor}
            strokeWidth="2"
          />
        </>
      )}
      {skin.shape === 'kraft_tag' && (
        <>
          <rect
            x="10"
            y="14"
            width="48"
            height="34"
            rx="6"
            fill={skin.primaryColor}
            stroke={skin.secondaryColor}
            strokeWidth="2"
          />
          <circle cx="18" cy="31" r="3" fill="#FFF7E6" />
        </>
      )}
      {skin.shape === 'heart_seal' && (
        <path
          d="M34 51 C14 38, 10 21, 21 15 C28 11, 33 17, 34 21 C35 17, 40 11, 47 15 C58 21, 54 38, 34 51 Z"
          fill={skin.primaryColor}
          stroke={skin.secondaryColor}
          strokeWidth="2"
        />
      )}
      {skin.shape === 'crown' && (
        <>
          <circle cx="34" cy="31" r="23" fill={skin.primaryColor} stroke={skin.secondaryColor} strokeWidth="2.2" />
          <path
            d="M20 38 L22 24 L29 30 L34 20 L39 30 L46 24 L48 38 Z"
            fill={skin.secondaryColor}
          />
        </>
      )}
      {skin.shape !== 'crown' && skin.symbol && (
        <text
          x="34"
          y="36"
          textAnchor="middle"
          fill={skin.secondaryColor}
          fontSize="16"
          fontWeight="800"
        >
          {skin.symbol}
        </text>
      )}
    </svg>
  );
}

export function ShopModal({
  profile,
  initialTab,
  statusMessage,
  onClose,
  onPurchaseTier,
  onSelectScissor,
  onSelectString,
  onSelectSticker,
  onPurchaseAdFree,
  onRestorePurchases,
}: ShopModalProps) {
  const [tab, setTab] = useState<ShopTab>(initialTab);
  const [iapBusy, setIapBusy] = useState(false);

  const handleBuyAdFree = async () => {
    setIapBusy(true);
    try {
      await onPurchaseAdFree();
    } finally {
      setIapBusy(false);
    }
  };

  const handleRestore = async () => {
    setIapBusy(true);
    try {
      await onRestorePurchases();
    } finally {
      setIapBusy(false);
    }
  };

  const hasNativeBilling = BillingService.hasNativeBilling();

  const tabs: Array<{ id: ShopTab; label: string; icon: React.ReactNode }> = [
    { id: 'tiers', label: 'Atölye Büyüt', icon: <Store size={15} /> },
    { id: 'scissors', label: 'Makaslar', icon: <Scissors size={15} /> },
    { id: 'strings', label: 'İpler', icon: <Sparkles size={15} /> },
    { id: 'stickers', label: 'Çıkartmalar', icon: <Tag size={15} /> },
    { id: 'adfree', label: 'Reklamsız', icon: <Crown size={15} /> },
  ];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Atölye Dükkanı"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="parchment-card modal-card shop-card">
        <div className="modal-header">
          <h2 className="modal-title">
            <Store size={21} color="#E0B45A" />
            Atölye Dükkanı
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="shop-header-coins">
              <Coins size={16} color="#F4D88C" />
              {profile.coins.toLocaleString('tr-TR')} Altın
            </span>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Dükkanı kapat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <nav className="shop-tabs" aria-label="Dükkan sekmeleri">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`shop-tab ${tab === item.id ? 'is-active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="modal-body">
          {statusMessage && (
            <div
              className={`shop-status-msg ${statusMessage.isError ? 'is-error' : ''}`}
              style={{ margin: '0 0 12px' }}
              role="status"
            >
              {statusMessage.text}
            </div>
          )}

          {tab === 'tiers' && (
            <div className="shop-grid-tiers">
              {SHOP_TIERS.map((tier) => {
                const isCurrent = profile.shopTier === tier.id;
                const isUnlocked = profile.shopTier >= tier.id;
                const isNext = tier.id === profile.shopTier + 1;
                const canAfford = profile.coins >= tier.upgradeCost;

                return (
                  <article
                    key={tier.id}
                    className={`shop-tier-card ${isCurrent ? 'is-active' : ''}`}
                  >
                    <div className="shop-tier-thumb">
                      <img src={tier.tableAsset} alt={tier.name} />
                      <span className="shop-tier-level">Sv.{tier.id}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                      <h3 className="shop-item-name">{tier.name}</h3>
                      <p className="shop-item-desc">{tier.description}</p>
                      <div className="shop-meta-row">
                        <span className="order-badge is-target">
                          Min %{tier.minAccuracy}
                        </span>
                        <span className="order-badge is-reward">
                          {tier.rewardMultiplier.toFixed(2).replace(/\.00$/, '')}x Ödül
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`${
                          isCurrent
                            ? 'btn-sage'
                            : isUnlocked
                              ? 'btn-ghost-parchment'
                              : isNext && canAfford
                                ? 'btn-brass'
                                : 'btn-ghost-parchment'
                        } shop-action-btn`}
                        disabled={isCurrent || isUnlocked || !isNext || !canAfford}
                        onClick={() => onPurchaseTier(tier.id)}
                      >
                        {isCurrent ? (
                          <>
                            <CheckCircle2 size={15} />
                            Aktif Atölye
                          </>
                        ) : isUnlocked ? (
                          'Açıldı'
                        ) : isNext ? (
                          <>
                            <Coins size={14} />
                            {tier.upgradeCost.toLocaleString('tr-TR')} Altın • Büyüt
                          </>
                        ) : (
                          <>
                            <Lock size={14} />
                            Önce Sv.{tier.id - 1}
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'scissors' && (
            <div className="shop-grid-items">
              {SCISSOR_SKINS.map((skin) => {
                const owned = profile.ownedScissors.includes(skin.id);
                const equipped = profile.equippedScissor === skin.id;
                const canAfford = profile.coins >= skin.cost;
                return (
                  <article
                    key={skin.id}
                    className={`shop-item-card ${equipped ? 'is-active' : ''}`}
                  >
                    <div className="shop-swatch-box">
                      <ScissorPreview skin={skin} />
                    </div>
                    <h3 className="shop-item-name">{skin.name}</h3>
                    <p className="shop-item-desc">{skin.description}</p>
                    <button
                      type="button"
                      className={`${
                        equipped
                          ? 'btn-sage'
                          : owned
                            ? 'btn-ghost-parchment'
                            : 'btn-brass'
                      } shop-action-btn`}
                      disabled={equipped || (!owned && !canAfford)}
                      onClick={() => onSelectScissor(skin.id)}
                    >
                      {equipped ? (
                        <>
                          <CheckCircle2 size={14} />
                          Kuşanıldı
                        </>
                      ) : owned ? (
                        'Kuşan'
                      ) : (
                        <>
                          <Coins size={14} />
                          {skin.cost.toLocaleString('tr-TR')} Altın
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'strings' && (
            <div className="shop-grid-items">
              {STRING_SKINS.map((skin) => {
                const owned = profile.ownedStrings.includes(skin.id);
                const equipped = profile.equippedString === skin.id;
                const canAfford = profile.coins >= skin.cost;
                return (
                  <article
                    key={skin.id}
                    className={`shop-item-card ${equipped ? 'is-active' : ''}`}
                  >
                    <div className="shop-swatch-box" style={{ padding: '0 10px' }}>
                      <StringPreview skin={skin} />
                    </div>
                    <h3 className="shop-item-name">{skin.name}</h3>
                    <p className="shop-item-desc">{skin.description}</p>
                    <button
                      type="button"
                      className={`${
                        equipped
                          ? 'btn-sage'
                          : owned
                            ? 'btn-ghost-parchment'
                            : 'btn-brass'
                      } shop-action-btn`}
                      disabled={equipped || (!owned && !canAfford)}
                      onClick={() => onSelectString(skin.id)}
                    >
                      {equipped ? (
                        <>
                          <CheckCircle2 size={14} />
                          Kuşanıldı
                        </>
                      ) : owned ? (
                        'Kuşan'
                      ) : (
                        <>
                          <Coins size={14} />
                          {skin.cost.toLocaleString('tr-TR')} Altın
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'stickers' && (
            <div className="shop-grid-items">
              {STICKER_SKINS.map((skin) => {
                const owned = profile.ownedStickers.includes(skin.id);
                const equipped = profile.equippedSticker === skin.id;
                const canAfford = profile.coins >= skin.cost;
                return (
                  <article
                    key={skin.id}
                    className={`shop-item-card ${equipped ? 'is-active' : ''}`}
                  >
                    <div className="shop-swatch-box">
                      <StickerPreview skin={skin} />
                    </div>
                    <h3 className="shop-item-name">{skin.name}</h3>
                    <p className="shop-item-desc">{skin.description}</p>
                    <button
                      type="button"
                      className={`${
                        equipped
                          ? 'btn-sage'
                          : owned
                            ? 'btn-ghost-parchment'
                            : 'btn-brass'
                      } shop-action-btn`}
                      disabled={equipped || (!owned && !canAfford)}
                      onClick={() => onSelectSticker(skin.id)}
                    >
                      {equipped ? (
                        <>
                          <CheckCircle2 size={14} />
                          Kuşanıldı
                        </>
                      ) : owned ? (
                        'Kuşan'
                      ) : (
                        <>
                          <Coins size={14} />
                          {skin.cost.toLocaleString('tr-TR')} Altın
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {tab === 'adfree' && (
            <div className="iap-panel">
              <div className="iap-hero">
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <Crown size={28} color="#F4D88C" />
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: 'var(--font-display)',
                      fontSize: 26,
                      color: '#FBF6EC',
                    }}
                  >
                    Reklamsız Usta Paketi
                  </h3>
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: 'rgba(247,239,225,0.86)', lineHeight: 1.45 }}>
                  Atölyende kesintisiz odaklan, paketleme zanaatının tadını reklam arası olmadan çıkar.
                </p>
                <ul className="iap-benefit-list">
                  <li>
                    <ShieldCheck size={18} color="#96C5A9" />
                    Tüm geçiş ve banner reklamları kalıcı olarak kalkar
                  </li>
                  <li>
                    <Sparkles size={18} color="#F4D88C" />
                    Günlük haklarda reklamsız, anında +1 Hak yenileme
                  </li>
                  <li>
                    <Crown size={18} color="#E0B45A" />
                    Üst çubukta özel Zümrüt VIP destekçi rozeti
                  </li>
                </ul>
              </div>

              <div className="iap-price-box">
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: 'var(--brass-dark)',
                  }}
                >
                  Tek Seferlik Ödeme
                </span>
                <div className="iap-price-tag">{AD_FREE_PRICE_LABEL}</div>

                {profile.adFreeOwned ? (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 18px',
                      borderRadius: 12,
                      background: 'rgba(62, 107, 82, 0.14)',
                      border: '1.5px solid var(--sage)',
                      color: 'var(--sage-dark)',
                      fontWeight: 800,
                    }}
                  >
                    <CheckCircle2 size={18} />
                    VIP Paket Etkin
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-brass"
                    style={{ width: '100%', height: 48, fontSize: 15 }}
                    disabled={iapBusy}
                    onClick={() => {
                      void handleBuyAdFree();
                    }}
                  >
                    <Crown size={17} />
                    {iapBusy ? 'İşleniyor...' : 'Satın Al'}
                  </button>
                )}

                <button
                  type="button"
                  className="btn-ghost-parchment"
                  style={{ width: '100%', height: 40, fontSize: 12.5 }}
                  disabled={iapBusy}
                  onClick={() => {
                    void handleRestore();
                  }}
                >
                  <RotateCcw size={14} />
                  Satın Alımı Geri Yükle
                </button>

                {!hasNativeBilling && (
                  <span style={{ fontSize: 11, color: 'var(--ink-muted)', lineHeight: 1.35 }}>
                    Web tarayıcısında geliştirici sandbox modu aktiftir. Gerçek ödeme Android / iOS mağaza sürümünde işlenir.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
