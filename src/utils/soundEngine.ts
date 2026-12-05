class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private lastJoinChimeAt = 0;
  private unlockListeners = new Set<(unlocked: boolean) => void>();

  private getAudioContextCtor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  }

  private notifyUnlock(state: boolean): void {
    this.unlockListeners.forEach((cb) => cb(state));
  }

  public isUnlocked(): boolean {
    if (this.ctx && this.ctx.state === 'running') {
      this.unlocked = true;
    }
    return this.unlocked;
  }

  public onUnlockChange(cb: (unlocked: boolean) => void): () => void {
    this.unlockListeners.add(cb);
    return () => {
      this.unlockListeners.delete(cb);
    };
  }

  public async unlock(): Promise<boolean> {
    const Ctor = this.getAudioContextCtor();
    if (!Ctor) return false;

    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      // Play a silent 1-sample buffer to ensure iOS/Safari/Chrome audio pipeline wakes cleanly
      if (this.ctx.state === 'running') {
        const buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
        if (!this.unlocked) {
          this.unlocked = true;
          this.notifyUnlock(true);
        }
        return true;
      }
    } catch {
      // ignore blocked audio unlock attempts
    }
    return this.isUnlocked();
  }

  private playTone(
    freqHz: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0,
    type: OscillatorType = 'sine'
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (gainPeak <= 0.0005) return;

    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  private normalizeGain(volumePct: number): number {
    const clamped = Math.max(0, Math.min(100, volumePct));
    return (clamped / 100) * 0.18;
  }

  public playJoinTing(count: number, volumePct = 70, isMilestone = false): boolean {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return false;
    }
    if (!this.isUnlocked()) return false;

    const nowMs = Date.now();
    // Throttle at least 200ms between chimes (milestones can fire right after or replace regular chime)
    if (nowMs - this.lastJoinChimeAt < 200) {
      return false;
    }
    this.lastJoinChimeAt = nowMs;

    const baseGain = this.normalizeGain(volumePct);
    if (baseGain <= 0.0005) return false;

    // Gentle pitch rise capped at +5 semitones as participation grows (0..40)
    const clampedCount = Math.max(1, count);
    const semitoneOffset = Math.min(5, ((clampedCount - 1) / 39) * 5);
    const baseFreq = 783.99 * Math.pow(2, semitoneOffset / 12); // G5 -> C6

    // Soft primary "ting" (~150ms) + gentle harmonic overtone
    this.playTone(baseFreq, 0.15, baseGain, 0, 'sine');
    this.playTone(baseFreq * 2, 0.11, baseGain * 0.22, 0, 'triangle');

    // Extra joyful "tinh" sparkle at multiples of 10 (10, 20, 30...)
    if (isMilestone) {
      const sparkleFreq = baseFreq * Math.pow(2, 7 / 12); // +7 semitones (fifth above)
      this.playTone(sparkleFreq, 0.2, baseGain * 0.95, 0.09, 'sine');
      this.playTone(sparkleFreq * 2, 0.14, baseGain * 0.2, 0.09, 'triangle');
    }

    return true;
  }

  public playTestChime(volumePct = 70): boolean {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return false;
    }
    if (!this.isUnlocked()) return false;

    const baseGain = this.normalizeGain(volumePct);
    if (baseGain <= 0.0005) return false;

    this.playTone(880, 0.15, baseGain, 0, 'sine');
    this.playTone(1318.5, 0.18, baseGain * 0.7, 0.08, 'sine');
    return true;
  }

  public playSurveyEndChime(volumePct = 70): boolean {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return false;
    }
    if (!this.isUnlocked()) return false;

    const baseGain = this.normalizeGain(volumePct);
    if (baseGain <= 0.0005) return false;

    // Gentle descending two-note closing bell (G5 -> D5)
    this.playTone(783.99, 0.18, baseGain * 0.85, 0, 'sine');
    this.playTone(587.33, 0.28, baseGain * 0.75, 0.13, 'sine');
    return true;
  }
}

export const soundEngine = new SoundEngine();
