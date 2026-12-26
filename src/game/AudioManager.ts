/**
 * Pure WebAudio API procedural Foley sound engine for "Kıl Payı".
 * Lazily unlocks on first user gesture and fails gracefully if WebAudio is unavailable.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private noiseBuffer: AudioBuffer | null = null;
  private lastTickAt = 0;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Ignore autoplay rejection until next gesture
      });
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.unlock();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }
    if (!this.noiseBuffer && this.ctx) {
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.0);
    }
    return this.ctx;
  }

  private getReadyContext(): AudioContext | null {
    if (!this.enabled) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Silent fallback
      });
    }
    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Warm slightly pink-tinted white noise for organic wood/paper Foley
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.35 * white) / 1.35;
      lastOut = data[i];
    }
    return buffer;
  }

  /**
   * Subtle wooden bobbin tick & soft twine pull pitch climbing with spool length.
   */
  public playSpoolTick(progress01: number): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (now - this.lastTickAt < 0.028) return;
    this.lastTickAt = now;

    const clamped = Math.max(0, Math.min(1, progress01));
    const baseFreq = 260 + clamped * 290;

    // Soft wooden ratchet click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.58, now + 0.032);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);

    // Subtle fiber pull whisper
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 + clamped * 1200, now);
      filter.Q.setValueAtTime(2.6, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.024, now + 0.006);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now, Math.random() * 0.6, 0.05);
    }
  }

  /**
   * Crisp tailor scissors shear: metallic whisper + sharp blade snap.
   */
  public playScissorSnip(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Blade slide shear noise
    if (this.noiseBuffer) {
      const slide = ctx.createBufferSource();
      slide.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);
      hp.frequency.exponentialRampToValueAtTime(4800, now + 0.065);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0001, now);
      sGain.gain.linearRampToValueAtTime(0.18, now + 0.012);
      sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      slide.connect(hp);
      hp.connect(sGain);
      sGain.connect(ctx.destination);
      slide.start(now, 0.05, 0.09);

      // Sharp twine sever click
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(5200, now + 0.042);
      bp.Q.setValueAtTime(1.8, now + 0.042);

      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.0001, now + 0.04);
      cGain.gain.linearRampToValueAtTime(0.24, now + 0.046);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.088);

      snap.connect(bp);
      bp.connect(cGain);
      cGain.connect(ctx.destination);
      snap.start(now + 0.04, 0.25, 0.06);
    }

    // Metallic scissor ring ping
    const ring1 = ctx.createOscillator();
    const ring2 = ctx.createOscillator();
    const rGain = ctx.createGain();

    ring1.type = 'sine';
    ring2.type = 'triangle';
    ring1.frequency.setValueAtTime(3400, now + 0.04);
    ring1.frequency.exponentialRampToValueAtTime(1950, now + 0.14);
    ring2.frequency.setValueAtTime(4920, now + 0.04);
    ring2.frequency.exponentialRampToValueAtTime(2800, now + 0.11);

    rGain.gain.setValueAtTime(0.0001, now + 0.038);
    rGain.gain.linearRampToValueAtTime(0.085, now + 0.045);
    rGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    ring1.connect(rGain);
    ring2.connect(rGain);
    rGain.connect(ctx.destination);

    ring1.start(now + 0.038);
    ring2.start(now + 0.038);
    ring1.stop(now + 0.16);
    ring2.stop(now + 0.16);
  }

  /**
   * Warm hollow cardboard gift box lid closing thump.
   */
  public playBoxThump(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const body = ctx.createOscillator();
    const gain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(165, now);
    body.frequency.exponentialRampToValueAtTime(58, now + 0.12);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.155);

    body.connect(gain);
    gain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.165);

    // Muffled cardboard pat
    if (this.noiseBuffer) {
      const pat = ctx.createBufferSource();
      pat.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(540, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.09);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.005);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

      pat.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      pat.start(now, 0.1, 0.12);
    }
  }

  /**
   * Silky ribbon sliding & tightening around the gift box.
   */
  public playRibbonWrap(): void {
    const ctx = this.getReadyContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(2600, now + 0.24);
    bp.frequency.exponentialRampToValueAtTime(1250, now + 0.42);
    bp.Q.setValueAtTime(1.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.09);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0.05, 0.48);

    // Subtle knot cinch pluck
    const cinch = ctx.createOscillator();
    const cGain = ctx.createGain();
    cinch.type = 'triangle';
    cinch.frequency.setValueAtTime(420, now + 0.34);
    cinch.frequency.exponentialRampToValueAtTime(690, now + 0.41);

    cGain.gain.setValueAtTime(0.0001, now + 0.34);
    cGain.gain.linearRampToValueAtTime(0.06, now + 0.355);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

    cinch.connect(cGain);
    cGain.connect(ctx.destination);
    cinch.start(now + 0.34);
    cinch.stop(now + 0.48);
  }

  /**
   * Warm boutique chime chord; sparkling arpeggio when Kıl Payı!
   */
  public playSuccess(isKilPayi: boolean): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = isKilPayi
      ? [523.25, 659.25, 783.99, 987.77, 1174.66] // C5 E5 G5 B5 D6
      : [523.25, 659.25, 783.99]; // C5 E5 G5

    notes.forEach((freq, idx) => {
      const start = now + idx * (isKilPayi ? 0.055 : 0.06);
      const dur = isKilPayi ? 0.65 : 0.45;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.frequency.setValueAtTime(freq * 2, start);

      const peak = isKilPayi ? 0.12 : 0.095;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.22, start);

      osc.connect(gain);
      overtone.connect(oGain);
      oGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.02);
      overtone.stop(start + dur + 0.02);
    });
  }

  /**
   * Snapping twine twang + muted descending wooden sigh.
   */
  public playFail(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // String snap twang
    const twang = ctx.createOscillator();
    const tGain = ctx.createGain();
    twang.type = 'sawtooth';
    twang.frequency.setValueAtTime(310, now);
    twang.frequency.exponentialRampToValueAtTime(110, now + 0.19);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(300, now + 0.22);

    tGain.gain.setValueAtTime(0.0001, now);
    tGain.gain.linearRampToValueAtTime(0.14, now + 0.006);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    twang.connect(lp);
    lp.connect(tGain);
    tGain.connect(ctx.destination);
    twang.start(now);
    twang.stop(now + 0.25);

    // Gentle descending muted note
    const tones = [261.63, 220.0];
    tones.forEach((freq, i) => {
      const start = now + 0.08 + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, start + 0.22);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  /**
   * Bright double brass coin clink.
   */
  public playCoin(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const hits = [
      { t: 0, f1: 1980, f2: 2640, peak: 0.085 },
      { t: 0.065, f1: 2480, f2: 3320, peak: 0.095 },
    ];

    hits.forEach(({ t, f1, f2, peak }) => {
      const start = now + t;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();

      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(f1, start);
      o2.frequency.setValueAtTime(f2, start);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

      o1.connect(g);
      o2.connect(g);
      g.connect(ctx.destination);
      o1.start(start);
      o2.start(start);
      o1.stop(start + 0.3);
      o2.stop(start + 0.3);
    });
  }

  /**
   * Celebratory workshop bell + ascending shimmer when upgrading or equipping.
   */
  public playUpgrade(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const scale = [392.0, 493.88, 587.33, 783.99, 1046.5];
    scale.forEach((freq, idx) => {
      const start = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  /**
   * Soft warm wooden button tap.
   */
  public playTap(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Subtle tailor's chalk gliding across wood/terrazzo when sketching the target mark.
   */
  public playChalkSketch(): void {
    const ctx = this.getReadyContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(2900, now + 0.22);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0.15, 0.27);
  }

  /**
   * Grand golden harp & boutique bell fanfare reserved exclusively for %100 MÜKEMMEL!
   */
  public playPerfect(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const dur = idx === notes.length - 1 ? 1.05 : 0.72;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const oGain = ctx.createGain();

      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.frequency.setValueAtTime(freq * 2, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === notes.length - 1 ? 0.145 : 0.115, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      oGain.gain.setValueAtTime(0.28, start);

      osc.connect(gain);
      overtone.connect(oGain);
      oGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.04);
      overtone.stop(start + dur + 0.04);
    });
  }
}
