import { TABLE_HALF_L } from './physics';

class BilliardsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private soundVolume = 0.75;
  private musicVolume = 0.35;
  private isMusicPlaying = false;

  private lastCollisionAt = 0;
  private activeCollisionVoices = 0;
  private lastCushionAt = 0;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.002;
      comp.release.value = 0.16;
      comp.connect(ctx.destination);
      this.masterComp = comp;

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.sfxGain.connect(comp);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicVolume * 0.34;
      this.musicGain.connect(comp);

      // Short velvet club-room impulse response for natural acoustic space
      this.reverbNode = ctx.createConvolver();
      this.reverbNode.buffer = this.createRoomImpulse(ctx, 0.52, 2.8);
      this.reverbGain = ctx.createGain();
      this.reverbGain.gain.value = 0.22;
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(comp);

      this.noiseBuffer = this.createNoiseBuffer(ctx, 1.5);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Subtle pink-weighted noise for warmer natural transients
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, white * 0.55 + (b0 + b1 + b2) * 1.4));
    }
    return buffer;
  }

  private createRoomImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const sample = (Math.random() * 2 - 1) * env;
        // One-pole lowpass so room tail feels warm like velvet walls & hardwood
        lp = lp * 0.68 + sample * 0.32;
        channel[i] = lp * 0.55;
      }
    }
    return impulse;
  }

  private connectToSfx(
    ctx: AudioContext,
    node: AudioNode,
    pan = 0,
    reverbSendAmount = 0.16,
  ) {
    if (!this.sfxGain) return;
    const clampedPan = Math.max(-0.8, Math.min(0.8, pan));

    let outNode: AudioNode = node;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(clampedPan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      node.connect(panner);
      outNode = panner;
    }

    outNode.connect(this.sfxGain);

    if (this.reverbNode && reverbSendAmount > 0 && this.soundVolume > 0.01) {
      const send = ctx.createGain();
      send.gain.value = reverbSendAmount * this.soundVolume;
      outNode.connect(send);
      send.connect(this.reverbNode);
    }
  }

  private worldXToPan(worldX: number): number {
    if (!Number.isFinite(worldX)) return 0;
    return Math.max(-0.78, Math.min(0.78, worldX / TABLE_HALF_L));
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
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.34, this.ctx.currentTime, 0.08);
    }
  }

  public playCueStrike(power: number, spinAmount = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const p = Math.max(0.08, Math.min(1, power));
    const gainVal = 0.28 + p * 0.72;

    // 1. Leather tip & chalk crisp transient
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800 + spinAmount * 1400, now);
      bp.Q.setValueAtTime(1.8, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(gainVal * (0.34 + spinAmount * 0.16), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

      noise.connect(bp);
      bp.connect(nGain);
      this.connectToSfx(ctx, nGain, 0, 0.14);
      noise.start(now, Math.random() * 0.8, 0.025);
    }

    // 2. Hardwood shaft resonance ("tock")
    const woodOsc = ctx.createOscillator();
    const woodFilter = ctx.createBiquadFilter();
    const woodGain = ctx.createGain();
    woodOsc.type = 'triangle';
    woodOsc.frequency.setValueAtTime(640 + p * 160, now);
    woodOsc.frequency.exponentialRampToValueAtTime(260, now + 0.038);

    woodFilter.type = 'bandpass';
    woodFilter.frequency.setValueAtTime(920, now);
    woodFilter.Q.setValueAtTime(1.6, now);

    woodGain.gain.setValueAtTime(gainVal * 0.42, now);
    woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    woodOsc.connect(woodFilter);
    woodFilter.connect(woodGain);
    this.connectToSfx(ctx, woodGain, 0, 0.16);
    woodOsc.start(now);
    woodOsc.stop(now + 0.05);

    // 3. Cue-ball low body thump
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(175 + p * 55, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(58, now + 0.068);

    bodyGain.gain.setValueAtTime(gainVal * 0.62, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    bodyOsc.connect(bodyGain);
    this.connectToSfx(ctx, bodyGain, 0, 0.12);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.08);
  }

  public playBallCollision(impulse: number, worldX = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const nowMs = performance.now();
    // Allow rich overlapping clusters during break shots while preventing harsh micro-buzz
    if (this.activeCollisionVoices >= 10) return;
    if (this.activeCollisionVoices >= 3 && nowMs - this.lastCollisionAt < 8) return;
    this.lastCollisionAt = nowMs;

    const now = ctx.currentTime;
    const norm = Math.min(1, Math.max(0.04, impulse * 0.24));
    const pan = this.worldXToPan(worldX);
    const jitter = 0.95 + Math.random() * 0.10;

    this.activeCollisionVoices++;
    window.setTimeout(() => {
      this.activeCollisionVoices = Math.max(0, this.activeCollisionVoices - 1);
    }, 45);

    // 1. Razor-sharp phenolic surface contact snap
    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(4600 * jitter, now);
      hp.Q.setValueAtTime(1.4, now);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(norm * 0.44, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

      snap.connect(hp);
      hp.connect(sGain);
      this.connectToSfx(ctx, sGain, pan, 0.15);
      snap.start(now, Math.random() * 0.9, 0.014);
    }

    // 2. Three inharmonic Aramith phenolic modal resonances
    const modes = [
      { f0: 2380 * jitter, f1: 1850 * jitter, amp: 0.46, dur: 0.032 },
      { f0: 3680 * jitter, f1: 2950 * jitter, amp: 0.28, dur: 0.024 },
      { f0: 5180 * jitter, f1: 4100 * jitter, amp: 0.14 * norm, dur: 0.016 },
    ];

    const modalSum = ctx.createGain();
    modalSum.gain.value = norm;
    this.connectToSfx(ctx, modalSum, pan, 0.18);

    for (const m of modes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(m.f0, now);
      osc.frequency.exponentialRampToValueAtTime(m.f1, now + m.dur);

      g.gain.setValueAtTime(m.amp, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + m.dur);

      osc.connect(g);
      g.connect(modalSum);
      osc.start(now);
      osc.stop(now + m.dur + 0.005);
    }

    // 3. Subtle slate impact weight for strong collisions
    if (norm > 0.28) {
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(195, now);
      thud.frequency.exponentialRampToValueAtTime(72, now + 0.028);
      tGain.gain.setValueAtTime(norm * 0.2, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      thud.connect(tGain);
      this.connectToSfx(ctx, tGain, pan, 0.1);
      thud.start(now);
      thud.stop(now + 0.035);
    }
  }

  public playCushionHit(speed: number, worldX = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const nowMs = performance.now();
    if (nowMs - this.lastCushionAt < 24) return;
    this.lastCushionAt = nowMs;

    const now = ctx.currentTime;
    const vol = Math.min(0.85, Math.max(0.06, speed * 0.18));
    const pan = this.worldXToPan(worldX);

    // 1. Vulcanized rubber cushion thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(126 + vol * 28, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.09);

    gain.gain.setValueAtTime(vol * 0.52, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    this.connectToSfx(ctx, gain, pan, 0.12);
    osc.start(now);
    osc.stop(now + 0.1);

    // 2. Muffled cloth & rail cushion brush
    if (this.noiseBuffer) {
      const brush = ctx.createBufferSource();
      brush.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360 + vol * 240, now);

      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(vol * 0.3, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      brush.connect(lp);
      lp.connect(bGain);
      this.connectToSfx(ctx, bGain, pan, 0.12);
      brush.start(now, Math.random() * 0.8, 0.065);
    }
  }

  public playPocketDrop(ballId = 1, worldX = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const pan = this.worldXToPan(worldX);

    // 1. Leather pocket lip & drop thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.155);
    osc.connect(gain);
    this.connectToSfx(ctx, gain, pan, 0.22);
    osc.start(now);
    osc.stop(now + 0.165);

    if (this.noiseBuffer) {
      const leather = ctx.createBufferSource();
      leather.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.Q.setValueAtTime(1.2, now);
      const lGain = ctx.createGain();
      lGain.gain.setValueAtTime(0.24, now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      leather.connect(bp);
      bp.connect(lGain);
      this.connectToSfx(ctx, lGain, pan, 0.2);
      leather.start(now, Math.random() * 0.8, 0.055);
    }

    // 2. Braided cord net catch & settle taps
    const taps = [
      { delay: 0.095, f0: 290, f1: 120, amp: 0.22, dur: 0.075 },
      { delay: 0.175, f0: 195, f1: 88, amp: 0.14, dur: 0.065 },
    ];
    for (const t of taps) {
      const tOsc = ctx.createOscillator();
      const tGain = ctx.createGain();
      tOsc.type = 'triangle';
      tOsc.frequency.setValueAtTime(t.f0, now + t.delay);
      tOsc.frequency.exponentialRampToValueAtTime(t.f1, now + t.delay + t.dur);
      tGain.gain.setValueAtTime(t.amp, now + t.delay);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + t.delay + t.dur);
      tOsc.connect(tGain);
      this.connectToSfx(ctx, tGain, pan, 0.22);
      tOsc.start(now + t.delay);
      tOsc.stop(now + t.delay + t.dur + 0.01);
    }

    // Subtle acoustic cue if 8-ball or cue-ball scratch
    if (ballId === 8) {
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(587.33, now + 0.12);
      cGain.gain.setValueAtTime(0.001, now + 0.12);
      cGain.gain.linearRampToValueAtTime(0.14, now + 0.14);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      chime.connect(cGain);
      this.connectToSfx(ctx, cGain, pan, 0.35);
      chime.start(now + 0.12);
      chime.stop(now + 0.58);
    }
  }

  public playFoul() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const tones = [233.08, 174.61];
    tones.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const start = now + idx * 0.12;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      this.connectToSfx(ctx, gain, 0, 0.24);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playTurnReady() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    this.connectToSfx(ctx, gain, 0, 0.28);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playMatchEnd(won: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const now = ctx.currentTime;
    const notes = won
      ? [523.25, 659.25, 783.99, 987.77, 1174.66]
      : [440.0, 392.0, 329.63, 261.63];

    notes.forEach((freq, idx) => {
      const start = now + idx * (won ? 0.075 : 0.11);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(won ? 0.18 : 0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      this.connectToSfx(ctx, gain, 0, 0.35);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  public playAchievementChime() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      this.connectToSfx(ctx, gain, 0, 0.34);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public startAmbientMusic() {
    if (this.isMusicPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.isMusicPlaying = true;
    // Smooth 8-bar lounge jazz progression in F major (Rhodes + Upright Bass + Soft Brush)
    const progression = [
      { bass: [98.0, 146.83], chord: [196.0, 233.08, 293.66, 349.23, 440.0] }, // Gm9
      { bass: [130.81, 98.0], chord: [196.0, 233.08, 293.66, 329.63, 440.0] }, // C13
      { bass: [87.31, 130.81], chord: [174.61, 220.0, 261.63, 329.63, 392.0] }, // Fmaj9
      { bass: [146.83, 110.0], chord: [174.61, 220.0, 261.63, 329.63, 392.0] }, // Dm9
      { bass: [98.0, 146.83], chord: [196.0, 233.08, 293.66, 349.23, 440.0] }, // Gm9
      { bass: [130.81, 138.59], chord: [196.0, 233.08, 277.18, 329.63] }, // C7b9
      { bass: [110.0, 164.81], chord: [196.0, 246.94, 293.66, 329.63] }, // Am7
      { bass: [146.83, 130.81], chord: [196.0, 246.94, 277.18, 349.23] }, // D7alt
    ];

    const barSec = 2.4;

    const scheduleBar = () => {
      if (!this.isMusicPlaying || !this.ctx || !this.musicGain) return;
      if (this.musicVolume <= 0.01) {
        this.musicTimer = window.setTimeout(scheduleBar, 1200);
        return;
      }

      const now = this.ctx.currentTime;
      const bar = progression[this.chordStep % progression.length];
      this.chordStep++;

      // 1. Warm upright bass (beat 1 & beat 3)
      bar.bass.forEach((bFreq, bIdx) => {
        const start = now + bIdx * (barSec * 0.5);
        const osc = this.ctx!.createOscillator();
        const lp = this.ctx!.createBiquadFilter();
        const g = this.ctx!.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bFreq, start);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(480, start);
        lp.frequency.exponentialRampToValueAtTime(190, start + 0.65);

        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.24, start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, start + barSec * 0.48);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain!);
        osc.start(start);
        osc.stop(start + barSec * 0.5);
      });

      // 2. Rhodes-style electric piano chord voicing with gentle tine shimmer
      bar.chord.forEach((freq, i) => {
        const start = now + i * 0.045;
        const osc = this.ctx!.createOscillator();
        const tine = this.ctx!.createOscillator();
        const tineGain = this.ctx!.createGain();
        const filter = this.ctx!.createBiquadFilter();
        const gain = this.ctx!.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        tine.type = 'sine';
        tine.frequency.setValueAtTime(freq * 2, start);
        tineGain.gain.setValueAtTime(0.028, start);
        tineGain.gain.exponentialRampToValueAtTime(0.0005, start + 0.35);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1350, start);
        filter.frequency.exponentialRampToValueAtTime(680, start + barSec * 0.9);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + barSec * 0.98);

        osc.connect(filter);
        tine.connect(tineGain);
        tineGain.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain!);

        if (this.reverbNode) {
          const revSend = this.ctx!.createGain();
          revSend.gain.value = 0.24 * this.musicVolume * 0.34;
          gain.connect(revSend);
          revSend.connect(this.reverbNode);
        }

        osc.start(start);
        tine.start(start);
        osc.stop(start + barSec);
        tine.stop(start + 0.4);
      });

      // 3. Soft brushed ride jazz pulse on quarter beats
      if (this.noiseBuffer) {
        for (let beat = 0; beat < 4; beat++) {
          const start = now + beat * (barSec * 0.25);
          const brush = this.ctx!.createBufferSource();
          brush.buffer = this.noiseBuffer;
          const hp = this.ctx!.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(beat % 2 === 1 ? 6200 : 4800, start);
          hp.Q.setValueAtTime(1.8, start);

          const bGain = this.ctx!.createGain();
          bGain.gain.setValueAtTime(0.0001, start);
          bGain.gain.linearRampToValueAtTime(beat % 2 === 1 ? 0.022 : 0.015, start + 0.012);
          bGain.gain.exponentialRampToValueAtTime(0.0004, start + 0.14);

          brush.connect(hp);
          hp.connect(bGain);
          bGain.connect(this.musicGain!);
          brush.start(start, Math.random() * 0.8, 0.16);
        }
      }

      this.musicTimer = window.setTimeout(scheduleBar, barSec * 1000);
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
