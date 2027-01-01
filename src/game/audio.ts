const MUTE_KEY = 'backyard_snake_muted_v1';

export class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private audioUnlocked: boolean = false;
  private speechUnlocked: boolean = false;
  private speechTimer: number | null = null;
  private speechToken: number = 0;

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
    if (muted) {
      this.stopSpeech();
    }
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  public stopSpeech(): void {
    this.speechToken++;
    if (this.speechTimer !== null) {
      window.clearTimeout(this.speechTimer);
      this.speechTimer = null;
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech errors
    }
  }

  /**
   * Unlocks Web Audio AND Web SpeechSynthesis on iOS Safari / mobile browsers.
   * Must be called inside a synchronous user gesture (tap / click / keydown).
   */
  public unlock(): void {
    if (this.muted || typeof window === 'undefined') return;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }

      if (this.ctx) {
        const state = this.ctx.state as string;
        if (state === 'suspended' || state === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
        // Classic iOS Safari hardware unlock: play a silent 1-sample buffer inside gesture
        if (!this.audioUnlocked) {
          const buf = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.ctx.destination);
          src.start(0);
          this.audioUnlocked = true;
        }
      }
    } catch {
      // Ignore Web Audio errors on restricted devices
    }

    // Unlock SpeechSynthesis synchronously on iOS Safari using a silent warm-up utterance
    if (!this.speechUnlocked && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        synth.getVoices();
        const warmup = new SpeechSynthesisUtterance(' ');
        warmup.lang = 'en-US';
        warmup.volume = 0;
        warmup.rate = 2;
        synth.speak(warmup);
        this.speechUnlocked = true;
      } catch {
        // Ignore speech unlock errors
      }
    }
  }

  private ensureRunning(): boolean {
    if (this.muted || !this.ctx) return false;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
      return false;
    }
    return state === 'running';
  }

  /**
   * Speaks the name of the collectible that was just eaten (e.g., "Banana!").
   * Uses a short delay after cancel() because iOS Safari drops synchronous cancel+speak calls.
   */
  public speakItem(label: string): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.paused) {
        synth.resume();
      }

      if (this.speechTimer !== null) {
        window.clearTimeout(this.speechTimer);
        this.speechTimer = null;
      }

      const token = ++this.speechToken;
      const runSpeak = () => {
        if (this.muted || token !== this.speechToken) return;
        try {
          if (synth.paused) synth.resume();
          const utter = new SpeechSynthesisUtterance(label);
          utter.lang = 'en-US';
          utter.rate = 1.15;
          utter.pitch = 1.18;
          utter.volume = 1.0;

          const voices = synth.getVoices();
          const english =
            voices.find((v) => v.lang.startsWith('en') && v.localService) ||
            voices.find((v) => v.lang.startsWith('en'));
          if (english) utter.voice = english;

          synth.speak(utter);
        } catch {
          // Ignore speech errors on restricted browsers
        }
      };

      if (synth.speaking || synth.pending) {
        synth.cancel();
        this.speechTimer = window.setTimeout(() => {
          this.speechTimer = null;
          runSpeak();
        }, 55);
      } else {
        runSpeak();
      }
    } catch {
      // Ignore speech synthesis errors on restricted browsers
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

  private tone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    delay = 0,
  ): void {
    if (!this.ensureRunning() || !this.ctx) return;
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
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, gainPeak: number, filterHz: number, delay = 0): void {
    if (!this.ensureRunning() || !this.ctx) return;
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

  private bandClap(delay: number, gainPeak: number, centerHz: number): void {
    if (!this.ensureRunning() || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const duration = 0.045;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerHz;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(now);
  }

  public playTurn(): void {
    this.tone('triangle', 260, 190, 0.032, 0.045);
  }

  public playEat(pitchHz: number, isBonus: boolean): void {
    // Crisp, clearly audible chiptune chomp even on small phone speakers
    this.noiseBurst(0.04, 0.1, 1200);
    this.tone('square', pitchHz * 0.75, pitchHz, 0.06, 0.09, 0);
    this.tone('square', pitchHz, pitchHz * 1.25, 0.065, 0.08, 0.05);
    if (isBonus) {
      this.tone('triangle', pitchHz * 1.5, pitchHz * 2, 0.11, 0.095, 0.095);
    }
  }

  public playMilestone(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone('square', n, n, 0.065, 0.06, 0.12 + idx * 0.05);
    });
  }

  public playBonusSpawn(): void {
    this.tone('triangle', 740, 987.77, 0.065, 0.08, 0);
    this.tone('triangle', 987.77, 1318.5, 0.09, 0.08, 0.055);
  }

  public playBonusExpire(): void {
    this.tone('triangle', 440, 260, 0.085, 0.055);
  }

  public playStart(): void {
    this.unlock();
    this.tone('square', 330, 330, 0.065, 0.09, 0);
    this.tone('square', 440, 440, 0.065, 0.09, 0.065);
    this.tone('square', 659.25, 659.25, 0.13, 0.1, 0.13);
  }

  public playPause(): void {
    this.stopSpeech();
    this.tone('square', 440, 330, 0.065, 0.07, 0);
  }

  public playUiClick(): void {
    this.tone('square', 520, 620, 0.038, 0.065, 0);
  }

  public playGameOver(): void {
    this.stopSpeech();
    this.noiseBurst(0.13, 0.15, 520, 0);
    this.tone('sawtooth', 260, 90, 0.24, 0.11, 0);
    this.playCrowdBoo();
  }

  /**
   * Layered playful stadium crowd "BOOOOO!" sound when failing before clearing a level.
   */
  public playCrowdBoo(): void {
    if (!this.ensureRunning() || !this.ctx) return;
    const voices = [
      { start: 195, end: 138, delay: 0.14, dur: 0.95, vol: 0.08 },
      { start: 162, end: 112, delay: 0.18, dur: 1.05, vol: 0.075 },
      { start: 232, end: 164, delay: 0.22, dur: 0.92, vol: 0.065 },
      { start: 140, end: 98, delay: 0.26, dur: 1.1, vol: 0.07 },
    ];
    for (const v of voices) {
      const now = this.ctx.currentTime + v.delay;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(v.start, now);
      osc.frequency.exponentialRampToValueAtTime(v.end, now + v.dur);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(460, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + v.dur);
      filter.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(v.vol, now + 0.14);
      gain.gain.setValueAtTime(v.vol * 0.9, now + v.dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + v.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + v.dur + 0.03);
    }
  }

  /**
   * Layered retro crowd applause (dozens of staggered filtered hand-claps!)
   */
  public playCrowdApplause(): void {
    if (!this.ensureRunning() || !this.ctx) return;
    this.noiseBurst(1.4, 0.06, 1200, 0.05);
    for (let i = 0; i < 28; i++) {
      const delay = 0.04 + Math.random() * 1.55;
      const env = delay < 0.3 ? delay / 0.3 : delay > 1.25 ? (1.6 - delay) / 0.35 : 1;
      const vol = (0.065 + Math.random() * 0.065) * Math.max(0.2, env);
      const centerHz = 950 + Math.random() * 1300;
      this.bandClap(delay, vol, centerHz);
    }
  }

  public playLevelUp(): void {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone('square', n, n, idx === notes.length - 1 ? 0.2 : 0.075, 0.085, idx * 0.06);
    });
    this.tone('triangle', 523.25, 1046.5, 0.24, 0.075, 0.24);
    this.playCrowdApplause();
  }

  public playCornerSave(): void {
    this.tone('triangle', 190, 290, 0.045, 0.055);
  }

  public playBombSpawn(): void {
    // Brief metallic pin-pull warning tick
    this.tone('square', 680, 520, 0.045, 0.055, 0);
    this.tone('triangle', 320, 220, 0.06, 0.05, 0.05);
  }

  public playExplosion(): void {
    // Punchy low-end boom + filtered noise blast for grenade detonation
    this.noiseBurst(0.28, 0.22, 680, 0);
    this.noiseBurst(0.42, 0.14, 340, 0.05);
    this.tone('sawtooth', 165, 38, 0.32, 0.16, 0);
    this.tone('square', 110, 42, 0.22, 0.11, 0.04);
    this.speakItem('Boom!');
  }
}
