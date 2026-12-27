const MUTE_KEY = 'backyard_snake_muted_v1';

export class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playUiClick();
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private noiseBurst(duration: number, gainPeak: number, filterHz: number, delay = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const sampleRate = this.ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterHz;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(now);
  }

  public playTurn(): void {
    this.tone('triangle', 260, 190, 0.032, 0.035);
  }

  public playEat(pitchHz: number, isBonus: boolean): void {
    // Crisp retro chomp + ascending fruit shimmer
    this.noiseBurst(0.04, 0.06, 1100);
    this.tone('square', pitchHz * 0.75, pitchHz, 0.065, 0.065, 0);
    this.tone('square', pitchHz, pitchHz * 1.25, 0.075, 0.06, 0.055);
    if (isBonus) {
      this.tone('square', pitchHz * 1.5, pitchHz * 2, 0.12, 0.07, 0.11);
      this.tone('triangle', pitchHz * 2, pitchHz * 2.25, 0.14, 0.06, 0.17);
    } else {
      this.tone('triangle', pitchHz * 1.5, pitchHz * 1.5, 0.09, 0.05, 0.11);
    }
  }

  public playMilestone(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone('square', n, n, 0.075, 0.045, 0.12 + idx * 0.055);
    });
  }

  public playBonusSpawn(): void {
    this.tone('triangle', 740, 987.77, 0.06, 0.045, 0);
    this.tone('triangle', 987.77, 1318.5, 0.08, 0.045, 0.055);
  }

  public playBonusExpire(): void {
    this.tone('triangle', 440, 260, 0.08, 0.03);
  }

  public playStart(): void {
    this.unlock();
    this.tone('square', 330, 330, 0.06, 0.055, 0);
    this.tone('square', 440, 440, 0.06, 0.055, 0.065);
    this.tone('square', 659.25, 659.25, 0.12, 0.06, 0.13);
  }

  public playPause(): void {
    this.tone('square', 440, 330, 0.06, 0.04, 0);
  }

  public playUiClick(): void {
    this.tone('square', 520, 620, 0.035, 0.035, 0);
  }

  public playGameOver(): void {
    this.noiseBurst(0.14, 0.12, 480, 0);
    this.tone('sawtooth', 260, 90, 0.24, 0.085, 0);
    this.tone('square', 311.13, 293.66, 0.14, 0.055, 0.18);
    this.tone('square', 277.18, 261.63, 0.14, 0.055, 0.34);
    this.tone('square', 233.08, 174.61, 0.32, 0.065, 0.5);
  }

  public playLevelUp(): void {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone('square', n, n, idx === notes.length - 1 ? 0.22 : 0.075, 0.055, idx * 0.065);
    });
    this.tone('triangle', 523.25, 1046.5, 0.25, 0.045, 0.26);
  }

  public playCornerSave(): void {
    this.tone('triangle', 190, 290, 0.045, 0.03);
  }
}
