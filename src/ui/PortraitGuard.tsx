import { useEffect, useState } from 'react';
import { RotateCcw, Smartphone } from 'lucide-react';

function isPortraitNarrow(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 920;
}

export function PortraitGuard() {
  const [show, setShow] = useState<boolean>(() => isPortraitNarrow());

  useEffect(() => {
    const check = () => setShow(isPortraitNarrow());
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!show) return null;

  return (
    <div className="portrait-guard" role="alert" aria-live="assertive">
      <div className="rotate-icon-wrap" aria-hidden="true">
        <Smartphone size={44} strokeWidth={1.8} />
      </div>
      <h2
        style={{
          margin: 0,
          fontFamily: 'var(--font-display)',
          fontSize: 28,
          fontWeight: 700,
          color: 'var(--parchment-light)',
        }}
      >
        Cihazınızı Yan Çevirin
      </h2>
      <p
        style={{
          margin: 0,
          maxWidth: 320,
          fontSize: 15,
          lineHeight: 1.5,
          color: 'var(--parchment-aged)',
        }}
      >
        <strong>Kıl Payı</strong> paketleme tezgâhı en iyi yatay ekranda (landscape) oynanır.
      </p>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 16px',
          borderRadius: 999,
          background: 'rgba(201, 149, 59, 0.16)',
          border: '1px solid rgba(224, 180, 90, 0.45)',
          fontSize: 13,
          fontWeight: 700,
          color: 'var(--brass-shine)',
        }}
      >
        <RotateCcw size={15} />
        Yatay görünüm bekleniyor
      </div>
    </div>
  );
}
