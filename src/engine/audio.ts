class BilliardsAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private soundVolume = 0.75;
  private musicVolume = 0.35;
  private isMusicPlaying = false;
  private lastCollisionAt = 0;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.28;
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setVolumes(soundVolume: number, musicVolume: number) {
    this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.soundVolume, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.28, this.ctx.currentTime, 0.08);
    }
  }

  public playCueStrike(power: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const gainVal = Math.min(1, 0.25 + power * 0.75);

    // Leather tip & wood resonance
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + power * 90, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.065);

    gain.gain.setValueAtTime(gainVal * 0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // Crisp transient click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'sine';
    clickOsc.frequency.setValueAtTime(1600, now);
    clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.02);
    clickGain.gain.setValueAtTime(gainVal * 0.45, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.025);
  }

  public playBallCollision(impulse: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const nowMs = performance.now();
    if (nowMs - this.lastCollisionAt < 14) return;
    this.lastCollisionAt = nowMs;

    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.05, impulse * 0.22));

    // Phenolic resin clack
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    const pitchJitter = 0.94 + Math.random() * 0.12;
    osc1.frequency.setValueAtTime(2250 * pitchJitter, now);
    osc1.frequency.exponentialRampToValueAtTime(980, now + 0.028);

    osc2.frequency.setValueAtTime(3400 * pitchJitter, now);
    osc2.frequency.exponentialRampToValueAtTime(1400, now + 0.02);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.5, now);

    gain.gain.setValueAtTime(vol * 0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.04);
    osc2.stop(now + 0.04);
  }

  public playCushionHit(speed: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const vol = Math.min(0.8, Math.max(0.06, speed * 0.16));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);

    gain.gain.setValueAtTime(vol * 0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playPocketDrop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.16);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);

    // Secondary leather rattle
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(110, now + 0.09);
    osc2.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    gain2.gain.setValueAtTime(0.25, now + 0.09);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc2.connect(gain2);
    gain2.connect(this.sfxGain);
    osc2.start(now + 0.09);
    osc2.stop(now + 0.24);
  }

  public playAchievementChime() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      gain.gain.setValueAtTime(0.001, now + idx * 0.075);
      gain.gain.linearRampToValueAtTime(0.24, now + idx * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.4);
    });
  }

  public startAmbientMusic() {
    if (this.isMusicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.isMusicPlaying = true;
    // Warm lounge jazz ii-V-I-vi progression in F major (Gm9 -> C13 -> Fmaj9 -> Dm9)
    const chords = [
      [196.0, 233.08, 293.66, 349.23, 440.0], // Gm9
      [130.81, 233.08, 293.66, 329.63, 440.0], // C13
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [146.83, 220.0, 261.63, 329.63, 392.0], // Dm9
    ];

    const scheduleBar = () => {
      if (!this.isMusicPlaying || !this.ctx || !this.musicGain) return;
      if (this.musicVolume <= 0.01) {
        this.musicTimer = window.setTimeout(scheduleBar, 2400);
        return;
      }

      const now = this.ctx.currentTime;
      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;

      chord.forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const filter = this.ctx!.createBiquadFilter();
        const gain = this.ctx!.createGain();

        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(i === 0 ? 420 : 980, now);

        const peak = i === 0 ? 0.22 : 0.1;
        gain.gain.setValueAtTime(0.0001, now + i * 0.06);
        gain.gain.linearRampToValueAtTime(peak, now + i * 0.06 + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain!);

        osc.start(now + i * 0.06);
        osc.stop(now + 2.9);
      });

      this.musicTimer = window.setTimeout(scheduleBar, 2700);
    };

    scheduleBar();
  }

  public stopAmbientMusic() {
    this.isMusicPlaying = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioEngine = new BilliardsAudioEngine();
